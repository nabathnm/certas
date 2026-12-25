import { useEffect, useState } from 'react'
import type { Session } from '@certamen/shared'
import { api, errorMessage, sessionFile } from '../../lib/api.ts'
import { Button, ErrorNote, Stars, Title } from '../../ui/parts.tsx'
import { QrCode } from '../../ui/QrCode.tsx'
import { Screen } from '../../ui/Stage.tsx'
import type { AdminCall } from './useAdminCall.ts'

const TIME = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

function uploadLabel(session: Session) {
  if (session.upload === 'done') return 'Sudah diunggah'
  return session.shareUrl ? 'Menunggu unggah' : 'Menunggu internet untuk QR'
}

/** Memberi QR kepada pengunjung yang sesinya selesai saat offline. */
export function SessionListScreen({ call, onClose }: { call: AdminCall; onClose: () => void }) {
  const [sessions, setSessions] = useState<Session[] | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = () => call(api.finishedSessions).then(setSessions, (err) => setError(errorMessage(err)))
    void load()
    const id = setInterval(load, 5000)
    return () => clearInterval(id)
  }, [call])

  const selected = sessions?.find((s) => s.id === selectedId)
  return (
    <Screen name="qr-sesi">
      <Stars />
      <Title y={126}>QR sesi</Title>
      <div className="absolute top-[230px] left-[150px] flex h-[500px] w-[620px] flex-col gap-[14px] overflow-y-auto p-[10px]">
        {sessions?.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`flex shrink-0 items-center gap-[20px] p-[12px] text-left text-cocoa ${s.id === selectedId ? 'bg-sun' : 'bg-paper'}`}
            onClick={() => setSelectedId(s.id)}
          >
            <img alt="" loading="lazy" src={sessionFile(s.id, s.result!)} className="h-[90px] w-[60px]" />
            <span>
              <span className="display block text-[24px]">{TIME.format(new Date(s.createdAt))}</span>
              <span className="text-[20px] font-medium">{uploadLabel(s)}</span>
            </span>
          </button>
        ))}
        {sessions?.length === 0 && <p className="text-[24px] font-medium text-paper">Belum ada sesi selesai.</p>}
      </div>
      <div className="absolute top-[240px] left-[850px] flex size-[420px] items-center justify-center bg-paper p-8 text-center text-[24px] font-medium text-cocoa">
        {selected?.shareUrl ? (
          <QrCode url={selected.shareUrl} size={380} />
        ) : selected ? (
          'QR muncul di sini setelah internet tersambung.'
        ) : (
          'Pilih sesi untuk menampilkan QR.'
        )}
      </div>
      <Button x={720} y={800} size={28} tone="paper" onClick={onClose}>
        Kembali
      </Button>
      {error && <ErrorNote>{error}</ErrorNote>}
    </Screen>
  )
}
