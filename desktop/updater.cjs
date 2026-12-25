'use strict';
// Actualización sola de la app portable de Windows.
// Al abrir, mira la última Release publicada en GitHub. Si trae una versión más nueva,
// baja el .exe portable en segundo plano junto al que está abierto y comprueba su tamaño
// y su huella SHA-256. Al cerrar la app, un pequeño script de PowerShell espera a que el
// .exe viejo quede libre, lo reemplaza por el nuevo (mismo nombre y lugar, así los accesos
// directos siguen sirviendo) y, si se pidió, lo vuelve a abrir.
// Solo usa Releases publicadas: los borradores no llegan a nadie.
const { createHash } = require('node:crypto');
const { createWriteStream, existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');

const REPO = 'PoldKent/arena-live';
const LATEST_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
const DOWNLOAD_PREFIX = `https://github.com/${REPO}/releases/download/`;
const ASSET_NAME = /^Arena-Live-v\d+\.\d+\.\d+-Windows-portable\.exe$/;
const UPDATE_FILE = 'Arena-Live-actualizacion.exe';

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
  return { name: asset.name, url: asset.browser_download_url, size: Number(asset.size), sha256: digest ? digest[1].toLowerCase() : '' };
}

async function checkLatest(fetchImpl, currentVersion) {
  const res = await fetchImpl(LATEST_URL, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Arena-Live-Windows' } });
  if (!res.ok) throw new Error(`GitHub respondió ${res.status}`);
  const release = await res.json();
  const version = String(release.tag_name || '').replace(/^v/i, '');
  const asset = pickAsset(release);
  return { version, asset, newer: Boolean(asset) && isNewer(version, currentVersion) };
}

function updatePath(portableFile, fallbackDir) {
  const dir = dirname(portableFile);
  try {
    const probe = join(dir, '.arena-live-escritura');
    writeFileSync(probe, '');
    rmSync(probe, { force: true });
    return join(dir, UPDATE_FILE);
  } catch {
    mkdirSync(fallbackDir, { recursive: true });
    return join(fallbackDir, UPDATE_FILE);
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

const psQuote = value => `'${String(value).replace(/'/g, "''")}'`;

// Script que corre después de cerrar la app. El lanzador portable sigue vivo unos segundos
// mientras borra sus archivos temporales, por eso se reintenta hasta que el .exe quede libre.
function swapScript({ waitPid, target, source, relaunch }) {
  return [
    "$ErrorActionPreference = 'SilentlyContinue'",
    `$target = ${psQuote(target)}`,
    `$source = ${psQuote(source)}`,
    Number.isInteger(waitPid) && waitPid > 0 ? `Wait-Process -Id ${waitPid} -Timeout 60` : '',
    '$ok = $false',
    'for ($i = 0; $i -lt 120 -and -not $ok; $i++) {',
    '  try { Move-Item -LiteralPath $source -Destination $target -Force -ErrorAction Stop; $ok = $true }',
    '  catch { Start-Sleep -Milliseconds 500 }',
    '}',
    relaunch ? 'if ($ok) { Start-Process -FilePath $target }' : '',
    'Remove-Item -LiteralPath $PSCommandPath -Force'
  ].filter(Boolean).join('\r\n') + '\r\n';
}

function writeSwapScript(dir, options) {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'arena-live-actualizar.ps1');
  // Con BOM, PowerShell 5 lee bien rutas con tildes o ñ.
  writeFileSync(file, '\ufeff' + swapScript(options), 'utf8');
  return file;
}

function runSwap(spawn, scriptFile) {
  const child = spawn('powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', scriptFile],
    { detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
}

function leftoverUpdate(portableFile, fallbackDir) {
  return [join(dirname(portableFile), UPDATE_FILE), join(fallbackDir, UPDATE_FILE)].filter(file => existsSync(file));
}

module.exports = {
  LATEST_URL, UPDATE_FILE, parseVersion, isNewer, pickAsset, checkLatest, updatePath,
  download, swapScript, writeSwapScript, runSwap, leftoverUpdate
};
