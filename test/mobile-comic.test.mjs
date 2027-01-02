import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const comic=await read('portable/mobile-comic.js'),play=await read('portable/mobile-play.js');
const rows=JSON.parse(comic.match(/const ARENA_COMIC_TEXT=Object\.freeze\((\[[\s\S]*?\n\])\);/)[1]),keys=new Set(rows.map(row=>row[0]));
const script=comic.slice(comic.indexOf('const ARENA_COMIC_ROOMS'),comic.indexOf('const ARENA_COMIC_BUTTONS'));
test('every word of the prologue exists once in the eight languages',()=>{
    assert.equal(keys.size,rows.length);
    for(const row of rows)assert.ok(row.length===8&&row.every(text=>text.trim()),row[0]);
    // Whatever Gorr, Zumbo and Kai say, the jokes included: any text with a space and a closing mark.
    const said=[...script.matchAll(/'([^'\n]* [^'\n]*[.!?…])'/g)].map(m=>m[1]);assert.ok(said.length>65,String(said.length));
    for(const text of said)assert.ok(keys.has(text),text);
    for(const text of ['Prólogo: la puerta','Practicar movimientos','La puerta está abierta','Kai te espera en la primera pelea.','▶ Empezar el Camino','👋 ¿Primera vez? Empieza aquí','Nadie entra sin examen.'])assert.ok(keys.has(text)&&play.includes(text),text);
});
test('the prologue never names a button and always lets Zumbo speak first',()=>{
    for(const row of rows.slice(0,rows.findIndex(r=>r[0]==='Saltar esta sala')))assert.doesNotMatch(row[0]+' '+row[1],/bot[oó]n|joystick|\btecla|pulsa|presiona|\bbutton|\bpress\b/i);
    const idle=[...script.matchAll(/idle:\(\)=>\[\['(\w+)'/g)].map(m=>m[1]);assert.deepEqual(idle,Array(13).fill('zumbo'));
});
