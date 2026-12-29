// v1.86 · The ultra in the Arena and Smash: a minute in all with the bar full, without spending it or falling.
import assert from 'node:assert/strict';
import {openTestApp,fullLobbyScript} from './browser-test-env.mjs';
const app=await openTestApp(4196),errors=[];
try{
    const page=await app.browser.newPage({viewport:{width:1720,height:900}});page.on('pageerror',e=>errors.push(e.stack));
    await page.route('https://**',r=>r.abort());
    await page.addInitScript(()=>{
        window.arenaTestStart={phone:false,gamePace:1,autoChat:false,autoAudienceRate:1,socialBoost:1,fighters:12,language:'es'};window.setInterval=()=>0;
        const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>fn.name==='gameLoop'?0:raf(fn);
    });
    await page.addInitScript(fullLobbyScript);
    await page.goto(app.url,{waitUntil:'load'});await page.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized);
    await page.evaluate(()=>{
        tickArenaFixedBots=()=>{}; // v1.87 · only the people of each check, without the bots that come in mid-fight
        soundEnabled=false;setArenaRandomSeed(2);setRejoinRuleMode('free');setArenaShowType('off');
        window.power=f=>queueFighterSkillWindup(f,CLASS_COMMANDS[f.archetypeKey].powers[0]);
        window.calm=n=>{for(let i=0;i<n;i++){autoAttackEnabled=false;for(const f of fighters)f.immunityTimer=1e6;updatePhysicsAndAI();}};
        window.begin=(stage,people)=>{currentWinner=arenaRoundResult=arenaLobbyChampion=null;setArenaFixedStage(stage);openLobby(true);fighters=[];clearArenaStands();for(const n of people)addOrBoostFighter(n,'tiktok');startCombatFromLobby();return fighters.filter(f=>people.includes(f.name));};
    });
    const check=async(name,fn)=>{await fn();console.log('PASS',name);};
    for(const stage of ['iso','smash'])await check(stage+': the minute adds up only with the bar full, and P then releases one ultra',async()=>{
        const r=await page.evaluate(stage=>{
            const out={},[a,b]=begin(stage,['@Ana','@Beto','@Caro','@Dani']);a.energy=100;
            calm(3000);out.early=[arenaUltraReady(a),a.ultraHold];a.energy=50;const at=a.ultraHold;calm(5);out.paused=a.ultraHold===at;
            a.energy=100;calm(620);out.ready=[arenaUltraReady(a),!!a.superReadyShown,activeMode];
            out.cast=power(a);out.big=arenaIsUltraCast(a);out.spent=[a.energy<5,a.ultraHold];out.freeze=arenaSuperFreeze>0;
            b.energy=100;b.ultraHold=ARENA_MOVES.ultraHold;out.second=[power(b),b.energy,b.ultraHold===ARENA_MOVES.ultraHold];
            for(let i=0;i<4;i++)renderBothScreensSimultaneously();
            calm(320);out.done=!a.castingSkill&&arenaSuperFreeze===0;ArenaCore.resetLife(b,{energy:100});b.x=a.x;b.y=a.y;b.fallDrop=0;b.ultraHold=ARENA_MOVES.ultraHold;b.aiSpecialCooldown=0;out.later=power(b);calm(400);return out;
        },stage);
        assert.deepEqual(r.early.map((v,i)=>i?v>2900&&v<=3000:v),[false,true],JSON.stringify(r));
        assert.deepEqual([r.paused,r.ready,r.cast,r.big,r.spent,r.freeze,r.second,r.done,r.later],[true,[true,true,stage],true,true,[true,0],true,[false,100,true],true,true],JSON.stringify(r));
    });
    await check('a super or a fall starts the count again; whoever did not fall keeps it for the next round; 1 vs 1 is as always',async()=>{
        const r=await page.evaluate(()=>{
            const out={},[a,b,c]=begin('smash',['@Ana','@Beto','@Caro','@Dani']);a.energy=b.energy=c.energy=100;a.ultraHold=b.ultraHold=c.ultraHold=2000;
            a.aiSpecialCooldown=0;out.super=[power(a),arenaIsUltraCast(a),a.ultraHold];handleFighterKO(b,c);out.fall=b.ultraHold;
            triggerVictoryScreen(c);openLobby(false);fullLobby();const champion=fighters.find(f=>f.name==='@Caro');out.kept=champion.ultraHold>=2000&&champion.energy<100;
            const [x]=begin('1v1',['@Ana','@Beto']);x.energy=100;x.aiSpecialCooldown=0;out.duel=[power(x),arenaIsUltraCast(x)];arenaSuperFreeze=0;return out;
        });
        assert.deepEqual(r,{super:[true,false,0],fall:0,kept:true,duel:[true,true]});
    });
    await check('bots on the LIVE do not count; the ultra goes for the nearest rival in front, never for a teammate',async()=>{
        const r=await page.evaluate(()=>{
            begin('smash',['@Ana','@Beto','@Caro']);const [a,b,c]=fighters,bot=addOrBoostFighter('@ArenaBot','tiktok',false,'ninja',true)||fighters.at(-1);const out={bot:arenaUltraEarns(fighters.find(arenaFighterIsBot)||{eliminated:true}),person:arenaUltraEarns(a)};
            fighters=[a,b,c];a.x=300;b.x=250;c.x=420;a.y=b.y=c.y;a.facing=1;out.front=arenaUltraRival(a)===c;a.facing=-1;out.back=arenaUltraRival(a)===b;
            out.words=Object.values(ARENA_INVITE_COPY).every(x=>x.hold.includes('60')&&x.hold.includes('ULTRA'));return out;
        });
        assert.deepEqual(r,{bot:false,person:true,front:true,back:true,words:true});
    });
    assert.deepEqual(errors,[]);
}finally{await app.close();}
