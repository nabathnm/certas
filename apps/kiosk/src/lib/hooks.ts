import { useEffect, useEffectEvent, useState } from 'react'
import type { SystemStatus } from '@certamen/shared'
import { api } from './api.ts'

/** Status perangkat, diperbarui berkala. undefined = belum dicek, null = server tidak menjawab. */
export function useSystemStatus(intervalMs = 2000): SystemStatus | null | undefined {
  const [status, setStatus] = useState<SystemStatus | null>()
  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      const next = await api.status().catch(() => null)
      if (stopped) return
      setStatus(next)
      timer = setTimeout(poll, intervalMs)
    }
    void poll()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [intervalMs])
  return status
}

/** Memanggil onIdle bila layar tidak disentuh selama `seconds`. */
export function useIdle(seconds: number, enabled: boolean, onIdle: () => void) {
  const fire = useEffectEvent(onIdle)
  useEffect(() => {
    if (!enabled) return
    let timer = setTimeout(() => fire(), seconds * 1000)
    const reset = () => {
      clearTimeout(timer)
      timer = setTimeout(() => fire(), seconds * 1000)
    }
    window.addEventListener('pointerdown', reset)
    window.addEventListener('keydown', reset)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointerdown', reset)
      window.removeEventListener('keydown', reset)
    }
  }, [seconds, enabled])
}
