// The operator captures the screen with OBS and crops both views by pixel position.
// Any visual change must keep every box that OBS crops, and Stream mode itself, exactly
// where v0.44 put them. Regenerate the fixture only on purpose:
//   ARENA_UPDATE_OBS_GEOMETRY=1 node test/obs-geometry-browser.mjs
// On a platform without a fixture the Stream-mode and no-overlay checks still run.
// After a preparation redesign: ARENA_UPDATE_OBS_GEOMETRY=prep (fails if Modo OBS moved).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {openTestApp, root, classicStartScript, useClassicStart} from './browser-test-env.mjs';

// Font rendering differs by OS, so each platform keeps its own measured fixture.
const FIXTURE = root + `test/fixtures/obs-geometry.${process.platform}.json`;
const VIEWPORTS = [[1280, 720], [1366, 768], [1536, 864], [1600, 900], [1920, 1080], [2560, 1440]];
const LAYOUT = ['broadcastStageSection', 'arenaDockLeft', 'arenaDockRight', 'card-16x9', 'card-9x16', 'viewport16x9', 'viewport9x16', 'canvas16x9', 'canvas9x16'];
const STREAM = ['card-16x9', 'card-9x16', 'viewport16x9', 'viewport9x16', 'canvas16x9', 'canvas9x16'];

async function rects(page, ids) {
    return page.evaluate((ids) => Object.fromEntries(ids.map((id) => {
        const element = id === 'header' ? document.querySelector('body > header, header') : document.getElementById(id);
        if (!element) return [id, null];
        const r = element.getBoundingClientRect();
        return [id, [r.x, r.y, r.width, r.height].map((v) => Math.round(v))];
    })), ids);
}

// In Stream mode nothing from outside a capture may cover it.
async function foreignCover(page) {
    return page.evaluate(() => {
        const hits = [];
        for (const id of ['card-16x9', 'card-9x16']) {
            const card = document.getElementById(id), r = card.getBoundingClientRect();
            for (let gx = 1; gx < 8; gx++) for (let gy = 1; gy < 8; gy++) {
                const x = r.x + r.width * gx / 8, y = r.y + r.height * gy / 8, top = document.elementFromPoint(x, y);
                if (top && !card.contains(top)) hits.push(`${id} @${Math.round(x)},${Math.round(y)} ${top.tagName}#${top.id}.${String(top.className).slice(0, 40)}`);
            }
        }
        return hits;
    });
}

const app = await openTestApp(4191);
const measured = {};
try {
    for (const [width, height] of VIEWPORTS) {
        const key = `${width}x${height}`;
        const page = await app.browser.newPage({viewport: {width, height}});
        await page.addInitScript(classicStartScript);
        await page.goto(app.url, {waitUntil: 'load'});
        await useClassicStart(page);
        await page.waitForFunction(() => typeof startCombatFromLobby === 'function' && document.getElementById('canvas16x9'));
        await page.waitForTimeout(900);
        measured[key] = {layout: await rects(page, ['header', ...LAYOUT])};
        await page.evaluate(() => { openLobby(true); applyPlayerCountPreset(2); startCombatFromLobby(); });
        await page.waitForTimeout(600);
        measured[key].combat = await rects(page, LAYOUT);
        const button = page.locator('#btnFullscreenDual');
        assert.ok(await button.count(), `${key}: the Stream mode button exists`);
        await page.evaluate(() => document.getElementById('btnFullscreenDual').click());
        await page.waitForFunction(() => document.fullscreenElement?.id === 'broadcastStageSection', null, {timeout: 4000});
        await page.waitForTimeout(900);
        measured[key].stream = await rects(page, STREAM);
        const cover = await foreignCover(page);
        assert.deepEqual(cover, [], `${key}: nothing outside the captures covers them in Stream mode`);
        await page.evaluate(() => document.exitFullscreen());
        await page.waitForFunction(() => !document.fullscreenElement, null, {timeout: 4000});
        await page.close();
    }
} finally {
    await app.close();
}

if (process.env.ARENA_UPDATE_OBS_GEOMETRY === 'prep') {
    // Preparation layouts may be redesigned; Stream (Modo OBS) values are never rewritten here.
    const expected = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    for (const key of Object.keys(expected)) {
        assert.deepEqual(measured[key]?.stream, expected[key].stream, `${key} stream: Modo OBS must not move`);
        expected[key].layout = measured[key].layout; expected[key].combat = measured[key].combat;
    }
    fs.writeFileSync(FIXTURE, JSON.stringify(expected, null, 1) + '\n');
    console.log('OBS_GEOMETRY_PREPARATION_UPDATED; stream unchanged');
} else if (process.env.ARENA_UPDATE_OBS_GEOMETRY === '1') {
    fs.mkdirSync(root + 'test/fixtures', {recursive: true});
    fs.writeFileSync(FIXTURE, JSON.stringify(measured, null, 1) + '\n');
    console.log('OBS_GEOMETRY_FIXTURE_WRITTEN', Object.keys(measured).join(' '));
} else if (!fs.existsSync(FIXTURE)) {
    console.log(`PASS Stream mode and capture checks; no ${process.platform} geometry fixture to compare:`, JSON.stringify(measured['1920x1080']));
} else {
    const expected = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    for (const key of Object.keys(expected)) for (const state of Object.keys(expected[key]))
        assert.deepEqual(measured[key]?.[state], expected[key][state], `${key} ${state}: OBS-cropped boxes must not move`);
    console.log('PASS OBS geometry identical at', Object.keys(expected).join(', '));
}
