// v1.42 · Presets, saved match settings, LIVE and Modo Juego apart, and explanations only when looked for.
import assert from 'node:assert/strict';
import {openTestApp} from './browser-test-env.mjs';
const app=await openTestApp(4187),checks=[],errors=[],missing=[];
const check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS',name);};
try{
 const context=await app.browser.newContext({viewport:{width:1600,height:1000}}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.stack));
 await context.route(/https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)/,route=>route.abort());
 // Once in a while a page did not start in time on Windows (v1.55.0): the failure now says what it was missing.
 page.on('requestfailed',r=>{if(r.url().startsWith(app.url))missing.push('Not loaded: '+r.url()+' '+r.failure()?.errorText);});
 const started=async ready=>{
  try{await page.waitForFunction(ready,null,{timeout:30000});}
  catch(error){
   const state=await Promise.race([page.evaluate(()=>({url:location.href,document:document.readyState,live:!!window.ArenaLive,play:!!window.ArenaPlay,initialized:typeof arenaLiveInitialized!=='undefined'&&arenaLiveInitialized,match:typeof arenaMatchReady!=='undefined'&&arenaMatchReady})).catch(String),new Promise(r=>setTimeout(r,5000,'the page does not answer'))]);
   throw Error(`${error.message} ${JSON.stringify(state)} ${[...errors,...missing].join(' | ')}`);
  }
 };
 const live=async()=>{await page.goto(app.url,{waitUntil:'load'});await started(()=>window.ArenaLive&&arenaLiveInitialized&&arenaMatchReady&&document.getElementById('arenaPresets'));await page.evaluate(()=>setLanguage('es'));};
 const game=async()=>{await page.goto(app.url+'/mobile',{waitUntil:'load'});await started(()=>window.ArenaPlay&&arenaLiveInitialized&&arenaMatchReady);await page.evaluate(()=>setLanguage('es'));};
 const current=()=>page.evaluate(()=>arenaPresetCurrent()),differs=id=>page.evaluate(id=>arenaPresetDifferences(arenaPresetCurrent(),arenaPresetValues(id)),id);
 const pick=page.locator('#arenaPresetsPick'),marks=key=>page.locator(key?`[data-preset-mark="${key}"]`:'[data-preset-mark]');
 await live();
 await check('a new installation starts from the factory preset and every preset sets exactly its values',async()=>{
  assert.deepEqual(await differs('factory'),[]);await page.evaluate(()=>toggleSettingsModal(true));
  assert.equal(await pick.inputValue(),'factory');assert.equal(await marks().count(),0);assert.equal(await page.locator('#arenaPresetsReset').isVisible(),false);
  for(const id of ['calm','party','cup','full','factory']){
   await pick.selectOption(id);assert.deepEqual(await differs(id),[],id);
   assert.equal(await pick.inputValue(),id);assert.equal(await page.locator('.arena-preset-mark-own').count(),0,id);
  }
 });
 await check('a preset marks what it changed, tab by tab, and one tap goes back to what was set before',async()=>{
  await page.evaluate(()=>setArenaCombatRule('maxHp',420));const before=await current();
  assert.match(await marks('maxHp').innerText(),/^Tuyo\s*de fábrica: 360 HP/);
  await pick.selectOption('party');
  assert.match(await marks('damage').innerText(),/^Fiesta\s*de fábrica: 1×/);assert.match(await marks('finisher').innerText(),/^Fiesta\s*de fábrica: Automático/);
  assert.ok(Number(await page.locator('[data-settings-tab="combat"]').getAttribute('data-changes'))>0);
  // Every change has its own mark, with words and never an empty value.
  assert.deepEqual(await page.evaluate(()=>arenaPresetDifferences(arenaPresetCurrent(),arenaPresetFactory()).filter(key=>!document.querySelector(`[data-preset-mark="${key}"]`))),[]);
  assert.deepEqual((await marks().allInnerTexts()).filter(text=>/undefined|null|: *↺/.test(text)),[]);
  await page.evaluate(()=>{setArenaCombatRule('damage',2);refreshArenaPresets();});
  assert.match(await marks('damage').innerText(),/^Tuyo/);assert.match(await pick.locator('option:checked').textContent(),/^Fiesta · con tus cambios$/);
  await marks('damage').locator('button').click();assert.equal(await page.evaluate(()=>arenaCombatRules.damage),1);assert.equal(await marks('damage').count(),0);
  const party=await current(),reset=page.locator('#arenaPresetsReset');assert.equal(await reset.textContent(),'Volver a fábrica');
  await reset.click();assert.deepEqual(await differs('factory'),[]);assert.equal(await marks().count(),0);assert.equal(await reset.textContent(),'Volver a lo anterior');
  await reset.click();assert.deepEqual(await current(),party);assert.equal(await pick.inputValue(),'party');
  // Whatever the operator can touch, it says the factory value too.
  await reset.click();await page.evaluate(()=>{setArenaFixedStage('smash');setRejoinRuleMode('3_lives');setPlayerLives(5);setGamePace(1.25);setCountdownsEnabled(false);setArenaEngageOption('vote',!ARENA_ENGAGE_DEFAULTS.vote);setArenaEngageOption('lobbySeconds',60);refreshArenaPresets();});
  const said=Object.fromEntries(await marks().evaluateAll(list=>list.map(n=>[n.dataset.presetMark,n.children[1].textContent])));console.log(JSON.stringify(said));
  assert.equal(said.stage,'de fábrica: Rotar');assert.equal(said.rule,'de fábrica: Entrada libre');assert.equal(said.pace,'de fábrica: 0.75×');assert.equal(said.countdowns,'de fábrica: Sí');assert.equal(said.lobbySeconds,'de fábrica: 90');
  await page.evaluate(()=>document.querySelectorAll('.arena-advanced-group').forEach(group=>{group.open=true;}));
  assert.deepEqual(await marks().evaluateAll(list=>list.filter(n=>!n.getClientRects().length).map(n=>n.dataset.presetMark)),[],'every mark can be seen');
  await marks('stage').locator('button').click();assert.equal(await page.evaluate(()=>arenaFixed.choice),'rotate');
  await pick.selectOption('cup');await pick.selectOption('factory');
 });
 await check('lives, time, speed, countdowns, bots, chat strength and saved messages come back after a reload',async()=>{
  await page.evaluate(()=>{applyArenaPreset('cup');setPlayerLives(3);setGamePace(1.25);setCountdownsEnabled(false);setAutoAudienceRate(1);setSocialBoostMultiplier(2);setChatRetention(40);});
  const before=await current(),kept=await page.evaluate(()=>chatRetention);await live();
  assert.deepEqual(await current(),before);assert.equal(await page.evaluate(()=>chatRetention),kept);
  assert.equal(await page.evaluate(()=>arenaPreset.id),'cup');assert.equal(await page.locator('#playerLivesSelect').inputValue(),'3');
 });
 await check('the LIVE and the Modo Juego keep their own rules in the same browser',async()=>{
  await page.evaluate(()=>setArenaCombatRule('maxHp',500));await game();
  assert.equal(await page.evaluate(()=>arenaCombatRules.maxHp),500,'the first time it starts from what was saved');
  await page.evaluate(()=>{setArenaCombatRule('maxHp',200);setArenaRuntimeOption('specialSource','none');});await live();
  assert.equal(await page.evaluate(()=>arenaCombatRules.maxHp),500);assert.notEqual(await page.evaluate(()=>arenaRuntime.specialSource),'none');
  await game();assert.equal(await page.evaluate(()=>arenaCombatRules.maxHp),200);
 });
 await check('Personalizada shows its three sliders on a PC, keeps them after a reload and changes the hit you take',async()=>{
  await page.evaluate(()=>{arenaGameShowOptions(true);for(const d of document.querySelectorAll('#arenaGameOptions details'))d.open=true;});
  const box=page.locator('#arenaGameOptions'),sliders=box.locator('[data-play-value] input');
  await box.locator('[data-play-level="hard"]').click();assert.equal(await sliders.first().isVisible(),false);
  assert.match(await box.locator('[data-play-value="damage"] b').textContent(),/^1[.,]45×$/);
  await box.locator('[data-play-level="own"]').click();assert.equal(await sliders.count(),3);assert.equal(await sliders.first().isVisible(),true);
  assert.deepEqual(await page.evaluate(()=>({...arenaPlayLevelValues()})),{damage:1.2,push:1.2,chase:2});
  await sliders.first().fill('1.5');await game();
  assert.deepEqual(await page.evaluate(()=>[ArenaPlay.getProgress().level,arenaPlayLevelValues().damage]),['own',1.5]);
 });
 await check('Modo PC waits in Avanzados, at the end of Pantalla, says what it does and opens the cabin',async()=>{
  await page.evaluate(()=>arenaGameShowOptions(true));const pc=page.locator('#arenaGamePcMode');
  assert.equal(await pc.isVisible(),false,'tucked in a closed group');
  await page.locator('#arenaGameDisplayMore > summary').click();assert.equal(await pc.isVisible(),true);
  await pc.evaluate(n=>n.scrollIntoView({block:'center'}));await page.waitForTimeout(200);// Scrolling closes the explanation, so it has to be over.
  await page.locator('#arenaGamePcRow .arena-help-i').click();assert.match(await page.locator('#arenaHelpTip').innerText(),/cabina de la PC/);
  assert.deepEqual(await page.evaluate(()=>['https://poldkent.github.io/arena-live/mobile.html?sala=AB12','file:///sdcard/Arena.html','http://127.0.0.1:4173/mobile'].map(u=>arenaGamePcUrl(u))),['https://poldkent.github.io/arena-live/desktop/',null,'http://127.0.0.1:4173/']);
  await pc.click();await page.waitForURL(app.url+'/');await page.waitForFunction(()=>window.ArenaLive&&!document.documentElement.classList.contains('arena-mobile-offline'));
  await game();
 });
 await check('Jugar ahora is always there on a PC: rail, Ajustes, narrow window and Modo OBS; it asks before losing a round',async()=>{
  await live();const rail=page.locator('#arenaCabinPlayLink'),inSettings=page.locator('#arenaSettingsPlayLink');
  assert.deepEqual(await page.evaluate(()=>['http://127.0.0.1:4173/','https://poldkent.github.io/arena-live/desktop/','https://poldkent.github.io/arena-live/desktop/index.html','file:///C:/arena/index.html'].map(u=>arenaPlayModeUrl(u))),['http://127.0.0.1:4173/mobile','https://poldkent.github.io/arena-live/mobile.html','https://poldkent.github.io/arena-live/mobile.html',null]);
  for(const [width,height] of [[1600,1000],[1280,600],[800,600]]){await page.setViewportSize({width,height});await page.waitForTimeout(150);assert.equal(await rail.isVisible(),true,width);}
  await page.setViewportSize({width:600,height:800});await page.waitForTimeout(150);assert.equal(await rail.isVisible(),false);
  await page.evaluate(()=>toggleSettingsModal(true));assert.equal(await inSettings.isVisible(),true);await page.evaluate(()=>toggleSettingsModal(false));
  await page.setViewportSize({width:1600,height:1000});await page.locator('#btnFullscreenDual').click();await page.waitForFunction(()=>document.fullscreenElement?.id==='broadcastStageSection');
  await page.evaluate(()=>toggleSettingsModal(true));assert.equal(await inSettings.isVisible(),true,'Modo OBS');await page.evaluate(()=>{toggleSettingsModal(false);return document.exitFullscreen();});
  await page.waitForFunction(()=>!document.fullscreenElement&&document.documentElement.classList.contains('arena-cabin'));
  await page.evaluate(()=>startCombatFromLobby());await page.waitForFunction(()=>gameState==='COMBAT');
  // The button asks by itself, without a system window, and forgets it after a moment.
  await rail.click();assert.match(await rail.innerText(),/¿Dejar la ronda\?/);assert.equal(new URL(page.url()).pathname,'/');
  assert.equal(await rail.evaluate(n=>n.scrollWidth<=n.clientWidth),true);
  await page.waitForFunction(()=>document.querySelector('#arenaCabinPlayLink span').textContent==='Jugar ahora',null,{timeout:6000});
  await rail.click();assert.equal(new URL(page.url()).pathname,'/');await rail.click();await page.waitForURL(app.url+'/mobile');
  assert.equal(await page.evaluate(()=>document.getElementById('arenaSettingsPlayLink').hidden),true,'not inside the Modo Juego');
  await live();await page.evaluate(()=>gameState==='LOBBY'||openLobby(true));await rail.click();await page.waitForURL(app.url+'/mobile');await game();
 });
 await check('How to fight opens the explanation of a move only when it is clicked',async()=>{
  await page.evaluate(()=>arenaGameShowHelp(true));const move=page.locator('.arena-game-move').first();
  assert.equal(await move.evaluate(n=>n.open),false);await move.locator('summary').click();assert.equal(await move.evaluate(n=>n.open),true);
 });
 await check('long notes are out of sight in the settings and the “i” still says them',async()=>{
  await live();await page.evaluate(()=>toggleSettingsModal(true));
  await page.locator('[data-settings-tab="combat"]').click();assert.equal(await page.locator('#arenaCombatRuleHelp').isVisible(),false);
  await page.locator('[data-settings-tab="classes"]').click();assert.equal(await page.locator('#arenaClassPreferences').isVisible(),false,'whom each class attacks waits in Avanzados');assert.equal(await page.locator('#arenaBalanceDetail').isVisible(),false);
  await page.locator('#arenaClassData > summary').click();assert.equal(await page.locator('#arenaBalanceDetail').isVisible(),true);
  await page.locator('[data-settings-tab="match"]').click();await page.locator('#arenaPresets .arena-help-i').click();
  assert.match(await page.locator('#arenaHelpTip').innerText(),/marca dorada/);
  const missing=await page.evaluate(()=>Object.entries(ARENA_SETTINGS_HELP_NOTES).filter(([,list])=>list.some(s=>!document.querySelector(s))).map(([key])=>key));assert.deepEqual(missing,[]);
 });
 await check('the presets fit in OBS mode and on a narrow window in every language',async()=>{
  for(const width of [1600,900,390]){
   await page.setViewportSize({width,height:900});
   for(const lang of ['es','en','fr','de','zh','ja','pt','it']){
    await page.evaluate(l=>{setLanguage(l);toggleSettingsModal(true);selectArenaSettingsTab('match',false);applyArenaPreset('cup');setGamePace(1.25);refreshArenaPresets();},lang);await page.waitForTimeout(60);
    const over=await page.evaluate(()=>[...document.querySelectorAll('#arenaPresets,#arenaPresetsReset,.arena-preset-mark')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.dataset.presetMark||n.id));
    assert.deepEqual(over,[],width+' '+lang);
   }
  }
 });
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:checks.length,errors:errors.length}));
}finally{await app.close();}
