import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import '../engine/arena-render.js';

const R = globalThis.ArenaRender;
const CLASSES = ['kame', 'ninja', 'titan', 'trueno', 'esmeralda'];
const {width:W, height:H, frames} = R.PIXEL_FIGHTER;
const LOOKS = [1, 2, 3, 4];
const topRow = px => { for (let i = 3; i < px.length; i += 4) if (px[i]) return Math.floor((i - 3) / 4 / W); return H; };

test('every fighter has four named outfits besides its classic look', () => {
    assert.equal(R.PIXEL_LOOK_COUNT, 4);
    for (const k of CLASSES) for (let skin = 0; skin < 4; skin++) {
        const names = R.pixelFighterLooks(k, skin);
        assert.equal(names.length, 5, `${k} ${skin}`);
        assert.equal(names[0], R.pixelFighterSkins(k)[skin]);
        assert.equal(new Set(names).size, 5, `${k} ${skin} repeats an outfit name`);
    }
});

test('every outfit looks different from the classic look and from the other outfits', () => {
    const seen = new Set();
    for (const k of CLASSES) for (let skin = 0; skin < 4; skin++) for (const look of [0, ...LOOKS])
        seen.add(Buffer.from(R.buildPixelFighter(k, 'idle', 0, 1, false, skin, look)).toString('base64'));
    assert.equal(seen.size, CLASSES.length * 4 * 5);
    assert.deepEqual(R.buildPixelFighter('kame', 'idle', 0, 1, false, 0, 9), R.buildPixelFighter('kame', 'idle', 0, 1, false, 0, 0));
    assert.deepEqual(R.buildPixelFighter('kame', 'idle', 0, 1, false, 0, -2), R.buildPixelFighter('kame', 'idle', 0, 1, false, 0, 0));
});

test('every outfit draws every animation frame inside its sprite box', () => {
    for (const k of CLASSES) for (let skin = 0; skin < 4; skin++) for (const look of LOOKS) for (const streamer of [false, true])
        for (const state of Object.keys(frames)) for (let frame = 0; frame < frames[state]; frame++) for (const facing of [1, -1]) {
            const px = R.buildPixelFighter(k, state, frame, facing, streamer, skin, look);
            for (let i = 3; i < px.length; i += 4) if (px[i]) {
                const x = ((i - 3) / 4) % W, y = Math.floor((i - 3) / 4 / W);
                assert.ok(x > 0 && x < W - 1 && y > 0, `${k} ${skin} look ${look} ${state} ${frame} ${facing} touches the sprite edge`);
            }
        }
});

test('label headroom matches the highest painted row of each outfit', () => {
    for (const k of CLASSES) for (let skin = 0; skin < 4; skin++) for (const look of LOOKS) {
        let top = H;
        for (const streamer of [false, true]) for (const state of ['idle', 'run']) for (let frame = 0; frame < frames[state]; frame++)
            top = Math.min(top, topRow(R.buildPixelFighter(k, state, frame, 1, streamer, skin, look)));
        assert.equal(R.PIXEL_FIGHTER.lookTopRow[k][skin][look - 1], top, `${k} ${skin} look ${look}`);
        assert.equal(R.pixelFighterHeadroom(k, 17.5, skin, look), (R.PIXEL_FIGHTER.feetY - top) * R.pixelFighterScale(17.5));
    }
});

// The real outfit rules from the engine, with small stand-ins for the rest of the game.
const source = await readFile(new URL('../engine/arena-game.js', import.meta.url), 'utf8');
function outfitContext() {
    const start = source.indexOf('        // v0.63 · Outfits:');
    const end = source.indexOf('        function arenaStreakIsLive(');
    assert.ok(start > 0 && end > start, 'outfit block is missing');
    const ctx = vm.createContext({viewerIdentityKey:(n, p = 'tiktok') => p + ':' + String(n).toLowerCase(), arenaIdentityCache:new WeakMap(),
        arenaBotProfile:f => f.name === '@bot' ? {classKey:'ninja', skin:2, look:3} : null});
    vm.runInContext(source.slice(start, end) + ';globalThis.api={arenaFighterLook,giveArenaNightLook,arenaNightLooks,setProta:v=>{arenaProtaLook=v;}};', ctx);
    return ctx.api;
}
const viewer = name => ({name, platformKey:'tiktok'});

test('a gift dresses the sender for the night and never takes an outfit away', () => {
    const api = outfitContext();
    const ana = viewer('@ana');
    assert.equal(api.arenaFighterLook(ana), 0);
    assert.equal(api.giveArenaNightLook(ana, 2), true);
    assert.equal(api.arenaFighterLook(ana), 2);
    assert.equal(api.giveArenaNightLook(ana, 1), false, 'a smaller gift keeps the better outfit');
    assert.equal(api.arenaFighterLook(ana), 2);
    assert.equal(api.giveArenaNightLook(ana, 4), true);
    assert.equal(api.arenaFighterLook(viewer('@ANA')), 4, 'the same viewer keeps the outfit in the next round');
    assert.equal(api.giveArenaNightLook(ana, 9), false, 'tiers above Leyenda stay at outfit 4');
    assert.equal(api.arenaFighterLook(viewer('@leo')), 0);
});

test('a virtual spectator wears the outfit of its name; a gift can still dress it', () => {
    const api = outfitContext(), bot = {...viewer('@bot'), archetypeKey:'ninja'};
    assert.equal(api.arenaFighterLook(bot), 3);
    assert.equal(api.arenaFighterLook({...bot, archetypeKey:'titan'}), 0, 'in another class it keeps the classic look');
    api.giveArenaNightLook(bot, 4);
    assert.equal(api.arenaFighterLook(bot), 4);
});

test('Prota wears the outfit picked on the phone and gifts never change it', () => {
    const api = outfitContext();
    const prota = {name:'@prota', platformKey:'tiktok', isStreamer:true};
    api.setProta(3);
    assert.equal(api.arenaFighterLook(prota), 3);
    assert.equal(api.giveArenaNightLook(prota, 4), false);
    assert.equal(api.arenaFighterLook(prota), 3);
    assert.equal(api.arenaFighterLook(null), 0);
});
