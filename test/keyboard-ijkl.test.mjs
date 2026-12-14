import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readEngineSource} from './read-engine-source.mjs';

const source = await readEngineSource();
const runtime = await readFile(new URL('../portable/mobile-runtime.js', import.meta.url), 'utf8');

test('v0.82 the four fight buttons sit on IJKL: I jump, K hit, J defense, L special', () => {
  assert.match(source, /if \(k === 'k'\) \{if \(keys\.a !== keys\.d\)[^\n]*arenaProtaAttackPress\(/);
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
  for (const keys of ["'I o Espacio'", "'K'", "'W/S + K'", "'Mantén K y suelta'", "'Mantén J'", "'J + A/D'", "'J justo antes del golpe'", "'L'", "'K K K'", "'L con energía llena'", "'J + dirección'"])
    assert.ok(help.includes(keys), keys);
  assert.doesNotMatch(help, /'(E|R|Q)'|[' ](E|Q|R) [+y]|Mantén [EQ]|E E E/);
});
