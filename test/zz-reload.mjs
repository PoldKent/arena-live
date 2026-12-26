import {openTestApp} from './browser-test-env.mjs';
const app=await openTestApp(4187);const c=await app.browser.newContext({viewport:{width:1600,height:1000}}),page=await c.newPage();
let log=[];page.on('pageerror',e=>log.push('PAGEERR '+e.stack));page.on('console',m=>log.push('CON '+m.type()+' '+m.text()));page.on('requestfailed',r=>/127/.test(r.url())&&log.push('REQFAIL '+r.url()+' '+r.failure()?.errorText));page.on('crash',()=>log.push('CRASH'));
app.server.stderr.on('data',d=>log.push('SRV '+d));
await c.route(/https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)/,r=>r.abort());
const end=Date.now()+420000;let n=0,bad=0,max=0;
while(Date.now()<end&&bad<4){for(const u of [app.url,app.url+'/mobile']){n++;log=[];const t=Date.now();await page.goto(u,{waitUntil:'load'});
 try{await page.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized&&arenaMatchReady,null,{timeout:12000});max=Math.max(max,Date.now()-t);await page.evaluate(()=>{setLanguage('es');setArenaCombatRule('maxHp',500);});}
 catch{bad++;const probe=fn=>Promise.race([page.evaluate(fn).catch(e=>'ERR '+e.message),new Promise(r=>setTimeout(()=>r('HANG'),5000))]);
  console.log('STUCK',n,u,Date.now()-t,JSON.stringify(await probe(()=>({live:!!window.ArenaLive,play:!!window.ArenaPlay,ready:document.readyState,vis:document.visibilityState}))),JSON.stringify(await probe(()=>[arenaLiveInitialized,arenaMatchReady])),'raf',JSON.stringify(await probe(()=>new Promise(r=>requestAnimationFrame(()=>r('ok'))))),JSON.stringify(log).slice(0,1500));}}}
console.log(JSON.stringify({n,bad,max}));await app.close();
