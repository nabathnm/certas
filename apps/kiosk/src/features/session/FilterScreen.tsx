import { useEffect, useRef, useState } from 'react'
import { FILTERS, type FilterId, type Session } from '@certamen/shared'
import { api, errorMessage } from '../../lib/api.ts'
import { drawSheet, exportJpeg, loadSheet, type Sheet } from '../../lib/compose.ts'
import { Button, ErrorNote, Stars, Title } from '../../ui/parts.tsx'
import { Screen } from '../../ui/Stage.tsx'

const TILES = [
  { x: 150, y: 260 },
  { x: 430, y: 260 },
  { x: 150, y: 440 },
  { x: 430, y: 440 },
]

export function FilterScreen({ session, thumbnail, onConfirm }: { session: Session; thumbnail: string; onConfirm: (s: Session) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [filter, setFilter] = useState<FilterId>('asli')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let stopped = false
    loadSheet(session).then(
      (loaded) => !stopped && setSheet(loaded),
      (err) => !stopped && setError(errorMessage(err)),
    )
    return () => {
      stopped = true
    }
  }, [session])

  useEffect(() => {
    if (sheet && canvas.current) drawSheet(canvas.current, sheet, FILTERS.find((f) => f.id === filter)!.css)
  }, [sheet, filter])

  const confirm = async () => {
    if (busy || !sheet || !canvas.current) return
    setBusy(true)
    setError('')
    try {
      onConfirm(await api.finish(session.id, filter, await exportJpeg(canvas.current)))
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Screen name="filter">
      <Stars />
      <Title x={400} y={129} rotate={-3}>
        Pilih filter
      </Title>
      {FILTERS.map((f, i) => (
        <button
          key={f.id}
          type="button"
          aria-pressed={filter === f.id}
          className={`absolute h-[150px] w-[240px] overflow-hidden bg-stone shadow-block ${filter === f.id ? 'outline-8 outline-sun' : ''}`}
          style={{ left: TILES[i].x, top: TILES[i].y }}
          onClick={() => setFilter(f.id)}
          disabled={busy}
        >
          <img alt="" src={thumbnail} className="absolute inset-0 size-full object-cover" style={{ filter: f.css }} />
          <span className={`display relative px-[16px] py-[6px] text-[28px] text-cocoa ${filter === f.id ? 'bg-sun' : 'bg-paper'}`}>{f.label}</span>
        </button>
      ))}
      <Button x={421} y={720} size={40} py={16} rotate={-1} onClick={confirm} disabled={busy || !sheet}>
        {busy ? 'Menyiapkan…' : 'Cetak sekarang'}
      </Button>
      <canvas ref={canvas} aria-label="Pratinjau hasil cetak" className="absolute top-[150px] left-[880px] h-[630px] w-[420px] bg-paper shadow-sheet" />
      {error && <ErrorNote>{error}</ErrorNote>}
    </Screen>
  )
}
