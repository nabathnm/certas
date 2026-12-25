import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'

export function QrCode({ url, size }: { url: string; size: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!canvas.current) return
    const options = { width: size * 2, margin: 2, color: { dark: '#1C1C1C', light: '#F8F6EF' } }
    QRCode.toCanvas(canvas.current, url, options).then(() => canvas.current?.removeAttribute('style'), console.error)
  }, [url, size])
  return (
    <div className="shadow-sheet" style={{ width: size, height: size }}>
      <canvas ref={canvas} role="img" aria-label="QR untuk mengunduh foto" className="size-full" />
    </div>
  )
}
