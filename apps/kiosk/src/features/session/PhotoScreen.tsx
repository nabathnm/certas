import { useEffect, useEffectEvent, useReducer, useState } from 'react'
import { SLOT_COUNT, fillEmptySlots, type Session } from '@certamen/shared'
import { api, errorMessage, sessionDesign, sessionFile } from '../../lib/api.ts'
import { BRAND, loadThumbnail } from '../../lib/compose.ts'
import { useSystemStatus } from '../../lib/hooks.ts'
import { FramePaper } from '../../ui/FramePaper.tsx'
import { MessageScreen } from '../../ui/MessageScreen.tsx'
import { Block, Button, ErrorNote, Star } from '../../ui/parts.tsx'
import { Screen } from '../../ui/Stage.tsx'
import { initialPhotoState, photoReducer } from './photo-machine.ts'
import { formatTime, useSessionTimer } from './useSessionTimer.ts'

const TIMEUP_SECONDS = 10

interface Props {
  session: Session
  /** Penyebab kamera tidak siap, bila diketahui. */
  cameraNote: string | null
  onDone: (session: Session) => void
}

export function PhotoScreen({ session, cameraNote, onDone }: Props) {
  const [state, send] = useReducer(photoReducer, initialPhotoState)
  const [reconnecting, setReconnecting] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveAttempt, setSaveAttempt] = useState(0)
  const [streamKey, setStreamKey] = useState(0)
  const status = useSystemStatus(1500)
  const { phase, slots, active, candidate, count, message } = state

  const cameraLost = status?.camera.state !== 'ready'
  // Webcam baru menyala ketika sesi dimulai; itu bukan kamera terputus.
  const [cameraSeen, setCameraSeen] = useState(false)
  if (!cameraLost && !cameraSeen) setCameraSeen(true)
  const webcamOpening = cameraLost && !cameraSeen && !cameraNote && status?.camera.webcam === true
  const running = phase === 'live' || phase === 'countdown' || phase === 'review' || phase === 'complete' || phase === 'capturing'
  const seconds = useSessionTimer(cameraLost || !running, () => send({ type: 'expire' }))

  useEffect(() => {
    if (phase !== 'countdown' || cameraLost) return
    const id = setTimeout(() => send({ type: 'tick' }), 1000)
    return () => clearTimeout(id)
  }, [phase, count, cameraLost])

  useEffect(() => {
    if (phase !== 'capturing') return
    let stopped = false
    const capture = async () => {
      const { photo } = await api.capture(session.id)
      return { name: photo, preview: await loadThumbnail(sessionFile(session.id, photo)) }
    }
    capture().then(
      (photo) => !stopped && send({ type: 'captured', photo }),
      (err: unknown) => {
        if (!stopped) send({ type: 'failed', message: errorMessage(err) })
      },
    )
    return () => {
      stopped = true
    }
  }, [phase, session.id])

  const save = useEffectEvent(async () => {
    setSaveError('')
    try {
      onDone(await api.setPhotos(session.id, fillEmptySlots(slots.map((p) => p?.name ?? null))))
    } catch (err) {
      setSaveError(errorMessage(err))
    }
  })
  useEffect(() => {
    if (phase === 'done') void save()
  }, [phase, saveAttempt])

  useEffect(() => {
    if (phase !== 'timeup') return
    const id = setTimeout(() => send({ type: 'finish' }), TIMEUP_SECONDS * 1000)
    return () => clearTimeout(id)
  }, [phase])

  const reconnect = async () => {
    setReconnecting(true)
    // Layar menutup sendiri begitu status kamera kembali siap.
    await api.reconnectCamera().catch(() => null)
    setReconnecting(false)
  }

  const filled = slots.filter(Boolean).length
  const retaking = slots[active] !== null && phase !== 'complete'
  const progress = phase === 'complete' ? `${filled} dari ${SLOT_COUNT} foto` : `Foto ${active + 1} dari ${SLOT_COUNT}`
  const heading = phase === 'review' ? `Hasil foto ${active + 1}` : retaking ? `Ulang foto ${active + 1}` : progress
  const previews = slots.map((p, i) => (candidate && i === active ? candidate.preview : (p?.preview ?? null)))

  return (
    <Screen name="sesi-foto">
      <Star x={18} y={828} size={44} color="white" />
      <Star x={1382} y={212} size={36} />
      <Block flat as="h1" tone="cocoa" x={210} y={80} size={48} px={34} py={19} rotate={-3}>
        Sesi foto
      </Block>
      <Block flat x={640} y={80} size={34} rotate={1}>
        {heading}
      </Block>
      <Block flat tone="sun" x={1100} y={80} size={48} px={34} py={19} rotate={-2}>
        <span className={`tabular-nums ${seconds <= 30 ? 'text-danger' : ''}`} role="timer">
          {formatTime(seconds)}
        </span>
      </Block>

      <div className="absolute top-[160px] left-[70px] h-[600px] w-[820px] overflow-hidden rounded-[12px] bg-ink">
        {/* Aliran tetap terpasang di semua keadaan supaya server terus memantau kamera. */}
        <img
          key={streamKey}
          alt="Live preview kamera"
          src={`/api/camera/stream?n=${streamKey}`}
          className="size-full object-cover"
          onError={() => setTimeout(() => setStreamKey((k) => k + 1), 2000)}
        />
        {phase === 'review' && candidate && (
          <img alt={`Hasil foto ${active + 1}`} src={candidate.preview} className="absolute inset-0 size-full object-cover" />
        )}
        {(phase === 'complete' || phase === 'done') && (
          <p className="absolute inset-0 flex items-center justify-center bg-ink text-[34px] font-extrabold text-stone">
            {phase === 'done' ? 'MENYIAPKAN HASIL' : 'SEMUA SLOT TERISI'}
          </p>
        )}
        {webcamOpening && (
          <p className="absolute inset-0 flex items-center justify-center text-[28px] font-extrabold text-paper">Menyalakan webcam…</p>
        )}
        {phase === 'countdown' && (
          <p className="absolute inset-0 flex items-center justify-center" aria-live="assertive">
            <span className="display rotate-[-3deg] bg-sun px-[60px] py-[10px] text-[200px] text-cocoa tabular-nums">{count}</span>
          </p>
        )}
        {phase === 'capturing' && (
          <p className="absolute inset-x-0 bottom-0 bg-ink/80 py-[18px] text-center text-[28px] font-extrabold text-paper">Tahan posisi…</p>
        )}
        {status?.camera.simulated && (
          <p className="absolute top-3 right-3 bg-danger px-3 py-1 text-[16px] font-medium text-paper">{status.camera.webcam ? 'Simulasi: webcam' : 'Kamera simulasi'}</p>
        )}
      </div>

      <div className="absolute top-[160px] left-[940px]">
        <FramePaper
          frame={session.frame}
          width={400}
          designUrl={sessionDesign(session)}
          label={BRAND}
          photos={previews}
          activeSlot={phase === 'complete' || phase === 'done' ? undefined : active}
          onSlotClick={(slot) => send({ type: 'select', slot })}
        />
      </div>

      {phase === 'live' && !webcamOpening && (
        <Button flat x={retaking ? 610 : 480} y={835} size={36} onClick={() => send({ type: 'shoot' })}>
          Ambil foto
        </Button>
      )}
      {phase === 'live' && retaking && (
        <Button flat x={350} y={835} size={36} tone="paper" onClick={() => send({ type: 'cancelRetake' })}>
          Batal ulang
        </Button>
      )}
      {phase === 'review' && (
        <>
          <Button flat x={350} y={835} size={36} tone="paper" onClick={() => send({ type: 'retake' })}>
            Retake
          </Button>
          <Button flat x={610} y={835} size={36} onClick={() => send({ type: 'accept' })}>
            Pakai foto
          </Button>
        </>
      )}
      {phase === 'complete' && (
        <Button flat x={480} y={835} size={36} onClick={() => send({ type: 'finish' })}>
          Lanjut pilih filter
        </Button>
      )}
      {(phase === 'live' || phase === 'complete') && filled > 0 && !retaking && (
        <p className="absolute top-[835px] left-[1140px] -translate-x-1/2 -translate-y-1/2 text-[20px] font-medium whitespace-nowrap text-paper">
          Sentuh foto untuk mengulangnya
        </p>
      )}
      {message && phase !== 'capturing' && !cameraLost && (
        <ErrorNote x={480} y={715}>
          {message}
        </ErrorNote>
      )}
      {saveError && (
        <>
          <ErrorNote x={480} y={715}>
            {saveError}
          </ErrorNote>
          <Button flat x={480} y={835} size={36} onClick={() => setSaveAttempt((n) => n + 1)}>
            Coba lagi
          </Button>
        </>
      )}

      {phase === 'timeup' && (
        <MessageScreen
          name="waktu-habis"
          title="Waktu habis!"
          width={835}
          message={'Slot kosong diisi dari foto ke-1,\nke-2, dan seterusnya.'}
          actions={[{ label: 'Lanjut ke filter', onClick: () => send({ type: 'finish' }) }]}
        />
      )}
      {cameraLost && status !== undefined && running && !webcamOpening && (
        <MessageScreen
          name="kamera-terputus"
          title="Kamera terputus"
          message={`${cameraNote ? `${cameraNote}\n` : ''}Timer dijeda. Mohon panggil operator.`}
          actions={[{ label: reconnecting ? 'Menyambungkan…' : 'Kamera sudah pulih', onClick: reconnect, disabled: reconnecting }]}
        />
      )}
    </Screen>
  )
}
