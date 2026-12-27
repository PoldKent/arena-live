'use strict';
// Dónde guardan sus archivos las apps de Windows: en una carpeta junto al .exe, no en AppData. PolKent lo pidió así.
// La usan el Creador de Narradores (app.cjs) y Arena Live (desktop/main.cjs).
// Lo que versiones anteriores dejaron en AppData se trae una sola vez: primero se copia, y solo cuando la copia está
// entera se borra el original. Si algo falla, se sigue usando AppData y se intenta otra vez al volver a abrir.
const { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, lstatSync, realpathSync, renameSync, rmSync, rmdirSync, writeFileSync } = require('node:fs');
const { cp, rename, rm } = require('node:fs/promises');
const { dirname, join, resolve, sep } = require('node:path');

const NOTE = 'traslado.json';
// Cachés que el navegador interno vuelve a crear, y su candado: no se copian.
const CACHES = ['Cache', 'Code Cache', 'GPUCache', 'GrShaderCache', 'ShaderCache', 'GraphiteDawnCache', 'DawnCache', 'DawnGraphiteCache', 'DawnWebGPUCache', 'Crashpad', 'blob_storage', 'lockfile'];
const list = dir => { try { return readdirSync(dir); } catch { return []; } };
const real = file => { try { return realpathSync.native(file); } catch { return resolve(file); } };
const readNote = data => { try { const note = JSON.parse(readFileSync(join(data, NOTE), 'utf8')); return typeof note.from === 'string' && Array.isArray(note.small) && Array.isArray(note.big) ? note : null; } catch { return null; } };
function copyTree(from, to) {
  let entries;
  try { entries = readdirSync(from, { withFileTypes: true }); } catch (error) { if (error.code !== 'ENOTDIR') throw error; copyFileSync(from, to); return; }
  mkdirSync(to, { recursive: true });
  for (const entry of entries) (entry.isDirectory() ? copyTree : copyFileSync)(join(from, entry.name), join(to, entry.name));
}
const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Se llama antes de que la app esté lista, porque ahí el navegador interno abre sus archivos: por eso no espera nada.
// `dir` es la carpeta del .exe ('' = sin .exe portable, todo queda donde estaba). `big` son las carpetas que pesan
// gigas: las mueve finish(). `skip` no se toca. Devuelve busy si la versión anterior sigue abierta.
function useFolder({ app, dir, name, big = [], skip = [], waitSeconds = 0 }) {
  const legacy = app.getPath('userData'), data = dir ? join(dir, name) : legacy;
  if (!dir || real(data).toLowerCase() === real(legacy).toLowerCase()) return { data: legacy, legacy, moved: false };
  if (!existsSync(data)) {
    const fresh = data + '.nueva', old = list(legacy).filter(item => !skip.includes(item)), small = old.filter(item => !big.includes(item));
    const worth = old.some(item => !CACHES.includes(item));
    let locked = false;
    try {
      rmSync(fresh, { recursive: true, force: true });
      mkdirSync(fresh, { recursive: true });
      if (worth) {
        // Con la versión anterior abierta, sus archivos cambiarían a mitad de la copia.
        for (let left = waitSeconds * 2; !(locked = app.requestSingleInstanceLock()) && left > 0; left--) pause(500);
        if (!locked) { rmSync(fresh, { recursive: true, force: true }); return { data: legacy, legacy, moved: false, busy: true }; }
        for (const item of small) if (!CACHES.includes(item)) copyTree(join(legacy, item), join(fresh, item));
        writeFileSync(join(fresh, NOTE), JSON.stringify({ from: legacy, small, big: big.filter(item => old.includes(item)) }));
      }
      renameSync(fresh, data);
    } catch (error) {
      try { rmSync(fresh, { recursive: true, force: true }); } catch { /* la próxima vez */ }
      if (!existsSync(data)) { console.error('Carpeta de datos:', error?.message || error); return { data: legacy, legacy, moved: false }; }
    } finally { if (locked) app.releaseSingleInstanceLock(); }
  }
  app.setPath('userData', data);
  app.setPath('sessionData', data);
  return { data, legacy, moved: true };
}

// Con la app ya lista: borra de AppData lo copiado y trae las carpetas grandes. En el mismo disco es inmediato; de un
// disco a otro tarda, y entonces avisa con onSlow().
async function finish(folder, { onSlow = () => {}, move = rename } = {}) {
  const note = folder.moved && readNote(folder.data);
  if (note) {
    let left = false;
    const big = [];
    for (const item of note.small) await rm(join(note.from, item), { recursive: true, force: true }).catch(() => { left = true; });
    for (const item of note.big) {
      const from = join(note.from, item), to = join(folder.data, item), part = to + '.parte';
      if (!existsSync(from)) continue;
      try {
        if (!existsSync(to)) {
          await move(from, to).catch(async error => {
            if (error.code !== 'EXDEV') throw error;
            onSlow();
            await rm(part, { recursive: true, force: true });
            await cp(from, part, { recursive: true });
            await rename(part, to);
          });
        }
        await rm(from, { recursive: true, force: true }).catch(() => { left = true; });
      } catch (error) {
        console.error('Traslado de ' + item + ':', error?.message || error);
        await rm(part, { recursive: true, force: true }).catch(() => {});
        big.push(item);
      }
    }
    if (left || big.length) writeFileSync(join(folder.data, NOTE), JSON.stringify({ ...note, big }));
    else rmSync(join(folder.data, NOTE), { force: true });
  }
  if (folder.moved) removeIfEmpty(folder.legacy);
}
// Solo quita la carpeta de AppData cuando ya no tiene nada.
function removeIfEmpty(dir) {
  if (list(dir).every(item => item === 'lockfile')) try { rmSync(join(dir, 'lockfile'), { force: true }); rmdirSync(dir); } catch { /* no existe o está en uso */ }
}
// Una carpeta grande que no se pudo traer (en uso, disco lleno) se usa desde donde está.
function pathOf(folder, item) {
  const note = folder.moved && readNote(folder.data), old = note && join(note.from, item);
  return note && note.big.includes(item) && existsSync(old) && !existsSync(join(folder.data, item)) ? old : join(folder.data, item);
}
// La misma carpeta en dos sitios sin ocupar el doble. Solo funciona en el mismo disco; si no, no deja nada. Las
// descargas a medias no se enlazan: al seguirlas cambiarían en los dos sitios.
function linkFolder(from, to) {
  if (existsSync(to) || !existsSync(from)) return false;
  const part = to + '.parte';
  const walk = (a, b) => { mkdirSync(b, { recursive: true }); for (const entry of readdirSync(a, { withFileTypes: true })) if (!entry.name.endsWith('.part')) (entry.isDirectory() ? walk : linkSync)(join(a, entry.name), join(b, entry.name)); };
  try { rmSync(part, { recursive: true, force: true }); walk(from, part); renameSync(part, to); return true; }
  catch { try { rmSync(part, { recursive: true, force: true }); } catch { /* la próxima vez */ } return false; }
}
// Ventana pequeña mientras se copian gigas de un disco a otro.
function slowNotice(BrowserWindow, title) {
  const win = new BrowserWindow({ width: 460, height: 170, title, resizable: false, minimizable: true, maximizable: false, closable: false, autoHideMenuBar: true, backgroundColor: '#16141e', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  void win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html><title>${title}</title><body style="margin:0;display:grid;place-content:center;height:100vh;text-align:center;background:#16141e;color:#fff;font:16px Segoe UI,sans-serif"><b>Pasando tus archivos a la carpeta de la app…</b><p style="margin:.6em 0 0;color:#bbb">Solo pasa una vez. Puede tardar unos minutos.</p>`));
  return win;
}

// ---- «Borrar todos los datos» ----
// Una app abierta no puede borrar sus propios archivos: Windows los tiene ocupados. Por eso el botón abre otra vez el mismo
// .exe en modo «borrar» y se cierra; esa copia espera, borra y dice cómo quedó. Solo se borran rutas que la app crea.
const exists = file => { try { lstatSync(file); return true; } catch { return false; } };
const holds = (dir, file) => (real(file) + sep).toLowerCase().startsWith((real(dir) + sep).toLowerCase());

// Carpetas temporales donde Windows descomprimió esta app y que quedaron de cierres bruscos. Si una está en uso, no deja
// cambiarle el nombre y no se toca.
function eraseUnpacked(temp, exeName, ownExe) {
  for (const name of list(temp)) {
    if (!/^(?:ns\w+\.tmp(?:\.viejo)?|[A-Za-z0-9]{27}(?:\.viejo)?)$/i.test(name)) continue;
    const dir = join(temp, name);
    if (holds(dir, ownExe) || ![join(dir, 'app', exeName), join(dir, exeName)].some(exists)) continue;
    const old = name.endsWith('.viejo') ? dir : dir + '.viejo';
    try { if (old !== dir) renameSync(dir, old); rmSync(old, { recursive: true, force: true }); } catch { /* en uso */ }
  }
}
// Borra `paths` y devuelve lo que no se pudo. Lo ocupado se intenta otra vez. Nunca borra una carpeta que contenga `keep`.
async function erase(paths, { keep = '', tries = 120, wait = 500 } = {}) {
  const blocked = paths.filter(path => exists(path) && keep && holds(path, keep));
  let left = paths.filter(path => !blocked.includes(path));
  for (let turn = 1; ; turn++) {
    for (const path of left) await rm(path, { recursive: true, force: true }).catch(() => {});
    left = left.filter(exists);
    if (!left.length || turn >= tries) return [...blocked, ...left];
    await new Promise(done => setTimeout(done, wait));
  }
}
// Abre la copia que borra. Se resuelve cuando Windows ya la abrió: recién ahí la app puede cerrarse.
function launchErase(spawn, exe, env, args = []) {
  return new Promise((done, fail) => {
    const child = spawn(exe, args, { cwd: dirname(exe), detached: true, stdio: 'ignore', env: { ...process.env, ...env, BORRAR_ESPERA: String(process.pid) } });
    child.once('error', fail);
    child.once('spawn', () => { child.unref(); done(); });
  });
}
const alive = pid => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };
const escapeHtml = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// La copia que borra. Lo suyo vive en la carpeta temporal donde se descomprimió, que Windows quita al cerrarla.
function eraseMode({ app, BrowserWindow, title, exe, exeName, paths }) {
  const pid = Number(process.env.BORRAR_ESPERA) || 0, own = join(dirname(process.execPath), 'sesion');
  mkdirSync(own, { recursive: true });
  app.setPath('userData', own);
  app.setPath('sessionData', own);
  app.on('window-all-closed', () => app.exit(0));
  app.whenReady().then(async () => {
    let busy = true;
    const win = new BrowserWindow({ width: 560, height: 300, title, resizable: false, maximizable: false, autoHideMenuBar: true, backgroundColor: '#16141e', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
    win.on('close', event => { if (busy) event.preventDefault(); });
    const say = (state, head, text) => win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html><title>${title}</title><body data-estado="${state}" style="margin:0;padding:0 28px;display:grid;place-content:center;height:100vh;box-sizing:border-box;text-align:center;overflow-wrap:anywhere;background:#16141e;color:#fff;font:16px Segoe UI,sans-serif"><b role="status" style="font-size:19px;color:#ffd98a">${head}</b><p style="margin:.7em 0 0;color:#ccc">${text}</p>`)).catch(() => {});
    await say('borrando', 'Borrando todos los datos…', 'Puede tardar un momento. Esta ventana te avisa cuando termine.');
    for (let i = 0; i < 120 && pid && alive(pid); i++) await new Promise(done => setTimeout(done, 500));
    let left = paths;
    if (!pid || !alive(pid)) {
      // Sin esto, el navegador interno trata los .asar de las copias viejas como carpetas y no los borra.
      const asar = process.noAsar;
      process.noAsar = true;
      try { left = await erase(paths, { keep: exe }); eraseUnpacked(app.getPath('temp'), exeName, process.execPath); }
      finally { process.noAsar = asar; }
    }
    busy = false;
    left = left.filter(exists);
    if (left.length) await say('quedan', 'No se pudo borrar todo', 'Algo lo está usando. Cierra ' + title + ', ábrelo otra vez y repite, o bórralo a mano:<br>' + left.map(escapeHtml).join('<br>'));
    else await say('listo', 'Listo: se borraron todos los datos', 'Si ya no quieres el programa, cierra esta ventana y borra su .exe. Si lo vuelves a abrir, empieza como nuevo.');
  });
}

module.exports = { NOTE, useFolder, finish, pathOf, linkFolder, removeIfEmpty, slowNotice, erase, eraseUnpacked, launchErase, eraseMode };
