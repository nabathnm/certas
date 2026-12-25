import type { Frame } from '@certamen/shared'
import { DEFAULT_SLOTS } from '@certamen/shared'
import { FramePaper } from '../../ui/FramePaper.tsx'
import { Block, Button, Star, Stars } from '../../ui/parts.tsx'
import { Screen } from '../../ui/Stage.tsx'

const DECORATION: Frame = {
  id: 'hiasan',
  name: 'momen',
  active: false,
  background: '#F8F6EF',
  labelColor: '#6E4B31',
  design: null,
  designOnTop: false,
  slots: DEFAULT_SLOTS,
}

export function StartScreen({ onStart, onAdmin }: { onStart: () => void; onAdmin: () => void }) {
  return (
    <Screen name="awal">
      <Stars />
      <Block as="h1" tone="cocoa" x={680} y={245} size={170} px={65} py={24} rotate={-6}>
        Certamen
      </Block>
      <Block tone="sun" x={520} y={490} size={130} px={49} py={18} rotate={2}>
        photo
      </Block>
      <Block x={935} y={500} size={130} px={49} py={18} rotate={4}>
        booth
      </Block>
      <p className="display absolute top-[648px] left-[720px] -translate-x-1/2 -translate-y-1/2 rotate-4 text-[28px] whitespace-nowrap text-paper">
        abadikan momenmu di sini
      </p>
      <Star x={1180} y={100} size={60} />
      <Star x={170} y={600} size={44} />
      <div className="absolute top-[560px] left-[1200px]">
        <FramePaper frame={DECORATION} width={180} designUrl={null} label="momen" numbered={false} />
      </div>
      <Button x={720} y={790} size={52} px={36} py={21} rotate={-1} onClick={onStart}>
        Mulai
      </Button>
      <Button x={100} y={56} size={18} tone="paper" onClick={onAdmin}>
        admin
      </Button>
    </Screen>
  )
}
