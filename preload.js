const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  notify: (title, body) => {
    if (typeof title !== 'string' || typeof body !== 'string') {
      return Promise.reject(new Error('Invalid arguments for notify'));
    }
    return ipcRenderer.invoke('notify', { title, body });
  },

  setAlwaysOnTop: (flag) => {
    if (typeof flag !== 'boolean') {
      return Promise.reject(new Error('setAlwaysOnTop requires a boolean'));
    }
    return ipcRenderer.invoke('set-always-on-top', flag);
  },

  getAlwaysOnTop: () => {
    return ipcRenderer.invoke('get-always-on-top');
  },
});
