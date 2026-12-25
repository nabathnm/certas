import path from 'node:path'
import { app, BrowserWindow, ipcMain, utilityProcess } from 'electron'

const PORT = process.env.PORT ?? '3001'
const simulator = process.argv.includes('--simulator')
const APP_URL = process.env.CERTAMEN_URL ?? `http://127.0.0.1:${PORT}`

let window = null
let server = null
let quitting = false

/** Server berjalan di proses terpisah: panggilan EDSDK bisa menahan proses lebih dari satu detik. */
function startServer() {
  const entry = path.join(import.meta.dirname, '../server/src/main.ts')
  server = utilityProcess.fork(entry, simulator ? ['--simulator'] : [], { stdio: 'inherit' })
  server.once('exit', (code) => {
    server = null
    if (quitting) return
    console.error(`[desktop] Server berhenti (kode ${code}), dijalankan ulang`)
    setTimeout(startServer, 2000)
  })
}

async function waitForServer() {
  for (;;) {
    try {
      if ((await fetch(`http://127.0.0.1:${PORT}/api/status`)).ok) return
    } catch {
      // Server belum siap.
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}

function createWindow() {
  window = new BrowserWindow({
    fullscreen: true,
    frame: false,
    backgroundColor: '#2F6A34',
    webPreferences: { preload: path.join(import.meta.dirname, 'preload.cjs') },
  })
  window.setMenu(null)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  void window.loadURL(APP_URL)
}

ipcMain.on('window:minimize', () => window?.minimize())
ipcMain.on('window:fullscreen', () => window?.setFullScreen(!window.isFullScreen()))
ipcMain.on('window:close', () => app.quit())

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => window?.focus())
  app.on('window-all-closed', () => app.quit())
  // Beri server kesempatan menutup sesi kamera sebelum aplikasi keluar.
  app.on('before-quit', (event) => {
    if (quitting) return
    quitting = true
    if (!server) return
    event.preventDefault()
    const force = setTimeout(() => server?.kill(), 4000)
    server.once('exit', () => {
      clearTimeout(force)
      app.quit()
    })
    server.postMessage('shutdown')
  })
  // Jangan pakai await di sini: Electron menunggu modul ini selesai sebelum siap.
  void app.whenReady().then(async () => {
    startServer()
    await waitForServer()
    createWindow()
  })
}
