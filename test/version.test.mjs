import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const html = await readEngineSource();
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const visibleVersion = pkg.version.split('.').slice(0, 2).join('.');
const escapedVersion = pkg.version.replaceAll('.', '\\.');
const escapedVisibleVersion = visibleVersion.replaceAll('.', '\\.');

test('the published package, title, Settings footer and API share one release', () => {
  assert.match(html, new RegExp('<title>Arena Live v' + escapedVisibleVersion));
  assert.match(html, new RegExp('id="arenaVersionInfo"[^>]*>Arena Live v' + escapedVisibleVersion));
  assert.match(html, new RegExp("version: '" + escapedVersion + "'"));
  assert.match(html, new RegExp("const ARENA_RELEASE_VERSION = '" + escapedVisibleVersion + "'"));
  // Cache-busting URLs and the portable bundler must match the published tag.
  for(const asset of ['styles/arena-ui.css',...['core','render','audio','settings','balance-evidence'].map(n=>'engine/arena-'+n+'.js')]){
    assert.ok(html.includes(asset+'?v='+visibleVersion),'stale asset version: '+asset);
  }
  assert.ok(!html.includes('?v=0.36'),'legacy cache key must not remain');

  assert.match(html, /function updateArenaObsGeometrySummary\(\)/);
});
test('lobby overlays have no redundant streaming format tags', () => {
  const lobby16 = html.match(/<section id="lobbyOverlay16"[\s\S]*?<\/section>/);
  const lobby9 = html.match(/<section id="lobbyOverlay9"[\s\S]*?<\/section>/);
  assert.ok(lobby16 && !lobby16[0].includes('Lobby 16:9 en Vivo'));
  assert.ok(lobby9 && !lobby9[0].includes('TikTok Live 9:16'));
  for (const id of ['arenaAudienceGuide16','arenaAudienceGuide9','lobbyDetectedMode16','lobbyDetectedMode9','lobbyCountdownText16','lobbyCountdownText9']) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.ok(lobby16[0].toLowerCase().includes('tap tap') && lobby9[0].toLowerCase().includes('tap tap'));
  for (const command of ['<code>G</code>','<code>S</code>','<code>T</code>','<code>Z</code>','<code>E</code>','<code>B</code>','<code>C</code>','<code>P</code>']) {
    const guides = [...html.matchAll(/<aside id="arenaAudienceGuide(?:16|9)"[\s\S]*?<\/aside>/g)];
    assert.equal(guides.length,2);
    assert.ok(guides.every(match => match[0].includes(command)),command);
  }
});
test('OBS calibration has four selectable portrait ratios, precise signed centering and reset', () => {
  for (const id of ['arenaObsVerticalFormat','arenaObsVerticalOffset','arenaObsVerticalOffsetExact',
    'arenaObsCenterVertical','arenaObsFooterHeight','arenaObsGeometrySummary','arenaObsResetCalibration']) {
    assert.ok(html.includes('id="'+id+'"'),id);
  }
  for (const ratio of ['21','20','19.5','16']) {
    assert.ok(html.includes('<option value="'+ratio+'">9:'+ratio),ratio);
  }
  assert.match(html, /id="arenaObsVerticalOffset" min="-120" max="120" step="1" value="0"/);
  assert.match(html, /function centerArenaObsVertical\(\)/);
  assert.match(html, /function resetArenaObsCalibration\(\)/);
  assert.match(html, /--arena-vertical-nudge/);
  assert.match(html, /--arena-vertical-frame-height/);
  assert.match(html, /--arena-operator-footer-height/);
  assert.doesNotMatch(html, /9:16 CENTRADO · MARCO 9:21/);
});
test('the page brings its own icons: no external icon library, and a tab icon', () => {
  assert.doesNotMatch(html, /cdnjs\.cloudflare\.com|fa-(?:solid|brands|regular)\b/);
  assert.match(html, /<link rel="icon" type="image\/png" href="data:image\/png;base64,/);
});
test('links between the documents point to files that exist', async () => {
  const root = new URL('../', import.meta.url), {existsSync, readdirSync} = await import('node:fs');
  const pages = ['README.md', 'CHANGELOG.md', ...readdirSync(new URL('docs/', root)).filter(f => f.endsWith('.md')).map(f => 'docs/' + f)];
  const broken = [];
  for (const page of pages) for (const [, target] of (await readFile(new URL(page, root), 'utf8')).matchAll(/\]\(([^)#\s]+)[^)]*\)/g)) {
    if (!/^[a-z]+:/i.test(target) && !existsSync(new URL(decodeURI(target), new URL(page, root)))) broken.push(page + ' -> ' + target);
  }
  assert.deepEqual(broken, []);
});
