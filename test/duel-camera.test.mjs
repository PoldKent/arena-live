import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const html=await readEngineSource();
const source=name=>{const m=html.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));assert.ok(m,name);return m[0];};
const duelConst=html.match(/const ARENA_DUEL=Object\.freeze\(\{[^}]*\}\);/)[0];
const engine=(state={})=>{
  const e=vm.createContext({WORLD_W:960,WORLD_H:540,STAGE_LEFT:125,STAGE_RIGHT:835,gameState:'COMBAT',activeMode:'1v1',arenaScreenShake:25,screenShake:0,...state});
  vm.runInContext(duelConst+'const ARENA_CAMERA16_REST={x:WORLD_W*.5,y:WORLD_H*.54,zoom:1,live:false},camera16x9={...ARENA_CAMERA16_REST};globalThis.cam=camera16x9;'
    +['arenaDuelCameraActive','frameArenaDuelCamera','arenaSmashCameraActive','arenaSmashCamera16Moves','updateArenaCamera16x9'].map(source).join('\n'),e);
  return e;
};
const ground=540*.79;
const fighter=(x,lift=0)=>({x,y:ground-20,z:lift,radius:20});
const run=(e,alive,steps=240)=>{for(let i=0;i<steps;i++)e.updateArenaCamera16x9(alive);return e.cam;};
const screenY=(c,wy,h=540)=>h*.56+(wy-c.y)*c.zoom;
const screenX=(c,wx,w=960)=>w*.5+(wx-c.x)*c.zoom;

test('v0.80 the 1v1 camera is close like a fighting game: fixed zoom, floor low, both fighters in frame',()=>{
  const e=engine(),c=run(e,[fighter(430),fighter(520)]);
  assert.ok(Math.abs(screenY(c,ground)-540*.86)<3,'floor sits at 86 % of the 16:9 capture');
  assert.ok(Math.abs(c.zoom-3.52)<.01,'camera B: fighters fill about a third of the screen');
  for(const x of [430,520])assert.ok(screenX(c,x)>20&&screenX(c,x)<940);
});
test('the 1v1 camera never shows far past the stage edge',()=>{
  const e=engine(),c=run(e,[fighter(130),fighter(200)]);
  assert.ok(c.x-480/c.zoom>=125-70-.5,'clamped near the left edge of the stage');
  const e2=engine(),c2=run(e2,[fighter(760),fighter(830)]);
  assert.ok(c2.x+480/c2.zoom<=835+70+.5,'clamped near the right edge of the stage');
});
test('a high jump opens the shot: the jumper stays below the health bars and the floor stays in view',()=>{
  const e=engine(),c=run(e,[fighter(430,160),fighter(520)]);
  assert.ok(screenY(c,ground-20-160-42)>=540*.17-2);
  assert.ok(Math.abs(screenY(c,ground)-540*.86)<3,'the rival on the floor is still on screen');
  assert.ok(c.zoom<3.52&&c.zoom>=1);
});
test('strong hits punch the camera in and the steady-camera setting turns that off',()=>{
  const base=run(engine(),[fighter(430),fighter(520)]).zoom;
  assert.ok(run(engine({screenShake:12}),[fighter(430),fighter(520)]).zoom>base*1.05);
  assert.ok(Math.abs(run(engine({screenShake:12,arenaScreenShake:0}),[fighter(430),fighter(520)]).zoom-base)<1e-6);
});
test('outside the duel the 16:9 camera returns exactly to the old fixed framing',()=>{
  const e=engine();run(e,[fighter(300),fighter(400)]);assert.equal(e.cam.live,true);
  e.gameState='VICTORY';const c=run(e,[fighter(300)]);
  assert.deepEqual({x:c.x,y:c.y,zoom:c.zoom,live:c.live},{x:480,y:540*.54,zoom:1,live:false});
});
test('the vertical capture uses the same duel framing with the floor above the phone buttons',()=>{
  const e=engine(),c={x:480,y:300,zoom:1};
  for(let i=0;i<240;i++)e.frameArenaDuelCamera(c,[fighter(430),fighter(520)],540,960,2.6,.76,.2);
  assert.ok(Math.abs(screenY(c,ground,960)-960*.76)<3);
  assert.match(html,/if\(arenaDuelCameraActive\(\)&&alive\.length\)\{c\.live=true;return frameArenaDuelCamera\(c,alive,960,540,ARENA_DUEL\.zoom/);
  assert.match(html,/frameArenaDuelCamera\(camera9x16,alive,540,960,Math\.max\(ARENA_DUEL\.zoom9Min/);
  assert.match(html,/renderWorldToViewport\(ctx16, 960, 540, camera16x9\.x, camera16x9\.y, camera16x9\.zoom/);
});
test('v0.80 the duel keeps both fighters on screen: the one walking away is held at the frame edge',()=>{
  const ctx=vm.createContext({WORLD_W:960,gameState:'COMBAT',activeMode:'1v1',fighters:[]});
  vm.runInContext(duelConst+'let arenaDuelHitstop=0;const arenaDuelSparks=[];'+['arenaDuelActive','arenaDuelTether'].map(source).join('\n'),ctx);
  const a={x:200,y:400,vx:-4,radius:20},b={x:600,y:400,vx:0,radius:20};ctx.fighters.push(a,b);
  ctx.arenaDuelTether();
  assert.ok(b.x-a.x<=960/3.52-48+.01,'separation capped to what the close camera shows');
  assert.equal(b.x,600,'the fighter standing still is not moved');
});
