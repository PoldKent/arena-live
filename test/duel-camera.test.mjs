import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const html=await readEngineSource();
const source=name=>{const m=html.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));assert.ok(m,name);return m[0];};
const engine=(state={})=>{
  const e=vm.createContext({WORLD_W:960,WORLD_H:540,gameState:'COMBAT',activeMode:'1v1',arenaScreenShake:25,screenShake:0,...state});
  vm.runInContext('const ARENA_CAMERA16_REST={x:WORLD_W*.5,y:WORLD_H*.54,zoom:1,live:false},camera16x9={...ARENA_CAMERA16_REST};globalThis.cam=camera16x9;'
    +['arenaDuelCameraActive','frameArenaDuelCamera','updateArenaCamera16x9'].map(source).join('\n'),e);
  return e;
};
const ground=540*.79;
const fighter=(x,lift=0)=>({x,y:ground-20,z:lift,radius:20});
const run=(e,alive,steps=240)=>{for(let i=0;i<steps;i++)e.updateArenaCamera16x9(alive);return e.cam;};
const screenY=(c,wy,h=540)=>h*.56+(wy-c.y)*c.zoom;
const screenX=(c,wx,w=960)=>w*.5+(wx-c.x)*c.zoom;

test('the 1v1 camera keeps the floor low, frames both fighters and zooms in when they are close',()=>{
  const e=engine(),c=run(e,[fighter(430),fighter(520)]);
  assert.ok(Math.abs(screenY(c,ground)-540*.86)<3,'floor sits at 86 % of the 16:9 capture');
  assert.ok(c.zoom>1.4&&c.zoom<=1.6);
  for(const x of [430,520])assert.ok(screenX(c,x)>60&&screenX(c,x)<900);
});
test('the 1v1 camera opens up for distant fighters and never shows past the world edge',()=>{
  const e=engine(),c=run(e,[fighter(140),fighter(820)]);
  assert.ok(Math.abs(c.zoom-1)<.01);
  const e2=engine(),c2=run(e2,[fighter(60),fighter(150)]);
  assert.ok(c2.x-480/c2.zoom>=-.5,'clamped to the left edge');
});
test('a high jump raises the camera so the fighter stays below the health bars',()=>{
  const e=engine(),c=run(e,[fighter(430,260),fighter(520)]);
  assert.ok(screenY(c,ground-20-260-95)>=540*.34-2);
});
test('strong hits push the camera in and the steady-camera setting turns that off',()=>{
  const base=run(engine(),[fighter(300),fighter(600)]).zoom;
  assert.ok(run(engine({screenShake:12}),[fighter(300),fighter(600)]).zoom>base*1.15);
  assert.ok(Math.abs(run(engine({screenShake:12,arenaScreenShake:0}),[fighter(300),fighter(600)]).zoom-base)<1e-6);
});
test('outside the duel the 16:9 camera returns exactly to the old fixed framing',()=>{
  const e=engine();run(e,[fighter(300),fighter(400)]);assert.equal(e.cam.live,true);
  e.gameState='VICTORY';const c=run(e,[fighter(300)]);
  assert.deepEqual({x:c.x,y:c.y,zoom:c.zoom,live:c.live},{x:480,y:540*.54,zoom:1,live:false});
});
test('the vertical capture uses the same duel framing with the floor above the phone buttons',()=>{
  const e=engine(),c={x:480,y:300,zoom:1};
  for(let i=0;i<240;i++)e.frameArenaDuelCamera(c,[fighter(430),fighter(520)],540,960,.74,.25,230,.95,2);
  assert.ok(Math.abs(screenY(c,ground,960)-960*.74)<3);
  assert.match(html,/if\(arenaDuelCameraActive\(\)&&alive\.length\)\{frameArenaDuelCamera\(camera9x16/);
  assert.match(html,/renderWorldToViewport\(ctx16, 960, 540, camera16x9\.x, camera16x9\.y, camera16x9\.zoom/);
});
