import { useEffect, useState } from 'react'
import type { Session } from '@certamen/shared'
import { api } from '../../lib/api.ts'
import { useIdle, useSystemStatus } from '../../lib/hooks.ts'
import { MessageScreen } from '../../ui/MessageScreen.tsx'
import { Button, Stars, Subtitle, Title } from '../../ui/parts.tsx'
import { QrCode } from '../../ui/QrCode.tsx'
import { Screen } from '../../ui/Stage.tsx'

const IDLE_SECONDS = 90

export function ShareScreen({ session: initial, onDone }: { session: Session; onDone: () => void }) {
  const [session, setSession] = useState(initial)
  const status = useSystemStatus()
  // Foto sudah tersimpan, jadi aman kembali ke awal bila pengunjung pergi.
  useIdle(IDLE_SECONDS, true, onDone)

  const finished = session.upload === 'done'
  useEffect(() => {
    if (finished) return
    const id = setInterval(() => void api.session(initial.id).then(setSession, () => {}), 2000)
    return () => clearInterval(id)
  }, [initial.id, finished])

  if (!status) return <Screen name="qr-memuat">{null}</Screen>

  const { shareUrl } = session
  if (!shareUrl) {
    const preparing = status.cloud.online
    return (
      <MessageScreen
        name="qr-menyusul"
        title={preparing ? 'Menyiapkan QR' : 'QR menyusul'}
        message={preparing ? 'Tunggu sebentar.' : 'Fotomu aman tersimpan. Minta QR ke operator setelah internet tersambung.'}
        actions={[{ label: 'Selesai', onClick: onDone }]}
      />
    )
  }
  if (!finished && !status.cloud.online) {
    return (
      <MessageScreen
        name="offline"
        title="Sedang offline"
        message="Scan QR sekarang. Foto muncul setelah aplikasi online dan selesai mengunggah."
        actions={[{ label: 'Selesai', onClick: onDone }]}
      >
        <div className="absolute top-[390px] left-[1120px]">
          <QrCode url={shareUrl} size={230} />
        </div>
      </MessageScreen>
    )
  }
  return (
    <Screen name="qr">
      <Stars />
      <Title y={134}>Simpan versi digital</Title>
      <Subtitle y={228}>Scan, unduh, dan bagikan ke teman</Subtitle>
      <div className="absolute top-[280px] left-[530px]">
        <QrCode url={shareUrl} size={380} />
      </div>
      <p className="absolute top-[700px] left-[720px] -translate-x-1/2 -translate-y-1/2 text-[26px] font-medium whitespace-nowrap text-paper">
        {finished ? 'Foto siap diunduh.' : 'Foto sedang diunggah.'} Tersimpan 14 hari.
      </p>
      <Button x={720} y={800} size={40} py={16} onClick={onDone}>
        Selesai
      </Button>
    </Screen>
  )
}
