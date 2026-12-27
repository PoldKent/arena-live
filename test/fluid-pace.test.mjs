// v1.62 · The pace of the pictures and the drawings painted in the background.
import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const html=await readEngineSource();
const render=await readFile(new URL('../engine/arena-render.js',import.meta.url),'utf8');

// Runs the real loop with the clock of a screen of `hz`, whose pictures come up to 0.4 ms early or late.
function play(hz,fps=60,seconds=10){
    const from=html.indexOf('const SIMULATION_STEP_MS'),to=html.indexOf('// MODULE BLOCK M: APP BOOTSTRAP',from);
    assert.ok(from>0&&to>from);
    const draws=[],body={x:0,y:0,z:0,eliminated:false},c={performance:{now:()=>0},requestAnimationFrame(){},Math,Map,fighters:[body],isGamePaused:false,gameState:'COMBAT',
        arenaRuntime:{renderFps:fps},camera9x16:{x:0,y:0,zoom:1},camera16x9:{x:0,y:0,zoom:1,live:false},ArenaRender:{createDiagnostics:()=>({record(){}})},steps:0,at:0,draws};
    c.updatePhysicsAndAI=()=>{c.steps++;body.x+=1;};c.renderBothScreensSimultaneously=()=>draws.push([c.at,body.x]);
    vm.createContext(c);vm.runInContext(html.slice(from,to)+';globalThis.loop=gameLoop;',c);
    let seed=7;for(let i=0;i<hz*seconds;i++){seed=(seed*1103515245+12345)%2147483648;c.at=1e6+i*1000/hz+(seed/2147483648-.5)*.8;c.loop(c.at);}
    const tail=draws.slice(60),speed=tail.slice(1).map((d,i)=>(d[1]-tail[i][1])/((d[0]-tail[i][0])/(1000/60)));
    return {steps:c.steps/seconds,draws:tail.length/((tail.at(-1)[0]-tail[0][0])/1000),uneven:Math.max(...speed.map(v=>Math.abs(v-1))),x:body.x,total:c.steps};
}
test('every screen draws evenly and the fight always runs at 60 steps per second',()=>{
    for(const [hz,draws] of [[60,60],[75,75],[90,90],[120,60],[144,72]]){
        const r=play(hz);
        assert.ok(Math.abs(r.steps-60)<.5,`${hz} Hz: ${r.steps} steps`);
        assert.ok(Math.abs(r.draws-draws)<1.5,`${hz} Hz: ${r.draws} drawings`);
        assert.ok(r.uneven<.15,`${hz} Hz: a body that moves evenly is drawn evenly (${r.uneven})`);
        assert.equal(r.x,r.total,'drawing in between never moves the fighter');
    }
});
test('the 30 FPS limit holds on every screen',()=>{for(const hz of [60,90,120])assert.ok(Math.abs(play(hz,30).draws-30)<1.5,String(hz));});

const c={};c.window=c;vm.createContext(c);
vm.runInContext(await readFile(new URL('../engine/arena-core.js',import.meta.url),'utf8'),c);vm.runInContext(render,c);
test('the background painter is self-contained and gives the same pixels as the game, only trimmed',()=>{
    const from=render.indexOf('    function pixelArt(){'),to=render.indexOf('    const PxArt=pixelArt();',from);assert.ok(from>0&&to>from);
    const own=vm.createContext({});vm.runInContext(render.slice(from,to)+';globalThis.A=pixelArt();',own);
    for(const [cls,skin,state,frame] of [['kame',0,'k3',4.5],['ninja',2,'power',11],['titan',3,'idle',0],['trueno',3,'run',2],['guardian',1,'hitUp',6]]){
        const full=c.ArenaRender.buildPixelFighter(cls,state,frame,1,false,skin),t=own.A.trim(own.A.build(cls,skin,state,frame,1,false,0)),{width:W,height:H}=c.ArenaRender.PIXEL_FIGHTER;
        const back=new Uint8ClampedArray(W*H*4);for(let y=0;y<t.h;y++)back.set(t.data.subarray(y*t.w*4,(y+1)*t.w*4),((t.y+y)*W+t.x)*4);
        assert.ok(Buffer.from(back.buffer).equals(Buffer.from(full.buffer,full.byteOffset,full.byteLength)),`${cls} ${state}`);
        assert.ok(t.w*t.h<W*H*.8);
    }
});
test('without a document or a Worker nothing is asked and the game paints as before',()=>assert.equal(c.ArenaRender.pixelFighterAhead({archetype:'kame',state:'run'}),0));
