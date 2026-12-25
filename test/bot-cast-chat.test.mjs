// v1.13 · Every virtual spectator wears the fighter its name suggests and talks about the stage it is living.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const source=await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8');
const slice=(from,to)=>{const a=source.indexOf(from),b=source.indexOf(to,a);assert.ok(a>0&&b>a,from);return source.slice(a,b);};
const ctx=vm.createContext({currentLanguage:'es'});
const start=source.indexOf('        const CLASS_COMMANDS = Object.freeze({'),marker='        function getMatchedSkillCommand(value) {';
vm.runInContext(source.slice(start,source.indexOf('\n        }\n',source.indexOf(marker))+11)
    +slice('        const BOT_CAST_BY_CLASS =','        if (BOT_ROSTER.length !== 140')
    +slice('        const ARENA_BOT_LINES =','        const ARENA_BOT_TALK =')
    +';globalThis.api={BOT_ROSTER,ARENA_BOT_LINES,ARENA_BOT_VOICE,canonicalizeChatCommandText,isArenaPowerRequest,getMatchedSkillCommand,CLASS_SELECTION_COMMANDS};',ctx);
const {BOT_ROSTER:cast,ARENA_BOT_LINES:lines,ARENA_BOT_VOICE:voice,...chat}=ctx.api;
const LANGUAGES=['es','en','fr','de','zh','ja','pt','it'];
const isCommand=text=>{const c=chat.canonicalizeChatCommandText(text);return !!(chat.CLASS_SELECTION_COMMANDS[c]||chat.isArenaPowerRequest(c)||chat.getMatchedSkillCommand(c));};

test('the 140 bots each have a valid character, outfit and line',()=>{
    assert.equal(cast.length,140);assert.equal(new Set(cast.map(b=>b.name)).size,140);
    for(const b of cast){
        assert.ok(['kame','ninja','titan','trueno','esmeralda','bushido','guardian'].includes(b.classKey),b.name);
        assert.ok(Number.isInteger(b.skin)&&b.skin>=0&&b.skin<=3,b.name);assert.ok(Number.isInteger(b.look)&&b.look>=0&&b.look<=4,b.name);
        assert.ok(b.line?.trim()&&b.line.length<=90,b.name);assert.equal(isCommand(b.line),false,b.line);
    }
    assert.equal(new Set(cast.map(b=>[b.classKey,b.skin,b.look].join())).size,140,'every outfit has one bot and none is repeated');
    assert.ok(new Set(cast.slice(0,7).map(b=>b.classKey)).size===7,'a small match still mixes the seven classes');
});
test('names and characters match',()=>{
    const of=name=>{const b=cast.find(x=>x.name==='@'+name);return [b.classKey,b.skin].join();};
    assert.equal(of('PikaFlash'),of('PikaCentella'));assert.equal(of('DragonFeroz'),of('RugeDragon'));
    assert.equal(of('BestiaDeLava'),of('TortugaDeMusgo'));assert.equal(of('KokuLatam99'),'kame,0');assert.equal(of('LeonAzul'),of('ForjaDelValor'));assert.match(of('LoboSilencioso'),/^kame/);assert.match(of('GojoSatoru_MX'),/^ninja/);
});
test('every stage of the fight has lines in the eight languages, and none works as a command',()=>{
    const stages=['lobby','start','crowd','few','duel','ahead','low','hurt','fight','ko','koProta','out','outFall','outProta','watch','combo','block','super','win','lose'];
    assert.deepEqual(Object.keys(lines).sort(),[...stages].sort());
    for(const stage of stages)for(const lang of LANGUAGES){
        const pool=lines[stage][lang];assert.ok(pool?.length>=2,stage+' '+lang);assert.equal(new Set(pool).size,pool.length,stage+' '+lang);
        for(const line of pool){assert.ok(line.length<=90,line);assert.doesNotMatch(line.replace(/\{[rw]\}/g,''),/[{}]/);assert.equal(isCommand(line.replace(/\{[rw]\}/g,'Luna')),false,line);}
    }
    for(const [key,skins] of Object.entries(voice)){assert.equal(skins.length,4,key);for(const v of skins)assert.equal(v.filter(Boolean).length,7,key);}
});
test('bots carry no icon beside their name, and viewers keep theirs',()=>{
    const box=vm.createContext({arenaFighterIsBot:f=>f.isNPC,arenaProgressBadge:()=>''});
    vm.runInContext(slice('        function arenaFighterBadge(f){','        function arenaClassSkillCommand(f)')+';globalThis.badge=arenaFighterBadge;',box);
    assert.equal(box.badge({isNPC:true,platform:{icon:'🎵'}}),'');assert.equal(box.badge({isNPC:false,platform:{icon:'🎵'}}),'🎵');
    assert.equal(source.includes("'🤖 '+arenaEngageText('bot')"),false);
});
