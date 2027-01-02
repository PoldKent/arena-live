import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readEngineSource} from './read-engine-source.mjs';

const source = await readEngineSource();
const options = await readFile(new URL('../portable/mobile-options.js', import.meta.url), 'utf8');
const runtime = await readFile(new URL('../portable/mobile-runtime.js', import.meta.url), 'utf8');

test('v0.82 the four fight buttons sit on IJKL: I jump, K hit, J defense, L special', () => {
  assert.match(source, /if \(k === 'k'\) \{if \(keys\.a !== keys\.d[^\n]*arenaProtaAttackPress\(/);
  assert.match(source, /if \(k === 'j'\) triggerProtagonistDefense\(true\);/);
  assert.match(source, /if \(k === 'l'\) triggerProtagonistSpecialAttack\(/);
  assert.match(source, /if \(e\.code === 'Space' \|\| k === 'i'\) \{\s*if \(!keys\.space\) keys\.jumpPressed = true;/);
  assert.match(source, /if \(k === 'k' && arenaProtaChargeHeld\) arenaProtaAttackRelease\(/);
  assert.match(source, /if \(k === 'j' && arenaProtaGuardHeld\) triggerProtagonistDefense\(false\);/);
  // W and ↑ only aim up now; the old fight keys no longer act.
  assert.doesNotMatch(source, /!keys\.w\) keys\.jumpPressed = true/);
  assert.doesNotMatch(source, /if \(k === '[eqrf]'\) (\{if \(keys|trigger)/);
});

test('v0.82 the keyboard hint and the Cómo pelear guide show IJKL', () => {
  assert.match(source, /<kbd[^>]*>I<\/kbd> <span id="keyboardJumpLabel">/);
  assert.match(source, /<kbd[^>]*>K<\/kbd> <span id="keyboardHitLabel">/);
  assert.match(source, /<kbd[^>]*>L<\/kbd> <span id="specialAttackHintLabel">/);
  assert.match(source, /<kbd[^>]*>J<\/kbd> <span id="keyboardGuardLabel">defensa · mantén K: remate/);
  const help = runtime.slice(runtime.indexOf('const ARENA_GAME_HELP=['), runtime.indexOf('function arenaGameBuildHelp'));
  for (const keys of ["'I o Espacio'", "'K'", "'W/S + K'", "'Mantén K y suelta'", "'Mantén J'", "'J + A/D'", "'J justo antes del golpe'", "'L'", "'K ×8'", "'L con energía llena'", "'J + dirección'"])
    assert.ok(help.includes(keys), keys);
  assert.doesNotMatch(help, /'(E|R|Q)'|[' ](E|Q|R) [+y]|Mantén [EQ]|E E E/);
});

test('v0.83 Direccional: IJKL are directions, W aims up, Space jumps, the away key guards', () => {
  assert.match(source, /const ARENA_KEY_SCHEME_KEY='arenaLiveKeySchemeV1'/);
  assert.match(source, /if \(arenaKeySchemeDirectional\(\)\) \{ arenaDirKeyDown\(e, k\); return; \}/);
  assert.match(source, /if \(arenaKeySchemeDirectional\(\)\) \{ arenaDirKeyUp\(e, k\); return; \}/);
  assert.match(source, /const ARENA_DIR_KEYS=Object\.freeze\(\{i:\[0,-1\],j:\[-1,0\],k:\[0,1\],l:\[1,0\]\}/);
  const down = source.slice(source.indexOf('function arenaDirKeyDown'), source.indexOf('function arenaDirKeyUp'));
  // W only aims (or walks north in isometric); Space is the one jump key.
  assert.doesNotMatch(down, /move==='w'[^\n]*jumpPressed/);
  assert.match(down, /e\.code==='Space'\)\{if\(!keys\.space\)keys\.jumpPressed=true/);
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
