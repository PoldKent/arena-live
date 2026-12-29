// v1.97 · What used to stop the fight on a phone: the narrator's faces, the stamps of the powers, the sceneries, his echo and the texts.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {readEngineSource} from './read-engine-source.mjs';
const engine=await readEngineSource(),render=await readFile(new URL('../engine/arena-render.js',import.meta.url),'utf8'),
    audio=await readFile(new URL('../engine/arena-audio.js',import.meta.url),'utf8'),mobile=await readFile(new URL('../portable/mobile-runtime.js',import.meta.url),'utf8');
const cut=(text,from,to)=>{const a=text.indexOf(from),b=text.indexOf(to,a);assert.ok(a>=0&&b>a,from);return text.slice(a,b);};

test('the scenery painter is self-contained and gives the same pixels in the background',()=>{
    const c={};c.window=c;vm.createContext(c);vm.runInContext(render,c);
    const own=vm.createContext({});vm.runInContext(cut(render,'    function pixelScene(){','    const PxScene=pixelScene();')+';globalThis.S=pixelScene();',own);
    const hash=d=>createHash('sha1').update(Buffer.from(d)).digest('hex');
    for(const [name,...args] of [['backdrop','duel',120,60],['deck','arena',90,40],['ledge',60],['isoFloor',120,60]])
        assert.equal(hash(own.S[name](...args).d),hash(c.ArenaRender.PIXEL_SCENERY[name](...args).d),name);
    assert.equal(c.ArenaRender.pixelScenesAhead({viewW:960,viewH:540,themes:['duel']}),0,'without a Worker nothing is asked');
});

test('a stamp is handed over in one go with the same pixels, and a see-through colour goes on in the canvas',()=>{
    const c=vm.createContext({});
    vm.runInContext(cut(render,'        const brush=(ctx,ox=0,oy=0)','        // dir mirrors the stamp;')+';globalThis.paintStamp=paintStamp;globalThis.brush=brush;',c);
    const W=12,H=10,context=()=>{const log=[],g={log,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:i=>log.push(['put',i.data.slice()]),
        set fillStyle(v){g.ink=v;},fillRect:(...a)=>log.push([g.ink,...a])};return g;};
    const orders=[['#f00',1.4,1.6,3,2],['rgb(1,2,3)',-4,-4,9,6],['#0a0b0c',9,8,9,9],['#ffffff',5,5,0,0]],fast=context(),slow=context();
    c.paintStamp(fast,W,H,2,1,g=>orders.forEach(o=>g(...o)));orders.forEach(o=>c.brush(slow,2,1)(...o));
    const want=new Uint8ClampedArray(W*H*4),rgb={'#f00':[255,0,0],'rgb(1,2,3)':[1,2,3],'#0a0b0c':[10,11,12],'#ffffff':[255,255,255]};
    for(const [ink,x,y,w,h] of slow.log)for(let j=Math.max(0,y);j<Math.min(H,y+h);j++)for(let i=Math.max(0,x);i<Math.min(W,x+w);i++)want.set([...rgb[ink],255],(j*W+i)*4);
    assert.equal(fast.log.length,1);assert.deepEqual([...fast.log[0][1]],[...want]);
    const clear=context();c.paintStamp(clear,W,H,0,0,g=>{g('#f00',0,0,1,1);g('rgba(0,0,0,.5)',1,1,2,2);g('#f00',3,3,1,1);});
    assert.deepEqual(clear.log.map(x=>x[0]),['put','rgba(0,0,0,.5)','#f00'],'in the same order');
});

test('the echo of the narrator is made in pieces, never in one go, and always the same',()=>{
    const jobs=[],c=vm.createContext({setTimeout:fn=>jobs.push(fn)});
    vm.runInContext(cut(audio,'        const arenaHall=','        function arenaSpeechRack(')+';globalThis.ready=arenaHallReady;',c);
    let tail=null;c.ready(8000,t=>{tail=t;});assert.equal(tail,null,'he can speak before it is ready');
    let pieces=0;while(jobs.length){jobs.shift()();pieces++;}
    assert.ok(tail&&pieces>5);assert.equal(tail[0].length,20800);
    const want=[];{const len=20800,pre=Math.floor(8000*.052);let seed=4242+97,lp=0;for(let i=pre;i<len;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;lp+=(seed/2147483648-lp)*.3;want[i]=Math.fround(lp*Math.pow(1-(i-pre)/(len-pre),3.2));}}
    assert.equal(tail[1][15000],want[15000]);assert.equal(tail[1][100],0);
    let again=null;c.ready(8000,t=>{again=t;});assert.equal(again,tail,'the second time it is there at once');
});

test('a text is translated once and remembered for each language',()=>{
    let calls=0;const c=vm.createContext({currentLanguage:'en',translateText:(t,l)=>{calls++;return l+':'+t;}});
    vm.runInContext(cut(engine,'        const localizedTextMemo','        function translateText(')+';globalThis.localize=localizeText;',c);
    assert.deepEqual([c.localize('Pausa'),c.localize('Pausa'),c.localize('Pausa','pt'),c.localize('Pausa','es'),c.localize(null,'es')],['en:Pausa','en:Pausa','pt:Pausa','Pausa','']);assert.equal(calls,2);
});

test('a phone that cannot keep up goes down a step after two bad seconds and remembers it',()=>{
    const store=new Map(),phone=()=>{const c=vm.createContext({gameState:'COMBAT',isGamePaused:false,arenaRuntime:{renderFps:60},arenaPortableProfile:{resolution:1080},Date,JSON,
        localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
        vm.runInContext(cut(mobile,'const arenaMobileSharp=','function arenaMobileSyncCaptures(')+';globalThis.watch=arenaMobileWatchPace;globalThis.side=arenaMobileShortSide;',c);return c;};
    const good=phone();for(let i=0;i<600;i++)good.watch(16.7,4);assert.equal(good.side(),1080);
    const load=phone();for(let i=0;i<40;i++)load.watch(35,4);for(let i=0;i<300;i++)load.watch(16.7,4);assert.equal(load.side(),1080,'the start of a fight does not count');
    const slow=phone();let ms=0;while(slow.side()===1080&&ms<9000){slow.watch(33,4);ms+=33;}assert.ok(ms>3000&&ms<4000,String(ms));
    assert.equal(phone().side(),900);
    store.clear();const fight=phone();for(let i=0;i<300;i++)fight.watch(33,30);assert.equal(fight.side(),1080,'when the fight itself is slow, fewer pixels do not help');
});
