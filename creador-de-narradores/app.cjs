'use strict';
// La app de Windows: el mismo servidor local en su propia ventana.
const { app, BrowserWindow, Menu, dialog, shell } = require('electron');
const { spawn } = require('node:child_process');
const { dirname, join } = require('node:path');
const { writeFileSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const SMOKE = process.env.CREADOR_PRUEBA || '';
// Todo queda junto al .exe, en «Creador de Narradores - datos». El lanzador portable pone PORTABLE_EXECUTABLE_FILE.
const datos = require('./datos.cjs');
const EXE = app.isPackaged && !SMOKE && process.env.PORTABLE_EXECUTABLE_FILE || '';
const DATA_NAME = 'Creador de Narradores - datos';
// Lo abre el botón «Borrar todos los datos»: su carpeta, la de AppData de antes y la que usa sin .exe.
if (EXE && process.env.CREADOR_MODO === 'borrar') {
  const data = join(dirname(EXE), DATA_NAME);
  datos.eraseMode({ app, BrowserWindow, title: 'Creador de Narradores', exe: EXE, exeName: 'Creador de Narradores.exe',
    paths: [data, data + '.nueva', app.getPath('userData'), join(app.getPath('home'), '.creador-de-narradores')] });
  return;
}
const folder = datos.useFolder({ app, dir: EXE && dirname(EXE), name: DATA_NAME, big: ['narrador'] });
if (!SMOKE && (folder.busy || !app.requestSingleInstanceLock())) { app.quit(); process.exit(0); }
let win = null;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => { cerrar(); app.exit(0); });
let cerrar = () => {};
// Con un nombre propio, la barra de tareas usa el icono de esta ventana y no uno guardado de una versión anterior.
app.setAppUserModelId('PoldKent.CreadorDeNarradores.' + app.getVersion());
app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  let notice = null;
  try {
    await datos.finish(folder, { onSlow: () => { notice ||= datos.slowNotice(BrowserWindow, 'Creador de Narradores'); } });
    process.env.CREADOR_DIR ||= datos.pathOf(folder, 'narrador');
    const { serve } = await import(pathToFileURL(join(__dirname, 'servidor.mjs')).href);
    const { origin, creador } = await serve({ borrar: EXE ? async () => {
      await datos.launchErase(spawn, EXE, { CREADOR_MODO: 'borrar' }, process.argv.slice(1));
      setTimeout(() => { cerrar(); app.exit(0); }, 500); // la página alcanza a mostrar que se está cerrando
    } : null });
    cerrar = () => creador.close();
    win = new BrowserWindow({ width: 1040, height: 900, minWidth: 420, title: 'Creador de Narradores', ...(app.isPackaged ? {} : { icon: join(__dirname, 'icon.png') }),
      backgroundColor: '#16141e', webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
    notice?.destroy();
    // Solo esta página puede usar el micrófono; los enlaces se abren en el navegador.
    win.webContents.session.setPermissionRequestHandler((wc, permission, done) => done(permission === 'media' && wc.getURL().startsWith(origin + '/')));
    win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) void shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (event, url) => { if (!url.startsWith(origin + '/')) event.preventDefault(); });
    await win.loadURL(origin);
    if (SMOKE) {
      await new Promise(resolve => setTimeout(resolve, 2500));
      writeFileSync(join(SMOKE, 'app.png'), (await win.webContents.capturePage()).toPNG());
      const page = await win.webContents.executeJavaScript("fetch('/api/estado').then(r=>r.json()).then(s=>({title:document.title,total:s.total,shown:document.querySelectorAll('#frases li').length}))");
      // Si ya hay una frase hecha, se pulsa su botón de escuchar y se mide que el archivo tenga sonido.
      const sonido = await win.webContents.executeJavaScript(`(async () => {
        const li = document.querySelector('#frases li.lista'); if (!li) return null;
        document.getElementById('detalle').open = true; li.children[1].click(); await new Promise(r => setTimeout(r, 1500));
        const player = document.getElementById('player'), bytes = await (await fetch(player.src)).arrayBuffer(), ctx = new AudioContext();
        const peak = (await ctx.decodeAudioData(bytes)).getChannelData(0).reduce((max, v) => Math.max(max, Math.abs(v)), 0);
        return { peak, seconds: player.duration, at: player.currentTime, error: player.error?.message || '', says: document.getElementById('sonando').textContent };
      })()`, true);
      const sherpa = await import('sherpa-onnx-node').then(m => typeof (m.default || m).OfflineRecognizer, error => String(error));
      const motor = await import('node:child_process').then(({ execFileSync }) => execFileSync(join(process.resourcesPath, 'motor', 'audiocpp_server.exe'), ['--version'], { windowsHide: true, timeout: 60000 }).toString().trim(), String).catch(String);
      writeFileSync(join(SMOKE, 'app.json'), JSON.stringify({ ...page, sonido, sherpa, motor }));
      app.exit(0);
    }
  } catch (error) {
    if (SMOKE) { writeFileSync(join(SMOKE, 'app.json'), JSON.stringify({ error: String(error?.stack || error) })); app.exit(1); return; }
    dialog.showErrorBox('El Creador de Narradores no pudo empezar', String(error?.stack || error).slice(0, 1200));
    app.exit(1);
  }
});
