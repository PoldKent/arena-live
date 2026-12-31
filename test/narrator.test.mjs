// v1.14 · The narrator: who is read first, how names sound, and that the voice is free.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {arenaLink} from './arena-link.mjs';

const source=await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8');
const settings=await readFile(new URL('../engine/arena-settings.js',import.meta.url),'utf8');
const start=source.indexOf("        const ARENA_NARRATOR_KEY="),end=source.indexOf('        function refreshArenaNarratorSettings(){');
assert.ok(start>0&&end>start,'narrator block is missing');
const LANGUAGES=['es','en','fr','de','zh','ja','pt','it'];
function narrator({stored={}}={}){
    const store=new Map(Object.entries(stored)),profiles=new Map();
    const ctx=vm.createContext({arenaLink,console,Promise,AbortController,URL,setInterval,clearInterval,clearTimeout,setTimeout:()=>1,
        localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},navigator:{},
        document:{hidden:false,documentElement:{dataset:{}},getElementById:()=>null,querySelectorAll:()=>[]},
        currentLanguage:'es',gameState:'COMBAT',activeMode:'iso',soundEnabled:true,isGamePaused:false,arenaRuntime:{masterVolume:70},arenaSpeechStop:null,setArenaSpeechFx(...fx){ctx.fx=fx;},refreshArenaNarratorSettings(){},arenaPlayGameActive:()=>false,
        fighters:[],viewerProfiles:profiles,arenaActivity:new Map(),arenaSession:{players:new Map()},arenaSessionRanking:()=>[],arenaStreakIsLive:row=>!!row,
        viewerIdentityKey:(n,p='tiktok')=>p+':'+String(n).toLowerCase(),isBuiltInSpectatorBot:n=>/^@bot/i.test(n),arenaFighterIsBot:f=>/^@bot/i.test(f.name),
        arenaRankIndex:m=>[2,5,10,20].filter(x=>(m||0)>=x).length,arenaRankName:i=>['Novato','Bronce','Plata','Oro','Leyenda'][i],arenaVisualRandom:()=>0,protagonistShortLabel:()=>'Prota',
        canonicalizeChatCommandText:t=>String(t).trim().toLowerCase(),CLASS_SELECTION_COMMANDS:{g:'kame'},arenaFighterFromChat:t=>/^kenji$/i.test(t)?{classKey:'bushido',skin:0,look:0}:null,isArenaPowerRequest:t=>t==='p',arenaHasAudience:()=>true,arenaBossOutcome:()=>null,arenaRoundResult:null});
    vm.runInContext(source.slice(start,end)+';globalThis.api={arenaRemarked,arenaNamedTurn,ARENA_FALL_ALONE,ARENA_TALK_JOIN,ARENA_LOOK_SAID,arenaCalmNames,arenaToldParts,arenaCutPieces,arenaSayNew,arenaCastPack,arenaPackKnows,arenaNarrator,arenaNarratorSettings,ARENA_NARRATOR_LINES,ARENA_NARRATOR_COPY,arenaNarratorTurn,arenaHostWinner,arenaLive,arenaLiveMood,arenaLiveReady,arenaPack,arenaPackSource,arenaDeal,arenaNarratorName,ARENA_PACK_LINES,ARENA_PACK_MOMENTS,arenaPackMoment,arenaNarrateJoin,arenaNarrateKO,arenaNarrateArrival,arenaNarratorPick,arenaNarratorLine,arenaNarratorTag,ARENA_NAME_TAGS,arenaNarratorSay,arenaTrimSpeech,arenaHostDuel,arenaHostMode,ARENA_DUEL_SAID,setArenaNarratorOption,arenaNarratorActive,ARENA_HOST_LINES,ARENA_FIGHT,arenaFight,arenaFightStart,arenaFightSecond,arenaNarrateClosed,arenaPackClip,arenaHostReadable,arenaHostChat,arenaHostLine};',ctx);
    return {...ctx.api,ctx,store,profiles,named(){ctx.api.arenaFight.namedAt=0;ctx.api.arenaNarrator.spokeAt=ctx.api.arenaNarrator.quietAt=0;},say(){const g=ctx.api.arenaNarratorPick();return g&&ctx.api.arenaNarratorLine(g);}};
}
const f=name=>({name,platformKey:'tiktok'});

test('new viewers are welcomed first, then the most active, and bots last',()=>{
    const n=narrator();n.profiles.set('tiktok:@reina',{minutes:25});n.profiles.set('tiktok:@luis',{minutes:1});
    n.arenaNarrateJoin(f('@BotUno'));n.arenaNarrateJoin(f('@luis'));n.arenaNarrateJoin(f('@reina'));n.arenaNarrateJoin(f('@nueva'));
    assert.match(n.say(),/nueva/i);assert.match(n.say(),/Reina.*Leyenda/i);assert.match(n.say(),/luis/i);assert.ok(n.ARENA_PACK_LINES.es.join.includes(n.say()),'a bot that comes into the fight is not named');assert.equal(n.say(),null);
});
test('a busy moment is read together, and every new viewer is still named',()=>{
    const n=narrator();for(const name of ['ana','beto','caro','dani','eva'])n.arenaNarrateJoin(f('@'+name));
    const first=n.say(),second=n.say();for(const name of ['ana','beto','caro'])assert.match(first,new RegExp(name,'i'));for(const name of ['dani','eva'])assert.match(second,new RegExp(name,'i'));
    n.arenaFight.namedAt=Date.now();for(const name of ['uno','dos','tres','cuatro','cinco']){n.arenaNarrator.met.add('tiktok:@'+name);n.arenaNarrateKO(f('@'+name),f('@ana'));}
    assert.equal(n.say(),null,'names wait for their turn');n.named();
    assert.match(n.say(),/uno, dos, tres y 2 más/i);assert.equal(n.say(),null);
});
test('greeting, joining and falling follow each other without repeating the welcome',()=>{
    const n=narrator();assert.equal(n.arenaNarrateArrival('@ana'),true);assert.equal(n.arenaNarrateArrival('@ana'),false);
    n.arenaNarrateJoin(f('@ana'));assert.equal(n.arenaNarrator.queue.length,1,'joining replaces the greeting still waiting');
    assert.match(n.say(),/Bienvenid|nueva|aplauso/);n.arenaNarrateJoin(f('@ana'),true);assert.match(n.say(),/vuelve|regresa/);
    n.named();n.arenaNarrateKO(f('@ana'),f('@luis'));assert.match(n.say(),/luis.*ana|ana.*luis/i);assert.equal(n.arenaNarrateArrival('@ana'),false);
});
test('old news is dropped and the queue stays bounded',()=>{
    const n=narrator();n.arenaNarrateKO(f('@ana'),null);assert.equal(n.arenaNarratorPick(Date.now()+20000),null);
    for(let i=0;i<300;i++)n.arenaNarrateJoin(f('@v'+String.fromCharCode(97+i%26)+i));assert.ok(n.arenaNarrator.queue.length<=60);
});
test('it speaks in the LIVE, in spectator mode and in your own fights when the phone allows it, never when muted',()=>{
    const n=narrator();assert.equal(n.arenaNarratorActive(),true);const root=n.ctx.document.documentElement.dataset;
    root.mobileMode='director';assert.equal(n.arenaNarratorActive(),true);root.mobileMode='player';assert.equal(n.arenaNarratorActive(),false);
    n.ctx.arenaGameNarrates=()=>true;assert.equal(n.arenaNarratorActive(),true);n.arenaNarratorSettings.on=false;assert.equal(n.arenaNarratorActive(),true,'the switch of the LIVE is another one');n.arenaNarratorSettings.on=true;
    n.ctx.arenaGameNarrates=()=>false;assert.equal(n.arenaNarratorActive(),false);delete n.ctx.arenaGameNarrates;delete root.mobileMode;
    n.ctx.soundEnabled=false;assert.equal(n.arenaNarratorActive(),false);assert.equal(n.arenaNarrateJoin(f('@ana')),false);
});
test('handles sound like names and insults are never read',()=>{
    const {arenaNarratorName:name}=narrator();
    assert.equal(name('@Juan_Perez99'),'Juan Perez');assert.equal(name('@GokuLatam99'),'Goku Latam');assert.equal(name('@ana.sofia'),'ana sofia');assert.equal(name('@x1'),'x1');
    for(const bad of ['@puto_amo','@m1erda','@H1tler','@fuck_u'])assert.equal(name(bad),'',bad);
    for(const good of ['@computadora','@Penelope','@Violeta','@Dickens'])assert.notEqual(name(good),'',good);
});
test('eight languages carry every line and every setting',()=>{
    const {ARENA_NARRATOR_LINES:lines,ARENA_NARRATOR_COPY:copy}=narrator();
    for(const lang of LANGUAGES){
        assert.deepEqual(Object.keys(lines[lang]),Object.keys(lines.es),lang);assert.deepEqual(Object.keys(copy[lang]).sort(),Object.keys(copy.es).sort(),lang);
        for(const [key,pool] of Object.entries(lines[lang]))if(Array.isArray(pool))for(const line of pool){assert.match(line,/\{n\}/,lang+' '+key);assert.equal(/\{w\}/.test(line),key==='ko',line);assert.equal(/\{k\}/.test(line),key==='rank',line);}
    }
});
test('the arena echo and the megaphone start on, are remembered one by one and reach the sound at once',()=>{
    const n=narrator();assert.deepEqual([...n.ctx.fx],[true,true]);
    n.setArenaNarratorOption('mega',false);assert.deepEqual([...n.ctx.fx],[true,false]);
    const saved=n.store.get('arenaLiveNarratorV1'),again=narrator({stored:{arenaLiveNarratorV1:saved}});assert.deepEqual([...again.ctx.fx],[true,false]);
    again.setArenaNarratorOption('echo',false);again.setArenaNarratorOption('mega',true);assert.deepEqual([...again.ctx.fx],[false,true]);
    // Whoever already had settings of an older version hears both.
    assert.deepEqual([...narrator({stored:{arenaLiveNarratorV1:'{"on":true,"own":1,"volume":40}'}}).ctx.fx],[true,true]);
});
test('the narrator uses no paid service: saved settings of the old one fall back and its key is erased',()=>{
    assert.doesNotMatch(source,/fish\.audio|api\.fish|Bearer /i);
    const n=narrator({stored:{arenaLiveNarratorV1:'{"volume":999,"engine":"fish","voice":"x","rest":"otro","on":false}',arenaLiveNarratorKeyV1:'secreta'}}),v=n.arenaNarratorSettings;
    assert.deepEqual([v.volume,v.engine,v.rest,v.on,'voice' in v],[100,'pack','device',false,false]);assert.equal(n.store.has('arenaLiveNarratorKeyV1'),false);
});
test('the saved phrases cover every moment in eight languages and recordings find theirs by name',()=>{
    const {ARENA_PACK_LINES:lines,ARENA_PACK_MOMENTS:moments,arenaPackMoment:of}=narrator();
    for(const lang of LANGUAGES){assert.deepEqual(Object.keys(lines[lang]).sort(),[...moments].sort(),lang);for(const pool of Object.values(lines[lang]))for(const line of pool)assert.ok(line.length>1&&line.length<=120&&!/[{}]/.test(line),line);}
    const names={'tres.wav':'three','Dos.mp3':'two','UNO.m4a':'one','¡A pelear!.wav':'go','Prepárense.wav':'soon','bienvenido 2.wav':'fresh','entra.ogg':'join','vuelve.wav':'back','cae 3.wav':'ko','K.O..wav':'ko','duelo final.wav':'duel','Campeón 2.mp3':'win','champion.wav':'win','empate.wav':'draw','comentario 4.wav':'talk','foto.wav':'','audio 7.wav':''};
    for(const [file,moment] of Object.entries(names))assert.equal(of(file),moment,file);
});
test('Don Ulo reads clean sentences from the chat between fights, and nothing else',()=>{
    const n=narrator();n.ctx.gameState='LOBBY';
    for(const good of ['hola desde Santa Cruz','¿cómo hago para entrar?','la computadora se me trabó','qué ridículo ese golpe'])assert.ok(n.arenaHostReadable(good),good);
    for(const bad of ['p u t a','eres un h1jueputa','mira www.algo.com','https://x.y','llama al 591 7123 4567','qué culo','@otro hola','jj','!jugar'])assert.equal(n.arenaHostReadable(bad),'',bad);
    assert.equal(n.arenaHostReadable('[shouting] hola gente'),'shouting hola gente','brackets never reach the voice as cues');assert.ok(n.arenaHostReadable('palabra '.repeat(40)).length<=90);
    assert.equal(n.arenaHostChat('@ana','tiktok','g'),false);assert.equal(n.arenaHostChat('@ana','tiktok','vamos equipo rojo'),true);assert.match(n.say(),/ana.*vamos equipo rojo/i);
    assert.equal(n.arenaHostChat('@ana','tiktok','otra vez yo'),false,'one message per person every half minute');assert.equal(n.arenaHostChat('@BotUno','tiktok','hola a todos',true),false,'bots stay quiet with real viewers');
    n.ctx.gameState='COMBAT';assert.equal(n.arenaHostChat('@BotUno','tiktok','hola a todos',true),false);
    assert.equal(n.arenaHostChat('@luis','tiktok','hola a todos'),true);assert.equal(n.say(),null,'nothing is read during the fight');
    n.ctx.gameState='VICTORY';assert.match(n.say(),/luis.*hola a todos/i,'it is read when the fight ends');
});
test('PolKent: whoever comments for the first time is welcomed and read, and a full lobby never leaves the chat unread',()=>{
    const n=narrator();n.ctx.gameState='LOBBY';const enter=(name,text)=>{n.arenaHostChat('@'+name,'tiktok',text);n.arenaNarrateJoin(f('@'+name));};
    // Without the live voice: the recorded welcome first and the comment right after it.
    enter('ana','hola desde Bolivia');let g=n.arenaNarratorPick();assert.equal(g.kind,'fresh');assert.equal(g.message,undefined);g=n.arenaNarratorPick();assert.deepEqual([g.kind,g.message],['chat','hola desde Bolivia']);
    // With it, both in one breath.
    n.ctx.ARENA_BUILTIN_VOICE={voice:'Pablo',clips:[]};n.arenaLive.state={ready:true,running:true,own:'',voice:'Pablo'};assert.equal(n.arenaLiveReady(),true);n.arenaNarrator.lastChat=false;
    for(const [name,text] of [['beto','vamos equipo rojo'],['caro','¿quién va ganando?'],['dani','qué buen juego']])enter(name,text);
    g=n.arenaNarratorPick();assert.deepEqual([g.kind,g.names[0],g.message],['fresh','beto','vamos equipo rojo']);assert.match(n.arenaNarratorTag(g),/beto.*vamos equipo rojo/);
    assert.equal(n.arenaHostChat('@beto','tiktok','otra vez yo'),false,'already read');
    g=n.arenaNarratorPick();assert.deepEqual([g.kind,[...g.names].join()],['fresh','caro,dani']);
    const read=[n.arenaNarratorPick(),n.arenaNarratorPick()].map(g=>g?.message);assert.deepEqual(read,['¿quién va ganando?','qué buen juego']);assert.equal(n.arenaNarratorPick(),null);
    // What waits during a long fight stays short: the last eight, the newest of each person.
    n.ctx.gameState='COMBAT';for(let i=0;i<20;i++)n.arenaHostChat('@v'+i,'tiktok','mensaje número '+i);n.arenaHostChat('@v19','tiktok','el último de todos');
    const kept=n.arenaNarrator.queue.filter(e=>e.kind==='chat');assert.equal(kept.length,8);assert.equal(kept.at(-1).message,'el último de todos');
});
test('the host has every moment in eight languages',()=>{
    const {ARENA_HOST_LINES:lines}=narrator();
    for(const lang of LANGUAGES){assert.deepEqual(Object.keys(lines[lang]),Object.keys(lines.es),lang);assert.equal(lines[lang].count.length,3,lang);
        const uses={duel:['a','b'],win:['n'],winK:['n','k'],champ:['n'],vote:['a','b'],chat:['n','m'],ask:['n','m']};
        for(const [kind,pool] of Object.entries(lines[lang]))for(const line of pool)assert.deepEqual([...new Set([...line.matchAll(/\{(\w)\}/g)].map(m=>m[1]))].sort(),[...(uses[kind]||[])].sort(),lang+' '+kind);}
});
test('Don Ulo never cuts himself off: he finishes, and only the duel and the champion wait their turn',async()=>{
    const n=narrator(),said=[];let end;n.ctx.arenaSpeechStop=()=>said.push('CUT');
    vm.runInContext('arenaNarratorSay=(text)=>speakLater(text)',Object.assign(n.ctx,{speakLater:text=>{said.push(text);return new Promise(r=>{end=r;});}}));
    const tick=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
    void n.arenaNarratorTurn('uno','calm','join');await tick();void n.arenaNarratorTurn('dos','calm','talk');void n.arenaNarratorTurn('campeón','win','win');void n.arenaNarratorTurn('tres','three','three');
    assert.deepEqual(said,['uno'],'nothing starts over what he is saying');end();await tick();
    assert.deepEqual(said,['uno','campeón'],'the champion follows; the rest is let go');end();await tick();assert.equal(n.arenaNarrator.speaking,false);
});
test('the countdown never skips a number: one still sounding only delays the next, and waiting for a name holds nothing back',async()=>{
    const n=narrator(),said=[];let end;vm.runInContext('arenaNarratorSay=(text)=>speakLater(text)',Object.assign(n.ctx,{speakLater:text=>{said.push(text);return new Promise(r=>{end=r;});}}));
    const tick=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
    void n.arenaNarratorTurn('tres','three','three');await tick();void n.arenaNarratorTurn('dos','two','two');end();await tick();assert.deepEqual(said,['tres','dos']);
    void n.arenaNarratorTurn('uno','one','one');end();await tick();void n.arenaNarratorTurn('a pelear','go','go');end();await tick();assert.deepEqual(said,['tres','dos','uno','a pelear']);end();await tick();
    void n.arenaNarratorTurn('hola Ana','joy','chat');await tick();n.arenaNarrator.waiting=true;void n.arenaNarratorTurn('tres','three','three');await tick();assert.equal(said.at(-1),'tres');
});
test('he says a recorded dialogue and then the names of the viewers who joined, fell or won; bots are only named by the live voice',()=>{
    const n=narrator(),{ARENA_NAME_TAGS:tags,ARENA_NARRATOR_LINES:names}=n,tag=()=>n.arenaNarratorTag(n.arenaNarratorPick());
    n.arenaNarrateJoin(f('@kaito'));assert.match(tag(),/kaito/);n.arenaNarrateJoin(f('@BotUno'));assert.equal(tag(),'');
    n.arenaNarrator.lastBotAt=0;n.arenaLive.state={ready:true,running:true,own:'',voice:n.arenaPack.voice||'Don Ulo'};if(n.arenaLiveReady()){n.ctx.gameState='LOBBY';n.arenaNarrateJoin(f('@BotUno'));assert.match(tag(),/Bot Uno/);n.ctx.gameState='COMBAT';}n.arenaLive.state=null;
    n.named();n.arenaNarrateKO(f('@BotUno'),f('@ana'));assert.match(tag(),/ana/);n.arenaNarrateKO(f('@ana'),f('@BotUno'));assert.match(tag(),/ana/);n.arenaNarrateKO(f('@ana'),f('@kaito'));assert.match(tag(),/kaito.*ana/);
    for(const name of ['uno','dos','tres','cuatro','cinco'])n.arenaNarrateKO(f('@'+name),null);assert.match(tag(),/uno, dos, tres y 2 más/);
    n.arenaNarrateArrival('@luis');assert.match(tag(),/luis/,'without the live voice, the welcome and then the name');n.arenaLive.state={ready:true,running:true,own:'',voice:n.arenaPack.voice||'Don Ulo'};if(n.arenaLiveReady()){n.arenaNarrateArrival('@eva');assert.equal(tag(),null,'greeting someone who has not joined is said live, whole');}n.arenaLive.state=null;
    for(const [kind,pool] of Object.entries(tags))for(const line of pool)assert.ok(line.length<=60&&/\{[nwa]\}/.test(line),kind+' '+line);assert.ok(names.es);
});
test('the recorded phrase sounds first and the name follows, with the menus in English too',async()=>{
    const played=[],n=narrator();n.arenaNarratorSettings.show=false;Object.assign(n.ctx,{currentLanguage:'en',ARENA_BUILTIN_VOICE:{voice:'Pablo',type:'audio/mpeg',clips:[['fresh','¡Sangre nueva en la arena!','AAAA']]},initAudio(){},atob,countdownsEnabled:true,lobbyCountdown:20,
        audioCtx:{decodeAudioData:async data=>({who:data.byteLength===3?'frase':'nombre',duration:2,sampleRate:100,numberOfChannels:1,length:0,getChannelData:()=>new Float32Array(0)})},
        arenaPlaySpeech:async buffer=>{played.push(buffer.who);return true;},fetch:async(url,o)=>{played.push(JSON.parse(o.body).input);return new Response(new Uint8Array(9));}});
    n.arenaLive.state={ready:true,running:true,own:'',voice:'Pablo'};await n.arenaNarratorTurn('x','joy','fresh','¡Con ustedes, Ana!');assert.deepEqual(played,['¡Con ustedes, Ana!','frase','nombre']);
    played.length=0;await n.arenaNarratorTurn('x','joy','fresh','');assert.deepEqual(played,['frase'],'a bot has no name to say');
    played.length=0;n.ctx.gameState='LOBBY';n.ctx.lobbyCountdown=5;await n.arenaNarratorTurn('x','joy','fresh','¡Con ustedes, Ana!');assert.deepEqual(played,['¡Con ustedes, Ana!','frase'],'a name never runs into the countdown');
});
test('the text on screen is word for word what is heard, moment by moment, whoever says the name',async()=>{
    const heard=[],shown=[],n=narrator(),moments=n.ARENA_PACK_MOMENTS,clips=moments.map((moment,i)=>[moment,moment==='ultra'?n.ARENA_PACK_LINES.es.ultra[0]:moment==='left'?n.ARENA_PACK_LINES.es.left[1]:'frase de '+moment,btoa('x'.repeat(i+1))]);
    Object.assign(n.ctx,{arenaRoundResult:null,ARENA_BUILTIN_VOICE:{voice:'Pablo',type:'audio/mpeg',clips},initAudio(){},atob,note:text=>shown.push(text),
        audioCtx:{decodeAudioData:async data=>({who:data.byteLength,duration:1,sampleRate:100,numberOfChannels:1,length:0,getChannelData:()=>new Float32Array(0)})},
        arenaPlaySpeech:async buffer=>{heard.push(buffer.who===100?live:clips[buffer.who-1][1]);return true;},arenaSpeakDevice:async text=>{heard.push(text);return true;},fetch:async(url,o)=>{live=JSON.parse(o.body).input;return new Response(new Uint8Array(100));}});
    let live='';vm.runInContext('showArenaNarratorFace=text=>note(text)',n.ctx);
    const run=async(moment,tag)=>{heard.length=shown.length=0;await n.arenaNarratorSay(moment==='ultra'?clips.find(c=>c[0]==='ultra')[1]:moment==='left'?clips.find(c=>c[0]==='left')[1]:'texto que nadie dice','joy',moment,tag);assert.deepEqual(shown,heard,moment);return [...heard];};
    for(const ready of [false,true]){n.arenaLive.state=ready?{ready:true,running:true,own:'',voice:'Pablo'}:null;for(const moment of moments){assert.ok((await run(moment,'')).length>=1,moment);if(!['three','two','one','soon','go'].includes(moment))assert.equal((await run(moment,'¡Con ustedes, Ana!')).at(-1),'¡Con ustedes, Ana!',moment+' names the viewer '+(ready?'live':'with the device'));}}
    n.arenaNarrateJoin(f('@luis'));assert.deepEqual(await run('fresh','¡Con ustedes, Ana!'),['¡Con ustedes, Ana!'],'with more people waiting, the name goes straight away');n.arenaNarrator.queue.length=0;
    n.arenaLive.state=null;n.ctx.arenaHasAudience=()=>false;assert.deepEqual(await run('join','¡Con ustedes, Ana!'),['frase de join'],'with nobody watching the device names no one');
    clips.find(c=>c[0]==='ko')[1]='cae 2.wav';n.arenaPack.clips.set('ko|cae 2.wav',{key:'ko|cae 2.wav',moment:'ko',name:'cae 2.wav',data:new ArrayBuffer(3)});shown.length=0;await n.arenaNarratorSay('x','shock','ko','');assert.deepEqual(shown,[''],'the words of an imported file are unknown');
});
test('he announces the change to Smash, back to the arena and to the final duel, always by name',async()=>{
    const n=narrator(),{ARENA_PACK_LINES:lines,ARENA_DUEL_SAID:said}=n,turns=[];vm.runInContext('arenaNarratorTurn=(...a)=>{turns.push(a);}',Object.assign(n.ctx,{turns}));
    for(const line of lines.es.smash)assert.match(line,/modo Smash/i);for(const line of lines.es.iso)assert.match(line,/modo Arena/i);for(const lang of LANGUAGES)assert.match(lines[lang].versus[0],said,lang);for(const line of lines.es.versus)assert.match(line,said);
    n.arenaHostMode('smash');n.arenaHostMode('iso');assert.deepEqual(turns.map(t=>t[2]),['smash','iso']);assert.match(turns[0][0],/Smash/);
    for(const lang of LANGUAGES){n.ctx.currentLanguage=lang;for(let i=0;i<8;i++)n.arenaHostDuel([f('@ana'),f('@luis')]);}for(const [text] of turns.slice(2))assert.match(text,said,text);
});
test('a recorded duel phrase that does not say it is the duel follows one that does, and a change already over is not announced',async()=>{
    const n=narrator(),played=[];n.arenaNarratorSettings.show=false;Object.assign(n.ctx,{activeMode:'1v1',initAudio(){},atob,ARENA_BUILTIN_VOICE:{voice:'Pablo',type:'audio/mpeg',clips:[['versus','¡Duelo final!','AAAA'],['duel','¡Se miran, se miden!','AAAAAAAA']]},
        audioCtx:{decodeAudioData:async data=>({who:data.byteLength,duration:1,sampleRate:100,getChannelData:()=>new Float32Array(0)})},arenaPlaySpeech:async buffer=>{played.push(buffer.who);return true;}});
    await n.arenaNarratorTurn('x','hype','duel','');assert.deepEqual(played,[3,6]);
    n.ctx.ARENA_BUILTIN_VOICE.clips.length=1;const later=[];let end;vm.runInContext('arenaNarratorSay=(text)=>speakLater(text)',Object.assign(n.ctx,{speakLater:text=>{later.push(text);return new Promise(r=>{end=r;});}}));
    void n.arenaNarratorTurn('uno','calm','ko');for(let i=0;i<8;i++)await Promise.resolve();void n.arenaNarratorTurn('smash','hype','smash');end();for(let i=0;i<8;i++)await Promise.resolve();assert.deepEqual(later,['uno'],'it is a duel by now');
});
test('the silence around a recording is left out, never the voice',()=>{
    const n=narrator(),data=new Float32Array(1000);data.fill(.5,400,600);
    n.ctx.audioCtx={createBuffer:(c,length)=>({length,copyToChannel(d){this.data=d;}})};const cut=n.arenaTrimSpeech({length:1000,sampleRate:1000,numberOfChannels:1,getChannelData:()=>data});
    assert.equal(cut.length,310);assert.equal(cut.data.filter(v=>v).length,200);
});
test('exciting moments are told with emotion and quiet ones cheerfully',()=>{
    const {arenaLiveMood:mood}=narrator();
    for(const [text,m,moment] of [['¡Luis derriba a Ana!','shock','ko'],['¡Tenemos campeón!','win','win'],['¡Bienvenido, Ana!','joy','fresh'],['¡Abran paso a Ana, rango Leyenda!','joy','join'],['Ana dice: ¡vamos rojo!','joy','chat'],['¡Duelo final!','hype','duel']])assert.equal(mood(text,m,moment),'emocion',text);
    for(const [text,m,moment] of [['Ana dice: hola a todos','joy','chat'],['¡Ana entra a la arena!','calm','join']])assert.equal(mood(text,m,moment),'normal',text);
});
test('the live voice is never mixed with phrases of another person',()=>{
    const n=narrator();assert.equal(n.arenaLiveReady(),false);n.arenaLive.state={ready:true,running:true,own:''};assert.equal(n.arenaLiveReady(),true);
    n.arenaPack.clips.set('x',{});n.arenaPack.voice='Pablo';assert.equal(n.arenaLiveReady(),false);n.arenaLive.state.own='Pablo';assert.equal(n.arenaLiveReady(),true);
    n.ctx.currentLanguage='en';assert.equal(n.arenaLiveReady(),true,'the menus may be in English: his voice is Spanish');n.arenaLive.state.slow=true;assert.equal(n.arenaLiveReady(),false,'a slow PC keeps names on screen');
});
test('with a narrator added to the game, the live voice speaks only when it is the same person',()=>{
    const n=narrator();n.ctx.ARENA_BUILTIN_VOICE={voice:'Pablo',clips:[]};n.arenaLive.state={ready:true,running:true,own:'',voice:'Don Ulo'};assert.equal(n.arenaLiveReady(),false);
    n.arenaLive.state.voice='Pablo';assert.equal(n.arenaLiveReady(),true);
    n.arenaLive.state.own='Trueno';assert.equal(n.arenaLiveReady(),true,'recordings left by a narrator no longer in use do not silence the names');
});
test('his own voice comes with the game: every phrase in Spanish, playable and light',async()=>{
    const file=await readFile(new URL('../engine/arena-voice.js',import.meta.url),'utf8'),voice=vm.runInNewContext(file+';ARENA_BUILTIN_VOICE');
    assert.ok(file.length<9900000,'keeps the phone file light');const have=new Set(voice.clips.map(([moment,text])=>moment+'|'+text));
    for(const [moment,pool] of Object.entries(pieces))for(const text of pool)assert.ok(have.has(moment+'|'+text),text);
    for(const [,text,data] of voice.clips){const raw=Buffer.from(data,'base64');assert.ok(raw.length>1500&&(raw.toString('latin1',0,3)==='ID3'||raw[0]===0xff),text);}
});
test('PolKent: an ultra K.O. is shouted with the name of its power, one phrase for each of the 28',async()=>{
    const n=narrator(),turns=[],all=await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8');vm.runInContext('arenaNarratorTurn=(...a)=>{turns.push(a);}',Object.assign(n.ctx,{turns}));n.ctx.navigator={userActivation:{hasBeenActive:true}};
    const from=all.indexOf('ARENA_TECHNIQUES = Object.freeze(')+33,table=vm.runInNewContext('('+all.slice(from,all.indexOf('});',from)+1)+')'),ultras=Object.values(table).flat().map(pair=>pair[1]);assert.equal(ultras.length,28);
    const plain=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),said=new Set();
    for(const power of ultras){assert.equal(n.arenaNarrateKO(f('@ana'),f('@luis'),power),true);const [text,mood,moment,tag]=turns.at(-1);assert.deepEqual([mood,moment],['shock','ultra']);assert.ok(plain(text).includes(plain(power)),power+' '+text);assert.ok(n.ARENA_PACK_LINES.es.ultra.includes(text));assert.equal(tag,'','nobody is named');said.add(text);}
    assert.equal(said.size,28);assert.equal(n.arenaNarrator.queue.length,0);
    n.arenaNarrateKO(f('@ana'),f('@luis'));assert.equal(n.arenaNarrator.queue.length,1,'a plain K.O. still waits for its turn');
    // The recording of that same power sounds; without it, a K.O. shout, never another power.
    const clip=(moment,name)=>({key:moment+'|'+name,moment,name,buffer:{duration:1}}),lines=n.ARENA_PACK_LINES.es.ultra;n.arenaPack.loaded=Promise.resolve();
    for(const c of [clip('ultra',lines[5]),clip('ko','¡Fuera de combate!')])n.arenaPack.clips.set(c.key,c);
    assert.equal((await n.arenaPackClip('ultra',lines[5])).name,lines[5]);assert.equal((await n.arenaPackClip('ultra',lines[6])).name,'¡Fuera de combate!');assert.equal(await n.arenaPackClip('left','¡Quedan veinte! ¡Ya se ven las caras!'),null);
});
test('PolKent: he says «knock out», written and spoken, and announces once that the entries are closed',()=>{
    const n=narrator(),turns=[];n.arenaNarratorSettings.engine='device';vm.runInContext('arenaNarratorTurn=(...a)=>{turns.push(a);}',Object.assign(n.ctx,{turns}));n.ctx.navigator={userActivation:{hasBeenActive:true}};
    for(const line of Object.values(n.ARENA_PACK_LINES.es).flat())assert.doesNotMatch(line,/K\.?O\b/);assert.equal(n.ARENA_PACK_LINES.es.ultra.every(line=>line.startsWith('¡Ultra knock out!')),true);
    n.arenaFightStart();n.arenaNarrateClosed();n.arenaNarrateClosed();assert.deepEqual(turns.map(t=>t[2]),['closed']);assert.ok(n.ARENA_PACK_LINES.es.closed.includes(turns[0][0]));
    n.arenaFightStart();n.ctx.activeMode='1v1';n.arenaNarrateClosed();assert.equal(turns.length,1,'the duel has its own announcement');
});
test('PolKent: from 128 to 8 he counts who is left, notices a rain of falls and a streak, and fills the silences',()=>{
    const n=narrator(),turns=[];n.arenaNarratorSettings.engine='device';vm.runInContext('arenaNarratorTurn=(...a)=>{turns.push(a);arenaRemarked(a[2]);}',Object.assign(n.ctx,{turns}));n.ctx.navigator={userActivation:{hasBeenActive:true}};
    let now=1e6;n.ctx.Date=class extends Date{static now(){return now;}};vm.runInContext('Date=globalThis.Date',n.ctx);
    n.ctx.fighters=Array.from({length:128},(_,i)=>({...f('@bot'+i),id:i,eliminated:false}));n.arenaFightStart();
    const second=falls=>{for(let i=0;i<falls;i++){const v=n.ctx.fighters.find(x=>!x.eliminated);v.eliminated=true;n.arenaNarrateKO(v,n.ctx.fighters.at(-1-i%7));}n.arenaNarrator.queue.length=0;now+=1000;n.arenaFightSecond();};
    second(0);while(n.ctx.fighters.filter(x=>!x.eliminated).length>9)second(1);
    const at=kind=>turns.filter(t=>t[2]===kind).map(t=>t[0]);assert.deepEqual(at('left'),[...n.ARENA_PACK_LINES.es.left],'half, fifty, thirty, twenty and ten, once each');
    assert.ok(['ko','crowd','heat','talk'].flatMap(at).length>=5,'remarks: '+turns.map(t=>t[2]));assert.equal(at('rain').length,0);
    n.ctx.fighters.forEach(x=>{x.eliminated=false;});n.arenaFightStart();now+=8000;turns.length=0;n.arenaNarrator.spokeAt=now;second(0);now+=7000;second(6);assert.equal(at('rain').length,1);second(6);assert.equal(at('rain').length,1,'not again at once');
    now+=60000;turns.length=0;const star=n.ctx.fighters.at(-1);n.named();for(let i=0;i<3;i++){now+=500;n.arenaNarrateKO(n.ctx.fighters.find(x=>!x.eliminated),star);}assert.equal(at('streak').length,1);
    // A narrator recorded before these phrases existed keeps quiet about them.
    n.arenaNarratorSettings.engine='pack';n.arenaPack.clips.set('ko|x',{key:'ko|x',moment:'ko',name:'x'});turns.length=0;now+=60000;second(0);second(5);assert.deepEqual(turns.map(t=>t[2]),['ko']);
});
test('PolKent: the names of the characters are heard about every 30 seconds, and nobody is welcomed twice',()=>{
    const n=narrator(),said=[];n.arenaNarratorSettings.engine='device';vm.runInContext('arenaNarratorTurn=(...a)=>{said.push([...a,time]);arenaRemarked(a[2],a[4]);}',Object.assign(n.ctx,{said}));n.ctx.navigator={userActivation:{hasBeenActive:true}};
    let now=1e6,seed=7;n.ctx.Date=class extends Date{static now(){return now;}};vm.runInContext('Date=globalThis.Date',n.ctx);n.ctx.arenaVisualRandom=()=>(seed=seed*16807%2147483647)/2147483647;
    n.ctx.fighters=Array.from({length:12},(_,i)=>({...f('@bot'+i),id:i,eliminated:false}));n.arenaFightStart();
    let time=0;n.ctx.time=0;const pump=()=>{const g=n.arenaNarratorPick(now);if(g){const remark=g.kind==='ko'?'named':'';said.push([n.arenaNarratorLine(g),'',g.kind,'',remark,time]);n.arenaRemarked(g.kind,remark);}};
    for(let t=0;t<240;t++){now+=1000;time=n.ctx.time=t+1;if(t%3===0)n.arenaNarrateKO(f('@bot'+t),n.ctx.fighters[t%7]);if(t%20===10)n.arenaNarrateJoin(f('@botnuevo'+t));pump();n.arenaFightSecond();}
    assert.ok(said.length>=25&&said.length<=42,'one every seven seconds or so: '+said.length);assert.ok(said.some(s=>s[2]==='join'));
    const at=said.filter(([text])=>/bot/i.test(text)).map(s=>s.at(-1));assert.ok(at[0]<=22,'the first one comes soon: '+at[0]);
    for(let i=1;i<at.length;i++)assert.ok(at[i]-at[i-1]>=21&&at[i]-at[i-1]<=34,'every 30 seconds or so: '+at);assert.ok(at.filter(t=>t<=180).length>=6,'six in three minutes: '+at);
    n.ctx.activeMode='1v1';n.arenaFightStart();said.length=0;for(let t=0;t<200;t++){now+=1000;n.arenaFightSecond();}assert.ok(said.length&&!said.some(([text])=>n.ARENA_TALK_JOIN.test(text)),'no invitations while nobody can join');
    // Arriving and then joining, in this fight or in the next one: one welcome with the name.
    n.arenaNarrator.queue.length=0;assert.equal(n.arenaNarrateArrival('@ana'),true);n.named();assert.match(n.say(),/ana/i);n.arenaNarrateJoin(f('@ana'));assert.ok(n.ARENA_PACK_LINES.es.join.includes(n.say()));assert.equal(n.arenaNarrateArrival('@ana'),false);
    n.arenaNarrateJoin(f('@luis'));assert.match(n.say(),/luis/i);assert.equal(n.arenaNarrateArrival('@luis'),false);n.ctx.gameState='LOBBY';n.arenaNarrateJoin(f('@luis'));assert.doesNotMatch(n.say(),/luis/i);
});
test('a draw by time never says both fell, and no draw takes the crown away',()=>{
    const n=narrator();let seed=5;n.ctx.arenaVisualRandom=()=>(seed=seed*16807%2147483647)/2147483647;
    const lines=reason=>{n.ctx.arenaRoundResult={reason};return new Set(Array.from({length:60},()=>n.arenaHostLine('draw')));};
    const time=[...lines('timed')],ko=[...lines('survival')];
    assert.equal(time.length,3);assert.equal(ko.length,7);assert.ok(!time.some(line=>/en pie|los dos|derribaron/i.test(line)));assert.ok(ko.some(line=>/Cayeron los dos/.test(line)));
    assert.ok(![...time,...ko].some(line=>/corona/.test(line)));
    n.arenaNarratorSettings.engine='device';n.ctx.currentLanguage='en';assert.deepEqual([...lines('timed')],['Unbelievable! It is a draw!']);assert.match([...lines('survival')][0],/Nobody is left/);
});
test('every recurring line in Spanish has eight versions or more, and none comes back until all were heard',()=>{
    const n=narrator(),{ARENA_PACK_LINES:pack,ARENA_NARRATOR_LINES:names,ARENA_HOST_LINES:host,arenaDeal:deal}=n;
    for(const [where,lines] of [['pack',pack.es],['names',names.es],['host',host.es]])for(const [kind,pool] of Object.entries(lines))if(Array.isArray(pool)&&!['one','two','three','count'].includes(kind)){assert.ok(pool.length>=({left:5,rain:6,streak:6,closed:2}[kind]||8),where+' '+kind+' '+pool.length);assert.equal(new Set(pool).size,pool.length,where+' '+kind);}
    let seed=7;n.ctx.arenaVisualRandom=()=>(seed=seed*16807%2147483647)/2147483647;const pool=names.es.ko;let last='';
    for(let round=0;round<20;round++){const heard=pool.map(()=>deal('ko',pool));assert.equal(new Set(heard).size,pool.length,'all of them before repeating');assert.notEqual(heard[0],last);last=heard.at(-1);}
});
test('PolKent: the fight is told with the names of the characters, greetings and the chat with those of the viewers',async()=>{
    const n=narrator(),said=[],cast={kame:['Kai','Mara'],ninja:['Rin','Kitsu']};
    Object.assign(n.ctx,{ArenaRender:{pixelFighterLooks:(key,skin)=>[cast[key][skin],'Dragón']},arenaFighterSkin:f=>f.skin||0,arenaFighterLook:f=>f.look||0,speak:(text,mood,moment,tag)=>{said.push([moment,text,tag]);}});
    vm.runInContext('arenaNarratorTurn=async(...line)=>speak(...line)',n.ctx);
    const who=(name,archetypeKey,skin=0,look=0)=>({name,platformKey:'tiktok',archetypeKey,skin,look}),ana=who('@ana','kame'),luis=who('@luis','ninja',1),viewer=/ana|luis|beto|bot/i;
    n.arenaNarrateJoin(ana);assert.match(n.say(),/ana/);
    n.named();n.arenaNarrateKO(ana,luis);let g=n.arenaNarratorPick(),line=n.arenaNarratorLine(g)+n.arenaNarratorTag(g);assert.match(line,/Kitsu/);assert.match(line,/Kai/);assert.doesNotMatch(line,viewer);
    n.arenaNarrateKO(ana,luis,'Kamehameha');n.arenaHostDuel([ana,luis]);n.arenaHostWinner(luis);
    assert.deepEqual(said.map(s=>s[0]),['ultra','duel','win']);for(const [moment,text,tag] of said){if(moment==='ultra')assert.equal(tag,'');else assert.match(tag,/Kitsu/,moment);assert.doesNotMatch(moment==='ultra'?tag:text+tag,viewer);}
    // The same character twice: the outfit tells them apart, and without one it is «otro» or «otra».
    n.ctx.ARENA_BUILTIN_VOICE={voice:'Pablo',clips:[]};
    const duel=(a,b)=>{said.length=0;n.arenaHostDuel([a,b]);return said[0][2];};
    assert.match(duel(ana,who('@beto','kame',0,1)),/Kai (contra|y) Kai Dragón/);assert.match(duel(ana,who('@beto','kame')),/Kai (contra|y) otro Kai/);assert.match(duel(luis,who('@beto','ninja',1)),/Kitsu (contra|y) otra Kitsu/);
    // Bots alone: named only when the live voice can say it.
    const bots=[who('@BotUno','kame'),who('@BotDos','ninja')];assert.equal(duel(...bots),'');n.named();n.arenaNarrateKO(...bots);assert.equal(n.arenaNarratorTag(n.arenaNarratorPick()),'');
    n.arenaLive.state={ready:true,running:true,own:'',voice:'Pablo'};n.arenaNarrator.lastBotAt=0;n.named();n.arenaNarrateKO(...bots);line=n.arenaNarratorTag(n.arenaNarratorPick());assert.match(line,/Rin/);assert.match(line,/Kai/);
    n.ctx.gameState='VICTORY';n.arenaHostChat('@ana','tiktok','qué buena pelea');assert.match(n.say(),/ana.*qué buena pelea/);
});
const pieces=JSON.parse(await readFile(new URL('../creador-de-narradores/frases.json',import.meta.url),'utf8')),plain=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const cortes=line=>line.split(', ').slice(1).map((_,i)=>i+1),newVoice=()=>({voice:'Pablo',type:'audio/mpeg',clips:Object.entries(pieces).flatMap(([moment,pool])=>pool.map(line=>[moment,line,btoa('x'.repeat(line.split(', ').length)),...(['derriba','cae','quedan','gana','streak'].includes(moment)?[cortes(line)]:[])]))});
test('PolKent: under 300 recordings bring every name in ten ways or more, every outfit in two, and a long fight without repeating a phrase',async()=>{
    const render=await readFile(new URL('../engine/arena-render.js',import.meta.url),'utf8'),cast=[...render.matchAll(/^  \{id:'[a-z]+',name:'([^']+)'/gm)].map(m=>m[1]);assert.equal(cast.length,28);
    const all=Object.values(pieces).flat(),n=narrator();assert.ok(all.length<=300);assert.equal(new Set(all).size,all.length);n.ctx.ARENA_BUILTIN_VOICE=newVoice();
    const cut=n.arenaCutPieces();for(const name of cast){const own=[cut.abre.filter(p=>p.name===name),cut.a.filter(p=>p.name==='a '+name),cut.y.filter(p=>p.name==='y '+name)];assert.ok(own[0].length>=4&&own[1].length>=4&&own[2].length>=1&&own.flat().length>=10,name);
        assert.equal(n.ARENA_LOOK_SAID[name].length,4,name);for(const look of n.ARENA_LOOK_SAID[name])assert.ok(cut.traje.some(p=>p.name===look)&&cut.final.some(p=>p.name===look),look);}
    assert.equal(new Set(pieces.derriba.map(line=>line.split(', ').slice(0,2).join())).size,112,'each appearance opens one sentence');assert.equal(new Set(pieces.derriba.map(line=>line.split(', a ')[1])).size,112,'and closes another');
    const odd=newVoice(),first=odd.clips.find(clip=>clip[1].startsWith('¡Hana, '));first.push([0]);const other=narrator();other.ctx.ARENA_BUILTIN_VOICE=odd;assert.equal(other.arenaCutPieces().abre.filter(p=>p.name==='Hana').length,cut.abre.filter(p=>p.name==='Hana').length-1,'a take that is not well said is left out');
    assert.equal(new Set(cut.derriba.map(p=>p.name)).size,56);assert.equal(cut.cae.length,20);for(const text of n.ARENA_FALL_ALONE)assert.ok(cut.cae.some(p=>p.name===text),text);
    const from=source.indexOf('ARENA_TECHNIQUES = Object.freeze(')+33,powers=Object.values(vm.runInNewContext('('+source.slice(from,source.indexOf('});',from)+1)+')')).flat().map(pair=>pair[1]);assert.deepEqual(pieces.poder.map(plain),powers.map(power=>'¡'+plain(power)+'!'));
    for(const moment of Object.keys(pieces))assert.ok(n.arenaPackKnows(moment),moment);assert.equal(n.arenaPackKnows('otro'),false);
    for(const line of [...pieces.quedan,...pieces.duel2])assert.match(line,n.ARENA_DUEL_SAID);for(const line of pieces.smash)assert.match(line,/modo Smash/i);for(const line of pieces.iso)assert.match(line,/modo Arena/i);
    assert.deepEqual(pieces.left,[...n.ARENA_PACK_LINES.es.left],'the count is chosen by its exact words');
    // 76 falls of one fight, each one told differently; the next fight starts afresh.
    let seed=5;n.ctx.arenaVisualRandom=()=>(seed=seed*16807%2147483647)/2147483647;const what=()=>{const [line]=n.arenaToldParts('ko',{w:'Gorr',n:'Ulf'});return line.find(p=>!/Gorr|Ulf/.test(p.name)).name;};
    for(let fight=0;fight<3;fight++){n.arenaFightStart();assert.equal(new Set(Array.from({length:76},what)).size,76);}assert.ok(what(),'after all of them it goes on');
});
test('PolKent: with it, the fight is told in whole sentences joined in their pauses, in a single sound',async()=>{
    const played=[],shown=[],n=narrator(),who=(name,skin)=>({name,platformKey:'tiktok',archetypeKey:'kame',skin,kills:0}),bots=[who('@BotUno',0),who('@BotDos',1)];let seed=9;
    const sound=length=>{const data=new Float32Array(length);return {numberOfChannels:1,sampleRate:100,length,duration:length/100,getChannelData:()=>data,copyToChannel:from=>data.set(from)};};
    Object.assign(n.ctx,{ArenaRender:{pixelFighterLooks:(key,skin)=>[['Kai','Mara'][skin]]},arenaFighterSkin:f=>f.skin,arenaFighterLook:()=>0,initAudio(){},atob,shown,arenaVisualRandom:()=>(seed=seed*16807%2147483647)/2147483647,navigator:{userActivation:{hasBeenActive:true}},
        // Every piece lasts .6 s and is surrounded by silence; the pauses are at 1 s and 2 s. The bytes say how many pieces there are.
        audioCtx:{createBuffer:(channels,length)=>sound(length),decodeAudioData:async data=>{const buffer=sound(data.byteLength*100);for(const at of [20,120,220,320,420].slice(0,data.byteLength))buffer.getChannelData().fill(.5,at,at+60);return buffer;}},arenaPlaySpeech:async buffer=>{played.push(buffer.duration);return true;}});
    n.arenaNarratorSettings.show=false;vm.runInContext('showArenaNarratorFace=line=>shown.push(line)',n.ctx);n.ctx.ARENA_BUILTIN_VOICE=newVoice();assert.equal(n.arenaCastPack(),true);
    const say=async(...line)=>{shown.length=played.length=0;await n.arenaNarratorSay(...line);assert.ok(played.length<=1);return shown[0]||'';},fall=(...pair)=>{n.arenaNarrator.lastBotAt=0;n.named();n.arenaNarrateKO(...pair);return say('x','shock','ko',n.arenaNarratorTag(n.arenaNarratorPick()));};
    const heard=[];for(let i=0;i<20;i++){heard.push(await fall(...bots));assert.match(heard.at(-1),/^¡[^,!¡]+ a Kai!$/);if(heard.at(-1).startsWith('¡Mara'))assert.ok(Math.abs(played[0]-1.94)<.05,'three pieces without their pauses: '+played);}
    assert.ok(heard.some(line=>/^¡Mara /.test(line)));assert.equal(new Set(heard).size,20,'none comes back');
    assert.doesNotMatch(await fall(bots[0],who('@BotTres',0)),/^¡Kai/,'nobody knocks himself out');assert.match(await fall(bots[0]),/^¡(?!Mara).+ a Kai!$/);
    // There is one bot for each appearance, so its outfit is said too, also between two of the same character.
    n.ctx.arenaFighterLook=f=>f.look||0;const monk={...who('@BotMonje',0),look:2},street={...who('@BotCalle',0),look:1};let seen=[];for(let i=0;i<12;i++)seen.push(await fall(monk,street));
    assert.ok(seen.every(line=>/ a Kai, el Monje!$/.test(line)),seen[0]);assert.ok(seen.some(line=>/^¡Kai, el Callejero, [^,]+ a Kai, el Monje!$/.test(line)));
    // A viewer fights with a character, so it is told the same way, also while the live voice is ready.
    n.arenaLive.state={ready:true,running:true,own:'',voice:'Pablo'};assert.match(await fall(who('@ana',0),bots[1]),/ a Kai!$/);n.arenaLive.state={ready:false};
    const said=[];vm.runInContext('arenaNarratorTurn=async(...line)=>said.push(line)',Object.assign(n.ctx,{said}));
    n.arenaHostDuel(bots);assert.match(await say(...said.at(-1)),/^¡Kai y Mara .*duelo final!$/);n.arenaHostDuel([bots[0],who('@BotTres',0)]);assert.ok(pieces.duel2.includes(await say(...said.at(-1))));
    n.arenaHostDuel([monk,street]);assert.match(await say(...said.at(-1)),/^¡Kai, el Monje, y Kai, el Callejero, .*duelo final!$/);
    n.arenaHostWinner(bots[1]);let parts=(await say(...said.at(-1))).match(/¡[^!]+!/g);assert.ok(pieces.win2.includes(parts[0]));assert.match(parts[1],/ a Mara!$/);
    n.arenaNarrateKO(...bots,'Supernova');parts=(await say(...said.at(-1))).match(/¡[^!]+!/g);assert.ok(pieces.ultra.includes(parts[0]));assert.deepEqual(parts.slice(1),['¡Supernova!'],'the power, and nobody by name');
    assert.match(await say('x','hype','streak',{w:'Mara'}),/^¡Mara /);assert.equal(await say('x','hype','streak',{w:'Nadie'}),'');
    for(const moment of ['soon','fresh','join','back','smash','iso','crowd'])assert.ok(pieces[moment].includes(await say('x','joy',moment,'')),moment);assert.equal(await say(pieces.left[2],'hype','left',''),pieces.left[2]);
    // A draw by time never says that both fell.
    n.ctx.arenaRoundResult={reason:'timed'};for(let i=0;i<12;i++)assert.doesNotMatch(await say('x','shock','draw',''),/Cayeron/);
});
test('PolKent: the names do not sound shouted, of each one the calmest recording is used and lowered to its sentence',async()=>{
    const n=narrator(),rate=24000,tone=(hz,loud)=>{const data=Float32Array.from({length:rate*.6},(_,i)=>Math.sin(i*2*Math.PI*hz/rate)*loud);return {numberOfChannels:1,sampleRate:rate,length:data.length,getChannelData:()=>data};};
    n.ctx.ARENA_BUILTIN_VOICE=newVoice();const all=n.arenaCutPieces(),what=all.derriba[0],takes=all.a.filter(piece=>piece.name==='a Kai');assert.ok(takes.length>=2);
    (what.clip.pieces=[])[what.at]=tone(220,.2);takes.forEach((piece,i)=>{(piece.clip.pieces=[])[piece.at]=tone(i===1?240:340,.4);});
    const [main,name]=await n.arenaCalmNames([what,takes[0]]);assert.equal(main.gain,1);assert.equal(name.sound,takes[1].clip.pieces[takes[1].at],'the one nearest in pitch');
    assert.ok(Math.abs(name.gain-.45)<.02,'just under the sentence: '+name.gain);assert.ok(name.speed>=.94&&name.speed<1);
});
test('PolKent: a narrator made before keeps its whole phrases and never recites bare names',()=>{
    const n=narrator(),bots=[0,1].map(skin=>({name:'@Bot'+skin,platformKey:'tiktok',archetypeKey:'kame',skin}));Object.assign(n.ctx,{ArenaRender:{pixelFighterLooks:(key,skin)=>[['Kai','Mara'][skin]]},arenaFighterSkin:f=>f.skin,arenaFighterLook:()=>0,ARENA_BUILTIN_VOICE:{voice:'Pablo',type:'audio/mpeg',clips:[['ko','¡Fuera de combate!',btoa('x')],['name','¡Kai!',btoa('x')]]}});
    n.named();n.arenaNarrateKO(...bots);assert.equal(n.arenaNarratorTag(n.arenaNarratorPick()),'');
});
test('PolKent: the narrator starts 10 points below the music, and only the old start follows',async()=>{
    const core=await readFile(new URL('../engine/arena-core.js',import.meta.url),'utf8'),music=Number(core.match(/musicVolume:.*?\*5:(\d+)/)[1]);assert.equal(narrator().arenaNarratorSettings.volume,music-10);
    const code=source.match(/\(function migrateArenaNarratorVolume\(\)\{[\s\S]*?\n        \}\)\(\);/)[0],run=volume=>{const m=new Map([['arenaLiveNarratorV1',JSON.stringify({volume,on:false})]]),ctx=vm.createContext({arenaLink,localStorage:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}),go=()=>vm.runInContext(code,ctx);go();return {m,go,get:()=>JSON.parse(m.get('arenaLiveNarratorV1'))};};
    const a=run(90);assert.deepEqual(a.get(),{volume:50,on:false});a.m.set('arenaLiveNarratorV1','{"volume":90}');a.go();assert.equal(a.get().volume,90,'a later choice of 90 is kept');assert.equal(run(70).get().volume,70);
});
