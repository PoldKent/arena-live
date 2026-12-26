import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const engine=await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8');
const engineFn=name=>{const m=engine.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));assert.ok(m,name);return m[0];};
const place=(activeMode,me,others=[],outside=()=>false)=>{
    const f={id:1,radius:17.5,vx:9,vy:9,fallDrop:80,ledgeHang:1,shieldTimer:110,...me};
    const ctx=vm.createContext({activeMode,f,fighters:[f,...others],WORLD_W:960,WORLD_H:540,STAGE_LEFT:125,STAGE_RIGHT:835,
        ISOMETRIC_ARENA:{centerX:480,centerY:302.4,radiusX:451.2,radiusY:172.8},getIsometricArenaPosition:f=>({outside:outside(f)})});
    vm.runInContext(engine.match(/const ARENA_RETURN=.*\n/)[0]+engineFn('arenaPlaceReturning')+'arenaPlaceReturning(f);',ctx);
    return f;
};

test('v1.46 a new life starts at the top centre in Smash and in the arena, protected and with nothing left of the fall',()=>{
    for(const mode of ['smash','iso']){
        const f=place(mode,{x:900,y:700});
        assert.equal(f.x,480);assert.equal(f.respawnSafe,150);
        assert.ok(f.y-f.z<=60,mode+' starts high');assert.equal(f.vx||f.vy||f.fallDrop||f.ledgeHang||f.shieldTimer,0);
    }
});

test('v1.46 several fighters back at once fall side by side',()=>{
    const others=[{respawnSafe:150},{respawnSafe:150}];
    assert.equal(place('smash',{},others.slice(0,1)).x,434);assert.equal(place('smash',{},others).x,526);
    assert.equal(place('smash',{},[{respawnSafe:20},{eliminated:true,respawnSafe:150}]).x,480);
    const crowd=Array.from({length:40},()=>({respawnSafe:150}));
    for(let n=0;n<40;n++){const x=place('smash',{},crowd.slice(0,n)).x;assert.ok(x>200&&x<760,String(x));}
});

test('v1.46 in the 1v1 it comes back across the screen from the rival, inside the stage and facing them',()=>{
    for(const x of [60,133,300,480,481,700,827,900]){
        const f=place('1v1',{},[{x}]);
        assert.ok(f.x>=125&&f.x<=835,String(f.x));assert.equal(Math.sign(x-f.x),f.facing);
        assert.ok(Math.abs(f.x-x)>=200,'far from the rival');
        if(x>=155&&x<=805)assert.equal(Math.abs(f.x-x),210,'within the duel camera');
    }
});

test('v1.46 an open floor tile in the middle is avoided',()=>{
    const hole=f=>Math.hypot((f.x-480)/451.2,(f.y+17.5*.85-302.4)/172.8)<.2,f=place('iso',{},[],hole);
    assert.equal(hole(f),false);
});

test('v1.46 nothing can target or damage a fighter that has just come back, and it can fight',()=>{
    const ctx=vm.createContext({arenaDoubleKO:null});vm.runInContext(engineFn('canFighterAttack'),ctx);
    const can=(a,b)=>vm.runInContext('canFighterAttack(a,b)',Object.assign(ctx,{a,b})),fresh={id:1,respawnSafe:150},other={id:2,respawnSafe:0};
    assert.equal(can(other,fresh),false);assert.equal(can(fresh,other),true);fresh.respawnSafe=0;assert.equal(can(other,fresh),true);
    assert.match(engine,/if\(target\.eliminated\|\|target\.respawnSafe>0\|\|/);
    assert.match(engine,/if \(f\.respawnSafe > 0\) f\.respawnSafe--;/);
    assert.match(engine,/if \(gameState === 'COMBAT'\) arenaPlaceReturning\(existing\);/,'a viewer who returns with !jugar too');
});
