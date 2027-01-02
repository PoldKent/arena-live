// v0.91 ledge grab (Smash and 1v1), air moves and the back kick, run on the real engine functions.
import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {arenaLink} from './arena-link.mjs';

const html = await readEngineSource();
const source = name => {
  const m = html.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));
  assert.ok(m, name); return m[0];
};
const frozen = name => {
  const m = html.match(new RegExp(`        const ${name} = Object\\.freeze\\([\\s\\S]*?\\n        \\}\\);`));
  assert.ok(m, name); return m[0];
};
const movesBlock = (() => {
  const start = html.indexOf('        // MODULE BLOCK v0.72: MOVES.');
  const end = html.indexOf('        function getIsometricArenaPosition(');
  assert.ok(start > 0 && end > start, 'moves block'); return html.slice(start, end);
})();

function engine(mode = 'smash', random = 0.5) {
  const e = vm.createContext({arenaLink,
    window:{}, gameState:'COMBAT', activeMode:mode, koSequenceActive:false, arenaSimulationTick:100, arenaSpecialCaster:null,
    specialCastHits:new Map(), pendingMeleeAttacks:[], fighters:[], keys:{w:false,a:false,s:false,d:false,space:false,jumpPressed:false},
    arenaRoundMod:{damage:1,knockback:1,energyRegen:1,movement:1}, arenaCombatRules:{damage:1,knockback:1,powerMode:'full'},
    ARENA_GROUND_JUMP_IMPULSE:9.4, ARENA_PUNCH_TEMPO:.5, ARENA_SPECIAL_LAUNCH_MULTIPLIER:2, ARENA_MELEE_AIMS:['forward','up','down','upForward','downForward'],
    STAGE_LEFT:125, STAGE_RIGHT:835, WORLD_W:960, WORLD_H:540, currentLanguage:'es', screenShake:0,
    streamerManualControl:true, isGamePaused:false, isSettingsOpen:false, autoAttackEnabled:true,
    arenaRandom:() => random, arenaVisualRandom:() => 0.5, arenaClassPowersAllowed:() => true, arenaPlayGameActive:() => true,
    arenaGroundBounceTargets:() => [], arenaChooseMeleeAim:() => 'forward',
    spawnFloatingText(){}, spawnParticle(){}, playSound(){}, addActiveEffect(){},
    handleFighterKO(f){ f.hp = 0; f.eliminated = true; },
    findPreferredCombatTarget(attacker, filter){ return e.fighters.find(o => o !== attacker && !o.eliminated && (!filter || filter(o))) || null; }
  });
  vm.runInContext([frozen('ISOMETRIC_ARENA'), frozen('ARENA_CLASS_RIVALRIES'), movesBlock,
    ...['getIsometricArenaPosition','getArenaClassDamageMultiplier','canFighterAttack','arenaIsRival','arenaMates','getFighterAttackDamageMultiplier',
      'arenaAttackAim','applyDamage','arenaComboLabel','performMeleeAttack','resolveMeleeAttacks'].map(source)].join('\n'), e);
  e.run = code => vm.runInContext(code, e);
  return e;
}
let nextId = 1;
const FLOOR = 540 * .79;
const fighter = (e, x, extra = {}) => {
  const f = {id:nextId++, archetypeKey:'kame', x, y:FLOOR - 17.5, z:0, vx:0, vy:0, vz:0, radius:17.5, facing:1, onGround:true,
    hp:100, maxHp:100, damageTaken:0, damageDealt:0, baseDamage:10, critChance:0, energy:0, attackCooldown:0, maxJumps:2, jumpsLeft:0,
    shieldHP:0, shieldTimer:0, immunityTimer:0, knockbackTimer:0, fallDrop:0, eliminated:false, ...extra};
  e.fighters.push(f); return f;
};
const falling = (e, x, extra = {}) => fighter(e, x, {y:FLOOR + 12, vy:3, onGround:false, ...extra});

test('a fighter falling past the stage corner grabs the ledge, faces the stage and is protected', () => {
  const e = engine();
  const f = falling(e, 125 - 12);
  assert.equal(e.arenaTryLedgeGrab(f), true);
  assert.equal(f.ledgeHang, -1);
  assert.equal(f.facing, 1);
  assert.equal(f.vx, 0); assert.equal(f.vy, 0);
  assert.equal(f.jumpsLeft, 2, 'the grab gives the jumps back');
  assert.ok(f.x < 125 && f.y > FLOOR, 'hangs below the corner, outside the stage');
  assert.equal(e.arenaMoveInvulnerable(f), true, 'about a second of protection');
  // The right corner works the same way, facing left.
  const g = falling(e, 835 + 10);
  assert.equal(e.arenaTryLedgeGrab(g), true);
  assert.equal(g.ledgeHang, 1); assert.equal(g.facing, -1);
});

test('no grab in the big arena, while rising, far from the corner or holding down', () => {
  assert.equal(engine('iso').arenaTryLedgeGrab(falling(engine('iso'), 115)), false);
  const e = engine();
  assert.equal(e.arenaTryLedgeGrab(falling(e, 115, {vy:-4})), false, 'rising');
  assert.equal(e.arenaTryLedgeGrab(falling(e, 40)), false, 'too far out');
  assert.equal(e.arenaTryLedgeGrab(falling(e, 115, {y:FLOOR + 140})), false, 'too low');
  const p = falling(e, 115, {isStreamer:true});
  e.keys.s = true;
  assert.equal(e.arenaTryLedgeGrab(p), false, 'down falls past on purpose');
  e.keys.s = false;
  assert.equal(e.arenaTryLedgeGrab(p), true);
});

test('1v1 grabs too, and a newcomer knocks the hanging fighter off the corner', () => {
  const e = engine('1v1');
  const a = falling(e, 115), b = falling(e, 118);
  assert.equal(e.arenaTryLedgeGrab(a), true);
  assert.equal(e.arenaTryLedgeGrab(b), true);
  assert.equal(b.ledgeHang, -1);
  assert.equal(a.ledgeHang, 0, 'knocked off');
  assert.ok(a.ledgeCooldown > 0 && a.vx < 0, 'pushed out and cannot grab again at once');
  assert.equal(e.arenaTryLedgeGrab(Object.assign(a, {vy:2})), false);
});

test('each grab before landing protects for less, and the fifth is refused', () => {
  const e = engine();
  const f = falling(e, 115), safe = [];
  for (let i = 0; i < 4; i++) {
    assert.equal(e.arenaTryLedgeGrab(f), true, 'grab ' + (i + 1));
    safe.push(f.ledgeSafe);
    e.arenaLedgeAction(f, 'drop'); f.ledgeCooldown = 0; Object.assign(f, {x:115, y:FLOOR + 12, vy:3});
  }
  assert.deepEqual(safe, [60, 40, 20, 20]);
  assert.equal(e.arenaTryLedgeGrab(f), false);
  // Landing resets the count.
  f.onGround = true; e.arenaLedgeTick(f, 1, false); f.onGround = false;
  assert.equal(e.arenaTryLedgeGrab(f), true);
});

test('while hanging the fighter stays put; Salto jumps up toward the stage', () => {
  const e = engine();
  const f = falling(e, 115, {isStreamer:true});
  e.arenaTryLedgeGrab(f);
  const spot = {x:f.x, y:f.y};
  f.vy = 5; f.x += 3;
  assert.equal(e.arenaLedgeTick(f, 1, false), true);
  assert.deepEqual({x:f.x, y:f.y}, spot);
  e.keys.jumpPressed = true;
  assert.equal(e.arenaLedgeTick(f, 1, false), false, 'physics runs again');
  assert.equal(f.ledgeHang, 0);
  assert.ok(f.vy < -8 && f.vx > 0, 'jumps up and inward');
  assert.equal(f.jumpsLeft, 1, 'keeps the double jump');
});

test('the jump function used by every input becomes the ledge jump', () => {
  const e = engine();
  const f = falling(e, 840);
  e.arenaTryLedgeGrab(f);
  assert.ok(/arenaLedgeAction\(f, 'jump'\)/.test(source('performFighterJump')));
  assert.equal(e.arenaLedgeAction(f, 'jump'), true);
  assert.ok(f.vy < 0 && f.vx < 0);
});

test('toward the stage climbs up in a short protected move and ends standing on the corner', () => {
  const e = engine();
  const f = falling(e, 115, {isStreamer:true});
  e.arenaTryLedgeGrab(f);
  // Holding a direction from the grab does nothing until it is let go once.
  e.keys.d = true;
  for (let i = 0; i < 10; i++) e.arenaLedgeTick(f, 1, false);
  assert.equal(f.ledgeHang, -1);
  e.keys.d = false; e.arenaLedgeTick(f, 1, false);
  e.keys.d = true; e.arenaLedgeTick(f, 1, false);
  e.keys.d = false;
  assert.equal(f.ledgeHang, 0); assert.ok(f.ledgeClimb > 0);
  assert.equal(e.arenaMoveInvulnerable(f), true);
  let ticks = 0;
  while (e.arenaLedgeTick(f, 1, false) && ticks < 40) ticks++;
  assert.ok(ticks >= 12 && ticks <= 16, 'climb length ' + ticks);
  assert.equal(f.onGround, true);
  assert.ok(Math.abs(f.x - (125 + 17.5 * .9)) < 1e-9);
  assert.ok(Math.abs(f.y - (FLOOR - 17.5)) < 1e-9);
});

test('down lets go; Golpe climbs with a hit; Defensa climbs and rolls in', () => {
  const e = engine();
  const f = falling(e, 115, {isStreamer:true});
  e.arenaTryLedgeGrab(f); f.ledgeArmed = true; f.ledgeTimer = 10;
  e.keys.s = true; e.arenaLedgeTick(f, 1, false); e.keys.s = false;
  assert.equal(f.ledgeHang, 0); assert.ok(f.ledgeCooldown > 0); assert.ok(!(f.ledgeClimb > 0));

  const g = falling(e, 115), rival = fighter(e, 125 + 17.5 * .9 + 30);
  e.arenaTryLedgeGrab(g);
  assert.equal(e.performMeleeAttack(g, 'forward'), true, 'Golpe starts the climb attack');
  assert.equal(g.ledgeClimbAct, 'attack');
  while (e.arenaLedgeTick(g, 1, false));
  assert.equal(e.run('pendingMeleeAttacks.length'), 1, 'the hit comes out at the top');
  assert.equal(e.run('pendingMeleeAttacks[0].hits[0].target.id'), rival.id);

  const h = falling(e, 845);
  e.arenaTryLedgeGrab(h);
  assert.equal(e.arenaDefensePress(h, 0, 0), true);
  while (e.arenaLedgeTick(h, 1, false));
  assert.ok(h.dodgeTimer > 0 && h.dodgeVX < 0, 'rolls toward the stage');
});

test('after 3 s hanging the fighter drops; a hit after the protection knocks it off', () => {
  const e = engine();
  const f = falling(e, 115, {isStreamer:true});
  e.arenaTryLedgeGrab(f);
  let t = 0;
  while (e.arenaLedgeTick(f, 1, false) && t < 400) t++;
  assert.ok(t >= 179 && t <= 181, 'held ' + t);
  assert.equal(f.ledgeHang, 0);
  const g = falling(e, 845);
  e.arenaTryLedgeGrab(g); g.ledgeSafe = 0; g.knockbackTimer = 8;
  assert.equal(e.arenaLedgeTick(g, 1, false), false);
  assert.equal(g.ledgeHang, 0);
});

test('bots hang a moment, then climb, jump, attack or roll on their own', () => {
  const e = engine('smash', 0.5);
  const f = falling(e, 115);
  e.arenaTryLedgeGrab(f);
  let t = 0;
  while (f.ledgeHang && t < 100) { e.arenaLedgeTick(f, 1, false); t++; }
  assert.ok(t >= 15 && t <= 45, 'waited ' + t);
  assert.equal(f.ledgeClimbAct, 'climb');
});

test('air hits have their own moves and the back kick hits behind without turning', () => {
  const e = engine();
  const a = fighter(e, 400, {onGround:false, y:300}), behind = fighter(e, 370, {onGround:false, y:300});
  assert.equal(e.performMeleeAttack(a, 'back'), true);
  assert.equal(a.attackMove, 'airBack');
  assert.equal(a.facing, 1, 'no turn in the air');
  assert.equal(e.run('pendingMeleeAttacks[0].hits[0].target.id'), behind.id);
  assert.equal(e.run('pendingMeleeAttacks[0].hits[0].aim'), 'back');
  e.run('pendingMeleeAttacks.length=0');
  // A forward hit in the air does not reach behind.
  a.attackCooldown = 0;
  assert.equal(e.performMeleeAttack(a, 'forward'), false);
  assert.equal(a.attackMove, 'airF');
  for (const [aim, move] of [['up','airUp'],['down','airDown'],['upForward','airUpF'],['downForward','airDownF'],['upBack','airUpB'],['downBack','airDownB']]) {
    a.attackCooldown = 0; e.performMeleeAttack(a, aim); assert.equal(a.attackMove, move, aim);
  }
  // On the floor 'back' is a plain forward hit and the diagonals have their own drawings.
  const g = fighter(e, 600);
  e.performMeleeAttack(g, 'back'); assert.equal(g.lastAttackAim, 'forward'); assert.equal(g.attackMove, 'attack');
  for (const [aim, move] of [['upForward','hitUpF'],['downForward','hitDownF'],['up','hitUp'],['down','hitDown']]) {
    g.attackCooldown = 0; e.performMeleeAttack(g, aim); assert.equal(g.attackMove, move, aim);
  }
});

test('v1.75: in the arena up and down are north and south, so the chain is drawn turned toward the rival', () => {
  const e = engine('iso'), a = fighter(e, 480, {y:300}), b = fighter(e, 480, {y:250});
  const strike = (x, y, aim) => { Object.assign(b, {x:480 + x, y:300 + y}); a.attackCooldown = 0; assert.equal(e.performMeleeAttack(a, aim), true, aim); return a.attackWay; };
  assert.equal(strike(0, -50, 'up'), 'n'); assert.doesNotMatch(a.attackMove, /Up|Down/);
  assert.equal(strike(0, 50, 'down'), 's'); assert.doesNotMatch(a.attackMove, /Up|Down/);
  assert.equal(strike(32, -32, 'upForward'), 'ne');
  assert.equal(strike(32, 32, 'downForward'), 'se');
  assert.equal(strike(40, 0, 'forward'), '');
  // A plain hit that reaches somebody to the north turns too.
  assert.equal(strike(4, -40, 'forward'), 'n');
  // With nobody there, the body goes where it was aimed.
  Object.assign(b, {x:900}); a.attackCooldown = 0;
  assert.equal(e.performMeleeAttack(a, 'down'), false); assert.equal(a.attackWay, 's');
});

// v1.76 · One tick of the arena: the blow that is out looks for its rival and the hits land.
const airTick = (e, ...who) => { e.arenaSimulationTick++; for (const f of who) { f.hurtTimer = 0; e.arenaIsoAirStrikeTick(f); } e.resolveMeleeAttacks(); };
const jumper = (e, x, over = {}) => fighter(e, x, {y:300, z:36, vz:-2, vx:-3, vy:0, onGround:true, ...over});

test('v1.76: in the arena the same button hooks a rival that comes down on you, and one hit puts it on the floor', () => {
  for (const aim of ['forward', 'up', 'down', 'downForward']) {
    const e = engine('iso', .2), a = fighter(e, 480, {y:300}), b = jumper(e, 525), hp = b.hp;
    assert.equal(e.performMeleeAttack(a, aim), true, aim);
    assert.equal(a.attackMove, 'hitUp', aim);
    e.resolveMeleeAttacks();
    assert.ok(b.hp < hp, aim); assert.ok(b.vz > 0 && b.floored && b.knockbackTimer > 0, aim);
    assert.ok(Math.hypot(b.vx, b.vy) <= e.run('ARENA_AIR_STRIKE.push') + .01, 'it falls near, never flying out');
    assert.equal(a.chainCount || 0, 0, 'it is not part of the combo');
  }
});

test('v1.76: the hook leaves alone whoever goes away, passes over at the top, is still going up, or stands on the floor', () => {
  for (const [name, over] of Object.entries({away:{vx:3}, rising:{vz:3}, floor:{z:0, vz:0}, far:{x:480 + 140}})) {
    const e = engine('iso', .2), a = fighter(e, 480, {y:300}); jumper(e, 525, over);
    e.performMeleeAttack(a, 'forward');
    assert.notEqual(a.attackMove, 'hitUp', name); assert.ok(!(a.airHook > 0), name);
  }
  const e = engine('iso', .2), a = fighter(e, 480, {y:300}), b = jumper(e, 510, {z:50, vz:-.2}), hp = b.hp;
  e.performMeleeAttack(a, 'forward'); e.resolveMeleeAttacks();
  assert.equal(b.hp, hp, 'at the top of its jump it is out of reach');
});

test('v1.76: a hook or a blow from above that touches nobody leaves the fighter open for a moment', () => {
  const e = engine('iso', .2), a = fighter(e, 480, {y:300}), b = jumper(e, 570);
  assert.equal(e.performMeleeAttack(a, 'forward'), true); assert.ok(a.airHook > 0);
  b.x = 900;
  for (let i = 0; i < 12; i++) airTick(e, a);
  assert.equal(a.airHook, 0); assert.ok(a.counterStunTimer > 0); assert.equal(e.arenaMoveLocked(a), true);
  const e2 = engine('iso', .2), c = jumper(e2, 530), d = fighter(e2, 480, {y:300});
  assert.equal(e2.performMeleeAttack(c, 'forward'), true); assert.equal(c.attackMove, 'airDown');
  d.x = 100; c.z = 0; airTick(e2, c);
  assert.equal(c.airDive, 0); assert.ok(c.counterStunTimer > 0);
});

test('v1.76: falling on a rival the button strikes down; going up it does not', () => {
  const e = engine('iso', .2), a = jumper(e, 520, {z:24}), b = fighter(e, 490, {y:300}), hp = b.hp;
  assert.equal(e.performMeleeAttack(a, 'forward'), true); assert.equal(a.attackMove, 'airDown');
  e.resolveMeleeAttacks();
  assert.ok(b.hp < hp && b.floored && b.knockbackTimer > 0); assert.ok(a.vz > 0, 'a small bounce off the rival');
  const e2 = engine('iso', .2), c = jumper(e2, 520, {z:24, vz:3}); fighter(e2, 490, {y:300});
  e2.performMeleeAttack(c, 'forward'); assert.notEqual(c.attackMove, 'airDown');
});

test('v1.76: when both strike at once the hook wins', () => {
  const e = engine('iso', .2), a = fighter(e, 480, {y:300}), b = jumper(e, 515, {z:24}), hpA = a.hp, hpB = b.hp;
  assert.equal(e.performMeleeAttack(b, 'forward'), true); assert.equal(e.performMeleeAttack(a, 'forward'), true);
  e.resolveMeleeAttacks();
  assert.equal(a.hp, hpA); assert.ok(b.hp < hpB && b.floored);
});

test('v1.76: the boss takes the hit standing, and Smash and 1v1 keep their own air hits', () => {
  const e = engine('iso', .2), a = jumper(e, 520, {z:24}), b = fighter(e, 490, {y:300, isBoss:true});
  e.performMeleeAttack(a, 'forward'); e.resolveMeleeAttacks();
  assert.ok(!b.floored);
  for (const mode of ['smash', '1v1']) {
    const s = engine(mode, .2), c = fighter(s, 400), d = fighter(s, 430, {onGround:false});
    s.performMeleeAttack(c, 'forward');
    assert.ok(!(c.airHook > 0) && !(c.airDive > 0) && !d.floored, mode);
  }
});

test('v1.76: bots answer some jumps, never all of them, and do not try the same jump twice', () => {
  const lucky = engine('iso', .1), a = fighter(lucky, 480, {y:300, isStreamer:false}); jumper(lucky, 525);
  lucky.performMeleeAttack(a, 'forward'); assert.equal(a.attackMove, 'hitUp');
  const slow = engine('iso', .9), b = fighter(slow, 480, {y:300, isStreamer:false}); jumper(slow, 525);
  slow.performMeleeAttack(b, 'forward'); assert.notEqual(b.attackMove, 'hitUp');
  assert.ok(b.airPass > slow.arenaSimulationTick);
});

test('v1.77: in the arena the body turns to where it runs, without flickering between two directions', () => {
  const e = engine('iso'); vm.runInContext('const arenaPixelAnimMemory = new Map();' + source('arenaMoveWay'), e);
  const f = {vx:0, vy:0}; e.run('arenaPixelAnimMemory').set(f, {});
  const go = (vx, vy, over = {}) => { Object.assign(f, {vx, vy, knockbackTimer:0}, over); return e.arenaMoveWay(f); };
  assert.equal(go(0, -2), 'n'); assert.equal(go(0, 2), 's'); assert.equal(go(2, 0), ''); assert.equal(go(-2, 0), '');
  for (const vx of [2, -2]) { assert.equal(go(vx, -2), 'ne'); assert.equal(go(vx, 2), 'se'); }
  const at = deg => go(Math.cos(deg * Math.PI / 180) * 2, -Math.sin(deg * Math.PI / 180) * 2);
  assert.equal(at(90), 'n'); assert.equal(at(58), 'n'); assert.equal(at(48), 'ne'); assert.equal(at(58), 'ne'); assert.equal(at(66), 'n');
  assert.equal(at(5), ''); assert.equal(at(22), ''); assert.equal(at(30), 'ne'); assert.equal(at(22), 'ne');
  // Standing still or flying from a hit it keeps the last course.
  go(0, -2); assert.equal(go(0, 0), 'n'); assert.equal(go(3, 0, {knockbackTimer:9}), 'n');
  e.activeMode = 'smash'; assert.equal(go(0, -2), '');
});

test('a press toward the back in the air becomes the back kick', () => {
  const e = engine();
  const a = fighter(e, 400, {onGround:false, facing:1});
  assert.equal(e.arenaAirBackAim(a, 'forward', -1), 'back');
  assert.equal(e.arenaAirBackAim(a, 'upForward', -1), 'upBack');
  assert.equal(e.arenaAirBackAim(a, 'downForward', -1), 'downBack');
  assert.equal(e.arenaAirBackAim(a, 'forward', 1), 'forward');
  a.onGround = true; assert.equal(e.arenaAirBackAim(a, 'forward', -1), 'forward');
  assert.equal(engine('iso').arenaAirBackAim({onGround:false, facing:1}, 'forward', -1), 'forward');
});

test('every mode marks a landed hit with a contact spark and the white swing arc is gone', () => {
  const e = engine('smash');
  const a = fighter(e, 400), d = fighter(e, 430);
  e.applyDamage(d, 10, a, false, 'normal', 'forward');
  assert.equal(e.run('arenaDuelSparks.length'), 1);
  assert.doesNotMatch(html, /ArenaRender\.pixelArc\(targetCtx,swingX/);
});
