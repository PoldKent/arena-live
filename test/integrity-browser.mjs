// Lifecycle and participation contracts. No LIVE connection or machine-specific FPS assertions.
import assert from 'node:assert/strict';
import {openTestApp,classicStartScript,useClassicStart,fullLobbyScript} from './browser-test-env.mjs';
const app=await openTestApp(),errors=[],checks=[];
let page;
try {
    page=await app.browser.newPage({viewport:{width:1720,height:900}});
    page.on('pageerror',e=>errors.push(e.stack));
    await page.route('https://**',r=>r.abort());
    await page.addInitScript(classicStartScript);
    await page.addInitScript(()=>{
        window.testIntervals=[];window.testFinals=[];
        window.setInterval=(fn,ms)=>{testIntervals.push({fn,ms});return testIntervals.length;};
        const timeout=window.setTimeout.bind(window),raf=window.requestAnimationFrame.bind(window);
        window.setTimeout=(fn,ms,...args)=>{if(String(fn).includes('triggerVictoryScreen')){testFinals.push(()=>fn(...args));return -testFinals.length;}return timeout(fn,ms,...args);};
        window.requestAnimationFrame=fn=>fn.name==='gameLoop'?0:raf(fn);
    });
    await page.addInitScript(fullLobbyScript);
    await page.goto(app.url,{waitUntil:'load'});
    await page.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized);
    await useClassicStart(page);
    await page.evaluate(()=>{
        window.fixture=(count=8)=>{
            toggleSettingsModal(false);isGamePaused=false;isSettingsOpen=false;
            gameState='LOBBY';koSequenceActive=false;soundEnabled=false;autoChatEnabled=false;countdownsEnabled=false;
            arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};arenaRuntime={...ARENA_RUNTIME_DEFAULTS,...arenaClassicRuntime};setArenaRandomSeed(4521);
            setRejoinRuleMode('3_lives');setPlayerLives(1);applyPlayerCountPreset(count);startCombatFromLobby();
            setRejoinRuleMode('free'); // by lives nobody new enters mid-round (v1.83)
            autoAttackEnabled=false;testFinals.length=0;chatRateLimits.clear();
        };
    });
    const check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS',name);};
    await check('Rematch restores all 128 round participants from combat and victory without historical viewers',async()=>{
        const r=await page.evaluate(()=>{fixture(128);const before=fighters.map(f=>f.name).sort();rematchSamePlayers();const combat=fighters.map(f=>f.name).sort();triggerVictoryScreen(fighters[0]);rematchSamePlayers();return {before,combat,victory:fighters.map(f=>f.name).sort()};});
        assert.equal(r.before.length,128);assert.deepEqual(r.combat,r.before);assert.deepEqual(r.victory,r.before);
    });
    await check('Rematch keeps Prota, class preferences and late entrants',async()=>{
        const r=await page.evaluate(()=>{fixture(8);const f=addOrBoostFighter('@operator','tiktok',true,'ninja',true);addOrBoostFighter('@late','tiktok',false,'titan',true);const before=fighters.map(ArenaCore.rosterEntry);rematchSamePlayers();return {before,after:fighters.map(ArenaCore.rosterEntry),hosts:fighters.filter(f=>f.isStreamer).length};});
        assert.deepEqual(r.after,r.before);assert.equal(r.hosts,1);
    });
    await check('A second life clears old killer and bonuses; an unassisted fall cannot credit that old killer',async()=>{
        const r=await page.evaluate(()=>{fixture();setPlayerLives(3);const [a,v]=fighters;v.berserkTimer=v.critBoostTimer=300;applyDamage(v,10000,a);const first=a.kills;addOrBoostFighter(v.name,v.platformKey,false,v.archetypeKey,true);const state=[v.lastAttacker,v.berserkTimer,v.critBoostTimer,v.joinsUsed];handleFighterKO(v,null);return {first,after:a.kills,state};});
        assert.equal(r.first,1);assert.equal(r.after,1);assert.deepEqual(r.state,[null,0,0,2]);
    });
    await check('Only effective HP damage counts, and stale ring-out attribution expires',async()=>{
        const r=await page.evaluate(()=>{fixture();const [a,v]=fighters;v.hp=1;applyDamage(v,60,a);const credited=a.damageDealt;const another=fighters[2];applyDamage(another,1,a);const before=a.kills;arenaSimulationTick+=481;handleFighterKO(another,a);return {credited,before,after:a.kills};});
        assert.equal(r.credited,1);assert.equal(r.after,r.before);
    });
    await check('A K.O. from an ultra that ends the match is an ULTRA K.O. with its own scene; a super, or a later punch, keeps the normal one',async()=>{
        const r=await page.evaluate(()=>{
            const end=(factor,type,after)=>{fixture(2);activeEffects.length=0;const [a,v]=fighters;a.activeSpecialFactor=factor;applyDamage(v,after?1:10000,a,false,type);a.activeSpecialFactor=1;if(after){v.invulnerableTimer=0;applyDamage(v,10000,a,false,'melee');}
                const e=activeEffects.find(x=>x.type==='ultraKO');return {out:v.eliminated,ultra:!!e,plain:!document.getElementById('koSlowMoOverlay16').classList.contains('hidden'),e};};
            const superKo=end(1,'special'),punch=end(2,'special',true),ultra=end(2,'special'),e=ultra.e,at=fighters.map(f=>[f.x,f.y]);
            for(let i=0;i<20;i++)updatePhysicsAndAI();const held=JSON.stringify(at)===JSON.stringify(fighters.map(f=>[f.x,f.y]));renderBothScreensSimultaneously();
            let left=0;while(activeEffects.includes(e)&&left++<400)updatePhysicsAndAI();
            return [superKo,punch,ultra].map(({out,ultra,plain})=>({out,ultra,plain})).concat({held,left,name:e.name});
        });
        assert.deepEqual(r.slice(0,3),[{out:true,ultra:false,plain:true},{out:true,ultra:false,plain:true},{out:true,ultra:true,plain:false}]);
        assert.equal(r[3].held,true);assert.ok(r[3].left<250,'slow motion must not stretch the scene');assert.ok(r[3].name);
    });
    await check('v1.29 a thrown fighter falls flat unless it jumps or presses Defensa on the way down; powers look for the rival',async()=>{
        const r=await page.evaluate(()=>{
            const fall=(mode,act)=>{fixture(2);activeMode=mode;autoAttackEnabled=false;setArenaRandomSeed(9);const [a,v]=fighters;v.isStreamer=true;streamerManualControl=true;v.archetypeKey='kame';
                const g=WORLD_H*.79-v.radius;Object.assign(a,{x:430,y:g,onGround:true});Object.assign(v,{x:470,y:g,onGround:true,immunityTimer:0,jumpsLeft:2});
                arenaLaunchBoost=1.2;applyDamage(v,12,a,false,'normal','up');arenaLaunchBoost=1;let flat=false,n=0;
                for(;n<500&&!v.eliminated;n++){if(act==='jump'&&v.vy>1&&v.launchFly&&v.knockbackTimer<=0){performFighterJump(v,true,false);act='';}
                    if(act==='tech'&&v.vy>1&&v.launchFly)triggerProtagonistDefense(true);
                    updatePhysicsAndAI();if(v.downTimer>0){flat=true;break;}if(v.onGround)break;}
                triggerProtagonistDefense(false);streamerManualControl=false;return flat;};
            const falls=['1v1','smash'].map(m=>[fall(m),fall(m,'jump'),fall(m,'tech')]);
            const aim=(key,dx,dy,facing)=>{fixture(2);activeMode='smash';autoAttackEnabled=false;const [a,v]=fighters;a.archetypeKey=key;const g=WORLD_H*.79-a.radius;Object.assign(a,{x:480,y:g,facing,onGround:true,energy:40,aiSpecialCooldown:0});Object.assign(v,{x:480+dx,y:g+dy,immunityTimer:0,shieldTimer:0,hp:v.maxHp});
                a.activeSpecialAim=arenaAimPower(a,'forward');arenaSpecialCaster=a;executeFighterSkill(a,CLASS_COMMANDS[key].powers[0]);arenaSpecialCaster=null;a.activeSpecialAim='forward';for(let i=0;i<30&&v.hp===v.maxHp;i++)arenaStepLivePowers(1);return v.hp<v.maxHp;};
            return {falls,behind:['kame','ninja','esmeralda','bushido'].map(k=>aim(k,-120,0,1)),above:['kame','bushido','esmeralda'].map(k=>aim(k,20,-150,1))};
        });
        assert.deepEqual(r.falls,[[true,false,false],[true,false,false]]);
        assert.deepEqual(r.behind,[true,true,true,true]);assert.deepEqual(r.above,[true,true,true]);
    });
    await check('v1.31 a jump clears hits and powers in the big arena, holding down crouches on the platforms, and a bot still reaches who crouches',async()=>{
        const r=await page.evaluate(()=>{
            const pair=(mode,key='kame')=>{fixture(2);activeMode=mode;autoAttackEnabled=false;setArenaRandomSeed(4);const [b,me]=fighters;me.isStreamer=true;streamerManualControl=true;for(const k in keys)keys[k]=false;
                const g=mode==='iso'?WORLD_H*.56:WORLD_H*.79-17.5;b.archetypeKey=key;Object.assign(b,{x:440,y:g,facing:1,onGround:true,attackCooldown:0,z:0,vz:0,immunityTimer:0});Object.assign(me,{x:482,y:g,facing:-1,onGround:true,z:0,vz:0,vx:0,vy:0,immunityTimer:0,shieldTimer:0,hp:me.maxHp});return [b,me];};
            const strike=b=>{performMeleeAttack(b,'forward');for(const p of pendingMeleeAttacks)p.due=arenaSimulationTick;resolveMeleeAttacks();};
            const power=b=>{b.activeSpecialAim='forward';arenaSpecialCaster=b;executeFighterSkill(b,CLASS_COMMANDS[b.archetypeKey].powers[0]);arenaSpecialCaster=null;};
            const iso=(key,z,act)=>{const [b,me]=pair('iso',key);me.z=z;act(b);return me.hp<me.maxHp;};
            const keysOf=['kame','ninja','titan','trueno','esmeralda','bushido','guardian'];
            const crouch=mode=>{const [b,me]=pair(mode);keys.s=true;for(let i=0;i<4;i++)updatePhysicsAndAI();const low=me.crouching,pose=getArenaFighterPixelPose(me,1000).state;b.attackCooldown=0;b.facing=1;strike(b);const safe=me.hp===me.maxHp;
                autoAttackEnabled=true;for(let i=0;i<900&&me.hp===me.maxHp;i++)updatePhysicsAndAI();const reached=me.hp<me.maxHp;keys.s=false;autoAttackEnabled=false;return [low,pose,safe,reached];};
            const walk=(()=>{const [,me]=pair('iso');keys.s=true;for(let i=0;i<6;i++)updatePhysicsAndAI();keys.s=false;return !!me.crouching;})();
            const out={hit:[iso('kame',0,strike),iso('kame',40,strike)],floor:keysOf.map(k=>iso(k,0,power)),air:keysOf.map(k=>iso(k,45,power)),crouch:['1v1','smash'].map(crouch),walk};streamerManualControl=false;return out;
        });
        assert.deepEqual(r.hit,[true,false]);assert.deepEqual(r.floor,Array(7).fill(true));assert.deepEqual(r.air,[false,false,false,true,false,false,false],'only lightning reaches a jump');
        assert.deepEqual(r.crouch,[[true,'crouch',true,true],[true,'crouch',true,true]]);assert.equal(r.walk,false,'down walks in the big arena');
    });
    await check('Timed result is immutable, shows an eliminated champion and never repeats them in the podium',async()=>{
        const r=await page.evaluate(()=>{fixture();const leader=fighters[0];handleFighterKO(leader,fighters[1]);leader.kills=20;setRejoinRuleMode('timed');matchTimeSeconds=1;tickArenaRoundSecond();const original=pendingArenaResult.winner.kills;leader.kills=999;testFinals[0]();renderBothScreensSimultaneously();return {phase:gameState,id:currentWinner.id,dead:currentWinner.eliminated,kills:currentWinner.kills,original,drawn:arenaDrawOrder.map(f=>({id:f.id,dead:f.eliminated})),podium:arenaRoundResult.podium.map(f=>f.id),runners:[...document.querySelectorAll('[data-podium-id]')].map(n=>n.dataset.podiumId)};});
        assert.equal(r.phase,'VICTORY');assert.equal(r.dead,true);assert.equal(r.kills,r.original);
        assert.deepEqual(r.drawn,[{id:r.id,dead:false}]);assert.equal(new Set(r.podium).size,r.podium.length);assert.ok(!r.runners.includes(r.id));
    });
    await check('Victory preserves battlefield positions and freezes a locked winner before presentation',async()=>{
        const r=await page.evaluate(()=>{fixture();const before=fighters.map(f=>[f.x,f.y]);triggerVictoryScreen(fighters[0]);updatePhysicsAndAI();const after=fighters.map(f=>[f.x,f.y]);fixture(4);const winner=fighters[0];for(const f of fighters.slice(1))handleFighterKO(f,winner);winner.y=WORLD_H+150;updatePhysicsAndAI();const dead=winner.eliminated;testFinals[0]();return {before,after,dead,announcedDead:currentWinner.eliminated};});
        assert.deepEqual(r.after,r.before);assert.equal(r.dead,false);assert.equal(r.announcedDead,false);
    });
    await check('No survivor produces a draw instead of resurrecting the last attacker as champion',async()=>{
        const r=await page.evaluate(()=>{fixture(2);fighters=[fighters[0]];handleFighterKO(fighters[0],null);testFinals[0]();return {winner:currentWinner,draw:arenaRoundResult.draw,name:document.getElementById('victoryWinnerName16').textContent};});
        assert.equal(r.winner,null);assert.equal(r.draw,true);assert.ok(r.name.includes('🤝'));
    });
    await check('v1.41 a power is painted over whoever it hits, also a knocked-out body; its caster and whoever dodged stay on top, in every mode',async()=>{
        const r=await page.evaluate(()=>{
            const fighter=drawFighterOnCtx,effects=drawSpecialEffectsOnCtx,bodies=drawArenaKoBodies;let order=[];
            drawFighterOnCtx=(c,f)=>{order.push(f.id);};drawSpecialEffectsOnCtx=(c,b,t,i,layer='front')=>{order.push(layer);};
            drawArenaKoBodies=(c,b,covered,under=false)=>{for(const e of activeEffects)if(e.type==='koBody'&&!!covered?.has(e.victim)===under)order.push('ko');};
            const run=(count,big,dodge,ko)=>{
                fixture(count);evaluateArenaMode(true);activeEffects.length=0;
                const [a,b]=fighters;a.archetypeKey='kame';a.facing=1;a.activeSpecialFactor=big?2:1;b.x=a.x+60;b.y=a.y;b.z=a.z=0;b.hp=ko?1:b.maxHp;b.dodgeTimer=0;b.invulnerableTimer=0;
                const free=arenaMoveInvulnerable;if(dodge)arenaMoveInvulnerable=f=>f===b;
                try{executeFighterSkill(a,'!kame');}finally{arenaMoveInvulnerable=free;}
                const at=()=>{order=[];renderWorldToViewport(ctx16,960,540,a.x,a.y,1,[a,b],{x:0,y:0},0);return [order.indexOf(a.id)>order.indexOf('back'),order.indexOf(b.id)>order.indexOf('back'),order.indexOf('ko')>order.indexOf('back')];};
                const during=at();for(const e of activeEffects)e.timer-=big?66:36;activeEffects=activeEffects.filter(e=>e.timer>0); // v1.47: an ultra lasts 66
                return {mode:activeMode,during,left:activeEffects.some(e=>e.type==='powerCover')};};
            try{return {hit:[14,5,2].map(n=>run(n,false)),ultra:run(2,true),dodge:run(5,false,true),ko:run(5,false,false,true)};}
            finally{drawFighterOnCtx=fighter;drawSpecialEffectsOnCtx=effects;drawArenaKoBodies=bodies;}
        });
        assert.deepEqual(r.hit.map(x=>x.mode),['iso','smash','1v1']);
        for(const x of [...r.hit,r.ultra]){assert.deepEqual(x.during.slice(0,2),[true,false],JSON.stringify(x));assert.equal(x.left,false);}
        assert.deepEqual(r.dodge.during.slice(0,2),[true,true]);assert.equal(r.ko.during[2],false);
    });
    await check('Double K.O.: a blow already on its way, or a fall right behind, ends in a draw; an ultra or a life left does not',async()=>{
        const r=await page.evaluate(()=>{
            const duel=(lives=1)=>{fixture(2);setPlayerLives(lives);evaluateArenaMode(true);arenaDuelHitstop=0;const [a,b]=fighters;a.x=WORLD_W*.5-30;b.x=WORLD_W*.5+30;a.y=b.y=WORLD_H*.79-a.radius;a.onGround=b.onGround=true;a.facing=1;b.facing=-1;return [a,b];};
            // `loser` has already thrown a punch when `winner` finishes them.
            const punch=(winner,loser,due=arenaSimulationTick+1)=>pendingMeleeAttacks.push({attacker:loser,hits:[{target:winner,aim:'forward'}],damage:12,isCrit:false,launch:1,label:'',charged:false,due,reach:200,scale:3,pressed:arenaSimulationTick-1});
            const play=()=>{let n=0;while(!koSequenceActive&&n++<120)updatePhysicsAndAI();const title=document.getElementById('koSlowMoTitle16').textContent;testFinals[0]?.();return {n,title,winner:currentWinner?.id??null,draw:arenaRoundResult?.draw??null,phase:gameState};};
            const out={};
            {const [a,b]=duel();a.hp=5;punch(a,b);applyDamage(b,10000,a);out.waits=!koSequenceActive&&arenaEntryLocked();out.trade=play();out.kills=[a.kills,b.kills];}
            {const [a,b]=duel();a.hp=60;punch(a,b);applyDamage(b,10000,a);const r=play();out.survives={...r,won:r.winner===a.id,healed:fighters.find(f=>f.id===a.id).hp};}
            {const [a,b]=duel();applyDamage(b,10000,a);out.plain={now:koSequenceActive,hp:a.hp};testFinals[0]();}
            {const [a,b]=duel();a.x=STAGE_LEFT-90;a.y=WORLD_H+a.radius+120;a.onGround=false;handleFighterKO(b,null,true);const r=play();out.fall=r;}
            {const [a,b]=duel();a.x=STAGE_LEFT-60;a.y=WORLD_H*.4;a.vy=-3;a.onGround=false;handleFighterKO(b,null,true);const r=play();out.recovers={...r,won:r.winner===a.id};}
            {const [a,b]=duel();a.hp=5;punch(a,b);b.lastHitUltra=true;b.lastHitTick=arenaSimulationTick;b.lastHitLife=b.lifeSerial;b.lastAttacker=a;handleFighterKO(b,a);out.ultra=koSequenceActive;testFinals[0]();}
            {const [a,b]=duel();a.hp=5;punch(a,b);applyDamage(b,10000,a);const waiting=!!arenaDoubleKO;rematchSamePlayers();out.reset=[waiting,arenaDoubleKO];}
            return out;
        });
        assert.equal(r.waits,true);assert.equal(r.trade.draw,true);assert.equal(r.trade.winner,null);assert.match(r.trade.title,/^DOU?BLE KO!$/);assert.ok(r.trade.n<=45);assert.deepEqual(r.kills,[1,1]);
        assert.equal(r.survives.won,true);assert.equal(r.survives.draw,false);assert.equal(r.survives.title,'KO!');assert.ok(r.survives.n<=60&&r.survives.healed>60);
        assert.equal(r.plain.now,true,'without danger the round ends at once, as before');
        assert.equal(r.fall.draw,true);assert.equal(r.recovers.won,true);assert.ok(r.recovers.n<=32,'half a second at most');
        assert.equal(r.ultra,true,'an ultra decides');assert.deepEqual(r.reset,[true,null]);
    });
    await check('Fair special validation enforces energy and cooldown for every action origin',async()=>{
        const rows=await page.evaluate(()=>{fixture();const f=fighters[0],cmd=CLASS_COMMANDS[f.archetypeKey].powers[0];return ['ai','chat','prota','operator'].map(origin=>{f.energy=0;f.aiSpecialCooldown=0;f.castingSkill=null;const empty=queueFighterSkillWindup(f,cmd,origin);f.energy=50;f.aiSpecialCooldown=100;const waiting=queueFighterSkillWindup(f,cmd,origin);f.aiSpecialCooldown=0;const ready=queueFighterSkillWindup(f,cmd,origin);return {empty,waiting,ready,energy:f.energy,cooldown:f.aiSpecialCooldown};});});
        for(const r of rows)assert.deepEqual(r,{empty:false,waiting:false,ready:true,energy:17,cooldown:480});
    });
    await check('Optional participatory policy retains weak zero-energy chat casts while AI keeps its limits',async()=>{
        const r=await page.evaluate(()=>{fixture();arenaRuntime.specialPolicy='audience';const f=fighters[0],cmd=CLASS_COMMANDS[f.archetypeKey].powers[0];f.energy=0;f.aiSpecialCooldown=480;const ai=queueFighterSkillWindup(f,cmd,'ai'),chat=queueFighterSkillWindup(f,cmd,'chat');return {ai,chat,power:f.castingSkill.powerFactor};});
        assert.deepEqual(r,{ai:false,chat:true,power:.25});
    });
    await check('Settings pause receives chat without applying damage, healing or energy until resume',async()=>{
        const r=await page.evaluate(()=>{fixture();const f=fighters[0];f.hp=50;f.energy=0;isGamePaused=true;toggleSettingsModal(true);const accepted=ArenaLive.sendChat({username:f.name,platformKey:f.platformKey,message:'!jugar'});const paused=[isGamePaused,f.hp,f.energy,arenaAudienceQueue.length];toggleSettingsModal(false);isGamePaused=false;updatePhysicsAndAI();return {accepted,paused,resumed:[isGamePaused,f.hp,Math.floor(f.energy),arenaAudienceQueue.length]};});
        assert.equal(r.accepted,true);assert.deepEqual(r.paused,[true,50,0,1]);assert.deepEqual(r.resumed,[false,85,35,0]);
    });
    await check('Paused audience queue is bounded, deduplicated, expires and supports show-only policy',async()=>{
        const r=await page.evaluate(()=>{fixture();isGamePaused=true;for(let i=0;i<100;i++)processChatCommand('@q'+i,'tiktok','!jugar',null,true);processChatCommand('@q99','tiktok','!titan',null,true);const count=arenaAudienceQueue.length;for(const e of arenaAudienceQueue)e.receivedAt-=8001;isGamePaused=false;drainArenaAudienceQueue();const expired=arenaAudienceQueue.length;arenaRuntime.pausePolicy='show';isGamePaused=true;const before=fighters.length;processChatCommand('@skipped','tiktok','!jugar',null,true);return {count,expired,before,after:fighters.length,queued:arenaAudienceQueue.length};});
        assert.equal(r.count,64);assert.equal(r.expired,0);assert.equal(r.after,r.before);assert.equal(r.queued,0);
    });
    await check('Visual effects and rendering cannot alter the next seeded combat critical or RNG state',async()=>{
        const r=await page.evaluate(()=>{fixture();const [a,v]=fighters;for(const f of fighters.slice(2))f.eliminated=true;applyFighterArchetype(v,a.archetypeKey);a.x=300;v.x=320;a.y=v.y=300;a.facing=1;const hit=(seed,visual)=>{setArenaRandomSeed(seed);a.attackCooldown=0;a.castingSkill=null;a.energy=50;a.berserkTimer=a.critBoostTimer=0;a.chainCount=0;a.chainTarget=null;a.damageRest=0;v.eliminated=false;v.hp=v.maxHp=100000;v.shieldTimer=v.immunityTimer=0;v.castingSkill=null;if(visual){for(let i=0;i<100;i++)spawnParticle(-1000,-1000,'#fff');renderBothScreensSimultaneously();}performMeleeAttack(a);arenaSimulationTick+=2;resolveMeleeAttacks();return [100000-v.hp,arenaCombatRandom.state()];};for(let seed=0;seed<100;seed++){const a=hit(seed,false),b=hit(seed,true);if(JSON.stringify(a)!==JSON.stringify(b))return {seed,a,b};}return null;});
        assert.equal(r,null);
    });
    await check('Round timer advances with played simulation time and ignores wall-clock metrics callbacks',async()=>{
        const r=await page.evaluate(()=>{fixture();setRejoinRuleMode('timed');matchTimeSeconds=10;arenaRoundClockTicks=0;for(const timer of testIntervals.filter(t=>t.ms===1000))timer.fn();const before=matchTimeSeconds;for(let i=0;i<60;i++)updatePhysicsAndAI();isGamePaused=true;for(let i=0;i<60;i++)updatePhysicsAndAI();return {before,after:matchTimeSeconds};});
        assert.deepEqual(r,{before:10,after:9});
    });
    await check('Metrics show unavailable rather than fictitious LIVE taps when simulation is off',async()=>{
        const r=await page.evaluate(()=>{fixture();refreshArenaAudienceMetrics();const n=document.getElementById('topTapsPerSec');return {text:n.textContent,source:n.dataset.metricSource};});
        assert.deepEqual(r,{text:'—',source:'unavailable'});
    });
    await check('All rendered controls have unique IDs, including generated session settings',async()=>{
        const ids=await page.locator('[id]').evaluateAll(nodes=>nodes.map(n=>n.id));assert.equal(ids.length,new Set(ids).size);assert.ok(ids.includes('arenaRuntime_quality'));
    });
    await check('All visual quality levels preserve the same 128-fighter combat and random state',async()=>{
        const rows=await page.evaluate(()=>{
            const run=quality=>{arenaFighterSerial=0;arenaSimulationTick=0;fixture(128);arenaRuntime.quality=quality;autoAttackEnabled=true;setMonitorFocus('dual');
                for(let i=0;i<180;i++){updatePhysicsAndAI();if(i%20===0)renderBothScreensSimultaneously();}
                return{mode:activeMode,seed:arenaCombatRandom.state(),fighters:fighters.map(f=>({id:f.id,x:f.x,y:f.y,z:f.z,hp:f.hp,energy:f.energy,vx:f.vx,vy:f.vy,vz:f.vz,eliminated:f.eliminated,kills:f.kills,damage:f.damageDealt,casting:f.castingSkill}))};};
            return ['high','balanced','performance'].map(run);
        });assert.deepEqual(rows[0],rows[1]);assert.deepEqual(rows[1],rows[2]);
    });
    await check('A 30 FPS drawing limit changes draw frequency without slowing the fixed combat simulation',async()=>{
        const rows=await page.evaluate(()=>{
            const original=renderBothScreensSimultaneously;try{return[30,60].map(fps=>{arenaFighterSerial=0;arenaSimulationTick=0;fixture(32);arenaRuntime.renderFps=fps;autoAttackEnabled=true;let draws=0;renderBothScreensSimultaneously=()=>{draws++;};previousFrameTime=null;arenaLastRenderTime=null;simulationAccumulator=0;
                for(let i=0;i<=120;i++)gameLoop(i*1000/60);
                return{draws,tick:arenaSimulationTick,seed:arenaCombatRandom.state(),fighters:fighters.map(f=>[f.id,f.hp,f.x,f.y,f.energy,f.eliminated])};});}finally{renderBothScreensSimultaneously=original;}
        });assert.ok(rows[0].draws<rows[1].draws*.6);assert.ok(rows[1].draws>=119);assert.equal(rows[0].tick,rows[1].tick);assert.equal(rows[0].seed,rows[1].seed);assert.deepEqual(rows[0].fighters,rows[1].fighters);
    });
    await check('After a 128-player round the final duel draws no overhead labels (v0.80: the duel HUD at the top names both)',async()=>{
        const rows=await page.evaluate(()=>{fixture(128);for(const f of fighters.slice(2))f.eliminated=true;evaluateArenaMode(true);setMonitorFocus('dual');const original=drawFighterLabel,rows=[];drawFighterLabel=(ctx,f,x,y,nameFont,classFont,count)=>{rows.push({portrait:ctx===ctx9,nameFont,count});return original(ctx,f,x,y,nameFont,classFont,count);};try{renderBothScreensSimultaneously();return rows;}finally{drawFighterLabel=original;}});
        assert.equal(rows.length,0);
    });
    await check('Session settings remain open, persist choices and preserve calibrated OBS geometry',async()=>{
        await page.evaluate(()=>{fixture();setArenaObsCalibration('offset',13);setArenaObsCalibration('footer',92);toggleSettingsModal(true);
          const card=document.getElementById('arenaRuntimeCard'),section=card.closest('.arena-settings-section');
          selectArenaSettingsTab(section.dataset.settingsCategory,false);card.open=true;});
        await page.locator('#arenaRuntime_quality').selectOption('performance');await page.locator('#arenaRuntime_renderFps').selectOption('30');await page.evaluate(()=>{const panel=document.getElementById('arenaBalancePanel');selectArenaSettingsTab(panel.dataset.settingsCategory,false);panel.open=true;document.querySelector('[data-advanced="classes"]').open=true;});await page.locator('#arenaRuntime_warriorTargeting').selectOption('always');
        const r=await page.evaluate(()=>({open:isSettingsOpen,paused:isGamePaused,runtime:JSON.parse(localStorage.getItem(ARENA_RUNTIME_KEY)),obs:{...arenaObsCalibration}}));assert.equal(r.open,true);assert.equal(r.paused,false);assert.equal(r.runtime.quality,'performance');assert.equal(r.runtime.renderFps,30);assert.equal(r.runtime.warriorTargeting,'always');assert.equal(r.obs.offset,13);assert.equal(r.obs.footer,92);assert.ok(['16','19.5','20','21'].includes(r.obs.format));
    });
    await check('Configuration round-trip restores rules, both layouts, audio and OBS without replacing viewer profiles',async()=>{
        const r=await page.evaluate(()=>{fixture();setArenaObsCalibration('offset',13);setArenaRuntimeOption('masterVolume',35);setArenaCombatRule('damage',1.5);setRejoinRuleMode('timed');setMatchDuration(180);arenaWorkspace.layouts.stream.leftWidth=340;
            const config=ArenaLive.exportConfiguration(),profiles=JSON.stringify([...viewerProfiles]);setArenaObsCalibration('offset',2);setArenaRuntimeOption('masterVolume',0);setArenaCombatRule('damage',.5);arenaWorkspace.layouts.stream.leftWidth=220;
            const accepted=ArenaLive.importConfiguration(config);const actual=ArenaLive.exportConfiguration();return{accepted,profilesUnchanged:profiles===JSON.stringify([...viewerProfiles]),format:actual.format,rule:actual.rules.damage,volume:actual.runtime.masterVolume,obs:actual.obs,layouts:actual.layouts,round:actual.round,expected:config};});
        assert.equal(r.accepted,true);assert.equal(r.profilesUnchanged,true);assert.equal(r.format,'arena-live-configuration');assert.equal(r.rule,1.5);assert.equal(r.volume,35);assert.deepEqual(r.obs,r.expected.obs);assert.deepEqual(r.layouts,r.expected.layouts);assert.deepEqual(r.round,r.expected.round);
    });
    await check('v1.13: the simulated chat reacts to each stage of the fight and never grants boosts',async()=>{
        const r=await page.evaluate(()=>{
            fixture(8);setLanguage('es');autoChatEnabled=true;const said=[],original=appendChatMessage,state=()=>JSON.stringify(fighters.map(f=>[f.name,f.hp,f.maxHp,f.energy,f.shieldHP,f.tapKnockbackTimer,f.shieldTimer,f.berserkTimer,f.critBoostTimer,f.lives]));
            appendChatMessage=(name,platform,text)=>said.push([name,text]);
            const lines=stage=>ARENA_BOT_LINES[stage].es.map(l=>l.split(/\{[rw]\}/).filter(Boolean)),from=(stage,text)=>lines(stage).some(parts=>parts.every(p=>text.includes(p)));
            const flush=()=>{for(const e of arenaBotQueue)e.at=0;const n=said.length;let now=Date.now();for(let i=0;i<20&&arenaBotQueue.length;i++){now+=1900;document.querySelectorAll('.fighter-speech-bubble').forEach(n=>n.remove());for(const e of arenaBotQueue)e.until=now+1;lastAutoAudienceAt=now;arenaBotTalkTick(now,2400);}return said.slice(n);};
            const [a,b,c]=fighters.filter(arenaFighterIsBot);arenaBotQueue.length=0;
            fighters.slice(3).forEach(f=>{f.eliminated=true;});
            c.lives=1;b.lives=1;c.eliminated=true;arenaBotMoment('ko',a,c);arenaBotMoment('outProta',b,null);const before=state(),direct=flush().map(x=>x[1]),boosts=before===state()?0:1;
            const stages={};c.eliminated=true;stages.duel=arenaBotSituation(Object.assign(a,{kills:0,lastAttacker:null}));arenaBotRoundTick=-1e6;stages.free=Array.from({length:60},()=>arenaBotSituation(a)[0]);
            a.hp=a.maxHp*.1;stages.low=arenaBotSituation(a)[0];a.hp=a.maxHp;stages.out=arenaBotSituation(c)[0];
            triggerVictoryScreen(a);const win=flush();arenaLobbyChampion={name:a.name,platformKey:a.platformKey};gameState='LOBBY';const seen=f=>new Set(Array.from({length:40},()=>arenaBotSituation(f)[0]));
            stages.win=[...seen(a)].sort().join();stages.lose=[...seen(b)].sort().join();arenaLobbyChampion=null;stages.lobby=[...seen(a)].join();
            appendChatMessage=original;autoChatEnabled=false;
            return {direct,okKo:from('ko',direct[0]||''),stages:{...stages,duel:stages.duel[0],free:[...new Set(stages.free)]},win,winner:getFighterDisplayName(a),boosts};
        });
        assert.equal(r.okKo,true,JSON.stringify(r));assert.ok(r.stages.free.includes('duel'),JSON.stringify(r.stages));
        assert.equal(r.stages.low,'low');assert.equal(r.stages.out,'watch');assert.equal(r.stages.win,'lobby,win');assert.equal(r.stages.lose,'lobby,lose');assert.equal(r.stages.lobby,'lobby');
        assert.deepEqual(r.win,[],'nobody writes under the winner card');assert.equal(r.boosts,0);
    });
    await check('v1.93: a bot writes only what is true, and only when its bubble is seen in both captures',async()=>{
        const r=await page.evaluate(async()=>{
            fixture(8);setLanguage('es');autoChatEnabled=true;activeMode='smash';gameState='COMBAT';arenaBotRoundTick=-1e6;
            const out={},clear=()=>document.querySelectorAll('.fighter-speech-bubble').forEach(n=>n.remove()),bubbles=f=>['viewport16x9','viewport9x16'].map(v=>[...document.querySelectorAll('#'+v+' .fighter-speech-bubble')].filter(n=>n.dataset.bubbleOwner===String(f.id)).length);
            const bots=fighters.filter(arenaFighterIsBot),[a,b,c]=bots,try_=(stage,f=a,rival=b)=>{clear();return arenaBotSay(f,stage,rival);};
            for(const f of fighters){f.kills=0;f.lastHitTick=null;f.lastAttacker=null;}
            out.false=['few','duel','ko','out','ahead','start','crowd','win','lose','lobby'].filter(stage=>try_(stage));
            a.kills=2;out.ahead=try_('ahead');b.kills=2;out.tied=try_('ahead');
            for(const f of fighters.filter(f=>f!==a&&f!==b&&f!==c))f.eliminated=true;out.few=try_('few');c.eliminated=true;out.ko=try_('ko',a,c);out.duel=try_('duel');
            clear();a.x=ISOMETRIC_ARENA.centerX-260;b.x=ISOMETRIC_ARENA.centerX+260;a.y=b.y=ISOMETRIC_ARENA.centerY;out.said=arenaBotSay(a,'fight',b);out.seen=bubbles(a);out.second=arenaBotSay(b,'fight',a);await new Promise(done=>setTimeout(done,200));c.eliminated=false;out.third=arenaBotSay(c,'fight',a);
            const facts=ARENA_BOT_LINE_FACTS,known=Object.values(facts).flatMap(l=>[...Object.values(l.es),...Object.values(l.other)]).every(k=>ARENA_BOT_FACTS[k]);
            const places=Object.entries(facts).every(([stage,l])=>Object.entries(ARENA_BOT_LINES[stage]).every(([lang,list])=>Object.keys(lang==='es'?l.es:l.other).every(i=>list[i])));
            clear();autoChatEnabled=false;return {...out,known,places};
        });
        assert.deepEqual(r,{false:[],ahead:true,tied:false,few:true,ko:true,duel:true,said:true,seen:[1,1],second:true,third:false,known:true,places:true});
    });
    await check('v1.17: Don Ulo has his own voice from the start, finishes every phrase and deals them without repeating',async()=>{
        const r=await page.evaluate(async()=>{
            fixture(6);setLanguage('es');clearArenaNarrator();soundEnabled=true;const engine=arenaNarratorSettings.engine,size=arenaPackSource().size,log=[],play=arenaPlaySpeech,device=arenaSpeakDevice;let open=0,device_used=0,most=0;
            arenaSpeakDevice=async()=>{device_used++;return true;};arenaPlaySpeech=async(buffer)=>{most=Math.max(most,++open);log.push(buffer.duration>.3);await new Promise(r=>setTimeout(r,120));open--;return true;};
            const names=[],face=showArenaNarratorFace;showArenaNarratorFace=(t,m)=>{names.push(t);face(t,m);};
            for(let i=0;i<8;i++){void arenaHostNow('x','joy','talk');void arenaHostNow('y','joy','talk');do await new Promise(r=>setTimeout(r,60));while(arenaNarrator.speaking);}
            arenaPlaySpeech=play;arenaSpeakDevice=device;showArenaNarratorFace=face;soundEnabled=false;clearArenaNarrator();return {engine,size,log,most,device_used,said:names.length,different:new Set(names).size};
        });
        assert.equal(r.engine,'pack');assert.ok(r.size>=80,JSON.stringify(r));assert.equal(r.most,1);assert.equal(r.device_used,0);assert.equal(r.said,8,JSON.stringify(r));assert.equal(r.different,8,JSON.stringify(r));assert.ok(r.log.every(Boolean));
    });
    await check('v1.14: Don Ulo speaks from the corner of both captures and leaves when he is done',async()=>{
        const r=await page.evaluate(async()=>{
            fixture(8);setLanguage('es');clearArenaNarrator();setArenaNarratorOption('engine','device');soundEnabled=true;const spoken=[],say=arenaSpeakDevice;arenaSpeakDevice=async text=>{spoken.push(text);await new Promise(r=>setTimeout(r,350));seen.push(['16','9'].map(s=>{const b=document.getElementById('arenaNarrator'+s),v=b.parentElement.getBoundingClientRect(),r=b.querySelector('.arena-narrator-frame').getBoundingClientRect();return !b.hidden&&r.width>10&&r.right<=v.right+1&&r.bottom<=v.bottom+1&&r.left>v.left+v.width/2;}));return true;};
            const seen=[],before=JSON.stringify(arenaObsCalibration),v=f=>ArenaLive.joinOnTap({username:f});
            v('@ana_nueva');handleFighterKO(fighters[1],fighters[0]);await new Promise(r=>setTimeout(r,4200));
            const hidden=['16','9'].every(s=>document.getElementById('arenaNarrator'+s).hidden);arenaSpeakDevice=say;soundEnabled=false;clearArenaNarrator();setArenaNarratorOption('engine','pack');
            return {spoken,seen,hidden,obs:before===JSON.stringify(arenaObsCalibration),settings:document.querySelectorAll('#settingsGeneralPanel [data-narrator-option]').length};
        });
        // v1.32: her arrival makes nine and the K.O. leaves eight, so he also announces both changes of mode.
        assert.ok(r.spoken.some(t=>/ana nueva/i.test(t)),JSON.stringify(r));assert.ok(r.spoken.some(t=>/modo arena/i.test(t))&&r.spoken.some(t=>/modo smash/i.test(t)),JSON.stringify(r));assert.ok(r.spoken.length>=3);assert.ok(r.seen.flat().every(Boolean),JSON.stringify(r.seen));
        assert.equal(r.hidden,true);assert.equal(r.obs,true);assert.equal(r.settings,12);
    });
    await check('v1.33: without audience each round drops to 3 and fills up three times (12, up to 24, 9) before the Duel; a real viewer stops the act',async()=>{
        const r=await page.evaluate(async()=>{
            fixture(4);arenaActivity.clear();viewerProfiles.clear();autoChatEnabled=true;autoAttackEnabled=true;setRejoinRuleMode('free');arenaEngage.botShow=true;countdownsEnabled=true;setArenaRandomSeed(77);
            triggerVictoryScreen(fighters[0]);openLobby(false);const active=arenaShowActive(),lobby=fighters.length,modes=[];let start=0,last='';
            const waves=[],peaks=[0,0,0,0];let low=99;for(let t=0;t<60*900&&gameState!=='VICTORY';t++){updatePhysicsAndAI();{const n=fighters.filter(f=>!f.eliminated).length;if(gameState==='COMBAT'){peaks[arenaShow.wave]=Math.max(peaks[arenaShow.wave],n);if(arenaShowPending())low=Math.min(low,n);if(arenaShow.wave&&waves[arenaShow.wave-1]===undefined)waves[arenaShow.wave-1]=arenaShow.waveTarget;}}if(koSequenceActive&&pendingArenaResult){triggerVictoryScreen(pendingArenaResult.winner);break;}
                if(gameState==='COMBAT'){start||=fighters.length;if(activeMode!==last)modes.push(last=activeMode);}if(t%900===0)await new Promise(r=>setTimeout(r,0));}
            const winner=!!currentWinner,size=fighters.length;openLobby(false);const again=fighters.length,joined=ArenaLive.joinOnTap({username:'@publico_real'}),stopped=!arenaShowActive();fullLobby();const before=fighters.length;
            for(let i=0;i<5;i++)tickArenaShow();const held=fighters.length<=before+1;autoChatEnabled=false;arenaActivity.clear();
            return {active,lobby,start,modes,winner,size,again,joined,stopped,held,waves,peaks,low};
        });
        assert.equal(r.active,true);assert.ok(r.lobby===0&&r.start>=3,JSON.stringify(r));assert.deepEqual(r.modes.filter((m,i)=>i===0||m!==r.modes[i-1]).slice(-1),['1v1'],JSON.stringify(r));assert.ok(r.modes.filter(m=>m==='iso').length>=3,JSON.stringify(r));
        assert.equal(r.waves.length,3);assert.equal(r.waves[0],12);assert.ok(r.waves[1]>=12&&r.waves[1]<=24);assert.equal(r.waves[2],9);assert.ok(r.peaks.slice(1).every((n,i)=>n>=r.waves[i]-1),JSON.stringify(r)); // v1.107 · one may fall while the last one comes in
        assert.ok(r.low>=2,JSON.stringify(r));
        assert.equal(r.winner,true);assert.ok(r.again<=5&&r.size<=80,JSON.stringify(r));assert.equal(r.joined,true);assert.equal(r.stopped,true);assert.equal(r.held,true);
    });
    await check('v1.33: a full arena still gets its wave, and packed hits weigh less only there',async()=>{
        const r=await page.evaluate(()=>{
            fixture(128);arenaActivity.clear();autoChatEnabled=true;arenaEngage.botShow=true;setRejoinRuleMode('free');startArenaShowRound();
            const packed=arenaPaceDamage(),alive=()=>fighters.filter(f=>!f.eliminated).length;
            for(const f of fighters.slice(3))handleFighterKO(f,fighters[0]);
            const at=alive(),wave=arenaShow.wave,full=fighters.length;for(let i=0;i<20;i++)tickArenaShow();const filled=alive();
            arenaShow.wave=3;arenaShow.joining=false;for(const f of fighters.filter(f=>!f.eliminated).slice(2))handleFighterKO(f,fighters[0]);
            const duel=[activeMode,arenaPaceDamage()];autoChatEnabled=false;arenaShowOn=false;fixture(12);arenaSimulationTick++;const few=arenaPaceDamage();
            return {packed,at,wave,full,filled,duel,few};
        });
        assert.ok(r.packed<.5,JSON.stringify(r));assert.ok(r.at>=3);assert.equal(r.wave,1);assert.equal(r.full,128);assert.equal(r.filled,12,JSON.stringify(r));assert.deepEqual(r.duel,['1v1',1]);assert.equal(r.few,1);
    });
    await check('v1.40: Rotación de bots, 3 to 5: the number swings as bots drop to half life, never at the moment of a fall, then a duel and a champion; bots added by hand stay for the next rounds',async()=>{
        // Going up to 5 is a matter of luck in each round (about one of two): several rounds, never over 5, and one that gets there.
        const play=seed=>page.evaluate(async seed=>{
            fixture(12);autoChatEnabled=true;arenaActivity.clear();viewerProfiles.clear();autoAttackEnabled=true;countdownsEnabled=true;setRejoinRuleMode('free');setArenaRandomSeed(seed);
            const byDefault=arenaShowType(),living=()=>fighters.filter(f=>!f.eliminated),bots=()=>fighters.filter(arenaFighterIsBot).length;
            triggerVictoryScreen(fighters[0]);setArenaShowType('calm');const holds=[3,5,10,15].map(n=>{const e=document.getElementById('arenaShowMinutes');e.value=n;e.dispatchEvent(new Event('change'));return arenaCalmHoldSeconds();});setArenaEngageOption('calmMinutes',5);openLobby(false);fullLobby();const lobby=bots(),title=fighters[0].name===arenaLobbyChampion.name;
            let low=99,high=0,falls=0,ticks=0,last=0,fell=-999,atOnce=0;const modes=[],swing=[];
            for(let t=0;t<60*900&&gameState!=='VICTORY';t++){updatePhysicsAndAI();if(koSequenceActive&&pendingArenaResult){triggerVictoryScreen(pendingArenaResult.winner);break;}
                if(gameState==='COMBAT'){ticks++;if(modes.at(-1)!==activeMode)modes.push(activeMode);if(arenaCalmHolding()){const n=living().length;low=Math.min(low,n);high=Math.max(high,n);if(n!==last)swing.push(n);if(last&&n>last&&ticks-fell<60)atOnce++;if(eliminationOrder.length>falls){falls=eliminationOrder.length;fell=ticks;}last=n;}}
                if(t%900===0)await new Promise(r=>setTimeout(r,0));}
            const champion=!!currentWinner,cast=bots();triggerQuickJoin();const closed=arenaCalm.extra;openLobby(false);fullLobby();const next=bots();triggerQuickJoin();const more=bots(),shown=document.querySelector('#arenaShowSettings output').textContent;
            const viewer=ArenaLive.joinOnTap({username:'@publico_real'});tickArenaShow();const withViewer=[bots(),fighters.length,arenaCalmActive()];
            startCombatFromLobby();for(const f of living().filter(arenaFighterIsBot).slice(0,4))handleFighterKO(f,null);const after=living().filter(arenaFighterIsBot).length;
            for(let i=0;i<12;i++)tickArenaShow();const refilled=living().filter(arenaFighterIsBot).length;
            openLobby(false);fullLobby();const back=bots();removeArenaCalmBot();removeArenaCalmBot();const removed=[bots(),removeArenaCalmBot()];
            const saved=JSON.parse(localStorage.getItem(ARENA_ENGAGE_KEY)).calmShow;const tester=syncManualSpectatorIdentity();openLobby(false);fullLobby();const withTester=[fighters.filter(arenaIsCalmBot).length,fighters.includes(tester)||fighters.some(f=>f.name===tester.name)];setArenaShowType('off');const off=[arenaShowActive(),arenaCalmActive()];setArenaShowType('full');autoChatEnabled=false;arenaActivity.clear();
            return {swing:swing.join(''),atOnce,holds,byDefault,lobby,title,low,high,falls,seconds:ticks/60,modes,champion,cast,closed,next,more,shown,viewer,withViewer,after,refilled,back,removed,saved,withTester,off,end:arenaShowType()};
        },seed);
        let r;for(const seed of [77,1,2,3,4,5,6,7]){r=await play(seed);assert.ok(r.high<=5,JSON.stringify(r));if(r.high===5)break;}
        const j=JSON.stringify(r);assert.equal(r.byDefault,'full');assert.deepEqual(r.holds,[100,220,520,820]);assert.equal(r.lobby,3,j);assert.equal(r.title,true);assert.ok(r.low>=2,j);assert.equal(r.high,5,j);assert.match(r.swing,/^3.*[45].*3.*[45]/,j);assert.equal(r.atOnce,0,j);assert.ok(r.falls>=2,j);
        assert.ok(r.seconds>=220&&r.seconds<460,j);assert.deepEqual(r.modes,['smash','1v1'],j);assert.equal(r.champion,true);assert.ok(r.cast<=9,j);
        assert.equal(r.closed,1);assert.equal(r.next,4,j);assert.equal(r.more,5,j);assert.equal(r.shown,'5');assert.equal(r.viewer,true);assert.deepEqual(r.withViewer,[5,6,true],j);
        assert.ok(r.after<=2,j);assert.equal(r.refilled,3,j);assert.equal(r.back,5,j);assert.deepEqual(r.removed,[3,false],j);assert.equal(r.saved,true);assert.deepEqual(r.withTester,[3,true],j);assert.deepEqual(r.off,[false,false]);assert.equal(r.end,'full');
        console.log(JSON.stringify({calmRoundSeconds:Math.round(r.seconds),falls:r.falls}));
    });
    await check('The test spectator comes in only when the operator writes, never scores and only its own saved points go',async()=>{
        const r=await page.evaluate(()=>{
            const name='@StreamerFan99',id='tiktok:@streamerfan99',inside=()=>fighters.some(f=>f.name===name);
            const input=document.getElementById('chatUsernameInput'),message=document.getElementById('chatMessageInput'),before=JSON.stringify([...arenaSession.players]);
            openLobby(true);arenaActivity.clear();input.value=name;input.dispatchEvent(new Event('change'));const start=inside();
            setArenaShowType('full');autoChatEnabled=true;chatRateLimits.clear();message.value='hola';handleManualChatSubmit();
            const tester=fighters.find(f=>f.name===name),wrote=inside(),quiet=!arenaAudienceRecent()&&!arenaTakeover();
            input.value='@OtroNombre';input.dispatchEvent(new Event('change'));const renamed=[tester.name,arenaAudienceRecent()];input.value=name;input.dispatchEvent(new Event('change'));
            addArenaSessionPoints(tester,300,'kos');recordArenaWinner(tester);const scored=[arenaSession.players.has(id),arenaSession.players.has('tiktok:@otronombre')];
            const ana={id:'tiktok:@ana',name:'@ana',points:90,season:90};
            localStorage.setItem(ARENA_SESSION_KEY,JSON.stringify({startedAt:Date.now(),players:[{id,name,points:20,season:20},ana],teamOf:[[id,'red'],['tiktok:@ana','blue']],season:{number:2,round:1,champion:{name,points:20,number:1}},champion:{id,name,streak:3}}));
            loadArenaSession();const kept=[arenaSession.players.has(id),arenaSession.players.get('tiktok:@ana')?.points,arenaSession.teamOf.has(id),arenaSession.teamOf.get('tiktok:@ana'),arenaSession.season.champion,arenaSession.champion];
            autoChatEnabled=false;arenaActivity.clear();arenaSession.players.clear();for(const [k,v] of JSON.parse(before))arenaSession.players.set(k,v);arenaSession.teamOf.clear();arenaSession.season.round=0;saveArenaSession();openLobby(true);
            return {start,wrote,quiet,renamed,scored,kept};
        });
        const j=JSON.stringify(r);assert.equal(r.start,false,j);assert.equal(r.wrote,true,j);assert.equal(r.quiet,true,j);assert.deepEqual(r.renamed,['@OtroNombre',false],j);
        assert.deepEqual(r.scored,[false,false],j);assert.deepEqual(r.kept,[false,90,false,'blue',null,null],j);
        const fresh=await page.context().browser().newPage();try{await fresh.goto(page.url());await fresh.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized);
            assert.equal(await fresh.evaluate(()=>fighters.some(f=>f.name==='@StreamerFan99')),false,'opening the game brings no test spectator');}finally{await fresh.close();}
    });
    await check('v1.40: Rotación de bots lives in Público and works only with Entrada libre; lives and time turn it off, say why and keep the choice',async()=>{
        const r=await page.evaluate(()=>{
            fixture(12);arenaActivity.clear();autoChatEnabled=true;const box=document.getElementById('arenaShowSettings'),free=box.querySelector('#arenaShowFree'),out={category:box.closest('[data-settings-category]').dataset.settingsCategory};
            const look=()=>[arenaShowActive(),arenaCalmActive(),arenaCalmClosed(),box.querySelector('input').disabled,!free.hidden,box.querySelector('.arena-show-minutes').hidden];
            for(const type of ['calm','full'])for(const rule of ['free','3_lives','timed']){setRejoinRuleMode(rule);setArenaShowType(type);arenaCalm.seconds=9999;out[type+rule]=look();}
            out.why=box.querySelector('.arena-engage-help').textContent;const before=fighters.length;tickArenaShow();out.still=fighters.length===before;
            setArenaShowType('calm');openLobby(true);free.click();fullLobby();out.back=[rejoinRuleMode,arenaShowType(),free.hidden,fighters.filter(arenaIsCalmBot).length];
            setArenaShowType('full');autoChatEnabled=false;setRejoinRuleMode('3_lives');return out;
        });
        const j=JSON.stringify(r),off=[false,false,false,true,true,true];assert.equal(r.category,'audience');
        assert.deepEqual(r.calmfree,[false,true,true,false,false,false],j);assert.deepEqual(r.fullfree,[true,false,false,false,false,false],j);
        for(const key of ['calm3_lives','calmtimed','full3_lives','fulltimed'])assert.deepEqual(r[key],off,key+j);
        assert.match(r.why,/solo para Entrada libre/);assert.equal(r.still,true);assert.deepEqual(r.back,['free','calm',true,3],j);
    });
    await check('v1.52: a rotation rules from the moment it is chosen: the clock and the waves restart, the duel opens again and nobody is taken out',async()=>{
        const r=await page.evaluate(()=>{
            const living=()=>fighters.filter(f=>!f.eliminated),secs=n=>{for(let i=0;i<n;i++)tickArenaShow();},out={};
            const start=(type,n)=>{fixture(12);arenaActivity.clear();viewerProfiles.clear();autoChatEnabled=true;setRejoinRuleMode('free');setArenaShowType(type);setArenaEngageOption('calmMinutes',3);currentWinner=arenaRoundResult=arenaLobbyChampion=null;openLobby(true);while(fighters.length<n&&joinArenaBot());startCombatFromLobby();};
            const drop=n=>{while(living().length>n)handleFighterKO(living().at(-1),null);};
            start('off',12);setArenaShowType('calm');const many=living().length;secs(2);out.calm=[many,living().length,arenaCalmActive()];
            arenaCalm.seconds=9999;out.closed=arenaCalmClosed();setArenaEngageOption('calmMinutes',5);out.minutes=[arenaCalmClosed(),arenaCalm.seconds];
            setArenaEngageOption('calmMinutes',5);arenaCalm.seconds=50;setArenaEngageOption('calmMinutes',5);setArenaShowType('calm');out.same=arenaCalm.seconds;
            start('off',5);const five=living().length;setArenaShowType('full');const wave=[arenaShow.wave,arenaShow.joining];secs(15);out.full=[five,...wave,living().length];
            for(const type of ['calm','full']){start('off',4);drop(2);const duel=activeMode;activeEffects.push({type:'powerCover',fighterId:living()[0].id,timer:60,maxTimer:60});const two=living();setArenaShowType(type);secs(1);const waits=activeMode;activeEffects.length=0;secs(1);out['duel_'+type]=[duel,waits,activeMode,living().length>=3,two.every(f=>!f.eliminated),arenaEntryLocked()];}
            start('off',4);drop(2);setArenaShowType('calm');setArenaShowType('off');secs(3);out.back=[activeMode,living().length];
            start('calm',3);setArenaShowType('off');secs(5);const few=living().length;drop(2);out.off=[few<=3,activeMode];
            triggerVictoryScreen(living()[0]);setArenaShowType('calm');secs(3);out.victory=[gameState,arenaCalm.reopen];openLobby(false);out.next=fighters.length+fullLobby();
            const chosen=arenaChosenFighters;arenaChosenFighters=12;setArenaShowType('off');out.lobby=fullLobby();arenaChosenFighters=chosen;
            setArenaShowType('full');setArenaEngageOption('calmMinutes',3);autoChatEnabled=false;arenaActivity.clear();setRejoinRuleMode('3_lives');return out;
        });
        const j=JSON.stringify(r);assert.equal(r.calm[0],12,j);assert.equal(r.calm[1],12,j);assert.equal(r.calm[2],true);assert.equal(r.closed,true);assert.deepEqual(r.minutes,[false,0],j);assert.equal(r.same,50,j);
        assert.deepEqual(r.full.slice(1,3),[1,true],j);assert.ok(r.full[0]<12&&r.full[3]===12,j);
        for(const type of ['calm','full'])assert.deepEqual(r['duel_'+type],['1v1','1v1','smash',true,true,false],j);
        assert.deepEqual(r.back,['1v1',2],j);assert.deepEqual(r.off,[true,'1v1'],j);assert.deepEqual(r.victory,['VICTORY',false],j);assert.equal(r.next,3,j);assert.equal(r.lobby,12,j);
    });
    await check('v1.38: Automática goes over to 3 constant bots when a viewer writes, closes the entries on time and comes back in a lobby without audience',async()=>{
        const r=await page.evaluate(()=>{
            fixture(12);arenaActivity.clear();viewerProfiles.clear();setArenaShowType('full');setArenaEngageOption('calmMinutes',3);autoChatEnabled=true;countdownsEnabled=true;setRejoinRuleMode('free');
            openLobby(true);fullLobby();startCombatFromLobby();const guide=document.getElementById('arenaAudienceGuide16'),state=()=>[arenaShowActive(),arenaCalmActive(),arenaCalmClosed()];
            const alone=state();chatRateLimits.clear();processChatCommand('@publico_x','tiktok','hola a todos',null,true);const written=state(),type=arenaShowType();
            const note=(tickArenaShow(),document.querySelector('#arenaShowSettings .arena-engage-help').textContent);
            const inTime=!!addOrBoostFighter('@publico_a','tiktok',false,'ninja',true);let left=0;const told=[],now=arenaHostNow;arenaHostNow=(text,mood,moment)=>{told.push([moment,arenaCalmClosed()]);return true;};while(!arenaCalmClosed()&&left<400){tickArenaShow();left++;}for(let i=0;i<3;i++)tickArenaShow();arenaHostNow=now;renderArenaInvites();const closing=told.filter(row=>row[0]==='closed');
            const shut=[!!addOrBoostFighter('@publico_b','tiktok',false,'ninja',true),!!addOrBoostFighter('@operador','tiktok',true,'ninja',true),guide.hasAttribute('data-closed'),guide.querySelector('.arena-guide-next').textContent,arenaOpenRuleLabel()];
            const alive=fighters.filter(f=>!f.eliminated).length;openLobby(false);fullLobby();renderArenaInvites();const stays=[...state(),fighters.filter(arenaIsCalmBot).length,guide.hasAttribute('data-closed'),!!addOrBoostFighter('@publico_b','tiktok',false,'ninja',true)];
            startCombatFromLobby();for(const row of arenaActivity.values())row.lastActiveAt-=ARENA_SHOW.quietMs;const midFight=state();openLobby(false);const back=state();
            setArenaEngageOption('ranks',false);noteArenaActivity('@publico_c','tiktok');const noRanks=state();setArenaEngageOption('ranks',true);setArenaShowType('full');
            autoChatEnabled=false;arenaActivity.clear();setRejoinRuleMode('3_lives');
            return {closing,alone,written,type,note,inTime,left,shut,alive,stays,midFight,back,noRanks};
        });
        const j=JSON.stringify(r);assert.deepEqual(r.alone,[true,false,false],j);assert.deepEqual(r.written,[false,true,false],j);assert.equal(r.type,'full');assert.match(r.note,/Ahora hay público/);assert.equal(r.inTime,true);
        assert.ok(r.left>=98&&r.left<=100,j);assert.deepEqual(r.closing,[['closed',true]],'the narrator says once that the entries are closed '+j);assert.deepEqual(r.shut.slice(0,3),[false,true,true],j);assert.match(r.shut[3],/ENTRADA CERRADA.*PRÓXIMA/);assert.equal(r.shut[4],'ENTRADA CERRADA');assert.ok(r.alive>2,j);
        assert.deepEqual(r.stays,[false,true,false,3,false,true],j);assert.deepEqual(r.midFight,[false,true,false],j);assert.deepEqual(r.back,[true,false,false],j);assert.deepEqual(r.noRanks,[false,true,false],j);
    });
    await check('Invalid or unsupported configuration is rejected without changing current settings',async()=>{
        const r=await page.evaluate(()=>{const before=JSON.stringify(exportArenaConfiguration());const answers=[null,[],{format:'wrong',schema:1,rules:{},runtime:{}},{format:'arena-live-configuration',schema:2,rules:{},runtime:{}},{format:'arena-live-configuration',schema:1,rules:{},runtime:{},obs:[]}].map(v=>importArenaConfiguration(v));return {answers,unchanged:before===JSON.stringify(exportArenaConfiguration())};});assert.ok(r.answers.every(v=>v===false));assert.equal(r.unchanged,true);
    });
    await check('Eight languages name every new control and measured results; inspection never changes combat rules',async()=>{
        const rows=await page.evaluate(()=>{fixture();const before=JSON.stringify(arenaCombatRules);return Object.keys(LANGUAGE_LABELS).map(language=>{setLanguage(language);refreshArenaBalancePanel(true);const labels=[...document.querySelectorAll('[data-runtime-copy],[data-class-preference-label],[data-training-copy]')].map(n=>n.textContent.trim());const preferences=[...document.querySelectorAll('[data-class-preference]')].map(n=>({label:document.querySelector('[data-class-preference-label=\"'+n.dataset.classPreference+'\"]').textContent,options:[...n.options].every(o=>o.textContent.trim())}));const evidence=document.getElementById('arenaBalanceEvidence');const selector=evidence.querySelector('select');selector.value='5';selector.dispatchEvent(new Event('change'));return{language,labels:labels.length,valid:labels.every(Boolean),preferences,rows:evidence.querySelectorAll('[data-balance-win]').length,hasConfidence:evidence.textContent.includes('95'),unchanged:before===JSON.stringify(arenaCombatRules)};});});
        for(const r of rows){assert.ok(r.labels>=24);assert.equal(r.valid,true);assert.equal(r.preferences.length,7);assert.ok(r.preferences.every(p=>p.label&&p.options));assert.equal(r.rows,7);assert.equal(r.hasConfidence,true);assert.equal(r.unchanged,true);}await page.evaluate(()=>setLanguage('es'));
    });
    await check('Waiting stands: everyone waits for a short turn, the fallen go back there, and a closed duel keeps the seats for the next lobby',async()=>{
        const r=await page.evaluate(()=>{
            const out={},say=(name,message)=>ArenaLive.sendChat({username:name,message}),run=n=>{for(let i=0;i<n;i++)updatePhysicsAndAI();},alive=name=>fighters.some(f=>f.name===name&&!f.eliminated);
            fixture(5);setRejoinRuleMode('free');setArenaShowType('off');setArenaEngageOption('stands',true);clearArenaStands();
            say('@uno','G');say('@dos','T');say('@uno','E');renderBothScreensSimultaneously();
            out.first=[arenaStands.queue.length,arenaStands.queue[0].f.archetypeKey,alive('@uno'),arenaStands.seats.size];
            const body=arenaStands.queue[0].f;run(200);out.turn=[alive('@uno'),fighters.includes(body),alive('@dos')];run(200);out.second=alive('@dos');
            out.repeat=[ArenaLive.joinOnTap({username:'@tres'}),ArenaLive.joinOnTap({username:'@tres'}),arenaStands.queue.length];
            out.gift=typeof ArenaLive.joinOnShare({username:'@regalo'});out.giftIn=alive('@regalo');
            const fallen=fighters.find(f=>f.name==='@dos');fallen.eliminated=true;clearArenaStands();renderBothScreensSimultaneously();
            out.fallen=[arenaStands.seats.has(fallen.id),arenaStands.queue.length];chatRateLimits.clear();ArenaLive.joinOnTap({username:'@dos'});out.back=arenaStands.queue.length;run(250);out.returned=!fallen.eliminated;
            // Two left with people waiting: the round goes on instead of closing.
            clearArenaStands();while(fighters.filter(f=>!f.eliminated).length>3)fighters.find(f=>!f.eliminated).eliminated=true;evaluateArenaMode(true);
            say('@espera','G');handleFighterKO(fighters.find(f=>!f.eliminated),null);out.saved=[activeMode,alive('@espera')];
            fixture(2);setRejoinRuleMode('free');say('@luego','G');say('@luego2','S');run(400);out.duel=[activeMode,alive('@luego'),arenaStands.queue.length];
            openLobby(false);run(400);out.lobby=[alive('@luego'),alive('@luego2'),arenaStands.queue.length];
            gameState='VICTORY';say('@campeon','B');out.victory=arenaStands.queue.map(e=>e.f.name+e.f.archetypeKey);
            clearArenaStands();fixture(9);setRejoinRuleMode('free');for(let i=0;i<60;i++)enterArenaStands('@fila_'+i,'tiktok');renderBothScreensSimultaneously();out.crowd=[arenaStands.queue.length,arenaStands.seats.size];
            let ticks=0;while(arenaStands.queue.length&&ticks<4000){updatePhysicsAndAI();ticks++;}out.crowdTicks=ticks;
            setArenaEngageOption('stands',false);say('@directo','G');out.off=alive('@directo');fixture(8);return out;
        });
        assert.deepEqual(r.first,[2,'esmeralda',false,2]);assert.deepEqual(r.turn,[true,true,false]);assert.ok(r.second);
        assert.deepEqual(r.repeat,[true,false,1]);assert.equal(r.gift,'string');assert.ok(r.giftIn);
        assert.deepEqual(r.fallen,[true,0]);assert.equal(r.back,1);assert.ok(r.returned);
        assert.deepEqual(r.saved,['smash',true]);assert.deepEqual(r.duel,['1v1',false,2]);assert.deepEqual(r.lobby,[true,true,0]);
        assert.deepEqual(r.victory,['@campeonbushido']);assert.deepEqual(r.crowd,[60,24]);assert.ok(r.crowdTicks<4000,String(r.crowdTicks));assert.ok(r.off);
    });
    await check('The straight stand sits halfway to the floor in Smash and the duel, on screen in both captures, and the bubble follows it',async()=>{
        const r=await page.evaluate(()=>{
            setRejoinRuleMode('free');setArenaEngageOption('stands',true);const out=[];
            for(const count of [6,2]){
                fixture(count);clearArenaStands();const f=enterArenaStands('@mira');seatArenaStands();
                for(const [w,h] of [[960,540],[540,960]]){
                    const base=arenaStandsFarBox(w,h).y,floor=(cam,zoom)=>h*.56+(WORLD_H*.79-cam)*zoom,zoom=1.4,cam=340,drop=arenaStandsDrop(w,h,cam,zoom),spot=arenaStandsLayout('far',w,h)[arenaStands.seats.get(f.id)];
                    out.push([activeMode,arenaStandsPlace(),Math.abs(drop-(floor(cam,zoom)-26-base)/2)<=1,arenaStandsDrop(w,h,-900,3)+base+26<=h+1,arenaStandsDrop(w,h,900,3),arenaStandsScreen(f,{width:w,height:h,camX:480,camY:cam,zoom}).y===spot.y-34+drop]);
                }
            }
            clearArenaStands();setArenaEngageOption('stands',false);fixture(8);return out;
        });
        assert.deepEqual(r,['smash','smash','1v1','1v1'].map(mode=>[mode,'far',true,true,0,true]),JSON.stringify(r));
    });
    await check('A gift of whoever waits is kept until they enter the fight; without lives the Host waits; hidden stands keep the rule',async()=>{
        const r=await page.evaluate(()=>{
            const out={},run=n=>{for(let i=0;i<n;i++)updatePhysicsAndAI();},alive=name=>fighters.some(f=>f.name===name&&!f.eliminated);
            const gift=(name,diamonds)=>{const id=ArenaLive.joinOnShare({username:name});return id!=null&&ArenaLive.support({eventType:'gift',targetId:id,giftName:'x',diamonds,repeatCount:1});};
            const start=(rule,lives,stands)=>{openLobby(true);setRejoinRuleMode(rule);if(rule==='3_lives')setPlayerLives(lives);setArenaShowType('off');setArenaEngageOption('stands',stands);applyPlayerCountPreset(5);clearArenaStands();arenaSavedGifts.clear();startCombatFromLobby();matchTimeSeconds=60;for(const f of fighters)f.immunityTimer=1e6;};
            for(const rule of ['3_lives','timed'])for(const stands of [true,false]){
                start(rule,1,stands);const o=out[rule+stands]={};
                o.kept=[gift('@regala',60),gift('@regala',60),alive('@regala'),arenaSavedGifts.size,arenaGiftTier([...arenaSavedGifts.values()][0].gift.detail)];
                ArenaLive.sendChat({username:'@sinregalo',message:'G'});run(300);o.wait=[alive('@regala'),alive('@sinregalo'),arenaStandsPlace()!==''];
                if(rule==='3_lives'){const f=fighters[0];handleFighterKO(f,null);o.fallen=gift(f.name,60);}
                openLobby(false);run(200);o.lobby=arenaSavedGifts.size;startCombatFromLobby();for(const f of fighters)f.immunityTimer=1e6;run(60);
                const f=fighters.find(x=>x.name==='@regala');o.used=[arenaSavedGifts.size,f?.berserkTimer>0,alive('@sinregalo')];
            }
            start('3_lives',2,true);joinAsStreamer();const host=fighters.find(f=>f.isStreamer);host.immunityTimer=0;handleFighterKO(host,null);run(100);out.hostBack=!host.eliminated;host.immunityTimer=0;handleFighterKO(host,null);
            out.host=[host.permanentlyOut,document.getElementById('btnStreamerJoin').disabled];joinAsStreamer();run(120);out.host.push(host.eliminated);openLobby(false);out.host.push(host.eliminated);
            clearArenaStands();arenaSavedGifts.clear();setRejoinRuleMode('3_lives');setPlayerLives(1);setArenaEngageOption('stands',false);fixture(8);return out;
        });
        const why=JSON.stringify(r);
        for(const rule of ['3_lives','timed'])for(const stands of [true,false]){
            const o=r[rule+stands];assert.deepEqual(o.kept,[true,true,false,1,3],why);assert.deepEqual(o.wait,[false,false,stands],why);
            if(rule==='3_lives')assert.equal(o.fallen,true,why);assert.equal(o.lobby,rule==='3_lives'?2:1,why);assert.deepEqual(o.used,[rule==='3_lives'?1:0,true,true],why); // the one left is of the fallen bot, who did not come back
        }
        assert.equal(r.hostBack,true,why);assert.deepEqual(r.host,[true,true,true,false],why);
    });
    await check('Lives and time: whoever has lives comes back into the fight without the stands, and newcomers wait for the next round',async()=>{
        const r=await page.evaluate(()=>{
            const out={},run=n=>{for(let i=0;i<n;i++)updatePhysicsAndAI();},alive=name=>fighters.some(f=>f.name===name&&!f.eliminated);
            for(const rule of ['3_lives','timed']){
                openLobby(true);setRejoinRuleMode(rule);setPlayerLives(2);setArenaShowType('off');setArenaEngageOption('stands',true);applyPlayerCountPreset(5);clearArenaStands();startCombatFromLobby();matchTimeSeconds=60;
                const o=out[rule]={},f=fighters[0];for(const x of fighters)x.immunityTimer=1e6;
                handleFighterKO(f,null);renderBothScreensSimultaneously();o.fall=[f.eliminated,f.playReturnAt>0,arenaStands.seats.has(f.id)];
                ArenaLive.joinOnTap({username:f.name});o.tap=arenaStands.queue.length;run(100);o.back=[!f.eliminated,f.joinsUsed];
                chatRateLimits.clear();ArenaLive.sendChat({username:'@nuevo',message:'G'});ArenaLive.joinOnShare({username:'@regalo'});joinArenaBot();run(400);
                o.wait=[alive('@nuevo'),alive('@regalo'),arenaStands.queue.length,arenaEntriesOpen(),arenaInvites().includes('back')];
                if(gameState==='COMBAT'&&rule==='3_lives'){handleFighterKO(f,null);renderBothScreensSimultaneously();o.out=[f.permanentlyOut,f.playReturnAt,arenaStands.seats.has(f.id)];}
                for(let i=0;i<50;i++)enterArenaStands('@fila'+i);
                openLobby(false);startCombatFromLobby();o.next=[alive('@nuevo'),alive('@regalo'),alive('@fila49'),arenaStands.queue.length];
            }
            clearArenaStands();setRejoinRuleMode('3_lives');setArenaEngageOption('stands',false);fixture(8);return out;
        });
        for(const rule of ['3_lives','timed']){
            const o=r[rule],why=JSON.stringify(r);assert.deepEqual(o.fall,[true,true,false],why);assert.equal(o.tap,0,why);assert.deepEqual(o.back,[true,2],why);
            assert.deepEqual(o.wait,[false,false,3,false,false],why);assert.deepEqual(o.next,[true,true,true,0],why);
        }
        assert.deepEqual(r['3_lives'].out,[true,0,true]);
    });
    await check('Exported diagnostics identify CPU timing and native resolutions without claiming a physical GPU',async()=>{
        const d=await page.evaluate(()=>ArenaLive.getDiagnostics());assert.deepEqual(d.captures,[[1920,1080],[1080,1920]]);assert.match(d.timing,/CPU/);assert.match(d.gpu,/cannot be verified/);assert.ok(d.samples<=240);assert.ok(d.frame.p99Ms>=d.frame.p50Ms);
    });
    await check('Reload retains runtime options while saved historical viewers do not auto-enroll in a new round',async()=>{
        await page.evaluate(()=>{setArenaRuntimeOption('quality','performance');setArenaRuntimeOption('renderFps',30);setArenaRuntimeOption('masterVolume',35);setArenaHudOpacity(70);const profiles=Array.from({length:128},(_,i)=>({name:'@historic_'+i,platformKey:'tiktok',archetypeKey:'ninja'}));localStorage.setItem(VIEWER_PROFILES_STORAGE_KEY,JSON.stringify(profiles));});
        await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized);
        const r=await page.evaluate(()=>({saved:[...viewerProfiles.values()].filter(p=>p.name.startsWith('@historic_')).length,enrolled:fighters.filter(f=>f.name.startsWith('@historic_')).length,runtime:arenaRuntime,opacity:document.getElementById('hudOpacityValue').textContent}));assert.equal(r.saved,128);assert.equal(r.enrolled,0);assert.equal(r.runtime.quality,'performance');assert.equal(r.runtime.renderFps,30);assert.equal(r.runtime.masterVolume,35);assert.equal(r.opacity,'70 %');
    });

    assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:checks.length,errors:errors.length}));
} finally {await app.close();}
