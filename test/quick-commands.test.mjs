import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const source=await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');

// Run the real command tables and parser from the engine, without a browser.
function commandContext(){
    const start=source.indexOf('        const CLASS_COMMANDS = Object.freeze({');
    const endMarker='        function getMatchedSkillCommand(value) {';
    const end=source.indexOf('\n        }\n',source.indexOf(endMarker))+11;
    assert.ok(start>0&&end>start,'command block is missing');
    const teams=source.match(/        const ARENA_TEAM_PATTERN=.*\n        const ARENA_RED_WORDS=.*\n/);
    assert.ok(teams,'team pattern is missing');
    const ctx=vm.createContext({currentLanguage:'es'});
    vm.runInContext(source.slice(start,end)+teams[0]+
        ';globalThis.api={canonicalizeChatCommandText,isArenaPowerRequest,getMatchedSkillCommand,ARENA_TEAM_PATTERN,ARENA_RED_WORDS,CLASS_SELECTION_COMMANDS};',ctx);
    return ctx.api;
}

test('one letter, with no "!", picks each class',()=>{
    const api=commandContext();
    const expected={g:'kame',s:'ninja',t:'titan',z:'trueno',e:'esmeralda',b:'bushido',c:'guardian'};
    for(const [letter,classKey] of Object.entries(expected)){
        for(const typed of [letter,letter.toUpperCase(),' '+letter+' ']){
            assert.equal(api.CLASS_SELECTION_COMMANDS[api.canonicalizeChatCommandText(typed)],classKey,typed);
        }
    }
});

test('"P" asks for the sender\'s own power, also repeated',()=>{
    const api=commandContext();
    for(const typed of ['p','P','pp','PPP','!poder','!power'])assert.equal(api.canonicalizeChatCommandText(typed),'!poder',typed);
    assert.equal(api.isArenaPowerRequest('!poder'),true);
    assert.equal(api.isArenaPowerRequest(api.canonicalizeChatCommandText('!kame')),true,'named powers still work');
});

test('only a message that is exactly the letter counts',()=>{
    const api=commandContext();
    for(const typed of ['go','gg','hola','es','te','pe','ppppppppp','sí','e e'])
        assert.ok(!api.canonicalizeChatCommandText(typed).startsWith('!'),typed);
});

test('the "!" commands keep working',()=>{
    const api=commandContext();
    assert.equal(api.canonicalizeChatCommandText('!guerrero'),'!guerrero');
    assert.equal(api.canonicalizeChatCommandText('!ninja'),'!shinobi');
    assert.equal(api.getMatchedSkillCommand('!onda'),'!kame');
    assert.equal(api.getMatchedSkillCommand('!esfera'),'!rasen');
    assert.equal(api.getMatchedSkillCommand('!kamehameha'),null,'no franchise names');
    assert.equal(api.canonicalizeChatCommandText('!jugar'),'!jugar');
});

test('"R" and "A" pick a side, and the words still work',()=>{
    const api=commandContext();
    const side=text=>{const m=text.trim().match(api.ARENA_TEAM_PATTERN);return m?(api.ARENA_RED_WORDS.has((m[1]||m[2]).toLocaleLowerCase())?'red':'blue'):null;};
    assert.equal(side('r'),'red');assert.equal(side('R'),'red');
    assert.equal(side('a'),'blue');assert.equal(side('A'),'blue');
    assert.equal(side('!rojo'),'red');assert.equal(side('!azul'),'blue');
    assert.equal(side('ra'),null);assert.equal(side('hola'),null);
});

test('letters do not clash with each other or with votes',()=>{
    const letters=['g','s','t','z','e','b','c','p','r','a'];
    assert.equal(new Set(letters).size,letters.length);
    for(const vote of ['1','2'])assert.ok(!letters.includes(vote));
});

test('both captures show the letters and the quick support',()=>{
    const guides=[...html.matchAll(/<aside id="arenaAudienceGuide(?:16|9)"[\s\S]*?<\/aside>/g)];
    assert.equal(guides.length,2);
    for(const code of ['G','S','T','Z','E','B','C','P'])assert.ok(guides.every(g=>g[0].includes('<code>'+code+'</code>')),code);
    assert.match(source,/fallen:'fuera · escribe \+ para ayudar'/);
    assert.match(source,/teamsHint:'Bando: R rojo · A azul'/);
    assert.match(source,/function pickArenaQuickSupportTarget\(identity\)/);
});
