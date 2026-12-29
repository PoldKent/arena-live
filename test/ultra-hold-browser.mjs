// v1.86 · The ultra in the Arena and Smash: with the bar full, without spending it or falling, a minute in all (20 s with one stage only, v1.94).
// v1.94 · The bots play by the rules of the viewers and do everything through the chat. Simulated; no LIVE connection.
import assert from 'node:assert/strict';
import {openTestApp,fullLobbyScript} from './browser-test-env.mjs';
const app=await openTestApp(4196),errors=[];
try{
    const page=await app.browser.newPage({viewport:{width:1720,height:900}});page.on('pageerror',e=>errors.push(e.stack));
    await page.route('https://**',r=>r.abort());
    await page.addInitScript(()=>{
        window.arenaTestStart={phone:false,gamePace:1,autoChat:true,autoAudienceRate:1,socialBoost:1,fighters:12,language:'es'};window.setInterval=()=>0;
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
    for(const stage of ['iso','smash'])await check(stage+': the 20 seconds add up only with the bar full, and P then releases one ultra',async()=>{
        const r=await page.evaluate(stage=>{
            const out={},[a,b]=begin(stage,['@Ana','@Beto','@Caro','@Dani']);a.energy=100;
            calm(900);out.early=[arenaUltraReady(a),a.ultraHold];a.energy=50;const at=a.ultraHold;calm(5);out.paused=a.ultraHold===at;
            a.energy=100;calm(320);out.ready=[arenaUltraReady(a),!!a.superReadyShown,activeMode];
            out.cast=power(a);out.big=arenaIsUltraCast(a);out.spent=[a.energy<5,a.ultraHold];out.freeze=arenaSuperFreeze>0;
            b.energy=100;b.ultraHold=arenaUltraNeeds();out.second=[power(b),b.energy,b.ultraHold===arenaUltraNeeds()];
            for(let i=0;i<4;i++)renderBothScreensSimultaneously();
            calm(320);out.done=!a.castingSkill&&arenaSuperFreeze===0;ArenaCore.resetLife(b,{energy:100});b.x=a.x;b.y=a.y;b.fallDrop=0;b.ultraHold=ARENA_MOVES.ultraHold;b.aiSpecialCooldown=0;out.later=power(b);calm(400);return out;
        },stage);
        assert.deepEqual(r.early.map((v,i)=>i?v>800&&v<=900:v),[false,true],JSON.stringify(r));
        assert.deepEqual([r.paused,r.ready,r.cast,r.big,r.spent,r.freeze,r.second,r.done,r.later],[true,[true,true,stage],true,true,[true,0],true,[false,100,true],true,true],JSON.stringify(r));
    });
    await check('a super or a fall starts the count again; whoever did not fall keeps it for the next round; 1 vs 1 is as always',async()=>{
        const r=await page.evaluate(()=>{
            const out={},[a,b,c]=begin('smash',['@Ana','@Beto','@Caro','@Dani']);a.energy=b.energy=c.energy=100;a.ultraHold=b.ultraHold=c.ultraHold=1000;
            a.aiSpecialCooldown=0;out.super=[power(a),arenaIsUltraCast(a),a.ultraHold];handleFighterKO(b,c);out.fall=b.ultraHold;
            triggerVictoryScreen(c);openLobby(false);fullLobby();const champion=fighters.find(f=>f.name==='@Caro');out.kept=champion.ultraHold>=1000&&champion.energy<100;
            const [x]=begin('1v1',['@Ana','@Beto']);x.energy=100;x.aiSpecialCooldown=0;out.duel=[power(x),arenaIsUltraCast(x)];arenaSuperFreeze=0;return out;
        });
        assert.deepEqual(r,{super:[true,false,0],fall:0,kept:true,duel:[true,true]});
    });
    await check('bots earn it like people; the ultra goes for the nearest rival in front, never for a teammate',async()=>{
        const r=await page.evaluate(()=>{
            begin('smash',['@Ana','@Beto','@Caro']);const [a,b,c]=fighters,bot=addOrBoostFighter('@ArenaBot','tiktok',false,'ninja',true)||fighters.at(-1);const out={bot:arenaUltraEarns(fighters.find(arenaFighterIsBot)||{eliminated:true}),person:arenaUltraEarns(a)};
            fighters=[a,b,c];a.x=300;b.x=250;c.x=420;a.y=b.y=c.y;a.facing=1;out.front=arenaUltraRival(a)===c;a.facing=-1;out.back=arenaUltraRival(a)===b;
            out.words=Object.values(ARENA_INVITE_COPY).every(x=>x.hold.includes('{s}')&&x.hold.includes('ULTRA'));out.needs=[arenaUltraNeeds()];setArenaFixedStage('rotate');currentWinner=arenaRoundResult=arenaLobbyChampion=null;openLobby(true);out.needs.push(arenaUltraNeeds());return out;
        });
        assert.deepEqual(r,{bot:true,person:true,front:true,back:true,words:true,needs:[1200,3600]});
    });
    await check('a bot votes, takes a side, changes fighter, backs someone and asks for its ultra, always by writing in the chat',async()=>{
        const r=await page.evaluate(()=>{
            const out={},wrote=[],add=appendChatMessage,see=arenaBotCanBeSeen;appendChatMessage=(name,p,text,k)=>{wrote.push([name,text]);return add(name,p,text,k);};arenaBotCanBeSeen=()=>true;
            const roll=arenaVisualRandom,rolls=(...list)=>{arenaVisualRandom=()=>list.length?list.shift():0;},{vote,side,change}=ARENA_BOT_CHAT;
            const counts={...arenaSession.report.counts},write=(f,...list)=>{rolls(...list);const text=arenaBotCommand(f);arenaVisualRandom=roll;const n=wrote.length;if(text)arenaBotWrites(f,text);return [text,wrote.slice(n).some(([,t])=>t===text)];};
            setArenaFixedStage('rotate');setRejoinRuleMode('free');currentWinner=arenaRoundResult=arenaLobbyChampion=null;arenaEngageStored.teams=true;openLobby(true);fighters=[];clearArenaStands();
            for(const b of BOT_ROSTER.slice(0,4))addOrBoostFighter(b.name,'tiktok',false,b.classKey,true);
            const [a,b,c,d]=fighters;
            out.vote=[write(a,0,.9),write(b,0,.1),write(a,0,.1)];out.counts=[...arenaVote.counts];
            out.side=write(a,vote+.001,0);out.team=[a.team,arenaSession.teamOf.get(viewerIdentityKey(a.name,'tiktok'))];out.again=write(a,vote+.001,0)[0];
            const was=c.archetypeKey;out.change=write(c,vote+side+.001,.5)[1]&&c.archetypeKey!==was;
            startCombatFromLobby();const down=fighters.find(f=>f===d);handleFighterKO(d,a);for(const f of fighters)if(!f.eliminated)f.hp=f.maxHp;b.hp=20;b.energy=0;
            out.help=write(down,0);out.helped=[b.energy,b.hp>20];out.soon=write(down,0)[0];
            // The one that saves waits a moment shining and then writes P; the others never write what they are saving for.
            activeMode='smash';a.botSaves=true;b.botSaves=c.botSaves=false;for(const f of fighters){f.energy=0;f.castingSkill=null;f.staggerTimer=0;f.aiSpecialCooldown=0;}
            a.energy=100;a.ultraHold=arenaUltraNeeds()-1;a.x=300;b.x=360;a.y=b.y;a.facing=1;out.not=arenaBotUltra([a,b,c]);a.ultraHold=arenaUltraNeeds();out.shines=arenaBotUltra([a,b,c]);
            arenaSimulationTick+=ARENA_BOT_CHAT.glow;const n=wrote.length;arenaBotTalkAt=0;arenaBotQueue.length=0;arenaBotTalkTick(Date.now()+1e6,3000);
            out.ultra=[arenaIsUltraCast(a),wrote.slice(n).some(([name,t])=>name===getFighterDisplayName(a)&&t==='P')];
            out.people=['chats','votes','supports'].every(k=>arenaSession.report.counts[k]===counts[k])&&![a,b,c,d].some(f=>arenaSessionRow(f));
            appendChatMessage=add;arenaBotCanBeSeen=see;return out;
        });
        assert.deepEqual(r,{vote:[['2',true],['1',true],['',false]],counts:[1,1],side:['a',true],team:['blue','blue'],again:'',change:true,help:['+',true],helped:[15,true],soon:'',not:null,shines:null,ultra:[true,true],people:true},JSON.stringify(r));
    });
    await check('v1.95 an ultra is an ULTRA K.O. only when it ends the match; before that the fight goes on after a normal K.O.',async()=>{
        const r=await page.evaluate(()=>{
            const chat=autoChatEnabled;autoChatEnabled=false; // with it a bot comes in for whoever falls, and the match has not ended
            const told=[],say=arenaNarrateKO;arenaNarrateKO=(v,k,power)=>{told.push(!!power);return true;};
            const hit=(a,v)=>{v.immunityTimer=v.invulnerableTimer=0;a.activeSpecialFactor=2;applyDamage(v,1e5,a,false,'special');a.activeSpecialFactor=1;const scene=activeEffects.some(e=>e.type==='ultraKO');return [v.eliminated,scene,koSequenceActive];};
            const out={};
            for(const stage of ['iso','smash','1v1']){const people=['@Ana','@Beto','@Caro'].slice(0,stage==='1v1'?2:3),[a,...rest]=begin(stage,people);activeEffects.length=0;out[stage]=rest.map(v=>hit(a,v));}
            const [a,b]=begin('smash',['@Ana','@Beto']);activeEffects.length=0;const can=arenaPlayCanReturn;arenaPlayCanReturn=()=>true;out.back=hit(a,b);arenaPlayCanReturn=can;
            const [x,y]=begin('smash',['@Ana','@Beto','@Caro']);activeEffects.length=0;y.isBoss=true;out.boss=hit(x,y);
            arenaNarrateKO=say;autoChatEnabled=chat;out.told=told;return out;
        });
        const mid=[true,false,false],end=[true,true,true];
        assert.deepEqual(r,{iso:[mid,end],smash:[mid,end],'1v1':[end],back:mid,boss:end,told:[false,true,false,true,true,false,true]},JSON.stringify(r));
    });
    assert.deepEqual(errors,[]);
}finally{await app.close();}
