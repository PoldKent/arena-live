import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const html=await readEngineSource();
const renderHelpers=await readFile(new URL('../engine/arena-render.js',import.meta.url),'utf8');
const source=name=>{
  const match=html.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));
  assert.ok(match,name);return match[0];
};
const engine=()=>{
  const e=vm.createContext({WORLD_W:960,WORLD_H:540,activeEffects:[],fighters:[]});
  // Draw helpers now share the production ArenaRender.effectVisible culler.
  // Load the real renderer in the VM instead of mocking its behavior.
  vm.runInContext(renderHelpers,e);
  vm.runInContext(['getArenaViewportBounds','drawSpecialEffectsOnCtx'].map(source).join('\n'),e);return e;
};
const recorder=()=>{
  const paths=[],rects=[];
  return {paths,rects,save(){},restore(){},beginPath(){},stroke(){},
    moveTo(x,y){paths.push(['move',x,y]);},lineTo(x,y){paths.push(['line',x,y]);},
    fillRect(...args){rects.push(args);},createLinearGradient(){return {addColorStop(){}};},
    closePath(){},fill(){},arc(){},ellipse(){},bezierCurveTo(){},quadraticCurveTo(){}};
};
test('both capture backing stores are Full HD, with logical simulation dimensions retained',()=>{
  assert.match(html, /id="canvas16x9" width="1920" height="1080"/);
  assert.match(html, /id="canvas9x16" width="1080" height="1920"/);
  assert.match(html, /const WORLD_W = 960;/);assert.match(html, /const WORLD_H = 540;/);
});
test('camera inverse bounds put every logical edge at its correct world coordinate',()=>{
  const e=engine();
  for(const [width,height] of [[960,540],[540,960]])for(const zoom of [.64,1,1.32])for(const shake of [{x:0,y:0},{x:3,y:-2}]){
    const b=e.getArenaViewportBounds(width,height,480,302.4,zoom,shake);
    const x=wx=>(wx-480)*zoom+width*.5+shake.x;
    const y=wy=>(wy-302.4)*zoom+height*.56+shake.y;
    for(const [actual,expected] of [[x(b.left),0],[x(b.right),width],[y(b.top),0],[y(b.bottom),height]])assert.ok(Math.abs(actual-expected)<1e-9);
  }
});
test('lightning reaches the portrait top and its hit point without consuming combat randomness',()=>{
  const e=engine(),ctx=recorder();vm.runInContext('globalThis.randomCalls=0;Math.random=()=>{randomCalls++;return .5;}',e);
  const b=e.getArenaViewportBounds(540,960,480,302.4,.64);
  e.activeEffects=[{type:'lightning',x:480,y:300,timer:14,maxTimer:28}];e.drawSpecialEffectsOnCtx(ctx,b);
  // v1.23 · The bolt is painted in pixels (v1.49: the last of three, the one that falls on the hit point): it starts above the picture and its light covers the exact hit point.
  assert.ok(Math.min(...ctx.rects.map(r=>r[1]))<b.top);
  assert.ok(ctx.rects.some(([x,y,w,h])=>x<=480&&x+w>=480&&y<=300&&y+h>=300));
  assert.equal(e.randomCalls,0);
});
test('beam endpoints and KO pillars reach viewport edges at different zooms and camera positions',()=>{
  const e=engine();
  for(const zoom of [.64,1,1.32]){
    const b=e.getArenaViewportBounds(540,960,600,320,zoom);
    for(const dir of [-1,1]){
      const ctx=recorder();e.activeEffects=[{type:'energyWave',x:480,y:300,dir,timer:36,maxTimer:36}];e.drawSpecialEffectsOnCtx(ctx,b,0,null,'back');
      // The beam's farthest drawn point (any layer) must leave the viewport.
      const xs=ctx.rects.flatMap(r=>[r[0],r[0]+r[2]]);assert.ok(dir===1?Math.max(...xs)>b.right:Math.min(...xs)<b.left);
    }
    const ctx=recorder();e.activeEffects=[{type:'ringOutPillar',x:480,y:300,color:'#f43f5e',timer:32,maxTimer:32}];e.drawSpecialEffectsOnCtx(ctx,b);
    assert.ok(ctx.rects[0][1]<b.top);assert.equal(ctx.rects[0][1]+ctx.rects[0][3],300);
  }
});

test('vertical beams cast from offscreen reach the opposite portrait edge without changing the effect',()=>{
 const e=engine(),bounds=e.getArenaViewportBounds(540,960,600,320,.64);
 for(const dirY of [-1,1]){
  const y=dirY<0?bounds.bottom+200:bounds.top-200;
  const effect={type:'energyWave',x:600,y,dirY,timer:36,maxTimer:36};
  e.activeEffects=[effect];const ctx=recorder();
  e.drawSpecialEffectsOnCtx(ctx,bounds,123,null,'back');
  const ends=ctx.rects.filter(r=>r[0]<=600&&r[0]+r[2]>=600).flatMap(r=>[r[1],r[1]+r[3]]);
  assert.ok(ends.length>0);
  assert.ok(dirY<0?Math.min(...ends)<bounds.top:Math.max(...ends)>bounds.bottom);
  assert.deepEqual(effect,{type:'energyWave',x:600,y,dirY,timer:36,maxTimer:36});
 }
});

test('reusable high-DPI label and body sprites preserve full-HD dual-capture architecture',()=>{
  assert.match(html,/const ARENA_LABEL_SPRITE_SCALE = 3;/);
  assert.match(html,/const ARENA_BODY_SPRITE_SCALE = 3;/);
  assert.match(html,/const MAX_ARENA_BODY_SPRITES = 72;/);
  assert.match(html,/const arenaFighterBodySprites = new Map\(\)/);
  assert.match(html,/const arenaFighterLabelCache = new WeakMap\(\)/);
  assert.match(html,/brush\.fillText\(displayTag, 0, -1\)/);
  assert.match(html,/brush\.fillText\(classTitle, 0, classFont \+ 1, 90\)/);
  assert.match(html,/targetCtx\.drawImage\(entry\.sprite, drawX - entry\.spriteWidth \/ 2/);
  assert.match(html,/targetCtx\.drawImage\(bodySprite\.sprite, drawX - bodySprite\.extent/);
  assert.match(html,/targetCtx\.fillRect\(drawX - barW \/ 2, plateY \+ 13, barW \* hpPct, 5\)/);
  assert.match(html,/if \(f\.shieldTimer > 0\)/);
  assert.match(html,/if \(f\.immunityTimer > 0\)/);
});

test('hardware detection preserves the original vector route when acceleration is absent',()=>{
  assert.match(html,/function detectArenaHardwareSpriteSupport\(\)/);
  assert.match(html,/failIfMajorPerformanceCaveat:true/);
  assert.match(html,/swiftshader\|llvmpipe\|softpipe\|lavapipe\|software/);
  assert.match(html,/if \(!arenaGpuSpritesEnabled\) return drawFighterLabelVectors\(/);
  assert.match(html,/if \(arenaGpuSpritesEnabled\) \{\s*const bodySprite/);
  assert.match(html,/function drawFighterLabelVectors\(/);
  assert.match(html,/renderSpriteMode: arenaGpuSpritesEnabled \? 'hardware-candidate' : 'software-safe-vectors'/);
});
