import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const engine=(await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8')).replaceAll('\r\n','\n');
const engineFn=name=>{const m=engine.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));assert.ok(m,name);return m[0];};
const FLOOR=540*.79;
function knockedOut(activeMode,victim,killerX,{hole=null}={}){
    const effects=[],ctx=vm.createContext({activeMode,WORLD_W:960,WORLD_H:540,STAGE_LEFT:125,STAGE_RIGHT:835,
        arenaCombatRules:{finisher:'ko'},arenaFighterSkin:()=>0,arenaFighterLook:()=>0,addActiveEffect:e=>effects.push(e),
        smashPlatforms:[{xPct:.60,yPct:.63,wPct:.24}],
        getIsometricArenaPosition:f=>({outside:Math.hypot((f.x-480)/451.2,(f.y+f.radius*.85-302.4)/172.8)>1||!!hole&&f.x>hole[0]&&f.x<hole[1]}),
        victim:{id:1,radius:17.5,facing:1,z:0,fallDrop:0,...victim},killer:{id:2,x:killerX}});
    vm.runInContext(engine.match(/const ARENA_KO_FLY=.*\n/)[0]+['arenaFinisherStyle','arenaKoFloors','arenaKoDownPath','spawnArenaKoBody'].map(engineFn).join('')+'spawnArenaKoBody(victim,killer);',ctx);
    return {fx:effects[0],at:u=>ctx.arenaKoDownPath(effects[0],u)};
}
const ground=y=>({y:y-17.5,onGround:true});

test('v1.53.1 a knocked out body that leaves the stage keeps falling, in the 1v1, Smash and the arena',()=>{
    const cases={
        'edge of the 1v1':knockedOut('1v1',{x:800,...ground(FLOOR)},750),
        'left edge':knockedOut('1v1',{x:160,...ground(FLOOR)},210),
        'over the abyss':knockedOut('1v1',{x:900,y:320,onGround:false},850),
        'edge of Smash':knockedOut('smash',{x:820,...ground(FLOOR)},770),
        'rim of the arena':knockedOut('iso',{x:900,y:300,onGround:true},850),
        'outside the arena':knockedOut('iso',{x:950,y:300,onGround:false},900),
        'already below the rim':knockedOut('iso',{x:480,y:300,fallDrop:40,onGround:false},430),
        'a hole in the floor':knockedOut('iso',{x:480,y:300,onGround:true},430,{hole:[540,720]}),
    };
    for(const [name,{fx,at}] of Object.entries(cases)){
        assert.equal(fx.falls,true,name);
        for(let u=40;u<120;u++)assert.ok(at(u+1).air&&at(u+1).y>at(u).y,name+' stops at '+u);
        assert.ok(at(90).y>fx.ground+500,name);
    }
});

test('v1.53.1 with floor under it the body still bounces once and lies down on it',()=>{
    for(const [name,body,floor] of [['1v1',knockedOut('1v1',{x:480,...ground(FLOOR)},430),FLOOR],
        ['falling onto the stage',knockedOut('1v1',{x:480,y:200,onGround:false},430),FLOOR],
        ['on a platform',knockedOut('smash',{x:620,...ground(540*.63)},570),540*.63],
        ['from a platform to the stage',knockedOut('smash',{x:600,...ground(540*.63)},650),FLOOR],
        ['arena',knockedOut('iso',{x:480,y:300,onGround:true},430),317.5]]){
        const end=body.at(115);assert.equal(body.fx.falls,false,name);assert.equal(end.air,false,name);
        assert.ok(Math.abs(end.y-floor)<.001,name+' '+end.y);assert.ok(end.rest>0);
        for(let u=0;u<120;u+=.5)assert.ok(body.at(u).y<=floor+.001,name+' goes through the floor');
    }
});

test('v1.53.1 the slow motion of the last K.O. does not hold a falling body in the air',()=>{
    assert.match(engine,/effect\.falls \? Math\.max\(dt, \.7\) : dt/);
    // 2.6 s until the podium: at the slowest pace the body is long gone below the screen.
    const {at}=knockedOut('1v1',{x:900,y:320,onGround:false},850);
    assert.ok(at(2.6*60*.7-5).y>540+200);
});
