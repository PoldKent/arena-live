'use strict';
// Arena Live para Windows: abre la cabina de stream en su propia ventana y
// arranca dentro de la app el mismo servidor local que `npm.cmd start`
// (bridge/server.mjs), así que no hace falta instalar Node.js ni Git.
const { app, BrowserWindow, Menu, dialog, shell } = require('electron');
const { createServer } = require('node:net');
const { request } = require('node:http');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

const GAME_DIR = join(__dirname, 'game');
const HOST = '127.0.0.1';
const PREFERRED_PORT = 4173;
const SMOKE_DIR = process.env.ARENA_DESKTOP_SMOKE || '';

// El juego debe seguir corriendo aunque la ventana quede detrás de OBS
// o de TikTok LIVE Studio, y la música no debe esperar un clic.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

if (!SMOKE_DIR && !app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
let origin = '';
const pageErrors = [];

function portIsFree(port) {
  return new Promise(resolve => {
    const probe = createServer();
    probe.once('error', () => resolve(false));
    probe.once('listening', () => probe.close(() => resolve(true)));
    probe.listen(port, HOST);
  });
}

function arenaAlreadyRunning(port) {
  return new Promise(resolve => {
    const req = request({ host: HOST, port, path: '/api/status', timeout: 1500 }, res => {
      let body = '';
      res.on('data', part => { body += part; });
      res.on('end', () => {
        try { resolve(Boolean(JSON.parse(body).version)); } catch { resolve(false); }
      });
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.end();
  });
}

async function choosePort() {
  if (await portIsFree(PREFERRED_PORT)) return PREFERRED_PORT;
  if (await arenaAlreadyRunning(PREFERRED_PORT)) {
    dialog.showErrorBox('Arena Live ya está abierto',
      'Arena Live ya está funcionando en esta PC (en otra ventana o con npm.cmd start).\n\n' +
      'Ciérralo y vuelve a abrir la app: dos juegos a la vez darían dos partidas distintas en OBS.');
    return 0;
  }
  for (let port = PREFERRED_PORT + 1; port <= PREFERRED_PORT + 20; port++) {
    if (await portIsFree(port)) return port;
  }
  dialog.showErrorBox('Arena Live no pudo empezar',
    'Los puertos 4173 a 4193 están ocupados por otros programas. Cierra alguno y vuelve a abrir la app.');
  return 0;
}

function isLocal(url) {
  try { return new URL(url).origin === origin; } catch { return false; }
}

function openExternal(url) {
  try {
    const { protocol } = new URL(url);
    if (protocol === 'https:' || protocol === 'http:') void shell.openExternal(url);
  } catch { /* enlace inválido: no se abre */ }
}

function windowOptions(extra = {}) {
  return {
    width: 1600,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    title: 'Arena Live',
    icon: join(__dirname, 'icon.png'),
    backgroundColor: '#0b0a14',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      backgroundThrottling: false,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    },
    ...extra
  };
}

function wireWindow(win) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isLocal(url)) return { action: 'allow', overrideBrowserWindowOptions: windowOptions() };
    openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!isLocal(url)) { event.preventDefault(); openExternal(url); }
  });
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { event.preventDefault(); win.setFullScreen(!win.isFullScreen()); }
    else if (input.key === 'F5') { event.preventDefault(); win.webContents.reload(); }
  });
  win.webContents.on('console-message', details => {
    const level = details.level ?? details.params?.level;
    if (level === 'error' || level === 3) pageErrors.push(String(details.message ?? details.params?.message ?? '').slice(0, 300));
  });
  win.webContents.session.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(['fullscreen', 'clipboard-sanitized-write', 'media'].includes(permission));
  });
  win.once('ready-to-show', () => {
    if (!SMOKE_DIR) win.maximize();
    win.show();
  });
}

async function smokeTest(win) {
  // Solo para la prueba automática en GitHub Actions: guarda una captura y el estado y cierra.
  await new Promise(r => setTimeout(r, 8000));
  mkdirSync(SMOKE_DIR, { recursive: true });
  const image = await win.webContents.capturePage();
  writeFileSync(join(SMOKE_DIR, 'arena-live-windows.png'), image.toPNG());
  const status = await win.webContents.executeJavaScript(
    "fetch('/api/status').then(r=>r.json()).then(s=>({title:document.title,version:s.version,state:s.state||s.phase||null,bridge:document.querySelector('script[src=\"/bridge-client.js\"]')!==null,game:typeof window.ArenaLive}))");
  writeFileSync(join(SMOKE_DIR, 'smoke.json'), JSON.stringify({ origin, status, pageErrors }, null, 2));
  app.exit(0);
}

async function start() {
  Menu.setApplicationMenu(null);
  const port = await choosePort();
  if (!port) { app.exit(1); return; }
  process.env.PORT = String(port);
  origin = `http://${HOST}:${port}`;
  try {
    await import(pathToFileURL(join(GAME_DIR, 'bridge', 'server.mjs')).href);
  } catch (error) {
    dialog.showErrorBox('Arena Live no pudo empezar', String(error?.stack || error).slice(0, 1500));
    app.exit(1);
    return;
  }
  mainWindow = new BrowserWindow(windowOptions());
  wireWindow(mainWindow);
  app.on('browser-window-created', (_event, win) => { if (win !== mainWindow) wireWindow(win); });
  await mainWindow.loadURL(origin + '/');
  if (SMOKE_DIR) void smokeTest(mainWindow);
}

app.on('second-instance', () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

let quitting = false;
app.on('will-quit', event => {
  if (quitting) return;
  quitting = true;
  event.preventDefault();
  // El servidor escucha SIGTERM para desconectar TikTok y cerrar sus sockets con orden.
  process.emit('SIGTERM');
  setTimeout(() => app.exit(0), 800);
});
app.on('window-all-closed', () => app.quit());
app.whenReady().then(start);
