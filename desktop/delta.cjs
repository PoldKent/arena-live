'use strict';
// Descarga por diferencias del .exe portable.
// Cada .exe publicado lleva al lado una lista de sus trozos (tamaño y huella). El corte lo decide el contenido,
// no la posición, así que un cambio en medio del archivo solo altera los trozos que toca. La app corta igual el
// .exe que está abierto, copia de ahí los trozos que ya tiene y pide a GitHub solo los que faltan.
// No necesita ninguna versión vieja en GitHub. Quien llama comprueba la huella SHA-256 del resultado.
const { createHash } = require('node:crypto');
const { open } = require('node:fs/promises');

const FORMAT = 1;
const MIN = 4 * 1024;
const MAX = 64 * 1024;
const MASK = 0xfffc0000; // 14 bits: trozos de unos 16 KB
const HASH_BYTES = 16;
const READ = 2 * 1024 * 1024;
const JOIN_GAP = 64 * 1024; // bajar un hueco pequeño cuesta menos que otra petición
const MAX_RANGES = 200;
const MAX_SHARE = 0.7; // si hay que bajar casi todo, conviene bajarlo entero

const GEAR = Uint32Array.from({ length: 256 }, (_, i) => createHash('sha256').update('arena' + i).digest().readUInt32LE(0));

function cut(bytes, start, end) {
  const limit = Math.min(start + MAX, end);
  let hash = 0;
  for (let i = start + MIN; i < limit; i++) {
    hash = ((hash << 1) + GEAR[bytes[i]]) >>> 0;
    if ((hash & MASK) === 0) return i + 1;
  }
  return limit;
}

// Lee de a poco y suelta el hilo en cada lectura: el juego sigue corriendo mientras tanto.
async function* chunksOf(file) {
  const handle = await open(file, 'r');
  try {
    const buffer = Buffer.allocUnsafe(READ + MAX);
    let have = 0, offset = 0, ended = false;
    while (!ended || have) {
      while (!ended && have < buffer.length) {
        const { bytesRead } = await handle.read(buffer, have, buffer.length - have, offset + have);
        if (!bytesRead) ended = true;
        have += bytesRead;
      }
      let at = 0;
      while (at < have && (ended || have - at >= MAX)) {
        const next = cut(buffer, at, have);
        const hash = createHash('sha256').update(buffer.subarray(at, next)).digest().subarray(0, HASH_BYTES).toString('base64');
        yield { hash, offset: offset + at, size: next - at };
        at = next;
      }
      buffer.copyWithin(0, at, have);
      have -= at;
      offset += at;
    }
  } finally { await handle.close(); }
}

async function buildManifest(file) {
  const sha = createHash('sha256');
  const handle = await open(file, 'r');
  try { for await (const part of handle.createReadStream({ autoClose: false })) sha.update(part); } finally { await handle.close(); }
  const chunks = [];
  let size = 0;
  for await (const chunk of chunksOf(file)) { chunks.push([chunk.hash, chunk.size]); size += chunk.size; }
  return { format: FORMAT, size, sha256: sha.digest('hex'), chunks };
}

function validManifest(manifest, asset) {
  return manifest?.format === FORMAT && manifest.size === asset.size && Array.isArray(manifest.chunks) &&
    (!asset.sha256 || manifest.sha256 === asset.sha256) &&
    manifest.chunks.every(c => typeof c?.[0] === 'string' && Number.isInteger(c[1]) && c[1] > 0 && c[1] <= MAX) &&
    manifest.chunks.reduce((sum, c) => sum + c[1], 0) === manifest.size;
}

// Pasos en orden para armar el archivo nuevo: {copy,size} sale del .exe abierto y {fetch,size} de GitHub.
async function plan(manifest, oldFile) {
  const known = new Map();
  for await (const chunk of chunksOf(oldFile)) known.set(chunk.hash + chunk.size, chunk.offset);
  const steps = [];
  let offset = 0;
  for (const [hash, size] of manifest.chunks) {
    const from = known.get(hash + size);
    const last = steps[steps.length - 1];
    if (from === undefined) {
      if (last && last.fetch !== undefined) last.size += size;
      else steps.push({ fetch: offset, size });
    } else if (last && last.copy !== undefined && last.copy + last.size === from) last.size += size;
    else steps.push({ copy: from, size });
    offset += size;
  }
  const joined = [];
  for (let i = 0; i < steps.length; i++) {
    const last = joined[joined.length - 1], step = steps[i];
    if (last?.fetch !== undefined && (step.fetch !== undefined || (step.size <= JOIN_GAP && steps[i + 1]?.fetch !== undefined))) last.size += step.size;
    else joined.push({ ...step });
  }
  const fetches = joined.filter(step => step.fetch !== undefined);
  const bytes = fetches.reduce((sum, step) => sum + step.size, 0);
  return { steps: joined, bytes, worthIt: fetches.length <= MAX_RANGES && bytes <= manifest.size * MAX_SHARE };
}

async function fetchRange(fetchImpl, url, start, size) {
  for (let attempt = 1; ; attempt++) {
    try {
      const end = start + size - 1;
      const res = await fetchImpl(url, { headers: { 'User-Agent': 'Arena-Live-Windows', Range: `bytes=${start}-${end}` } });
      if (res.status !== 206 || !String(res.headers.get('content-range')).startsWith(`bytes ${start}-${end}/`)) {
        await res.body?.cancel().catch(() => {});
        throw new Error(`GitHub no entregó la parte pedida (${res.status}).`);
      }
      const data = Buffer.from(await res.arrayBuffer());
      if (data.length !== size) throw new Error('Una parte llegó incompleta.');
      return data;
    } catch (error) {
      if (attempt >= 3) throw error;
      await new Promise(resolve => setTimeout(resolve, attempt * 1000));
    }
  }
}

// Arma `partial` y devuelve su huella. Pide las partes de a 4 MB para no llenar la memoria.
async function assemble(fetchImpl, url, steps, oldFile, partial) {
  const PIECE = 4 * 1024 * 1024;
  const sha = createHash('sha256');
  const from = await open(oldFile, 'r');
  try {
    const out = await open(partial, 'w');
    try {
      for (const step of steps) {
        for (let done = 0; done < step.size;) {
          const size = Math.min(PIECE, step.size - done);
          let data;
          if (step.fetch !== undefined) data = await fetchRange(fetchImpl, url, step.fetch + done, size);
          else {
            data = Buffer.allocUnsafe(size);
            for (let have = 0; have < size;) {
              const { bytesRead } = await from.read(data, have, size - have, step.copy + done + have);
              if (!bytesRead) throw new Error('El .exe abierto cambió mientras se copiaba.');
              have += bytesRead;
            }
          }
          sha.update(data);
          await out.writeFile(data);
          done += size;
        }
      }
    } finally { await out.close(); }
  } finally { await from.close(); }
  return sha.digest('hex');
}

module.exports = { chunksOf, buildManifest, validManifest, plan, assemble };
