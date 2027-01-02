// v1.112 · Fights by teams in Modo Juego: who goes where, when the fight is over, relays in a duel and the result by time.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readEngineSource} from './read-engine-source.mjs';
const engine=await readEngineSource();
const fn=name=>{const one=engine.match(new RegExp('^        function '+name+'\\(.*\\}$','m')),m=one||engine.match(new RegExp('^        function '+name+'\\([\\s\\S]*?\\n        \\}','m'));assert.ok(m,name);return m[0];};
const constant=name=>{const m=engine.match(new RegExp('const '+name+'=Object\\.freeze[\\s\\S]*?\\);\\n'));assert.ok(m,name);return m[0];};
const core=await import('node:fs/promises').then(fs=>fs.readFile(new URL('../engine/arena-core.js',import.meta.url),'utf8'));
let id=0;
const man=(side='',extra={})=>({id:++id,name:'f'+id,side,hp:100,maxHp:100,radius:17,kills:0,damageDealt:0,eliminated:false,playReturnAt:0,benched:false,joinsUsed:1,platform:{},...extra});
function arena(fighters,plan=[2,3],extra={}){
    const ends=[],ctx=vm.createContext({fighters,currentLanguage:'es',arenaSimulationTick:100,ARENA_PLAY_RETURN_TICKS:90,arenaSquads:{on:true,size:'2x3',hurt:false,plan,line:0},arenaFixed:{choice:'rotate'},
        arenaDoubleKO:null,koSequenceActive:false,gameState:'COMBAT',getFighterDisplayName:f=>f.name,arenaResultText:()=>'nadie',arenaActionText:()=>'fin',
        triggerFinalKOSequence:(winner,text,title,reason)=>ends.push({winner,text,reason}),...extra});
    vm.runInContext(core,ctx);
    vm.runInContext(constant('ARENA_SQUADS')+constant('ARENA_SQUAD_SIZES')+constant('ARENA_SQUAD_COPY')+['arenaSquadName','arenaSquadWins','arenaSquadOf','arenaMates','arenaIsRival','canFighterAttack','arenaSquadSize','arenaSquadSizeFor','arenaSquadSmashAt','arenaSquadSeats','prepareArenaSquads',
        'arenaSquadNext','arenaSquadRelay','arenaSquadKOs','arenaSquadStanding','arenaSquadBest','arenaSquadRanking','arenaSquadTimeUp','arenaFightOver','arenaFinishFight','arenaPlayFinishIfAlone'].map(fn).join('\n'),ctx);
    return {ctx,ends};
}
const plain=v=>JSON.parse(JSON.stringify(v));

test('each one goes to the team they chose while it has room, and the rest to the team with the fewest',()=>{
    const {ctx}=arena([]),seats=(wishes,plan)=>plain(ctx.arenaSquadSeats(wishes,plan));
    assert.deepEqual(seats(['','','',''],[2,2]),['blue','red','blue','red']);
    assert.deepEqual(seats(['','red','red','red'],[2,2]),['blue','red','red','blue'],'a full team sends the last one to the other');
    assert.deepEqual(seats(['yellow','yellow','','',''],[4,3]),['yellow','yellow','blue','red','green']);
    assert.deepEqual(seats(['green'],[2,3]),['blue'],'a team that is not in this fight');
    assert.deepEqual(seats(['','','','',''],[2,2]),['blue','red','blue','red',''],'nobody is put in a full fight');
});
test('people are seated before the bots, and you are blue in Jugar ahora',()=>{
    const bots=Array.from({length:5},()=>man(null)),me=man(null,{isStreamer:true}),{ctx}=arena([...bots,me]);ctx.prepareArenaSquads();
    assert.equal(me.side,'blue');assert.equal(ctx.fighters[0],me);
    for(const side of ['blue','red'])assert.equal(ctx.fighters.filter(f=>f.side===side).length,3);
    const a=man(null,{isStreamer:true,squadWish:'red'}),b=man(null,{netCtl:{},squadWish:'red'}),room=arena([a,b],[2,2]);room.ctx.prepareArenaSquads();
    assert.notEqual(a.side,b.side,'two people alone never start in the same team');
    const c=man('chat'),none=arena([c],null);none.ctx.prepareArenaSquads();assert.equal(c.side,'chat','without teams nothing changes');
});
test('teammates do not hurt each other unless the rule says so, and never aim at each other',()=>{
    const [a,b,x]=[man('blue'),man('blue'),man('red')],{ctx}=arena([a,b,x]);
    assert.equal(ctx.canFighterAttack(a,b),false);assert.equal(ctx.canFighterAttack(a,x),true);
    ctx.arenaSquads.hurt=true;assert.equal(ctx.canFighterAttack(a,b),true);assert.equal(ctx.arenaIsRival(a,b),false);assert.equal(ctx.arenaIsRival(a,x),true);
    ctx.arenaSquads.plan=null;assert.equal(ctx.canFighterAttack(a,b),false,'the chat against the boss keeps its own rule');
});
test('the fight ends when one team is left, also with several standing, and the whole team wins',()=>{
    const [a,b,x,y]=[man('blue'),man('blue',{kills:2}),man('red'),man('red',{eliminated:true})],{ctx,ends}=arena([a,b,x,y],[2,2]);
    assert.equal(ctx.arenaFightOver(),false);x.eliminated=true;x.playReturnAt=200;assert.equal(ctx.arenaFightOver(),false,'a red is coming back');
    x.playReturnAt=0;ctx.arenaPlayFinishIfAlone();
    assert.equal(ends.length,1);assert.equal(ends[0].winner,b,'its best fighter stands for the team');assert.equal(ends[0].text,'Ganan los Azules');
    assert.deepEqual(plain(ctx.arenaSquadRanking(b)).map(f=>f.side),['blue','blue','red','red']);
    a.eliminated=b.eliminated=true;ctx.arenaFinishFight();assert.equal(ends[1].winner,null,'nobody standing is a draw');
});
test('everyone against everyone still ends with the last one standing',()=>{
    const [a,b]=[man(null),man(null)],{ctx,ends}=arena([a,b],null);assert.equal(ctx.arenaFightOver(),false);
    b.eliminated=true;b.playReturnAt=150;assert.equal(ctx.arenaFightOver(),false);b.playReturnAt=0;ctx.arenaPlayFinishIfAlone();
    assert.equal(ends[0].winner,a);assert.match(ends[0].text,/último luchador en pie/);
});
test('a duel by turns: the next teammate comes in and whoever has lives goes to the end of the line',()=>{
    const [a,b,c]=[man('blue'),man('blue',{eliminated:true,benched:true,benchAt:1}),man('blue',{eliminated:true,benched:true,benchAt:2})],x=man('red'),{ctx}=arena([a,b,c,x]);ctx.arenaSquads.line=2;
    a.eliminated=true;a.playReturnAt=190;ctx.arenaSquadRelay(a,true);
    assert.equal(b.playReturnAt,190);assert.equal(a.playReturnAt,0);assert.equal(a.benched,true);assert.equal(a.joinsUsed,2);assert.equal(ctx.arenaSquadStanding('blue'),3);assert.equal(ctx.arenaFightOver(),false);
    Object.assign(b,{eliminated:true,playReturnAt:0,benched:false});ctx.arenaSquadRelay(b,false);
    assert.equal(c.playReturnAt,190);assert.equal(b.benched,false);assert.equal(ctx.arenaSquadStanding('blue'),2);
    Object.assign(c,{playReturnAt:0,benched:false});ctx.arenaSquadRelay(c,false);assert.equal(a.playReturnAt,190,'the first one is back');
    x.eliminated=true;x.playReturnAt=0;ctx.arenaSquadRelay(x,false);assert.equal(ctx.arenaFightOver(),true);
    ctx.arenaFixed.choice='1v1';ctx.arenaSquads.size='4x3';assert.equal(ctx.arenaSquadSize(),'2x3','four teams do not fit in a duel');
});
test('by time the team with the most K.O. wins and the same number is a draw',()=>{
    const list=[man('blue',{kills:1}),man('blue',{kills:2}),man('red',{kills:2}),man('red')],{ctx,ends}=arena(list,[2,2]);
    ctx.arenaSquadTimeUp();assert.equal(ends[0].winner,list[1]);assert.equal(ends[0].reason,'timed');assert.match(ends[0].text,/Azules · 3 K\.O\./);
    list[3].kills=1;ctx.arenaSquadTimeUp();assert.equal(ends[1].winner,null);
});
test('the names of the teams are in the eight languages',()=>{
    const {ctx}=arena([]);for(const lang of ['es','en','fr','de','zh','ja','pt','it']){ctx.currentLanguage=lang;for(const side of ['blue','red','green','yellow']){assert.ok(ctx.arenaSquadName(side));assert.ok(ctx.arenaSquadWins(side).includes(ctx.arenaSquadName(side)));}}
});
test('Rotar: Smash comes with half of the fighters left and the size keeps the number of fighters',()=>{
    const {ctx}=arena([]);assert.deepEqual([3,4,6,8,12].map(n=>ctx.arenaSquadSmashAt(n)),[2,3,3,4,6]);
    ctx.arenaSquads.size='2x3';assert.deepEqual([2,4,6,8,9,12,16].map(n=>ctx.arenaSquadSizeFor(n)),['2x2','2x2','2x3','2x4','2x4','2x6','2x6']);
    ctx.arenaSquads.size='4x3';assert.equal(ctx.arenaSquadSizeFor(12),'4x3','four teams are also twelve');
});
