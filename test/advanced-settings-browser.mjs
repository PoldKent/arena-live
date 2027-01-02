// v1.105 · Basic settings in each category and the rest in Avanzados, in the PC settings and in the Opciones of Modo Juego.
import assert from 'node:assert/strict';
import {openTestApp} from './browser-test-env.mjs';
const app=await openTestApp(4193),checks=[],errors=[];
const check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS',name);};
const LANGUAGES=['es','en','fr','de','zh','ja','pt','it'];
const open=async(options,path='/',ready=()=>arenaLiveInitialized&&arenaMatchReady&&document.getElementById('arenaAdvancedSettings'))=>{
 const context=await app.browser.newContext(options),page=await context.newPage();page.on('pageerror',e=>errors.push(e.stack));
 await context.route(/https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)/,route=>route.abort());
 await page.goto(app.url+path,{waitUntil:'load'});await page.waitForFunction(ready,null,{timeout:30000});await page.evaluate(()=>setLanguage('es'));return {context,page};
};
try{
 const {context,page}=await open({viewport:{width:1600,height:1000}});
 const shown=()=>page.locator('.arena-advanced-group').evaluateAll(list=>list.filter(n=>!n.hidden&&n.open).map(n=>n.dataset.advanced));
 const counts=()=>page.evaluate(()=>{refreshArenaPresets();return Object.fromEntries([...document.querySelectorAll('#settingsPauseModal [data-changes]')].map(n=>[n.dataset.settingsTab||'group:'+n.parentElement.dataset.advanced,n.dataset.changes]));});
 await check('each category keeps the basic settings PolKent chose and Avanzados holds the rest, once each',async()=>{
  await page.evaluate(()=>toggleSettingsModal(true));
  const where=await page.evaluate(ids=>ids.map(id=>{const list=document.querySelectorAll('#'+id),node=list[0];return [id,list.length,node?.closest('.arena-settings-section').dataset.settingsCategory,node?.closest('.arena-advanced-group')?.dataset.advanced||''];}),
   ['playerLivesSelect','paceBtn-1','arenaPowerMode','arenaFinisher','arenaRuleMaxHp','arenaRuleDamage','arenaClassData','arenaShowMinutes','arenaObsVerticalFormat','showFighterNamesToggle','showFighterHpBarsToggle','showCombatNumbersToggle','languageSelect','arenaRuntime_masterVolume','arenaRuntime_sfxVolume','arenaRuntime_musicVolume','arenaNarrator_on','btnStreamerControl','arenaKeyScheme','arenaRuntime_quality','arenaRuntime_renderFps',
    'enableCountdownsToggle','arenaMaxPlayers','arenaClassRule','arenaClassNumbers','arenaModeHeal','arenaRuleKnockback','arenaResetCombatRules','arenaClassPreferences','arenaEngage_vote','autoAudienceRateSettings','chatRetentionSettings','arenaObsVerticalOffset','arenaObsFooterHeight','showPowerTextToggle','hudOpacityRange','arenaShakeRange','arenaNarrator_volume','arenaNarratorTest','arenaPackImport','arenaWorkspaceReset','arenaExportDiagnostics']);
  const groups={match:3,combat:4,classes:1,audience:3,broadcast:5,audio:3,system:2},advanced=Object.entries(groups).flatMap(([key,n])=>Array(n).fill(key));
  const basic=['match','match','combat','combat','combat','combat','classes','audience','broadcast','broadcast','broadcast','broadcast','audio','audio','audio','audio','audio','controls','controls','system','system'];
  assert.deepEqual(where.map(([id,n,tab,group])=>[id,n,tab,group]),where.map(([id],i)=>[id,1,basic[i]||'advanced',basic[i]?'':advanced[i-basic.length]]));
  assert.equal(await page.locator('#settingsGeneralPanel').getByText('Paneles',{exact:false}).first().isVisible(),false);
 });
 await check('a fresh game has no gold number and every group is closed again on the way back',async()=>{
  assert.deepEqual(await counts(),{});assert.deepEqual(await shown(),[]);
  await page.locator('[data-settings-tab="advanced"]').click();await page.locator('[data-advanced="combat"]>summary').click();
  assert.deepEqual(await shown(),['combat']);assert.equal(await page.locator('#arenaRuleKnockback').isVisible(),true);
  await page.evaluate(()=>{toggleSettingsModal(false);toggleSettingsModal(true);});assert.deepEqual(await shown(),[]);
 });
 await check('the search finds an advanced setting, opens its group and leaves it closed when cleared',async()=>{
  const search=page.locator('#arenaSettingsSearch');await search.fill('Megáfono');assert.deepEqual(await shown(),['audio']);assert.equal(await page.locator('#arenaNarrator_mega').isVisible(),true);
  assert.equal(await page.locator('[data-advanced="match"]').isVisible(),false);
  await search.fill('');assert.deepEqual(await shown(),[]);assert.equal(await page.locator('.arena-advanced-group:visible').count(),7);
 });
 await check('a gold number counts what is not the factory setting, on its group and on the tab, and goes away with it',async()=>{
  await page.evaluate(()=>{setArenaCombatRule('knockback',1.5);setCombatDisplayOption('statusIcons',true);});
  assert.deepEqual(await counts(),{advanced:'2','group:combat':'1','group:broadcast':'1'},'the basic Combate tab does not count it');
  await page.locator('[data-advanced="broadcast"]>summary').click();await page.locator('#showStatusIconsToggle').click();
  await page.waitForFunction(()=>document.querySelector('[data-settings-tab="advanced"]').dataset.changes==='1');
  await page.evaluate(()=>setArenaCombatRule('knockback',1));assert.deepEqual(await counts(),{});
 });
 await check('the names of the groups follow the language and fit',async()=>{
  const seen=new Set();
  for(const language of LANGUAGES){
   await page.evaluate(l=>{setLanguage(l);toggleSettingsModal(false);toggleSettingsModal(true);},language);
   const r=await page.evaluate(()=>({title:document.querySelector('#arenaAdvancedSettings h3').textContent,names:[...document.querySelectorAll('.arena-advanced-group>summary>span')].map(n=>n.textContent),wide:[...document.querySelectorAll('#arenaAdvancedSettings .arena-advanced-group>summary,[data-settings-tab]')].filter(n=>n.scrollWidth>n.clientWidth+1).length}));
   // A PC without the game's letters uses wider ones: the name takes two lines instead of leaving its button.
   assert.equal(await page.evaluate(()=>{const tabs=[...document.querySelectorAll('[data-settings-tab]')];for(const n of tabs){n.style.setProperty('letter-spacing','1px');n.dataset.changes='12';}const wide=tabs.filter(n=>n.scrollWidth>n.clientWidth+1).length;for(const n of tabs){n.style.removeProperty('letter-spacing');delete n.dataset.changes;}return wide;}),0,language+' with wider letters');
   seen.add(r.title+r.names);assert.equal(r.names.filter(Boolean).length,7);assert.equal(r.wide,0,language);
  }
  assert.equal(seen.size,8);
 });
 await context.close();
 for(const [name,options] of [['phone',{viewport:{width:844,height:390},hasTouch:true,isMobile:true}],['PC',{viewport:{width:1366,height:768}}]])await check(`Opciones of Modo Juego has three tabs on a ${name}, each with its Avanzados closed every time and a gold number`,async()=>{
  const game=await open(options,'/mobile',()=>window.ArenaPlay&&arenaLiveInitialized&&arenaMatchReady),p=game.page;
  const tab=id=>p.locator('[data-option-tab='+id+']').click(),more=id=>p.locator('#arenaOptions-'+id+' .arena-option-more').click(),press=id=>p.locator('[data-option='+id+']>button').click();
  const seen=()=>p.evaluate(()=>[...document.querySelectorAll('#arenaGameOptions [data-option]')].filter(n=>n.checkVisibility()).map(n=>n.dataset.option));
  const changes=id=>p.evaluate(id=>document.querySelector('#arenaOptions-'+id+' .arena-option-more').dataset.changes||'',id);
  const phone=name==='phone';await p.evaluate(()=>{arenaMobileSetTouchMode('joystick');arenaGameShowOptions(true);});
  assert.deepEqual(await seen(),['masterVolume','musicVolume','narrator']);await more('sound');assert.deepEqual(await seen(),['masterVolume','musicVolume','narrator','sfxVolume','volume','echo','mega','voice']);
  await press('echo');assert.equal(await changes('sound'),'1');
  await p.evaluate(()=>{arenaGameShowOptions(false);arenaGameShowOptions(true);});assert.equal((await seen()).length,3);assert.equal(await changes('sound'),'1');await more('sound');await press('echo');assert.equal(await changes('sound'),'');
  await tab('controls');assert.deepEqual(await seen(),phone?['touch','vibration']:['vibration','keys','keyBinds','padBinds']);
  // v1.106 · PolKent: the slide aims Directo from the factory; the arrows of a value go both ways.
  await more('controls');const aim=p.locator('[data-option=aim]>button'),box=await aim.boundingBox(),now=()=>p.evaluate(()=>arenaMobileAimMode);
  assert.equal(await now(),'direct');await aim.click({position:{x:box.width-8,y:10}});assert.equal(await now(),'sling');assert.equal(await changes('controls'),'1');
  await aim.click({position:{x:8,y:10}});assert.equal(await now(),'direct');assert.equal(await changes('controls'),'');
  // v1.118 · PolKent: the zoom of the arena can be turned off, and it is kept.
  await tab('screen');assert.deepEqual(await seen(),['resolution','language']);await more('screen');
  const near=()=>p.evaluate(()=>{const was=[gameState,activeMode,fighters];gameState='COMBAT';activeMode='iso';fighters=[{isStreamer:true,hp:1,x:0,y:0}];const shared=arenaLink.near();[gameState,activeMode,fighters]=was;return [shared,arenaGameCameraNear()];});
  assert.deepEqual(await near(),[true,true]);await press('zoom');assert.deepEqual(await near(),[false,false]);assert.equal(await changes('screen'),'1');
  await p.evaluate(()=>{arenaPortableProfile={...arenaPortableProfile};});assert.equal(await p.evaluate(()=>Object.values(localStorage).some(v=>v.includes('"farCamera":true'))),true);await press('zoom');assert.deepEqual(await near(),[true,true]);
  // The name explains the setting, without an icon.
  assert.equal(await p.locator('#arenaGameOptions .arena-help-i').count(),0);await p.locator('[data-option=zoom]>span').click();assert.match(await p.locator('#arenaHelpTip').innerText(),/Arena/);
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#arenaGameOptions [data-arena-help],#arenaGameAdvancedSheet [data-arena-help]')].filter(n=>ARENA_SETTINGS_HELP[n.dataset.arenaHelp]?.length!==8).map(n=>n.dataset.arenaHelp)),[]);
  // The arrow beside the fighter can be hidden, like the numbers: drawn while a button is slid, and not once it is off.
  const arrow=()=>p.evaluate(()=>{const c=document.createElement('canvas');c.width=640;c.height=360;const real=drawArenaAimArrow;let n=0;drawArenaAimArrow=()=>{n++;};const was=gameState;gameState='COMBAT';window.ArenaMobileAim={x:1,y:0};
   try{renderWorldToViewport(c.getContext('2d'),640,360,480,300,1);}finally{drawArenaAimArrow=real;gameState=was;window.ArenaMobileAim=null;}return n>0;});
  assert.equal(await arrow(),true);await press('aimArrow');assert.equal(await arrow(),false);assert.equal(await changes('screen'),'1');assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('arenaLiveCombatDisplayV1')).aimArrow),false);
  await press('aimArrow');assert.equal(await arrow(),true);assert.equal(await changes('screen'),'');
  // The simulated chat went to Avanzadas of Jugar ahora.
  await p.evaluate(()=>{arenaGameShowOptions(false);arenaGameOpenSetup('player');document.querySelector('#arenaPortablePlay [data-rule-more]').click();});
  await p.locator('#arenaGameAdvancedSheet').getByText('Caos',{exact:true}).click();assert.equal(await p.evaluate(()=>autoAudienceRate),4);await p.locator('#arenaAdvancedReset').click();assert.equal(await p.evaluate(()=>autoAudienceRate===ARENA_START_DEFAULTS.autoAudienceRate),true);
  await game.context.close();
 });
 assert.deepEqual(errors,[]);console.log(`Advanced settings: ${checks.length} checks passed`);
}finally{await app.close();}
