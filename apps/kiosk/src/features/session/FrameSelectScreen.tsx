import { useEffect, useState } from 'react'
import type { Frame, Session } from '@certamen/shared'
import { api, errorMessage, frameDesign } from '../../lib/api.ts'
import { FramePaper } from '../../ui/FramePaper.tsx'
import { ErrorNote, Stars, Subtitle, Title } from '../../ui/parts.tsx'
import { Screen } from '../../ui/Stage.tsx'

export function FrameSelectScreen({ onSelect }: { onSelect: (session: Session) => void }) {
  const [frames, setFrames] = useState<Frame[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api.frames().then(setFrames, (err) => setError(errorMessage(err)))
  }, [])

  const select = async (frame: Frame) => {
    if (busy) return
    setBusy(true)
    try {
      onSelect(await api.startSession(frame.id))
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Screen name="pilih-frame">
      <Stars />
      <Title y={110}>Pilih frame</Title>
      <Subtitle y={228}>Timer 5 menit mulai setelah frame dipilih</Subtitle>
      <div className="absolute top-[270px] left-[60px] flex w-[1300px] justify-center-safe gap-[70px] overflow-x-auto px-[20px] py-[20px]">
        {frames?.map((frame) => (
          <button
            key={frame.id}
            type="button"
            className="flex shrink-0 flex-col items-center gap-[14px]"
            onClick={() => select(frame)}
            disabled={busy}
            aria-label={`Pilih frame ${frame.name}`}
          >
            <FramePaper frame={frame} width={240} designUrl={frameDesign(frame)} label={frame.name} />
            {frame.design && <span className="display text-[20px] text-paper">{frame.name}</span>}
          </button>
        ))}
      </div>
      {frames?.length === 0 && <ErrorNote y={450}>Belum ada frame aktif. Panggil operator.</ErrorNote>}
      {error && <ErrorNote>{error}</ErrorNote>}
    </Screen>
  )
}
