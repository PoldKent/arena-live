// v1.111 · PolKent: the arena camera goes with you when you play alone, and the LIVE comes closer on the big moments.
import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const html=await readEngineSource();
const source=name=>{const m=html.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));assert.ok(m,name);return m[0];};
const constant=name=>{const m=html.match(new RegExp(`const ${name}=[^;]*;`));assert.ok(m,name);return m[0];};
const fighter=(x,y,more={})=>({x,y,z:0,radius:17.5,eliminated:false,...more});
const engine=(state={})=>{
  const e=vm.createContext({WORLD_W:960,WORLD_H:540,STAGE_LEFT:125,STAGE_RIGHT:835,gameState:'COMBAT',activeMode:'iso',screenShake:0,arenaScreenShake:0,arenaSimulationTick:0,arenaDuelSparks:[],
    fighters:[],game:true,friends:false,near:true,watched:null,arenaEngage:{zoom:true},arenaUltra:null,camera9x16:{x:480,y:335,zoom:1},arenaCameraFocusTarget:()=>null,...state});
  vm.runInContext('const arenaPlayGameActive=()=>game,arenaIsStreamStage=()=>!game,arenaLink={shared:()=>friends,follow:()=>watched,near:()=>near},arenaIsUltraCast=f=>f===arenaUltra,arenaPadNow=()=>null;'
    +['ARENA_DUEL','ARENA_SMASH_CAMERA','ARENA_SOLO_CAMERA','arenaCloseUp','ARENA_MOMENT','arenaMoment'].map(constant).join('\n')
    +'const ARENA_CAMERA16_REST={x:WORLD_W*.5,y:WORLD_H*.54,zoom:1,live:false},camera16x9={...ARENA_CAMERA16_REST};globalThis.wide=camera16x9;globalThis.close=arenaCloseUp;globalThis.moment=arenaMoment;'
    +['arenaDuelCameraActive','frameArenaDuelCamera','arenaSmashCameraActive','frameArenaSmashCamera','arenaSoloFighter','frameArenaSoloCamera','arenaShowMoment','liftArenaMoment','layArenaMoment','updateArenaCamera16x9','updateSmartCamera9x16','updateArenaCamera9x16'].map(source).join('\n'),e);
  e.run=(n=400)=>{for(let i=0;i<n;i++){e.arenaSimulationTick++;e.updateSmartCamera9x16();}return e;};return e;
};
const you=(x,y,more)=>fighter(x,y,{isStreamer:true,...more});
const on=(c,f,w,h)=>{const x=w/2+(f.x-c.x)*c.zoom,y=h*.56+(f.y-c.y)*c.zoom;return x>20&&x<w-20&&y>60&&y<h-20;};

test('alone in the arena both views come more than twice as close and keep you on screen, also at the border',()=>{
  for(const [x,y] of [[480,300],[60,300],[900,300],[480,140],[480,465]]){
    const f=you(x,y),e=engine({fighters:[f,fighter(x<480?x+60:x-60,y),fighter(480,300)]}).run();
    assert.ok(e.wide.zoom>=2.39&&e.wide.zoom<=3,String(e.wide.zoom));assert.ok(e.camera9x16.zoom>=2.19&&e.camera9x16.zoom<=2.7);
    assert.ok(on(e.wide,f,960,540),'16:9 '+[x,y]);assert.ok(on(e.camera9x16,f,540,960),'9:16 '+[x,y]);
    assert.ok(e.close.wide>=2.39,'names keep their size');
  }
});
test('with friends, as a spectator, in Smash and after the fight the camera is the one of always',()=>{
  const all=()=>[you(480,300),fighter(540,300)];
  assert.equal(engine({friends:true,fighters:all()}).run().wide.zoom,1);
  assert.equal(engine({fighters:[fighter(480,300),fighter(540,300)]}).run().wide.zoom,1);
  assert.ok(engine({activeMode:'smash',fighters:all()}).run().wide.zoom<=1.45);
  const e=engine({fighters:all()}).run();e.gameState='VICTORY';e.run();assert.equal(e.wide.zoom,1);assert.equal(e.wide.live,false);assert.equal(e.close.wide,1);
});
test('Modo espectador: the camera goes with whom the viewer follows, and with nobody it is the one of always',()=>{
  const a=fighter(700,300),e=engine({game:false,fighters:[a,fighter(300,300)],watched:a}).run();
  assert.ok(e.wide.zoom>=2.39&&on(e.wide,a,960,540));assert.ok(on(e.camera9x16,a,540,960));
  e.watched=null;e.run();assert.equal(e.wide.zoom,1);
});
test('when you fall and will be back, the picture waits; out for good, it opens again',()=>{
  const f=you(700,300),e=engine({fighters:[f,fighter(300,300)]}).run(),x=e.wide.x;
  f.eliminated=true;f.playReturnAt=900;e.run(90);assert.equal(e.wide.x,x);
  f.playReturnAt=0;e.run();assert.equal(e.wide.zoom,1);
});
test('the LIVE comes closer for an ultra in both views and goes back exactly to where it was',()=>{
  const a=fighter(300,300),b=fighter(360,300),e=engine({game:false,fighters:[a,b,fighter(700,250)]}).run(),before=[{...e.wide},{...e.camera9x16}];
  e.arenaUltra=a;assert.equal(e.arenaShowMoment([a,b],75),true);e.run(60);e.arenaUltra=null;e.run(30);
  assert.ok(e.wide.zoom>1.8&&e.wide.zoom<=1.9,String(e.wide.zoom));assert.ok(e.camera9x16.zoom>1.65);assert.ok(Math.abs(e.wide.x-330)<15);
  e.run(500);assert.deepEqual({...e.wide},before[0]);assert.ok(Math.abs(e.camera9x16.zoom-before[1].zoom)<.001);assert.equal(e.close.wide,1);
});
test('five seconds between moments, the last K.O. always, and nothing when it is off or in Modo Juego',()=>{
  const a=fighter(300,300),b=fighter(360,300),e=engine({game:false,fighters:[a,b]});
  assert.equal(e.arenaShowMoment([a,b],50),true);e.run(200);assert.equal(e.arenaShowMoment([a,b],50),false);
  assert.equal(e.arenaShowMoment([a,{x:360,y:300}],240,true),true);e.run(60);assert.ok(e.wide.zoom>1.95);
  e.gameState='VICTORY';e.run(1);assert.equal(e.wide.zoom,1);
  assert.equal(engine({game:false,arenaEngage:{zoom:false}}).arenaShowMoment([a],50),false);
  assert.equal(engine().arenaShowMoment([a],50),false);
  const duel=engine({game:false,activeMode:'1v1',fighters:[a,b]});assert.equal(duel.arenaShowMoment([a,b],50),false);duel.run();
  const close=duel.wide.zoom;assert.equal(duel.arenaShowMoment([a,b],240,true),true);duel.run(80);assert.ok(duel.wide.zoom>close*1.15);
});
test('v1.118 with Zoom off in Opciones, the arena is seen whole, playing or watching',()=>{
  const you=fighter(300,300,{isStreamer:true});
  for(const state of [{game:true},{game:false,watched:you}]){
    const e=engine({fighters:[you,fighter(700,400)],...state});assert.equal(e.arenaSoloFighter(),you);e.near=false;assert.equal(e.arenaSoloFighter(),null);
  }
});
