const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zynDropDesktop', {
    platform: process.platform,
    isDesktop: true,
    getInfo: () => ipcRenderer.invoke('zyndrop:get-desktop-info'),
    openDownloads: () => ipcRenderer.invoke('zyndrop:open-downloads')
});
