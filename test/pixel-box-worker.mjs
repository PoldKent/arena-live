// Paints one share of the fighters' drawings and measures them (used by the pixel and outfit tests).
import {parentPort, workerData} from 'node:worker_threads';
import '../engine/arena-render.js';

const R = globalThis.ArenaRender, {width:W, height:H, frames} = R.PIXEL_FIGHTER;
const measure = px => {
    let painted = 0, top = H, left = W, right = -1;
    for (let i = 3; i < px.length; i += 4) if (px[i]) {
        const at = (i - 3) / 4, x = at % W;
        painted++; if (top === H) top = Math.floor(at / W);
        if (x < left) left = x; if (x > right) right = x;
    }
    return {painted, top, left, right};
};
const results = [];
for (const [kind, skin, look] of workerData) {
    const problems = []; let headTop = H;
    for (const streamer of [false, true]) for (const state of Object.keys(frames)) for (let frame = 0; frame < frames[state]; frame++) {
        const name = `${kind} ${skin} look ${look} ${state} ${frame}${streamer ? ' crown' : ''}`;
        const px = R.buildPixelFighter(kind, state, frame, 1, streamer, skin, look), m = measure(px);
        if (px.length !== W * H * 4) problems.push(`${name} has the wrong size`);
        if (m.painted <= 400) problems.push(`${name} is too empty`);
        if (m.left < 1 || m.right > W - 2 || m.top < 1) problems.push(`${name} touches the sprite edge`);
        if (state === 'idle' || state === 'run') headTop = Math.min(headTop, m.top);
        // Facing left is the same drawing in a mirror: checked on the first drawing of each move.
        if (frame === 0) {
            const back = R.buildPixelFighter(kind, state, frame, -1, streamer, skin, look), b = measure(back);
            if (b.painted <= 400 || b.left < 1 || b.right > W - 2 || b.top < 1) problems.push(`${name} facing left leaves its box`);
        }
    }
    results.push({kind, skin, look, headTop, problems});
}
parentPort.postMessage(results);
