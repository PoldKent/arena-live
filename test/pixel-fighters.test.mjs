import test from 'node:test';
import assert from 'node:assert/strict';
import '../engine/arena-render.js';
import {measureFighters} from './pixel-box.mjs';

const R = globalThis.ArenaRender;
const CLASSES = ['kame', 'ninja', 'titan', 'trueno', 'esmeralda', 'bushido', 'guardian'];
const SKINS = [0, 1, 2, 3];
const {frames} = R.PIXEL_FIGHTER;

const measured = await measureFighters(CLASSES.flatMap(k => SKINS.map(skin => [k, skin, 0])));

test('every fighter draws every animation frame inside its sprite box', () => {
    assert.equal(measured.length, CLASSES.length * SKINS.length);
    assert.deepEqual(measured.flatMap(m => m.problems), []);
});

test('v1.20: the power of each class has its own drawing, first gathering strength and then letting go', () => {
    assert.equal(frames.power, 24);
    for (const k of CLASSES) {
        const release = R.PIXEL_FIGHTER.powerRelease[k];
        assert.ok(release > 2 && release < frames.power - 4, k);
        const seen = new Set();
        for (let f = 0; f < frames.power; f++) seen.add(Buffer.from(R.buildPixelFighter(k, 'power', f, 1)).toString('base64'));
        assert.ok(seen.size >= 16, `${k} only has ${seen.size} different power drawings`);
    }
});

test('pixel frames are deterministic and every fighter looks different', () => {
    const a = R.buildPixelFighter('ninja', 'run', 3, 1, false, 2), b = R.buildPixelFighter('ninja', 'run', 3, 1, false, 2);
    assert.deepEqual(a, b);
    const seen = new Set();
    for (const k of CLASSES) for (const skin of SKINS) seen.add(Buffer.from(R.buildPixelFighter(k, 'idle', 0, 1, false, skin)).toString('base64'));
    assert.equal(seen.size, CLASSES.length * SKINS.length);
    assert.notDeepEqual(R.buildPixelFighter('kame', 'idle', 0, 1), R.buildPixelFighter('kame', 'idle', 0, 1, true));
    assert.notDeepEqual(R.buildPixelFighter('trueno', 'idle', 0, 1, false, 3), R.buildPixelFighter('trueno', 'idle', 0, 1, true, 3));
});

test('each class has four named fighters and skins wrap', () => {
    for (const k of CLASSES) {
        const names = R.pixelFighterSkins(k);
        assert.equal(names.length, R.PIXEL_SKIN_COUNT);
        assert.equal(new Set(names).size, names.length);
    }
    assert.deepEqual(R.buildPixelFighter('esmeralda', 'idle', 0, 1, false, 5), R.buildPixelFighter('esmeralda', 'idle', 0, 1, false, 1));
    assert.deepEqual(R.buildPixelFighter('ninja', 'idle', 0, 1, false, -1), R.buildPixelFighter('ninja', 'idle', 0, 1, false, 3));
});

test('frames wrap, unknown classes fall back and the art keeps the old fighter height', () => {
    assert.deepEqual(R.buildPixelFighter('titan', 'idle', frames.idle, 1), R.buildPixelFighter('titan', 'idle', 0, 1));
    assert.deepEqual(R.buildPixelFighter('nobody', 'idle', 0, 1), R.buildPixelFighter('kame', 'idle', 0, 1));
    assert.equal(R.pixelFighterScale(17.5) * R.PIXEL_FIGHTER.artHeight, 17.5 * 3);
});

test('builds differ: some fighters stand much taller or shorter than others', () => {
    const tops = CLASSES.flatMap(k => SKINS.map(s => R.PIXEL_FIGHTER.topRow[k][s]));
    assert.ok(Math.max(...tops) - Math.min(...tops) >= 40, 'the shortest and the tallest fighters differ a lot');
});

test('label headroom matches the highest painted row of each fighter while standing and running', () => {
    for (const {kind, skin, headTop} of measured) {
        assert.equal(R.PIXEL_FIGHTER.topRow[kind][skin], headTop, `${kind} ${skin}`);
        assert.equal(R.pixelFighterHeadroom(kind, 17.5, skin), (R.PIXEL_FIGHTER.feetY - headTop) * R.pixelFighterScale(17.5));
    }
});

test('drawing without a document is a safe no-op', () => {
    assert.equal(typeof document, 'undefined');
    assert.equal(R.drawPixelFighter({drawImage(){ throw new Error('should not draw'); }}, {archetype:'kame'}), false);
});

test('v1.07: more drawings per move, with a landing and a turn, and no two jump drawings alike', () => {
    for (const s of ['idle', 'run', 'attack', 'hit2', 'hit3', 'hitUp', 'hitDown', 'airF', 'airBack']) assert.equal(frames[s], 12, s);
    assert.equal(frames.jump, 6); assert.equal(frames.land, 3); assert.equal(frames.turn, 3); assert.equal(frames.hurt, 9);
    const total = Object.values(frames).reduce((a, b) => a + b, 0);
    assert.ok(total >= 250, `only ${total} drawings`);
    for (const s of ['jump', 'land', 'turn', 'hurt', 'getup', 'climb']) {
        const seen = new Set();
        for (let f = 0; f < frames[s]; f++) seen.add(Buffer.from(R.buildPixelFighter('kame', s, f, 1)).toString('base64'));
        assert.equal(seen.size, frames[s], `${s} repeats a drawing`);
    }
});

test('v1.07.1: the auto combo never repeats a strike, and each fighter has its own order; v1.44 fixes it for the written classes', () => {
    const seen = new Set(), WRITTEN = new Set(['bushido', 'guardian', 'kame', 'ninja']);
    for (const k of CLASSES) for (const skin of SKINS) for (let run = 0; run < 4; run++) {
        const eight = [1, 2, 3, 4, 5, 6, 7, 8].map(step => R.pixelFighterCombo(k, skin, step, 8, run));
        assert.equal(new Set(eight).size, 8, `${k} ${skin} repeats a strike`);
        for (const s of eight) assert.equal(frames[s], 12, s);
        const three = [1, 2, 3].map(step => R.pixelFighterCombo(k, skin, step, 3, run));
        assert.equal(new Set(three).size, 3);
        if (run === 0) seen.add(`${WRITTEN.has(k) ? k : ''} ${eight.join()}`);
        else if (WRITTEN.has(k)) assert.ok(seen.has(`${k} ${eight.join()}`), `${k} ${skin} changes its order`);
    }
    assert.equal(seen.size, CLASSES.length * SKINS.length, 'two fighters share a combo');
    assert.notDeepEqual([1, 2, 3].map(s => R.pixelFighterCombo('trueno', 0, s, 3, 0)), [1, 2, 3].map(s => R.pixelFighterCombo('trueno', 0, s, 3, 1)));
});
