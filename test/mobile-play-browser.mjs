// Modo Juego in a real page: path, training, difficulty, fighters, progress and menus with a controller or the keyboard.
import {fullLobbyScript} from './browser-test-env.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {buildMobile} from '../tools/build-mobile.mjs';
const dir=await mkdtemp(join(tmpdir(),'arena-mobile-play-'));
const options={headless:true,args:['--disable-gpu']};
if(process.env.ARENA_BROWSER_EXECUTABLE)options.executablePath=process.env.ARENA_BROWSER_EXECUTABLE;
if(process.env.ARENA_BROWSER_LIBRARY_PATH)options.env={...process.env,LD_LIBRARY_PATH:process.env.ARENA_BROWSER_LIBRARY_PATH};
const browser=await chromium.launch(options),checks=[],errors=[];
const check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS',name);};
const visible=(page,id)=>page.evaluate(id=>document.getElementById(id)?.hidden===false,id);
const ready=async page=>{await page.waitForFunction(()=>window.ArenaPlay&&document.getElementById('arenaGameTitle')?.hidden===false&&document.getElementById('arenaGamePathBtn'));await page.waitForTimeout(120);};
const finish=(page,won)=>page.evaluate(won=>{
    const me=fighters.find(f=>f.isStreamer),rivals=fighters.filter(f=>!f.isStreamer);
    if(won){for(const r of rivals){r.eliminated=true;r.hp=0;}me.kills=rivals.length;}else{me.eliminated=true;me.hp=0;}
    const winner=won?me:rivals[0];triggerVictoryScreen(winner,ArenaCore.result(fighters,winner,{eliminations:[]}));
},won);
try{
    const build=await buildMobile(join(dir,'mobile.html')),url=pathToFileURL(build.path).href,blank=pathToFileURL(join(dir,'blank.html')).href;await writeFile(join(dir,'blank.html'),'<!doctype html><title>Arena Live</title>');
    const open=async(viewport,init,saved)=>{
        const context=await browser.newContext({viewport,isMobile:viewport.width<1000,hasTouch:viewport.width<1000,offline:true}),page=await context.newPage();
        page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});
        await page.addInitScript(fullLobbyScript);if(init)await page.addInitScript(init);
        // Saved data is written from a page that is already open: from an init script Chrome sometimes loses the whole file:// storage.
        if(saved){await page.goto(blank,{waitUntil:'load'});await page.evaluate(saved);}
        await page.goto(url,{waitUntil:'load'});await ready(page);return {context,page};
    };
    await check('v1.112.1 Rotar by teams: always from the Arena, to Smash with half left and to the duel with two',async()=>{
        const {context,page}=await open({width:844,height:390});
        for(const [size,total,smash] of [['2x2',4,3],['2x3',6,3],['2x4',8,4],['2x6',12,6],['4x3',12,6]]){
            await page.evaluate(size=>{arenaGameOpenSetup();setArenaFixedStage('rotate');setArenaSquads({on:true,size});arenaGameSetRule('lives',1);arenaRulesChanged();},size);
            await page.locator('#arenaPortableStart').tap();
            const seen=await page.evaluate(()=>{isGamePaused=true;const out=[fighters.length+activeMode],me=arenaPlayMe();let was=activeMode;
                // One of each team falls by turns, and the last two are rivals.
                for(let i=0;fighters.filter(f=>!f.eliminated).length>2;i++){const sides=[...new Set(fighters.map(f=>f.side))].reverse(),up=fighters.filter(f=>!f.eliminated&&f!==me&&f.side===sides[i%sides.length]);
                    const last=new Set(fighters.filter(f=>!f.eliminated).map(f=>f.side)).size===2&&up.length===1&&up[0].side!==me.side;if(!up.length||last)continue;
                    handleFighterKO(up[0],fighters.find(f=>!f.eliminated&&f.side!==up[0].side));if(activeMode!==was)out.push(fighters.filter(f=>!f.eliminated).length+(was=activeMode));}
                return out;});
            assert.deepEqual(seen,[total+'iso',smash+'smash','21v1'],size);
        }
        await context.close();
    });
    await check('v1.112 Por equipos: sizes, the start of each team, the whole team wins and a duel goes by turns',async()=>{
        const {context,page}=await open({width:844,height:390});await page.evaluate(()=>{setLanguage('es');arenaMobileLocalizeAll();});
        await page.locator('#arenaGamePlay').tap();const side=key=>page.locator('#arenaPortablePlay [data-rule-sides="'+key+'"]'),tile=page.locator('#arenaPortablePlay [data-roster-rule=count]');
        assert.equal(await side('off').getAttribute('aria-pressed'),'true');assert.equal(await tile.isVisible(),false);assert.equal(await page.locator('[data-portable-count="4"]').isVisible(),true);
        for(const [count,text] of [[12,/^Equipos\s+6 vs 6$/],[4,/2 vs 2$/],[8,/4 vs 4$/]]){await side('off').tap();await page.evaluate(n=>{arenaGameSetCount(n);arenaRulesChanged();},count);await side('on').tap();assert.match(await tile.innerText(),text,'the same number of fighters');}
        await tile.focus();await page.keyboard.press('Enter');assert.match(await tile.innerText(),/6 vs 6$/);await page.keyboard.press('Enter');assert.match(await tile.innerText(),/4 de 3$/);
        await page.locator('#arenaPortableRotation [data-stage="1v1"]').tap();assert.match(await tile.innerText(),/3 vs 3$/,'a duel is between two teams');
        await page.locator('#arenaPortableRotation [data-stage=smash]').tap();assert.match(await tile.innerText(),/4 de 3$/);
        await page.locator('#arenaPortablePlay [data-rule-more]').tap();const mates=page.locator('[data-advanced=mates]');assert.equal(await mates.locator('[data-pick="0"]').getAttribute('aria-pressed'),'true');
        await mates.locator('[data-pick="1"]').tap();assert.equal(await page.evaluate(()=>arenaSquads.hurt),true);await page.locator('#arenaAdvancedReset').tap();assert.equal(await page.evaluate(()=>arenaSquads.hurt),false);await page.locator('#arenaAdvancedClose').tap();
        await page.evaluate(()=>{arenaGameSetRule('lives',1);});await page.locator('#arenaPortableStart').tap();
        const smash=await page.evaluate(()=>{isGamePaused=true;const by=ARENA_SQUADS.map(s=>fighters.filter(f=>f.side===s.key));return {n:by.map(t=>t.length),me:arenaPlayMe().side,mode:activeMode,order:by.every((t,i)=>!i||Math.min(...t.map(f=>f.x))>Math.max(...by[i-1].map(f=>f.x))-60),
            mates:canFighterAttack(by[0][0],by[0][1]),rival:canFighterAttack(by[0][0],by[1][0])};});
        assert.deepEqual(smash,{n:[3,3,3,3],me:'blue',mode:'smash',order:true,mates:false,rival:true});
        await page.waitForFunction(()=>document.querySelectorAll('#arenaSquadBar16:not([hidden])>span').length===4);
        const end=await page.evaluate(()=>{const me=arenaPlayMe(),foes=fighters.filter(f=>f.side!=='blue'),mate=fighters.find(f=>f.side==='blue'&&f!==me);handleFighterKO(me,foes[0]);for(const f of foes)handleFighterKO(f,mate);return {over:koSequenceActive,left:fighters.filter(f=>!f.eliminated).length,winner:pendingArenaResult.winner.side,top:pendingArenaResult.standings.slice(0,3).map(f=>f.side).join()};});
        assert.deepEqual(end,{over:true,left:2,winner:'blue',top:'blue,blue,blue'});
        await page.evaluate(()=>{isGamePaused=false;});await page.waitForFunction(()=>!document.getElementById('arenaGameResult').hidden,null,{timeout:9000});
        assert.equal(await page.locator('#arenaGameResultTitle').innerText(),'¡GANASTE!');assert.match(await page.locator('#arenaGameResultLine').innerText(),/Ganan los Azules/);
        await page.evaluate(()=>{setArenaFixedStage('1v1');setArenaSquads({size:'2x2'});arenaGameSetRule('lives',2);});await page.locator('#arenaGameResultRematch').tap();
        const duel=await page.evaluate(()=>{isGamePaused=true;const up=()=>fighters.filter(f=>!f.eliminated).map(f=>f.side+(f.isStreamer?'*':'')).sort().join(),out=[up(),fighters.length],me=arenaPlayMe(),foe=fighters.find(f=>f.side==='red'&&!f.eliminated);
            handleFighterKO(me,foe);out.push(up(),document.documentElement.dataset.mobileProta,me.benched,me.joinsUsed,arenaSquadStanding('blue'));
            arenaSimulationTick+=200;arenaPlayReturnsTick();out.push(up());handleFighterKO(fighters.find(f=>f.side==='blue'&&!f.eliminated),foe);arenaSimulationTick+=200;arenaPlayReturnsTick();out.push(up(),koSequenceActive);return out;});
        assert.deepEqual(duel,['blue*,red',4,'red','back',true,2,2,'blue,red','blue*,red',false]);
        await context.close();
    });
    // ----- v1.45 · Starting values of the phone -----
    await check('v1.100 a phone, Modo Juego on a PC and the LIVE start with the same settings, in the language of the system',async()=>{
        const read=page=>page.evaluate(()=>[arenaPortableProfile.count,arenaPortableProfile.resolution,arenaRuntime.quality,arenaRuntime.specialSource,autoAudienceRate,rejoinRuleMode,MAX_OPPORTUNITIES,showCombatNumbers,showPowerText,showEventIcons,showStatusIcons,currentLanguage]);
        const phone=[4,1080,'high','both',1,'3_lives',2,false,false,false,false];
        for(const [languages,expected] of [[['es-BO'],'es'],[['ru-RU','pt-BR'],'pt'],[['ru-RU'],'en']]){
            const {context,page}=await open({width:390,height:844},`Object.defineProperty(navigator,'languages',{get:()=>${JSON.stringify(languages)}})`);
            assert.deepEqual(await read(page),[...phone,expected]);await context.close();
        }
        for(const [languages,expected] of [[['es-BO'],'es'],[['ru-RU'],'en']]){
            const desk=await open({width:1366,height:768},`Object.defineProperty(navigator,'languages',{get:()=>${JSON.stringify(languages)}})`);assert.deepEqual(await read(desk.page),[...phone,expected]);await desk.context.close();
        }
        // The LIVE: the same values, with Entrada libre for the audience. A PC that held the old factory follows once; the rest stays.
        for(const old of [false,true]){
            const context=await browser.newContext({viewport:{width:1366,height:768},offline:true}),page=await context.newPage(),live=async()=>{await page.goto(new URL('../index.html',import.meta.url).href,{waitUntil:'load'});await page.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized);};
            const now=()=>page.evaluate(()=>[arenaRuntime.quality,arenaRuntime.specialSource,autoAudienceRate,rejoinRuleMode,MAX_OPPORTUNITIES,arenaCombatRules.movement,showPowerText,arenaCombatRules.maxHp,gamePace]);
            if(old){await page.goto(blank);await page.evaluate(()=>{for(const k of ['arenaLiveStartDefaultsV067','arenaLiveStartDefaultsV127','arenaLiveLivesV183'])localStorage.setItem(k,'1');
                for(const [k,v] of Object.entries({arenaLiveRuntimeV1:{specialSource:'commands',quality:'balanced'},arenaLiveMatchV1:{lives:3,rate:4,pace:1},arenaLiveCombatRulesV04:{movement:.75,maxHp:500},arenaLiveCombatDisplayV1:{powerText:true}}))localStorage.setItem(k,JSON.stringify(v));});}
            await live();assert.deepEqual(await now(),old?['balanced','both',1,'free',2,1.25,false,500,1]:['high','both',1,'free',2,1.25,false,360,.75]);
            if(old){await page.evaluate(()=>{setAutoAudienceRate(4);setArenaCombatRule('movement',.75);setCombatDisplayOption('powerText',true);});await page.waitForTimeout(1500);await live();
                assert.deepEqual(await now(),['balanced','both',4,'free',2,.75,true,500,1],'chosen by hand, it stays');}
            await context.close();
        }
        // v1.91 · A PC with the old factory follows once; what is chosen later, and any other language, stays.
        for(const [saved,expected] of [['en','de'],['fr','fr']]){
            const before=await open({width:1366,height:768},`Object.defineProperty(navigator,'languages',{get:()=>['de-DE']})`,`if(!localStorage.getItem('seeded')){for(const k of ['arenaLiveStartDefaultsV067','arenaLiveStartDefaultsV127','seeded'])localStorage.setItem(k,'1');localStorage.setItem('arenaLiveLanguage','${saved}');localStorage.setItem('arenaLiveCombatDisplayV1','{"numbers":true,"powerText":true,"eventIcons":true,"names":false}');}`);
            const now=()=>before.page.evaluate(()=>[showCombatNumbers,showPowerText,showEventIcons,showFighterNames,currentLanguage]);
            assert.deepEqual(await now(),[false,false,false,false,expected]);
            await before.page.evaluate(()=>{setCombatDisplayOption('numbers',true);setCombatDisplayOption('powerText',true);setLanguage('en');});await before.page.waitForTimeout(1200);
            await before.page.reload({waitUntil:'load'});await ready(before.page);assert.deepEqual(await now(),[true,true,false,false,'en']);await before.context.close();
        }
        // v1.83 · A PC that kept the old factory life follows the new one once; a life chosen By lives stays.
        for(const [rule,expected] of [['free',2],['3_lives',1]]){
            const kept=await open({width:1366,height:768},null,`if(!localStorage.getItem('seeded')){for(const k of ['arenaLiveStartDefaultsV067','arenaLiveStartDefaultsV127','arenaLiveEditionSplitV142','seeded'])localStorage.setItem(k,'1');localStorage.setItem('arenaLiveRejoinModeV1Juego','${rule}');localStorage.setItem('arenaLiveMatchV1Juego','{"lives":1}');}`);
            assert.equal(await kept.page.evaluate(()=>MAX_OPPORTUNITIES),expected);
            await kept.page.evaluate(()=>{setRejoinRuleMode('3_lives');setPlayerLives(1);setRejoinRuleMode('free');});await kept.page.waitForTimeout(1200);
            await kept.page.reload({waitUntil:'load'});await ready(kept.page);assert.equal(await kept.page.evaluate(()=>MAX_OPPORTUNITIES),1);await kept.context.close();
        }
        // A phone that already played: only what still held the old factory value changes, and only once.
        const old=()=>{const set=(k,v)=>localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));
            for(const k of ['arenaLiveStartDefaultsV067','arenaLiveStartDefaultsV127','arenaLiveEditionSplitV142'])set(k,'1');
            set('arenaLiveLanguage','fr');set('arenaLiveRejoinModeV1Juego','free');set('arenaLivePortableV1',{count:8,resolution:540,classKey:'titan'});
            set('arenaLiveRuntimeV1Juego',{specialSource:'commands',quality:'balanced',masterVolume:30});set('arenaLiveMatchV1Juego',{lives:1,pace:1,rate:4});set('arenaLiveCombatDisplayV1',{numbers:true,powerText:true,eventIcons:true,names:false});};
        const used=await open({width:390,height:844},null,old);
        assert.deepEqual(await read(used.page),[8,540,'balanced','both',1,'3_lives',2,false,false,false,false,'fr']);
        assert.deepEqual(await used.page.evaluate(()=>[arenaRuntime.masterVolume,gamePace,showFighterNames,arenaPortableProfile.classKey]),[30,1,false,'titan']);
        await used.page.evaluate(()=>{setCombatDisplayOption('numbers',true);setAutoAudienceRate(4);});await used.page.waitForTimeout(1500);// The browser saves on its own time: a reload right away can lose it on a busy machine.
        await used.page.reload({waitUntil:'load'});await ready(used.page);
        assert.deepEqual(await used.page.evaluate(()=>[showCombatNumbers,autoAudienceRate]),[true,4]);await used.context.close();
    });
    await check('v1.97 a phone walks at 1.25× from the start, a saved old start follows once, and so does a PC',async()=>{
        const move=page=>page.evaluate(()=>arenaCombatRules.movement),seed=movement=>`if(!localStorage.getItem('seeded')){for(const k of ['arenaLiveStartDefaultsV067','arenaLiveStartDefaultsV127','arenaLiveEditionSplitV142','seeded'])localStorage.setItem(k,'1');localStorage.setItem('arenaLiveCombatRulesV04Juego','{"movement":${movement},"maxHp":500}');}`;
        for(const [viewport,saved,expected] of [[{width:390,height:844},null,1.25],[{width:390,height:844},seed(.75),1.25],[{width:390,height:844},seed(1.5),1.5],[{width:1366,height:768},null,1.25],[{width:1366,height:768},seed(.75),1.25]]){
            const {context,page}=await open(viewport,null,saved);assert.equal(await move(page),expected);
            if(saved)assert.equal(await page.evaluate(()=>arenaCombatRules.maxHp),500);
            if(expected===1.25){await page.evaluate(()=>setArenaCombatRule('movement',.75));await page.waitForTimeout(1500);await page.reload({waitUntil:'load'});await ready(page);assert.equal(await move(page),.75,'chosen by hand, it stays');
                await page.evaluate(()=>resetArenaCombatRules());assert.equal(await move(page),1.25);}
            await context.close();
        }
    });
    await check('on a phone the spectator mode keeps Entrada libre and the fights keep their lives',async()=>{
        const {context,page}=await open({width:390,height:844}),rule=()=>page.evaluate(()=>[rejoinRuleMode,MAX_OPPORTUNITIES]);
        const pick=mode=>page.evaluate(mode=>{const r=document.querySelector(`input[name=arenaPortableMode][value=${mode}]`);r.checked=true;r.dispatchEvent(new Event('change',{bubbles:true}));},mode);
        await page.evaluate(()=>arenaPortableOpen());await pick('director');assert.equal((await rule())[0],'free');assert.equal(await page.locator('[data-rotation]').first().isVisible(),true);
        await pick('player');assert.deepEqual(await rule(),['3_lives',2]);
        await page.evaluate(()=>arenaPortableStart({count:4,classKey:'kame',mode:'director'}));assert.equal((await rule())[0],'free');
        await page.reload({waitUntil:'load'});await ready(page);assert.deepEqual(await rule(),['3_lives',2]);
        await page.evaluate(()=>{arenaPortableStart({count:4,classKey:'kame',mode:'director'});arenaPortableSetStreamerTools(false);arenaPlayStartStage(0);});assert.deepEqual(await rule(),['3_lives',1]);
        await page.evaluate(()=>arenaPlayReturnRules());assert.deepEqual(await rule(),['3_lives',2]);await context.close();
    });
    // ----- Phone -----
    const {context,page}=await open({width:390,height:844});
    await check('the path opens its fights in order, gives stars and remembers them',async()=>{
        await page.locator('#arenaGamePathBtn').tap();assert.equal(await visible(page,'arenaGamePath'),true);
        assert.equal(await page.locator('[data-play-stage]:not([disabled])').count(),1);
        await page.locator('#arenaPlayPathGo').tap();await page.waitForFunction(()=>gameState==='COMBAT');
        assert.deepEqual(await page.evaluate(()=>[ArenaPlay.getSession(),fighters.length]),[{kind:'path',stage:0},2]);
        await finish(page,true);await page.locator('#arenaPlayNext').waitFor({state:'visible'});
        assert.equal(await page.evaluate(()=>ArenaPlay.getProgress().path[0]),3);
        await page.locator('#arenaPlayNext').tap();await page.waitForFunction(()=>gameState==='COMBAT'&&ArenaPlay.getSession().stage===1);
        await finish(page,false);await page.locator('#arenaGameResultRematch').waitFor({state:'visible'});
        assert.equal(await page.locator('#arenaPlayNext').isVisible(),false);
        assert.equal(await page.evaluate(()=>ArenaPlay.getProgress().path[1]),0);
        await page.locator('#arenaGameResultExit').tap();
    });
    await check('the player’s own rules come back after the path, also when the game was closed in the middle',async()=>{
        const rules=()=>page.evaluate(()=>[rejoinRuleMode,MAX_OPPORTUNITIES,matchDurationSeconds,arenaCombatRules.powerMode,arenaPortableProfile.count,autoAttackEnabled]);
        await page.evaluate(()=>{setRejoinRuleMode('3_lives');setPlayerLives(2);});const own=await rules();
        await page.evaluate(()=>ArenaPlay.startTraining());assert.notDeepEqual(await rules(),own);
        await page.reload({waitUntil:'load'});await ready(page);assert.deepEqual(await rules(),own);
    });
    await check('the difficulty changes the damage and the push you take, not a fight with friends',async()=>{
        const r=await page.evaluate(()=>{
            arenaPortableStart({count:2,classKey:'kame',mode:ARENA_MOBILE_MODES.PLAYER,touchMode:arenaPortableProfile.touchMode});arenaPlayGraceUntil=0;
            const me=fighters.find(f=>f.isStreamer),read=()=>['easy','normal','hard'].map(l=>{ArenaPlay.setLevel(l);return [arenaPlayDamageScale(),arenaPlayKnockbackScale(me)];});
            const solo=read(),match=arenaNetMatch;arenaNetMatch={};const friends=read();arenaNetMatch=match;ArenaPlay.setLevel('normal');return {solo,friends};
        });
        assert.ok(r.solo[0][0]<r.solo[1][0]&&r.solo[1][0]<r.solo[2][0]);assert.ok(r.solo[0][1]<r.solo[1][1]&&r.solo[1][1]<r.solo[2][1]);
        assert.deepEqual(r.friends[0],r.friends[2]);
        assert.deepEqual(await page.locator('#arenaPortableRules [data-play-level]').evaluateAll(n=>n.map(b=>b.getAttribute('aria-pressed'))),['false','true','false','false']);
    });
    await check('the training ticks each move and gives its medal only when none was skipped',async()=>{
        await page.evaluate(()=>ArenaPlay.startTraining());await page.locator('#arenaPlayTraining').waitFor({state:'visible'});
        assert.equal(await page.evaluate(()=>autoAttackEnabled),false);
        const steps=await page.evaluate(()=>arenaPlayLessons().length),seen=[];assert.equal(steps,12);
        for(let i=0;i<steps;i++){
            await page.evaluate(()=>{isGamePaused=false;arenaPlayLesson.wait=0;
                const me=arenaPlayMe();Object.assign(me,{eliminated:false,knockbackTimer:0,onGround:true,attackAnimTimer:0,guarding:false,dodgeTimer:0,castingSkill:null,chargeFrames:0,chainCount:0});
                const act=[()=>{arenaPlayLesson.x=me.x-200;},()=>{me.onGround=false;me.vy=-5;},()=>{me.attackAnimTimer=9;},()=>{me.attackAnimTimer=9;me.lastAttackAim='up';},()=>{me.guarding=true;},()=>{me.dodgeTimer=9;me.dodgeAir=false;},()=>{me.castingSkill={};},()=>{me.chargeFrames=ARENA_MOVES.chargeMin;arenaPlayTrainingTick();me.chargeFrames=0;},()=>{me.chainCount=5;},
                    // v1.106: the last three want a real slide of their button; a tap does not count.
                    ...['arenaMobileAttack','arenaMobilePower','arenaMobileGuard'].map(id=>()=>{
                        const b=document.getElementById(id),q=b.getBoundingClientRect(),send=(type,dx)=>b.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:970,clientX:q.x+q.width/2+dx,clientY:q.y+q.height/2,button:0}));
                        const ready=()=>Object.assign(me,{z:0,vx:0,vy:0,energy:100,attackCooldown:0,hitlag:0,hitlagAim:null,castingSkill:null,aiSpecialCooldown:0,dashTimer:0,dashCooldown:0,dodgeTimer:0,dodgeCooldown:0,staggerTimer:0,downTimer:0,attackAnimTimer:0});
                        const was=arenaPlayLesson.index;ready();arenaMobileRefreshSkillIcon();send('pointerdown',0);send('pointerup',0);arenaPlayTrainingTick();if(arenaPlayLesson.index!==was)throw Error('a tap ticked '+id);
                        ready();arenaMobileRefreshSkillIcon();send('pointerdown',0);send('pointermove',60);send('pointerup',60);})][arenaPlayLesson.index];
                act();arenaPlayTrainingTick();me.castingSkill=null;});
            seen.push(await page.evaluate(()=>arenaPlayLesson.index));
        }
        assert.deepEqual(seen,Array.from({length:steps},(_,i)=>i+1));
        assert.deepEqual(await page.evaluate(()=>{const n=[];ArenaMobileTouch.setAimMode('off');n.push(arenaPlayLessons().length);ArenaMobileTouch.setAimMode('direct');n.push(arenaPlayLessons().length);return n;}),[9,12]);
        assert.ok((await page.evaluate(()=>ArenaPlay.getProgress().medals)).includes(await page.evaluate(()=>ARENA_PLAY_MEDALS.find(m=>m[1]==='Bien entrenado')[0])));
    });
    await check('leaving the app pauses the fight',async()=>{
        await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
        assert.equal(await visible(page,'arenaGamePause'),true);assert.equal(await page.evaluate(()=>isGamePaused),true);
        await page.evaluate(()=>{delete document.hidden;delete document.visibilityState;});
        await page.locator('#arenaGameExit').tap();await page.waitForFunction(()=>!document.getElementById('arenaGameTitle').hidden);
        assert.equal(await visible(page,'arenaPlayTraining'),false);
    });
    await check('Don Ulo tells your own fights, keeps quiet on the title and in the training, and has his own switch',async()=>{
        const said=()=>page.evaluate(()=>window.__said.splice(0).map(x=>x[0]));
        // Android's Back closes the two new menus and never leaves the game.
        for(const id of ['arenaGameLearn','arenaGameGate']){
            await page.evaluate(id=>id==='arenaGameLearn'?document.getElementById('arenaGameTrainBtn').click():arenaPlayShowGate(true),id);
            await page.waitForFunction(()=>history.state?.arenaMobilePanel);await page.evaluate(()=>history.back());
            await page.waitForFunction(id=>document.getElementById(id).hidden&&!document.getElementById('arenaGameTitle').hidden&&!history.state?.arenaMobilePanel,id);
        }
        await page.evaluate(()=>{window.__said=[];const say=arenaNarratorSay;window.__say=say;arenaNarratorSay=async(text,mood,moment)=>{__said.push([moment,text]);};soundEnabled=true;clearArenaNarrator();});
        assert.equal(await page.evaluate(()=>arenaNarratorActive()),false,'title');
        await page.evaluate(()=>ArenaPlay.startStage(0));await page.waitForTimeout(500);assert.ok((await said()).includes('go'));
        await finish(page,true);await page.waitForTimeout(300);assert.ok((await said()).includes('win'));
        // In the story, only the tournament fights: 1, 29 and 30.
        assert.deepEqual(await page.evaluate(()=>ARENA_PLAY_PATH.flatMap((s,i)=>s.host?[i+1]:[])),[1,29,30]);
        const kept=await page.evaluate(()=>{const kept=[...arenaPlayProgress.path];arenaPlayProgress.path.fill(1);arenaGameShowResult(null);ArenaPlay.startStage(1);return kept;});await page.waitForTimeout(500);
        assert.equal(await page.evaluate(()=>arenaNarratorActive()),false,'story');assert.deepEqual(await said(),[],'story');
        await page.evaluate(()=>ArenaPlay.startStage(28));await page.waitForTimeout(500);assert.ok((await said()).includes('go'),'tournament');
        await page.evaluate(kept=>{arenaPlayProgress.path.splice(0,30,...kept);},kept);
        await page.evaluate(()=>{arenaGameShowResult(null);clearArenaNarrator();ArenaPlay.startTraining();});await page.waitForTimeout(500);assert.deepEqual(await said(),[],'training');
        const own=await page.evaluate(()=>arenaNarratorSettings.on);
        await page.evaluate(()=>{document.querySelector('[data-option=narrator]>button').click();ArenaPlay.startStage(0);});await page.waitForTimeout(500);
        assert.deepEqual(await said(),[],'switched off');assert.equal(await page.evaluate(()=>arenaNarratorSettings.on),own);
        await page.evaluate(()=>{document.querySelector('[data-option=narrator]>button').click();arenaNarratorSay=__say;arenaGameShowPause(true);document.getElementById('arenaGameExit').click();});
    });
    await check('the story has its lines: over who speaks at the start and halfway, and on the result when it is won',async()=>{
        // The game's own steps, without waiting for a slow computer to draw them.
        const until=n=>page.evaluate(n=>{for(let i=0;i<600&&__lines.length<n;i++)updatePhysicsAndAI();return __lines.length;},n);
        const kept=await page.evaluate(()=>{const kept=[...arenaPlayProgress.path];arenaPlayProgress.path.fill(1);ArenaPlay.startStage(0);window.__lines=[];window.__bubble=arenaDrawSpeechBubble;arenaDrawSpeechBubble=(f,text)=>{__lines.push([f.castId,text]);__bubble(f,text);};return kept;});
        assert.equal(await until(1),1);
        assert.deepEqual(await page.evaluate(()=>[__lines[0],[...document.querySelectorAll('.fighter-speech-bubble')].some(b=>b.textContent===__lines[0][1])]),[['kai','You again? Perfect.'],true]);
        await page.evaluate(()=>{const kai=fighters.find(f=>f.castId==='kai');kai.hp=kai.maxHp*.4;arenaPathFight.talk.free=0;});assert.equal(await until(2),2);
        assert.equal(await page.evaluate(()=>__lines[1][1]),'You hit harder today.');
        await finish(page,true);await page.waitForFunction(()=>!document.getElementById('arenaGameResult').hidden);
        assert.match(await page.evaluate(()=>document.querySelector('.arena-path-word').textContent),/Tomorrow, the rematch\.$/);
        // The betrayal comes even if the ones at your side fall first.
        const turned=await page.evaluate(()=>{arenaGameShowResult(null);ArenaPlay.startStage(17);for(const id of ['aurelio','zumbo']){const f=fighters.find(f=>f.castId===id);arenaPathFight.falling=null;handleFighterKO(f);}return [arenaPathFight.traitor,fighters.find(f=>f.castId==='rin').side];});
        assert.deepEqual(turned,['rin','x']);
        await page.evaluate(kept=>{arenaDrawSpeechBubble=__bubble;arenaPlayProgress.path.splice(0,30,...kept);arenaGameShowPause(true);document.getElementById('arenaGameExit').click();},kept);
    });
    await check('the echo and the megaphone of the narrator are switches of Opciones too',async()=>{
        const r=await page.evaluate(()=>{arenaGameShowOptions(true);const button=k=>document.querySelector('[data-option='+k+']>button'),state=()=>[arenaNarratorSettings.echo,arenaNarratorSettings.mega,...['echo','mega'].map(k=>button(k).getAttribute('aria-checked'))],out=[state()];
            for(const key of ['echo','mega']){button(key).click();out.push(state());}
            for(const key of ['echo','mega'])button(key).click();out.push(state());arenaGameShowOptions(false);return out;});
        assert.deepEqual(r,[[true,true,'true','true'],[false,true,'false','true'],[false,false,'false','false'],[true,true,'true','true']]);
    });
    await check('Android Back closes the path, the progress and Cómo pelear, and stays in the game',async()=>{
        for(const [button,sheet] of [['arenaGamePathBtn','arenaGamePath'],['arenaGameProgressBtn','arenaGameProgress'],['arenaGameHelpBtn','arenaGameHelp']]){
            const origin=await page.evaluate(()=>performance.timeOrigin);
            await page.locator('#'+button).tap();assert.equal(await visible(page,sheet),true);await page.waitForTimeout(150);
            await page.evaluate(()=>history.back());await page.waitForFunction(id=>document.getElementById(id).hidden,sheet);
            await page.waitForFunction(()=>!arenaMobileHistoryBackPending);assert.equal(await visible(page,'arenaGameTitle'),true);assert.equal(await page.evaluate(()=>performance.timeOrigin),origin);
        }
    });
    await check('Opciones › Listo keeps the mode, the count and the fighter just chosen in the menu',async()=>{
        const chosen=()=>page.evaluate(()=>[document.querySelector('input[name="arenaPortableMode"]:checked').value,document.getElementById('arenaPortableSetup').dataset.setupMode,document.getElementById('arenaPortableCount').value,document.getElementById('arenaPortableClass').value]);
        const choose=(mode,cls)=>page.evaluate(([mode,cls])=>{arenaRosterPick(cls,(arenaPortableProfile.skin+1)%4);document.querySelector('input[name="arenaPortableMode"][value="'+mode+'"]').click();},[mode,cls]);
        const most=await page.evaluate(()=>String(Math.max(...ARENA_PORTABLE_COUNTS))),count=await page.evaluate(()=>arenaPortableProfile.count),cls=await page.evaluate(()=>arenaPortableProfile.classKey==='titan'?'ninja':'titan');
        await page.locator('#arenaGameWatch').tap();assert.equal(await page.evaluate(()=>document.getElementById('arenaPortableTitle').textContent===arenaMobileText('Modo espectador')),true);assert.equal(await page.locator('#arenaPortableFighter').isVisible(),true);await choose('director',cls);
        await page.evaluate(most=>document.querySelector('[data-portable-count="'+most+'"]').click(),most);
        const watching=['director','director',most,cls];assert.deepEqual(await chosen(),watching);
        for(const leave of [()=>page.locator('#arenaGameOptionsClose').tap(),()=>page.keyboard.press('Escape'),()=>page.evaluate(()=>history.back())]){
            await page.locator('#arenaPortableOptions').tap();await page.waitForTimeout(150);await leave();
            await page.waitForFunction(()=>document.getElementById('arenaGameOptions').hidden&&!arenaMobileHistoryBackPending);
            assert.equal(await visible(page,'arenaPortableSetup'),true);assert.deepEqual(await chosen(),watching);
        }
        await choose('player',cls);await page.locator('#arenaPortableOptions').tap();await page.locator('#arenaGameOptionsClose').tap();
        assert.deepEqual((await chosen()).filter((_,i)=>i!==2),['player','player',cls]);
        await page.evaluate(count=>arenaGameSetCount(count),count);await page.locator('#arenaPortableClose').tap();assert.equal(await visible(page,'arenaGameTitle'),true);
    });
    await check('Modo espectador chooses Rotación de bots, keeps it through Opciones and starts with 3; Modo jugador does not show it',async()=>{
        await page.locator('#arenaGamePlay').tap();const mode=m=>page.evaluate(m=>document.querySelector('input[name="arenaPortableMode"][value="'+m+'"]').click(),m);
        const before=await page.evaluate(()=>[rejoinRuleMode,arenaShowType(),arenaPortableProfile.mode]);
        await mode('player');assert.deepEqual([await page.locator('[data-rotation=calm]').isVisible(),await page.locator('[data-stage=iso]').isVisible()],[false,true]);assert.equal(await page.locator('#arenaPortableRules [data-game-rule-mode=free]').isVisible(),false);
        await mode('director');await page.locator('#arenaPortableRules [data-game-rule-mode=lives]').tap();assert.equal(await page.locator('[data-rotation=calm]').isVisible(),false);
        await page.locator('#arenaPortableRules [data-game-rule-mode=free]').tap();await page.locator('[data-rotation=calm]').tap();await page.locator('[data-minutes="5"]').tap();
        await page.locator('#arenaPortableOptions').tap();await page.locator('#arenaGameOptionsClose').tap();
        assert.deepEqual(await page.evaluate(()=>[arenaShowType(),arenaEngage.calmMinutes,document.querySelector('[data-rotation=calm]').getAttribute('aria-pressed'),document.querySelector('[data-minutes="5"]').getAttribute('aria-pressed')]),['calm',5,'true','true']);
        assert.equal(await page.locator('#arenaPortableCountHeading').isVisible(),false);await page.locator('#arenaPortableStart').tap();
        assert.deepEqual(await page.evaluate(()=>[gameState,fighters.length,arenaCalmActive(),fullLobby()]),['LOBBY',0,true,3]); // v1.87 · it opens empty
        await page.evaluate(([rule,type,mode])=>{setArenaEngageOption('calmMinutes',3);setArenaShowType(type);setRejoinRuleMode(rule);arenaPortableProfile={...arenaPortableProfile,mode};arenaPortableRemember();},before);
        await page.reload();await page.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized&&document.getElementById('arenaPortableSetup'));
    });
    await check('Luchadores changes class, fighter and outfit, and the next fight uses them',async()=>{
        await page.locator('#arenaGameFighters').tap();await page.locator('[data-roster-pick="ninja:2"]').tap();
        assert.equal(await page.locator('#arenaRosterSkins').isVisible(),false,'the first tap only takes the fighter');
        await page.locator('[data-roster-pick="ninja:2"]').tap();await page.locator('[data-roster-look="1"]').tap();
        assert.equal(await page.locator('[data-roster-pick="ninja:2"]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('[data-roster-look="1"]').getAttribute('aria-pressed'),'true');
        // Every portrait is painted, a fighter keeps the outfit it wore and back leaves the outfits before the screen.
        assert.equal(await page.evaluate(()=>[...document.querySelectorAll('[data-roster-pick] canvas')].filter(c=>c.width>1&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v)).length),28);
        await page.locator('[data-roster-pick="kame:0"]').tap();assert.deepEqual(await page.evaluate(()=>[arenaPortableProfile.look,document.getElementById('arenaRosterSkins').hidden]),[0,true]);
        await page.locator('[data-roster-pick="ninja:2"]').tap();assert.equal(await page.evaluate(()=>arenaPortableProfile.look),1);
        await page.locator('#arenaRosterLookBtn').tap();assert.deepEqual(await page.evaluate(()=>[arenaMobileCloseTopPanel(),document.getElementById('arenaRosterSkins').hidden,document.getElementById('arenaGameRoster').hidden]),['game-roster-skins',true,false]);
        const classKey=await page.evaluate(()=>arenaPortableProfile.classKey);
        await page.evaluate(()=>{arenaGameShowRoster(false);ArenaPlay.startStage(0);});
        assert.equal(await page.evaluate(()=>fighters.find(f=>f.isStreamer).archetypeKey),classKey);assert.notEqual(classKey,'kame');
        await page.evaluate(()=>{arenaGameShowPause(true);document.getElementById('arenaGameExit').click();});
    });
    await check('Jugar ahora shows the rules under the fighter, turns them both ways and starts the fight with them',async()=>{
        await page.evaluate(()=>arenaGameShowTitle(true));await page.locator('#arenaGamePlay').tap();
        const turn=async(rule,back)=>{const b=page.locator('#arenaPortablePlay [data-roster-rule="'+rule+'"]'),box=await b.boundingBox();await b.tap({position:{x:back?6:box.width-6,y:box.height/2}});};
        await page.evaluate(()=>{arenaGameSetCount(4);arenaGameSetRule('lives',2);arenaPlaySetLevel('normal');arenaRulesChanged();});
        // v1.116 · One menu: the fighters, the lives and the level have their own buttons and the rest sit under the stage.
        const press=q=>page.locator('#arenaPortableSetup '+q).tap(),on=async q=>await page.locator('#arenaPortableSetup '+q).getAttribute(q.includes('count')?'aria-checked':'aria-pressed')==='true';
        await press('[data-portable-count="2"]');assert.equal(await on('[data-portable-count="2"]'),true);assert.equal(await page.locator('[data-portable-count="128"]').isVisible(),false);
        await press('[data-game-lives="3"]');await press('[data-play-level=hard]');assert.equal(await page.evaluate(()=>arenaPlayProgress.level),'hard');
        await press('[data-game-rule-mode=time]');assert.equal(await page.evaluate(()=>arenaGameRuleKind()),'time');await press('[data-game-rule-mode=lives]');assert.equal(await on('[data-game-lives="3"]'),true);
        const stage=key=>page.locator('#arenaPortableRotation [data-stage="'+key+'"]');
        await stage('1v1').tap();assert.equal(await page.locator('[data-portable-count="2"]').isVisible(),false);await stage('smash').tap();assert.equal(await stage('smash').getAttribute('aria-pressed'),'true');
        await turn('powers');await turn('pace');await turn('finisher',true);assert.deepEqual(await page.evaluate(()=>[arenaCombatRules.powerMode,gamePace,arenaCombatRules.finisher]),['melee',1,'ko']);
        const more=page.locator('#arenaPortablePlay [data-rule-more]'),row=key=>page.locator('[data-advanced="'+key+'"]'),rules=()=>page.evaluate(()=>['maxHp','damage','knockback','movement','modeHeal'].map(k=>arenaCombatRules[k]));
        await more.tap();assert.equal(await visible(page,'arenaGameAdvancedSheet'),true);
        await row('maxHp').locator('[data-step="1"]').tap();await row('damage').locator('[data-step="-1"]').tap();await row('knockback').locator('input').fill('2');await row('knockback').locator('[data-step="1"]').tap({force:true});await row('modeHeal').locator('[data-pick="1"]').tap();
        assert.deepEqual(await rules(),[380,.75,2,1.25,'keep']);assert.equal(await row('maxHp').locator('b').innerText(),'380');assert.equal(await row('modeHeal').locator('[data-pick="1"]').getAttribute('aria-pressed'),'true');
        await row('attack').locator('[data-pick="1"]').tap();assert.equal(await page.evaluate(()=>autoAttackEnabled),false);
        // Listo, Escape and Android Back return to Jugar ahora with what was chosen.
        for(const leave of [()=>page.locator('#arenaAdvancedClose').tap(),()=>page.keyboard.press('Escape'),()=>page.evaluate(()=>history.back())]){
            if(!await visible(page,'arenaGameAdvancedSheet'))await more.tap();await page.waitForTimeout(150);await leave();
            await page.waitForFunction(()=>document.getElementById('arenaGameAdvancedSheet').hidden&&!arenaMobileHistoryBackPending);assert.equal(await visible(page,'arenaPortableSetup'),true);
        }
        assert.deepEqual(await rules(),[380,.75,2,1.25,'keep']);await more.tap();
        await page.locator('#arenaAdvancedReset').tap();assert.deepEqual([...await rules(),...await page.evaluate(()=>[arenaCombatRules.powerMode,gamePace,autoAttackEnabled])],[360,1,1,1.25,'full','full',.75,true]);
        await page.locator('#arenaAdvancedClose').tap();await page.locator('#arenaPortableStart').tap();assert.deepEqual(await page.evaluate(()=>[gameState,activeMode,fighters.length]),['COMBAT','smash',2]);
        await page.evaluate(()=>{setArenaFixedStage('rotate');arenaGameShowPause(true);document.getElementById('arenaGameExit').click();});await page.locator('#arenaGamePlay').tap();
        // What was chosen is still there, the ✕ goes to the title and Cambiar luchador opens the list and comes back.
        assert.equal(await on('[data-game-lives="3"]'),true);await page.locator('#arenaPortableClose').tap();assert.equal(await visible(page,'arenaGameTitle'),true);
        await page.locator('#arenaGamePlay').tap();await page.locator('#arenaPortableFighter').tap();await page.locator('[data-roster-pick="guardian:0"]').tap();await page.locator('#arenaGameRosterClose').tap();await page.locator('#arenaPortableStart').tap();
        assert.deepEqual(await page.evaluate(()=>[gameState,fighters.length,rejoinRuleMode,MAX_OPPORTUNITIES,arenaPlayProgress.level,fighters.find(f=>f.isStreamer).archetypeKey,document.getElementById('arenaGameRoster').hidden]),['COMBAT',2,'3_lives',3,'hard','guardian',true]);
        // Luchadores, on its own, has no rules: it only chooses.
        await page.evaluate(()=>{arenaPlaySetLevel('normal');arenaGameSetRule('lives',2);arenaGameShowPause(true);document.getElementById('arenaGameExit').click();arenaGameShowRoster(true);});
        assert.equal(await page.locator('#arenaGameRosterClose').innerText(),await page.evaluate(()=>arenaMobileText('Listo')));await page.evaluate(()=>arenaGameShowRoster(false));
    });
    await check('every new screen fits in eight languages on a small phone, upright and sideways',async()=>{
        for(const size of [{width:360,height:640},{width:740,height:360}]){
            await page.setViewportSize(size);await page.waitForTimeout(80);
            const bad=await page.evaluate(()=>{
                const out=[],fit=(root,where)=>{const w=innerWidth;for(const n of root.querySelectorAll('button,h2,li,p')){const r=n.getBoundingClientRect();if(!r.width)continue;const label=n.querySelector(':scope>canvas+b')||n;/* a portrait bleeds past its box on purpose: there the name is what must fit */if(r.left<-1||r.right>w+1||label.scrollWidth>label.clientWidth+2&&getComputedStyle(label).display!=='inline')out.push(where+': '+(n.id||n.textContent.trim()).slice(0,40));}};
                for(const lang of ['es','en','fr','de','zh','ja','pt','it']){
                    setLanguage(lang);arenaMobileLocalizeAll();setArenaSquads({on:true,size:'4x3'});fit(document.getElementById('arenaGameTitle'),lang+' title');
                    arenaPlayShowPath(true);fit(document.getElementById('arenaGamePath'),lang+' path');arenaPlayShowPath(false);
                    arenaPlayShowProgress(true);fit(document.getElementById('arenaGameProgress'),lang+' progress');arenaPlayShowProgress(false);
                    arenaGameShowRoster(true);fit(document.getElementById('arenaGameRoster'),lang+' roster');
                    const inside=()=>{const stage=document.getElementById('arenaRosterStage').getBoundingClientRect(),done=document.getElementById('arenaGameRosterClose').getBoundingClientRect(),over=stage.top<done.bottom&&stage.bottom>done.top;if(over||stage.bottom>innerHeight||done.bottom>innerHeight)out.push(lang+' roster: the screen does not fit');};
                    inside();arenaRosterShowSkins(true);fit(document.getElementById('arenaGameRoster'),lang+' outfits');inside();arenaGameShowRoster(false);
                    arenaPlaySetLevel('own');arenaGameOpenSetup('director');fit(document.getElementById('arenaPortableSetup'),lang+' watch');arenaGameOpenSetup();
                    const more=document.querySelector('#arenaPortablePlay [data-rule-more]');more.click();const sheet=document.getElementById('arenaGameAdvancedSheet'),body=sheet.querySelector('.arena-advanced-body');fit(sheet,lang+' advanced');
                    for(const n of sheet.querySelectorAll('i'))if(n.scrollWidth>n.clientWidth+1)out.push(lang+' advanced: '+n.textContent);
                    if(body.scrollHeight>body.clientHeight+1||document.getElementById('arenaAdvancedClose').getBoundingClientRect().bottom>innerHeight)out.push(lang+' advanced: the screen does not fit '+body.scrollHeight+'/'+body.clientHeight);
                    arenaAdvancedShow(false);fit(document.getElementById('arenaPortableSetup'),lang+' match');
                    const play=document.getElementById('arenaPortableStart').getBoundingClientRect();if(play.bottom>innerHeight+1)out.push(lang+' match: no play button in sight');
                    for(const n of document.querySelectorAll('#arenaPortablePlay .arena-rule-tiles>:not([hidden]) small'))if(!n.offsetWidth)out.push(lang+' match: no label '+n.textContent);
                    for(const n of document.querySelectorAll('#arenaPortablePlay :is(.arena-rule-tiles :is(b,small),.arena-rule-sides button)'))if(n.scrollWidth>n.clientWidth+1)out.push(lang+' match: '+n.textContent);
                    arenaGameClosePortableSetup();arenaPlaySetLevel('normal');
                }
                setArenaSquads({on:false,size:'2x3'});setLanguage('es');arenaMobileLocalizeAll();return out;
            });
            assert.deepEqual(bad,[],size.width+'x'+size.height);
        }
    });
    await check('the title, path and progress leave no Spanish label behind in English',async()=>{
        const left=await page.evaluate(()=>{
            setLanguage('en');arenaMobileLocalizeAll();arenaPlayShowPath(true);arenaPlayShowPath(false);arenaPlayShowProgress(true);arenaGameShowRoster(true);arenaMobileLocalizeAll();
            const text=['arenaGameTitle','arenaGamePath','arenaGameProgress','arenaGameRoster'].map(id=>document.getElementById(id).textContent).join(' ');
            arenaGameShowRoster(false);arenaPlayShowProgress(false);setLanguage('es');arenaMobileLocalizeAll();
            return ARENA_PLAY_TRANSLATIONS.filter(r=>r[0]!==r[1]&&!r[0].includes('{n}')&&r[0].length>3).map(r=>r[0].replace(/^\p{Extended_Pictographic}\uFE0F? /u,'')).filter(t=>new RegExp('(^|[^\\p{L}])'+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[^\\p{L}])','u').test(text));
        });
        assert.deepEqual(left,[]);
    });
    await context.close();
    // ----- PC: controller and keyboard -----
    const pc=await open({width:1366,height:768},()=>{
        window.__pad={id:'Test pad',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),timestamp:0};
        window.__padOn=false;navigator.getGamepads=()=>window.__padOn?[window.__pad]:[];
    });
    const p=pc.page,press=async i=>{await p.evaluate(i=>{__pad.buttons[i]={pressed:true,value:1};__pad.timestamp++;},i);await p.waitForTimeout(90);await p.evaluate(i=>{__pad.buttons[i]={pressed:false,value:0};__pad.timestamp++;},i);await p.waitForTimeout(90);};
    const focus=()=>p.evaluate(()=>document.activeElement?.id||'');
    await check('the arrow keys reach every button of the title and Escape closes each screen',async()=>{
        await p.evaluate(()=>document.activeElement?.blur());const ids=new Set();
        for(const key of ['ArrowDown','ArrowDown','ArrowDown','ArrowDown','ArrowDown','ArrowRight','ArrowDown','ArrowDown','ArrowLeft','ArrowLeft','ArrowLeft','ArrowRight','ArrowLeft','ArrowUp','ArrowUp','ArrowLeft','ArrowUp','ArrowUp']){await p.keyboard.press(key);ids.add(await focus());}
        for(const id of ['arenaGamePlay','arenaGameFirst','arenaGameWatch','arenaGamePathBtn','arenaGameTrainBtn','arenaGameFriends','arenaGameInvite','arenaGameFighters','arenaGameProgressBtn'])assert.ok(ids.has(id),id+' in '+[...ids]);
        for(const [button,sheet] of [['arenaGamePathBtn','arenaGamePath'],['arenaGameProgressBtn','arenaGameProgress'],['arenaGameFighters','arenaGameRoster']]){
            await p.locator('#'+button).click();assert.equal(await visible(p,sheet),true);await p.keyboard.press('Escape');await p.waitForTimeout(80);assert.equal(await visible(p,sheet),false,sheet);
        }
    });
    await check('a controller opens, moves through and leaves the menus, starts a fight and pauses it',async()=>{
        await p.evaluate(()=>{__padOn=true;window.dispatchEvent(new Event('gamepadconnected'));document.getElementById('arenaGamePlay').focus();});await p.waitForTimeout(100);
        await press(13);assert.equal(await focus(),'arenaGameFirst');await press(13);assert.equal(await focus(),'arenaGameWatch');await press(13);assert.equal(await focus(),'arenaGamePathBtn');
        await press(0);assert.equal(await visible(p,'arenaGamePath'),true);
        await press(1);assert.equal(await visible(p,'arenaGamePath'),false);
        await p.locator('#arenaGamePathBtn').focus();await press(0);await press(0);
        await p.waitForFunction(()=>gameState==='COMBAT'&&ArenaPlay.getSession().kind==='path');
        await press(9);assert.equal(await visible(p,'arenaGamePause'),true);assert.equal(await p.evaluate(()=>isGamePaused),true);
        await press(9);assert.equal(await visible(p,'arenaGamePause'),false);assert.equal(await p.evaluate(()=>isGamePaused),false);
        await finish(p,true);await p.locator('#arenaPlayNext').waitFor({state:'visible'});
        await press(0);await p.waitForFunction(()=>ArenaPlay.getSession().stage===1&&gameState==='COMBAT');
    });
    await pc.context.close();
    // ----- Coming back with a life left -----
    await check('a new life drops in at the top centre, or across from the rival in the 1v1, and no hit counts for 2.5 s',async()=>{
        for(const [count,mode] of [[2,'1v1'],[4,'smash'],[12,'iso']]){
            const s=await open({width:844,height:390}),q=s.page;
            await q.evaluate(count=>{setRejoinRuleMode('3_lives');setPlayerLives(3);arenaPortableStart({count,classKey:'kame',mode:ARENA_MOBILE_MODES.PLAYER});},count);
            await q.waitForFunction(()=>gameState==='COMBAT');
            const r=await q.evaluate(()=>{
                const me=fighters.find(f=>f.isStreamer),rival=fighters.find(f=>f!==me);handleFighterKO(me,rival,false);
                me.playReturnAt=arenaSimulationTick;arenaPlayReturnsTick();
                const at={mode:activeMode,x:me.x,top:me.y-me.z,gap:Math.abs(me.x-rival.x),safe:me.respawnSafe},hp=me.hp;
                applyDamage(me,30,rival);applyDamage(me,30,rival,true,'special');applyDamage(me,30,null);at.kept=me.hp===hp&&me.vx===0;
                me.respawnSafe=0;applyDamage(me,30,rival);at.hurt=me.hp<hp;return at;
            });
            assert.equal(r.mode,mode);assert.equal(r.safe,150);assert.ok(r.kept&&r.hurt,JSON.stringify(r));
            if(mode==='1v1')assert.ok(r.gap>=180&&r.gap<=240,JSON.stringify(r));else assert.ok(r.x===480&&r.top<=60,JSON.stringify(r));
            await s.context.close();
        }
    });
    await check('v1.114 Modo espectador: you write as on TikTok, and the heart, the gift and share are the only buttons',async()=>{
        for(const viewport of [{width:390,height:844},{width:844,height:390},{width:360,height:640}]){
            const s=await open(viewport),q=s.page,say=async text=>{await q.evaluate(()=>{arenaViewer.typed=true;arenaViewerDraw();});await q.fill('#arenaViewerText',text);await q.press('#arenaViewerText','Enter');},key=text=>q.locator('#arenaViewerKeys button',{hasText:text});
            const at=()=>q.evaluate(()=>{const f=arenaViewerFighter();return {state:gameState,paused:isGamePaused,count:fighters.length,cls:f?.archetypeKey,out:f?.eliminated,coins:arenaViewer.coins};});
            await q.evaluate(()=>{soundEnabled=false;setLanguage('es');arenaRosterPick('titan',2);arenaRosterWear('1');});
            // v1.116 · The button opens the menu: your fighter, 2 to 128 and the rules; the arena starts empty.
            await q.locator('#arenaGameWatch').tap();assert.match(await q.locator('#arenaPortableFighter').innerText(),/Ulf/);await q.locator('[data-portable-count="128"]').tap();await q.locator('#arenaPortableStart').tap();await q.locator('#arenaViewer').waitFor({state:'visible'});
            assert.equal(await q.evaluate(()=>getComputedStyle(document.getElementById('pausedBadgeHeader')).display),'none');
            await say('Mi Nombre');assert.equal((await q.locator('#arenaViewerName').textContent()).replace(/\W+$/,''),'@Mi_Nombre');
            // Nothing but the comment, the gift, share and the heart, all inside the screen and not covered.
            const bar=await q.evaluate(()=>[...document.querySelectorAll('#arenaViewerForm>*')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect(),top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return [e.id,r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&e.contains(top)];}));
            assert.deepEqual(bar,[['arenaViewerText',true],['arenaViewerGift',true],['arenaViewerShare',true],['arenaViewerHeart',true]]);
            if(viewport.width>viewport.height)assert.deepEqual(await q.evaluate(()=>{const r=document.getElementById('viewport16x9').getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)];}),[844,390]);
            assert.deepEqual(await q.evaluate(()=>[arenaPortableProfile.count,!!arenaViewerFighter()]),[128,false]);
            // The box opens the keys of the game and never the phone's keyboard; the first one brings in the chosen fighter.
            await q.locator('#arenaViewerText').tap();assert.deepEqual(await q.evaluate(()=>[document.getElementById('arenaViewerText').readOnly,document.getElementById('arenaViewerKeys').hidden]),[true,false]);
            assert.equal(await q.evaluate(()=>[...document.querySelectorAll('#arenaViewerKeys button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&r.height>=36;})),true);
            await key('Entrar con Ulf').tap();await q.waitForFunction(()=>{const f=arenaViewerFighter();return f?.archetypeKey==='titan'&&arenaFighterSkin(f)===2&&arenaFighterLook(f)===1;});
            await key('Shinobi').tap();await q.waitForFunction(()=>arenaViewerFighter().archetypeKey==='ninja');
            await key('Teclado').tap();assert.deepEqual(await q.evaluate(()=>[document.getElementById('arenaViewerText').readOnly,document.activeElement.id,document.getElementById('arenaViewerKeys').hidden]),[false,'arenaViewerText',true]);
            await say('B');assert.equal(await q.evaluate(()=>document.getElementById('arenaViewerText').readOnly),true);await q.waitForFunction(()=>arenaViewerFighter().archetypeKey==='bushido');
            const votes=await q.evaluate(()=>arenaVote.counts[0]);await say('1');await q.waitForFunction(n=>arenaVote.counts[0]>n,votes);
            await q.evaluate(()=>{for(let i=0;i<4;i++)joinArenaBot();startCombatFromLobby();});
            await q.waitForFunction(()=>gameState==='COMBAT');await q.evaluate(()=>{isGamePaused=true;const f=arenaViewerFighter();f.castingSkill=null;f.energy=100;f.aiSpecialCooldown=0;f.knockbackTimer=f.staggerTimer=0;f.hp=f.maxHp;});
            await q.evaluate(()=>{isGamePaused=false;document.getElementById('arenaViewerText').value='P';document.getElementById('arenaViewerForm').requestSubmit();isGamePaused=true;});
            assert.equal(await q.evaluate(()=>arenaViewerFighter().castingSkill?.origin),'chat');
            // In the fight the first key is the power, off until it can be thrown.
            await q.locator('#arenaViewerText').tap();assert.equal(await q.locator('#arenaViewerKeys .is-go').isDisabled(),true);
            await q.evaluate(()=>{const f=arenaViewerFighter();f.energy=100;f.aiSpecialCooldown=0;arenaViewerDraw();});assert.equal(await q.locator('#arenaViewerKeys .is-go').isDisabled(),false);assert.match(await q.locator('#arenaViewerKeys .is-go').innerText(),/^P/);
            await q.evaluate(()=>{arenaViewerFighter().energy=0;arenaViewerDraw();});assert.equal(await q.locator('#arenaViewerKeys .is-go').isDisabled(),true);
            // The gift costs coins only if the fight takes it, and the ones you cannot pay are off.
            await q.locator('#arenaViewerGift').tap();await q.locator('[data-viewer-gift="1"]').tap();assert.equal((await at()).coins,20);
            await q.evaluate(()=>{isGamePaused=false;document.querySelector('[data-viewer-gift="1"]').click();isGamePaused=true;});assert.equal((await at()).coins,10);
            assert.equal(await q.locator('[data-viewer-gift="2"]').isDisabled(),true);await q.locator('#arenaViewerGift').tap();
            // Out of the fight, + backs another fighter and the heart brings you back.
            await q.evaluate(()=>{isGamePaused=false;const f=arenaViewerFighter();f.immunityTimer=f.shieldHP=0;handleFighterKO(f,fighters.find(x=>x!==f&&!x.eliminated));});
            assert.equal((await at()).out,true);await q.waitForFunction(()=>!koSequenceActive);await q.locator('#arenaViewerText').tap();await key('Volver a entrar').waitFor();await key('Apoyar').tap();
            await q.waitForFunction(()=>document.querySelectorAll('#arenaViewerChat .is-me').length>1&&/apoya a/.test(document.getElementById('arenaViewerChat').textContent));
            await q.locator('#arenaViewerHeart').tap();await q.waitForFunction(()=>arenaViewerFighter()?.eliminated===false||arenaStandsSeatOf(arenaViewerHandle(),'tiktok'));
            await q.locator('#arenaViewerExit').tap();assert.equal(await visible(q,'arenaGameTitle'),true);
            assert.deepEqual(await q.evaluate(()=>[arenaViewerOn,document.getElementById('arenaViewer').hidden,JSON.parse(localStorage.getItem('arenaLive.viewer')).name]),[false,true,'Mi_Nombre']);
            await s.context.close();
        }
        // v1.116 · In the arena the camera stays close: to the fight while you only watch, and to your fighter once you are in.
        for(const viewport of [{width:390,height:844},{width:844,height:390}]){
            const s=await open(viewport),q=s.page;
            await q.evaluate(()=>{soundEnabled=false;arenaViewer.name='Yo';arenaViewerStart();setArenaFixedStage('iso');for(let i=0;i<6;i++)joinArenaBot();startCombatFromLobby();});
            const close=()=>q.waitForFunction(()=>camera16x9.zoom>2&&camera9x16.zoom>2);
            await close();assert.equal(await q.evaluate(()=>!!arenaSoloFighter()&&!arenaViewerFighter()),true);
            await q.evaluate(()=>{handleFighterKO(arenaSoloFighter(),null);});await q.waitForFunction(()=>arenaSoloFighter()?.eliminated===false);
            await q.locator('#arenaViewerHeart').tap();await q.waitForFunction(()=>arenaViewerFighter()&&arenaSoloFighter()===arenaViewerFighter());await close();
            await q.evaluate(()=>setArenaFixedStage('rotate'));await s.context.close();
        }
        // The button fits in every language.
        const s=await open({width:360,height:640});
        for(const lang of ['es','en','fr','de','zh','ja','pt','it'])assert.deepEqual(await s.page.evaluate(lang=>{setLanguage(lang);return ['arenaGameWatch','arenaGameInvite'].filter(id=>{const b=document.getElementById(id);return b.scrollWidth>b.clientWidth||b.getBoundingClientRect().height>50;});},lang),[],lang);
        await s.context.close();
    });
    // ----- Modo espectador on a PC -----
    await check('spectator menus on a PC: nothing under the header, icons level with titles, seven powers inside, panels return',async()=>{
        const s=await open({width:1600,height:900}),q=s.page;
        await q.evaluate(()=>arenaPortableStart({count:8,classKey:'kame',mode:ARENA_MOBILE_MODES.DIRECTOR}));await q.waitForTimeout(400);
        const powers=await q.evaluate(()=>[...document.querySelectorAll('#arenaStreamerSkillsDock .arena-skill-buttons>button')].map(b=>b.getBoundingClientRect().bottom));
        assert.equal(powers.length,7);assert.ok(powers.every(b=>b<=900),JSON.stringify(powers));
        const order=()=>q.evaluate(()=>[...document.querySelectorAll('#arenaDockRight>.arena-work-panel')].map(n=>n.id)),before=await order();
        assert.ok(before.includes('arenaPanelPowers'));
        await q.locator('#arenaMobileTestsShortcut').click();
        for(const id of ['arenaPanelSocial','arenaPanelSimulation'])await q.locator('#arenaPortableTestSelect').selectOption(id);
        await q.locator('#arenaPortableTestClose').click();assert.deepEqual(await order(),before);
        await q.evaluate(()=>toggleSettingsModal(true));await q.waitForTimeout(200);
        const r=await q.evaluate(()=>{const top=e=>e.getBoundingClientRect().top;return {
            header:document.querySelector('body>header').getBoundingClientRect().bottom,
            tops:['#arenaDockLeft','#arenaDockRight','#settingsPauseModal>div'].map(k=>top(document.querySelector(k))),
            settingsBottom:document.querySelector('#settingsPauseModal>div').getBoundingClientRect().bottom,
            icons:[...document.querySelectorAll('.arena-dock .arena-panel-title')].map(t=>{const i=t.querySelector('.aic').getBoundingClientRect(),b=t.getBoundingClientRect();return Math.abs(i.top+i.height/2-b.top-b.height/2);})};});
        assert.ok(r.tops.every(y=>y>=r.header),JSON.stringify(r));assert.ok(r.settingsBottom<=900,JSON.stringify(r));
        assert.ok(r.icons.length>=7&&r.icons.every(d=>d<5),JSON.stringify(r));
        await s.context.close();
    });
    await check('v1.81: Modo espectador starts and stays in the chosen stage, and v1.85: Jugar too, without the stands',async()=>{
        const s=await open({width:390,height:844}),r=await s.page.evaluate(()=>{
            const look=()=>[activeMode,fighters.length,arenaFixedMode()],out={},start=mode=>arenaPortableStart({count:12,classKey:'kame',mode});setArenaFixedStage('smash');
            const watch=()=>{start('director');const open=[gameState,fighters.length];fullLobby();startCombatFromLobby();return open;};
            out.open=watch();out.smash=look();setArenaFixedStage('1v1');watch();out.duel=[...look(),arenaStands.queue.length>0];
            start('player');out.play=look();arenaPortableSetMode('director');out.midway=arenaFixedMode();watch();out.back=look();setArenaFixedStage('rotate');return out;
        });
        assert.deepEqual(r,{open:['LOBBY',0],smash:['smash',8,'smash'],duel:['1v1',2,'1v1',true],play:['1v1',2,''],midway:'',back:['1v1',2,'1v1']});await s.context.close();
    });
    await check('v1.85: Jugar stays in the chosen stage to the end; the path uses its own and the rest of the matches keep theirs',async()=>{
        const s=await open({width:390,height:844}),r=await s.page.evaluate(()=>{
            const out={},live=()=>fighters.filter(f=>!f.eliminated),start=count=>arenaPortableStart({count,classKey:'kame',mode:'player'}),drop=n=>{for(const f of live().filter(f=>!f.isStreamer).slice(0,live().length-n)){f.permanentlyOut=true;f.joinsUsed=99;handleFighterKO(f,live()[0]);}return activeMode;};
            const stage=(name,count)=>{setArenaFixedStage(name);start(count);const first=[activeMode,fighters.length,fighters.some(f=>f.isStreamer),arenaStandsOn()];return [...first,drop(5>fighters.length?2:5),drop(2)];};
            out.iso=stage('iso',12);out.few=stage('iso',4);out.smash=stage('smash',12);out.duel=stage('1v1',12);out.kept=arenaPortableProfile.count;
            setArenaFixedStage('iso');ArenaPlay.startStage(0);out.path=[activeMode,fighters.length,arenaFixed.play];
            openLobby(true);out.other=arenaFixed.play;out.rotate=stage('rotate',12);
            arenaPortableOpen();const box=document.getElementById('arenaPortableRotation'),row=()=>[...document.querySelectorAll('[data-portable-count]')].filter(b=>!b.disabled).length;
            const rows=[...box.querySelectorAll('.arena-game-row')].map(x=>x.hidden);document.querySelector('[data-stage=smash]').click();out.ui=[box.hidden,...rows,row(),document.querySelector('[data-portable-count].is-selected')?.dataset.portableCount];
            document.querySelector('[data-stage=rotate]').click();out.ui.push(row());return out;
        });
        assert.deepEqual(r,{iso:['iso',12,true,false,'iso','iso'],few:['iso',4,true,false,'iso','iso'],smash:['smash',8,true,false,'smash','smash'],duel:['1v1',2,true,false,'1v1','1v1'],kept:12,
            path:['1v1',2,'1v1'],other:'',rotate:['iso',12,true,false,'smash','1v1'],ui:[false,false,true,true,3,'8',7]});
        await s.context.close();
    });
    await check('the path: locked fights are dark tiles, and a fight brings its cast, sides, stage, lives and surprises',async()=>{
        const s=await open({width:390,height:844}),r=await s.page.evaluate(()=>{
            const out={},tick=n=>{for(let i=0;i<n;i++)updatePhysicsAndAI();},who=id=>fighters.find(f=>f.castId===id),me=()=>fighters.find(f=>f.isStreamer);
            const save=i=>{arenaPlayProgress.path.fill(0);arenaPlayProgress.path.fill(1,0,i);};
            save(3);arenaPlayBuildPath();const tiles=[...document.querySelectorAll('[data-play-stage]')];
            out.list=[tiles.length,tiles.filter(b=>b.classList.contains('is-dark')).length,tiles[4].querySelectorAll('.arena-path-face').length,tiles[4].textContent,tiles[2].querySelectorAll('.arena-path-face').length,tiles[2].querySelector('strong').textContent,document.querySelectorAll('.arena-path-step strong').length];
            arenaPlayProgress.path.fill(1);const start=i=>{ArenaPlay.startStage(i);return fighters.map(f=>f.castId||'me').join(' ');};
            out.three=[start(2),who('kai').side===me().side,canFighterAttack(who('kai'),me()),canFighterAttack(who('rin'),me()),activeMode,MAX_OPPORTUNITIES];
            // Original: somebody arrives and the duel opens; whoever was there does not heal with the change of stage.
            start(5);out.arrive=[activeMode];who('seki').hp=who('seki').maxHp*.4;tick(3);out.arrive.push(activeMode,!!who('rin'),who('seki').hp<who('seki').maxHp*.5);
            // Lives for you, one long life for the giant; both sides count until nobody is left.
            start(6);out.giant=[who('gorr').radius>30||(tick(2),who('gorr').radius>30),me().joinsUsed,who('gorr').joinsUsed];me().immunityTimer=0;handleFighterKO(me(),who('gorr'));out.giant.push(koSequenceActive,!!me().playReturnAt);tick(100);out.giant.push(me().eliminated);handleFighterKO(me(),who('gorr'));out.giant.push(koSequenceActive,pendingArenaResult.winner.isStreamer);
            // By time: everybody comes back and the sides are counted, not the best fighter.
            start(7);who('kenji').kills=5;who('elena').kills=6;matchTimeSeconds=1;tickArenaRoundSecond();out.time=[rejoinRuleMode,pendingArenaResult.reason,pendingArenaResult.winner.isStreamer];
            // Holding out: alive at 00:00 is enough.
            start(3);who('gorr').kills=1;matchTimeSeconds=1;tickArenaRoundSecond();out.last=pendingArenaResult.winner.isStreamer;
            // The betrayal: with two rivals left, one or two of the three allies change side and the fight goes on.
            const turned=new Set();for(let k=0;k<12;k++){start(17);for(const id of ['daigo','kenji','oni'])handleFighterKO(who(id),me());const before=fighters.filter(f=>f.castId&&f.side==='me').length;handleFighterKO(who('hana'),me());turned.add(before+'-'+['aurelio','zumbo','rin'].filter(id=>who(id).side==='x').length);}
            for(const f of fighters.filter(f=>f.side==='x'&&!f.eliminated)){if(koSequenceActive)turned.add('early');handleFighterKO(f,me());}
            out.side=[[...turned].sort(),koSequenceActive,pendingArenaResult.winner.isStreamer];
            // One after another, and then nobody.
            start(26);handleFighterKO(who('raizAnciano'),me());out.row=[koSequenceActive,!!who('oniRey')];handleFighterKO(who('oniRey'),me());out.row.push(koSequenceActive);handleFighterKO(who('aurelioNegro'),me());out.row.push(koSequenceActive);
            // A normal match afterwards keeps nothing of the path.
            openLobby(true);arenaPlayReturnRules();arenaPortableStart({count:4,classKey:'kame',mode:'player'});out.after=[fighters.length,fighters.some(f=>f.side||f.giant||f.castId),arenaPathFight];return out;
        });
        assert.deepEqual(r,{list:[30,26,0,'5🔒',4,'On the same side',2],three:['me kai rin kitsu cuervo',true,false,true,'smash',1],arrive:['1v1','smash',true,true],giant:[true,1,2,false,true,false,true,false],time:['timed','timed',true],last:true,
            side:[['3-1','3-2'],true,true],row:[false,true,false,true],after:[4,false,null]});await s.context.close();
    });
    // ----- v1.98 · The revision of the 19 points -----
    await check('Opciones and the start fit a narrow phone in eight languages, and Spanish keeps one word for each thing',async()=>{
        const {context,page}=await open({width:360,height:640});
        const wide=ids=>page.evaluate(ids=>ids.flatMap(id=>[...document.querySelectorAll(id+','+id+' *')]).filter(n=>n.checkVisibility()&&n.getBoundingClientRect().width).filter(n=>{const r=n.getBoundingClientRect();const box=(n.closest('.arena-game-sheet')||document.body).getBoundingClientRect();return r.right>box.right+1||r.left<box.left-1||(n.tagName==='BUTTON'&&!n.classList.contains('arena-help-i')&&n.scrollWidth>n.clientWidth+1);}).map(n=>n.id||n.className||n.textContent),ids);
        const old=()=>page.evaluate(()=>{const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(w.nextNode()){const t=w.currentNode.textContent.trim();if(t&&w.currentNode.parentElement.checkVisibility()&&/\blobby\b|\b1 ?vs? ?1\b|isom[ée]tric|\bbatalla\b|berserk|amigos/i.test(t))out.push(t);}return out;});
        for(const language of ['es','en','fr','de','zh','ja','pt','it']){
            await page.evaluate(l=>{setLanguage(l);arenaGameShowTitle(true);},language);
            assert.deepEqual(await wide(['#arenaGamePlay','#arenaGameFriends','#arenaGameInvite']),[],language);if(language==='es')assert.deepEqual(await old(),[]);
            await page.evaluate(()=>{arenaPortableProfile.touchMode='joystick';arenaGameShowOptions(true);});
            for(const tab of ['sound','controls','screen']){await page.evaluate(tab=>{document.querySelector('[data-option-tab='+tab+']').click();document.querySelector('#arenaOptions-'+tab+' .arena-option-more').click();},tab);
                assert.deepEqual(await wide(['#arenaGameOptions']),[],language+' '+tab);if(language==='es')assert.deepEqual(await old(),[]);}
            await page.evaluate(()=>arenaGameShowOptions(false));
        }
        await context.close();
    });
    await check('v1.116.1 Fullscreen sits in the top right corner lying down and covers nothing',async()=>{
        for(const viewport of [{width:844,height:390},{width:667,height:375},{width:932,height:430}]){
            const s=await open(viewport),q=s.page,look=()=>q.evaluate(()=>{
                arenaMobileDuelAt=0;arenaMobileFitDuelBars();
                const box=n=>{const r=n.getBoundingClientRect();return {id:n.id||n.textContent.trim().replace(/\s+/g,' ').slice(0,24),l:r.left,t:r.top,r:r.right,b:r.bottom};},fs=document.getElementById('arenaPortableFullscreen'),me=box(fs);
                const others=[...document.querySelectorAll('#arenaMobileFloating button,#viewport16x9 .hud-glass,#hud1v1Bars16,#lobbyOverlay16,#arenaBossBar16,#arenaSquadBar16')].filter(n=>n!==fs&&n.checkVisibility({visibilityProperty:true})&&n.getBoundingClientRect().width).map(box);
                return {right:innerWidth-me.r,top:me.t,hit:fs.contains(document.elementFromPoint((me.l+me.r)/2,(me.t+me.b)/2)),over:others.filter(o=>o.l<me.r&&o.r>me.l&&o.t<me.b&&o.b>me.t).map(o=>o.id),seen:others.length};});
            const right=async name=>{const r=await look();assert.deepEqual([r.right,r.top,r.hit,r.over],[6,6,true,[]],name+' '+viewport.width);assert.ok(r.seen>2,name);};
            for(const [name,count,teams] of [['duel',2,false],['arena',8,false],['teams',8,true]]){
                await q.evaluate(([count,teams])=>{setArenaSquads({on:teams,size:'2x4'});arenaPlayLaunch({kind:'quick',stage:-1},count);},[count,teams]);await q.waitForTimeout(500);await right(name);
            }
            await q.evaluate(()=>{setArenaSquads({on:false});arenaPlayProgress.path.fill(3);arenaPlayStartStage(13);});await q.waitForTimeout(500);await right('path');
            await q.locator('#arenaPortableFullscreen').tap();await q.waitForTimeout(200);await right('after the tap');await s.context.close();
            const v=await open(viewport);await v.page.locator('#arenaGameWatch').tap();await v.page.waitForTimeout(500);
            const r=await v.page.evaluate(()=>{const a=document.getElementById('arenaPortableFullscreen').getBoundingClientRect(),b=document.getElementById('lobbyOverlay16').getBoundingClientRect(),x=document.getElementById('arenaViewerExit').getBoundingClientRect();return [innerWidth-a.right,b.right<=a.left,x.right<=b.left||b.top>=x.bottom];});
            assert.deepEqual(r,[6,true,true],'viewer '+viewport.width);await v.context.close();
        }
    });
    await check('v1.117 The settings lost along the way are back in Opciones and in Modo espectador',async()=>{
        // Arrange buttons: from the title and in a fight; ✓ gives the menus back.
        for(const viewport of [{width:390,height:844},{width:844,height:390}])for(const from of ['title','fight']){
            const s=await open(viewport),q=s.page,name=from+' '+viewport.width;
            await q.evaluate(from=>{if(from==='fight')arenaPlayLaunch({kind:'quick',stage:-1},4);},from);await q.waitForTimeout(500);
            if(from!=='title')await q.evaluate(()=>arenaGameShowPause(true));
            const shown=()=>q.evaluate(()=>ARENA_GAME_SHEETS.filter(id=>!document.getElementById(id).hidden));
            await q.evaluate(()=>arenaGameShowOptions(true));const menus=await shown();
            await q.locator('[data-option-tab=controls]').tap();await q.locator('#arenaOptions-controls .arena-option-more').tap();await q.locator('[data-option=arrange]>button').tap();await q.waitForTimeout(400);assert.deepEqual(await shown(),[],name);
            const guard=q.locator('#arenaMobileGuard'),box=await guard.boundingBox();assert.ok(box?.width>30,name);
            await q.mouse.move(box.x+box.width/2,box.y+box.height/2);await q.mouse.down();await q.mouse.move(box.x-20,box.y+box.height/2,{steps:4});await q.mouse.up();
            const moved=await guard.boundingBox();assert.ok(box.x-moved.x>30,name+' moves');
            // Dropped on its neighbour it stops beside it instead of sending every button home.
            await q.mouse.move(moved.x+moved.width/2,moved.y+moved.height/2);await q.mouse.down();await q.mouse.move(box.x+box.width*1.6,box.y+box.height/2,{steps:12});await q.mouse.up();
            assert.equal(await q.evaluate(()=>document.documentElement.dataset.mobileAutoSeparated||''),'',name+' stops');
            await q.evaluate(()=>{const n=document.getElementById('arenaMobileEditSize');n.value='90';n.dispatchEvent(new Event('input'));});
            assert.equal(await q.evaluate(()=>JSON.parse(localStorage.getItem('arenaLiveMobileModeLayoutsV1')).player.size),90,name);
            await q.locator('#arenaMobileEditReset').tap();assert.deepEqual(await q.evaluate(()=>[arenaMobileLayout.size,arenaMobileLayout.custom]),[70,false]);
            const clear=await q.evaluate(()=>{const see=()=>['touchJoystick','arenaMobileJump'].map(id=>Number(getComputedStyle(document.getElementById(id)).opacity)),full=see();arenaGameSetClearButtons(50);const half=see();arenaGameSetClearButtons(0);return half.map((n,i)=>Math.round(n/full[i]*100));});assert.deepEqual(clear,[50,50],name+' see through');
            await q.locator('#arenaMobileEditDone').tap();await q.waitForTimeout(200);assert.deepEqual(await shown(),menus,name+' back');
            assert.equal(await q.evaluate(()=>document.getElementById('arenaMobileEditBar').hidden),true);await s.context.close();
        }
        // Each one stays after closing the game; the path borrows the bots without saving it.
        const s=await open({width:390,height:844}),q=s.page;
        await q.evaluate(()=>{arenaGameShowOptions(true);const set=(id,v)=>{const n=document.querySelector('[data-option='+id+']>input');n.value=v;n.dispatchEvent(new Event('input',{bubbles:true}));};set('volume','25');set('clear','40');arenaGameSetBots(false);});
        const read=()=>q.evaluate(()=>{arenaGameShowOptions(true);return [document.querySelector('[data-option=volume]>input').value,document.querySelector('[data-option=clear]>input').value,document.documentElement.style.getPropertyValue('--arena-button-opacity'),autoAttackEnabled];});
        assert.deepEqual(await read(),['25','40','0.6',false]);await q.reload({waitUntil:'load'});await ready(q);assert.deepEqual(await read(),['25','40','0.6',false]);
        await q.evaluate(()=>{arenaGameShowOptions(false);ArenaPlay.startStage(0);});assert.equal(await q.evaluate(()=>autoAttackEnabled),true);
        await q.reload({waitUntil:'load'});await ready(q);assert.equal(await q.evaluate(()=>autoAttackEnabled),false,'the path gives it back');
        // A voice of one's own, and back to Don Ulo.
        const rate=8000,wav=Buffer.alloc(44+rate);wav.write('RIFF',0);wav.writeUInt32LE(36+rate,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(rate,40);for(let i=0;i<rate/2;i++)wav.writeInt16LE(Math.round(9000*Math.sin(i/3)),44+i*2);
        await q.evaluate(()=>arenaGameShowOptions(true));await q.setInputFiles('#arenaGameVoiceFiles',[{name:'ko.wav',mimeType:'audio/wav',buffer:wav}]);
        await q.waitForFunction(()=>!document.querySelector('[data-option=voiceBack]').hidden&&document.querySelector('[data-option=voiceNote]').textContent);assert.match(await q.evaluate(()=>document.querySelector('[data-option=voiceNote]').textContent),/^1 /);
        await q.evaluate(()=>document.querySelector('[data-option=voiceBack]>button').click());await q.waitForFunction(()=>document.querySelector('[data-option=voiceBack]').hidden&&!arenaPack.clips.size);
        // Modo espectador: presets and the tiles of the rules; Jugar ahora has no presets.
        const seen=mode=>q.evaluate(mode=>{arenaGameShowOptions(false);arenaGameOpenSetup(mode);return [document.getElementById('arenaPortablePresets').checkVisibility(),[...document.querySelectorAll('#arenaPortablePlay button')].filter(n=>n.checkVisibility()).length];},mode);
        assert.deepEqual(await seen('player'),[false,6]);assert.deepEqual(await seen('director'),[true,4]);
        await q.locator('[data-game-preset=cup]').tap();
        assert.deepEqual(await q.evaluate(()=>[rejoinRuleMode,MAX_OPPORTUNITIES,arenaPreset.id,document.querySelector('[data-game-preset=cup]').getAttribute('aria-pressed'),document.querySelector('#arenaPortableRules [data-game-rule-mode=lives]').getAttribute('aria-pressed')]),['3_lives',1,'cup','true','true']);
        await q.locator('#arenaPortablePlay [data-roster-rule=powers]').tap();assert.equal(await q.evaluate(()=>document.querySelector('[data-game-preset=cup]').getAttribute('aria-pressed')),'false');
        await q.locator('[data-game-preset=factory]').tap();assert.deepEqual(await q.evaluate(()=>[rejoinRuleMode,arenaCombatRules.powerMode]),['free','full']);
        await s.context.close();
    });
    await check('v1.103: Multijugador fits lying down, the fighters of the title stand clear of the menu, and a new language reaches every visible label',async()=>{
        for(const viewport of [{width:844,height:390},{width:667,height:375}]){
            const s=await open(viewport);await s.page.evaluate(()=>document.getElementById('arenaGameFriends').click());
            for(const lang of ['es','en','fr','de','zh','ja','pt','it']){
                const r=await s.page.evaluate(lang=>{setLanguage(lang);const box=id=>document.getElementById(id).getBoundingClientRect(),go=box('arenaRoomGo'),back=box('arenaRoomClose'),sheet=document.querySelector('.arena-room-sheet');return [go.bottom<=back.top,back.bottom<=innerHeight,sheet.scrollHeight<=sheet.clientHeight+1];},lang);
                assert.deepEqual(r,[true,true,true],lang+' '+viewport.width);
            }
            await s.context.close();
        }
        for(const viewport of [{width:360,height:640},{width:375,height:667}]){
            const s=await open(viewport),room=await s.page.evaluate(()=>document.querySelector('.arena-game-menu').getBoundingClientRect().top-document.querySelector('.arena-game-logo').getBoundingClientRect().bottom);
            assert.ok(room>100,viewport.width+': '+room);await s.context.close();
        }
        // The two stages behind the menu are live: their vote and counter depend on the second, not on the language.
        const read=page=>page.evaluate(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),out=[];while(w.nextNode()){const e=w.currentNode.parentElement,t=w.currentNode.textContent.trim();if(t&&e.checkVisibility()&&!e.closest('script,style,select,.arena-narrator,#card-9x16,#card-16x9'))out.push(t);}return out;});
        const lang=l=>`Object.defineProperty(navigator,'languages',{get:()=>['${l}']})`;
        for(const [from,to] of [['en','es'],['es','en'],['es','ja']]){
            const a=await open({width:390,height:844},lang(to)),b=await open({width:390,height:844},lang(from));
            await b.page.evaluate(l=>setLanguage(l),to);await b.page.waitForTimeout(150);assert.deepEqual(await read(b.page),await read(a.page),from+' > '+to);
            await a.context.close();await b.context.close();
        }
    });
    // ----- Without storage -----
    await check('v1.123 The prologue: it waits in silence, Zumbo speaks first, every menu is translated and it ends at the gate without leaving a trace',async()=>{
        const {context,page}=await open({width:844,height:390}),before=await page.evaluate(()=>JSON.stringify([rejoinRuleMode,MAX_OPPORTUNITIES,autoAttackEnabled]));
        const texts=await page.evaluate(()=>{const out=[];for(const [i,language] of ARENA_MOBILE_LANGUAGE_CODES.entries()){
            setLanguage(language);arenaPlayShowGate(true);arenaPlayShowPath(true);
            for(const row of ARENA_COMIC_TEXT.slice(-7)){const all=['arenaGameTitle','arenaGameLearn','arenaGameGate','arenaGamePath'].map(id=>document.getElementById(id).textContent).join(' ');const bare=row[i].replace(/^(👋|▶) /u,'');if(!all.includes(bare))out.push(language+': '+bare);}
            arenaPlayShowPath(false);arenaPlayShowGate(false);}
            setLanguage('es');return out;});
        assert.deepEqual(texts,[]);
        await page.evaluate(()=>{window.__said=[];const draw=arenaDrawSpeechBubble;arenaDrawSpeechBubble=(f,line)=>{__said.push([f.pathId||f.name||f.username,line]);return draw(f,line);};document.getElementById('arenaGameFirst').click();});
        await page.waitForFunction(()=>arenaComic&&gameState==='COMBAT');
        assert.deepEqual(await page.evaluate(()=>[arenaComic.room,fighters.length,activeMode,arenaLink.hush(),__said.length]),[0,3,'smash',true,0]);
        await page.waitForFunction(()=>__said.length>1,null,{timeout:20000});assert.equal(await page.evaluate(()=>[__said[0][1],__said[1][1]].join('|')),'¡Zum!|Zumbo pregunta si se colgó el juego.');
        for(let room=0;room<12;room++){await page.evaluate(()=>{arenaComicEnter(arenaComic.room+1);});assert.equal(await page.evaluate(()=>arenaComic.room),room+1);await page.waitForTimeout(150);}
        await page.evaluate(()=>arenaComicEnter(13));
        assert.deepEqual(await page.evaluate(()=>[arenaComic,document.getElementById('arenaGameGate').hidden,document.getElementById('arenaGameTitle').hidden,arenaPlayProgress.trained]),[null,false,false,1]);
        await page.locator('#arenaPlayGateClose').tap();
        assert.deepEqual(await page.evaluate(()=>[document.getElementById('arenaGameFirst').checkVisibility(),JSON.stringify([rejoinRuleMode,MAX_OPPORTUNITIES,autoAttackEnabled])]),[false,before]);
        await context.close();
    });
    await check('without storage the path still plays',async()=>{
        const s=await open({width:844,height:390},()=>{Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('blocked','SecurityError');}});});
        await s.page.evaluate(()=>ArenaPlay.startStage(0));await finish(s.page,true);await s.page.locator('#arenaPlayNext').waitFor({state:'visible'});
        assert.equal(await s.page.evaluate(()=>ArenaPlay.getProgress().wins),1);await s.context.close();
    });
    assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,checks:checks.length}));
}finally{await browser.close();await rm(dir,{recursive:true,force:true});}
