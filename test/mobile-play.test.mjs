// Modo Juego: path, medals, saved progress and labels, without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [play,builder,path]=await Promise.all([read('portable/mobile-play.js'),read('tools/build-mobile.mjs'),read('portable/mobile-path.js')]);
const fights=path.slice(path.indexOf('const ARENA_PLAY_PATH='),path.indexOf('...stage})));')+'...stage})));'.length)+'\n';
const grab=(start,end)=>{const a=play.indexOf(start),b=play.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,start);return play.slice(a,b);};
const block=name=>grab(name,'\n}\n')+'\n}\n';
const plain=value=>JSON.parse(JSON.stringify(value));
function load(){
    const context={Object,Math,Number,Array,String,CLASS_COMMANDS:{kame:'!kame',ninja:'!ninja'}};
    const source=grab('const ARENA_PLAY_LEVELS=','\n});')+'\n});\n'+[...play.matchAll(/^const ARENA_PLAY_OWN=.*$/gm)][0][0]+'\n'+block('function arenaPlayOwnValue(')+fights+'const ARENA_PLAY_PATH_EDITION=2;\n'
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
    const known=new Set(rows.map(r=>r[0])),{ARENA_PLAY_MEDALS}=load();
    for(const [,name,about] of ARENA_PLAY_MEDALS)assert.ok(known.has(name)&&known.has(about),name);
    for(const text of ['Resiste {n} segundos','Más K.O. que el otro bando','Que {n} siga en pie','DERROTA'])assert.ok(known.has(text),text);
});

test('damaged or foreign saved progress becomes a valid record',()=>{
    const n=load();
    for(const bad of [null,'x',[],{level:'constructor',path:'no',classes:7,medals:{},fights:-4,wins:'NaN'}]){
        const p=n.arenaPlayNormalize(bad);
        assert.equal(p.level,'normal');assert.deepEqual(plain(p.path),Array(30).fill(0));assert.deepEqual(plain(p.medals),[]);assert.equal(p.fights,0);assert.equal(p.wins,0);
    }
    const p=n.arenaPlayNormalize({level:'hard',pathEdition:2,path:[9,2],medals:['first','nope'],wins:3});
    assert.equal(p.level,'hard');assert.deepEqual(plain(p.path.slice(0,3)),[3,2,0]);assert.deepEqual(plain(p.medals),['first']);assert.equal(p.wins,3);
    // The ten old fights are not these thirty: their stars start again, the medals and the record stay.
    const old=n.arenaPlayNormalize({path:[3,3,1],medals:['path'],wins:12});assert.deepEqual(plain(old.path),Array(30).fill(0));assert.deepEqual(plain(old.medals),['path']);assert.equal(old.wins,12);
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
    // The party of twelve is cleared among the first three; an ally counts only while standing.
    assert.deepEqual(judge(28,{place:3,kills:5,hp:0,seconds:90}),[true,true,false]);
    assert.deepEqual(judge(28,{place:4,kills:7,hp:0,seconds:90}),[false,false,false]);
    assert.deepEqual(judge(2,{place:1,kills:2,hp:9,seconds:90,standing:['kai']}),[true,true,true]);
    assert.deepEqual(judge(2,{place:1,kills:1,hp:9,seconds:90,standing:[]}),[true,false,false]);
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

test('the cast of the path wears outfits that exist once, and every fight uses known names, stages and events',async()=>{
    const game=await read('engine/arena-game.js'),from=game.indexOf('const BOT_CAST_BY_CLASS'),bots=game.slice(from,game.indexOf('const BOT_ROSTER',from));
    const cast=runInNewContext(path.slice(path.indexOf('const ARENA_PATH_CAST='),path.indexOf('});',path.indexOf('const ARENA_PATH_CAST='))+3)+';ARENA_PATH_CAST',{Object});
    const outfits=Object.values(cast).map(c=>c.join());assert.equal(new Set(outfits).size,outfits.length);
    for(const [classKey,skin,look] of Object.values(cast)){assert.ok(bots.includes(classKey));assert.ok(skin>=0&&skin<4&&look>=0&&look<5);}
    const {ARENA_PLAY_PATH}=load(),known=token=>assert.ok(cast[token.split('*')[0]],token);assert.equal(ARENA_PLAY_PATH.length,30);
    assert.equal(ARENA_PLAY_PATH.filter(s=>s.step).length,8);
    for(const s of ARENA_PLAY_PATH){
        assert.ok(['rotate','iso','smash','1v1'].includes(s.on));assert.equal(s.bonus.length,2);assert.ok(!(s.time&&(s.last||s.lives||s.theirs)));
        for(const list of [s.foes,s.with,s.idle,s.wave])for(const token of (list||'').split(' ').filter(Boolean))known(token);
        const there=(s.foes+' '+(s.with||'')).split(' ').filter(Boolean).map(t=>t.split('*')[0]);assert.equal(new Set(there).size,there.length);
        for(const [when,...acts] of s.events||[]){for(const one of when.split('/'))assert.match(one,/^(life \w+ \d+|ko \w+|left \d|mates \d|sec \d+)$/);for(const act of acts){assert.match(act,/^(arrive|rage|betray|look|leave) /);known(act.split(' ')[1]);if(act.startsWith('betray'))act.split(' ').slice(1).forEach(id=>assert.ok((s.with||'').split(' ').includes(id)));}}
        // Only who is there from the start can earn the star of the ally: another name would tell what is coming.
        for(const [kind,value] of s.bonus)if(kind==='ally')assert.ok((s.with||'').split(' ').some(t=>t.split('*')[0]===value));
    }
});

test('every chapter and every fight has its title and its line in the eight languages',()=>{
    const grabPath=name=>{const a=path.indexOf('const '+name+'='),b=path.indexOf('\n]);',a);assert.ok(a>=0&&b>a);return runInNewContext(path.slice(a,b)+'\n]);'+name,{Object});};
    const chapters=grabPath('ARENA_PATH_CHAPTERS'),titles=grabPath('ARENA_PATH_TITLES'),{ARENA_PLAY_PATH}=load();
    assert.equal(chapters.length,ARENA_PLAY_PATH.filter(s=>s.step).length);assert.equal(titles.length,ARENA_PLAY_PATH.length);
    for(const row of [...chapters,...titles.flat()]){assert.equal(row.length,8,row[0]);for(const text of row)assert.ok(text.trim(),row[0]);}
    assert.equal(new Set(titles.map(t=>t[0][0])).size,30);
});

test('every fight has its three lines in the eight languages, said by somebody who is in it',()=>{
    const a=path.indexOf('const ARENA_PATH_TALK='),cast=runInNewContext(path.slice(path.indexOf('const ARENA_PATH_CAST='),path.indexOf('});',path.indexOf('const ARENA_PATH_CAST='))+3)+';ARENA_PATH_CAST',{Object}),talk=runInNewContext(path.slice(a,path.indexOf('\n]);',a))+'\n]);ARENA_PATH_TALK',{Object}),{ARENA_PLAY_PATH}=load();
    assert.equal(talk.length,ARENA_PLAY_PATH.length);
    talk.forEach((lines,i)=>{
        const stage=ARENA_PLAY_PATH[i],inside=[stage.with,stage.foes,stage.idle,stage.wave,...(stage.events||[]).flat().filter(x=>x.startsWith('arrive ')).map(x=>x.split(' ')[1])].join(' ').split(/[ *]/);
        assert.equal(lines.length,3);
        lines.forEach(([who,when,row],n)=>{
            assert.equal(row.length,8,row[0]);for(const text of row)assert.ok(text.trim()&&text.length<=48,text);
            // After the fight anyone may speak; during it, only whoever is there.
            for(const id of who.split(' '))if(id!=='*'){assert.ok(cast[id],id);if(n<2)assert.ok(inside.includes(id),(i+1)+' '+id);}
            if(n!==1)assert.equal(when,'');else for(const w of when.split('/'))assert.match(w,/^(life \w+ \d+|ko \w+|left \d|sec \d+|here \w+|up|rose|turned)$/);
        });
    });
});
