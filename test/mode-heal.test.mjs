import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const html=await readEngineSource();
const source=name=>{
 const match=html.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));
 assert.ok(match,name);return match[0];
};
const defaults=html.match(/const ARENA_COMBAT_RULE_DEFAULTS = Object\.freeze\((\{[^\n]*\})\);/);
const limits=html.match(/const ARENA_COMBAT_PARAM_LIMITS = Object\.freeze\((\{[^\n]*\})\);/);
function arena(modeHeal){
 const context=vm.createContext({
  ARENA_COMBAT_RULE_DEFAULTS:Object.freeze(vm.runInNewContext('('+defaults[1]+')')),
  ARENA_COMBAT_RULE_START:Object.freeze(vm.runInNewContext('('+defaults[1]+')')),
  ARENA_COMBAT_PARAM_LIMITS:Object.freeze(vm.runInNewContext('('+limits[1]+')')),
  CLASS_KEY_ORDER:['kame','ninja','titan','trueno','espiritu'],
  keys:{},playSound(){},screenShake:0,skyFlashTimer:0,skyFlashColor:'',koSequenceActive:true,slowMoFactor:1,setTimeout(){},
  WORLD_W:1280,WORLD_H:720,STAGE_LEFT:200,STAGE_RIGHT:1080,positionFighterOnIsometricArena(){},addActiveEffect(){},
  showDualBanner(){},addKillFeed(){},arenaCombatRules:null});
 vm.runInContext(['normalizeArenaCombatRules','triggerMidMatchModeTransition'].map(source).join('\n'),context);
 context.arenaCombatRules=context.normalizeArenaCombatRules(modeHeal===undefined?{}:{modeHeal});
 return context;
}
const fighter=(name,hp)=>({name,hp,maxHp:360,radius:17.5,shieldTimer:0,shieldHP:0,eliminated:false});
test('v0.78 the rule Vida llena al cambiar de modo is on by default and only takes full or keep',()=>{
 const e=arena();
 assert.equal(e.arenaCombatRules.modeHeal,'full');
 assert.equal(e.normalizeArenaCombatRules({modeHeal:'keep'}).modeHeal,'keep');
 assert.equal(e.normalizeArenaCombatRules({modeHeal:'maybe'}).modeHeal,'full');
});
test('v0.78 survivors start Smash and Duelo with full health, and the eliminated stay out',()=>{
 for(const toMode of ['smash','1v1']){
  const e=arena(),alive=[fighter('A',40),fighter('B',200)];
  e.triggerMidMatchModeTransition('iso',toMode,alive);
  assert.deepEqual(alive.map(f=>f.hp),[360,360],toMode);
 }
 const e=arena('keep'),alive=[fighter('A',40),fighter('B',200)];
 e.triggerMidMatchModeTransition('smash','1v1',alive);
 assert.deepEqual(alive.map(f=>f.hp),[40,200]);
 // The transition only receives the survivors, so eliminated fighters never come back.
 assert.match(html,/triggerMidMatchModeTransition\(prevMode, activeMode, aliveFighters\)/);
 assert.match(html,/const aliveFighters = fighters\.filter\(f => !f\.eliminated\);/);
});
test('v0.78 the rule is in Ajustes and in Jugar ahora, next to the visual settings',async()=>{
 const index=await readFile(new URL('../index.html',import.meta.url),'utf8');
 const runtime=await readFile(new URL('../portable/mobile-runtime.js',import.meta.url),'utf8');
 assert.match(index,/<select id="arenaModeHeal" data-combat-rule="modeHeal" onchange="setArenaCombatRule\('modeHeal',this\.value\)"/);
 assert.match(runtime,/data-game-mode-heal="full">Vida llena<\/button><button type="button" data-game-mode-heal="keep">Conservar vida/);
 assert.match(runtime,/setArenaCombatRule\('modeHeal',b\.dataset\.gameModeHeal\)/);
 assert.match(runtime,/id="arenaGameDisplay"/);
 for(const hook of ["\\['names','Nombres'\\]","\\['hpBars','Barras de vida'\\]","\\['numbers','Números de daño'\\]",'id="arenaGameShake"','data-game-fps="30"','data-game-fps="60"',
  'setCombatDisplayOption\\(b\\.dataset\\.gameDisplay','setArenaScreenShake\\(event\\.target\\.value\\)',"setArenaRuntimeOption\\('renderFps',b\\.dataset\\.gameFps\\)"])
  assert.match(runtime,new RegExp(hook),hook);
});
test('v0.79.1 every language of the combat rules copy has one text per word, so Ajustes never shows raw keys',()=>{
 const block=name=>{const a=html.indexOf('const '+name);const b=html.indexOf('});',a)+1;return vm.runInNewContext('('+html.slice(html.indexOf('{',a),b)+')');};
 const words=vm.runInNewContext(html.match(/const ARENA_COMBAT_RULE_WORDS=(\[[^\]]*\])/)[1]);
 const copy=block('ARENA_COMBAT_RULE_COPY');
 for(const key of ['modeHeal','modeHealFull','modeHealKeep','modeHealHelp'])assert.ok(words.includes(key),key);
 for(const [lang,texts] of Object.entries(copy)){
  assert.equal(texts.length,words.length,lang);
  assert.ok(texts.every(t=>typeof t==='string'&&t.trim()),lang);
 }
 assert.equal(copy.es[words.indexOf('modeHeal')],'Al cambiar de modo');
 const pause=block('ARENA_SETTINGS_STATE_COPY');
 for(const [lang,texts] of Object.entries(pause))assert.equal(texts.length,2,lang);
});
