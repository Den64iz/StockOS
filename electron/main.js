const { app, BrowserWindow } = require('electron');
const path = require('path');

// Store DB in user data folder so it survives app updates
process.env.STOCKOS_DB_DIR = path.join(app.getPath('userData'), 'data');

let mainWindow;
let server;

function startBackend() {
  const backend = require('../backend/index');
  server = backend.server;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'StockOS',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    backgroundColor: '#0a0a0c',
    autoHideMenuBar: true,
  });

  // Load from the backend server which serves the built frontend
  mainWindow.loadURL('http://localhost:3001');

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  startBackend();
  // Small delay to let the server start
  setTimeout(createWindow, 500);
});

app.on('window-all-closed', () => {
  if (server) server.close();
  app.quit();
});

app.on('activate', () => {
  if (mainWindow === null) createWindow();
});
