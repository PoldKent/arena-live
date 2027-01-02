// v1.120 · Up to 8 people on one screen: eight pads, or the two hands of the keyboard with the touch, each one with its own fighter.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {buildMobile} from '../tools/build-mobile.mjs';
import {classicStartScript} from './browser-test-env.mjs';
const dir=await mkdtemp(join(tmpdir(),'arena-local-')),options={headless:true,args:['--disable-gpu']},shots=process.env.ARENA_SHOTS;
if(process.env.ARENA_BROWSER_EXECUTABLE)options.executablePath=process.env.ARENA_BROWSER_EXECUTABLE;
if(process.env.ARENA_BROWSER_LIBRARY_PATH)options.env={...process.env,LD_LIBRARY_PATH:process.env.ARENA_BROWSER_LIBRARY_PATH};
const browser=await chromium.launch(options),errors=[],failed=[];let passed=0;
const check=async(name,fn)=>{try{await fn();passed++;console.log('PASS',name);}catch(error){failed.push(name);console.error('FAIL',name,error.message,error.stack.match(/local-browser\.mjs:\d+/)?.[0]);}};
async function open(path,size={width:1280,height:720},touch=false){
 const context=await browser.newContext({viewport:size,hasTouch:touch,isMobile:touch}),page=await context.newPage();page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});
 await page.addInitScript(classicStartScript);
 await page.addInitScript(()=>{
  window.__pads=Array.from({length:8},(_,index)=>({id:'Pad '+index,index,connected:true,mapping:'standard',axes:[0,0,0,0],timestamp:0,buttons:Array.from({length:17},()=>({pressed:false,value:0}))}));
  window.__count=0;navigator.getGamepads=()=>__pads.map((p,i)=>i<__count&&!p.off?p:null);
  window.__sleep=ms=>new Promise(r=>setTimeout(r,ms));
  window.__press=async(i,b,ms=70)=>{const k=__pads[i].buttons[b];k.pressed=true;k.value=1;await __sleep(ms);k.pressed=false;k.value=0;await __sleep(ms);};
 });
 await page.goto(pathToFileURL(path).href,{waitUntil:'load'});await page.waitForFunction(()=>window.ArenaMobileTouch&&window.ArenaLive);
 await page.evaluate(()=>{soundEnabled=false;
  window.__f=slot=>arenaLocalFighter(arenaLocal.fight.find(s=>s.slot===slot));
  // Everybody ready for anything, apart from each other and away from the edges.
  window.__calm=()=>fighters.forEach((f,i)=>Object.assign(f,{hp:f.maxHp,energy:100,aiSpecialCooldown:0,x:activeMode==='iso'?380+i%4*70:330+i*44,...(activeMode==='iso'?{y:250+(i>>2)*90,z:0}:{}),vx:0,vy:0,immunityTimer:0,knockbackTimer:0,hurtTimer:0,staggerTimer:0,hitlag:0,guarding:false,attackCooldown:0,chargeFrames:0,castingSkill:null,dodgeTimer:0,dashTimer:0,dodgeCooldown:0,dashCooldown:0,energy:100,eliminated:false}));});
 return page;
}
const shot=async(page,name)=>{if(shots)await page.screenshot({path:join(shots,name+'.png')});};
// From the title, as a person does it.
const enter=async page=>{await page.evaluate(()=>{document.getElementById('arenaGameFriends').click();document.getElementById('arenaRoomLocal').click();});await page.waitForFunction(()=>arenaLocalSheetOpen());};
const fighting=page=>page.waitForFunction(()=>arenaLocalFighting(),null,{timeout:15000});
try{
 const path=join(dir,'local.html');await buildMobile(path);
 const page=await open(path);
 await check('eight pads join, each one in its place',async()=>{
  await page.evaluate(()=>{__count=8;dispatchEvent(new Event('gamepadconnected'));setArenaFixedStage('smash');arenaGameSetRule('lives',2);setArenaSquads({on:false});});
  await enter(page);await page.evaluate(async()=>{await __sleep(80);for(let i=0;i<7;i++)await __press(i,0);});
  assert.deepEqual(await page.evaluate(()=>arenaLocal.slots.map(s=>s?.device??null)),[0,1,2,3,4,5,6,null]);
  assert.equal(await page.evaluate(()=>new Set(arenaLocalSeats().map(s=>s.classKey+s.skin)).size),7,'nobody starts repeated');
  await page.evaluate(async()=>{for(const i of [0,1,3,4])await __press(i,0);});await shot(page,'elegir');
  await page.evaluate(()=>__press(7,0));
 });
 await check('each one chooses only for itself',async()=>{
  const r=await page.evaluate(async()=>{const all=()=>arenaLocal.slots.map(s=>s.classKey+s.skin),a=all();await __press(2,15);const b=all();await __press(2,13);const c=all();__pads[5].axes[0]=1;await __sleep(70);__pads[5].axes[0]=0;await __sleep(60);return {a,b,c,d:all(),ready:arenaLocal.slots.map(s=>s.ready)};});
  const diff=(x,y)=>x.flatMap((v,i)=>v===y[i]?[]:[i]);
  assert.deepEqual(diff(r.a,r.b),[2]);assert.deepEqual(diff(r.b,r.c),[2]);assert.deepEqual(diff(r.c,r.d),[5]);assert.deepEqual(r.ready,[true,true,false,true,true,false,false,false]);
 });
 await check('it starts alone when all are ready',async()=>{
  await page.evaluate(async()=>{for(const i of [2,5,6,7])await __press(i,0);});
  assert.match(await page.textContent('#arenaLocalGo'),/3|2/);await fighting(page);
  assert.deepEqual(await page.evaluate(()=>[fighters.length,activeMode,fighters.map(f=>getFighterDisplayName(f)).sort().join()]),[8,'smash','P1,P2,P3,P4,P5,P6,P7,P8']);
 });
 for(const [stage,name] of [['smash','Smash'],['iso','Arena']])await check('every pad moves only its own fighter in '+name,async()=>{
  if(stage==='iso'){await page.evaluate(()=>{setArenaFixedStage('iso');arenaPortableStart();});await fighting(page);}
  await page.waitForTimeout(600);await shot(page,stage);
  for(let i=0;i<8;i++){
   const moved=await page.evaluate(async i=>{autoAttackEnabled=false;__calm();await __sleep(30);const x=fighters.map(f=>f.x);__pads[i].axes[0]=i%2?-1:1;await __sleep(260);__pads[i].axes[0]=0;const mine=fighters.indexOf(__f(i));return {mine:(fighters[mine].x-x[mine])*(i%2?-1:1),others:fighters.map((f,n)=>n===mine?0:Math.abs(f.x-x[n]))};},i);
   assert.ok(moved.mine>6,'P'+(i+1)+' moved '+moved.mine);assert.ok(Math.max(...moved.others)<moved.mine,'only P'+(i+1)+' '+JSON.stringify(moved));
  }
 });
 await check('jump, hit, special, guard and dash come from each pad at the same time',async()=>{
  const r=await page.evaluate(async()=>{setArenaFixedStage('smash');arenaPortableStart();await __sleep(900);__calm();const seen={};let stop=false;
   const look=()=>{if(stop)return;const s=(i,k,on)=>{if(on)seen[k+i]=true;};for(let i=0;i<8;i++){const f=__f(i);s(i,'jump',f.vy<-2&&!(f.knockbackTimer>0));s(i,'hit',f.attackAnimTimer>0);s(i,'special',!!f.castingSkill);s(i,'guard',f.guarding);s(i,'dash',f.dodgeTimer>0);}requestAnimationFrame(look);};look();
   const hold=(i,b)=>__press(i,b,160);await Promise.all([hold(0,0),hold(1,2),hold(4,3),hold(3,6),hold(7,1)]);await __sleep(100);stop=true;return seen;});
  for(const key of ['jump0','hit1','special4','guard3','dash7'])assert.ok(r[key],key+' '+JSON.stringify(r));
  for(const key of ['jump5','hit0','special1','guard0','dash0','hit6','dash3'])assert.ok(!r[key],'not '+key+' '+JSON.stringify(r));
 });
 await check('Start of anyone pauses and goes on',async()=>{
  await page.evaluate(()=>__press(6,9));assert.equal(await page.evaluate(()=>isGamePaused&&!document.getElementById('arenaGamePause').hidden),true);
  await page.evaluate(()=>__press(3,9));assert.equal(await page.evaluate(()=>arenaLocalFighting()),true);
 });
 await check('a lost controller stops the fight and another one takes its place',async()=>{
  const r=await page.evaluate(async()=>{__pads[7].axes[0]=1;await __sleep(60);__pads[7].off=true;await __sleep(80);return {paused:isGamePaused,text:document.getElementById('arenaLocalLost').textContent,keys:__f(7).netCtl.keys.d};});
  assert.equal(r.paused,true);assert.match(r.text,/^P8: /);assert.equal(r.keys,false);await shot(page,'sin-mando');
  const back=await page.evaluate(async()=>{__pads[7].axes[0]=0;__pads[7].index=11;__pads[7].off=false;await __sleep(50);const before=arenaLocal.fight[7].lost;await __press(7,2);return [before,arenaLocal.fight[7].device,arenaLocal.fight[7].lost,document.getElementById('arenaLocalLost').hidden];});
  assert.deepEqual(back,[true,11,false,true]);
  await page.evaluate(()=>{__pads[7].index=7;arenaLocal.fight[7].device=7;arenaLocal.slots[7].device=7;arenaGameLeavePause();});
 });
 await check('the result names the winner and everybody',async()=>{
  const before=await page.evaluate(()=>JSON.stringify(arenaPlayProgress));
  await page.evaluate(()=>{for(let i=0;i<8;i++)if(i!==2){const f=__f(i);f.joinsUsed=MAX_OPPORTUNITIES;f.hp=0;handleFighterKO(f,__f(2));}});
  await page.waitForFunction(()=>!document.getElementById('arenaGameResult').hidden,null,{timeout:20000});await page.waitForTimeout(1300);await shot(page,'resultado');
  const r=await page.evaluate(()=>({title:document.getElementById('arenaGameResultTitle').textContent,rows:document.querySelectorAll('#arenaLocalPlaces li').length,focus:document.activeElement.id,progress:JSON.stringify(arenaPlayProgress)}));
  assert.equal(r.title,'¡Ganó P3!');assert.equal(r.rows,8);assert.equal(r.focus,'arenaGameResultRematch');assert.equal(r.progress,before,'it is nobody’s record');
 });
 await check('Revancha keeps the same people and Cambiar luchador comes back to choosing',async()=>{
  await page.evaluate(()=>__press(4,0));await fighting(page);assert.equal(await page.evaluate(()=>fighters.filter(f=>f.seat).length),8);
  await page.evaluate(async()=>{await __press(0,9);document.getElementById('arenaGameChange').click();});
  assert.deepEqual(await page.evaluate(()=>[arenaLocalSheetOpen(),isGamePaused,arenaLocalSeats().length,arenaLocalSeats().some(s=>s.ready)]),[true,true,8,false]);
  await page.click('#arenaLocalClose');assert.equal(await page.evaluate(()=>arenaLocalFighting()),true,'Volver goes on with the fight');
 });
 await check('by teams each one has a side and the teams fight',async()=>{
  const r=await page.evaluate(async()=>{await __press(0,9);document.getElementById('arenaGameChange').click();document.querySelector('[data-local-rule=sides]').click();await __sleep(50);const a=arenaLocalTeams();await __press(0,4);return {a,b:arenaLocalTeams()};});
  assert.equal(r.a.filter(t=>t==='blue').length,4);assert.notEqual(r.a[0],r.b[0]);assert.equal(r.b.filter(t=>t==='blue').length,4);await shot(page,'equipos');
  await page.evaluate(async()=>{for(let i=0;i<8;i++)await __press(i,0);await __press(0,9);});await fighting(page);
  assert.deepEqual(await page.evaluate(()=>[0,1,2,3,4,5,6,7].map(i=>__f(i).side)),r.b);
 });
 await check('a duel of two keeps both in the picture, however far they are',async()=>{
  await page.evaluate(()=>{setArenaSquads({on:false});setArenaFixedStage('1v1');arenaLocal.fight=arenaLocal.fight.slice(0,2);arenaPortableStart();});await fighting(page);
  for(const [a,b,up] of [[200,760,0],[430,520,0],[300,420,170]]){
   const out=await page.evaluate(async([a,b,up])=>{autoAttackEnabled=false;let n=0;const y=__f(0).y;while(n++<70){const f=__f(0),g=__f(1);f.x=a;g.x=b;f.vx=g.vx=0;if(up){f.y=y-up;f.vy=0;}await __sleep(16);}const c=camera16x9,w=480/c.zoom,h=540/c.zoom;const see=[__f(0),__f(1)].map(f=>[(f.x-c.x)/w,(f.y-c.y)/h]);__f(0).y=y;return {see,zoom:c.zoom};},[a,b,up]);
   for(const [x] of out.see)assert.ok(Math.abs(x)<1,JSON.stringify([a,b,up,out]));if(a===430)assert.ok(out.zoom>2.9,'close when they are close '+out.zoom);
  }
  await shot(page,'duelo');
 });
 await check('Salir ends it and the normal game is as before',async()=>{
  await page.evaluate(async()=>{await __press(0,9);document.getElementById('arenaGameExit').click();setArenaSquads({on:false});});
  assert.deepEqual(await page.evaluate(()=>[arenaLocalOn(),document.documentElement.classList.contains('arena-local'),fighters.some(f=>f.seat),!!document.getElementById('arenaLocalBars')]),[false,false,false,false]);
  await page.evaluate(()=>arenaPortableStart({count:4,classKey:'kame',mode:'player'}));await page.waitForFunction(()=>arenaMobileCanControl());
  const x=await page.evaluate(async()=>{autoAttackEnabled=false;const f=arenaMobileActor(),x=f.x;__pads[3].axes[0]=f.x<480?1:-1;await __sleep(300);__pads[3].axes[0]=0;return Math.abs(f.x-x);});
  assert.ok(x>6,'any pad moves you alone: '+x);
 });
 await page.context().close();
 // ----- The two hands of the keyboard and the touch -----
 const phone=await open(path,{width:844,height:390},true);
 await check('two hands on the keyboard and one on the touch join and choose',async()=>{
  await phone.evaluate(()=>{setArenaFixedStage('smash');arenaGameSetRule('lives',2);});await enter(phone);
  await phone.keyboard.press('w');await phone.keyboard.press('ArrowUp');await phone.tap('.is-next button');
  assert.deepEqual(await phone.evaluate(()=>arenaLocal.slots.slice(0,4).map(s=>s?.device??null)),['left','right','touch',null]);
  const before=await phone.evaluate(()=>arenaLocalSeats().map(s=>s.classKey+s.skin));await phone.keyboard.press('d');await phone.tap('[data-slot="2"] [data-local=right]');
  const after=await phone.evaluate(()=>arenaLocalSeats().map(s=>s.classKey+s.skin));assert.ok(after[0]!==before[0]&&after[1]===before[1]&&after[2]!==before[2]);
  await shot(phone,'celular-elegir');
  await phone.keyboard.press('Space');await phone.keyboard.press('k');await phone.tap('[data-slot="2"] [data-local=ready]');await fighting(phone);
  assert.equal(await phone.evaluate(()=>fighters.find(f=>f.isStreamer)===__f(2)&&!__f(2).netCtl),true,'the touch is the protagonist of always');
 });
 await check('each hand and the touch move their own fighter at the same time',async()=>{
  await phone.waitForTimeout(700);await shot(phone,'celular-pelea');
  const x0=await phone.evaluate(()=>{autoAttackEnabled=false;__calm();return [0,1,2].map(i=>__f(i).x);});
  await phone.keyboard.down('d');await phone.keyboard.down('ArrowLeft');
  const view=await phone.evaluate(()=>{const r=document.getElementById('touchJoystick').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width];});
  const cdp=await phone.context().newCDPSession(phone),finger=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
  await finger('touchStart',view[0],view[1]);await finger('touchMove',view[0]+view[2]*.45,view[1]);await phone.waitForTimeout(260);
  const x1=await phone.evaluate(()=>[0,1,2].map(i=>__f(i).x));await finger('touchEnd');await phone.keyboard.up('d');await phone.keyboard.up('ArrowLeft');
  const d=x1.map((x,i)=>x-x0[i]);assert.ok(d[0]>5&&d[1]<-5&&d[2]>5,JSON.stringify(d));
  assert.deepEqual(await phone.evaluate(()=>[__f(0).netCtl.keys.d,__f(1).netCtl.keys.a,keys.d]),[false,false,false]);
 });
 await check('each hand hits, defends and uses its special',async()=>{
  const act=async(key,i,probe)=>{await phone.evaluate(()=>__calm());await phone.keyboard.down(key);const ok=await phone.evaluate(async([i,probe])=>{for(let n=0;n<14;n++){const f=__f(i);if({hit:f.attackAnimTimer>0,guard:f.guarding,special:!!f.castingSkill,jump:f.vy<-2,dash:f.dodgeTimer>0}[probe])return true;await __sleep(20);}return false;},[i,probe]);await phone.keyboard.up(key);await phone.waitForTimeout(350);assert.ok(ok,key+' '+probe);};
  for(const [key,i,probe] of [['f',0,'hit'],['k',1,'hit'],['r',0,'guard'],['j',1,'guard'],['Space',0,'jump'],['i',1,'jump'],['o',1,'dash'],['g',0,'special'],['l',1,'special']])await act(key,i,probe);
 });
 await check('the bars of eight fit beside the pause and the lives of a phone',async()=>{
  const hit=await phone.evaluate(()=>{const keep=arenaLocal.fight;arenaLocal.fight=Array.from({length:8},(_,i)=>({...keep[i%3],slot:i}));arenaLocalBuildBars();const box=document.querySelector('#arenaLocalBars>div').getBoundingClientRect(),out=['arenaMobileOptions','arenaMobilePause','arenaPortableFullscreen','hudLivesRule16'].map(id=>document.getElementById(id)?.getBoundingClientRect()).filter(r=>r?.width&&r.left<box.right&&r.right>box.left&&r.top<box.bottom&&r.bottom>box.top).length;window.__keep=keep;return [out,box.left,box.right,innerWidth];});
  await phone.waitForTimeout(150);await shot(phone,'celular-ocho');await phone.evaluate(()=>{arenaLocal.fight=__keep;arenaLocalBuildBars();});assert.equal(hit[0],0,JSON.stringify(hit));
 });
 await check('Esc pauses for everybody',async()=>{await phone.keyboard.press('Escape');assert.equal(await phone.evaluate(()=>isGamePaused),true);});
 await phone.setViewportSize({width:390,height:844});await phone.evaluate(()=>document.getElementById('arenaGameChange').click());await phone.waitForTimeout(300);await shot(phone,'vertical-elegir');
 await phone.evaluate(()=>arenaLocalBack());await phone.waitForTimeout(500);await shot(phone,'vertical-pelea');
 await phone.evaluate(()=>{arenaGameShowPause(true);document.getElementById('arenaGameExit').click();document.getElementById('arenaGameFriends').click();});await phone.waitForTimeout(200);await shot(phone,'sala');
 await check('every text is in the eight languages',async()=>{
  const missing=await phone.evaluate(()=>{const texts=['Vidas','Tiempo','Bots','Sí','No','Mando','Táctil','Smash','Arena','Duelo','Rotar','Todos contra todos','Por equipos','Volver','Salir','EMPATE','Nadie quedó en pie.','Cambiar traje','Faltan jugadores','Falta un equipo','Salto','Golpe','Especial','Defensa','Agarre','Dash','Pausa','Moverse','Teclado','Dos toques'];return texts.filter(x=>ARENA_MOBILE_DICTIONARY.get(x)?.length!==8);});
  assert.deepEqual(missing,[]);
 });
 await check('its button follows the language and comes back to Spanish',async()=>{
  const seen=await phone.evaluate(async()=>{const out=[];for(const lang of ['de','ja','es']){setLanguage(lang);await __sleep(200);out.push(document.getElementById('arenaRoomLocal').textContent.trim());}return out;});
  assert.match(seen[0],/An diesem Bildschirm/);assert.match(seen[1],/この画面で/);assert.match(seen[2],/En esta pantalla · 2 a 8$/);
 });
 await check('no page errors',()=>assert.deepEqual(errors,[]));
}finally{await browser.close();await rm(dir,{recursive:true,force:true});}
console.log(passed+' passed, '+failed.length+' failed');if(failed.length)process.exitCode=1;
