import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [net,engine,builder,runtime]=await Promise.all(['portable/mobile-net.js','engine/arena-game.js','tools/build-mobile.mjs','portable/mobile-runtime.js'].map(read));
const core=net.match(/\/\/ <arena-net-core>([\s\S]*?)\/\/ <\/arena-net-core>/)[1];
const load=()=>{const ctx={Math,JSON,String,Number,Object,Set,Map,Array};runInNewContext(core+';this.api={ARENA_NET,ARENA_NET_SKIP,ARENA_NET_ACTIONS,arenaNetEncodeValue,arenaNetDecodeValue,arenaNetFighterFields,arenaNetDiff,arenaNetApplyRows,arenaNetCleanArgs,arenaNetRound};',ctx);return ctx.api;};
class Fighter{constructor(id,x){this.id=id;this.name='@'+id;this.x=x;this.y=10;this.hp=100;this.platform={icon:'t'};this.isStreamer=false;this.target=null;this.combo=[1,2];this.netCtl={keys:{}};this.fn=()=>1;}}
const isFighter=x=>x instanceof Fighter;
const plain=x=>JSON.parse(JSON.stringify(x));
const peer=()=>({base:new Map(),fields:new Map()});

test('a friend copy follows the host fighters with only what changed',()=>{
    const n=load(),a=new Fighter('a',100.1234),b=new Fighter('b',300);a.target=b;
    const frame=()=>[a,b].map(f=>[f.id,n.arenaNetFighterFields(f,isFighter)]);
    const p=peer(),first=n.arenaNetDiff(p,frame());
    assert.ok(first.newNames.includes('x')&&first.newNames.includes('target'));
    for(const skip of ['platform','isStreamer','netCtl','fn'])assert.ok(!first.newNames.includes(skip),skip);
    const state={fields:[],byId:new Map(),order:[]},made=[];
    const create=id=>{const f={id};state.byId.set(id,f);made.push(id);return f;};
    n.arenaNetApplyRows(state,{nf:first.newNames,o:['a','b'],f:first.rows},create);
    const ca=state.byId.get('a'),cb=state.byId.get('b');
    assert.equal(ca.x,100.12);assert.equal(ca.target,cb);assert.deepEqual(plain(ca.combo),[1,2]);assert.equal(ca.isStreamer,undefined);
    a.x=120;a.hp=90;
    const next=n.arenaNetDiff(p,frame());
    assert.equal(next.newNames.length,0);
    assert.equal(next.rows.length,1);assert.equal(next.rows[0][0],'a');assert.equal(next.rows[0].length,5);
    n.arenaNetApplyRows(state,{f:next.rows},create);
    assert.equal(ca.x,120);assert.equal(ca.hp,90);
    assert.equal(n.arenaNetDiff(p,frame()).rows.length,0);
    n.arenaNetApplyRows(state,{o:['b']},create);
    assert.equal([...state.byId.keys()].join(),'b');
});

test('values keep their meaning and big or odd objects are left out',()=>{
    const n=load(),f=new Fighter('z',1),byId=new Map([['z',f]]);
    assert.deepEqual(n.arenaNetEncodeValue(1.23456,isFighter).v,1.23);
    assert.deepEqual(plain(n.arenaNetEncodeValue(f,isFighter).v),{r:'z'});
    assert.equal(n.arenaNetEncodeValue(()=>1,isFighter),null);
    assert.equal(n.arenaNetEncodeValue({big:'x'.repeat(5000)},isFighter).v.j,'{}');
    assert.equal(n.arenaNetEncodeValue(['x'.repeat(5000)],isFighter).v.j,'[]');
    assert.equal(n.arenaNetDecodeValue(n.arenaNetEncodeValue(new Set([f]),isFighter).v,byId).size,0);
    const nested=n.arenaNetEncodeValue({who:f,list:new Set([1]),n:2.555},isFighter).v;
    const back=n.arenaNetDecodeValue(nested,byId);
    assert.equal(back.who,f);assert.equal(back.list,undefined);assert.equal(back.n,2.56);
    assert.equal(n.arenaNetDecodeValue({r:'nobody'},byId),null);
    assert.equal(n.arenaNetDecodeValue({j:'{bad'},byId),null);
});

test('only plain button values travel to the host',()=>{
    const n=load();
    assert.deepEqual(plain(n.arenaNetCleanArgs(['up',2.345,true,{x:1},5])),['up',2.35,true]);
    assert.deepEqual(plain(n.arenaNetCleanArgs([{x:1},undefined])),[null,null]);
    assert.equal(n.arenaNetCleanArgs('nope').length,0);
    assert.ok(Object.isFrozen(n.ARENA_NET_ACTIONS));
    for(const name of Object.keys(n.ARENA_NET_ACTIONS))assert.match(engine,new RegExp('function '+name+'\\('),name);
    assert.equal(n.ARENA_NET.sizes.join(),'2,4,8,9,12,16');
    assert.ok(n.ARENA_NET.ice.every(s=>/^stun:/.test(s.urls)),'only free STUN servers');
});

test('when a stage has no room for everyone, the places go round the friends',()=>{
    const block=net.match(/function arenaNetPickFriends[\s\S]*?\n}/)[0],ctx={Array};runInNewContext('let arenaNetTurn=0;'+block+';this.pick=arenaNetPickFriends;',ctx);
    const take=(n,places)=>[...ctx.pick(Array.from({length:n},(_,i)=>'abcdefghij'[i]),places)].join('');
    assert.deepEqual([take(3,1),take(3,1),take(3,1),take(3,1)],['a','b','c','a']);
    assert.equal(take(2,7),'ab','with room, everyone fights');
    const turns=[take(10,7),take(10,7)];assert.equal(new Set(turns.join('')).size,10,'nobody waits two fights');
});

test('the host drives friends with their own controls and the phone game ships the shared fight',()=>{
    assert.match(engine,/function arenaNetAct\(f,fn\)/);
    assert.match(engine,/function arenaHumanCtl\(f\)/);
    assert.match(builder,/files\.get\('portable\/mobile-net\.js'\)/);
    assert.match(builder,/'portable\/mobile-net\.js',[^\n]*\]\);/);
    assert.match(runtime,/id="arenaNetPanel"/);
    assert.match(runtime,/arenaNetOnMembers\(list\)/);
    assert.match(runtime,/arenaNetStart\(\)\?\?arenaPortableBegin\(options\)/);
    assert.match(net,/remoteStep\(\)\{if\(arenaNetMatch\?\.role!=='guest'\)return false;arenaNetGuestStep\(\);return true;\}/);
    assert.doesNotMatch(net,/turn:|credential/i);
});

test('a minimized host keeps the shared fight going and hands its fighter to the computer',()=>{
    const block=net.match(/\/\/ <arena-net-background>([\s\S]*?)\/\/ <\/arena-net-background>/)[1];
    let clock=0,ticks=[];
    const ctx={Math,Blob:class{},URL:{createObjectURL:()=>'blob:x',revokeObjectURL:()=>{}},
        Worker:class{constructor(){throw Error('no workers here');}},
        setInterval:(fn,ms)=>{ticks.push({fn,ms});return ticks.length;},clearInterval:id=>{ticks[id-1]=null;},
        performance:{now:()=>clock},document:{hidden:false},SIMULATION_STEP_MS:1000/60,isGamePaused:false,
        steps:0,updatePhysicsAndAI(){ctx.steps++;},streamerManualControl:true,toggleStreamerManualControl(){ctx.streamerManualControl=!ctx.streamerManualControl;},
        arenaNetMatch:{role:'host'}};
    runInNewContext(block+';this.api={arenaNetOnVisibility,arenaNetBgStop,get bg(){return arenaNetBg;}};',ctx);
    const n=ctx.api,tick=ms=>{clock+=ms;for(const t of ticks)t?.fn();};
    n.arenaNetOnVisibility();
    assert.equal(n.bg,null,'nothing runs while the game is on screen');
    ctx.document.hidden=true;n.arenaNetOnVisibility();
    assert.ok(n.bg,'the background clock starts when the host hides the game');
    assert.equal(ctx.streamerManualControl,false,'the computer fights for the host');
    for(let i=0;i<20;i++)tick(50);
    assert.ok(ctx.steps>=58&&ctx.steps<=60,'one second away is about 60 fight steps: '+ctx.steps);
    const before=ctx.steps;tick(5000);
    assert.ok(ctx.steps-before<=60,'a long gap never runs more than a second of fight at once');
    ctx.isGamePaused=true;const paused=ctx.steps;tick(500);assert.equal(ctx.steps,paused,'a paused fight stays paused');ctx.isGamePaused=false;
    ctx.document.hidden=false;n.arenaNetOnVisibility();
    assert.equal(n.bg,null);assert.equal(ctx.streamerManualControl,true,'back on screen the host fights again');
    assert.ok(ticks.every(t=>t===null),'the clock is stopped');
    ctx.arenaNetMatch=null;ctx.document.hidden=true;n.arenaNetOnVisibility();
    assert.equal(n.bg,null,'outside a shared fight nothing changes');
    assert.match(net,/document\.addEventListener\('visibilitychange',arenaNetOnVisibility\)/);
    assert.match(net,/arenaNetGuestWaiting\(true\)/);
    assert.match(runtime,/"⏳ Esperando al anfitrión… La pelea sigue cuando vuelva\."/);
});
