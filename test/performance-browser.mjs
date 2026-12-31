// Reproducible CPU/raster workload. No TikTok connection and no machine-specific FPS assertions.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { chromium } from 'playwright';
import { classicStartScript, useClassicStart } from './browser-test-env.mjs';

const current = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const sources = [['current', current]];
if (process.env.ARENA_PERF_BASELINE) sources.unshift(['baseline', await readFile(process.env.ARENA_PERF_BASELINE, 'utf8')]);
const css = process.env.ARENA_TEST_CSS ? await readFile(process.env.ARENA_TEST_CSS, 'utf8') : null;
const localStyles = await readFile(new URL('../styles/arena-ui.css', import.meta.url));
const faces = await readFile(new URL('../portable/mobile-faces.js', import.meta.url));
const engineAssets=new Map(await Promise.all(['core','render','audio','settings','balance-evidence','voice','game'].map(async name=>['/engine/arena-'+name+'.js',await readFile(new URL('../engine/arena-'+name+'.js',import.meta.url))])));
// A saved baseline must load its own referenced modules. Mixing an old HTML
// with current settings/core can break startup or invalidate a combat comparison.
const baselineAssets=new Map();
if(process.env.ARENA_PERF_BASELINE)for(const match of sources[0][1].matchAll(/src="(engine\/[^"?]+)(?:\?[^\"]*)?"/g)){
  baselineAssets.set('/'+match[1],await readFile(join(dirname(process.env.ARENA_PERF_BASELINE),match[1])));
}
const server = createServer((req, res) => {
  const requestUrl=new URL(req.url,'http://localhost'),assetPath=requestUrl.pathname;
  if(/^\/engine\/arena-(core|render|audio|settings|balance-evidence|voice|game)\.js$/.test(assetPath)){res.writeHead(200,{'content-type':'text/javascript'});res.end((requestUrl.searchParams.get('arenaPerfSource')==='baseline'?baselineAssets:engineAssets).get(assetPath));return;}
  if (assetPath === '/portable/mobile-faces.js') { res.writeHead(200, {'content-type':'text/javascript'}); res.end(faces); return; }
  if (new URL(req.url, 'http://localhost').pathname === '/styles/arena-ui.css') {
    res.writeHead(200, {'content-type':'text/css; charset=utf-8'}); res.end(localStyles); return;
  }
  const name = new URL(req.url, 'http://localhost').searchParams.get('source');
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  let html=sources.find(([key]) => key === name)?.[1] || current;
  if(name==='baseline')html=html.replace(/(src="engine\/[^\"]+)(")/g,(_match,start,end)=>start+(start.includes('?')?'&':'?')+'arenaPerfSource=baseline'+end);
  res.end(html);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const gpuMode = process.argv.includes('--gpu');
const forceSprites=process.argv.includes('--sprites=force');
// Headless shell forces SwiftShader unless GPU autodetection is requested.
// --enable-gpu permits normal driver selection; it does not force hardware or
// bypass the browser's driver blocklist. The software control stays unchanged.
const launch = { headless: true, args: gpuMode ? ['--enable-gpu'] : ['--disable-gpu'] };
if (process.env.ARENA_BROWSER_EXECUTABLE) launch.executablePath = process.env.ARENA_BROWSER_EXECUTABLE;
if (process.env.ARENA_BROWSER_LIBRARY_PATH) launch.env = { ...process.env, LD_LIBRARY_PATH: process.env.ARENA_BROWSER_LIBRARY_PATH };
let browser,graphics=null,browserVersion=null,activeCheck=null;
const checks = [], errors = [], measurements = [], burstMeasurements = [], qualityMeasurements=[],sceneryMeasurements=[],textureCacheMeasurements=[];
const referenceStates = new Map();
const check = async (name, fn) => { activeCheck=name;await fn();checks.push(name);activeCheck=null;console.log('PASS',name); };
function createReport(failure=null){
  const sourceHashes=sources.map(([source,content])=>{
    const bytes=Buffer.from(content),assets=source==='baseline'?baselineAssets:engineAssets;
    return{source,version:content.match(/version: '([\d.]+)'/)?.[1]||assets.get('/engine/arena-game.js')?.toString().match(/version: '([\d.]+)'/)?.[1],
      gitBlob:createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'),
      modules:Object.fromEntries([...assets].map(([path,data])=>[path,createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex')]))};
  });
  return{status:failure?'failed':'passed',passed:checks.length,errors:failure?Math.max(1,errors.length):errors.length,checks,
    failure,measurements,burstMeasurements,qualityMeasurements,sceneryMeasurements,textureCacheMeasurements,sourceHashes,
    environment:{node:process.version,browser:browserVersion,
      gpu:gpuMode?'GPU autodetection requested with --enable-gpu; consult graphics featureStatus for actual acceleration':'disabled by test; software raster and readback included',
      launch:{headless:launch.headless,gpuAutodetectionRequested:gpuMode,gpuDisabledByTest:!gpuMode,args:launch.args},
      spritePathMode:forceSprites?'forced-for-functional-coverage':'automatic',
      drawTiming:gpuMode?'CPU command submission only; excludes GPU completion and presentation':'command submission and software raster readback',
      graphics,viewport:'1720x720',simulationHz:60,
      workload:'Constant-population timings disable knockback and suppress automatic specials; paired 128-player bursts restore normal HP, full knockback and all automatic specials for 180 ticks, rendering every sixth tick. Clock/RNG initialization is identical. Quality timings alternate on the same frozen peak-particle scene. Static scenery compares alternating direct/cached quiet frames of the same 128-fighter snapshot; it is bypassed during shake/flash. Forced sprites exercise the texture code on software and are functional coverage, not hardware certification. No FPS guarantee.'}};
}
try {
  browser = await chromium.launch(launch);
  browserVersion=await browser.version();
  const diagnostics = await browser.newBrowserCDPSession();
  try {
    const {gpu} = await diagnostics.send('SystemInfo.getInfo');
    graphics = {featureStatus:gpu.featureStatus, devices:gpu.devices,
      renderer:gpu.auxAttributes?.glRenderer, driverVendor:gpu.auxAttributes?.glVendor};
  } finally { await diagnostics.detach(); }
  console.log('GRAPHICS', JSON.stringify({canvas2d:graphics.featureStatus?.['2d_canvas'],
    compositing:graphics.featureStatus?.gpu_compositing, renderer:graphics.renderer}));
  for (const [source] of sources) {
    const page = await browser.newPage({ viewport: { width: 1720, height: 720 } });
    page.on('pageerror', error => errors.push(error.stack));
    await page.addInitScript(classicStartScript);
    await page.addInitScript(() => {
      let seed = 4521;
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
      // Only the automatic simulation loop is held. Layout/focus callbacks still run.
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => callback.name === 'gameLoop' ? 0 : raf(callback);
      // Remove wall-clock audience/RNG drift from the paired measurements.
      window.setInterval = () => 0;
      Date.now = () => 1800000000000;
    });
    if (css) {
      await page.route(/https:\/\/cdn\.tailwindcss\.com/, route => route.fulfill({ contentType: 'text/javascript', body: 'const style=document.createElement("style");style.textContent=' + JSON.stringify(css) + ';document.head.appendChild(style);' }));
      await page.route(/https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)/, route => route.abort());
    }
    await page.goto(`http://127.0.0.1:${server.address().port}/?source=${source}${forceSprites?'&arenaSprites=force':''}`, { waitUntil: 'load' });
    await useClassicStart(page);
    for (const count of [32, 64, 128]) {
      const setup = await page.evaluate(count => {
        soundEnabled = false; autoChatEnabled = false; countdownsEnabled = false;
        isGamePaused = false; gameState = 'LOBBY';
        // Constant-population CPU comparison: HP alone no longer prevents real ring-outs.
        // Use the same no-knockback control in both sources; full launches run below.
        setArenaCombatRule('knockback', 0);
        const start = performance.now();
        applyPlayerCountPreset(count); startCombatFromLobby(); autoAttackEnabled = true; setMonitorFocus('dual');
        // Keep a constant population while measuring normal pursuit/separation;
        // autonomous special bursts are exercised separately below.
        for (const f of fighters) { f.hp = f.maxHp = 100000; f.aiSpecialCooldown = 100000; }
        return { setupMs: performance.now() - start, bodies: fighters.length };
      }, count);
      assert.equal(setup.bodies, count);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
      const metrics = await page.evaluate(gpuMode => {
        const sample = (fn, iterations) => {
          for (let i = 0; i < 12; i++) fn();
          const values = [];
          for (let i = 0; i < iterations; i++) {
            const start = performance.now(); fn(); values.push(performance.now() - start);
          }
          values.sort((a, b) => a - b);
          return { mean: values.reduce((a, b) => a + b, 0) / values.length,
            median: values[Math.floor(values.length / 2)], p95: values[Math.floor(values.length * 0.95)] };
        };
        const targeting = sample(() => { for (const f of fighters) findPreferredCombatTarget(f); }, 60);
        const simulation = sample(updatePhysicsAndAI, 120);
        // The software control flushes raster work. GPU mode times command
        // submission only: reading pixels back would distort the normal path.
        const drawing = sample(() => {
          renderBothScreensSimultaneously();
          if (!gpuMode) { ctx16.getImageData(0, 0, 1, 1); ctx9.getImageData(0, 0, 1, 1); }
        }, 18);
        return { targeting, simulation, drawing, alive: fighters.filter(f => !f.eliminated).length,
          finite: fighters.every(f => [f.x, f.y, f.hp, f.energy].every(Number.isFinite)),
          snapshot:JSON.stringify({fighters,particles,floatingTexts,activeEffects,camera9x16,activeMode,gameState,slowMoFactor},
            (key,value) => key === 'lastAttacker' ? value?.id || null : value) };
      }, gpuMode);
      const {snapshot, ...timings} = metrics;
      const stateSHA256 = createHash('sha256').update(snapshot).digest('hex');
      if (source === 'baseline') referenceStates.set(count, stateSHA256);
      if (source === 'current' && referenceStates.has(count)) assert.equal(stateSHA256, referenceStates.get(count), `${count} fighters must match the baseline state exactly`);
      measurements.push({ source, count, ...setup, ...timings, stateSHA256 });
      assert.equal(metrics.alive, count); assert.equal(metrics.finite, true);
      if (source === 'current') checks.push(`${count} fighters simulate and render both captures with finite state`);
      console.log('MEASURE', JSON.stringify(measurements.at(-1)));
    }
    const burst = await page.evaluate(gpuMode => {
      setArenaCombatRule('knockback',1); gameState='LOBBY'; applyPlayerCountPreset(128); startCombatFromLobby();
      for (const f of fighters) { f.energy=100; f.aiSpecialCooldown=0; }
      const simulation=[], drawing=[];
      let maxParticles=0, maxEffects=0, maxTexts=0;window.arenaParticlePeak=null;
      for (let frame=0; frame<180; frame++) {
        const start=performance.now(); updatePhysicsAndAI(); simulation.push(performance.now()-start);
        if(!window.arenaParticlePeak||particles.length>window.arenaParticlePeak.particles.length)window.arenaParticlePeak=structuredClone({fighters,particles,activeEffects,floatingTexts,camera:camera9x16,screenShake,skyFlashTimer,skyFlashColor,activeMode,gameState,combatSeed:arenaCombatRandom.state(),visualSeed:arenaVisualRandomSource.state()});
        maxParticles=Math.max(maxParticles,particles.length); maxEffects=Math.max(maxEffects,activeEffects.length); maxTexts=Math.max(maxTexts,floatingTexts.length);
        if (frame%6===0) {
          const start=performance.now(); renderBothScreensSimultaneously();
          if (!gpuMode) {ctx16.getImageData(0,0,1,1);ctx9.getImageData(0,0,1,1);}
          drawing.push(performance.now()-start);
        }
      }
      const summarize=values=>{values.sort((a,b)=>a-b);return {mean:values.reduce((a,b)=>a+b,0)/values.length,median:values[Math.floor(values.length/2)],p95:values[Math.floor(values.length*.95)]};};
      return {simulation:summarize(simulation),drawing:summarize(drawing),maxParticles,maxEffects,maxTexts,
        caps:[MAX_PARTICLES,MAX_ACTIVE_EFFECTS,MAX_FLOATING_TEXTS], alive:fighters.filter(f=>!f.eliminated).length,
        finite:fighters.every(f=>[f.x,f.y,f.hp,f.energy].every(Number.isFinite)),
        snapshot:JSON.stringify({fighters,particles,floatingTexts,activeEffects,camera9x16,activeMode,gameState,slowMoFactor},
          (key,value)=>key==='lastAttacker'?value?.id||null:value)};
    },gpuMode);
    const {snapshot:burstSnapshot,...burstTimings}=burst;
    const burstSHA256=createHash('sha256').update(burstSnapshot).digest('hex');
    if(source==='baseline')referenceStates.set('burst',burstSHA256);
    if(source==='current'&&referenceStates.has('burst'))assert.equal(burstSHA256,referenceStates.get('burst'),'full knockback, powers and effects must match baseline state exactly');
    assert.equal(burst.finite,true); assert.ok(burst.maxParticles<=burst.caps[0]&&burst.maxEffects<=burst.caps[1]&&burst.maxTexts<=burst.caps[2]);
    burstMeasurements.push({source,count:128,frames:180,drawnFrames:30,...burstTimings,stateSHA256:burstSHA256});
    if(source==='current')checks.push('128-player full-power burst retains finite state, bounded effects and baseline parity when provided');
    console.log('BURST',JSON.stringify(burstMeasurements.at(-1)));
    if(source==='current'){
      const quality=await page.evaluate(gpuMode=>{
        const peak=window.arenaParticlePeak;fighters=peak.fighters;particles=peak.particles;activeEffects=peak.activeEffects;floatingTexts=peak.floatingTexts;Object.assign(camera9x16,peak.camera);
        screenShake=peak.screenShake;skyFlashTimer=peak.skyFlashTimer;skyFlashColor=peak.skyFlashColor;activeMode=peak.activeMode;gameState=peak.gameState;arenaCombatRandom.reset(peak.combatSeed);arenaVisualRandomSource.reset(peak.visualSeed);
        const state=()=>JSON.stringify({fighters,particles,activeEffects,floatingTexts,combatSeed:arenaCombatRandom.state(),visualSeed:arenaVisualRandomSource.state()},(key,value)=>key==='lastAttacker'?value?.id||null:value);
        const before=state(),samples={high:[],balanced:[],performance:[]},render=()=>{renderBothScreensSimultaneously();if(!gpuMode){ctx16.getImageData(0,0,1,1);ctx9.getImageData(0,0,1,1);}};
        for(const key of Object.keys(samples)){arenaRuntime.quality=key;for(let i=0;i<5;i++)render();}
        for(let i=0;i<24;i++)for(const key of i%2?['high','balanced','performance']:['performance','balanced','high']){arenaRuntime.quality=key;const t=performance.now();render();samples[key].push(performance.now()-t);}
        const stats=values=>{values.sort((a,b)=>a-b);return {mean:values.reduce((a,b)=>a+b,0)/values.length,p95:values[Math.floor(values.length*.95)],samples:values.length};};
        arenaRuntime.quality='balanced';window.arenaParticlePeak=null;
        return {particles:particles.length,alive:fighters.filter(f=>!f.eliminated).length,qualities:Object.fromEntries(Object.entries(samples).map(([key,values])=>[key,stats(values)])),simulationUnchanged:before===state(),captures:[[canvas16.width,canvas16.height],[canvas9.width,canvas9.height]]};
      },gpuMode);
      assert.equal(quality.simulationUnchanged,true);assert.deepEqual(quality.captures,[[1920,1080],[1080,1920]]);qualityMeasurements.push(quality);checks.push('quality budgets preserve simulation and native Full HD at a captured particle peak');console.log('QUALITY',JSON.stringify(quality));
    }
    if(source==='current'){
      // Reproduce the problematic real-world worst case: all 128 participants
      // release a class special in one tick; then exercise both Full HD views.
      // Timing is diagnostic, not a hardware-independent FPS guarantee.
      const stress=await page.evaluate(gpuMode=>{
        gameState='LOBBY';applyPlayerCountPreset(128);startCombatFromLobby();
        setArenaCombatRule('knockback',0);
        for(const actor of fighters){
          actor.hp=actor.maxHp=1000000;
          actor.energy=100;
          actor.aiSpecialCooldown=100000;
        }
        const feed=document.getElementById('chatFeed');
        const chatObserver=new MutationObserver(()=>{});
        chatObserver.observe(feed,{childList:true});
        const start=performance.now();
        let executed=0;
        // Model a genuine same-tick AI release: chat is flushed once at the
        // end of the simulated tick instead of measuring 128 separate layouts.
        arenaChatTickBatchActive=true;
        for(const actor of [...fighters]){
          const cmd=CLASS_COMMANDS[actor.archetypeKey]?.powers?.[0];
          if(cmd&&executeFighterSkill(actor,cmd)!==false)executed++;
        }
        flushArenaTickChatBatch();
        const castingMs=performance.now()-start;
        const mutations=chatObserver.takeRecords();chatObserver.disconnect();
        const appended=mutations.flatMap(record=>[...record.addedNodes])
          .filter(node=>node.dataset?.chatEvent==='special').length;
        const batchMutations=mutations.filter(record=>record.addedNodes.length>0).length;
        const draw=[],sim=[];
        for(let frame=0;frame<90;frame++){
          const t=performance.now();updatePhysicsAndAI();sim.push(performance.now()-t);
          if(frame%3===0){
            const t=performance.now();renderBothScreensSimultaneously();
            if(!gpuMode){ctx16.getImageData(0,0,1,1);ctx9.getImageData(0,0,1,1);}
            draw.push(performance.now()-t);
          }
        }
        const summarize=rows=>{
          rows.sort((a,b)=>a-b);
          return {median:rows[Math.floor(rows.length*.5)],p95:rows[Math.floor(rows.length*.95)],
            max:rows.at(-1),mean:rows.reduce((sum,n)=>sum+n,0)/rows.length};
        };
        return {fighters:fighters.length,executed,castingMs,appended,batchMutations,
          simulation:summarize(sim),drawing:summarize(draw),
          capped:particles.length<=MAX_PARTICLES&&activeEffects.length<=MAX_ACTIVE_EFFECTS,
          finite:fighters.every(p=>[p.x,p.y,p.hp,p.energy].every(Number.isFinite)),
          resolution:[[canvas16.width,canvas16.height],[canvas9.width,canvas9.height]]};
      },gpuMode);
      assert.equal(stress.fighters,128);assert.equal(stress.executed,128);
      assert.equal(stress.appended,128);assert.equal(stress.batchMutations,1);
      assert.equal(stress.finite,true);assert.equal(stress.capped,true);
      assert.deepEqual(stress.resolution,[[1920,1080],[1080,1920]]);
      checks.push('128 synchronous specials cast and render both unchanged Full HD captures');
      console.log('CAST_STRESS',JSON.stringify({
        ...stress,warning:stress.drawing.p95>33.3?'Drawing p95 exceeds 33.3 ms on this environment'
        :stress.drawing.p95>16.7?'Drawing p95 exceeds 16.7 ms on this environment'
        :'No threshold warning from this environment'
      }));
      // Restore the rule in the page context, not the Node test runner.
      await page.evaluate(() => setArenaCombatRule('knockback',1));
    }
    await page.evaluate(()=>{gameState='LOBBY';applyPlayerCountPreset(128);startCombatFromLobby();});
    if (source === 'current') {
      await check('Full HD captures are opaque and remain eligible for automatic hardware rasterization', async () => {
        const attributes = await page.evaluate(() => [ctx16,ctx9].map(ctx => ctx.getContextAttributes()));
        for (const context of attributes) {
          assert.equal(context.alpha, false);
          assert.equal(context.willReadFrequently, false);
        }
      });
      await check('target options retain existing DOM nodes and selection while only eliminated options disappear', async () => {
        const result = await page.evaluate(() => {
          const select = document.getElementById('targetFighterSelect');
          updateTargetSelectDropdown();
          const options = Array.from(select.options);
          const target = fighters[1]; select.value = String(target.id);
          const observer = new MutationObserver(() => {});
          observer.observe(select, {childList:true, subtree:true, characterData:true});
          updateTargetSelectDropdown(); const unchanged = observer.takeRecords().length;
          fighters[0].eliminated = true; updateTargetSelectDropdown();
          const retained = Array.from(select.options).every(option => options.includes(option));
          const chosen = select.value === String(target.id);
          const removed = !Array.from(select.options).some(option => option.value === String(fighters[0].id));
          fighters[0].eliminated = false; updateTargetSelectDropdown();
          observer.disconnect();
          return {unchanged, retained, chosen, removed, size:select.options.length};
        });
        assert.deepEqual(result, {unchanged:0, retained:true, chosen:true, removed:true, size:129});
      });
      await check('reevaluating an unchanged arena mode does not rebuild its HUD or badges', async () => {
        const mutations = await page.evaluate(() => {
          evaluateArenaMode(true);
          const observer = new MutationObserver(() => {});
          for (const id of ['autoBadge-1v1','autoBadge-smash','autoBadge-iso',
            'hudModeIcon16','hudModeTitle16','hudFighterCount16','hudFighterCount9']) {
            observer.observe(document.getElementById(id), {subtree:true, childList:true, attributes:true, characterData:true});
          }
          evaluateArenaMode(true);
          const count = observer.takeRecords().length; observer.disconnect(); return count;
        });
        assert.equal(mutations, 0);
      });
      await check('both captures share one animation clock and rendering consumes no combat randomness', async () => {
        const result = await page.evaluate(() => {
          const clock=Date.now, random=Math.random;
          let clockCalls=0, randomCalls=0;
          Date.now=()=>1800000000000+clockCalls++;
          Math.random=()=>{randomCalls++;return random();};
          const before=JSON.stringify(ArenaLive.getFighters());
          try {
            renderBothScreensSimultaneously();
            return {clockCalls,randomCalls,unchanged:before===JSON.stringify(ArenaLive.getFighters())};
          } finally {Date.now=clock;Math.random=random;}
        });
        assert.deepEqual(result,{clockCalls:1,randomCalls:0,unchanged:true});
      });
      await check('active bonus symbols do not shift the name and class text baseline', async () => {
        const result = await page.evaluate(() => {
          const fighter=fighters[0], boost=fighter.likeBoostTimer;
          const fill=CanvasRenderingContext2D.prototype.fillText, baselines=[];
          const classTitle=ARCHETYPES.find(a=>a.key===fighter.archetypeKey).title;
          fighter.likeBoostTimer=100;
          CanvasRenderingContext2D.prototype.fillText=function(text,...args){
            if(text===classTitle||String(text).includes(fighter.name.slice(0,7)))baselines.push(this.textBaseline);
            return fill.call(this,text,...args);
          };
          try {drawFighterOnCtx(ctx16,fighter);return {baselines, accelerated:arenaGpuSpritesEnabled,
            sprite:Boolean(arenaFighterLabelCache.get(fighter)?.[0]?.sprite)};}
          finally {fighter.likeBoostTimer=boost;CanvasRenderingContext2D.prototype.fillText=fill;}
        });
        if(result.accelerated)assert.equal(result.sprite,true);
        else {assert.ok(result.baselines.length>=2); assert.ok(result.baselines.every(value=>value==='alphabetic'));}
      });
      await page.evaluate(()=>setArenaCombatRule('knockback',1));
      await check('128-player scenario also loads during combat; mode transitions and capacity remain correct', async () => {
        const result = await page.evaluate(() => {
          // Previous stress probes may finish a round. Begin a fresh valid round
          // rather than asking a locked winner screen to accept new entrants.
          openLobby(true);
          applyPlayerCountPreset(8); const smash = [fighters.length, activeMode];
          applyPlayerCountPreset(128); const arena = [fighters.length, activeMode];
          setArenaCombatRule('maxPlayers', 32); applyPlayerCountPreset(128);
          const capped = [fighters.length, getArenaPlayerLimit()];
          setArenaCombatRule('maxPlayers', 128); applyPlayerCountPreset(128);
          return { smash, arena, capped, restored: fighters.length };
        });
        assert.deepEqual(result, { smash: [8, 'smash'], arena: [128, 'iso'], capped: [32, 32], restored: 128 });
      });
      await check('preparation skips its hidden capture and switching or dual view repaints fresh game state', async () => {
        const result = await page.evaluate(() => {
          const red = ctx => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#ff0000'; ctx.fillRect(0, 0, 1, 1); ctx.restore(); };
          const isRed = ctx => { const p = ctx.getImageData(0, 0, 1, 1).data; return p[0] === 255 && p[1] === 0 && p[2] === 0; };
          setMonitorFocus('16:9'); red(ctx9); renderBothScreensSimultaneously(); const hidden9 = isRed(ctx9);
          setMonitorFocus('9:16'); red(ctx16); renderBothScreensSimultaneously();
          const hidden16 = isRed(ctx16), fresh9 = !isRed(ctx9);
          setMonitorFocus('dual'); renderBothScreensSimultaneously();
          return { hidden9, hidden16, fresh9, fresh16: !isRed(ctx16) };
        });
        assert.deepEqual(result, { hidden9: true, hidden16: true, fresh9: true, fresh16: true });
      });
      await check('cached static scenery matches direct Full HD pixels in every mode and phase',async()=>{
        await page.evaluate(()=>document.fonts.ready);
        const rows=await page.evaluate(()=>{
          const saved={fighters,particles,activeEffects,floatingTexts,gameState,activeMode,skyFlashTimer};
          const original=paintArenaStaticViewport,rows=[];
          try{
            particles=[];activeEffects=[];floatingTexts=[];skyFlashTimer=0;
            for(const mode of ['iso','smash','1v1'])for(const phase of ['LOBBY','COMBAT','VICTORY']){
              activeMode=mode;gameState=phase;
              const draw=()=>renderWorldToViewport(ctx16,960,540,480,291.6,mode==='1v1'?1.12:1,[],{x:0,y:0},123);
              draw();const cached=ctx16.getImageData(0,0,1920,1080).data;
              paintArenaStaticViewport=()=>false;draw();paintArenaStaticViewport=original;
              const direct=ctx16.getImageData(0,0,1920,1080).data;let differences=0,maxDelta=0;
              for(let i=0;i<cached.length;i++)if(cached[i]!==direct[i]){differences++;maxDelta=Math.max(maxDelta,Math.abs(cached[i]-direct[i]));}
              rows.push({mode,phase,differences,maxDelta});
            }
            return rows;
          }finally{paintArenaStaticViewport=original;fighters=saved.fighters;particles=saved.particles;activeEffects=saved.activeEffects;floatingTexts=saved.floatingTexts;gameState=saved.gameState;activeMode=saved.activeMode;skyFlashTimer=saved.skyFlashTimer;}
        });
        assert.equal(rows.length,9);assert.ok(rows.every(r=>r.differences===0),JSON.stringify(rows));
      });
      await check('static scenery cache survives shake and flash and measures 128 fighters without advancing combat',async()=>{
        const result=await page.evaluate(gpuMode=>{
          gameState='LOBBY';applyPlayerCountPreset(128);startCombatFromLobby();setMonitorFocus('dual');screenShake=0;skyFlashTimer=0;Object.assign(camera16x9,ARENA_CAMERA16_REST);
          const original=paintArenaStaticViewport;
          const draw=()=>{renderBothScreensSimultaneously();if(!gpuMode){ctx16.getImageData(0,0,1,1);ctx9.getImageData(0,0,1,1);}};
          const state=()=>JSON.stringify({fighters,particles,activeEffects,floatingTexts,combatSeed:arenaCombatRandom.state(),visualSeed:arenaVisualRandomSource.state()},(key,value)=>key==='lastAttacker'?value?.id||null:value);
          const before=state();draw();const entry=arenaStaticViewportCache.get(ctx16);
          renderWorldToViewport(ctx16,960,540,480,291.6,1,[],{x:2,y:-1},123);
          const keptOnShake=arenaStaticViewportCache.get(ctx16)===entry;
          skyFlashTimer=10;draw();const keptOnFlash=arenaStaticViewportCache.get(ctx16)===entry;skyFlashTimer=0;draw();
          const samples={direct:[],cached:[]};
          try{
            for(const enabled of [false,true]){paintArenaStaticViewport=enabled?original:()=>false;for(let i=0;i<6;i++)draw();}
            for(let i=0;i<24;i++)for(const key of i%2?['direct','cached']:['cached','direct']){
              paintArenaStaticViewport=key==='cached'?original:()=>false;const t=performance.now();draw();samples[key].push(performance.now()-t);
            }
          }finally{paintArenaStaticViewport=original;}
          const stats=values=>{values.sort((a,b)=>a-b);return{median:values[12],mean:values.reduce((a,b)=>a+b,0)/values.length,p95:values[Math.floor(values.length*.95)],samples:values.length};};
          return{keptOnShake,keptOnFlash,reused:arenaStaticViewportCache.get(ctx16)===entry,unchanged:state()===before,layerBytes:entry.layer.width*entry.layer.height*4,direct:stats(samples.direct),cached:stats(samples.cached)};
        },gpuMode);
        assert.equal(result.keptOnShake,true);assert.equal(result.keptOnFlash,true);assert.equal(result.reused,true);assert.equal(result.unchanged,true);assert.equal(result.layerBytes,1920*1080*4);
        sceneryMeasurements.push(result);console.log('STATIC_SCENERY',JSON.stringify(result));
      });
      await check('offscreen vertical beams visibly cross both portrait edges',async()=>{
        const result=await page.evaluate(()=>{
          const saved={particles,activeEffects,floatingTexts,gameState,skyFlashTimer};
          try{
            particles=[];floatingTexts=[];gameState='COMBAT';skyFlashTimer=0;const hits=[];
            const bounds=getArenaViewportBounds(540,960,480,302.4,.64);
            for(const dirY of [-1,1]){
              activeEffects=[{type:'energyWave',x:480,y:dirY<0?bounds.bottom+200:bounds.top-200,dirY,timer:36,maxTimer:36}];
              renderWorldToViewport(ctx9,540,960,480,302.4,.64,[],{x:0,y:0},123);
              hits.push([1,1918].every(y=>{const p=ctx9.getImageData(540,y,1,1).data;return p[0]>240&&p[1]>230&&p[2]>200;/* v0.59: warm pale core #fff4d6 */}));
            }
            return hits;
          }finally{particles=saved.particles;activeEffects=saved.activeEffects;floatingTexts=saved.floatingTexts;gameState=saved.gameState;skyFlashTimer=saved.skyFlashTimer;}
        });assert.deepEqual(result,[true,true]);
      });
      await check('label metric cache follows renamed fighters, life counters and loaded fonts', async () => {
        const result = await page.evaluate(() => {
          renderBothScreensSimultaneously();
          const original = CanvasRenderingContext2D.prototype.measureText;
          let calls = 0;
          CanvasRenderingContext2D.prototype.measureText = function(...args) { calls++; return original.apply(this, args); };
          try {
            renderBothScreensSimultaneously(); const unchanged = calls;
            fighters[0].name = '@NuevoNombreDePrueba'; renderBothScreensSimultaneously(); const renamed = calls;
            fighters[0].joinsUsed++; renderBothScreensSimultaneously(); const lifeChanged = calls;
            document.fonts.dispatchEvent(new Event('loadingdone')); renderBothScreensSimultaneously();
            return { unchanged, renamed, lifeChanged, fontsChanged: calls };
          } finally { CanvasRenderingContext2D.prototype.measureText = original; }
        });
        assert.equal(result.unchanged, 0);
        assert.ok(result.renamed >= 2); assert.ok(result.lifeChanged > result.renamed);
        assert.ok(result.fontsChanged > result.lifeChanged);
      });
      await check('128 fighters reuse label/body textures while live status and combat text remain visible', async () => {
        const result = await page.evaluate(() => {
          gameState = 'LOBBY';
          applyPlayerCountPreset(128);
          startCombatFromLobby();
          setMonitorFocus('dual');
          renderBothScreensSimultaneously();
          const original = CanvasRenderingContext2D.prototype.fillText;
          const originalStroke=CanvasRenderingContext2D.prototype.stroke,originalDraw=CanvasRenderingContext2D.prototype.drawImage,originalCreate=document.createElement;
          // v0.54: bodies are cached pixel-art frames. Warm every frame first so the
          // measured render only copies images and never builds a new canvas.
          for(const kind of ['kame','ninja','titan','trueno','esmeralda','bushido','guardian'])for(const [state,count] of [['idle',6],['run',8],['attack',8],['hurt',1]])
            for(let frame=0;frame<count;frame++)for(const facing of [1,-1])for(const streamer of [false,true])ArenaRender.pixelFighterSprite(kind,state,frame,facing,streamer);
          const cachedLabels=fighters.map(f=>[f,...(arenaFighterLabelCache.get(f)||[])]);
          const labelSprites=new Set(cachedLabels.flatMap(([, ...entries])=>entries.map(e=>e?.sprite)).filter(Boolean));
          const liveTexts=new Set(Array.from({length:20},(_,i)=>'cache_live_'+i));
          const previousPowerText=showPowerText,previousStatusIcons=showStatusIcons;showPowerText=true;showStatusIcons=true;
          for(const text of liveTexts)spawnFloatingText(480,300,text,'#ffffff',12,'power');
          fighters[0].immunityTimer=60;fighters[0].shieldTimer=60;fighters[0].shieldHP=20;
          fighters[0].hp-=17;fighters[0].energy-=5;
          let calls=0,offscreenTextCalls=0,dynamicTextCalls=0,statusCalls=0,createdCanvases=0;
          const labelDraws=[0,0],pixelDraws=[0,0];
          CanvasRenderingContext2D.prototype.fillText = function(...args) {
            calls++;
            if(this!==ctx16&&this!==ctx9)offscreenTextCalls++;
            else if(liveTexts.has(args[0]))dynamicTextCalls++;
            return original.apply(this,args);
          };
          CanvasRenderingContext2D.prototype.drawImage=function(...args){
            const slot=this===ctx16?0:this===ctx9?1:-1;
            if(slot>=0){if(labelSprites.has(args[0]))labelDraws[slot]++;
              if(args[0].joints!==undefined||args[0].ox!==undefined)pixelDraws[slot]++;}
            return originalDraw.apply(this,args);
          };
          // Status symbols are drawn as icons (Path2D), so they are counted against the same frame without them.
          let iconStrokes=0;
          CanvasRenderingContext2D.prototype.stroke=function(...args){if(args[0] instanceof Path2D&&(this===ctx16||this===ctx9))iconStrokes++;return originalStroke.apply(this,args);};
          document.createElement=function(...args){if(String(args[0]).toLowerCase()==='canvas')createdCanvases++;return originalCreate.apply(this,args);};
          try {
            renderBothScreensSimultaneously();
            const measured=[calls,offscreenTextCalls,dynamicTextCalls,createdCanvases,...labelDraws,...pixelDraws],withIcons=iconStrokes;
            iconStrokes=0;showStatusIcons=false;renderBothScreensSimultaneously();statusCalls=withIcons-iconStrokes;
            [calls,offscreenTextCalls,dynamicTextCalls,createdCanvases,labelDraws[0],labelDraws[1],pixelDraws[0],pixelDraws[1]]=measured;
            return{calls,offscreenTextCalls,dynamicTextCalls,statusCalls,createdCanvases,labelDraws,pixelDraws,
              labelsReused:cachedLabels.every(([f,...entries])=>entries.every((entry,i)=>arenaFighterLabelCache.get(f)?.[i]===entry)),
              players:fighters.length,usingSprites:arenaGpuSpritesEnabled,
              cached16:fighters.filter(f=>Boolean(arenaFighterLabelCache.get(f)?.[0]?.sprite)).length,
              cached9:fighters.filter(f=>Boolean(arenaFighterLabelCache.get(f)?.[1]?.sprite)).length,
              dimensions:[[canvas16.width,canvas16.height],[canvas9.width,canvas9.height]] };
          } finally {
            CanvasRenderingContext2D.prototype.fillText = original;CanvasRenderingContext2D.prototype.stroke=originalStroke;
            CanvasRenderingContext2D.prototype.drawImage=originalDraw;document.createElement=originalCreate;
            showPowerText=previousPowerText;showStatusIcons=previousStatusIcons;
          }
        });
        textureCacheMeasurements.push(result);
        console.log('TEXTURE_CACHE',JSON.stringify(result));
        assert.equal(result.players,128);
        assert.equal(result.createdCanvases,0);assert.equal(result.labelsReused,true);
        assert.equal(result.dynamicTextCalls,40,'live floating texts must still draw on both captures');
        assert.ok(result.statusCalls>=2,'with status icons switched on, active shield and immunity symbols must remain visible');
        if(forceSprites)assert.equal(result.usingSprites,true,'forced coverage must exercise the sprite path');
        assert.equal(result.pixelDraws[0],128,'every fighter body is one cached pixel-art frame on the 16:9 capture');
        if(result.usingSprites){
          assert.equal(result.cached16,128);
          assert.ok(result.cached9>0&&result.cached9<=128);
          assert.equal(result.offscreenTextCalls,0,'cached labels must not rasterize glyphs again');
          assert.deepEqual(result.labelDraws,[128,result.cached9],'both captures draw the cached name/class textures');
          assert.deepEqual(result.pixelDraws,[128,result.cached9],'both captures draw the cached pixel-art bodies');
        } else {
          assert.equal(result.cached16,0);
          assert.ok(result.calls>=128,'software path retains the direct vector text drawing');
        }
        assert.deepEqual(result.dimensions,[[1920,1080],[1080,1920]]);
      });
      await check('unchanged duel HUD values do not recreate text or trigger localization each frame', async () => {
        const mutations = await page.evaluate(() => {
          applyPlayerCountPreset(2); renderBothScreensSimultaneously();
          const observer = new MutationObserver(() => {});
          for (const suffix of ['16', '9']) observer.observe(document.getElementById(`hud1v1Bars${suffix}`), { subtree: true, childList: true, attributes: true });
          renderBothScreensSimultaneously();
          const count = observer.takeRecords().length; observer.disconnect();
          applyPlayerCountPreset(128);
          return count;
        });
        assert.equal(mutations, 0);
      });
      await check('128 autonomous fighters still charge/fire specials and keep transient effects bounded', async () => {
        const result = await page.evaluate(() => {
          startCombatFromLobby(); autoAttackEnabled = true;
          for (const f of fighters) { f.hp = f.maxHp = 100000; f.aiSpecialCooldown = 0; f.energy = 100; }
          const feed=document.getElementById('chatFeed');feed.replaceChildren();
          const observer=new MutationObserver(()=>{});observer.observe(feed,{childList:true});
          const execute=executeFighterSkill;let executed=0,charging=0,maxEffects=0,maxParticles=0;
          executeFighterSkill=(...args)=>{executed++;return execute(...args);};
          try {
            updatePhysicsAndAI();charging=fighters.filter(f=>f.castingSkill).length;
            for (let i = 0; i < 180; i++) {
              updatePhysicsAndAI();
              maxEffects = Math.max(maxEffects, activeEffects.length); maxParticles = Math.max(maxParticles, particles.length);
            }
          } finally {executeFighterSkill=execute;}
          const logged=observer.takeRecords().flatMap(r=>[...r.addedNodes]).filter(n=>n.dataset?.chatEvent==='special');observer.disconnect();
          renderBothScreensSimultaneously();
          return { charging, maxEffects, maxParticles, capEffects: MAX_ACTIVE_EFFECTS, capParticles: MAX_PARTICLES,
            executed,logged:logged.length,linked:logged.every(n=>fighters.some(f=>f.id===n.dataset.fighterId&&CLASS_COMMANDS[f.archetypeKey].powers[0]===n.dataset.command)),history:feed.childElementCount,retention:chatRetention,
            fired: fighters.some(f => f.energy < 100 && !f.castingSkill),
            finite: fighters.every(f => [f.x, f.y, f.hp, f.energy].every(Number.isFinite)) };
        });
        assert.ok(result.charging > 0); assert.equal(result.fired, true); assert.equal(result.finite, true);
        assert.ok(result.maxEffects <= result.capEffects); assert.ok(result.maxParticles <= result.capParticles);
        assert.ok(result.executed>0);assert.equal(result.logged,result.executed);assert.equal(result.linked,true);assert.ok(result.history<=result.retention);
      });
      await check('128-player powers retain real text and damage labels while transient history remains bounded',async()=>{
        const result=await page.evaluate(()=>{
          gameState='LOBBY';applyPlayerCountPreset(128);startCombatFromLobby();autoAttackEnabled=true;
          setCombatDisplayOption('powerText',true);setCombatDisplayOption('numbers',true);
          for(const f of fighters){f.hp=f.maxHp=100000;f.aiSpecialCooldown=0;f.energy=100;}
          for(let i=0;i<90;i++)updatePhysicsAndAI();
          // Include a dense burst after real autonomous casts; old animations must be discarded.
          for(let i=0;i<300;i++)spawnFloatingText(200,300,i%2?'☄️ Onda':'−12');
          renderBothScreensSimultaneously();
          const result={count:floatingTexts.length,cap:MAX_FLOATING_TEXTS,names:floatingTexts.some(ft=>ft.text.includes('Onda')),numbers:floatingTexts.some(ft=>ft.text.includes('12')),finite:fighters.every(f=>[f.x,f.y,f.hp,f.energy].every(Number.isFinite))};
          setCombatDisplayOption('powerText',false);setCombatDisplayOption('numbers',false);return result;
        });
        assert.equal(result.count,result.cap);assert.equal(result.names,true);assert.equal(result.numbers,true);assert.equal(result.finite,true);
      });
      await check('expired KO notices release detached badges instead of accumulating through a stream', async () => {
        await page.evaluate(() => { addKillFeed('K.O. performance cleanup', 'ko'); });
        await page.waitForFunction(() => !koFeedBatch.has('K.O. performance cleanup'), null, { timeout: 5000 });
      });
      await check('replacing a scenario clears old powers and a pending victory cannot overwrite the new match', async () => {
        const result = await page.evaluate(() => {
          triggerFinalKOSequence(fighters[0], 'Prueba de ronda anterior');
          addActiveEffect({ type: 'energyWave', x: 100, y: 100, timer: 200, maxTimer: 200 });
          applyPlayerCountPreset(64);
          return { bodies: fighters.length, oldEffects: activeEffects.length, finalizing: koSequenceActive, pace: slowMoFactor };
        });
        assert.deepEqual(result, { bodies: 64, oldEffects: 0, finalizing: false, pace: 1 });
        await page.waitForTimeout(2800);
        assert.equal(await page.evaluate(() => gameState), 'COMBAT');
        assert.equal(await page.evaluate(() => fighters.length), 64);
      });
      await check('500 received comments keep history and automatic follow without rebuilding toolbar state per message', async () => {
        await page.evaluate(() => {
          window.WebSocket = class extends EventTarget {
            constructor() { super(); window.arenaPerformanceSocket = this; queueMicrotask(() => this.dispatchEvent(new Event('open'))); }
            // The bridge closes its socket on pagehide, which fires when the test page closes.
            close() {}
          };
        });
        await page.addScriptTag({ content: await readFile(new URL('../bridge/bridge-client.js', import.meta.url), 'utf8') });
        const burst = await page.evaluate(() => {
          const socket = window.arenaPerformanceSocket;
          const deliver = value => socket.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(value) }));
          deliver({ type: 'status', phase: 'connected', account: '@polkent.live', isController: true });
          let statusEvents = 0;
          const changed = () => statusEvents++;
          window.addEventListener('arena-bridge-status', changed);
          const start = performance.now();
          for (let i = 0; i < 500; i++) deliver({ type: 'chat', platformKey: 'tiktok', username: 'perf_receive', message: i % 20 === 0 ? '!jugar' : `comentario ${i}` });
          window.removeEventListener('arena-bridge-status', changed);
          return { dispatchMs: performance.now() - start, statusEvents };
        });
        await page.waitForFunction(() => document.getElementById('bridge-count').textContent.includes('500'));
        assert.equal(burst.statusEvents, 0);
        assert.equal(await page.locator('.arena-tiktok-chat-line').count(), 450);
        assert.ok(await page.locator('.arena-tiktok-chat-line.is-command').count() > 0);
        assert.equal(await page.locator('#arenaTikTokChatFeed').evaluate(n => n.scrollHeight - n.scrollTop - n.clientHeight < 3), true);
        console.log('CHAT_BURST', JSON.stringify(burst));
      });
      if (process.env.ARENA_TEST_SCREENSHOTS) {
        await mkdir(process.env.ARENA_TEST_SCREENSHOTS, { recursive: true });
        await page.evaluate(() => { gameState = 'LOBBY'; applyPlayerCountPreset(128); });
        await page.locator('#btnFullscreenDual').click();
        await page.evaluate(() => renderBothScreensSimultaneously());
        await page.screenshot({ path: join(process.env.ARENA_TEST_SCREENSHOTS, 'stream-128.png') });
      }
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  const report=createReport();
  if (process.env.ARENA_PERF_REPORT) await writeFile(process.env.ARENA_PERF_REPORT, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
} catch(error) {
  if(process.env.ARENA_PERF_REPORT)try{
    const failure={check:activeCheck,name:error.name||'Error',message:String(error.message).slice(0,1200)};
    await writeFile(process.env.ARENA_PERF_REPORT,JSON.stringify(createReport(failure),null,2)+'\n');
  }catch{/* Preserve the original test failure if the report cannot be written. */}
  throw error;
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
