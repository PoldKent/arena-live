import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

await import('../engine/arena-render.js');
const R=globalThis.ArenaRender,Fx=globalThis.ArenaFx,Icons=globalThis.ArenaIcons;
const source=await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8');
const fn=name=>{const m=source.match(new RegExp('        function '+name+'\\([\\s\\S]*?\\n        }\\n'));assert.ok(m,name);return m[0];};

// A canvas stand-in that records every drawing call.
function recorder(){
    const calls=[];
    const ctx=new Proxy({globalAlpha:1,fillStyle:'#000',lineWidth:1},{get(t,k){if(k in t)return t[k];return(...a)=>{calls.push([k,...a]);};},set(t,k,v){t[k]=v;return true;}});
    return {ctx,calls};
}

test('shadows, floor marks, focus frames, shield plates and status effects are square blocks only',()=>{
    const {ctx,calls}=recorder();
    R.pixelShadow(ctx,100,200,17,6,2);
    R.pixelFloorMark(ctx,100,200,20,7,2,'#ef4444');
    R.pixelPedestal(ctx,100,200,22,2,'#38bdf8');
    R.pixelFocusFrame(ctx,100,150,220,25,2,1);
    R.pixelShieldPlates(ctx,100,180,26,Math.PI/4,2);
    R.pixelImmunity(ctx,100,150,220,24,2,500);
    for(let t=0;t<2000;t+=137)assert.ok(R.pixelStatusFx(ctx,{x:100,top:150,feet:220,r:17.5,mask:63,time:t,seed:3,facing:-1,unit:2})===6);
    assert.ok(calls.length>40);
    const kinds=new Set(calls.map(c=>c[0]));
    assert.deepEqual([...kinds],['fillRect'],'only fillRect: '+[...kinds]);
    for(const c of calls)for(const v of c.slice(1))assert.ok(Number.isFinite(v));
    assert.equal(ctx.globalAlpha,1,'alpha is restored');
});

test('the old round shadow, lobby oval, focus ring, team ring and shield ring are gone from the stage',()=>{
    const fighter=fn('drawFighterOnCtx');
    assert.equal((fighter.match(/\.ellipse\(/g)||[]).length,1,'only the isometric floor clip may stay an ellipse');
    assert.doesNotMatch(fighter,/rgba\(0, 0, 0, 0\.45\)/);
    assert.match(fighter,/pixelShadow\(/);assert.match(fighter,/pixelPedestal\(/);assert.match(fighter,/pixelShieldPlates\(/);assert.match(fighter,/pixelImmunity\(/);assert.match(fighter,/pixelStatusFx\(/);
    assert.doesNotMatch(fn('drawArenaSpotlights'),/pixelArc/);assert.match(fn('drawArenaSpotlights'),/pixelFocusFrame/);
    assert.doesNotMatch(fn('drawArenaTeamRings'),/pixelArc/);assert.match(fn('drawArenaTeamRings'),/pixelFloorMark/);
    assert.match(fighter,/showStatusIcons \? getArenaFighterStatusIcons\(f\) : \[\]/,'status icons are opt-in');
});

test('every event icon has a drawn effect, and a clash, a fall and the clock have their own',()=>{
    const e=vm.createContext({ArenaIcons:Icons,ArenaFx:Fx});
    vm.runInContext(fn('arenaFxForText'),e);
    const fx=(t,size=13)=>e.arenaFxForText((t.match(/\p{Extended_Pictographic}[️‍\p{Extended_Pictographic}]*/u)||[''])[0],t.toLocaleLowerCase(),size);
    assert.equal(fx('⚔️ ¡CHOQUE!'),'clash');
    assert.equal(fx('♾️ Ana cayó • ¡Dale tap tap para reingresar!'),'fall');
    assert.equal(fx('⏩ RELOJ ADELANTADO (30s restantes)'),'time');
    assert.equal(fx('⚡✕'),'blocked');
    assert.equal(fx('⚔'),'swap');
    for(const emoji of Object.keys(Icons.EMOJI_ICONS)){const kind=e.arenaFxForText(emoji,emoji,13);assert.ok(Fx.KINDS.includes(kind),emoji+' -> '+kind);}
    for(const kind of ['clash','fall','time','swap']){
        const list=[];assert.equal(Fx.spawn(list,kind,200,200),true);
        const {ctx,calls}=recorder();for(let i=0;i<30;i++){Fx.draw(ctx,list);Fx.step(list);}
        assert.equal(list.length,0,kind+' ends');assert.ok(calls.length>10);
        assert.ok(calls.every(c=>c[0]==='fillRect'),kind+' draws square blocks only');
    }
});

test('without the icon option a floating label keeps its words and loses its icons',()=>{
    const e=vm.createContext({});vm.runInContext('const arenaIconlessTexts=new Map();'+fn('arenaTextWithoutIcons'),e);
    assert.equal(e.arenaTextWithoutIcons('⚔️ ¡CHOQUE!'),'¡CHOQUE!');
    assert.equal(e.arenaTextWithoutIcons('💥 −12'),'−12');
    assert.equal(e.arenaTextWithoutIcons('🪽'),'');
    assert.equal(e.arenaTextWithoutIcons('⏩ RELOJ ADELANTADO (30s restantes)'),'RELOJ ADELANTADO (30s restantes)');
    const html=source;assert.match(html,/if\(ft\.fx&&ft\.text===ft\.iconText&&!showEventIcons\)continue;/);
});
