const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jardimConnect', {
  itemConnected: (id) => ipcRenderer.invoke('pluggy:itemConnected', id)
});
