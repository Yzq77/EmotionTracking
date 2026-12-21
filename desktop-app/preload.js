// Preload script for security
// This runs in a separate context before the web page loads

const { contextBridge } = require('electron');

// Expose any APIs you need to the renderer process here
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  isElectron: true
});

