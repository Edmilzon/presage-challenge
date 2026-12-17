'use strict';

require('dotenv').config();

const path = require('path');
const { app, BrowserWindow, session, ipcMain } = require('electron');
const { bindSmartSpectraIpc } = require('@smartspectra/node-sdk/main');

function createWindow() {
  const win = new BrowserWindow({
    width: 1000,
    height: 720,
    backgroundColor: '#0b0e14',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  bindSmartSpectraIpc(win);

  // Only this bundled page should ever get a camera grant, and only video
  // (the SDK never needs the mic), so a copy of this app loading remote
  // content later can't inherit a broader permission by accident.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  win.loadFile(path.join(__dirname, '..', 'public', 'index.html'));
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => {
    const url = (details && details.requestingUrl) || (wc && wc.getURL()) || '';
    const mediaTypes = (details && details.mediaTypes) || [];
    const videoOnly = mediaTypes.length === 1 && mediaTypes[0] === 'video';
    callback(permission === 'media' && videoOnly && url.startsWith('file://'));
  });

  // The renderer is sandboxed and never sees process.env directly, so it
  // asks for the key over IPC instead of having it baked into the bundle.
  ipcMain.handle('vitals:get-api-key', () => process.env.SMARTSPECTRA_API_KEY || '');

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
