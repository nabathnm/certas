import { useState } from "react";
import type { Package } from "./utils/packages";

import StartPage from "./pages/StartPage";
import PackagePage from "./pages/PackagePage";
import CameraPage from "./pages/CameraPage";
import PreviewPage from "./pages/PreviewPage";

type Page =
  | "start"
  | "package"
  | "camera"
  | "preview";

export default function App() {
  const [page, setPage] = useState<Page>("start");
  const [selectedPackage, setSelectedPackage] = useState<Package | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);

  const navigate = (target: Page) => setPage(target);

  const resetSession = () => {
    setSelectedPackage(null);
    setPhotos([]);
    setCurrentPhotoIndex(0);
  };

  const handlePackageSelect = (pkg: Package) => {
    setSelectedPackage(pkg);
    setPhotos([]);
    setCurrentPhotoIndex(0);
    navigate("camera");
  };

  const handlePhotoTaken = (imageData: string) => {
    if (!selectedPackage) return;
    const updatedPhotos = [...photos, imageData];
    setPhotos(updatedPhotos);
    if (updatedPhotos.length < selectedPackage.count) {
      setCurrentPhotoIndex(updatedPhotos.length);
    } else {
      navigate("preview");
    }
  };

  const handleRetakePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setCurrentPhotoIndex(index);
  };

  const handleRetake = () => {
    setPhotos([]);
    setCurrentPhotoIndex(0);
    navigate("camera");
  };

  const handleRestart = () => {
    resetSession();
    navigate("start");
  };

  return (
    <div className="film-grain h-screen w-screen overflow-hidden">
      {page === "start" && (
        <StartPage onStart={() => navigate("package")} />
      )}

      {page === "package" && (
        <PackagePage
          onSelect={handlePackageSelect}
          onBack={() => navigate("camera")}
        />
      )}

      {page === "camera" && selectedPackage && (
        <CameraPage
          photoIndex={currentPhotoIndex}
          totalPhotos={selectedPackage.count}
          photos={photos}
          onPhotoTaken={handlePhotoTaken}
          onRetakePhoto={handleRetakePhoto}
          onComplete={() => navigate("preview")}
        />
      )}

      {page === "preview" && selectedPackage && (
        <PreviewPage
          photos={photos}
          pkg={selectedPackage}
          onRetake={handleRetake}
          onRestart={handleRestart}
        />
      )}
    </div>
  );
}