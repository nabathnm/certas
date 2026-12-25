import type { Session } from '@certamen/shared'
import { sessionFile } from '../../lib/api.ts'
import { MessageScreen } from '../../ui/MessageScreen.tsx'
import { Stars, Subtitle, Title } from '../../ui/parts.tsx'
import { Screen } from '../../ui/Stage.tsx'

interface Props {
  session: Session
  failed: boolean
  onReprint: () => void
}

export function PrintScreen({ session, failed, onReprint }: Props) {
  if (failed) {
    return (
      <MessageScreen
        name="cetak-gagal"
        title="Cetak gagal"
        message={'Panggil operator. Fotomu aman,\ntidak perlu foto ulang.'}
        actions={[{ label: 'Operator: cetak ulang', onClick: onReprint }]}
      />
    )
  }
  return (
    <Screen name="mencetak">
      <Stars />
      <Title y={129}>Sedang dicetak</Title>
      <Subtitle y={228}>Ambil cetakanmu di printer</Subtitle>
      <img
        alt="Hasil fotomu"
        src={sessionFile(session.id, session.result!)}
        className="absolute top-[300px] left-[605px] h-[345px] w-[230px] animate-pulse shadow-sheet"
      />
    </Screen>
  )
}
