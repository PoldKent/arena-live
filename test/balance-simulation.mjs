// Empirical balance study using the real browser engine. Does not modify powers.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { availableParallelism } from 'node:os';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import {applyBalanceControl} from './balance-control.mjs';
import { summarizeBalance } from './balance-summary.mjs';
import {readEngineSource} from './read-engine-source.mjs';
const productionHtml = await readEngineSource();
const variant = process.env.ARENA_BALANCE_CONTROL==='1'?'previous-balance-control':process.env.ARENA_BALANCE_SOURCE?'source-control':'published';
const html = process.env.ARENA_BALANCE_CONTROL==='1'?applyBalanceControl(productionHtml):process.env.ARENA_BALANCE_SOURCE?await readFile(process.env.ARENA_BALANCE_SOURCE,'utf8'):productionHtml;
const harness = await readFile(new URL('./balance-harness.js', import.meta.url), 'utf8');
// 'mode' measures the other choice of the rule "Números de las clases".
const classNumbers = process.env.ARENA_BALANCE_NUMBERS === 'mode' ? 'mode' : 'fixed';
const pilot = process.env.ARENA_BALANCE_PILOT === '1';
const duelSeeds = Number(process.env.ARENA_BALANCE_DUEL_SEEDS || (pilot ? 2 : 50));
const arenaSeeds = Number(process.env.ARENA_BALANCE_ARENA_SEEDS || (pilot ? 2 : 40));
const seedStart = Number(process.env.ARENA_BALANCE_SEED_START || 0);
const seconds = Number(process.env.ARENA_BALANCE_SECONDS || 180);
const counts = (process.env.ARENA_BALANCE_COUNTS || '7,14,28,126').split(',').map(Number);
const output = resolve(process.env.ARENA_BALANCE_OUTPUT || 'reports/balance/latest.json');
const classes = ['kame', 'ninja', 'titan', 'trueno', 'esmeralda', 'bushido', 'guardian'];
assert.ok(Number.isInteger(duelSeeds) && duelSeeds >= 0 && Number.isInteger(arenaSeeds) && arenaSeeds >= 0, 'Seed counts must be nonnegative integers');
assert.ok(Number.isSafeInteger(seedStart) && seedStart >= 0 && seedStart + Math.max(duelSeeds, arenaSeeds) < 100000, 'Invalid seed offset');
assert.ok(Number.isFinite(seconds) && seconds > 0 && seconds <= 3600, 'Duration must be 0–3600 seconds');
assert.ok(counts.every(n => Number.isInteger(n) && n >= classes.length && n <= 128 && n % classes.length === 0), 'Balanced arenas need a multiple of seven, up to 128');
const tasks = [];
for (const powerMode of ['full', 'noSpecials']) {
  for (let a = 0; a < classes.length; a++) for (let b = a + 1; b < classes.length; b++) {
    for (let s = 0; s < duelSeeds; s++) for (let variant = 0; variant < 4; variant++) {
      tasks.push({ kind: 'duel', classNumbers, powerMode, pair: [classes[a], classes[b]], baseSeed: s + seedStart,
        seed: 41000 + (s + seedStart) * 7919, side: variant % 2, first: Math.floor(variant / 2), seconds });
    }
  }
}
for (const count of counts) for (let s = 0; s < arenaSeeds; s++) for (let rotation = 0; rotation < classes.length; rotation++) {
  tasks.push({ kind: 'arena', classNumbers, count, powerMode: 'full', baseSeed: s + seedStart,
    seed: 91000 + (s + seedStart) * 7919, rotation, seconds });
}
const localStyles = await readFile(new URL('../styles/arena-ui.css', import.meta.url));
const engineAssets=new Map(await Promise.all(['core','render','audio','settings','balance-evidence','voice'].map(async name=>['/engine/arena-'+name+'.js',await readFile(new URL('../engine/arena-'+name+'.js',import.meta.url))])));
const server = createServer((request, response) => {
  const assetPath=new URL(request.url,'http://localhost').pathname;
  if(/^\/engine\/arena-(core|render|audio|settings|balance-evidence|voice)\.js$/.test(assetPath)){response.writeHead(200,{'content-type':'text/javascript'});response.end(engineAssets.get(assetPath));return;}
  const isStyles = new URL(request.url, 'http://localhost').pathname === '/styles/arena-ui.css';
  response.writeHead(200, {'content-type':isStyles ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8'});
  response.end(isStyles ? localStyles : html);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
let browser;
try {
  const options = { headless: true, args: ['--disable-gpu'] };
  if (process.env.ARENA_BROWSER_EXECUTABLE) options.executablePath = process.env.ARENA_BROWSER_EXECUTABLE;
  if (process.env.ARENA_BROWSER_LIBRARY_PATH) options.env = { ...process.env, LD_LIBRARY_PATH: process.env.ARENA_BROWSER_LIBRARY_PATH };
  browser = await chromium.launch(options);
  const errors = [];
  const openPage = async () => {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(e.stack));
    await page.addInitScript(() => { window.setInterval = () => 0; window.requestAnimationFrame = () => 0; });
    await page.route(/https:\/\//, route => route.abort());
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
    await page.addScriptTag({ content: harness });
    return page;
  };
  const page = await openPage();
  const metadata = await page.evaluate(numbers => ArenaBalanceHarness.meta(numbers), classNumbers);
  const smoke = { kind: 'duel', pair: ['kame', 'ninja'], seed: 111, baseSeed: 0, side: 0, first: 0, seconds: 30 };
  const deterministic = await page.evaluate(config => [ArenaBalanceHarness.run(config), ArenaBalanceHarness.run(config)], smoke);
  assert.deepEqual(deterministic[0], deterministic[1], 'Identical seed must reproduce the complete match');
  const crossScenario = await page.evaluate(config => {
    const before = ArenaBalanceHarness.run(config);
    ArenaBalanceHarness.run({ count: 28, rotation: 3, seed: 999, seconds: 10 });
    return [before, ArenaBalanceHarness.run(config)];
  }, smoke);
  assert.deepEqual(crossScenario[0], crossScenario[1], 'Previous arena/mode must not bias a repeated duel');
  const parity = await page.evaluate(() => {
    const shape = r => ({ winner: r.winner, seconds: r.seconds, alive: r.alive,
      fighters: r.fighters.map(({ classKey, hp, kills, scoreDamage, survived }) => ({ classKey, hp, kills, scoreDamage, survived })) });
    return [
      { pair: ['kame', 'ninja'], seed: 207, side: 1, first: 1, seconds: 60 },
      { count: 28, rotation: 2, seed: 991, seconds: 120 },
      { count: 126, rotation: 1, seed: 731, seconds: 120 }
    ].map(config => [shape(ArenaBalanceHarness.run(config)), shape(ArenaBalanceHarness.reference(config))]);
  });
  for (const [measured, reference] of parity) assert.deepEqual(measured, reference, 'Telemetry must not change combat results');
  const probes = await page.evaluate(numbers => ['iso', 'smash', '1v1'].flatMap(mode => ['kame', 'ninja', 'titan', 'trueno', 'esmeralda', 'bushido', 'guardian'].map(key => ArenaBalanceHarness.probe(key, mode, numbers))), classNumbers);
  // Every match starts from its own seed, so several pages can share the list.
  const results = [], started = Date.now();
  let next = 0, completed = 0;
  const pages = [page, ...await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) - 1 }, openPage))];
  await Promise.all(pages.map(async worker => {
    while (next < tasks.length) {
      const from = next; next += 10;
      const group = await worker.evaluate(configs => configs.map(config => ArenaBalanceHarness.run(config)), tasks.slice(from, from + 10));
      group.forEach((result, i) => { results[from + i] = result; });
      completed += group.length;
      if (from % 500 === 0 || completed === tasks.length) console.log(JSON.stringify({ completed, total: tasks.length, elapsedSeconds: Math.round((Date.now() - started) / 1000) }));
    }
  }));
  assert.deepEqual(errors, [], 'Browser engine must have no JavaScript errors');
  const bytes = Buffer.from(html);
  const productionBytes = Buffer.from(productionHtml);
  const report = { metadata: { ...metadata, variant,
    modules:Object.fromEntries([...engineAssets].filter(([path])=>!path.includes('evidence')).map(([path,content])=>[path,createHash('sha1').update('blob '+content.length+'\0').update(content).digest('hex')])),
    productionGitBlob: createHash('sha1').update(`blob ${productionBytes.length}\0`).update(productionBytes).digest('hex'),
    engineGitBlob: createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'),
    browser: await browser.version(), duelSeeds, arenaSeeds, seedStart, counts, maxSeconds: seconds, matches: results.length,
    method: 'Seeded AI, no audience boosts or re-entry, canonical spawns; crossed duel side/order and rotated arena assignments; virtual 60Hz timers; UI and rendering suppressed, combat/particle RNG preserved.' },
    provenance:{variant,productionGitBlob:createHash('sha1').update('blob '+productionBytes.length+'\0').update(productionBytes).digest('hex'),modules:Object.fromEntries([...engineAssets].filter(([path])=>!path.includes('evidence')).map(([path,content])=>[path,createHash('sha1').update('blob '+content.length+'\0').update(content).digest('hex')])),harnessSha256:createHash('sha256').update(harness).digest('hex'),control:variant==='previous-balance-control'?'Previous Arena caps/profile and global Warrior preference; same corrected lifecycle, action rules and RNG':null},
    probes, deterministic: true, telemetryParity: true, crossScenarioParity: true, errors, results };
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report) + '\n');
  const summary = await summarizeBalance(report, output.replace(/\.json$/, ''));
  console.log(JSON.stringify({ output, matches: results.length, elapsedSeconds: (Date.now() - started) / 1000,
    duels: summary.duels.classes.map(({name,winPct})=>({name,winPct})),
    arenas: Object.fromEntries(Object.entries(summary.arenas).map(([n,g])=>[n,g.classes.map(({name,winPct})=>({name,winPct}))])) }));
} finally { await browser?.close(); await new Promise(r => server.close(r)); }
