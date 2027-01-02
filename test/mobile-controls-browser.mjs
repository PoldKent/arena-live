// Real offline DOM/pointer regressions for the approved per-mode editor.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {buildMobile} from '../tools/build-mobile.mjs';
import {classicStartScript} from './browser-test-env.mjs';
const dir=await mkdtemp(join(tmpdir(),'arena-mobile-controls-'));
const options={headless:true,args:['--disable-gpu']};
if(process.env.ARENA_BROWSER_EXECUTABLE)options.executablePath=process.env.ARENA_BROWSER_EXECUTABLE;
if(process.env.ARENA_BROWSER_LIBRARY_PATH)options.env={...process.env,LD_LIBRARY_PATH:process.env.ARENA_BROWSER_LIBRARY_PATH};
const browser=await chromium.launch(options),checks=[],errors=[];
const check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS',name);};
try{
 const build=await buildMobile(join(dir,'mobile.html'));
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,offline:true});
 const page=await context.newPage();page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});
 await page.addInitScript(classicStartScript);
 await page.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>cb.name==='gameLoop'?0:raf(cb);});
 await page.goto(pathToFileURL(build.path).href,{waitUntil:'load'});
 await page.waitForFunction(()=>window.ArenaMobileTouch&&window.ArenaLive&&typeof document.getElementById('arenaPortableForm')?.onsubmit==='function');
 await page.locator('#arenaGamePlay').tap();
 await page.locator('#arenaPortableStart').tap();
 await page.waitForFunction(()=>window.ArenaMobileTouch&&gameState==='COMBAT'&&!arenaPortableSetupOpen);
 await check('repeated close callbacks traverse history once and keep the loaded game',async()=>{
  await page.waitForFunction(()=>!arenaMobileHistoryBackPending);
  const r=await page.evaluate(()=>{
   const origin=performance.timeOrigin;ArenaPortable.open();arenaMobileSyncOverlayNavigation();
   const back=history.back;let calls=0;history.back=function(){calls++;return back.call(this);};
   try{ArenaPortable.close();for(let i=0;i<20;i++)arenaMobileSyncOverlayNavigation();}
   finally{history.back=back;}
   return {origin,calls};
  });
  assert.equal(r.calls,1);await page.waitForFunction(()=>!arenaMobileHistoryBackPending);
  assert.equal(await page.evaluate(()=>performance.timeOrigin),r.origin);assert.equal(await page.evaluate(()=>ArenaLive.getState().phase),'COMBAT');
 });
 await check('canonical power state uses the actual class, energy, cooldown and audience policy',async()=>{
  const r=await page.evaluate(()=>{
   const actor=arenaMobileActor(),button=document.getElementById('arenaMobilePower');actor.energy=100;actor.aiSpecialCooldown=0;
   const icons=['kame','ninja','titan','trueno','esmeralda','bushido','guardian'].map(key=>{applyFighterArchetype(actor,key);updateTouchControlsVisibility();return button.dataset.skillIcon;});
   actor.energy=24;actor.aiSpecialCooldown=0;arenaMobileRefreshSkillIcon();const energy={disabled:button.disabled,state:button.dataset.skillState};
   actor.energy=100;actor.aiSpecialCooldown=300;arenaMobileRefreshSkillIcon();const cooldown={disabled:button.disabled,state:button.dataset.skillState,remaining:button.dataset.skillRemaining};
   setArenaRuntimeOption('specialPolicy','audience');actor.energy=0;arenaMobileRefreshSkillIcon();const audience=!button.disabled;
   setArenaCombatRule('powerMode','noSpecials');arenaMobileRefreshSkillIcon();const blocked=button.disabled;
   setArenaCombatRule('powerMode','full');setArenaRuntimeOption('specialPolicy','fair');actor.energy=100;actor.aiSpecialCooldown=0;updateTouchControlsVisibility();
   return {icons,energy,cooldown,audience,blocked};
  });
  assert.deepEqual(r.icons,['🔥','🌀','🗿','⚡','🌿','🗡️','🛡️']);assert.deepEqual(r.energy,{disabled:true,state:'energy'});
  assert.deepEqual(r.cooldown,{disabled:true,state:'cooldown',remaining:'5s'});assert.equal(r.audience,true);assert.equal(r.blocked,true);
 });
 await check('Arco: ⚔ is the biggest button, every button names what it does now and vibrates unless turned off',async()=>{
  const r=await page.evaluate(()=>{
   const buzz=[];navigator.vibrate=v=>{buzz.push(v);return true;};
   const px=window.ArenaMobileLayoutPx,box=id=>document.getElementById(id).getBoundingClientRect();
   const biggest=['arenaMobileJump','arenaMobilePower','arenaMobileGuard'].every(id=>box(id).width<box('arenaMobileAttack').width);
   const guardRight=box('arenaMobileGuard').left>box('touchJoystick').right;
   const read=()=>{arenaMobilePadContextKey='';arenaMobileRefreshPadContext();
    return ['arenaMobileJump','arenaMobileAttack','arenaMobileGuard'].map(id=>{const b=document.getElementById(id);return b.dataset.padAction+' '+b.querySelector('.arena-pad-icon').textContent+b.querySelector('.arena-pad-aim').textContent;});};
   const f=arenaMobileActor(),mode=activeMode;activeMode='1v1';f.onGround=true;keys.a=keys.d=false;window.ArenaMobileJoystickAim='forward';
   const still=read();keys.d=true;const moving=read();keys.d=false;
   window.ArenaMobileJoystickAim='up';const aimed=read();window.ArenaMobileJoystickAim='forward';
   f.onGround=false;f.jumpsLeft=1;f.airDodgeUsed=false;const air=read();f.onGround=true;
   f.chainCount=arenaComboHits()-1;f.chainAt=arenaSimulationTick;const finisher=read();f.chainCount=0;
   activeMode='iso';const iso=read();activeMode=mode;
   const press=id=>{const b=document.getElementById(id),q=b.getBoundingClientRect();
    for(const type of ['pointerdown','pointerup'])b.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:950,clientX:q.x+q.width/2,clientY:q.y+q.height/2,button:0}));};
   press('arenaMobileGuard');const on=buzz.length;
   ArenaMobileTouch.setVibration(false);buzz.length=0;press('arenaMobileGuard');const off=buzz.length;
   const saved=localStorage.getItem('arenaLiveMobileVibrationV1');ArenaMobileTouch.setVibration(true);
   return {biggest,guardRight,sized:!!px,still,moving,aimed,air,finisher,iso,on,off,saved};
  });
  assert.equal(r.biggest,true);assert.equal(r.guardRight,true);assert.equal(r.sized,true);
  assert.deepEqual(r.still,['Salto ↑','Golpe ⚔','Defensa 🛡']);
  assert.deepEqual(r.moving,['Salto ↑','Golpe ⚔','Dash 💨']);
  assert.equal(r.aimed[1],'Golpe ⚔↑');
  assert.deepEqual(r.air,['Doble ⇈','Golpe ⚔','Esquiva 🌀']);
  assert.equal(r.finisher[1],'Remate 💥');assert.equal(r.iso[2],'Dash 💨');
  assert.ok(r.on>=1);assert.equal(r.off,0);assert.equal(r.saved,'off');
 });
 await check('v1.104: ⚔, Especial and 💨 slide, aim and act on letting go; Directo is the factory way and a slingshot saved before v1.106 does not stay',async()=>{
  const r=await page.evaluate(()=>{
   const f=arenaMobileActor(),mode=activeMode,out={factory:ArenaMobileTouch.getAimMode()};ArenaMobileTouch.setTouchMode('joystick');ArenaMobileTouch.setAimMode('sling');
   for(const o of fighters)if(o!==f)o.x=o.y=-9000;
   const ready=(m='iso')=>{activeMode=m;Object.assign(f,{x:480,y:300,vx:0,vy:0,z:0,facing:1,onGround:true,attackCooldown:0,chainCount:0,hitlag:0,castingSkill:null,energy:100,aiSpecialCooldown:0,dashTimer:0,dashCooldown:0,dodgeTimer:0,dodgeCooldown:0,guarding:false,guardMeter:100,chargeFrames:0,knockbackTimer:0,staggerTimer:0,downTimer:0,attackAnimTimer:0,lastAttackAim:''});arenaMobileRefreshSkillIcon();};
   const at=(id,type,dx=0,dy=0)=>{const b=document.getElementById(id),q=b.getBoundingClientRect();
    b.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:970,clientX:q.x+q.width/2+dx,clientY:q.y+q.height/2+dy,button:0}));};
   const slide=(id,...ways)=>{const b=document.getElementById(id),q=b.getBoundingClientRect(),cx=q.x+q.width/2,cy=q.y+q.height/2;
    const send=(type,dx,dy)=>b.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:970,clientX:cx+dx,clientY:cy+dy,button:0}));
    send('pointerdown',0,0);let last=[0,0];for(const w of ways){send('pointermove',...w);last=w;}
    const arrow=window.ArenaMobileAim&&[Math.sign(window.ArenaMobileAim.x),Math.sign(window.ArenaMobileAim.y)],early=f.lastAttackAim;send('pointerup',...last);return {arrow,early};};
   const hit=(...w)=>{ready();const s=slide('arenaMobileAttack',...w);return [f.lastAttackAim,f.facing,s.arrow,s.early].join();};
   out.eight=[[-60,0],[-60,60],[0,60],[60,60],[60,0],[60,-60],[0,-60],[-60,-60]].map(w=>hit(w));
   out.tap=hit();out.cancel=hit([-60,0],[2,1]);out.left=!!window.ArenaMobileAim;
   ready();at('arenaMobileAttack','pointerdown');for(let i=0;i<60;i++)f.chargeFrames=Math.min(ARENA_MOVES.chargeMax,f.chargeFrames+1);
   at('arenaMobileAttack','pointermove',60,0);at('arenaMobileAttack','pointerup',60,0);out.charged=[f.facing,f.attackCooldown>=ARENA_MOVES.chargeCooldown,f.chargeFrames].join();
   const cast=(...w)=>{ready();slide('arenaMobilePower',...w);const c=f.castingSkill;return c?[c.aim,c.side,f.facing].join():'none';};
   out.power=[cast([60,60]),cast([0,60]),cast(),cast([60,0],[0,0])];
   const dash=(...w)=>{ready();slide('arenaMobileGuard',...w);return f.dashTimer>0?[Math.round(f.dashDX*10),Math.round(f.dashDY*10)].join():'none';};
   out.dash=[dash([60,60]),dash([0,60]),dash(),dash([60,0],[0,0])];
   ready('1v1');at('arenaMobileGuard','pointerdown');out.guard=f.guarding;at('arenaMobileGuard','pointermove',60,0);at('arenaMobileGuard','pointerup',60,0);out.dodge=[f.guarding,f.dodgeTimer>0,Math.sign(f.dodgeVX)].join();
   ready('smash');f.onGround=false;slide('arenaMobileAttack',[60,0]);out.airBack=[f.lastAttackAim,f.facing].join();
   ready();at('arenaMobileAttack','pointerdown');at('arenaMobileAttack','pointermove',-60,0);at('arenaMobileAttack','pointercancel',-60,0);out.lost=[f.lastAttackAim,!!window.ArenaMobileAim,f.chargeFrames].join();
   ArenaMobileTouch.setAimMode('direct');out.direct=hit([60,60]);
   ArenaMobileTouch.setAimMode('off');ready();at('arenaMobileAttack','pointerdown');out.off=f.lastAttackAim;at('arenaMobileAttack','pointerup');
   out.saved=localStorage.getItem('arenaLiveMobileAimV2');ArenaMobileTouch.setAimMode('direct');
   const b=document.getElementById('arenaMobileAttack');ready();at('arenaMobileAttack','pointerdown');at('arenaMobileAttack','pointermove',0,-60);out.turn=[b.style.getPropertyValue('--aim-turn'),getComputedStyle(b,'::after').width].join();at('arenaMobileAttack','pointercancel',0,-60);out.gone=getComputedStyle(b,'::after').content;
   // Each power reaches a rival on the diagonal it is aimed at, and not one on the other side.
   const rival=fighters.find(o=>o!==f);out.reach=['kame','ninja','titan','trueno','esmeralda','bushido'].map(key=>{ready();applyFighterArchetype(f,key);
    const at=(x,y)=>{rival.x=f.x+x;rival.y=f.y+y;rival.z=0;rival.eliminated=false;return arenaPowerReaches(f,rival,'upForward');};return [at(60,-60),at(-60,60)].join();});
   ready();activeMode=mode;return out;
  });
  assert.deepEqual(r.eight,['forward,1,1,0,','upForward,1,1,-1,','up,1,0,-1,','upForward,-1,-1,-1,','forward,-1,-1,0,','downForward,-1,-1,1,','down,1,0,1,','downForward,1,1,1,']);
  assert.equal(r.factory,'direct');assert.equal(r.turn,'-90deg,26px');assert.equal(r.gone,'none');
  for(const [old,expected] of [['sling','direct'],['off','off']]){
   const other=await context.newPage();await other.addInitScript(v=>{localStorage.clear();localStorage.setItem('arenaLiveMobileAimV1',v);},old);
   await other.goto(pathToFileURL(build.path).href,{waitUntil:'load'});await other.waitForFunction(()=>window.ArenaMobileTouch);
   assert.equal(await other.evaluate(()=>ArenaMobileTouch.getAimMode()),expected);await other.close();
  }
  assert.equal(r.tap,'forward,1,,');assert.equal(r.cancel,',1,,');assert.equal(r.left,false);assert.equal(r.charged,'-1,true,0');
  assert.deepEqual(r.power,['upForward,-1,-1','up,0,1','forward,,1','none']);assert.deepEqual(r.dash,['-7,-7','0,-10','10,0','none']);
  assert.equal(r.guard,true);assert.equal(r.dodge,'false,true,-1');assert.equal(r.airBack,'back,1');assert.equal(r.lost,',false,0');
  assert.equal(r.direct,'downForward,1,1,1,');assert.equal(r.off,'forward');assert.equal(r.saved,'off');
  assert.deepEqual(r.reach,Array(6).fill('true,false'));
 });
 await check('player editing moves controls without sending movement, jumps or specials',async()=>{
  const r=await page.evaluate(()=>{
   ArenaMobileTouch.editButtons(true);const actor=arenaMobileActor(),before=JSON.stringify({x:actor.x,y:actor.y,jumps:actor.jumpsUsed,energy:actor.energy});
   for(const [i,id]of ['touchJoystick','arenaMobilePower','arenaMobileJump','arenaMobileAttack','arenaMobileGuard'].entries()){
    const node=document.getElementById(id),rect=node.getBoundingClientRect();
    for(const [type,dx]of [['pointerdown',0],['pointermove',-12],['pointerup',-12]])node.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:800+i,clientX:rect.x+rect.width/2+dx,clientY:rect.y+rect.height/2,button:0}));
   }
   const after=JSON.stringify({x:actor.x,y:actor.y,jumps:actor.jumpsUsed,energy:actor.energy});
   const inactive=!Object.values(keys).some(Boolean)&&!actor.castingSkill;ArenaMobileTouch.editButtons(false);ArenaMobileTouch.setButtonSize(84);
   return {unchanged:before===after,inactive,saved:JSON.parse(localStorage.getItem(ARENA_MOBILE_MODE_LAYOUT_KEY)).player.size};
  });assert.deepEqual(r,{unchanged:true,inactive:true,saved:84});
 });
 await check('v1.13: an untouched old layout gets the swapped buttons; one the player arranged stays as it was',async()=>{
  const old={touchJoystick:[15,50],arenaMobilePower:[60,74],arenaMobileJump:[75,22],arenaMobileAttack:[90,74],arenaMobileGuard:[45,22]};
  for(const mine of [false,true]){
   const points=mine?{...old,arenaMobilePower:[52,60]}:old,other=await context.newPage();
   await other.addInitScript(value=>localStorage.setItem('arenaLiveMobileModeLayoutsV1',value),JSON.stringify({player:{size:70,points},director:{size:70,points}}));
   await other.goto(pathToFileURL(build.path).href,{waitUntil:'load'});await other.waitForFunction(()=>window.ArenaMobileTouch&&window.ArenaLive);
   const player=await other.evaluate(()=>ArenaMobileTouch.getLayouts().player);await other.close();
   assert.deepEqual([player.points.arenaMobilePower,player.points.arenaMobileGuard],mine?[[52,60],[45,22]]:[[45,22],[60,74]],JSON.stringify(player));
  }
 });
 await check('v1.14: on a sideways phone, from 16:9 to 21:9, the duel bars stay slim, on top and clear of plates and buttons',async()=>{
  for(const [width,height] of [[844,475],[844,390],[915,393]]){
   const side=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,offline:true}),duel=await side.newPage();duel.on('pageerror',e=>errors.push(e.message));
   await duel.goto(pathToFileURL(build.path).href,{waitUntil:'load'});await duel.waitForFunction(()=>window.ArenaMobileTouch&&window.ArenaLive);
   await duel.evaluate(()=>{arenaGameShowTitle(false);arenaPortableStart({count:2,mode:'player'});});await duel.waitForFunction(()=>document.getElementById('hud1v1Bars16').style.width);
   const r=await duel.evaluate(()=>{arenaMobileDuelAt=-1e4;arenaMobileFitDuelBars();const box=n=>n.getBoundingClientRect(),bars=box(document.getElementById('hud1v1Bars16')),view=box(document.getElementById('viewport16x9'));
    const others=[...['hudModeTitle16','hudTimer16'].map(id=>document.getElementById(id).closest('.hud-glass')),...document.querySelectorAll('#arenaMobileFloating button')].map(box).filter(b=>b.width);
    return {part:(bars.bottom-view.top)/view.height,wide:bars.width/view.width,hits:others.filter(b=>b.left<bars.right&&b.right>bars.left&&b.top<bars.bottom&&b.bottom>bars.top).length,out:bars.right>view.right||bars.left<view.left};});
   assert.ok(r.part<.24&&r.wide>.4&&r.hits===0&&!r.out,width+'x'+height+' '+JSON.stringify(r));await side.close();
  }
 });
 let savedPlayer;
 await check('Streamer editor remains accessible after touch-only Player mode and preserves Player layout',async()=>{
  savedPlayer=await page.evaluate(()=>ArenaMobileTouch.getLayouts().player);
  // v0.75: Modo espectador hides the player's Controles in Ajustes; its layout is still edited with the editor.
  await page.evaluate(()=>{ArenaMobileTouch.setTouchMode('touch');ArenaPortable.setMode('director');toggleSettingsModal(true);});
  assert.equal(await page.locator('[data-settings-tab="controls"]').isVisible(),false);
  assert.equal(await page.locator('#arenaMobileArrange').isVisible(),false);
  await page.evaluate(()=>{toggleSettingsModal(false);ArenaMobileTouch.editButtons(true);});
  for(const id of ['touchJoystick','arenaMobilePower','arenaMobileJump','arenaMobileAttack','arenaMobileGuard'])assert.equal(await page.locator('#'+id).isVisible(),true,id);
  await page.evaluate(()=>{ArenaMobileTouch.setButtonSize(60);ArenaMobileTouch.editButtons(false);});
  assert.equal(await page.locator('#arenaMobileAttack').isVisible(),false);
  const layouts=await page.evaluate(()=>ArenaMobileTouch.getLayouts());assert.deepEqual(layouts.player,savedPlayer);assert.equal(layouts.director.size,60);
 });
 await check('copy requires confirmation, cancellation preserves data and acceptance copies without aliasing',async()=>{
  page.once('dialog',d=>d.dismiss());assert.equal(await page.evaluate(()=>ArenaMobileTouch.copyLayout()),false);
  assert.deepEqual(await page.evaluate(()=>ArenaMobileTouch.getLayouts().player),savedPlayer);
  page.once('dialog',d=>d.accept());assert.equal(await page.evaluate(()=>ArenaMobileTouch.copyLayout()),true);
  const layouts=await page.evaluate(()=>{const copied=ArenaMobileTouch.getLayouts();ArenaMobileTouch.setButtonSize(66);return {copied,after:ArenaMobileTouch.getLayouts()};});
  assert.deepEqual(layouts.copied.player,layouts.copied.director);assert.equal(layouts.after.player.size,60);assert.equal(layouts.after.director.size,66);
 });
 await check('both layouts survive reload and remain editable after rotation',async()=>{
  await page.waitForFunction(()=>!arenaMobileHistoryBackPending);
  await page.evaluate(()=>ArenaPortable.setResolution(540));
  await page.reload({waitUntil:'load'});const layouts=await page.evaluate(()=>ArenaMobileTouch.getLayouts());
  const profile=await page.evaluate(()=>({profile:ArenaPortable.getProfile(),stored:JSON.parse(localStorage.getItem(ARENA_PORTABLE_KEY)),input:document.getElementById('arenaPortableResolution').value}));
  assert.equal(profile.profile.resolution,540,JSON.stringify(profile));
  assert.equal(profile.input,'540',JSON.stringify(profile));
  assert.equal(layouts.player.size,60);assert.equal(layouts.director.size,66);
  // v0.59.1: reopening always starts as a game at the title, even after Modo espectador.
  assert.equal(profile.profile.streamerTools,false,JSON.stringify(profile));assert.equal(profile.profile.mode,'player');
  assert.equal(await page.locator('#arenaGameTitle').isVisible(),true);
  await page.locator('#arenaGamePlay').tap();
  await page.locator('#arenaPortableStart').tap();
  // Back to the streamer layout, as before the reload, to edit it after rotation.
  await page.evaluate(()=>ArenaPortable.setMode('director'));await page.setViewportSize({width:844,height:390});
  await page.evaluate(()=>ArenaMobileTouch.editButtons(true));assert.equal(await page.locator('#touchJoystick').isVisible(),true);
  await page.waitForFunction(()=>{const r=document.getElementById('arenaMobilePower').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;});
  const r=await page.locator('#arenaMobilePower').boundingBox();assert.ok(r.x>=0&&r.x+r.width<=844&&r.y>=0&&r.y+r.height<=390,JSON.stringify(r));
  await context.close();
 });
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:checks.length,errors:errors.length}));
}finally{await browser.close();await rm(dir,{recursive:true,force:true});}
