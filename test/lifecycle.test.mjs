import test from 'node:test';
import assert from 'node:assert/strict';
import '../engine/arena-core.js';
const c=globalThis.ArenaCore;
const fighter=(id,extra={})=>({id,name:'@'+id,platformKey:'tiktok',platform:{icon:'T',name:'TikTok'},archetypeKey:'kame',preferredArchetypeKey:'ninja',maxHp:180,hp:50,maxJumps:2,kills:1,damageDealt:100,likesReceived:2,joinsUsed:2,lifeSerial:1,...extra});
test('reentry clears attribution and every temporary power without erasing round scores',()=>{const f=fighter('a',{lastAttacker:{id:'old'},lastHitTick:20,critBoostTimer:300,berserkTimer:200,shieldHP:50,castingSkill:{},fallDrop:40,vz:3,edgeRecoveryPending:true});c.resetLife(f,{energy:65});for(const key of ['critBoostTimer','berserkTimer','shieldHP','fallDrop','vz'])assert.equal(f[key],0);assert.equal(f.lastAttacker,null);assert.equal(f.lastHitTick,null);assert.equal(f.castingSkill,null);assert.equal(f.edgeRecoveryPending,false);assert.equal(f.lifeSerial,2);assert.equal(f.energy,65);assert.equal(f.hp,180);assert.equal(f.kills,1);assert.equal(f.joinsUsed,2);});
test('round reset clears session counters and protection is optional',()=>{const f=fighter('a');c.resetLife(f,{round:true,protection:true});assert.equal(f.kills,0);assert.equal(f.damageDealt,0);assert.equal(f.likesReceived,0);assert.equal(f.joinsUsed,1);assert.equal(f.shieldHP,45);});
test('rematch identity retains the preferred class and Prota role',()=>assert.deepEqual(c.rosterEntry(fighter('a',{isStreamer:true,coopCount:2})),{name:'@a',platformKey:'tiktok',isStreamer:true,archetypeKey:'ninja',coopCount:2}));
test('one score and explicit tie breakers govern timed rounds',()=>{const a=fighter('a',{kills:2,damageDealt:1,eliminated:true}),b=fighter('b',{kills:1,damageDealt:250});assert.equal(c.score(a),501);assert.equal(c.score(b),500);assert.ok(c.compareScore(a,b)<0);assert.ok(c.compareScore({...a,eliminated:false},a)<0);});
test('result snapshots and podium stay immutable and unique across repeated lives',()=>{const a=fighter('a'),b=fighter('b'),d=fighter('c');const result=c.result([a,b,d],a,{eliminations:[a,b,b,d]});assert.deepEqual(result.podium.map(f=>f.id),['a','c','b']);a.kills=99;b.name='changed';assert.equal(result.winner.kills,1);assert.equal(result.podium[2].name,'@b');assert.ok(Object.isFrozen(result.winner));assert.ok(Object.isFrozen(result));});
test('v1.82 by time the most knockouts win, and the damage only breaks a tie',()=>{const a=fighter('a',{kills:3,damageDealt:10}),b=fighter('b',{kills:2,damageDealt:5000}),d=fighter('c',{kills:3,damageDealt:40});assert.ok(c.compareTimed(a,b)<0);assert.ok(c.compareTimed(d,a)<0);assert.deepEqual([...c.result([a,b,d],d,{reason:'timed'}).podium].map(f=>f.name),[d.name,a.name,b.name]);});
test('timed podium follows score instead of elimination order and supports a draw',()=>{const a=fighter('a',{kills:4,eliminated:true}),b=fighter('b',{kills:3}),d=fighter('c');assert.deepEqual(c.result([a,b,d],a,{reason:'timed',eliminations:[a]}).podium.map(f=>f.id),['a','b','c']);assert.equal(c.result([a,b],null).draw,true);});
test('independent generators replay combat regardless of visual calls',()=>{const a=c.createRandom(4521),b=c.createRandom(4521),v=c.createRandom(1);assert.equal(a.next(),b.next());for(let i=0;i<100;i++)v.next();assert.equal(a.next(),b.next());const state=a.state();assert.equal(a.state(),state);a.reset(4521);b.reset(4521);assert.equal(a.next(),b.next());});
test('runtime configuration rejects unknown values without accepting foreign keys',()=>{assert.deepEqual(c.normalizeRuntime({quality:'oops',renderFps:300,specialPolicy:'bad',pausePolicy:'bad',extra:true}),{quality:'high',renderFps:60,specialSource:'commands',specialPolicy:'fair',pausePolicy:'queue',warriorTargeting:'prey',shinobiTargeting:'prey',titanTargeting:'prey',lightningTargeting:'prey',spiritTargeting:'prey',bushidoTargeting:'prey',guardianTargeting:'prey',testAdaptClass:true,masterVolume:70,musicVolume:60,sfxVolume:60,hudOpacity:85});assert.equal(c.normalizeRuntime(null).renderFps,60);});
test('a bounded chat history overwrites oldest entries in order and supports paging/export',()=>{const h=c.createHistory(3);for(let i=0;i<5;i++)h.push(i);assert.equal(h.length,3);assert.equal(h.dropped,2);assert.deepEqual(h.slice(),[2,3,4]);assert.deepEqual(h.slice(1,3),[3,4]);assert.deepEqual(h.map(x=>x*2),[4,6,8]);});

test('128-fighter results preserve podium order without repeating reentered contenders',()=>{
 const fighters=Array.from({length:128},(_,i)=>fighter(String(i),{kills:i%4,damageDealt:i}));
 const champion=fighters[127];
 const eliminations=[...fighters,...fighters.slice(0,60),...fighters.slice(60)];
 const result=c.result(fighters,champion,{eliminations});
 assert.equal(result.standings.length,128);
 assert.equal(new Set(result.standings.map(f=>f.id)).size,128);
 assert.equal(result.podium[0].id,champion.id);
 assert.equal(result.podium[1].id,fighters[126].id);
});
