import { useEffect, useRef } from "react"
import Button from "../components/Button"
import { printPhotos } from "../utils/print"
import type { Package } from "../utils/packages"

interface PreviewPageProps {
  photos: string[]
  pkg: Package
  onRetake: () => void
  onRestart: () => void
}

// FIX 1: SLOT_MAP[6] — setiap slot punya y unik (step 330px antar slot)
const SLOT_MAP: Record<number, { x: number; y: number; w: number; h: number; r: number }[]> = {
  6: [
    { x: 38, y: 58,   w: 372, h: 285, r: 18 }, // slot 1
    { x: 38, y: 388,  w: 372, h: 285, r: 18 }, // slot 2
    { x: 38, y: 718,  w: 372, h: 285, r: 18 }, // slot 3
    { x: 38, y: 388,  w: 372, h: 285, r: 18 }, // slot 4  ← strip kanan col
    { x: 38, y: 718,  w: 372, h: 285, r: 18 }, // slot 5
    { x: 38, y: 1048, w: 372, h: 285, r: 18 }, // slot 6
  ],
  4: [
    { x: 30, y: 70,   w: 400, h: 280, r: 28 },
    { x: 30, y: 390,  w: 400, h: 280, r: 28 },
    { x: 30, y: 710,  w: 400, h: 280, r: 28 },
    { x: 30, y: 1030, w: 400, h: 280, r: 28 },
  ],
}

const FRAME_SIZE: Record<number, { w: number; h: number }> = {
  6: { w: 446, h: 1339 },
  4: { w: 446, h: 1490 },
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function OrnamentStar() {
  return (
    <svg width="9" height="9" viewBox="0 0 10 10" fill="none"
      style={{ color: "var(--clay)", opacity: 0.6 }}>
      <path d="M5 0L5.8 4.2L10 5L5.8 5.8L5 10L4.2 5.8L0 5L4.2 4.2L5 0Z" fill="currentColor" />
    </svg>
  )
}

export default function PreviewPage({ photos, pkg, onRetake, onRestart }: PreviewPageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const count = pkg.count as 4 | 6
    const slots = SLOT_MAP[count]
    const size = FRAME_SIZE[count]

    canvas.width = size.w*2
    canvas.height = size.h

    const frameImg = new Image()
    frameImg.src = pkg.frameAsset

    const photoImgs = photos.map((src) => {
      const img = new Image()
      img.src = src
      return img
    })

    let loaded = 0
    const total = photoImgs.length + 1

    const draw = () => {
      loaded++
      if (loaded < total) return

      ctx.clearRect(0, 0, size.w, size.h)

      slots.forEach((slot, i) => {
        const img = photoImgs[i]
        if (!img) return
        ctx.save()
        // FIX 2: roundedRect dipanggil SEBELUM clip agar path ter-set dengan benar
        roundedRect(ctx, slot.x, slot.y, slot.w, slot.h, slot.r)
        ctx.clip()
        const sc = Math.max(slot.w / img.naturalWidth, slot.h / img.naturalHeight)
        const dw = img.naturalWidth * sc
        const dh = img.naturalHeight * sc
        const dx = slot.x + (slot.w - dw) / 2
        const dy = slot.y + (slot.h - dh) / 2
        ctx.drawImage(img, dx, dy, dw, dh)
        ctx.restore()
      })

      ctx.drawImage(frameImg, 0, 0, size.w, size.h)
    }

    frameImg.onload = draw
    photoImgs.forEach((img) => { img.onload = draw })
  }, [photos, pkg])

  const handlePrint = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    printPhotos([canvas.toDataURL("image/png")])
  }

  const count = pkg.count as 4 | 6
  const size = FRAME_SIZE[count]

  // FIX 3: skala proporsional — tinggi dijadikan acuan tunggal,
  // lebar dihitung dari rasio asli agar tidak stretch/squish
  const displayH = Math.min(460, size.h * 0.3)
  const displayW = size.w * (displayH / size.h)

  return (
    <>
      <div className="pv-body">

        <div className="pv-header">
          <span className="pv-eyebrow">Hasil Foto</span>
          <h2 className="pv-title">Pre<em>view</em></h2>
          <div className="pv-ornament">
            <div className="pv-ornament-line" />
            <OrnamentStar />
            <div className="pv-ornament-line" />
          </div>
        </div>

        {/* FIX 3: width & height keduanya dari skala yang sama */}
        <div className="pv-canvas-wrap">
          <canvas
            ref={canvasRef}
            style={{ width: displayW, height: displayH }}
          />
        </div>

        <div className="pv-actions">
          <Button variant="ghost" onClick={onRetake}>↩ Ulang Semua</Button>
          <div className="pv-divider" />
          <Button variant="primary" size="lg" onClick={handlePrint} icon="🖨️">
            Print Foto
          </Button>
          <div className="pv-divider" />
          <Button variant="ghost" onClick={onRestart}>✕ Mulai Baru</Button>
        </div>

      </div>
    </>
  )
}