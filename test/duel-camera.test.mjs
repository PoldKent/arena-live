import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const html=await readEngineSource();
const source=name=>{const m=html.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));assert.ok(m,name);return m[0];};
const duelConst=html.match(/const ARENA_DUEL=Object\.freeze\(\{[^}]*\}\);/)[0];
const Z=+duelConst.match(/zoom:([\d.]+)/)[1],Z9=+duelConst.match(/zoom9:([\d.]+)/)[1],ZJ=+duelConst.match(/zoomJump:([\d.]+)/)[1];
const engine=(state={})=>{
  const e=vm.createContext({WORLD_W:960,WORLD_H:540,STAGE_LEFT:125,STAGE_RIGHT:835,arenaSoloFighter:()=>null,gameState:'COMBAT',activeMode:'1v1',arenaScreenShake:25,screenShake:0,...state});
  vm.runInContext(duelConst+'const ARENA_CAMERA16_REST={x:WORLD_W*.5,y:WORLD_H*.54,zoom:1,live:false},camera16x9={...ARENA_CAMERA16_REST};globalThis.cam=camera16x9;'
    +['arenaDuelCameraActive','frameArenaDuelCamera','arenaSmashCameraActive','updateArenaCamera16x9'].map(source).join('\n'),e);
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
  assert.ok(Math.abs(c.zoom-Z)<.01,'one fixed zoom');
  for(const x of [430,520])assert.ok(screenX(c,x)>20&&screenX(c,x)<940);
});
test('the 1v1 camera never shows far past the stage edge',()=>{
  const e=engine(),c=run(e,[fighter(130),fighter(200)]);
  assert.ok(c.x-480/c.zoom>=125-70-.5,'clamped near the left edge of the stage');
  const e2=engine(),c2=run(e2,[fighter(760),fighter(830)]);
  assert.ok(c2.x+480/c2.zoom<=835+70+.5,'clamped near the right edge of the stage');
});
const sy9=(c,f)=>screenY(c,f.y-f.z-f.radius*2.1);
test('v1.08 Pablo: 3.52 on the floor and 3 in the air, never farther',()=>{
  assert.equal(Z,3.52);assert.equal(ZJ,3);
  const e=engine(),pair=[fighter(430),fighter(520)];assert.ok(Math.abs(run(e,pair).zoom-Z)<.01);
  pair[0].z=40;assert.ok(Math.abs(run(e,pair).zoom-ZJ)<.01);pair[0].z=230;assert.ok(Math.abs(run(e,pair).zoom-ZJ)<.01,'a double jump does not pull back more');
  pair[0].z=0;assert.ok(Math.abs(run(e,pair).zoom-Z)<.01,'back in on landing');
});
test('v1.08 the camera follows the one up high and the one on the floor may leave by the bottom',()=>{
  const up=fighter(430,230),floor=fighter(520),c=run(engine(),[up,floor]);
  assert.ok(sy9(c,up)>=540*.17-2,'the jumper stays below the health bars');
  assert.ok(screenY(c,floor.y-floor.radius)>540,'the one on the floor is out by the bottom');
  const small=run(engine(),[fighter(430,40),fighter(520)]);
  assert.ok(screenY(small,ground)<=540,'a small jump keeps the floor in view');
});
test('v1.08 Pablo: during a super from the floor the camera follows the one doing it',()=>{
  const sup=fighter(520),up=fighter(430,230);sup.duelSuperCam=500;
  const c=run(engine({arenaSimulationTick:100}),[up,sup]);
  assert.ok(screenY(c,ground)<=540-3,'the one doing the super stays on screen');
  assert.ok(sy9(c,up)<540*.17,'the one up high leaves by the top');
  const c2=run(engine({arenaSimulationTick:600}),[up,sup]);assert.ok(sy9(c2,up)>=540*.17-2,'when the super is over it follows the one up high again');
});
test('v1.08 in Jugar ahora the camera never loses your own fighter on the floor',()=>{
  const you=fighter(520),rival=fighter(430,230),c=run(engine({arenaProta:()=>you}),[rival,you]);
  assert.ok(screenY(c,ground)<=540-3,'you stay on screen');
  assert.ok(sy9(c,rival)<540*.17,'the rival up high leaves by the top, where the arrow shows it');
  const c2=run(engine({arenaProta:()=>rival}),[rival,you]);assert.ok(sy9(c2,rival)>=540*.17-2,'when you are the one up high, it follows you');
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
  assert.match(html,/frameArenaDuelCamera\(camera9x16,alive,540,960,ARENA_DUEL\.zoom9,ARENA_DUEL\.floor9,\.2\)/);
  assert.match(html,/renderWorldToViewport\(ctx16, 960, 540, camera16x9\.x, camera16x9\.y, camera16x9\.zoom/);
});
test('v0.80 the duel keeps both fighters on screen: the one walking away is held at the frame edge',()=>{
  const ctx=vm.createContext({WORLD_W:960,STAGE_LEFT:125,STAGE_RIGHT:835,gameState:'COMBAT',activeMode:'1v1',fighters:[]});
  vm.runInContext(duelConst+'let arenaDuelHitstop=0;const arenaDuelSparks=[];'+['arenaDuelActive','arenaDuelTether'].map(source).join('\n'),ctx);
  const max=960/Z-48,a={x:300,y:400,vx:-4,radius:20,onGround:true},b={x:300+max+3,y:400,vx:0,radius:20};ctx.fighters.push(a,b);
  ctx.arenaDuelTether();
  assert.ok(b.x-a.x<=max+.01,'separation capped to what the close camera shows');
  assert.equal(b.x,300+max+3,'the fighter standing still is not moved');
  // v1.107 · A jump away is never stopped in the air by the edge of the screen.
  Object.assign(a,{x:298,vx:-4,onGround:false});ctx.arenaDuelTether();assert.deepEqual([a.x,a.vx],[298,-4]);a.onGround=true;
  // v1.12 · It never drags anyone back: not the one flying from a hit, nor one far away that stands still.
  Object.assign(a,{x:200,vx:-12,launchFly:true});ctx.arenaDuelTether();
  assert.deepEqual([a.x,a.vx],[200,-12],'a launched fighter flies on, off the screen');
  Object.assign(a,{x:200,vx:0,launchFly:false});ctx.arenaDuelTether();
  assert.equal(a.x,200,'no teleport after landing far away');
});
test('v1.08 the vertical capture keeps its close zoom when they are far apart and keeps your fighter in view',()=>{
  const you=fighter(300),e=engine({arenaProta:()=>you}),c={x:480,y:300,zoom:1};
  for(let i=0;i<240;i++)e.frameArenaDuelCamera(c,[you,fighter(640)],540,960,Z9,.76,.2);
  assert.ok(Math.abs(c.zoom-Z9)<.01,'no zoom out');
  const sx=x=>270+(x-c.x)*c.zoom;assert.ok(sx(300)>20&&sx(300)<520,'your fighter stays on screen');assert.ok(sx(640)>540,'the rival leaves by the side');
  const e2=engine(),c2={x:480,y:300,zoom:1};for(let i=0;i<240;i++)e2.frameArenaDuelCamera(c2,[fighter(300),fighter(560)],540,960,Z9,.76,.2);
  assert.ok(270+(560-c2.x)*c2.zoom<520,'without a fighter of yours it keeps the one nearer the middle of the stage');
});
test('v1.08 a duel fighter out of the frame gets an arrow at that edge in its own color',()=>{
  const rects=[];const ctx={canvas:{width:960,height:540},save(){},restore(){},setTransform(){},translate(x,y){rects.push({at:[x,y]});},rotate(a){rects.at(-1).rot=a;},set fillStyle(v){rects.push({color:v});},fillRect(){}};
  const e=vm.createContext({gameState:'COMBAT',activeMode:'1v1',fighters:[{x:480,y:100,z:200,radius:17.5,color:'#38bdf8'},{x:480,y:ground-17.5,z:0,radius:17.5,color:'#f43f5e'}]});
  vm.runInContext(['arenaDuelCameraActive','drawArenaDuelOffscreenMarks'].map(source).join('\n'),e);
  e.drawArenaDuelOffscreenMarks(ctx,960,540,{left:480-480/ZJ,right:480+480/ZJ,top:300,bottom:480},ZJ);
  const marks=rects.filter(r=>r.at);assert.equal(marks.length,1,'only the fighter up high gets one');
  assert.equal(marks[0].rot,0,'it points up');assert.ok(marks[0].at[1]>540*.17,'below the health bars');
  assert.ok(rects.some(r=>r.color==='#38bdf8'));
  e.activeMode='smash';rects.length=0;e.drawArenaDuelOffscreenMarks(ctx,960,540,{left:0,right:960,top:300,bottom:460},1);assert.equal(rects.length,0,'only in the 1v1');
});
