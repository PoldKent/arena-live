// v1.89 · One control panel for the stream: under the previews, compact in Modo OBS and in its own window. Simulated; no LIVE connection.
import assert from 'node:assert/strict';
import {openTestApp} from './browser-test-env.mjs';
const app=await openTestApp(4198),errors=[];
const check=async(name,fn)=>{await fn();console.log('PASS',name);};
try{
    const page=await app.browser.newPage({viewport:{width:1920,height:1080}});page.on('pageerror',e=>errors.push(e.stack));
    await page.route('https://**',r=>r.abort());
    await page.addInitScript(()=>{if(window.name!=='arenaControlPanel')window.arenaTestStart={phone:false,gamePace:1,autoChat:false,autoAudienceRate:1,socialBoost:1,fighters:12,language:'es'};});
    await page.goto(app.url,{waitUntil:'load'});await page.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized);
    await page.evaluate(()=>{soundEnabled=false;lobbyTimerPaused=true;});
    const deck=id=>page.locator(`#arenaControlDeck [data-control="${id}"]`),compact=id=>page.locator(`#arenaStreamControl [data-control="${id}"]`);
    const people=()=>page.evaluate(()=>fighters.length+arenaStands.queue.length);
    const adds=async(control,n)=>{const before=await people();await control.click();for(let i=0;i<60&&await people()<before+n;i++)await page.waitForTimeout(100);assert.ok(await people()>=before+n,`+${n}`);};
    const rects=()=>page.evaluate(()=>['viewport16x9','viewport9x16'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round);}));

    await check('The whole panel is visible with the chat and both previews, without scrolling',async()=>{
        for(const [width,height] of [[1920,1080],[1600,900],[1366,700]]){
            await page.setViewportSize({width,height});await page.waitForTimeout(250);
            const r=await page.evaluate(()=>{const box=n=>n.getBoundingClientRect(),d=document.getElementById('arenaControlDeck');
                return {chat:box(document.getElementById('arenaPanelChat')).height>200,scroll:d.scrollHeight<=d.clientHeight+1,
                    out:[...d.querySelectorAll('button,select,input')].filter(n=>{const b=box(n);return b.width&&(b.right>innerWidth+1||b.bottom>innerHeight+1);}).map(n=>n.dataset.control),
                    over:box(document.getElementById('viewport16x9')).bottom<=box(d).top+1};});
            assert.deepEqual(r,{chat:true,scroll:true,out:[],over:true},`${width}x${height}`);
        }
        await page.setViewportSize({width:1920,height:1080});await page.waitForTimeout(250);
    });
    await check('+1, +4 and +8 work with the bot chat switched off',async()=>{
        if(await deck('bot-chat').getAttribute('aria-checked')==='true')await deck('bot-chat').click();
        assert.equal(await page.evaluate(()=>autoChatEnabled),false);
        await adds(deck('join-1'),1);await adds(deck('join-4'),4);await adds(deck('join-8'),8);
        assert.equal(await page.evaluate(()=>autoChatEnabled),false);
    });
    await check('The panel drives the original values: mode, entry, pace, volumes, count and target',async()=>{
        await deck('stage-smash').click();await deck('rule-timed').click();await deck('pace-2').click();await deck('music').fill('35');
        assert.deepEqual(await page.evaluate(()=>[arenaFixed.choice,rejoinRuleMode,autoAudienceRate,arenaMusicVolume()]),['smash','timed',2,35]);
        await deck('stage-rotate').click();await deck('rule-free').click();
        const name=await deck('target').locator('option').nth(1).getAttribute('value');await deck('target').selectOption(name);
        assert.equal(await page.locator('#targetFighterSelect').inputValue(),name);
        await deck('fight').click();await page.waitForFunction(()=>gameState!=='LOBBY');assert.equal(await deck('fight').isDisabled(),true);
    });
    // In a duel the entry is closed for everyone, so the checks of +1 below use a fresh lobby.
    await page.evaluate(()=>{setArenaRandomSeed(5);arenaChosenFighters=12;openLobby(true);lobbyTimerPaused=true;});
    await check('In Modo OBS the same panel sits in the column, the captures do not move and pausing keeps it open',async()=>{
        await page.locator('#btnFullscreenDual').click();await page.waitForFunction(()=>document.fullscreenElement?.id==='broadcastStageSection');await page.waitForTimeout(400);
        const before=await rects();assert.equal(await page.evaluate(()=>arenaStreamTab()),'panel');
        assert.equal(await page.locator('#arenaPanelChat').isVisible(),true);
        assert.equal(await page.evaluate(()=>document.getElementById('chatForm').getBoundingClientRect().bottom<=innerHeight),true,'the box to write is on screen');
        await compact('pause').click();assert.equal(await page.evaluate(()=>isGamePaused),true);assert.equal(await compact('pause').isVisible(),true);
        await compact('pause').click();await adds(compact('join-1'),1);
        for(const tab of ['chat','tiktok','panel']){await page.locator(`#arenaStreamTabs [data-stream-tab="${tab}"]`).click();assert.equal(await page.evaluate(()=>arenaStreamTab()),tab);}
        assert.deepEqual(await rects(),before);
    });
    await check('The panel opens in its own window, leaves the chat in the column and returns when it closes',async()=>{
        const before=await rects(),[win]=await Promise.all([page.waitForEvent('popup'),page.locator('#arenaStreamWindowBtn').click()]);
        win.on('pageerror',e=>errors.push(e.stack));await win.locator('[data-control="fight"]').waitFor();
        // Some browsers leave full screen when a window opens: then «Modo OBS» again must find the chat and the same captures.
        if(process.env.ARENA_TEST_LEAVE_FULLSCREEN)await page.evaluate(()=>{returnArenaToObs=async()=>false;return document.exitFullscreen();});
        await page.waitForTimeout(1500);
        if(await page.evaluate(()=>document.fullscreenElement?.id!=='broadcastStageSection')){
            console.log('full screen was left; back with the button');
            await page.locator('#btnFullscreenDual').click();await page.waitForFunction(()=>document.fullscreenElement?.id==='broadcastStageSection'&&arenaWorkspace.mode==='stream');await page.waitForTimeout(500);
        }
        assert.equal(await page.evaluate(()=>arenaStreamTab()),'chat');assert.equal(await page.locator('#arenaPanelChat').isVisible(),true);
        await adds(win.locator('[data-control="join-1"]'),1);
        await win.locator('[data-control="pause"]').click();assert.equal(await page.evaluate(()=>isGamePaused),true);
        await win.locator('[data-control="pause"]').click();assert.equal(await page.evaluate(()=>isGamePaused),false);
        assert.equal(await win.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),true);
        assert.deepEqual(await rects(),before);
        await win.close();await page.waitForFunction(()=>!document.documentElement.classList.contains('arena-control-away'));
        assert.equal(await page.evaluate(()=>arenaWorkspace.mode==='stream'?arenaStreamTab():'panel'),'panel');
    });
    assert.deepEqual(errors,[]);
}finally{await app.close();}
