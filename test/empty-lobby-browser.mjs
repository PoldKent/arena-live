// v1.87 · Every lobby of the stream opens empty: the champion jumps in first and the bots join through the chat. Simulated; no LIVE connection.
import assert from 'node:assert/strict';
import {openTestApp} from './browser-test-env.mjs';
const app=await openTestApp(4197),errors=[];
try{
    const page=await app.browser.newPage({viewport:{width:1720,height:900}});page.on('pageerror',e=>errors.push(e.stack));
    await page.route('https://**',r=>r.abort());
    await page.addInitScript(()=>{
        window.arenaTestStart={phone:false,gamePace:1,autoChat:true,autoAudienceRate:1,socialBoost:1,fighters:12,language:'es'};
        window.setInterval=()=>0;const timeout=window.setTimeout.bind(window),raf=window.requestAnimationFrame.bind(window);
        window.setTimeout=(fn,ms,...a)=>String(fn).includes('triggerVictoryScreen')?-1:timeout(fn,ms,...a);
        window.requestAnimationFrame=fn=>fn.name==='gameLoop'?0:raf(fn);
    });
    await page.goto(app.url,{waitUntil:'load'});await page.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized);
    for(const mode of ['rotate','iso','smash','1v1'])for(const rule of ['free','3_lives','timed']){
        const r=await page.evaluate(async([mode,rule])=>{
            soundEnabled=false;setArenaRandomSeed(7);setRejoinRuleMode(rule);setPlayerLives(1);setMatchDuration?.(60);setArenaFixedStage(mode);
            const out={},wrote=[],append=appendChatMessage,ask=askArenaBotFighter,alive=()=>fighters.filter(f=>!f.eliminated).length;
            askArenaBotFighter=f=>{const said=ask(f);if(said)wrote.push(f.name);return said;};
            const lobby=()=>{const first=[],at=[];for(let i=0;i<60*100&&gameState==='LOBBY';i++){updatePhysicsAndAI();while(first.length<fighters.length){first.push(fighters[first.length].name);at.push(+(i/60).toFixed(1));}}return {first,at};};
            currentWinner=arenaRoundResult=arenaLobbyChampion=null;openLobby(true);out.open=[fighters.length,arenaStands.queue.length];
            const a=lobby();out.at=a.at;out.start=fighters.length;out.state=gameState;out.mode=activeMode;
            const seen=new Set(fighters.map(f=>f.name));admitArenaViewer('@Publico','tiktok','kame',true);
            let t=0;out.joins=[];for(;t<60*600&&gameState==='COMBAT'&&!koSequenceActive;t++){updatePhysicsAndAI();for(const f of fighters)if(!seen.has(f.name)){seen.add(f.name);out.joins.push(Math.round(t/60));}if(t%600===0)await new Promise(r=>setTimeout(r,0));}
            out.seconds=Math.round(t/60);out.silent=[...seen].filter(n=>n!=='@Publico'&&!wrote.includes(n));
            const pending=pendingArenaResult,winner=pendingArenaResult?.winner||fighters.find(f=>!f.eliminated);triggerVictoryScreen(pending&&!pending.winner?null:winner);openLobby(false);
            out.draw=!!pending&&!pending.winner;out.again=fighters.length;out.line=arenaStands.queue.map(e=>e.f.name).slice(0,2);out.winner=winner?.name||null; // v1.107 · the last two may fall together: a draw with nobody standing
            const b=lobby();out.first=b.first[0];out.next=fighters.length;askArenaBotFighter=ask;return out;
        },[mode,rule]);
        console.log(mode,rule,JSON.stringify(r));
        assert.deepEqual(r.open,[0,0]);assert.equal(r.state,'COMBAT');assert.ok(r.start>=2);assert.deepEqual(r.silent,[]);
        assert.equal(r.again,0);if(!r.draw){assert.equal(r.line[0],r.winner);assert.equal(r.first,r.winner);}assert.ok(r.next>=2);
        if(mode!=='rotate')assert.equal(r.mode,mode);
        console.log('PASS',mode,rule);
    }
    // v1.88 · The countdown starts the fight; who did well stays; without the simulated chat only «+1» brings a bot.
    const v=await page.evaluate(()=>{
        const out={},sec=n=>{for(let i=0;i<60*n;i++)updatePhysicsAndAI();};
        setArenaFixedStage('rotate');setRejoinRuleMode('free');currentWinner=arenaRoundResult=arenaLobbyChampion=null;
        out.seconds=arenaEngage.lobbySeconds;openLobby(true);sec(60);out.waits=[gameState,fighters.length>=2,lobbyCountdown];
        out.clock=document.getElementById('hudTimer16').textContent;sec(32);out.starts=gameState;
        // Bots that stay, that try again and that leave.
        openLobby(true);for(let i=0;i<4;i++)joinArenaBot();for(const s of [...arenaStands.queue])callArenaStands(s);
        const [a,b]=fighters;a.kills=2;b.kills=0;openLobby(false);out.back=[arenaLobbyBots.back.includes(a.name),arenaLobbyBots.back.includes(b.name),fighters.length];
        sec(80);const again=fighters.find(f=>f.name===b.name);out.returned=[fighters.some(f=>f.name===a.name),!!again];
        for(const f of fighters)f.kills=f===again?0:1;openLobby(false);out.gone=[arenaLobbyBots.gone.has(b.name),arenaLobbyBots.back.includes(b.name)];
        // Simulated chat off.
        toggleAutoChat(false);
        for(const stage of ['rotate','iso','smash','1v1'])for(const type of ['full','calm']){setArenaShowType(type);setArenaFixedStage(stage);currentWinner=arenaRoundResult=arenaLobbyChampion=null;openLobby(true);sec(95);(out.off??=[]).push(gameState,fighters.length+arenaStands.queue.length);}
        out.again=lobbyCountdown>0;setArenaShowType('full');setArenaFixedStage('rotate');openLobby(true);triggerQuickJoin();triggerQuickJoin();sec(20);out.plus=fighters.length;
        // The same with a fight already going on, in one stage and rotating.
        out.fight=[];for(const stage of ['rotate','iso']){setArenaFixedStage(stage);openLobby(true);for(let i=0;i<4;i++)joinArenaBot();startCombatFromLobby();const n=fighters.length+arenaStands.queue.length;sec(30);out.fight.push(fighters.length+arenaStands.queue.length-n);}
        toggleAutoChat(true);
        // Same knockouts by time: nobody wins.
        const tie=(x,y)=>{setArenaFixedStage('rotate');setRejoinRuleMode('timed');openLobby(true);for(let i=0;i<3;i++)joinArenaBot();for(const s of [...arenaStands.queue])callArenaStands(s);startCombatFromLobby();
            fighters.forEach((f,i)=>{f.kills=[x,y,0][i];f.damageDealt=[900,10,0][i];});matchTimeSeconds=1;let win='none';const end=triggerFinalKOSequence;triggerFinalKOSequence=w=>{win=w?w.kills:null;};tickArenaRoundSecond();triggerFinalKOSequence=end;return win;};
        out.tie=[tie(3,3),tie(3,2)];setRejoinRuleMode('free');return out;
    });
    console.log(JSON.stringify(v));
    assert.equal(v.seconds,90);assert.deepEqual(v.waits,['LOBBY',true,30]);assert.equal(v.clock,'00:30');assert.equal(v.starts,'COMBAT');
    assert.deepEqual(v.back,[true,true,0]);assert.deepEqual(v.returned,[true,true]);assert.deepEqual(v.gone,[true,false]);
    assert.deepEqual(v.off,Array(8).fill(['LOBBY',0]).flat());assert.equal(v.again,true);assert.equal(v.plus,2);assert.deepEqual(v.fight,[0,0]);
    assert.deepEqual(v.tie,[null,3]);console.log('PASS countdown, bots that stay, chat off and draw by time');
    assert.deepEqual(errors,[]);
}finally{await app.close();}
