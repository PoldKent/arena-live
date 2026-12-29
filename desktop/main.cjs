'use strict';
// Arena Live para Windows: abre la cabina de stream en su propia ventana y
// arranca dentro de la app el mismo servidor local que `npm.cmd start`
// (bridge/server.mjs), así que no hace falta instalar Node.js ni Git.
// Al abrir muestra una pantalla de inicio: Jugar ahora (/mobile) o Hacer stream (/).
const { app, BrowserWindow, Menu, dialog, net, screen, shell } = require('electron');
const { spawn } = require('node:child_process');
const { createServer } = require('node:net');
const { request } = require('node:http');
const { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } = require('node:fs');
const { basename, dirname, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const updater = require('./updater.cjs');
const datos = require('./game/creador-de-narradores/datos.cjs');

const GAME_DIR = join(__dirname, 'game');
const HOST = '127.0.0.1';
const PREFERRED_PORT = 4173;
const SMOKE_DIR = process.env.ARENA_DESKTOP_SMOKE || '';
const START_PAGE = join(__dirname, 'start.html');
const DEFAULT_TIKTOK = 'polkent.live';
const TIKTOK_HANDLE = /^[A-Za-z0-9._]{2,24}$/;
// Solo el .exe portable se actualiza solo (el lanzador de electron-builder pone esta variable).
const PORTABLE_FILE = process.env.PORTABLE_EXECUTABLE_FILE || '';
// Lo pone la versión anterior al abrir esta: «abrir» o «limpiar» (ocupar su lugar y terminar, sin ventana).
const UPDATE_MODE = process.env.ARENA_UPDATE_MODE || '';
delete process.env.ARENA_UPDATE_MODE;
const CLEAN_ONLY = UPDATE_MODE === 'limpiar' && Boolean(PORTABLE_FILE);

// El juego debe seguir corriendo aunque la ventana quede detrás de OBS
// o de TikTok LIVE Studio, y la música no debe esperar un clic.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

// Todo queda junto al .exe, en «Arena Live - datos»: ajustes, partidas, la voz de los nombres y la versión nueva mientras
// se arma. Hasta la v1.53 estaba en %APPDATA%\Arena Live; lo que hubiera ahí se trae al abrir.
const DATA_NAME = 'Arena Live - datos', STAGING = 'actualizacion', STATE = 'actualizacion.json';
const legacyDir = app.getPath('userData');
// Si la versión anterior guardaba en AppData, dejó ahí su nota y este .exe: el cambio se termina en ese mismo lugar.
const legacyState = updater.readState(join(legacyDir, STATE));
const legacyUpdate = Boolean(PORTABLE_FILE && legacyState && updater.samePath(legacyState.file, PORTABLE_FILE));
// La carpeta del .exe del usuario, también cuando el que corre es la versión nueva recién armada.
function exeDir() {
  if (!PORTABLE_FILE || !app.isPackaged || SMOKE_DIR) return '';
  const here = dirname(PORTABLE_FILE), parent = dirname(here);
  if (basename(here) !== STAGING) return here;
  if (basename(parent) === DATA_NAME) return dirname(parent);
  if (updater.samePath(parent, legacyDir)) return legacyUpdate && legacyState.replaces[0] ? dirname(legacyState.replaces[0]) : '';
  return here;
}
function chooseFolder() {
  const dir = exeDir();
  // «limpiar» solo cambia el .exe: los archivos los trae la próxima vez que se abra la app.
  return datos.useFolder({ app, dir: CLEAN_ONLY && dir && !existsSync(join(dir, DATA_NAME)) ? '' : dir, name: DATA_NAME,
    big: ['voz-en-vivo', 'voz'], skip: [STAGING, STATE], waitSeconds: UPDATE_MODE ? 30 : 0 });
}
// «Borrar todos los datos» (Ajustes › Sistema) abre este mismo .exe así: borra su carpeta, la de AppData de antes, las que usa
// sin .exe (`npm start`) y las descargas a medias que haya junto a él. Los datos del Creador de Narradores no se tocan.
if (UPDATE_MODE === 'borrar' && PORTABLE_FILE && app.isPackaged) {
  const data = join(dirname(PORTABLE_FILE), DATA_NAME), home = app.getPath('home');
  datos.eraseMode({ app, BrowserWindow, title: 'Arena Live', exe: PORTABLE_FILE, exeName: updater.APP_FILE,
    paths: [data, data + '.nueva', legacyDir, join(home, '.arena-live'), join(home, '.arena-live-voz'), ...updater.extraFiles(PORTABLE_FILE, gameVersion()).leftovers] });
  return;
}
const folder = chooseFolder();

if (!SMOKE_DIR && !UPDATE_MODE && (folder.busy || !app.requestSingleInstanceLock())) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
let origin = '';
const pageErrors = [];
let settings = { tiktok: DEFAULT_TIKTOK };
let tiktokPanelShown = false;
const update = { status: 'idle', version: '', file: '', bytes: 0, relaunch: false };

function settingsFile() { return join(app.getPath('userData'), 'ajustes.json'); }
function loadSettings() {
  try {
    const saved = JSON.parse(readFileSync(settingsFile(), 'utf8'));
    if (TIKTOK_HANDLE.test(saved?.tiktok || '')) settings.tiktok = saved.tiktok;
  } catch { /* primera vez: cuenta por defecto */ }
}
function saveSettings() {
  mkdirSync(app.getPath('userData'), { recursive: true });
  writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
}
function gameVersion() {
  try { return JSON.parse(readFileSync(join(GAME_DIR, 'package.json'), 'utf8')).version; } catch { return ''; }
}
function showStart(win, notice = '') {
  const query = { origin, account: settings.tiktok, version: gameVersion(), update: update.status, updateVersion: update.version, updateBytes: update.bytes };
  if (notice) query.notice = notice;
  return win.loadFile(START_PAGE, { query });
}
// Acciones de la pantalla de inicio: llegan como /__app/... y nunca salen al servidor.
function handleAppAction(win, url) {
  const { pathname, searchParams } = new URL(url);
  if (pathname === '/__app/tiktok') {
    const user = String(searchParams.get('user') || '').trim().replace(/^@+/, '');
    if (!TIKTOK_HANDLE.test(user)) { void showStart(win, 'Ese usuario de TikTok no es válido.'); return; }
    settings.tiktok = user;
    saveSettings();
    // El servidor lee la cuenta en cada conexión: no hace falta reiniciar.
    process.env.TIKTOK_USERNAME = user;
    void showStart(win, `Listo: se conecta @${user}. Si ya estabas conectado, pulsa Desconectar y luego Conectar LIVE.`);
    return;
  }
  if (pathname === '/__app/update' && update.status === 'ready') {
    update.relaunch = true;
    app.quit();
    return;
  }
  if (pathname === '/__app/borrar') { void eraseEverything(win); return; }
  void showStart(win);
}
// La app se cierra y otra copia del .exe borra todo (datos.cjs). La página ya pidió el segundo clic.
async function eraseEverything(win) {
  if (!process.env.ARENA_CAN_ERASE || erasing) return;
  // Justo después de actualizar, el .exe que corre está dentro de la carpeta que se va a borrar.
  if (isStaged() && (!settled || homeFile === PORTABLE_FILE)) { void showStart(win, 'Todavía se está terminando de actualizar. Espera un minuto y prueba otra vez.'); return; }
  erasing = true;
  try { await datos.launchErase(spawn, homeFile, { ARENA_UPDATE_MODE: 'borrar' }, launchArgs()); app.quit(); }
  catch (error) { erasing = false; void showStart(win, 'No se pudo borrar: ' + (error?.message || error)); }
}
function isAppAction(url) {
  try { return isLocal(url) && new URL(url).pathname.startsWith('/__app/'); } catch { return false; }
}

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

function isStartPage(url) {
  try { return url.startsWith('file:') && new URL(url).pathname.endsWith('/start.html'); } catch { return false; }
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

// El panel de control del stream se abre en la otra pantalla, si la hay.
const CONTROL_PANEL = 'arenaControlPanel';
let openingControlPanel = false;
function besideDisplay(win, width, height) {
  const here = screen.getDisplayMatching(win.getBounds()), other = screen.getAllDisplays().find(d => d.id !== here.id);
  if (!other) return {};
  const area = other.workArea, w = Math.min(width, area.width), h = Math.min(height, area.height);
  return { width: w, height: h, x: area.x + Math.round((area.width - w) / 2), y: area.y + Math.round((area.height - h) / 2) };
}

function wireWindow(win) {
  const controlPanel = openingControlPanel; openingControlPanel = false;
  win.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (url === 'about:blank' && frameName === CONTROL_PANEL) {
      openingControlPanel = true;
      return { action: 'allow', overrideBrowserWindowOptions: windowOptions({ width: 1180, height: 420, minWidth: 300, minHeight: 300, title: 'Panel · Arena Live', show: true, ...besideDisplay(win, 1180, 420) }) };
    }
    if (isLocal(url)) return { action: 'allow', overrideBrowserWindowOptions: windowOptions() };
    openExternal(url);
    return { action: 'deny' };
  });
  // Al abrir una ventana, la página sale de pantalla completa: si estaba en Modo OBS, vuelve.
  win.webContents.on('did-create-window', (child, { frameName }) => {
    if (frameName !== CONTROL_PANEL) return;
    child.setMenuBarVisibility(false);
    setTimeout(() => {
      if (!win.isDestroyed()) void win.webContents.executeJavaScript('arenaWasObs()?returnArenaToObs():false', true).catch(() => {});
    }, 250);
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (isAppAction(url)) { event.preventDefault(); handleAppAction(win, url); return; }
    if (!isLocal(url) && !isStartPage(url)) { event.preventDefault(); openExternal(url); }
  });
  win.webContents.on('did-finish-load', () => {
    const url = win.webContents.getURL();
    if (!isLocal(url) || new URL(url).pathname !== '/' || tiktokPanelShown) return;
    // La primera vez que se abre la cabina, deja a la vista el panel de TikTok LIVE.
    tiktokPanelShown = true;
    void win.webContents.executeJavaScript(`new Promise(done => {
      let tries = 0;
      const tick = () => {
        const rail = document.querySelector('#arenaRail [data-cabin="tiktok"]');
        const panel = document.getElementById('arenaPanelBridge');
        if (rail && rail.offsetParent !== null) { if (rail.getAttribute('aria-pressed') !== 'true') rail.click(); done(true); return; }
        if (panel && document.getElementById('bridge-connect') && tries > 8) { panel.hidden = false; panel.open = true; done(true); return; }
        if (++tries > 40) { done(false); return; }
        setTimeout(tick, 250);
      };
      tick();
    })`).catch(() => {});
  });
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { event.preventDefault(); win.setFullScreen(!win.isFullScreen()); }
    else if (input.key === 'F2') { event.preventDefault(); void showStart(win); }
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
    if (!SMOKE_DIR && !controlPanel) win.maximize();
    win.show();
  });
}

function setUpdate(status, version = update.version) {
  update.status = status;
  update.version = version;
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const url = mainWindow.webContents.getURL();
  if (isStartPage(url)) void showStart(mainWindow);
}

const updateRoot = legacyUpdate ? legacyDir : folder.data;
const updateState = () => join(updateRoot, STATE);
// Aquí se arma la versión nueva, dentro de la carpeta de datos: junto a ella solo hay un .exe.
const updateDir = () => join(updateRoot, STAGING);
const isStaged = () => updater.samePath(dirname(PORTABLE_FILE), updateDir());
// El .exe de la carpeta del usuario. Justo después de actualizar, el que corre es el de updateDir.
let homeFile = PORTABLE_FILE;
let settled = false; // la actualización anterior ya terminó de ocupar su lugar
let erasing = false;

async function checkForUpdate() {
  if (!PORTABLE_FILE || !app.isPackaged || SMOKE_DIR) return;
  try {
    setUpdate('checking');
    const latest = await updater.checkLatest(net.fetch, gameVersion());
    if (!latest.newer) { setUpdate('latest', latest.version); return; }
    const { asset, version } = latest;
    mkdirSync(updateDir(), { recursive: true });
    const file = join(updateDir(), asset.name);
    await updater.fetchUpdate(net.fetch, asset, PORTABLE_FILE, file, bytes => {
      update.bytes = bytes;
      setUpdate('downloading', version);
    });
    update.file = file;
    updater.writeState(updateState(), { version, file, size: asset.size, sha256: asset.sha256, replaces: [homeFile], tries: 0 });
    setUpdate('ready', version);
  } catch (error) {
    console.error('Actualización:', error?.message || error);
    setUpdate('error');
  }
}

function applyUpdateOnQuit() {
  if (erasing || update.status !== 'ready' || !update.file || !PORTABLE_FILE) return;
  try { updater.launchUpdate(spawn, update.file, update.relaunch ? 'abrir' : 'limpiar'); }
  catch (error) { console.error('Actualización al cerrar:', error?.message || error); }
}

const launchArgs = () => process.argv.slice(1);

// En la versión vieja: si ya hay una nueva lista que no llegó a abrirse, la abre y termina.
async function handOverToPending() {
  if (!PORTABLE_FILE || !app.isPackaged || SMOKE_DIR) return false;
  const pending = await updater.pendingUpdate(updateState(), gameVersion(), PORTABLE_FILE);
  if (!pending) return false;
  updater.writeState(updateState(), { ...pending, replaces: [PORTABLE_FILE], tries: (pending.tries || 0) + 1 });
  updater.launchUpdate(spawn, pending.file, 'abrir', launchArgs());
  return true;
}

// Si este .exe lleva nombre de versión, se copia como «Arena Live.exe», abre esa copia y termina; ella borra este.
async function settleName(mode) {
  if (!PORTABLE_FILE || !app.isPackaged || SMOKE_DIR || isStaged()) return false;
  const target = updater.homeOf(PORTABLE_FILE);
  if (target === PORTABLE_FILE) return false;
  const state = updater.readState(updateState());
  const again = state && state.version === gameVersion() && updater.samePath(state.file, target);
  if (again && (state.tries || 0) >= 2) return false; // la copia no abre: se sigue con este
  const inherited = state && (again || updater.samePath(state.file, PORTABLE_FILE)) ? state.replaces : [];
  await updater.install(PORTABLE_FILE, target, { tries: 20 });
  updater.writeState(updateState(), {
    version: gameVersion(), file: target, tries: again ? (state.tries || 0) + 1 : 1,
    replaces: [PORTABLE_FILE, ...inherited.filter(file => !updater.samePath(file, PORTABLE_FILE) && !updater.samePath(file, target))]
  });
  updater.launchUpdate(spawn, target, mode, launchArgs());
  return true;
}

function fixShortcuts(oldFile, newFile) {
  const roaming = join(app.getPath('appData'), 'Microsoft');
  updater.retargetShortcuts(shell, [
    { dir: app.getPath('desktop'), deep: false },
    { dir: join(roaming, 'Windows', 'Start Menu'), deep: true },
    { dir: join(roaming, 'Internet Explorer', 'Quick Launch'), deep: true }
  ], oldFile, newFile);
}

// En la versión nueva: ocupa el lugar de la anterior, corrige los accesos directos y borra lo que sobra.
async function finishUpdate() {
  if (!PORTABLE_FILE || !app.isPackaged || SMOKE_DIR) return;
  const state = updater.readState(updateState());
  const mine = state && updater.samePath(state.file, PORTABLE_FILE);
  if (mine && state.replaces.length) {
    homeFile = isStaged() ? updater.homeOf(state.replaces[0]) : PORTABLE_FILE;
    // Mientras no termine, la nota queda: el .exe viejo sigue abriendo este y se intenta otra vez.
    updater.writeState(updateState(), { ...state, tries: 0 });
    if (isStaged()) await updater.install(PORTABLE_FILE, homeFile);
    let clean = true;
    for (const file of state.replaces) {
      if (updater.samePath(file, homeFile)) continue;
      fixShortcuts(file, homeFile);
      if (!await updater.removeWhenFree(file)) clean = false;
    }
    if (clean) updater.writeState(updateState(), null);
  }
  if (isStaged() && homeFile === PORTABLE_FILE) return; // lo abrieron a mano desde la carpeta de datos
  const { versions, leftovers } = updater.extraFiles(homeFile, gameVersion(), [PORTABLE_FILE]);
  for (const file of leftovers) { try { rmSync(file, { force: true }); } catch { /* la próxima vez */ } }
  // Las versiones viejas van a la Papelera, por si alguien quiere volver.
  for (const file of versions) await shell.trashItem(file).catch(() => {});
  for (const dir of updater.abandonedUnpacks(app.getPath('temp'), process.execPath)) {
    // Si otra copia la está usando, Windows no deja cambiarle el nombre y no se toca.
    try { renameSync(dir, dir + '.viejo'); rmSync(dir + '.viejo', { recursive: true, force: true }); } catch { /* en uso */ }
  }
  if (!isStaged()) {
    const waiting = updater.readState(updateState());
    let staged = [];
    try { staged = readdirSync(updateDir()); } catch { /* no hay nada armado */ }
    for (const name of staged) {
      const file = join(updateDir(), name);
      if (waiting && updater.samePath(waiting.file, file)) continue;
      try { rmSync(file, { force: true }); } catch { /* todavía abierto: la próxima vez */ }
    }
  }
}

// Quita de AppData los restos de la última actualización hecha desde ahí, si ya no queda nada más.
function cleanLegacy() {
  if (!folder.moved || legacyUpdate) return;
  const names = existsSync(legacyDir) ? readdirSync(legacyDir) : [];
  if (names.some(name => ![STAGING, STATE, 'lockfile'].includes(name))) return;
  const state = updater.readState(join(legacyDir, STATE));
  if (state && updater.isNewer(state.version, gameVersion())) return;
  for (const name of [STAGING, STATE]) { try { rmSync(join(legacyDir, name), { recursive: true, force: true }); } catch { /* la próxima vez */ } }
  datos.removeIfEmpty(legacyDir);
}

// Si el Creador de Narradores ya bajó su modelo en esta PC, la voz de los nombres usa ese mismo archivo.
function creatorDir() {
  const old = join(app.getPath('appData'), 'Creador de Narradores', 'narrador');
  if (!folder.moved) return old;
  // El Creador también se lleva lo suyo a su carpeta: antes, la voz de los nombres se queda con su propio enlace.
  const voice = datos.pathOf(folder, 'voz-en-vivo');
  if (existsSync(join(old, 'modelo-qwen'))) {
    mkdirSync(voice, { recursive: true });
    datos.linkFolder(join(old, 'modelo-qwen'), join(voice, 'modelo-qwen'));
    return old;
  }
  return join(dirname(folder.data), 'Creador de Narradores - datos', 'narrador');
}

async function smokeTest(win) {
  // Solo para la prueba automática en GitHub Actions: recorre inicio, cabina y Jugar,
  // guarda capturas y el estado y cierra.
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async name => writeFileSync(join(SMOKE_DIR, name), (await win.webContents.capturePage()).toPNG());
  mkdirSync(SMOKE_DIR, { recursive: true });
  await wait(1500);
  const start = await win.webContents.executeJavaScript(
    "({play:document.getElementById('play')?.href||'',stream:document.getElementById('stream')?.href||'',account:document.getElementById('account')?.textContent||''})");
  await shot('arena-live-inicio.png');
  await win.loadURL(origin + '/');
  await wait(8000);
  await shot('arena-live-windows.png');
  // La voz en vivo: con el motor que va dentro de la app tiene que decir un nombre.
  const voice = await win.webContents.executeJavaScript(`(async()=>{
    const ask=(route,body)=>fetch('/api/voice/live/'+route,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
    let state={};await ask('prepare',{});
    for(let i=0;i<300;i++){state=await(await ask('status')).json();if(!state.supported||state.running||(state.error&&!state.busy))break;await new Promise(r=>setTimeout(r,1000));}
    const t=performance.now(),answer=await ask('speech',{input:'¡Bienvenido a la arena, Pablo!',mood:'emocion'});
    return {state,status:answer.status,bytes:(await answer.arrayBuffer()).byteLength,ms:Math.round(performance.now()-t)};
  })().catch(error=>({error:String(error)}))`);
  const status = await win.webContents.executeJavaScript(
    "fetch('/api/status').then(r=>r.json()).then(s=>({title:document.title,version:s.version,account:s.account,state:s.state||s.phase||null,bridge:document.querySelector('script[src=\"/bridge-client.js\"]')!==null,tiktokPanel:(p=>!!p&&p.open===true&&!p.hidden&&p.getClientRects().length>0)(document.getElementById('arenaPanelBridge'))&&!!document.getElementById('bridge-connect'),game:typeof window.ArenaLive}))");
  await win.loadURL(origin + '/mobile');
  await wait(6000);
  await shot('arena-live-jugar.png');
  const play = await win.webContents.executeJavaScript(
    "({title:document.title,mobile:document.documentElement.classList.contains('arena-mobile-offline'),game:typeof window.ArenaLive})");
  let updateCheck;
  try {
    const latest = await updater.checkLatest(net.fetch, gameVersion());
    updateCheck = { latest: latest.version, asset: latest.asset?.name || null, sha256: Boolean(latest.asset?.sha256), newer: latest.newer };
  } catch (error) { updateCheck = { error: String(error?.message || error) }; }
  writeFileSync(join(SMOKE_DIR, 'smoke.json'), JSON.stringify({ origin, start, status, voice, play, updateCheck, pageErrors }, null, 2));
  app.exit(0);
}

async function start() {
  if (CLEAN_ONLY) {
    if (!await settleName('limpiar').catch(() => false))
      await finishUpdate().catch(error => console.error('Limpieza:', error?.message || error));
    app.exit(0);
    return;
  }
  // La anterior puede tardar un momento en cerrarse.
  if (UPDATE_MODE) {
    for (let i = 0; i < 60 && !app.requestSingleInstanceLock(); i++) await new Promise(r => setTimeout(r, 500));
    if (!app.hasSingleInstanceLock()) { app.exit(0); return; }
  }
  Menu.setApplicationMenu(null);
  if (await handOverToPending().catch(() => false)) { app.exit(0); return; }
  if (await settleName('abrir').catch(error => { console.error('Nombre del .exe:', error?.message || error); return false; })) { app.exit(0); return; }
  let notice = null;
  await datos.finish(folder, { onSlow: () => { notice ||= datos.slowNotice(BrowserWindow, 'Arena Live'); } }).catch(error => console.error('Traslado:', error?.message || error));
  try { cleanLegacy(); } catch (error) { console.error('Restos en AppData:', error?.message || error); }
  const port = await choosePort();
  if (!port) { app.exit(1); return; }
  process.env.PORT = String(port);
  loadSettings();
  process.env.TIKTOK_USERNAME = settings.tiktok;
  // Donde versiones anteriores guardaban el motor de voz: la app solo ofrece liberar ese espacio.
  process.env.ARENA_VOICE_DIR = datos.pathOf(folder, 'voz');
  process.env.ARENA_LIVE_VOICE_DIR = datos.pathOf(folder, 'voz-en-vivo');
  process.env.ARENA_CREATOR_DIR ||= creatorDir();
  // El servidor se lo dice a la página, que solo entonces muestra «Borrar todos los datos».
  if (PORTABLE_FILE && app.isPackaged && !SMOKE_DIR) process.env.ARENA_CAN_ERASE = '1';
  origin = `http://${HOST}:${port}`;
  try {
    await import(pathToFileURL(join(GAME_DIR, 'bridge', 'server.mjs')).href);
  } catch (error) {
    dialog.showErrorBox('Arena Live no pudo empezar', String(error?.stack || error).slice(0, 1500));
    app.exit(1);
    return;
  }
  mainWindow = new BrowserWindow(windowOptions());
  notice?.destroy();
  wireWindow(mainWindow);
  app.on('browser-window-created', (_event, win) => { if (win !== mainWindow) wireWindow(win); });
  await showStart(mainWindow, UPDATE_MODE ? `Listo: Arena Live v${gameVersion()} quedó como un solo archivo.` : '');
  if (SMOKE_DIR) void smokeTest(mainWindow);
  else setTimeout(async () => {
    await finishUpdate().then(() => { settled = true; }, error => console.error('Limpieza:', error?.message || error));
    await checkForUpdate();
  }, 5000);
}

app.on('second-instance', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

let quitting = false;
app.on('will-quit', event => {
  if (quitting) return;
  quitting = true;
  event.preventDefault();
  applyUpdateOnQuit();
  // El servidor escucha SIGTERM para desconectar TikTok y cerrar sus sockets con orden.
  process.emit('SIGTERM');
  setTimeout(() => app.exit(0), 800);
});
app.on('window-all-closed', () => app.quit());
app.whenReady().then(start);
