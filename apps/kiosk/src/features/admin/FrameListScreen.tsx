import { useEffect, useRef, useState } from 'react'
import type { Frame } from '@certamen/shared'
import { api, errorMessage, frameDesign } from '../../lib/api.ts'
import { FramePaper } from '../../ui/FramePaper.tsx'
import { Button, ErrorNote, Stars, Subtitle, Title } from '../../ui/parts.tsx'
import { Screen } from '../../ui/Stage.tsx'
import type { AdminCall } from './useAdminCall.ts'

interface Props {
  call: AdminCall
  /** Frame yang baru disimpan; daftar digeser sampai frame ini terlihat. */
  focusId?: string
  onEdit: (frame: Frame | null) => void
  onSessions: () => void
  onExit: () => void
}

export function FrameListScreen({ call, focusId, onEdit, onSessions, onExit }: Props) {
  const [frames, setFrames] = useState<Frame[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    call(api.frames).then(setFrames, (err) => setError(errorMessage(err)))
  }, [call])

  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = list.current
    const item = frames.findIndex((f) => f.id === focusId)
    const card = box?.children[item] as HTMLElement | undefined
    // scrollIntoView tidak dipakai karena ikut menggeser kanvas layar.
    if (box && card) box.scrollLeft = card.offsetLeft - (box.clientWidth - card.offsetWidth) / 2
  }, [frames, focusId])

  return (
    <Screen name="daftar-frame">
      <Stars />
      <Title y={126}>Kelola frame</Title>
      <Subtitle y={228}>Semua frame 4R dengan 6 slot</Subtitle>
      <div ref={list} className="absolute top-[260px] left-[170px] flex w-[820px] gap-[60px] overflow-x-auto px-[20px] pt-[20px] pb-[30px]">
        {frames.map((frame) => (
          <button key={frame.id} type="button" className="shrink-0" onClick={() => onEdit(frame)} aria-label={`Ubah frame ${frame.name}`}>
            <FramePaper frame={frame} width={220} designUrl={frameDesign(frame)} label={frame.name} numbered={false} />
            <span className={`mt-[18px] block text-[26px] font-medium ${frame.active ? 'text-paper' : 'text-stone'}`}>
              {frame.active ? 'Aktif' : 'Nonaktif'}
            </span>
          </button>
        ))}
      </div>
      <Button x={1170} y={440} size={28} onClick={() => onEdit(null)}>
        + Tambah frame
      </Button>
      <Button x={1170} y={540} size={28} tone="paper" onClick={onSessions}>
        QR sesi
      </Button>
      <Button x={720} y={800} size={28} tone="paper" onClick={onExit}>
        Keluar
      </Button>
      {error && <ErrorNote y={715}>{error}</ErrorNote>}
    </Screen>
  )
}
