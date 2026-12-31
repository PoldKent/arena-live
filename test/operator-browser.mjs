// Browser regressions for the unified main release. Never connects to a real TikTok LIVE.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { classicStartScript, useClassicStart ,fullLobbyScript} from './browser-test-env.mjs';
const release=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')).version;
const visibleVersion=release.split('.').slice(0,2).join('.');
const root=fileURLToPath(new URL('../',import.meta.url));
const port=process.env.ARENA_TEST_PORT || '4175';
const server=spawn(process.execPath,['bridge/server.mjs'],{cwd:root,env:{...process.env,PORT:port}});
let browser;
try {
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error('Local test server did not start')),10000);
  server.stdout.on('data',d=>{if(String(d).includes('Arena Live:')){clearTimeout(timer);resolve();}});
  server.on('exit',code=>{clearTimeout(timer);reject(new Error('Test server exited '+code));});
  server.on('error',error=>{clearTimeout(timer);reject(error);});
 });
 const options={headless:true,args:['--disable-gpu']};
 if(process.env.ARENA_BROWSER_EXECUTABLE)options.executablePath=process.env.ARENA_BROWSER_EXECUTABLE;
 if(process.env.ARENA_BROWSER_LIBRARY_PATH)options.env={...process.env,LD_LIBRARY_PATH:process.env.ARENA_BROWSER_LIBRARY_PATH};
 browser=await chromium.launch(options);
 // Optional locally compiled Tailwind is useful when a test environment cannot reach the CDN.
 const css=process.env.ARENA_TEST_CSS ? await readFile(process.env.ARENA_TEST_CSS,'utf8') : null;
const checks=[];
const errors=[];
const page=await browser.newPage({viewport:{width:1720,height:720},screen:{width:1720,height:720},deviceScaleFactor:1});
page.setDefaultTimeout(15000);
await page.addInitScript(classicStartScript);
await page.addInitScript(()=>{
 window.primeArenaSkill=(fighter,command,...args)=>{if(!arenaClassPowersAllowed())return queueFighterSkillWindup(fighter,command,...args);const paused=isGamePaused;isGamePaused=false;fighter.energy=100;fighter.aiSpecialCooldown=0;try{return queueFighterSkillWindup(fighter,command,...args);}finally{isGamePaused=paused;}};
 const NativeSocket=window.WebSocket;
 window.WebSocket=class extends NativeSocket {constructor(...args){super(...args);window.arenaTestSocket=this;}};
});
page.on('pageerror',e=>{errors.push(e.stack);console.error('PAGE ERROR',e.stack);});
if(css)await page.route(/https:\/\/cdn\.tailwindcss\.com/,route=>route.fulfill({contentType:'text/javascript',body:'const qaStyle=document.createElement("style");qaStyle.textContent='+JSON.stringify(css)+';document.head.appendChild(qaStyle);'}));
if(css)await page.route(/https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)/,route=>route.abort());
const failedChecks=[];
// ARENA_TEST_CONTINUE=1 reports every failing check in one run instead of stopping at the first.
async function check(name,fn){try{await fn();checks.push(name);console.log('PASS',name);}catch(error){if(!process.env.ARENA_TEST_CONTINUE)throw error;failedChecks.push(name);console.log('FAIL',name,'::',String(error.message).replace(/\s+/g,' ').slice(0,400));}}
const state=()=>page.evaluate(()=>ArenaLive.getState());
const rects=()=>page.evaluate(()=>Object.fromEntries(['viewport16x9','viewport9x16'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return[id,[r.x,r.y,r.width,r.height]];})));
await page.addInitScript(fullLobbyScript);
await page.goto(`http://127.0.0.1:${port}/`,{waitUntil:'load'});
await page.waitForFunction(()=>window.ArenaLive && arenaLiveInitialized);
await useClassicStart(page);
await page.evaluate(()=>{countdownsEnabled=false;});
const shot=async name=>{if(process.env.ARENA_TEST_SCREENSHOTS){await mkdir(process.env.ARENA_TEST_SCREENSHOTS,{recursive:true});await page.screenshot({path:join(process.env.ARENA_TEST_SCREENSHOTS,name+'.png'),timeout:15000});}};
await check('Both broadcast views include permanent seven-class instructions and fresh lobby prompts',async()=>{
 const instructions=await page.evaluate(()=>['16','9'].map(suffix=>({
  lobby:!!document.getElementById('lobbyOverlay'+suffix),
  guide:document.getElementById('arenaAudienceGuide'+suffix)?.textContent||'',
  codes:[...(document.getElementById('arenaAudienceGuide'+suffix)?.querySelectorAll('.arena-guide-commands code')||[])].map(n=>n.textContent.trim()),
  visible:getComputedStyle(document.getElementById('arenaAudienceGuide'+suffix)).display!=='none'
 })));
 for(const item of instructions){assert.equal(item.lobby,true);assert.equal(item.visible,true);assert.match(item.guide,/DALE TAP TAP PARA UNIRTE/i);assert.doesNotMatch(item.guide,/!jugar/);assert.deepEqual(item.codes,['G','S','T','Z','E','B','C','P']);}
});

// Opens a rail panel without folding it when it is already the active one.
async function rail(name){const b=page.locator(`#arenaRail [data-cabin="${name}"]`);if(await b.isVisible())await b.click();}
const deck=id=>`#arenaControlDeck [data-control="${id}"]`;
async function unfold(id){await page.evaluate(id=>revealArenaWorkspacePanel(id),id);await page.waitForFunction(id=>{const n=document.getElementById(id);return n.open&&!n.hidden;},id);}
async function settingsSection(index){const section=page.locator('.arena-settings-section').nth(index);await page.evaluate(index=>{const s=document.querySelectorAll('.arena-settings-section')[index];selectArenaSettingsTab(s.dataset.settingsCategory,false);},index);if(!await section.evaluate(n=>n.open))await section.locator('> summary').click({noWaitAfter:true});}
// v1.105: what is not basic waits in a closed group of Avanzados.
async function openAdvanced(group){await page.evaluate(group=>{selectArenaSettingsTab('advanced',false);document.querySelector(`[data-advanced="${group}"]`).open=true;},group);}
async function streamClick(id){await page.mouse.move(600,20);await page.locator('#'+id).click({noWaitAfter:true});}
await check('UI styles are served locally without a browser Tailwind compiler',async()=>{
 const response=await page.request.get(`http://127.0.0.1:${port}/styles/arena-ui.css?v=0.14`);
 assert.equal(response.status(),200);assert.match(response.headers()['content-type'],/^text\/css/);
 assert.ok((await response.body()).length>10000);
 assert.equal(await page.locator('script[src*="tailwindcss"]').count(),0);
});
await check(`v${visibleVersion} opens the Cabina: rail, chat panel and both previews`,async()=>{
 assert.equal(await page.evaluate(()=>ArenaLive.version),release);
 assert.equal(await page.title(),`Arena Live v${visibleVersion} · TikTok`);
 assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('arena-cabin')),true);
 assert.deepEqual(await page.locator('#arenaRail [data-cabin]').evaluateAll(ns=>ns.map(n=>n.dataset.cabin)),['chat']);
 assert.equal(await page.locator('#arenaRail').isHidden(),true,'one chat needs no tabs');
 const panels=await page.locator('.arena-work-panel').evaluateAll(ns=>ns.map(n=>({id:n.id,hidden:n.hidden,parent:n.parentElement.id})));
 assert.ok(panels.every(n=>n.parent==='arenaDockLeft'),JSON.stringify(panels));
 assert.deepEqual(panels.filter(n=>!n.hidden).map(n=>n.id),['arenaPanelChat'],'one panel at a time');
 assert.equal(await page.evaluate(()=>monitorFocus),'dual');
 for(const id of ['viewport16x9','viewport9x16'])assert.equal(await page.locator('#'+id).isVisible(),true);
 for(const id of ['arenaCabinTopFight','btnStreamerJoin','arenaDesktopProtaBtn','arenaDualPauseBtn','btnQuickSound'])assert.equal(await page.locator('#arenaHeaderActions #'+id).isVisible(),false,id+' is in the control panel');
 for(const id of ['arenaViewBar','arenaDualSettingsBtn','arenaCabinWindowBtn','arenaDualTikTokConnectBtn','btnFullscreenDual'])assert.equal(await page.locator('#arenaHeaderActions #'+id).isVisible(),true,id);
 for(const id of ['arenaViewMenuBtn','arenaFullscreenMenuBtn','arenaDualTestsToggle','arenaDualChatToggleBtn','arenaDesktopMatchBtn'])assert.equal(await page.locator('#'+id).isVisible(),false,id);
 for(const id of ['arenaDualLobbyBtn','arenaDualRematchBtn'])assert.equal(await page.locator('#arenaHeaderActions #'+id).count(),1);
 assert.equal(await page.locator('#arenaMobileMoreBtn').isVisible(),false);
 assert.ok(await page.locator('#arenaHeaderActions svg.ai').count()>=6,'toolbar uses line icons');
 const joins=await page.evaluate(()=>{fullLobby();return fighters.map(f=>({id:f.id,count:[...document.querySelectorAll('#chatFeed>[data-chat-event="join"]')].filter(n=>n.dataset.fighterId===String(f.id)&&n.dataset.command==='!jugar').length}));});
 assert.ok(joins.length>0&&joins.every(f=>f.count===1),'initial automatic participants have one visible !jugar each');
 await shot('preparation');
});
await check('Ronda card and top bar start, restart and reopen rounds with the original actions',async()=>{
 assert.deepEqual(await page.locator('#arenaControlDeck .acp-card').evaluateAll(ns=>ns.map(n=>n.dataset.card)),['fight','players','gifts','bots']);
 assert.equal(await page.locator('#arenaPanelChat').isVisible(),true,'the chat stays beside the panel');
 assert.equal(await page.locator(deck('fight')).isEnabled(),true);assert.equal(await page.locator(deck('rematch')).isDisabled(),true);
 await page.locator(deck('rule-timed')).click();assert.equal(await page.evaluate(()=>rejoinRuleMode),'timed');
 await page.locator(deck('rule-free')).click();assert.equal(await page.evaluate(()=>rejoinRuleMode),'free');
 assert.equal(await page.locator(deck('rule-free')).getAttribute('aria-pressed'),'true');
 await rail('chat');
 assert.equal(await page.locator('#arenaPanelChat').isVisible(),true);
});
await check('Player test actions stay open in preparation and still create participants',async()=>{
 await unfold('arenaPanelPlayers');const before=(await state()).activeFighters;
 await page.locator('#arenaPanelPlayers button[onclick="triggerQuickJoin()"]').click();
 assert.equal((await state()).activeFighters,before+1);assert.equal(await page.locator('#arenaPanelPlayers').evaluate(n=>n.open),true);
});
await check('Scenario selector waits for Load; the 128-player roster and smaller scenarios work',async()=>{
 await unfold('arenaPanelScenarios');const before=(await state()).fighterBodies;
 await page.locator('#arenaScenarioSelect').selectOption('128');assert.equal((await state()).fighterBodies,before);
 await page.locator('#arenaLoadScenario').click();assert.equal((await state()).fighterBodies,128);assert.equal(new Set(await page.evaluate(()=>ArenaLive.getFighters().map(f=>f.name))).size,128);
 await page.locator('#arenaScenarioSelect').selectOption('4');await page.locator('#arenaLoadScenario').click();assert.equal((await state()).activeFighters,4);
});
await check('The unified player/powers panel has one selector with live name, class, health and energy',async()=>{
 await unfold('arenaPanelPowers');const fighter=(await page.evaluate(()=>ArenaLive.getFighters()))[0];
 await page.locator('#targetFighterSelect').selectOption(String(fighter.id));
 assert.equal(await page.locator('#arenaPowerTargetName').innerText(),fighter.name);assert.ok((await page.locator('#arenaPowerTargetClass').innerText()).length>1);assert.match(await page.locator('#arenaPowerTargetState').innerText(),/HP/);
 await unfold('arenaPanelSocial');const before=await page.locator('#chatFeed>div').count();await page.locator('#arenaPanelSocial button[onclick="triggerSocialEvent(\'follow\')"]').click();assert.ok(await page.locator('#chatFeed>div').count()>=before);
 assert.equal(await page.locator('#arenaPanelSocial').evaluate(n=>n.open),true);
});
await check('Class selection and direct Prota entry reuse the original player flow',async()=>{
 await page.locator(deck('host-class')).selectOption('ninja');assert.equal(await page.locator('#protagonistClassSelect').inputValue(),'ninja');assert.equal(await page.locator('#arenaDesktopQuickPanel').isHidden(),true);assert.equal(await page.locator('#arenaOperatorPopover').isHidden(),true);
 await page.locator(deck('host')).click();assert.equal(await page.evaluate(()=>ArenaLive.getFighters().find(f=>f.isStreamer)?.classKey),'ninja');
});
await check('TikTok button delegates connect/disconnect to the bridge, with no real LIVE connection',async()=>{
 const requests=[];
 await page.route('**/api/connect',r=>{requests.push('connect');return r.fulfill({json:{status:'connecting'}});});await page.route('**/api/disconnect',r=>{requests.push('disconnect');return r.fulfill({json:{status:'disconnected'}});});
 const pending=page.waitForResponse('**/api/connect');await page.locator('#arenaDualTikTokConnectBtn').click();await pending;
 await page.evaluate(()=>window.arenaTestSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({type:'status',phase:'connected',account:'@polkent.live',isController:true})})));
 const pendingDisconnect=page.waitForResponse('**/api/disconnect');await page.locator('#arenaDualTikTokConnectBtn').click();await pendingDisconnect;assert.deepEqual(requests,['connect','disconnect']);
});
await check('One chat holds the test viewer and everything from TikTok; the TikTok LIVE panel keeps the received history',async()=>{
 await unfold('arenaPanelChat');
 await page.locator('#chatMessageInput').fill('hola desde pruebas v0.5');await page.locator('#chatForm button[type=submit]').click();assert.equal(await page.locator('#arenaChatLocalPanel').isVisible(),true);
 await page.evaluate(()=>{for(let i=0;i<510;i++)window.arenaTestSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({type:'chat',platformKey:'tiktok',username:'qa_chat',message:i%25===0?'!jugar':'mensaje '+i})}));});
 assert.ok(await page.locator('#chatFeed').getByText('mensaje 509').count()>0,'a message over the spam limit is still in the only chat');
 await page.locator(deck('more')).click();await page.locator('#arenaTestCenterNav [data-workspace-reveal="arenaPanelBridge"]').click();assert.ok(await page.locator('.arena-tiktok-chat-line.is-command').count()>0);
 await page.locator('#arenaTikTokChatFeed').evaluate(n=>n.scrollTop=0);
 await page.evaluate(()=>window.arenaTestSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({type:'chat',platformKey:'tiktok',username:'qa_chat',message:'mensaje más reciente'})})));
 await page.waitForFunction(()=>{const n=document.getElementById('arenaTikTokChatFeed');return n.scrollHeight-n.scrollTop-n.clientHeight<3;});
 assert.equal(await page.locator('#arenaTikTokChatFeed').evaluate(n=>n.scrollHeight-n.scrollTop-n.clientHeight<3),true);
 await page.locator('#arenaTikTokChatOlder').click();assert.equal(await page.locator('#arenaTikTokChatLatest').isDisabled(),false);
 await page.evaluate(()=>window.arenaTestSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({type:'chat',platformKey:'tiktok',username:'qa_chat',message:'volver al directo'})})));
 assert.equal(await page.locator('#arenaTikTokChatLatest').isDisabled(),true);
 await rail('chat');assert.ok(await page.locator('#chatFeed>[data-chat-kind="command"]').count()>0);
 await page.locator('#chatFeed').evaluate(n=>n.scrollTop=0);await page.locator('#chatMessageInput').fill('último mensaje');await page.locator('#chatForm button[type=submit]').click();
 await page.waitForFunction(()=>{const n=document.getElementById('chatFeed');return n.scrollHeight-n.scrollTop-n.clientHeight<3;});
 assert.equal(await page.locator('#chatFeed').evaluate(n=>n.scrollHeight-n.scrollTop-n.clientHeight<3),true);
});
await check('Preparation settings apply multiple changes without closing and resume on explicit close',async()=>{
 await page.locator('#arenaDualSettingsBtn').click();assert.equal((await state()).paused,false);
 await page.locator('#ruleBtn-3_lives').click();await page.locator('#playerLivesSelect').selectOption('3');assert.equal((await state()).settingsOpen,true);assert.equal((await state()).paused,false);
 await openAdvanced('broadcast');await page.locator('#hudOpacityRange').evaluate(n=>{n.value='60';n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}));});
 assert.equal(await page.locator('#hudOpacityValue').innerText(),'60 %');assert.equal((await state()).settingsOpen,true);assert.match(await page.locator('#hudOpacityRange').getAttribute('title'),/textos y barras/);
 await shot('settings');await page.keyboard.press('Escape');assert.equal((await state()).paused,false);
});
await check('Closing settings preserves an earlier manual pause',async()=>{
 await page.locator(deck('pause')).click();assert.equal((await state()).paused,true);await page.locator('#arenaDualSettingsBtn').click();await page.keyboard.press('Escape');assert.equal((await state()).paused,true);await page.locator(deck('pause')).click();assert.equal((await state()).paused,false);
 const before=await page.evaluate(()=>soundEnabled);await page.locator(deck('sound')).click();assert.equal(await page.evaluate(()=>soundEnabled),!before);
});
await check('«More options» still opens every test panel',async()=>{
 await page.locator(deck('more')).click();
 assert.equal(await page.locator('#arenaTestCenter').isVisible(),true);
 for(const id of ['arenaPanelPowers','arenaPanelSocial','arenaPanelPlayers','arenaPanelScenarios','arenaPanelSimulation']){
  await page.locator(`#arenaTestCenterNav [data-workspace-reveal="${id}"]`).click();
  const shown=await page.locator('.arena-work-panel').evaluateAll(ns=>ns.filter(n=>!n.hidden).map(n=>n.id));
  assert.deepEqual(shown,[id]);assert.equal(await page.locator('#'+id).evaluate(n=>n.open),true);
 }
 await page.locator('#arenaTestCenterNav [data-workspace-reveal="arenaPanelBridge"]').click();
 assert.deepEqual(await page.locator('.arena-work-panel').evaluateAll(ns=>ns.filter(n=>!n.hidden).map(n=>n.id)),['arenaPanelBridge']);
});
await check('Preparation opens on the chat with the panel, and restores the preview choice on reload',async()=>{
 await page.locator(deck('more')).click();
 await page.locator('#arenaTestCenterNav [data-workspace-reveal="arenaPanelPlayers"]').click();
 await page.locator('#arenaViewBar [data-cabin-view="9:16"]').click();assert.equal(await page.evaluate(()=>monitorFocus),'9:16');
 await page.waitForTimeout(200);await page.reload({waitUntil:'load'});await page.waitForFunction(()=>arenaLiveInitialized);await page.evaluate(()=>{countdownsEnabled=false;});
 assert.deepEqual(await page.locator('.arena-work-panel').evaluateAll(ns=>ns.filter(n=>!n.hidden).map(n=>n.id)),['arenaPanelChat']);
 assert.equal(await page.locator('#arenaControlDeck').isVisible(),true);
 assert.equal(await page.evaluate(()=>monitorFocus),'9:16');
 await page.locator('#arenaViewBar [data-cabin-view="dual"]').click();
 await rail('chat');
});
await check('Dual preview fits both complete streams beside the panel at 1404x1056',async()=>{
 await page.setViewportSize({width:1404,height:1056});
 await page.evaluate(()=>setMonitorFocus('dual'));
 await page.waitForTimeout(160);
 const frame=await page.evaluate(()=>{
  const r=id=>document.getElementById(id).getBoundingClientRect();
  const stage=r('broadcastStageSection'),horizontal=r('viewport16x9'),vertical=r('viewport9x16');
  const chat=r('arenaDockLeft'),tools={left:window.innerWidth};
  return {stage:{left:stage.left,right:stage.right,top:stage.top,bottom:stage.bottom},
   horizontal:{left:horizontal.left,right:horizontal.right,top:horizontal.top,bottom:horizontal.bottom,width:horizontal.width,height:horizontal.height},
   vertical:{left:vertical.left,right:vertical.right,top:vertical.top,bottom:vertical.bottom,width:vertical.width,height:vertical.height},
   chatRight:chat.right,toolsLeft:tools.left,stacked:document.getElementById('dualMonitorsGrid').classList.contains('mobile-dual-stacked')};
 });
 const f=frame,h=f.horizontal,v=f.vertical,s=f.stage;
 assert.equal(f.stacked,false,JSON.stringify(f)); // the panel is below, so the two views stand side by side
 for(const stream of [h,v]){
  assert.ok(stream.left>=s.left-2 && stream.right<=s.right+2,JSON.stringify(f));
  assert.ok(stream.top>=s.top-2 && stream.bottom<=s.bottom+2,JSON.stringify(f));
 }
 assert.ok(s.left>=f.chatRight-2 && s.right<=f.toolsLeft+2,JSON.stringify(f));
 assert.ok(h.right<=v.left+2,JSON.stringify(f));
 assert.ok(Math.abs(h.width/h.height-16/9)<.02,JSON.stringify(f));
 assert.ok(Math.abs(v.width/v.height-9/16)<.02,JSON.stringify(f));
 await shot('dual-tall-center-with-panels');
 await page.setViewportSize({width:1720,height:720});
 await page.evaluate(()=>setMonitorFocus('dual'));
});
await check('OBS calibration keeps the established key and applies exact saved values',async()=>{
 await page.locator('#arenaDualSettingsBtn').click();await settingsSection(2);
 await page.locator('#arenaObsVerticalOffset').evaluate(n=>{n.value='8';n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}));});
 assert.equal((await state()).settingsOpen,true);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('arenaLiveObsCalibrationV01')).offset),8);
 await page.locator('#btnViewDual').click();assert.equal(await page.evaluate(()=>monitorFocus),'dual');assert.equal((await state()).paused,false);await page.keyboard.press('Escape');assert.equal((await state()).settingsOpen,false);await page.locator('#btnFullscreenDual').click();await page.waitForFunction(()=>document.fullscreenElement?.id==='broadcastStageSection');
});
await check('Stream uses its own reserved left column and contains both correctly proportioned canvases',async()=>{
 await page.waitForTimeout(150);assert.equal(await page.locator('#arenaStreamToolbarMount #arenaHeaderActions').count(),1);assert.equal(await page.locator('#arenaStreamPanelHost').isVisible(),true,'Modo OBS opens with the chat');assert.equal(await page.locator('#arenaPanelChat').isVisible(),true);
 const r=await rects();assert.ok(r.viewport16x9[0]>=260);assert.ok(r.viewport9x16[0]>r.viewport16x9[0]+r.viewport16x9[2]);assert.ok(r.viewport9x16[0]+r.viewport9x16[2]<=1720);
 assert.ok(Math.abs(r.viewport16x9[2]/r.viewport16x9[3]-16/9)<.01);assert.ok(Math.abs(r.viewport9x16[2]/r.viewport9x16[3]-9/16)<.01);
 const carrier=await page.evaluate(()=>{
  const outer=document.getElementById('card-9x16');
  const inner=document.getElementById('viewport9x16');
  const a=outer.getBoundingClientRect(),b=inner.getBoundingClientRect();
  return {enabled:outer.classList.contains('arena-stream-921'),
   ratio:a.width/a.height,innerRatio:b.width/b.height,
   centered:Math.abs((a.top+a.bottom)/2-(b.top+b.bottom)/2)<2,
   left:b.left-a.left,right:a.right-b.right,top:b.top-a.top,bottom:a.bottom-b.bottom,
   instructions:document.getElementById('arenaAudienceGuide9').textContent};
 });
 assert.equal(carrier.enabled,true);assert.ok(Math.abs(carrier.ratio-9/21)<.015,JSON.stringify(carrier));
 assert.ok(Math.abs(carrier.innerRatio-9/16)<.015,JSON.stringify(carrier));
 assert.equal(carrier.centered,true);
 assert.ok(Math.abs(carrier.top-carrier.bottom)<4,JSON.stringify(carrier));
 assert.ok(carrier.top>10&&carrier.bottom>10);
 assert.ok(carrier.instructions.includes('TAP TAP')&&carrier.instructions.includes('Tu poder'));
});
await check('Vertical selector fits 9:21 / 9:20 / 9:19.5 / 9:16 without stretch and pink slider centers precisely',async()=>{
 const select=page.locator('#arenaObsVerticalFormat');
 assert.equal(await select.locator('option').count(),4);
 await page.evaluate(()=>centerArenaObsVertical());
 for(const height of ['21','20','19.5','16']){
  await select.evaluate((element,value)=>{
   element.value=value;
   element.dispatchEvent(new Event('change',{bubbles:true}));
  },height);
  const snapshot=await page.evaluate(()=>{
   const a=document.getElementById('card-9x16').getBoundingClientRect();
   const b=document.getElementById('viewport9x16').getBoundingClientRect();
   const r=document.getElementById('arenaDualUltrawideVerticalStage').getBoundingClientRect();
   return {outer:a.width/a.height,inner:b.width/b.height,
    centeredY:Math.abs((a.top+a.bottom-b.top-b.bottom)/2),
    centeredX:Math.abs((a.left+a.right-r.left-r.right)/2),
    marginTop:b.top-a.top,marginBottom:a.bottom-b.bottom,
    saved:JSON.parse(localStorage.getItem('arenaLiveObsCalibrationV01')),
    labels:document.getElementById('arenaObsGeometrySummary').textContent};
  });
  assert.ok(Math.abs(snapshot.outer-9/Number(height))<.015,JSON.stringify(snapshot));
  assert.ok(Math.abs(snapshot.inner-9/16)<.015,JSON.stringify(snapshot));
  assert.ok(snapshot.centeredX<2 && snapshot.centeredY<2,JSON.stringify(snapshot));
  assert.ok(Math.abs(snapshot.marginTop-snapshot.marginBottom)<4,JSON.stringify(snapshot));
  assert.equal(snapshot.saved.format,height);
  assert.ok(snapshot.labels.includes('9:'+height));
 }
 const baseline=await page.locator('#card-9x16').evaluate(n=>n.getBoundingClientRect().x);
 await page.locator('#arenaObsVerticalOffset').evaluate(n=>{
  n.value='-19';n.dispatchEvent(new Event('input',{bubbles:true}));
 });
 const left=await page.locator('#card-9x16').evaluate(n=>n.getBoundingClientRect().x);
 assert.ok(Math.abs(left-baseline+19)<2,{baseline,left});
 await page.locator('#arenaObsVerticalOffsetExact').evaluate(n=>{
  n.value='27';n.dispatchEvent(new Event('change',{bubbles:true}));
 });
 const right=await page.locator('#card-9x16').evaluate(n=>n.getBoundingClientRect().x);
 assert.ok(Math.abs(right-baseline-27)<2,{baseline,right});
 await page.locator('#arenaObsCenterVertical').evaluate(n=>n.click());
 assert.equal(await page.locator('#arenaObsVerticalOffset').inputValue(),'0');
 assert.equal(await page.locator('#arenaObsVerticalOffsetExact').inputValue(),'0');
 await page.evaluate(()=>{setArenaObsCalibration('format','21');setArenaObsCalibration('offset',8);});
});
await check('Stream keeps the selected panel through actions and outside clicks, replaces it with another menu, and closes with ×',async()=>{
 const before=await rects();await streamClick('arenaDualTestsToggle');assert.deepEqual(await rects(),before);
 const left=await page.locator('#arenaStreamLeftColumn').boundingBox();assert.ok(left.x+left.width<=before.viewport16x9[0]);
 await page.locator('#arenaStreamControl [data-control="social-follow"]').click();assert.equal(await page.locator('#arenaStreamPanelHost').isVisible(),true);
 await page.mouse.click(before.viewport16x9[0]+100,before.viewport16x9[1]+100);assert.equal(await page.locator('#arenaStreamPanelHost').isVisible(),true);
 await streamClick('arenaDualTestsToggle');assert.equal(await page.locator('#arenaStreamPanelHost').isVisible(),true);assert.deepEqual(await rects(),before);
 await streamClick('arenaDualChatToggleBtn');assert.equal(await page.locator('#arenaStreamControl').isHidden(),true);await page.locator('#chatMessageInput').fill('mensaje en stream');await page.locator('#chatForm button[type=submit]').click();assert.equal(await page.locator('#arenaPanelChat').isVisible(),true);
 await page.locator('#arenaStreamClose').click();assert.equal(await page.locator('#arenaStreamPanelHost').isHidden(),true);assert.deepEqual(await rects(),before);
});
await check('Stream settings remain open while changing values, expose ×, and resume when deliberately closed',async()=>{
 const before=await rects();await streamClick('arenaDualSettingsBtn');assert.equal((await state()).paused,false);await settingsSection(2);assert.deepEqual(await rects(),before);
 const modal=await page.locator('#settingsPauseModal').boundingBox();assert.ok(modal.x+modal.width<=before.viewport16x9[0]);assert.equal(await page.locator('#arenaStreamClose').isVisible(),true);
 await page.locator('#hudOpacityRange').evaluate(n=>{n.value='70';n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}));});assert.equal((await state()).settingsOpen,true);assert.equal((await state()).paused,false);
 await streamClick('arenaDualSettingsBtn');assert.equal((await state()).settingsOpen,true);await page.locator('#arenaStreamClose').click();assert.equal((await state()).settingsOpen,false);assert.equal((await state()).paused,false);
 await streamClick('arenaDualSettingsBtn');await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.fullscreenElement?.id),'broadcastStageSection');
});
await check('Stream remembers an independent column width and hides the toolbar without layout movement',async()=>{
 const resizer=await page.locator('#arenaStreamResizer').boundingBox();await page.mouse.move(resizer.x+4,resizer.y+100);await page.mouse.down();await page.mouse.move(resizer.x+64,resizer.y+100,{steps:10});await page.mouse.up();await page.waitForTimeout(250);
 assert.equal(await page.evaluate(()=>arenaWorkspace.layouts.stream.leftWidth),320);assert.notEqual(await page.evaluate(()=>arenaWorkspace.layouts.preparation.leftWidth),320,'Stream width is independent');
 const before=await rects();await page.evaluate(()=>document.activeElement?.blur());await page.mouse.move(900,400);await page.waitForTimeout(180);assert.equal(await page.locator('#arenaStreamToolbarMount').evaluate(n=>getComputedStyle(n).opacity),'0');assert.deepEqual(await rects(),before);
 await page.mouse.move(600,20);await page.waitForTimeout(150);await page.waitForFunction(()=>Number(getComputedStyle(document.getElementById('arenaStreamToolbarMount')).opacity)>.99);assert.ok(await page.locator('#arenaStreamToolbarMount').evaluate(n=>Number(getComputedStyle(n).opacity)>.99));await shot('stream');
});
await check('3440×1440 keeps portrait at the right and both capture rectangles stable',async()=>{
 await streamClick('btnFullscreenDual');await page.waitForFunction(()=>!document.fullscreenElement);await page.setViewportSize({width:3440,height:1440});await page.locator('#btnFullscreenDual').click();await page.waitForFunction(()=>document.fullscreenElement?.id==='broadcastStageSection');await page.waitForTimeout(200);
 assert.equal(await page.evaluate(()=>arenaWorkspace.layouts.stream.leftWidth),320);const before=await rects();assert.ok(before.viewport9x16[0]+before.viewport9x16[2]<=3440);
 await streamClick('arenaDualTestsToggle');assert.deepEqual(await rects(),before);await shot('stream-tools-ultrawide');await page.keyboard.press('Escape');await streamClick('arenaDualChatToggleBtn');assert.deepEqual(await rects(),before);await page.keyboard.press('Escape');
 const participants=await page.evaluate(()=>ArenaLive.getFighters().map(f=>f.id));await streamClick('btnFullscreenDual');await page.waitForFunction(()=>!document.fullscreenElement);assert.deepEqual(await page.evaluate(()=>ArenaLive.getFighters().map(f=>f.id)),participants);assert.equal(await page.evaluate(()=>arenaObsCalibration.offset),8);assert.notEqual(await page.evaluate(()=>arenaWorkspace.layouts.preparation.leftWidth),320,'Stream width is independent');
});
await check('Individual fullscreen retains visible settings and Escape resumes without exiting capture',async()=>{
 await page.locator('#arenaViewBar [data-cabin-full="16"]').click();await page.waitForFunction(()=>document.fullscreenElement?.id==='card-16x9');await page.keyboard.press('p');assert.equal(await page.locator('#settingsPauseModal').isVisible(),true);await page.keyboard.press('Escape');assert.equal((await state()).paused,false);assert.equal(await page.evaluate(()=>document.fullscreenElement?.id),'card-16x9');await page.locator('#btnExitFullscreen16').click();await page.waitForFunction(()=>!document.fullscreenElement);
});
await check('Eight languages remain selectable and new workspace labels follow the chosen language',async()=>{
 await page.locator('#arenaDualSettingsBtn').click();await settingsSection(3);assert.equal(await page.locator('#languageSelect option').count(),8);await page.locator('#languageSelect').selectOption('en');assert.equal((await state()).settingsOpen,true);assert.match(await page.locator('#arenaDualSettingsBtn').innerText(),/Settings/);assert.match(await page.locator('#arenaPanelScenarios .arena-panel-title').innerText(),/Arenas/);assert.match(await page.locator('#arenaCombatRulesCard [data-combat-rule-copy="title"]').innerText(),/Rules/);
 await page.locator('#languageSelect').selectOption('es');await page.keyboard.press('Escape');
});
const openRuleSettings=async(id='arenaMaxPlayers')=>{
 if(!(await state()).settingsOpen)await page.locator('#arenaDualSettingsBtn').click();
 await page.evaluate(id=>{const section=document.getElementById(id).closest('.arena-settings-section');selectArenaSettingsTab(section.dataset.settingsCategory,false);section.open=true;document.querySelectorAll('.arena-advanced-group').forEach(group=>{group.open=true;});},id);
};
const ruleRange=async(key,value)=>page.locator(`[data-combat-rule="${key}"]`).evaluate((n,value)=>{n.value=String(value);n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}));},value);
const capacityUI=async value=>{await openRuleSettings();await page.locator('#arenaMaxPlayers').fill(String(value));await page.locator('#arenaMaxPlayers').press('Tab');};
await check('Capacity blocks real new viewers, reserves a bot slot for Prota and preserves legal re-entry',async()=>{
 await openRuleSettings();await capacityUI(4);
 await page.evaluate(()=>{setRejoinRuleMode('free');applyPlayerCountPreset(4);});
 const before=await page.evaluate(()=>ArenaLive.getFighters().map(f=>f.id));
 const result=await page.evaluate(()=>{
  for(let i=0;i<6;i++)ArenaLive.sendChat({username:'capacity_'+i,message:'!jugar'});
  addOrBoostFighter('raw_capacity','twitch');joinAsStreamer();
  const f=fighters[0];f.eliminated=true;const joins=f.joinsUsed;
  addOrBoostFighter(f.name,f.platformKey,false);
  return {ids:fighters.map(f=>f.id),prota:fighters.some(f=>f.isStreamer),rejoined:!f.eliminated&&f.joinsUsed===joins+1,state:ArenaLive.getState()};
 });
 assert.equal(result.ids.length,4);assert.equal(result.prota,true);assert.equal(result.rejoined,true);assert.equal(result.state.maxFighters,4);assert.equal(result.state.hardMaxFighters,128);assert.equal(await page.locator('#btnStreamerJoin').isDisabled(),true);
 assert.equal((await state()).settingsOpen,true);
});
await check('Scenario loading and delayed batch joins obey the selected capacity',async()=>{
 await page.keyboard.press('Escape');await unfold('arenaPanelScenarios');await page.locator('#arenaScenarioSelect').selectOption('128');await page.locator('#arenaLoadScenario').click();assert.equal((await state()).fighterBodies,4);
 await page.evaluate(()=>triggerBatchJoin(4));await page.waitForTimeout(750);assert.equal((await state()).fighterBodies,4);assert.match(await page.locator('#arenaScenarioLimitHint').innerText(),/4/);
});
await check('Single-class rounds cover current fighters, new chat participants and Prota without overwriting class preferences',async()=>{
 await openRuleSettings();await capacityUI(8);const preferred=await page.evaluate(()=>fighters.map(f=>({id:f.id,key:f.archetypeKey})));
 await page.evaluate(()=>{startCombatFromLobby();const f=fighters[0];f.energy=100;primeArenaSkill(f,CLASS_COMMANDS[f.archetypeKey].powers[0]);});
 await page.locator('#arenaClassRule').selectOption('ninja');assert.equal(await page.evaluate(()=>fighters.every(f=>f.archetypeKey==='ninja')),true);assert.equal(await page.evaluate(()=>fighters.some(f=>!!f.castingSkill)),false);assert.equal(await page.evaluate(()=>primeArenaSkill(fighters[0],'!coloso')),false);assert.equal(await page.evaluate(()=>executeFighterSkill(fighters[0],'!coloso')),false);
 await page.evaluate(()=>{const f=fighters[0];ArenaLive.sendChat({username:f.name,platformKey:f.platformKey,message:'!titan'});ArenaLive.sendChat({username:'rule_preference',platformKey:'tiktok',message:'!titan'});joinAsStreamer();toggleSettingsModal(false);for(let i=0;i<16;i++)updatePhysicsAndAI();toggleSettingsModal(true);});
 const limited=await page.evaluate(()=>ArenaLive.getFighters());assert.ok(limited.some(f=>f.isStreamer));assert.equal(limited.every(f=>f.classKey==='ninja'),true);assert.equal(await page.locator('#protagonistClassSelect').isDisabled(),true);
 await openRuleSettings('arenaClassRule');await page.locator('#arenaClassRule').selectOption('any');const restored=await page.evaluate(()=>ArenaLive.getFighters());
 for(const f of preferred)assert.equal(restored.find(n=>n.id===f.id).classKey,f.key);
 assert.equal(restored.find(f=>f.name==='@rule_preference').classKey,'titan');
 assert.equal(await page.evaluate(()=>viewerProfiles.get(viewerIdentityKey('rule_preference','tiktok')).archetypeKey),'titan');
});
await check('Disabling class powers cancels windups and blocks chat, quick tests, AI, Prota and direct execution',async()=>{
 await page.evaluate(()=>{startCombatFromLobby();const f=fighters[0];f.energy=100;primeArenaSkill(f,CLASS_COMMANDS[f.archetypeKey].powers[0]);});assert.equal(await page.evaluate(()=>!!fighters[0].castingSkill),true);
 await openRuleSettings('arenaPowerMode');await page.locator('#arenaPowerMode').selectOption('noSpecials');
 const result=await page.evaluate(()=>{
  const f=fighters[0],target=fighters[1],command=CLASS_COMMANDS[f.archetypeKey].powers[0],energy=f.energy;
  f.aiSpecialCooldown=0;autoAttackEnabled=true;target.x=f.x+40;target.y=f.y;
  const queued=primeArenaSkill(f,command),ai=tryAutonomousFighterSpecial(f,target),direct=executeFighterSkill(f,command),quick=triggerQuickSkill(command);
  const chat=ArenaLive.sendChat({username:f.name,platformKey:f.platformKey,message:command});
  isGamePaused=false;isSettingsOpen=false;const prota=triggerProtagonistSpecialAttack();isGamePaused=true;isSettingsOpen=true;
  return {queued,ai,direct,quick,chat,prota,energyBefore:energy,energyAfter:f.energy,casting:fighters.some(f=>!!f.castingSkill),social:ArenaLive.support({eventType:'follow',targetId:target.id})};
 });
 for(const key of ['queued','ai','direct','quick','chat','prota','casting'])assert.equal(result[key],false,key);
 assert.equal(result.energyAfter,result.energyBefore);assert.equal(result.social,true);assert.equal(await page.locator('.arena-skill-buttons button:enabled').count(),0);
});
await check('Melee-only removes existing bonuses and blocks every social event and repeated-join boosts',async()=>{
 await page.evaluate(()=>{const f=fighters[0];ArenaLive.support({eventType:'gift',targetId:f.id});});
 await page.locator('#arenaPowerMode').selectOption('melee');
 const result=await page.evaluate(()=>{
  const f=fighters[0];f.hp=80;f.energy=30;
  const before={hp:f.hp,energy:f.energy};
  const events=ARENA_SOCIAL_EVENT_TYPES.map(eventType=>ArenaLive.support({eventType,targetId:f.id}));
  addOrBoostFighter(f.name,f.platformKey,false);
  return {before,after:{hp:f.hp,energy:f.energy},events,bonuses:['shieldHP','shieldTimer','berserkTimer','likeBoostTimer','energyRegenerationTimer','specialAmplifyTimer'].map(key=>f[key])};
 });
 assert.deepEqual(result.after,result.before);assert.equal(result.events.every(value=>value===false),true);assert.equal(result.bonuses.every(value=>value===0),true);assert.equal(await page.locator('#arenaPanelSocial button:enabled').count(),0);
});
await check('Health, damage, shield absorption, zero knockback, movement and passive energy use configured parameters',async()=>{
 const ratio=await page.evaluate(()=>fighters[0].hp/fighters[0].maxHp);await ruleRange('maxHp',300);
 assert.equal(await page.evaluate(()=>fighters.every(f=>f.maxHp===300)),true);assert.equal(await page.evaluate(()=>fighters[0].hp),Math.max(1,Math.round(ratio*300)));
 await ruleRange('damage',2);await ruleRange('knockback',0);await ruleRange('movement',2);await ruleRange('energyRegen',0);
 const hit=await page.evaluate(()=>{
  const a=fighters[0],b=fighters[1];b.archetypeKey=a.archetypeKey; // Neutral pairing isolates the configured round multiplier.
  a.likeBoostTimer=0;b.hp=300;b.shieldHP=10;b.shieldTimer=100;b.immunityTimer=0;b.damageTaken=0;b.knockbackTimer=0;b.vx=0;b.vy=0;b.vz=0;b.edgeRecoveryPending=false;
  // The AI may be mid-dodge, mid-dash or guarding; those moves let a hit pass through, so clear them.
  b.dodgeTimer=0;b.dashTimer=0;b.guarding=false;
  // v0.97: bots can hang from the platform ledges (protected while hanging) and every hit leaves a short hit pause.
  for(const f of [a,b]){f.ledgeSafe=0;f.ledgeClimb=0;f.ledgeHang=0;f.ledgeAt=null;f.hitlag=0;f.hitlagAim=null;f.fallDrop=0;f.downTimer=0;}
  applyDamage(b,20,a,false,'normal');return {hp:b.hp,shield:b.shieldHP,vx:b.vx,vy:b.vy,knockback:b.knockbackTimer,movement:Math.round(getFighterMoveSpeedMultiplier(a)/arenaClassStyle(a).speed*1e6)/1e6};
 });
 assert.deepEqual(hit,{hp:270,shield:0,vx:0,vy:0,knockback:0,movement:2});
 const tickEnergy=()=>page.evaluate(()=>{
  pendingMeleeAttacks.length=0;specialCastHits.clear(); // a hit still on its way would add its own energy
  // Nor may the round voted by the lobby, a fall or a ledge change what one tick adds.
  arenaDecisive.timer=0; // nor the slow motion a decisive hit leaves for a moment
  resetArenaRoundMod();for(const f of fighters){f.ledgeSafe=0;f.ledgeClimb=0;f.ledgeHang=0;f.ledgeAt=null;f.fallDrop=0;f.downTimer=0;}
  autoAttackEnabled=false;gamePace=1;slowMoFactor=1;fighters.forEach((f,i)=>{f.x=300+i*40;f.y=400;f.z=0;f.vx=0;f.vy=0;f.knockbackTimer=0;f.hp=f.maxHp;f.castingSkill=null;f.energyRegenerationTimer=0;f.hitlag=0;f.hitlagAim=null;});
  const f=fighters[0];f.energy=20;isGamePaused=false;updatePhysicsAndAI();isGamePaused=true;return f.energy;
 });
 assert.equal(await tickEnergy(),20);await ruleRange('energyRegen',2);const gained=await tickEnergy();assert.ok(Math.abs(gained-20.0456)<1e-8,String(gained));
 await ruleRange('knockback',1);const launched=await page.evaluate(()=>{const a=fighters[0],b=fighters[1];b.shieldTimer=0;b.shieldHP=0;applyDamage(b,20,a,false,'normal');return b.knockbackTimer>0&&Math.abs(b.vx)>0;});assert.equal(launched,true);
 await shot('combat-rules');
});
await check('Lowering capacity during combat preserves players, blocks newcomers and trims only when preparing the lobby',async()=>{
 const before=await page.evaluate(()=>ArenaLive.getFighters().map(f=>f.id));assert.ok(before.length>2);await capacityUI(2);
 assert.deepEqual(await page.evaluate(()=>ArenaLive.getFighters().map(f=>f.id)),before);await page.evaluate(()=>ArenaLive.sendChat({username:'over_capacity_battle',message:'!jugar'}));assert.equal((await state()).fighterBodies,before.length);assert.match(await page.locator('#arenaPlayerCapacityStatus').innerText(),/supera el cupo/);
 const profiles=await page.evaluate(()=>viewerProfiles.size);await page.evaluate(()=>{openLobby(false);fullLobby();});assert.equal((await state()).fighterBodies,2);assert.equal(await page.evaluate(()=>viewerProfiles.size),profiles);assert.equal(await page.evaluate(()=>fighters.some(f=>f.isStreamer)),true);
});
await check('Rules persist across reload and reset independently from OBS, layouts and saved identities',async()=>{
 await capacityUI(6);await page.locator('#arenaClassRule').selectOption('kame');await page.reload({waitUntil:'load'});await page.waitForFunction(()=>arenaLiveInitialized);await page.evaluate(()=>countdownsEnabled=false);
 const saved=(await state()).combatRules;assert.equal(saved.maxPlayers,6);assert.equal(saved.classRule,'kame');assert.equal(saved.powerMode,'melee');assert.equal(saved.maxHp,300);assert.equal(await page.evaluate(()=>fighters.every(f=>f.archetypeKey==='kame')),true);assert.ok((await state()).fighterBodies<=6);
 await openRuleSettings();const profileCount=await page.evaluate(()=>viewerProfiles.size),calibration=await page.evaluate(()=>JSON.stringify(arenaObsCalibration)),layout=await page.evaluate(()=>localStorage.getItem(ARENA_WORKSPACE_KEYS.stream));
 await openRuleSettings('arenaResetCombatRules');await page.locator('#arenaResetCombatRules').click();assert.deepEqual((await state()).combatRules,{maxPlayers:128,classRule:'any',powerMode:'full',maxHp:360,damage:1,knockback:1,movement:.75,energyRegen:1,modeHeal:'full',finisher:'auto',classNumbers:'fixed'});assert.equal(await page.evaluate(()=>viewerProfiles.size),profileCount);assert.equal(await page.evaluate(()=>JSON.stringify(arenaObsCalibration)),calibration);assert.equal(await page.evaluate(()=>localStorage.getItem(ARENA_WORKSPACE_KEYS.stream)),layout);await page.keyboard.press('Escape');
});

await check('Saved rule validation bounds capacity/parameters, rejects unknown classes/modes, and recovers from malformed data',async()=>{
 await page.evaluate(()=>localStorage.setItem(ARENA_COMBAT_RULES_KEY,JSON.stringify({maxPlayers:999,maxHp:-20,damage:900,knockback:-1,movement:0,energyRegen:100,classRule:'unknown',powerMode:'unknown',modeHeal:'unknown',classNumbers:'unknown'})));
 await page.reload({waitUntil:'load'});await page.waitForFunction(()=>arenaLiveInitialized);assert.deepEqual((await state()).combatRules,{maxPlayers:128,classRule:'any',powerMode:'full',maxHp:50,damage:3,knockback:0,movement:.5,energyRegen:3,modeHeal:'full',finisher:'auto',classNumbers:'fixed'});
 await page.evaluate(()=>localStorage.setItem(ARENA_COMBAT_RULES_KEY,'{broken'));await page.reload({waitUntil:'load'});await page.waitForFunction(()=>arenaLiveInitialized);assert.equal((await state()).maxFighters,128);assert.equal((await state()).combatRules.maxHp,360);await page.evaluate(()=>{resetArenaCombatRules();countdownsEnabled=false;});
});
await check('Resetting the current layout preserves OBS calibration and the other workspace',async()=>{
 await page.locator('#arenaDualSettingsBtn').click();await openAdvanced('system');await page.locator('#arenaWorkspaceReset').click();
 assert.equal((await state()).settingsOpen,true);assert.equal((await state()).paused,false);assert.equal(await page.evaluate(()=>arenaWorkspace.layouts.preparation.leftWidth),260);assert.equal(await page.evaluate(()=>arenaWorkspace.layouts.stream.leftWidth),320);assert.equal(await page.evaluate(()=>arenaObsCalibration.offset),8);
 const openAfterReset=await page.locator('.arena-work-panel[open]').evaluateAll(ns=>ns.map(n=>n.id).sort());for(const id of ['arenaPanelChat','arenaPanelSocial'])assert.ok(openAfterReset.includes(id),id);await page.keyboard.press('Escape');
});
await check('Camera shake defaults to 25%, can be disabled in Settings, persists independently and leaves captures unchanged',async()=>{
 assert.equal((await state()).cameraShake,25);
 await page.locator('#arenaDualSettingsBtn').click();await openAdvanced('broadcast');await page.waitForTimeout(400);
 const calibration=await page.evaluate(()=>JSON.stringify(arenaObsCalibration)),before=await rects();
 assert.equal(await page.locator('#arenaShakeLabel').innerText(),'Vibración de cámara');
 assert.match(await page.locator('#arenaShakeRange').getAttribute('title'),/cámara quieta/);
 await page.locator('#arenaShakeRange').evaluate(n=>{n.value='0';n.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.equal(await page.locator('#arenaShakeValue').innerText(),'0 %');assert.equal((await state()).paused,false);assert.equal((await state()).settingsOpen,true);
 assert.deepEqual(await rects(),before);assert.equal(await page.evaluate(()=>JSON.stringify(arenaObsCalibration)),calibration);
 await page.keyboard.press('Escape');await page.reload({waitUntil:'load'});await page.waitForFunction(()=>arenaLiveInitialized);
 assert.equal((await state()).cameraShake,0);assert.equal(await page.evaluate(()=>JSON.stringify(arenaObsCalibration)),calibration);
 await page.evaluate(()=>{setArenaScreenShake(25);countdownsEnabled=false;});
});
await check('Mobile prioritizes 9:16, exposes only the bottom action bar and preserves all tools in Menu',async()=>{
 await page.setViewportSize({width:390,height:844});const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});await page.reload({waitUntil:'load'});await page.waitForFunction(()=>arenaLiveInitialized);await page.evaluate(()=>countdownsEnabled=false);
 assert.equal(await page.evaluate(()=>monitorFocus),'9:16');assert.equal(await page.locator('#arenaDockRight').isHidden(),true);
 const preview=await page.evaluate(()=>{
  const frame=document.getElementById('card-9x16'),view=document.getElementById('viewport9x16');
  const a=frame.getBoundingClientRect(),b=view.getBoundingClientRect();
  return {phoneFit:frame.classList.contains('arena-phone-fit'),outerRatio:a.width/a.height,innerRatio:b.width/b.height,fit:b.top>=a.top-1&&b.bottom<=a.bottom+1};
 });
 assert.equal(preview.phoneFit,false);assert.ok(Math.abs(preview.innerRatio-9/16)<.02,JSON.stringify(preview));assert.equal(await page.locator('#arenaHeaderActions').evaluate(n=>n.getBoundingClientRect().bottom),844);assert.equal(await page.locator('#arenaMobileMoreBtn').isVisible(),true);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.locator('#arenaMobileMoreBtn').click();assert.equal(await page.locator('[data-forward-control="arenaDualTikTokConnectBtn"]').isDisabled(),await page.locator('#arenaDualTikTokConnectBtn').isDisabled());await page.locator('[data-forward-control="arenaDualTestsToggle"]').click();await unfold('arenaPanelPlayers');const before=(await state()).activeFighters;await page.locator('#arenaPanelPlayers button[onclick="triggerQuickJoin()"]').click();assert.equal((await state()).activeFighters,before+1);assert.equal(await page.locator('#arenaOperatorPopover').isHidden(),true);
 await page.locator('#arenaMobileMoreBtn').click();await page.locator('[data-forward-control="arenaDualSettingsBtn"]').click();assert.equal((await state()).paused,false);await page.keyboard.press('Escape');assert.equal((await state()).paused,false);await shot('mobile');
});
await check('Mobile action buttons and joystick use the original manual combat controls',async()=>{
 await page.locator('#btnStreamerJoin').click();await page.locator('#viewport9x16 button[onclick="startCombatFromLobby()"]').click();await page.waitForFunction(()=>gameState==='COMBAT');
 assert.equal(await page.locator('#lobbyOverlay9').isVisible(),false);
 assert.equal(await page.locator('#arenaAudienceGuide9').isVisible(),true);
 assert.match(await page.locator('#arenaAudienceGuide9').textContent(),/DALE TAP TAP PARA UNIRTE/i);
 assert.equal(await page.locator('#arenaMobileJump').isEnabled(),true);assert.equal(await page.locator('#touchJoystick').isVisible(),true);await page.locator('#arenaMobileJump').click();await page.locator('#arenaMobileAttack').click();await page.locator('#arenaMobilePower').click();await page.locator('#arenaMobileGuard').click();assert.equal((await state()).settingsOpen,false);await shot('mobile-combat');
});
await check('Mobile special action follows the no-powers rule while movement and normal attacks remain usable',async()=>{
 await page.locator('#arenaMobileMoreBtn').click();await page.locator('[data-forward-control="arenaDualSettingsBtn"]').click();
 await page.evaluate(()=>selectArenaSettingsTab('combat',false));
 const rules=page.locator('.arena-settings-section').filter({has:page.locator('#arenaPowerMode')});if(!await rules.evaluate(n=>n.open))await rules.locator('summary').click();
 await page.locator('#arenaPowerMode').selectOption('noSpecials');await page.keyboard.press('Escape');assert.equal(await page.locator('#arenaMobilePower').isDisabled(),true);assert.equal(await page.locator('#arenaMobileAttack').isEnabled(),true);assert.equal(await page.locator('#arenaMobileJump').isEnabled(),true);assert.equal(await page.locator('#arenaMobileGuard').isEnabled(),true);
});
 await check('Unified release uses native clock, randomness, animation and the TikTok bridge',async()=>{
  const status=await (await page.request.get(`http://127.0.0.1:${port}/api/status`)).json();assert.equal(status.version,release);
  const native=await page.evaluate(()=>({clock:Date.now.toString().includes('[native code]'),random:Math.random.toString().includes('[native code]'),raf:requestAnimationFrame.toString().includes('[native code]'),harness:typeof window.ArenaBalanceHarness}));
  assert.deepEqual(native,{clock:true,random:true,raf:true,harness:'undefined'});
  assert.equal(await page.locator('#arenaVersionInfo').textContent(),`Arena Live v${visibleVersion} · TikTok`);
  assert.equal(await page.title(),`Arena Live v${visibleVersion} · TikTok`);
  assert.equal(await page.evaluate(()=>Object.isFrozen(ArenaLive.getBalanceRules())&&Object.isFrozen(ArenaLive.getBalanceRules().iso.ninja)),true);
 });
 await check('Playable powers apply the measured damage, windup and target caps in all three modes',async()=>{
  const tuning=JSON.parse(await readFile(new URL('../docs/balance-v1.57-profile.json',import.meta.url),'utf8'));
  const probes=await page.evaluate(()=>{
   arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};isGamePaused=true;gameState='COMBAT';soundEnabled=false;
   const rows=[];
   for(const mode of ['1v1','smash','iso'])for(const key of ['kame','ninja','titan','trueno','esmeralda','bushido','guardian']){
    activeMode=mode;const actor=new Fighter('@preview_actor','tiktok',false,key);actor.x=240;actor.y=250;actor.facing=1;actor.energy=100;
    const targets=Array.from({length:6},(_,i)=>{const f=new Fighter('@preview_'+i,'tiktok',false,key);f.x=270+i*8;f.y=250;return f;});fighters=[actor,...targets];
    const command=CLASS_COMMANDS[key].powers[0];primeArenaSkill(actor,command);const windup=actor.castingSkill.timer;
    actor.castingSkill=null;actor.activeSpecialFactor=1;executeFighterSkill(actor,command);for(let i=0;i<30;i++)arenaStepLivePowers(1); // the cut and the spin keep travelling
    const event=document.querySelector('#chatFeed>[data-chat-event="special"]:last-child');
    rows.push({mode,key,windup,damage:targets.map(f=>f.maxHp-f.hp).filter(d=>d>0),logged:!!event&&event.dataset.command===command&&event.dataset.fighterId===actor.id});
   }return rows;
  });
  for(const p of probes){
   const rule=tuning[p.mode][p.key];assert.equal(p.windup,p.mode==='1v1'?Math.round((rule.windup||34)*.5):rule.windup||34); // v1.29 · a full bar in 1v1 is an ultra: its scene is half of its charge
   const share=i=>rule.shares?Math.round(rule.damage*rule.shares[i]):rule.damage; // the lightning weakens at each jump
   assert.deepEqual(p.damage,Array.from({length:rule.targets},(_,i)=>share(i)),p.mode+'/'+p.key+' target cap and damage');
   assert.equal(p.logged,true,p.mode+'/'+p.key+' actual special has its command and caster');
  }
 });
 await check('All seven playable classes use proximity within their narrative priority instead of low health',async()=>{
  const matches=await page.evaluate(()=>['kame','ninja','titan','trueno','esmeralda','bushido','guardian'].map(key=>{
   const actor=new Fighter('@actor','tiktok',false,key),near=new Fighter('@near','tiktok',false,key==='ninja'?'titan':key),weak=new Fighter('@weak','tiktok',false,key);
   actor.x=240;actor.y=250;near.x=280;near.y=250;weak.x=305;weak.y=250;weak.hp=1;fighters=[actor,near,weak];return findPreferredCombatTarget(actor)?.id===near.id;
  }));assert.ok(matches.every(Boolean));
 });
await check('All 128 silent scenario joins emit !jugar once, with bounded local history and no TikTok impersonation',async()=>{
 const result=await page.evaluate(()=>{
  arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};gameState='LOBBY';koSequenceActive=false;isGamePaused=true;soundEnabled=false;autoChatEnabled=false;
  const feed=document.getElementById('chatFeed');feed.replaceChildren();setChatRetention(40);
  const received=document.getElementById('arenaTikTokChatFeed').childElementCount;
  const observer=new MutationObserver(()=>{});observer.observe(feed,{childList:true});
  applyPlayerCountPreset(128);
  const events=observer.takeRecords().flatMap(r=>[...r.addedNodes]).filter(n=>n.dataset?.chatEvent==='join');observer.disconnect();
  return {count:events.length,unique:new Set(events.map(n=>n.dataset.fighterId)).size,
   valid:events.every(n=>n.dataset.command==='!jugar'&&n.firstElementChild.textContent.includes('🎮')&&n.textContent.includes('!jugar')&&n.textContent.includes('Se unió')),
   retained:feed.childElementCount,limit:chatRetention,receivedUnchanged:received===document.getElementById('arenaTikTokChatFeed').childElementCount};
 });
 assert.deepEqual(result,{count:128,unique:128,valid:true,retained:40,limit:40,receivedUnchanged:true});
});
await check('Quick join, first messages, class commands, Prota and valid re-entry share real join records; boosts and refusals do not',async()=>{
 const result=await page.evaluate(()=>{
  gameState='LOBBY';isGamePaused=false;applyPlayerCountPreset(0);setRejoinRuleMode('free');document.getElementById('chatFeed').replaceChildren();
  const quick=triggerQuickJoin();
  processChatCommand('@chat_join','tiktok','!jugar',null,true);
  processChatCommand('@first_message','youtube','hola',null,true);
  processChatCommand('@class_join','kick','!shinobi',null,true);
  joinAsStreamer();
  const entries=[...document.querySelectorAll('#chatFeed>[data-chat-event="join"]')];
  const joined=fighters.length,all=fighters.every(f=>entries.filter(n=>n.dataset.fighterId===f.id&&n.dataset.command==='!jugar').length===1);
  quick.hp=100;quick.energy=20;const likes=quick.likesReceived;
  addOrBoostFighter(quick.name,quick.platformKey,false,null,true);
  const boosted={hp:quick.hp,energy:quick.energy,likes:quick.likesReceived-likes};
  quick.eliminated=true;addOrBoostFighter(quick.name,quick.platformKey,false,null,true);
  const reentries=document.querySelectorAll('#chatFeed>[data-chat-event="rejoin"]').length;
  arenaCombatRules.maxPlayers=fighters.length;
  const blocked=addOrBoostFighter('@over_limit','tiktok',false,null,true)===null;
  setRejoinRuleMode('3_lives');quick.eliminated=true;quick.joinsUsed=MAX_OPPORTUNITIES;
  const exhausted=addOrBoostFighter(quick.name,quick.platformKey,false,null,true)===null;
  setRejoinRuleMode('free');arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};
  return {joined,all,boosted,reentries,blocked,exhausted,joinCount:document.querySelectorAll('#chatFeed>[data-chat-event="join"]').length,rejoinCount:document.querySelectorAll('#chatFeed>[data-chat-event="rejoin"]').length};
 });
 assert.deepEqual(result,{joined:5,all:true,boosted:{hp:135,energy:55,likes:1},reentries:1,blocked:true,exhausted:true,joinCount:5,rejoinCount:1});
});
await check('The Bushido cut lands with its own heavy blow, heavier in a super; other powers keep the critical sound',async()=>{
 const heard=await page.evaluate(()=>{
  arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};gameState='COMBAT';activeMode='smash';isGamePaused=true;
  const original=playSound,row=[];
  try{for(const [key,factor] of [['bushido',1],['bushido',2],['guardian',1]]){
   const actor=new Fighter('@cut_'+key,'tiktok',false,key),target=new Fighter('@cut_target','tiktok',false,'titan');
   actor.x=300;actor.y=300;actor.facing=1;target.x=330;target.y=300;target.hp=target.maxHp=100000;fighters=[actor,target];
   const sounds=[];playSound=(type,o)=>sounds.push(type+(o?.heavy?'+':''));actor.activeSpecialFactor=factor;
   executeFighterSkill(actor,CLASS_COMMANDS[key].powers[0]);row.push(sounds.join(' '));
  }}finally{playSound=original;}return row;
 });assert.deepEqual(heard,['slash slice','slash slice+','whirl crit']);
});
await check('Autonomous AI logs one special on release; charging, interruptions, wrong classes and disabled powers never claim execution',async()=>{
 const result=await page.evaluate(()=>{
  setArenaRuntimeOption('specialSource','both');
  gameState='LOBBY';applyPlayerCountPreset(2);startCombatFromLobby();isGamePaused=true;gamePace=1;slowMoFactor=1;autoAttackEnabled=true;
  const [actor,target]=fighters;applyFighterArchetype(actor,'kame');applyFighterArchetype(target,'kame');
  fighters.forEach((f,i)=>{f.x=400+i*80;f.y=WORLD_H*.79-f.radius;f.z=0;f.vx=0;f.vy=0;f.knockbackTimer=0;f.attackCooldown=100000;f.aiSpecialCooldown=100000;f.energy=100;f.immunityTimer=0;});
  // v1.09 · A bot with a full bar waits for a good moment; here the bar has been full for 8 s.
  // v1.09 · Bots now guard or roll away from a super they see coming; this target stays still to measure the hit.
  actor.aiSpecialCooldown=0;actor.superFullSince=arenaSimulationTick-480;target.dizzyTimer=100000;document.getElementById('chatFeed').replaceChildren();
  const count=()=>document.querySelectorAll('#chatFeed>[data-chat-event="special"]').length;
  isGamePaused=false;const queued=tryAutonomousFighterSpecial(actor,target),charging=count();
  isGamePaused=false;
  // The ultra scene holds the fight for two seconds before the charge goes on.
  for(let i=0;i<220&&actor.castingSkill;i++)updatePhysicsAndAI();
  const released=count(),event=document.querySelector('#chatFeed>[data-chat-event="special"]'),damage=target.maxHp-target.hp;
  autoAttackEnabled=false;actor.knockbackTimer=0;actor.castingSkill=null;
  primeArenaSkill(actor,'!kame');applyDamage(actor,1,target,false,'normal');
  for(let i=0;i<50;i++)updatePhysicsAndAI();
  const interrupted=count();
  primeArenaSkill(actor,'!rasen');executeFighterSkill(actor,'!rasen');
  primeArenaSkill(actor,'!kame');setArenaCombatRule('powerMode','noSpecials');executeFighterSkill(actor,'!kame');
  const final=count(),cancelled=actor.castingSkill===null;
  setArenaCombatRule('powerMode','full');isGamePaused=true;
  return {queued,charging,released,damage,command:event?.dataset.command,caster:event?.dataset.fighterId===actor.id,interrupted,final,cancelled};
 });
 // v0.72: in 1v1 a full-energy special is the super. v1.09: it launches twice as hard but its damage is × 1.4 (50 × 1.4 = 70).
 assert.deepEqual(result,{queued:true,charging:0,released:1,damage:73,command:'!kame',caster:true,interrupted:1,final:1,cancelled:true});
});
await check('A manual command targeting another fighter records the real caster, canonical alias and a single damage application',async()=>{
 const result=await page.evaluate(()=>{
  gameState='LOBBY';applyPlayerCountPreset(4);
  // The test spectator comes in before the places are set: arriving with the command, it landed at random and could draw the aim.
  syncManualSpectatorIdentity();startCombatFromLobby();fighters.forEach(f=>f.immunityTimer=0);isGamePaused=false;autoAttackEnabled=false;
  const actor=fighters[0];applyFighterArchetype(actor,'titan');applyFighterArchetype(fighters[1],'titan');
  fighters.forEach((f,i)=>{f.x=400+i*25;f.y=300;f.z=0;f.vx=0;f.vy=0;f.knockbackTimer=0;f.attackCooldown=100000;f.aiSpecialCooldown=100000;});
  updateTargetSelectDropdown();document.getElementById('targetFighterSelect').value=actor.id;
  document.getElementById('chatMessageInput').value='!golpecolosal';document.getElementById('chatFeed').replaceChildren();
  actor.energy=100;actor.aiSpecialCooldown=0;handleManualChatSubmit();
  const charging=!!actor.castingSkill,pending=document.querySelectorAll('#chatFeed>[data-chat-event="special"]').length;
  isGamePaused=false;
  const target=fighters[1];for(let i=0;i<100&&actor.castingSkill;i++)updatePhysicsAndAI();
  isGamePaused=true;
  const records=[...document.querySelectorAll('#chatFeed>[data-chat-event="special"]')];
  const row=records[0];
  return {charging,pending,count:records.length,command:row?.dataset.command,caster:row?.dataset.fighterId===actor.id,name:row?.textContent.includes(getFighterDisplayName(actor)),damage:target.maxHp-target.hp,request:[...document.querySelectorAll('#chatFeed>[data-chat-kind="command"]:not([data-chat-event])')].some(n=>n.textContent.includes('!coloso'))};
 });
 assert.deepEqual(result,{charging:true,pending:0,count:1,command:'!coloso',caster:true,name:true,damage:68,request:true});
});
await check('Direct localized aliases execute and show accepted commands; fighter names remain escaped',async()=>{
 const result=await page.evaluate(()=>{
  currentLanguage='en';gameState='COMBAT';activeMode='smash';
  const actor=new Fighter('@<img src=x onerror=alert(1)>','tiktok',false,'titan');actor.x=400;actor.y=300;actor.energy=100;
  const target=new Fighter('@alias_target','tiktok',false,'ninja');target.x=420;target.y=300;fighters=[actor,target];
  document.getElementById('chatFeed').replaceChildren();primeArenaSkill(actor,'!colossus');
  const command=actor.castingSkill?.cmd;actor.castingSkill=null;executeFighterSkill(actor,'!colossus');
  const row=document.querySelector('#chatFeed>[data-chat-event="special"]');
  const result={command,logged:row?.dataset.command,localized:row?.textContent.includes('!colossus')&&row.textContent.includes('Special executed'),safe:!row?.querySelector('img'),damage:target.maxHp-target.hp};currentLanguage='es';return result;
 });
 assert.deepEqual(result,{command:'!coloso',logged:'!coloso',localized:true,safe:true,damage:68});
});
const prepareIso=()=>page.evaluate(()=>{
 arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};gameState='LOBBY';koSequenceActive=false;isGamePaused=true;
 gamePace=1;slowMoFactor=1;autoAttackEnabled=false;autoChatEnabled=false;soundEnabled=false;countdownsEnabled=false;streamerManualControl=true;
 Object.keys(keys).forEach(k=>keys[k]=false);applyPlayerCountPreset(10);startCombatFromLobby();
 fighters.forEach(f=>{f.attackCooldown=100000;f.aiSpecialCooldown=100000;});
});
await check('The larger drawn ellipse, feet boundary, all 128 spawn points and both camera shake offsets agree',async()=>{
 await prepareIso();
 const result=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;const ctx=canvas.getContext('2d'),ellipses=[],ellipse=ctx.ellipse.bind(ctx);
  ctx.ellipse=(...args)=>{ellipses.push(args.slice(0,4));return ellipse(...args);};paintArenaStageGeometry(ctx);
  gameState='LOBBY';applyPlayerCountPreset(128);const spawns=fighters.every(f=>getIsometricArenaPosition(f).radius<=.821);
  const render=renderWorldToViewport,offsets=[];renderWorldToViewport=(...args)=>offsets.push(args[7]);
  const focus=monitorFocus;monitorFocus='dual';isGamePaused=false;screenShake=14;
  try{renderBothScreensSimultaneously();}finally{renderWorldToViewport=render;monitorFocus=focus;isGamePaused=true;}
  return {floor:ellipses[1],expected:[ISOMETRIC_ARENA.centerX,ISOMETRIC_ARENA.centerY,ISOMETRIC_ARENA.radiusX,ISOMETRIC_ARENA.radiusY],spawns,sameOffset:offsets.length===2&&offsets[0]===offsets[1],larger:ISOMETRIC_ARENA.radiusX>960*.44&&ISOMETRIC_ARENA.radiusY>540*.30};
 });
 assert.deepEqual(result.floor,result.expected);assert.equal(result.spawns,true);assert.equal(result.sameOffset,true);assert.equal(result.larger,true);
});
await check('All classes and Prota fall outside the exact ellipse, die once, credit the launcher and consume the normal life flow',async()=>{
 await prepareIso();
 const rows=await page.evaluate(()=>{
  const rows=[];
  for(const key of ['kame','ninja','titan','trueno','esmeralda','bushido','guardian'])for(const prota of [false,true])for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   gameState='LOBBY';applyPlayerCountPreset(10);startCombatFromLobby();autoAttackEnabled=false;streamerManualControl=false;gamePace=[.75,1,1.25][rows.length%3];slowMoFactor=1;isGamePaused=false;
   const victim=fighters[0],launcher=fighters[1];applyFighterArchetype(victim,key);victim.isStreamer=prota;
   victim.x=ISOMETRIC_ARENA.centerX+Math.cos(angle)*ISOMETRIC_ARENA.radiusX*1.001;
   victim.y=ISOMETRIC_ARENA.centerY+Math.sin(angle)*ISOMETRIC_ARENA.radiusY*1.001-victim.radius*.85;
   victim.lastAttacker=launcher;let ticks=0;
   while(!victim.eliminated&&ticks++<200)updatePhysicsAndAI();
   rows.push({key,prota,dead:victim.eliminated&&victim.hp===0,once:eliminationOrder.filter(f=>f.id===victim.id).length===1,credit:launcher.kills===1,finite:ticks<200});
  }isGamePaused=true;gamePace=1;return rows;
 });
 assert.equal(rows.length,56);for(const row of rows)for(const field of ['dead','once','credit','finite'])assert.equal(row[field],true,row.key+'/'+row.prota+'/'+field);
});
await check('Prota can jump back from a real fall and AI gets one automatic rescue at every side instead of invisible ground',async()=>{
 const results=[];
 for(const prota of [true,false])for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
  await prepareIso();
  results.push(await page.evaluate(({prota,angle})=>{
   const f=fighters[0];f.isStreamer=prota;f.x=ISOMETRIC_ARENA.centerX+Math.cos(angle)*ISOMETRIC_ARENA.radiusX*1.02;f.y=ISOMETRIC_ARENA.centerY+Math.sin(angle)*ISOMETRIC_ARENA.radiusY*1.02-f.radius*.85;
   isGamePaused=false;autoAttackEnabled=false;f.recoveryAt=arenaSimulationTick+9; // v1.107 · the AI reacts here, not at once
   for(let i=0;i<8;i++)updatePhysicsAndAI();
   const sinking=f.fallDrop>0&&f.z<0&&!f.onGround;
   if(prota)triggerManualJump();else{autoAttackEnabled=true;updatePhysicsAndAI();}
   const attempted=f.recoveryJumpUsed&&f.jumpsLeft===0&&f.vz>0;
   let landed=false;for(let i=0;i<100&&!f.eliminated;i++){updatePhysicsAndAI();if(f.onGround&&f.fallDrop===0){landed=true;break;}}
   isGamePaused=true;return {sinking,attempted,landed,alive:!f.eliminated,charges:f.jumpsLeft,falling:f.fallDrop,clock:f.ringOutTimer};
  },{prota,angle}));
 }
 for(const row of results)assert.deepEqual(row,{sinking:true,attempted:true,landed:true,alive:true,charges:2,falling:0,clock:0});
});
await check('Holding Space cannot produce repeated jumps in isometric mode, and W moves without jumping',async()=>{
 await prepareIso();await page.evaluate(()=>{
  const f=fighters[0];f.isStreamer=true;f.x=ISOMETRIC_ARENA.centerX;f.y=ISOMETRIC_ARENA.centerY-f.radius*.85;isGamePaused=false;document.activeElement?.blur();
 });
 await page.keyboard.down('w');
 const move=await page.evaluate(()=>{for(let i=0;i<10;i++)updatePhysicsAndAI();return {z:fighters[0].z,jumps:fighters[0].jumpsLeft};});
 await page.keyboard.up('w');assert.deepEqual(move,{z:0,jumps:2});
 await page.keyboard.down('Space');
 const jump=await page.evaluate(()=>{for(let i=0;i<5;i++)updatePhysicsAndAI();return fighters[0].z;});assert.ok(jump>0);
 const held=await page.evaluate(()=>{for(let i=0;i<75;i++)updatePhysicsAndAI();return {z:fighters[0].z,jumps:fighters[0].jumpsLeft,held:keys.space};});
 await page.keyboard.up('Space');await page.evaluate(()=>isGamePaused=true);assert.deepEqual(held,{z:0,jumps:2,held:true});
});
await check('An off-rim charge obeys gravity, cancels in the abyss and cannot freeze the fighter outside',async()=>{
 await prepareIso();
 const result=await page.evaluate(()=>{
  const f=fighters[0];applyFighterArchetype(f,'kame');f.x=ISOMETRIC_ARENA.centerX+ISOMETRIC_ARENA.radiusX*1.02;f.y=ISOMETRIC_ARENA.centerY-f.radius*.85;
  f.castingSkill={cmd:'!kame',timer:1000,maxTimer:1000,powerFactor:1};document.getElementById('chatFeed').replaceChildren();
  isGamePaused=false;for(let i=0;i<100&&!f.eliminated;i++)updatePhysicsAndAI();isGamePaused=true;
  return {dead:f.eliminated,casting:f.castingSkill,executions:document.querySelectorAll('#chatFeed>[data-chat-event="special"]').length};
 });assert.deepEqual(result,{dead:true,casting:null,executions:0});
});
await check('The floor hides fighters underneath it while visible falling bodies remain outside the rim',async()=>{
 await prepareIso();
 const result=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;const ctx=canvas.getContext('2d');
  const f=fighters[0];f.x=ISOMETRIC_ARENA.centerX;f.y=ISOMETRIC_ARENA.centerY-f.radius*.85;f.z=-15;f.fallDrop=15;
  const visible=()=>ctx.getImageData(0,0,960,540).data.some((value,index)=>index%4===3&&value>0);
  drawFighterOnCtx(ctx,f);const hidden=!visible();ctx.clearRect(0,0,960,540);
  f.x=ISOMETRIC_ARENA.centerX+ISOMETRIC_ARENA.radiusX+15;drawFighterOnCtx(ctx,f);
  return {hidden,visibleFall:visible()};
 });assert.deepEqual(result,{hidden:true,visibleFall:true});
});
await check('A ring-out at nine survivors switches to Smash and a new arrival returns everyone safely to the shared isometric floor',async()=>{
 await prepareIso();
 const result=await page.evaluate(()=>{
  gameState='LOBBY';applyPlayerCountPreset(9);startCombatFromLobby();autoAttackEnabled=false;isGamePaused=false;
  const f=fighters[0];f.x=ISOMETRIC_ARENA.centerX+ISOMETRIC_ARENA.radiusX*1.02;f.y=ISOMETRIC_ARENA.centerY-f.radius*.85;
  for(let i=0;i<100&&!f.eliminated;i++)updatePhysicsAndAI();
  const smash=activeMode==='smash'&&fighters.filter(f=>!f.eliminated).length===8;
  const clean=fighters.filter(f=>!f.eliminated).every(f=>f.fallDrop===0&&f.ringOutTimer===0&&!f.recoveryJumpUsed&&!f.extraRecoveryUsed&&!f.edgeRecoveryPending);
  addOrBoostFighter('@iso_transition_arrival','tiktok',false,'ninja',true);
  const returned=activeMode==='iso'&&fighters.filter(f=>!f.eliminated).every(f=>!getIsometricArenaPosition(f).outside);
  isGamePaused=true;return {smash,clean,returned};
 });assert.deepEqual(result,{smash:true,clean:true,returned:true});
});
await check('Full HD raster fills every capture pixel while logical physics, OBS calibration and canvas proportions stay unchanged',async()=>{
 const result=await page.evaluate(()=>{
  isGamePaused=true;gameState='COMBAT';skyFlashTimer=0;activeEffects=[];particles=[];floatingTexts=[];setMonitorFocus('dual');renderBothScreensSimultaneously();
  return {sizes:[canvas16,canvas9].map(c=>[c.width,c.height]),opaque:[ctx16,ctx9].every(ctx=>ctx.getImageData(ctx.canvas.width-1,ctx.canvas.height-1,1,1).data[3]===255),world:[WORLD_W,WORLD_H],calibration:JSON.parse(localStorage.getItem(ARENA_OBS_CALIBRATION_KEY)).offset};
 });
 assert.deepEqual(result,{sizes:[[1920,1080],[1080,1920]],opaque:true,world:[960,540],calibration:8});
});
await check('Lightning pixels reach the top of both native captures and strike the exact target without advancing combat randomness',async()=>{
 const result=await page.evaluate(()=>{
  gameState='COMBAT';activeMode='iso';isGamePaused=true;particles=[];floatingTexts=[];skyFlashTimer=0;
  activeEffects=[{type:'lightning',x:480,y:300,timer:14,maxTimer:28}]; // v1.49: the last of the three bolts
  const random=Math.random;let randomCalls=0;Math.random=()=>{randomCalls++;return .5;};
  const check=ctx=>{
   const width=ctx===ctx16?960:540,height=ctx===ctx16?540:960;
   renderWorldToViewport(ctx,width,height,480,302.4,.64,[],{x:0,y:0});
   const pixels=ctx.getImageData(0,0,ctx.canvas.width,4).data;
   const top=Array.from({length:pixels.length/4},(_,i)=>i*4).some(i=>pixels[i]>160&&pixels[i+1]>120&&pixels[i+2]<100);
   const y=Math.round((height*.56+(300-302.4)*.64)*2),x=ctx.canvas.width/2;
   // The ball at the point of impact has a gold rim and a pale core: either one is far brighter than the stage.
   const hit=ctx.getImageData(x-2,y-2,4,4).data;
   return {top,hit:Array.from({length:hit.length/4},(_,i)=>i*4).some(i=>hit[i]>200&&hit[i+1]>160)};
  };
  try{return {views:[check(ctx16),check(ctx9)],randomCalls};}finally{Math.random=random;}
 });
 assert.deepEqual(result,{views:[{top:true,hit:true},{top:true,hit:true}],randomCalls:0});
});
await check('Energy-wave beams touch either edge, flashes fill all rows, and victory confetti reaches the portrait bottom independently of its camera',async()=>{
 const result=await page.evaluate(()=>{
  const edges=[];gameState='COMBAT';activeMode='iso';
  for(const dir of [-1,1]){
   activeEffects=[{type:'energyWave',x:480,y:300,dir,timer:24,maxTimer:36}]; // v1.47: open since its fourth frame, at the edge in the twelfth
   renderWorldToViewport(ctx9,540,960,480,302.4,.64,[],{x:0,y:0});
   const y=Math.round((960*.56+(300-302.4)*.64)*2),x=dir===1?1078:0;
   edges.push(ctx9.getImageData(x,y,1,1).data[0]>220);
  }
  activeEffects=[];skyFlashTimer=10;skyFlashColor='#ffffff';renderWorldToViewport(ctx9,540,960,480,302.4,.64,[],{x:0,y:0});
  const flash=[ctx9.getImageData(0,0,1,1).data[0]>40,ctx9.getImageData(0,1919,1,1).data[0]>40];
  skyFlashTimer=0;floatingTexts=[];arenaFx.length=0;gameState='VICTORY';confetti=[{x:WORLD_W*.25,y:WORLD_H*.05,size:10,angle:0,color:'#ff00ff'},{x:WORLD_W*.75,y:WORLD_H*.95,size:10,angle:0,color:'#ff00ff'}];
  renderWorldToViewport(ctx9,540,960,700,100,1.3,[],{x:0,y:0});
  const rain=[[270,96],[810,1824]].map(([x,y])=>{const p=ctx9.getImageData(x,y,1,1).data;return p[0]===255&&p[1]===0&&p[2]===255;});
  return {edges,flash,rain};
 });assert.deepEqual(result,{edges:[true,true],flash:[true,true],rain:[true,true]});
});
await check('Static Full HD layers are bounded, refresh with scene changes and never retain a power or flash',async()=>{
 const result=await page.evaluate(()=>{
  activeEffects=[];confetti=[];skyFlashTimer=0;particles=[];floatingTexts=[];activeMode='iso';gameState='COMBAT';
  Object.assign(camera16x9,ARENA_CAMERA16_REST); // v0.95: an earlier Smash check can leave the 16:9 camera moving
  const draw=()=>renderWorldToViewport(ctx16,960,540,480,302.4,1,[],{x:0,y:0});
  draw();const first=arenaStaticViewportCache.get(ctx16),floor=arenaIsometricFloorCache;
  draw();const reused=first===arenaStaticViewportCache.get(ctx16)&&floor===arenaIsometricFloorCache;
  const clean=Array.from(ctx16.getImageData(10,10,1,1).data);skyFlashTimer=10;skyFlashColor='#ffffff';draw();skyFlashTimer=0;draw();
  const fresh=clean.every((v,i)=>v===ctx16.getImageData(10,10,1,1).data[i]);
  gameState='VICTORY';draw();const victory=arenaStaticViewportCache.get(ctx16)!==first;
  const victoryLayer=arenaStaticViewportCache.get(ctx16);gameState='LOBBY';draw();const lobby=arenaStaticViewportCache.get(ctx16)!==victoryLayer;
  return {reused,fresh,victory,lobby,floorSize:[floor.width,floor.height],nativeBackground:[arenaStaticViewportCache.get(ctx16).layer.width,arenaStaticViewportCache.get(ctx16).layer.height]};
 });assert.deepEqual(result,{reused:true,fresh:true,victory:true,lobby:true,floorSize:[2176,1336],nativeBackground:[1920,1080]});
});
await check('Settings shows the release only in its footer and retains UI/power names through all eight languages',async()=>{
 await page.setViewportSize({width:1720,height:900});const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
 await page.evaluate(()=>{toggleSettingsModal(true);countdownsEnabled=false;});
 assert.equal(await page.locator('#arenaSettingsVersion').count(),0);assert.equal(await page.locator('#arenaVersionInfo').isVisible(),true);
 assert.equal(await page.locator('#arenaVersionInfo').textContent(),`Arena Live v${visibleVersion} · TikTok`);
 assert.equal(await page.locator('#settingsPauseModal').evaluate((n,version)=>n.textContent.split('v'+version).length-1,visibleVersion),1);
 for(const language of ['es','en','fr','de','zh','ja','pt','it']){
  await page.evaluate(language=>setLanguage(language),language);
  assert.equal(await page.locator('#arenaVersionInfo').textContent(),`Arena Live v${visibleVersion} · TikTok`);
  assert.equal(await page.title(),`Arena Live v${visibleVersion} · TikTok`);
  assert.equal(await page.locator('[data-ui-label]').evaluateAll(ns=>ns.every(n=>n.textContent.trim()&&!/undefined|null/.test(n.textContent))),true);
  assert.equal(await page.locator('[data-command-label]').evaluateAll(ns=>ns.every(n=>n.textContent.trim())),true);
 }
 await page.evaluate(()=>setLanguage('es'));
 assert.deepEqual(await page.locator('[data-command-label]').evaluateAll(ns=>Object.fromEntries(ns.map(n=>[n.dataset.commandLabel,n.textContent]))),{'!kame':'Onda','!rasen':'Esfera','!trueno':'Trueno','!enred':'Enredadera','!coloso':'Coloso','!katana':'Katana','!giro':'Giro'});
});
await check('Display settings reveal real attack names and damage numbers immediately, persist, and preserve OBS/layout preferences',async()=>{
 await page.evaluate(()=>selectArenaSettingsTab('audience',false));
 await openRuleSettings('showPowerTextToggle');
 const calibration=await page.evaluate(()=>localStorage.getItem(ARENA_OBS_CALIBRATION_KEY));
 const pauseBefore=await page.evaluate(()=>isGamePaused);
 await page.locator('#showPowerTextToggle').check();await page.locator('#showCombatNumbersToggle').check();assert.equal((await state()).paused,pauseBefore);
 const labels=await page.evaluate(()=>{
  arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};gameState='COMBAT';activeMode='smash';isGamePaused=true;soundEnabled=false;
  return ['kame','ninja','titan','trueno','esmeralda','bushido','guardian'].map(key=>{
   const actor=new Fighter('@display_'+key,'tiktok',false,key),target=new Fighter('@display_target','tiktok',false,'ninja');
   actor.x=300;actor.y=300;actor.facing=1;target.x=330;target.y=300;target.hp=target.maxHp=100000;fighters=[actor,target];floatingTexts=[];
   executeFighterSkill(actor,CLASS_COMMANDS[key].powers[0]);
   return {power:floatingTexts.some(ft=>ft.kind==='power'&&ft.text.includes(arenaTechniqueShout(actor))),damage:floatingTexts.some(ft=>ft.kind==='number'&&/\d/.test(ft.text))};
  });
 });assert.ok(labels.every(row=>row.power&&row.damage));
 await page.locator('#showPowerTextToggle').uncheck();await page.locator('#showCombatNumbersToggle').uncheck();
 assert.equal(await page.evaluate(()=>floatingTexts.every(ft=>!/[\p{L}\p{N}]/u.test(ft.text))),true);
 await page.locator('#showPowerTextToggle').check();await page.locator('#showCombatNumbersToggle').check();
 assert.equal(await page.evaluate(()=>floatingTexts.some(ft=>/Solaris|Rosalux|Fortis|Leonis/.test(ft.text))),true);
 await page.reload({waitUntil:'load'});await page.waitForFunction(()=>arenaLiveInitialized);await page.evaluate(()=>countdownsEnabled=false);
 assert.equal(await page.evaluate(()=>showPowerText&&showCombatNumbers),true);assert.equal(await page.evaluate(()=>localStorage.getItem(ARENA_OBS_CALIBRATION_KEY)),calibration);
});
const openBalance=async()=>{
 if(!(await state()).settingsOpen)await page.evaluate(()=>toggleSettingsModal(true));
 await page.evaluate(()=>selectArenaSettingsTab('classes',false));
 const section=page.locator('#arenaBalancePanel');if(!await section.evaluate(n=>n.open))await section.locator('> summary').click();
 const data=page.locator('#arenaClassData');if(!await data.evaluate(n=>n.open))await data.locator('> summary').click();
};
const assertBalanceCard=async()=>{
 const data=await page.evaluate(()=>{
  const snapshot=getArenaBalanceSnapshot(activeMode,document.getElementById('arenaBalanceProfile').value),pair=[arenaBalanceSelectedClass,arenaBalanceRivalClass],rows=pair.map(key=>snapshot.rows.find(r=>r.key===key));
  const points=key=>document.querySelector(`#arenaBalanceDetail [data-polygon="${key}"]`).getAttribute('points').split(' ').map(p=>Math.hypot(...p.split(',').map(Number))/100);
  return {pair,picked:['a','b'].map(slot=>[...document.querySelectorAll(`[data-balance-slot="${slot}"][aria-pressed="true"]`)].map(n=>n.dataset.balancePick).join()),picks:document.querySelectorAll('[data-balance-pick]').length,
   shown:[...document.querySelectorAll('#arenaBalanceDetail [data-balance-stat]')].map(n=>[n.dataset.balanceStat,...[...n.querySelectorAll('dd span')].map(v=>v.textContent)]),expected:ARENA_BALANCE_STATS.map(stat=>[stat,...rows.map(row=>arenaBalanceStat(row,stat).text)]),
   corners:pair.map(points),levels:rows.map(row=>ARENA_BALANCE_STATS.map(stat=>arenaBalanceLevel(snapshot.rows,row,stat))),
   table:[...document.querySelectorAll('tr[data-balance-class]')].map(tr=>[...tr.querySelectorAll('[data-balance-cell]')].map(n=>n.textContent)),tableExpected:snapshot.rows.map(r=>ARENA_BALANCE_STATS.map(stat=>arenaBalanceStat(r,stat).text.replace(/ HP$/,'')))};
 });
 assert.notEqual(data.pair[0],data.pair[1]);assert.deepEqual(data.picked,data.pair);assert.equal(data.picks,14);assert.deepEqual(data.shown,data.expected);assert.deepEqual(data.table,data.tableExpected);
 data.corners.forEach((corners,i)=>{assert.equal(corners.length,8);corners.forEach((reach,k)=>assert.ok(reach<=1.001&&Math.abs(reach-data.levels[i][k])<.01,JSON.stringify([data.pair[i],k,reach])));});
};
await check('Balance inspection compares actual damage in all modes on a common scale without changing the match',async()=>{
 await openBalance();await page.waitForTimeout(400); // let the settings drawer finish resizing the stage
 const before=await state(),beforeRects=await rects();
 const values=[52,50,68,52,58,54,53]; // v1.57 · one sheet for the three modes, so there is no mode to choose
 assert.equal(await page.locator('#arenaBalanceMode').isVisible(),false);
 for(const mode of ['1v1','smash','iso']){
  assert.deepEqual(await page.evaluate(mode=>getArenaBalanceSnapshot(mode).rows.map(r=>r.special),mode),values,mode);
  assert.deepEqual(await page.locator('[data-balance-value="special"]').evaluateAll(ns=>ns.map(n=>Number(n.dataset.hp))),values);
  assert.deepEqual(await page.locator('[data-balance-value="basic"]').evaluateAll(ns=>ns.map(n=>Number(n.dataset.hp))),[13,12,13,12,12,13,12]);
  await assertBalanceCard();
 }
 await page.locator('[data-balance-slot="a"][data-balance-pick="esmeralda"]').click();
 assert.equal(await page.locator('.arena-balance-row.is-selected').count(),1);assert.match(await page.locator('#arenaBalanceDetail').innerText(),/Enredadera/);
 assert.equal(await page.evaluate(()=>document.activeElement?.dataset.balancePick),'esmeralda');
 const after=await state();assert.equal(after.paused,before.paused);assert.ok(after.simulationTick>=before.simulationTick);assert.deepEqual({...after,simulationTick:before.simulationTick,droppedTimeMs:before.droppedTimeMs},before,"match state; dropped frame time is a wall-clock counter");assert.deepEqual(await rects(),beforeRects);assert.match(await page.locator('#arenaBalancePanel').innerText(),/Las siete, lado a lado/);
});
await check('Choosing different numbers in each mode shows the mode picker, its numbers, its measured matches and what the powers really do',async()=>{
 await openRuleSettings('arenaClassNumbers');await page.locator('#arenaClassNumbers').selectOption('mode');await openBalance();
 const specials=()=>page.locator('[data-balance-value="special"]').evaluateAll(ns=>ns.map(n=>Number(n.dataset.hp)));
 for(const [mode,values] of Object.entries({'1v1':[52,42,66,50,58,56,56],smash:[50,54,80,36,46,52,45],iso:[44,56,70,32,42,50,34]})){
  await page.locator('#arenaBalanceMode').selectOption(mode);assert.deepEqual(await specials(),values,mode);
 }
 const real=await page.evaluate(()=>{
  const was=[activeMode,fighters,gameState,isGamePaused];activeMode='iso';gameState='COMBAT';
  const actor=new Fighter('@mode_actor','tiktok',false,'trueno');actor.x=240;actor.y=250;actor.facing=1;actor.activeSpecialFactor=1;
  const rivals=[0,1,2,3].map(i=>{const f=new Fighter('@mode_'+i,'tiktok',false,'trueno');f.x=270+i*8;f.y=250;return f;});fighters=[actor,...rivals];
  executeFighterSkill(actor,'!trueno');const hit=rivals.map(f=>f.maxHp-f.hp);[activeMode,fighters,gameState,isGamePaused]=was;
  return {hit,wins:document.querySelector('[data-balance-win="kame"] dd').textContent};
 });
 assert.deepEqual(real.hit,[32,16,8,0]);assert.ok(real.wins.includes('%'));
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(ARENA_COMBAT_RULES_KEY)).classNumbers),'mode');
 await shot('balance-by-mode');
 await page.evaluate(()=>{setArenaCombatRule('classNumbers','fixed');document.getElementById('arenaBalanceMode').value='current';refreshArenaBalancePanel(true);});
 assert.deepEqual(await specials(),[52,50,68,52,58,54,53]);assert.equal(await page.locator('#arenaBalanceMode').isVisible(),false);
});
await check('The class table reflects round damage, blocked specials and class restrictions while the nominal profile stays available',async()=>{
 await page.locator('#arenaBalanceProfile').selectOption('round');
 await page.evaluate(()=>setArenaCombatRule('damage',1.25));
 assert.equal(await page.locator('[data-balance-class="kame"] [data-balance-value="basic"]').getAttribute('data-hp'),'16');
 assert.equal(await page.locator('[data-balance-class="kame"] [data-balance-value="special"]').getAttribute('data-hp'),'65');
 await page.evaluate(()=>setArenaCombatRule('powerMode','noSpecials'));
 assert.equal(await page.locator('[data-balance-value="special"]').evaluateAll(ns=>ns.every(n=>n.dataset.hp==='0')),true);
 await page.evaluate(()=>setArenaCombatRule('classRule','kame'));
 assert.equal(await page.locator('[data-balance-class="ninja"] [data-balance-value="basic"]').getAttribute('data-hp'),'0');
 await page.locator('#arenaBalanceProfile').selectOption('nominal');
 assert.equal(await page.locator('[data-balance-class="ninja"] [data-balance-value="special"]').getAttribute('data-hp'),'50');
 await page.evaluate(()=>resetArenaCombatRules());
});
await check('The class card keeps valid bars, also with zero damage, without consuming combat randomness',async()=>{
 await assertBalanceCard();
 await page.locator('#arenaBalanceProfile').selectOption('round');
 await page.evaluate(()=>{setArenaCombatRule('damage',3);setArenaCombatRule('powerMode','noSpecials');setArenaCombatRule('classRule','titan');});
 await assertBalanceCard();assert.equal(await page.locator('[data-balance-value="special"]').evaluateAll(ns=>ns.every(n=>n.dataset.hp==='0')),true);
 const stable=await page.evaluate(()=>{
  const random=Math.random,before=JSON.stringify({state:ArenaLive.getState(),fighters:ArenaLive.getFighters()});let reads=0;
  Math.random=()=>{reads++;return random();};try{refreshArenaBalancePanel(true);}finally{Math.random=random;}
  return {reads,unchanged:before===JSON.stringify({state:ArenaLive.getState(),fighters:ArenaLive.getFighters()})};
 });assert.deepEqual(stable,{reads:0,unchanged:true});
 await page.evaluate(()=>resetArenaCombatRules());await page.locator('#arenaBalanceProfile').selectOption('nominal');
});
await check('The balance menu stays readable in Stream, retains the selected menu and leaves both OBS crops stable',async()=>{
 await page.evaluate(()=>toggleSettingsModal(false));await page.setViewportSize({width:3440,height:1440});
 await page.locator('#btnFullscreenDual').click();await page.waitForFunction(()=>document.fullscreenElement?.id==='broadcastStageSection');
 await streamClick('arenaDualSettingsBtn');await openBalance();const before=await rects();
 await page.locator('[data-balance-slot="a"][data-balance-pick="titan"]').click();
 assert.equal((await state()).settingsOpen,true);assert.deepEqual(await rects(),before);
 assert.equal(await page.locator('#arenaBalancePanel').evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
 assert.equal(await page.locator('#arenaVersionInfo').isVisible(),true);await shot('balance-stream');
 await page.locator('#arenaStreamClose').click();assert.equal((await state()).paused,false);assert.deepEqual(await rects(),before);
});
await check('The class card shows the speed, push, reach and toughness that the engine uses, for every class and mode',async()=>{
 await openBalance();
 for(const mode of ['1v1','smash','iso']){
  for(const key of ['kame','ninja','titan','trueno','esmeralda','bushido','guardian']){await page.locator(`[data-balance-slot="a"][data-balance-pick="${key}"]`).click();await assertBalanceCard();}
  const reach=await page.evaluate(mode=>{
   const was=activeMode;activeMode=mode;
   try{return CLASS_KEY_ORDER.map(key=>{
    const f=new Fighter('@reach_'+key,'tiktok',false,key),o=new Fighter('@far','tiktok',false,'kame');f.x=300;f.y=o.y=250;f.facing=1;
    const range=arenaPowerRange(key),hits=distance=>{o.x=300+distance;return arenaPowerReaches(f,o,'forward');};
    return [key,range===null?hits(660):hits(range-1)&&!hits(range+1)];
   });}finally{activeMode=was;}
  },mode);
  assert.deepEqual(reach.filter(([,ok])=>!ok),[],mode);
 }
 assert.equal(await page.locator('#arenaBalanceBody').evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);await shot('balance-body');
});
await check('Every rival and mode in the chart agrees with real basic and special damage for all seven classes',async()=>{
 await page.evaluate(()=>{toggleSettingsModal(true);isGamePaused=true;arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};soundEnabled=false;});await openBalance();
 await page.locator('#arenaBalanceProfile').selectOption('nominal');
 const before=await rects();
 for(const mode of ['1v1','smash','iso'])for(const rival of ['kame','ninja','titan','trueno','esmeralda','bushido','guardian']){
  await page.locator(`[data-balance-slot="b"][data-balance-pick="${rival}"]`).click();
  const measured=await page.evaluate(({mode,rival})=>{
   activeMode=mode;gameState='COMBAT';isGamePaused=true;
   return CLASS_KEY_ORDER.map(key=>{
    const actor=new Fighter('@rival_'+key,'tiktok',false,key),target=new Fighter('@opponent','tiktok',false,rival);
    actor.x=300;actor.y=250;actor.facing=1;actor.critChance=0;actor.activeSpecialFactor=1;actor.attackCooldown=0;target.x=330;target.y=250;target.hp=target.maxHp=10000;
    fighters=[actor,target];isGamePaused=false;performMeleeAttack(actor);arenaSimulationTick+=2;resolveMeleeAttacks();isGamePaused=true;const base=10000-target.hp;
    target.hp=10000;executeFighterSkill(actor,CLASS_COMMANDS[key].powers[0]);
    return {base,special:10000-target.hp};
   });
  },{mode,rival});
  assert.deepEqual(await page.evaluate(([mode,rival])=>getArenaBalanceSnapshot(mode,'nominal',rival).rows.map(r=>({base:r.base,special:r.special})),[mode,rival]),measured);
  await assertBalanceCard();
  assert.equal((await state()).settingsOpen,true);assert.deepEqual(await rects(),before);
 }
 const pick=(slot,key)=>page.locator(`[data-balance-slot="${slot}"][data-balance-pick="${key}"]`).click(),links=()=>page.locator('[data-balance-link]').evaluateAll(ns=>ns.map(n=>n.textContent));
 await pick('b','titan');await pick('a','kame');assert.deepEqual(await links(),['Le pega +10 % a Titán','Le pega −10 % a Guerrero']);
 await pick('a','titan');await assertBalanceCard();assert.deepEqual(await links(),['Le pega −10 % a Guerrero','Le pega +10 % a Titán']);
 await pick('b','bushido');assert.deepEqual(await links(),['Sin rivalidad','Sin rivalidad']);await pick('a','kame');
 assert.match(await page.locator('#arenaBalanceRivalries').innerText(),/Guerrero.*Titán.*Rayo.*Espíritu.*Shinobi.*Guardián.*Bushido.*Guerrero/);
 for(const lang of ['es','en','fr','de','zh','ja','pt','it']){
  await page.evaluate(lang=>setLanguage(lang),lang);
  const texts=await page.locator('#arenaBalanceDetail :is(dt,dd span,p,h4),#arenaBalanceChart span,[data-balance-win] :is(dt,span)').allTextContents();assert.ok(texts.length===59&&texts.every(t=>t.trim()&&!/undefined|null|NaN/.test(t)),lang+JSON.stringify(texts));
  assert.deepEqual(await page.evaluate(()=>{const box=n=>n.getBoundingClientRect(),out=[];for(const chart of document.querySelectorAll('#arenaBalancePanel .arena-polygon')){const c=box(chart),labels=[...chart.querySelectorAll('dl>div')];labels.forEach((n,i)=>{const a=box(n);if(a.left<c.left-14||a.right>c.right+14)out.push('fuera '+n.textContent);for(const m of labels.slice(i+1)){const b=box(m);if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)out.push(n.textContent+' × '+m.textContent);}});}return out;}),[],lang);
  assert.equal(await page.locator('[data-balance-copy]').evaluateAll(ns=>ns.every(n=>n.textContent.trim())),true);
 }
 await page.evaluate(()=>setLanguage('es'));await shot('rivalries-stream');
});
await check('Shinobi prioritize outsiders but damage fellow Shinobi with melee and the spinning sphere, then finish their final',async()=>{
 const result=await page.evaluate(()=>{
  gameState='COMBAT';activeMode='smash';isGamePaused=true;arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};
  const actor=new Fighter('@shinobi_a','tiktok',false,'ninja'),ally=new Fighter('@shinobi_b','tiktok',false,'ninja'),outsider=new Fighter('@outsider','tiktok',false,'titan');
  actor.x=300;actor.y=250;actor.facing=1;actor.critChance=0;actor.activeSpecialFactor=1;actor.attackCooldown=0;ally.x=320;ally.y=250;outsider.x=322;outsider.y=250;
  fighters=[actor,ally,outsider];const preferred=findPreferredCombatTarget(actor).id===outsider.id;
  executeFighterSkill(actor,'!rasen');const allySpared=ally.hp===ally.maxHp,outsiderHit=outsider.hp===outsider.maxHp-50;
  outsider.eliminated=true;const finalTarget=findPreferredCombatTarget(actor).id===ally.id;
  isGamePaused=false;performMeleeAttack(actor);arenaSimulationTick+=2;resolveMeleeAttacks();isGamePaused=true;const basic=ally.maxHp-ally.hp;
  executeFighterSkill(actor,'!rasen');const special=ally.maxHp-basic-ally.hp;
  ally.hp=1;executeFighterSkill(actor,'!rasen');
  return {preferred,allySpared,outsiderHit,finalTarget,basic,special,ended:ally.eliminated&&fighters.filter(f=>!f.eliminated).length===1};
 });assert.deepEqual(result,{preferred:true,allySpared:true,outsiderHit:true,finalTarget:true,basic:12,special:50,ended:true});
});
await check('Shinobi choose a nearby Shinobi over a far outsider, preferring other classes only within the 15 percent distance margin',async()=>{
 const rows=await page.evaluate(()=>{
  arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};isGamePaused=true;koSequenceActive=false;
  return ['1v1','smash','iso'].flatMap(mode=>[450,333].map(outsideX=>{
   gameState='COMBAT';activeMode=mode;
   const actor=new Fighter('@local_shinobi','tiktok',false,'ninja'),ally=new Fighter('@local_ally','tiktok',false,'ninja'),outsider=new Fighter('@local_titan','tiktok',false,'titan');
   actor.x=300;actor.y=250;actor.facing=1;actor.critChance=0;actor.activeSpecialFactor=1;actor.attackCooldown=0;
   ally.x=330;ally.y=250;ally.hp=ally.maxHp=10000;outsider.x=outsideX;outsider.y=250;outsider.hp=outsider.maxHp=10000;
   fighters=[actor,ally,outsider];const chosen=findPreferredCombatTarget(actor);
   isGamePaused=false;performMeleeAttack(actor);arenaSimulationTick+=2;resolveMeleeAttacks();isGamePaused=true;const basic=[10000-ally.hp,10000-outsider.hp];
   ally.hp=outsider.hp=10000;executeFighterSkill(actor,'!rasen');
   return {mode,far:outsideX===450,chosen:chosen.id===ally.id?'shinobi':'titan',basic,special:[10000-ally.hp,10000-outsider.hp],native:ARENA_CLASS_BALANCE[mode].ninja.damage};
  }));
 });
 for(const r of rows){assert.equal(r.chosen,r.far?'shinobi':'titan');assert.deepEqual(r.basic,r.far?[12,0]:[0,12]);assert.deepEqual(r.special,r.far?[r.native,r.native]:[0,r.native]);}
 assert.deepEqual(await page.evaluate(()=>ArenaLive.getCombatTargetRules()),{shinobiSimilarDistancePercent:15,warriorSimilarDistancePercent:25});
 assert.equal(await page.evaluate(()=>Object.isFrozen(ArenaLive.getCombatTargetRules())),true);
 await page.evaluate(()=>{toggleSettingsModal(true);refreshArenaBalancePanel(true);});
 for(const lang of ['es','en','fr','de','zh','ja','pt','it']){
  await page.evaluate(lang=>setLanguage(lang),lang);
  const policy=await page.evaluate(()=>CLASS_KEY_ORDER.map(arenaClassPolicyText).join(' · '));assert.ok(/15|25/.test(policy),policy);assert.doesNotMatch(policy,/\{distance\}|undefined/);
 }
 await page.evaluate(()=>setLanguage('es'));
});
await check('Autonomous Shinobi pursuit follows the local-distance rule in Duel, Smash and Arena',async()=>{
 const rows=await page.evaluate(()=>{
  arenaRoundRevision++;koSequenceActive=false;autoChatEnabled=false;autoAttackEnabled=true;
  arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};gamePace=slowMoFactor=1;
  return ['1v1','smash','iso'].flatMap(mode=>[300,345].map(outsideX=>{
   gameState='COMBAT';activeMode=mode;isGamePaused=false;
   const actor=new Fighter('@pursuit','tiktok',false,'ninja'),ally=new Fighter('@pursuit_ally','tiktok',false,'ninja'),outsider=new Fighter('@pursuit_titan','tiktok',false,'titan');
   fighters=[actor,ally,outsider];actor.x=400;ally.x=450;outsider.x=outsideX;
   for(const f of fighters){f.y=mode==='iso'?320:WORLD_H*.79-f.radius;f.z=f.vz=f.vx=f.vy=0;f.onGround=true;f.attackCooldown=f.aiSpecialCooldown=100000;}
   arenaDuelHitstop=0; // v0.80: a hit pause left by the previous check would hold this one tick
   setArenaRandomSeed(4521); // v1.13: by chance a bot guards or dashes instead of walking; the same seed keeps it walking
   updatePhysicsAndAI();isGamePaused=true;
   return {mode,far:outsideX===300,direction:Math.sign(actor.vx),facing:actor.facing};
  }));
 });
 for(const r of rows){assert.equal(r.direction,r.far?1:-1,r.mode);assert.equal(r.facing,r.far?1:-1,r.mode);}
});
await check('The class card and the table stay readable across eight languages, mobile width and the narrow Stream column',async()=>{
 await page.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen();toggleSettingsModal(false);isGamePaused=true;});
 // exitFullscreen can resolve before the fullscreenchange handler has restored
 // the preparation workspace. Wait before opening a modal in its former host.
 await page.waitForFunction(()=>!document.fullscreenElement&&arenaWorkspace.mode==='preparation'&&!arenaDualWasFullscreen);
 await page.setViewportSize({width:1366,height:900});await openBalance();
 const fits=async()=>{
  const result=await page.evaluate(()=>{
   const card=document.getElementById('arenaBalanceDetail'),picker=document.getElementById('arenaBalanceChart'),body=document.getElementById('arenaBalanceBody');
   return {overflow:[card,picker,body].map(n=>n.scrollWidth>n.clientWidth+1),empty:[...card.querySelectorAll('dt,dd span,h4,p'),...body.querySelectorAll('th,td'),...picker.querySelectorAll('span')].filter(n=>!n.textContent.trim()||/undefined|null|NaN/.test(n.textContent)).length};
  });
  assert.deepEqual(result,{overflow:[false,false,false],empty:0});await assertBalanceCard();
 };
 for(const lang of ['es','en','fr','de','zh','ja','pt','it']){await page.evaluate(lang=>setLanguage(lang),lang);await fits();}
 await page.evaluate(()=>setLanguage('es'));await shot('class-card-desktop');
 await page.setViewportSize({width:320,height:800});await page.waitForTimeout(400);await fits();await shot('class-card-mobile');
 await page.evaluate(()=>toggleSettingsModal(false));await page.setViewportSize({width:1720,height:900});
 await page.locator('#btnFullscreenDual').click();await page.waitForFunction(()=>document.fullscreenElement?.id==='broadcastStageSection');await streamClick('arenaDualSettingsBtn');await openBalance();
 await page.evaluate(()=>document.getElementById('broadcastStageSection').style.setProperty('--arena-stream-width','180px'));
 await page.waitForTimeout(400);await fits();
 const before=await rects();await page.locator('[data-balance-slot="a"][data-balance-pick="esmeralda"]').click();assert.deepEqual(await rects(),before);assert.equal((await state()).settingsOpen,true);await shot('class-card-stream-narrow');
 await page.evaluate(()=>document.getElementById('broadcastStageSection').style.removeProperty('--arena-stream-width'));
});
await check('The panel picks the Host class through the one original selector',async()=>{
 const menu=page.locator('#btnProtaClassMenu'),select=page.locator('#arenaDesktopQuickPanel #protagonistClassSelect');
 assert.equal(await menu.count(),0);
 assert.equal(await select.locator('option').count(),7);
 await page.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen();toggleSettingsModal(false);arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};openLobby(true);});
 await page.waitForFunction(()=>!document.fullscreenElement);
 await page.locator(deck('host-class')).selectOption('ninja');
 await page.evaluate(()=>joinAsStreamer());
 const chosen=await page.evaluate(()=>fighters.find(f=>f.isStreamer)?.archetypeKey);
 assert.equal(chosen,'ninja');
 await page.locator(deck('host-class')).selectOption('trueno');
 assert.equal(await page.evaluate(()=>fighters.find(f=>f.isStreamer)?.archetypeKey),'trueno');
 await page.evaluate(()=>{isGamePaused=false;startCombatFromLobby();});
 await page.locator(deck('host-class')).selectOption('titan');
 assert.equal(await page.evaluate(()=>fighters.find(f=>f.isStreamer)?.archetypeKey),'titan');
 await page.locator(deck('host-class')).selectOption('kame'); // real 480-frame combat class cooldown
 assert.equal(await select.inputValue(),'titan');
 assert.equal(await page.evaluate(()=>fighters.find(f=>f.isStreamer)?.archetypeKey),'titan');
 await page.evaluate(()=>{isGamePaused=true;});
});
await check('TikTok tap can admit in lobby and in combat without duplicating or bypassing the 128-player cap',async()=>{
 const admission=await page.evaluate(()=>{
  openLobby(true);arenaCombatRules.maxPlayers=128;
  const before=fighters.length;
  const first=ArenaLive.joinOnTap({username:'@live_fan',platformKey:'tiktok'});
  const again=ArenaLive.joinOnTap({username:'@live_fan',platformKey:'tiktok'});
  const found=fighters.filter(f=>f.name.toLowerCase()==='@live_fan'&&f.platformKey==='tiktok').length;
  const rosterAfter=fighters.length;
  applyPlayerCountPreset(128);
  const fullCount=fighters.length;
  const blocked=ArenaLive.joinOnTap({username:'@overflow_fan',platformKey:'tiktok'});
  gameState='COMBAT';
  const fullCombat=ArenaLive.joinOnTap({username:'@combat_fan',platformKey:'tiktok'});
  arenaCombatRules.maxPlayers=128;
  gameState='LOBBY';applyPlayerCountPreset(2);startCombatFromLobby();
  const late=ArenaLive.joinOnTap({username:'@combat_fan',platformKey:'tiktok'});
  return {first,again,found,rosterAfter,before,blocked,fullCombat,late,fullCount,actual:fighters.length};
 });
 assert.equal(admission.first,true);assert.equal(admission.again,false);
 assert.equal(admission.found,1);assert.equal(admission.rosterAfter,admission.before+1);
 assert.equal(admission.blocked,false);assert.equal(admission.fullCombat,false);assert.equal(admission.late,false);
 assert.equal(admission.fullCount,128);assert.equal(admission.actual,2);
});
await check('Lobby opacity changes both welcome cards and both audience guides',async()=>{
 const values=await page.evaluate(()=>{
  openLobby(true);setArenaHudOpacity(50);
  const output=['16x9','9x16'].map(v=>{
   const host=document.getElementById('viewport'+v);
   return [getComputedStyle(host.querySelector('.arena-onboarding-card')).opacity,
     getComputedStyle(host.querySelector('.arena-audience-guide')).opacity];
  });setArenaHudOpacity(85);return output;
 });
 assert.deepEqual(values,[['0.5','0.5'],['0.5','0.5']]);
});
await check('Final winner card tracks the HUD transparency slider in 16:9 and 9:16',async()=>{
 const result=await page.evaluate(()=>{
   gameState='LOBBY';applyPlayerCountPreset(2);startCombatFromLobby();
   const champion=fighters[0];triggerVictoryScreen(champion);
   const readings=[35,70,100].map(opacity=>{
     setArenaHudOpacity(opacity);
     return ['16','9'].map(sfx=>{
       const overlay=document.getElementById('victoryOverlay'+sfx);
       const card=overlay.querySelector('.arena-victory-card');
       const buttons=card.querySelectorAll('.arena-victory-buttons button');
       return {opacity:getComputedStyle(card).opacity,
          visible:!overlay.classList.contains('hidden'),
          buttons:buttons.length,
          // Desktop keeps operator buttons out of the capture (toolbar + Round card carry them).
          clickable:getComputedStyle(card.querySelector('.arena-victory-buttons')).display==='none',
          winner:!!document.getElementById('victoryWinnerName'+sfx).textContent.trim()};
     });
   });
   setArenaHudOpacity(85);
   return {readings,restored:getComputedStyle(document.querySelector('#viewport9x16 .arena-victory-card')).opacity};
 });
 for(let i=0;i<3;i++){
   for(const row of result.readings[i]){
     assert.equal(row.opacity,['0.35','0.7','1'][i]);
     assert.equal(row.visible,true);assert.equal(row.buttons,2);
     assert.equal(row.clickable,true);assert.equal(row.winner,true);
   }
 }
 assert.equal(result.restored,'0.85');
});
await check('Lobby vote and podium stay clear of the alert strip, fit their slot, and every icon exists',async()=>{
 const r=await page.evaluate(async()=>{
  const wait=ms=>new Promise(done=>setTimeout(done,ms));
  const views=[['16','viewport16x9'],['9','viewport9x16']],cover=(a,b)=>Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))*(Math.min(a.right,b.right)>Math.max(a.left,b.left)?1:0);
  const measure=()=>views.map(([s,id])=>{
   const view=document.getElementById(id).getBoundingClientRect(),node=[...document.querySelectorAll(`#${id} .arena-onboarding-card,#${id} .arena-victory-card`)].find(n=>n.offsetParent);
   const card=node?.getBoundingClientRect(),items=[...document.querySelectorAll('#arenaLiveTicker'+s+' .arena-live-ticker-item')].map(n=>n.getBoundingClientRect());
   return {view:s,card:!!card,rows:items.length,overlap:card?Math.max(0,...items.map(i=>cover(i,card))):0,inside:!!card&&card.top>=view.top-1&&card.bottom<=view.bottom+1};});
  const before=monitorFocus;setMonitorFocus('dual');
  // Wider letters than ours, as on a PC without the Inter font: the strip must still hold.
  const wide=document.createElement('style');wide.textContent='.arena-live-ticker-item{letter-spacing:.08em}';document.head.append(wide);
  setArenaEngageOption('ticker',true);setArenaEngageOption('vote',true);
  clearArenaTicker();openLobby(true);applyPlayerCountPreset(10);isGamePaused=false;
  const names=['@un_nombre_bastante_largo','@maria.gonzalez_2025','@luis'];for(const n of names)ArenaLive.joinOnTap({username:n});
  const alerts=()=>{for(let i=0;i<3;i++)pushArenaTicker({icon:'🎁',name:names[i],text:'Un regalo con un nombre muy largo ×1000 → Leyenda: ¡lluvia de meteoros para todos!',priority:5,tone:'gift',ms:6000});};
  alerts();await wait(350);const lobby=measure();
  startCombatFromLobby();clearArenaTicker();alerts();await wait(350);const combatRows=document.querySelectorAll('#arenaLiveTicker9 .arena-live-ticker-item').length;
  triggerVictoryScreen(fighters.find(f=>!f.eliminated));alerts();await wait(350);const victory=measure();
  clearArenaTicker();openLobby(false);
  const missing=[...document.querySelectorAll('svg use')].map(u=>u.getAttribute('href')).filter(h=>!h||!document.querySelector(h));
  toggleSound();const first=document.getElementById('audioIcon').getAttribute('href');toggleSound();
  wide.remove();setMonitorFocus(before);
  return {lobby,combatRows,victory,missing,first,second:document.getElementById('audioIcon').getAttribute('href')};
 });
 for(const [phase,list] of [['lobby',r.lobby],['victory',r.victory]])for(const v of list){
  assert.ok(v.card,`${phase} ${v.view}: card visible`);assert.equal(v.rows,1,`${phase} ${v.view}: one alert at a time`);
  assert.ok(v.overlap<=1,`${phase} ${v.view}: the alert covers ${v.overlap}px of the card`);assert.ok(v.inside,`${phase} ${v.view}: card inside its view`);
 }
 assert.ok(r.combatRows>1,'combat keeps several alerts');
 assert.deepEqual(r.missing,[]);assert.notEqual(r.first,r.second);
});
await check('Mini fighter select: a viewer picks a class, four other faces pass by and it stops on theirs, in both captures',async()=>{
 const r=await page.evaluate(async()=>{
  const wait=ms=>new Promise(done=>setTimeout(done,ms)),until=async test=>{for(let i=0;i<200&&!test();i++)await wait(40);return test();};
  const boxes=()=>document.querySelectorAll('.arena-pick').length,say=(name,text)=>{chatRateLimits.clear();return processChatCommand(name,'tiktok',text);};
  setArenaEngageOption('picker',true);openLobby(true);applyPlayerCountPreset(4);clearArenaPick();isGamePaused=false;
  const out={quiet:(say('@callado','hola'),boxes())};
  const seen=[],watch=new MutationObserver(()=>{const n=document.querySelector('#arenaPick9 strong');if(n&&seen.at(-1)!==n.textContent)seen.push(n.textContent);});
  watch.observe(document.getElementById('arenaPick9'),{childList:true,subtree:true,characterData:true});
  say('@elige_1','E');await until(()=>boxes()===2);out.both=boxes();out.name=document.querySelector('#arenaPick16 b').textContent;
  await until(()=>document.querySelector('#arenaPick9 .is-done'));watch.disconnect();out.seen=seen;
  const f=fighters.find(f=>f.name==='@elige_1');out.expected=ArenaRender.pixelFighterSkins('esmeralda')[arenaFighterSkin(f)]+' · '+localizedClassName('esmeralda');
  const inside=['16x9','9x16'].map((view,i)=>{const a=document.getElementById('viewport'+view).getBoundingClientRect(),b=document.querySelector('#arenaPick'+['16','9'][i]+' .arena-pick').getBoundingClientRect();return b.left>=a.left&&b.right<=a.right&&b.top>=a.top&&b.bottom<=a.bottom;});
  out.inside=inside;await until(()=>!boxes());out.gone=boxes();
  for(let i=0;i<9;i++)say('@fila_'+i,'S');await until(()=>boxes());out.waiting=arenaPickShow.queue.length;
  setArenaEngageOption('picker',false);out.off=boxes()+arenaPickShow.queue.length;say('@elige_2','T');out.stillOff=boxes()+arenaPickShow.queue.length;
  setArenaEngageOption('picker',true);openLobby(false);return out;
 });
 assert.equal(r.quiet,0,'talking is not choosing');assert.equal(r.both,2);assert.equal(r.name,'@elige_1');
 assert.equal(r.seen.length,5,JSON.stringify(r.seen));assert.equal(new Set(r.seen).size,5);assert.equal(r.seen.at(-1),r.expected);
 assert.deepEqual(r.inside,[true,true]);assert.equal(r.gone,0);assert.ok(r.waiting<=4);assert.equal(r.off,0);assert.equal(r.stillOff,0);
});
await check('A viewer picks a fighter and an outfit by name, keeps them, and goes back to the class with its letter',async()=>{
 const r=await page.evaluate(()=>{
  const say=(name,text)=>{chatRateLimits.clear();return processChatCommand(name,'tiktok',text);},who=name=>fighters.find(f=>f.name===name),worn=f=>[f.archetypeKey,arenaFighterSkin(f),arenaFighterLook(f)].join();
  setArenaEngageOption('picker',true);setRejoinRuleMode('free');openLobby(true);applyPlayerCountPreset(4);clearArenaPick();isGamePaused=false;const out={};
  say('@nombre_1','kenji shogun');out.joined=worn(who('@nombre_1'));out.picker=arenaPickShow.queue.length+(arenaPickShow.active?1:0);
  const id=viewerIdentityKey('@nombre_1','tiktok');out.saved=JSON.stringify([viewerProfiles.get(id).skin,viewerProfiles.get(id).look]);
  loadViewerProfiles();out.reloaded=worn(who('@nombre_1'));
  out.gift=giveArenaNightLook(who('@nombre_1'),2);say('@nombre_1','Hana');out.other=worn(who('@nombre_1'));giveArenaNightLook(who('@nombre_1'),2);out.dressed=worn(who('@nombre_1'));
  say('@nombre_1','Lobo rojo');out.outfit=worn(who('@nombre_1'));say('@nombre_1','B');out.letter=worn(who('@nombre_1'));
  say('@nombre_1','Leo 4');startCombatFromLobby();isGamePaused=false;who('@nombre_1').classChangeCooldown=0;say('@nombre_1','Rin');say('@nombre_1','Zumbo');out.cooldown=worn(who('@nombre_1'));
  isGamePaused=true;arenaAudienceQueue.length=0;say('@nombre_2','Silva 2');out.waiting=arenaAudienceQueue.length;isGamePaused=false;arenaNextQueueTick=0;drainArenaAudienceQueue();out.after=who('@nombre_2')&&worn(who('@nombre_2'));
  viewerProfiles.delete(id);viewerProfiles.delete(viewerIdentityKey('@nombre_2','tiktok'));arenaNamedPicks.clear();openLobby(false);return out;
 });
 assert.deepEqual(r,{joined:'bushido,0,4',picker:1,saved:'[0,4]',reloaded:'bushido,0,4',gift:false,other:'bushido,1,0',dressed:'bushido,1,2',outfit:'kame,3,2',letter:'bushido,0,0',cooldown:'ninja,0,0',waiting:1,after:'esmeralda,0,2'});
});
await check('In the lobby, whoever waits in the stands picks by name and every bot writes the comment of its own fighter',async()=>{
 const r=await page.evaluate(async()=>{
  const wait=ms=>new Promise(done=>setTimeout(done,ms)),say=(name,text)=>{chatRateLimits.clear();return processChatCommand(name,'tiktok',text);},worn=f=>[f.archetypeKey,arenaFighterSkin(f),arenaFighterLook(f)].join();
  const before={stands:arenaEngage.stands,chat:autoChatEnabled},feed=()=>[...document.querySelectorAll('#chatFeed>*')].map(n=>n.textContent),out={};
  setArenaEngageOption('picker',true);setRejoinRuleMode('free');openLobby(true);applyPlayerCountPreset(4);clearArenaStands();clearArenaPick();setArenaEngageOption('stands',true);autoChatEnabled=true;isGamePaused=true;arenaBotAskAt=0;
  isGamePaused=false;arenaStands.next=arenaSimulationTick+6000;
  say('@sentado','Selene');const seat=arenaStandsSeatOf('@sentado','tiktok');out.seated=!!seat&&worn(seat.f);
  const turn=arenaStands.queue.indexOf(seat);say('@sentado','kenji 4');out.changed=worn(seat.f)+arenaStands.queue.indexOf(seat)===worn(seat.f)+turn&&worn(seat.f);
  for(let i=0;i<100&&!document.querySelector('.arena-pick');i++)await wait(40);out.shown=document.querySelector('.arena-pick b')?.textContent;
  document.getElementById('chatFeed').replaceChildren();
  lastAutoAudienceAt=Date.now()+60000; // nobody chats meanwhile: 1 in 25 lines of a bot in the lobby is another fighter, and then it no longer wears its own
  const bots=[joinArenaBot(),joinArenaBot(),joinArenaBot()];out.quiet=feed().length;out.queued=arenaPickShow.queue.filter(e=>arenaFighterIsBot(e.f)).length;await wait(2600);
  const lines=feed();out.wrote=bots.map(f=>{const text=arenaFighterChatName({classKey:f.archetypeKey,skin:arenaFighterSkin(f),look:arenaFighterLook(f)}),cast=arenaBotProfile(f);
   return cast.skin===arenaFighterSkin(f)&&cast.look===arenaFighterLook(f)&&lines.filter(line=>line.includes(getFighterDisplayName(f))&&line.trim().endsWith(text)).length;});
  out.behind=arenaPickShow.queue.filter(e=>arenaFighterIsBot(e.f)).length;
  lastAutoAudienceAt=Date.now();autoChatEnabled=false;out.off=askArenaBotFighter(bots[0]);autoChatEnabled=before.chat;
  arenaStands.next=0;for(let i=0;i<200&&!fighters.includes(seat.f);i++)await wait(40);out.entered=fighters.includes(seat.f)&&worn(seat.f);
  setArenaEngageOption('stands',before.stands);clearArenaStands();clearArenaPick();viewerProfiles.delete(viewerIdentityKey('@sentado','tiktok'));arenaNamedPicks.clear();openLobby(true);applyPlayerCountPreset(4);openLobby(false);return out;
 });
 assert.deepEqual(r,{seated:'esmeralda,1,0',changed:'bushido,0,4',shown:'@sentado',quiet:0,queued:0,wrote:[1,1,1],behind:0,off:false,entered:'bushido,0,4'});
});
await check('LIVE engagement: gift tiers, alert strip, spotlight, camera focus, phase guide and clean capture',async()=>{
 const r=await page.evaluate(async()=>{
  const wait=ms=>new Promise(done=>setTimeout(done,ms));
  setArenaEngageOption('ticker',true);setArenaEngageOption('spotlight',true);setArenaEngageOption('camera',true);setArenaEngageOption('welcome',true);
  clearArenaTicker();openLobby(true);applyPlayerCountPreset(6);
  const out={lobbyPhase:document.getElementById('arenaAudienceGuide9').dataset.phase,lobbySeconds:lobbyCountdown,
    tools:getComputedStyle(document.querySelector('#viewport16x9 .arena-onboarding-tools')).display};
  setRejoinRuleMode('free');startCombatFromLobby();isGamePaused=false;
  out.combatPhase=document.getElementById('arenaAudienceGuide16').dataset.phase;
  const names=['@rosa_1','@lion_2','@share_3'];for(const n of names)ArenaLive.joinOnTap({username:n});
  const [a,b,c]=names.map(n=>fighters.find(f=>f.name===n));
  const hp=a.maxHp;a.hp=Math.round(hp*.5);
  out.t1=ArenaLive.support({eventType:'gift',targetId:a.id,giftName:'Rose',diamonds:1,repeatCount:5});
  out.t1Hp=a.hp>Math.round(hp*.5)&&a.hp<hp;out.t1Berserk=a.berserkTimer>0;
  b.energy=0;out.t2=ArenaLive.support({eventType:'gift',targetId:b.id,giftName:'Doughnut',diamonds:30,repeatCount:1});
  out.t2Energy=b.energy;out.t2Cast=!!b.castingSkill;
  out.t3=ArenaLive.support({eventType:'gift',targetId:c.id});out.t3Berserk=c.berserkTimer>0;
  out.spot=[a,b,c].every(f=>(f.spotlightUntil||0)>arenaSimulationTick);
  out.focus=arenaCameraFocus.queue.length+(arenaCameraFocus.current?1:0)>0;
  await wait(80);
  out.ticker=[...document.querySelectorAll('#arenaLiveTicker9 .arena-live-ticker-item')].map(n=>n.textContent);
  out.ticker16=document.querySelectorAll('#arenaLiveTicker16 .arena-live-ticker-item').length;
  const other=fighters.find(f=>!f.eliminated&&f.archetypeKey!=='kame'&&!f.isStreamer&&f.name!==a.name);
  const n=floatingTexts.length;chatRateLimits.clear();processChatCommand(other.name,other.platformKey,'!kame');
  out.reject=floatingTexts.slice(n).map(t=>t.text).join('|');
  triggerVictoryScreen(fighters.find(f=>!f.eliminated));
  out.victoryPhase=document.getElementById('arenaAudienceGuide9').dataset.phase;
  out.next=document.querySelector('#arenaAudienceGuide9 .arena-guide-next').textContent;
  out.victorySeconds=victoryCountdown;
  setArenaEngageOption('ticker',false);out.cleared=document.querySelectorAll('.arena-live-ticker-item').length;
  setArenaEngageOption('ticker',true);out.saved=JSON.parse(localStorage.getItem('arenaLiveEngageV1')).lobbySeconds;
  openLobby(false);
  return out;
 });
 assert.equal(r.lobbyPhase,'LOBBY');assert.equal(r.lobbySeconds,90);assert.equal(r.tools,'none');
 assert.equal(r.combatPhase,'COMBAT');
 assert.ok(r.t1&&r.t1Hp&&!r.t1Berserk,'Chispa heals a little without fury');
 assert.ok(r.t2&&r.t2Energy<=100&&r.t2Cast,'Poder casts the class special at once');
 assert.ok(r.t3&&r.t3Berserk,'a gift without coin value keeps the classic fury');
 assert.ok(r.spot&&r.focus);
 assert.ok(r.ticker.some(t=>t.includes('@rosa_1')&&t.includes('Rose ×5')),JSON.stringify(r.ticker));
 assert.ok(r.ticker16>=1);
 assert.match(r.reject,/Tu poder: P/);
 assert.equal(r.victoryPhase,'VICTORY');assert.match(r.next,/QUÉDATE.*NUEVA RONDA/);assert.equal(r.victorySeconds,10);
 assert.equal(r.cleared,0);assert.equal(r.saved,90);
});
await check('Reasons to stay: lobby vote, round modifier, Top of the night, crown bonus, tap bar and !apoyo',async()=>{
 const r=await page.evaluate(()=>{
  for(const k of ['top','crown','hype','vote','ticker'])setArenaEngageOption(k,true);
  setArenaEngageOption('hypeGoal',100);setArenaEngageOption('bossVote',false);resetArenaSession();clearArenaTicker();
  setRejoinRuleMode('3_lives');openLobby(true);applyPlayerCountPreset(4);isGamePaused=false;
  const names=['@v_ana','@v_beto','@v_caro'];
  names.forEach((n,i)=>{chatRateLimits.clear();processChatCommand(n,'tiktok',i===0?'1':'2');});
  const out={counts:[...arenaVote.counts],options:[...arenaVote.options]};
  const lobbyVote=document.querySelector('#lobbyOverlay9 .arena-lobby-vote');out.voteShown=!!lobbyVote&&!lobbyVote.hidden;
  startCombatFromLobby();isGamePaused=false;
  out.mod=arenaRoundModKey;out.modDamage=arenaRoundMod.damage;
  const [ana,beto,caro]=names.map(n=>fighters.find(f=>f.name===n));
  handleFighterKO(caro,ana);
  for(const f of fighters)if(f!==ana&&!f.eliminated)f.eliminated=true;
  triggerVictoryScreen(ana);
  out.champion=arenaSession.champion?.name;out.victoryLine=document.querySelector('#viewport16x9 .arena-victory-session').textContent;
  openLobby(false);
  out.modReset=arenaRoundModKey;
  out.top=[...document.querySelectorAll('#lobbyOverlay16 .arena-session-top li')].map(n=>n.textContent);
  startCombatFromLobby();isGamePaused=false;
  const a2=fighters.find(f=>f.name==='@v_ana'&&!f.eliminated),b2=fighters.find(f=>f.name==='@v_beto'&&!f.eliminated);
  const before=arenaSession.players.get(viewerIdentityKey('@v_beto','tiktok')).points;
  handleFighterKO(a2,b2);
  out.dethroneBonus=arenaSession.players.get(viewerIdentityKey('@v_beto','tiktok')).points-before;
  for(let i=0;i<3;i++)ArenaLive.support({eventType:'taps',targetId:b2.id,tapCount:40});
  out.hypeFired=arenaHype.fired;out.hypeGoal=arenaHype.goal;
  b2.energy=0;chatRateLimits.clear();out.support=processChatCommand('@v_ana','tiktok','!apoyo @v_beto');out.supportEnergy=b2.energy;
  chatRateLimits.clear();out.supportAgain=processChatCommand('@v_ana','tiktok','!apoyo @v_beto');
  out.saved=JSON.parse(localStorage.getItem('arenaLiveSessionTopV1')).players.length;
  setArenaEngageOption('hypeGoal',300);setArenaEngageOption('bossVote',true);openLobby(false);
  return out;
 });
 assert.deepEqual(r.counts,[1,2]);assert.equal(r.voteShown,true);
 assert.equal(r.mod,r.options[1]);assert.equal(r.modReset,'normal');
 assert.equal(r.champion,'@v_ana');assert.match(r.victoryLine,/#1/);
 assert.ok(r.top.length>=1&&r.top[0].includes('@v_ana'),JSON.stringify(r.top));
 assert.equal(r.dethroneBonus,400,'100 for the K.O. plus 300 for the crown');
 assert.ok(r.hypeFired>=1&&r.hypeGoal>100);
 assert.equal(r.support,true);assert.ok(r.supportEnergy>=15);assert.equal(r.supportAgain,false,'8 s cooldown per supporter');
 assert.ok(r.saved>=3);
});
await check('The texts inform and invite without covering the arena, and only offer what works right now',async()=>{
 const r=await page.evaluate(async()=>{
  const wait=ms=>new Promise(done=>setTimeout(done,ms)),before=monitorFocus;setMonitorFocus('dual');clearInterval(arenaInvite.timer);
  for(const k of ['teams','season','top','crown','vote','hype','ranks'])setArenaEngageOption(k,true);
  const covered=()=>['16x9','9x16'].map(v=>{const view=document.getElementById('viewport'+v).getBoundingClientRect(),card=[...document.querySelectorAll(`#viewport${v} .arena-onboarding-card,#viewport${v} .arena-victory-card`)].find(n=>n.offsetParent).getBoundingClientRect(),guide=document.querySelector(`#viewport${v} .arena-audience-guide`).getBoundingClientRect();return {share:card.width*card.height/(view.width*view.height),under:card.top>=guide.bottom-1,gap:Math.round(card.top-guide.bottom)};});
  const line=()=>document.querySelector('#arenaAudienceGuide9 .arena-guide-explain').textContent,shown=()=>document.querySelectorAll('#lobbyOverlay9 .arena-lobby-news .is-on').length;
  const turn=n=>{const seen=[];for(let i=0;i<n;i++){turnArenaInvites();seen.push(line());}return seen;};
  setRejoinRuleMode('free');openLobby(true);applyPlayerCountPreset(12);isGamePaused=false;await wait(150);
  const out={lobby:covered(),news:[shown()],lobbyTips:turn(8)};out.news.push(shown());
  startCombatFromLobby();isGamePaused=false;out.free=turn(12);out.closed=[document.getElementById('arenaAudienceGuide16').hasAttribute('data-closed')];
  setRejoinRuleMode('3_lives');MAX_OPPORTUNITIES=1;out.lives=turn(12);setRejoinRuleMode('free');
  openLobby(true);applyPlayerCountPreset(2);startCombatFromLobby();isGamePaused=false;renderArenaInvites();
  out.closed.push(document.getElementById('arenaAudienceGuide16').hasAttribute('data-closed'));out.duel=document.querySelector('#arenaAudienceGuide16 .arena-guide-next').textContent;out.duelTips=turn(6);out.box=document.getElementById('hudTimerLabel16').textContent;
  triggerVictoryScreen(fighters[0]);await wait(150);out.victory=covered();out.next=document.querySelector('#arenaAudienceGuide16 .arena-guide-next').textContent;
  const keys=Object.keys(ARENA_INVITE_COPY.es).sort().join();out.languages=Object.values(ARENA_INVITE_COPY).every(c=>Object.keys(c).sort().join()===keys&&Object.values(c).every(Boolean));
  openLobby(false);arenaInvite.timer=setInterval(turnArenaInvites,ARENA_INVITE_MS);setMonitorFocus(before);return out;
 });
 for(const v of [...r.lobby,...r.victory]){assert.ok(v.share<1/3,JSON.stringify(r));assert.ok(v.under,JSON.stringify(r));}
 assert.deepEqual(r.news,[1,1],'one piece of news at a time');
 assert.ok(new Set(r.lobbyTips).size>=5,r.lobbyTips.join('|'));
 assert.ok(r.free.some(t=>/vuelve a entrar/.test(t)));assert.ok(!r.lives.some(t=>/vuelve a entrar/.test(t)),'with one life nobody comes back');
 assert.deepEqual(r.closed,[false,true]);assert.match(r.duel,/DUELO FINAL.*PRÓXIMA/);assert.ok(r.duelTips.some(t=>/ULTRA/.test(t)));assert.ok(!r.duelTips.some(t=>/vuelve a entrar|elige a tu luchador/.test(t)));
 assert.equal(r.box,'ENTRADA CERRADA');assert.match(r.next,/QUÉDATE.*(NUEVA RONDA|GRAN FINAL)/);assert.equal(r.languages,true);
});
await check('Community: sides score across rounds, a season ends in a double-points final and the LIVE report counts it',async()=>{
 const r=await page.evaluate(()=>{
  for(const k of ['teams','season','top','crown'])setArenaEngageOption(k,true);
  setArenaEngageOption('seasonRounds',2);resetArenaSession();setRejoinRuleMode('free');
  openLobby(true);applyPlayerCountPreset(6);isGamePaused=false;
  chatRateLimits.clear();const picked=processChatCommand('@s_red','tiktok','!rojo');
  chatRateLimits.clear();processChatCommand('@s_blue','tiktok','!azul');
  ArenaLive.welcome({username:'@s_watch'});
  const out={picked,lobbyLine:document.querySelector('#lobbyOverlay16 .arena-lobby-community').textContent,rounds:[]};
  for(let i=0;i<2;i++){
   startCombatFromLobby();isGamePaused=false;
   const red=fighters.find(f=>f.name==='@s_red'),blue=fighters.find(f=>f.name==='@s_blue');
   out.rounds.push({redTeam:red.team,blueTeam:blue.team,final:arenaSeasonIsFinal(),mult:arenaSeasonMultiplier(),
     hud:document.getElementById('hudModeTitle16').parentNode.querySelector('.arena-hud-community').textContent});
   handleFighterKO(blue,red);
   for(const f of fighters)if(f!==red&&!f.eliminated)f.eliminated=true;
   triggerVictoryScreen(red);
   out.rounds.at(-1).teams={...arenaSession.teams};
   openLobby(false);
  }
  out.season={...arenaSession.season};
  out.csv=arenaReportRows().map(row=>row.join(','));
  setArenaEngageOption('seasonRounds',5);resetArenaSession();
  return out;
 });
 assert.equal(r.picked,true);assert.match(r.lobbyLine,/TEMPORADA 1/);
 assert.equal(r.rounds[0].redTeam,'red');assert.equal(r.rounds[0].blueTeam,'blue');
 assert.equal(r.rounds[0].final,false);assert.equal(r.rounds[1].final,true);assert.equal(r.rounds[1].mult,2);
 assert.match(r.rounds[1].hud,/GRAN FINAL/);
 assert.deepEqual(r.rounds[0].teams,{red:600,blue:0});
 assert.deepEqual(r.rounds[1].teams,{red:1800,blue:0},'the final doubles side points');
 assert.equal(r.season.number,2);assert.equal(r.season.round,0);assert.equal(r.season.champion?.name,'@s_red');
 assert.ok(r.csv.includes('rounds_played,2'),r.csv.join('|'));
 assert.ok(r.csv.includes('room_entries_seen,1'));
 assert.ok(r.csv.includes('team_points_red,1800'));
});
await check('A rapid !jugar rejoin in Smash obeys the remaining-life limit',async()=>{
 const r=await page.evaluate(()=>{
  gameState='LOBBY';setRejoinRuleMode('free');applyPlayerCountPreset(4);startCombatFromLobby();
  isGamePaused=false; // real LIVE input is queued while paused, by design.
  const actor=fighters[0];chatRateLimits.clear();
  const first=processChatCommand(actor.name,actor.platformKey,'!jugar');
  actor.eliminated=true;actor.hp=0;
  const second=processChatCommand(actor.name,actor.platformKey,'!jugar');
  const recovered=!actor.eliminated&&actor.hp===actor.maxHp;
  setRejoinRuleMode('3_lives');MAX_OPPORTUNITIES=1;
  actor.eliminated=true;actor.permanentlyOut=true;
  const refused=addOrBoostFighter(actor.name,actor.platformKey,false,null,true)===null;
  return {first,second,recovered,refused,players:fighters.length};
 });
 assert.deepEqual(r,{first:true,second:true,recovered:true,refused:true,players:4});
});
await check('Normal TikTok messages show one character speech bubble on both canvases',async()=>{
 const r=await page.evaluate(()=>{
  gameState='LOBBY';applyPlayerCountPreset(2);startCombatFromLobby();
  document.querySelectorAll('.fighter-speech-bubble').forEach(n=>n.remove());
  document.getElementById('showSpeechBubbleToggle').checked=true;
  const owner=fighters[0],accepted=processChatCommand(owner.name,owner.platformKey,'hola TikTok',null,true);
  const bubbles=['viewport16x9','viewport9x16'].map(id=>[...document.getElementById(id).querySelectorAll('.fighter-speech-bubble')].filter(n=>n.textContent==='hola TikTok'&&n.dataset.bubbleOwner===String(owner.id)).length);
  document.querySelectorAll('.fighter-speech-bubble').forEach(n=>n.remove());
  document.getElementById('showSpeechBubbleToggle').checked=false;
  processChatCommand(owner.name,owner.platformKey,'sin burbuja',null,true);
  const disabled=document.querySelectorAll('.fighter-speech-bubble').length;
  document.getElementById('showSpeechBubbleToggle').checked=true;
  return {accepted,bubbles,disabled};
 });
 assert.deepEqual(r,{accepted:true,bubbles:[1,1],disabled:0});
});
await check('v1.14.1: a speech bubble keeps its shape at any edge, three at most, and stays off when hidden',async()=>{
 const r=await page.evaluate(async()=>{
  gameState='LOBBY';applyPlayerCountPreset(8);startCombatFromLobby();isGamePaused=true;setArenaEngageOption('bubbles',true);setMonitorFocus('dual');await new Promise(r=>setTimeout(r,300));const out=[],text='Ojos abiertos, esto se pone bueno de verdad para todos';
  for(const x of [-60,WORLD_W/2,WORLD_W+60]){fighters[0].x=x;showFighterSpeechBubble(fighters[0],text);await new Promise(r=>setTimeout(r,200));
   for(const id of ['viewport16x9','viewport9x16']){const host=document.getElementById(id),v=host.getBoundingClientRect(),b=host.querySelector('.fighter-speech-bubble').getBoundingClientRect();out.push({w:Math.round(b.width),h:Math.round(b.height),inside:b.left>=v.left-1&&b.right<=v.right+1&&b.top>=v.top-1});}}
  for(const f of fighters)showFighterSpeechBubble(f,'hola a todos');const most=document.querySelectorAll('#viewport16x9 .fighter-speech-bubble').length;
  setArenaEngageOption('bubbles',false);const off=document.querySelectorAll('.fighter-speech-bubble').length,box=document.getElementById('showSpeechBubbleToggle').checked,saved=JSON.parse(localStorage.getItem(ARENA_ENGAGE_KEY)).bubbles;setArenaEngageOption('bubbles',true);isGamePaused=false;
  return {out,most,off,box,saved};
 });
 for(const b of r.out){assert.equal(b.inside,true,JSON.stringify(r.out));assert.ok(b.w>b.h*1.2,JSON.stringify(r.out));}
 for(const side of [0,1])assert.equal(new Set(r.out.filter((_,i)=>i%2===side).map(b=>b.w+'x'+b.h)).size,1,JSON.stringify(r.out));
 assert.deepEqual([r.most,r.off,r.box,r.saved],[3,0,false,false]);
});
await check('Sharing heals and gives 10s protection to the sharing viewer only',async()=>{
 const r=await page.evaluate(()=>{
  gameState='LOBBY';setRejoinRuleMode('free');applyPlayerCountPreset(4);startCombatFromLobby();
  setArenaCombatRule('powerMode','full');socialBoostMultiplier=1;
  const unaffected=fighters[0];unaffected.hp=44;
  const id=ArenaLive.joinOnShare({username:'@share_viewer',platformKey:'tiktok'});
  const owner=fighters.find(f=>f.id===id);if(owner)owner.hp=50;
  const applied=id!=null?ArenaLive.support({eventType:'share',targetId:id}):false;
  return {applied,heal:owner?owner.hp-50:-1,expected:owner?Math.round(owner.maxHp*.32):0,
    timer:owner?.immunityTimer,unaffected:unaffected.hp};
 });
 assert.equal(r.applied,true);assert.equal(r.heal,r.expected);assert.equal(r.timer,600);assert.equal(r.unaffected,44);
});
await check('At full capacity Prota reclaims a bot but cannot alter a locked victory',async()=>{
 const r=await page.evaluate(()=>{
  gameState='LOBBY';setRejoinRuleMode('free');applyPlayerCountPreset(128);startCombatFromLobby();
  joinAsStreamer();
  const count=fighters.length,prota=fighters.find(f=>f.isStreamer&&!f.eliminated);
  triggerVictoryScreen(prota);
  const refused=addOrBoostFighter('@second_prota','twitch',true,'ninja',true)===null;
  return {count,prota:!!prota,refused,unchanged:fighters.length===count};
 });
 assert.deepEqual(r,{count:128,prota:true,refused:true,unchanged:true});
});
await check('The champion remains in both new lobby formats after clearing the old roster',async()=>{
 const r=await page.evaluate(()=>{
  gameState='LOBBY';applyPlayerCountPreset(2);startCombatFromLobby();
  const winner=fighters[0];applyFighterArchetype(winner,'ninja');
  const name=winner.name,key=winner.archetypeKey;
  triggerVictoryScreen(winner);openLobby(true);fullLobby();
  const banners=['16','9'].map(sfx=>{
   const node=document.getElementById('lobbyChampion'+sfx);
   return !node.classList.contains('hidden')&&node.textContent.includes(name);
  });
  const kept=fighters[0].name===name&&fighters[0].archetypeKey===key;
  openLobby(false);fullLobby();
  return {kept,banners,keptAgain:fighters[0].name===name&&fighters[0].archetypeKey===key};
 });
 assert.deepEqual(r,{kept:true,banners:[true,true],keptAgain:true});
});

await check('Taps keep the three entry rules independent throughout an active match',async()=>{
 const rows=await page.evaluate(()=>{
  const rows={};
  const begin=mode=>{
   gameState='LOBBY';isGamePaused=false;koSequenceActive=false;
   arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};
   setRejoinRuleMode(mode);applyPlayerCountPreset(4);startCombatFromLobby();
  };
  begin('free');
  const entry=ArenaLive.joinOnTap({username:'@free_tap',platformKey:'tiktok'});
  const free=fighters.find(f=>f.name==='@free_tap');
  const sameId=free.id;
  free.eliminated=true;free.hp=0;
  const rejoin=ArenaLive.joinOnTap({username:'@free_tap',platformKey:'tiktok'});
  rows.free={entry,rejoin,alive:!free.eliminated,unique:fighters.filter(f=>f.name==='@free_tap').length===1,
   sameId:free.id===sameId,rule:rejoinRuleMode};
  // By time or by lives (v1.83, stands hidden too): a newcomer waits for the next round; whoever is in comes back by themselves.
  const wait=name=>{const first=ArenaLive.joinOnTap({username:name,platformKey:'tiktok'});return [first,ArenaLive.joinOnTap({username:name,platformKey:'tiktok'}),fighters.some(f=>f.name===name),!!arenaStandsSeatOf(name,'tiktok')];};
  const tap=f=>{f.eliminated=true;const took=ArenaLive.joinOnTap({username:f.name,platformKey:'tiktok'});arenaSimulationTick+=2;arenaPlayReturnsTick();return [took,!f.eliminated];};
  begin('timed');matchTimeSeconds=10;
  const own=()=>fighters.find(f=>f.platformKey==='tiktok'),timed=own();
  rows.timed={entry:wait('@timed_tap'),rejoin:tap(timed)};
  matchTimeSeconds=0;rows.timed.expired=tap(timed)[1];rows.timed.rule=rejoinRuleMode;clearArenaStands();
  begin('3_lives');setPlayerLives(2);
  const life=own();
  rows.lives={entry:wait('@lives_tap'),second:tap(life),third:tap(life),joinsUsed:life.joinsUsed,rule:rejoinRuleMode};clearArenaStands();
  return rows;
 });
 assert.deepEqual(rows,{
  free:{entry:true,rejoin:true,alive:true,unique:true,sameId:true,rule:'free'},
  timed:{entry:[true,false,false,true],rejoin:[true,true],expired:false,rule:'timed'},
  lives:{entry:[true,false,false,true],second:[true,true],third:[false,false],joinsUsed:2,rule:'3_lives'}
 });
});
await check('The LIVE bridge re-enters an eliminated fighter on tap, with boosts separate from admission',async()=>{
 const result=await page.evaluate(()=>new Promise(resolve=>{
   gameState='LOBBY';koSequenceActive=false;isGamePaused=false;
   arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};setRejoinRuleMode('free');
   applyPlayerCountPreset(4);startCombatFromLobby();
   const name='@bridge_rejoin';const first=ArenaLive.joinOnTap({username:name,platformKey:'tiktok'});
   const fighter=fighters.find(f=>f.name===name);
   fighter.eliminated=true;fighter.hp=0;
   const used=fighter.joinsUsed;
   window.arenaTestSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({
    type:'status',phase:'connected',isController:true,platformKey:'tiktok'})}));
   window.arenaTestSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({
    type:'social',platformKey:'tiktok',eventType:'taps',username:name,count:2,source:'test'})}));
   setTimeout(()=>resolve({first,alive:!fighter.eliminated,rejoined:fighter.joinsUsed===used+1,
    unique:fighters.filter(f=>f.name===name).length===1,
    counters:document.getElementById('bridge-taps-count').textContent}),1050);
 }));
 assert.equal(result.first,true);assert.equal(result.alive,true);assert.equal(result.rejoined,true);assert.equal(result.unique,true);
 assert.match(result.counters,/entradas\/reingresos:/);
});
await check('Bubbles appear for normal TikTok speech, never for any command or power',async()=>{
 const result=await page.evaluate(()=>{
  gameState='LOBBY';applyPlayerCountPreset(2);startCombatFromLobby();
  document.getElementById('showSpeechBubbleToggle').checked=true;
  document.querySelectorAll('.fighter-speech-bubble').forEach(n=>n.remove());
  const actor=fighters[0];chatRateLimits.clear();
  for(const command of ['!jugar','!guerrero','!kame','!rasen','!titan']) {
    processChatCommand(actor.name,actor.platformKey,command,null,true);
  }
  showFighterSpeechBubble(actor,'!trueno');
  // v1.108 · PolKent: no command at all, whoever writes it: power, class, name of a fighter, side, support and vote.
  const was=[arenaEngage.teams,arenaEngage.vote];arenaEngage.teams=arenaEngage.vote=true;
  for(const command of ['P','pp','G','Zumbo Noche','r','+','!apoyo Ana']){showFighterSpeechBubble(actor,command);arenaBotWrites(actor,command);processChatCommand(actor.name,actor.platformKey,command,null,true);}
  gameState='LOBBY';showFighterSpeechBubble(actor,'1');gameState='COMBAT';[arenaEngage.teams,arenaEngage.vote]=was;
  const commands=document.querySelectorAll('.fighter-speech-bubble').length;
  processChatCommand(actor.name,actor.platformKey,'Un saludo desde el directo',null,true);
  const spoken=[...document.querySelectorAll('.fighter-speech-bubble')];
  const normal=spoken.length===2&&spoken.every(n=>n.textContent==='Un saludo desde el directo');
  return {commands,normal};
 });
 assert.deepEqual(result,{commands:0,normal:true});
});
await check('Optional HUD labels show only confirmed TikTok taps, !jugar and Prota',async()=>{
 const r=await page.evaluate(()=>{
   gameState='LOBBY';koSequenceActive=false;isGamePaused=false;
   arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS,maxPlayers:128};setRejoinRuleMode('free');
   applyPlayerCountPreset(4);startCombatFromLobby();
   const bot=fighters[0];
   setCombatDisplayOption('names',true);
   setCombatDisplayOption('tiktokNamesOnly',true);
   const botHidden=!shouldShowFighterLabel(bot);
   const entered=ArenaLive.joinOnTap({username:'@joined_by_tap',platformKey:'tiktok'});
   const tapped=fighters.find(f=>f.name==='@joined_by_tap');
   const tapVisible=entered&&shouldShowFighterLabel(tapped)&&tapped.joinedByTikTok;
   const played=ArenaLive.sendChat({username:'@joined_by_play',platformKey:'tiktok',message:'!jugar'});
   const playedFighter=fighters.find(f=>f.name==='@joined_by_play');
   const playVisible=played&&shouldShowFighterLabel(playedFighter)&&playedFighter.joinedByTikTok;
   joinAsStreamer();
   const prota=fighters.find(f=>f.isStreamer&&!f.eliminated);
   const protaVisible=!!prota&&shouldShowFighterLabel(prota);
   setCombatDisplayOption('names',false);
   const allHidden=![bot,tapped,playedFighter,prota].some(shouldShowFighterLabel);
   setCombatDisplayOption('names',true);
   const saved=JSON.parse(localStorage.getItem(ARENA_COMBAT_DISPLAY_KEY)||'{}');
   const simulatedToggles=['showSimulatedFighterNamesToggle','showSimulatedFighterHpBarsToggle','showSimulatedFighterEnergyBarsToggle'];
   const persisted=saved.tiktokNamesOnly===true&&simulatedToggles.every(id=>document.getElementById(id)?.checked===false);
   setCombatDisplayOption('tiktokNamesOnly',false);
   const oldViewRestored=shouldShowFighterLabel(bot);
   return {botHidden,tapVisible,playVisible,protaVisible,allHidden,persisted,oldViewRestored};
 });
 assert.deepEqual(r,{botHidden:true,tapVisible:true,playVisible:true,protaVisible:true,allHidden:true,persisted:true,oldViewRestored:true});
});
await check('LIVE participant filter hides only overhead indicators, preserving both 1v1 HUDs',async()=>{
 const r=await page.evaluate(()=>{
   gameState='LOBBY';koSequenceActive=false;isGamePaused=false;
   arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS,maxPlayers:128};
   setRejoinRuleMode('free');applyPlayerCountPreset(2);startCombatFromLobby();
   setCombatDisplayOption('names',true);
   setCombatDisplayOption('tiktokNamesOnly',true);
   const [bot1,bot2]=fighters.filter(f=>!f.eliminated);
   renderBothScreensSimultaneously();
   const botsHiddenAbove=!shouldShowFighterInformation(bot1)&&!shouldShowFighterInformation(bot2);
   const duetVisible=sfx=>{
     const card=document.getElementById('hud1v1Bars'+sfx);
     const first=document.getElementById('p1Name1v1_'+sfx).closest('.col-span-5');
     const second=document.getElementById('p2Name1v1_'+sfx).closest('.col-span-5');
     const p1Hp=document.getElementById('p1HpText1v1_'+sfx).textContent;
     const p2Hp=document.getElementById('p2HpText1v1_'+sfx).textContent;
     return !card.classList.contains('hidden')&&!first.classList.contains('hidden')&&
       !second.classList.contains('hidden')&&p1Hp.includes('HP')&&p2Hp.includes('HP');
   };
   const bothVisible=['16','9'].every(duetVisible);
   // A real tap confirms an already-active preset without removing the rival's duel bars.
   const tapResult=ArenaLive.joinOnTap({username:bot1.name,platformKey:bot1.platformKey});
   renderBothScreensSimultaneously();
   const afterTap=!tapResult&&shouldShowFighterInformation(bot1)&&
     !shouldShowFighterInformation(bot2)&&['16','9'].every(duetVisible);
   setCombatDisplayOption('names',false);
   const independentOfNames=shouldShowFighterInformation(bot1)&&!shouldShowFighterInformation(bot2);
   setCombatDisplayOption('tiktokNamesOnly',false);
   const restoredOverhead=shouldShowFighterInformation(bot1)&&shouldShowFighterInformation(bot2)&&
     ['16','9'].every(duetVisible);
   setCombatDisplayOption('names',true);
   return {botsHiddenAbove,bothVisible,afterTap,independentOfNames,restoredOverhead};
 });
 assert.deepEqual(r,{botsHiddenAbove:true,bothVisible:true,afterTap:true,independentOfNames:true,restoredOverhead:true});
});
await check('Six independent fighter HUD options and persistence',async()=>{
 const r=await page.evaluate(()=>{
  const ids=['showFighterNamesToggle','showSimulatedFighterNamesToggle','showFighterHpBarsToggle','showSimulatedFighterHpBarsToggle','showFighterEnergyBarsToggle','showSimulatedFighterEnergyBarsToggle'];
  const six=ids.every(id=>!!document.getElementById(id));
  const noHeavyCheckbox=!document.getElementById('showTikTokParticipantNamesOnlyToggle');
  const bot={isStreamer:false,joinedByTikTok:false},real={isStreamer:false,joinedByTikTok:true};
  // v0.80: the duel hides overhead names and bars (its top HUD shows them), so check the options outside a duel.
  const stateBefore=gameState;if(activeMode==='1v1')gameState='LOBBY';
  setCombatDisplayOption('names',true);setCombatDisplayOption('simulatedNames',false);
  setCombatDisplayOption('hpBars',true);setCombatDisplayOption('simulatedHpBars',true);
  setCombatDisplayOption('energyBars',true);setCombatDisplayOption('simulatedEnergyBars',false);
  const independent=!shouldShowFighterLabel(bot)&&shouldShowFighterHpBar(bot)&&
   !shouldShowFighterEnergyBar(bot)&&shouldShowFighterLabel(real)&&shouldShowFighterHpBar(real)&&shouldShowFighterEnergyBar(real);
  gameState=stateBefore;
  const persisted=JSON.parse(localStorage.getItem(ARENA_COMBAT_DISPLAY_KEY)||'{}');
  const saved=persisted.simulatedNames===false&&persisted.simulatedHpBars===true&&persisted.simulatedEnergyBars===false;
  setCombatDisplayOption('hpBars',false);
  const dependentDisabled=document.getElementById('showSimulatedFighterHpBarsToggle').disabled;
  setCombatDisplayOption('hpBars',true);
  const dependentEnabled=!document.getElementById('showSimulatedFighterHpBarsToggle').disabled;
  setCombatDisplayOption('tiktokNamesOnly',false);
  return {six,noHeavyCheckbox,independent,saved,dependentDisabled,dependentEnabled};
 });
 assert.deepEqual(r,{six:true,noHeavyCheckbox:true,independent:true,saved:true,dependentDisabled:true,dependentEnabled:true});
});
await check('Protagonist can join and rejoin mid-fight in free mode at a full simulated 128 roster',async()=>{
 const r=await page.evaluate(()=>{
   gameState='LOBBY';koSequenceActive=false;isGamePaused=false;
   arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS,maxPlayers:128};
   setRejoinRuleMode('free');applyPlayerCountPreset(128);startCombatFromLobby();
   const fullBefore=fighters.length===128&&gameState==='COMBAT';
   joinAsStreamer();
   const prota=fighters.find(f=>f.isStreamer&&!f.eliminated);
   const joined=!!prota&&fighters.length===128;
   const id=prota?.id;
   if(prota){prota.eliminated=true;prota.hp=0;}
   joinAsStreamer();
   const rejoined=!!prota&&!prota.eliminated&&fighters.filter(f=>f.isStreamer).length===1&&prota.id===id;
   const finalCount=fighters.length;
   return {fullBefore,joined,rejoined,finalCount};
 });
 assert.deepEqual(r,{fullBefore:true,joined:true,rejoined:true,finalCount:128});
});
await check('Settings categories keep match, combat, HUD, audience, controls and audio in their proper tabs',async()=>{
 const r=await page.evaluate(()=>{
  const lives=document.getElementById('playerLivesSelect');
  const capacity=document.getElementById('arenaMaxPlayers');
  const classRule=document.getElementById('arenaClassRule');
  const damageRule=document.getElementById('arenaRuleDamage');
  const obs=document.getElementById('arenaObsVerticalFormat');
  const numbers=document.getElementById('showCombatNumbersToggle');
  const powerText=document.getElementById('showPowerTextToggle');
  const names=document.getElementById('showFighterNamesToggle');
  const audience=document.getElementById('autoAudienceRateSettings');
  const language=document.getElementById('languageSelect');
  const prota=document.getElementById('btnStreamerControl');
  const workspace=document.getElementById('arenaWorkspaceReset');
  const labels=[...document.querySelectorAll('#arenaSettingsTabs button')].map(n=>n.dataset.settingsTab);
  // Cabina shows one page; each control must still belong to its index entry.
  const visibleIn=(tab,node)=>{
   selectArenaSettingsTab(tab,false);
   const section=node.closest('.arena-settings-section');
   return !section.hidden&&section.dataset.settingsCategory===tab;
  };
  const namesDefault=names.checked;
  const mapping={
   match:visibleIn('match',lives),
   combat:visibleIn('combat',damageRule),
   display:visibleIn('broadcast',obs)&&visibleIn('broadcast',numbers)&&visibleIn('broadcast',names),
   audience:visibleIn('audience',document.getElementById('arenaShowSettings'))&&!visibleIn('audience',numbers),
   audio:visibleIn('audio',language),
   controls:visibleIn('controls',prota),
   system:visibleIn('system',document.getElementById('arenaRuntime_quality')),
   advanced:[capacity,classRule,powerText,audience,workspace].every(node=>visibleIn('advanced',node))
  };
  const sameNodes=names===document.getElementById('showFighterNamesToggle')&&numbers===document.getElementById('showCombatNumbersToggle');
  const saved=JSON.parse(localStorage.getItem(ARENA_COMBAT_DISPLAY_KEY)||'{}');
  setCombatDisplayOption('names',false);
  const hidden=!showFighterNames&&document.getElementById('showFighterNamesToggle').checked===false;
  setCombatDisplayOption('names',true);
  const persisted=JSON.parse(localStorage.getItem(ARENA_COMBAT_DISPLAY_KEY)||'{}').names===true;
  document.getElementById('arenaSettingsSearch').value='vidas';
  selectArenaSettingsTab('broadcast',false);
  const searchFound=!lives.closest('.arena-settings-section').hidden;
  document.getElementById('arenaSettingsSearch').value='';
  selectArenaSettingsTab('match');
  return {labels,mapping,namesDefault,hidden,persisted,searchFound,sameNodes,
   stored:localStorage.getItem('arenaLiveSettingsNavV1')};
 });
 assert.deepEqual(r,{
  labels:['match','combat','classes','audience','broadcast','audio','controls','system','advanced'],
  mapping:{match:true,combat:true,display:true,audience:true,audio:true,controls:true,system:true,advanced:true},
  namesDefault:true,hidden:true,persisted:true,searchFound:true,sameNodes:true,stored:'match'
 });
});
await check('Todos contra el Anfitrión: button, boss bar in both captures, no friendly fire, falls, chat victory and a clean next lobby',async()=>{
 const r=await page.evaluate(async()=>{
  const wait=ms=>new Promise(done=>setTimeout(done,ms));
  for(const k of ['top','ticker','vote'])setArenaEngageOption(k,true);resetArenaSession();clearArenaTicker();
  openLobby(true);applyPlayerCountPreset(4);isGamePaused=false;lobbyTimerPaused=true;
  ArenaLive.joinOnTap({username:'@jefe_ana'});ArenaLive.joinOnTap({username:'@jefe_beto'});
  document.querySelector('#arenaControlDeck [data-control=boss]').click();
  const out={pressed:document.querySelector('#arenaControlDeck [data-control=boss]').getAttribute('aria-pressed'),
   lobby:document.querySelector('#lobbyOverlay9 .arena-community-boss')?.textContent||''};
  startCombatFromLobby();
  const boss=fighters.find(f=>f.isBoss),ana=fighters.find(f=>f.name==='@jefe_ana'),beto=fighters.find(f=>f.name==='@jefe_beto');
  out.boss=!!boss&&boss.isStreamer;out.life=boss.maxHp;out.full=boss.hp===boss.maxHp;
  for(const f of fighters)f.immunityTimer=0;
  const betoHp=beto.hp;applyDamage(beto,40,ana);out.friendly=betoHp-beto.hp;
  const bossHp=boss.hp;applyDamage(boss,40,ana);out.hit=bossHp-boss.hp;out.steady=!(boss.knockbackTimer>0)&&!(boss.hurtTimer>0);
  const late=ArenaLive.joinOnTap({username:'@jefe_tarde'});out.grew=late&&boss.maxHp>out.life;
  isGamePaused=false;await wait(250);
  out.bars=['16','9'].map(s=>{const bar=document.getElementById('arenaBossBar'+s),box=bar.getBoundingClientRect(),view=document.getElementById(s==='16'?'viewport16x9':'viewport9x16').getBoundingClientRect();
   return !bar.hidden&&box.width>20&&box.left>=view.left-1&&box.right<=view.right+1&&/%/.test(bar.textContent);});
  isGamePaused=true;
  for(const f of fighters)if(!f.isBoss&&f!==ana&&f!==beto&&!f.eliminated)handleFighterKO(f,boss);
  out.modeWithTwo=activeMode;handleFighterKO(beto,boss);out.modeWithOne=activeMode;out.open=!arenaEntryLocked();
  boss.hp=1;applyDamage(boss,40,ana);out.finishing=koSequenceActive;
  triggerVictoryScreen(null,pendingArenaResult);
  out.heading=document.getElementById('victoryHeading9').textContent;out.name=document.getElementById('victoryWinnerName9').textContent;
  out.points=arenaSession.players.get(viewerIdentityKey('@jefe_ana','tiktok')).points;
  openLobby(false);out.clean=fighters.every(f=>!f.isBoss&&!f.side&&f.maxHp===arenaCombatRules.maxHp);out.next=arenaBoss.next;
  await wait(120);out.barHidden=document.getElementById('arenaBossBar16').hidden;
  isGamePaused=false;lobbyTimerPaused=false;return out;
 });
 assert.equal(r.pressed,'true');assert.match(r.lobby,/TODOS CONTRA EL ANFITRIÓN/);assert.ok(r.boss&&r.full);assert.ok(r.life>360);
 assert.equal(r.friendly,0);assert.ok(r.hit>0);assert.ok(r.steady);assert.ok(r.grew);assert.deepEqual(r.bars,[true,true]);
 assert.equal(r.modeWithTwo,'smash');assert.equal(r.modeWithOne,'smash');assert.ok(r.open);assert.ok(r.finishing);
 assert.equal(r.heading,'¡GANA EL CHAT!');assert.equal(r.name,'@jefe_ana');assert.ok(r.points>=100);
 assert.ok(r.clean);assert.equal(r.next,false);assert.ok(r.barHidden);
});
await check('Real TikTok follower gift subscriber support routes to the real sender rather than the selected actor',async()=>{
 const r=await page.evaluate(()=>{
  gameState='LOBBY';isGamePaused=false;koSequenceActive=false;
  applyPlayerCountPreset(4);startCombatFromLobby();
  setArenaCombatRule('powerMode','full');socialBoostMultiplier=1;
  const outsider=fighters[0];
  const ownerId=ArenaLive.joinOnShare({username:'@event_owner',platformKey:'tiktok'});
  const owner=fighters.find(f=>f.id===ownerId);
  // Joining may change the combat mode and reinitialize existing actors.
  // Snapshot both actors only after the admission has completed.
  outsider.energy=0;outsider.shieldHP=0;outsider.berserkTimer=0;
  owner.energy=0;owner.shieldHP=0;owner.berserkTimer=0;
  document.getElementById('targetFighterSelect').value=String(outsider.id);
  const socket=window.arenaTestSocket;
  socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({
    type:'status',phase:'connected',isController:true,platformKey:'tiktok'})}));
  for(const kind of ['follow','subscribe','gift'])socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({
    type:'social',platformKey:'tiktok',eventType:kind,username:'@event_owner',eventId:kind+'-qa'})}));
  const count=document.getElementById('bridge-support-count').textContent;
  return {owner:!!owner,energy:owner.energy,shield:owner.shieldHP,berserk:owner.berserkTimer,
    untouched:outsider.energy===0&&outsider.shieldHP===0&&outsider.berserkTimer===0,count};
 });
 assert.equal(r.owner,true);assert.ok(r.energy>0);assert.ok(r.shield>0);assert.ok(r.berserk>0);
 assert.equal(r.untouched,true);assert.match(r.count,/Seguir: 1/);assert.match(r.count,/Regalos: 1/);
 assert.match(r.count,/Suscripciones: 1/);assert.match(r.count,/boosts: 3/);
});
await check('Gift streak: the counter grows in both captures and the power comes once, at the end',async()=>{
 const r=await page.evaluate(()=>{
  setArenaEngageOption('giftStreak',true);clearArenaGiftStreaks();
  koSequenceActive=false;setRejoinRuleMode('free');setArenaCombatRule('maxPlayers',128);setArenaCombatRule('powerMode','full');socialBoostMultiplier=1;
  openLobby(true);applyPlayerCountPreset(4);startCombatFromLobby();isGamePaused=true;
  const joined=ArenaLive.joinOnShare({username:'@racha',platformKey:'tiktok'}),f=fighters.find(x=>x.id===joined);
  if(!f)return {error:JSON.stringify({joined,gameState,activeMode,n:fighters.length,limit:getArenaPlayerLimit()})};
  f.shieldHP=0;f.energy=0;
  const socket=window.arenaTestSocket,send=data=>socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data)}));
  send({type:'status',phase:'connected',isController:true,platformKey:'tiktok'});
  const gift={type:'social',platformKey:'tiktok',username:'@racha',giftName:'<i>Rose</i>',diamonds:1,streakId:'9'};
  const read=()=>['16','9'].map(s=>[...document.querySelectorAll('#arenaGiftStreaks'+s+' [data-streak="count"]')].map(n=>n.textContent).join());
  const out={};
  send({...gift,eventType:'giftStreak',repeatCount:1});out.one=read();
  send({...gift,eventType:'giftStreak',repeatCount:4});send({...gift,eventType:'giftStreak',repeatCount:12});out.growing=read();
  out.tier=document.querySelector('#arenaGiftStreaks16 [data-streak="tier"]').textContent;out.untouched=f.shieldHP===0&&f.energy===0;
  out.safe=document.querySelector('#arenaGiftStreaks16 [data-streak="gift"]').children.length===0;
  send({...gift,eventType:'gift',repeatCount:14});out.end=read();out.power=f.energy;
  send({...gift,eventType:'giftStreak',repeatCount:13});out.late=read();
  setArenaEngageOption('giftStreak',false);out.off=read();setArenaEngageOption('giftStreak',true);
  isGamePaused=false;return out;
 });
 assert.equal(r.error,undefined);assert.deepEqual(r.one,['','']);assert.deepEqual(r.growing,['×12','×12']);assert.equal(r.tier,'Poder');assert.ok(r.untouched);assert.ok(r.safe);
 assert.deepEqual(r.end,['×14','×14']);assert.equal(r.power,100);assert.deepEqual(r.late,['×14','×14']);assert.deepEqual(r.off,['','']);
});
await check('single-monitor fullscreen keeps original PC panels accessible and restores them afterward',async()=>{
  if(!await page.evaluate(()=>document.fullscreenEnabled)){
    console.log('SKIP native fullscreen: Chromium disallowed fullscreen in headless test');
    return;
  }
  await page.evaluate(()=>{if(document.fullscreenElement)document.exitFullscreen();applyArenaWorkspaceLayout('preparation');});
  await page.locator('#arenaViewBar [data-cabin-full="9"]').click();
  await page.waitForFunction(()=>document.fullscreenElement?.id==='card-9x16');
  await page.locator('#arenaSingleFullscreenTools').waitFor({state:'visible'});
  assert.equal(await page.locator('#arenaSingleFullscreenTools').isVisible(),true);
  await page.locator('#arenaSingleFullscreenTools [data-single-action="tests"]').click();
  assert.equal(await page.locator('#arenaSingleFullscreenDrawer').isVisible(),true);
  assert.equal(await page.locator('#arenaSingleFullscreenDrawer #arenaPanelPowers').count(),1);
  assert.equal(await page.locator('#targetFighterSelect').count(),1);
  await page.locator('#arenaSingleFullscreenDrawer > select').selectOption('arenaPanelPlayers');
  assert.equal(await page.locator('#arenaSingleFullscreenDrawer #arenaPanelPlayers').count(),1);
  assert.equal(await page.locator('#arenaPanelPowers').count(),1);
  await page.locator('#arenaSingleFullscreenTools [data-single-action="chat"]').click();
  assert.equal(await page.locator('#arenaSingleFullscreenDrawer #arenaPanelChat').count(),1);
  await page.locator('#arenaSingleFullscreenDrawer .arena-single-fs-head button').click();
  assert.equal(await page.locator('#arenaSingleFullscreenDrawer').isVisible(),false);
  await page.locator('#arenaSingleFullscreenTools [data-single-action="settings"]').click();
  assert.equal(await page.locator('#settingsPauseModal').isVisible(),true);
  assert.equal(await page.locator('#settingsPauseModal').evaluate(n=>n.parentElement===document.fullscreenElement),true);
  await page.evaluate(()=>toggleSettingsModal(false));
  await page.locator('#arenaSingleFullscreenTools [data-single-action="exit"]').click();
  await page.waitForFunction(()=>!document.fullscreenElement);
  await page.waitForFunction(()=>!document.getElementById('arenaSingleFullscreenTools')&&!document.getElementById('arenaSingleFullscreenDrawer'));
  assert.equal(await page.locator('#arenaSingleFullscreenTools').count(),0);
  assert.equal(await page.locator('#arenaSingleFullscreenDrawer').count(),0);
  assert.equal(await page.locator('#arenaPanelPowers').count(),1);
  assert.equal(await page.locator('#arenaPanelChat').count(),1);
});
await check('v1.52: countdown and bot rotation are one click away above, and the lobby opens without a system dialog',async()=>{
  const p=await browser.newPage({viewport:{width:1366,height:768}}),dialogs=[];
  p.on('dialog',d=>{dialogs.push(d.message());void d.dismiss();});p.on('pageerror',e=>errors.push(e.stack));
  await p.addInitScript(classicStartScript);await p.goto(`http://127.0.0.1:${port}/`,{waitUntil:'load'});await useClassicStart(p);
  await p.evaluate(()=>{setRejoinRuleMode('free');setArenaShowType('full');setCountdownsEnabled(true);startCombatFromLobby();});
  await p.locator(deck('count')).click();assert.equal(await p.evaluate(()=>countdownsEnabled||document.getElementById('enableCountdownsToggle').checked),false);
  assert.equal(await p.locator(deck('count')).getAttribute('aria-pressed'),'false');
  const pick=async()=>{await p.locator('#arenaQuickBots').click();await p.locator('[data-quick-rotation=calm]').click();await p.locator('[data-quick-minutes="10"]').click();return p.evaluate(()=>[arenaShowType(),arenaEngage.calmMinutes,document.getElementById('arenaShow_calm').checked,document.querySelector('[data-quick-rotation=calm]').getAttribute('aria-pressed')]);};
  await p.locator(deck('rotation')).selectOption('calm');await p.locator(deck('minutes')).selectOption('10');
  assert.deepEqual(await p.evaluate(()=>[arenaShowType(),arenaEngage.calmMinutes,document.getElementById('arenaShow_calm').checked]),['calm',10,true]);
  await p.locator('#btnFullscreenDual').click();await p.waitForFunction(()=>document.fullscreenElement?.id==='broadcastStageSection'&&arenaWorkspace.mode==='stream');
  await p.evaluate(()=>{setArenaShowType('off');setArenaEngageOption('calmMinutes',3);});await p.mouse.move(600,20);assert.deepEqual(await pick(),['calm',10,true,'true']);
  const fit=await p.evaluate(()=>{const bar=document.getElementById('arenaHeaderActions'),row=document.getElementById('arenaDesktopQuickPanel').getBoundingClientRect();return {bar:bar.scrollWidth<=bar.clientWidth,clear:['viewport16x9','viewport9x16'].every(id=>row.bottom<=document.getElementById(id).getBoundingClientRect().top),panel:arenaStreamTab()};});
  assert.deepEqual(fit,{bar:true,clear:true,panel:'panel'});
  await p.evaluate(()=>setRejoinRuleMode('3_lives'));assert.equal(await p.locator('[data-quick-rotation=full]').isDisabled(),true);await p.locator('#arenaQuickFree').click();assert.equal(await p.locator('[data-quick-rotation=full]').isDisabled(),false);
  await p.mouse.move(600,20);await p.locator('#arenaDualLobbyBtn').click();
  assert.deepEqual(await p.evaluate(()=>[gameState,!!document.fullscreenElement]),['LOBBY',true]);assert.deepEqual(dialogs,[]);await p.close();
});
await check('«Borrar todos los datos» lives in Settings › System of the Windows app only and needs a second press',async()=>{
  assert.equal(await page.locator('#arenaEraseData').count(),0,'the browser version has nothing to erase');
  const p=await browser.newPage({viewport:{width:1280,height:800}}),asked=[];p.setDefaultTimeout(15000);
  await p.route('**/api/app',route=>route.fulfill({json:{canErase:true}}));await p.route('**/__app/**',route=>{asked.push(route.request().url());return route.fulfill({status:204});});
  await p.goto(`http://127.0.0.1:${port}/`,{waitUntil:'load'});await p.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized&&document.getElementById('arenaEraseButton'));
  await p.evaluate(()=>{setLanguage('es');toggleSettingsModal(true);selectArenaSettingsTab('system');});
  const button=p.locator('#arenaEraseButton'),label=()=>button.textContent();await button.scrollIntoViewIfNeeded();
  assert.equal(await p.evaluate(()=>document.getElementById('settingsGeneralPanel').lastElementChild.id),'arenaEraseData','the last section, after the ones of the game');
  assert.equal(await label(),'Borrar todos los datos');await button.evaluate(node=>{node.click();node.click();});await p.waitForTimeout(700);assert.deepEqual(asked,[],'a double click never erases');
  assert.equal(await label(),'Sí, borrar todo y cerrar');
  if(process.env.ARENA_TEST_SCREENSHOTS)await p.screenshot({path:join(process.env.ARENA_TEST_SCREENSHOTS,'borrar-datos.png')});
  await button.evaluate(node=>node.click());await p.waitForTimeout(200);assert.equal(asked.length,1);
  await p.evaluate(()=>setLanguage('en'));assert.match(await p.locator('#arenaEraseData h3').textContent(),/Erase all data/);
  await p.close();
});
assert.deepEqual(failedChecks,[]);assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:checks.length,errors:errors.length,version:release}));
} finally {await browser?.close();server.kill('SIGKILL');}
