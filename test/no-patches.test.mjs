// v1.109 · PolKent: the code has no patches. A behaviour is changed where it lives; no file replaces a function that is already
// written somewhere else, nor one of the browser. What Modo Juego adds to the fight goes through arenaLink (engine/arena-game.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
const files=new Map();
for(const dir of ['engine','portable','bridge','desktop'])for(const name of await readdir(new URL('../'+dir+'/',import.meta.url)))
    if(/\.[cm]?js$/.test(name))files.set(dir+'/'+name,await readFile(new URL('../'+dir+'/'+name,import.meta.url),'utf8'));
// The two that live inside their own closure (render, core) have names of their own.
const shared=/^(?:portable|engine\/arena-(?!render|core))/;
test('no file replaces a function that is already written',()=>{
    const known=new Map();
    for(const [path,text] of files)if(shared.test(path))for(const m of text.matchAll(/^ {0,8}(?:async )?function\*? (\w+)\s*\(/gm)){
        assert.ok(!known.has(m[1])||known.get(m[1])===path,m[1]+' is written in '+known.get(m[1])+' and in '+path);known.set(m[1],path);
    }
    assert.ok(known.size>1200,'functions found: '+known.size);
    for(const [path,text] of files)if(shared.test(path))for(const [i,line] of text.split('\n').entries())
        for(const m of line.matchAll(/(?<![\w.$])(?:(?:window|globalThis)\.)?(\w+)\s*=\s*(?:async\s+)?(?:function\b|\([^()]*\)\s*=>|\w+\s*=>)/g))
            if(known.has(m[1]))assert.match(line.slice(0,m.index),/(?:const|let|var)\s(?:.*,)?$|,$/,path+':'+(i+1)+' replaces '+m[1]);
});
test('no file changes what the browser brings nor wraps functions by their name',()=>{
    for(const [path,text] of files){
        assert.doesNotMatch(text,/\b(?:proto|prototype)\.\w+\s*=(?!=)/,path);
        assert.doesNotMatch(text,/Object\.defineProperty\((?:document|window|navigator|\w+\.prototype|proto)\b/,path);
        assert.doesNotMatch(text,/\b(?:window|globalThis)\[\w+\]\s*=(?!=)/,path);
        assert.doesNotMatch(text,/\b\w+\.(?:push|splice|fillText|strokeText|setItem|getItem)\s*=(?!=)/,path);
    }
});
test('each answer of the link is given only once, and only the ones the fight asks for',()=>{
    const game=files.get('engine/arena-game.js'),block=game.slice(game.indexOf('const arenaLink = {'),game.indexOf('const arenaLinked')),asked=[...block.matchAll(/(\w+): \(?\w*\)? ?=>/g)].map(m=>m[1]);
    assert.ok(asked.length>20);
    const all=[...files.values()].join('\n');
    for(const name of asked)assert.ok(all.includes('arenaLink.'+name+'('),name+' is never asked');
});
