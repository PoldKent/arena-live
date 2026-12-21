// v1.06.1 · The four details found while reviewing a whole fight of v1.05.2.
import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const html = await readEngineSource();
const source = name => {
  const m = html.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));
  assert.ok(m, name); return m[0];
};

test('Jugar shows no stream sign-up tag or "Dale tap tap" when a fighter joins or falls', () => {
  assert.match(html, /if \(!arenaPlayGameActive\(\)\) spawnFloatingText\(f\.x, f\.y - 38, firstJoinLabel/);
  const ko = source('handleFighterKO');
  assert.match(ko, /const playGame = playBack \|\| arenaPlayGameActive\(\);/);
  assert.match(ko, /addKillFeed\(playGame\s*\? `❤️ \$\{getFighterDisplayName\(victim, true\)\} \$\{runtimeCopy\('fell'\)\} \(\$\{victim\.joinsUsed\}\/\$\{MAX_OPPORTUNITIES\}\)`/);
  // Every "tap tap" line in the KO is behind the play check.
  for (const line of ko.split('\n').filter(l => /tap tap/i.test(l))) assert.ok(!/^\s*(addKillFeed|spawnFloatingText)\(/.test(line), line.trim());
});

test('a new notice starts above the one it would cover, and the hit count replaces itself', () => {
  const e = vm.createContext({floatingTexts:[]});
  vm.runInContext(source('arenaFloatingTextFreeY'), e);
  e.floatingTexts.push({x:400, y:200, text:'3 GOLPES', size:15, life:40});
  const y = e.arenaFloatingTextFreeY(405, 200, '¡SÚPER!', 15);
  assert.ok(y <= 200 - 15 * 1.25 * 1.15 + .01, 'moved up a full line');
  assert.equal(e.arenaFloatingTextFreeY(700, 200, '¡SÚPER!', 15), 200, 'far away it stays put');
  assert.equal(e.arenaFloatingTextFreeY(405, 120, '¡SÚPER!', 15), 120, 'already clear above');

  const texts = [];
  const c = vm.createContext({floatingTexts:texts, fighters:[{}, {}], arenaMoveText:() => 'GOLPES',
    spawnFloatingText:(x, y, text) => texts.push({x, y, text, life:48})});
  vm.runInContext(source('arenaComboLabel'), c);
  const target = {x:300, y:400};
  for (let n = 2; n <= 5; n++) c.arenaComboLabel({}, target, n);
  assert.deepEqual(texts.map(t => t.text), ['5 GOLPES'], 'only the latest count stays on screen');
});

test('1v1: a push along the floor stops at the stage corner, walking out still leaves', () => {
  const ctl = {keys:{a:false, d:false}};
  const e = vm.createContext({gameState:'COMBAT', activeMode:'1v1', STAGE_LEFT:125, STAGE_RIGHT:835, WORLD_W:960,
    arenaHumanCtl:f => f.isStreamer ? ctl : null});
  vm.runInContext(source('arenaDuelActive') + source('arenaDuelFloorWall'), e);
  const prota = {isStreamer:true, x:840, vx:2};
  assert.equal(e.arenaDuelFloorWall(prota), true);
  assert.equal(prota.x, 827); assert.equal(prota.vx, 0);
  const bot = {x:118, vx:-1.6};
  e.arenaDuelFloorWall(bot); assert.equal(bot.x, 133);
  ctl.keys.d = true; const walker = {isStreamer:true, x:840, vx:3};
  assert.equal(e.arenaDuelFloorWall(walker), false, 'holding toward the edge walks off');
  e.activeMode = 'smash'; const smash = {x:840, vx:2};
  assert.equal(e.arenaDuelFloorWall(smash), false, 'Smash keeps its open edges');
  assert.match(html, /const prevY = f\.y, wasOnGround = f\.onGround;[\s\S]{0,120}if \(wasOnGround\) arenaDuelFloorWall\(f\);/);
});

test('the line under Golpe final explains the option that is picked, in every language', () => {
  const block = html.match(/const ARENA_COMBAT_RULE_COPY = Object\.freeze\(\{([\s\S]*?)\n        \}\);/)[1];
  const words = eval(html.match(/const ARENA_COMBAT_RULE_WORDS=(\[[^\]]*\]);/)[1]);
  for (const line of block.split('\n').filter(Boolean)) {
    const list = eval('[' + line.trim().replace(/^\w+:\[/, '').replace(/\],?$/, '') + ']');
    assert.equal(list.length, words.length, line.slice(0, 12));
    const [auto, smash, ko] = ['finisherHelp', 'finisherHelpSmash', 'finisherHelpKo'].map(k => list[words.indexOf(k)]);
    assert.ok(smash && ko && smash !== auto && ko !== auto && smash !== ko);
  }
  assert.match(source('refreshArenaCombatRuleControls'),
    /\{smash:'finisherHelpSmash',ko:'finisherHelpKo'\}\[arenaCombatRules\.finisher\]\|\|'finisherHelp'/);
});
