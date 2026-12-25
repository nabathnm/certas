import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { test, type TestContext } from 'node:test'
import { CloudService } from '../src/cloud/cloud-service.ts'
import type { CloudDriver } from '../src/cloud/driver.ts'
import { GoogleDrive } from '../src/cloud/google-drive.ts'
import { DEFAULT_FRAMES } from '../src/frames/default-frames.ts'
import { SessionStore } from '../src/sessions/session-store.ts'
import { JPEG, tempDir } from './helpers.ts'

const DAY = 24 * 60 * 60_000

class FakeCloud implements CloudDriver {
  readonly simulated = true
  online = true
  failUploads = false
  folders = 0
  uploads: string[] = []
  deleted: string[] = []
  async isOnline() {
    return this.online
  }
  async createFolder() {
    const id = `f${++this.folders}`
    return { id, url: `https://drive.test/${id}` }
  }
  async upload(folder: string, name: string) {
    if (this.failUploads && name !== 'Certamen-4R.jpg') throw new Error('putus')
    this.uploads.push(`${folder}/${name}`)
  }
  async deleteFolder(id: string) {
    if (!this.online) throw new Error('offline')
    this.deleted.push(id)
  }
}

function setup(t: TestContext, poolSize = 1) {
  const dir = tempDir(t)
  const clock = { now: Date.parse('2026-12-25T00:00:00Z') }
  const driver = new FakeCloud()
  const store = new SessionStore(dir)
  const cloud = new CloudService(driver, store, dir, poolSize, () => clock.now)
  const finished = () => {
    const session = store.create(DEFAULT_FRAMES[0])
    session.photos = ['a.jpg', 'b.jpg', 'a.jpg', 'b.jpg', 'a.jpg', 'b.jpg']
    session.result = 'hasil.jpg'
    cloud.enqueue(session)
    return session
  }
  return { dir, clock, driver, store, cloud, finished }
}

test('offline: QR dari folder cadangan langsung ada, foto menyusul saat online', async (t) => {
  const { driver, cloud, finished } = setup(t)
  await cloud.sync()
  driver.online = false
  const session = finished()
  assert.equal(session.shareUrl, 'https://drive.test/f1')
  await cloud.sync()
  assert.equal(session.upload, 'pending')
  driver.online = true
  await cloud.sync()
  assert.equal(session.upload, 'done')
  // Foto yang diulang di beberapa slot hanya diunggah sekali.
  assert.deepEqual(driver.uploads, ['f1/Certamen-4R.jpg', 'f1/Foto-1.jpg', 'f1/Foto-2.jpg'])
})

test('folder cadangan habis: QR baru ada setelah online', async (t) => {
  const { driver, cloud, finished } = setup(t)
  await cloud.sync()
  driver.online = false
  finished()
  const second = finished()
  assert.equal(second.shareUrl, null)
  driver.online = true
  await cloud.sync()
  await cloud.sync()
  assert.ok(second.shareUrl)
  assert.equal(second.upload, 'done')
})

test('unggahan terputus dilanjutkan tanpa duplikat, juga setelah aplikasi dibuka ulang', async (t) => {
  const { dir, clock, driver, cloud, finished } = setup(t)
  driver.failUploads = true
  const { id } = finished()
  await cloud.sync()
  driver.failUploads = false
  const store = new SessionStore(dir)
  await new CloudService(driver, store, dir, 1, () => clock.now).sync()
  assert.equal(store.get(id).upload, 'done')
  assert.equal(driver.uploads.filter((u) => u.endsWith('4R.jpg')).length, 1)
})

test('hapus tepat 14 hari setelah unggah, yang belum terunggah tetap aman', async (t) => {
  const { clock, driver, store, cloud, finished } = setup(t, 0)
  const uploaded = finished()
  await cloud.sync()
  driver.online = false
  const waiting = finished()
  await cloud.sync()
  clock.now += 14 * DAY - 1000
  await cloud.cleanup()
  assert.equal(store.all().length, 2)
  clock.now += 2000
  await cloud.cleanup() // offline: gagal hapus di Drive, lokal tidak ikut dihapus
  assert.ok(fs.existsSync(store.dir(uploaded.id)))
  driver.online = true
  await cloud.cleanup()
  assert.deepEqual(driver.deleted, [uploaded.folderId])
  assert.ok(!fs.existsSync(store.dir(uploaded.id)))
  assert.ok(fs.existsSync(store.dir(waiting.id)))
})

test('GoogleDrive: folder publik hanya-baca, unggah resumable, hapus toleran 404', async (t) => {
  const calls: { method: string; url: string; body: Buffer; auth?: string }[] = []
  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = []
    for await (const c of req) chunks.push(c as Buffer)
    const url = req.url!
    calls.push({ method: req.method!, url, body: Buffer.concat(chunks), auth: req.headers.authorization })
    if (url === '/token') return void res.end(JSON.stringify({ access_token: 'tok', expires_in: 3600 }))
    if (req.method === 'DELETE') return void res.writeHead(404).end()
    if (url.startsWith('/upload')) {
      return void res.writeHead(200, { location: `http://${req.headers.host}/sesi-unggah` }).end()
    }
    res.end(JSON.stringify({ id: 'folder1', webViewLink: 'https://drive.google.com/folder1' }))
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  t.after(() => server.close().closeAllConnections())
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const drive = new GoogleDrive({ clientId: 'c', clientSecret: 's', refreshToken: 'r', apiBase: base, tokenUrl: `${base}/token` })
  const file = path.join(tempDir(t), 'x.jpg')
  fs.writeFileSync(file, JPEG)

  assert.deepEqual(await drive.createFolder('Certamen'), { id: 'folder1', url: 'https://drive.google.com/folder1' })
  await drive.upload('folder1', 'x.jpg', file)
  await drive.deleteFolder('folder1')

  assert.equal(calls.filter((c) => c.url === '/token').length, 1, 'token dipakai ulang')
  const permission = calls.find((c) => c.url.endsWith('/permissions'))!
  assert.deepEqual(JSON.parse(permission.body.toString()), { type: 'anyone', role: 'reader' })
  assert.ok(calls.find((c) => c.method === 'PUT')!.body.equals(JPEG))
  assert.ok(calls.filter((c) => c.url !== '/token').every((c) => c.auth === 'Bearer tok'))
})
