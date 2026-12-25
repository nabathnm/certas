import type { ReactNode } from 'react'
import { Screen } from './Stage.tsx'
import { Block, Button, Stars } from './parts.tsx'

interface Props {
  name: string
  title: string
  message: string
  /** Lebar kotak pesan; Figma memakai 700, dan 835 untuk "Waktu habis!". */
  width?: number
  actions: { label: string; onClick: () => void; disabled?: boolean; secondary?: boolean }[]
  children?: ReactNode
}

/** Pola layar kondisi khusus (K2 sampai K8 di Figma). */
export function MessageScreen({ name, title, message, width = 700, actions, children }: Props) {
  const spread = actions.length > 1 ? 380 : 0
  return (
    <Screen name={name}>
      <Stars />
      <Block as="h1" tone="cocoa" x={720} y={332} size={70} px={49} py={28} rotate={-3}>
        {title}
      </Block>
      <div
        className="absolute top-[425px] flex h-[160px] -translate-x-1/2 items-center justify-center rounded-[8px] bg-paper px-16"
        style={{ left: 720, width }}
      >
        <p className="text-center text-[28px] leading-[34px] font-medium text-balance whitespace-pre-line text-cocoa">{message}</p>
      </div>
      {actions.map((a, i) => (
        <Button
          key={a.label}
          x={720 + (i - (actions.length - 1) / 2) * spread}
          y={720}
          size={32}
          tone={a.secondary ? 'paper' : 'sun'}
          onClick={a.onClick}
          disabled={a.disabled}
        >
          {a.label}
        </Button>
      ))}
      {children}
    </Screen>
  )
}
