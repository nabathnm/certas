import { useEffect, useEffectEvent, useState } from 'react'
import { PIN_MAX_LENGTH, PIN_MIN_LENGTH } from '@certamen/shared'
import { api, errorMessage } from '../lib/api.ts'
import { Screen } from './Stage.tsx'
import { Button, ErrorNote, Stars, Subtitle, Title } from './parts.tsx'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK']

interface Props {
  title: string
  subtitle: string
  hasPin: boolean
  onSuccess: (token: string) => void
  onCancel: () => void
}

/** Papan angka operator. Bila PIN belum ada, layar yang sama dipakai untuk membuatnya. */
export function PinScreen({ title, subtitle, hasPin, onSuccess, onCancel }: Props) {
  const [pin, setPin] = useState('')
  const [first, setFirst] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (busy || pin.length < PIN_MIN_LENGTH) return
    if (!hasPin && first === null) {
      setFirst(pin)
      setPin('')
      return
    }
    if (!hasPin && first !== pin) {
      setError('PIN tidak sama. Ulangi dari awal.')
      setFirst(null)
      setPin('')
      return
    }
    setBusy(true)
    try {
      const { token } = await (hasPin ? api.login(pin) : api.setupPin(pin))
      onSuccess(token)
    } catch (err) {
      setError(errorMessage(err))
      setPin('')
      setBusy(false)
    }
  }

  const press = (key: string) => {
    if (key === 'OK') return void submit()
    setError('')
    if (key === '⌫') setPin((p) => p.slice(0, -1))
    else setPin((p) => (p.length < PIN_MAX_LENGTH ? p + key : p))
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (/^\d$/.test(e.key)) press(e.key)
    else if (e.key === 'Backspace') press('⌫')
    else if (e.key === 'Enter') {
      e.preventDefault()
      press('OK')
    } else if (e.key === 'Escape') onCancel()
  })
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const creating = first === null ? `Buat PIN baru, ${PIN_MIN_LENGTH} sampai ${PIN_MAX_LENGTH} angka` : 'Ketik ulang PIN baru'
  return (
    <Screen name="pin">
      <Stars />
      <Title y={126}>{hasPin ? title : 'PIN baru'}</Title>
      <Subtitle y={228}>{hasPin ? subtitle : creating}</Subtitle>
      <div className="absolute top-[260px] left-[520px] h-[540px] w-[400px] rounded-[8px] bg-paper shadow-sheet">
        <p
          className="display absolute top-[26px] w-full text-center text-[48px] text-cocoa"
          aria-label={`${pin.length} angka terisi`}
        >
          {pin ? Array(pin.length).fill('•').join(' ') : <span className="text-stone">• • • •</span>}
        </p>
        <div className="absolute top-[110px] left-[30px] grid grid-cols-[repeat(3,100px)] gap-x-[20px] gap-y-[16px]">
          {KEYS.map((key) => (
            <button
              key={key}
              type="button"
              aria-label={key === '⌫' ? 'Hapus angka' : key}
              className={`display h-[84px] text-[34px] text-cocoa active:brightness-90 ${key === 'OK' ? 'bg-sun' : 'bg-stone'}`}
              onClick={() => press(key)}
              disabled={busy || (key === 'OK' && pin.length < PIN_MIN_LENGTH)}
            >
              {key}
            </button>
          ))}
        </div>
      </div>
      <Button x={1080} y={760} size={28} tone="paper" onClick={onCancel}>
        Kembali
      </Button>
      {error && <ErrorNote>{error}</ErrorNote>}
    </Screen>
  )
}
