import { useEffect, useState, type ReactNode } from 'react'

const WIDTH = 1440
const HEIGHT = 900
const fit = () => Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT)

/** Kanvas 1440 x 900 seperti di Figma, diskalakan agar pas di monitor mana pun. */
export function Stage({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(fit)
  useEffect(() => {
    const update = () => setScale(fit())
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return (
    <div className="fixed inset-0 overflow-hidden">
      <div
        className="absolute top-1/2 left-1/2"
        style={{ width: WIDTH, height: HEIGHT, transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  )
}

/** Satu layar penuh. Alasnya melebar ke luar 1440 x 900 untuk monitor dengan rasio lain. */
export function Screen({ children, name }: { children: ReactNode; name: string }) {
  return (
    <main className="absolute inset-0" data-screen={name}>
      <div className="cutting-mat absolute" style={{ left: -1200, top: -1200, width: 3840, height: 3300 }} />
      {children}
    </main>
  )
}
