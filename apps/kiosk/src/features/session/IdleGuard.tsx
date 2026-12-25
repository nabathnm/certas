import { useEffect, useEffectEvent, useState } from 'react'
import { useIdle } from '../../lib/hooks.ts'
import { MessageScreen } from '../../ui/MessageScreen.tsx'
import { PinScreen } from '../../ui/PinScreen.tsx'

const IDLE_SECONDS = 60
const ANSWER_SECONDS = 30

/** Untuk layar tanpa timer: bertanya bila pengunjung diam, lalu memanggil operator. */
export function IdleGuard({ hasPin, onEndSession }: { hasPin: boolean; onEndSession: () => void }) {
  const [step, setStep] = useState<'none' | 'asking' | 'operator' | 'pin-resume' | 'pin-end'>('none')
  useIdle(IDLE_SECONDS, step === 'none', () => setStep('asking'))

  const giveUp = useEffectEvent(() => setStep('operator'))
  useEffect(() => {
    if (step !== 'asking') return
    const id = setTimeout(() => giveUp(), ANSWER_SECONDS * 1000)
    return () => clearTimeout(id)
  }, [step])

  if (step === 'none') return null
  if (step === 'asking') {
    return (
      <MessageScreen
        name="masih-di-sana"
        title="Masih di sana?"
        message="Sesi sudah dibayar. Pilih lanjut agar sesimu tidak hilang."
        actions={[
          { label: 'Ya, lanjut', onClick: () => setStep('none') },
          { label: 'Tidak', onClick: () => setStep('operator'), secondary: true },
        ]}
      />
    )
  }
  if (step === 'operator') {
    return (
      <MessageScreen
        name="operator-dipanggil"
        title="Memanggil operator"
        message="Mohon tunggu sebentar."
        actions={[
          { label: 'Operator: kembali', onClick: () => setStep('pin-resume') },
          { label: 'Operator: akhiri sesi', onClick: () => setStep('pin-end'), secondary: true },
        ]}
      />
    )
  }
  return (
    <PinScreen
      hasPin={hasPin}
      title="PIN operator"
      subtitle={step === 'pin-resume' ? 'Lanjutkan sesi ini' : 'Akhiri sesi dan kembali ke layar awal'}
      onSuccess={() => (step === 'pin-resume' ? setStep('none') : onEndSession())}
      onCancel={() => setStep('operator')}
    />
  )
}
