import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import '../engine/arena-core.js';
import {arenaLink} from './arena-link.mjs';

const source=await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8');
function sourceFunction(name){
    const match=source.match(new RegExp('        function '+name+'\\([\\s\\S]*?\\n        }\\n'));
    assert.ok(match,'Missing canonical function: '+name);
    return match[0];
}
test('free round joins remain open outside duel; timed expiration and 1v1 lock',()=>{
    const ctx=vm.createContext({arenaLink,gameState:'COMBAT',activeMode:'smash',rejoinRuleMode:'free',matchTimeSeconds:0,koSequenceActive:false,arenaDoubleKO:null});
    vm.runInContext(sourceFunction('arenaEntryLocked'),ctx);
    assert.equal(ctx.arenaEntryLocked(false),false);
    ctx.activeMode='1v1';assert.equal(ctx.arenaEntryLocked(false),true);
    assert.equal(ctx.arenaEntryLocked(true),true);
    ctx.activeMode='iso';ctx.rejoinRuleMode='3_lives';assert.equal(ctx.arenaEntryLocked(false),false);
    ctx.rejoinRuleMode='timed';assert.equal(ctx.arenaEntryLocked(false),true);
    ctx.matchTimeSeconds=10;assert.equal(ctx.arenaEntryLocked(false),false);
    ctx.gameState='VICTORY';assert.equal(ctx.arenaEntryLocked(false),true);
});
test('AI melee chooses up, down, the facing diagonals and falls back to forward',()=>{
    const ctx=vm.createContext({arenaLink,activeMode:'smash'});
    vm.runInContext(sourceFunction('arenaChooseMeleeAim'),ctx);
    const f={x:0,y:100,radius:17.5,facing:1};
    assert.equal(ctx.arenaChooseMeleeAim(f,{x:10,y:35},55),'up');
    assert.equal(ctx.arenaChooseMeleeAim(f,{x:10,y:165},55),'down');
    assert.equal(ctx.arenaChooseMeleeAim(f,{x:120,y:35},55),'forward');
    assert.equal(ctx.arenaChooseMeleeAim(f,{x:40,y:60},55),'upForward');
    assert.equal(ctx.arenaChooseMeleeAim(f,{x:40,y:140},55),'downForward');
    f.facing=-1;assert.equal(ctx.arenaChooseMeleeAim(f,{x:40,y:60},55),'up');
    ctx.activeMode='iso';f.facing=1;assert.equal(ctx.arenaChooseMeleeAim(f,{x:40,y:60},55),'up');
});
test('downward floor bounce hits one grounded opponent per side',()=>{
    const fighter={id:'a',x:480,y:408,radius:17.5,z:0,fallDrop:0,onGround:true};
    const targets=[
        {id:'L',x:430,y:408,radius:17.5,onGround:true},
        {id:'LL',x:390,y:408,radius:17.5,onGround:true},
        {id:'R',x:515,y:408,radius:17.5,onGround:true},
        {id:'RR',x:560,y:408,radius:17.5,onGround:true},
        {id:'air',x:490,y:250,radius:17.5,onGround:false}
    ];
    const ctx=vm.createContext({arenaLink,WORLD_H:540,STAGE_LEFT:100,STAGE_RIGHT:860,activeMode:'smash',
        fighters:[fighter,...targets],canFighterAttack:(a,b)=>a!==b&&!b.eliminated});
    vm.runInContext(sourceFunction('arenaGroundBounceTargets'),ctx);
    assert.deepEqual(Array.from(ctx.arenaGroundBounceTargets(fighter,null,50),x=>x.id),['L','R']);
    targets[0].x=420;targets[1].x=380;targets[2].x=540;targets[3].x=600;
    assert.equal(ctx.arenaGroundBounceTargets(fighter,null,50).length,0,'v1.29: it reaches no farther than a punch');
    targets[0].x=430;targets[2].x=515;
    assert.deepEqual(Array.from(ctx.arenaGroundBounceTargets(fighter,targets[0],50),x=>x.id),['R'],
        'a direct grounded hit already uses the left-side damage slot');
    fighter.y=240;assert.equal(ctx.arenaGroundBounceTargets(fighter,null,50).length,0);
});
test('simultaneous mutual basics clash with no mutual damage and both recoil',()=>{
    const a={id:'a',x:400,y:400,vx:0,vy:0,onGround:true},b={id:'b',x:440,y:400,vx:0,vy:0,onGround:true};
    const c={id:'c',x:550,y:400,vx:0,vy:0,onGround:true},damage=[];
    const ctx=vm.createContext({arenaLink,pendingMeleeAttacks:[
      {attacker:a,hits:[{target:b,aim:'forward'}],damage:12,isCrit:false},
      {attacker:b,hits:[{target:a,aim:'forward'}],damage:12,isCrit:false},
      {attacker:c,hits:[{target:a,aim:'forward'}],damage:12,isCrit:false}
    ],specialCastHits:new Map(),gameState:'COMBAT',koSequenceActive:false,arenaCombatRules:{knockback:1},
      ARENA_GROUND_JUMP_IMPULSE:9.4,activeMode:'smash',canFighterAttack:(a,b)=>a!==b,arenaComboOn:true,ARENA_COMBO:{clashPush:.5},ARENA_ENERGY:{hit:7,chainHit:3},
      applyDamage:(target,amount,attacker)=>damage.push([attacker.id,target.id,amount]),
      arenaDamageAim:aim=>aim,arenaComboImpact:()=>{},spawnFloatingText:()=>{},playSound:()=>{}});
    vm.runInContext(sourceFunction('resolveMeleeAttacks'),ctx);
    ctx.resolveMeleeAttacks(); // Define then actually invoke the isolated combat function.
    assert.deepEqual(damage,[['c','a',12]]);
    assert.ok(a.vx<0&&b.vx>0);
    assert.ok(!(a.vy<0)&&!(b.vy<0),'v0.85: a clash no longer lifts either fighter');
    assert.equal(ctx.pendingMeleeAttacks.length,0);
});
test('a special beats a basic thrown at its caster in the same tick',()=>{
    const caster={id:'k',x:400,y:400},victim={id:'v',x:440,y:400},bystander={id:'z',x:480,y:400};
    const other={id:'o',x:300,y:400},damage=[],texts=[];
    const specialCastHits=new Map([['v',new Set(['k'])]]);
    const ctx=vm.createContext({arenaLink,pendingMeleeAttacks:[
      // The victim swings back at the caster and also bounces onto a bystander: cancelled whole.
      {attacker:victim,hits:[{target:caster,aim:'forward'},{target:bystander,aim:'groundBounce'}],damage:12,isCrit:false},
      // A basic from someone the special did not reach still lands on the caster.
      {attacker:other,hits:[{target:caster,aim:'forward'}],damage:9,isCrit:false},
      // A basic from the victim's neighbour against a third fighter is unaffected.
      {attacker:bystander,hits:[{target:other,aim:'forward'}],damage:7,isCrit:false}
    ],specialCastHits,gameState:'COMBAT',koSequenceActive:false,arenaCombatRules:{knockback:1},
      ARENA_GROUND_JUMP_IMPULSE:9.4,activeMode:'smash',canFighterAttack:(a,b)=>a!==b,
      applyDamage:(target,amount,attacker)=>damage.push([attacker.id,target.id,amount]),
      ARENA_ENERGY:{hit:7,chainHit:3},arenaDamageAim:aim=>aim,arenaComboImpact:()=>{},spawnFloatingText:(x,y,text)=>texts.push(text),playSound:()=>{}});
    vm.runInContext(sourceFunction('resolveMeleeAttacks'),ctx);
    ctx.resolveMeleeAttacks();
    assert.deepEqual(damage,[['o','k',9],['z','o',7]]);
    assert.deepEqual(texts,['✨ ¡ESPECIAL GANA!']);
    assert.equal(specialCastHits.size,0,'special hits are consumed every tick');
});
test('special clash bookkeeping only records fired fighter powers',()=>{
    assert.match(source,/try\{arenaSpecialCaster=f;executeFighterSkill\(f,skillToFire\);\}\s*finally\{arenaSpecialCaster=null;/);
    assert.match(source,/attackType === 'special' && attacker && attacker === arenaSpecialCaster/);
    assert.match(source,/pendingMeleeAttacks\.length=0;specialCastHits\.clear\(\);/);
});
test('life reset cooldown and canonical tick integration stay synchronized',()=>{
    const f={maxHp:180,maxJumps:2};
    globalThis.ArenaCore.resetLife(f);assert.equal(f.attackCooldown,6);
    assert.match(source,/attacker\.attackCooldown=attacker\.berserkTimer>0\?4:arenaComboOn&&[^;]*\?ARENA_COMBO\.cooldown:6;/);
    assert.match(source,/resolveMeleeAttacks\(\);\s*\/\/ Update Smart/);
});

test('v0.74 Jugar ahora: no push on your fighter at the start, much less push on you, bots push each other a bit less',()=>{
    const fn=sourceFunction('arenaPlayKnockbackScale');
    const run=(state,target)=>{const ctx=vm.createContext({arenaLink,...state});vm.runInContext(fn,ctx);return ctx.arenaPlayKnockbackScale(target);};
    const you={isStreamer:true},bot={isStreamer:false};
    const base={activeMode:'1v1',arenaPlayGameActive:()=>true,arenaSimulationTick:100,arenaPlayGraceUntil:340,arenaPlayAliveCount:()=>12};
    assert.equal(run(base,you),0);
    assert.equal(run(base,bot),0.75);
    assert.equal(run({...base,activeMode:'smash'},bot),1,'v1.29: on the Smash stage a bot flies as far as anyone');
    assert.equal(run({...base,arenaSimulationTick:800},you),0.2);
    assert.equal(run({...base,arenaSimulationTick:800,arenaPlayAliveCount:()=>4},you),0.3);
    assert.equal(run({...base,arenaSimulationTick:800,arenaPlayAliveCount:()=>2},you),0.4);
    assert.equal(run({...base,arenaPlayGameActive:()=>false},you),1);
    assert.equal(run({...base,arenaPlayGameActive:()=>false},bot),1);
    assert.match(source,/const ARENA_PLAY_GRACE_TICKS=720;/);
    assert.match(source,/arenaPlayGraceUntil = arenaPlayGameActive\(\) \? arenaSimulationTick \+ ARENA_PLAY_GRACE_TICKS : 0;/);
    assert.match(source,/arenaCombatRules\.knockback>0&&playPushScale>0/);
    assert.match(source,/a\.vx=direction\*push\*pushScale\(a\)/);
});

test('v0.74 Jugar ahora: bot hits on your fighter count less the more fighters are alive',()=>{
    const fn=sourceFunction('arenaPlayDamageScale');
    const run=alive=>{const ctx=vm.createContext({arenaLink,arenaPlayAliveCount:()=>alive});vm.runInContext(fn,ctx);return ctx.arenaPlayDamageScale();};
    assert.deepEqual([12,9,8,6,5,3,2].map(run),[0.4,0.4,0.5,0.5,0.6,0.6,0.7]);
    assert.match(source,/amount = Math\.max\(1, Math\.round\(amount \* arenaPlayDamageScale\(\)\)\);/);
});

test('v0.74 fair turns: fighters move in alternating order each tick',()=>{
    assert.match(source,/const arenaTickOrder=\(arenaSimulationTick&1\)\?fighters\.slice\(\)\.reverse\(\):fighters;\s*for \(const f of arenaTickOrder\) \{/);
});

test('v0.74 a big gift gives 5 s of fury and 35 % of life back, not a full heal',()=>{
    assert.match(source,/f\.berserkTimer = Math\.max\(f\.berserkTimer, 300\);\s*f\.hp = Math\.min\(f\.maxHp, f\.hp \+ Math\.round\(f\.maxHp \* 0\.35\)\);/);
    assert.doesNotMatch(source,/f\.hp = f\.maxHp;\s*f\.energy = 100;\s*f\.shieldTimer/);
});

test('v0.69 Jugar ahora: the camera keeps your fighter in view with any number of fighters',()=>{
    assert.match(source,/if\(you\)\{const lean=alive\.length>=6\?\.7:\.5;/);
    assert.match(source,/Math\.max\(you \? WORLD_H \* 0\.2 : WORLD_H \* 0\.45, focusY\)/);
    assert.match(source,/you\.y-\(you\.z\|\|0\)-you\.radius\*2<bounds\.top/);
});
