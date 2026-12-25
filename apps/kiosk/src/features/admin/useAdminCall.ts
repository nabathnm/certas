import { useCallback, useRef, useState } from 'react'
import { RequestError } from '../../lib/api.ts'

/** Menjalankan permintaan admin dengan token yang berlaku. */
export type AdminCall = <T>(action: (token: string) => Promise<T>) => Promise<T>

interface Login {
  done: Promise<void>
  resolve: () => void
  reject: (reason: unknown) => void
}

function waitForLogin(): Login {
  let resolve!: Login['resolve']
  let reject!: Login['reject']
  const done = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { done, resolve, reject }
}

/**
 * Login admin habis setelah 15 menit diam atau ketika server berjalan ulang.
 * Permintaan yang ditolak karena itu menunggu PIN lalu diulang, sehingga layar
 * yang sedang dibuka tidak kehilangan isinya.
 */
export function useAdminCall(initialToken: string) {
  const token = useRef(initialToken)
  const login = useRef<Login | null>(null)
  const [needsPin, setNeedsPin] = useState(false)

  const call: AdminCall = useCallback(async (action) => {
    for (;;) {
      const used = token.current
      try {
        return await action(used)
      } catch (err) {
        if (!(err instanceof RequestError) || err.code !== 'PIN_REQUIRED') throw err
        // Permintaan lain bisa sudah masuk lagi lebih dulu; cukup ulangi dengan token barunya.
        if (token.current !== used) continue
        login.current ??= waitForLogin()
        setNeedsPin(true)
        await login.current.done
      }
    }
  }, [])

  const close = () => {
    const pending = login.current
    login.current = null
    setNeedsPin(false)
    return pending
  }
  return {
    call,
    needsPin,
    signIn: (next: string) => {
      token.current = next
      close()?.resolve()
    },
    cancel: () => close()?.reject(new RequestError('PIN_REQUIRED', 'Belum tersimpan. Masukkan PIN untuk melanjutkan.')),
  }
}
