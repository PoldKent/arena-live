import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const runtime=await readFile(new URL('../portable/mobile-runtime.js',import.meta.url),'utf8');
const core=runtime.match(/\/\/ <arena-room-core>([\s\S]*?)\/\/ <\/arena-room-core>/)[1];
const room=(extra={})=>{const ctx={ARENA_ROOM_KEY:'anon',ARENA_ROOM_SOCKET:'wss://example.test/realtime/v1/websocket',Math,JSON,String,Number,Object,Set,encodeURIComponent,...extra};runInNewContext(core+';this.api={arenaRoomNewCode,arenaRoomCleanCode,arenaRoomCleanName,arenaRoomTopic,arenaRoomCleanPassword,arenaRoomMembers,arenaRoomApplyDiff,arenaRoomClient};',ctx);return ctx.api;};

class FakeSocket{
    static all=[];
    constructor(url){this.url=url;this.readyState=0;this.sent=[];FakeSocket.all.push(this);}
    send(text){this.sent.push(JSON.parse(text));}
    close(){this.readyState=3;this.onclose?.();}
    open(){this.readyState=1;this.onopen();}
    push(msg){this.onmessage({data:JSON.stringify(msg)});}
}
const timers=()=>{const t={pending:[],setInterval:()=>1,clearInterval(){},setTimeout(fn,ms){t.pending.push({fn,ms});return t.pending.length;},clearTimeout(){}};return t;};

test('room codes and names are cleaned',()=>{
    const r=room();
    assert.match(r.arenaRoomNewCode(),/^[A-Z]+[1-9][0-9]$/);
    assert.ok(r.arenaRoomCleanCode(r.arenaRoomNewCode()));
    assert.equal(r.arenaRoomCleanCode(' ab3-cd '),'AB3CD');
    assert.equal(r.arenaRoomCleanCode('Halcón Dorado 7'),'HALCONDORADO7');
    assert.equal(r.arenaRoomCleanCode('no'),'');
    assert.equal(r.arenaRoomCleanName('  <b>Pa\u0000blo</b>   del Sur que es muy largo '),'bPablo/b del Sur');
});

test('a password leads to its own room, an open room keeps the plain name',()=>{
    const r=room();
    assert.equal(r.arenaRoomTopic('TIGREROJO27'),'arena-sala-TIGREROJO27');
    assert.equal(r.arenaRoomTopic('TIGREROJO27','  '),'arena-sala-TIGREROJO27');
    const a=r.arenaRoomTopic('TIGREROJO27','hola'),b=r.arenaRoomTopic('TIGREROJO27','hola '),c=r.arenaRoomTopic('TIGREROJO27','Hola');
    assert.match(a,/^arena-sala-TIGREROJO27-[0-9a-f]{16}$/);
    assert.equal(a,b);assert.notEqual(a,c);
    assert.ok(!a.includes('hola'));
});

test('members list keeps the first arrival as host and caps at 16',()=>{
    const r=room();
    const state={};
    for(let i=0;i<18;i++)state['k'+i]={metas:[{phx_ref:'r'+i,name:'P'+i,cls:'kame',at:100+i}]};
    const list=r.arenaRoomMembers(state);
    assert.equal(list.length,16);
    assert.equal(list[0].name,'P0');assert.equal(list[0].host,true);assert.equal(list[1].host,false);
    const next=r.arenaRoomApplyDiff(state,{leaves:{k0:{metas:[{phx_ref:'r0'}]}},joins:{k3:{metas:[{phx_ref:'r3b',name:'Nuevo',at:103}]}}});
    assert.equal(next.k0,undefined);
    assert.equal(r.arenaRoomMembers(next)[0].name,'P1');
    assert.equal(next.k3.metas.at(-1).name,'Nuevo');
});

test('client joins the room, tracks itself, follows others and reconnects',()=>{
    FakeSocket.all=[];
    const r=room(),t=timers(),statuses=[];let members=[];
    const client=r.arenaRoomClient({code:'AB3CD',me:{name:'Pablo',cls:'kame',at:1},Socket:FakeSocket,timers:t,onStatus:s=>statuses.push(s),onMembers:list=>members=list});
    const socket=FakeSocket.all[0];
    assert.match(socket.url,/apikey=anon&vsn=1\.0\.0$/);
    socket.open();
    const join=socket.sent[0];
    assert.equal(join.event,'phx_join');assert.equal(join.topic,'realtime:arena-sala-AB3CD');
    assert.equal(join.payload.config.presence.key,client.self);assert.equal(join.payload.config.presence.enabled,true);
    socket.push({topic:'realtime:arena-sala-AB3CD',event:'phx_reply',ref:join.ref,payload:{status:'ok'}});
    assert.equal(statuses.at(-1),'online');
    const track=socket.sent.at(-1);
    assert.equal(track.event,'presence');assert.equal(track.payload.event,'track');assert.equal(track.payload.payload.name,'Pablo');
    socket.push({topic:'realtime:arena-sala-AB3CD',event:'presence_state',payload:{[client.self]:{metas:[{phx_ref:'a',name:'Pablo',at:1}]},amigo:{metas:[{phx_ref:'b',name:'Ana',at:2}]}}});
    assert.equal(members.map(m=>m.name).join(),'Pablo,Ana');
    socket.push({topic:'realtime:arena-sala-AB3CD',event:'presence_diff',payload:{joins:{},leaves:{amigo:{metas:[{phx_ref:'b'}]}}}});
    assert.equal(members.map(m=>m.name).join(),'Pablo');
    assert.equal(client.update({cls:'kame'}),false);
    assert.equal(client.update({cls:'ninja'}),true);
    assert.equal(socket.sent.at(-1).payload.payload.cls,'ninja');
    socket.close();
    assert.equal(statuses.at(-1),'reconnecting');
    assert.equal(t.pending.at(-1).ms,1000);
    t.pending.at(-1).fn();
    assert.equal(FakeSocket.all.length,2);
    client.leave();
    assert.equal(statuses.at(-1),'left');
    FakeSocket.all=[];
    const locked=r.arenaRoomClient({code:'AB3CD',password:'clave',me:{name:'X'},Socket:FakeSocket,timers:timers()});
    FakeSocket.all[0].open();
    assert.equal(locked.locked,true);
    assert.equal(FakeSocket.all[0].sent[0].topic,'realtime:'+r.arenaRoomTopic('AB3CD','clave'));
});

test('room messages go out and come back only once joined',()=>{
    FakeSocket.all=[];
    const r=room(),got=[];
    const client=r.arenaRoomClient({code:'AB3CD',me:{name:'Pablo'},Socket:FakeSocket,timers:timers(),onBroadcast:(event,payload)=>got.push([event,payload])});
    const socket=FakeSocket.all[0];socket.open();
    assert.equal(client.broadcast('net',{t:'hello'}),false);
    const join=socket.sent[0];
    assert.equal(join.payload.config.broadcast.self,false);
    socket.push({topic:'realtime:arena-sala-AB3CD',event:'phx_reply',ref:join.ref,payload:{status:'ok'}});
    client.broadcast('net',{to:'x',t:'hello'});
    const out=socket.sent.at(-1);
    assert.equal(out.event,'broadcast');assert.equal(out.payload.event,'net');assert.equal(out.payload.payload.t,'hello');
    socket.push({topic:'realtime:arena-sala-AB3CD',event:'broadcast',payload:{type:'broadcast',event:'net',payload:{t:'offer'}}});
    assert.deepEqual(JSON.parse(JSON.stringify(got)),[['net',{t:'offer'}]]);
});

test('a refused join is reported',()=>{
    FakeSocket.all=[];
    const r=room(),statuses=[];
    r.arenaRoomClient({code:'AB3CD',me:{name:'X'},Socket:FakeSocket,timers:timers(),onStatus:s=>statuses.push(s)});
    const socket=FakeSocket.all[0];socket.open();
    socket.push({topic:'realtime:arena-sala-AB3CD',event:'phx_reply',ref:socket.sent[0].ref,payload:{status:'error'}});
    assert.ok(statuses.includes('refused'));
});

test('the game shows the friends room entry and room links open the phone game',()=>{
    assert.match(runtime,/id="arenaGameFriends"/);
    assert.match(runtime,/'arenaGameRoom'\]/);
    assert.match(runtime,/arenaRoomOpenInvite\(\);/);
    assert.match(runtime,/id="arenaRoomPassword"/);
    assert.match(runtime,/id="arenaRoomDice"/);
});

test('v1.34.1 a room link never points at the player\'s own computer',()=>{
    const source=runtime.match(/const ARENA_ROOM_WEB=.*/)[0]+runtime.match(/function arenaRoomLink\([\s\S]*?\n\}/)[0];
    const link=(href,pass='')=>{const location=new URL(href),ctx={URL,location,encodeURIComponent,arenaRoomPassword:'',arenaRoomCleanPassword:v=>String(v||'')};
        runInNewContext(source+';this.link=arenaRoomLink;',ctx);return ctx.link('TIGREROJO27',pass);};
    const web='https://poldkent.github.io/arena-live/?sala=TIGREROJO27';
    assert.equal(link('http://127.0.0.1:4173/mobile'),web,'the Windows app');
    assert.equal(link('http://192.168.1.5:4173/mobile','hola'),web+'&clave=hola','the local server');
    assert.equal(link('file:///C:/Arena-Live-movil.html'),web,'the phone file');
    assert.equal(link('https://poldkent.github.io/arena-live/mobile.html?sala=OTRA'),web,'the web page');
});

test('v1.01.1 room styles reach only their own spans, not the pixel icons inside the text',()=>{
    // The pixel icons wrap each emoji in spans (.aic-run, .aic, .aic-t). A rule on every span of the
    // room code showed the hidden emoji next to its icon (🌐 twice), and a grid on every player span
    // put the 👑 on its own line.
    assert.ok(!/\.arena-room-code span\{/.test(runtime),'the link style must not reach the icon spans');
    assert.ok(!/\.arena-room-players span\{/.test(runtime),'the name grid must not reach the icon spans');
    assert.ok(runtime.includes('#arenaRoomLinkText{'));
    assert.ok(runtime.includes('.arena-room-players li>span{display:grid'));
});
