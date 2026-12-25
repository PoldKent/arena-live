// v1.14 · The narrator: who is read first, how names sound, and that the voice is free.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const source=await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8');
const settings=await readFile(new URL('../engine/arena-settings.js',import.meta.url),'utf8');
const start=source.indexOf("        const ARENA_NARRATOR_KEY="),end=source.indexOf('        function refreshArenaNarratorSettings(){');
assert.ok(start>0&&end>start,'narrator block is missing');
const LANGUAGES=['es','en','fr','de','zh','ja','pt','it'];
function narrator({stored={}}={}){
    const store=new Map(Object.entries(stored)),profiles=new Map();
    const ctx=vm.createContext({console,Promise,AbortController,URL,setInterval,clearInterval,clearTimeout,setTimeout:()=>1,
        localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},navigator:{},
        document:{hidden:false,documentElement:{dataset:{}},getElementById:()=>null,querySelectorAll:()=>[]},
        currentLanguage:'es',gameState:'COMBAT',soundEnabled:true,isGamePaused:false,arenaRuntime:{masterVolume:70},arenaSpeechStop:null,setArenaSpeechFx(...fx){ctx.fx=fx;},refreshArenaNarratorSettings(){},arenaPlayGameActive:()=>false,
        fighters:[],viewerProfiles:profiles,arenaActivity:new Map(),arenaSession:{players:new Map()},arenaSessionRanking:()=>[],arenaStreakIsLive:row=>!!row,
        viewerIdentityKey:(n,p='tiktok')=>p+':'+String(n).toLowerCase(),isBuiltInSpectatorBot:n=>/^@bot/i.test(n),arenaFighterIsBot:f=>/^@bot/i.test(f.name),
        arenaRankIndex:m=>[2,5,10,20].filter(x=>(m||0)>=x).length,arenaRankName:i=>['Novato','Bronce','Plata','Oro','Leyenda'][i],arenaVisualRandom:()=>0,protagonistShortLabel:()=>'Prota',
        canonicalizeChatCommandText:t=>String(t).trim().toLowerCase(),CLASS_SELECTION_COMMANDS:{g:'kame'},isArenaPowerRequest:t=>t==='p',arenaHasAudience:()=>true});
    vm.runInContext(source.slice(start,end)+';globalThis.api={arenaNarrator,arenaNarratorSettings,ARENA_NARRATOR_LINES,ARENA_NARRATOR_COPY,arenaNarratorTurn,arenaHostWinner,arenaLive,arenaLiveMood,arenaLiveReady,arenaPack,arenaPackSource,arenaDeal,arenaNarratorName,ARENA_PACK_LINES,ARENA_PACK_MOMENTS,arenaPackMoment,arenaNarrateJoin,arenaNarrateKO,arenaNarrateArrival,arenaNarratorPick,arenaNarratorLine,arenaNarratorTag,ARENA_NAME_TAGS,arenaNarratorSay,arenaTrimSpeech,arenaHostDuel,setArenaNarratorOption,arenaNarratorActive,ARENA_HOST_LINES,arenaHostReadable,arenaHostChat,arenaHostLine};',ctx);
    return {...ctx.api,ctx,store,profiles,say(){const g=ctx.api.arenaNarratorPick();return g&&ctx.api.arenaNarratorLine(g);}};
}
const f=name=>({name,platformKey:'tiktok'});

test('new viewers are welcomed first, then the most active, and bots last',()=>{
    const n=narrator();n.profiles.set('tiktok:@reina',{minutes:25});n.profiles.set('tiktok:@luis',{minutes:1});
    n.arenaNarrateJoin(f('@BotUno'));n.arenaNarrateJoin(f('@luis'));n.arenaNarrateJoin(f('@reina'));n.arenaNarrateJoin(f('@nueva'));
    assert.match(n.say(),/nueva/i);assert.match(n.say(),/Reina.*Leyenda/i);assert.match(n.say(),/luis/i);assert.match(n.say(),/Bot Uno/);assert.equal(n.say(),null);
});
test('a busy moment is read together, and every new viewer is still named',()=>{
    const n=narrator();for(const name of ['ana','beto','caro','dani','eva'])n.arenaNarrateJoin(f('@'+name));
    const first=n.say(),second=n.say();for(const name of ['ana','beto','caro'])assert.match(first,new RegExp(name,'i'));for(const name of ['dani','eva'])assert.match(second,new RegExp(name,'i'));
    for(const name of ['uno','dos','tres','cuatro','cinco']){n.arenaNarrator.met.add('tiktok:@'+name);n.arenaNarrateKO(f('@'+name),f('@ana'));}
    assert.match(n.say(),/uno, dos, tres y 2 más/i);assert.equal(n.say(),null);
});
test('greeting, joining and falling follow each other without repeating the welcome',()=>{
    const n=narrator();assert.equal(n.arenaNarrateArrival('@ana'),true);assert.equal(n.arenaNarrateArrival('@ana'),false);
    n.arenaNarrateJoin(f('@ana'));assert.equal(n.arenaNarrator.queue.length,1,'joining replaces the greeting still waiting');
    assert.match(n.say(),/Bienvenid|nueva|aplauso/);n.arenaNarrateJoin(f('@ana'),true);assert.match(n.say(),/vuelve|regresa/);
    n.arenaNarrateKO(f('@ana'),f('@luis'));assert.match(n.say(),/luis.*ana|ana.*luis/i);assert.equal(n.arenaNarrateArrival('@ana'),false);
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
    n.ctx.gameState='COMBAT';assert.equal(n.arenaHostChat('@luis','tiktok','hola a todos'),false);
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
test('he says a recorded dialogue and then the names of the viewers who joined, fell or won; made up names are only shown',()=>{
    const n=narrator(),{ARENA_NAME_TAGS:tags,ARENA_NARRATOR_LINES:names}=n,tag=()=>n.arenaNarratorTag(n.arenaNarratorPick());
    n.arenaNarrateJoin(f('@kaito'));assert.match(tag(),/kaito/);n.arenaNarrateJoin(f('@BotUno'));assert.equal(tag(),'');
    n.arenaNarrateKO(f('@BotUno'),f('@ana'));assert.match(tag(),/ana/);n.arenaNarrateKO(f('@ana'),f('@BotUno'));assert.match(tag(),/ana/);n.arenaNarrateKO(f('@ana'),f('@kaito'));assert.match(tag(),/kaito.*ana/);
    for(const name of ['uno','dos','tres','cuatro','cinco'])n.arenaNarrateKO(f('@'+name),null);assert.match(tag(),/uno, dos, tres y 2 más/);
    n.arenaNarrateArrival('@luis');assert.equal(tag(),null,'greeting someone who has not joined is said live, whole');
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
    const file=await readFile(new URL('../engine/arena-voice.js',import.meta.url),'utf8'),{ARENA_PACK_LINES:lines}=narrator(),voice=vm.runInNewContext(file+';ARENA_BUILTIN_VOICE');
    assert.ok(file.length<3200000,'keeps the phone file light');const have=new Set(voice.clips.map(([moment,text])=>moment+'|'+text));
    for(const [moment,pool] of Object.entries(lines.es))for(const text of pool)assert.ok(have.has(moment+'|'+text),text);
    for(const [,text,data] of voice.clips){const raw=Buffer.from(data,'base64');assert.ok(raw.length>1500&&(raw.toString('latin1',0,3)==='ID3'||raw[0]===0xff),text);}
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
    for(const [where,lines] of [['pack',pack.es],['names',names.es],['host',host.es]])for(const [kind,pool] of Object.entries(lines))if(Array.isArray(pool)&&!['one','two','three','count'].includes(kind)){assert.ok(pool.length>=8,where+' '+kind+' '+pool.length);assert.equal(new Set(pool).size,pool.length,where+' '+kind);}
    let seed=7;n.ctx.arenaVisualRandom=()=>(seed=seed*16807%2147483647)/2147483647;const pool=names.es.ko;let last='';
    for(let round=0;round<20;round++){const heard=pool.map(()=>deal('ko',pool));assert.equal(new Set(heard).size,pool.length,'all of them before repeating');assert.notEqual(heard[0],last);last=heard.at(-1);}
});
