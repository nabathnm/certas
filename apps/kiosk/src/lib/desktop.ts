/** Jembatan ke jendela Electron. Kosong bila dibuka lewat browser biasa. */
export interface DesktopBridge {
  minimize(): void
  toggleFullscreen(): void
  close(): void
}

declare global {
  interface Window {
    certamen?: DesktopBridge
  }
}

export const desktop = window.certamen
