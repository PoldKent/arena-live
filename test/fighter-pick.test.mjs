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
