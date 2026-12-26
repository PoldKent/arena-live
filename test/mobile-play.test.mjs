// Modo Juego: path, medals, saved progress and labels, without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [play,builder]=await Promise.all([read('portable/mobile-play.js'),read('tools/build-mobile.mjs')]);
const grab=(start,end)=>{const a=play.indexOf(start),b=play.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,start);return play.slice(a,b);};
const block=name=>grab(name,'\n}\n')+'\n}\n';
const plain=value=>JSON.parse(JSON.stringify(value));
function load(){
    const context={Object,Math,Number,Array,String,CLASS_COMMANDS:{kame:'!kame',ninja:'!ninja'}};
    const source=grab('const ARENA_PLAY_LEVELS=','\n});')+'\n});\n'+[...play.matchAll(/^const ARENA_PLAY_OWN=.*$/gm)][0][0]+'\n'+block('function arenaPlayOwnValue(')+grab('const ARENA_PLAY_PATH=','].map(Object.freeze));')+'].map(Object.freeze));\n'
        +grab('const ARENA_PLAY_MEDALS=',']);\n')+']);\n'+[...play.matchAll(/^(?:const arenaPlay(?:Count|Stars)=.*|function arenaPlay(?:Count|Stars)\(.*\}\s*)$/gm)].map(m=>m[0]).join('\n')+'\n'
        +block('function arenaPlayNormalize(')+block('function arenaPlayJudge(')+block('function arenaPlayRecord(')+block('function arenaPlayNewMedals(');
    runInNewContext(source+';this.api={ARENA_PLAY_LEVELS,ARENA_PLAY_PATH,ARENA_PLAY_MEDALS,ARENA_PLAY_OWN,arenaPlayNormalize,arenaPlayJudge,arenaPlayRecord};',context);
    return context.api;
}

test('every label exists once in the eight languages and keeps its placeholder',()=>{
    const rows=[...grab('const ARENA_PLAY_TRANSLATIONS=','\n]);').matchAll(/^ {4}(\[.*\]),?$/gm)].map(m=>JSON.parse(m[1]));
    assert.ok(rows.length>70);assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);
    for(const row of rows){
        assert.equal(row.length,8,row[0]);
        for(const text of row){assert.ok(text.trim(),row[0]);assert.equal(text.includes('{n}'),row[0].includes('{n}'),row[0]);}
    }
    const known=new Set(rows.map(r=>r[0])),{ARENA_PLAY_PATH,ARENA_PLAY_MEDALS}=load();
    for(const [,name,about] of ARENA_PLAY_MEDALS)assert.ok(known.has(name)&&known.has(about),name);
    // «Solo golpes» is already a label of the fight rules.
    for(const stage of ARENA_PLAY_PATH)assert.ok(known.has(stage.name)||stage.name==='Solo golpes',stage.name);
});

test('damaged or foreign saved progress becomes a valid record',()=>{
    const n=load();
    for(const bad of [null,'x',[],{level:'constructor',path:'no',classes:7,medals:{},fights:-4,wins:'NaN'}]){
        const p=n.arenaPlayNormalize(bad);
        assert.equal(p.level,'normal');assert.deepEqual(plain(p.path),Array(10).fill(0));assert.deepEqual(plain(p.medals),[]);assert.equal(p.fights,0);assert.equal(p.wins,0);
    }
    const p=n.arenaPlayNormalize({level:'hard',path:[9,2],medals:['first','nope'],wins:3});
    assert.equal(p.level,'hard');assert.deepEqual(plain(p.path.slice(0,3)),[3,2,0]);assert.deepEqual(plain(p.medals),['first']);assert.equal(p.wins,3);
});

test('Personalizada starts at 1.2, 1.2 and two bots, and only accepts what its sliders can show',()=>{
    const n=load();
    assert.deepEqual(plain(n.arenaPlayNormalize(null).own),{damage:1.2,push:1.2,chase:2});
    const p=n.arenaPlayNormalize({level:'own',own:{damage:9,push:-3,chase:'NaN'}});
    assert.equal(p.level,'own');assert.deepEqual(plain(p.own),{damage:2,push:0,chase:2});
    assert.deepEqual(plain(n.arenaPlayNormalize({own:{damage:'0.62',push:.77,chase:2.6}}).own),{damage:.6,push:.8,chase:3});
    for(const level of Object.values(n.ARENA_PLAY_LEVELS))assert.deepEqual(Object.keys(n.ARENA_PLAY_OWN).filter(k=>typeof level[k]!=='number'),[]);
});

test('a path fight needs its place before any star counts',()=>{
    const n=load(),judge=(i,facts)=>plain(n.arenaPlayJudge(n.ARENA_PLAY_PATH[i],facts));
    assert.deepEqual(judge(0,{place:1,kills:1,hp:80,seconds:40}),[true,true,true]);
    assert.deepEqual(judge(0,{place:1,kills:1,hp:10,seconds:99}),[true,false,false]);
    assert.deepEqual(judge(0,{place:2,kills:9,hp:80,seconds:10}),[false,false,false]);
    assert.deepEqual(judge(3,{place:3,kills:2,hp:0,seconds:90}),[true,true,false]);
    assert.deepEqual(judge(3,{place:4,kills:7,hp:0,seconds:90}),[false,false,false]);
});

test('medals are given once and the streak ends on a defeat',()=>{
    const n=load(),p=n.arenaPlayNormalize(null),win={place:1,total:2,won:true,kills:1,damage:100,hp:90,seconds:30,classKey:'kame'};
    const ids=list=>plain(list.map(m=>m[0]));
    assert.deepEqual(ids(n.arenaPlayRecord(p,win)).sort(),['clean','first']);
    assert.deepEqual(ids(n.arenaPlayRecord(p,win)),[]);
    assert.equal(p.streak,2);
    n.arenaPlayRecord(p,{...win,won:false,place:2});assert.equal(p.streak,0);assert.equal(p.best,2);assert.equal(p.fights,3);
    assert.ok(ids(n.arenaPlayRecord(p,win,{level:'hard'})).includes('hard'));
    // A fight with friends does not use the difficulty, so it can't give its medal.
    const q=n.arenaPlayNormalize(null);assert.ok(!ids(n.arenaPlayRecord(q,win,{level:'hard',shared:true})).includes('hard'));
});

test('the phone file carries this module',()=>{assert.match(builder,/portable\/mobile-play\.js/);assert.match(builder,/arena-mobile-play/);});
