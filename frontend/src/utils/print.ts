export function printPhotos(photos: string[]): void {
  const printArea = document.getElementById("print-area");
  if (!printArea || !photos.length) return;

  const cols = photos.length <= 2 ? photos.length : 2;
  const rows = Math.ceil(photos.length / 2);

  printArea.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},1fr);gap:8px;width:100%;height:100%;padding:16px;box-sizing:border-box;background:white;">
      ${photos.map((src) => `<img src="${src}" style="width:100%;height:100%;object-fit:cover;border-radius:4px;" />`).join("")}
    </div>`;

  setTimeout(() => window.print(), 150);
}

export function downloadPhoto(photoSrc: string, filename = "photobox.jpg"): void {
  const a = document.createElement("a");
  a.href = photoSrc;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
