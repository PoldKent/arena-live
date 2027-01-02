// v1.20 · Bushido's flying cut and Guardián's 760° spin: they keep hurting after the release, once per rival.
import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const html = await readEngineSource(), part = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const zones = part('        function arenaHurtBox(f){', '        function arenaCrouchTick(') + part('        const ARENA_ISO_HEIGHT', '        // The line of a strike in world units')
    + part('        const ARENA_POWER_ZONE', '        function arenaPowerReaches(') + part('        function arenaPowerLevel(', '        // The quake runs along');
const from = html.indexOf('        function arenaPowerLook(f)'), to = html.indexOf('        // MODULE BLOCK G: COMBAT ACTIONS', from);
assert.ok(from > 0 && to > from, 'live powers are missing');

function engine(fighters, targets = null, activeMode = 'smash') {
    const hits = [], effects = [];
    const e = vm.createContext({fighters, activeMode, gameState:'COMBAT', koSequenceActive:false, arenaSpecialCaster:null,
        SKILL_REQUIRED_CLASS:{'!katana':'bushido', '!giro':'guardian'}, addActiveEffect:fx => effects.push(fx), arenaClassPowersAllowed:() => true,
        getFighterSpecialRule:() => ({damage:40, targets}), canFighterAttack:(a, b) => a.id !== b.id && !b.eliminated, arenaIsRival:(a, b) => a.id !== b.id && !b.eliminated,
        applyDamage:(target, amount, attacker, crit, type) => hits.push({id:target.id, amount, type, caster:e.arenaSpecialCaster?.id, factor:attacker.activeSpecialFactor})});
    vm.runInContext(part('const ARENA_MELEE_AIMS', '// Screen-space drag') + zones + html.slice(from, to) + ';globalThis.live=arenaLivePowers;', e);
    return {e, hits, effects};
}
const fighter = (id, x, y = 300, archetypeKey = 'kame') => ({id, x, y, archetypeKey, facing:1, lifeSerial:1, activeSpecialFactor:1});
const run = (e, frames) => { for (let i = 0; i < frames; i++) e.arenaStepLivePowers(1); };

test('the cut travels away from the katana: near rivals fall first, far ones later, none behind or above', () => {
    const samurai = fighter('b', 100, 300, 'bushido'), near = fighter('near', 130), far = fighter('far', 400), behind = fighter('behind', 40), above = fighter('above', 250, 180), beyond = fighter('beyond', 900);
    const {e, hits, effects} = engine([samurai, near, far, behind, above, beyond]);
    samurai.activeSpecialFactor = 2;
    e.arenaStartLivePower('katanaWave', samurai, 'forward');
    samurai.activeSpecialFactor = 1;
    assert.deepEqual(hits.map(h => h.id), ['near']);
    run(e, 10); assert.deepEqual(hits.map(h => h.id), ['near'], 'the cut has not reached the far rival yet');
    run(e, 40); assert.deepEqual(hits.map(h => h.id), ['near', 'far']);
    assert.ok(hits.every(h => h.type === 'special' && h.caster === 'b' && h.factor === 2), 'a super keeps its power until the end');
    assert.equal(samurai.activeSpecialFactor, 1); assert.equal(e.arenaSpecialCaster, null); assert.equal(e.live.length, 0);
    assert.equal(effects.length, 1); assert.equal(effects[0].type, 'katanaWave');
});

test('the cut also goes up, down and to the left', () => {
    for (const [aim, facing, x, y] of [['up', 1, 300, 60], ['down', 1, 300, 540], ['forward', -1, 60, 300]]) {
        const samurai = {...fighter('b', 300, 300, 'bushido'), facing}, rival = fighter('r', x, y);
        const {e, hits} = engine([samurai, rival]);
        e.arenaStartLivePower('katanaWave', samurai, aim); run(e, 30);
        assert.deepEqual(hits.map(h => h.id), ['r'], aim);
    }
});

test('the spin hurts on both sides, follows the fighter and catches whoever comes in, once each', () => {
    const knight = fighter('g', 300, 300, 'guardian'), left = fighter('left', 210), right = fighter('right', 380), late = fighter('late', 520);
    const {e, hits, effects} = engine([knight, left, right, late]);
    e.arenaStartLivePower('bladeSpin', knight, 'forward');
    assert.deepEqual(hits.map(h => h.id).sort(), ['left', 'right']);
    run(e, 5); late.x = 400; run(e, 40);
    assert.deepEqual(hits.map(h => h.id).sort(), ['late', 'left', 'right']);
    assert.equal(effects[0].fighterId, 'g'); assert.equal(e.live.length, 0);
});

test('a target limit is respected, the closest first, and a knocked out Guardián stops spinning', () => {
    const knight = fighter('g', 300, 300, 'guardian'), far = fighter('far', 400), close = fighter('close', 330), late = fighter('late', 700);
    let {e, hits} = engine([knight, far, close], 1);
    e.arenaStartLivePower('bladeSpin', knight, 'forward'); run(e, 40);
    assert.deepEqual(hits.map(h => h.id), ['close']);
    const other = engine([knight, late]);
    other.e.arenaStartLivePower('bladeSpin', knight, 'forward');
    knight.eliminated = true; late.x = 310; run(other.e, 3);
    assert.equal(other.hits.length, 0); assert.equal(other.e.live.length, 0); assert.ok(other.effects[0].timer <= 3);
});

test('nothing keeps hurting once the fight is over', () => {
    const samurai = fighter('b', 100, 300, 'bushido'), far = fighter('far', 400), {e, hits} = engine([samurai, far]);
    e.arenaStartLivePower('katanaWave', samurai, 'forward');
    e.gameState = 'VICTORY'; run(e, 40);
    assert.equal(hits.length, 0); assert.equal(e.live.length, 0);
});

test('v1.31 the cut and the spin touch the body that is drawn, and in the big arena a jump clears them', () => {
    const samurai = fighter('b', 100, 300, 'bushido'), jumper = {...fighter('jump', 200, 215), onGround:false}, low = {...fighter('low', 230), onGround:true, crouching:true};
    const flat = engine([samurai, jumper, low]);
    flat.e.arenaStartLivePower('katanaWave', samurai, 'forward'); run(flat.e, 30);
    assert.deepEqual(flat.hits.map(h => h.id), ['low'], 'as tall as a body, never above a jump');
    for (const [kind, key] of [['katanaWave', 'bushido'], ['bladeSpin', 'guardian']]) {
        const caster = {...fighter('c', 100, 300, key), z:0}, up = {...fighter('up', 150), z:45}, floor = {...fighter('floor', 160), z:0}, thrown = {...fighter('thrown', 170), z:45, knockbackTimer:10};
        const iso = engine([caster, up, floor, thrown], null, 'iso');
        iso.e.arenaStartLivePower(kind, caster, 'forward'); run(iso.e, 30);
        assert.deepEqual(iso.hits.map(h => h.id).sort(), ['floor', 'thrown'], kind);
    }
});
