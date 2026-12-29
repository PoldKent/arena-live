// v1.87 · Every lobby of the stream opens empty: the champion jumps in first and the bots join through the chat. Simulated; no LIVE connection.
import assert from 'node:assert/strict';
import {openTestApp} from './browser-test-env.mjs';
const app=await openTestApp(4197),errors=[];
try{
    const page=await app.browser.newPage({viewport:{width:1720,height:900}});page.on('pageerror',e=>errors.push(e.stack));
    await page.route('https://**',r=>r.abort());
    await page.addInitScript(()=>{
        window.arenaTestStart={phone:false,gamePace:1,autoChat:false,autoAudienceRate:1,socialBoost:1,fighters:12,language:'es'};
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
            const lobby=()=>{const first=[],at=[];for(let i=0;i<60*150&&gameState==='LOBBY';i++){updatePhysicsAndAI();while(first.length<fighters.length){first.push(fighters[first.length].name);at.push(+(i/60).toFixed(1));}}return {first,at};};
            currentWinner=arenaRoundResult=arenaLobbyChampion=null;openLobby(true);out.open=[fighters.length,arenaStands.queue.length];
            const a=lobby();out.at=a.at;out.start=fighters.length;out.state=gameState;out.mode=activeMode;
            const seen=new Set(fighters.map(f=>f.name));admitArenaViewer('@Publico','tiktok','kame',true);
            let t=0;out.joins=[];for(;t<60*600&&gameState==='COMBAT'&&!koSequenceActive;t++){updatePhysicsAndAI();for(const f of fighters)if(!seen.has(f.name)){seen.add(f.name);out.joins.push(Math.round(t/60));}if(t%600===0)await new Promise(r=>setTimeout(r,0));}
            out.seconds=Math.round(t/60);out.silent=[...seen].filter(n=>n!=='@Publico'&&!wrote.includes(n));
            const winner=pendingArenaResult?.winner||fighters.find(f=>!f.eliminated);triggerVictoryScreen(winner);openLobby(false);
            out.again=fighters.length;out.line=arenaStands.queue.map(e=>e.f.name).slice(0,2);out.winner=winner.name;
            const b=lobby();out.first=b.first[0];out.next=fighters.length;askArenaBotFighter=ask;return out;
        },[mode,rule]);
        console.log(mode,rule,JSON.stringify(r));
        assert.deepEqual(r.open,[0,0]);assert.equal(r.state,'COMBAT');assert.ok(r.start>=2);assert.deepEqual(r.silent,[]);
        assert.equal(r.again,0);assert.equal(r.line[0],r.winner);assert.equal(r.first,r.winner);assert.ok(r.next>=2);
        if(mode!=='rotate')assert.equal(r.mode,mode);
        console.log('PASS',mode,rule);
    }
    assert.deepEqual(errors,[]);
}finally{await app.close();}
