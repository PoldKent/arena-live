// v1.41 · «Prota» se llama Anfitrión / Host: nada visible conserva el nombre viejo y el invitado de una sala lee el suyo.
import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import { readFile } from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const game=await read('engine/arena-game.js');
const part=(from,to)=>{const start=game.indexOf(from);return game.slice(start,game.indexOf(to,start));};
const names={es:'Anfitrión',en:'Host',fr:'Hôte',de:'Host',zh:'主播',ja:'配信者',pt:'Anfitrião',it:'Host'};
test('the streamer fighter is the host in the eight languages, and a room guest keeps their own name',()=>{
    const context={currentLanguage:'es',play:false,guest:'',arenaPlayGameActive:()=>context.play,arenaNetGuestName:()=>context.guest};
    vm.createContext(context);
    vm.runInContext(part('const PROTAGONIST_LABELS','const UI_COPY')+part('const PROTAGONIST_GAME_LABELS','function getFighterDisplayName')+';globalThis.short=protagonistShortLabel;globalThis.long=protagonistLabel;',context);
    for(const [language,name] of Object.entries(names)){
        context.play=false;context.guest='';assert.equal(context.short(language),name);assert.equal(context.long(language),name);
        context.play=true;assert.equal(context.short(language),name);
        context.guest='Ana';assert.equal(context.short(language),'Ana');assert.equal(context.long(language),'Ana');
    }
});
test('no visible text keeps the old name',async()=>{
    const old=/(?<![-\w])(?:Prota|MC|PROTA|[Pp]rotagonista)(?![-\w])|主角|主人公|Hauptfigur|personnage principal/;
    for(const path of ['engine/arena-game.js','engine/arena-settings.js','portable/mobile-runtime.js','portable/mobile-touch.js','portable/mobile-path.js','portable/mobile-play.js','portable/mobile-net.js']){
        const code=(await read(path)).split('\n').filter(line=>!line.trim().startsWith('//')).join('\n').replaceAll(":'Prota')+'Panel'",'');
        for(const [text] of code.matchAll(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g))assert.doesNotMatch(text,old,path);
    }
    assert.doesNotMatch((await read('index.html')).replace(/<style[\s\S]*?<\/style>/g,''),/\bProta\b/);
});
