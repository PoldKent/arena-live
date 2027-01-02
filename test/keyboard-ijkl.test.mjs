import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readEngineSource} from './read-engine-source.mjs';

const source = await readEngineSource();
const options = await readFile(new URL('../portable/mobile-options.js', import.meta.url), 'utf8');
const runtime = await readFile(new URL('../portable/mobile-runtime.js', import.meta.url), 'utf8');

const block = (from, to) => source.slice(source.indexOf(from), source.indexOf(to));
// The table of keys on its own, with what the browser keeps.
const table = (saved = null) => new Function('localStorage', 'refreshStreamerControlLabels', 'KEYBOARD_DIR_COPY', 'currentLanguage',
  "let arenaKeyScheme='classic';" + block('const ARENA_KEY_SCHEME_KEY=', '// K hits (held') + 'return {binds:arenaKeyBinds,action:arenaKeyAction,set:setArenaKeyBind,reset:resetArenaKeyBinds,labels:arenaKeyLabels,name:arenaKeyName,scheme:v=>arenaKeyScheme=v};')
  ({getItem: () => saved, setItem() {}}, () => {}, {es: {space: 'Espacio'}}, 'es');

test('v1.119 the keys of always stay on WASD and IJKL, and the arrows have Z X C V beside them', () => {
  const keys = table();
  for (const [name, action] of Object.entries({w: 'up', a: 'left', s: 'down', d: 'right', arrowup: 'up', i: 'jump', space: 'jump', k: 'attack', z: 'attack', j: 'guard', c: 'guard', l: 'special', x: 'special', u: 'grab', v: 'grab', o: 'dash'}))
    assert.equal(keys.action(name), action, name);
  for (const old of ['e', 'q', 'r', 'f', '', 'p']) assert.equal(keys.action(old), null, old);
  keys.scheme('dir');
  for (const [name, action] of Object.entries({i: 'hitUp', j: 'hitLeft', k: 'hitDown', l: 'hitRight', o: 'special', u: 'grab', space: 'jump'})) assert.equal(keys.action(name), action, name);
});

test('v1.119 a key can change; the one it takes is swapped, and no key does two things', () => {
  const keys = table();
  assert.equal(keys.set('attack', 0, 'l'), true);
  assert.deepEqual([keys.binds.classic.attack, keys.binds.classic.special], [['l', 'z'], ['k', 'x']]);
  for (const bad of ['p', 'escape', 'tab', 'enter', 'f5', 'control', '']) assert.equal(keys.set('attack', 0, bad), false, bad);
  assert.equal(keys.set('dash', 1, 'shift'), true); assert.equal(keys.labels('dash'), 'O / ⇧');
  const all = Object.values(keys.binds.classic).flat().filter(Boolean); assert.equal(new Set(all).size, all.length);
  keys.reset(); assert.equal(keys.labels('attack'), 'K / Z'); assert.equal(keys.labels('jump'), 'I / Espacio');
  // What the browser kept comes back, and something broken does not.
  const saved = table(JSON.stringify({classic: {attack: ['m', ''], guard: ['p', 'c'], jump: 'x'}}));
  assert.deepEqual([saved.binds.classic.attack, saved.binds.classic.guard, saved.binds.classic.jump], [['m', ''], ['j', 'c'], ['i', 'space']]);
});

test('v0.82 the keyboard hint and the Cómo pelear guide show IJKL', () => {
  assert.match(source, /<kbd[^>]*>I<\/kbd> <span id="keyboardJumpLabel">/);
  assert.match(source, /<kbd[^>]*>K<\/kbd> <span id="keyboardHitLabel">/);
  assert.match(source, /<kbd[^>]*>L<\/kbd> <span id="specialAttackHintLabel">/);
  assert.match(source, /<kbd[^>]*>J<\/kbd> <span id="keyboardGuardLabel">defensa · mantén K: remate/);
  const help = runtime.slice(runtime.indexOf('const ARENA_GAME_HELP=['), runtime.indexOf('function arenaGameBuildHelp'));
  for (const keys of ["'I o Espacio'", "'K'", "'W/S + K'", "'Mantén K y suelta'", "'Mantén J'", "'O, o dos toques de A/D'", "'U'", "'J justo antes del golpe'", "'L'", "'K ×8'", "'L con energía llena'", "'O + dirección'"])
    assert.ok(help.includes(keys), keys);
  assert.doesNotMatch(help, /'(E|R|Q)'|[' ](E|Q|R) [+y]|Mantén [EQ]|E E E/);
});

test('v0.83 Direccional: IJKL are directions, W aims up, Space jumps, the away key guards', () => {
  assert.match(source, /const ARENA_KEY_SCHEME_KEY='arenaLiveKeySchemeV1'/);
  assert.match(source, /const ARENA_DIR_KEYS=Object\.freeze\(\{i:\[0,-1\],j:\[-1,0\],k:\[0,1\],l:\[1,0\]\}/);
  const down = block('function arenaKeyPress', 'function arenaKeyRelease');
  // W only aims (or walks north in isometric); Space is the one jump key.
  assert.match(down, /if\(move\)\{[^\n]*keys\[move\]=true;return;\}\n\s*if\(action==='jump'\)\{/);
  assert.match(source, /function arenaDirAim\(vx,vy\)\{[^\n]*keys\.w&&!keys\.s\)return 'up'/);
  // The away key guards against the nearest rival; there are no alternative variants left.
  assert.match(source, /triggerProtagonistDefense\(true\)/);
  assert.doesNotMatch(source, /iAuto|arenaDirOptions|arenaDir\.back/);
  // Settings: a PC select and an Opciones row on the phone, hidden on touch devices.
  assert.match(source, /<select id="arenaKeyScheme" onchange="setArenaKeyScheme\(this\.value\)"/);
  assert.match(options, /arenaOptionPick\('keys','Teclado','keyScheme',null,\{classic:'Clásico',dir:'Direccional'\}[^\n]*shown:\(\)=>!document\.body\.classList\.contains\('touch-device'\)/);
});

test('v0.83 Direccional texts exist in eight languages', () => {
  const block = source.slice(source.indexOf('const KEYBOARD_DIR_COPY'), source.indexOf('function refreshStreamerControlLabels'));
  for (const lang of ['es','en','fr','de','zh','ja','pt','it']) assert.match(block, new RegExp('\\b' + lang + ': \\{"move"'), lang);
  const rows = JSON.parse(runtime.match(/const ARENA_MOBILE_TRANSLATIONS=Object\.freeze\((\[[^\n]+\])\);/)[1]);
  const keys = new Set(rows.map(row => row[0]));
  const dir = runtime.match(/const ARENA_GAME_HELP_DIR=\{([^}]*)\}/)[1];
  for (const [, value] of dir.matchAll(/:'([^']+)'/g)) assert.ok(keys.has(value), value);
  for (const label of ['Teclado', 'Clásico', 'Direccional']) assert.ok(keys.has(label), label);
  assert.match(dir, /'Salto':'Espacio'/);
});
