'use strict';
// Actualización sola de la app portable de Windows.
// PolKent pidió que en su carpeta quede siempre un solo .exe, con el mismo nombre: «Arena Live.exe».
// 1. Al abrir, mira la última Release publicada. Si es más nueva, arma el .exe nuevo en segundo plano en la carpeta
//    de datos de la app: copia lo que no cambió y baja solo el resto (delta.cjs); si no se puede, lo baja entero.
//    Comprueba tamaño y huella SHA-256 y lo anota en actualizacion.json.
// 2. Al cerrar, la app abre el .exe nuevo desde ahí. Él se copia sobre el anterior cuando queda libre y corrige los
//    accesos directos; con «Actualizar ahora» además se queda abierto. Un .exe abierto no puede cambiarse a sí mismo.
// 3. Si eso no llegó a pasar (se apagó la PC), al volver a abrir el viejo le pasa la posta al nuevo.
// Un .exe con nombre de versión (recién bajado, o el que dejaban las versiones hasta la v1.30.0) se copia como
// «Arena Live.exe», abre esa copia y ella borra el original.
// Solo usa Releases publicadas: los borradores no llegan a nadie.
const { createHash } = require('node:crypto');
const { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } = require('node:fs');
const { copyFile } = require('node:fs/promises');
const { basename, dirname, join, resolve } = require('node:path');
const delta = require('./delta.cjs');

const REPO = 'PoldKent/arena-live';
// La prueba automática simula GitHub en esta misma PC; ninguna otra dirección se acepta.
const TEST_ORIGIN = /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.ARENA_UPDATE_TEST_ORIGIN || '') ? process.env.ARENA_UPDATE_TEST_ORIGIN : '';
const LATEST_URL = `${TEST_ORIGIN || 'https://api.github.com'}/repos/${REPO}/releases/latest`;
const DOWNLOAD_PREFIX = `${TEST_ORIGIN || 'https://github.com'}/${REPO}/releases/download/`;
const ASSET_NAME = /^Arena-Live-v(\d+\.\d+\.\d+)-Windows-portable\.exe$/;
const APP_FILE = 'Arena Live.exe';
// Nombres que ponían GitHub, el navegador al repetir una descarga y las versiones anteriores.
const VERSIONED_NAME = /^Arena-Live-v(\d+\.\d+\.\d+)-Windows-portable(?:-nueva)?(?: ?\(\d+\))?\.exe$/i;
const UPDATE_NAME = /^Arena-Live-actualizacion(?: ?\(\d+\))?\.exe$/i;
const LEFTOVER = /^(?:Arena-Live-(?:v\d+\.\d+\.\d+-Windows-portable(?:-nueva)?|actualizacion)\.exe\.part|.+\.exe\.\d+\.nueva)$/i;
const PARTS_SUFFIX = '.partes.json';

function parseVersion(value) {
  const match = String(value ?? '').trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)$/);
  return match ? match.slice(1).map(Number) : null;
}

// Compara números, no texto: 1.10.0 es más nueva que 1.09.0 y 1.07.0 es igual a 1.7.0.
function isNewer(latest, current) {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

function pickAsset(release) {
  if (!release || release.draft || release.prerelease) return null;
  const asset = (release.assets || []).find(item =>
    ASSET_NAME.test(item?.name || '') &&
    String(item.browser_download_url || '').startsWith(DOWNLOAD_PREFIX) &&
    Number(item.size) > 1_000_000);
  if (!asset) return null;
  const digest = /^sha256:([a-f0-9]{64})$/i.exec(asset.digest || '');
  const parts = release.assets.find(item => item?.name === asset.name + PARTS_SUFFIX &&
    String(item.browser_download_url || '').startsWith(DOWNLOAD_PREFIX) && Number(item.size) < 5_000_000);
  return { name: asset.name, url: asset.browser_download_url, size: Number(asset.size),
    sha256: digest ? digest[1].toLowerCase() : '', partsUrl: parts ? parts.browser_download_url : '' };
}

async function checkLatest(fetchImpl, currentVersion) {
  const res = await fetchImpl(LATEST_URL, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Arena-Live-Windows' } });
  if (!res.ok) throw new Error(`GitHub respondió ${res.status}`);
  const release = await res.json();
  const version = String(release.tag_name || '').replace(/^v/i, '');
  const asset = pickAsset(release);
  return { version, asset, newer: Boolean(asset) && isNewer(version, currentVersion) };
}

// Windows puede dar la misma ruta en largo o en corto (RUNNER~1): se compara la ruta real cuando el archivo existe.
function realPath(file) { try { return realpathSync.native(file); } catch { return resolve(file); } }
const samePath = (a, b) => realPath(a).toLowerCase() === realPath(b).toLowerCase();

// Dónde debe quedar la app: misma carpeta y siempre «Arena Live.exe». Si le pusieron un nombre propio, se respeta.
function homeOf(file) {
  const name = basename(file);
  return VERSIONED_NAME.test(name) || UPDATE_NAME.test(name) ? join(dirname(file), APP_FILE) : file;
}

// Deja una copia de `source` en `target`. El cambio es de un solo paso: nunca queda un .exe a medias. Mientras el
// anterior siga ocupado, espera.
async function install(source, target, { tries = 180, wait = 500 } = {}) {
  const fresh = `${target}.${process.pid}.nueva`;
  try {
    await copyFile(source, fresh);
    if (statSync(fresh).size !== statSync(source).size) throw new Error('La copia quedó incompleta.');
    for (let i = 1; ; i++) {
      try { renameSync(fresh, target); return; }
      catch (error) { if (i >= tries) throw error; }
      await new Promise(r => setTimeout(r, wait));
    }
  } catch (error) {
    rmSync(fresh, { force: true });
    throw error;
  }
}

async function download(fetchImpl, asset, destination) {
  const partial = destination + '.part';
  rmSync(partial, { force: true });
  const res = await fetchImpl(asset.url, { headers: { 'User-Agent': 'Arena-Live-Windows' } });
  if (!res.ok || !res.body) throw new Error(`La descarga respondió ${res.status}`);
  const hash = createHash('sha256');
  let bytes = 0;
  const out = createWriteStream(partial);
  // Un fallo al escribir (disco lleno, o un trozo pendiente al cancelar) nunca cierra la app.
  let failed = null;
  out.on('error', error => { failed = error; });
  try {
    for await (const chunk of res.body) {
      hash.update(chunk);
      bytes += chunk.length;
      if (bytes > asset.size) throw new Error('La descarga es más grande de lo esperado.');
      if (failed) throw failed;
      if (!out.write(chunk)) await new Promise(r => { const go = () => { out.off('drain', go); out.off('close', go); r(); }; out.once('drain', go); out.once('close', go); });
    }
    if (failed) throw failed;
    await new Promise((resolve, reject) => out.end(error => (error ? reject(error) : resolve())));
  } catch (error) {
    await new Promise(r => { if (out.closed) r(); else { out.once('close', r); out.destroy(); } });
    rmSync(partial, { force: true });
    throw error;
  }
  const sha256 = hash.digest('hex');
  if (bytes !== asset.size || statSync(partial).size !== asset.size) {
    rmSync(partial, { force: true });
    throw new Error('La descarga quedó incompleta.');
  }
  if (asset.sha256 && sha256 !== asset.sha256) {
    rmSync(partial, { force: true });
    throw new Error('La huella del archivo no coincide con la de GitHub.');
  }
  rmSync(destination, { force: true });
  renameSync(partial, destination);
  return destination;
}

async function fileIsGood(file, { size, sha256 }) {
  try {
    if (!sha256 || statSync(file).size !== size) return false;
    const hash = createHash('sha256');
    for await (const part of createReadStream(file, { highWaterMark: 1 << 20 })) hash.update(part);
    return hash.digest('hex') === sha256;
  } catch { return false; }
}

// Deja en `destination` el .exe nuevo bajando lo menos posible. Avisa con onSize(bytes) cuánto va a bajar.
async function fetchUpdate(fetchImpl, asset, currentFile, destination, onSize = () => {}) {
  if (await fileIsGood(destination, asset)) return destination;
  if (asset.partsUrl && asset.sha256) {
    const partial = destination + '.part';
    try {
      const res = await fetchImpl(asset.partsUrl, { headers: { 'User-Agent': 'Arena-Live-Windows' } });
      if (!res.ok) throw new Error(`La lista de partes respondió ${res.status}`);
      const manifest = await res.json();
      if (!delta.validManifest(manifest, asset)) throw new Error('La lista de partes no corresponde a este archivo.');
      const { steps, bytes, worthIt } = await delta.plan(manifest, currentFile);
      if (worthIt) {
        onSize(bytes);
        if (await delta.assemble(fetchImpl, asset.url, steps, currentFile, partial) !== asset.sha256) throw new Error('La huella no coincide.');
        rmSync(destination, { force: true });
        renameSync(partial, destination);
        return destination;
      }
    } catch (error) {
      rmSync(partial, { force: true });
      console.error('Actualización por partes, se baja entera:', error?.message || error);
    }
  }
  onSize(asset.size);
  return download(fetchImpl, asset, destination);
}

// actualizacion.json: {version, file, size, sha256, replaces, tries}. `file` es el que debe abrirse y `replaces`, los
// que sobran después (hasta la v1.30.0 era uno solo). Vive en la carpeta de datos de la app, junto al .exe.
function readState(stateFile) {
  try {
    const state = JSON.parse(readFileSync(stateFile, 'utf8'));
    if (!state || typeof state.file !== 'string' || !parseVersion(state.version)) return null;
    return { ...state, replaces: [state.replaces].flat().filter(file => typeof file === 'string' && file) };
  } catch { return null; }
}
function writeState(stateFile, state) {
  if (!state) { rmSync(stateFile, { force: true }); return; }
  mkdirSync(dirname(stateFile), { recursive: true });
  writeFileSync(stateFile, JSON.stringify(state, null, 2));
}

// ¿Quedó lista una versión más nueva que nunca se abrió? Tras dos intentos fallidos se sigue con la vieja.
async function pendingUpdate(stateFile, currentVersion, currentFile) {
  const state = readState(stateFile);
  if (!state || samePath(state.file, currentFile) || !isNewer(state.version, currentVersion) || (state.tries || 0) >= 2) return null;
  return await fileIsGood(state.file, state) ? state : null;
}

// Abre el .exe nuevo. mode «abrir»: queda abierto; «limpiar»: solo ocupa el lugar del anterior y termina, sin ventana.
function launchUpdate(spawn, file, mode, args = []) {
  const child = spawn(file, args, {
    cwd: dirname(file), detached: true, stdio: 'ignore', env: { ...process.env, ARENA_UPDATE_MODE: mode }
  });
  child.on('error', error => console.error('No se pudo abrir la versión nueva:', error?.message || error));
  child.unref();
}

// El .exe anterior sigue ocupado unos segundos mientras su lanzador borra sus archivos temporales.
async function removeWhenFree(file, { tries = 180, wait = 500 } = {}) {
  for (let i = 0; i < tries; i++) {
    try { rmSync(file, { force: true }); if (!existsSync(file)) return true; } catch { /* sigue ocupado */ }
    await new Promise(r => setTimeout(r, wait));
  }
  return false;
}

// Lo que sobra junto a la app: otros .exe de Arena Live de esta versión o anteriores, y restos de descargas.
function extraFiles(homeFile, currentVersion, keep = []) {
  const dir = dirname(homeFile);
  const found = { versions: [], leftovers: [] };
  let names = [];
  try { names = readdirSync(dir); } catch { return found; }
  for (const name of names) {
    const file = join(dir, name);
    if ([homeFile, ...keep].some(other => samePath(file, other))) continue;
    const match = VERSIONED_NAME.exec(name);
    if (match ? parseVersion(match[1]) && !isNewer(match[1], currentVersion) : UPDATE_NAME.test(name)) found.versions.push(file);
    else if (LEFTOVER.test(name)) found.leftovers.push(file);
  }
  return found;
}

// Cada .exe portable se descomprime en su propia carpeta temporal (nsXXXX.tmp\app), así dos copias pueden cruzarse un
// momento al actualizar. Si la PC se apaga de golpe, esa carpeta queda: aquí están las de hace más de un día.
function abandonedUnpacks(tempDir, ownExe, now = Date.now()) {
  let names = [];
  try { names = readdirSync(tempDir); } catch { return []; }
  return names.filter(name => /^ns\w+\.tmp$/i.test(name)).map(name => join(tempDir, name)).filter(dir => {
    const exe = join(dir, 'app', APP_FILE);
    try { return !samePath(exe, ownExe) && now - statSync(exe).ctimeMs > 86_400_000 && now - statSync(dir).ctimeMs > 86_400_000; } catch { return false; }
  });
}

// Los accesos directos que abrían el .exe anterior pasan a abrir el nuevo.
function retargetShortcuts(shell, roots, oldFile, newFile) {
  let changed = 0;
  for (const { dir, deep } of roots) {
    let names = [];
    try { names = readdirSync(dir, { recursive: deep }); } catch { continue; }
    for (const name of names) {
      if (!/\.lnk$/i.test(name)) continue;
      const file = join(dir, name);
      try {
        const link = shell.readShortcutLink(file);
        if (!link.target || !samePath(link.target, oldFile)) continue;
        const next = { target: newFile, cwd: dirname(newFile) };
        if (link.icon && samePath(link.icon, oldFile)) Object.assign(next, { icon: newFile, iconIndex: link.iconIndex || 0 });
        if (shell.writeShortcutLink(file, 'update', next)) changed++;
      } catch { /* acceso directo ilegible: no se toca */ }
    }
  }
  return changed;
}

module.exports = {
  LATEST_URL, APP_FILE, PARTS_SUFFIX, samePath, parseVersion, isNewer, pickAsset, checkLatest, homeOf, install, download,
  fetchUpdate, fileIsGood, readState, writeState, pendingUpdate, launchUpdate, removeWhenFree, extraFiles, abandonedUnpacks, retargetShortcuts
};
