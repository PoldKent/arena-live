// v0.72 moves: guard, counter, dodge, charged finisher, chain, launch by damage, super,
// dash, bowling and isometric arena events, run on the real engine functions.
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

function engine(mode = 'smash') {
  const texts = [];
  const moments = [];
  const e = vm.createContext({arenaLink, moments, ARENA_MOMENT:{out:50}, arenaShowMoment:(list, ticks) => moments.push([list, ticks]),
    gameState:'COMBAT', activeMode:mode, koSequenceActive:false, arenaSimulationTick:100, arenaRoundRevision:1, arenaSpecialCaster:null,
    specialCastHits:new Map(), pendingMeleeAttacks:[], fighters:[], keys:{w:false,a:false,s:false,d:false,space:false,jumpPressed:false},
    arenaRoundMod:{damage:1,knockback:1,energyRegen:1,movement:1}, arenaCombatRules:{damage:1,knockback:1,powerMode:'full'},
    ARENA_GROUND_JUMP_IMPULSE:9.4, ARENA_SPECIAL_LAUNCH_MULTIPLIER:2, ARENA_MELEE_AIMS:['forward','up','down','upForward','downForward'],
    STAGE_LEFT:125, STAGE_RIGHT:835, WORLD_W:960, WORLD_H:540, currentLanguage:'es', screenShake:0,
    window:{}, skyFlashTimer:0, skyFlashColor:'', ARENA_PUNCH_TEMPO:.5, streamerManualControl:true, isGamePaused:false, isSettingsOpen:false, autoAttackEnabled:true,
    arenaRandom:() => 0.5, arenaVisualRandom:() => 0.5, arenaClassPowersAllowed:() => true, arenaPlayGameActive:() => false,
    arenaGroundBounceTargets:() => [], arenaChooseMeleeAim:() => 'forward',
    spawnFloatingText:(x, y, text) => texts.push(String(text)), spawnParticle(){}, playSound(){}, addActiveEffect(){},
    arenaDoubleKO: null,
    handleFighterKO(f){ f.hp = 0; f.eliminated = true; },
    findPreferredCombatTarget(attacker, filter){ return e.fighters.find(o => o !== attacker && !o.eliminated && (!filter || filter(o))) || null; }
  });
  vm.runInContext([frozen('ISOMETRIC_ARENA'), frozen('ARENA_CLASS_RIVALRIES'), movesBlock,
    ...['getIsometricArenaPosition','getArenaClassDamageMultiplier','canFighterAttack','arenaIsRival','arenaMates','getFighterAttackDamageMultiplier',
      'arenaAttackAim','applyDamage','arenaComboLabel','performMeleeAttack','resolveMeleeAttacks'].map(source)].join('\n'), e);
  e.texts = texts;
  e.run = code => vm.runInContext(code, e);
  return e;
}
let nextId = 1;
const fighter = (e, x, extra = {}) => {
  const f = {id:nextId++, archetypeKey:'kame', x, y:400, z:0, vx:0, vy:0, vz:0, radius:17.5, facing:1, onGround:true,
    hp:100, maxHp:100, damageTaken:0, damageDealt:0, baseDamage:10, critChance:0, energy:0, attackCooldown:0,
    shieldHP:0, shieldTimer:0, immunityTimer:0, knockbackTimer:0, fallDrop:0, eliminated:false, ...extra};
  e.fighters.push(f); return f;
};

test('a guard facing the hit blocks it and a broken guard leaves the fighter dizzy', () => {
  const e = engine();
  const a = fighter(e, 400), d = fighter(e, 440, {facing:-1});
  assert.equal(e.arenaStartGuard(d, true), true);
  e.applyDamage(d, 10, a, false, 'normal', 'forward');
  assert.equal(d.hp, 100); assert.ok(d.guardMeter < 100);
  // From behind, the guard does nothing.
  const back = fighter(e, 480);
  e.applyDamage(d, 10, back, false, 'normal', 'forward');
  assert.equal(d.hp, 90);
  d.guarding = true; d.guardMeter = 5;
  e.applyDamage(d, 10, a, false, 'normal', 'forward');
  assert.equal(d.guarding, false); assert.ok(d.dizzyTimer > 0);
  assert.ok(e.texts.some(t => t.includes('GUARDIA ROTA')));
});

test('a perfect guard counters a basic hit and stuns the attacker', () => {
  const e = engine();
  const a = fighter(e, 400), d = fighter(e, 440, {facing:-1});
  e.arenaStartGuard(d);
  e.applyDamage(d, 10, a, false, 'normal', 'forward');
  assert.equal(d.hp, 100);
  assert.ok(a.hp < 100, 'the counter hits back');
  assert.ok(a.counterStunTimer > 0);
  assert.ok(e.texts.some(t => t.includes('CONTRA')));
});

test('a special chips through a guard without knockback', () => {
  const e = engine();
  const a = fighter(e, 400), d = fighter(e, 440, {facing:-1});
  e.arenaStartGuard(d, true);
  e.applyDamage(d, 20, a, false, 'special', 'forward');
  assert.ok(d.hp < 100 && d.hp > 80); assert.equal(d.knockbackTimer, 0);
});

test('the first frames of a dodge let hits pass through, and an air dodge works once per jump', () => {
  const e = engine();
  const a = fighter(e, 400), d = fighter(e, 440);
  assert.equal(e.arenaStartDodge(d, 1, 0), true);
  e.applyDamage(d, 10, a, false, 'normal', 'forward');
  assert.equal(d.hp, 100);
  for (let i = 0; i < 20; i++) e.arenaMovesTick(d, 1);
  e.applyDamage(d, 10, a, false, 'normal', 'forward');
  assert.equal(d.hp, 90);
  const air = fighter(e, 600, {onGround:false});
  assert.equal(e.arenaStartDodge(air, 0, -1), true);
  for (let i = 0; i < 50; i++) e.arenaMovesTick(air, 1);
  assert.equal(e.arenaStartDodge(air, 1, 0), false, 'second air dodge refused');
});

test('hits launch farther the less life is left in Smash', () => {
  const e = engine();
  // v0.85 · Combo hits 1-7 only stagger; the launch by damage applies to hits that launch.
  e.run('arenaComboOn=false');
  const a = fighter(e, 400), fresh = fighter(e, 440), hurt = fighter(e, 440, {hp:30});
  e.applyDamage(fresh, 5, a, false, 'normal', 'forward');
  e.applyDamage(hurt, 5, a, false, 'normal', 'forward');
  assert.ok(hurt.vx > fresh.vx * 1.3, `${hurt.vx} vs ${fresh.vx}`);
});

test('v0.85 the eighth hit in rhythm becomes a finisher and a charged hit launches harder', () => {
  const e = engine('1v1');
  const a = fighter(e, 400), d = fighter(e, 430);
  const hit = () => { a.attackCooldown = 0; d.knockbackTimer = 0; d.x = 430; d.vx = 0;
    assert.equal(e.performMeleeAttack(a, 'forward'), true);
    // v0.80 · in the duel a hit lands after a 2-tick wind-up.
    e.resolveMeleeAttacks(); e.run('arenaSimulationTick+=2'); e.resolveMeleeAttacks(); e.run('arenaSimulationTick+=10'); };
  hit(); const second = d.vx;
  for (let i = 0; i < 6; i++) hit();
  assert.ok(!e.texts.some(t => t.includes('REMATE')), 'no finisher before the eighth hit');
  assert.ok(e.texts.some(t => t === '7 GOLPES'), 'the combo count shows over the rival');
  assert.ok(d.staggerTimer > 0, 'hits 1-7 stagger the rival');
  hit();
  assert.ok(e.texts.some(t => /^¡COMBO ×8!  −\d+$/.test(t)), 'the finisher shows the whole chain');
  assert.ok(d.vx > second, 'finisher launches farther');
  const e2 = engine();
  const c = fighter(e2, 400), t = fighter(e2, 430), plain = fighter(e2, 900);
  c.chargeFrames = 60; e2.arenaReleaseCharge(c, 'forward'); e2.resolveMeleeAttacks();
  assert.ok(t.hp < 100 - 10, 'charged damage is higher than a basic');
  assert.ok(e2.texts.some(x => x.includes('REMATE CARGADO')));
  assert.equal(plain.hp, 100);
});

test('a dash in the isometric arena pushes the first fighter it meets once', () => {
  const e = engine('iso');
  const g = e.run('ISOMETRIC_ARENA');
  const a = fighter(e, g.centerX - 60, {y:g.centerY - 15}), b = fighter(e, g.centerX - 30, {y:g.centerY - 15});
  assert.equal(e.arenaStartDash(a, 1, 0), true);
  for (let i = 0; i < 16; i++) e.arenaMovesTick(a, 1);
  assert.equal(b.hp, 94); assert.ok(b.vx > 0);
  assert.equal(e.arenaStartDash(a, 1, 0), false, 'cooldown');
});

test('a launched fighter knocks over the fighters it flies into', () => {
  const e = engine('iso');
  const hitter = fighter(e, 300), flying = fighter(e, 400, {vx:12, vy:0, knockbackTimer:20, lastAttacker:null}), pin = fighter(e, 420);
  flying.lastAttacker = hitter;
  e.arenaTryBowl(flying, pin);
  assert.ok(pin.vx > 5 && pin.knockbackTimer >= 16); assert.equal(pin.hp, 97);
  e.arenaTryBowl(flying, pin);
  assert.equal(pin.hp, 97, 'once per pair');
});

test('arena events warn first, then open holes or shrink the ring, and reset outside the isometric arena', () => {
  const e = engine('iso');
  const g = e.run('ISOMETRIC_ARENA');
  e.run("arenaEvent.kind='shrink';arenaEvent.warn=1;arenaEvent.timer=300;");
  const f = fighter(e, g.centerX + g.radiusX * .9, {y:g.centerY - 17.5 * .85});
  assert.equal(e.getIsometricArenaPosition(f).outside, false, 'still safe during the warning');
  e.arenaUpdateEvents(1);
  assert.equal(e.getIsometricArenaPosition(f).outside, true);
  e.run("arenaResetEvents();arenaEvent.kind='holes';arenaEvent.warn=0;arenaEvent.timer=300;arenaEvent.holes=[{x:0,y:0,r:.15}];");
  const center = fighter(e, g.centerX, {y:g.centerY - 17.5 * .85});
  assert.equal(e.getIsometricArenaPosition(center).outside, true);
  e.activeMode = 'smash'; e.arenaUpdateEvents(1);
  assert.equal(e.run('arenaEvent.kind'), null);
  e.activeMode = 'iso';
  for (let i = 0; i < 18 * 60; i++) e.arenaUpdateEvents(1);
  assert.notEqual(e.run('arenaEvent.kind'), null, 'a new event starts every 18 s');
});

test('move texts exist in all eight languages', () => {
  const e = engine();
  for (const lang of ['es','en','fr','de','zh','ja','pt','it']) {
    e.currentLanguage = lang;
    for (const key of e.run('ARENA_MOVE_WORDS')) assert.ok(e.arenaMoveText(key) && e.arenaMoveText(key) !== key, `${lang} ${key}`);
  }
});

test('the Cómo pelear guide is translated into all eight languages',async()=>{
    const {readFile}=await import('node:fs/promises');
    const runtime=await readFile(new URL('../portable/mobile-runtime.js',import.meta.url),'utf8');
    const rows=JSON.parse(runtime.match(/const ARENA_MOBILE_TRANSLATIONS=Object\.freeze\((\[[^\n]+\])\);/)[1]);
    const keys=new Map(rows.map(row=>[row[0],row]));
    const help=new Function('return '+runtime.match(/const ARENA_GAME_HELP=(\[[\s\S]*?\n\]);/)[1])();
    const texts=['Cómo pelear','Con menos vida sales volando más lejos.','Defensa','Toca · defensa','Desliza y mantén · remate'];
    for(const [section,moves] of help){texts.push(section);for(const move of moves)texts.push(...move.filter(text=>/[a-záéíóúñ]{2}/i.test(text)));}
    for(const text of texts){
        if(['K','L','W/S + K','J + A/D','K ×8'].includes(text))continue;
        assert.ok(keys.has(text),'Missing translation: '+text);
        assert.ok(keys.get(text).every(value=>value.trim()),'Empty translation: '+text);
    }
    assert.equal(help.flatMap(([,moves])=>moves).length,20);
});

test('v0.80 duel: a basic hit pauses the fight, staggers the rival a short step and leaves a spark', () => {
  const e = engine('1v1');
  const a = fighter(e, 400), d = fighter(e, 430);
  e.applyDamage(d, 10, a, false, 'normal', 'forward');
  assert.ok(e.run('arenaDuelHitstop') >= 6, 'hit pause');
  assert.equal(e.run('arenaDuelSparks.length'), 1);
  assert.ok(d.vx > 0 && d.vx < 6, `short push, not a launch: ${d.vx}`);
  assert.equal(d.vy, 0, 'stays on the ground');
  // v0.85 · The combo stagger keeps the rival from answering until the next hit.
  // v1.12 · The stun grows with each hit of the chain, in the duel too.
  assert.equal(d.hurtTimer, 15); assert.equal(d.staggerTimer, 15);
  // Outside the duel the same hit keeps the old behaviour.
  const s = engine('smash'), a2 = fighter(s, 400), d2 = fighter(s, 430);
  s.applyDamage(d2, 10, a2, false, 'normal', 'forward');
  assert.equal(s.run('arenaDuelHitstop'), 0);
});

test('v0.80 duel: a hit waits two ticks and misses if the rival stepped away or the attacker was hit first', () => {
  const e = engine('1v1');
  const a = fighter(e, 400), d = fighter(e, 430);
  assert.equal(e.performMeleeAttack(a, 'forward'), true);
  e.resolveMeleeAttacks(); assert.equal(d.hp, 100, 'not yet');
  d.x = 600; e.run('arenaSimulationTick+=2'); e.resolveMeleeAttacks();
  assert.equal(d.hp, 100, 'whiffs when the rival left');
  const e2 = engine('1v1'), b = fighter(e2, 400), t = fighter(e2, 430);
  assert.equal(e2.performMeleeAttack(b, 'forward'), true);
  e2.run('arenaSimulationTick+=1'); b.lastHitTick = e2.run('arenaSimulationTick');
  e2.run('arenaSimulationTick+=1'); e2.resolveMeleeAttacks();
  assert.equal(t.hp, 100, 'a hit taken during the wind-up cancels it');
});

test('v1.12 duel: a knocked-down fighter cannot act, but a hit lands with its push, twice per fall', () => {
  const e = engine('1v1');
  const a = fighter(e, 400), d = fighter(e, 430, {downTimer:20});
  assert.equal(e.arenaMoveLocked(d), true);
  e.applyDamage(d, 10, a, false, 'normal', 'forward');
  assert.equal(d.hp, 90); assert.ok(d.vx > 4 && d.vy <= -4.2, 'pops up and away');
  assert.equal(d.downTimer, 0); assert.equal(d.launchFly, true);
  d.downTimer = 20; e.applyDamage(d, 10, a, false, 'special', 'forward');
  assert.ok(d.hp < 90, 'a special also lands on the floor'); const hp = d.hp;
  d.downTimer = 20; e.applyDamage(d, 10, a, false, 'normal', 'forward');
  assert.equal(d.hp, hp, 'the third one on the same fall does not');
  e.run('arenaDuelHitstop=0'); d.downTimer = 1; e.arenaMovesTick(d, 1); d.downTimer = 20;
  e.applyDamage(d, 10, a, false, 'normal', 'forward'); assert.ok(d.hp < hp, 'getting up starts the count again');
});

test('v0.85 combo of 8 in every mode: hits 1-7 stagger, v1.12 from the fifth on in the air, the eighth launches', () => {
  for (const mode of ['smash', 'iso']) {
    const e = engine(mode);
    const a = fighter(e, 400), d = fighter(e, 430);
    const hit = () => { a.attackCooldown = 0; d.x = 430; a.x = 400; d.y = a.y = 400; d.vx = d.vy = 0; d.vz = 0; d.knockbackTimer = 0;
      assert.equal(e.performMeleeAttack(a, 'forward'), true); e.resolveMeleeAttacks(); e.run('arenaSimulationTick+=10'); };
    for (let i = 0; i < 7; i++) {
      hit();
      assert.ok(d.staggerTimer > 0, `${mode} hit ${i + 1} staggers`);
      const up = d.vy < 0 || d.vz > 0;
      assert.equal(up, i >= 4, `${mode} hit ${i + 1} ${i < 4 ? 'stays on the floor' : 'goes up'}`);
      if (mode === 'smash' && i >= 4) assert.equal(a.onGround, false, 'and the attacker follows');
      assert.equal(e.arenaCanUseMove(d), false, 'a staggered rival cannot answer');
    }
    hit();
    assert.ok(d.vy < 0 || d.vz > 0 || Math.abs(d.vx) > 4, `${mode} the eighth hit launches`);
  }
});

test('v0.85 a charged punch keeps going through 3 hits at reduced damage', () => {
  const e = engine();
  const a = fighter(e, 400), d = fighter(e, 430, {facing:-1});
  d.chargeFrames = 20; d.armorHits = 0;
  for (let i = 0; i < 3; i++) e.applyDamage(d, 10, a, false, 'normal', 'forward');
  assert.equal(d.hp, 82, '3 hits at 60%');
  assert.equal(d.chargeFrames, 20, 'the charge is not cut');
  e.applyDamage(d, 10, a, false, 'normal', 'forward');
  assert.equal(d.chargeFrames, 0, 'the fourth hit cuts it');
});

// v1.09 · Pablo: supers, KO direction, bounces and jumps "mucho mas como los de smash"; a launched fighter
// must fly away instead of bouncing on the screen, and each hit has its own stun.
test('v1.09 a forward launch in Smash goes up and away on a diagonal that grows with the life lost', () => {
  const e = engine('smash');
  const a = fighter(e, 400), full = fighter(e, 430, {comboTaken:7}), hurt = fighter(e, 430, {comboTaken:7, hp:30});
  e.applyDamage(full, 10, a, false, 'normal', 'forward'); e.applyDamage(hurt, 10, a, false, 'normal', 'forward');
  for (const d of [full, hurt]) {
    const deg = Math.atan2(-d.vy, d.vx) * 180 / Math.PI;
    assert.ok(d.vx > 0 && d.vy < 0, 'up and away from the attacker');
    assert.ok(deg > 12 && deg < 45, `diagonal, got ${deg}`);
  }
  assert.ok(Math.hypot(hurt.vx, hurt.vy) > Math.hypot(full.vx, full.vy) * 1.4, 'a hurt fighter flies much farther');
  assert.ok(-hurt.vy > -full.vy * 1.5, 'and much higher');
  assert.equal(full.floorBounced, false, 'ready to bounce once on the floor');
});
test('v1.09 hitstun depends on the hit: early chain hits stun briefly, later ones longer', () => {
  const e = engine('smash');
  const a = fighter(e, 400), first = fighter(e, 430), late = fighter(e, 430, {comboTaken:5});
  e.applyDamage(first, 10, a, false, 'normal', 'forward'); e.applyDamage(late, 10, a, false, 'normal', 'forward');
  assert.equal(first.staggerTimer, 15); assert.equal(late.staggerTimer, 30);
  const steps = e.run('[...ARENA_COMBO.stunByHit]');
  assert.ok(steps.length === 7 && steps.every((v, i) => !i || v > steps[i - 1]), 'every hit stuns longer than the one before');
  const heavy = fighter(e, 430, {comboTaken:5});
  e.applyDamage(heavy, 28, a, false, 'normal', 'forward');
  assert.ok(heavy.staggerTimer > late.staggerTimer, 'a heavier hit stuns a little longer');
});
test('v1.09 a super launches with its full power but adds only 40 % of it to the damage', () => {
  const e = engine('1v1');
  assert.equal(e.run('arenaSpecialDamageFactor({activeSpecialFactor:2})'), 1.4);
  assert.equal(e.run('arenaSpecialDamageFactor({activeSpecialFactor:.5})'), .5);
  assert.equal(e.run('arenaSpecialDamageFactor(null)'), 1);
});
test('v1.09 blast zones, no ceiling or duel wall for a flying fighter, round-start guard and smarter bots', () => {
  assert.match(html, /const blastSide = f\.x < STAGE_LEFT - outerReach \|\| f\.x > STAGE_RIGHT \+ outerReach;/);
  assert.match(html, /f\.launchFly && f\.y \+ f\.radius < ARENA_SMASH_LAUNCH\.topLimit/);
  assert.doesNotMatch(html, /f\.y < f\.radius \+ 2/); // v1.107 · no ceiling for a jump either
  assert.match(html, /const flying=f=>f\.launchFly\|\|/);
  assert.match(html, /if \(f\.knockbackTimer > 0 && !f\.floorBounced && f\.vy > SL\.bounceMin\) \{/);
  assert.match(html, /for \(const f of fighters\) f\.immunityTimer = Math\.max\(f\.immunityTimer \|\| 0, ARENA_ROUND_START_GUARD_TICKS\);/);
  assert.match(html, /if\(target\.attackAnimTimer>0&&r<\(duel\?\.035:\.03\)\*\(arenaHumanCtl\(target\)\?arenaBotCare\(\):1\)\)/);
  assert.match(html, /return lost>=\.4\|\|nearEdge\|\|arenaSimulationTick-fighter\.superFullSince>=480;/);
  // The stream keeps "Solo comandos y controles": only Jugar lets bots use the 1v1 super on their own.
  assert.match(html, /function arenaAiSupersInPlay\(f=null\)\{return arenaLink\.supers\(\)\|\|arenaRuntime\.specialSource==='commands'&&arenaPlayGameActive\(\)&&\(activeMode==='1v1'\|\|\(!!f&&arenaUltraReady\(f\)\)\);\}/);
});
// v1.12 · Pablo: hit zones that match the drawing, a block in the middle of a chain, and launches you can bend.
test('v1.12 the body is hit from head to feet, and a strike only where its drawing reaches', () => {
  const e = engine(), a = fighter(e, 400), touch = (dx, dy, aim, extra = {}) => e.arenaStrikeTouches(a, {x:400 + dx, y:400 + dy, radius:17.5, ...extra}, aim);
  assert.equal(touch(35, 0, 'forward'), true); assert.equal(touch(70, 0, 'forward'), false, 'no phantom reach');
  assert.equal(touch(-40, 0, 'forward'), false, 'nor behind');
  const box = e.arenaHurtBox(a);
  assert.ok(box.top <= 400 - 17.5 * 1.8 && box.bottom === 417.5, 'head to feet');
  // A rival up high is reached by up and by the diagonal on its side, not by the straight punch.
  assert.equal(touch(0, -70, 'up'), true); assert.equal(touch(0, -70, 'forward'), false);
  assert.equal(touch(35, -60, 'upForward'), true); assert.equal(touch(-35, -60, 'upForward'), false);
  a.onGround = false;
  assert.equal(touch(-35, -60, 'upBack'), true); assert.equal(touch(-35, 55, 'downBack'), true);
  assert.equal(touch(0, 65, 'down'), true); assert.equal(touch(35, 55, 'downForward'), true); assert.equal(touch(-35, 0, 'back'), true);
  a.onGround = true;
  // v1.31 · Crouched, the straight punch passes over the head and the low strikes still land; in the air the tucked legs are out of reach.
  assert.equal(touch(35, 0, 'forward', {onGround:true, crouching:true}), false); assert.equal(touch(35, 0, 'downForward', {onGround:true, crouching:true}), true);
  assert.equal(touch(35, 0, 'down', {onGround:true, crouching:true}), true); assert.equal(touch(35, -55, 'forward', {onGround:false}), false);
  // Lying down: the sweep reaches it, a high kick does not.
  assert.equal(touch(35, 0, 'down', {downTimer:20}), true); assert.equal(touch(35, 0, 'upForward', {downTimer:20}), false);
});
test('v1.12 Bloqueo justo: Defensa right before a chain hit blocks it and frees the rival; a wrong moment does not', () => {
  const setup = () => { const e = engine('1v1'), a = fighter(e, 400), d = fighter(e, 430, {isStreamer:true, comboTaken:3, staggerTimer:20}); a.chainCount = 3; return {e, a, d}; };
  const hit = (e, a, d) => { e.run('arenaComboStep=4'); e.applyDamage(d, 10, a, false, 'normal', 'forward'); e.run('arenaComboStep=0'); };
  let {e, a, d} = setup();
  assert.equal(e.arenaDefensePress(d), true); e.run('arenaSimulationTick+=6'); hit(e, a, d);
  assert.equal(d.hp, 100); assert.equal(d.staggerTimer, 0, 'free again'); assert.ok(a.counterStunTimer > 0 && a.chainCount === 0, 'the chain is cut');
  assert.ok(e.texts.some(t => t.includes('BLOQUEO JUSTO')));
  ({e, a, d} = setup());
  e.arenaDefensePress(d); e.run('arenaSimulationTick+=16'); hit(e, a, d);
  assert.equal(d.hp, 90, 'too early');
  ({e, a, d} = setup());
  e.arenaDefensePress(d); e.run('arenaSimulationTick+=16'); e.arenaDefensePress(d); hit(e, a, d);
  assert.equal(d.hp, 90, 'mashing does not work');
});
test('v1.12 the fighter hit bends its launch with the direction held, a little', () => {
  const fly = key => { const e = engine('smash'), a = fighter(e, 400), d = fighter(e, 430, {comboTaken:7, isStreamer:true}); if (key) e.keys[key] = true;
    e.applyDamage(d, 10, a, false, 'normal', 'forward'); return Math.atan2(-d.vy, d.vx) * 180 / Math.PI; };
  const straight = fly(''), up = fly('w'), down = fly('s');
  assert.ok(up > straight + 4 && down < straight - 4, `${down} < ${straight} < ${up}`);
  assert.ok(up - straight < 16, 'it never turns the launch around');
});

test('v1.24 grab: Golpe while guarding goes through a guard, holds the rival and throws it where it is aimed', () => {
  const e = engine();
  // Near the right corner, where a bot throws outward.
  const a = fighter(e, 600), d = fighter(e, 640, {facing:-1, energy:0});
  const step = n => { for (let i = 0; i < n; i++) { e.arenaMovesTick(a, 1); e.arenaMovesTick(d, 1); e.run('arenaSimulationTick+=1'); } };
  e.arenaStartGuard(d, true); assert.equal(d.guarding, true);
  assert.equal(e.arenaStartGrab(a), true);
  assert.equal(e.arenaStartGrab(a), false, 'one at a time');
  step(6);
  assert.equal(d.guarding, false, 'the guard does not stop a grab'); assert.ok(d.heldTimer > 0);
  assert.equal(e.performMeleeAttack(d, 'forward'), false, 'the rival held cannot answer');
  assert.equal(d.hp, 100);
  step(20);
  assert.equal(d.hp, 81, '18 points, with the Guerrero\'s 8 %'); assert.ok(d.vx > 0 && d.vy < 0 && d.onGround === false, `thrown forward and up: ${d.vx} ${d.vy} ${d.onGround}`);
  assert.equal(d.heldTimer, 0);
  // Thrown fighters are safe from another grab for a moment.
  Object.assign(d, {onGround:true, knockbackTimer:0, x:630}); a.grabCooldown = 0; a.attackCooldown = 0;
  assert.equal(e.arenaGrabbable(a, d), false);
});

test('v1.24 grab: back throw, a miss leaves the fighter open, a hit frees the rival and the big arena has none', () => {
  const e = engine();
  const a = fighter(e, 400), d = fighter(e, 440, {facing:-1}), c = fighter(e, 900);
  const step = n => { for (let i = 0; i < n; i++) for (const f of [a, d]) e.arenaMovesTick(f, 1); };
  a.isStreamer = true; e.keys.a = true; e.arenaStartGrab(a); step(30);
  assert.ok(d.vx < 0 && d.x < a.x, 'thrown over the shoulder'); assert.equal(a.facing, -1);
  e.keys.a = false;
  Object.assign(a, {x:200, grabCooldown:0, attackCooldown:0, facing:1}); e.arenaStartGrab(a); step(6);
  assert.ok(a.counterStunTimer > 0, 'a miss');
  Object.assign(a, {x:400, grabCooldown:0, counterStunTimer:0}); Object.assign(d, {x:440, y:400, onGround:true, knockbackTimer:0, hurtTimer:0, grabSafe:0, vx:0, vy:0});
  e.arenaStartGrab(a); step(6); assert.ok(d.heldTimer > 0);
  e.applyDamage(a, 5, c, false, 'normal', 'forward'); step(2);
  assert.equal(d.heldTimer, 0, 'hitting the grabber frees the rival'); assert.equal(d.hp, 81);
  const iso = engine('iso'); assert.equal(iso.arenaStartGrab(fighter(iso, 400)), false);
});

test('v1.24 bar: a cut power gives back half of what it cost, and style damage adds up exactly', () => {
  const e = engine();
  const a = fighter(e, 400), d = fighter(e, 440, {energy:10, castingSkill:{cmd:'!kame', timer:20, maxTimer:34, spent:33}});
  e.applyDamage(d, 5, a, false, 'normal', 'forward');
  assert.ok(d.castingSkill, 'v1.29: the first punch does not stop a super'); assert.equal(d.vx, 0, 'nor push it');
  e.applyDamage(d, 5, a, false, 'normal', 'forward');
  assert.equal(d.castingSkill, null, 'the second one cuts it'); assert.equal(d.energy, 26.5);
  const giant = fighter(e, 440, {archetypeKey:'titan', castingSkill:{cmd:'!coloso', timer:20, maxTimer:40, spent:33}});
  for (let i = 0; i < 2; i++) e.applyDamage(giant, 5, a, false, 'normal', 'forward');
  assert.ok(giant.castingSkill, 'v1.53: Titán takes two punches'); e.applyDamage(giant, 5, a, false, 'normal', 'forward');
  assert.equal(giant.castingSkill, null, 'the third one cuts it');
  const ultra = fighter(e, 440, {castingSkill:{cmd:'!kame', timer:20, maxTimer:34, spent:100, powerFactor:2}});
  for (let i = 0; i < 4; i++) e.applyDamage(ultra, 5, a, false, 'normal', 'forward');
  assert.ok(ultra.castingSkill, 'punches never stop an ultra');
  e.applyDamage(ultra, 5, a, false, 'special', 'forward'); assert.equal(ultra.castingSkill, null, 'another power does');
  const t = {archetypeKey:'titan'}; let total = 0; for (let i = 0; i < 100; i++) total += e.arenaStyledDamage(t, 12);
  assert.ok(Math.abs(total - 1320) <= 1, `10 % more over 100 punches: ${total}`);
  const styles = e.run('ARENA_CLASS_STYLE'); assert.equal(Math.max(...Object.values(styles).map(s => s.damage)), styles.titan.damage, 'Titán hits hardest');
  assert.equal(Math.max(...Object.values(styles).map(s => s.speed)), styles.ninja.speed, 'Shinobi is the fastest');
});

// v1.29 · PolKent: chains that connect, a floor blow that is no trap, a decisive hit you can see.
test('v1.29 bots almost never block a person\'s chain by luck, and an early press waits for its turn', () => {
  const e = engine(), me = fighter(e, 400, {isStreamer:true}), bot = fighter(e, 440, {staggerTimer:10});
  e.run('arenaComboStep=4');
  e.arenaRandom = () => .1;
  assert.equal(e.arenaJustBlock(bot, me), false, 'against a person');
  const other = fighter(e, 400); assert.equal(e.arenaJustBlock(bot, other), true, 'bots among themselves as before');
  me.chainCount = 2; me.chainAt = 100; me.attackCooldown = 3;
  assert.equal(e.performMeleeAttack(me, 'forward'), false); assert.equal(me.hitlagAim, 'forward', 'kept for when it is ready');
});
test('v1.29 a bot needs a moment before it opens against a person', () => {
  const e = engine(), me = fighter(e, 440, {isStreamer:true}), bot = fighter(e, 400), other = fighter(e, 420);
  assert.equal(e.arenaBotReady(bot, other), true); assert.equal(e.arenaBotReady(bot, me), false);
  let wait = 0; while (!e.arenaBotReady(bot, me) && wait < 60) { e.arenaSimulationTick++; wait++; }
  assert.ok(wait >= 9 && wait <= 24, `reaction of ${wait} ticks`);
});
test('v1.29 in Smash a hit that will send the rival out holds the picture and slows the flight, once', () => {
  const e = engine('smash'), a = fighter(e, 700), weak = fighter(e, 300, {comboTaken:7}), out = fighter(e, 740, {comboTaken:7, hp:12});
  e.applyDamage(weak, 5, fighter(e, 280), false, 'normal', 'forward');
  assert.equal(e.arenaDecisivePace(), 1, 'an ordinary launch keeps its pace');
  e.applyDamage(out, 10, a, false, 'normal', 'forward');
  assert.ok(out.hitlag >= 14 && a.hitlag >= 14); assert.ok(e.arenaDecisivePace() < 1);
  assert.deepEqual(e.moments.map(([list, ticks]) => [list[0] === out, list[1] === a, ticks]), [[true, true, 50]], 'v1.111 the LIVE comes closer, once');
});
test('v1.113 four hits from two rivals throw back everyone around and leave the one hit free and safe', () => {
  for (const mode of ['iso', 'smash']) {
    const e = engine(mode), y = 300, me = fighter(e, 480, {y}), a = fighter(e, 455, {y}), b = fighter(e, 505, {y}), far = fighter(e, 700, {y});
    for (const from of [a, b, a]) { e.applyDamage(me, 5, from, false, 'normal', 'forward'); e.arenaSimulationTick += 10; }
    assert.ok(!(me.respawnSafe > 0) && me.staggerTimer > 0, mode + ': three are still a chain');
    e.applyDamage(me, 5, b, false, 'normal', 'forward');
    assert.equal(me.respawnSafe, 90); assert.equal(me.staggerTimer, 0); assert.equal(e.arenaMoveLocked(me), false);
    assert.ok(a.vx < -3 && b.vx > 3 && a.knockbackTimer > 0, mode + ': both fly away'); assert.ok(!far.vx, 'who was not there stays');
    const hp = me.hp; e.applyDamage(me, 20, a, false, 'normal', 'forward'); assert.equal(me.hp, hp, 'nobody touches it meanwhile');
  }
});
test('v1.113 the chain of a single rival, hits far apart and teammates do not set off the burst', () => {
  const e = engine('iso'), me = fighter(e, 480, {y:300}), a = fighter(e, 455, {y:300}), b = fighter(e, 505, {y:300});
  for (let i = 0; i < 6; i++) { e.applyDamage(me, 2, a, false, 'normal', 'forward'); e.arenaSimulationTick += 10; }
  assert.ok(!(me.respawnSafe > 0), 'one rival alone');
  e.arenaSimulationTick += 60; e.applyDamage(me, 2, b, false, 'normal', 'forward');
  assert.equal(me.gangHits, 1, 'after a pause it counts again');
  e.arenaSquads = {plan:null, hurt:false}; const mate = fighter(e, 470, {y:300, side:'x'}); me.side = 'x'; mate.vx = 0;
  e.arenaCombatRules.knockback = 0; a.vx = 0; e.arenaGangBurst(me); assert.equal(a.vx, 0, 'Empuje at 0'); assert.equal(me.respawnSafe, 90);
  e.arenaCombatRules.knockback = 1; e.arenaGangBurst(me); assert.equal(mate.vx, 0); assert.ok(a.vx < 0);
});
test('v1.113 whoever a power hits falls, in slow motion with up to eight standing', () => {
  for (const mode of ['iso', 'smash']) {
    const e = engine(mode), a = fighter(e, 440, {y:300}), me = fighter(e, 480, {y:300});
    e.applyDamage(me, 10, a, false, 'special', 'forward');
    assert.equal(me.floored, 1, mode); assert.ok(e.texts.includes('¡SÚPER!')); assert.ok(e.arenaDecisivePace() < .1, 'the picture holds');
    e.run('arenaDecisive.timer=40'); assert.equal(e.arenaDecisivePace(), .3); assert.ok(me.hitlag <= 3, 'its flight is seen');
    if (mode === 'smash') { me.vy = 3; me.launchFly = true; e.arenaRandom = () => 0; e.arenaLandLaunched(me, 400); assert.ok(me.downTimer > 0, 'always on its back'); assert.equal(me.floored, 0); }
  }
  const e = engine('iso'), a = fighter(e, 440, {y:300}), me = fighter(e, 480, {y:300});
  for (let i = 0; i < 7; i++) fighter(e, 100 + i * 20, {y:300});
  e.applyDamage(me, 10, a, false, 'special', 'forward');
  assert.equal(e.arenaDecisivePace(), 1, 'nine standing: the fight goes on'); assert.equal(me.floored, 1); assert.ok(me.hitlag >= 16 && a.hitlag >= 16);
});
