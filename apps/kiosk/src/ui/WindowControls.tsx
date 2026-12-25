import { useState } from 'react'
import { desktop, type DesktopBridge } from '../lib/desktop.ts'
import { PinScreen } from './PinScreen.tsx'

const CONTROLS: { icon: string; label: string; action: keyof DesktopBridge }[] = [
  { icon: '_', label: 'Kecilkan', action: 'minimize' },
  { icon: '□', label: 'Layar penuh', action: 'toggleFullscreen' },
  { icon: '×', label: 'Tutup aplikasi', action: 'close' },
]

/** Tombol jendela meminta PIN agar pengunjung tidak keluar ke Windows. */
export function WindowControls({ hasPin }: { hasPin: boolean }) {
  const [pending, setPending] = useState<keyof DesktopBridge | null>(null)
  if (!desktop) return null
  const run = (action: keyof DesktopBridge) => {
    setPending(null)
    desktop?.[action]()
  }
  return (
    <>
      <div className="absolute top-[30px] left-[1260px] flex gap-[8px]">
        {CONTROLS.map((c) => (
          <button
            key={c.action}
            type="button"
            aria-label={c.label}
            className="display flex size-[42px] items-center justify-center bg-sun text-[24px] text-cocoa active:brightness-90"
            onClick={() => (hasPin ? setPending(c.action) : run(c.action))}
          >
            {c.icon}
          </button>
        ))}
      </div>
      {pending && (
        <PinScreen
          hasPin
          title="PIN operator"
          subtitle="Hanya operator yang bisa mengatur jendela"
          onSuccess={() => run(pending)}
          onCancel={() => setPending(null)}
        />
      )}
    </>
  )
}
