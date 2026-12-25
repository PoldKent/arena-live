import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const source=await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8');

// Run the real v0.53 progression block from the engine with small stand-ins for the rest of the game.
function progressContext({gameState='COMBAT',ranks=true}={}){
    const start=source.indexOf('        // --- v0.53 · Every active minute pays');
    const endMarker='        function applyArenaPendingSurprises(){';
    const end=source.indexOf('\n        }\n',source.indexOf(endMarker))+11;
    assert.ok(start>0&&end>start,'progression block is missing');
    const state={sounds:[],tickers:[],floats:[],report:{activeMinutes:0,rankUps:0,surprises:0},focus:0,spot:0,persisted:0};
    const profiles=new Map();
    const ctx=vm.createContext({
        state,currentLanguage:'es',gameState,koSequenceActive:false,
        arenaEngage:{ranks},arenaCalm:{},manualSpectatorIdentity:null,ARENA_MAX_ACTIVE_MINUTES:100000,PLATFORMS:{tiktok:{icon:'🎵'}},
        viewerProfiles:profiles,fighters:[],
        normalizeChatUsername:n=>String(n).trim(),
        isBuiltInSpectatorBot:n=>n==='@ArenaBot',
        viewerIdentityKey:(n,p='tiktok')=>p+':'+String(n).toLowerCase(),
        rememberViewerProfile:(n,p='tiktok')=>{const row={name:n,platformKey:p,minutes:0};profiles.set(p+':'+n.toLowerCase(),row);return row;},
        persistViewerProfiles:()=>{state.persisted++;},
        bumpArenaReport:key=>{state.report[key]++;},
        getFighterDisplayName:f=>f.name,
        pushArenaTicker:item=>{state.tickers.push(item);return true;},
        spawnFloatingText:(x,y,text)=>{state.floats.push(text);},
        arenaSpotlight:()=>{state.spot++;return true;},
        arenaFocusCamera:()=>{state.focus++;},
        arenaFighterIsBot:f=>f.name==='@ArenaBot',
        arenaRandom:()=>0,
        playSound:type=>{state.sounds.push(type);}
    });
    vm.runInContext(source.slice(start,end)+
        ';globalThis.api={noteArenaActivity,arenaProgressBadge,applyArenaPendingSurprises,arenaRankIndex,arenaActivity,ARENA_RANKS,ARENA_SURPRISES,ARENA_PROGRESS_COPY,ARENA_ACTIVE_MINUTE_MS,ARENA_STREAK_GAP_MS};',ctx);
    return {ctx,api:ctx.api,state,profiles};
}
const fighter=(name,extra={})=>({name,platformKey:'tiktok',platform:{icon:'🎵'},x:0,y:0,hp:50,maxHp:100,energy:0,shieldTimer:0,shieldHP:0,eliminated:false,...extra});
const MIN=60000;

test('the first action starts the clock and each later active minute pays once',()=>{
    const {api,state}=progressContext();
    assert.equal(api.noteArenaActivity('@fan','tiktok',0).credited,false);
    assert.equal(api.noteArenaActivity('@fan','tiktok',30000).credited,false,'half a minute is not a minute');
    assert.equal(api.noteArenaActivity('@fan','tiktok',MIN).credited,true);
    assert.equal(api.noteArenaActivity('@fan','tiktok',MIN+5000).credited,false,'spamming inside the minute pays nothing more');
    assert.equal(api.noteArenaActivity('@fan','tiktok',2*MIN).credited,true);
    assert.equal(state.report.activeMinutes,2);
});

test('ranks climb with saved minutes and are announced',()=>{
    const {api,state,profiles}=progressContext();
    assert.equal(JSON.stringify(api.ARENA_RANKS.map(r=>r.min)),'[0,2,5,10,20]');
    for(const [n,i] of [[0,0],[1,0],[2,1],[5,2],[10,3],[20,4],[999,4]])assert.equal(api.arenaRankIndex(n),i,String(n));
    for(let m=0;m<=2;m++)api.noteArenaActivity('@fan','tiktok',m*MIN);
    assert.equal(profiles.get('tiktok:@fan').minutes,2);
    assert.equal(state.report.rankUps,1);assert.ok(state.sounds.includes('rankup'));
    assert.match(state.tickers.at(-1).text,/Bronce/);
    assert.ok(state.persisted>=2,'minutes are saved for the next LIVE');
});

test('the 🔥 streak goes out after a silence and the clock starts again',()=>{
    const {api,ctx}=progressContext();
    const f=fighter('@fan');ctx.fighters.push(f);
    for(let m=0;m<=3;m++)api.noteArenaActivity('@fan','tiktok',m*MIN);
    assert.equal(api.arenaActivity.get('tiktok:@fan').streak,3);
    const late=3*MIN+api.ARENA_STREAK_GAP_MS+1;
    assert.equal(api.noteArenaActivity('@fan','tiktok',late).credited,false,'coming back needs a new full minute');
    assert.equal(api.arenaActivity.get('tiktok:@fan').streak,0);
    assert.equal(api.noteArenaActivity('@fan','tiktok',late+MIN).credited,true);
    assert.equal(api.arenaActivity.get('tiktok:@fan').streak,1);
});

test('a surprise lands in combat and stays small',()=>{
    const {api,ctx,state}=progressContext();
    const f=fighter('@fan');ctx.fighters.push(f);
    api.noteArenaActivity('@fan','tiktok',0);api.noteArenaActivity('@fan','tiktok',MIN);
    assert.equal(state.report.surprises,1);assert.ok(state.sounds.includes('surprise'));
    assert.equal(f.shieldHP,25,'arenaRandom 0 picks the shield');
    assert.ok(f.shieldTimer>0&&f.shieldTimer<=360);
    assert.ok(state.floats.some(t=>t.includes('🔥1')&&t.includes('Escudo')));
});

test('outside combat the surprise waits for the next round',()=>{
    const {api,ctx,state}=progressContext({gameState:'LOBBY'});
    const f=fighter('@fan');ctx.fighters.push(f);
    api.noteArenaActivity('@fan','tiktok',0);api.noteArenaActivity('@fan','tiktok',MIN);
    assert.equal(state.report.surprises,0);assert.ok(!state.sounds.includes('surprise'));
    assert.equal(api.arenaActivity.get('tiktok:@fan').pending,'shield');
    ctx.gameState='COMBAT';
    assert.equal(api.applyArenaPendingSurprises(),1);
    assert.equal(f.shieldHP,25);
    assert.equal(api.arenaActivity.get('tiktok:@fan').pending,null);
});

test('the name tag shows rank and live streak, never for bots',()=>{
    const {api,ctx}=progressContext();
    const f=fighter('@fan');ctx.fighters.push(f);
    for(let m=0;m<=5;m++)api.noteArenaActivity('@fan','tiktok',m*MIN);
    const now=Date.now();api.arenaActivity.get('tiktok:@fan').lastActiveAt=now;
    assert.equal(api.arenaProgressBadge(f),'🥈🔥5');
    api.arenaActivity.get('tiktok:@fan').lastActiveAt=now-api.ARENA_STREAK_GAP_MS-1;
    assert.equal(api.arenaProgressBadge(f),'🥈','a cold streak hides the flame');
    assert.equal(api.noteArenaActivity('@ArenaBot','tiktok',0),null);
});

test('the option can be switched off and every language has the texts',()=>{
    const {api}=progressContext({ranks:false});
    assert.equal(api.noteArenaActivity('@fan','tiktok',0),null);
    assert.equal(api.arenaProgressBadge(fighter('@fan')),'');
    for(const [lang,copy] of Object.entries(api.ARENA_PROGRESS_COPY)){
        assert.equal(copy.ranks.length,api.ARENA_RANKS.length,lang);
        for(const kind of api.ARENA_SURPRISES)assert.ok(copy.surprise[kind],lang+' '+kind);
        for(const key of ['rankUp','minute','nextRound','lobbyHint','ranksOpt'])assert.ok(copy[key],lang+' '+key);
    }
    assert.equal(Object.keys(api.ARENA_PROGRESS_COPY).sort().join(),'de,en,es,fr,it,ja,pt,zh');
});

test('surprises stay below the smallest gift and gifts give no extra minutes',()=>{
    assert.match(source,/kind==='shield'\)\{f\.shieldTimer=Math\.max\(f\.shieldTimer,360\);f\.shieldHP=Math\.min\(180,\(f\.shieldHP\|\|0\)\+25\);\}/);
    assert.match(source,/kind==='power'\)\{f\.energy=Math\.min\(100,\(Number\(f\.energy\)\|\|0\)\+35\);\}/);
    const support=source.slice(source.indexOf('            support({ eventType'),source.indexOf('            // Room entries are greeted'));
    assert.doesNotMatch(support,/noteArenaActivity/,'gifts do not count as active minutes by themselves');
    assert.match(source,/joinOnTap\(\{ username = '', platformKey = 'tiktok' \} = \{\}\) \{\n\s+if \(platformKey === 'tiktok' && typeof username === 'string' && \/\^@\[a-zA-Z0-9_\.-\]\{1,24\}\$\/\.test\(username\)\) noteArenaActivity\(username, platformKey\);/);
});
