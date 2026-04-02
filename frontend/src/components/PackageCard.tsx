import type { Package } from "../utils/packages";

interface PackageCardProps {
  pkg: Package;
  onSelect: (pkg: Package) => void;
  isSelected: boolean;
}

export default function PackageCard({ pkg, onSelect, isSelected }: PackageCardProps) {
  return (
    <button
      onClick={() => onSelect(pkg)}
      
      style={{ width: "260px" }}
    >

      <div
        className="relative w-full overflow-hidden bg-stone-100 border border-stone-200"
        style={{ aspectRatio: pkg.count === 6 ? "2/3" : "3/4" }}
      >
        <img
          src={pkg.frameAsset}
          alt={`Frame ${pkg.count} foto`}
          className="w-full h-full object-cover"
        />
      </div>
    </button>
  );
}