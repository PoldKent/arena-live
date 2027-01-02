import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const css=await readFile(new URL('../portable/mobile.css',import.meta.url),'utf8');
const runtime=await readFile(new URL('../portable/mobile-runtime.js',import.meta.url),'utf8');
const touch=await readFile(new URL('../portable/mobile-touch.js',import.meta.url),'utf8');

test('v0.40.5 uses one canonical mobile stylesheet, not stacked RC patches',()=>{
    assert.match(css,/CANONICAL MOBILE LAYOUT/);
    for(const obsolete of ['MOBILE RESTORE RC2','MOBILE RESTORE RC3','MOBILE RESTORE RC4','MOBILE RC5','NON-SHRINK MOBILE CONTRACT']){
        assert.doesNotMatch(css,new RegExp(obsolete));
    }
    assert.ok(Buffer.byteLength(css,'utf8')<65000);
});
test('the legacy operator toolbar is not mounted in the mobile controls',()=>{
    assert.match(touch,/actionLayer\.id='arenaMobileActionLayer'/);
    assert.match(touch,/actionLayer\.appendChild\(button\)/);
    assert.doesNotMatch(touch,/shelf\.appendChild\(bar\)/);
    assert.match(runtime,/\['arenaMobileActionLayer','touchControlDock'\]/);
    assert.match(css,/#arenaMobileActionLayer/);
});
test('old rectangular toolbar cannot render through player or streamer controls',()=>{
    assert.match(css,/#arenaMobileActionLayer\{[^}]*background:none!important/);
    assert.match(css,/#arenaMobileControlShelf\{[^}]*background:none!important/);
    assert.match(css,/#arenaStreamerSkillsDock\{display:none!important\}/);
    assert.match(css,/#arenaStreamerSkillsDock\{position:fixed!important/);
    assert.match(touch,/function arenaMobileBindPanelDrag/);
    assert.match(touch,/function arenaMobileInstallSettingsDragging/);
    assert.doesNotMatch(css,/#arenaMobileControlShelf #arenaHeaderActions/);
});
test('portrait game maximizes independently from all overlays',()=>{
    assert.match(runtime,/function arenaPortableFitMobileStage\(\)/);
    assert.match(runtime,/--arena-mobile-reserved-bottom','0px'/);
    assert.doesNotMatch(runtime,/viewportHeight-top-band/);
    assert.match(runtime,/const fraction=arenaPortableProfile\.mode===ARENA_MOBILE_MODES\.DIRECTOR\?\.87:\.73/);
    assert.match(css,/#card-9x16:fullscreen #viewport9x16/);
    assert.match(css,/max-height:calc\(100dvh - 54px\)!important/);
});
test('joystick can overhang the frame below the arena horizon',()=>{
    assert.match(runtime,/box\.top\+box\.height\*fraction/);
    assert.match(css,/#touchControlDock\{display:flex!important/);
    assert.match(touch,/const arenaMobileLayoutDefaults=Object\.freeze/);
    assert.match(touch,/root\.dataset\.mobileAutoSeparated='true'/);
    assert.match(css,/overflow:visible!important/);
});
test('player has four action handlers and modes stay exclusive',()=>{
    for(const name of ['arenaMobileJump','arenaMobileAttack','arenaMobilePower','arenaMobileGuard']){
        assert.ok(touch.includes("'"+name+"'"));
    }
    assert.match(css,/data-mobile-mode="director"\] #arenaMobileActionLayer\{display:none!important\}/);
    assert.match(runtime,/DIRECTOR:'director'/);
    assert.match(touch,/function arenaMobileCanControl\(\)/);
});
test('Streamer retains the original five commands and labels',()=>{
    assert.match(touch,/const source=document\.querySelector\('#arenaPanelPowers \.arena-skill-buttons'\)/);
    assert.match(touch,/dock\.appendChild\(source\)/);
    assert.match(css,/repeat\(7,minmax\(0,1fr\)\)/);
    for(let i=1;i<=5;i++)assert.ok(css.includes('>button:nth-child('+i+')'));
});
test('Streamer panel is transparent across nested backgrounds, not text',()=>{
    assert.match(touch,/max="100"/);
    assert.match(touch,/Math\.min\(100,/);
    assert.match(touch,/--arena-tests-background-alpha/);
    assert.match(css,/#arenaPortableTestHead\{[^}]*--arena-tests-background-alpha/);
    assert.match(css,/#arenaPortableTestBody\{[^}]*--arena-tests-background-alpha/);
    assert.match(css,/#arenaPortableTestDrawer input:not\(\[type=range\]\)/);
    assert.match(css,/opacity:1!important/);
});
test('test panel can be dragged, scrolled and minimized without resizing the game',()=>{
    assert.match(touch,/function arenaMobileInstallTestDragging\(drawer\)/);
    assert.match(touch,/function arenaMobilePositionTestDrawer\(\)/);
    assert.match(touch,/classList\.toggle\('is-collapsed'\)/);
    assert.match(css,/#arenaPortableTestBody\{[^}]*overflow-y:auto!important/);
    assert.match(css,/#arenaPortableTestDrawer\.is-collapsed:not\(\[hidden\]\)/);
});
test('X, same menu button and Android Back consume overlays first',()=>{
    assert.match(runtime,/button\.id='arenaMobileMenuClose'/);
    assert.match(runtime,/button\.textContent='×'/);
    assert.match(runtime,/function arenaMobileCloseTopPanel\(\)/);
    assert.match(runtime,/window\.addEventListener\('popstate'/);
    assert.match(css,/#arenaMobileMenuClose\{[^}]*justify-content:center!important/);
    assert.doesNotMatch(css,/#arenaMobileMenuClose svg/);
});
test('mobile keeps the true 9:16 game without a misleading frame-format selector',()=>{
    assert.doesNotMatch(runtime,/arenaMobileFrameGuide|arenaMobileFullscreenFormat/);
    assert.doesNotMatch(touch,/arenaMobileDisplaySettings|arenaMobileFullscreenFormat/);
    assert.doesNotMatch(css,/#arenaMobileFrameGuide:not\(\[hidden\]\)/);
    assert.match(runtime,/arenaMobileMatchShortcut/);
    assert.match(runtime,/arenaMobileProtaShortcut/);
});
test('Prota status and new-game panel remain available',()=>{
    assert.match(runtime,/playerStatus\.textContent='Anfitrión fuera de combate'/);
    assert.match(runtime,/--arena-prota-right/);
    assert.match(runtime,/arenaPortableSetupOpen/);
    assert.match(css,/arena-mobile-setup-open #arenaPortableSetup:not\(\[hidden\]\)/);
});
test('JavaScript modules have valid syntax',()=>{
    assert.doesNotThrow(()=>new Function(runtime));
    assert.doesNotThrow(()=>new Function(touch));
});

test('offline start button and form both cancel native navigation before starting',()=>{
    assert.match(runtime,/arenaPortableStart'\)\.onclick=event=>\{event\.preventDefault\(\);startPortableSession\(\)/);
    assert.match(runtime,/arenaPortableForm'\)\.onsubmit=event=>\{event\.preventDefault\(\);startPortableSession\(\)/);
    assert.match(runtime,/const startPortableSession=\(\)=>arenaGameMode\(\)&&[^;]*\?arenaViewerStart\(\):arenaPortableStart\(/);
});

test('original header, no framed toolbar and independent touch surface',()=>{
    assert.match(css,/#arenaTopBarInner\{[^}]*flex-direction:row!important/);
    assert.match(css,/#arenaMobileFloating\{[^}]*background:transparent!important;[^}]*border:0!important/);
    assert.doesNotMatch(css,/#arenaMobilePause\{[^}]*position:fixed!important/);
    assert.match(css,/#arenaMobileControlShelf\{[^}]*position:fixed!important/);
    assert.match(runtime,/--arena-mobile-reserved-bottom','0px'/);
    assert.match(touch,/arenaLiveMobileButtonsV2/);
});

test('independent mobile layers, natural radios and bounded draggable panels',()=>{
    assert.match(css,/data-mobile-phase="COMBAT"/);
    assert.match(css,/#arenaMobileTouchModeOptions label\{display:grid;grid-template-columns:20px/);
    assert.match(css,/#arenaMobileControlSettings input\[type=radio\]\{width:18px/);
    assert.match(css,/#arenaStreamerSkillsDock\{position:fixed!important/);
    assert.match(touch,/skills\.parentElement!==host\)host\.appendChild/);
    assert.match(touch,/style\.setProperty\('top',Math\.round\(y\)\+'px','important'\)/);
});

test('player setup falls back to streamer mode if the protagonist could not join',()=>{
    assert.match(runtime,/const joined=!join\|\|fighters\.some/);
    assert.match(runtime,/const effectiveMode=joined\?selectedMode:ARENA_MOBILE_MODES\.DIRECTOR/);
    assert.match(runtime,/arenaPortableSetMode\(effectiveMode,\{remember:false\}\)/);
});

test('mobile entry decisions delegate to the canonical shared rules',()=>{
    assert.match(runtime,/const reason=arenaEntryLocked\(true\)/);
    assert.doesNotMatch(runtime,/rejoinRuleMode==='timed'&&matchTimeSeconds<=0/);
});

test('v0.68 a phone game keeps the number of fighters it chose in every round',async()=>{
    const engine=await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8');
    assert.match(runtime,/arenaChosenFighters=actual;\n\s*if\(!join\)currentWinner=arenaRoundResult=arenaLobbyChampion=null;\n\s*openLobby\(true\);if\(join\)applyPlayerCountPreset/);
    assert.match(engine,/let arenaChosenFighters = null;/);
    assert.match(engine,/Math\.min\(getArenaPlayerLimit\(\), arenaChosenFighters \?\? ARENA_START_DEFAULTS\.fighters\)/);
});

test('v0.69 pause, options and result sheets move into the card in fullscreen',()=>{
    assert.match(runtime,/for\(const id of \[\.\.\.ARENA_GAME_SHEETS,'arenaGameSpectating','arenaPlayTraining'\]\)\{const node=document\.getElementById\(id\),host=fullscreen\?card:document\.body/);
});

test('v0.69 Jugar ahora options reach the existing combat and difficulty rules',()=>{
    assert.match(runtime,/id="arenaGameCombat"/);
    for(const hook of ['data-game-pace','data-game-attack','data-game-bot-rate','data-game-powers','data-game-rule=','arenaGameRulesReset'])
        assert.ok(runtime.includes(hook),hook);
    assert.match(runtime,/\[\['maxHp','Vida',50,1000,10\],\['damage','Daño',0\.25,3,0\.25\],\['knockback','Empuje',0,2,0\.25\],\['movement','Movimiento',0\.5,2,0\.25\]\]/);
    for(const setter of ['setGamePace(','toggleAutoAttackLive(','setAutoAudienceRate(','setArenaCombatRule(','resetArenaCombatRules('])
        assert.ok(runtime.includes(setter),setter);
});

test('v0.69 Jugar ahora has no stream button and Hacer stream links to Jugar ahora',async()=>{
    const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
    const engine=await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8');
    assert.doesNotMatch(runtime,/id="arenaGameStream"/);
    assert.match(html,/<a id="arenaCabinPlayLink" href="\.\.\/mobile\.html" hidden>/);
    assert.match(html,/<a id=\"arenaSettingsPlayLink\" href=\"\.\.\/mobile\.html\" data-no-translate hidden>/);
    assert.match(engine,/const url=arenaPlayModeUrl\(\);for\(const play of \[document\.getElementById\('arenaCabinPlayLink'\),document\.getElementById\('arenaSettingsPlayLink'\)\]\)/);
    assert.match(engine,/playNow:'Jugar ahora'/);
});
test('v0.71 Modo espectador keeps one way in and out and only viewer tools',()=>{
    // One way in: the button of the title opens the menu of Modo espectador; Options has no second switch.
    assert.doesNotMatch(runtime,/id="arenaGameStreamer"/);
    assert.doesNotMatch(runtime,/arenaPortableGameModeMenu/);
    assert.match(runtime,/!arenaPortableProfile\.streamerTools&&mode!==ARENA_MOBILE_MODES\.DIRECTOR/);
    assert.match(runtime,/#arenaPortableModePlayer'\)\.onclick=\(\)=>\{closeArenaOperatorPopover\(false\);arenaPortableSetStreamerTools\(false\);\}/);
    // The mode toggle and the Prota shortcut without Prota are hidden; test-only tools are gone.
    assert.match(runtime,/#arenaMobileFloating #arenaMobileModeShortcut,html\.arena-mobile-offline\[data-mobile-mode="director"\] body #arenaMobileFloating #arenaMobileProtaShortcut\{display:none!important\}/);
    assert.match(runtime,/\.arena-tests-transparency,html\.arena-mobile-offline #arenaPortableTestDrawer :is\(#arenaTestClassChoice/);
    assert.match(touch,/const allowed=\['arenaPanelPowers','arenaPanelSocial','arenaPanelSimulation'\]/);
    assert.doesNotMatch(touch,/<option value="arenaPanelPlayers">|<option value="arenaPanelScenarios">/);
    // The bot-power pace has one name in both places.
    assert.match(runtime,/<span>Chat simulado<\/span>/);
    assert.match(touch,/label\.textContent=arenaMobileText\('💬 Chat simulado'\)/);
    assert.doesNotMatch(runtime,/<span>Poderes de bots<\/span>/);
});
