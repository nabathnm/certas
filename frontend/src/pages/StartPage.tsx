import { useEffect, useState } from "react"
import Button from "../components/Button"

interface StartPageProps { onStart: () => void }



export default function StartPage({ onStart }: StartPageProps) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 100)
    return () => clearTimeout(t)
  }, [])

  return (
    <>
        {/* Hero */}
        <div className={`sp-hero${visible ? " is-visible" : ""}`}>
          <div className="sp-text">
            <h1 className="sp-title">Photo<em>box</em></h1>
            <span className="sp-tagline">Studio Foto Digital</span>
          </div>
        </div>

        {/* CTA */}
        <div className={`sp-cta${visible ? " is-visible" : ""}`}>
          <Button onClick={onStart} variant="primary" size="xl">
            Mulai Sesi Foto
          </Button>
          <p className="sp-hint">Abadikan kenangan anda</p>
        </div>
    </>
  )
}