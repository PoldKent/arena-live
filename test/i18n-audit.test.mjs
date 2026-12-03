import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const source=await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
function sourceFunction(name){
    const match=source.match(new RegExp('        function '+name+'\\([\\s\\S]*?\\n        }\\n'));
    assert.ok(match,'Missing canonical function: '+name);
    return match[0];
}
function auditRows(){
    const start=source.indexOf('const UI_AUDIT_PHRASES = [');
    const end=source.indexOf('        ];',start);
    assert.ok(start>0&&end>start,'UI_AUDIT_PHRASES table is missing');
    return JSON.parse('['+source.slice(source.indexOf('[',start)+1,end).trim().replace(/,\s*$/,'')+']');
}

test('phrases never match inside a longer word and keep the original capitalisation',()=>{
    const ctx=vm.createContext({});
    vm.runInContext("function escapeRegExp(value) { return value.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&'); }"+sourceFunction('i18nPhrasePattern')+sourceFunction('matchI18nCase'),ctx);
    const golpe=ctx.i18nPhrasePattern('golpe');
    assert.equal('Desliza · golpear'.replace(golpe,'Attack'),'Desliza · golpear','"golpe" must not rewrite "golpear"');
    assert.equal('Golpe básico'.replace(golpe,'Attack'),'Attack básico');
    assert.equal(ctx.i18nPhrasePattern('⚔ ¡REVANCHA!').test('⚔ ¡REVANCHA!'),true,'phrases that start with symbols still match');
    assert.equal(ctx.matchI18nCase('Pruebas','pruebas','tests','en'),'Tests');
    assert.equal(ctx.matchI18nCase('PRUEBAS','pruebas','tests','en'),'TESTS');
    assert.equal(ctx.matchI18nCase('pruebas','pruebas','Tests','de'),'Tests','intentional capitals (German nouns) stay');
    assert.equal(ctx.matchI18nCase('LOBBY ABIERTO','LOBBY ABIERTO','OPEN LOBBY','en'),'OPEN LOBBY');
    assert.equal(ctx.matchI18nCase('Pruebas','pruebas','测试','zh'),'测试');
});

test('audit phrase rows are complete in eight languages and leave no Spanish behind',()=>{
    const rows=auditRows();
    assert.ok(rows.length>=250,'expected the full audit table, got '+rows.length);
    const spanish=/\b(el|las|del|para|con|una|sus|pruebas|jugador|partida|ajustes|desconectado|interacciones|elige|después)\b|[¡¿]/iu;
    const seen=new Set();
    for(const row of rows){
        assert.equal(row.length,8,'row must have es,en,fr,de,zh,ja,pt,it: '+row[0]);
        assert.ok(!seen.has(row[0]),'duplicate source: '+row[0]);seen.add(row[0]);
        for(const value of row)assert.ok(typeof value==='string'&&value.trim(),'empty translation for '+row[0]);
        for(const [index,language] of [[1,'en'],[3,'de'],[4,'zh'],[5,'ja']])assert.doesNotMatch(row[index],spanish,`${language} still Spanish: ${row[index]}`);
    }
});

test('audience-facing capture copy has whole-sentence translations',()=>{
    const sources=new Set(auditRows().map(row=>row[0]));
    for(const phrase of ['¡ESTÁS A UN MENSAJE DE PELEAR!','Elige tu clase y usa su poder escribiendo:','PARA UNIRTE!',
        'en el LIVE de TikTok para unirte a la arena, incluso si ya empezó la pelea!','Después elige tu clase y activa sus poderes con los comandos de arriba.',
        '¡TÚ PUEDES PELEAR!','¡CAMPEÓN DE LA ARENA!','RESULTADO FINAL','Nueva partida en'])assert.ok(sources.has(phrase),'missing capture phrase: '+phrase);
});

test('interface fixes from the 0.44 audit stay in place',async()=>{
    assert.doesNotMatch(html,/<nav id="arenaTestCenter"[^>]*data-no-translate/,'the test center must use the shared translation pass');
    assert.match(html,/#arenaSettingsTabs \{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(96px,1fr\)\)/,'settings tabs wrap to the available width');
    assert.match(html,/@container \(max-width:200px\)\{#viewport9x16 #killFeed9,#viewport9x16 \.hud-glass\{display:none!important\}\}/);
    assert.doesNotMatch(html,/clamp\([0-9.]+px, ?-?[0-9.]+cqw/,'every HUD font floor must shrink with very small previews');
    assert.match(html,/aria-label="Controles de teclado"/);
    assert.match(source,/document\.documentElement\.classList\.toggle\('arena-settings-open', open\);/);
    const settings=await readFile(new URL('../engine/arena-settings.js',import.meta.url),'utf8');
    assert.match(settings,/specialSource:labels\[0\]/,'the special source selector must not show an "undefined" tooltip');
});
