import { useEffect, useState, useRef, useCallback } from "react"
// import Layout from "../components/Layout"

const API = "http://localhost:3001"
const SESSION_DURATION = 5 * 60

interface CameraPageProps {
  onPhotoTaken: (imageData: string) => void
  onComplete: () => void
  photoIndex: number
  totalPhotos: number
  photos?: string[]
  onRetakePhoto: (index: number) => void
}

type LiveViewMode = "loading" | "canon" | "webcam"

export default function CameraPage({
  onPhotoTaken,
  onComplete,
  photoIndex,
  totalPhotos,
  photos = [],
  onRetakePhoto,
}: CameraPageProps) {
  // ── Live view state ──────────────────────────────────────────────────────
  const [liveViewMode, setLiveViewMode]   = useState<LiveViewMode>("loading")
  const [canonFrame, setCanonFrame]       = useState<string>("")
  const [liveViewError, setLiveViewError] = useState<string>("")

  const videoRef  = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  // ── Capture / session state ───────────────────────────────────────────────
  const [capturing, setCapturing]         = useState(false)
  const [countdown, setCountdown]         = useState<number | null>(null)
  const [sessionLeft, setSessionLeft]     = useState(SESSION_DURATION)
  const [retakingIndex, setRetakingIndex] = useState<number | null>(null)
  const sessionRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // ── Session timer ─────────────────────────────────────────────────────────
  useEffect(() => {
    sessionRef.current = setInterval(() => {
      setSessionLeft((s) => {
        if (s <= 1) {
          clearInterval(sessionRef.current!)
          onComplete()
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(sessionRef.current!)
  }, [onComplete])

  // ── Webcam fallback ───────────────────────────────────────────────────────
  const startWebcam = useCallback(async () => {
    setLiveViewMode("webcam")
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        // Pastikan video play setelah srcObject diset
        videoRef.current.play().catch(() => {
          setLiveViewError("Gagal memutar webcam.")
        })
      }
    } catch {
      setLiveViewError("Webcam tidak dapat diakses. Pastikan izin kamera sudah diberikan.")
    }
  }, [])

  // ── Canon EVF via SSE ─────────────────────────────────────────────────────
  useEffect(() => {
    const sse = new EventSource(`${API}/api/liveview`)

    sse.addEventListener("evf_unsupported", () => {
      sse.close()
      startWebcam()
    })

    // FIX: Tidak cek liveViewMode di dalam onmessage — menghindari stale closure
    sse.onmessage = (e) => {
      setLiveViewMode("canon")
      setCanonFrame(`data:image/jpeg;base64,${e.data}`)
    }

    sse.onerror = () => {
      sse.close()
      startWebcam()
    }

    return () => {
      sse.close()
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [startWebcam])

  // ── Capture via API ───────────────────────────────────────────────────────
  // FIX: useCallback agar bisa masuk dependency array countdown effect
  const doCapture = useCallback(async () => {
    setCapturing(true)
    try {
      const res  = await fetch(`${API}/api/capture`, { method: "POST" })
      const data = await res.json()

      if (!res.ok || data.error) {
        console.error("[CameraPage] Capture gagal:", data.error)
        await fetch(`${API}/api/recover`, { method: "POST" })
        return
      }

      const fullUrl = `${API}${data.url}`

      // FIX: Functional update agar retakingIndex tidak stale saat dibaca
      setRetakingIndex((prev) => {
        if (prev !== null) onRetakePhoto(prev)
        onPhotoTaken(fullUrl)
        return null
      })
    } catch (err) {
      console.error("[CameraPage] Fetch error:", err)
      setLiveViewError("Gagal mengambil foto. Coba lagi.")
    } finally {
      setCapturing(false)
    }
  }, [onPhotoTaken, onRetakePhoto])

  // ── Countdown logic ───────────────────────────────────────────────────────
  // FIX: doCapture masuk ke dependency agar tidak stale
  useEffect(() => {
    if (countdown === null) return
    if (countdown === 0) {
      setCountdown(null)
      doCapture()
      return
    }
    const t = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000)
    return () => clearTimeout(t)
  }, [countdown, doCapture])

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleTake = () => {
    if (capturing || countdown !== null) return
    setRetakingIndex(null)
    setCountdown(3)
  }

  const handleRetake = (index: number) => {
    if (capturing || countdown !== null) return
    setRetakingIndex(index)
    setCountdown(3)
  }

  // ── Derived state ─────────────────────────────────────────────────────────
  const isCountingDown = countdown !== null
  const isLoading      = liveViewMode === "loading"
  const allDone        = photos.length >= totalPhotos
  const minutes        = Math.floor(sessionLeft / 60).toString().padStart(2, "0")
  const seconds        = (sessionLeft % 60).toString().padStart(2, "0")
  const isUrgent       = sessionLeft <= 60

  return (
    <>
      <div className="flex flex-col lg:flex-row gap-6 p-6 min-h-screen bg-gray-950 text-white">

        {/* ── Kiri: Live View ── */}
        <div className="flex flex-col gap-4 flex-1 min-w-0">

          {/* Top bar */}
          <div className="flex items-center justify-between bg-gray-900 rounded-xl px-4 py-3 border border-gray-800">
            <span className="text-sm font-medium text-gray-300">
              Foto {Math.min(photoIndex + 1, totalPhotos)} dari {totalPhotos}
            </span>
            <div
              className={`flex items-center gap-2 text-sm font-mono font-semibold px-3 py-1 rounded-full transition-colors ${
                isUrgent
                  ? "bg-red-500/20 text-red-400 animate-pulse"
                  : "bg-gray-800 text-gray-200"
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isUrgent ? "bg-red-400" : "bg-green-400"}`} />
              {minutes}:{seconds}
            </div>
          </div>

          {/* Viewfinder */}
          <div className="relative bg-black rounded-2xl overflow-hidden aspect-[4/3] w-full border border-gray-800 flex items-center justify-center">

            {/* Canon EVF */}
            {liveViewMode === "canon" && canonFrame && (
              <img
                src={canonFrame}
                alt="Live View"
                className="w-full h-full object-cover"
              />
            )}

            {/* Webcam */}
            {liveViewMode === "webcam" && (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
            )}

            {/* Loading */}
            {isLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80">
                <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin" />
                <span className="text-sm text-gray-400">Menghubungkan ke kamera…</span>
              </div>
            )}

            {/* Error */}
            {liveViewError && (
              <div className="absolute bottom-0 left-0 right-0 bg-red-900/80 backdrop-blur-sm px-4 py-3">
                <p className="text-red-300 text-sm text-center">⚠ {liveViewError}</p>
              </div>
            )}

            {/* Badge: webcam mode */}
            {liveViewMode === "webcam" && !liveViewError && (
              <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-sm text-xs text-yellow-300 px-2 py-1 rounded-full">
                📷 Webcam (EVF tidak tersedia)
              </div>
            )}

            {/* Countdown overlay */}
            {isCountingDown && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                <span
                  key={countdown}
                  className="text-9xl font-black text-white drop-shadow-lg"
                >
                  {countdown === 0 ? "📸" : countdown}
                </span>
              </div>
            )}

            {/* Capturing overlay */}
            {capturing && !isCountingDown && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                <span className="text-white text-lg font-semibold animate-pulse">
                  Memproses…
                </span>
              </div>
            )}

            {/* Retake badge */}
            {retakingIndex !== null && !isCountingDown && !capturing && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-yellow-400 text-black text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap">
                🔄 Mengulang foto {retakingIndex + 1}
              </div>
            )}
          </div>

          {/* Tombol Selesai — muncul saat semua foto selesai */}
          {allDone && (
            <button
              onClick={onComplete}
              className="w-full py-4 rounded-xl bg-green-500 hover:bg-green-400 active:scale-95 text-white font-bold text-base transition-all shadow-lg shadow-green-500/30 flex items-center justify-center gap-2"
            >
              ✅ Selesai &amp; Lanjut
            </button>
          )}
        </div>

        {/* ── Kanan: Preview ── */}
        <div className="flex flex-col gap-4 w-full lg:w-72 shrink-0">

          {/* Header */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-300">Galeri Foto</span>
            <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded-full">
              {photos.length} / {totalPhotos}
            </span>
          </div>

          {/* Grid foto */}
          <div className="bg-gray-900 rounded-2xl p-3 border border-gray-800">
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: totalPhotos }).map((_, i) => {
                const photo      = photos[i]
                const isCurrent  = i === photoIndex && isCountingDown && retakingIndex === null
                const isRetaking = retakingIndex === i

                return (
                  <div
                    key={i}
                    className={`relative aspect-[4/3] rounded-lg overflow-hidden flex items-center justify-center border-2 transition-all ${
                      isCurrent || isRetaking
                        ? "border-yellow-400 shadow-md shadow-yellow-400/30"
                        : photo
                          ? "border-green-500/50"
                          : "border-gray-700 bg-gray-800"
                    }`}
                  >
                    {photo ? (
                      <>
                        <img
                          src={photo}
                          alt={`Foto ${i + 1}`}
                          className="w-full h-full object-cover"
                        />
                        {/* Overlay tombol ulang (muncul saat hover) */}
                        <div className="absolute inset-0 bg-black/0 hover:bg-black/55 transition-colors flex items-center justify-center group">
                          <button
                            className="opacity-0 group-hover:opacity-100 transition-opacity text-xs bg-white text-black font-semibold px-2.5 py-1 rounded-md disabled:opacity-40 disabled:cursor-not-allowed"
                            onClick={() => handleRetake(i)}
                            disabled={isCountingDown || capturing}
                          >
                            Ulang
                          </button>
                        </div>
                        {/* Centang hijau */}
                        {!isRetaking && (
                          <div className="absolute top-1 right-1 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center text-[10px] font-bold text-white shadow pointer-events-none">
                            ✓
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="text-gray-600 text-xl font-bold select-none">{i + 1}</span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-gray-800 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-green-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${(photos.length / totalPhotos) * 100}%` }}
            />
          </div>

          {/* Tombol Ambil Foto */}
          <button
            onClick={handleTake}
            disabled={isLoading || isCountingDown || capturing || allDone}
            className={`w-full py-4 rounded-xl font-bold text-base transition-all flex items-center justify-center gap-2 ${
              isLoading || isCountingDown || capturing || allDone
                ? "bg-gray-700 text-gray-500 cursor-not-allowed"
                : "bg-red-500 hover:bg-red-400 active:scale-95 text-white shadow-lg shadow-red-500/30"
            }`}
          >
            📸{" "}
            {capturing
              ? "Memproses…"
              : isCountingDown
                ? `Bersiap… ${countdown}`
                : retakingIndex !== null
                  ? `Ulang Foto ${retakingIndex + 1}`
                  : allDone
                    ? "Semua Foto Selesai"
                    : "Ambil Foto"}
          </button>
        </div>

      </div>
    </>
  )
}