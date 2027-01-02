// v1.122 · PolKent: Ajustes and Pausa in the top right corner of every screen, in the game and in the streamer's panel, complete and working.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {buildMobile} from '../tools/build-mobile.mjs';
import {classicStartScript} from './browser-test-env.mjs';
const dir=await mkdtemp(join(tmpdir(),'arena-corner-')),options={headless:true,args:['--disable-gpu']};
if(process.env.ARENA_BROWSER_EXECUTABLE)options.executablePath=process.env.ARENA_BROWSER_EXECUTABLE;
if(process.env.ARENA_BROWSER_LIBRARY_PATH)options.env={...process.env,LD_LIBRARY_PATH:process.env.ARENA_BROWSER_LIBRARY_PATH};
const browser=await chromium.launch(options),errors=[];let passed=0;
const SIZES=[[360,740,1],[390,844,1],[667,375,1],[844,390,1],[768,1024,1],[1024,768,1],[1366,768,0]];
const LANGS=['es','en','fr','de','zh','ja','pt','it'];
// Where each button is, and whether a finger on its middle and near its edges reaches it.
const see=(p,ids)=>p.evaluate(ids=>ids.map(id=>{const n=typeof id==='string'&&document.querySelector(id),r=n.getBoundingClientRect(),hit=(x,y)=>n.contains(document.elementFromPoint(r.left+r.width*x,r.top+r.height*y));
 return {id,left:r.left,right:r.right,top:r.top,bottom:r.bottom,cx:r.left+r.width/2,cy:r.top+r.height/2,free:n.checkVisibility()&&[[.5,.5],[.2,.5],[.8,.5],[.5,.2],[.5,.8]].every(([x,y])=>hit(x,y))};}),ids);
const corner=(boxes,w,name,span)=>{
 boxes.forEach((b,i)=>{assert.ok(b.free,name+' covered '+JSON.stringify(b));assert.ok(b.left>=0&&b.right<=w+.5&&b.top>=0&&b.bottom<90,name+' outside '+JSON.stringify(b));assert.ok(!i||b.left>=boxes[i-1].right-.5,name+' order '+JSON.stringify(boxes));});
 assert.ok(w-boxes[0].left<span,name+' far from the corner '+JSON.stringify(boxes[0]));
};
try{
 const build=await buildMobile(join(dir,'Arena.html'));
 const open=async(path,[width,height,touch])=>{const context=await browser.newContext({viewport:{width,height},isMobile:!!touch,hasTouch:!!touch,locale:'es',offline:true}),p=await context.newPage();p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});await p.addInitScript(classicStartScript);await p.goto(pathToFileURL(path).href,{waitUntil:'load'});await p.waitForFunction(()=>window.ArenaLive);return p;};
 const press=(p,sel,touch)=>touch?p.locator(sel).tap():p.locator(sel).click();
 const game=async size=>{
  const [w,h,touch]=size,p=await open(build.path,size);await p.waitForFunction(()=>window.ArenaMobileTouch);
  for(const [view,count] of [['1v1',2],['iso',12],['director',4]]){
   const name=w+'x'+h+' '+view;await p.evaluate(([view,count])=>{arenaGameShowTitle(false);arenaPortableStart({count,mode:view==='director'?'director':'player',classKey:'kame'});},[view,count]);await p.waitForTimeout(900);if(view!=='director')assert.equal(await p.evaluate(()=>activeMode),view);
   const ids=view==='director'?['#arenaMobileOptions','#arenaMobilePause','#arenaMobileTestsShortcut','#arenaMobileMatchShortcut','#arenaMobileMoreBtn','#arenaPortableFullscreen']:['#arenaMobileOptions','#arenaMobilePause','#arenaPortableFullscreen'];
   corner(await see(p,ids),w,name,view==='director'?270:150);
   if(view==='director'){await press(p,'#arenaMobileOptions',touch);assert.equal(await p.evaluate(()=>isSettingsOpen),true,name);await p.evaluate(()=>toggleSettingsModal(false));continue;}
   await press(p,'#arenaMobileOptions',touch);assert.deepEqual(await p.evaluate(()=>[isGamePaused,document.getElementById('arenaGameOptions').checkVisibility()]),[true,true],name+' Ajustes');
   await p.evaluate(()=>{arenaGameShowOptions(false);arenaGameLeavePause();});assert.equal(await p.evaluate(()=>isGamePaused),false,name);
   await press(p,'#arenaMobilePause',touch);assert.equal(await p.evaluate(()=>isGamePaused),true,name+' Pausa');await p.evaluate(()=>arenaGameLeavePause());
  }
  if(w===390){
   const titles=await p.evaluate(langs=>langs.map(lang=>{setLanguage(lang);arenaMobileLocalizeAll();return document.getElementById('arenaMobileOptions').title;}),LANGS);assert.equal(new Set(titles).size>=6,true,titles.join());await p.evaluate(()=>{setLanguage('es');arenaMobileLocalizeAll();});
   // Standing up, «Invertir los lados» keeps the stick away from the buttons.
   await p.evaluate(()=>{arenaPortableStart({count:2,mode:'player',classKey:'kame'});ArenaMobileTouch.setTouchMode('joystick');});await p.waitForTimeout(200);
   const keys=['#touchJoystick','#arenaMobilePower','#arenaMobileJump','#arenaMobileAttack','#arenaMobileGuard'],usual=await see(p,keys);await p.evaluate(()=>ArenaMobileTouch.setFlipped(true));await p.waitForTimeout(200);
   (await see(p,keys)).forEach((b,i)=>assert.ok(Math.abs(b.cx-(w-usual[i].cx))<3&&Math.abs(b.cy-usual[i].cy)<3,JSON.stringify([b,usual[i]])));
  }
  await p.context().close();passed++;console.log('PASS game '+w+'x'+h);
 };
 const streamer=async size=>{
  const [w,h,touch]=size,p=await open(resolve(import.meta.dirname,'../index.html'),size),name='streamer '+w+'x'+h;await p.evaluate(()=>setLanguage('es'));await p.waitForTimeout(500);
  const rail=touch&&h<500,ids=rail?['[data-phone=pause]','[data-phone=settings]']:['#arenaDualPauseBtn','#arenaDualSettingsBtn'],boxes=await see(p,ids);
  if(rail){assert.ok(boxes.every(b=>b.free&&b.left>w*.75)&&boxes[0].top<12&&boxes[1].top<h/3,JSON.stringify(boxes));}else corner(boxes,w,name,w<768?100:w*.45);
  await press(p,ids[0],touch);assert.equal(await p.evaluate(()=>isGamePaused),true,name);await press(p,ids[0],touch);assert.equal(await p.evaluate(()=>isGamePaused),false,name);
  await press(p,ids[1],touch);assert.equal(await p.evaluate(()=>isSettingsOpen),true,name);
  const cut=await p.evaluate(()=>[...document.querySelectorAll('[id^=ruleBtn-],[id^=paceBtn-]')].filter(n=>n.checkVisibility()&&n.scrollWidth>n.clientWidth+1).map(n=>n.id));assert.deepEqual(cut,[],name);await p.evaluate(()=>toggleSettingsModal(false));
  if(w<768&&!rail)for(const lang of LANGS){await p.evaluate(lang=>setLanguage(lang),lang);await p.waitForTimeout(120);
   const bar=await p.evaluate(()=>[...document.querySelectorAll('#arenaHeaderActions>*')].filter(n=>n.checkVisibility()&&getComputedStyle(n).position!=='fixed'&&n.offsetWidth>2).map(n=>n.getBoundingClientRect()).map(r=>[r.left,r.right]));assert.ok(bar.length>=7&&bar.every(([l,r],i)=>l>=0&&r<=w+.5&&(!i||l>=bar[i-1][1]-.5)),name+lang+JSON.stringify(bar));}
  await p.context().close();passed++;console.log('PASS '+name);
 };
 const jobs=SIZES.flatMap(size=>[()=>game(size),()=>streamer(size)]);
 await Promise.all([0,1].map(async()=>{while(jobs.length)await jobs.shift()();}));
 assert.deepEqual(errors,[]);console.log(passed+' corner checks passed');
}finally{await browser.close();await rm(dir,{recursive:true,force:true});}
