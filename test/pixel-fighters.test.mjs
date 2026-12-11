import test from 'node:test';
import assert from 'node:assert/strict';
import '../engine/arena-render.js';

const R = globalThis.ArenaRender;
const CLASSES = ['kame', 'ninja', 'titan', 'trueno', 'esmeralda'];
const {width:W, height:H, frames} = R.PIXEL_FIGHTER;

function opaque(px) { let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i]) n++; return n; }

test('every class draws every animation frame inside its sprite box', () => {
    for (const archetype of CLASSES) for (const streamer of [false, true])
        for (const state of Object.keys(frames)) for (let frame = 0; frame < frames[state]; frame++)
            for (const facing of [1, -1]) {
                const px = R.buildPixelFighter(archetype, state, frame, facing, streamer);
                assert.equal(px.length, W * H * 4);
                assert.ok(opaque(px) > 250, `${archetype} ${state} ${frame} is too empty`);
                for (let i = 3; i < px.length; i += 4) if (px[i]) {
                    const x = ((i - 3) / 4) % W, y = Math.floor((i - 3) / 4 / W);
                    assert.ok(x > 0 && x < W - 1 && y > 0, `${archetype} ${state} ${frame} touches the sprite edge`);
                }
            }
});

test('pixel frames are deterministic and the classes look different', () => {
    const a = R.buildPixelFighter('ninja', 'run', 3, 1), b = R.buildPixelFighter('ninja', 'run', 3, 1);
    assert.deepEqual(a, b);
    const seen = new Set(CLASSES.map(k => Buffer.from(R.buildPixelFighter(k, 'idle', 0, 1)).toString('base64')));
    assert.equal(seen.size, CLASSES.length);
    assert.notDeepEqual(R.buildPixelFighter('kame', 'idle', 0, 1), R.buildPixelFighter('kame', 'idle', 0, 1, true));
});

test('frames wrap, unknown classes fall back and the art keeps the old fighter height', () => {
    assert.deepEqual(R.buildPixelFighter('titan', 'idle', 6, 1), R.buildPixelFighter('titan', 'idle', 0, 1));
    assert.deepEqual(R.buildPixelFighter('nobody', 'idle', 0, 1), R.buildPixelFighter('kame', 'idle', 0, 1));
    assert.equal(R.pixelFighterScale(17.5) * R.PIXEL_FIGHTER.artHeight, 17.5 * 3);
});

test('label headroom matches the highest painted row of each class', () => {
    for (const archetype of CLASSES) {
        let top = H;
        for (const streamer of [false, true]) for (const state of Object.keys(frames)) for (let frame = 0; frame < frames[state]; frame++) {
            const px = R.buildPixelFighter(archetype, state, frame, 1, streamer);
            for (let i = 3; i < px.length; i += 4) if (px[i]) { top = Math.min(top, Math.floor((i - 3) / 4 / W)); break; }
        }
        assert.equal(R.PIXEL_FIGHTER.topRow[archetype], top, archetype);
        assert.equal(R.pixelFighterHeadroom(archetype, 17.5), (R.PIXEL_FIGHTER.feetY - top) * R.pixelFighterScale(17.5));
    }
});

test('drawing without a document is a safe no-op', () => {
    assert.equal(typeof document, 'undefined');
    assert.equal(R.drawPixelFighter({drawImage(){ throw new Error('should not draw'); }}, {archetype:'kame'}), false);
});
