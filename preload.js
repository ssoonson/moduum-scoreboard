// 화면(app.js)이 창(main.js)에 신호를 보낼 수 있게 해 주는 안전한 통로
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sidebar', {
  expand: (height) => ipcRenderer.send('expand', height),
  collapse: () => ipcRenderer.send('collapse'),
  setFocusable: (focusable) => ipcRenderer.send('set-focusable', focusable),
  quit: () => ipcRenderer.send('quit'),
  getMonitor: () => ipcRenderer.invoke('get-monitor'),
  setMonitor: (which) => ipcRenderer.send('set-monitor', which),
  onMonitorState: (callback) => ipcRenderer.on('monitor-state', (_e, state) => callback(state)),
  onPeek: (callback) => ipcRenderer.on('peek', () => callback()),
});
