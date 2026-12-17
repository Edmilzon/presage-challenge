'use strict';

// Electron's sandboxed-preload module loader rejects not just npm subpath
// specifiers but plain Node built-ins too (require('path') itself throws
// "module not found" here), so `require('@smartspectra/node-sdk/preload')`
// can't run from inside a custom preload under sandbox: true. It only
// allows require('electron') plus Web Platform globals (MessageChannel is
// one). So instead of requiring the SDK's preload file, this inlines the
// same MessageChannel handshake it performs — '__smartspectraBridge' with
// this exact shape is the documented contract the renderer-side SDK and
// bindSmartSpectraIpc() (main process) expect.
const { contextBridge, ipcRenderer } = require('electron');

const ATTACH_CHANNEL = 'smartspectra:attach';
let port = null;
let messageListener = null;

contextBridge.exposeInMainWorld('__smartspectraBridge', {
  diagnostics: false,
  attach() {
    if (port) return;
    const channel = new MessageChannel();
    port = channel.port1;
    port.onmessage = (event) => {
      if (messageListener) messageListener(event.data);
    };
    ipcRenderer.postMessage(ATTACH_CHANNEL, null, [channel.port2]);
    port.start();
  },
  postMessage(message) {
    if (!port) throw new Error('@smartspectra/node-sdk preload bridge: postMessage before attach()');
    port.postMessage(message);
  },
  onMessage(callback) {
    messageListener = typeof callback === 'function' ? callback : null;
  },
  close() {
    if (port) { try { port.close(); } catch { /* already closed */ } port = null; }
    messageListener = null;
  },
});

contextBridge.exposeInMainWorld('vitalsApp', {
  getApiKey: () => ipcRenderer.invoke('vitals:get-api-key'),
});
