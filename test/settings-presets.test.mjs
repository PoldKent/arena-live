// v1.42 · Presets, short labels and the settings that LIVE and Modo Juego keep apart, without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [game,settings]=await Promise.all([read('engine/arena-game.js'),read('engine/arena-settings.js')]);
const LANGS=['es','en','fr','de','zh','ja','pt','it'];
const literal=(source,name)=>{const a=source.indexOf('const '+name+'=Object.freeze(');assert.ok(a>=0,name);const from=source.indexOf('(',a)+1,b=source.indexOf('\n});',a);return runInNewContext('('+source.slice(from,b)+'\n})');};
const one=(source,name)=>runInNewContext('('+source.match(new RegExp('const '+name+' ?= ?Object\\.freeze\\((\\{.*\\})\\);'))[1]+')');

test('the five presets only name settings that exist, with values their control accepts',()=>{
    const presets=literal(settings,'ARENA_PRESETS'),rules=one(game,'ARENA_COMBAT_RULE_DEFAULTS'),limits=one(game,'ARENA_COMBAT_PARAM_LIMITS');
    const engage=one(game,'ARENA_ENGAGE_DEFAULTS'),engageLimits=one(game,'ARENA_ENGAGE_LIMITS');
    assert.deepEqual(Object.keys(presets),['factory','calm','party','cup','full']);
    assert.deepEqual(Object.keys(presets.factory.set),[]);
    const other={rule:['free','3_lives','timed'],lives:[1],pace:[.5,.75,1,1.25],rotation:['full','calm','off'],rate:null,boost:null,specialSource:['both'],specialPolicy:['audience'],targeting:['nearest']};
    for(const [id,{set}] of Object.entries(presets))for(const [key,value] of Object.entries(set)){
        const where=id+'.'+key;
        if(limits[key]){const [low,high,step]=limits[key];assert.ok(value>=low&&value<=high&&Number.isInteger((value-low)/step),where);}
        else if(engageLimits[key]){const [low,high]=engageLimits[key];assert.ok(value>=low&&value<=high,where);}
        else if(key in rules||key in engage)assert.equal(typeof value,typeof (rules[key]??engage[key]),where);
        else {assert.ok(key in other,where);if(other[key])assert.ok(other[key].includes(value),where);}
    }
});

test('presets, short labels and class data are written in the eight languages',()=>{
    const copy=literal(settings,'ARENA_PRESET_COPY');assert.deepEqual(Object.keys(copy),LANGS);
    for(const [lang,c] of Object.entries(copy)){
        assert.equal(c.names.length,5,lang);assert.equal(c.about.length,5,lang);assert.ok(c.many.includes('{n}'),lang);
        for(const text of [c.title,...c.names,...c.about,c.same,c.one,c.many,c.mine,c.undo,c.back])assert.ok(text.trim(),lang);
    }
    for(const [key,row] of Object.entries(literal(settings,'ARENA_SHORT_LABELS'))){assert.equal(row.length,8,key);assert.ok(row.every(t=>t.trim()&&t.length<=32),key+': '+row);}
});

test('LIVE and Modo Juego keep their own rules, and the game starts once from what was saved',()=>{
    const from=game.indexOf('const ARENA_GAME_EDITION='),to=game.indexOf('const ARENA_RUNTIME_STORE=',from);assert.ok(from>0&&to>from);
    const open=(store,mobile)=>runInNewContext("const ARENA_RUNTIME_KEY='runtime';"+game.slice(from,to)+";arenaEditionKey('arenaLiveCombatRulesV04')",{
        document:{querySelector:()=>mobile?{}:null},localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v))}});
    const store=new Map([['arenaLiveCombatRulesV04','{"maxHp":500}']]);
    assert.equal(open(store,false),'arenaLiveCombatRulesV04');assert.equal(store.size,1,'the LIVE writes nothing');
    const key=open(store,true);assert.equal(key,'arenaLiveCombatRulesV04Juego');assert.equal(store.get(key),'{"maxHp":500}');
    store.set('arenaLiveCombatRulesV04','{"maxHp":200}');open(store,true);assert.equal(store.get(key),'{"maxHp":500}','copied only once');
});
