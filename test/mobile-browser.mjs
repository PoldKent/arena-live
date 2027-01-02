// Real file:// navigation, offline, with phone-sized touch contexts.
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {buildMobile} from '../tools/build-mobile.mjs';
import {classicStartScript,fullLobbyScript} from './browser-test-env.mjs';

const options={headless:true,args:['--disable-gpu']};
if(process.env.ARENA_BROWSER_EXECUTABLE)options.executablePath=process.env.ARENA_BROWSER_EXECUTABLE;
if(process.env.ARENA_BROWSER_LIBRARY_PATH)options.env={...process.env,LD_LIBRARY_PATH:process.env.ARENA_BROWSER_LIBRARY_PATH};
const temporary=await mkdtemp(join(tmpdir(),'arena-mobile-browser-'));
const output=process.env.ARENA_MOBILE_REPORT_DIR||null;
if(output)await mkdir(output,{recursive:true});
const build=await buildMobile(join(temporary,'Arena-Live-movil.html'));
const browser=await chromium.launch(options);
const checks=[],errors=[],network=[],samples=[];
const check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS',name);};
try{
    const context=await browser.newContext({viewport:{width:390,height:844},screen:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,offline:true});
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.stack));page.on('request',r=>{if(/^https?:|^wss?:/.test(r.url()))network.push(r.url());});
    await page.addInitScript(classicStartScript);await page.addInitScript(fullLobbyScript);
    // v1.87 · As a spectator the arena starts empty: the checks about something else bring the bots at once and start the fight.
    await page.addInitScript(()=>{window.startWatching=count=>{const ok=ArenaPortable.start({count,join:false});applyPlayerCountPreset(count);startCombatFromLobby();return ok;};});
    await page.addInitScript(()=>{
        const raf=requestAnimationFrame.bind(window);
        window.requestAnimationFrame=cb=>cb.name==='gameLoop'?0:raf(cb);
    });
    await page.goto(pathToFileURL(build.path).href,{waitUntil:'load'});
    await check('v0.58 phone opens as a game: title screen, no streamer tools until Options turns them on',async()=>{
        await page.waitForSelector('#arenaGameTitle:not([hidden])');
        assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('arena-mobile-game')),true);
        assert.equal(await page.evaluate(()=>ArenaPortable.getProfile().streamerTools),false);
        for(const id of ['arenaGamePlay','arenaGameFighters','arenaGameOptionsBtn'])assert.equal(await page.locator('#'+id).isVisible(),true,id);
        assert.match(await page.locator('#arenaGamePlay').textContent(),/JUGAR AHORA/);
        assert.equal(await page.locator('#arenaGameStream').count(),0,'Jugar ahora never offers streaming');
        for(const id of ['arenaMobileModeShortcut','arenaMobileTestsShortcut','arenaMobileMatchShortcut','arenaMobileProtaShortcut','arenaMobileMoreBtn'])assert.equal(await page.locator('#'+id).isVisible(),false,id);
        assert.equal(await page.evaluate(()=>{const c=document.getElementById('arenaGameTitleArt');return c.width>100&&c.height>100;}),true);
        const title=await page.evaluate(()=>{
            const original=ArenaRender,drawn=[];window.ArenaRender={...original,drawPixelFighter(ctx,o){if(ctx.canvas.id==='arenaGameTitleArt')drawn.push({r:o.r,pixel:o.r*3/original.PIXEL_FIGHTER.artHeight*ctx.getTransform().a});return original.drawPixelFighter(ctx,o);}};
            try{arenaGameDrawTitle();}finally{window.ArenaRender=original;}return drawn;
        });
        assert.equal(title.length,3);assert.equal(new Set(title.map(f=>f.r)).size,1,'v1.48: the title fighters share one scale');
        assert.ok(Math.abs(title[0].pixel-Math.round(title[0].pixel))<1e-6&&title[0].pixel>=1,'their pixels are whole screen pixels');
        const firstClass=await page.evaluate(()=>ArenaPortable.getProfile().classKey);
        await page.locator('#arenaGameFighters').tap();
        assert.equal(await page.locator('#arenaGameRoster').isVisible(),true);
        assert.equal(await page.locator('#arenaGameRoster [data-game-class]').count(),7);
        assert.equal(await page.locator('#arenaGameRoster [data-roster-pick]').count(),28);
        await page.locator('[data-roster-pick="ninja:0"]').tap();
        assert.equal(await page.evaluate(()=>ArenaPortable.getProfile().classKey),'ninja');
        assert.equal(await page.locator('[data-roster-pick="ninja:0"]').getAttribute('aria-pressed'),'true');
        await page.locator('[data-roster-pick="'+firstClass+':0"]').tap();
        await page.locator('#arenaGameRosterClose').tap();
        assert.equal(await page.locator('#arenaGameRoster').isVisible(),false);
        assert.equal(await page.locator('#arenaGameTitle').isVisible(),true);
        await page.locator('#arenaGamePlay').tap();
        assert.equal(await page.locator('#arenaGameTitle').isVisible(),false);
        // v1.65: Jugar ahora chooses the fighter and the rules in one screen; «Más reglas» leads to Nueva partida.
        assert.equal(await page.locator('#arenaRosterStart').isVisible(),true);await page.locator('#arenaRosterRules [data-rule-more]').tap();await page.locator('#arenaRosterMore').tap();
        assert.equal(await page.locator('#arenaPortableSetup').isVisible(),true);
        assert.equal(await page.locator('#arenaPortableNotice').isVisible(),false);
        // v0.71: Nueva partida is the way into Modo espectador, so the choice shows in the game too.
        assert.equal(await page.locator('#arenaPortableModeOptions').isVisible(),true);
        assert.equal(await page.locator('input[name="arenaPortableMode"][value="player"]').isChecked(),true);
        assert.match(await page.locator('[data-portable-count="12"]').innerText(),/Arena/);
        // v1.65: Nueva partida shows your fighter and one button to the select screen.
        await page.locator('#arenaPortableFighter').tap();await page.locator('[data-roster-pick="'+firstClass+':2"]').tap();
        assert.equal(await page.evaluate(()=>ArenaPortable.getProfile().skin),2);
        await page.locator('[data-roster-pick="'+firstClass+':0"]').tap();
        // A second tap on the fighter you have opens the classic look and its 4 outfits.
        assert.equal(await page.locator('#arenaRosterSkins').isVisible(),false);await page.locator('[data-roster-pick="'+firstClass+':0"]').tap();
        assert.equal(await page.locator('[data-roster-look]').count(),5);
        assert.equal(await page.locator('[data-roster-look="0"] b').innerText(),'Clásico');
        await page.locator('[data-roster-look="3"]').tap();
        assert.equal(await page.evaluate(()=>ArenaPortable.getProfile().look),3);
        await page.locator('[data-roster-look="0"]').tap();await page.locator('#arenaGameRosterClose').tap();
        // Before the first match, closing the setup goes back to the title.
        await page.locator('#arenaPortableClose').tap();
        assert.equal(await page.locator('#arenaGameTitle').isVisible(),true);
        await page.locator('#arenaGameOptionsBtn').tap();
        assert.equal(await page.locator('#arenaGameOptions').isVisible(),true);
        // v0.71: Options no longer has a second Modo espectador switch.
        assert.equal(await page.locator('#arenaGameStreamer').count(),0);
        assert.match(await page.locator('#arenaGameOptions').textContent(),/Chat simulado/);
        // v1.50: the downloaded file has no cabin next to it, so it offers no Modo PC.
        assert.equal(await page.evaluate(()=>document.getElementById('arenaGamePcRow').hidden),true);
        await page.evaluate(()=>ArenaPortable.setStreamerTools(true));
        assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('arena-mobile-game')),false);
        assert.equal(await page.evaluate(()=>ArenaPortable.getProfile().streamerTools),true);
        assert.equal(await page.locator('#arenaGameOptions').isVisible(),false);
        assert.equal(await page.locator('#arenaGameTitle').isVisible(),false);
        // The setup is still open, so the streamer choices show there again (the toolbar is covered until a match starts).
        assert.equal(await page.locator('#arenaPortableModeOptions').isVisible(),true);
    });
    await check('opens a single downloaded HTML offline with a touch-friendly quick setup',async()=>{
        await assert.doesNotReject(()=>page.waitForSelector('#arenaPortableSetup:not([hidden])'));
        assert.equal(await page.locator('#arenaPortableCount').inputValue(),'12');
        assert.equal(await page.locator('#arenaPortableResolution').inputValue(),'720');
        assert.equal(await page.locator('#arenaPortableFps').inputValue(),'60');
        assert.equal(await page.evaluate(()=>ArenaLive.getState().paused),true);
        assert.equal(await page.locator('#arenaPortableTitle').textContent(),'Nueva partida');
        assert.equal(await page.locator('#arenaPortableNotice').isVisible(),true);
        assert.match(await page.locator('#arenaPortableNotice').innerText(),/streaming.*chat.*comandos/s);
        assert.equal(await page.locator('#arenaPortableDontShow').isChecked(),false);
        assert.equal(await page.locator('input[name="arenaPortableMode"]').count(),2);
        assert.equal(await page.locator('input[name="arenaPortableMode"][value="player"]').isChecked(),true);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        if(output)await page.screenshot({path:join(output,'mobile-start.png')});
    });
    await page.locator('#arenaPortableDontShow').check();
    await page.locator('#arenaPortableFighter').tap();await page.locator('[data-roster-pick="ninja:0"]').tap();await page.locator('#arenaGameRosterClose').tap();
    assert.equal(await page.locator('#arenaPortableClass').inputValue(),'ninja','the select screen drives the native select');
    assert.match(await page.locator('#arenaPortableFighter').innerText(),/Rin/);
    assert.equal(await page.locator('[data-portable-count="12"]').getAttribute('aria-checked'),'true');
    await page.locator('#arenaPortableStart').tap();
    await check('quick start includes Prota in the selected count and preserves class selection',async()=>{
        const state=await page.evaluate(()=>({state:ArenaLive.getState(),profile:ArenaPortable.getProfile(),fighters:ArenaLive.getFighters()}));
        assert.equal(state.state.activeFighters,12);assert.equal(state.state.mode,'iso');assert.equal(state.state.paused,false);
        assert.equal(state.state.runtime.quality,'performance');assert.equal(state.state.runtime.renderFps,60);
        assert.equal(state.fighters.filter(f=>f.isStreamer).length,1);assert.equal(state.fighters.find(f=>f.isStreamer).classKey,'ninja');
        const size=await page.locator('#arenaMobilePower').boundingBox();assert.ok(size.height>=44&&size.width>=44);
        assert.equal(await page.locator('#arenaMobilePower').isDisabled(),true);
        assert.equal(await page.locator('#arenaMobilePower').getAttribute('data-skill-state'),'cooldown');
        assert.equal(await page.evaluate(()=>ArenaPortable.getProfile().mode),'player');
        assert.equal(await page.locator('#arenaPortableTestDrawer').isVisible(),false);
        assert.equal(await page.locator('#arenaMobileTestFab').isVisible(),false);
        assert.equal(await page.locator('#arenaMobilePause').isVisible(),true);
    });
    await check('Mobile preview hides viewer instructions by default and can reveal them on demand',async()=>{
        const layout=await page.evaluate(()=>{
            const frame=document.getElementById('card-9x16'),video=document.getElementById('viewport9x16'),guide=document.getElementById('arenaAudienceGuide9');
            const inner=video.getBoundingClientRect();
            return {phoneFit:frame.classList.contains('arena-phone-fit'),videoRatio:inner.width/inner.height,
                guideVisible:getComputedStyle(guide).display!=='none',
                guideTop:guide.getBoundingClientRect().top,viewportTop:inner.top,
                commands:guide.textContent,codes:[...guide.querySelectorAll('.arena-guide-commands code')].map(n=>n.textContent.trim())};
        });
        assert.equal(layout.phoneFit,false);
        assert.ok(Math.abs(layout.videoRatio-9/16)<.02,JSON.stringify(layout));
        assert.equal(layout.guideVisible,false);
        // Help moved to the Menu in the Streamer mobile layout.
        await page.locator('#arenaMobileMoreBtn').tap();
        await page.locator('#arenaPortableGuideMenu').tap();
        assert.equal(await page.locator('#arenaAudienceGuide9').isVisible(),true);
        await page.locator('#arenaMobileMoreBtn').tap();
        await page.locator('#arenaPortableGuideMenu').tap();
        assert.equal(await page.locator('#arenaAudienceGuide9').isVisible(),false);
        assert.match(layout.commands,/DALE TAP TAP PARA UNIRTE/i);
        assert.deepEqual(layout.codes,['G','S','T','Z','E','B','C','P']);
    });
    await check('floating action dock and app menu fit without horizontal clipping',async()=>{
        await page.locator('#arenaMobileJump').waitFor({state:'visible'});
        const result=await page.evaluate(()=>{
            const ids=['arenaMobileJump','arenaMobileAttack','arenaMobilePower','arenaMobileGuard','arenaMobileMoreBtn','arenaMobilePause','arenaPortableFullscreen'];
            const rects=ids.map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [r.left,r.right,r.width,r.height];});
            const video=document.getElementById('viewport9x16').getBoundingClientRect();
            const shelf=document.getElementById('arenaMobileControlShelf').getBoundingClientRect();
            const toolbar=document.getElementById('arenaMobileFloating').getBoundingClientRect();
            const top=[...document.querySelectorAll('#arenaMobileFloating>button')].filter(n=>getComputedStyle(n).display!=='none').map(n=>n.id);
            const bottom=[...document.querySelectorAll('#arenaMobileActionLayer>button')].filter(n=>getComputedStyle(n).display!=='none').map(n=>n.id);
            return {rects,screen:innerWidth,top,bottom,menuInTop:document.getElementById('arenaMobileMoreBtn').parentElement.id==='arenaMobileFloating',topOutside:document.getElementById('arenaMobileFloating').parentElement.id==='arenaTopBarInner',video:{top:video.top,bottom:video.bottom,width:video.width,height:video.height},shelf:{top:shelf.top,bottom:shelf.bottom},toolbar:{bottom:toolbar.bottom}};
        });
        assert.deepEqual(result.top,['arenaMobilePause','arenaMobileMatchShortcut','arenaMobileProtaShortcut','arenaMobileMoreBtn','arenaPortableFullscreen']);
        assert.deepEqual(result.bottom,['arenaMobileJump','arenaMobileAttack','arenaMobilePower','arenaMobileGuard']);
        assert.equal(result.menuInTop,true);assert.equal(result.topOutside,true);
        assert.ok(result.toolbar.bottom<result.video.top,JSON.stringify(result));
        assert.ok(result.shelf.top>=result.video.top+result.video.height*.62,JSON.stringify(result));
        assert.ok(Math.abs(result.video.width/result.video.height-9/16)<.02,JSON.stringify(result));
        // RC2: compact circular toolbar uses 38px and action buttons remain >=44px.
        assert.ok(result.rects.every(([left,right,width,height],i)=>left>=0&&right<=result.screen&&width>=(i<3?44:38)&&height>=(i<3?44:38)),JSON.stringify(result));
        const toolbar=await page.locator('#arenaMobileFloating').evaluate(node=>{
            const rect=node.getBoundingClientRect();
            const video=document.getElementById('viewport9x16').getBoundingClientRect();
            const btn=getComputedStyle(node.querySelector('#arenaPortableFullscreen'));
            const bar=getComputedStyle(node),header=document.getElementById('arenaTopBarInner');
            const pause=document.getElementById('arenaMobilePause').getBoundingClientRect();
            const h=header.getBoundingClientRect();
            return {x:rect.x,y:rect.y,right:rect.right,videoTop:video.top,
                fixed:bar.position==='fixed',frame:bar.backgroundColor,border:bar.borderTopWidth,
                row:getComputedStyle(header).flexDirection,pauseInBanner:pause.top>=h.top-1&&pause.bottom<=h.bottom+1,
                circle:btn.borderRadius==='50%',w:parseFloat(btn.width)};
        });
        assert.ok(!toolbar.fixed&&toolbar.circle&&toolbar.w>=38&&toolbar.w<=44,JSON.stringify(toolbar));
        assert.equal(toolbar.row,'row','mobile header must stay on one line');
        assert.equal(toolbar.frame,'rgba(0, 0, 0, 0)','the old framed button container must be transparent');
        assert.equal(toolbar.border,'0px','top buttons must sit directly in the banner');
        assert.equal(toolbar.pauseInBanner,true,'pause must not float outside the banner');
        assert.ok(toolbar.y>=0&&toolbar.right<=result.screen&&toolbar.y+48<=toolbar.videoTop,JSON.stringify(toolbar));
        await page.locator('#arenaMobileMoreBtn').tap();
        assert.equal(await page.locator('#arenaPortableModePlayer').isVisible(),true);
        assert.equal(await page.locator('#arenaPortableModeDirector').isVisible(),true);
        assert.match(await page.locator('#arenaPortableModeDirector').innerText(),/Modo espectador/);
        assert.equal(await page.locator('.arena-mobile-match-menu #arenaPortableQuick').count(),1);
        assert.equal(await page.locator('#arenaOperatorPopover [data-forward-control="arenaDualChatToggleBtn"]').count(),0);
        assert.equal(await page.locator('#arenaOperatorPopover [data-forward-control="arenaViewMenuBtn"]').count(),0);
        assert.equal(await page.locator('#arenaPortableGuideMenu').isVisible(),true);
        assert.equal(await page.locator('#protagonistClassSelect').count(),1);
        await page.locator('#arenaMobileMoreBtn').tap();
    });
    await check('only the visible portrait capture allocates pixels; 720p uses 56% fewer pixels than full HD',async()=>{
        const dimensions=await page.evaluate(()=>{renderBothScreensSimultaneously();return [canvas16.width,canvas16.height,canvas9.width,canvas9.height];});
        assert.deepEqual(dimensions,[1,1,720,1280]);assert.ok(720*1280/(1080*1920)<.45);
        if(output)await page.screenshot({path:join(output,'mobile-portrait.png')});
    });
    await check('touch actions and class powers reach the command history',async()=>{
        await page.evaluate(()=>{const p=fighters.find(f=>f.isStreamer);p.energy=100;p.aiSpecialCooldown=0;
            p.x=ISOMETRIC_ARENA.centerX;p.y=ISOMETRIC_ARENA.centerY-p.radius*.85;p.vx=p.vy=p.vz=p.z=p.fallDrop=0;
            for(const f of fighters){f.attackCooldown=200;f.aiSpecialCooldown=f===p?0:200;}
            // Simulated chat powers and arena events can hit Prota and cancel the windup; keep them out of this check.
            // The windup counts game time (pace × slow motion), so wait for the cast itself instead of a fixed number of frames.
            autoChatEnabled=false;arenaEvent.kind=null;arenaEvent.clock=0;document.dispatchEvent(new Event('arena-touch-disable'));updateTouchControlsVisibility();});
        // A stray hit can still cancel the windup on slow CI machines (seen on Windows), so the tap gets up to three tries;
        // what is checked is that the touch reaches the command history, not that the first windup survives.
        let cast;
        for(let attempt=0;attempt<3;attempt++){
            if(attempt)await page.evaluate(()=>{const p=fighters.find(f=>f.isStreamer);p.energy=100;p.aiSpecialCooldown=0;p.castingSkill=null;
                p.x=ISOMETRIC_ARENA.centerX;p.y=ISOMETRIC_ARENA.centerY-p.radius*.85;p.vx=p.vy=p.vz=p.z=p.fallDrop=0;});
            await page.locator('#arenaMobilePower').tap();
            cast=await page.evaluate(()=>{const p=fighters.find(f=>f.isStreamer),queued=!!p.castingSkill;for(let i=0;i<400&&p.castingSkill;i++){slowMoFactor=1;arenaEvent.clock=0;for(const f of fighters)if(f!==p){f.attackCooldown=200;f.aiSpecialCooldown=200;}updatePhysicsAndAI();}for(let i=0;i<5;i++)updatePhysicsAndAI();
                return {queued,text:document.getElementById('chatFeed').textContent,hp:p.hp,damage:p.damageTaken,fall:p.fallDrop,out:p.eliminated};});
            if(cast.queued&&/!esfera/.test(cast.text))break;
        }
        await page.evaluate(()=>{autoChatEnabled=true;});
        assert.equal(cast.queued,true);assert.match(cast.text,/!esfera/,JSON.stringify({hp:cast.hp,damage:cast.damage,fall:cast.fall,out:cast.out}));
        await page.locator('#arenaMobileJump').tap();await page.locator('#arenaMobileAttack').tap();
    });
    await check('all three game modes start from the same engine',async()=>{
        // v1.87 · With two and the automatic rotation the duel waits: the first wave is still to come.
        for(const [count,mode]of [[2,'smash'],[4,'smash'],[12,'iso']]){
            assert.equal(await page.evaluate(count=>startWatching(count),count),true);
            const state=await page.evaluate(()=>ArenaLive.getState());assert.equal(state.activeFighters,count);assert.equal(state.mode,mode);
        }
    });
    await check('128 fighters run with all classes and visible local commands',async()=>{
        const result=await page.evaluate(()=>{
            startWatching(128);setArenaCombatRule('knockback',0);soundEnabled=false;
            const snapshot=ArenaLive.getState(),classes=new Set(fighters.map(f=>f.archetypeKey));
            const started=performance.now();for(let i=0;i<180;i++)updatePhysicsAndAI();const simulation=performance.now()-started;
            const drawing=performance.now();for(let i=0;i<12;i++)renderBothScreensSimultaneously();
            return {snapshot,classes:[...classes],simulationMs:simulation,drawMs:(performance.now()-drawing)/12,commands:document.getElementById('chatFeed').textContent};
        });
        assert.equal(result.snapshot.activeFighters,128);assert.equal(result.classes.length,7);assert.match(result.commands,/!jugar/);
        samples.push({kind:'128 fighters · software Chromium · phone viewport · 720p',simulationSteps:180,...result,commands:undefined});
    });
    await check('drawing quality changes do not change a seeded combat outcome',async()=>{
        const parity=await page.evaluate(()=>{
            const run=(resolution,fps)=>{ArenaPortable.setResolution(resolution);setArenaRuntimeOption('renderFps',fps);ArenaLive.setSeed(48216);arenaFighterSerial=0;startWatching(128);
                for(let step=0;step<120;step++){updatePhysicsAndAI();if(step%2===0)renderBothScreensSimultaneously();}
                return {rng:arenaCombatRandom.state(),fighters:fighters.map(f=>[f.name,f.archetypeKey,f.hp,f.energy,f.x,f.y,f.z,f.kills,f.eliminated])};};
            return [run(540,30),run(1080,60)];
        });assert.deepEqual(parity[0],parity[1]);
        await page.evaluate(()=>{ArenaPortable.setResolution(720);setArenaRuntimeOption('renderFps',60);setArenaCombatRule('knockback',1);});
    });
    await check('settings retain rules, class cards and pause/resume behavior',async()=>{
        await page.evaluate(()=>{toggleSettingsModal(true);refreshArenaBalancePanel(true);});
        assert.equal(await page.evaluate(()=>ArenaLive.getState().paused),false);
        assert.equal(await page.locator('#settingsPauseModal').isVisible(),true);
        await page.locator('[data-settings-tab="combat"]').tap();
        const fit=await page.evaluate(()=>{
            const content=document.getElementById('settingsPanelsScroll');
            const pane=document.getElementById('settingsPauseModal').firstElementChild.getBoundingClientRect();
            const children=[...content.querySelectorAll('select,input[type="range"]')].filter(n=>n.getBoundingClientRect().width>0);
            return {scrollFits:content.scrollWidth<=content.clientWidth+2,
                sheetFits:pane.left>=-1&&pane.right<=innerWidth+1,
                fieldsFit:children.every(n=>{
                    const r=n.getBoundingClientRect();
                    return r.left>=pane.left-1&&r.right<=pane.right+1;
                })};
        });
        assert.deepEqual(fit,{scrollFits:true,sheetFits:true,fieldsFit:true});
        // v0.75: Modo espectador hides the player's Controles tab; check its radios as a player.
        const viewMode=await page.evaluate(()=>document.documentElement.dataset.mobileMode);
        if(viewMode==='director')assert.equal(await page.locator('[data-settings-tab="controls"]').isVisible(),false);
        await page.evaluate(()=>{document.documentElement.dataset.mobileMode='player';});
        await page.locator('[data-settings-tab="controls"]').tap();
        const radios=await page.locator('#arenaMobileTouchModeOptions input[type="radio"]').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().width));
        assert.ok(radios.length===2&&radios.every(w=>w>=15&&w<=24),JSON.stringify(radios));
        await page.evaluate(mode=>{if(mode)document.documentElement.dataset.mobileMode=mode;},viewMode);

        assert.equal(await page.locator('#arenaMaxPlayers').count(),1);
        assert.equal(await page.locator('[data-balance-pick]').count(),14);assert.equal(await page.locator('#arenaBalanceDetail [data-balance-stat]').count(),8);
        const placement=await page.evaluate(()=>{
            const category=id=>document.getElementById(id)?.closest('.arena-settings-section')?.dataset.settingsCategory;
            return {
                names:category('showFighterNamesToggle'),
                damageNumbers:category('showCombatNumbersToggle'),
                powerText:category('showPowerTextToggle'),
                transparency:category('hudOpacityRange'),
                mobileControls:category('arenaMobileControlSettings'),
                volume:category('arenaRuntime_masterVolume'),
                capacity:category('arenaMaxPlayers'),
                damageRule:category('arenaRuleDamage'),
                audience:category('autoAudienceRateSettings')
            };
        });
        assert.deepEqual(placement,{
            names:'broadcast',damageNumbers:'broadcast',powerText:'advanced',
            transparency:'advanced',mobileControls:'controls',volume:'audio',
            capacity:'advanced',damageRule:'combat',audience:'advanced'
        });
        await page.evaluate(()=>{setArenaCombatRule('maxPlayers',64);toggleSettingsModal(false);});
        assert.equal(await page.evaluate(()=>ArenaLive.getState().paused),false);
        await page.evaluate(()=>startWatching(128));assert.equal(await page.evaluate(()=>fighters.length),64);
        await page.evaluate(()=>setArenaCombatRule('maxPlayers',128));
    });
    await check('Táctil total hides the analog and action buttons while preserving swipe combat',async()=>{
        await page.evaluate(()=>ArenaPortable.start({count:4,mode:'player',touchMode:'touch'}));
        await page.locator('#arenaMobileGestureGuide').waitFor({state:'visible'});
        assert.equal(await page.locator('#touchJoystick').count(),1);
        assert.equal(await page.locator('#touchJoystick').isVisible(),false);
        assert.equal(await page.locator('#arenaMobilePower').isVisible(),false);
        assert.equal(await page.locator('#arenaMobileGestureGuide').isVisible(),true);
        const result=await page.evaluate(()=>{
            ArenaPortable.start({count:4,join:true});
            const actor=fighters.find(f=>f.isStreamer),view=document.getElementById('viewport9x16'),rect=view.getBoundingClientRect();
            actor.attackCooldown=0;actor.x=camera9x16.x;actor.y=camera9x16.y;
            const x=rect.left+rect.width*.20,y=rect.top+rect.height*.45;
            const dispatch=(type,id,clientX,clientY)=>view.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,clientX,clientY}));
            dispatch('pointerdown',54,x,y);
            dispatch('pointermove',54,x+45,y);
            const moving=keys.d&&!keys.a;
            actor.attackCooldown=0;
            const ax=rect.left+rect.width*.75;
            dispatch('pointerdown',55,ax,y);
            dispatch('pointermove',55,ax+45,y);
            dispatch('pointerup',55,ax+45,y);
            const concurrent=keys.d&&!keys.a;
            dispatch('pointerup',54,x+45,y);
            return {moving,released:!keys.d&&!keys.a,attack:actor.attackAnimTimer>0,concurrent};
        });
        assert.equal(result.moving,true);assert.equal(result.released,true);assert.equal(result.attack,true);assert.equal(result.concurrent,true);
    });
    await check('Táctil total jumps immediately with a right tap and requests aerial jump on second tap',async()=>{
        const result=await page.evaluate(()=>{
            ArenaPortable.start({count:4,join:true});
            const actor=fighters.find(f=>f.isStreamer),view=document.getElementById('viewport9x16'),rect=view.getBoundingClientRect();
            const x=rect.left+rect.width*.75,y=rect.top+rect.height*.46;
            const tapArena=()=>{
                view.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',pointerId:58,clientX:x,clientY:y}));
                view.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch',pointerId:58,clientX:x,clientY:y}));
            };
            const initial=actor.jumpsLeft;
            tapArena();
            const afterOne=actor.jumpsLeft;
            tapArena();
            const doubleRequested=actor.jumpsLeft<afterOne||arenaMobileTouchState.jumpRetry!==null;
            return {initial,afterOne,doubleRequested};
        });
        assert.ok(result.afterOne<result.initial);assert.equal(result.doubleRequested,true);
    });
    await check('Gameboy overlay: analog and action trio are independent of maximal video',async()=>{
        await page.evaluate(()=>{ArenaPortable.setMode('player');ArenaMobileTouch.setTouchMode('joystick');ArenaMobileTouch.resetButtons();});
        await page.waitForTimeout(150);
        const r=await page.evaluate(()=>{
            const get=id=>document.getElementById(id).getBoundingClientRect();
            const game=get('viewport9x16'),rail=get('arenaMobileControlShelf');
            const joy=get('touchJoystick'),power=get('arenaMobilePower'),jump=get('arenaMobileJump'),attack=get('arenaMobileAttack'),guard=get('arenaMobileGuard');
            const toolbar=get('arenaMobileFloating');
            const header=document.querySelector('body>header').getBoundingClientRect();
            return {game:{top:game.top,bottom:game.bottom,width:game.width,height:game.height},
                rail:{top:rail.top,bottom:rail.bottom},joy:{left:joy.left,right:joy.right,top:joy.top,bottom:joy.bottom},
                power:{left:power.left,right:power.right,top:power.top,bottom:power.bottom},
                jump:{left:jump.left,right:jump.right,top:jump.top,bottom:jump.bottom},
                attack:{left:attack.left,right:attack.right,top:attack.top,bottom:attack.bottom},
                guard:{left:guard.left,right:guard.right,top:guard.top,bottom:guard.bottom},
                toolbar:{top:toolbar.top,bottom:toolbar.bottom},header:{top:header.top,bottom:header.bottom},h:innerHeight,
                hint:getComputedStyle(document.getElementById('arenaMobileGestureGuide')).display};
        });
        assert.ok(r.toolbar.bottom<=r.game.top+2,JSON.stringify(r));
        assert.ok(r.toolbar.top>=r.header.top&&r.toolbar.bottom<=r.header.bottom+2,JSON.stringify(r));
        for(const b of [r.power,r.jump,r.attack,r.guard])assert.ok(r.joy.right<b.left,JSON.stringify(r));
        // v1.13 · Arco: ⚔ is the biggest button, low in the right corner; 🛡 sits left of it, and ↑ and ✦
        // sit above, in reach of the right thumb (Pablo swapped ✦ and 🛡).
        const width=b=>b.right-b.left,mid=b=>(b.left+b.right)/2;
        for(const b of [r.power,r.jump,r.guard])assert.ok(width(r.attack)>width(b),JSON.stringify(r));
        assert.ok(mid(r.guard)<mid(r.attack)&&mid(r.power)<mid(r.jump),JSON.stringify(r));
        for(const b of [r.jump,r.power])assert.ok(b.top<r.attack.top&&b.top<r.guard.top,JSON.stringify(r));
        const separation=(a,b)=>Math.hypot((a.left+a.right-b.left-b.right)/2,(a.top+a.bottom-b.top-b.bottom)/2);
        const all=[r.power,r.jump,r.attack,r.guard];
        for(const [i,a] of all.entries())for(const b of all.slice(i+1))assert.ok(separation(a,b)>=70,JSON.stringify(r));
        // Controls deliberately overlap the game and never reserve vertical height.
        assert.ok(r.rail.top<r.h&&r.rail.top>=0,JSON.stringify(r));
        assert.ok(r.rail.top>=r.game.top+r.game.height*.60,JSON.stringify(r));
        assert.equal(r.hint,'none',JSON.stringify(r));
    });
    await check('five concurrent joystick contacts coexist and release cleanly',async()=>{
        const state=await page.evaluate(()=>{
            ArenaPortable.setMode('player');ArenaMobileTouch.setTouchMode('joystick');
            ArenaPortable.start({count:4,join:true});
            const actor=fighters.find(f=>f.isStreamer);actor.energy=100;actor.aiSpecialCooldown=0;
            const send=(id,type,pointerId,x=.5,y=.5)=>{
                const node=document.getElementById(id),r=node.getBoundingClientRect();
                node.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId,
                    clientX:r.left+r.width*x,clientY:r.top+r.height*y}));
            };
            send('touchJoystick','pointerdown',711,.5,.1);
            const up=window.ArenaMobileJoystickAim;
            send('arenaMobileJump','pointerdown',712);
            send('arenaMobileAttack','pointerdown',713);
            send('arenaMobilePower','pointerdown',714);
            send('viewport9x16','pointerdown',715,.75,.45);
            const during=ArenaMobileTouch.getState().contacts;
            send('viewport9x16','pointerup',715,.75,.45);
            // v1.104: Especial comes out when the finger lets go.
            send('arenaMobilePower','pointerup',714);const castAim=actor.castingSkill?.aim;
            send('arenaMobileAttack','pointerup',713);
            send('arenaMobileJump','pointerup',712);
            send('touchJoystick','pointerup',711);
            return {up,during,after:ArenaMobileTouch.getState().contacts,castAim};
        });
        assert.equal(state.up,'up');assert.equal(state.during,5);
        assert.equal(state.after,0);assert.equal(state.castAim,'up');
    });
    await check('melee up/down deals directional damage and charged special keeps aim',async()=>{
        const result=await page.evaluate(()=>{
            ArenaPortable.start({count:2,join:true});setArenaCombatRule('knockback',1);
            const actor=fighters.find(f=>f.isStreamer),target=fighters.find(f=>f!==actor);
            actor.attackCooldown=0;actor.castingSkill=null;actor.x=460;actor.y=300;actor.facing=1;
            target.x=470;target.y=247;target.hp=target.maxHp;target.immunityTimer=0;
            target.shieldTimer=0;target.shieldHP=0;
            const hpUp=target.hp;performMeleeAttack(actor,'up');arenaSimulationTick+=2;resolveMeleeAttacks();
            const up={damage:hpUp-target.hp,vy:target.vy,aim:actor.lastAttackAim};
            actor.attackCooldown=0;target.x=470;target.y=353;target.hp=target.maxHp;
            const hpDown=target.hp;performMeleeAttack(actor,'down');arenaSimulationTick+=2;resolveMeleeAttacks();
            const down={damage:hpDown-target.hp,vy:target.vy,aim:actor.lastAttackAim};
            actor.energy=100;actor.aiSpecialCooldown=0;actor.castingSkill=null;
            const cast=triggerProtagonistSpecialAttack('down');
            return {up,down,cast,castAim:actor.castingSkill?.aim};
        });
        assert.ok(result.up.damage>0&&result.up.vy<0,JSON.stringify(result));
        assert.ok(result.down.damage>0&&result.down.vy>0,JSON.stringify(result));
        assert.equal(result.cast,true);assert.equal(result.castAim,'down');
    });
    await check('four diagonal melee hits land and launch on the 45 degree lanes',async()=>{
        const result=await page.evaluate(()=>{
            ArenaPortable.start({count:2,join:true});setArenaCombatRule('knockback',1);
            const actor=fighters.find(f=>f.isStreamer),target=fighters.find(f=>f!==actor);
            const out={};
            for(const [name,facing,aim,ox,oy] of [['upRight',1,'upForward',38,-38],['upLeft',-1,'upForward',-38,-38],
                ['downRight',1,'downForward',38,38],['downLeft',-1,'downForward',-38,38]]){
                actor.attackCooldown=0;actor.castingSkill=null;actor.x=460;actor.y=300;actor.facing=facing;
                target.x=460+ox;target.y=300+oy;target.vx=0;target.vy=0;target.hp=target.maxHp;target.immunityTimer=0;
                target.shieldTimer=0;target.shieldHP=0;target.onGround=false;
                const hp=target.hp;performMeleeAttack(actor,aim);arenaSimulationTick+=2;resolveMeleeAttacks();
                out[name]={damage:hp-target.hp,vx:target.vx,vy:target.vy,aim:actor.lastAttackAim};
            }
            // Facing the wrong way misses: the diagonal lane follows the side the fighter faces.
            actor.attackCooldown=0;actor.facing=-1;target.x=498;target.y=262;target.hp=target.maxHp;
            const hp=target.hp;performMeleeAttack(actor,'upForward');arenaSimulationTick+=2;resolveMeleeAttacks();
            out.miss=hp-target.hp;
            out.vectors=[[40,-40],[-40,-40],[40,40],[-40,40],[40,-5],[3,-40],[5,40]].map(([x,y])=>arenaAimFromVector(x,y));
            out.special=['upForward','downForward','forward'].map(arenaSpecialAim);
            return out;
        });
        for(const [name,sx,sy] of [['upRight',1,-1],['upLeft',-1,-1],['downRight',1,1],['downLeft',-1,1]]){
            const hit=result[name];
            assert.ok(hit.damage>0,name+' '+JSON.stringify(result));
            assert.ok(Math.sign(hit.vx)===sx&&Math.sign(hit.vy)===sy,name+' '+JSON.stringify(hit));
        }
        assert.equal(result.miss,0);
        assert.deepEqual(result.vectors,['upForward','upForward','downForward','downForward','forward','up','down']);
        assert.deepEqual(result.special,['upForward','downForward','forward']);
    });
    await check('joystick plus action button positions can be saved, modified and restored',async()=>{
        const result=await page.evaluate(()=>{
            ArenaMobileTouch.setTouchMode('joystick');
            const original=ArenaMobileTouch.getLayout();
            ArenaMobileTouch.setButtonSize(88);
            ArenaMobileTouch.editButtons(true);
            const editing=document.documentElement.classList.contains('arena-mobile-edit-controls');
            const node=document.getElementById('arenaMobileAttack'),rect=document.getElementById('arenaMobileControlShelf').getBoundingClientRect();
            node.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',pointerId:90,clientX:rect.left+rect.width*.8,clientY:rect.top+rect.height*.73}));
            node.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'touch',pointerId:90,clientX:rect.left+rect.width*.64,clientY:rect.top+rect.height*.70}));
            node.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch',pointerId:90,clientX:rect.left+rect.width*.64,clientY:rect.top+rect.height*.70}));
            const next=ArenaMobileTouch.getLayout();
            ArenaMobileTouch.editButtons(false);
            ArenaMobileTouch.resetButtons();
            return {editing,changed:next.points.arenaMobileAttack[0]!==original.points.arenaMobileAttack[0],size:next.size,restored:ArenaMobileTouch.getLayout().size,settings:!!document.getElementById('arenaMobileControlSettings')};
        });
        assert.equal(result.editing,true);assert.equal(result.changed,true);assert.equal(result.size,88);assert.equal(result.restored,70);assert.equal(result.settings,true);
    });
    await check('large draggable buttons stay entirely inside the narrow portrait capture',async()=>{
        const bounds=await page.evaluate(()=>{
            ArenaMobileTouch.setButtonSize(94);
            const parent=document.getElementById('arenaMobileControlShelf').getBoundingClientRect();
            const buttons=['touchJoystick','arenaMobileJump','arenaMobileAttack','arenaMobilePower','arenaMobileGuard'];
            const values=buttons.map(id=>{
                const r=document.getElementById(id).getBoundingClientRect();
                return {id,left:r.left,right:r.right,top:r.top,bottom:r.bottom,
                    inside:r.left>=parent.left-1&&r.right<=parent.right+1&&r.top>=parent.top-1&&r.bottom<=parent.bottom+1};
            });
            ArenaMobileTouch.resetButtons();
            return values;
        });
        assert.ok(bounds.every(item=>item.inside),JSON.stringify(bounds));
    });
    await check('Táctil total long press invokes the active special',async()=>{
        await page.evaluate(()=>{
            ArenaMobileTouch.setTouchMode('touch');ArenaPortable.start({count:4,join:true});
            const actor=fighters.find(f=>f.isStreamer);actor.energy=100;actor.aiSpecialCooldown=0;
            const view=document.getElementById('viewport9x16'),rect=view.getBoundingClientRect();
            view.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',pointerId:99,clientX:rect.left+rect.width*.65,clientY:rect.top+rect.height*.55}));
        });
        await page.waitForTimeout(530);
        const queued=await page.evaluate(()=>{
            const actor=fighters.find(f=>f.isStreamer),view=document.getElementById('viewport9x16'),rect=view.getBoundingClientRect(),active=!!actor.castingSkill;
            view.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch',pointerId:99,clientX:rect.left+rect.width*.65,clientY:rect.top+rect.height*.55}));
            return active;
        });
        assert.equal(queued,true);
    });
    await check('two roles switch in a running match, with Player HUD clean and Streamer tools visible',async()=>{
        await page.evaluate(()=>ArenaMobileTouch.setTouchMode('joystick'));
        assert.equal(await page.evaluate(()=>ArenaPortable.getProfile().mode),'player');
        await page.evaluate(()=>ArenaPortable.setMode('director'));
        assert.equal(await page.evaluate(()=>ArenaPortable.getProfile().mode),'director');
        assert.equal(await page.locator('#arenaPortableTestDrawer').isVisible(),false);
        assert.equal(await page.locator('#arenaStreamerSkillsDock').isVisible(),true);
        const bar=await page.locator('#arenaStreamerSkillsDock').boundingBox();
        assert.ok(bar.y>=page.viewportSize().height-95&&bar.y+bar.height<=page.viewportSize().height+1&&bar.height<80);
        assert.equal(await page.locator('#arenaStreamerSkillsDock .arena-skill-buttons>button').count(),7);
        assert.equal(await page.locator('#arenaMobileJump').isVisible(),false);
        assert.equal(await page.locator('#arenaMobilePause').isVisible(),true);
        assert.equal(await page.locator('#arenaStreamerSkillsDock').evaluate(n=>n.parentElement===document.body),true);
        await page.evaluate(()=>ArenaPortable.setMode('player'));
        assert.equal(await page.locator('#arenaPortableTestDrawer').isVisible(),false);
        assert.equal(await page.locator('#arenaMobilePower').isVisible(),true);
        assert.equal(await page.evaluate(()=>streamerManualControl),true);
    });
    await check('movable Streamer tests stay above the fixed bottom abilities without shrinking 9:16',async()=>{
        await page.evaluate(()=>{ArenaPortable.setMode('director');ArenaMobileTouch.openTests(false);});
        assert.equal(await page.locator('#arenaMobileTestsShortcut').isVisible(),true);
        const before=await page.evaluate(()=>{
            const video=document.getElementById('viewport9x16').getBoundingClientRect();
            const skills=document.getElementById('arenaStreamerSkillsDock').getBoundingClientRect();
            return {x:video.x,y:video.y,width:video.width,height:video.height,
                skillX:skills.x,skillY:skills.y,skillWidth:skills.width,skillHeight:skills.height};
        });
        await page.locator('#arenaMobileTestsShortcut').tap();
        assert.equal(await page.locator('#arenaPortableTestDrawer').isVisible(),true);
        await page.waitForTimeout(100);
        assert.match(await page.locator('#arenaPortableTestHead').innerText(),/Modo espectador/);
        assert.equal(await page.locator('#arenaPortableTestBody #arenaPanelPowers').count(),1);
        assert.equal(await page.locator('#arenaPortableTestBody #targetFighterSelect').count(),1);
        assert.equal(await page.locator('#arenaStreamerSkillsDock .arena-skill-buttons button').count(),7);
        const sheet=await page.locator('#arenaPortableTestDrawer').evaluate((n,before)=>{
            const box=n.getBoundingClientRect(),video=document.getElementById('viewport9x16').getBoundingClientRect();
            const skills=document.getElementById('arenaStreamerSkillsDock').getBoundingClientRect();
            const body=n.querySelector('#arenaPortableTestBody'),panel=body.querySelector('.arena-panel-body');
            return {border:parseFloat(getComputedStyle(n).borderTopWidth)>0,
                scroll:getComputedStyle(body).overflowY==='auto',
                inBody:n.parentElement===document.body,
                onScreen:box.width>150&&box.height>=120&&box.top>=0&&box.bottom<=innerHeight+2,
                aboveSkills:box.bottom<=skills.top+1,
                videoUnchanged:Math.abs(video.x-before.x)<1&&Math.abs(video.y-before.y)<1&&Math.abs(video.width-before.width)<1&&Math.abs(video.height-before.height)<1,
                skillsUnchanged:Math.abs(skills.x-before.skillX)<1&&Math.abs(skills.y-before.skillY)<1&&Math.abs(skills.width-before.skillWidth)<1&&Math.abs(skills.height-before.skillHeight)<1,
                skillsVisible:getComputedStyle(document.getElementById('arenaStreamerSkillsDock')).display!=='none',
                actualOptions:!!n.querySelector('#arenaPortableTestSelect')&&!!n.querySelector('#arenaPanelPowers'),
                normalPanel:getComputedStyle(panel).position==='static'};
        },before);
        assert.deepEqual(sheet,{border:true,scroll:true,inBody:true,onScreen:true,aboveSkills:true,videoUnchanged:true,skillsUnchanged:true,skillsVisible:true,actualOptions:true,normalPanel:true},JSON.stringify(sheet));
        if(output)await page.screenshot({path:join(output,'mobile-streamer-tests-open.png')});
        assert.equal(await page.locator('#targetFighterSelect').count(),1);
        // v0.71: the spectator panel keeps three tools; joins, K.O. and scenarios stay on the PC.
        assert.deepEqual(await page.locator('#arenaPortableTestSelect option').evaluateAll(ns=>ns.map(n=>n.value)),['arenaPanelPowers','arenaPanelSocial','arenaPanelSimulation']);
        assert.equal(await page.locator('#arenaPortableTestTransparency').isVisible(),false);
        assert.equal(await page.locator('#arenaTargetCommandInput').isVisible(),false);
        await page.locator('#arenaPortableTestSelect').selectOption('arenaPanelSocial');
        assert.equal(await page.locator('#arenaPortableTestBody #arenaPanelSocial').count(),1);
        await page.locator('#arenaPortableTestSelect').selectOption('arenaPanelPowers');
        await page.locator('#arenaPortableTestCollapse').tap();
        assert.ok(await page.locator('#arenaPortableTestDrawer').evaluate(n=>n.classList.contains('is-collapsed')));
        await page.locator('#arenaPortableTestCollapse').tap();
        await page.locator('#arenaPortableTestClose').tap();
        assert.equal(await page.locator('#arenaPortableTestDrawer').isVisible(),false);
        await page.evaluate(()=>ArenaPortable.setMode('player'));
    });
    await check('v0.40.6 canonical UI removes the historical patch stack and retains seven powers',async()=>{
        const result=await page.evaluate(()=>{
            const css=document.getElementById('arena-mobile-profile').textContent;
            return {canonical:document.querySelectorAll('#arena-mobile-profile').length===1&&css.includes('html.arena-mobile-offline'),
              legacyAbsent:!css.includes('RESTORE MOBILE v0.37 UI · RC1'),
              oldPatchStack:css.includes('MOBILE RESTORE RC3'),
              fixFullscreenCSS:document.getElementById('arena-app-styles').textContent.includes('html:not(.arena-mobile-offline) #card-9x16:fullscreen'),
              mode:document.documentElement.dataset.mobileMode};
        });
        assert.equal(result.canonical,true,JSON.stringify(result));
        assert.equal(result.legacyAbsent,true,JSON.stringify(result));
        assert.equal(result.oldPatchStack,false,JSON.stringify(result));
        assert.equal(result.fixFullscreenCSS,true,JSON.stringify(result));
        await page.evaluate(()=>{ArenaPortable.setMode('director');setMonitorFocus('9:16');ArenaMobileTouch.openTests(false);});
        await page.waitForTimeout(120);
        const layout=await page.evaluate(()=>{
            const r=id=>document.getElementById(id).getBoundingClientRect();
            const video=r('viewport9x16'),rail=r('arenaStreamerSkillsDock');
            return {videoBottom:video.bottom,videoRatio:video.width/video.height,
              railTop:rail.top,railBottom:rail.bottom,
              railDisplay:getComputedStyle(document.getElementById('arenaStreamerSkillsDock')).display,
              powers:[...document.querySelectorAll('#arenaStreamerSkillsDock .arena-skill-buttons>button')].map(n=>{
                const b=n.getBoundingClientRect();return {width:b.width,height:b.height,top:b.top,bottom:b.bottom};
              }),
              viewportHeight:innerHeight};
        });
        assert.equal(layout.powers.length,7,JSON.stringify(layout));
        assert.ok(layout.powers.every(b=>b.width>20&&b.top>=0),JSON.stringify(layout));
        assert.ok(layout.videoRatio>.54&&layout.videoRatio<.58,JSON.stringify(layout));
        assert.ok(layout.railBottom<=layout.viewportHeight+1,JSON.stringify(layout));
        assert.ok(Math.abs(layout.videoRatio-9/16)<.02,JSON.stringify(layout));
        await page.locator('#arenaMobileTestsShortcut').tap();
        const after=await page.locator('#viewport9x16').boundingBox();
        assert.ok(Math.abs(after.y+after.height-layout.videoBottom)<2,JSON.stringify({layout,after}));
        await page.locator('#arenaPortableTestClose').tap();
    });
    await check('Android content URL fallback preserves seven Streamer powers and upper toolbar without cropping',async()=>{
        await page.evaluate(()=>{ArenaPortable.setMode('director');ArenaMobileTouch.openTests(false);});
        await page.evaluate(()=>Object.defineProperty(document,'fullscreenEnabled',{value:false,configurable:true}));
        await page.locator('#arenaPortableFullscreen').tap();
        await page.waitForFunction(()=>document.documentElement.classList.contains('arena-mobile-theater'));
        await page.waitForTimeout(100);
        const bounds=await page.evaluate(()=>{
            const box=id=>document.getElementById(id).getBoundingClientRect();
            const video=box('viewport9x16'),rail=box('arenaStreamerSkillsDock'),toolbar=box('arenaMobileFloating');
            return {video:{top:video.top,bottom:video.bottom,width:video.width,height:video.height},
                rail:{top:rail.top,bottom:rail.bottom,height:rail.height},
                toolbar:{top:toolbar.top,bottom:toolbar.bottom},
                buttons:[...document.querySelectorAll('#arenaStreamerSkillsDock .arena-skill-buttons>button')].map(b=>b.getBoundingClientRect().width),
                toolbarVisible:getComputedStyle(document.getElementById('arenaMobileFloating')).display!=='none',
                railVisible:getComputedStyle(document.getElementById('arenaStreamerSkillsDock')).display!=='none',
                headerVisible:getComputedStyle(document.getElementById('arenaMobileFullscreenBar')).display!=='none',
                screen:innerHeight};
        });
        assert.ok(bounds.headerVisible&&bounds.toolbarVisible&&bounds.railVisible,JSON.stringify(bounds));
        assert.equal(bounds.buttons.length,7);
        assert.ok(bounds.buttons.every(w=>w>=25),JSON.stringify(bounds));
        assert.ok(bounds.rail.bottom<=bounds.screen+1,JSON.stringify(bounds));
        assert.ok(bounds.video.top>=bounds.toolbar.bottom-2,JSON.stringify(bounds));
        assert.ok(bounds.video.height>bounds.rail.height*3,JSON.stringify(bounds));
        assert.ok(bounds.toolbar.bottom<=bounds.video.top+2,JSON.stringify(bounds));
        assert.ok(Math.abs(bounds.video.width/bounds.video.height-9/16)<.02,JSON.stringify(bounds));
        await page.locator('#arenaMobileTestsShortcut').tap();
        assert.equal(await page.locator('#arenaPortableTestDrawer').isVisible(),true);
        assert.equal(await page.locator('#arenaStreamerSkillsDock').isVisible(),true);
        await page.locator('#arenaPortableTestClose').tap();
        await page.locator('#arenaPortableFullscreen').tap();
        assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('arena-mobile-theater')),false);
        await page.evaluate(()=>delete document.fullscreenEnabled);
    });

    await check('v0.40.6 menu closes by button, X, Escape and Android Back without leaving theater',async()=>{
        await page.evaluate(()=>{
            ArenaPortable.setMode('player');
            Object.defineProperty(document,'fullscreenEnabled',{value:false,configurable:true});
        });
        await page.locator('#arenaPortableFullscreen').tap();
        await page.waitForFunction(()=>document.documentElement.classList.contains('arena-mobile-theater'));
        await page.locator('#arenaMobileMoreBtn').tap();
        assert.equal(await page.locator('#arenaOperatorPopover').isVisible(),true);
        await page.locator('#arenaMobileMoreBtn').tap();
        assert.equal(await page.locator('#arenaOperatorPopover').isVisible(),false);
        await page.locator('#arenaMobileMoreBtn').tap();
        await page.locator('#arenaMobileMenuClose').tap();
        assert.equal(await page.locator('#arenaOperatorPopover').isVisible(),false);
        await page.locator('#arenaMobileMoreBtn').tap();
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#arenaOperatorPopover').isVisible(),false);
        await page.locator('#arenaMobileMatchShortcut').tap();
        assert.equal(await page.locator('#arenaMobileQuickPanel').isVisible(),true);
        assert.equal(await page.locator('#arenaOperatorPopover').isVisible(),false);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#arenaMobileQuickPanel').isVisible(),false);
        await page.locator('#arenaMobileProtaShortcut').tap();
        assert.equal(await page.locator('#protagonistClassSelect').isVisible(),true);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#arenaMobileQuickPanel').isVisible(),false);
        assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('arena-mobile-theater')),true);
        assert.equal(await page.locator('#arenaMobileModeShortcut').isVisible(),false);
        await page.evaluate(()=>ArenaPortable.setMode('director'));
        assert.equal(await page.evaluate(()=>ArenaPortable.getProfile().mode),'director');
        // v0.71: no Prota shortcut while nobody plays as Prota.
        assert.equal(await page.locator('#arenaMobileProtaShortcut').isVisible(),false);
        await page.locator('#arenaMobileTestsShortcut').tap();
        assert.equal(await page.locator('#arenaPortableTestDrawer').isVisible(),true);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#arenaPortableTestDrawer').isVisible(),false);
        assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('arena-mobile-theater')),true);
        await page.locator('#arenaPortableFullscreen').tap();
        assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('arena-mobile-theater')),false);
        await page.evaluate(()=>delete document.fullscreenEnabled);
    });
    await check('mobile removes the fake 9:21 calibrator and keeps the 9:16 view intact',async()=>{
        await page.evaluate(()=>{ArenaPortable.setMode('director');ArenaMobileTouch.openTests(false);});
        assert.equal(await page.locator('#arenaMobileFullscreenFormat').count(),0);
        assert.equal(await page.locator('#arenaMobileFrameGuide').count(),0);
        const before=await page.locator('#viewport9x16').boundingBox();
        await page.evaluate(()=>Object.defineProperty(document,'fullscreenEnabled',{value:false,configurable:true}));
        await page.locator('#arenaPortableFullscreen').tap();
        await page.waitForFunction(()=>document.documentElement.classList.contains('arena-mobile-theater'));
        const after=await page.locator('#viewport9x16').boundingBox();
        assert.ok(after.width>0&&after.height>0&&Math.abs(after.height/after.width-16/9)<0.1,JSON.stringify({before,after}));
        await page.locator('#arenaPortableFullscreen').tap();
        await page.evaluate(()=>delete document.fullscreenEnabled);
    });
    await check('menu uses the standard centered close glyph and does not shrink 9:16',async()=>{
        await page.evaluate(()=>ArenaPortable.setMode('player'));
        const baseline=await page.locator('#viewport9x16').boundingBox();
        await page.locator('#arenaMobileMoreBtn').tap();
        assert.equal(await page.locator('#arenaOperatorPopover').isVisible(),true);
        await page.locator('#arenaMobileControlShelf').waitFor({state:'hidden'});
        assert.equal(await page.locator('#arenaMobileControlShelf').isVisible(),false);
        const x=await page.locator('#arenaMobileMenuClose').evaluate(n=>{
            const style=getComputedStyle(n);
            return {glyph:n.textContent.trim(),children:n.children.length,display:style.display,
                horizontal:style.justifyContent,vertical:style.alignItems,textAlign:style.textAlign};
        });
        assert.deepEqual(x,{glyph:'×',children:0,display:'flex',horizontal:'center',vertical:'center',textAlign:'center'});
        await page.locator('#arenaMobileMenuClose').tap();
        const after=await page.locator('#viewport9x16').boundingBox();
        assert.ok(Math.abs(after.width-baseline.width)<1&&Math.abs(after.height-baseline.height)<1);
    });

    await check('v0.40.6 strips the phantom toolbar and positions controls below the horizon',async()=>{
        await page.evaluate(()=>{ArenaPortable.setMode('player');ArenaMobileTouch.setTouchMode('joystick');});
        const state=await page.evaluate(()=>{
            const legacy=document.getElementById('arenaHeaderActions');
            const layer=document.getElementById('arenaMobileActionLayer');
            const game=document.getElementById('viewport9x16').getBoundingClientRect();
            const shelf=document.getElementById('arenaMobileControlShelf').getBoundingClientRect();
            return {legacyParent:legacy.parentElement.id,legacyVisible:getComputedStyle(legacy).display!=='none',
                layerParent:layer.parentElement.id,
                children:[...layer.children].map(n=>n.id),
                game:{top:game.top,height:game.height},shelfTop:shelf.top,
                outline:getComputedStyle(layer).borderTopWidth};
        });
        assert.equal(state.legacyVisible,false,JSON.stringify(state));
        assert.equal(state.layerParent,'arenaMobileControlShelf');
        assert.deepEqual(state.children,['arenaMobileJump','arenaMobileAttack','arenaMobilePower','arenaMobileGuard']);
        assert.equal(state.outline,'0px');
        assert.ok(state.shelfTop>=state.game.top+state.game.height*.60,JSON.stringify(state));
    });
    await check('v0.40.6 Streamer 75–100% transparency changes all nested backgrounds',async()=>{
        await page.evaluate(()=>{ArenaPortable.setMode('director');ArenaMobileTouch.openTests(true);});
        const slider=page.locator('#arenaPortableTestTransparency');
        await slider.evaluate(n=>{n.value='75';n.dispatchEvent(new Event('input',{bubbles:true}))});
        const state=await page.evaluate(()=>{
            const drawer=document.getElementById('arenaPortableTestDrawer');
            const head=document.getElementById('arenaPortableTestHead');
            const body=document.getElementById('arenaPortableTestBody');
            const alpha=n=>getComputedStyle(n).backgroundColor;
            return {drawer:alpha(drawer),head:alpha(head),body:alpha(body),opacity:getComputedStyle(drawer).opacity};
        });
        assert.match(state.drawer,/0\.25\)/);
        assert.match(state.head,/0\.25\)/);
        assert.match(state.body,/0\.25\)/);
        assert.equal(state.opacity,'1');
        await slider.evaluate(n=>{n.value='100';n.dispatchEvent(new Event('input',{bubbles:true}))});
        const transparent=await page.locator('#arenaPortableTestHead').evaluate(n=>getComputedStyle(n).backgroundColor);
        assert.match(transparent,/0\)$/);
        await page.evaluate(()=>ArenaMobileTouch.openTests(false));
    });
    await check('native fullscreen keeps Streamer tests, menu and controls visible and the 9:16 centered',async()=>{
        await page.evaluate(()=>{ArenaPortable.setMode('director');ArenaMobileTouch.openTests(false);});
        if(!await page.evaluate(()=>document.fullscreenEnabled)){
            console.log('SKIP native fullscreen: browser does not support fullscreen for file://');
            return;
        }
        await page.locator('#arenaPortableFullscreen').tap();
        await page.waitForFunction(()=>document.fullscreenElement===document.documentElement&&document.documentElement.classList.contains('arena-mobile-theater')&&monitorFocus==='9:16');
        // Floating controls are remounted into the fullscreen card on the next animation frame.
        await page.locator('#arenaMobileFloating').waitFor({state:'visible',timeout:5000});
        assert.equal(await page.locator('#btnExitFullscreen9').isVisible(),false,'no second exit icon over mobile combat');
        assert.equal(await page.locator('#arenaPortableFullscreen').isVisible(),true);
        assert.equal(await page.locator('#arenaMobileFloating').isVisible(),true);
        assert.equal(await page.locator('#arenaMobileFullscreenBar').isVisible(),true);
        assert.equal(await page.locator('#arenaMobileFullscreenBar .arena-brand-block').count(),1);
        assert.equal(await page.locator('#arenaMobileFullscreenBar #arenaMobileFloating').count(),1);
        assert.equal(await page.locator('#arenaStreamerSkillsDock').isVisible(),true);
        assert.equal(await page.locator('#arenaStreamerSkillsDock .arena-skill-buttons>button').count(),7);
        assert.equal(await page.locator('#arenaStreamerSkillsDock .arena-skill-buttons>button').first().isVisible(),true);
        assert.equal(await page.locator('#arenaStreamerSkillsDock').isVisible(),true);
        const geometry=await page.evaluate(()=>{
            const v=document.getElementById('viewport9x16').getBoundingClientRect();
            const skills=document.getElementById('arenaStreamerSkillsDock').getBoundingClientRect();
            return {x:v.x,y:v.y,w:v.width,h:v.height,skillsTop:skills.top};
        });
        await page.locator('#arenaMobileTestsShortcut').tap();
        await page.waitForTimeout(100);
        const state=await page.evaluate(before=>{
            const v=document.getElementById('viewport9x16').getBoundingClientRect();
            const skills=document.getElementById('arenaStreamerSkillsDock').getBoundingClientRect();
            const card=document.getElementById('card-9x16');
            const drawer=document.getElementById('arenaPortableTestDrawer');
            const rect=drawer.getBoundingClientRect(),video=document.getElementById('viewport9x16').getBoundingClientRect();
            return {inFullscreen:drawer.parentElement===card,
                options:!!drawer.querySelector('#arenaPanelPowers')&&!!drawer.querySelector('#arenaPortableTestSelect'),
                onScreen:rect.width>100&&rect.height>80&&rect.top>=0&&rect.bottom<=innerHeight+1,
                videoCentered:Math.abs(video.left-(innerWidth-video.width)/2)<6,
                powersVisible:getComputedStyle(document.getElementById('arenaStreamerSkillsDock')).display!=='none'&&skills.top<innerHeight,
                abovePowers:rect.bottom<=skills.top+1,
                videoUnchanged:Math.abs(v.x-before.x)<1&&Math.abs(v.y-before.y)<1&&Math.abs(v.width-before.w)<1&&Math.abs(v.height-before.h)<1,
                videoRatio:video.width/video.height};
        },geometry);
        assert.equal(state.inFullscreen,true);assert.equal(state.options,true);
        assert.equal(state.onScreen,true,JSON.stringify(state));
        assert.equal(state.videoCentered,true,JSON.stringify(state));
        assert.equal(state.abovePowers,true,JSON.stringify(state));
        assert.equal(state.powersVisible,true,JSON.stringify(state));
        assert.equal(state.videoUnchanged,true,JSON.stringify(state));
        assert.ok(Math.abs(state.videoRatio-9/16)<.02,JSON.stringify(state));
        if(output)await page.screenshot({path:join(output,'mobile-fullscreen-tests.png')});
        // Drag tests by the title: neither the viewport nor the seven powers resize.
        const head=await page.locator('#arenaPortableTestHead').boundingBox();
        const initial=await page.locator('#arenaPortableTestDrawer').boundingBox();
        await page.mouse.move(head.x+20,head.y+head.height/2);
        await page.mouse.down();
        await page.mouse.move(head.x-25,head.y-36,{steps:6});
        await page.mouse.up();
        const dragged=await page.locator('#arenaPortableTestDrawer').boundingBox();
        assert.equal(await page.locator('#arenaPortableTestDrawer').evaluate(n=>n.classList.contains('is-positioned')),true);
        assert.ok(Math.abs(dragged.x-initial.x)>3||Math.abs(dragged.y-initial.y)>3,JSON.stringify({initial,dragged}));
        await page.locator('#arenaPortableTestTransparency').evaluate(n=>{
            n.value='45';n.dispatchEvent(new Event('input',{bubbles:true}));
        });
        assert.equal(Number(await page.locator('#arenaPortableTestDrawer').evaluate(n=>getComputedStyle(n).opacity)),1);
        const panelAlpha=await page.locator('#arenaPortableTestDrawer').evaluate(n=>
            Number(getComputedStyle(n).getPropertyValue('--arena-tests-background-alpha')));
        assert.ok(Math.abs(panelAlpha-.55)<.02);
        assert.equal(await page.locator('#arenaPortableTransparencyValue').textContent(),'45%');
        assert.equal(await page.locator('#arenaStreamerSkillsDock .arena-skill-buttons>button').count(),7);
        assert.equal(await page.locator('#arenaMobileFullscreenBar').isVisible(),true);
        const movedVideo=await page.locator('#viewport9x16').boundingBox();
        assert.ok(Math.abs(movedVideo.width-geometry.w)<1&&Math.abs(movedVideo.height-geometry.h)<1);
        await page.locator('#arenaPortableTestClose').tap();
        await page.locator('#arenaMobileMoreBtn').tap();
        assert.equal(await page.locator('#arenaOperatorPopover').isVisible(),true);
        await page.locator('#arenaMobileMoreBtn').tap();
        // Turning the phone in fullscreen changes the view both ways without leaving fullscreen.
        // setViewportSize also resizes the window, which headless Chrome refuses in fullscreen: turn only the emulated screen.
        const upright=page.viewportSize(),cdp=await page.context().newCDPSession(page);
        const turn=(width,height)=>cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true,screenWidth:width,screenHeight:height,
            screenOrientation:width>height?{type:'landscapePrimary',angle:90}:{type:'portraitPrimary',angle:0}});
        const view=()=>page.evaluate(()=>({full:document.fullscreenElement===document.documentElement,focus:monitorFocus,
            wide:document.getElementById('viewport16x9').getBoundingClientRect().width,tall:document.getElementById('viewport9x16').getBoundingClientRect().width}));
        await turn(upright.height,upright.width);await page.waitForFunction(()=>monitorFocus==='16:9');
        const turned=await view();assert.ok(turned.full&&turned.wide>0&&turned.tall===0,JSON.stringify(turned));
        await turn(upright.width,upright.height);await page.waitForFunction(()=>monitorFocus==='9:16');
        const back=await view();assert.ok(back.full&&back.tall>0&&back.wide===0,JSON.stringify(back));
        // The phone's own way out also closes the match view.
        await page.evaluate(()=>document.exitFullscreen());
        await page.waitForFunction(()=>!document.fullscreenElement&&!document.documentElement.classList.contains('arena-mobile-theater'));
        await page.locator('#arenaPortableFullscreen').tap();
        await page.waitForFunction(()=>!!document.fullscreenElement&&document.documentElement.classList.contains('arena-mobile-theater'));
        await page.locator('#arenaPortableFullscreen').tap();
        await page.waitForFunction(()=>!document.fullscreenElement&&!document.documentElement.classList.contains('arena-mobile-theater'));
        await cdp.detach();await page.setViewportSize(upright);
        // The drawer is remounted on the next animation frame after fullscreenchange.
        await page.waitForFunction(()=>document.getElementById('arenaPortableTestDrawer')?.parentElement===document.body,null,{timeout:5000});
    });
    await check('16:9-only view hides 9:16 on the wide mobile HTML, and switching restores both',async()=>{
        await page.setViewportSize({width:1856,height:824});
        const cases=[
          ['16:9',true,false],
          ['9:16',false,true],
          ['dual',true,true],
          ['16:9',true,false]
        ];
        for(const [focus,show16,show9] of cases){
            await page.evaluate(mode=>setMonitorFocus(mode),focus);
            await page.waitForTimeout(80);
            const result=await page.evaluate(()=>{
                const grid=document.getElementById('dualMonitorsGrid');
                const horizontal=document.getElementById('card-16x9');
                const portrait=document.getElementById('card-9x16');
                const visible=node=>getComputedStyle(node).display!=='none'&&node.getBoundingClientRect().width>0;
                return {focus:grid.dataset.focus,horizontal:visible(horizontal),portrait:visible(portrait),
                    horizontalHidden:horizontal.hidden,portraitHidden:portrait.hidden};
            });
            assert.equal(result.focus,focus,JSON.stringify(result));
            assert.equal(result.horizontal,show16,JSON.stringify(result));
            assert.equal(result.portrait,show9,JSON.stringify(result));
            assert.equal(result.horizontalHidden,!show16,JSON.stringify(result));
            assert.equal(result.portraitHidden,!show9,JSON.stringify(result));
        }
        if(output)await page.screenshot({path:join(output,'mobile-wide-only-16x9.png')});
        await page.setViewportSize({width:390,height:844});
        await page.evaluate(()=>setMonitorFocus('9:16'));
        assert.equal(await page.locator('#card-16x9').isVisible(),false);
        assert.equal(await page.locator('#card-9x16').isVisible(),true);
    });
    await check('phone rotation keeps floating buttons and tests within the active capture',async()=>{
        await page.setViewportSize({width:844,height:390});
        await page.evaluate(()=>{setMonitorFocus('16:9');ArenaPortable.start({count:12,join:true});renderBothScreensSimultaneously();});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        const landscape=await page.evaluate(()=>({size:[canvas16.width,canvas16.height,canvas9.width,canvas9.height],view16:arenaMobileView16W}));
        // v0.93: sideways the fight fills the whole screen, so the 16:9 capture widens to the screen's shape (800 to 1500 world px).
        assert.ok(landscape.view16>=800&&landscape.view16<=1500,JSON.stringify(landscape));
        assert.deepEqual(landscape.size,[Math.round(720*landscape.view16/540),720,1,1]);
        assert.equal(await page.locator('#touchJoystick').count(),1);
        assert.equal(await page.locator('#arenaMobileMoreBtn').isVisible(),true);
        const bar=await page.locator('#arenaMobileFloating').boundingBox();assert.ok(bar.y+bar.height<=391);
        await page.evaluate(()=>ArenaMobileTouch.openTests(true));
        assert.equal(await page.locator('#arenaPortableTestDrawer').evaluate(n=>n.parentElement===document.body),true);
        await page.evaluate(()=>ArenaMobileTouch.openTests(false));
        if(output)await page.screenshot({path:join(output,'mobile-landscape.png')});
        await page.locator('#arenaMobileMatchShortcut').tap();await page.locator('#arenaPortableQuick').tap();
        assert.equal(await page.locator('#arenaPortableSetup').isVisible(),true);
        await page.locator('#arenaPortableClose').tap();assert.equal(await page.evaluate(()=>isGamePaused),false);
    });
    await check('profile settings survive reopening the downloaded file',async()=>{
        await page.waitForFunction(()=>!arenaMobileHistoryBackPending);
        const stored=await page.evaluate(()=>{ArenaPortable.setResolution(540);setArenaRuntimeOption('renderFps',60);return JSON.parse(localStorage.getItem(ARENA_PORTABLE_KEY));});assert.equal(stored.resolution,540);
        // A history step started by the menu can abort the first reload in headless Chrome; the file is then reloaded once more.
        await page.reload({waitUntil:'load'}).catch(async error=>{if(!/ERR_ABORTED|frame was detached/.test(String(error)))throw error;await page.reload({waitUntil:'load'});});
        await page.waitForFunction(()=>window.ArenaMobileTouch&&window.ArenaPortable&&document.getElementById('arenaPortableSetup')&&!document.getElementById('arenaPortableSetup').hidden);
        assert.equal(await page.locator('#arenaPortableResolution').inputValue(),'540',JSON.stringify(await page.evaluate(()=>({profile:ArenaPortable.getProfile(),stored:JSON.parse(localStorage.getItem(ARENA_PORTABLE_KEY)),ready:document.readyState,origin:location.origin}))));assert.equal(await page.locator('#arenaPortableFps').inputValue(),'60');
        assert.equal(await page.locator('#arenaPortableNotice').isVisible(),false);
        assert.equal(await page.locator('input[name="arenaPortableMode"][value="player"]').isChecked(),true);
        // v0.59.1: Modo espectador was on before the reload; the phone still reopens at the title screen.
        assert.equal(await page.evaluate(()=>ArenaPortable.getProfile().streamerTools),false);
        assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('arena-mobile-game')),true);
        assert.equal(await page.locator('#arenaGameTitle').isVisible(),true);
    });
    await check('returning from another app resets the wall clock without changing a manual pause',async()=>{
        const clock=await page.evaluate(()=>{
            isGamePaused=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));
            const hidden=arenaPortableSuspended;gameLoop(900000);
            Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'));
            return {hidden,suspended:arenaPortableSuspended,previousFrameTime,simulationAccumulator,paused:isGamePaused};
        });
        assert.deepEqual(clock,{hidden:true,suspended:false,previousFrameTime:null,simulationAccumulator:0,paused:true});
    });
    await check('no network request is needed for scripts, fonts, styles or gameplay',async()=>assert.deepEqual(network,[]));
    await context.close();
    const denied=await browser.newContext({viewport:{width:360,height:740},hasTouch:true,isMobile:true,offline:true});
    const fallback=await denied.newPage();fallback.on('pageerror',e=>errors.push(e.stack));
    await fallback.addInitScript(classicStartScript);
    await fallback.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage denied','SecurityError');}});});
    await fallback.goto(pathToFileURL(build.path).href,{waitUntil:'load'});
    await check('still runs with blocked file storage and on a narrow phone',async()=>{
        await fallback.locator('#arenaGamePlay').tap();await fallback.locator('#arenaRosterRules [data-rule-more]').tap();await fallback.locator('#arenaRosterMore').tap();
        await fallback.locator('#arenaPortableFighter').tap();await fallback.locator('[data-roster-pick="titan:1"]').tap();
        await fallback.locator('#arenaRosterLookBtn').tap();await fallback.locator('[data-roster-look="2"]').tap();await fallback.locator('#arenaGameRosterClose').tap();
        await fallback.locator('#arenaPortableStart').tap();await fallback.waitForTimeout(150);
        const state=await fallback.evaluate(()=>ArenaLive.getState());assert.equal(state.phase,'COMBAT');assert.equal(state.fighterBodies,12);assert.ok(state.simulationTick>0);
        assert.equal(await fallback.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    });
    await check('v0.58 game pause menu: continue, options and back to the title',async()=>{
        assert.equal(await fallback.evaluate(()=>ArenaPortable.getProfile().mode),'player');
        assert.equal(await fallback.evaluate(()=>arenaProtaSkin),1);
        assert.equal(await fallback.evaluate(()=>arenaProtaLook),2);
        assert.equal(await fallback.locator('#arenaMobilePause').isVisible(),true);
        assert.equal(await fallback.locator('#arenaMobileMoreBtn').isVisible(),false);
        await fallback.locator('#arenaMobilePause').tap();
        assert.equal(await fallback.locator('#arenaGamePause').isVisible(),true);
        assert.equal(await fallback.evaluate(()=>ArenaLive.getState().paused),true);
        await fallback.locator('#arenaGameResume').tap();
        assert.equal(await fallback.locator('#arenaGamePause').isVisible(),false);
        assert.equal(await fallback.evaluate(()=>ArenaLive.getState().paused),false);
        await fallback.locator('#arenaMobilePause').tap();
        await fallback.locator('#arenaGamePauseOptions').tap();
        assert.equal(await fallback.locator('#arenaGameOptions').isVisible(),true);
        await fallback.locator('[data-game-touch="touch"]').tap();
        assert.equal(await fallback.evaluate(()=>ArenaPortable.getProfile().touchMode),'touch');
        await fallback.locator('#arenaGameOptionsClose').tap();
        await fallback.locator('#arenaGameExit').tap();
        assert.equal(await fallback.locator('#arenaGameTitle').isVisible(),true);
        assert.equal(await fallback.locator('#arenaPortableSetup').isHidden(),false);
    });
    await check('v0.61 a finished match shows the game result instead of the LIVE victory screen',async()=>{
        await fallback.locator('#arenaGamePlay').tap();
        await fallback.locator('#arenaRosterStart').tap();await fallback.waitForTimeout(150);
        await fallback.evaluate(()=>triggerVictoryScreen(fighters.find(f=>f.isStreamer)));
        assert.equal(await fallback.locator('#arenaGameResult').isVisible(),true);
        assert.equal(await fallback.locator('#arenaGameResultTitle').innerText(),'¡GANASTE!');
        for(const id of ['victoryOverlay9','victoryOverlay16'])assert.equal(await fallback.locator('#'+id).isVisible(),false,id);
        await fallback.locator('#arenaGameResultRematch').tap();await fallback.waitForTimeout(150);
        assert.equal(await fallback.locator('#arenaGameResult').isVisible(),false);
        assert.equal(await fallback.evaluate(()=>ArenaLive.getState().phase),'COMBAT');
    });
    await denied.close();
    // v1.11: Nueva partida takes the shape of the window (PC, monitor or phone on its side).
    const desk=await browser.newContext({viewport:{width:1366,height:768},offline:true}),deskPage=await desk.newPage();deskPage.on('pageerror',e=>errors.push(e.stack));
    await deskPage.addInitScript(classicStartScript);
    await deskPage.goto(pathToFileURL(build.path).href,{waitUntil:'load'});
    await deskPage.waitForFunction(()=>document.getElementById('arenaPortableSetup')&&typeof arenaPortableFitSetup==='function');
    await check('v1.11 Nueva partida fits every window: wide in two columns and scaled, upright as always',async()=>{
        await deskPage.evaluate(()=>{arenaGameShowTitle(false);arenaPortableOpen();});
        const look=()=>deskPage.evaluate(()=>{const host=document.getElementById('arenaPortableSetup'),card=host.querySelector('.arena-portable-card'),r=card.getBoundingClientRect(),
            box=q=>host.querySelector(q).getBoundingClientRect(),classes=box('#arenaPortableFighter'),counts=box('.arena-portable-chips'),start=box('#arenaPortableStart');
            return {wide:host.classList.contains('is-wide'),zoom:Number(card.style.zoom)||1,width:r.width,
                inside:r.top>=0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&start.bottom<=r.bottom&&host.scrollHeight<=host.clientHeight+1&&card.scrollHeight<=card.clientHeight+1,
                beside:counts.left>=classes.right,below:counts.top>=classes.bottom,startLines:start.height};});
        const zooms=[];
        for(const [width,height] of [[667,375],[844,390],[1024,600],[1024,768],[1366,768],[1920,1080],[2560,1080],[3840,2160]]){
            await deskPage.setViewportSize({width,height});await deskPage.waitForTimeout(120);
            const seen=await look(),at=`${width}x${height} ${JSON.stringify(seen)}`;
            assert.ok(seen.wide&&seen.beside&&seen.inside,at);zooms.push(seen.zoom);
        }
        assert.ok(zooms[0]>.9,'a small phone on its side barely shrinks');
        assert.ok(zooms[4]>1.2&&zooms[5]>zooms[4]&&zooms[7]>zooms[5],'it grows with the monitor: '+zooms);
        await deskPage.setViewportSize({width:575,height:971});await deskPage.waitForTimeout(120);
        const upright=await look();assert.ok(!upright.wide&&upright.below&&upright.zoom===1&&Math.round(upright.width)===460,JSON.stringify(upright));
        await deskPage.setViewportSize({width:1366,height:768});await deskPage.waitForTimeout(120);
        await deskPage.locator('.arena-mobile-mode-choice',{has:deskPage.locator('input[value="director"]')}).first().click();await deskPage.waitForTimeout(120);
        assert.ok(await deskPage.evaluate(()=>{const r=document.querySelector('.arena-portable-card').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}),'Modo espectador fits too');
        await deskPage.locator('.arena-mobile-mode-choice',{has:deskPage.locator('input[value="player"]')}).first().click();
        await deskPage.locator('#arenaPortableFighter').click();await deskPage.locator('[data-roster-pick="ninja:1"]').click();await deskPage.locator('#arenaGameRosterClose').click();await deskPage.locator('[data-portable-count="4"]').click();
        await deskPage.locator('#arenaPortableStart').click();await deskPage.waitForTimeout(150);
        assert.deepEqual(await deskPage.evaluate(()=>[ArenaLive.getState().phase,fighters.length,fighters.find(f=>f.isStreamer).archetypeKey]),['COMBAT',4,'ninja']);
    });
    await desk.close();
    // v0.98 friends room: a stand-in server answers like Supabase Realtime, so nothing leaves the test.
    const friends=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,offline:true});
    const roomPage=await friends.newPage();roomPage.on('pageerror',e=>errors.push(e.stack));
    await roomPage.addInitScript(classicStartScript);
    await roomPage.addInitScript(()=>{
        window.__roomSent=[];
        window.WebSocket=class{
            constructor(url){this.url=url;this.readyState=0;setTimeout(()=>{this.readyState=1;this.onopen?.();},5);}
            send(text){const msg=JSON.parse(text);window.__roomSent.push(msg);
                const reply=data=>setTimeout(()=>this.onmessage?.({data:JSON.stringify(data)}),5);
                if(msg.event==='phx_join'){this.key=msg.payload.config.presence.key;reply({topic:msg.topic,event:'phx_reply',ref:msg.ref,payload:{status:'ok'}});}
                if(msg.event==='presence')reply({topic:msg.topic,event:'presence_state',payload:{[this.key]:{metas:[{...msg.payload.payload,phx_ref:'me'}]},amigo:{metas:[{name:'Ana',cls:'ninja',skin:1,look:0,at:1,rules:'1v1|2|time|90|false|full|1|auto|500|1|1|1|true|off|false',phx_ref:'ana',...window.__ana}]}}});}
            close(){this.readyState=3;this.onclose?.();}
        };
    });
    await roomPage.goto(pathToFileURL(build.path).href+'?sala=tigrerojo27&clave=hola',{waitUntil:'load'});
    await check('v0.98 a room link opens the friends room ready to enter, with its name and password',async()=>{
        await roomPage.waitForSelector('#arenaGameRoom:not([hidden])');
        assert.equal(await roomPage.inputValue('#arenaRoomCodeInput'),'TIGREROJO27');
        assert.equal(await roomPage.inputValue('#arenaRoomPassword'),'hola');
        assert.ok((await roomPage.inputValue('#arenaRoomName')).length>0);
        await roomPage.fill('#arenaRoomName','Pablo');
        await roomPage.locator('#arenaRoomGo').tap();
        await roomPage.waitForSelector('#arenaRoomInside:not([hidden])');
        await roomPage.waitForFunction(()=>document.querySelectorAll('#arenaRoomPlayers li').length===2);
        assert.equal(await roomPage.locator('#arenaRoomCode').innerText(),'TIGREROJO27');
        assert.match(await roomPage.locator('#arenaRoomLock').innerText(),/🔒/);
        assert.match(await roomPage.locator('#arenaRoomPlayers').innerText(),/👑\s*Ana[\s\S]*Pablo \(tú\)/,'the first to arrive leads the room');
        const join=await roomPage.evaluate(()=>window.__roomSent.find(m=>m.event==='phx_join'));
        assert.match(join.topic,/^realtime:arena-sala-TIGREROJO27-[0-9a-f]{16}$/);
        assert.match(await roomPage.evaluate(()=>ArenaRoom.link('TIGREROJO27')),/\?sala=TIGREROJO27&clave=hola$/);
        assert.equal(await roomPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        // v1.102 · A friend sees the host's mode and rules, and cannot touch them; odd text from the network shows nothing.
        assert.equal(await roomPage.locator('#arenaNetPanel .arena-rule-stages [aria-current=true]').innerText(),'Duelo');assert.equal(await roomPage.locator('#arenaNetPanel :is(.arena-rule-stages,.arena-rule-tiles) button').count(),0);
        assert.match(await roomPage.locator('#arenaNetPanel .arena-rule-tiles').innerText(),/Luchadores\s*2[\s\S]*Tiempo\s*1:30[\s\S]*Bots\s*No[\s\S]*Vida\s*500/);
        assert.deepEqual(await roomPage.evaluate(()=>['','1v1|2','1v1|<b>|time|90|false|full|1|auto|500|1|1|1|true|off|false','x|2|time|90|false|full|1|auto|500|1|1|1|true|off|false'].map(arenaRulesRead)),[null,null,null,null]);
        await roomPage.locator('#arenaRoomLeave').tap();
        assert.equal(await roomPage.locator('#arenaRoomJoin').isVisible(),true);
        assert.match(await roomPage.inputValue('#arenaRoomCodeInput'),/^[A-Z]+[1-9][0-9]$/);
        assert.equal(await roomPage.inputValue('#arenaRoomPassword'),'');
        await roomPage.locator('#arenaRoomClose').tap();
        assert.match(await roomPage.locator('#arenaGameFriends').innerText(),/^👥\s*Multijugador$/);
    });
    await check('v1.102 Crear sala shows the mode and the rules, Unirse only asks for the room, and both fit in eight languages',async()=>{
        await roomPage.locator('#arenaGameFriends').tap();
        const seen=()=>roomPage.evaluate(()=>[arenaRoomTab,document.getElementById('arenaRoomRules').offsetWidth>0,document.getElementById('arenaRoomCodeInput').value.length>0]);
        assert.deepEqual(await seen(),['create',true,true]);await roomPage.locator('[data-room-tab=join]').tap();assert.deepEqual(await seen(),['join',false,false]);
        await roomPage.locator('[data-room-tab=create]').tap();assert.deepEqual(await seen(),['create',true,true]);
        const before=await roomPage.evaluate(()=>[arenaFixed.choice,arenaNetSize,arenaNetBots]),tile=key=>roomPage.locator('#arenaRoomRules [data-roster-rule='+key+']');
        await roomPage.evaluate(()=>{arenaNetSetSize(4);arenaNetSetBots(true);arenaRulesChanged();});
        await roomPage.locator('#arenaRoomRules [data-rule-stage="1v1"]').tap();assert.match(await tile('seats').innerText(),/2$/);assert.equal(await tile('seats').isDisabled(),true);
        await roomPage.locator('#arenaRoomRules [data-rule-stage=smash]').tap();assert.match(await tile('seats').innerText(),/4$/);
        await tile('bots').focus();await roomPage.keyboard.press('Enter');assert.equal(await roomPage.evaluate(()=>arenaNetBots),false);
        // v1.110 · The same Opciones avanzadas, without Modo espectador, and back to the room.
        await roomPage.locator('#arenaRoomRules [data-rule-more]').tap();assert.equal(await roomPage.locator('#arenaRosterMore').isVisible(),false);const hp=await roomPage.evaluate(()=>arenaCombatRules.maxHp);
        await roomPage.locator('[data-advanced=maxHp] [data-step="1"]').tap();assert.equal(await roomPage.evaluate(()=>arenaCombatRules.maxHp),hp+20);await roomPage.evaluate(hp=>{setArenaCombatRule('maxHp',hp);arenaRulesChanged();},hp);
        await roomPage.locator('#arenaAdvancedClose').tap();assert.equal(await roomPage.locator('#arenaRoomRules').isVisible(),true);
        const size=roomPage.viewportSize();
        for(const view of [{width:360,height:640},{width:740,height:360}]){
            await roomPage.setViewportSize(view);await roomPage.waitForTimeout(80);
            assert.deepEqual(await roomPage.evaluate(()=>{const out=[];
                for(const lang of ['es','en','fr','de','zh','ja','pt','it']){setLanguage(lang);arenaMobileLocalizeAll();
                    for(const n of document.querySelectorAll('#arenaRoomRules :is(b,small,.arena-rule-stages button),#arenaRoomGo,[data-room-tab]'))if(n.offsetWidth&&n.scrollWidth>n.clientWidth+1)out.push(lang+': '+n.textContent);
                    const go=document.getElementById('arenaRoomGo').getBoundingClientRect(),back=document.getElementById('arenaRoomClose').getBoundingClientRect();if(go.bottom>back.top+1)out.push(lang+': Crear sala is covered');}
                setLanguage('es');arenaMobileLocalizeAll();return out;}),[],view.width+'x'+view.height);
        }
        await roomPage.setViewportSize(size);await roomPage.evaluate(([stage,seats,bots])=>{setArenaFixedStage(stage);arenaNetSetSize(seats);arenaNetSetBots(bots);},before);await roomPage.locator('#arenaRoomClose').tap();
    });
    await check('v1.112 by teams, each one taps a team in the room, bots fill the rest and a team without rivals cannot start',async()=>{
        const before=await roomPage.evaluate(()=>{const was=[arenaFixed.choice,arenaNetBots];setArenaFixedStage('rotate');arenaNetSetBots(true);setArenaSquads({on:true,size:'2x2'});arenaRoomShow(true);return was;});
        await roomPage.fill('#arenaRoomCodeInput','TIGREROJO27');await roomPage.locator('#arenaRoomGo').tap();await roomPage.waitForFunction(()=>arenaRoomList.length===2);
        assert.equal(await roomPage.locator('#arenaRoomSquads').isVisible(),false,'the host here is Ana, with her own rules');
        // What the room hears from Ana: first she leads by teams, then she arrives after me and I lead.
        const people=ana=>roomPage.evaluate(async ana=>{window.__ana=ana;arenaRoom.update({nudge:Math.random()});await new Promise(go=>setTimeout(go,60));return [...document.querySelectorAll('#arenaRoomSquads section')].map(s=>s.innerText.replace(/\s+/g,' ').trim());},ana);
        const led=await people({rules:'smash|8|time|90|true|full|1|auto|500|1|1|1|true|4x3|true'});assert.equal(led.length,4);assert.match(led[0],/^Azules 1\/3 .*Ana/);assert.match(led[3],/^Amarillos 0\/3 \+ 3 bots$/);
        assert.match(await roomPage.locator('#arenaNetPanel .arena-rule-tiles').innerText(),/Equipos\s*4 de 3[\s\S]*Daño entre compañeros\s*Sí/);
        const seats=await people({at:9e15});assert.equal(seats.length,2);assert.match(seats[0],/^Azules 1\/2 .*\(tú\).*\+ 1 bot$/);assert.match(seats[1],/^Rojos 1\/2 Ana .*\+ 1 bot$/);
        await roomPage.locator('#arenaRoomSquads [data-squad=red]').tap();
        assert.equal(await roomPage.evaluate(()=>window.__roomSent.filter(m=>m.event==='presence').at(-1).payload.payload.team),'red');
        await roomPage.waitForFunction(()=>arenaRoom.members().find(m=>m.key===arenaRoom.self).team==='red');
        const both=await people({at:9e15,team:'red'});assert.match(both[0],/^Azules 0\/2 \+ 2 bots$/);assert.match(both[1],/^Rojos 2\/2 /);
        assert.deepEqual(await roomPage.evaluate(()=>{arenaNetSetBots(false);arenaNetRender();return [document.getElementById('arenaNetStart').disabled,arenaRulesRead(arenaRulesText()).squads];}),[true,'2x2']);
        await roomPage.locator('#arenaRoomLeave').tap();await roomPage.evaluate(([stage,bots])=>{window.__ana={};setArenaFixedStage(stage);arenaNetSetBots(bots);setArenaSquads({on:false,size:'2x3'});arenaRulesChanged();},before);await roomPage.locator('#arenaRoomClose').tap();
    });
    await check('v1.99 one touch on Invitar a un amigo opens a room and shares its link; without a share sheet the link is copied',async()=>{
        await roomPage.evaluate(()=>{window.__shared=[];window.__copied=[];window.__shareError=null;
            Object.defineProperty(navigator,'share',{configurable:true,value:data=>{window.__shared.push({...data,touch:navigator.userActivation?.isActive});return window.__shareError?Promise.reject(new DOMException('no',window.__shareError)):Promise.resolve();}});
            Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copied.push(text);}}});});
        await roomPage.locator('#arenaGameInvite').tap();await roomPage.waitForSelector('#arenaRoomInside:not([hidden])');
        const first=await roomPage.evaluate(()=>({shared:window.__shared,copied:window.__copied,code:ArenaRoom.state().code,locked:ArenaRoom.state().locked,link:ArenaRoom.link(ArenaRoom.state().code)}));
        assert.equal(first.shared.length,1);assert.equal(first.shared[0].url,first.link);assert.ok(first.link.endsWith('?sala='+first.code));assert.equal(first.shared[0].touch,true);assert.equal(first.locked,false);assert.deepEqual(first.copied,[]);
        // Closing the share sheet copies nothing; the same room is shared again, from the title and from the room.
        await roomPage.evaluate(()=>{window.__shareError='AbortError';});await roomPage.locator('#arenaRoomShare').tap();
        await roomPage.locator('#arenaRoomClose').tap();await roomPage.locator('#arenaGameInvite').tap();
        assert.deepEqual(await roomPage.evaluate(()=>[window.__shared.map(s=>s.url),window.__copied]),[[first.link,first.link,first.link],[]]);
        await roomPage.evaluate(()=>{window.__shareError='NotAllowedError';});await roomPage.locator('#arenaRoomShare').tap();
        await roomPage.waitForFunction(()=>window.__copied.length===1);
        await roomPage.evaluate(()=>{Object.defineProperty(navigator,'share',{configurable:true,value:undefined});});
        await roomPage.locator('#arenaRoomClose').tap();await roomPage.locator('#arenaGameInvite').tap();await roomPage.waitForFunction(()=>window.__copied.length===2);
        assert.deepEqual(await roomPage.evaluate(()=>window.__copied),[first.link,first.link]);assert.equal(await roomPage.locator('#arenaRoomShare').isVisible(),false);assert.equal(await roomPage.locator('#arenaRoomCopy').innerText(),'¡Copiado!');
        await roomPage.locator('#arenaRoomLeave').tap();await roomPage.locator('#arenaRoomClose').tap();
    });
    await friends.close();assert.deepEqual(errors,[]);
    if(output)await writeFile(join(output,'mobile-validation.json'),JSON.stringify({build,checks,samples,network,errors,environment:'Chromium software rendering; touch and phone viewport emulation, not a physical phone or GPU'},null,2));
    console.log(JSON.stringify({checks:checks.length,errors:errors.length,networkRequests:network.length,samples},null,2));
}finally{await browser.close();await rm(temporary,{recursive:true,force:true});}
