import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readEngineSource} from './read-engine-source.mjs';

const source = await readEngineSource();

test('v1.27 the game starts at 0.75× and the 0.75× button is the pressed one', () => {
  assert.match(source, /const ARENA_START_DEFAULTS = Object\.freeze\(\{gamePace:0\.75,/);
  assert.match(source, /<button id="paceBtn-1" type="button" aria-pressed="false"/);
  assert.match(source, /<button id="paceBtn-0\.75" type="button" aria-pressed="true"/);
});

test('v0.81 at 1× punches keep a Smash-jab rhythm: their timers run at half the movement pace', () => {
  assert.match(source, /const ARENA_PUNCH_TEMPO = 0\.5;/);
  assert.match(source, /f\.attackCooldown -= dt \* ARENA_PUNCH_TEMPO;/);
  assert.match(source, /f\.attackAnimTimer -= dt \* ARENA_PUNCH_TEMPO;/);
  // Movement, gravity and hit stun still follow the full pace.
  assert.match(source, /if \(f\.hurtTimer > 0\) f\.hurtTimer -= dt;/);
  // v0.97: Smash-style gravity (heavier going up, 0.36 coming down) still scales with dt.
  assert.match(source, /arenaSmashGravity\(f, dt\);/);
  assert.match(source, /gDown:\.46,gLaunch:\.36/);
  // A basic punch can repeat every 12 ticks at 1× (0.2 s), the same as at the old 0.5× start.
  const cooldown = Number(source.match(/attacker\.attackCooldown=attacker\.berserkTimer>0\?4:arenaComboOn&&[^;]*\?ARENA_COMBO\.cooldown:(\d+);/)[1]);
  assert.equal(cooldown / 0.5, 12);
});

test('v0.81 the phone menu still offers the four speeds', async () => {
  const runtime = await readFile(new URL('../portable/mobile-runtime.js', import.meta.url), 'utf8');
  assert.match(runtime, /\[\[0\.5,'0\.5×'\],\[0\.75,'0\.75×'\],\[1,'1×'\],\[1\.25,'1\.25×'\]\]/);
});
