import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { SESSION_SECONDS } from '@certamen/shared'

/** Hitung mundur berdasarkan jam, bukan jumlah detak, sehingga tetap akurat dan bisa dijeda. */
export function useSessionTimer(paused: boolean, onExpire: () => void): number {
  const remaining = useRef(SESSION_SECONDS * 1000)
  const [seconds, setSeconds] = useState(SESSION_SECONDS)
  const expire = useEffectEvent(onExpire)

  useEffect(() => {
    if (paused) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      remaining.current = Math.max(0, remaining.current - (now - last))
      last = now
      setSeconds(Math.ceil(remaining.current / 1000))
      if (remaining.current === 0) {
        clearInterval(id)
        expire()
      }
    }, 200)
    return () => clearInterval(id)
  }, [paused])

  return seconds
}

export function formatTime(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
