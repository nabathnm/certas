import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { test, type TestContext } from 'node:test'
import type { Frame, Session } from '@certamen/shared'
import { AdminAuth } from '../src/admin/admin-auth.ts'
import { CameraService } from '../src/camera/camera-service.ts'
import { SimulatedCamera } from '../src/camera/simulator.ts'
import { CloudService } from '../src/cloud/cloud-service.ts'
import { SimulatedCloud } from '../src/cloud/driver.ts'
import { FrameStore } from '../src/frames/frame-store.ts'
import { createApp } from '../src/http/app.ts'
import { SimulatedPrinter } from '../src/printing/printer.ts'
import { SessionService } from '../src/sessions/session-service.ts'
import { SessionStore } from '../src/sessions/session-store.ts'
import { ASSETS, JPEG, tempDir } from './helpers.ts'

async function start(t: TestContext) {
  const dir = tempDir(t)
  const store = new SessionStore(dir)
  const frames = new FrameStore(dir, ASSETS)
  const auth = new AdminAuth(dir)
  const camera = new CameraService(new SimulatedCamera(ASSETS, 5))
  const printer = new SimulatedPrinter(`${dir}/cetak`, 5)
  const cloud = new CloudService(new SimulatedCloud(), store, dir, 1)
  const sessions = new SessionService(store, frames, camera, printer, cloud)
  await camera.connect()
  await cloud.sync()
  const server = createApp({ auth, camera, cloud, frames, printer, sessions, store }).listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  t.after(() => {
    camera.close()
    server.close()
    server.closeAllConnections()
  })
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  const call = async <T = { code?: string }>(method: string, url: string, body?: unknown, token = '') => {
    const raw = Buffer.isBuffer(body)
    const res = await fetch(base + url, {
      method,
      headers: { 'Content-Type': raw ? 'image/jpeg' : 'application/json', 'X-Admin-Token': token },
      body: raw ? new Uint8Array(body) : body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    return { status: res.status, data: (text ? JSON.parse(text) : null) as T }
  }
  return { call, printer, base }
}

test('sesi lengkap: foto, retake, hasil, cetak gagal, cetak ulang dengan PIN', async (t) => {
  const { call, printer, base } = await start(t)
  const { data: session } = await call<Session>('POST', '/sessions', { frameId: 'klasik' })
  const url = `/sessions/${session.id}`

  const early = await call('POST', `${url}/result?filter=asli`, JPEG)
  assert.equal(early.status, 400, 'hasil tanpa foto ditolak')

  const first = await call<{ photo: string }>('POST', `${url}/photos`)
  const second = await call<{ photo: string }>('POST', `${url}/photos`)
  const third = await call<{ photo: string }>('POST', `${url}/photos`)
  const [b, c] = [second.data.photo, third.data.photo]
  assert.equal((await call('PUT', `${url}/photos`, { photos: [b, c] })).status, 400, 'harus enam slot')
  const used = await call<Session>('PUT', `${url}/photos`, { photos: [b, c, b, c, b, c] })
  assert.deepEqual(used.data.photos, [b, c, b, c, b, c])
  assert.equal((await fetch(`${base}${url}/files/${c}`)).status, 200)
  assert.equal((await fetch(`${base}${url}/files/${second.data.photo}`)).status, 200)
  assert.equal((await fetch(`${base}${url}/files/${first.data.photo}`)).status, 404, 'foto retake dihapus')
  assert.equal((await fetch(`${base}${url}/files/session.json`)).status, 404)

  const done = await call<Session>('POST', `${url}/result?filter=hangat`, JPEG)
  assert.equal(done.data.filter, 'hangat')
  assert.ok(done.data.shareUrl)
  assert.ok(!('folderId' in done.data))

  printer.failing = true
  assert.equal((await call('POST', `${url}/print`)).data.code, 'PRINT_FAILED')
  printer.failing = false
  assert.equal((await call('POST', `${url}/print`)).data.code, 'PIN_REQUIRED')
  const { data } = await call<{ token: string }>('POST', '/admin/setup', { pin: '4821' })
  const reprint = await call<Session>('POST', `${url}/print`, undefined, data.token)
  assert.ok(reprint.data.printedAt)
})

test('kelola frame wajib PIN, divalidasi, dan tidak mengubah sesi berjalan', async (t) => {
  const { call } = await start(t)
  const { data: frames } = await call<Frame[]>('GET', '/frames')
  assert.deepEqual(frames.map((f) => f.name), ['Klasik', 'Coklat', 'Kuning'])
  const edited = { ...frames[0], name: 'Pesta' }
  assert.equal((await call('PUT', '/frames/klasik', edited)).status, 401)

  const { data: session } = await call<Session>('POST', '/sessions', { frameId: 'klasik' })
  const { token } = (await call<{ token: string }>('POST', '/admin/setup', { pin: '4821' })).data
  assert.equal((await call<Frame>('PUT', '/frames/klasik', edited, token)).data.name, 'Pesta')
  assert.equal((await call<Session>('GET', `/sessions/${session.id}`)).data.frame.name, 'Klasik')

  const five = { ...edited, slots: edited.slots.slice(0, 5) }
  assert.equal((await call('PUT', '/frames/klasik', five, token)).status, 400)
  const outside = { ...edited, slots: edited.slots.map((s) => ({ ...s, x: 1100 })) }
  assert.equal((await call('PUT', '/frames/klasik', outside, token)).status, 400)

  await call('PUT', '/frames/klasik', { ...edited, active: false }, token)
  assert.equal((await call<Frame[]>('GET', '/frames')).data.length, 2)
  assert.equal((await call<Frame[]>('GET', '/frames', undefined, token)).data.length, 5)
  assert.equal((await call('GET', '/frames', undefined, 'token-habis')).status, 401)
  assert.equal((await call('POST', '/sessions', { frameId: 'klasik' })).status, 400)
  assert.equal((await call('DELETE', '/frames/klasik', undefined, token)).status, 204)
})
