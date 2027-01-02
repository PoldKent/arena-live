import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {arenaLink} from './arena-link.mjs';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [engine,runtime,net,css,roster]=await Promise.all(['engine/arena-game.js','portable/mobile-runtime.js','portable/mobile-net.js','portable/mobile.css','portable/mobile-roster.js'].map(read));
const engineFn=name=>{const m=engine.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));assert.ok(m,name);return m[0];};
const runtimeFn=name=>{const m=runtime.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}\\n`));assert.ok(m,name);return m[0];};

test('v1.02 in Jugar a fallen fighter comes back only while the rule allows it',()=>{
    const ctx=vm.createContext({arenaLink,gameState:'COMBAT',rejoinRuleMode:'3_lives',MAX_OPPORTUNITIES:3,matchTimeSeconds:40,fighters:[],
        document:{documentElement:{classList:{contains:c=>c==='arena-mobile-game'||c==='arena-mobile-offline'}}}});
    vm.runInContext(engineFn('arenaPlayGameActive')+engineFn('arenaPlayCanReturn')+engineFn('arenaPlayReturning'),ctx);
    const can=f=>vm.runInContext('arenaPlayCanReturn(f)',Object.assign(ctx,{f}));
    assert.equal(can({joinsUsed:1}),true);
    assert.equal(can({joinsUsed:2}),true);
    assert.equal(can({joinsUsed:3}),false,'no lives left');
    assert.equal(can({joinsUsed:1,permanentlyOut:true}),false);
    ctx.rejoinRuleMode='timed';assert.equal(can({joinsUsed:9}),true,'timed: back while the clock runs');
    ctx.matchTimeSeconds=0;assert.equal(can({joinsUsed:1}),false,'timed: not after the clock');
    ctx.rejoinRuleMode='free';ctx.matchTimeSeconds=40;assert.equal(can({joinsUsed:1}),false,'Entrada libre stays one life in Jugar');
    ctx.rejoinRuleMode='3_lives';ctx.gameState='LOBBY';assert.equal(can({joinsUsed:1}),false);
    ctx.gameState='COMBAT';ctx.document={documentElement:{classList:{contains:()=>false}}};
    ctx.arenaIsStreamStage=()=>true;assert.equal(can({joinsUsed:1}),true,'v1.82: on the stream too, nobody with lives leaves the fight');
    assert.equal(can({joinsUsed:3}),false);assert.equal(can({joinsUsed:1,isBoss:true}),false);
    ctx.rejoinRuleMode='free';assert.equal(can({joinsUsed:1}),false,'free entry keeps its tap to come back');
    ctx.rejoinRuleMode='3_lives';ctx.arenaIsStreamStage=()=>false;assert.equal(can({joinsUsed:1}),false);
    ctx.fighters=[{eliminated:true,playReturnAt:120},{eliminated:true,playReturnAt:0},{eliminated:false,playReturnAt:0}];
    assert.equal(vm.runInContext('arenaPlayReturning()',ctx),1);
});

test('v1.02 the fight waits for whoever is coming back and runs the return each tick',()=>{
    assert.match(engine,/const over = arenaFightOver\(\);/);assert.match(engine,/inFight = fighters\.filter\(f => !f\.eliminated \|\| f\.playReturnAt\)/);
    assert.match(engine,/advanceArenaRoundClock\(\);\s*arenaPlayReturnsTick\(\);/);
    assert.match(engine,/victim\.playReturnAt = playBack \? arenaSimulationTick \+ ARENA_PLAY_RETURN_TICKS : 0;/);
    assert.match(engine,/aliveFighters\.length \+ arenaPlayReturning\(\)/);
});

test('v1.02 The menu of Jugar ahora offers lives or time rules',()=>{
    const ctx=vm.createContext({arenaLink});
    vm.runInContext("const ARENA_GAME_LIVES=[1,2,3,5],ARENA_GAME_TIMES=[[60,'1:00'],[90,'1:30'],[120,'2:00'],[180,'3:00']];"+runtimeFn('arenaGameRulesHTML'),ctx);
    const html=vm.runInContext('arenaGameRulesHTML()',ctx);
    assert.ok(html.includes('data-game-rule-mode="lives">Por vidas<')&&html.includes('data-game-rule-mode="time">Por tiempo<'));
    for(const n of [1,2,3,5])assert.ok(html.includes('data-game-lives="'+n+'"'));
    for(const v of [60,90,120,180])assert.ok(html.includes('data-game-time="'+v+'"'));
    assert.match(runtime,/const ARENA_PORTABLE_COUNTS=\[2,4,8,12,32,64,128\];/);
    assert.match(css,/\.arena-portable-chips\{display:grid;grid-template-columns:repeat\(7,/);
    for(const word of ['Reglas','Por vidas','Por tiempo','Vidas','Tiempo','Se aplica en la próxima pelea.'])
        assert.ok(runtime.includes('["'+word+'",'),word);
});

test('v1.02 choosing a rule uses the game rule setters and keeps lives and time on the phone',()=>{
    const calls=[];
    const ctx=vm.createContext({arenaLink,rejoinRuleMode:'free',MAX_OPPORTUNITIES:1,matchDurationSeconds:90,arenaPortableProfile:{count:12},
        setRejoinRuleMode:m=>{calls.push(['mode',m]);ctx.rejoinRuleMode=m;},
        setPlayerLives:v=>{calls.push(['lives',v]);if(ctx.rejoinRuleMode==='3_lives')ctx.MAX_OPPORTUNITIES=v;},
        setMatchDuration:v=>{calls.push(['time',v]);if(ctx.rejoinRuleMode==='timed')ctx.matchDurationSeconds=v;},
        arenaPortableRemember:()=>calls.push(['saved'])});
    vm.runInContext(runtimeFn('arenaGameSetRule').replace(/^function/,'var arenaGameSetRule=function'),ctx);
    vm.runInContext("arenaGameSetRule('lives',3)",ctx);
    assert.equal(ctx.rejoinRuleMode,'3_lives');assert.equal(ctx.MAX_OPPORTUNITIES,3);
    vm.runInContext("arenaGameSetRule('time',120)",ctx);
    assert.equal(ctx.rejoinRuleMode,'timed');assert.equal(ctx.matchDurationSeconds,120);
    assert.equal(ctx.arenaPortableProfile.ruleLives,3);assert.equal(ctx.arenaPortableProfile.ruleTime,120);
    calls.length=0;vm.runInContext("arenaGameSetRule('lives')",ctx);
    assert.deepEqual(calls.slice(0,2),[['mode','3_lives'],['lives',3]],'back to lives keeps the chosen lives');
});

test('v1.02 Pelear juntos lets the host pick 1v1, 4 or 8 and the same rules',()=>{
    assert.match(net,/sizes:\[2,4,8,9,12,16\]/);
    // v1.102: the room has the same panel as Jugar ahora, with its stage, seats, bots and rules.
    assert.match(net,/arenaRulesMount\(rules\)/);
    assert.match(roster,/room:\['seats','kind','amount','bots','powers','pace','finisher','more'\]/);
});

test('v1.118 Opciones is a table of three tabs, and the rules of a fight live only in Jugar ahora',async()=>{
    const options=await readFile(new URL('../portable/mobile-options.js',import.meta.url),'utf8');
    assert.deepEqual([...options.matchAll(/^        \w+:\{label:'(\w+)'/gm)].map(m=>m[1]),['Sonido','Controles','Pantalla']);
    assert.doesNotMatch(options,/setArenaCombatRule|resetArenaCombatRules|setGamePace|toggleAutoAttackLive|setAutoAudienceRate/);
    assert.match(roster,/rate:\{label:'Chat simulado'[^\n]*setAutoAudienceRate\(v\)/);
    assert.match(roster,/\['attack','rate','modeHeal','mates'\]/);
});
