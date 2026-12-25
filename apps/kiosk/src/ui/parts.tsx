import type { ReactNode } from 'react'
import starWhite from '../assets/star-white.svg'
import starYellow from '../assets/star-yellow.svg'

type Tone = 'cocoa' | 'paper' | 'sun' | 'danger'

const TONES: Record<Tone, string> = {
  cocoa: 'bg-cocoa text-paper',
  paper: 'bg-paper text-cocoa',
  sun: 'bg-sun text-cocoa',
  danger: 'bg-paper text-danger',
}

interface BlockProps {
  children: ReactNode
  /** Titik tengah pada kanvas 1440 x 900. */
  x: number
  y: number
  size: number
  tone?: Tone
  rotate?: number
  px?: number
  py?: number
  /** Layar sesi foto di Figma memakai blok tanpa bayangan dan spasi huruf normal. */
  flat?: boolean
}

function blockStyle({ x, y, size, rotate = 0, px = 28, py = 14, flat }: BlockProps) {
  return {
    left: x,
    top: y,
    fontSize: size,
    padding: `${py}px ${px}px`,
    transform: `translate(-50%, -50%) rotate(${rotate}deg)`,
    letterSpacing: flat ? 0 : undefined,
  }
}

const blockClass = (tone: Tone, flat?: boolean) =>
  `display absolute whitespace-nowrap ${TONES[tone]} ${flat ? '' : 'shadow-block'}`

export function Block(props: BlockProps & { as?: 'h1' | 'p' }) {
  const Tag = props.as ?? 'p'
  return (
    <Tag className={blockClass(props.tone ?? 'paper', props.flat)} style={blockStyle(props)}>
      {props.children}
    </Tag>
  )
}

/** Judul layar: blok cokelat miring. */
export function Title({ children, x = 720, y, rotate = -2 }: { children: ReactNode; x?: number; y: number; rotate?: number }) {
  return (
    <Block as="h1" tone="cocoa" x={x} y={y} size={64} px={45} py={26} rotate={rotate}>
      {children}
    </Block>
  )
}

export function Subtitle({ children, y }: { children: ReactNode; y: number }) {
  return (
    <Block x={720} y={y} size={26} rotate={1.5}>
      {children}
    </Block>
  )
}

export function Button(props: BlockProps & { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      className={`${blockClass(props.tone ?? 'sun', props.flat)} transition-[filter] active:brightness-90`}
      style={blockStyle(props)}
      onClick={props.onClick}
      disabled={props.disabled}
    >
      {props.children}
    </button>
  )
}

export function Star({ x, y, size, color = 'yellow' }: { x: number; y: number; size: number; color?: 'yellow' | 'white' }) {
  return (
    <div className="pointer-events-none absolute" style={{ left: x, top: y, width: size, height: size }}>
      <img
        alt=""
        className="absolute"
        style={{ left: '2.45%', top: 0, width: '95.1%', height: '90.45%' }}
        src={color === 'white' ? starWhite : starYellow}
      />
    </div>
  )
}

export function Stars() {
  return (
    <>
      <Star x={44} y={804} size={52} color="white" />
      <Star x={1370} y={210} size={40} />
    </>
  )
}

export function ErrorNote({ children, y = 850, x = 720 }: { children: ReactNode; x?: number; y?: number }) {
  return (
    <p
      role="alert"
      className="absolute max-w-[900px] -translate-x-1/2 -translate-y-1/2 bg-danger px-6 py-3 text-center text-[20px] font-medium text-paper"
      style={{ left: x, top: y }}
    >
      {children}
    </p>
  )
}
