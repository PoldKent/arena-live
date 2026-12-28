// v1.70 · Mini fighter select of the LIVE: where its cursor goes and that the desktop app has the faces.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {readEngineSource} from './read-engine-source.mjs';

const source=await readEngineSource(),read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const show=source.match(/const ARENA_PICK_SHOW=Object\.freeze\(\{.*?\}\);/)[0],route=source.match(/ {8}function arenaPickRoute\([\s\S]*?\n {8}\}/)[0];
const ctx=vm.createContext({arenaVisualRandom:Math.random});vm.runInContext(show+route,ctx);

test('the cursor passes over four other fighters and stops on the chosen one',()=>{
    let seed=7;const random=()=>(seed=seed*16807%2147483647)/2147483647;
    for(let c=0;c<7;c++)for(let s=0;s<4;s++)for(let n=0;n<40;n++){
        const path=[...ctx.arenaPickRoute(c,s,7,4,random)];
        assert.equal(path.length,5);assert.equal(new Set(path).size,5);assert.equal(path.at(-1),c*4+s);
        assert.ok(path.every(i=>i>=0&&i<28));
        for(let i=1;i<5;i++)assert.notEqual(Math.floor(path[i]/4),Math.floor(path[i-1]/4),'it always travels to another class');
    }
});
test('the PC page, its server and the Windows app carry the faces of the select screen',async()=>{
    const [html,server,desktop,preview]=await Promise.all(['index.html','bridge/server.mjs','tools/build-desktop.mjs','tools/build-preview-site.mjs'].map(read));
    assert.equal(html.split('src="portable/mobile-faces.js?v=').length-1,1);
    for(const file of [server,desktop,preview])assert.ok(file.includes('portable/mobile-faces.js'));
});

// v1.80 · Choosing by name: the real parser with the real roster.
const {ArenaRender}=await (async()=>{const c=vm.createContext({});c.window=c;c.globalThis=c;vm.runInContext(await read('engine/arena-render.js'),c);return c;})();
const between=(a,b)=>{const start=source.indexOf(a);return source.slice(start,source.indexOf(b,start));};
const names=vm.createContext({ArenaRender});
vm.runInContext(source.match(/ {8}const CLASS_KEY_ORDER = .*\n/)[0]+between('        function arenaNameKey(','        function findSkillCommandInCanonicalText(')
    +';globalThis.api={arenaFighterFromChat,arenaFighterChatName,CLASS_KEY_ORDER};',names);
const ask=text=>{const p=names.api.arenaFighterFromChat(text);return p&&[p.classKey,p.skin,p.look].join();};

test('every fighter and outfit has a comment of its own that picks exactly that one',()=>{
    const seen=new Set();
    for(const classKey of names.api.CLASS_KEY_ORDER)for(let skin=0;skin<4;skin++)for(let look=0;look<5;look++){
        const text=names.api.arenaFighterChatName({classKey,skin,look}),mine=[classKey,skin,look].join(),name=ArenaRender.pixelFighterLooks(classKey,skin)[0];
        assert.equal(ask(text),mine,text);assert.equal(ask('!'+text.toUpperCase()),mine,text);assert.ok(!seen.has(text),text);seen.add(text);
        if(look){assert.equal(ask(name+' '+look),mine);assert.equal(ask(name+' '+ArenaRender.pixelFighterLooks(classKey,skin)[look]),mine);}
    }
    assert.equal(seen.size,140);
});
test('capitals, accents and «!» do not matter; ordinary talk, shared outfits and mentions pick nobody',()=>{
    assert.equal(ask('raiz'),'esmeralda,3,0');assert.equal(ask('!BASTION carmesi'),'guardian,2,2');assert.equal(ask(' kenji   SHOGUN! '),'bushido,0,4');
    assert.equal(ask('Lobo rojo'),'kame,3,2');assert.equal(ask('león blanco'),'guardian,3,1');assert.equal(ask('oni azul'),'bushido,3,1');
    for(const text of ['','!','hola','vamos Kenji','Kenji gana','@Kenji','Kenji 5','Kenji 0','noche','dorado','gladiador','otoño','4','g','p','r','a','rey'])assert.equal(ask(text),null,text);
});
