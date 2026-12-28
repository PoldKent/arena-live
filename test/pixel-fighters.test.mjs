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

test('v1.07.1: the auto combo never repeats a strike, and always comes in the same order, with a finisher of each fighter', () => {
    const seen = new Set();
    for (const k of CLASSES) for (const skin of SKINS) for (let run = 0; run < 4; run++) {
        const eight = [1, 2, 3, 4, 5, 6, 7, 8].map(step => R.pixelFighterCombo(k, skin, step, 8, run));
        assert.equal(new Set(eight).size, 8, `${k} ${skin} repeats a strike`);
        for (const s of eight) assert.equal(frames[s], 12, s);
        const three = [1, 2, 3].map(step => R.pixelFighterCombo(k, skin, step, 3, run));
        assert.equal(new Set(three).size, 3);
        if (run === 0) seen.add(`${k} ${eight.join()}`);
        else assert.ok(seen.has(`${k} ${eight.join()}`), `${k} ${skin} changes its order`);
    }
    assert.equal(seen.size, CLASSES.length * SKINS.length, 'two fighters share a combo');
});

test('v1.61: every fighter runs with a whole stride, and the drawings in between are really different', () => {
    const {fine} = R.PIXEL_FIGHTER, distinct = (k, skin, state) => {
        const seen = new Set(), n = frames[state] * fine[state];
        for (let i = 0; i < n; i++) seen.add(Buffer.from(R.buildPixelFighter(k, state, i / fine[state], 1, false, skin)).toString('base64'));
        return seen.size / n;
    };
    for (const k of CLASSES) for (const skin of SKINS) assert.ok(distinct(k, skin, 'run') > .9, `${k} ${skin} repeats drawings while running`);
    for (const k of CLASSES) for (const state of ['jump', 'launched', 'dizzy', 'climb']) assert.ok(distinct(k, 0, state) > .8, `${k} ${state}`);
});

test('v1.61: the somersault kick of the Shinobi goes all the way round, with the head under the feet half way', () => {
    const rows = f => { const px = R.buildPixelFighter('ninja', 'k4', f), out = []; for (let y = 0; y < 148; y++) for (let x = 0; x < 160; x++) if (px[(y * 160 + x) * 4 + 3]) { out.push(y); break; } return out; };
    // Off the floor in the middle, on it at the start and at the end.
    assert.ok(Math.max(...rows(2)) >= 134); assert.ok(Math.max(...rows(6)) < 125); assert.ok(Math.max(...rows(11)) >= 134);
});

test('v1.61: the jump of the Shinobi tucks off the floor and opens into the very drawing his long fall starts from', () => {
    const px = (st, f) => R.buildPixelFighter('ninja', st, f), low = p => { let last = 0; for (let i = 3; i < p.length; i += 4) if (p[i]) last = Math.floor((i >> 2) / 160); return last; };
    for (const f of [1, 2, 3]) assert.ok(low(px('jump', f)) < low(px('jump', 5)) - 8, 'tucked at ' + f);
    // Same silhouette, but for a few points of the scarf.
    const a = px('jump', 5.9), b = px('fall', 0); let apart = 0, body = 0;
    for (let i = 3; i < b.length; i += 4) { body += !!b[i]; apart += !!a[i] !== !!b[i]; }
    assert.ok(apart < body * .05, apart + ' of ' + body);
});

test('v1.61: a fighter facing left is the same drawing mirrored around its feet, so turning does not move the body', () => {
    const calls = [], ctx = {imageSmoothingEnabled:true, save(){ calls.push('save'); }, restore(){ calls.push('restore'); }, translate(x){ calls.push(['at', x]); }, scale(x, y){ calls.push(['scale', x, y]); }, drawImage(s, x){ calls.push(['draw', Math.round((x - s.ox * R.pixelFighterScale(17.5)) * 1e6) / 1e6]); }};// where its whole box would start
    const old = globalThis.document;
    globalThis.document = {createElement:() => ({getContext:() => ({createImageData:(w, h) => ({data:new Uint8ClampedArray(w * h * 4)}), putImageData(){}, })})};
    try {
        R.drawPixelFighter(ctx, {x:200, y:100, facing:1}); R.drawPixelFighter(ctx, {x:200, y:100, facing:-1});
    } finally { if (old === undefined) delete globalThis.document; else globalThis.document = old; }
    const left = Math.round(-R.PIXEL_FIGHTER.centerX * R.pixelFighterScale(17.5) * 1e6) / 1e6;
    assert.deepEqual(calls, [['draw', 200 + left], 'save', ['at', 200], ['scale', -1, 1], ['draw', left], 'restore']);
});

test('v1.64: Zumbo crosses the rival on his own legs, faces him again on the other side and always ends where he started', () => {
    const step = (st, f, skin = 3) => R.pixelFighterStep('trueno', st, f, skin);
    // Through the rival and back over it, with no jump of more than half the way between two drawings.
    for (const [st, from, to] of [['k1', 0, 1], ['k2', 1, 0], ['k5', 0, 1], ['k6', 1, 0]]) {
        assert.ok(Math.abs(step(st, 0).to - from) < .1 && Math.abs(step(st, 11).to - to) < .1, st);
        for (let f = 0; f < 11; f++) assert.ok(Math.abs(step(st, f + 1).to - step(st, f).to) < .5, `${st} ${f}`);
        assert.equal(step(st, 0).flip, from === 1); assert.equal(step(st, 11).flip, to === 1);
    }
    assert.equal(step('k11', 11).to, 0);
    // The rest of the class keeps its own steps.
    assert.deepEqual(step('k1', 4, 0), R.pixelFighterStep('trueno', 'k1', 4)); assert.equal(step('k11', 4, 0), null);
});

test('v1.64: Zumbo gallops off the floor and lands on it, and no drawing of his combo repeats', () => {
    const low = f => { const p = R.buildPixelFighter('trueno', 'run', f, 1, false, 3); let last = 0; for (let i = 3; i < p.length; i += 4) if (p[i]) last = Math.floor((i >> 2) / 160); return last; };
    const feet = Array.from({length: 12}, (_, f) => low(f));
    assert.ok(Math.max(...feet) >= 134 && Math.min(...feet) <= 131, feet.join());
    for (let i = 1; i <= 8; i++) {
        const st = R.pixelFighterCombo('trueno', 3, i, 8), seen = new Set();
        for (let f = 0; f < 12; f++) seen.add(Buffer.from(R.buildPixelFighter('trueno', st, f, 1, false, 3)).toString('base64'));
        assert.ok(seen.size >= 11, `${st} only has ${seen.size}`);
    }
});

test('v1.64: Zumbo shows twice the drawings in each blow, and none of his moves stands still at its last key', () => {
    assert.equal(R.pixelFighterPace('trueno', 3), 3); assert.equal(R.pixelFighterPace('trueno', 0), 1.5);
    const {fine} = R.PIXEL_FIGHTER;
    for (const st of ['idle', 'run', 'jump', 'fall', 'land', 'turn', 'dash', 'hurt', 'launched', 'down', 'getup', 'climb']) {
        const n = frames[st] * fine[st], seen = new Set();
        for (let i = 0; i < n; i++) seen.add(Buffer.from(R.buildPixelFighter('trueno', st, i / fine[st], 1, false, 3)).toString('base64'));
        assert.equal(seen.size, n, st);
    }
});

test('v1.75: every strike of the chain has a drawing for north, south and the corners, and none rises to the sky', () => {
    for (const k of CLASSES) for (const way of ['n', 's', 'ne', 'se']) {
        for (const s of ['attack', 'hit2', 'hit3', 'k0', 'k4', 'k8', 'k11']) {
            assert.equal(frames[`${s}@${way}`], frames[s], s);
            assert.notDeepEqual(R.buildPixelFighter(k, `${s}@${way}`, 5), R.buildPixelFighter(k, s, 5), `${k} ${s} ${way}`);
        }
        assert.deepEqual(R.buildPixelFighter(k, `k4@${way}`, 5), R.buildPixelFighter(k, `k0@${way}`, 5));
        assert.equal(R.pixelFighterTail(k, `k8@${way}`), R.pixelFighterTail(k, 'k8'));
    }
});

test('v1.77: running, dashing and jumping have a drawing for north, south and the corners, turned the whole time', () => {
    for (const k of CLASSES) for (const way of ['n', 's', 'ne', 'se']) for (const s of ['run', 'dash', 'jump', 'fall', 'land']) {
        assert.equal(frames[`${s}@${way}`], frames[s], s);
        // The last drawing is turned too: a run is a loop and must not swing back at its end.
        for (const f of [0, frames[s] - 1]) assert.notDeepEqual(R.buildPixelFighter(k, `${s}@${way}`, f), R.buildPixelFighter(k, s, f), `${k} ${s} ${way} ${f}`);
    }
});
