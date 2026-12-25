import path from 'node:path'
import { AdminAuth } from './admin/admin-auth.ts'
import { CameraService } from './camera/camera-service.ts'
import { CanonCamera, loadCanonAddon } from './camera/canon.ts'
import { SimulatedCamera } from './camera/simulator.ts'
import { WebcamCamera } from './camera/webcam.ts'
import { CloudService } from './cloud/cloud-service.ts'
import { SimulatedCloud } from './cloud/driver.ts'
import { GoogleDrive } from './cloud/google-drive.ts'
import { loadConfig } from './config.ts'
import { FrameStore } from './frames/frame-store.ts'
import { createApp } from './http/app.ts'
import { SimulatedPrinter, WindowsPrinter } from './printing/printer.ts'
import { SessionService } from './sessions/session-service.ts'
import { SessionStore } from './sessions/session-store.ts'

const config = loadConfig()
const { dataDir, assetsDir } = config

const cameraDriver =
  config.camera === 'canon'
    ? new CanonCamera(loadCanonAddon(config.addonPath), path.join(dataDir, 'kamera-masuk'))
    : config.camera === 'webcam'
      ? new WebcamCamera()
      : new SimulatedCamera(assetsDir)
const printer =
  config.printer.driver === 'windows'
    ? new WindowsPrinter(config.printer.name, config.printer.copies)
    : new SimulatedPrinter(path.join(dataDir, 'cetakan-simulasi'))
const cloudDriver =
  config.cloud.driver === 'google-drive'
    ? new GoogleDrive(config.cloud)
    : config.cloud.driver === 'simulator'
      ? new SimulatedCloud()
      : null

const store = new SessionStore(dataDir)
const frames = new FrameStore(dataDir, assetsDir)
const auth = new AdminAuth(dataDir)
const camera = new CameraService(cameraDriver)
const cloud = new CloudService(cloudDriver, store, dataDir, config.cloud.poolSize)
const sessions = new SessionService(store, frames, camera, printer, cloud)

let simulate: ((input: Record<string, unknown>) => void) | undefined
if (
  !(cameraDriver instanceof CanonCamera) &&
  printer instanceof SimulatedPrinter &&
  cloudDriver instanceof SimulatedCloud
) {
  simulate = (input) => {
    if (typeof input.cameraUnplugged === 'boolean') cameraDriver.unplugged = input.cameraUnplugged
    if (typeof input.printerFailing === 'boolean') printer.failing = input.printerFailing
    if (typeof input.offline === 'boolean') {
      cloudDriver.offline = input.offline
      void cloud.sync()
    }
  }
}

const webcam = cameraDriver instanceof WebcamCamera ? cameraDriver : undefined
const app = createApp({ auth, camera, cloud, frames, printer, sessions, store, simulate, webcam }, config.kioskDist)

// Hanya komputer ini yang boleh mengakses: foto pengunjung tidak terbuka ke Wi-Fi acara.
const server = app.listen(config.port, '127.0.0.1', (err?: Error) => {
  if (err) {
    console.error(`[server] Gagal memakai port ${config.port}:`, err.message)
    process.exit(1)
  }
  console.log(`[server] http://127.0.0.1:${config.port} | kamera ${config.camera} | printer ${config.printer.driver} | cloud ${config.cloud.driver}`)
  void camera.connect()
  cloud.start()
})

let closing = false
function shutdown() {
  if (closing) return
  closing = true
  cloud.stop()
  camera.close()
  server.close()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
// Electron meminta berhenti lewat pesan supaya sesi kamera ditutup dengan benar.
const { parentPort } = process as unknown as {
  parentPort?: { on(event: 'message', cb: (e: { data: unknown }) => void): void }
}
parentPort?.on('message', (e) => {
  if (e.data === 'shutdown') shutdown()
})
