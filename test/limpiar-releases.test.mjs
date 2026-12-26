import test from 'node:test';
import assert from 'node:assert/strict';
import { obsoleteReleases } from '../tools/limpiar-releases.mjs';

const release = (tag, { draft = false, state = 'uploaded', exe = true } = {}) => ({
  tag_name: tag, draft,
  assets: exe ? [{ state, size: 120_000_000, name: tag.startsWith('creador') ? 'Creador-de-Narradores.exe' : `Arena-Live-${tag}-Windows-portable.exe` }] : []
});
const draft = tag => release(tag, { draft: true });
const tags = list => obsoleteReleases(list).map(item => item.tag_name).sort();

test('sin publicar la nueva, conserva la publicada y el último borrador', () => {
  assert.deepEqual(tags([draft('v1.21.1'), draft('v1.21.0'), draft('v1.18.0'), draft('v1.16.2'), release('v1.17.0'), release('v1.16.0')]),
    ['v1.16.0', 'v1.16.2', 'v1.18.0', 'v1.21.0']);
});

test('al publicar la nueva queda solo ella', () => {
  assert.deepEqual(tags([release('v1.21.1'), draft('v1.21.0'), release('v1.17.0')]), ['v1.17.0', 'v1.21.0']);
});

test('la publicada no se borra si la nueva no tiene su .exe completo', () => {
  assert.deepEqual(tags([release('v1.21.1', { exe: false }), release('v1.17.0')]), []);
  assert.deepEqual(tags([release('v1.21.1', { state: 'starter' }), release('v1.17.0')]), []);
});

test('cada programa se limpia por separado, compara números y no toca otras etiquetas', () => {
  assert.deepEqual(tags([release('v1.10.0'), release('v1.9.0'), draft('creador-v1.0.1'), draft('creador-v1.0.0'), release('narrador-1')]),
    ['creador-v1.0.0', 'v1.9.0']);
});

test('el Creador se reconoce con la versión en el nombre del archivo (desde la 2.3.0)', () => {
  const creator = { tag_name: 'creador-v2.3.0', draft: false, assets: [{ state: 'uploaded', size: 120_000_000, name: 'Creador-de-Narradores-v2.3.0.exe' }] };
  assert.deepEqual(tags([creator, release('creador-v2.2.0')]), ['creador-v2.2.0']);
});
