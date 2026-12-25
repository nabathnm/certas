import { useState } from 'react'
import type { Session } from '@certamen/shared'
import { AdminArea } from './features/admin/AdminArea.tsx'
import { FilterScreen } from './features/session/FilterScreen.tsx'
import { FrameSelectScreen } from './features/session/FrameSelectScreen.tsx'
import { IdleGuard } from './features/session/IdleGuard.tsx'
import { PhotoScreen } from './features/session/PhotoScreen.tsx'
import { PrintScreen } from './features/session/PrintScreen.tsx'
import { ShareScreen } from './features/session/ShareScreen.tsx'
import { StartScreen } from './features/session/StartScreen.tsx'
import { api, sessionFile } from './lib/api.ts'
import { useSystemStatus } from './lib/hooks.ts'
import { useWebcamFeed } from './lib/webcam.ts'
import { PinScreen } from './ui/PinScreen.tsx'
import { Stage } from './ui/Stage.tsx'
import { WindowControls } from './ui/WindowControls.tsx'

type View =
  | { name: 'start' }
  | { name: 'admin-pin' }
  | { name: 'admin'; token: string }
  | { name: 'frames' }
  | { name: 'photo'; session: Session }
  | { name: 'filter'; session: Session }
  | { name: 'print'; session: Session; state: 'printing' | 'failed' | 'pin' }
  | { name: 'share'; session: Session }

/** Alur: awal, pilih frame, sesi foto, filter, cetak, QR. */
export default function App() {
  const [view, setView] = useState<View>({ name: 'start' })
  const status = useSystemStatus(5000)
  const hasPin = status?.admin.hasPin ?? true
  // Webcam dibuka sejak memilih frame supaya sudah siap ketika timer mulai.
  // Nilai terakhir dipertahankan ketika server sesaat tidak menjawab.
  const [usesWebcam, setUsesWebcam] = useState(false)
  if (status && status.camera.webcam !== usesWebcam) setUsesWebcam(status.camera.webcam)
  const webcamError = useWebcamFeed(usesWebcam && (view.name === 'frames' || view.name === 'photo'))
  const home = () => setView({ name: 'start' })

  const print = async (session: Session, token?: string) => {
    setView({ name: 'print', session, state: 'printing' })
    try {
      setView({ name: 'share', session: await api.print(session.id, token) })
    } catch (err) {
      console.error('Cetak gagal:', err)
      setView({ name: 'print', session, state: 'failed' })
    }
  }

  const screen = () => {
    switch (view.name) {
      case 'start':
        return <StartScreen onStart={() => setView({ name: 'frames' })} onAdmin={() => setView({ name: 'admin-pin' })} />
      case 'admin-pin':
        return (
          <PinScreen
            hasPin={hasPin}
            title="Menu admin"
            subtitle="Masukkan PIN admin"
            onSuccess={(token) => setView({ name: 'admin', token })}
            onCancel={home}
          />
        )
      case 'admin':
        return <AdminArea token={view.token} onExit={home} />
      case 'frames':
        return <FrameSelectScreen onSelect={(session) => setView({ name: 'photo', session })} />
      case 'photo':
        return <PhotoScreen cameraNote={webcamError} session={view.session} onDone={(session) => setView({ name: 'filter', session })} />
      case 'filter': {
        const { session } = view
        return <FilterScreen session={session} thumbnail={sessionFile(session.id, session.photos[0]!)} onConfirm={(s) => void print(s)} />
      }
      case 'print': {
        const { session, state } = view
        if (state === 'pin') {
          return (
            <PinScreen
              hasPin={hasPin}
              title="PIN operator"
              subtitle="Cetak ulang setelah printer diperbaiki"
              onSuccess={(token) => void print(session, token)}
              onCancel={() => setView({ ...view, state: 'failed' })}
            />
          )
        }
        return <PrintScreen session={session} failed={state === 'failed'} onReprint={() => setView({ ...view, state: 'pin' })} />
      }
      case 'share':
        return <ShareScreen session={view.session} onDone={home} />
    }
  }

  return (
    <Stage>
      {screen()}
      {(view.name === 'frames' || view.name === 'filter') && <IdleGuard key={view.name} hasPin={hasPin} onEndSession={home} />}
      <WindowControls hasPin={hasPin} />
    </Stage>
  )
}
