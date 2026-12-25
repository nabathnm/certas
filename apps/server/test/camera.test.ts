import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test, type TestContext } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { CameraService } from '../src/camera/camera-service.ts'
import { CanonCamera, type CanonAddon } from '../src/camera/canon.ts'
import type { CameraDriver } from '../src/camera/driver.ts'
import { WebcamCamera } from '../src/camera/webcam.ts'
import { tempDir } from './helpers.ts'

/** Meniru camera.cc: nama berkas berulang dan live view mati saat memotret. */
class FakeAddon implements CanonAddon {
  dir = ''
  files = ['IMG_0001.JPG']
  captureResult = 'Capture Triggered'
  live = false
  recovered = 0
  shots = 0
  #done = false
  initCamera(dir: string) {
    this.dir = dir
    return 'Camera Ready'
  }
  capturePhoto() {
    this.live = false
    if (this.captureResult !== 'Capture Triggered') return this.captureResult
    this.shots++
    for (const f of this.files) fs.writeFileSync(path.join(this.dir, f), `isi-${this.shots}`)
    this.#done = true
    return this.captureResult
  }
  recoverCamera() {
    this.recovered++
    return 'Camera Recovered'
  }
  closeCamera() {
    return 'Camera Closed'
  }
  pumpMessages() {}
  isTransferDone() {
    const done = this.#done
    this.#done = false
    return done
  }
  startLiveView() {
    if (this.live) return 'Live View Already Running'
    this.live = true
    return 'Live View Started'
  }
  stopLiveView() {
    this.live = false
    return 'Live View Stopped'
  }
  getLiveViewFrame() {
    return this.live ? Buffer.from('frame') : null
  }
}

async function canon(t: TestContext) {
  const addon = new FakeAddon()
  const camera = new CanonCamera(addon, path.join(tempDir(t), 'masuk'), { transferTimeoutMs: 150, pollMs: 5 })
  t.after(() => camera.close())
  await camera.connect()
  return { addon, camera }
}

test('foto kedua dengan nama IMG_0001.JPG yang sama tidak menimpa foto pertama', async (t) => {
  const { camera } = await canon(t)
  const keep = tempDir(t)
  for (const n of ['1', '2']) fs.renameSync(await camera.capture(), path.join(keep, n))
  assert.equal(fs.readFileSync(path.join(keep, '1'), 'utf8'), 'isi-1')
  assert.equal(fs.readFileSync(path.join(keep, '2'), 'utf8'), 'isi-2')
})

test('RAW+JPEG memilih JPEG, RAW saja ditolak dengan pesan jelas', async (t) => {
  const { addon, camera } = await canon(t)
  addon.files = ['IMG_0001.CR2', 'IMG_0001.JPG']
  assert.match(await camera.capture(), /\.JPG$/)
  addon.files = ['IMG_0002.CR2']
  await assert.rejects(camera.capture(), { code: 'CAPTURE_FAILED', message: /JPEG/ })
})

test('gagal fokus memulihkan kamera dan tidak dianggap terputus', async (t) => {
  const { addon, camera } = await canon(t)
  const service = new CameraService(camera)
  await service.connect()
  addon.captureResult = 'Halfway Failed: EDS_ERR_TAKE_PICTURE_AF_NG (autofocus gagal)'
  await assert.rejects(service.capture(), { code: 'CAPTURE_FAILED', message: /fokus/ })
  assert.equal(addon.recovered, 1)
  assert.equal(service.state, 'ready')
})

test('dua penonton live view berbagi satu aliran dan menyala lagi setelah memotret', async (t) => {
  const { addon, camera } = await canon(t)
  const service = new CameraService(camera, { frameMs: 5 })
  await service.connect()
  let a = 0
  let b = 0
  const stopA = service.watch(() => a++)
  const stopB = service.watch(() => b++)
  await sleep(60)
  assert.ok(a > 0 && b > 0)
  await service.capture()
  assert.equal(addon.live, true)
  stopA()
  assert.equal(addon.live, true, 'penonton kedua masih ada')
  stopB()
  assert.equal(addon.live, false)
})

test('kabel terlepas terdeteksi lalu tersambung otomatis', async (t) => {
  let plugged = true
  const driver: CameraDriver = {
    simulated: true,
    connect: async () => plugged,
    startPreview: () => plugged,
    stopPreview() {},
    readPreview: () => (plugged ? Buffer.from('x') : null),
    capture: async () => '',
    close() {},
  }
  const service = new CameraService(driver, { frameMs: 5, lostAfterMs: 40, reconnectMs: 20 })
  t.after(() => service.close())
  await service.connect()
  service.watch(() => {})
  plugged = false
  await sleep(120)
  assert.equal(service.state, 'disconnected')
  await assert.rejects(service.capture(), { code: 'CAMERA_DISCONNECTED' })
  plugged = true
  await sleep(120)
  assert.equal(service.state, 'ready')
})

test('hanya satu pengambilan foto pada satu waktu', async (t) => {
  const { camera } = await canon(t)
  const service = new CameraService(camera)
  await service.connect()
  const first = service.capture()
  await assert.rejects(service.capture(), { code: 'CAMERA_BUSY' })
  await first
})

test('webcam: foto memakai frame terbaru, dan webcam yang berhenti dianggap terputus', async (t) => {
  const driver = new WebcamCamera({ freshMs: 30, captureTimeoutMs: 500 })
  const service = new CameraService(driver, { frameMs: 5, lostAfterMs: 40, reconnectMs: 20 })
  t.after(() => service.close())
  assert.equal(await service.connect(), false, 'belum ada frame')

  driver.push(Buffer.from('lama'))
  assert.equal(await service.connect(), true)
  const shot = service.capture()
  setTimeout(() => driver.push(Buffer.from('baru')), 20)
  const file = await shot
  t.after(() => fs.rmSync(path.dirname(file), { recursive: true }))
  assert.equal(fs.readFileSync(file, 'utf8'), 'baru')

  await assert.rejects(service.capture(), { code: 'CAPTURE_FAILED', message: /Webcam/ })
  service.watch(() => {})
  await sleep(100)
  assert.equal(service.state, 'disconnected')
  driver.push(Buffer.from('pulih'))
  await service.connect()
  assert.equal(service.state, 'ready')
})
