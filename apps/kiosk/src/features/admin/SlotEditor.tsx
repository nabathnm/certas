import { useRef, type PointerEvent } from 'react'
import { PRINT_HEIGHT, PRINT_WIDTH, type Slot } from '@certamen/shared'

const MIN = 100
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)))

interface Drag {
  index: number
  resize: boolean
  startX: number
  startY: number
  /** Piksel cetak per piksel layar, sudah termasuk skala monitor. */
  ratio: number
  slot: Slot
}

/** Lapisan di atas FramePaper: geser slot untuk memindah, tarik sudut kanan bawah untuk ukuran. */
export function SlotEditor({ slots, onChange }: { slots: Slot[]; onChange: (slots: Slot[]) => void }) {
  const root = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)

  const start = (e: PointerEvent, index: number, resize: boolean) => {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const ratio = PRINT_WIDTH / root.current!.getBoundingClientRect().width
    drag.current = { index, resize, startX: e.clientX, startY: e.clientY, ratio, slot: slots[index] }
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = (e.clientX - d.startX) * d.ratio
    const dy = (e.clientY - d.startY) * d.ratio
    const { x, y, w, h } = d.slot
    const slot = d.resize
      ? { x, y, w: clamp(w + dx, MIN, PRINT_WIDTH - x), h: clamp(h + dy, MIN, PRINT_HEIGHT - y) }
      : { x: clamp(x + dx, 0, PRINT_WIDTH - w), y: clamp(y + dy, 0, PRINT_HEIGHT - h), w, h }
    onChange(slots.map((s, i) => (i === d.index ? slot : s)))
  }
  const end = () => {
    drag.current = null
  }

  return (
    <div ref={root} className="absolute inset-0">
      {slots.map((s, i) => (
        <div
          key={i}
          data-slot={i + 1}
          className="absolute flex cursor-move touch-none items-center justify-center border-4 border-danger bg-paper/40"
          style={{
            left: `${(s.x / PRINT_WIDTH) * 100}%`,
            top: `${(s.y / PRINT_HEIGHT) * 100}%`,
            width: `${(s.w / PRINT_WIDTH) * 100}%`,
            height: `${(s.h / PRINT_HEIGHT) * 100}%`,
          }}
          onPointerDown={(e) => start(e, i, false)}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        >
          <span className="display text-[34px] text-danger">{i + 1}</span>
          <span
            data-handle={i + 1}
            className="absolute right-0 bottom-0 size-[32px] cursor-nwse-resize touch-none bg-danger"
            onPointerDown={(e) => start(e, i, true)}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          />
        </div>
      ))}
    </div>
  )
}
