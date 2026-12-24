// v1.14 · The narrator: who is read first, how names sound, and where the voice key may go.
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
        currentLanguage:'es',gameState:'COMBAT',soundEnabled:true,isGamePaused:false,arenaRuntime:{masterVolume:70},arenaSpeechStop:null,arenaPlayGameActive:()=>false,
        fighters:[],viewerProfiles:profiles,arenaActivity:new Map(),arenaSession:{players:new Map()},arenaSessionRanking:()=>[],arenaStreakIsLive:row=>!!row,
        viewerIdentityKey:(n,p='tiktok')=>p+':'+String(n).toLowerCase(),isBuiltInSpectatorBot:n=>/^@bot/i.test(n),arenaFighterIsBot:f=>/^@bot/i.test(f.name),
        arenaRankIndex:m=>[2,5,10,20].filter(x=>(m||0)>=x).length,arenaRankName:i=>['Novato','Bronce','Plata','Oro','Leyenda'][i],arenaVisualRandom:()=>0,protagonistShortLabel:()=>'Prota',
        canonicalizeChatCommandText:t=>String(t).trim().toLowerCase(),CLASS_SELECTION_COMMANDS:{g:'kame'},isArenaPowerRequest:t=>t==='p',arenaHasAudience:()=>true});
    vm.runInContext(source.slice(start,end)+';refreshArenaNarratorSettings=()=>{};globalThis.api={arenaNarrator,arenaNarratorSettings,ARENA_NARRATOR_LINES,ARENA_NARRATOR_COPY,arenaNarratorName,arenaNarratorVoiceId,arenaNarrateJoin,arenaNarrateKO,arenaNarrateArrival,arenaNarratorPick,arenaNarratorLine,setArenaNarratorOption,setArenaNarratorKey,arenaNarratorFishReady,arenaNarratorActive,ARENA_HOST_LINES,arenaHostReadable,arenaHostChat};',ctx);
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
test('it speaks in the LIVE and in spectator mode, never in the phone game or when muted',()=>{
    const n=narrator();assert.equal(n.arenaNarratorActive(),true);const root=n.ctx.document.documentElement.dataset;
    root.mobileMode='director';assert.equal(n.arenaNarratorActive(),true);root.mobileMode='player';assert.equal(n.arenaNarratorActive(),false);delete root.mobileMode;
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
test('Fish Audio needs a voice and a key; the key is kept apart from every setting',()=>{
    const n=narrator(),id='0123456789abcdef0123456789abcdef';
    assert.equal(n.arenaNarratorVoiceId('https://fish.audio/es/app/m/'+id+'/'),id);assert.equal(n.arenaNarratorVoiceId('hola'),'');
    n.setArenaNarratorOption('engine','fish');assert.equal(n.arenaNarratorFishReady(),false);n.setArenaNarratorOption('voice',id);assert.equal(n.arenaNarratorFishReady(),false);
    n.setArenaNarratorKey(' secreta ');assert.equal(n.arenaNarratorFishReady(),true);
    assert.equal(n.store.get('arenaLiveNarratorKeyV1'),'secreta');assert.equal(n.store.get('arenaLiveNarratorV1').includes('secreta'),false);
    assert.doesNotMatch(settings,/arenaNarratorSecret|arenaLiveNarratorKey/,'exports and diagnostics never carry the key');
    n.setArenaNarratorKey('');assert.equal(n.store.has('arenaLiveNarratorKeyV1'),false);
    const fresh=narrator({stored:{arenaLiveNarratorV1:'{"volume":999,"engine":"otro","voice":"x","on":false}'}}).arenaNarratorSettings;
    assert.deepEqual([fresh.volume,fresh.engine,fresh.voice,fresh.on],[100,'device','',false]);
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
