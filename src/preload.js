'use strict';

// Sets up window.__smartspectraBridge for the renderer-side SDK.
require('@smartspectra/node-sdk/preload');

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vitalsApp', {
  getApiKey: () => ipcRenderer.invoke('vitals:get-api-key'),
});
