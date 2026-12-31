// v0.97 Smash-like jumps, hit stun and hit pause, plus which ledges can be grabbed, run on the real engine functions.
import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {arenaLink} from './arena-link.mjs';

const html = await readEngineSource();
const movesBlock = (() => {
  const start = html.indexOf('        // MODULE BLOCK v0.72: MOVES.');
  const end = html.indexOf('        function getIsometricArenaPosition(');
  assert.ok(start > 0 && end > start, 'moves block'); return html.slice(start, end);
})();
const platforms = html.match(/        const smashPlatforms = \[[\s\S]*?\];/)[0];

function engine(mode = 'smash') {
  const e = vm.createContext({arenaLink,
    window:{}, gameState:'COMBAT', activeMode:mode, arenaSimulationTick:100, fighters:[],
    keys:{w:false,a:false,s:false,d:false,space:false,jumpPressed:false}, streamerManualControl:true,
    STAGE_LEFT:125, STAGE_RIGHT:835, WORLD_W:960, WORLD_H:540, currentLanguage:'es',
    spawnFloatingText(){}, spawnParticle(){}, playSound(){}, addActiveEffect(){}, arenaRandom:() => .5
  });
  vm.runInContext(movesBlock + '\n' + platforms + '\nthis.smashPlatforms = smashPlatforms; this.ARENA_SMASH_PHYS = ARENA_SMASH_PHYS; this.arenaJumpHold = arenaJumpHold;', e);
  return e;
}
const FLOOR = 540 * .79;

test('nobody hangs from the small platforms; the two stage corners still save a fighter', () => {
  for (const mode of ['smash', '1v1']) {
    const e = engine(mode);
    assert.deepEqual(Array.from(e.arenaLedgeList(), l => [l.side, l.x, l.y]), [[-1, 125, FLOOR], [1, 835, FLOOR]], mode);
  }
  const e = engine();
  const faller = (x, y) => ({id:1, x, y, vx:0, vy:3, radius:17.5, onGround:false, jumpsLeft:0, maxJumps:2, knockbackTimer:0, eliminated:false});
  for (const p of e.smashPlatforms) for (const side of [-1, 1]) {
    const x = (side < 0 ? p.xPct : p.xPct + p.wPct) * 960 + side * 12;
    assert.equal(e.arenaTryLedgeGrab(faller(x, p.yPct * 540 + 12)), false, 'falls past the platform corner');
  }
  for (const x of [125 - 12, 835 + 12]) assert.equal(e.arenaTryLedgeGrab(faller(x, FLOOR + 12)), true);
});

test('hit pause follows the Smash formula, shrinks with a crowd and is capped', () => {
  const e = engine();
  const two = [{}, {}].map(x => ({...x, eliminated:false}));
  e.fighters.push(...two);
  assert.equal(e.arenaHitlagFrames(12), 8, 'a punch (4%) freezes for 8 frames, about 0.13 s');
  assert.equal(e.arenaHitlagFrames(300), 20, 'never more than 20 frames');
  for (let i = 0; i < 8; i++) e.fighters.push({eliminated:false});
  assert.ok(e.arenaHitlagFrames(12) < 8, 'shorter with 8+ fighters so big rounds keep flowing');
});

function jumpPeak(e, vy, releaseAt = Infinity) {
  const P = e.ARENA_SMASH_PHYS;
  const f = {vy:-vy, y:0, knockbackTimer:0, isStreamer:true, jumpCut:releaseAt === Infinity ? 0 : P.shortWindow};
  e.arenaJumpHold.held = true;
  let top = 0, frames = 0;
  while (frames < 300) {
    if (frames === releaseAt) e.arenaJumpHold.held = false;
    e.arenaSmashGravity(f, 1); f.y += f.vy; frames++;
    top = Math.min(top, f.y);
    if (f.y >= 0 && frames > 2) break;
  }
  return {height:-top, frames};
}

test('jumps keep the v0.96 height, fall quicker with a top fall speed (v1.09), and a very quick tap gives a Smash-style short hop', () => {
  const e = engine();
  const P = e.ARENA_SMASH_PHYS;
  // v1.29 · the same heights at 84 % of the old pace: speeds x .84 and gravity x .84².
  assert.equal(P.jumpV, 7.9); assert.equal(P.doubleV, 8.74);
  assert.equal(P.gUp, .254); assert.equal(P.gDown, .325); assert.equal(P.gLaunch, .254);
  const full = jumpPeak(e, P.jumpV);
  assert.ok(full.height > 115 && full.height < 122, `full jump as today, got ${full.height}`);
  assert.ok(full.height > (0.63 - 0.44) * 540, 'a full jump still reaches the top platform from a side one');
  assert.equal(P.shortWindow, 3, 'only a release within 3 frames (0.05 s) shortens the jump, as in Smash');
  const short = jumpPeak(e, P.jumpV, 1);
  assert.ok(short.height > 0.38 * full.height && short.height < 0.55 * full.height, `short hop about half, got ${short.height}`);
  const late = jumpPeak(e, P.jumpV, 4);
  assert.ok(late.height > 115, 'a normal tap (released after 3 frames) is a full jump');
  // v1.09 · Pablo: jumps "mucho mas como los de smash": a free fall eases down to a top fall speed,
  // while a fighter flying from a hit keeps the old gravity and no cap, so launches still carry.
  const f = {vy:20, knockbackTimer:0};
  e.arenaSmashGravity(f, 1);
  assert.ok(f.vy < 20 && f.vy >= P.fallCap, `free fall eases to the top fall speed, got ${f.vy}`);
  const g = {vy:20, knockbackTimer:10};
  e.arenaSmashGravity(g, 1);
  assert.ok(Math.abs(g.vy - 20.254) < 1e-9, 'a launched fighter keeps falling as before');
});
