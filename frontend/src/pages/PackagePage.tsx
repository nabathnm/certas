// import Layout from "../components/Layout"
import PackageCard from "../components/PackageCard"
import { PACKAGES, type Package } from "../utils/packages"
import { useState } from "react"

interface PackagePageProps {
  onSelect: (pkg: Package) => void
  onBack: () => void
}

export default function PackagePage({ onSelect }: PackagePageProps) {
  const [selected, setSelected] = useState<string | null>(null)

  const handleSelect = (pkg: Package) => {
    setSelected(pkg.id)
    setTimeout(() => onSelect(pkg), 150)
  }

  return (
    <>
      <div className="pp-body">

        {/* Header */}
        <div className="pp-header">
          <span className="pp-eyebrow">Certamen Studio</span>
          <h2 className="pp-title">Pilih Paket</h2>
          <p className="pp-subtitle">Pilih jumlah foto yang kamu inginkan</p>
        </div>

        {/* Package cards */}
        <div className="pp-cards">
          {PACKAGES.map((pkg) => (
            <PackageCard
              key={pkg.id}
              pkg={pkg}
              onSelect={handleSelect}
              isSelected={selected === pkg.id}
            />
          ))}
        </div>
      </div>
    </>
  )
}