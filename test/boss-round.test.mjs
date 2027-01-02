// v1.21 · Todos contra Prota: sides, the boss's life, its falls and who is named at the end.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readEngineSource} from './read-engine-source.mjs';
import '../engine/arena-core.js';

const source=await readEngineSource();
const fn=name=>{const m=source.match(new RegExp('        function '+name+'\\([\\s\\S]*?\\n        \\}'));assert.ok(m,name);return m[0];};
const line=name=>{const m=source.match(new RegExp('        function '+name+'\\(.*\\}\\n'));assert.ok(m,name);return m[0];};
const constant=source.match(/const ARENA_BOSS=Object\.freeze\(\{.*?\}\);/)[0];
const fighter=(id,extra={})=>({id,eliminated:false,fallDrop:0,side:null,isBoss:false,damageDealt:0,kills:0,hp:360,maxHp:360,radius:17.5,...extra});
function arena(fighters,extra={}){
 const ctx=vm.createContext({fighters,arenaCombatRules:{maxHp:360},arenaEngage:{bossPower:100},arenaSquads:{plan:null,hurt:false},gameState:'COMBAT',arenaSimulationTick:1000,
  activeMode:'smash',WORLD_W:960,WORLD_H:540,screenShake:0,spawnFloatingText(){},arenaBossText:()=>'',...extra});
 vm.runInContext(constant+line('arenaBossLife')+['canFighterAttack','arenaBossForce','reinforceArenaBossRound','catchArenaBoss','arenaBossRanking','clearArenaBossRound'].map(fn).join('\n'),ctx);
 return ctx;
}
const round=n=>[fighter('boss',{isBoss:true,side:'boss',bossRivals:n}),...Array.from({length:n},(_,i)=>fighter('v'+i,{side:'chat'}))];

test('the chat cannot hurt itself; it and the boss can',()=>{
 const [boss,a,b]=round(2),ctx=arena([boss,a,b]);
 assert.equal(ctx.canFighterAttack(a,b),false);assert.equal(ctx.canFighterAttack(a,boss),true);assert.equal(ctx.canFighterAttack(boss,b),true);
 assert.equal(ctx.canFighterAttack(fighter('x'),fighter('y')),true,'a normal round has no sides');
});
test('the boss has more life with more rivals and grows when one arrives mid-round',()=>{
 const list=round(8),ctx=arena(list),boss=list[0];
 let last=0;for(const n of [1,3,8,30,127]){const life=ctx.arenaBossLife(n);assert.ok(life>last);last=life;}
 boss.maxHp=ctx.arenaBossLife(8);boss.hp=boss.maxHp/2;const before=boss.maxHp,hp=boss.hp,late=fighter('late');list.push(late);
 ctx.reinforceArenaBossRound(late);
 assert.equal(late.side,'chat');assert.equal(boss.maxHp,ctx.arenaBossLife(9));assert.equal(boss.hp-hp,boss.maxHp-before);
 ctx.arenaEngage.bossPower=200;assert.ok(Math.abs(ctx.arenaBossLife(8)-before*2)<=1);
});
test('it hits hardest against a crowd and eases off as rivals fall',()=>{
 const list=round(8),ctx=arena(list),full=ctx.arenaBossForce();for(const f of list.slice(3))f.eliminated=true;
 assert.ok(ctx.arenaBossForce()<full);
});
test('a fall costs the boss life and credits whoever pushed it; with little left it is out',()=>{
 const list=round(4),ctx=arena(list),[boss,a]=list;
 Object.assign(boss,{hp:1000,maxHp:1000,fallDrop:90,vx:9,lastAttacker:a,lastHitTick:990});
 assert.equal(ctx.catchArenaBoss(boss),true);
 assert.equal(boss.hp,940);assert.equal(a.damageDealt,60);assert.equal(boss.fallDrop,0);assert.equal(boss.vx,0);assert.equal(boss.x,480);
 boss.hp=50;assert.equal(ctx.catchArenaBoss(boss),false);assert.equal(ctx.catchArenaBoss(a),false,'the chat falls as always');
});
test('the chat is ranked by damage, not by who lasted longer or got the last hit',()=>{
 const list=round(3),ctx=arena(list),[boss,a,b,c]=list;
 Object.assign(a,{damageDealt:100,kills:1});Object.assign(b,{damageDealt:900,eliminated:true});c.damageDealt=300;
 for(const f of list)f.platform={};
 const ranking=ctx.arenaBossRanking();assert.deepEqual(Array.from(ranking,f=>f.id),['v1','v2','v0']);
 const result=ArenaCore.result(list,ranking[0],{reason:'boss',eliminations:[b,boss],ranking});
 assert.deepEqual(result.podium.map(f=>f.id),['v1','v2','v0']);assert.equal(result.reason,'boss');
});
test('the next lobby is a normal round again',()=>{
 const list=round(2),ctx=arena(list);Object.assign(list[0],{maxHp:5000,hp:4000});ctx.clearArenaBossRound();
 assert.ok(list.every(f=>!f.isBoss&&f.side===null&&f.maxHp===360&&f.hp<=360));assert.equal(ctx.arenaBossRanking().length,0);
});
test('Jugar ahora never gets the boss round or the streak counter',()=>{
 const off=source.match(/ARENA_PLAY_GAME_ENGAGE_OFF=new Set\(\[(.*?)\]\)/)[1];
 assert.ok(off.includes("'giftStreak'")&&off.includes("'bossVote'"));
 assert.match(fn('prepareArenaBossRound'),/arenaPlayGameActive\(\)/);assert.match(fn('setArenaBossNext'),/if\(arenaPlayGameActive\(\)\)return false/);
});
test('all eight languages have every boss text',()=>{
 const copy=vm.runInNewContext('('+source.match(/const ARENA_BOSS_COPY=Object\.freeze\((\{[\s\S]*?\n        \})\);/)[1]+')');
 const keys=Object.keys(copy.es).sort().join();assert.equal(Object.keys(copy).length,8);
 for(const [lang,row] of Object.entries(copy)){assert.equal(Object.keys(row).sort().join(),keys,lang);assert.ok(Object.values(row).every(Boolean),lang);}
});
