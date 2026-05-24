/**
 * main.js — Electron Main Process
 * workerWin = hidden window, runs MediaPipe 24/7, never minimized
 * uiWin     = visible UI
 */

const { app, BrowserWindow, ipcMain, screen, session } = require('electron');
const { mouse, Point, Button } = require('@nut-tree-fork/nut-js');

mouse.config.autoDelayMs = 0;
mouse.config.mouseSpeed  = 9999;

let workerWin, uiWin;

app.whenReady().then(() => {

  /* ── Grant camera permission to all windows ── */
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'media') callback(true);
    else callback(false);
  });

  /* ── Worker window ── */
  /* show:true briefly so webcam can initialize, then hide after 2s */
  workerWin = new BrowserWindow({
    width:  1,
    height: 1,
    x: -2000, // off screen
    y: -2000,
    show:   true,
    frame:  false,
    skipTaskbar: true,
    webPreferences: {
      nodeIntegration:      true,
      contextIsolation:     false,
      backgroundThrottling: false,
    },
  });
  workerWin.loadFile('worker.html');
  workerWin.on('close', e => { e.preventDefault(); });

  /* ── Visible UI window ── */
  uiWin = new BrowserWindow({
    width:           960,
    height:          640,
    title:           'Gesture Mouse',
    backgroundColor: '#030b10',
    webPreferences: {
      nodeIntegration:      true,
      contextIsolation:     false,
      backgroundThrottling: false,
    },
  });
  uiWin.setMenu(null);
  uiWin.loadFile('ui.html');

  uiWin.on('closed', () => {
    workerWin.destroy();
    app.quit();
  });
});

app.on('window-all-closed', () => app.quit());

/* ── Move mouse ── */
ipcMain.on('hand-move', (_, { x, y }) => {
  const b = screen.getPrimaryDisplay().bounds;
  const width = b.width, height = b.height;  // full screen incl taskbar
  const px = Math.max(0, Math.min(Math.round(x), width  - 1));
  const py = Math.max(0, Math.min(Math.round(y), height - 1));
  mouse.setPosition(new Point(px, py)).catch(() => {});
  if (uiWin && !uiWin.isDestroyed()) uiWin.webContents.send('ui-move', { x: px, y: py });
});

/* ── Left click ── */
ipcMain.on('hand-click', (_, { x, y }) => {
  const px = Math.round(x), py = Math.round(y);
  mouse.setPosition(new Point(px, py))
    .then(() => mouse.click(Button.LEFT))
    .catch(() => {});
  if (uiWin && !uiWin.isDestroyed()) uiWin.webContents.send('ui-click', { x: px, y: py });
});

/* ── Double click ── */
ipcMain.on('hand-dblclick', (_, { x, y }) => {
  const px = Math.round(x), py = Math.round(y);
  mouse.setPosition(new Point(px, py))
    .then(() => mouse.doubleClick(Button.LEFT))
    .catch(() => {});
  if (uiWin && !uiWin.isDestroyed()) uiWin.webContents.send('ui-dblclick', { x: px, y: py });
});

/* ── Right click ── */
ipcMain.on('hand-rclick', (_, { x, y }) => {
  const px = Math.round(x), py = Math.round(y);
  mouse.setPosition(new Point(px, py))
    .then(() => mouse.click(Button.RIGHT))
    .catch(() => {});
  if (uiWin && !uiWin.isDestroyed()) uiWin.webContents.send('ui-rclick', { x: px, y: py });
});

/* ── Mouse down ── */
ipcMain.on('hand-down', (_, { x, y }) => {
  mouse.setPosition(new Point(Math.round(x), Math.round(y)))
    .then(() => mouse.pressButton(Button.LEFT))
    .catch(() => {});
});

/* ── Mouse up ── */
ipcMain.on('hand-up', () => {
  mouse.releaseButton(Button.LEFT).catch(() => {});
});

/* ── Scroll ── */
ipcMain.on('hand-scroll', (_, { direction }) => {
  if (direction < 0) mouse.scrollUp(3).catch(() => {});
  else               mouse.scrollDown(3).catch(() => {});
  if (uiWin && !uiWin.isDestroyed()) uiWin.webContents.send('ui-scroll', { direction });
});

/* ── Hand data → UI display ── */
ipcMain.on('hand-data', (_, data) => {
  if (uiWin && !uiWin.isDestroyed()) uiWin.webContents.send('ui-data', data);
});

/* ── Screen size ── */
ipcMain.handle('get-screen-size', () => {
  const d = screen.getPrimaryDisplay();
  return { width: d.bounds.width, height: d.bounds.height };
});

/* ── Pause toggle ── */
ipcMain.on('set-paused', (_, paused) => {
  if (workerWin && !workerWin.isDestroyed())
    workerWin.webContents.send('set-paused', paused);
});
