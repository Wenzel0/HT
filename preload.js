// Safe bridge between the pages and Electron (contextIsolation is ON, no node in pages)
const { contextBridge, ipcRenderer } = require('electron');
let settings = {}, dataJSON = null;
try { settings = ipcRenderer.sendSync('settings:get') || {}; dataJSON = ipcRenderer.sendSync('data:get'); } catch (e) {}
contextBridge.exposeInMainWorld('HTAPI', {
  electron: true, settings, dataJSON,
  setSettings: s => ipcRenderer.send('settings:set', s),
  saveData: json => ipcRenderer.invoke('data:set', json),
  dataPath: () => ipcRenderer.invoke('data:path'),
  listAssets: (sub, exts) => ipcRenderer.invoke('assets:list', sub, exts),
  importAsset: (sub, name, bytes) => ipcRenderer.invoke('assets:import', sub, name, bytes),
  readAsset: rel => ipcRenderer.invoke('assets:read', rel),
  toggleFullscreen: () => ipcRenderer.send('win:fullscreen'),
  relaunch: () => ipcRenderer.send('app:relaunch'),
  quit: () => ipcRenderer.send('app:quit'),
  openExternal: url => ipcRenderer.send('shell:open', url)
});
