// v1.119 · Every move from Táctil (no buttons), the keyboard and a controller, in the three modes, with real fingers, keys and pads.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {buildMobile} from '../tools/build-mobile.mjs';
import {classicStartScript} from './browser-test-env.mjs';
const dir=await mkdtemp(join(tmpdir(),'arena-inputs-')),options={headless:true,args:['--disable-gpu']};
if(process.env.ARENA_BROWSER_EXECUTABLE)options.executablePath=process.env.ARENA_BROWSER_EXECUTABLE;
if(process.env.ARENA_BROWSER_LIBRARY_PATH)options.env={...process.env,LD_LIBRARY_PATH:process.env.ARENA_BROWSER_LIBRARY_PATH};
const browser=await chromium.launch(options),errors=[],failed=[];let passed=0;
// Every move is tried even if one fails, so a run says everything that is wrong.
// ARENA_ONLY=text runs only the checks whose name has it.
const check=async(name,fn)=>{if(!name.includes(process.env.ARENA_ONLY||''))return;try{await fn();passed++;console.log('PASS',name);}catch(error){failed.push(name);console.error('FAIL',name,error.message,error.stack.match(/inputs-browser\.mjs:\d+/)?.[0]);}};
const MODES=[['1v1',2],['smash',4],['iso',12]];
const WAYS={up:[0,-1],upRight:[1,-1],right:[1,0],downRight:[1,1],down:[0,1],downLeft:[-1,1],left:[-1,0],upLeft:[-1,-1]};
async function open(context,path){
 const page=await context.newPage();page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});
 await page.addInitScript(classicStartScript);
 await page.addInitScript(()=>{
  window.__rumble=[];window.__pad={id:'Test pad',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],timestamp:0,buttons:Array.from({length:17},()=>({pressed:false,value:0})),vibrationActuator:{playEffect:(_,o)=>{__rumble.push(o);return Promise.resolve();}}};
  window.__padOn=false;navigator.getGamepads=()=>window.__padOn?[window.__pad]:[];
 });
 await page.goto(pathToFileURL(path).href,{waitUntil:'load'});
 await page.waitForFunction(()=>window.ArenaMobileTouch&&window.ArenaLive);
 await page.evaluate(()=>{
  soundEnabled=false;
  window.__sleep=ms=>new Promise(r=>setTimeout(r,ms));
  // Puts the fighter back on the main floor, alone in the middle and ready for anything; `air` leaves it up.
  window.__ready=(air=false,near=false)=>{
   const f=arenaMobileActor();autoAttackEnabled=false;keys.jumpPressed=false;
   Object.assign(f,{x:480,vx:0,vy:0,facing:1,energy:100,hp:f.maxHp,guardMeter:100,jumpsLeft:2,doubleJumpCooldown:0,aiSpecialCooldown:0,castingSkill:null,airDodgeUsed:false,lastAttackAim:null,onGround:true,launchFly:false,guarding:false,ledgeHang:0,chainCount:0,grabTarget:null});
   for(const k of ['attackCooldown','attackAnimTimer','staggerTimer','knockbackTimer','hurtTimer','hitlag','dodgeTimer','dodgeCooldown','dashTimer','dashCooldown','grabCooldown','grabWindup','grabHold','chargeFrames','downTimer','dizzyTimer','counterStunTimer','heldTimer','ledgeCooldown','respawnSafe','ledgeClimb','ledgeSafe'])f[k]=0;
   if(activeMode==='iso'){f.y=300;f.z=air?60:0;f.vz=air?4:0;f.onGround=!air;}
   else{f.y=(__floor??=f.y);if(air){f.y-=150;f.vy=-3;f.onGround=false;f.jumpsLeft=1;}}
   fighters.forEach((o,i)=>{if(o===f)return;Object.assign(o,{x:near&&o===fighters.find(q=>q!==f)?f.x+32:activeMode==='iso'?400+i*14:290-i*10,hp:o.maxHp,vx:0,vy:0,guarding:false,staggerTimer:0,knockbackTimer:0,grabSafe:0,heldTimer:0,hitlag:0,downTimer:0});if(activeMode==='iso')o.y=245;else if(!o.onGround)o.y=f.y;});
   __log={};return f;
  };
  window.__floor=null;window.__log={};
  const watch=()=>{
   const f=arenaMobileActor(),L=__log;if(f){
    if(L.x0===undefined){L.x0=f.x;L.y0=f.y;L.fall=0;L.rise=0;L.jumps=f.jumpsLeft;}
    L.rise=Math.max(L.rise,activeMode==='iso'?f.z:L.y0-f.y);L.fall=Math.max(L.fall,f.vy);L.jumps=Math.min(L.jumps,f.jumpsLeft);L.x=f.x-L.x0;L.y=f.y-L.y0;
    for(const [key,on] of [['guard',f.guarding],['crouch',f.crouching],['grab',f.grabWindup>0],['charge',f.chargeFrames>=ARENA_MOVES.chargeMin]])if(on)L[key]=true;
    if(f.grabWindup>0)L.throws=f.grabAim;
    if(f.dodgeTimer>0)L.dodge=[Math.sign(Math.round(f.dodgeVX)),Math.sign(Math.round(f.dodgeVY))].join();
    if(f.dashTimer>0)L.dash=[Math.sign(Math.round(f.dashDX*2)),Math.sign(Math.round(f.dashDY*2))].join();
    if(f.attackAnimTimer>0&&f.lastAttackAim){L.hit=f.lastAttackAim;L.face=f.facing;}
    if(f.castingSkill){L.special=f.castingSkill.aim||'forward';L.side=f.castingSkill.side;}
   }
   requestAnimationFrame(watch);
  };requestAnimationFrame(watch);
  // Fingers on the picture: [wait, 'down'|'move'|'up', 'L'|'R', x, y] with x and y from where that thumb landed.
  window.__touch=async steps=>{
   const view=document.getElementById(monitorFocus==='16:9'?'viewport16x9':'viewport9x16'),r=view.getBoundingClientRect(),home={L:[r.left+r.width*.25,r.top+r.height*.55],R:[r.left+r.width*.77,r.top+r.height*.55]};
   for(const [wait,type,thumb,x=0,y=0] of steps){
    if(wait)await __sleep(wait);if(!type)continue;
    view.dispatchEvent(new PointerEvent('pointer'+type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:thumb==='L'?71:72,clientX:home[thumb][0]+x,clientY:home[thumb][1]+y}));
   }
  };
 });
 return page;
}
const start=async(page,[mode,count],touchMode)=>{
 await page.evaluate(([count,touchMode])=>{arenaGameShowTitle(false);if(touchMode)ArenaMobileTouch.setTouchMode(touchMode);arenaPortableStart({count,mode:'player',classKey:'kame'});},[count,touchMode]);
 await page.waitForFunction(()=>gameState==='COMBAT'&&arenaMobileCanControl());await page.waitForTimeout(1300);
 assert.equal(await page.evaluate(()=>activeMode),mode);await page.evaluate(()=>{window.__floor=arenaMobileActor().y;});
};
try{
 const build=await buildMobile(join(dir,'mobile.html'));
 const phone=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,offline:true}),page=await open(phone,build.path);
 const go=(steps,{air=false,near=false,after=170}={})=>page.evaluate(async([steps,air,near,after])=>{__ready(air,near);await __sleep(50);await __touch(steps);await __sleep(after);return {...__log,left:{...keys}};},[steps,air,near,after]);
 const swipe=(thumb,[x,y],ms=20,px=60)=>[[0,'down',thumb],[ms,'move',thumb,x*px*.5,y*px*.5],[ms,'move',thumb,x*px,y*px]];
 for(const entry of MODES){
  const mode=entry[0],iso=mode==='iso';await start(page,entry,'touch');
  await check(mode+' · left thumb: up never jumps, a tap jumps and a second tap is the double jump',async()=>{
   let r=await go([...swipe('L',WAYS.up),[350],[0,'up','L',0,-60]]);assert.ok(r.rise<6&&r.jumps===2,JSON.stringify(r));if(iso)assert.ok(r.y<-8,JSON.stringify(r));
   r=await go([[0,'down','L'],[60,'up','L']]);assert.ok(r.rise>12&&r.jumps===1,JSON.stringify(r));
   r=await go([[0,'down','L'],[60,'up','L'],[180,'down','L'],[50,'up','L']],{after:600});assert.equal(r.jumps,0,JSON.stringify(r));
   r=await go([...swipe('L',WAYS.right),[250],[0,'up','L',60,0]]);assert.ok(r.x>10&&!r.guard&&!r.dodge&&!r.dash,JSON.stringify(r));
  });
  await check(mode+' · right still and left up jumps while running; again is the double jump, and no special comes out',async()=>{
   let r=await go([...swipe('L',WAYS.right),[120,'down','R'],[160,'move','L',60,-16],[16,'move','L',60,-40],[260,'up','R'],[300,'up','L',60,-40]]);
   assert.ok(r.rise>12&&r.jumps===1&&!r.special&&!r.hit,JSON.stringify(r));
   r=await go([[0,'down','R'],[20,'down','L'],[150,'move','L',0,-40],[200,'move','L',0,-10],[20,'move','L',0,-50],[300,'up','L',0,-50],[0,'up','R']]);assert.ok(r.jumps===0&&!r.special,JSON.stringify(r));
   if(!iso){const high=await go([[0,'down','R'],[20,'down','L'],[150,'move','L',0,-40],[400,'up','L',0,-40],[0,'up','R']]),low=await go([[0,'down','R'],[20,'down','L'],[150,'move','L',0,-40],[40,'up','L',0,-40],[360,'up','R']]);assert.ok(low.rise<high.rise*.75,low.rise+' '+high.rise);}
  });
  await check(mode+' · right thumb: a tap hits, a swipe hits in 8 ways, left there it is the finisher',async()=>{
   let r=await go([[0,'down','R'],[60,'up','R']]);assert.ok(r.hit==='forward'&&r.jumps===2&&!r.special,JSON.stringify(r));
   const expected={up:'up,1',upRight:'upForward,1',right:'forward,1',downRight:'downForward,1',down:'down,1',downLeft:'downForward,-1',left:'forward,-1',upLeft:'upForward,-1'},got={};
   for(const [name,way] of Object.entries(WAYS)){r=await go([...swipe('R',way),[10,'up','R',way[0]*60,way[1]*60]]);got[name]=r.hit+','+r.face;assert.ok(!r.special&&!r.charge,JSON.stringify(r));}
   assert.deepEqual(got,expected);
   for(const name of ['up','upLeft','right']){const way=WAYS[name];r=await go([...swipe('R',way),[950,'up','R',way[0]*60,way[1]*60]]);assert.ok(r.charge&&!r.special&&r.hit+','+r.face===expected[name],name+JSON.stringify(r));}
  });
  await check(mode+' · right still: the special comes out on letting go, slides to aim and cancels in the middle',async()=>{
   let r=await go([[0,'down','R'],[400],[0]]);assert.ok(!r.special,'waits for the thumb');
   r=await page.evaluate(async()=>{await __touch([[0,'up','R']]);await __sleep(60);return {...__log};});assert.equal(r.special,'forward');
   r=await go([[0,'down','R'],[380,'move','R',-50,-50],[40,'up','R',-50,-50]]);assert.deepEqual([r.special,r.side],['upForward',-1]);
   r=await go([[0,'down','R'],[380,'move','R',50,0],[40,'move','R',4,0],[40,'up','R',4,0]]);assert.ok(!r.special&&!r.hit,JSON.stringify(r));
  });
  await check(mode+' · a flick of the left thumb is the dash, and in the air it dodges where it goes',async()=>{
   const key=iso?'dash':'dodge';
   for(const [name,way] of Object.entries(iso?WAYS:{right:WAYS.right,left:WAYS.left})){const r=await go([...swipe('L',way),[10,'up','L',way[0]*60,way[1]*60]]);assert.equal(r[key],way.join(),name+JSON.stringify(r));assert.equal(r.jumps,2);}
   if(!iso)for(const name of ['upRight','down','left']){const way=WAYS[name],r=await go([...swipe('L',way),[10,'up','L',way[0]*60,way[1]*60]],{air:true});assert.equal(r.dodge,way.join(),name+JSON.stringify(r));}
  });
  if(iso)await check('iso · the left thumb still does nothing: there is no defence in the arena',async()=>{const r=await go([[0,'down','L'],[400,'up','L']]);assert.ok(!r.guard&&!r.dash&&r.jumps===2,JSON.stringify(r));});
  else{
   await check(mode+' · left still defends while it is held; with it, a right tap or swipe grabs and throws that way',async()=>{
    let r=await page.evaluate(async()=>{__ready();await __sleep(50);await __touch([[0,'down','L'],[900]]);const held=arenaMobileActor().guarding;await __touch([[0,'up','L']]);await __sleep(60);return {held,after:arenaMobileActor().guarding,jumps:__log.jumps};});assert.deepEqual(r,{held:true,after:false,jumps:2});
    for(const [steps,way] of [[[[0,'down','R'],[50,'up','R']],'forward'],[swipe('R',WAYS.up),'up'],[swipe('R',WAYS.left),'back']]){
     r=await go([[0,'down','L'],[200],...steps,[150],[0,'up','R'],[300,'up','L']],{near:true});assert.ok(r.guard&&r.grab&&r.throws===way&&!r.dodge,way+JSON.stringify(r));}
   });
   await check(mode+' · left down crouches, in the air falls faster, and a swipe behind in the air is the back kick',async()=>{
    let r=await go([...swipe('L',WAYS.down),[250],[0,'up','L',0,60]]);assert.ok(r.crouch&&!r.dodge&&Math.abs(r.x)<4,JSON.stringify(r));
    const slow=await go([[260]],{air:true}),fast=await go([...swipe('L',WAYS.down),[220],[0,'up','L',0,60]],{air:true});assert.ok(fast.fall>slow.fall*1.15,slow.fall+' '+fast.fall);
    r=await go([...swipe('R',WAYS.left),[10,'up','R',-60,0]],{air:true});assert.deepEqual([r.hit,r.face],['back',1]);
   });
   await check(mode+' · on the edge: the left climbs, lets go or jumps, and the right attacks',async()=>{
    const edge=async steps=>page.evaluate(async steps=>{const f=__ready(true);Object.assign(f,{x:STAGE_LEFT-14,y:__floor+10,vx:0,vy:3,ledgeGrabs:0});
     for(let i=0;i<40&&!f.ledgeHang;i++)await __sleep(16);const hung=!!f.ledgeHang;await __sleep(250);await __touch(steps);await __sleep(60);const r={hung,hang:!!f.ledgeHang,climb:f.ledgeClimb>0?f.ledgeClimbAct:'',vy:f.vy};arenaMobileResetTouch();return r;},steps);
    const climb=await edge([...swipe('L',WAYS.right)]);assert.deepEqual([climb.hung,climb.climb],[true,'climb'],JSON.stringify(climb));
    const attack=await edge([[0,'down','R'],[50,'up','R']]);assert.equal(attack.climb,'attack',JSON.stringify(attack));
    const jump=await edge([[0,'down','L'],[50,'up','L']]);assert.ok(!jump.hang&&jump.vy<0,JSON.stringify(jump));
    const drop=await edge([...swipe('L',WAYS.down)]);assert.ok(!drop.hang&&!drop.climb&&drop.vy>0,JSON.stringify(drop));
   });
  }
  await check(mode+' · a lost finger or a pause lets go of everything',async()=>{
   const r=await page.evaluate(async()=>{__ready();await __touch([[0,'down','L'],[10,'move','L',60,0],[0,'down','R'],[10,'move','R',60,0]]);document.dispatchEvent(new Event('arena-touch-disable'));const f=arenaMobileActor();
    return [keys.a,keys.d,f.chargeFrames,ArenaMobileTouch.getState().gestureActive,ArenaMobileTouch.getState().contacts,!!window.ArenaMobileAim];});
   assert.deepEqual(r,[false,false,0,false,0,false]);
  });
 }
 await check('the training of Táctil teaches every gesture with its own hint, and the last three tick off by doing them',async()=>{
  await page.evaluate(()=>{arenaPlayStartTraining();});await page.waitForFunction(()=>gameState==='COMBAT'&&arenaMobileCanControl());await page.waitForTimeout(1300);
  const r=await page.evaluate(()=>{window.__floor=arenaMobileActor().y;const l=arenaPlayLessons();arenaPlayLesson={index:9,x:0,wait:0,skipped:true};arenaPlaySyncTraining();return l.map(x=>[x[0],arenaPlayLessonHint(x[0])]);});
  assert.equal(r.length,12);assert.ok(r.every(x=>x[1]),JSON.stringify(r));
  const hints=await page.evaluate(()=>{const read=()=>document.getElementById('arenaPlayLesson').textContent,out=[read()];ArenaMobileTouch.setTouchMode('joystick');out.push(read());ArenaMobileTouch.setTouchMode('touch');out.push(read());return out;});
  assert.notEqual(hints[0],hints[1]);assert.equal(hints[2],hints[0]);
  const at=()=>page.evaluate(()=>arenaPlayLesson.index);
  await go([...swipe('L',WAYS.down),[250],[0,'up','L',0,60]]);assert.equal(await at(),10);await page.waitForTimeout(750);
  if(process.env.ARENA_SHOTS)await page.screenshot({path:process.env.ARENA_SHOTS+'/entrenar.png'});
  await go([...swipe('L',WAYS.left),[10,'up','L',-60,0]],{air:true});assert.equal(await at(),11);await page.waitForTimeout(750);
  await go([[0,'down','L'],[200],[0,'down','R'],[50,'up','R'],[150,'up','L']],{near:true});assert.equal(await at(),12);
 });
 // v1.121 · PolKent: «Invertir los lados», one switch for Táctil and Joystick.
 await check('Invertir los lados swaps the thumbs of Táctil and the stick with the buttons, in the words too, and it is remembered',async()=>{
  const ids=['touchJoystick','arenaMobilePower','arenaMobileJump','arenaMobileAttack','arenaMobileGuard'];
  const boxes=()=>page.evaluate(ids=>ids.map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];}),ids);
  await page.evaluate(()=>{setLanguage('es');ArenaMobileTouch.setTouchMode('joystick');});await page.waitForTimeout(200);const usual=await boxes(),wide=await page.evaluate(()=>{const r=document.getElementById('arenaMobileControlShelf').getBoundingClientRect();return r.left*2+r.width;});
  await page.evaluate(()=>{arenaGameShowPause(true);arenaGameShowOptions(true);});await page.locator('[data-option-tab=controls]').tap();await page.locator('#arenaOptions-controls .arena-option-more').tap();
  await page.locator('[data-option=flip]>button').tap();assert.equal(await page.evaluate(()=>ArenaMobileTouch.getFlipped()),true);
  if(process.env.ARENA_SHOTS)await page.screenshot({path:process.env.ARENA_SHOTS+'/opcion-invertir.png'});
  await page.evaluate(()=>{arenaGameShowOptions(false);arenaGameLeavePause();});await page.waitForTimeout(300);
  (await boxes()).forEach(([x,y],i)=>assert.ok(Math.abs(x-(wide-usual[i][0]))<2&&Math.abs(y-usual[i][1])<2,ids[i]+' '+x+' '+usual[i][0]));
  if(process.env.ARENA_SHOTS)await page.screenshot({path:process.env.ARENA_SHOTS+'/joystick-invertido.png'});
  const stick=await page.evaluate(async()=>{const dock=document.getElementById('touchControlDock'),stick=document.getElementById('touchJoystick'),d=dock.getBoundingClientRect(),x=d.left+d.width*.3,y=d.top+d.height*.4,send=(type,x,node=stick)=>node.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:91,clientX:x,clientY:y}));
   send('pointerdown',x,dock);const r=stick.getBoundingClientRect();send('pointermove',x+50);const right=keys.d;send('pointerup',x+50);return {under:Math.hypot(r.left+r.width/2-x,r.top+r.height/2-y),right,after:keys.d,side:x>innerWidth/2};});
  assert.ok(stick.under<3&&stick.right&&!stick.after&&stick.side,JSON.stringify(stick));
  // Moving the stick keeps it under the finger, and its saved place is the one of the usual sides.
  const edit=await page.evaluate(async()=>{arenaMobileEditButtons(true);const b=document.getElementById('touchJoystick'),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,send=(type,dx)=>b.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:92,clientX:x+dx,clientY:y}));
   send('pointerdown',0);send('pointermove',-70);send('pointerup',-70);const n=b.getBoundingClientRect(),moved=n.left+n.width/2-x,saved=arenaMobileLayout.points.touchJoystick[0];arenaMobileEditButtons(false);return {moved,saved};});
  assert.ok(Math.abs(edit.moved+70)<3&&edit.saved>10&&edit.saved<50,JSON.stringify(edit));
  await start(page,MODES.find(m=>m[0]==='1v1'),'touch');
  let r=await go([...swipe('R',WAYS.right),[250],[0,'up','R',60,0]]);assert.ok(r.x>10&&!r.hit,JSON.stringify(r));
  r=await go([[0,'down','L'],[50,'up','L']]);assert.ok(r.hit&&r.jumps===2,JSON.stringify(r));
  const words=await page.evaluate(()=>{const out={};for(const lang of ['es','en','fr','de','zh','ja','pt','it']){setLanguage(lang);arenaMobileLocalizeAll();arenaGameBuildHelp();arenaPlaySyncTraining();
   out[lang]=[document.getElementById('arenaMobileTouchHelp').textContent,...['Salto','Golpe','Defensa','Parry','Agarre','Moverte'].map(n=>n==='Parry'?arenaMobileSides(arenaMobileText('Deja quieto el izquierdo justo antes del golpe')):arenaPlayLessonHint(n))];}setLanguage('es');arenaMobileLocalizeAll();return out;});
  if(process.env.ARENA_SHOTS)console.log(JSON.stringify(words,null,1));
  assert.match(words.es[0],/la derecha mueve y la izquierda golpea/);assert.equal(words.en[4],'Keep the right still right before the hit');assert.match(words.fr[6],/à droite de/);assert.equal(words.de[2],'Mit dem linken Daumen tippen');
  const page2=await open(phone,build.path);assert.equal(await page2.evaluate(()=>ArenaMobileTouch.getFlipped()),true);await page2.close();
  await page.evaluate(()=>{ArenaMobileTouch.setFlipped(false);});assert.match(await page.evaluate(()=>arenaPlayLessonHint('Golpe')),/pulgar derecho/);
  r=await go([[0,'down','R'],[50,'up','R']]);assert.ok(r.hit,JSON.stringify(r));
 });
 await phone.close();
 // ----- PC -----
 const pc=await browser.newContext({viewport:{width:1366,height:768},offline:true}),p=await open(pc,build.path),key=p.keyboard;
 const ready=(air=false,near=false)=>p.evaluate(([air,near])=>{document.activeElement?.blur?.();__ready(air,near);},[air,near]),log=async(ms=120)=>{await p.waitForTimeout(ms);return p.evaluate(()=>({...__log}));};
 const pad=(buttons,axes)=>p.evaluate(([buttons,axes])=>{__pad.buttons.forEach((b,i)=>{b.pressed=buttons.includes(i);b.value=b.pressed?1:0;});if(axes)__pad.axes=axes;__pad.timestamp++;},[buttons,axes]);
 const tap=async(...buttons)=>{await pad(buttons);await p.waitForTimeout(60);await pad([]);};
 for(const entry of MODES){
  const mode=entry[0],iso=mode==='iso';await start(p,entry);
  await check(mode+' · keyboard: K and Z hit, L and X the special, U and V grab, O and two taps dash',async()=>{
   for(const k of ['k','z']){await ready();await key.press(k);const r=await log();assert.equal(r.hit,'forward',k+JSON.stringify(r));}
   for(const k of ['l','x']){await ready();await key.press(k);const r=await log();assert.equal(r.special,'forward',k+JSON.stringify(r));}
   for(const k of ['u','v']){await ready(false,true);await key.press(k);const r=await log();assert.ok(iso?r.dash==='1,0':r.grab,k+JSON.stringify(r));}
   await ready();await key.press('o');let r=await log();assert.equal(iso?r.dash:r.dodge,'1,0',JSON.stringify(r));
   await ready();await key.press('ArrowLeft');await key.press('ArrowLeft');r=await log();assert.equal(iso?r.dash:r.dodge,'-1,0',JSON.stringify(r));
   for(const k of ['i','Space']){await ready();await key.press(k);r=await log(200);assert.ok(r.rise>8&&r.jumps===1,k+JSON.stringify(r));}
   if(!iso)for(const k of ['j','c']){await ready();await key.down(k);r=await log();await key.up(k);assert.ok(r.guard,k);}
   await ready();await key.down('ArrowUp');await key.press('z');await key.up('ArrowUp');r=await log();assert.ok(r.hit==='up'&&r.jumps===2,JSON.stringify(r));
   await ready();await key.press('Control+c');r=await log();assert.ok(!r.guard);
  });
  await check(mode+' · controller: B dash, triggers defend, shoulders grab, right stick hits 8 ways and charges',async()=>{
   await p.evaluate(()=>{__padOn=true;window.dispatchEvent(new Event('gamepadconnected'));});await p.waitForTimeout(80);
   await ready();await tap(0);let r=await log(200);assert.ok(r.rise>8&&r.jumps===1,JSON.stringify(r));
   await ready();await tap(2);assert.equal((await log()).hit,'forward');
   await ready();await tap(3);assert.equal((await log()).special,'forward');
   await ready();await pad([1],[-1,0,0,0]);await p.waitForTimeout(60);await pad([],[0,0,0,0]);r=await log();assert.equal(iso?r.dash:r.dodge,'-1,0',JSON.stringify(r));
   for(const b of [4,5]){await ready(false,true);await tap(b);r=await log();assert.ok(iso?r.dash==='1,0':r.grab,b+JSON.stringify(r));}
   if(!iso)for(const b of [6,7]){await ready();await pad([b]);r=await log();await pad([]);assert.ok(r.guard&&!r.dodge,b+JSON.stringify(r));}
   const expected={up:'up,1',right:'forward,1',downRight:'downForward,1',left:'forward,-1',upLeft:'upForward,-1'};
   for(const [name,want] of Object.entries(expected)){await ready();await pad([],[0,0,...WAYS[name]]);await p.waitForTimeout(60);await pad([],[0,0,0,0]);r=await log();assert.equal(r.hit+','+r.face,want,name);assert.ok(!r.charge);}
   await ready();await pad([],[0,0,0,-1]);await p.waitForTimeout(950);await pad([],[0,0,0,0]);r=await log();assert.ok(r.charge&&r.hit==='up',JSON.stringify(r));
   if(!iso){await ready(true);await pad([],[0,0,-1,0]);await p.waitForTimeout(60);await pad([],[0,0,0,0]);r=await log();assert.deepEqual([r.hit,r.face],['back',1]);}
   // It shakes when a hit lands and when one is received.
   await ready();await p.waitForTimeout(40);r=await p.evaluate(async()=>{const f=arenaMobileActor(),o=fighters.find(q=>q!==f);__rumble.length=0;f.respawnSafe=0;applyDamage(f,20,o);await __sleep(60);const hurt=__rumble.length;f.damageDealt+=10;await __sleep(60);arenaMobileVibration=false;const both=__rumble.length;f.damageDealt+=10;await __sleep(60);arenaMobileVibration=true;return [hurt,both,__rumble.length];});assert.deepEqual(r,[1,2,2]);
   await p.evaluate(()=>{__padOn=false;});await p.waitForTimeout(60);
  });
 }
 await check('Direccional: U grabs, O is the special and IJKL stay as they were',async()=>{
  await start(p,MODES[0]);await p.evaluate(()=>setArenaKeyScheme('dir'));
  await ready(false,true);await key.press('u');assert.ok((await log()).grab);
  await ready();await key.press('o');assert.equal((await log()).special,'forward');
  await ready(false,true);await key.press('l');assert.equal((await log()).hit,'forward');
  await ready(false,true);await key.down('j');const r=await log();await key.up('j');assert.ok(r.guard);
  await p.evaluate(()=>setArenaKeyScheme('classic'));
 });
 await check('Opciones: a key and a button change, swap with the one that had it, are kept and come back',async()=>{
  await p.evaluate(()=>{__padOn=true;window.dispatchEvent(new Event('gamepadconnected'));arenaGameShowPause(true);arenaGameShowOptions(true);});
  await p.locator('[data-option-tab=controls]').click();await p.locator('[data-option=keyBinds]>button').click();
  const box=(action,slot)=>p.locator('#arenaBinds [data-bind='+action+'][data-slot="'+slot+'"]');
  await box('attack',0).click();await key.press('p');assert.match(await p.locator('#arenaBinds p').innerText(),/Prueba otra/);await key.press('l');
  assert.equal(await box('attack',0).innerText(),'L');assert.equal(await box('special',0).innerText(),'K');
  await box('dash',1).click();await key.press('Escape');assert.equal(await box('dash',1).innerText(),'—');assert.equal(await p.locator('#arenaBinds').isVisible(),true);
  if(process.env.ARENA_SHOTS)await p.screenshot({path:process.env.ARENA_SHOTS+'/teclas.png'});
  await p.locator('#arenaGameOptionsClose').click();assert.equal(await p.locator('#arenaGameOptions').isVisible(),true);
  await p.evaluate(()=>arenaGameShowHelp(true));assert.match(await p.locator('#arenaGameHelpList').textContent(),/Golpe.*⌨ L/);await p.evaluate(()=>arenaGameShowHelp(false));
  await p.locator('[data-option=padBinds]>button').focus();await tap(0);await p.waitForTimeout(60);
  assert.equal(await box('jump',0).innerText(),'A / ✕');await tap(0);await p.waitForTimeout(80);await tap(1);await p.waitForTimeout(80);
  assert.equal(await box('jump',0).innerText(),'B / ○');assert.equal(await box('dash',0).innerText(),'A / ✕');
  if(process.env.ARENA_SHOTS)await p.screenshot({path:process.env.ARENA_SHOTS+'/mando.png'});
  // B still goes back in the menus.
  await tap(1);await p.waitForTimeout(80);assert.equal(await p.locator('#arenaBinds').isVisible(),false);assert.equal(await p.locator('#arenaGameOptions').isVisible(),true);
  assert.deepEqual(await p.evaluate(()=>[JSON.parse(localStorage.getItem('arenaLiveKeyBindsV1')).classic.attack,JSON.parse(localStorage.getItem('arenaLivePadBindsV1')).jump]),[['l','z'],[1,-1]]);
  await p.evaluate(()=>{arenaGameLeavePause();});await ready();await key.press('l');assert.equal((await log()).hit,'forward');
  await ready();await tap(1);assert.equal((await log(200)).jumps,1);
  await p.evaluate(()=>{resetArenaKeyBinds();arenaMobileResetPadBinds();});await ready();await key.press('k');assert.equal((await log()).hit,'forward');
 });
 await pc.close();
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);console.log(JSON.stringify({passed,errors:errors.length}));
}finally{await browser.close();await rm(dir,{recursive:true,force:true});}
