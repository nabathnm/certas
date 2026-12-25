import { useState } from 'react'
import type { Frame } from '@certamen/shared'
import { PinScreen } from '../../ui/PinScreen.tsx'
import { FrameEditorScreen } from './FrameEditorScreen.tsx'
import { FrameListScreen } from './FrameListScreen.tsx'
import { SessionListScreen } from './SessionListScreen.tsx'
import { useAdminCall } from './useAdminCall.ts'

type View = { name: 'list'; savedId?: string } | { name: 'edit'; frame: Frame | null } | { name: 'sessions' }

export function AdminArea({ token, onExit }: { token: string; onExit: () => void }) {
  const [view, setView] = useState<View>({ name: 'list' })
  const { call, needsPin, signIn, cancel } = useAdminCall(token)
  const list = (savedId?: string) => setView({ name: 'list', savedId })

  const screen = () => {
    if (view.name === 'edit') return <FrameEditorScreen call={call} frame={view.frame} onClose={list} />
    if (view.name === 'sessions') return <SessionListScreen call={call} onClose={() => list()} />
    return (
      <FrameListScreen
        call={call}
        focusId={view.savedId}
        onEdit={(frame) => setView({ name: 'edit', frame })}
        onSessions={() => setView({ name: 'sessions' })}
        onExit={onExit}
      />
    )
  }

  return (
    <>
      {/* inert: angka PIN dari keyboard tidak ikut terketik di kolom nama frame. */}
      <div inert={needsPin}>{screen()}</div>
      {needsPin && (
        <PinScreen
          hasPin
          title="Masuk lagi"
          subtitle={view.name === 'edit' ? 'Perubahan frame masih ada' : 'Masukkan PIN admin'}
          onSuccess={signIn}
          onCancel={() => {
            cancel()
            // Hanya editor yang punya isian untuk dipertahankan.
            if (view.name !== 'edit') onExit()
          }}
        />
      )}
    </>
  )
}
