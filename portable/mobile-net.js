// v1.00 · Pelea con amigos: everyone in the room fights in the same match, with bots in the free places.
// The host's game runs the real fight. Each friend's game sends its buttons to the host and draws what
// the host sends back about 20 times a second. Players connect to the host directly (WebRTC with free
// public STUN servers only, nothing paid); when a direct connection can't be made, that friend's
// messages go through the room instead, a little slower.
// <arena-net-core>
const ARENA_NET=Object.freeze({ice:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}],
    snapEvery:3,relayEvery:12,relayBytes:90000,connectMs:9000,helloMs:4000,sizes:[2,4,8,9,12,16],particles:80,events:220,objectChars:4000,inputMs:100});
// Fighter fields a friend's game never copies: it works them out itself (colours, platform) or never needs them.
const ARENA_NET_SKIP=new Set(['platform','isStreamer','color','headband','netCtl','netKey']);
// Buttons a friend may press on the host: 'f' takes the friend's fighter as its first argument.
const ARENA_NET_ACTIONS=Object.freeze({arenaProtaAttackPress:'p',arenaProtaAttackRelease:'p',triggerProtagonistDefense:'p',
    triggerProtagonistSpecialAttack:'p',arenaJumpHoldPress:'p',arenaJumpHoldRelease:'p',performMeleeAttack:'f',performFighterJump:'f',
    performIsometricJump:'f',arenaStartDodge:'f',arenaStartDash:'f',arenaDefensePress:'f',arenaStartGuard:'f',arenaStopGuard:'f'});
const ARENA_NET_EVENTS=['spawnParticle','spawnFloatingText','addActiveEffect','playSound','showDualBanner'];
function arenaNetRound(v,places=100){return Number.isFinite(v)?Math.round(v*places)/places:0;}
// Plain JSON for an object field; fighters inside become {$f:id} and come back as the friend's copy.
function arenaNetJson(value,isFighter){
    try{return JSON.stringify(value,function(key,x){
        if(key!==''&&x&&typeof x==='object'&&isFighter(x))return {$f:x.id};
        if(x instanceof Set||x instanceof Map||typeof x==='function')return undefined;
        if(typeof x==='number')return arenaNetRound(x);
        return x;
    });}catch(_){return undefined;}
}
// One field value as sent: numbers rounded, a fighter by its id, any other object as JSON text.
function arenaNetEncodeValue(v,isFighter,maxChars=ARENA_NET.objectChars){
    const t=typeof v;
    if(v===null||t==='boolean'||t==='string')return {v,key:t[0]+String(v)};
    if(t==='number'){const n=arenaNetRound(v);return {v:n,key:'n'+n};}
    if(t==='undefined')return {v:null,key:'u'};
    if(t==='function')return null;
    if(isFighter(v))return {v:{r:v.id},key:'r'+v.id};
    if(v instanceof Set)return {v:{s:1},key:'s'};
    if(v instanceof Map)return {v:{m:1},key:'m'};
    const j=arenaNetJson(v,isFighter);
    // Too big to send: the copy still gets an empty one of the same kind.
    if(j===undefined||j.length>maxChars)return Array.isArray(v)?{v:{j:'[]'},key:'big[]'}:{v:{j:'{}'},key:'big{}'};
    return {v:{j},key:'j'+j};
}
function arenaNetDecodeValue(v,byId){
    if(!v||typeof v!=='object')return v;
    if(typeof v.r==='string')return byId.get(v.r)||null;
    if(v.s===1)return new Set();
    if(v.m===1)return new Map();
    if(typeof v.j==='string'){try{return JSON.parse(v.j,(k,x)=>x&&typeof x==='object'&&typeof x.$f==='string'?(byId.get(x.$f)||null):x);}catch(_){return null;}}
    return null;
}
// Everything a fighter shows, once per snapshot: [[field, value, compare key], ...].
function arenaNetFighterFields(f,isFighter){
    const out=[];
    for(const k in f){if(ARENA_NET_SKIP.has(k))continue;const e=arenaNetEncodeValue(f[k],isFighter);if(e)out.push([k,e.v,e.key]);}
    return out;
}
// What one friend still lacks: only fields that changed since the last snapshot it got, by field number.
function arenaNetDiff(peer,list){
    const out=[],newNames=[];
    for(const [id,entries] of list){
        let base=peer.base.get(id);if(!base){base=new Map();peer.base.set(id,base);}
        const row=[id];
        for(const [k,v,key] of entries){
            if(base.get(k)===key)continue;base.set(k,key);
            let idx=peer.fields.get(k);if(idx===undefined){idx=peer.fields.size;peer.fields.set(k,idx);newNames.push(k);}
            row.push(idx,v);
        }
        if(row.length>1)out.push(row);
    }
    return {rows:out,newNames};
}
// The friend's side: write one snapshot into its copies of the fighters.
function arenaNetApplyRows(state,msg,create){
    if(Array.isArray(msg.nf))for(const name of msg.nf)state.fields.push(String(name));
    if(Array.isArray(msg.o)){
        const keep=new Map();
        for(const id of msg.o){const f=state.byId.get(id)||create(id);keep.set(id,f);}
        state.byId=keep;state.order=msg.o.slice();
    }
    const touched=[];
    for(const row of msg.f||[]){
        const f=state.byId.get(row[0])||(state.order.includes(row[0])?create(row[0]):null);if(!f)continue;
        for(let i=1;i+1<row.length;i+=2){
            const name=state.fields[row[i]];if(!name||ARENA_NET_SKIP.has(name)||name==='id'&&row[i+1]!==f.id)continue;
            f[name]=arenaNetDecodeValue(row[i+1],state.byId);
        }
        touched.push(f);
    }
    return touched;
}
function arenaNetCleanArgs(args){
    const out=[];for(const a of (Array.isArray(args)?args:[]).slice(0,3)){const t=typeof a;out.push(t==='number'?arenaNetRound(a):t==='boolean'?a:t==='string'?a.slice(0,16):null);}
    return out;
}
// </arena-net-core>

let arenaNetPeers=new Map(),arenaNetHostKey='',arenaNetMatch=null,arenaNetSize=16,arenaNetBots=true,arenaNetTurn=0,arenaNetHello=null;
try{arenaNetBots=localStorage.getItem('arenaLive.netBots')!=='0';}catch(_){}
try{const saved=Number(localStorage.getItem('arenaLive.netSize'));if(ARENA_NET.sizes.includes(saved))arenaNetSize=saved;}catch(_){}
const ARENA_NET_ORIGINAL={};
function arenaNetIsFighter(x){return typeof Fighter==='function'&&x instanceof Fighter;}
function arenaNetSelf(){return arenaRoom?.self||'';}
// The game calls your fighter «Anfitrión», which in a friends' room is whoever opened it: a guest reads their own name.
function arenaNetGuestName(){return arenaNetMatch?.role==='guest'?arenaRoomCleanName(arenaRoomList.find(m=>m.key===arenaNetSelf())?.name):'';}
function arenaNetIAmHost(){return !!arenaRoom&&arenaNetHostKey===arenaNetSelf();}
function arenaNetSignal(to,type,data={}){return arenaRoom?.broadcast('net',{...data,to,from:arenaNetSelf(),t:type});}
function arenaNetLinked(peer){return !!peer&&(peer.dc?.readyState==='open'||peer.state==='relay');}
function arenaNetSend(peer,msg){
    if(!peer)return false;
    if(peer.dc?.readyState==='open'){try{peer.dc.send(JSON.stringify(msg));return true;}catch(_){return false;}}
    if(peer.state==='relay'){peer.outbox.push(msg);return true;}
    return false;
}
function arenaNetFlushRelay(){
    // Everything waiting for friends without a direct connection goes in one room message,
    // split so that no message gets near the room's size limit.
    let box={},size=0;
    for(const peer of arenaNetPeers.values()){
        if(peer.state!=='relay'||peer.dc?.readyState==='open'||!peer.outbox.length)continue;
        const list=peer.outbox.splice(0),bytes=JSON.stringify(list).length;
        if(size&&size+bytes>ARENA_NET.relayBytes){arenaNetSignal('*','r',{box});box={};size=0;}
        box[peer.key]=list;size+=bytes;
    }
    if(size)arenaNetSignal('*','r',{box});
}
function arenaNetClosePeer(peer){
    if(!peer)return;clearTimeout(peer.timer);
    try{peer.dc?.close();}catch(_){}try{peer.pc?.close();}catch(_){}
    peer.dc=null;peer.pc=null;peer.state='closed';
}
function arenaNetNewPeer(key){
    const old=arenaNetPeers.get(key);if(old)arenaNetClosePeer(old);
    const peer={key,pc:null,dc:null,state:'connecting',outbox:[],ice:[],base:new Map(),fields:new Map(),globals:new Map(),order:'',events:[],timer:null};
    arenaNetPeers.set(key,peer);return peer;
}
function arenaNetWireChannel(peer,dc){
    peer.dc=dc;
    dc.onopen=()=>{peer.state='direct';clearTimeout(peer.timer);arenaNetPeerReady(peer);arenaNetRender();};
    // A dropped direct connection carries on through the room while the friend is still in it.
    dc.onclose=()=>{if(peer.state==='direct'){peer.state='connecting';arenaNetUseRelay(peer);}};
    dc.onmessage=event=>{let msg;try{msg=JSON.parse(event.data);}catch(_){return;}arenaNetOnData(peer,msg);};
}
function arenaNetMakePc(peer){
    if(typeof RTCPeerConnection!=='function')return null;
    const pc=new RTCPeerConnection({iceServers:ARENA_NET.ice});
    pc.onicecandidate=event=>{if(event.candidate)arenaNetSignal(peer.key,'ice',{c:event.candidate.toJSON?event.candidate.toJSON():event.candidate});};
    pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'&&peer.state!=='relay')arenaNetUseRelay(peer);};
    peer.pc=pc;return pc;
}
// No direct connection after a few seconds: this friend's messages go through the room.
function arenaNetUseRelay(peer){
    if(peer.state==='direct'||peer.state==='closed')return;
    peer.state='relay';arenaNetPeerReady(peer);arenaNetRender();
    if(arenaNetIAmHost())arenaNetSignal(peer.key,'relay');
}
// Host: one connection per friend in the room.
async function arenaNetConnect(key){
    const peer=arenaNetNewPeer(key);
    peer.timer=setTimeout(()=>arenaNetUseRelay(peer),ARENA_NET.connectMs);
    const pc=arenaNetMakePc(peer);if(!pc){arenaNetUseRelay(peer);return;}
    arenaNetWireChannel(peer,pc.createDataChannel('arena',{ordered:true}));
    try{const offer=await pc.createOffer();await pc.setLocalDescription(offer);arenaNetSignal(key,'offer',{sdp:pc.localDescription.sdp});}
    catch(_){arenaNetUseRelay(peer);}
}
// Friend: answer the host's offer.
async function arenaNetAnswer(from,sdp){
    const peer=arenaNetNewPeer(from);
    peer.timer=setTimeout(()=>arenaNetUseRelay(peer),ARENA_NET.connectMs+2000);
    const pc=arenaNetMakePc(peer);if(!pc){arenaNetUseRelay(peer);return;}
    pc.ondatachannel=event=>arenaNetWireChannel(peer,event.channel);
    try{
        await pc.setRemoteDescription({type:'offer',sdp:String(sdp)});
        for(const c of peer.ice.splice(0))await pc.addIceCandidate(c).catch(()=>{});
        const answer=await pc.createAnswer();await pc.setLocalDescription(answer);
        arenaNetSignal(from,'answer',{sdp:pc.localDescription.sdp});
    }catch(_){arenaNetUseRelay(peer);}
}
function arenaNetOnBroadcast(event,p){
    if(event!=='net'||!p||typeof p!=='object'||!arenaRoom)return;
    const me=arenaNetSelf(),from=String(p.from||'');if(!from||from===me)return;
    if(p.t==='r'){
        // Relayed game messages for me, from the host or (on the host) from a friend.
        const list=p.box&&Array.isArray(p.box[me])?p.box[me]:null;if(!list)return;
        const peer=arenaNetPeers.get(from);if(!peer)return;
        if(peer.state!=='direct'&&peer.state!=='relay'){peer.state='relay';arenaNetPeerReady(peer);arenaNetRender();}
        for(const msg of list.slice(0,400))arenaNetOnData(peer,msg);
        return;
    }
    if(p.to!==me)return;
    const host=arenaNetIAmHost();
    if(p.t==='offer'&&from===arenaNetHostKey&&!host)arenaNetAnswer(from,p.sdp);
    else if(p.t==='answer'&&host){const peer=arenaNetPeers.get(from);peer?.pc?.setRemoteDescription({type:'answer',sdp:String(p.sdp)}).then(async()=>{for(const c of peer.ice.splice(0))await peer.pc?.addIceCandidate(c).catch(()=>{});}).catch(()=>arenaNetUseRelay(peer));}
    else if(p.t==='ice'){const peer=arenaNetPeers.get(from);if(!peer?.pc||!p.c)return;if(peer.pc.remoteDescription)peer.pc.addIceCandidate(p.c).catch(()=>{});else peer.ice.push(p.c);}
    else if(p.t==='relay'&&from===arenaNetHostKey){const peer=arenaNetPeers.get(from)||arenaNetNewPeer(from);if(peer.state!=='direct'){clearTimeout(peer.timer);peer.state='relay';arenaNetRender();}}
    else if(p.t==='hello'&&host){const peer=arenaNetPeers.get(from);if(!arenaNetLinked(peer))arenaNetConnect(from);}
}
// Who is in the room changed: the host connects to newcomers and drops those who left.
function arenaNetOnMembers(list){
    const me=arenaNetSelf(),host=list[0]?.key||'';
    if(host!==arenaNetHostKey){
        const hadHost=arenaNetHostKey;arenaNetHostKey=host;
        for(const peer of arenaNetPeers.values())arenaNetClosePeer(peer);arenaNetPeers.clear();
        if(arenaNetMatch?.role==='guest'&&hadHost)arenaNetGuestEnd('hostLeft');
    }
    clearTimeout(arenaNetHello);
    if(!host||!me)return;
    if(host===me){
        const keys=new Set(list.map(m=>m.key));
        for(const [key,peer] of arenaNetPeers)if(!keys.has(key)){arenaNetClosePeer(peer);arenaNetPeers.delete(key);arenaNetPeerLost(peer);}
        for(const m of list)if(m.key!==me&&!arenaNetPeers.has(m.key))arenaNetConnect(m.key);
    }else if(!arenaNetLinked(arenaNetPeers.get(host))){
        // Ask the host for a connection if no offer has come yet.
        arenaNetHello=setTimeout(()=>{if(!arenaNetLinked(arenaNetPeers.get(arenaNetHostKey))&&arenaNetPeers.get(arenaNetHostKey)?.state!=='connecting')arenaNetSignal(arenaNetHostKey,'hello');},ARENA_NET.helloMs);
    }
    arenaNetRender();
}
function arenaNetReset(){
    if(arenaNetMatch?.role==='guest')arenaNetGuestEnd('left');
    else if(arenaNetMatch?.role==='host')arenaNetHostEnd();
    clearTimeout(arenaNetHello);
    for(const peer of arenaNetPeers.values())arenaNetClosePeer(peer);
    arenaNetPeers.clear();arenaNetHostKey='';arenaNetMatch=null;
}
function arenaNetOnData(peer,msg){
    if(!msg||typeof msg!=='object')return;
    if(arenaNetIAmHost())arenaNetHostReceive(peer,msg);
    else if(peer.key===arenaNetHostKey)arenaNetGuestReceive(msg);
}

// ---------- Host ----------
function arenaNetFriendsReady(){return [...arenaNetPeers.values()].filter(arenaNetLinked);}
function arenaNetUniqueName(name){
    let base='@'+(arenaRoomCleanName(name)||'Jugador').replace(/\s+/g,'_').slice(0,20),candidate=base,n=2;
    while(fighters.some(f=>f.name.toLocaleLowerCase()===candidate.toLocaleLowerCase()))candidate=base.slice(0,18)+'_'+(n++);
    return candidate;
}
function arenaNetHostStart(){
    if(!arenaRoom||!arenaNetIAmHost())return false;
    const me=arenaNetSelf(),linked=arenaRoomList.filter(m=>m.key!==me&&arenaNetLinked(arenaNetPeers.get(m.key)));
    // v1.102: the chosen stage has room for 24, 8 or 2. Whoever does not fit watches, and the places go round every fight.
    const room=arenaPortablePlayRoom(),friends=arenaNetPickFriends(linked,room-1);
    const size=arenaNetBots?Math.min(room,Math.max(arenaNetSize,friends.length+1)):friends.length+1,bots=Math.max(0,size-friends.length-1);
    const profile=arenaPortableProfile;
    if(isSettingsOpen)toggleSettingsModal(false);
    arenaProtaSkin=profile.skin||0;if(typeof arenaProtaLook!=='undefined')arenaProtaLook=profile.look||0;
    if(typeof arenaGameShowTitle==='function'){arenaGameMatchStarted=true;arenaGameShowTitle(false);arenaGameShowPause(false);arenaGameShowOptions(false);arenaGameShowResult(null);}
    arenaRoomShow(false);
    arenaChosenFighters=size;if(typeof arenaGameRestoreRules==='function')arenaGameRestoreRules();
    arenaFixed.to='play';openLobby(true);applyPlayerCountPreset(bots); // the chosen stage, without the stands, as in Jugar
    const classSelect=document.getElementById('protagonistClassSelect');if(classSelect)classSelect.value=profile.classKey;
    if(!streamerManualControl)toggleStreamerManualControl();
    joinAsStreamer();
    const mine=fighters.find(f=>f.isStreamer);if(mine){mine.netSkin=arenaProtaSkin;mine.netLook=typeof arenaProtaLook!=='undefined'?arenaProtaLook:0;}
    withArenaRosterBatch(()=>{for(const m of friends){
        const f=addOrBoostFighter(arenaNetUniqueName(m.name),'tiktok',false,Object.hasOwn(CLASS_COMMANDS,m.cls)?m.cls:'kame',true);
        if(f){f.netCtl=arenaNewNetCtl();f.netKey=m.key;f.netSkin=m.skin||0;f.netLook=m.look||0;}
    }});
    if(typeof initAudio==='function')initAudio();
    arenaPortablePreviousPause=false;arenaPortableClose();
    arenaNetMatch={role:'host',id:Date.now().toString(36),events:[],names:Object.fromEntries(friends.map(m=>[m.key,m.name]))};
    startCombatFromLobby();updateTouchControlsVisibility();
    arenaPortableSetMode(ARENA_MOBILE_MODES.PLAYER,{remember:false});arenaFixed.to='';refreshArenaPortableFloatingUI();
    for(const peer of arenaNetPeers.values())if(arenaNetLinked(peer))arenaNetSendInit(peer);
    return true;
}
// Everyone when there is room; if not, the next ones in turn.
function arenaNetPickFriends(list,places){
    if(list.length<=places)return list;
    const from=arenaNetTurn%list.length;arenaNetTurn=from+places;
    return Array.from({length:places},(_,i)=>list[(from+i)%list.length]);
}
function arenaNetSendInit(peer){
    if(arenaNetMatch?.role!=='host')return;
    const f=fighters.find(x=>x.netKey===peer.key);
    if(f&&!f.eliminated&&!f.netCtl)f.netCtl=arenaNewNetCtl();
    peer.base=new Map();peer.fields=new Map();peer.order='';peer.events=[];peer.globals=new Map();
    const host=fighters.find(x=>x.isStreamer);
    arenaNetSend(peer,{t:'i',id:arenaNetMatch.id,you:f?.id||null,h:host?.id||null,hn:arenaRoomList.find(m=>m.key===arenaNetSelf())?.name||'',ms:SIMULATION_STEP_MS*(peer.state==='relay'?ARENA_NET.relayEvery:ARENA_NET.snapEvery)});
    arenaNetSendSnapshot(peer,arenaNetHostFrame());
}
function arenaNetPeerReady(peer){
    if(arenaNetIAmHost()&&arenaNetMatch?.role==='host'&&gameState!=='LOBBY')arenaNetSendInit(peer);
}
function arenaNetPeerLost(peer){
    // A friend who leaves keeps fighting, driven by the computer.
    for(const f of fighters)if(f.netKey===peer.key&&f.netCtl){arenaStopGuard(f);f.chargeFrames=0;f.netCtl=null;}
}
function arenaNetHostEnd(){
    if(arenaNetMatch?.role!=='host')return;
    for(const peer of arenaNetPeers.values())arenaNetSend(peer,{t:'x'});
    arenaNetFlushRelay();
    for(const f of fighters)f.netCtl=null;
    arenaNetMatch=null;arenaNetBgStop();
}
// The globals a friend's game needs to draw the same fight.
const ARENA_NET_GLOBALS=Object.freeze({
    gameState:[()=>gameState,v=>{gameState=v;}],activeMode:[()=>activeMode,v=>{activeMode=v;}],
    koSequenceActive:[()=>koSequenceActive,v=>{koSequenceActive=v;}],slowMoFactor:[()=>slowMoFactor,v=>{slowMoFactor=v;}],
    matchTimeSeconds:[()=>matchTimeSeconds,v=>{matchTimeSeconds=v;}],
    screenShake:[()=>screenShake,v=>{screenShake=v;}],skyFlashTimer:[()=>skyFlashTimer,v=>{skyFlashTimer=v;}],skyFlashColor:[()=>skyFlashColor,v=>{skyFlashColor=v;}],
    arenaSuperFreeze:[()=>arenaSuperFreeze,v=>{arenaSuperFreeze=v;}],arenaDuelHitstop:[()=>arenaDuelHitstop,v=>{arenaDuelHitstop=v;}],
    arenaSimulationTick:[()=>arenaSimulationTick,v=>{arenaSimulationTick=v;}],rejoinRuleMode:[()=>rejoinRuleMode,v=>{rejoinRuleMode=v;}],
    totalParticipants:[()=>totalParticipants,v=>{totalParticipants=v;}],gamePace:[()=>gamePace,v=>{gamePace=v;}],
    arenaEvent:[()=>arenaEvent,v=>{if(v&&typeof v==='object'){for(const k of Object.keys(arenaEvent))delete arenaEvent[k];Object.assign(arenaEvent,v);}}]
});
function arenaNetHostFrame(){
    const list=fighters.map(f=>[f.id,arenaNetFighterFields(f,arenaNetIsFighter)]);
    const globals=[];for(const [name,[get]] of Object.entries(ARENA_NET_GLOBALS)){const e=arenaNetEncodeValue(get(),arenaNetIsFighter,8000);if(e)globals.push([name,e.v,e.key]);}
    return {list,globals,order:fighters.map(f=>f.id)};
}
function arenaNetSendSnapshot(peer,frame){
    const {rows,newNames}=arenaNetDiff(peer,frame.list);
    const msg={t:'s',f:rows};
    if(newNames.length)msg.nf=newNames;
    const order=frame.order.join(',');if(order!==peer.order){peer.order=order;msg.o=frame.order;}
    const g=[];for(const [name,v,key] of frame.globals)if(peer.globals.get(name)!==key){peer.globals.set(name,key);g.push([name,v]);}
    if(g.length)msg.g=g;
    if(peer.events.length){msg.e=peer.events.splice(0);}
    peer.events.particles=0;
    // v1.06: an empty snapshot at least once a second, so a friend can tell a quiet moment from a stopped host.
    const now=performance.now();
    if(rows.length||msg.o||msg.g||msg.e||msg.nf||!(now-peer.sentAt<1000)){peer.sentAt=now;arenaNetSend(peer,msg);}
}
function arenaNetHostTick(){
    if(arenaNetMatch?.role!=='host')return;
    const direct=arenaSimulationTick%ARENA_NET.snapEvery===0,relay=arenaSimulationTick%ARENA_NET.relayEvery===0;
    if(!direct&&!relay)return;
    let frame=null;
    for(const peer of arenaNetPeers.values()){
        const open=peer.dc?.readyState==='open';
        if(!(open&&direct)&&!(!open&&peer.state==='relay'&&relay))continue;
        frame??=arenaNetHostFrame();arenaNetSendSnapshot(peer,frame);
    }
    if(relay)arenaNetFlushRelay();
}
function arenaNetRecord(event){
    if(arenaNetMatch?.role!=='host')return;
    for(const peer of arenaNetPeers.values()){
        if(!arenaNetLinked(peer))continue;
        const q=peer.events;if(q.length>=ARENA_NET.events)continue;
        if(event[0]==='p'&&(q.particles=(q.particles||0)+1)>ARENA_NET.particles*(peer.state==='relay'?.5:1))continue;
        q.push(event);
    }
}
function arenaNetEncodeEvent(name,a){
    const r=v=>arenaNetRound(Number(v),10),j=v=>v&&typeof v==='object'?arenaNetJson(v,arenaNetIsFighter)||0:0;
    if(name==='spawnParticle')return ['p',r(a[0]),r(a[1]),String(a[2]??''),r(a[3]??4),r(a[4]??25),r(a[5]??.1)];
    if(name==='spawnFloatingText')return ['t',r(a[0]),r(a[1]),String(a[2]??'').slice(0,120),String(a[3]??'#ffffff'),r(a[4]??13),a[5]==null?null:String(a[5])];
    if(name==='addActiveEffect')return ['a',j(a[0])];
    if(name==='playSound')return ['s',String(a[0]??''),j(a[1])];
    if(name==='showDualBanner')return ['b',String(a[0]??'').slice(0,160),String(a[1]??'').slice(0,240),String(a[2]??'routine')];
    return null;
}
function arenaNetHostReceive(peer,msg){
    if(arenaNetMatch?.role!=='host')return;
    const f=fighters.find(x=>x.netKey===peer.key&&x.netCtl);if(!f)return;
    if(msg.t==='k'){arenaNetApplyKeys(f.netCtl,msg);return;}
    if(msg.t==='a'){
        arenaNetApplyKeys(f.netCtl,msg);
        const kind=ARENA_NET_ACTIONS[msg.a];if(!kind||gameState!=='COMBAT'||f.eliminated)return;
        const fn=ARENA_NET_ORIGINAL[msg.a]||window[msg.a];if(typeof fn!=='function')return;
        let args=arenaNetCleanArgs(msg.args).map(a=>a===null?undefined:a);
        // A jump is worked out again from where the fighter really is on the host.
        if(msg.a==='performFighterJump'){if(f.onGround)args=[false,false];else if(f.jumpsLeft>0)args=[true,f.x<STAGE_LEFT+6||f.x>STAGE_RIGHT-6];else return;}
        if((msg.fc===1||msg.fc===-1)&&!(f.knockbackTimer>0)&&!f.castingSkill)f.facing=msg.fc;
        try{arenaNetAct(f,()=>kind==='f'?fn(f,...args):fn(...args));}catch(_){}
        return;
    }
    if(msg.t==='bye')arenaNetPeerLost(peer);
}
function arenaNetApplyKeys(ctl,msg){
    const k=msg.k;if(!k||typeof k!=='object')return;
    for(const name of ['w','a','s','d','space'])ctl.keys[name]=!!k[name];
    if(k.j)ctl.keys.jumpPressed=true;
    if(typeof msg.aim==='string')ctl.aim=msg.aim.slice(0,16);
}

// ---------- Friend ----------
function arenaNetOwn(){const M=arenaNetMatch;return M?.role==='guest'&&M.you?M.state.byId.get(M.you)||null:null;}
function arenaNetKeyState(){return {w:!!keys.w,a:!!keys.a,s:!!keys.s,d:!!keys.d,space:!!keys.space,j:!!keys.jumpPressed};}
function arenaNetGuestSendInput(msg){
    const M=arenaNetMatch,peer=arenaNetPeers.get(arenaNetHostKey);if(!M||!peer)return;
    msg.k=arenaNetKeyState();msg.aim=String(window.ArenaMobileJoystickAim||'');keys.jumpPressed=false;
    M.lastKeys=JSON.stringify([msg.k.w,msg.k.a,msg.k.s,msg.k.d,msg.k.space,msg.aim]);
    if(peer.dc?.readyState==='open')arenaNetSend(peer,msg);
    else{peer.outbox.push(msg);if(!M.inputTimer)M.inputTimer=setTimeout(()=>{M.inputTimer=null;arenaNetFlushRelay();},ARENA_NET.inputMs);}
}
function arenaNetGuestPoll(){
    const M=arenaNetMatch;if(!M?.you)return;
    const k=arenaNetKeyState(),aim=String(window.ArenaMobileJoystickAim||'');
    if(k.j||JSON.stringify([k.w,k.a,k.s,k.d,k.space,aim])!==M.lastKeys)arenaNetGuestSendInput({t:'k'});
}
function arenaNetGuestCreate(id){
    const M=arenaNetMatch,f=Object.create(Fighter.prototype);
    f.id=id;f.isStreamer=id===M.you;f.name='';f.platformKey='tiktok';f.archetypeKey='kame';f.x=WORLD_W/2;f.y=WORLD_H*.6;f.radius=17.5;f.eliminated=false;
    M.state.byId.set(id,f);return f;
}
function arenaNetGuestDress(f){
    const M=arenaNetMatch,arch=ARCHETYPES.find(a=>a.key===f.archetypeKey)||ARCHETYPES[0];
    f.platform=PLATFORMS[f.platformKey]||PLATFORMS.tiktok;f.isStreamer=f.id===M.you;
    f.color=f.isStreamer?'#ffbe0b':arch.color;f.headband=f.isStreamer?'#00f3ff':arch.headband;
    if(f.id===M.hostFighter&&M.hostName)f.name='@'+M.hostName.replace(/\s+/g,'_');
}
function arenaNetGuestReceive(msg){
    const M=arenaNetMatch;
    if(msg.t==='i'){arenaNetGuestBegin(msg);return;}
    if(!M||M.role!=='guest')return;
    if(msg.t==='s')arenaNetGuestSnapshot(msg);
    else if(msg.t==='v')arenaNetGuestVictory(msg);
    else if(msg.t==='x')arenaNetGuestEnd('hostEnded');
}
function arenaNetGuestBegin(msg){
    if(arenaNetMatch?.role==='host')return;
    const first=arenaNetMatch?.role!=='guest';
    arenaNetMatch={role:'guest',id:String(msg.id||''),you:typeof msg.you==='string'?msg.you:null,hostFighter:typeof msg.h==='string'?msg.h:null,
        hostName:arenaRoomCleanName(msg.hn),state:{fields:[],byId:new Map(),order:[]},lastKeys:'',inputTimer:null,
        chat:first?autoChatEnabled:(arenaNetMatch.chat),lastState:'',lastMode:''};
    autoChatEnabled=false;arenaFixed.play='';arenaNetWatchLabel(true);
    fighters=[];particles=[];floatingTexts=[];activeEffects=[];arenaFx.length=0;arenaDuelSparks.length=0;confetti=[];
    if(isSettingsOpen)toggleSettingsModal(false);
    if(typeof arenaGameShowTitle==='function'){arenaGameMatchStarted=true;arenaGameShowTitle(false);arenaGameShowPause(false);arenaGameShowOptions(false);arenaGameShowResult(null);}
    arenaRoomShow(false);arenaPortablePreviousPause=false;arenaPortableClose();isGamePaused=false;
    if(!streamerManualControl)toggleStreamerManualControl();
    if(typeof initAudio==='function')initAudio();
    gameState='COMBAT';
    arenaPortableSetMode(ARENA_MOBILE_MODES.PLAYER,{remember:false});refreshArenaPortableFloatingUI();
    updatePhaseUI();updateTouchControlsVisibility();
}
// Whoever watches a room cannot ask for a rematch: the host starts the next fight.
function arenaNetWatchLabel(guest){
    const b=document.getElementById('arenaGameSpectating');if(b){const text=arenaMobileText('ESPECTANDO · ▶ REVANCHA');b.textContent=guest?text.split(' · ')[0]:text;b.disabled=guest;}
}
function arenaNetGuestSnapshot(msg){
    const M=arenaNetMatch,touched=arenaNetApplyRows(M.state,msg,arenaNetGuestCreate);
    M.lastSnap=performance.now();if(M.waiting){M.waiting=false;arenaNetGuestWaiting(false);}
    if(msg.o)fighters=M.state.order.map(id=>M.state.byId.get(id));
    for(const f of touched)arenaNetGuestDress(f);
    let phase=false;
    for(const [name,v] of Array.isArray(msg.g)?msg.g:[]){
        const entry=ARENA_NET_GLOBALS[name];if(!entry)continue;
        const value=arenaNetDecodeValue(v,M.state.byId);
        if(name==='gameState'&&value==='VICTORY')continue;
        if(name==='gameState'||name==='activeMode')phase=true;
        entry[1](value);
        if(name==='matchTimeSeconds'&&typeof updateCombatTimerDisplay==='function')updateCombatTimerDisplay();
    }
    if(phase){updatePhaseUI();updateTouchControlsVisibility();}
    for(const e of Array.isArray(msg.e)?msg.e:[])arenaNetReplay(e);
    if(touched.some(f=>f.id===M.you))updateTouchControlsVisibility();
}
function arenaNetReplay(e){
    if(!Array.isArray(e))return;
    const M=arenaNetMatch,obj=v=>typeof v==='string'?arenaNetDecodeValue({j:v},M.state.byId):undefined;
    try{
        if(e[0]==='p')spawnParticle(e[1],e[2],e[3],e[4],e[5],e[6]);
        else if(e[0]==='t')spawnFloatingText(e[1],e[2],e[3],e[4],e[5],e[6]??null);
        else if(e[0]==='a'){const fx=obj(e[1]);if(fx)addActiveEffect(fx);}
        else if(e[0]==='s'){if(e[1]!=='victory')playSound(e[1],obj(e[2]));}
        else if(e[0]==='b')showDualBanner(e[1],e[2],e[3]);
        else if(e[0]==='k')arenaDuelSparks.push({x:e[1],y:e[2],t:0,big:!!e[3]});
    }catch(_){}
}
function arenaNetGuestVictory(msg){
    const M=arenaNetMatch,byId=M.state.byId,winner=typeof msg.w==='string'?byId.get(msg.w)||null:null;
    const order=(Array.isArray(msg.o)?msg.o:[]).map(id=>byId.get(id)).filter(Boolean).map(f=>ArenaCore.snapshot(f));
    const pick=f=>f?order.find(o=>o.id===f.id)||ArenaCore.snapshot(f):null,w=pick(winner);
    const result=Object.freeze({reason:String(msg.reason||'survival'),winner:w,podium:Object.freeze(order.slice(0,3)),standings:Object.freeze(order),draw:!w,scorePerKO:250});
    try{triggerVictoryScreen(w,result);}catch(_){gameState='VICTORY';updatePhaseUI();if(typeof arenaGameOnResult==='function')arenaGameOnResult(result);}
    arenaNetDecorate();
}
// The friend's game between snapshots: things keep moving and fading, the camera follows.
function arenaNetGuestStep(){
    const dt=gamePace*slowMoFactor,M=arenaNetMatch,quiet=M.lastSnap?performance.now()-M.lastSnap:0;
    // v1.06: if the host's game stops sending, fighters stay put instead of sliding away, and a note says why.
    if(gameState==='COMBAT'&&quiet>ARENA_NET_BG.waitMs&&!M.waiting){M.waiting=true;arenaNetGuestWaiting(true);}
    if(gameState==='COMBAT'&&!koSequenceActive&&quiet<ARENA_NET_BG.guessMs)for(const f of fighters){
        if(f.eliminated||f.hitlag>0||f.ledgeHang)continue;
        if(Number.isFinite(f.vx))f.x+=f.vx*dt*.85;if(Number.isFinite(f.vy)&&!f.onGround)f.y+=f.vy*dt*.85;
    }
    if(screenShake>0)screenShake*=.88;if(skyFlashTimer>0)skyFlashTimer--;
    if(gameState==='VICTORY')for(const c of confetti){c.y+=c.vy;c.x+=c.vx+Math.sin(c.y*.03)*.5;c.angle+=c.spin;if(c.y>WORLD_H+120){c.y=-40;c.x=Math.random()*WORLD_W;}}
    let live=0;for(const sp of arenaDuelSparks)if(++sp.t<11)arenaDuelSparks[live++]=sp;arenaDuelSparks.length=live;
    updateSmartCamera9x16();
    live=0;for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.gravity||.1)*dt;p.life-=dt;if(p.life>0)particles[live++]=p;}particles.length=live;
    live=0;for(const ft of floatingTexts){ft.y-=.85*dt;ft.life-=dt;if(ft.life>0)floatingTexts[live++]=ft;}floatingTexts.length=live;
    if(typeof ArenaFx!=='undefined')ArenaFx.step(arenaFx);
    live=0;for(const fx of activeEffects){fx.timer-=fx.type==='ultraKO'?1:dt;if(fx.timer>0)activeEffects[live++]=fx;}activeEffects.length=live;
    arenaNetGuestPoll();
}
function arenaNetGuestEnd(reason){
    const M=arenaNetMatch;if(M?.role!=='guest')return;
    clearTimeout(M.inputTimer);autoChatEnabled=M.chat;arenaNetMatch=null;arenaNetGuestWaiting(false);arenaNetWatchLabel(false);
    if(reason!=='left'){const peer=arenaNetPeers.get(arenaNetHostKey);if(peer)arenaNetSend(peer,{t:'bye'});}
    fighters=[];particles=[];floatingTexts=[];activeEffects=[];arenaFx.length=0;arenaDuelSparks.length=0;
    gameState='LOBBY';koSequenceActive=false;slowMoFactor=1;
    if(typeof arenaGameShowTitle==='function'){arenaGameShowResult(null);arenaGameShowPause(false);arenaGameMatchStarted=false;arenaGameShowTitle(true);}
    updatePhaseUI();updateTouchControlsVisibility();
    if(arenaRoom&&reason!=='left'){arenaRoomShow(true);arenaNetNotice(reason==='hostLeft'?'El anfitrión salió de la sala.':'El anfitrión terminó la pelea.');}
}
function arenaNetGuestLeave(){
    const peer=arenaNetPeers.get(arenaNetHostKey);if(peer){arenaNetSend(peer,{t:'bye'});arenaNetFlushRelay();}
    const M=arenaNetMatch;if(M){clearTimeout(M.inputTimer);autoChatEnabled=M.chat;}
    arenaNetMatch=null;arenaNetGuestWaiting(false);arenaNetWatchLabel(false);fighters=[];gameState='LOBBY';updatePhaseUI();
}

// ---------- Host in the background ----------
// <arena-net-background>
// v1.06: when the host minimizes the game or opens another app, the browser stops the drawing loop, and the
// shared fight used to stop with it for everyone. A small clock that runs apart from the page keeps the host's
// fight going (without drawing) until the game is on screen again. Nothing leaves the players' devices.
const ARENA_NET_BG=Object.freeze({tickMs:50,maxSteps:60,waitMs:3000,guessMs:500});
let arenaNetBg=null;
function arenaNetBgClock(onTick){
    let url='';
    try{
        url=URL.createObjectURL(new Blob(['let t=null;onmessage=e=>{clearInterval(t);t=e.data>0?setInterval(()=>postMessage(0),e.data):null;};'],{type:'text/javascript'}));
        const worker=new Worker(url);
        worker.onmessage=onTick;worker.postMessage(ARENA_NET_BG.tickMs);
        return ()=>{worker.terminate();URL.revokeObjectURL(url);};
    }catch(_){
        if(url)URL.revokeObjectURL(url);
        const timer=setInterval(onTick,ARENA_NET_BG.tickMs);return ()=>clearInterval(timer);
    }
}
function arenaNetBgStep(){
    const B=arenaNetBg;if(!B)return;
    if(arenaNetMatch?.role!=='host'||!document.hidden){arenaNetBgStop();return;}
    const now=performance.now();B.acc+=Math.max(0,Math.min(now-B.last,1000));B.last=now;
    if(isGamePaused){B.acc=0;return;}
    let steps=0;
    while(B.acc>=SIMULATION_STEP_MS&&steps<ARENA_NET_BG.maxSteps){updatePhysicsAndAI();B.acc-=SIMULATION_STEP_MS;steps++;}
    if(steps>=ARENA_NET_BG.maxSteps)B.acc=0;
    B.steps+=steps;
}
function arenaNetBgStart(){
    if(arenaNetBg||arenaNetMatch?.role!=='host'||!document.hidden)return;
    // While the host is away, the computer fights for the host, as it does for a friend who leaves.
    const handed=!!streamerManualControl;if(handed)toggleStreamerManualControl();
    arenaNetBg={last:performance.now(),acc:0,steps:0,stop:null,handed};
    arenaNetBg.stop=arenaNetBgClock(arenaNetBgStep);
}
function arenaNetBgStop(){
    const B=arenaNetBg;arenaNetBg=null;if(!B)return;
    B.stop?.();if(B.handed&&!streamerManualControl)toggleStreamerManualControl();
}
function arenaNetOnVisibility(){if(document.hidden)arenaNetBgStart();else arenaNetBgStop();}
// </arena-net-background>
// A friend sees this only when the host's device stops the game completely (some phones do in the background).
function arenaNetGuestWaiting(show){
    let note=document.getElementById('arenaNetWaitHost');
    if(!show){if(note)note.hidden=true;return;}
    if(!note){note=document.createElement('div');note.id='arenaNetWaitHost';note.setAttribute('role','status');document.body.appendChild(note);}
    note.textContent=arenaMobileText('⏳ Esperando al anfitrión… La pelea sigue cuando vuelva.');note.hidden=false;
}

// ---------- Wiring ----------
function arenaNetInstall(){
    // A friend's buttons go to the host instead of moving a local copy.
    for(const [name,kind] of Object.entries(ARENA_NET_ACTIONS)){
        const original=window[name];if(typeof original!=='function')continue;
        ARENA_NET_ORIGINAL[name]=original;
        window[name]=function(...args){
            if(arenaNetMatch?.role!=='guest')return original.apply(this,args);
            const own=arenaNetOwn();
            if(kind==='f'){if(!own||args[0]!==own)return false;args=args.slice(1);}
            if(name==='arenaJumpHoldPress'||name==='arenaJumpHoldRelease')original.apply(this,args);
            if(name==='arenaProtaAttackPress')arenaProtaChargeHeld=true;
            if(name==='arenaProtaAttackRelease')arenaProtaChargeHeld=false;
            if(name==='triggerProtagonistDefense')arenaProtaGuardHeld=!!(args[0]??true);
            if(!own||own.eliminated)return false;
            arenaNetGuestSendInput({t:'a',a:name,args:arenaNetCleanArgs(args),fc:own.facing});
            return true;
        };
    }
    // The host notes what happens so friends see the same sparks, texts and sounds.
    for(const name of ARENA_NET_EVENTS){
        const original=window[name];if(typeof original!=='function')continue;
        ARENA_NET_ORIGINAL[name]=original;
        window[name]=function(...args){
            if(arenaNetMatch?.role==='host'&&arenaNetPeers.size){const e=arenaNetEncodeEvent(name,args);if(e)arenaNetRecord(e);}
            return original.apply(this,args);
        };
    }
    const sparkPush=arenaDuelSparks.push;
    arenaDuelSparks.push=function(...items){
        if(arenaNetMatch?.role==='host')for(const sp of items)arenaNetRecord(['k',arenaNetRound(sp.x,10),arenaNetRound(sp.y,10),0,sp.big?1:0]);
        return sparkPush.apply(this,items);
    };
    const simulate=updatePhysicsAndAI;
    updatePhysicsAndAI=function(){
        if(arenaNetMatch?.role==='guest'){arenaNetGuestStep();return;}
        simulate();
        if(arenaNetMatch?.role==='host')arenaNetHostTick();
    };
    const victory=triggerVictoryScreen;
    triggerVictoryScreen=function(winner,result){
        const out=victory.apply(this,arguments);
        if(arenaNetMatch?.role==='host'){
            const r=arenaRoundResult,frame=arenaNetHostFrame();
            for(const peer of arenaNetPeers.values())if(arenaNetLinked(peer)){arenaNetSendSnapshot(peer,frame);arenaNetSend(peer,{t:'v',w:r?.winner?.id||null,o:(r?.standings||[]).map(f=>f.id),reason:r?.reason||'survival'});}
            arenaNetFlushRelay();arenaNetDecorate();
        }
        return out;
    };
    // Otra vez after a shared fight starts another shared fight with whoever is still connected.
    const start=arenaPortableStart;
    arenaPortableStart=function(options){
        if(arenaNetMatch?.role==='guest')return false;
        if(arenaNetMatch?.role==='host'&&arenaRoom&&arenaNetIAmHost()&&arenaNetFriendsReady().length)return arenaNetHostStart();
        if(arenaNetMatch?.role==='host')arenaNetHostEnd();
        return start.apply(this,arguments);
    };
    const showResult=arenaGameShowResult;
    arenaGameShowResult=function(result){const out=showResult.apply(this,arguments);arenaNetDecorate();return out;};
    const showPause=arenaGameShowPause;
    arenaGameShowPause=function(show){const out=showPause.apply(this,arguments);arenaNetDecorate();return out;};
    // Leaving the fight from the menus (the game builds them when the page has loaded).
    const hookMenus=()=>{for(const id of ['arenaGameResultExit','arenaGameExit','arenaGameResultChange','arenaGameChange'])document.getElementById(id)?.addEventListener('click',()=>{
        if(arenaNetMatch?.role==='guest')arenaNetGuestLeave();
        else if(arenaNetMatch?.role==='host'&&/Exit$/.test(id))arenaNetHostEnd();
    },true);};
    if(document.readyState==='complete')hookMenus();else window.addEventListener('load',hookMenus,{once:true});
    const render=arenaRoomRender;
    arenaRoomRender=function(){const out=render.apply(this,arguments);arenaNetRender();return out;};
    document.addEventListener('visibilitychange',arenaNetOnVisibility);
    window.addEventListener('pagehide',()=>{if(arenaNetMatch?.role==='host')arenaNetHostEnd();else if(arenaNetMatch?.role==='guest')arenaNetGuestLeave();});
    window.ArenaNet=Object.freeze({state:()=>({role:arenaNetMatch?.role||'',host:arenaNetIAmHost(),size:arenaNetSize,
        peers:[...arenaNetPeers.values()].map(p=>({key:p.key,state:p.state})),you:arenaNetMatch?.you||null,background:!!arenaNetBg,backgroundSteps:arenaNetBg?.steps||0}),start:arenaNetHostStart,setSize:arenaNetSetSize});
}
function arenaNetSetSize(size){
    size=Number(size);if(!ARENA_NET.sizes.includes(size))return arenaNetSize;
    arenaNetSize=size;try{localStorage.setItem('arenaLive.netSize',String(size));}catch(_){}
    arenaNetRender();return size;
}
function arenaNetSetBots(on){
    arenaNetBots=!!on;try{localStorage.setItem('arenaLive.netBots',on?'1':'0');}catch(_){}
    return arenaNetBots;
}
// Friends can't start another match or change fighter mid-fight: the host does.
function arenaNetDecorate(){
    const guest=arenaNetMatch?.role==='guest';
    for(const id of ['arenaGameResultRematch','arenaGameResultChange','arenaGameRematch','arenaGameChange']){const b=document.getElementById(id);if(b)b.hidden=guest;}
    const sheet=document.querySelector('#arenaGameResult .arena-game-sheet');if(!sheet)return;
    let note=document.getElementById('arenaNetResultNote');
    if(!note){note=document.createElement('p');note.id='arenaNetResultNote';note.className='arena-game-note';sheet.insertBefore(note,document.getElementById('arenaGameResultExit')||null);}
    note.hidden=!guest;note.textContent=arenaMobileText('El anfitrión empieza la próxima pelea.');
}
function arenaNetNotice(text){const out=document.getElementById('arenaRoomStatus');if(out)out.textContent=arenaMobileText(text);}
const ARENA_NET_LINK_TEXT={connecting:'⏳ Conectando…',direct:'✔ Conectado',relay:'↪ Conectado por la sala',lost:'✖ Sin conexión',closed:'✖ Sin conexión'};
function arenaNetRender(){
    const panel=document.getElementById('arenaNetPanel');if(!panel||!arenaRoom)return;
    const me=arenaNetSelf(),host=arenaNetIAmHost(),t=arenaMobileText;
    // Link state next to each player in the list.
    const rows=document.querySelectorAll('#arenaRoomPlayers > li');
    arenaRoomList.forEach((m,i)=>{
        const li=rows[i];if(!li)return;
        let tag=li.querySelector('.arena-net-link');
        const peer=host?arenaNetPeers.get(m.key):m.host?arenaNetPeers.get(m.key):null;
        const show=host?m.key!==me:m.host;
        if(!show){tag?.remove();return;}
        if(!tag){tag=document.createElement('small');tag.className='arena-net-link';li.querySelector('span')?.append(tag);}
        tag.textContent=t(ARENA_NET_LINK_TEXT[peer?.state||'connecting']);
    });
    const ready=arenaNetFriendsReady().length,alone=arenaRoomList.length<=1,playing=!!arenaNetMatch&&gameState!=='LOBBY',crowded=arenaRoomList.length>arenaPortablePlayRoom();
    // The panel is made once per role and language, so the button in use keeps the focus while people come and go.
    const made=(host?'host':'guest')+currentLanguage;
    if(panel.dataset.made!==made){
        panel.dataset.made=made;
        panel.innerHTML='<h3 class="arena-room-heading">'+t('Modo y reglas')+'</h3><div class="arena-room-rules"></div><p id="arenaNetCrowd" class="arena-game-note"></p>'
            +(host?'<button type="button" id="arenaNetStart" class="arena-game-btn is-go"></button><p id="arenaNetWait" class="arena-game-note"></p>':'<p id="arenaNetWait" class="arena-game-note"></p>');
        if(host)panel.querySelector('#arenaNetStart').onclick=()=>arenaNetHostStart();
    }
    const rules=panel.querySelector('.arena-room-rules'),wait=panel.querySelector('#arenaNetWait'),crowd=panel.querySelector('#arenaNetCrowd');
    if(host){
        arenaRulesMount(rules);
        const go=panel.querySelector('#arenaNetStart');go.textContent=t(playing?'▶ Empezar otra pelea':'▶ Empezar pelea');go.disabled=!ready;
        wait.textContent=alone?'':ready?'':t('Esperando que tus amigos se conecten…');
        crowd.textContent=crowded?t('Los que no caben miran esta pelea y entran en la próxima.'):'';
    }else{
        arenaRulesShow(rules,arenaRoomList.find(m=>m.host)?.rules);
        crowd.textContent=t('El anfitrión elige el modo y las reglas.');
        wait.textContent=t(arenaNetLinked(arenaNetPeers.get(arenaNetHostKey))?'Listo. Cuando el anfitrión empiece, la pelea se abre sola.':'Conectando con el anfitrión…');
    }
}
function arenaNetStyles(){
    const style=document.createElement('style');style.id='arena-net-style';
    style.textContent='#arenaNetPanel{display:grid;gap:8px;margin:6px 0}#arenaNetPanel p:empty{display:none}'
        +'#arenaNetStart:disabled{opacity:.5;cursor:not-allowed}'
        +'.arena-net-link{display:block;font:11px/1.2 Inter,system-ui,sans-serif;color:#9fd8c8}'
        +'#arenaNetWaitHost{position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:2147483000;max-width:86vw;padding:8px 14px;border-radius:10px;background:rgba(13,11,18,.88);color:#f3e6c4;font:600 14px/1.3 Inter,system-ui,sans-serif;text-align:center;pointer-events:none}#arenaNetWaitHost[hidden]{display:none}';
    document.head.appendChild(style);
}
if(typeof document!=='undefined'&&typeof updatePhysicsAndAI==='function'){arenaNetStyles();arenaNetInstall();}
