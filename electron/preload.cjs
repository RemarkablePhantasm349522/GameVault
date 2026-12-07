const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("gamevaultDesktop", {
  request: (action) => ipcRenderer.invoke("gamevault:request", action),
});
