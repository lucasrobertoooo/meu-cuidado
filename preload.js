const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jardim', {
  state: {
    get: () => ipcRenderer.invoke('state:get'),
    set: (newState) => ipcRenderer.invoke('state:set', newState),
    patch: (patch) => ipcRenderer.invoke('state:patch', patch)
  },
  notify: (title, body) => ipcRenderer.invoke('notify', { title, body }),
  reminders: {
    get: () => ipcRenderer.invoke('reminders:get'),
    set: (reminders) => ipcRenderer.invoke('reminders:set', reminders),
    toggle: (id) => ipcRenderer.invoke('reminders:toggle', id),
    setTimes: (id, times) => ipcRenderer.invoke('reminders:setTimes', { id, times }),
    snoozeAll: (minutes) => ipcRenderer.invoke('reminders:snoozeAll', minutes),
    snoozeUntilTonight: () => ipcRenderer.invoke('reminders:snoozeUntilTonight'),
    fireNow: (id) => ipcRenderer.invoke('reminders:fireNow', id),
    testIn: (id, seconds) => ipcRenderer.invoke('reminders:testIn', { id, seconds }),
    nextInfo: () => ipcRenderer.invoke('reminders:nextInfo'),
    onChanged: (cb) => ipcRenderer.on('reminders:changed', cb),
    onFired: (cb) => ipcRenderer.on('reminder:fired', (_e, data) => cb(data))
  },
  app: {
    version: () => ipcRenderer.invoke('app:version'),
    openGuide: () => ipcRenderer.invoke('app:openGuide'),
    userDataPath: () => ipcRenderer.invoke('app:userDataPath'),
    isPackaged: () => ipcRenderer.invoke('app:isPackaged'),
    relaunch: () => ipcRenderer.invoke('app:relaunch')
  },
  behavior: {
    get: () => ipcRenderer.invoke('behavior:get'),
    set: (behavior) => ipcRenderer.invoke('behavior:set', behavior)
  },
  data: {
    clearHistory: () => ipcRenderer.invoke('data:clearHistory'),
    resetAll: () => ipcRenderer.invoke('data:resetAll'),
    export: () => ipcRenderer.invoke('data:export'),
    import: () => ipcRenderer.invoke('data:import')
  },
  sync: {
    getTreinoStatus: () => ipcRenderer.invoke('sync:getTreinoStatus'),
    openTreino: () => ipcRenderer.invoke('sync:openTreino'),
    testPublish: () => ipcRenderer.invoke('sync:testPublish'),
    onInbox: (cb) => ipcRenderer.on('inbox:events', (_e, events) => cb(events)),
    consumeInbox: (ids) => ipcRenderer.invoke('inbox:consumed', ids)
  },
  pluggy: {
    hasSecret:  () => ipcRenderer.invoke('pluggy:hasSecret'),
    saveSecret: (clientId, clientSecret) => ipcRenderer.invoke('pluggy:saveSecret', { clientId, clientSecret }),
    connect:    () => ipcRenderer.invoke('pluggy:connect'),
    syncNow:    () => ipcRenderer.invoke('pluggy:syncNow'),
    status:     () => ipcRenderer.invoke('pluggy:status'),
    items:      () => ipcRenderer.invoke('pluggy:items'),
    purge:      () => ipcRenderer.invoke('pluggy:purge'),
    onChanged:  (cb) => ipcRenderer.on('fin:changed', () => cb())
  },
  win: {
    setMode: (mode) => ipcRenderer.invoke('window:setMode', mode),
    getMode: () => ipcRenderer.invoke('window:getMode'),
    onModeChanged: (cb) => ipcRenderer.on('window:modeChanged', (_e, mode) => cb(mode)),
    setAlwaysOnTop: (val) => ipcRenderer.invoke('window:setAlwaysOnTop', val),
    getAlwaysOnTop: () => ipcRenderer.invoke('window:getAlwaysOnTop'),
    close: () => ipcRenderer.invoke('window:close'),
    resetSize: () => ipcRenderer.invoke('window:resetSize'),
    dragStart: (ox, oy) => ipcRenderer.send('window:dragStart', { ox, oy }),
    dragMove: () => ipcRenderer.send('window:dragMove'),
    dragEnd: () => ipcRenderer.send('window:dragEnd')
  }
});
