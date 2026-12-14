const { contextBridge, ipcRenderer } = require('electron')
const call = (channel, ...args) => ipcRenderer.invoke(channel, ...args)
contextBridge.exposeInMainWorld('desktop', {
  stream: (id, volume, offset) => call('stream', id, volume, offset),
  platform: process.platform,
  musicPane: (action, box) => call('music-pane', action, box),
  onMusic: (fn) => {
    const handler = (_e, action, v) => fn(action, v)
    ipcRenderer.on('music-event', handler)
    return () => ipcRenderer.removeListener('music-event', handler)
  },
  control: (fn) => ipcRenderer.on('transport', (_e, action) => fn(action)),
  account: (p, a, id) => call('account', p, a, id),
  mini: (v) => call('mini', !!v),
  lyrics: (song) => call('lyrics', song),
  packs: (...args) => call('packs', ...args),
  translate: (...args) => call('translate', ...args),
  offline: (action, t) => call('offline', action, t),
})
