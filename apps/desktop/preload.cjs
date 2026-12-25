const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('certamen', {
  minimize: () => ipcRenderer.send('window:minimize'),
  toggleFullscreen: () => ipcRenderer.send('window:fullscreen'),
  close: () => ipcRenderer.send('window:close'),
})
