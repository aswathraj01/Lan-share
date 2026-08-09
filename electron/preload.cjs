const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getHostname: () => ipcRenderer.invoke('get-hostname'),
  selectFile: () => ipcRenderer.invoke('select-file'),
  getInitialFile: () => ipcRenderer.invoke('get-initial-file'),
  onPeerDiscovered: (callback) => ipcRenderer.on('peer-discovered', (_event, peer) => callback(peer)),
  onPeerRemoved: (callback) => ipcRenderer.on('peer-removed', (_event, peerId) => callback(peerId)),
  onTransferProgress: (callback) => ipcRenderer.on('transfer-progress', (_event, progress) => callback(progress)),
  onTransferComplete: (callback) => ipcRenderer.on('transfer-complete', (_event, info) => callback(info)),
  onTransferError: (callback) => ipcRenderer.on('transfer-error', (_event, error) => callback(error)),
  onIncomingFileStart: (callback) => ipcRenderer.on('incoming-file-start', (_event, info) => callback(info)),
  onIncomingFileProgress: (callback) => ipcRenderer.on('incoming-file-progress', (_event, info) => callback(info)),
  onIncomingFileComplete: (callback) => ipcRenderer.on('incoming-file-complete', (_event, info) => callback(info)),
  sendFile: (peerIp, port, filePath, fileName) => ipcRenderer.invoke('send-file', peerIp, port, filePath, fileName)
});
