import type { ReactNode } from 'react'
import { PRINT_WIDTH, type Frame } from '@certamen/shared'

interface Props {
  frame: Frame
  width: number
  designUrl: string | null
  label: string
  photos?: (string | null)[]
  numbered?: boolean
  activeSlot?: number
  onSlotClick?: (slot: number) => void
  children?: ReactNode
}

/** Lembar 4R untuk layar. Koordinat slot disimpan dalam piksel cetak lalu diskalakan. */
export function FramePaper({ frame, width, designUrl, label, photos, numbered = true, activeSlot, onSlotClick, children }: Props) {
  const k = width / PRINT_WIDTH
  const design = designUrl && <img alt="" src={designUrl} className="pointer-events-none absolute inset-0 size-full" />
  return (
    <div className="relative overflow-hidden shadow-sheet" style={{ width, height: width * 1.5, background: frame.background }}>
      {!frame.designOnTop && design}
      {frame.slots.map((s, i) => {
        const photo = photos?.[i]
        const box = { left: s.x * k, top: s.y * k, width: s.w * k, height: s.h * k }
        if (photo && onSlotClick) {
          return (
            <button key={i} type="button" className="absolute" style={box} onClick={() => onSlotClick(i)} aria-label={`Ulang foto ${i + 1}`}>
              <img alt="" src={photo} className="size-full object-cover" />
            </button>
          )
        }
        return (
          <div key={i} className="absolute flex items-center justify-center bg-stone" style={box}>
            {photo ? (
              <img alt={`Foto ${i + 1}`} src={photo} className="size-full object-cover" />
            ) : (
              numbered && (
                <span className="display text-cocoa" style={{ fontSize: width * 0.075 }}>
                  {i + 1}
                </span>
              )
            )}
          </div>
        )
      })}
      {frame.designOnTop && design}
      {!designUrl && (
        <p className="display absolute w-full -translate-y-1/2 text-center" style={{ top: '94%', fontSize: width * 0.07, color: frame.labelColor }}>
          {label}
        </p>
      )}
      {activeSlot !== undefined && frame.slots[activeSlot] && (
        <div
          className="pointer-events-none absolute border-6"
          style={{
            borderColor: frame.labelColor,
            left: frame.slots[activeSlot].x * k - 5,
            top: frame.slots[activeSlot].y * k - 5,
            width: frame.slots[activeSlot].w * k + 10,
            height: frame.slots[activeSlot].h * k + 10,
          }}
        />
      )}
      {children}
    </div>
  )
}
