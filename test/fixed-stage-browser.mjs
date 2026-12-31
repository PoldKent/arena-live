// v1.81 · «Modo de la partida»: one stage from start to champion. Simulated rounds; no LIVE connection.
import assert from 'node:assert/strict';
import {openTestApp,fullLobbyScript} from './browser-test-env.mjs';
const app=await openTestApp(4195),errors=[];
try{
    const page=await app.browser.newPage({viewport:{width:1720,height:900}});page.on('pageerror',e=>errors.push(e.stack));
    await page.route('https://**',r=>r.abort());
    await page.addInitScript(()=>{
        window.arenaTestStart={phone:false,gamePace:1,autoChat:false,autoAudienceRate:1,socialBoost:1,fighters:12,language:'es'};window.testIntervals=[];
        window.setInterval=(fn,ms)=>testIntervals.push({fn,ms});
        const timeout=window.setTimeout.bind(window),raf=window.requestAnimationFrame.bind(window);
        window.setTimeout=(fn,ms,...a)=>String(fn).includes('triggerVictoryScreen')?-1:timeout(fn,ms,...a);
        window.requestAnimationFrame=fn=>fn.name==='gameLoop'?0:raf(fn);
    });
    await page.addInitScript(fullLobbyScript);
    await page.goto(app.url,{waitUntil:'load'});await page.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized);
    await page.evaluate(()=>{
        soundEnabled=false;setRejoinRuleMode('free');setArenaRandomSeed(81);arenaChosenFighters=12; // v1.88 · no starting number any more: the checks keep the 12 they were written for
        window.alive=()=>fighters.filter(f=>!f.eliminated);
        window.names=()=>fighters.map(f=>f.name);
        window.line=()=>arenaStands.queue.filter(e=>!arenaFighterIsBot(e.f)).map(e=>e.f.name);
        window.steps=n=>{for(let i=0;i<n;i++){arenaEvent.clock=0;updatePhysicsAndAI();}}; // no random event (smaller ring, holes): these checks count places, not falls
        // Plays until there is a champion; returns the stages seen and the most fighters standing at once.
        window.play=async(max=60*400)=>{
            const modes=new Set();let peak=0,t=0;
            for(;t<max&&!koSequenceActive&&gameState==='COMBAT';t++){updatePhysicsAndAI();if(gameState==='COMBAT'){modes.add(activeMode);peak=Math.max(peak,alive().length);}if(t%600===0)await new Promise(r=>setTimeout(r,0));}
            if(koSequenceActive&&pendingArenaResult)triggerVictoryScreen(pendingArenaResult.winner);
            return {modes:[...modes],peak,seconds:Math.round(t/60),winner:currentWinner?.name||null,state:gameState};
        };
    });
    const check=async(name,fn)=>{await fn();console.log('PASS',name);};
    for(const [stage,room,start] of [['iso',24,12],['smash',8,8],['1v1',2,2]])await check(stage+': starts and ends in its stage, viewers wait for the winner in 1 vs 1 or by lives, the winner stays and the first in line come in',async()=>{
        const r=await page.evaluate(async stage=>{
            const out={};currentWinner=arenaRoundResult=arenaLobbyChampion=null;openLobby(true);setRejoinRuleMode(stage==='1v1'?'free':'3_lives');setPlayerLives(1);out.set=setArenaFixedStage(stage);out.lobby=fighters.length;fullLobby();steps(60*17);
            if(gameState==='LOBBY')startCombatFromLobby();out.start=fighters.length;out.first=activeMode;
            out.closed=[arenaRoundClosed()||arenaEntryLocked(),arenaEntriesOpen(),document.getElementById('hudTimerLabel16').textContent];
            const before=fighters.length,people=Array.from({length:30},(_,i)=>'@Fila'+String(i+1).padStart(2,'0'));
            for(const n of people)admitArenaViewer(n,'tiktok',null,true);admitArenaSupporter('@Regalo','tiktok');steps(300);
            out.entered=fighters.length-before;out.waiting=line().length;
            const fight=await play();out.fight=fight;openLobby(false);
            out.empty=names().length;fullLobby();out.after=names();steps(60*17);if(gameState==='LOBBY')startCombatFromLobby();out.second=names();out.rest=line();
            const second=new Set(out.second);out.order=people.filter(n=>second.has(n));out.mode2=activeMode;
            const again=await play();out.again=again;openLobby(false);fullLobby();out.end=[names(),line().slice(0,2),line().length];
            return out;
        },stage);
        console.log(JSON.stringify({start:r.start,fight:r.fight,again:r.again,rest:r.rest.length,lobby:r.lobby}));
        assert.equal(r.set,true);assert.equal(r.start,start,JSON.stringify(r));assert.equal(r.first,stage);
        assert.deepEqual(r.closed.slice(0,2),[true,false]);assert.match(r.closed[2],stage==='1v1'?/cerrada/i:/vida/i);
        assert.equal(r.entered,0);assert.equal(r.waiting,31);
        assert.deepEqual(r.fight.modes,[stage]);assert.equal(r.fight.state,'VICTORY',JSON.stringify(r.fight));
        assert.deepEqual([r.lobby,r.empty],[0,0]);assert.ok(r.after.length>=2&&r.after[0]===r.fight.winner,JSON.stringify(r.after));
        assert.equal(r.second.length,room,JSON.stringify(r.second));assert.equal(r.second[0],r.fight.winner);assert.equal(r.mode2,stage);
        assert.deepEqual(r.order,Array.from({length:room-1},(_,i)=>'@Fila'+String(i+1).padStart(2,'0')));
        assert.equal(r.rest.length,31-(room-1));assert.deepEqual(r.again.modes,[stage]);
        assert.equal(r.end[0][0],r.again.winner);
    });
    for(const [stage,room] of [['iso',24],['smash',8]])await check(stage+' with free entry: viewers come in mid-fight while there is a place, the fallen return, and it closes by minutes, not with two left',async()=>{
        const r=await page.evaluate(async([stage,room])=>{
            const out={},enter=n=>admitArenaViewer(n,'tiktok',null,true),safe=()=>{autoAttackEnabled=false;for(const f of fighters)f.immunityTimer=1e6;};
            setRejoinRuleMode('free');setArenaShowType('off');setArenaFixedStage(stage);currentWinner=arenaRoundResult=arenaLobbyChampion=null;openLobby(true);while(fighters.length<4)joinArenaBot(),steps(100);
            fighters.length=4;clearArenaStands();startCombatFromLobby();fighters=fighters.slice(0,4);clearArenaStands();safe();
            out.open=[arenaEntriesOpen(),arenaEntryLocked(),document.getElementById('hudTimerLabel16').textContent];
            for(let i=0;i<30;i++)enter('@V'+i);let peak=0;for(let i=0;i<4000;i++){safe();steps(1);peak=Math.max(peak,alive().length);}
            out.full=[peak,line().length+fighters.filter(f=>/^@V\d/.test(f.name)).length,line().length>0,activeMode];out.hostFull=arenaEntryLocked(true);
            const viewer=()=>alive().find(x=>x.name.startsWith('@V')),f=viewer();handleFighterKO(f,null);out.down=f.eliminated;steps(400);out.next=[alive().length,fighters.length>room];
            enter(f.name);out.again=!!arenaStandsSeat(f);
            // The minutes are up: nobody else, and the line stays for the next round.
            arenaCalm.seconds=arenaCalmHoldSeconds();handleFighterKO(viewer(),null);const n=alive().length;steps(400);out.late=[alive().length===n,arenaEntriesOpen(),arenaEntriesClosed(),line().length>0];
            // Two left: whoever waits comes in, or else a bot, and the round goes on until the minutes are up.
            const two=bots=>{openLobby(true);fullLobby();startCombatFromLobby();fighters=fighters.slice(0,3);clearArenaStands();safe();if(bots)enter('@Salva');handleFighterKO(fighters[0],null);return [alive().length,arenaEntryLocked()];};
            out.saved=two(true);autoChatEnabled=true;out.shut=two(false);enter('@Tarde');steps(300);out.after=[alive().length,line().length];autoChatEnabled=false;out.alone=two(false);
            // Whoever falls with a place free returns with a tap.
            openLobby(true);fullLobby();startCombatFromLobby();fighters=fighters.slice(0,5);enter('@Vuelve');steps(300);safe();const back=fighters.find(x=>x.name==='@Vuelve');out.came=!!back;handleFighterKO(back,null);ArenaLive.joinOnTap({username:'@Vuelve'});steps(300);out.back=!back.eliminated;
            joinAsStreamer();out.host=fighters.some(x=>x.isStreamer&&!x.eliminated);
            out.minutes=[!document.querySelector('.arena-show-minutes').hidden];autoAttackEnabled=true;setArenaFixedStage('1v1');out.minutes.push(!document.querySelector('.arena-show-minutes').hidden);setArenaFixedStage(stage);
            return out;
        },[stage,room]);
        const why=JSON.stringify(r);
        assert.deepEqual(r.open.slice(0,2),[true,false],why);assert.match(r.open[2],/libre/i);assert.deepEqual(r.full,[room,30,true,stage],why);assert.equal(r.hostFull,true);
        assert.equal(r.down,true);assert.deepEqual(r.next,[room,true],why);assert.equal(r.again,true);assert.deepEqual(r.late,[true,false,true,true],why);
        assert.deepEqual(r.saved,[3,false],why);assert.deepEqual(r.shut,[2,false],why);assert.deepEqual(r.alone,[2,true],why); // v1.88 · without the simulated chat no bot comes, and two left close it
        assert.ok(r.after[0]>=3&&r.after[1]===0,why); // v1.87 · a bot comes in too, so it goes on
        assert.ok(r.came&&r.back&&r.host,why);assert.deepEqual(r.minutes,[true,false],why);
    });
    await check('the Host has a place in the lobby, and choosing Rotar goes back to the three stages',async()=>{
        const r=await page.evaluate(()=>{
            const out={};setArenaFixedStage('1v1');openLobby(true);fullLobby();joinAsStreamer();out.host=[fighters.length,fighters.some(f=>f.isStreamer)];
            startCombatFromLobby();out.fight=[fighters.length,activeMode];
            setArenaFixedStage('rotate');out.still=arenaFixedMode();out.box=document.querySelector('[name=arenaFixedStage]:checked').value;
            triggerVictoryScreen(alive()[0]);openLobby(false);fullLobby();out.next=arenaFixedMode();while(fighters.length<12)addOrBoostFighter('@N'+fighters.length);startCombatFromLobby();out.big=activeMode;
            for(const f of alive().slice(5))handleFighterKO(f,fighters[0]);out.small=activeMode;return out;
        });
        assert.deepEqual(r,{host:[2,true],fight:[2,'1v1'],still:'1v1',box:'rotate',next:'',big:'iso',small:'smash'});
    });
    await check('changing it in the lobby seats the rest; it is kept after closing; the bot rotation rests',async()=>{
        const r=await page.evaluate(()=>{
            const out={};openLobby(true);applyPlayerCountPreset(12);setArenaFixedStage('smash');out.smash=[fighters.length,arenaStands.queue.length];setArenaFixedStage('1v1');out.duel=[fighters.length,arenaStands.queue.length>=10];
            out.saved=JSON.parse(localStorage.getItem(ARENA_MATCH_KEY)).stage;out.rotation=[arenaShowActive(),arenaCalmActive(),document.querySelector('[name=arenaShowType]').disabled];
            applyArenaPreset('factory');out.preset=arenaFixed.choice;setArenaFixedStage('1v1');return out;
        });
        assert.deepEqual(r,{smash:[8,4],duel:[2,true],saved:'1v1',rotation:[false,false,true],preset:'rotate'});
        await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized);
        assert.deepEqual(await page.evaluate(()=>[arenaFixed.choice,arenaFixedMode(),fighters.length]),['1v1','1v1',0]);
    });
    await check('the «Modo» button fits in the bar and chooses the stage without covering the captures of Modo OBS',async()=>{
        const p=await app.browser.newPage({viewport:{width:1366,height:768}});p.on('pageerror',e=>errors.push(e.stack));
        await p.addInitScript(()=>{window.arenaTestStart={phone:false,fighters:12,language:'es'};});
        await p.goto(app.url,{waitUntil:'load'});await p.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized);
        await p.locator('#arenaControlDeck [data-control="stage-smash"]').click();assert.equal(await p.evaluate(()=>arenaFixed.choice),'smash');
        await p.locator('#btnFullscreenDual').click();await p.waitForFunction(()=>arenaWorkspace.mode==='stream');await p.mouse.move(600,20);
        await p.locator('#arenaQuickStage').click();await p.locator('[data-quick-stage="1v1"]').click();
        await p.waitForFunction(()=>!!document.querySelector('#arenaDualTestsToggle>.al')); // the bar repaints its icons a moment after changing mode
        assert.deepEqual(await p.evaluate(()=>{const bar=document.getElementById('arenaHeaderActions'),row=document.getElementById('arenaDesktopQuickPanel').getBoundingClientRect();
            return [arenaFixed.choice,bar.scrollWidth<=bar.clientWidth,['viewport16x9','viewport9x16'].every(id=>row.bottom<=document.getElementById(id).getBoundingClientRect().top)];}),['1v1',true,true]);await p.close();
    });
    await check('128 people: two fight, everyone else keeps the place',async()=>{
        const r=await page.evaluate(()=>{soundEnabled=false;openLobby(true);for(let i=0;i<140;i++)admitArenaViewer('@P'+i,'tiktok',null,true);const all=fighters.length+arenaStandsNew().length;startCombatFromLobby();for(let i=0;i<120;i++)updatePhysicsAndAI();return [all,fighters.length];});
        assert.deepEqual(r,[128,2]);
    });
    assert.deepEqual(errors,[]);
}finally{await app.close();}
