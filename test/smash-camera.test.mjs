import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const html=await readEngineSource();
const source=name=>{const m=html.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));assert.ok(m,name);return m[0];};
const constant=name=>{const m=html.match(new RegExp(`const ${name}=Object\\.freeze\\(\\{[^;]*\\}\\);`));assert.ok(m,name);return m[0];};
const engine=(state={},phone=true)=>{
  const e=vm.createContext({document:{documentElement:{classList:{contains:c=>phone&&c==='arena-mobile-offline'}}},WORLD_W:960,WORLD_H:540,STAGE_LEFT:125,STAGE_RIGHT:835,arenaSoloFighter:()=>null,gameState:'COMBAT',activeMode:'smash',arenaScreenShake:25,screenShake:0,...state});
  vm.runInContext(constant('ARENA_DUEL')+constant('ARENA_SMASH_CAMERA')+'const ARENA_CAMERA16_REST={x:WORLD_W*.5,y:WORLD_H*.54,zoom:1,live:false},camera16x9={...ARENA_CAMERA16_REST};globalThis.cam=camera16x9;'
    +['arenaDuelCameraActive','frameArenaDuelCamera','arenaSmashCameraActive','frameArenaSmashCamera','updateArenaCamera16x9'].map(source).join('\n'),e);
  return e;
};
const ground=540*.79;
const fighter=(x,y=ground-20)=>({x,y,z:0,radius:20});
const run=(e,alive,steps=400)=>{for(let i=0;i<steps;i++)e.updateArenaCamera16x9(alive);return e.cam;};
const sx=(c,wx,w=960)=>w*.5+(wx-c.x)*c.zoom;
const sy=(c,wy,h=540)=>h*.56+(wy-c.y)*c.zoom;
const inView=(c,f,w=960,h=540)=>sx(c,f.x,w)>0&&sx(c,f.x,w)<w&&sy(c,f.y-40,h)>0&&sy(c,f.y+20,h)<h;

test('v0.93 Smash camera comes closer when the fighters are close together',()=>{
  const all=[fighter(420),fighter(470),fighter(520)],c=run(engine(),all);
  assert.equal(c.live,true);
  assert.ok(c.zoom>1.3,'closer than the old fixed view: '+c.zoom);
  for(const f of all)assert.ok(inView(c,f));
  assert.ok(sy(c,ground)<540,'the floor stays in view');
});
test('v0.93 Smash camera pulls back for a fighter off the stage, and v1.12 stops before the KO limit',()=>{
  const all=[fighter(400),fighter(760),fighter(-20,200)],c=run(engine(),all);
  assert.ok(c.zoom<1.1,'pulled back: '+c.zoom);
  for(const f of all)assert.ok(inView(c,f),'in view: '+f.x);
  // Past -103 a fighter is KO: by then it has left the screen on its own, Smash style.
  const gone=[fighter(400),fighter(760),fighter(-95,200)],out=run(engine(),gone);
  assert.ok(sx(out,gone[2].x+20)<0,'whoever flies out leaves the screen before the KO');assert.ok(inView(out,gone[0])&&inView(out,gone[1]));
});
test('v0.93 Smash camera never zooms past its limits',()=>{
  const far=run(engine(),[fighter(-300,40),fighter(1250,560)]);
  assert.ok(far.zoom>=.7-1e-6);
  const near=run(engine(),[fighter(480),fighter(481)]);
  assert.ok(near.zoom<=1.45+1e-6);
});
test('v0.93 the duel camera is unchanged and the wide view returns to rest after the round',()=>{
  const e=engine({activeMode:'1v1'}),c=run(e,[fighter(430),fighter(520)]);
  assert.ok(Math.abs(c.zoom-3.52)<.01);
  e.gameState='VICTORY';const r=run(e,[fighter(300)]);
  assert.deepEqual({x:r.x,y:r.y,zoom:r.zoom,live:r.live},{x:480,y:540*.54,zoom:1,live:false});
  const iso=run(engine({activeMode:'iso'}),[fighter(300),fighter(700)]);
  assert.equal(iso.live,false,'the big arena keeps its fixed wide view');
});
test('v0.95 Hacer stream on the PC keeps 16:9 and follows the Smash camera (Pablo, 22:25Z)',()=>{
  const c=run(engine({},false),[fighter(200),fighter(800),fighter(-20,200)]);
  assert.equal(c.live,true);assert.ok(c.zoom<1.1,'pulls back on the PC stream too');
  const duel=run(engine({activeMode:'1v1'},false),[fighter(430),fighter(520)]);
  assert.ok(Math.abs(duel.zoom-3.52)<.01,'the duel camera stays as it was');
});
test('v0.93 the vertical Smash camera keeps everyone above the phone buttons',()=>{
  const e=engine(),c={x:480,y:300,zoom:1},all=[fighter(200),fighter(760),fighter(480,120)];
  for(let i=0;i<400;i++)e.frameArenaSmashCamera(c,all,540,960,e.ARENA_SMASH_CAMERA?.zoom9||[.64,1.18,.8]);
  for(const f of all){assert.ok(sx(c,f.x,540)>0&&sx(c,f.x,540)<540);assert.ok(sy(c,f.y+20,960)<960*.8+2,'above the buttons');}
  assert.match(html,/if\(!focus&&arenaSmashCameraActive\(\)\)return frameArenaSmashCamera\(camera9x16,alive,540,960,ARENA_SMASH_CAMERA\.zoom9\)/);
});

const transition=()=>{
  const ctx=vm.createContext({WORLD_W:960,WORLD_H:540,STAGE_LEFT:125,STAGE_RIGHT:835,keys:{},screenShake:0,skyFlashTimer:0,skyFlashColor:'',koSequenceActive:true,slowMoFactor:1,
    arenaCombatRules:{modeHeal:'keep'},playSound(){},addActiveEffect(){},showDualBanner(){},addKillFeed(){},setTimeout(){},positionFighterOnIsometricArena(){}});
  vm.runInContext(source('triggerMidMatchModeTransition'),ctx);return ctx;
};
const body=(name,x,y=300)=>({name,x,y,z:0,radius:18,hp:50,maxHp:100,shieldTimer:0,shieldHP:0,facing:1});
test('v0.93 Smash starts with everyone on the same side they were on in the arena',()=>{
  const ctx=transition(),you=body('you',820,250),a=body('a',150),b=body('b',480,420),c=body('c',600,180);
  ctx.triggerMidMatchModeTransition('iso','smash',[you,a,b,c]);
  assert.deepEqual([you,a,b,c].sort((p,q)=>p.x-q.x).map(f=>f.name),['a','b','c','you']);
  assert.equal(you.facing,-1,'the one on the right faces the middle');assert.equal(a.facing,1);
  const ctx2=transition(),left=body('left',150),right=body('right',800);
  ctx2.triggerMidMatchModeTransition('iso','smash',[left,right,body('m',500)]);
  assert.ok(left.x<right.x);
});
test('v0.93 the duel puts the left fighter on the left and the right fighter on the right',()=>{
  const ctx=transition(),you=body('you',700),rival=body('rival',300);
  ctx.triggerMidMatchModeTransition('smash','1v1',[you,rival]);
  assert.ok(rival.x<you.x);assert.equal(rival.facing,1);assert.equal(you.facing,-1);
});

// v1.69 · The phone's buttons in view units: a 667x375 screen (16:9), where they cover the most.
const buttons=[{side:-1,edge:199,top:337},{side:1,edge:792,top:379},{side:1,edge:728,top:298},{side:1,edge:678,top:400},{side:1,edge:842,top:282}];
const padEngine=(you,state={})=>{
  const e=engine({arenaMobilePadCover:()=>buttons,arenaProta:()=>you,...state});
  vm.runInContext(constant('ARENA_PAD_CLEAR')+['arenaPadRange','arenaPadClearX','arenaPadOrder','arenaPadNow'].map(source).join('\n'),e);return e;
};
const covered=(c,f)=>{const x=sx(c,f.x),feet=sy(c,f.y+f.radius*.8),r=f.radius*c.zoom;return buttons.some(p=>feet>p.top+1&&(p.side<0?x-r<p.edge:x+r>p.edge));};
for(const [name,activeMode,you,rivals] of [
  ['Smash, right edge','smash',fighter(815),[fighter(765),fighter(350),fighter(150)]],
  ['Smash, left edge','smash',fighter(145),[fighter(195),fighter(610),fighter(810)]],
  ['the arena, lower right rim','iso',fighter(800,385),[fighter(745,360),fighter(200,300)]],
  ['the arena, lower left rim','iso',fighter(150,385),[fighter(215,360),fighter(760,300)]],
  ['the duel, cornered','1v1',fighter(815),[fighter(760)]]]){
  test('v1.69 the sideways phone camera keeps you and your rival clear of the buttons: '+name,()=>{
    const all=[you,...rivals],before=run(engine({activeMode}),all),was=covered(before,you),c=run(padEngine(you,{activeMode}),all);
    if(activeMode!=='1v1')assert.equal(was,true,'the old camera hid you');
    assert.equal(covered(c,you),false,'you');assert.equal(covered(c,rivals[0]),false,'the rival next to you');assert.ok(inView(c,you)&&inView(c,rivals[0]));
  });
}
test('v1.69 without buttons on screen the cameras are exactly the ones of before, and the arena returns to rest',()=>{
  const you=fighter(800,385),all=[you,fighter(745,360)];
  for(const activeMode of ['iso','smash','1v1'])assert.deepEqual({...run(padEngine(you,{activeMode,arenaMobilePadCover:()=>null}),all)},{...run(engine({activeMode}),all)});
  const e=padEngine(you,{activeMode:'iso'});assert.equal(run(e,all).live,true);
  Object.assign(you,{x:480,y:300});assert.deepEqual({...run(e,all.slice(0,1))},{x:480,y:540*.54,zoom:1,live:false});
});
