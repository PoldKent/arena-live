import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import '../engine/arena-render.js';
import {measureFighters} from './pixel-box.mjs';

const R = globalThis.ArenaRender;
const CLASSES = ['kame', 'ninja', 'titan', 'trueno', 'esmeralda', 'bushido', 'guardian'];
const LOOKS = [1, 2, 3, 4];
const measured = await measureFighters(CLASSES.flatMap(k => [0, 1, 2, 3].flatMap(skin => LOOKS.map(look => [k, skin, look]))));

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
    assert.equal(measured.length, CLASSES.length * 4 * LOOKS.length);
    assert.deepEqual(measured.flatMap(m => m.problems), []);
});

test('label headroom matches the highest painted row of each outfit', () => {
    for (const {kind, skin, look, headTop} of measured) {
        assert.equal(R.PIXEL_FIGHTER.lookTopRow[kind][skin][look - 1], headTop, `${kind} ${skin} look ${look}`);
        assert.equal(R.pixelFighterHeadroom(kind, 17.5, skin, look), (R.PIXEL_FIGHTER.feetY - headTop) * R.pixelFighterScale(17.5));
    }
});

// The real outfit rules from the engine, with small stand-ins for the rest of the game.
const source = await readFile(new URL('../engine/arena-game.js', import.meta.url), 'utf8');
function outfitContext() {
    const start = source.indexOf('        // v0.63 · Outfits:');
    const end = source.indexOf('        function arenaStreakIsLive(');
    assert.ok(start > 0 && end > start, 'outfit block is missing');
    const ctx = vm.createContext({viewerIdentityKey:(n, p = 'tiktok') => p + ':' + String(n).toLowerCase(), arenaIdentityCache:new WeakMap(), arenaNamedPicks:new Map(),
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
