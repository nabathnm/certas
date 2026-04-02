const express = require("express")
const cors    = require("cors")
const path    = require("path")
const fs      = require("fs")

const app      = express()
const PORT     = 3001
const photoDir = path.join(__dirname, "photos")

// ─── Load Canon addon ─────────────────────────────────────────────────────────
const camera = require(
  path.join(__dirname, "../native-addon/build/Release/camera.node")
)

// ─── Init kamera saat server start ───────────────────────────────────────────
const initResult = camera.initCamera(photoDir)
console.log("[server] initCamera:", initResult)

if (initResult !== "Camera Ready") {
  camera.recoverCamera()
  camera.closeCamera()
  const retry = camera.initCamera(photoDir)
  console.log("[server] initCamera retry:", retry)
  if (retry !== "Camera Ready") {
    console.error("[server] Kamera gagal diinisialisasi. Pastikan kamera terhubung.")
  }
}

// ─── Message pump (wajib di Windows untuk event callback) ────────────────────
setInterval(() => camera.pumpMessages(), 50)

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors())
app.use(express.json())

// Sajikan foto hasil capture sebagai static file
app.use("/photos", express.static(photoDir))

// ─── GET /api/status ─────────────────────────────────────────────────────────
app.get("/api/status", (req, res) => {
  res.json({ status: "ok", photoDir })
})

// ─── GET /api/liveview (Server-Sent Events) ───────────────────────────────────
// Frontend subscribe ke endpoint ini untuk menerima frame JPEG sebagai
// stream base64 yang ditampilkan di <img src="...">
//
// Alur: Express poll getLiveViewFrame() tiap 100ms →
//       encode ke base64 → kirim sebagai SSE event →
//       frontend update src <img> tanpa reload halaman
//
app.get("/api/liveview", (req, res) => {
  // SSE headers
  res.setHeader("Content-Type",  "text/event-stream")
  res.setHeader("Cache-Control", "no-cache")
  res.setHeader("Connection",    "keep-alive")
  res.setHeader("X-Accel-Buffering", "no")
  res.flushHeaders()

  // Mulai EVF di kamera
  const startResult = camera.startLiveView()
  console.log("[server] startLiveView:", startResult)

  const evfSupported = startResult === "Live View Started"

  if (!evfSupported) {
    // Kamera tidak support EVF — beri tahu frontend untuk fallback ke webcam
    res.write(`event: evf_unsupported\ndata: {}\n\n`)
    res.end()
    return
  }

  // Poll frame tiap 100ms (~10fps, cukup untuk preview)
  const frameInterval = setInterval(() => {
    const frame = camera.getLiveViewFrame()
    if (frame && frame.length > 0) {
      const b64 = frame.toString("base64")
      res.write(`data: ${b64}\n\n`)
    }
  }, 100)

  // Cleanup saat client disconnect
  req.on("close", () => {
    clearInterval(frameInterval)
    camera.stopLiveView()
    console.log("[server] Live view client disconnected, EVF dihentikan.")
  })
})

// ─── POST /api/capture ───────────────────────────────────────────────────────
app.post("/api/capture", (req, res) => {
  const captureResult = camera.capturePhoto()
  console.log("[server] capturePhoto:", captureResult)

  if (captureResult !== "Capture Triggered") {
    return res.status(500).json({ error: captureResult })
  }

  // Poll isTransferDone() sampai foto selesai ditransfer (max 30 detik)
  let waited = 0
  const maxWait = 30_000

  const checkInterval = setInterval(() => {
    waited += 500

    // pumpMessages tetap dipanggil via setInterval global di atas,
    // tapi panggil sekali lagi di sini untuk memastikan
    camera.pumpMessages()

    if (camera.isTransferDone()) {
      clearInterval(checkInterval)

      // Ambil file terbaru dari folder photos
      const files = fs.readdirSync(photoDir)
        .filter(f => /\.(jpg|jpeg|cr2|cr3|nef)$/i.test(f))
        .map(f => ({ name: f, time: fs.statSync(path.join(photoDir, f)).mtimeMs }))
        .sort((a, b) => b.time - a.time)

      if (files.length === 0) {
        return res.status(500).json({ error: "File tidak ditemukan setelah transfer" })
      }

      const latest = files[0].name
      const url    = `/photos/${latest}`
      console.log("[server] Foto tersedia:", url)

      // Mulai lagi live view setelah capture selesai
      camera.startLiveView()

      return res.json({ url, filename: latest })

    } else if (waited >= maxWait) {
      clearInterval(checkInterval)
      console.error("[server] Transfer timeout setelah 30 detik")
      return res.status(504).json({ error: "Transfer timeout" })
    }
  }, 500)
})

// ─── POST /api/recover ───────────────────────────────────────────────────────
app.post("/api/recover", (req, res) => {
  const result = camera.recoverCamera()
  console.log("[server] recoverCamera:", result)

  if (result !== "Camera Recovered") {
    // Recover gagal — init ulang penuh
    camera.closeCamera()
    const reinit = camera.initCamera(photoDir)
    console.log("[server] reinit:", reinit)
    return res.json({ result: reinit })
  }

  res.json({ result })
})

// ─── Graceful shutdown ────────────────────────────────────────────────────────
process.on("SIGINT", () => {
  console.log("[server] Menutup kamera...")
  camera.closeCamera()
  process.exit(0)
})

app.listen(PORT, () => {
  console.log(`[server] Berjalan di http://localhost:${PORT}`)
})