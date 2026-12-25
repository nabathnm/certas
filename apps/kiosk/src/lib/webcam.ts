import { useEffect, useState } from 'react'
import { api } from './api.ts'

const FRAME_MS = 80
const RETRY_MS = 3000

function reason(err: unknown): string {
  switch (err instanceof DOMException ? err.name : '') {
    case 'NotAllowedError':
      return 'Akses webcam ditolak. Izinkan kamera untuk aplikasi ini.'
    case 'NotFoundError':
      return 'Webcam tidak ditemukan.'
    case 'NotReadableError':
      return 'Webcam sedang dipakai aplikasi lain.'
    default:
      return 'Webcam tidak bisa dibuka.'
  }
}

/**
 * Mode simulasi: membuka webcam laptop dan mengirim gambarnya ke server, yang
 * memperlakukannya seperti kamera biasa. Mengembalikan pesan bila webcam gagal dibuka.
 */
export function useWebcamFeed(enabled: boolean): string | null {
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) return
    let stopped = false
    let stream: MediaStream | null = null
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

    const feed = async () => {
      stream = await navigator.mediaDevices.getUserMedia({
        // 720p sudah melebihi ukuran slot cetak dan ringan untuk dikirim terus-menerus.
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      const track = stream.getVideoTracks()[0]!
      const video = document.createElement('video')
      video.muted = true
      video.srcObject = stream
      // Layar bisa sudah ditinggalkan selagi menunggu izin.
      if (stopped) return
      await video.play()
      setError(null)

      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')!
      while (!stopped && track.readyState === 'live') {
        const started = performance.now()
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        ctx.drawImage(video, 0, 0)
        const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
        // Server yang sedang dijalankan ulang cukup dicoba lagi pada frame berikutnya.
        if (jpeg && !stopped) await api.webcamFrame(jpeg).catch(() => wait(500))
        await wait(Math.max(0, FRAME_MS - (performance.now() - started)))
      }
      if (!stopped) setError('Webcam terputus.')
    }

    const run = async () => {
      while (!stopped) {
        try {
          await feed()
        } catch (err) {
          console.error('Webcam:', err)
          if (!stopped) setError(reason(err))
        } finally {
          stream?.getTracks().forEach((t) => t.stop())
        }
        if (!stopped) await wait(RETRY_MS)
      }
    }
    void run()
    return () => {
      stopped = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [enabled])

  return enabled ? error : null
}
