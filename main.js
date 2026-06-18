const { app, BrowserWindow, Tray, Menu, Notification, nativeImage, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;
let tray = null;
let forceQuit = false;

// ── Tray Icon ────────────────────────────────────────────────────────────────

let _cachedTrayIcon = null;
let _cachedIconDataUrl = null;

function getTrayIcon() {
  if (_cachedTrayIcon) return _cachedTrayIcon;

  const iconPath = path.join(__dirname, 'assets', 'icon.svg');
  try {
    if (fs.existsSync(iconPath)) {
      _cachedTrayIcon = nativeImage.createFromPath(iconPath);
      _cachedIconDataUrl = _cachedTrayIcon.toDataURL();
      return _cachedTrayIcon;
    }
  } catch (_) { /* fallthrough */ }

  // Fallback: generate a 32x32 red circle programmatically
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">
       <circle cx="16" cy="16" r="14" fill="#e74c3c"/>
       <text x="16" y="22" text-anchor="middle" font-size="18" fill="white">P</text>
     </svg>`
  );
  _cachedTrayIcon = nativeImage.createFromBuffer(svg, { width: 32, height: 32 });
  _cachedIconDataUrl = _cachedTrayIcon.toDataURL();
  return _cachedTrayIcon;
}

function getIconDataUrl() {
  if (_cachedIconDataUrl) return _cachedIconDataUrl;
  getTrayIcon(); // populates the cache
  return _cachedIconDataUrl;
}

// ── Tray ─────────────────────────────────────────────────────────────────────

function createTray() {
  tray = new Tray(getTrayIcon());
  tray.setToolTip('Pomodoro Timer');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        forceQuit = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    if (mainWindow) {
      mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
    }
  });
}

// ── Window ───────────────────────────────────────────────────────────────────

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 620,
    resizable: false,
    frame: true,
    backgroundColor: '#fef9f4',
    icon: getTrayIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Close → minimize to tray (unless forceQuit is set)
  mainWindow.on('close', (event) => {
    if (!forceQuit) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ── Notifications ────────────────────────────────────────────────────────────

function sendNotification(title, body) {
  if (!Notification.isSupported()) return;
  const notification = new Notification({
    title,
    body,
    icon: getIconDataUrl(),
  });
  notification.on('click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
  notification.show();
}

// ── IPC Handlers ─────────────────────────────────────────────────────────────

ipcMain.handle('notify', async (_event, { title, body }) => {
  sendNotification(title, body);
});

ipcMain.handle('set-always-on-top', async (_event, flag) => {
  if (mainWindow) mainWindow.setAlwaysOnTop(flag);
});

ipcMain.handle('get-always-on-top', async () => {
  return mainWindow ? mainWindow.isAlwaysOnTop() : false;
});

// ── App Lifecycle ────────────────────────────────────────────────────────────

app.whenReady().then(() => {
  createTray();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else if (mainWindow) {
      mainWindow.show();
    }
  });
});

app.on('before-quit', () => {
  forceQuit = true;
});

app.on('will-quit', () => {
  if (tray) {
    tray.destroy();
    tray = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
