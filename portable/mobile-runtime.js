// Loaded inline after the unchanged classic engine, before its load bootstrap.
// This adapter changes presentation and test setup, never combat decisions.
const ARENA_PORTABLE_KEY='arenaLivePortableV1';
const ARENA_PORTABLE_NOTICE_KEY='arenaLiveMobileNoticeHiddenV1';
const ARENA_PORTABLE_GUIDE_KEY='arenaLiveMobileShowGuideV1';
// User-facing modes: Modo jugador (Protagonista) and Modo Streamer.
const ARENA_MOBILE_MODES=Object.freeze({PLAYER:'player',DIRECTOR:'director'});
let arenaPortableSuspended=false,arenaPortableSetupOpen=false,arenaPortablePreviousPause=false;
let arenaPortableTheater=false;
let arenaViewerOn=false; // v1.114 · Modo espectador as one more viewer (portable/mobile-viewer.js)
let arenaPortableDockForView=null;
let arenaMobileHistoryBackPending=false;
const arenaMobileHistoryDocument=String(performance.timeOrigin);
let arenaPortableGuideVisible=false;
try{arenaPortableGuideVisible=localStorage.getItem(ARENA_PORTABLE_GUIDE_KEY)==='1';}catch(_){}
// streamerTools off (the default) makes the phone a plain game; skin is the player's chosen look.
// v1.02: 8 fighters joins the list (Smash with 8).
const ARENA_PORTABLE_COUNTS=[2,4,8,12,32,64,128];
let arenaPortableProfile={resolution:ARENA_FACTORY_START?ARENA_FACTORY.resolution:720,count:ARENA_FACTORY_START?ARENA_FACTORY.count:12,classKey:'bushido',mode:ARENA_MOBILE_MODES.PLAYER,join:true,touchMode:'joystick',streamerTools:false,skin:0,look:0};
try {
    const saved=JSON.parse(localStorage.getItem(ARENA_PORTABLE_KEY)||'null');
    if([540,720,1080].includes(saved?.resolution))arenaPortableProfile.resolution=saved.resolution;
    if(ARENA_PORTABLE_COUNTS.includes(saved?.count))arenaPortableProfile.count=saved.count;
    if([1,2,3,4,5,6,7,8,9].includes(saved?.ruleLives))arenaPortableProfile.ruleLives=saved.ruleLives;
    if(Number.isInteger(saved?.ruleTime)&&saved.ruleTime>=30&&saved.ruleTime<=300)arenaPortableProfile.ruleTime=saved.ruleTime;
    if(Object.hasOwn(CLASS_COMMANDS,saved?.classKey||''))arenaPortableProfile.classKey=saved.classKey;
    for(const key of ['playerRule','directorRule'])if(['free','lives','time'].includes(saved?.[key]))arenaPortableProfile[key]=saved[key];
    if(typeof saved?.join==='boolean')arenaPortableProfile.join=saved.join;
    if(['joystick','touch'].includes(saved?.touchMode))arenaPortableProfile.touchMode=saved.touchMode;
    arenaPortableProfile.mode=[ARENA_MOBILE_MODES.PLAYER,ARENA_MOBILE_MODES.DIRECTOR].includes(saved?.mode)
        ? saved.mode : arenaPortableProfile.join?ARENA_MOBILE_MODES.PLAYER:ARENA_MOBILE_MODES.DIRECTOR;
    arenaPortableProfile.join=arenaPortableProfile.mode===ARENA_MOBILE_MODES.PLAYER;
    if([0,1,2,3].includes(saved?.skin))arenaPortableProfile.skin=saved.skin;
    if([0,1,2,3,4].includes(saved?.look))arenaPortableProfile.look=saved.look;
    if(saved?.stillBots===true)arenaPortableProfile.stillBots=true;
    if(Number.isInteger(saved?.clearButtons)&&saved.clearButtons>=0&&saved.clearButtons<=70)arenaPortableProfile.clearButtons=saved.clearButtons;
}catch(_){/* The game also runs when file storage is unavailable. */}
// The phone always opens as a game, at the title screen. Modo espectador is turned on
// from Nueva partida for the session and is not restored on the next launch, so an older
// profile saved in Modo Streamer no longer skips the title.
arenaPortableProfile={...arenaPortableProfile,mode:ARENA_MOBILE_MODES.PLAYER,join:true,streamerTools:false};
function arenaMobileRuntimeDefaults(saved) {
    if(!saved||typeof saved!=='object'||Array.isArray(saved)){
        arenaRuntime={...arenaRuntime,quality:ARENA_FACTORY_START?ARENA_FACTORY.quality:'performance',renderFps:60,specialSource:ARENA_RUNTIME_DEFAULTS.specialSource};
    }
}
const ARENA_GAME_SHEETS=['arenaGameTitle','arenaGamePause','arenaGameOptions','arenaGameRoster','arenaGameResult','arenaGameHelp','arenaGameAdvancedSheet','arenaGameRoom'];
function arenaPortableRemember(){try{localStorage.setItem(ARENA_PORTABLE_KEY,JSON.stringify(arenaPortableProfile));}catch(_){}if(typeof arenaRoomTrack==='function')arenaRoomTrack();}
function arenaPortableSyncModeControls(setupMode=arenaPortableProfile.mode){
    const mode=arenaPortableProfile.mode;
    document.documentElement.dataset.mobileMode=mode;
    arenaMobileSyncConsole();
    document.documentElement.dataset.mobileTouchMode=arenaPortableProfile.touchMode;
    if(typeof arenaMobileSyncTouchMode==='function')arenaMobileSyncTouchMode();
    const selected=document.querySelector('input[name="arenaPortableMode"]:checked');
    if(selected&&selected.value!==setupMode){const radio=document.querySelector('input[name="arenaPortableMode"][value="'+setupMode+'"]');if(radio)radio.checked=true;}
    arenaPortableSetupFor(setupMode);
    if(mode!==ARENA_MOBILE_MODES.PLAYER&&arenaSettingsActiveTab==='controls')selectArenaSettingsTab('match',false);
    for(const key of [ARENA_MOBILE_MODES.PLAYER,ARENA_MOBILE_MODES.DIRECTOR]){
        const button=document.getElementById('arenaPortableMode'+(key==='player'?'Player':'Director'));
        if(button){button.setAttribute('aria-pressed',String(mode===key));button.classList.toggle('is-selected',mode===key);}
    }
    document.getElementById('arenaMobileMoreBtn')?.setAttribute('aria-label',arenaMobileText('Menú · '+(mode==='player'?'Modo jugador':'Modo espectador')));
    refreshArenaPortableFloatingUI();
}
function arenaPortableSetMode(mode,{remember=true,updateGame=true}={}){
    if(![ARENA_MOBILE_MODES.PLAYER,ARENA_MOBILE_MODES.DIRECTOR].includes(mode))return false;
    const previous=arenaPortableProfile.mode;
    const joining=mode===ARENA_MOBILE_MODES.PLAYER&&updateGame&&!arenaPortableSetupOpen;
    if(joining&&!fighters.some(f=>f.isStreamer&&!f.eliminated)){
        // Admission rules belong to the shared combat engine, not a second mobile copy.
        const reason=arenaEntryLocked(true)
            ?gameState==='VICTORY'||koSequenceActive?'Terminó la ronda. Abre una sala nueva para incorporar al Anfitrión.'
                :activeMode==='1v1'?'Las entradas están cerradas durante el duelo.'
                :'No se admiten nuevas entradas en esta ronda.'
            :null;
        if(reason){arenaPortableReport(reason);return false;}
        if(gameState==='COMBAT'||gameState==='LOBBY'){
            joinAsStreamer();
            if(!fighters.some(f=>f.isStreamer&&!f.eliminated)){
                arenaPortableReport('No hay una plaza disponible para el Anfitrión en esta ronda.');
                return false;
            }
        }
    }
    if(previous!==mode)document.dispatchEvent(new Event('arena-touch-disable'));
    if(mode===ARENA_MOBILE_MODES.PLAYER)arenaViewerShow(false);
    // Choosing Modo Streamer turns the streamer tools on, wherever it is chosen from.
    const streamerTools=arenaPortableProfile.streamerTools||mode===ARENA_MOBILE_MODES.DIRECTOR;
    arenaPortableProfile={...arenaPortableProfile,mode,join:mode===ARENA_MOBILE_MODES.PLAYER,streamerTools};
    if(typeof arenaGameApplyShell==='function'&&streamerTools&&document.documentElement.classList.contains('arena-mobile-game')){
        for(const id of ARENA_GAME_SHEETS){const n=document.getElementById(id);if(n)n.hidden=true;}
        clearInterval(arenaGameTitleTimer);arenaGameTitleTimer=null;arenaGameApplyShell();
    }
    if(typeof arenaMobileSwitchLayout==='function')arenaMobileSwitchLayout();
    if(remember)arenaPortableRemember();
    if(updateGame&&!arenaPortableSetupOpen){
        if(mode===ARENA_MOBILE_MODES.PLAYER){
            if(!streamerManualControl)toggleStreamerManualControl();
        }else if(streamerManualControl)toggleStreamerManualControl();
        if(typeof arenaMobileShowTestDrawer==='function')arenaMobileShowTestDrawer(false);
        updateTouchControlsVisibility();
    }
    arenaPortableClearReport();
    arenaPortableSyncModeControls();refreshArenaPortableFloatingUI();
    requestAnimationFrame(arenaPortableFitMobileStage);
    return true;
}
// v0.93 · Consola fills the whole screen: the wide capture takes the screen's own shape
// (wider than 16:9 on most phones), so the battle shows more of the sides instead of black bands.
let arenaMobileView16W=960;
// v1.14 · Duel bars on a sideways phone: the lower the picture, the slimmer they get, and they move up into the
// free space between the mode and time plates, so they never cover a head or a jump. Measured, not guessed: it
// works from 16:9 to 21:9 and wherever the pause buttons are.
let arenaMobileDuelAt=0;
function arenaMobileFitDuelBars(){
    const now=performance.now();if(now-arenaMobileDuelAt<400)return;arenaMobileDuelAt=now;
    const bars=document.getElementById('hud1v1Bars16'),view=document.getElementById('viewport16x9');if(!bars||!view)return;
    const area=view.getBoundingClientRect(),compact=area.height>0&&(area.height<620||area.width/area.height>1.86);
    bars.classList.toggle('is-compact',compact);if(!compact||bars.classList.contains('hidden')){if(!compact)bars.removeAttribute('style');return;}
    const host=bars.offsetParent?.getBoundingClientRect();if(!host)return;
    const middle=area.left+area.width/2,top=area.top+area.height*.02,bottom=top+area.height*.15;let left=area.left+area.width*.02,right=area.right-area.width*.02;
    for(const node of [...['hudModeTitle16','hudTimer16'].map(id=>document.getElementById(id)?.closest('.hud-glass')),...document.querySelectorAll('#arenaMobileFloating button')]){
        const r=node?.getBoundingClientRect();if(!r||!r.width||r.top>bottom||r.bottom<top||r.right<area.left||r.left>area.right)continue;
        if((r.left+r.right)/2<middle)left=Math.max(left,r.right+8);else right=Math.min(right,r.left-8);
    }
    const free=right-left>=area.width*.4,place={'--u':area.height+'px',left:(free?left:area.left+area.width*.06)-host.left+'px',width:(free?right-left:area.width*.88)+'px',top:(free?top:bottom+4)-host.top+'px'};
    for(const [key,value]of Object.entries(place))if(bars.style.getPropertyValue(key)!==value)bars.style.setProperty(key,value,'important');
}
// v1.62 · The chosen graphics are the ceiling. A screen with fewer pixels gets the ones it can show, and a phone that cannot keep
// up goes down one step (never under 720), instead of playing in jerks.
// v1.97 · Two seconds in a row are enough (they were six), and the phone remembers its step for a week: the next fight starts well.
const arenaMobileSharp={screen:0,step:0,late:0,seen:0,from:0,bad:0,warm:0};
const ARENA_MOBILE_STEPS=Object.freeze([1080,900,720]),ARENA_MOBILE_SHARP_KEY='arenaLiveSharpV197';
try{const saved=JSON.parse(localStorage.getItem(ARENA_MOBILE_SHARP_KEY)||'null'),age=Date.now()-saved?.at;if([1,2].includes(saved?.step)&&age>=0&&age<6048e5)arenaMobileSharp.step=saved.step;}catch(_){/* Starts from the chosen graphics. */}
function arenaMobileRememberSharp(){try{if(arenaMobileSharp.step)localStorage.setItem(ARENA_MOBILE_SHARP_KEY,JSON.stringify({step:arenaMobileSharp.step,at:Date.now()}));else localStorage.removeItem(ARENA_MOBILE_SHARP_KEY);}catch(_){/* Only for this visit. */}}
function arenaMobileShortSide(){
    const chosen=arenaPortableProfile.resolution;if(chosen<=720)return chosen;
    const s=arenaMobileSharp;return Math.max(720,Math.min(chosen,s.screen||chosen,ARENA_MOBILE_STEPS[s.step]));
}
function arenaMobileMeasureScreen(video,wide){
    const box=video?.getBoundingClientRect();if(!box?.width)return;
    arenaMobileSharp.screen=Math.ceil((wide?box.height:box.width)*(window.devicePixelRatio||1)/2)*2;
}
// Called on every picture. Only the graphics part counts: when the fight itself is what is slow, fewer pixels would not help.
function arenaMobileWatchPace(elapsed,busyMs){
    const s=arenaMobileSharp;
    if(gameState!=='COMBAT'||isGamePaused||arenaRuntime.renderFps!==60||!(elapsed<250)){s.seen=s.late=s.from=s.bad=s.warm=0;return;}
    // The first moments of a fight, when everything loads, say nothing about the phone.
    if(s.warm<1500){s.warm+=elapsed;return;}
    s.seen++;s.from+=elapsed;if(elapsed>22&&busyMs<elapsed*.6)s.late++;
    if(s.from<1000)return;
    s.bad=s.late>s.seen*.35?s.bad+1:0;s.seen=s.late=s.from=0;
    if(s.bad>=2&&s.step<ARENA_MOBILE_STEPS.length-1&&arenaMobileShortSide()>720){s.bad=0;do s.step++;while(s.step<ARENA_MOBILE_STEPS.length-1&&ARENA_MOBILE_STEPS[s.step]>=(s.screen||1080));arenaMobileRememberSharp();}
}
function arenaMobileSyncCaptures(draw16,draw9) {
    if(draw16&&activeMode==='1v1'&&gameState==='COMBAT')arenaMobileFitDuelBars();
    const short=arenaMobileShortSide(),long=Math.round(short*arenaMobileView16W/540);
    for(const [canvas,ctx,w,h]of [[canvas16,ctx16,draw16?long:1,draw16?short:1],[canvas9,ctx9,draw9?short:1,draw9?long:1]]){
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;arenaBackgroundCache.delete(ctx);arenaStaticViewportCache.delete(ctx);}
    }
}
function arenaPortableResolution(value) {
    const parsed=Number(value);if(![540,720,1080].includes(parsed))return false;
    arenaPortableProfile.resolution=parsed;arenaMobileSharp.step=arenaMobileSharp.bad=0;arenaMobileRememberSharp();arenaPortableRemember();
    renderBothScreensSimultaneously();return true;
}
function arenaPortableClose() {
    const dialog=document.getElementById('arenaPortableSetup');if(!dialog)return;
    arenaPortableRuleFor(arenaPortableProfile.mode);
    dialog.hidden=true;arenaPortableSetupOpen=false;document.documentElement.classList.remove('arena-mobile-setup-open');isGamePaused=arenaPortablePreviousPause;
    document.getElementById('pausedBadgeHeader')?.classList.toggle('hidden',!isGamePaused);
    requestAnimationFrame(arenaMobileSyncOverlayNavigation);
    previousFrameTime=null;simulationAccumulator=0;arenaLastRenderTime=null;
    updateTouchControlsVisibility();document.getElementById('arenaMobileMoreBtn')?.focus({preventScroll:true});refreshArenaPortableFloatingUI();
}
// `keepDraft`: coming back from Opciones, the mode and class chosen here but not started yet stay chosen.
function arenaPortableSyncSetupFields({keepDraft=false}={}){
    if(!document.getElementById('arenaPortableSetup'))return;
    const mode=keepDraft&&document.querySelector('input[name="arenaPortableMode"]:checked')?.value||arenaPortableProfile.mode;
    const classKey=keepDraft&&document.getElementById('arenaPortableClass').value||arenaPortableProfile.classKey;
    document.getElementById('arenaPortableCount').value=String(arenaPortableProfile.count);
    document.getElementById('arenaPortableClass').value=classKey;
    document.getElementById('arenaPortableResolution').value=String(arenaPortableProfile.resolution);
    document.getElementById('arenaPortableFps').value=String(arenaRuntime.renderFps);
    const setupMode=document.querySelector('input[name="arenaPortableMode"][value="'+mode+'"]');
    if(setupMode)setupMode.checked=true;
    const setupTouch=document.querySelector('input[name="arenaPortableTouch"][value="'+arenaPortableProfile.touchMode+'"]');
    if(setupTouch)setupTouch.checked=true;
    arenaPortableRuleFor(mode);arenaPortableSyncModeControls(mode);
    if(arenaCombatRules.classRule!=='any')document.getElementById('arenaPortableClass').value=arenaCombatRules.classRule;
    arenaPortableSyncPickers();arenaRosterSyncRules();
}
// v1.45 · A fight has lives (two on a phone, three on a PC), while Modo espectador needs Entrada libre for its rotation, so
// each mode keeps its own rule. `playerRule` waits in the profile only while the spectator's rule is on.
// v1.98 · Also on a PC: with Entrada libre a fight said «Vidas 1» in the menu and «Entrada libre» above the fighters.
function arenaPortableRuleFor(mode){
    if(typeof rejoinRuleMode==='undefined')return;
    const director=mode===ARENA_MOBILE_MODES.DIRECTOR,borrowed=!!arenaPortableProfile.playerRule;
    if(!director&&!borrowed&&rejoinRuleMode==='free'&&arenaGameMode()){arenaGameSetRule('lives',MAX_OPPORTUNITIES);return;}
    if(director===borrowed)return;
    const now=rejoinRuleMode==='free'?'free':arenaGameRuleKind(),{playerRule,...profile}=arenaPortableProfile;
    arenaPortableProfile=director?{...profile,playerRule:now}:{...profile,directorRule:now};
    arenaGameSetRule(director?profile.directorRule||'free':playerRule==='free'?'lives':playerRule);arenaPortableRemember();
}
// v1.116 · PolKent: one menu for the two buttons of the title. In Modo Juego the fighter is chosen in both; in the streamer's
// tools Modo espectador still has no fighter of its own (v0.75).
function arenaPortableSetupFor(mode){
    const host=document.getElementById('arenaPortableSetup');if(host)host.dataset.setupMode=mode;
    const countSelect=document.getElementById('arenaPortableCount');
    if(mode===ARENA_MOBILE_MODES.PLAYER&&arenaGameMode()&&countSelect&&Number(countSelect.value)>12){countSelect.value='12';arenaPortableSyncPickers();}
    const player=mode===ARENA_MOBILE_MODES.PLAYER,cls=document.getElementById('arenaPortableClass'),touch=document.getElementById('arenaPortableTouchOptions'),text=document.getElementById('arenaPortableDescription');
    const own=player||arenaGameMode();
    if(cls){cls.disabled=!own||arenaCombatRules.classRule!=='any';const step=cls.closest('section');step.hidden=!own;step.style.display=own?'':'none';}
    document.getElementById('arenaPortableTitle').textContent=!arenaGameMode()?'Nueva partida':player?'Jugar ahora':'Modo espectador';
    document.getElementById('arenaPortableStart').textContent=player||!arenaGameMode()?'▶ Iniciar partida':'▶ Entrar';
    if(touch){touch.hidden=!player;touch.style.display=player?'grid':'none';}
    if(text){text.textContent=player?'Elige tu luchador, cuántos peleadores y pulsa jugar.':'Para aprender a jugar como espectador: comandos y chat simulados, como en un LIVE, sin transmitir nada.';arenaMobileLocalizeAll();}
    arenaPortableSyncRotation();
}
// v1.40: Modo espectador chooses the same «Rotación de bots» as Ajustes › Público. It needs Entrada libre.
function arenaPortableSyncRotation(){
    const host=document.getElementById('arenaPortableSetup'),box=document.getElementById('arenaPortableRotation');if(!box)return;
    const director=host.dataset.setupMode===ARENA_MOBILE_MODES.DIRECTOR,rules=document.getElementById('arenaPortableRules'),freeButton=rules.querySelector('[data-game-rule-mode=free]');
    freeButton.hidden=!director;arenaGameSyncRules(rules);
    const copy=ARENA_SHOW_COPY[currentLanguage]||ARENA_SHOW_COPY.es,free=rejoinRuleMode==='free',type=arenaShowType(),names={full:copy.automatic,calm:copy.few,off:copy.off};
    const [stages,kind,minutes]=box.querySelectorAll('.arena-game-row'),stage=arenaFixedCopy(),single=arenaFixed.choice!=='rotate';
    box.hidden=false;box.setAttribute('aria-label',director?copy.title:stage.title);
    stages.querySelector('span').textContent=stage.title;stages.querySelectorAll('[data-stage]').forEach((b,i)=>{b.textContent=stage.names[i];b.setAttribute('aria-pressed',String(b.dataset.stage===arenaFixed.choice));});
    kind.hidden=!director||!free||single;kind.querySelector('span').textContent=copy.title;
    kind.querySelectorAll('[data-rotation]').forEach(b=>{b.textContent=names[b.dataset.rotation];b.setAttribute('aria-pressed',String(b.dataset.rotation===type));});
    minutes.hidden=!director||!arenaMinutesCount();minutes.querySelector('span').textContent=copy.every;
    minutes.querySelectorAll('[data-minutes]').forEach(b=>{b.textContent=copy.min.replace('{n}',b.dataset.minutes);b.setAttribute('aria-pressed',String(Number(b.dataset.minutes)===arenaEngage.calmMinutes));});
    box.querySelector('p').hidden=!director;box.querySelector('p').textContent=single?stage.help:!free?copy.locked:type==='off'?copy.offHelp:copy[type];
    // With 3 to 5 bots the round always starts with them, so there is no number to choose.
    const count=document.getElementById('arenaPortableCount').closest('section'),fixed=!director?arenaSquads.on||arenaFixed.choice==='1v1':single?arenaFixed.choice==='1v1':free&&type==='calm';
    count.hidden=fixed;count.style.display=fixed?'none':'';
    arenaPortableSyncCounts();arenaPortableSyncPresets();arenaRosterSyncRules();arenaPortableFitSetup();
}
// v1.117 · The presets of Ajustes, one tap away in Modo espectador. Gold only while the rules are exactly the ones of that preset.
function arenaPortableSyncPresets(){
    const box=document.getElementById('arenaPortablePresets'),copy=ARENA_PRESET_COPY[currentLanguage]||ARENA_PRESET_COPY.es;
    const exact=!arenaPresetDifferences(arenaPresetCurrent(),arenaPresetValues(arenaPreset.id)).length;box.setAttribute('aria-label',copy.title);
    [...box.children].forEach((b,i)=>{b.textContent=copy.names[i];b.title=copy.about[i];b.setAttribute('aria-pressed',String(exact&&b.dataset.gamePreset===arenaPreset.id));});
}
function arenaPortablePickPreset(id){
    applyArenaPreset(id);
    // The phone keeps the lives and the time apart from the rule.
    if(rejoinRuleMode!=='free')arenaGameSetRule(arenaGameRuleKind(),rejoinRuleMode==='timed'?matchDurationSeconds:MAX_OPPORTUNITIES);
    arenaRulesChanged();
}
// v1.85: in Jugar, Solo Smash holds 8, so the larger numbers rest while it is chosen.
function arenaPortableSyncCounts(){
    const host=document.getElementById('arenaPortableSetup'),count=document.getElementById('arenaPortableCount');
    const room=host.dataset.setupMode===ARENA_MOBILE_MODES.DIRECTOR?Infinity:arenaPortablePlayRoom();
    host.querySelectorAll('[data-portable-count]').forEach(chip=>{
        const value=Number(chip.dataset.portableCount),on=value===Math.min(Number(count.value),room);
        chip.disabled=value>room;chip.style.opacity=chip.disabled?.35:'';
        // With one stage the number no longer says where the fight is.
        chip.querySelector('small').style.display=arenaFixed.choice==='rotate'?'':'none';
        chip.setAttribute('aria-checked',String(on));chip.classList.toggle('is-selected',on);
    });
}
function arenaPortablePlayRoom(){if(arenaSquads.on){const [teams,size]=ARENA_SQUAD_SIZES[arenaSquadSize()];return teams*size;}return arenaFixed.choice==='smash'||arenaFixed.choice==='1v1'?ARENA_FIXED_ROOM[arenaFixed.choice]:Infinity;}
function arenaPortableSyncPickers(){
    const host=document.getElementById('arenaPortableSetup');if(!host)return;
    arenaPortableSyncCounts();
    arenaGameDrawSkins();
}
function arenaPortableOpen() {
    const dialog=document.getElementById('arenaPortableSetup');if(!dialog)return;
    if(isSettingsOpen)toggleSettingsModal(false);
    arenaPortableClearReport();
    closeArenaOperatorPopover(false);
    arenaPortableSyncSetupFields();arenaGameSyncRules(document.getElementById('arenaPortableRules'));
    document.getElementById('arenaPortableStatus').textContent='';
    let hideNotice=false;try{hideNotice=localStorage.getItem(ARENA_PORTABLE_NOTICE_KEY)==='1';}catch(_){}
    document.getElementById('arenaPortableNotice').hidden=hideNotice;
    document.getElementById('arenaPortableDontShow').checked=hideNotice;
    arenaPortablePreviousPause=isGamePaused;
    dialog.hidden=false;arenaPortableSetupOpen=true;document.documentElement.classList.add('arena-mobile-setup-open');isGamePaused=true;
    arenaPortableFitSetup();
    requestAnimationFrame(arenaMobileSyncOverlayNavigation);
    document.dispatchEvent(new Event('arena-touch-disable'));updateTouchControlsVisibility();
    document.getElementById('arenaPortableCount').focus({preventScroll:true});
}
// The two buttons of the title open the same menu: Jugar ahora for your fight and Modo espectador to watch one.
function arenaGameOpenSetup(mode=ARENA_MOBILE_MODES.PLAYER){
    if(!arenaPortableSetupOpen)arenaPortableOpen();
    arenaGameShowTitle(false);
    const radio=document.querySelector('input[name="arenaPortableMode"][value="'+mode+'"]');radio.checked=true;radio.dispatchEvent(new Event('change',{bubbles:true}));
    document.querySelector('#arenaPortableSetup .arena-portable-card').scrollTop=document.getElementById('arenaPortableSetup').scrollTop=0;
}
function arenaPortableStart(options){
    // Any start that does not come from the path or the training is a normal fight.
    if(!arenaPlayStarting){arenaPlayReturnRules();arenaPlaySession={kind:'quick',stage:-1,startTick:0,done:false};}
    // With friends in the room, the host starts the shared one; a friend waits for it.
    const ok=arenaNetStart()??arenaPortableBegin(options);
    arenaPlaySession.startTick=arenaSimulationTick;arenaPlaySession.done=false;arenaPlaySyncTraining();return ok;
}
function arenaPortableBegin({count=12,classKey='kame',mode,join,touchMode}={}) {
    // v0.71: the game's Nueva partida can start Modo espectador directly; anything else stays the game.
    if(!arenaPortableProfile.streamerTools&&mode!==ARENA_MOBILE_MODES.DIRECTOR){mode=ARENA_MOBILE_MODES.PLAYER;join=true;}
    const selectedMode=mode??(typeof join==='boolean'?(join?ARENA_MOBILE_MODES.PLAYER:ARENA_MOBILE_MODES.DIRECTOR):arenaPortableProfile.mode);
    if(![ARENA_MOBILE_MODES.PLAYER,ARENA_MOBILE_MODES.DIRECTOR].includes(selectedMode))return false;
    join=selectedMode===ARENA_MOBILE_MODES.PLAYER;
    if(!ARENA_PORTABLE_COUNTS.includes(Number(count))||!Object.hasOwn(CLASS_COMMANDS,classKey))return false;
    arenaPortableRuleFor(selectedMode);
    const calm=!join&&arenaFixed.choice==='rotate'&&rejoinRuleMode==='free'&&arenaShowType()==='calm';
    const task=arenaPlayStarting; // the path and the training bring their own fight
    const requested=Number(count),actual=calm?arenaCalmBots():Math.min(join&&!task&&arenaSquads.on?arenaPortablePlayRoom():requested,getArenaPlayerLimit(),join&&!task?arenaPortablePlayRoom():Infinity);
    if(actual<2)return false;
    arenaPortableClearReport();
    arenaPortableProfile={...arenaPortableProfile,count:requested,classKey,mode:selectedMode,join,touchMode:join&&['touch','joystick'].includes(touchMode)?touchMode:arenaPortableProfile.touchMode};arenaPortableRemember();arenaGameRestoreRules();
    if(isSettingsOpen)toggleSettingsModal(false);
    arenaProtaSkin=arenaPortableProfile.skin;
    if(typeof arenaProtaLook!=='undefined')arenaProtaLook=arenaPortableProfile.look;
    if(typeof arenaGameShowTitle==='function'){arenaGameMatchStarted=true;arenaGameShowTitle(false);arenaGameShowPause(false);arenaGameShowOptions(false);arenaGameShowResult(null);}
    arenaFixed.to=!join?'stream':task?'task':'play'; // Jugar keeps the stage without the stands
    if(!calm)arenaChosenFighters=actual;
    if(!join)currentWinner=arenaRoundResult=arenaLobbyChampion=null;
    openLobby(true);if(join)applyPlayerCountPreset(actual-1); // v1.87 · as a spectator the arena starts empty and the bots join through the chat
    if(join){document.getElementById('protagonistClassSelect').value=classKey;if(!streamerManualControl)toggleStreamerManualControl();joinAsStreamer();}
    else if(streamerManualControl)toggleStreamerManualControl();
    // A requested Player start must not leave inactive Player controls when admission fails.
    const joined=!join||fighters.some(f=>f.isStreamer&&!f.eliminated);
    const effectiveMode=joined?selectedMode:ARENA_MOBILE_MODES.DIRECTOR;
    if(!joined){arenaPortableProfile={...arenaPortableProfile,mode:effectiveMode,join:false};arenaPortableRemember();}
    if(typeof initAudio==='function')initAudio();
    arenaPortablePreviousPause=false;
    arenaPortableClose();if(join)startCombatFromLobby();updateTouchControlsVisibility();
    arenaPortableSetMode(effectiveMode,{remember:false});arenaFixed.to='';refreshArenaPortableFloatingUI();
    if(!joined)arenaPortableReport('No hay plaza disponible para el Anfitrión. Partida iniciada en Modo espectador.');
    return true;
}

function arenaPortableActiveRatio(){
    return arenaFullscreenElement()?.id==='card-16x9'||(!arenaFullscreenElement()&&monitorFocus==='16:9')?'16:9':'9:16';
}
function setArenaPortableGuideVisible(enabled,remember=true){
    arenaPortableGuideVisible=!!enabled;
    document.documentElement.classList.toggle('arena-mobile-show-guide',arenaPortableGuideVisible);
    if(remember)try{localStorage.setItem(ARENA_PORTABLE_GUIDE_KEY,arenaPortableGuideVisible?'1':'0');}catch(_){}
    refreshArenaPortableFloatingUI();
}
function refreshArenaPortableFloatingUI(){
    const fullscreen=!!arenaFullscreenElement()||arenaPortableTheater;
    const fs=document.getElementById('arenaPortableFullscreen');
    const pause=document.getElementById('arenaMobilePause');
    const modeShortcut=document.getElementById('arenaMobileModeShortcut');
    const testsShortcut=document.getElementById('arenaMobileTestsShortcut');
    if(testsShortcut)testsShortcut.hidden=arenaPortableProfile.mode!==ARENA_MOBILE_MODES.DIRECTOR;
    if(modeShortcut){const player=arenaPortableProfile.mode===ARENA_MOBILE_MODES.PLAYER;modeShortcut.textContent=player?'🎛':'🎮';modeShortcut.title=player?'Cambiar a Modo espectador':'Cambiar a Modo jugador';modeShortcut.setAttribute('aria-label',modeShortcut.title);modeShortcut.setAttribute('aria-pressed',String(!player));}
    const classSelect=document.getElementById('protagonistClassSelect');
    const protaShortcut=document.getElementById('arenaMobileProtaShortcut');
    if(protaShortcut&&classSelect){protaShortcut.textContent=({kame:'⚔️',ninja:'🌀',titan:'🗿',trueno:'⚡',esmeralda:'🌿',bushido:'🗡️',guardian:'🛡️'})[classSelect.value]||'🎭';protaShortcut.title='Anfitrión · '+(classSelect.selectedOptions[0]?.textContent||'Clase');protaShortcut.setAttribute('aria-label',protaShortcut.title);}
    if(pause){pause.textContent=isGamePaused?'▶':'⏸';pause.title=isGamePaused?'Continuar combate':'Pausar combate';pause.setAttribute('aria-label',pause.title);pause.setAttribute('aria-pressed',String(isGamePaused));}
    const guide=document.getElementById('arenaPortableToggleGuide');
    const menuGuide=document.getElementById('arenaPortableGuideMenu');
    if(fs){fs.textContent=fullscreen?'▣':'⛶';fs.title=arenaMobileText(fullscreen?'Salir de pantalla completa':'Pantalla completa');fs.setAttribute('aria-label',fs.title);fs.setAttribute('aria-pressed',String(fullscreen));}
    if(guide){guide.textContent=arenaPortableGuideVisible?'◉':'?';guide.title=arenaMobileText(arenaPortableGuideVisible?'Ocultar instrucciones':'Mostrar instrucciones');guide.setAttribute('aria-label',guide.title);}
    if(menuGuide){menuGuide.textContent=arenaMobileText(arenaPortableGuideVisible?'🙈 Ocultar instrucciones':'❔ Mostrar instrucciones');menuGuide.setAttribute('aria-pressed',String(arenaPortableGuideVisible));}

}
let arenaPortableReportTimer=null;
function arenaPortableClearReport(){
    if(arenaPortableReportTimer!==null)clearTimeout(arenaPortableReportTimer);
    arenaPortableReportTimer=null;
    const toast=document.getElementById('arenaPortableToast');
    if(toast){toast.hidden=true;toast.textContent='';}
    const status=document.getElementById('arenaPortableFeedback');
    if(status)status.textContent='';
}
function arenaPortableReport(message){
    arenaPortableClearReport();
    const toast=document.getElementById('arenaPortableToast');
    if(toast){toast.textContent=message;toast.hidden=false;}
    const status=document.getElementById('arenaPortableFeedback');
    if(status)status.textContent=message;
    arenaPortableReportTimer=setTimeout(arenaPortableClearReport,4000);
}
// v0.92 · Consola: with the phone sideways in Modo jugador the battle takes the whole screen.
// The top bar becomes a small pause next to the mode plate, fullscreen sits in the top right corner and the
// lives and time plate leaves it that room. The arena is as tall as the screen.
// v0.95: any touch phone or tablet held sideways counts too, not only screens up to 540 px tall.
const ARENA_MOBILE_CONSOLE_QUERY='(orientation:landscape) and (max-height:540px), (orientation:landscape) and (pointer:coarse)';
function arenaMobileSyncConsole(){
    const on=(arenaPortableProfile.mode===ARENA_MOBILE_MODES.PLAYER||arenaViewerOn)&&!!window.matchMedia?.(ARENA_MOBILE_CONSOLE_QUERY).matches;
    document.documentElement.classList.toggle('arena-mobile-console',on);
    return on;
}
// The whole page goes to fullscreen, not one card: the browser never changes the fullscreen card when the
// phone turns, so a card kept the vertical game on a horizontal screen. The theater view follows the turn.
let arenaPortableTheaterNative=false,arenaPortableTheaterOwnsPage=false;
async function arenaPortableEnterPageFullscreen(){
    if(!document.fullscreenEnabled)return false;
    const already=document.fullscreenElement===document.documentElement;
    try{if(!already)await document.documentElement.requestFullscreen({navigationUI:'hide'});}catch(_){return false;}
    if(!document.fullscreenElement)return false;
    arenaPortableTheaterNative=true;arenaPortableTheaterOwnsPage=!already;
    arenaPortableSetTheater(true);
    return true;
}
// Leaves the view; the page stays in fullscreen when it was already there from the title button.
async function arenaPortableLeaveTheater(){
    const leavePage=arenaPortableTheaterOwnsPage&&!!document.fullscreenElement;
    arenaPortableTheaterNative=arenaPortableTheaterOwnsPage=false;
    arenaPortableSetTheater(false);
    if(leavePage)try{await document.exitFullscreen();}catch(_){return false;}
    return true;
}
// On Android, starting a match sideways goes to fullscreen; turning the phone still changes the view.
function arenaMobileConsoleFullscreen(){
    if(!arenaMobileSyncConsole()||arenaFullscreenElement()||arenaPortableTheater||!document.fullscreenEnabled)return;
    void arenaPortableEnterPageFullscreen();
}
function arenaPortableFitMobileStage(){
    const consoleView=arenaMobileSyncConsole();
    const ratio=arenaPortableActiveRatio();
    const video=document.getElementById(ratio==='16:9'?'viewport16x9':'viewport9x16');
    const stage=document.getElementById('broadcastStageSection');
    const fullscreen=!!arenaFullscreenElement()||arenaPortableTheater;
    const root=document.documentElement;
    const viewportHeight=Math.max(1,Math.min(window.innerHeight,window.visualViewport?.height||window.innerHeight));
    // v0.63: the scene starts under the fixed header. Measuring the stage instead let a scrolled
    // page grow the scene past the screen, hiding the scoreboard under the header.
    const header=document.querySelector('body>header');
    const headerBottom=header?Math.max(0,Math.round(header.getBoundingClientRect().bottom)):54;
    const top=consoleView?0:fullscreen?56:Math.max(headerBottom,stage?.getBoundingClientRect().top||0);
    if(!fullscreen&&root.classList.contains('arena-mobile-offline')&&(window.scrollY||document.documentElement.scrollTop))window.scrollTo(0,0);
    // UI LAYOUT CONTRACT: only the physical header bounds the scene.
    // Gameboy, Streamer abilities, panels, menus, and their sizes never subtract
    // any height from the game. They may overlay or extend past its 9:16 frame.
    const usable=Math.max(100,Math.floor(viewportHeight-top-(fullscreen&&!consoleView?2:0)));
    const view16=consoleView?Math.round(Math.min(1500,Math.max(800,540*window.innerWidth/usable))):960;
    if(view16!==arenaMobileView16W){arenaMobileView16W=view16;if(typeof renderBothScreensSimultaneously==='function')requestAnimationFrame(()=>renderBothScreensSimultaneously());}
    const next=usable+'px';
    if(root.style.getPropertyValue('--arena-mobile-video-height')!==next)
        root.style.setProperty('--arena-mobile-video-height',next);
    // v0.86: the scene sits right under the header (not centered behind it), and 16:9 fits below it.
    const grid=document.getElementById('dualMonitorsGrid'),wide=document.getElementById('viewport16x9');
    if(grid){grid.style.setProperty('padding-top',fullscreen?'0px':top+'px','important');grid.style.setProperty('align-items','flex-start','important');}
    if(wide)for(const [k,v] of [['max-height',next],['max-width',consoleView?'100vw':'calc('+next+'*16/9)']])fullscreen?wide.style.removeProperty(k):wide.style.setProperty(k,v,'important');
    root.style.setProperty('--arena-mobile-reserved-bottom','0px');
    if(typeof arenaMobileKeepStreamerSkillsVisible==='function')arenaMobileKeepStreamerSkillsVisible();
    if(typeof arenaMobileApplyLayout==='function')arenaMobileApplyLayout();
    const shelf=document.getElementById('arenaMobileControlShelf');
    const shelfH=(arenaPortableProfile.mode===ARENA_MOBILE_MODES.DIRECTOR&&!document.documentElement.classList.contains('arena-mobile-edit-controls')?74:
        Math.max(144,Number.parseFloat(root.style.getPropertyValue('--arena-mobile-player-shelf-height'))||145));
    // The shelf is a transparent overlay anchored to the *physical display*,
    // not a reserve under the video. A large joystick can cross the video edge.
    // Overlay controls live below the visual arena horizon, never in a
    // reserved footer that would reduce the gameplay canvas.
    const box=video?.getBoundingClientRect();
    const fraction=arenaPortableProfile.mode===ARENA_MOBILE_MODES.DIRECTOR?.87:.73;
    // v0.86: on phones taller than 9:16, the player's controls move into the free space under the scene.
    const candidate=box&&box.height>80
        ?Math.max(box.top+box.height*fraction,fraction<.8&&box.bottom<viewportHeight-8?viewportHeight:0)
        :viewportHeight-shelfH*.85;
    const topPx=Math.round(Math.max(56,Math.min(viewportHeight-shelfH-8,candidate)))+'px';
    if(root.style.getPropertyValue('--arena-mobile-controls-top')!==topPx)
        root.style.setProperty('--arena-mobile-controls-top',topPx);
    if(shelf)shelf.setAttribute('data-overlay-only','true');
    if(typeof arenaMobilePositionTestDrawer==='function')arenaMobilePositionTestDrawer();
    arenaMobileMeasureScreen(video,ratio==='16:9');
    // Consola: pause goes in the free band left of the arena, or next to its scoreboard.
    if(consoleView){
        const arena=document.getElementById('viewport16x9')?.getBoundingClientRect();
        const band=!arena||arena.left>=52;
        root.dataset.consoleBar=band?'band':'row';
        if(!band)root.style.setProperty('--arena-console-bar-left',Math.round(arena.left+arena.width*.215)+'px');
    }
}

function arenaPortableSetTheater(enabled){
    arenaPortableTheater=!!enabled;
    document.documentElement.classList.toggle('arena-mobile-theater',arenaPortableTheater);
    arenaPortableDockForView?.();
    requestAnimationFrame(arenaPortableFitMobileStage);
    refreshArenaPortableFloatingUI();
}
async function arenaPortableToggleFullscreen(){
    closeArenaOperatorPopover(false);
    arenaMobileSyncOverlayNavigation();
    if(arenaPortableTheater)return arenaPortableLeaveTheater();
    if(arenaFullscreenElement()){
        try{await document.exitFullscreen();return true;}catch(_){return false;}
    }
    if(await arenaPortableEnterPageFullscreen())return true;
    // Chrome's file/content provider may block requestFullscreen. Keep one
    // real responsive overlay inside the usable browser viewport, not a dead
    // fullscreen button. Browser chrome itself cannot be hidden with CSS.
    arenaPortableSetTheater(true);
    const feedback=document.getElementById('arenaPortableFeedback');
    if(feedback)feedback.textContent='Vista ampliada. Para ocultar las barras de Chrome, abre desde un servidor HTTPS compatible.';
    return true;
}

/* Mobile navigation consumes overlays before allowing a fullscreen exit.
   The history marker also lets Android's Back button close the current panel
   without navigating away from the standalone file. */
function arenaMobileCurrentOverlay(){
    if(document.getElementById('arenaGameHelp')?.hidden===false)return 'game-help';
    // v0.58 game menus sit above everything else, so Android Back closes them first.
    if(document.getElementById('arenaGameOptions')?.hidden===false)return 'game-options';
    if(document.getElementById('arenaGameAdvancedSheet')?.hidden===false)return 'game-advanced';
    if(document.getElementById('arenaGameRoster')?.hidden===false)return 'game-roster';
    if(document.getElementById('arenaGameRoom')?.hidden===false)return 'game-room';
    if(document.getElementById('arenaGamePause')?.hidden===false)return 'game-pause';
    if(document.getElementById('arenaGamePath')?.hidden===false)return 'game-path';
    if(document.getElementById('arenaGameProgress')?.hidden===false)return 'game-progress';
    const dialog=document.getElementById('arenaPortableSetup');
    if(dialog&&!dialog.hidden)return 'setup';
    if(isSettingsOpen)return 'settings';
    const quick=document.getElementById('arenaMobileQuickPanel');
    if(quick&&!quick.hidden)return 'quick';
    const menu=document.getElementById('arenaOperatorPopover');
    if(menu&&!menu.hidden)return 'menu';
    if(typeof arenaMobileTestState!=='undefined'&&arenaMobileTestState.open)return 'tests';
    return null;
}
function arenaMobileSyncOverlayNavigation(){
    const current=arenaMobileCurrentOverlay();
    const root=document.documentElement;
    root.classList.toggle('arena-mobile-overlay-open',current==='menu'||current==='settings'||current==='setup'||current==='quick');
    const ownPanel=history.state?.arenaMobilePanel&&history.state.arenaMobileDocument===arenaMobileHistoryDocument;
    if(current){
        if(!arenaMobileHistoryBackPending&&!ownPanel){
            try{history.pushState({...history.state,arenaMobilePanel:true,arenaMobileDocument:arenaMobileHistoryDocument},'');}catch(_){/* content:// may disallow pushState */}
        }
    }else if(ownPanel&&!arenaMobileHistoryBackPending){
        // Discard just our overlay entry, not the underlying page or fullscreen.
        // Several queued frame callbacks can run before popstate updates state.
        // A second back() would leave the downloaded game entirely.
        arenaMobileHistoryBackPending=true;
        history.back();
    }
}
function arenaMobileCloseTopPanel(){
    const open=id=>document.getElementById(id)?.hidden===false;
    if(open('arenaGameHelp')){arenaGameShowHelp(false);return 'game-help';}
    if(open('arenaGameAdvancedSheet')){arenaAdvancedShow(false);return 'game-advanced';}
    // Back, Escape and B leave the outfits first and then the screen.
    if(open('arenaGameRoster')){
        if(!document.getElementById('arenaRosterSkins').hidden){arenaRosterShowSkins(false);return 'game-roster-skins';}
    }else if(!open('arenaGameOptions')){
        if(open('arenaGamePath')){arenaPlayShowPath(false);return 'game-path';}
        if(open('arenaGameProgress')){arenaPlayShowProgress(false);return 'game-progress';}
    }
    const menu=document.getElementById('arenaOperatorPopover');
    const details=menu&&!menu.hidden?menu.querySelector('.arena-mobile-match-menu[open]'):null;
    if(details){details.open=false;return 'submenu';}
    if(document.getElementById('arenaGameOptions')?.hidden===false){arenaGameShowOptions(false);return 'game-options';}
    if(document.getElementById('arenaGameRoster')?.hidden===false){arenaGameShowRoster(false);return 'game-roster';}
    if(document.getElementById('arenaGameRoom')?.hidden===false){arenaRoomShow(false);return 'game-room';}
    if(document.getElementById('arenaGamePause')?.hidden===false){arenaGameLeavePause();return 'game-pause';}
    const dialog=document.getElementById('arenaPortableSetup');
    if(dialog&&!dialog.hidden){arenaGameClosePortableSetup();return 'setup';}
    const quick=document.getElementById('arenaMobileQuickPanel');
    if(quick&&!quick.hidden){arenaMobileHideQuickPanel();return 'quick';}
    if(isSettingsOpen){toggleSettingsModal(false);return 'settings';}
    if(menu&&!menu.hidden){closeArenaOperatorPopover(false);return 'menu';}
    if(typeof arenaMobileTestState!=='undefined'&&arenaMobileTestState.open){
        arenaMobileShowTestDrawer(false);return 'tests';
    }
    return null;
}
function arenaMobileInstallBackAndMenuClose(){
    // A reload inherits history.state, but not the old document's overlay.
    // Reuse a same-document root before creating a new marker to avoid BFCache
    // restoring an older game/profile when the new setup closes.
    if(history.state?.arenaMobilePanel&&history.state.arenaMobileDocument!==arenaMobileHistoryDocument){
        try{history.replaceState({...history.state,arenaMobilePanel:false},'');}catch(_){}
    }
    const menu=document.querySelector('#arenaOperatorPopover [data-operator-panel="mobile"]');
    if(menu&&!document.getElementById('arenaMobileMenuClose')){
        const button=document.createElement('button');
        button.id='arenaMobileMenuClose';button.type='button';
        button.textContent='×'; // Match the existing mobile setup and test-panel close buttons.
        button.title='Cerrar menú';button.setAttribute('aria-label','Cerrar menú');
        // Insert before the grid content so it remains visible at the top.
        (menu.querySelector('.arena-portable-menu-heading')||menu).appendChild(button);
        button.addEventListener('click',event=>{
            event.preventDefault();event.stopPropagation();
            closeArenaOperatorPopover(false);
            arenaMobileSyncOverlayNavigation();
        });
    }
    document.addEventListener('keydown',event=>{
        if(event.key!=='Escape'&&event.key!=='Backspace'&&event.key!=='BrowserBack')return;
        if(event.key==='Backspace'&&['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;
        if(!arenaMobileCurrentOverlay())return;
        event.preventDefault();event.stopImmediatePropagation();
        arenaMobileCloseTopPanel();arenaMobileSyncOverlayNavigation();
    },true);
    window.addEventListener('popstate',()=>{
        if(arenaMobileHistoryBackPending){
            arenaMobileHistoryBackPending=false;
            requestAnimationFrame(arenaMobileSyncOverlayNavigation);
            return;
        }
        const result=arenaMobileCloseTopPanel();
        if(result==='submenu'&&arenaMobileCurrentOverlay()){
            // The first Back leaves an open submenu and returns to the main menu.
            try{history.pushState({...history.state,arenaMobilePanel:true,arenaMobileDocument:arenaMobileHistoryDocument},'');}catch(_){}
        }
        document.documentElement.classList.toggle('arena-mobile-overlay-open',
            ['menu','settings','setup','quick'].includes(arenaMobileCurrentOverlay()));
    });
    // Native menu and settings handlers execute during bubbling; measure their
    // final state on the next frame, including toggle-to-close and outside taps.
    for(const type of ['click','change','toggle']){
        document.addEventListener(type,()=>requestAnimationFrame(arenaMobileSyncOverlayNavigation),true);
    }
    requestAnimationFrame(arenaMobileSyncOverlayNavigation);
}

function arenaMobileHideQuickPanel(){
    const panel=document.getElementById('arenaMobileQuickPanel');
    if(!panel||panel.hidden)return;
    panel.hidden=true;
    for(const id of ['arenaMobileMatchShortcut','arenaMobileProtaShortcut'])document.getElementById(id)?.setAttribute('aria-expanded','false');
    requestAnimationFrame(arenaMobileSyncOverlayNavigation);
}
function arenaMobileToggleQuickPanel(which){
    const panel=document.getElementById('arenaMobileQuickPanel');
    if(!panel)return;
    const repeat=!panel.hidden&&panel.dataset.view===which;
    arenaMobileHideQuickPanel();
    if(repeat)return;
    closeArenaOperatorPopover(false);
    if(isSettingsOpen)toggleSettingsModal(false);
    if(typeof arenaMobileTestState!=='undefined'&&arenaMobileTestState.open)arenaMobileShowTestDrawer(false);
    panel.dataset.view=which;panel.hidden=false;
    for(const id of ['arenaMobileMatchPanel','arenaMobileProtaPanel'])document.getElementById(id).hidden=(id!=='arenaMobile'+(which==='match'?'Match':'Prota')+'Panel');
    document.getElementById(which==='match'?'arenaMobileMatchShortcut':'arenaMobileProtaShortcut')?.setAttribute('aria-expanded','true');
    arenaMobileSyncOverlayNavigation();
}
function installArenaPortableFloatingUI(){
    const hud=document.createElement('nav');
    hud.id='arenaMobileFloating';
    hud.setAttribute('aria-label','Accesos flotantes del juego');
    hud.innerHTML='<button type="button" id="arenaPortableToggleGuide" aria-label="Mostrar instrucciones" title="Mostrar instrucciones">?</button><button type="button" id="arenaPortableFullscreen" aria-label="Pantalla completa" title="Pantalla completa">⛶</button><output id="arenaPortableToast" role="status" hidden></output>';
    document.body.appendChild(hud);
    const fullscreenBar=document.createElement('header');
    fullscreenBar.id='arenaMobileFullscreenBar';
    fullscreenBar.setAttribute('aria-label','Barra de Arena Live en pantalla completa');
    fullscreenBar.hidden=true;
    document.body.appendChild(fullscreenBar);
    const pause=document.createElement('button');
    pause.id='arenaMobilePause';pause.type='button';pause.textContent='⏸';pause.setAttribute('aria-label','Pausar combate');
    pause.onclick=()=>{
        // In the game the pause button opens the pause menu; with streamer tools it pauses as before.
        if(arenaGameMode()&&!arenaPortableSetupOpen){arenaGameShowPause(true);return;}
        document.getElementById('arenaDualPauseBtn')?.click();refreshArenaPortableFloatingUI();};
    hud.prepend(pause);
    const shortcut=document.createElement('button');shortcut.id='arenaMobileModeShortcut';shortcut.type='button';shortcut.textContent='🎛';
    shortcut.onclick=()=>arenaPortableSetMode(arenaPortableProfile.mode===ARENA_MOBILE_MODES.PLAYER?ARENA_MOBILE_MODES.DIRECTOR:ARENA_MOBILE_MODES.PLAYER);
    const tests=document.createElement('button');tests.id='arenaMobileTestsShortcut';tests.type='button';tests.textContent='🧪';tests.setAttribute('aria-label','Abrir opciones del Modo espectador');
    tests.onclick=()=>{if(arenaPortableProfile.mode!==ARENA_MOBILE_MODES.DIRECTOR)arenaPortableSetMode(ARENA_MOBILE_MODES.DIRECTOR);arenaMobileShowTestDrawer(!arenaMobileTestState.open);};
    pause.after(tests);tests.after(shortcut);
    const matchShortcut=document.createElement('button');matchShortcut.id='arenaMobileMatchShortcut';matchShortcut.type='button';matchShortcut.textContent='🎲';matchShortcut.title='Partida';matchShortcut.setAttribute('aria-label','Partida');matchShortcut.setAttribute('aria-expanded','false');matchShortcut.onclick=()=>arenaMobileToggleQuickPanel('match');shortcut.after(matchShortcut);
    const protaShortcut=document.createElement('button');protaShortcut.id='arenaMobileProtaShortcut';protaShortcut.type='button';protaShortcut.textContent='⚔️';protaShortcut.title='Anfitrión';protaShortcut.setAttribute('aria-label','Anfitrión');protaShortcut.setAttribute('aria-expanded','false');protaShortcut.onclick=()=>arenaMobileToggleQuickPanel('prota');matchShortcut.after(protaShortcut);
    const quickPanel=document.createElement('section');quickPanel.id='arenaMobileQuickPanel';quickPanel.hidden=true;quickPanel.setAttribute('aria-label','Accesos de Partida y Anfitrión');quickPanel.innerHTML='<div id="arenaMobileMatchPanel" hidden></div><div id="arenaMobileProtaPanel" hidden></div>';document.body.appendChild(quickPanel);
    document.addEventListener('pointerdown',event=>{if(!event.target.closest('#arenaMobileQuickPanel,#arenaMobileMatchShortcut,#arenaMobileProtaShortcut'))arenaMobileHideQuickPanel();},true);
    // The toolbar is outside the battle viewport, including in native fullscreen.
    const topMenu=document.getElementById('arenaMobileMoreBtn');
    const fullscreenControl=hud.querySelector('#arenaPortableFullscreen');
    if(topMenu&&fullscreenControl)hud.insertBefore(topMenu,fullscreenControl);
    hud.querySelector('#arenaPortableToggleGuide').addEventListener('click',()=>setArenaPortableGuideVisible(!arenaPortableGuideVisible));
    hud.querySelector('#arenaPortableFullscreen').addEventListener('click',()=>{void arenaPortableToggleFullscreen();});
    hud.querySelector('#arenaPortableToast').onclick=arenaPortableClearReport;
    const menu=document.querySelector('#arenaOperatorPopover [data-operator-panel="mobile"]');
    if(menu){
        const heading=document.createElement('div');
        heading.className='arena-portable-menu-heading';
        heading.textContent='ARENA LIVE · OPCIONES';
        menu.prepend(heading);
        const actions=document.createElement('div');
        actions.className='arena-portable-menu-extra';
        actions.innerHTML='<div class="arena-mobile-mode-menu"><strong>Modo de juego</strong><button type="button" id="arenaPortableModePlayer" aria-pressed="false">🎮 Modo jugador</button><button type="button" id="arenaPortableModeDirector" aria-pressed="false">🎛 Modo espectador</button></div><button type="button" id="arenaPortableGuideMenu" aria-pressed="false">❔ Instrucciones</button><button type="button" id="arenaPortableAbout">ⓘ Acerca del juego</button><output id="arenaPortableFeedback" role="status" aria-live="polite"></output>';
        menu.insertBefore(actions,menu.children[1]||null);
        actions.querySelector('#arenaPortableGuideMenu').onclick=()=>{setArenaPortableGuideVisible(!arenaPortableGuideVisible);closeArenaOperatorPopover(false);};
        // v0.71: in Modo espectador, Modo jugador goes back to the game (the old Volver al modo juego).
        actions.querySelector('#arenaPortableModePlayer').onclick=()=>{closeArenaOperatorPopover(false);arenaPortableSetStreamerTools(false);};
        actions.querySelector('#arenaPortableModeDirector').onclick=()=>{arenaPortableSetMode(ARENA_MOBILE_MODES.DIRECTOR);closeArenaOperatorPopover(false);};
        actions.querySelector('#arenaPortableAbout').onclick=()=>{
            closeArenaOperatorPopover(false);arenaPortableOpen();
            document.getElementById('arenaPortableNotice').hidden=false;
        };
        // Offline control menu: omit streaming connections and OBS-specific entries.
        for(const key of ['arenaViewMenuBtn','arenaFullscreenMenuBtn','arenaDualChatToggleBtn','arenaDualTikTokConnectBtn','arenaDualTestsToggle','btnFullscreenDual']){
            menu.querySelector('[data-forward-control="'+key+'"]')?.remove();
        }
        const round=document.createElement('div');round.className='arena-mobile-match-menu';
        round.setAttribute('aria-label','Partida');
        round.innerHTML='<strong>🎲 Partida</strong>';
        const next=document.getElementById('arenaPortableQuick');
        const lobby=menu.querySelector('[data-forward-control="arenaDualLobbyBtn"]');
        const rematch=menu.querySelector('[data-forward-control="arenaDualRematchBtn"]');
        if(next){next.textContent='＋ Nueva partida';round.appendChild(next);}
        if(lobby){lobby.textContent='🚪 Abrir sala';round.appendChild(lobby);}
        if(rematch){rematch.textContent='🔄 Revancha';round.appendChild(rematch);}
        document.getElementById('arenaMobileMatchPanel')?.appendChild(round);
        round.addEventListener('click',event=>{if(event.target.closest('button'))arenaMobileHideQuickPanel();});
        const prota=document.getElementById('arenaProtaClassToolbar');
        if(prota){document.getElementById('arenaMobileProtaPanel')?.appendChild(prota);prota.querySelector('select')?.addEventListener('change',()=>{arenaMobileHideQuickPanel();refreshArenaPortableFloatingUI();});}
    }
    const label=document.getElementById('arenaProtaClassLabel');if(label)label.textContent=arenaMobileText('🎭 Anfitrión');
    const bottom=document.getElementById('arenaMobileMoreBtn');
    if(bottom)bottom.textContent='☰';
    arenaPortableSyncModeControls();
    refreshArenaPortableFloatingUI();
}

// ===== v0.58: the phone opens as a game. The streamer tools stay, behind Options. =====
// Desktop and OBS never load this file, so they keep working exactly as before.
let arenaGameMatchStarted=false,arenaGamePausedByMenu=false,arenaGameTitleTimer=null,arenaGameTitleFrame=0;
function arenaGameMode(){return !arenaPortableProfile.streamerTools;}
function arenaGameSheetsOpen(){return ARENA_GAME_SHEETS.some(id=>{const n=document.getElementById(id);return n&&!n.hidden;});}
function arenaGameApplyShell(){
    const game=arenaGameMode(),root=document.documentElement;
    root.classList.toggle('arena-mobile-game',game);
    root.classList.toggle('arena-game-sheet-open',arenaGameSheetsOpen());
    arenaGameSyncOptions();
}
function arenaGameSetPaused(paused){
    if(isGamePaused!==paused)document.getElementById('arenaDualPauseBtn')?.click();
    if(isGamePaused!==paused)isGamePaused=paused;
    refreshArenaPortableFloatingUI();
}
// v1.01: the title's corner button puts the whole page in fullscreen, so the browser bars go away
// for the menus and the match. The game's own fullscreen (one view) still opens on top of it, and for the
// game the page level counts as no fullscreen, so its layout stays as it is without browser bars.
const ARENA_GAME_FS_ICONS={enter:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>',exit:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>'};
function arenaGameSyncFullscreenButton(){
    const button=document.getElementById('arenaGameFullscreen');if(!button)return;
    button.hidden=!(document.fullscreenEnabled&&typeof document.documentElement.requestFullscreen==='function');
    const on=!!document.fullscreenElement,label=arenaMobileText(on?'Salir de pantalla completa':'Pantalla completa');
    if(button.dataset.fs!==String(on)){button.dataset.fs=String(on);button.innerHTML=on?ARENA_GAME_FS_ICONS.exit:ARENA_GAME_FS_ICONS.enter;}
    button.setAttribute('aria-pressed',String(on));button.setAttribute('aria-label',label);button.title=label;
}
async function arenaGameTogglePageFullscreen(){
    try{
        if(document.fullscreenElement)await document.exitFullscreen();
        else await document.documentElement.requestFullscreen({navigationUI:'hide'});
    }catch(_){/* The browser said no (for example a file opened from some Android apps); the page stays as it was. */}
    arenaGameSyncFullscreenButton();
    requestAnimationFrame(arenaGameDrawTitle);
}
// Back at the title from a match in one-view fullscreen: leave that view so the title shows, and keep the
// page without browser bars when the browser allows it.
function arenaGameTitleLeaveViewFullscreen(){
    // The page keeps its fullscreen for the menus; only the match view closes.
    if(arenaPortableTheater){arenaPortableTheaterNative=arenaPortableTheaterOwnsPage=false;arenaPortableSetTheater(false);}
    const el=document.fullscreenElement;if(!el||el===document.documentElement)return;
    document.exitFullscreen().then(()=>{if(!document.fullscreenElement)return document.documentElement.requestFullscreen?.({navigationUI:'hide'});}).catch(()=>{}).finally(arenaGameSyncFullscreenButton);
}
function arenaGameShowTitle(show){
    const title=document.getElementById('arenaGameTitle');if(!title)return;
    title.hidden=!show;
    clearInterval(arenaGameTitleTimer);arenaGameTitleTimer=null;
    if(show){arenaGameTitleLeaveViewFullscreen();arenaGameSyncFullscreenButton();arenaGameDrawTitle();arenaGameTitleTimer=setInterval(arenaGameDrawTitle,34);document.getElementById('arenaGamePlay')?.focus({preventScroll:true});}
    arenaGameApplyShell();
    if(show){clearArenaNarrator();arenaPlayReturnRules();if(arenaPlaySession.kind!=='quick')arenaPlaySession={kind:'quick',stage:-1,startTick:0,done:false};arenaPlaySyncTitle();}
    arenaPlaySyncTraining();
}
function arenaGameShowPause(show){
    const sheet=document.getElementById('arenaGamePause');if(!sheet)return;
    if(show&&sheet.hidden){arenaGamePausedByMenu=!isGamePaused;arenaGameSetPaused(true);}
    sheet.hidden=!show;arenaGameApplyShell();requestAnimationFrame(arenaMobileSyncOverlayNavigation);
    if(show)document.getElementById('arenaGameResume')?.focus({preventScroll:true});
    arenaNetDecorate();
}
function arenaGameShowOptions(show){
    const sheet=document.getElementById('arenaGameOptions');if(!sheet)return;
    sheet.hidden=!show;if(show){for(const group of sheet.querySelectorAll('.arena-game-more'))group.open=false;arenaGameSyncOptions();arenaPlaySyncNarrator();void loadArenaPack().then(arenaPlaySyncNarrator);}arenaGameApplyShell();requestAnimationFrame(arenaMobileSyncOverlayNavigation);
    if(show)document.getElementById('arenaGameOptionsClose')?.focus({preventScroll:true});
    else if(arenaPortableSetupOpen){arenaPortableSyncSetupFields({keepDraft:true});arenaGameSyncRules(document.getElementById('arenaPortableRules'));document.getElementById('arenaPortableOptions')?.focus({preventScroll:true});}
}
// v0.72: the combinations guide. Each move lists the control for the chosen scheme and the PC keys.
const ARENA_GAME_AIM_NOTES=Object.freeze({sling:'Aprieta un botón, desliza y suelta: la acción sale al lado contrario.',direct:'Aprieta un botón, desliza y suelta: la acción sale hacia tu dedo.',off:'La acción sale al tocar y apunta con el joystick.'});
const ARENA_GAME_HELP=[
    ['Smash y Duelo (de 8 a 2 en pie)',[
        ['Salto','Toca ↑','Toca a la derecha','I o Espacio','En el aire el botón pasa a ⇈ Doble: un segundo salto.'],
        ['Salto corto','Toca ↑ muy rápido','Solo con joystick o mando','Toque rápido de I o Espacio','Si sueltas el salto enseguida, saltas a media altura.','Toque rápido de Espacio'],
        ['Golpe','Toca ⚔','Desliza a un lado','K','Golpe rápido hacia donde miras. En el aire, hacia atrás sale una patada hacia atrás.'],
        ['Golpe con dirección','Joystick + ⚔','Desliza ↑ ↓ o en diagonal','W/S + K','Apunta arriba, abajo o en diagonal. Una flecha en ⚔ muestra hacia dónde sale.'],
        ['Apuntar con el botón','Aprieta, desliza y suelta','Solo con joystick','','Golpe, Especial y Dash salen hacia donde deslizas, y una flecha pequeña en el botón lo muestra. Regresa el dedo al centro para cancelar. Se cambia en Opciones, Avanzados.'],
        ['Cadena','Ocho veces ⚔','Desliza ocho veces','K ×8','Tres golpes rápidos, una estocada, un gancho que los sube, dos en el aire y el 💥 Remate, que sale hacia donde apuntes. Cada golpe aturde más que el anterior.'],
        ['Remate cargado','Mantén ⚔ (💥 Cargando) y suelta','Desliza a un lado y mantén','Mantén K y suelta','Más daño y lanza más lejos. Mientras cargas aguantas 3 golpes.'],
        ['Defensa','Mantén 🛡 Defensa','Toca rápido a la izquierda','Mantén J','Para los golpes de frente; se gasta si lo usas mucho.'],
        ['Dash','Joystick a un lado + 💨 Dash','Toca a la izquierda y desliza','J + A/D','Un paso rápido sin recibir daño.'],
        ['Esquiva','En el aire: 🌀 Esquiva','En el aire, toca a la izquierda y desliza','J + A/D en el aire','Un instante sin recibir daño, una vez por salto.'],
        ['Contra','🛡 Defensa justo antes del golpe','Toca a la izquierda justo antes del golpe','J justo antes del golpe','Paras el golpe y devuelves uno.'],
        ['Bloqueo justo','🛡 Defensa justo antes del golpe','Toca a la izquierda justo antes del golpe','J justo antes del golpe','Dentro de una cadena: aprieta Defensa justo antes del siguiente golpe y la cortas. Los primeros golpes son más fáciles; si te equivocas, espera medio segundo.'],
        ['Agarre','Mantén 🛡 y toca ⚔','Toca a la izquierda y desliza a un lado','Mantén J y pulsa K','Atraviesa la defensa, sujeta al rival y lo lanza hacia donde apuntes. Si fallas, quedas quieto un momento.'],
        ['Especial','Toca Especial','Mantén el pulgar derecho','L','El poder de tu luchador; gasta energía.'],
        ['Colgarse del borde','Automático al caer junto al borde','Automático al caer junto al borde','','Te agarras solo y recuperas tus saltos. Solo en los bordes del escenario, no en las plataformas chicas. Abajo mientras caes lo deja pasar.'],
        ['Desde el borde','Joystick hacia el escenario sube · ⚔ golpea · 🛡 rueda','Desliza a la izquierda hacia el escenario y subes','W o hacia el escenario sube · I salta · K golpea · J rueda','Salto da un salto alto; abajo o hacia afuera te sueltas. A los 3 s te sueltas solo.','W o hacia el escenario sube · Espacio salta']]],
    ['Ultra',[
        ['Ultra','Especial con energía llena','Mantén el pulgar derecho con energía llena','L con energía llena','Con la energía llena, tu especial es un ultra, con su propia escena. En Arena y Smash, aguanta antes 60 s con la energía llena, sin gastarla (20 s en Solo Arena y Solo Smash).']]],
    ['Arena (9 o más en pie)',[
        ['Dash','Joystick + 💨 Dash','Toca rápido a la izquierda','J + dirección','Corres hacia un lado y empujas a quien choques.','IJKL lejos del rival, o dos toques de WASD'],
        ['Bolos','Automático','Automático','','Quien sale volando tumba a los que choca.'],
        ['Eventos de arena','Automático','Automático','','Viento, derrumbe o arena que se achica: mira el aviso.']]]
];
// v0.83: the PC keys of the «Direccional» keyboard scheme (IJKL are directions). v0.90: a row's sixth field overrides it.
const ARENA_GAME_HELP_DIR={'Salto':'Espacio','Golpe':'J o L hacia el rival','Golpe con dirección':'I arriba · K abajo, o W/S con J o L','Remate cargado':'Mantén hacia el rival y suelta','Defensa':'Mantén la tecla contraria al rival','Dash':'Contraria + A/D, o dos toques de A/D','Esquiva':'Contraria + A/D en el aire','Contra':'Contraria justo antes del golpe','Bloqueo justo':'Contraria justo antes del golpe','Agarre':'Mantén la contraria y pulsa hacia el rival','Especial':'O (con W o I apunta arriba)','Cadena':'Ocho veces hacia el rival','Súper':'O con energía llena'};
// v0.97.1: the controller buttons, as ARENA_MOBILE_PAD_BUTTONS in mobile-touch.js maps them.
const ARENA_GAME_HELP_PAD=[['Mover y apuntar','Stick izquierdo o cruceta',''],['Salto','A / ✕','Dos veces: doble salto. Un toque rápido: salto corto.'],['Golpe','X / □','Mantenlo para el remate cargado.'],['Defensa','B / ○, LB o LT','Con una dirección: dash. En el aire: esquiva.'],['Especial','Y / △, RB o RT',''],['Pausa','Start','Pausa o continúa.']];
function arenaGameBuildHelp(){
    const t=value=>escapeHTML(arenaMobileText(value)),touch=arenaPortableProfile.touchMode==='touch';
    const list=document.getElementById('arenaGameHelpList');if(!list)return;
    document.getElementById('arenaGameHelpTitle').textContent=arenaMobileText('Cómo pelear');
    const dirKeys=typeof window.arenaKeySchemeValue==='function'&&window.arenaKeySchemeValue()==='dir';
    list.innerHTML=ARENA_GAME_HELP.map(([section,moves])=>'<h3>'+t(section)+'</h3>'+moves.map(([name,joystick,tactile,keyboard,about,dirKey])=>(keyboard=dirKeys&&(dirKey||ARENA_GAME_HELP_DIR[name])||keyboard,
        // v1.42 · The move and its button at a glance; what it does opens with a tap.
        '<details class="arena-game-move"><summary><b>'+t(name)+'</b><span>'+t(touch?tactile:joystick)+'</span>'+(keyboard?'<kbd>⌨ '+t(keyboard)+'</kbd>':'')+'</summary><small>'+t(about)+'</small></details>')).join('')).join('')
        +'<h3>'+t('Con mando (Xbox, PlayStation o genérico)')+'</h3>'+ARENA_GAME_HELP_PAD.map(([name,button,about])=>'<div class="arena-game-move"><b>'+t(name)+'</b><span>'+t(button)+'</span>'+(about?'<small>'+t(about)+'</small>':'')+'</div>').join('')
        +'<p class="arena-game-tip">'+t('Mientras usas el mando, los botones de la pantalla se ocultan; toca la pantalla para que vuelvan.')+'</p>'
        +'<p class="arena-game-tip">💡 '+t('Con menos vida sales volando más lejos.')+'</p>';
    document.getElementById('arenaGameHelpClose').textContent=arenaMobileText('Listo');
}
function arenaGameShowHelp(show){
    const sheet=document.getElementById('arenaGameHelp');if(!sheet)return;
    if(show)arenaGameBuildHelp();
    sheet.hidden=!show;arenaGameApplyShell();requestAnimationFrame(arenaMobileSyncOverlayNavigation);
    if(show)document.getElementById('arenaGameHelpClose')?.focus({preventScroll:true});
    else if(!document.getElementById('arenaGamePause')?.hidden)document.getElementById('arenaGamePauseHelp')?.focus({preventScroll:true});
    else if(!document.getElementById('arenaGameTitle')?.hidden)document.getElementById('arenaGameHelpBtn')?.focus({preventScroll:true});
}
// v0.62: Esc and P toggle the game pause; they close an open sheet first and do nothing on the title or setup.
function arenaGamePauseKey(){
    const open=id=>!document.getElementById(id)?.hidden;
    if(open('arenaGameHelp')){arenaGameShowHelp(false);return;}
    if(document.getElementById('arenaGameAdvancedSheet')?.hidden===false){arenaAdvancedShow(false);return;}
    if(arenaPortableSetupOpen||open('arenaGameTitle')||open('arenaGameResult'))return;
    if(open('arenaGameHelp'))arenaGameShowHelp(false);else if(open('arenaGameOptions'))arenaGameShowOptions(false);else if(open('arenaGameRoster'))arenaGameShowRoster(false);else if(open('arenaGamePause'))arenaGameLeavePause();else arenaGameShowPause(true);
}
function arenaGameLeavePause(){
    // Hands the match back unpaused, so the setup dialog can restore that state when closed.
    arenaGameShowPause(false);arenaGameShowOptions(false);
    if(isGamePaused)arenaGameSetPaused(false);
}
// v0.61: the fighters screen. Picking a card sets the class used by Jugar and Revancha.
const ARENA_GAME_POWER_TEXT={kame:['Onda de energía','Una onda recta que golpea a todos los que tiene delante.'],ninja:['Esfera giratoria','Una esfera que gira y golpea al rival más cercano.'],titan:['Terremoto','Golpea el suelo y sacude a los que están cerca.'],trueno:['Relámpago','Hace caer rayos sobre los rivales cercanos.'],esmeralda:['Enredaderas','Una enredadera que salta de un rival a otro.'],bushido:['Corte de katana','Un tajo de luz que sale de la katana y corta todo a su paso.'],guardian:['Giro de espada','Gira 760° con la espada y golpea a todos los que toca.']};
function arenaGameSetClass(key){
    if(!Object.hasOwn(CLASS_COMMANDS,key))return false;
    arenaPortableProfile={...arenaPortableProfile,classKey:key};arenaPortableRemember();
    const select=document.getElementById('arenaPortableClass');if(select&&!select.disabled){select.value=key;arenaPortableSyncPickers();}
    arenaGameSyncRoster();arenaGameDrawSkins();arenaGameDrawTitle();return true;
}
// v0.61: in the game the match ends on a result screen instead of the LIVE lobby.
let arenaGameLastResult=null;
function arenaGameShowResult(result){
    const sheet=document.getElementById('arenaGameResult');if(!sheet)return;
    arenaGameLastResult=result||null;sheet.hidden=!result;
    if(result){
        const standings=result.standings||[],index=standings.findIndex(f=>f.isStreamer),me=standings[index],won=arenaPlayWon(result),squad=arenaSquadOf(result.winner);
        const t=arenaMobileText,title=t(result.draw?'EMPATE':won?'¡GANASTE!':squad&&me?.side?'DERROTA':'PUESTO')+(result.draw||won||squad&&me?.side?'':' '+(index>=0?index+1:'—')+' / '+standings.length);
        const line=squad?arenaSquadWins(squad.key):result.winner&&!won?t('Ganador:')+' '+getFighterDisplayName(result.winner)+' · '+getFighterClassTitle(result.winner):result.draw&&result.reason==='timed'?arenaResultText('help'):t(result.draw?'Nadie quedó en pie.':'Fuiste el último en pie.');
        sheet.dataset.outcome=won?'win':result.draw?'draw':'lose';
        document.getElementById('arenaGameResultTitle').textContent=title;
        document.getElementById('arenaGameResultLine').textContent=line;
        document.getElementById('arenaGameResultPlace').textContent=index>=0?String(index+1):'—';
        document.getElementById('arenaGameResultKills').textContent=me?String(me.kills||0):'0';
        document.getElementById('arenaGameResultDamage').textContent=me?String(Math.round(me.damageDealt||0)):'0';
        document.getElementById('arenaGameResultRematch')?.focus({preventScroll:true});
    }
    arenaGameApplyShell();arenaNetDecorate();if(result)arenaPlayDecorateResult();
}
// Title fighters in art pixels: distance between them, the tallest one and the half width of the group.
const ARENA_TITLE_CAST=Object.freeze({step:72,tall:102,side:112});
function arenaGameDrawTitle(){
    const canvas=document.getElementById('arenaGameTitleArt');if(!canvas||typeof ArenaRender==='undefined')return;
    const box=canvas.getBoundingClientRect(),w=Math.max(160,Math.round(box.width||innerWidth)),h=Math.max(240,Math.round(box.height||innerHeight));
    // v1.48: the canvas has the screen's own pixels, so every fighter pixel is a whole number of them.
    const dpr=Math.max(1,Math.min(3,window.devicePixelRatio||1)),cw=Math.round(w*dpr),ch=Math.round(h*dpr);
    if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
    const ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingEnabled=false;
    if(!ArenaRender.paintPixelBackdrop||!ArenaRender.paintPixelBackdrop(ctx,w,h,'LOBBY')){ctx.fillStyle='#16141e';ctx.fillRect(0,0,w,h);}
    // The world is 960 wide; fit the stage to the phone and stand three fighters on it.
    // v0.61: the fighters stand above the menu; on a short landscape phone the menu sits on the right.
    // v1.01: on any screen wider than tall the logo and fighters share the left side; standing up, the fighters
    // stand right above the menu so it never covers them.
    const wide=matchMedia('(orientation:landscape) and (min-aspect-ratio:5/4)').matches,groundY=430;
    const zoom=wide?Math.min(w/820,h/470):Math.min(w/430,h/620);
    const menu=document.querySelector('#arenaGameTitle .arena-game-menu')?.getBoundingClientRect();
    const logo=document.querySelector('#arenaGameTitle .arena-game-logo')?.getBoundingClientRect();
    const sx=wide&&logo&&logo.width?Math.max(250*zoom,Math.min(w*.4,logo.left+logo.width/2)):w/2;
    const sy=!wide&&menu&&menu.top>0?Math.max(h*.45,Math.min(h*.66,menu.top-box.top-10*zoom)):h*(wide?.84:.62);
    ctx.save();ctx.translate(sx,sy);ctx.scale(zoom,zoom);ctx.translate(-480,-groundY);
    ArenaRender.paintPixelStage?.(ctx,250,groundY,460,'LOBBY');
    arenaGameTitleFrame=performance.now()/85%12;
    ctx.restore();
    // v1.48: the three share one scale, as in the fight, so each keeps its own height. It is as large as the
    // room between the logo, the menu and the edges allows, and on a short phone about the size they always had.
    const logoEnd=logo&&logo.height?logo.bottom-box.top:0,right=wide&&menu&&menu.width?menu.left-box.left:w;
    const room=Math.min(zoom*1.85,(sy-logoEnd-6)/ARENA_TITLE_CAST.tall,right/2/ARENA_TITLE_CAST.side);
    const px=Math.max(1,Math.floor(room*dpr+.01),Math.round(zoom*dpr+.1))/dpr,snap=v=>Math.round(v*dpr)/dpr,r=px*ArenaRender.PIXEL_FIGHTER.artHeight/3;
    const side=ARENA_TITLE_CAST.side*px,cx=Math.max(side,Math.min(sx,right-side));
    const cast=[{archetype:'ninja',skin:1,at:-1,facing:1},{archetype:'esmeralda',skin:3,at:1,facing:-1},{archetype:arenaPortableProfile.classKey,skin:arenaPortableProfile.skin,look:arenaPortableProfile.look,at:0,facing:1}];
    for(const f of cast)ArenaRender.drawPixelFighter?.(ctx,{x:snap(cx+f.at*ARENA_TITLE_CAST.step*px),y:snap(sy),r,archetype:f.archetype,state:'idle',frame:arenaGameTitleFrame,facing:f.facing,skin:f.skin,look:f.look||0});
}
// Nueva partida shows the chosen fighter on one card (portable/mobile-roster.js).
function arenaGameDrawSkins(){if(typeof arenaRosterDrawSetup==='function')arenaRosterDrawSetup();}
function arenaGameSetLook(look){
    const value=Number(look);if(!Number.isInteger(value)||value<0||value>4)return false;
    arenaPortableProfile={...arenaPortableProfile,look:value};arenaPortableRemember();
    if(typeof arenaProtaLook!=='undefined')arenaProtaLook=value;
    arenaGameDrawSkins();return true;
}
function arenaGameSetSkin(skin){
    const value=Number(skin);if(!Number.isInteger(value)||value<0||value>3)return false;
    arenaPortableProfile={...arenaPortableProfile,skin:value};arenaPortableRemember();
    arenaGameDrawSkins();return true;
}
// v1.117 · «Bots: Quietos» stays chosen after closing the game. The path and the training borrow the switch without saving it.
function arenaGameSetBots(fight){
    if(fight!==autoAttackEnabled)toggleAutoAttackLive();
    arenaPortableProfile={...arenaPortableProfile,stillBots:!fight};arenaPortableRemember();
}
// How transparent the joystick and the buttons are while nobody touches them, from 0 to 70 %.
const arenaGameClearButtons=()=>arenaPortableProfile.clearButtons||0;
function arenaGameSetClearButtons(value){
    arenaPortableProfile={...arenaPortableProfile,clearButtons:Math.max(0,Math.min(70,Math.round(Number(value)||0)))};arenaPortableRemember();arenaGameSyncOptions();
}
// Opciones › Controles › Acomodar botones: the menus step aside to show the arena and come back with ✓.
function arenaGameArrangeButtons(){
    const root=document.documentElement,setup=root.classList.contains('arena-mobile-setup-open');
    const open=[...ARENA_GAME_SHEETS,'arenaPortableSetup'].map(id=>document.getElementById(id)).filter(n=>n&&!n.hidden);
    const show=on=>{for(const n of open)n.hidden=!on;root.classList.toggle('arena-mobile-setup-open',on&&setup);arenaGameApplyShell();requestAnimationFrame(arenaMobileSyncOverlayNavigation);};
    show(false);arenaMobileEditButtons(true,()=>{show(true);document.getElementById('arenaGameArrange')?.focus({preventScroll:true});});
}
// v1.105 · A gold number on each closed group of Avanzados: how many of its settings are not the factory ones.
function arenaGameSyncAdvanced(){
    const rules=ARENA_COMBAT_RULE_START,start=ARENA_START_DEFAULTS,run=ARENA_RUNTIME_DEFAULTS,voice=ARENA_NARRATOR_DEFAULTS;
    const lists={
        arenaGameSoundMore:[[arenaRuntime.sfxVolume,run.sfxVolume],[arenaRuntime.musicVolume,run.musicVolume],[arenaNarratorSettings.echo,voice.echo],[arenaNarratorSettings.mega,voice.mega],[arenaNarratorSettings.volume,voice.volume]],
        arenaGameControlsMore:[[typeof arenaMobileAimMode==='undefined'?'direct':arenaMobileAimMode,'direct']],
        arenaGameDisplayMore:[[arenaGameClearButtons(),0],[showFighterNames,true],[showFighterHpBars,true],[showCombatNumbers,start.combatNumbers],[showAimArrow,true],[arenaEngageStored.bubbles,ARENA_ENGAGE_DEFAULTS.bubbles],[arenaScreenShake,ARENA_DEFAULT_SCREEN_SHAKE],[Number(arenaRuntime.renderFps),Number(run.renderFps)]],
        arenaGameTuning:[[autoAttackEnabled,true],[autoAudienceRate,start.autoAudienceRate],...['powerMode','finisher','maxHp','damage','knockback','movement','modeHeal'].map(key=>[arenaCombatRules[key],rules[key]])]
    };
    for(const [id,list] of Object.entries(lists)){
        const summary=document.querySelector('#'+id+'>summary'),count=list.filter(([now,factory])=>now!==factory).length;if(!summary)continue;
        if(count)summary.dataset.changes=String(count);else delete summary.dataset.changes;
    }
}
function arenaGameSyncOptions(){
    const sheet=document.getElementById('arenaGameOptions');if(!sheet)return;
    const volume=document.getElementById('arenaGameVolume'),music=document.getElementById('arenaGameMusic'),sfx=document.getElementById('arenaGameSfx');
    if(volume&&document.activeElement!==volume)volume.value=String(arenaRuntime.masterVolume);
    if(sfx&&document.activeElement!==sfx)sfx.value=String(arenaRuntime.sfxVolume);
    if(music&&document.activeElement!==music)music.value=String(arenaRuntime.musicVolume);
    sheet.querySelectorAll('[data-game-touch]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gameTouch===arenaPortableProfile.touchMode)));
    if(typeof arenaMobileAimMode!=='undefined'){
        sheet.querySelectorAll('[data-mobile-aim]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mobileAim===arenaMobileAimMode)));
        const stick=arenaPortableProfile.touchMode==='joystick',group=document.getElementById('arenaGameControlsMore'),note=document.getElementById('arenaGameAimNote');
        if(group)group.hidden=!stick;
        document.getElementById('arenaGameArrangeRow').hidden=!stick||arenaPortableProfile.mode===ARENA_MOBILE_MODES.DIRECTOR; // a viewer has no fight buttons
        if(note)note.textContent=arenaMobileText(ARENA_GAME_AIM_NOTES[arenaMobileAimMode]);
    }
    if(typeof arenaMobileVibration!=='undefined'){
        sheet.querySelectorAll('[data-mobile-vibration]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.mobileVibration==='on')===arenaMobileVibration)));
        const note=document.getElementById('arenaGameVibrationNote');if(note)note.hidden=arenaMobileCanVibrate();
    }
    sheet.querySelectorAll('[data-game-resolution]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.gameResolution)===arenaPortableProfile.resolution)));
    const language=document.getElementById('arenaGameLanguage');if(language&&typeof currentLanguage!=='undefined')language.value=currentLanguage;
    // v0.69: the combat and difficulty settings already in the game, shown with their current values.
    const pressed=(attr,current)=>sheet.querySelectorAll('['+attr+']').forEach(b=>b.setAttribute('aria-pressed',String(current(b.getAttribute(attr)))));
    // v0.78: the visual settings show the values the game already uses.
    if(typeof showFighterNames!=='undefined'){const shown={names:showFighterNames,hpBars:showFighterHpBars,numbers:showCombatNumbers,bubbles:arenaEngage.bubbles,aimArrow:showAimArrow};sheet.querySelectorAll('[data-game-display]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.gameShow==='on')===shown[b.dataset.gameDisplay])));}
    const clear=document.getElementById('arenaGameClear');document.documentElement.style.setProperty('--arena-button-opacity',String(1-arenaGameClearButtons()/100));
    if(clear){if(document.activeElement!==clear)clear.value=String(arenaGameClearButtons());document.getElementById('arenaGameClearValue').textContent=arenaGameClearButtons()+' %';}
    const shake=document.getElementById('arenaGameShake'),shakeValue=document.getElementById('arenaGameShakeValue');
    if(typeof arenaScreenShake!=='undefined'){if(shake&&document.activeElement!==shake)shake.value=String(arenaScreenShake);if(shakeValue)shakeValue.textContent=arenaScreenShake+' %';}
    arenaGameSyncAdvanced();
    pressed('data-game-fps',v=>Number(v)===Number(arenaRuntime.renderFps));
    if(typeof gamePace!=='undefined')pressed('data-game-pace',v=>Number(v)===gamePace);
    if(typeof autoAttackEnabled!=='undefined')pressed('data-game-attack',v=>(v==='on')===autoAttackEnabled);
    if(typeof autoAudienceRate!=='undefined')pressed('data-game-bot-rate',v=>Number(v)===autoAudienceRate);
    arenaGameSyncRules(sheet);
    if(typeof arenaCombatRules!=='undefined'){
        pressed('data-game-powers',v=>v==='full'?arenaCombatRules.powerMode==='full':arenaCombatRules.powerMode!=='full');
        pressed('data-game-mode-heal',v=>v===arenaCombatRules.modeHeal);
        pressed('data-game-finisher',v=>v===(arenaCombatRules.finisher||'auto'));
        if(typeof window.arenaKeySchemeValue==='function')pressed('data-key-scheme',v=>v===window.arenaKeySchemeValue());
        sheet.querySelectorAll('[data-game-rule]').forEach(input=>{if(document.activeElement!==input)input.value=String(arenaCombatRules[input.dataset.gameRule]);});
        sheet.querySelectorAll('[data-game-rule-value]').forEach(out=>{const v=arenaCombatRules[out.dataset.gameRuleValue];out.textContent=out.dataset.gameRuleValue==='maxHp'?String(v):v+'×';});
    }
}
// v1.02 · Fighters and rules for Jugar ahora (Opciones › Combate) and Pelear juntos. They use the game's own
// rules: Por vidas is the lives rule and Por tiempo the timed one. Entrada libre shows as Por vidas with 1 life,
// which is how it plays here.
const ARENA_GAME_COUNTS=[2,4,8,12],ARENA_GAME_LIVES=[1,2,3,5],ARENA_GAME_TIMES=[[60,'1:00'],[90,'1:30'],[120,'2:00'],[180,'3:00']];
function arenaGameRulesHTML(withCount,t=text=>text,withFree=false){
    return (withCount?'<div class="arena-game-row"><span>'+t('Luchadores')+'</span><div class="arena-game-seg">'+ARENA_GAME_COUNTS.map(n=>'<button type="button" data-game-count="'+n+'">'+n+'</button>').join('')+'</div></div>'
        +'<p class="arena-game-note">'+t('Se aplica en la próxima pelea.')+'</p>':'')
        +'<div class="arena-game-row"><span>'+t('Reglas')+'</span><div class="arena-game-seg">'+(withFree?'<button type="button" data-game-rule-mode="free">'+t('Entrada libre')+'</button>':'')+'<button type="button" data-game-rule-mode="lives">'+t('Por vidas')+'</button><button type="button" data-game-rule-mode="time">'+t('Por tiempo')+'</button></div></div>'
        +'<div class="arena-game-row" data-game-rule-row="lives"><span>'+t('Vidas')+'</span><div class="arena-game-seg">'+ARENA_GAME_LIVES.map(n=>'<button type="button" data-game-lives="'+n+'">'+n+'</button>').join('')+'</div></div>'
        +'<div class="arena-game-row" data-game-rule-row="time" hidden><span>'+t('Tiempo')+'</span><div class="arena-game-seg">'+ARENA_GAME_TIMES.map(([v,l])=>'<button type="button" data-game-time="'+v+'">'+l+'</button>').join('')+'</div></div>';
}
function arenaGameRuleKind(){return typeof rejoinRuleMode!=='undefined'&&rejoinRuleMode==='timed'?'time':'lives';}
function arenaGameSetCount(count){
    const value=Number(count);if(!ARENA_PORTABLE_COUNTS.includes(value))return false;
    arenaPortableProfile={...arenaPortableProfile,count:value};arenaPortableRemember();
    const select=document.getElementById('arenaPortableCount');if(select){select.value=String(value);arenaPortableSyncPickers();}
    return true;
}
function arenaGameSetRule(kind,value){
    if(typeof setRejoinRuleMode!=='function')return false;
    const p=arenaPortableProfile;
    if(kind==='time'){
        if(rejoinRuleMode!=='timed')setRejoinRuleMode('timed');
        setMatchDuration(value??p.ruleTime??matchDurationSeconds);
    }else if(kind==='lives'){
        if(rejoinRuleMode!=='3_lives')setRejoinRuleMode('3_lives');
        setPlayerLives(value??p.ruleLives??MAX_OPPORTUNITIES);
    }else if(kind==='free'){
        if(rejoinRuleMode!=='free')setRejoinRuleMode('free');
        return true;
    }else return false;
    arenaPortableProfile={...arenaPortableProfile,ruleLives:MAX_OPPORTUNITIES,ruleTime:matchDurationSeconds};arenaPortableRemember();
    return true;
}
// The game keeps only the rule itself between visits; the phone also keeps its lives and time.
function arenaGameRestoreRules(){
    if(typeof rejoinRuleMode==='undefined'||arenaPlayRestore)return; // the path and the training have borrowed them
    const p=arenaPortableProfile;
    if(rejoinRuleMode==='3_lives'&&p.ruleLives&&p.ruleLives!==MAX_OPPORTUNITIES)setPlayerLives(p.ruleLives);
    if(rejoinRuleMode==='timed'&&p.ruleTime&&p.ruleTime!==matchDurationSeconds)setMatchDuration(p.ruleTime);
}
function arenaGameSyncRules(root){
    if(!root||typeof rejoinRuleMode==='undefined')return;
    // Entrada libre is a choice of its own only where the spectator mode is being set up.
    const freeButton=root.querySelector('[data-game-rule-mode=free]'),kind=rejoinRuleMode==='free'&&freeButton&&!freeButton.hidden?'free':arenaGameRuleKind(),lives=rejoinRuleMode==='3_lives'?MAX_OPPORTUNITIES:1;
    const set=(attr,on)=>root.querySelectorAll('['+attr+']').forEach(b=>b.setAttribute('aria-pressed',String(on(b.getAttribute(attr)))));
    set('data-game-count',v=>Number(v)===arenaPortableProfile.count);
    set('data-game-rule-mode',v=>v===kind);
    set('data-game-lives',v=>Number(v)===lives);
    set('data-game-time',v=>Number(v)===matchDurationSeconds);
    root.querySelectorAll('[data-game-rule-row]').forEach(row=>{row.hidden=row.dataset.gameRuleRow!==kind;});
}
function arenaGameBindRules(root,after){
    if(!root)return;
    const done=()=>{arenaGameSyncRules(root);if(after)after();};
    root.querySelectorAll('[data-game-count]').forEach(b=>b.onclick=()=>{arenaGameSetCount(b.dataset.gameCount);done();});
    root.querySelectorAll('[data-game-rule-mode]').forEach(b=>b.onclick=()=>{arenaGameSetRule(b.dataset.gameRuleMode);done();});
    root.querySelectorAll('[data-game-lives]').forEach(b=>b.onclick=()=>{arenaGameSetRule('lives',Number(b.dataset.gameLives));done();});
    root.querySelectorAll('[data-game-time]').forEach(b=>b.onclick=()=>{arenaGameSetRule('time',Number(b.dataset.gameTime));done();});
    arenaGameSyncRules(root);
}
function arenaPortableSetStreamerTools(enabled,{remember=true}={}){
    const on=!!enabled;
    arenaPortableProfile={...arenaPortableProfile,streamerTools:on};
    if(!on&&arenaPortableProfile.mode===ARENA_MOBILE_MODES.DIRECTOR&&!arenaPortableSetMode(ARENA_MOBILE_MODES.PLAYER,{remember:false}))
        arenaPortableSetMode(ARENA_MOBILE_MODES.PLAYER,{remember:false,updateGame:false});
    if(!on)arenaPortableRuleFor(ARENA_MOBILE_MODES.PLAYER);
    if(remember)arenaPortableRemember();
    if(on){
        // Back to the streamer layout as it was: no title, no game menus, normal pause button.
        const wasPaused=!document.getElementById('arenaGamePause')?.hidden&&arenaGamePausedByMenu;
        for(const id of ARENA_GAME_SHEETS){const n=document.getElementById(id);if(n)n.hidden=true;}
        clearInterval(arenaGameTitleTimer);arenaGameTitleTimer=null;
        if(wasPaused&&!arenaPortableSetupOpen)arenaGameSetPaused(false);
    }
    arenaGameApplyShell();
    if(arenaPortableSetupOpen)arenaPortableSyncSetupFields();else arenaPortableSyncModeControls();
    arenaPortableDockForView?.();
    requestAnimationFrame(arenaPortableFitMobileStage);
    return true;
}
function arenaGameClosePortableSetup(){
    // Before the first match, closing the setup goes back to the title instead of an empty lobby.
    if(arenaGameMode()&&!arenaGameMatchStarted){arenaGameOpenSetup();arenaGameShowTitle(true);return;}
    arenaPortableClose();
    if(arenaGameMode()&&gameState==='VICTORY'&&arenaGameLastResult)arenaGameShowResult(arenaGameLastResult);
}
// Game-shell styles live here so the shared phone stylesheet stays within its size budget.
const ARENA_GAME_CSS=`html.arena-mobile-game.arena-mobile-offline body :is(#arenaMobileModeShortcut,#arenaMobileTestsShortcut,#arenaMobileProtaShortcut,#arenaMobileMatchShortcut,#arenaMobileMoreBtn,#arenaPortableToggleGuide,#arenaMobileTestFab,#arenaMobileQuickPanel,#arenaPortableTestDrawer,#arenaPortableNotice,#arenaAudienceGuide9,#arenaAudienceGuide16),
html.arena-mobile-game #arenaPortableSetup .arena-portable-kicker,
html.arena-mobile-game.arena-mobile-offline #arenaMobileFloating :is(#arenaMobileModeShortcut,#arenaMobileTestsShortcut,#arenaMobileProtaShortcut,#arenaMobileMatchShortcut,#arenaMobileMoreBtn,#arenaPortableToggleGuide){display:none!important}
#arenaGameTitle,#arenaGamePause,#arenaGameOptions,#arenaGameRoster,#arenaGameResult,#arenaGameHelp{--g-ink:#0d0b12;--g-gold:#e8b04a;--g-gold-lit:#ffd98a;--g-ember:#e2603a;--g-teal:#5fd8c4;position:fixed;inset:0;z-index:1700;font-family:"Jersey 15",system-ui,sans-serif;color:#efe6d2}
#arenaGameTitle:not([hidden]){display:flex;flex-direction:column;align-items:center;background:#16141e;padding:max(14px,env(safe-area-inset-top)) 16px max(14px,env(safe-area-inset-bottom))}
#arenaGamePause:not([hidden]),#arenaGameOptions:not([hidden]),#arenaGameRoster:not([hidden]),#arenaGameResult:not([hidden]),#arenaGameHelp:not([hidden]){display:flex;align-items:center;justify-content:center;padding:16px;background:#0b0a10c4}
#arenaGameOptions{z-index:1750}#arenaGameHelp{z-index:1760}
#arenaGameResult:not([hidden]){background:#0b0a1066}
#arenaGameTitle[hidden],#arenaGamePause[hidden],#arenaGameOptions[hidden],#arenaGameRoster[hidden],#arenaGameResult[hidden],#arenaGameHelp[hidden]{display:none!important}
#arenaGameTitleArt{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;z-index:0}
.arena-game-logo,.arena-game-menu,.arena-game-version{position:relative;z-index:1}
.arena-game-logo{margin-top:7vh;text-align:center;line-height:.8}
.arena-game-logo b{display:block;font:400 min(24vw,120px)/.82 "Jersey 15",system-ui,sans-serif;color:var(--g-gold-lit);letter-spacing:.02em;text-shadow:.04em .05em 0 var(--g-ember),.08em .1em 0 var(--g-ink)}
.arena-game-logo i{display:block;margin-top:10px;font:400 min(6vw,28px)/1 "Jersey 15",system-ui,sans-serif;font-style:normal;color:var(--g-gold);letter-spacing:.2em;text-shadow:2px 2px 0 var(--g-ink)}
.arena-game-menu{margin-top:auto;margin-bottom:max(5vh,30px);display:grid;gap:10px;width:min(86vw,360px)}
.arena-game-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
#arenaGameTitle .arena-game-btn{display:flex;align-items:center;justify-content:center;gap:.3em;text-align:center}
#arenaGameTitle .arena-game-btn .aic-run{display:inline-flex;align-items:center;justify-content:center;gap:.3em}
#arenaGameTitle .arena-game-btn .aic{vertical-align:middle;flex:none}
#arenaGameTitle .arena-game-btn.is-go{min-height:64px}
#arenaGameTitle .arena-game-btn.is-tile{min-height:70px;padding:8px 4px 6px;font-size:20px;line-height:1.05;background:#24212f;color:#e6dcc4}
#arenaGameTitle .arena-game-btn.is-tile .aic-run{flex-direction:column;gap:5px}
#arenaGameTitle .arena-game-btn.is-tile{min-width:0;letter-spacing:0;overflow-wrap:break-word}
@media (max-width:380px){.arena-game-menu{width:90vw}.arena-game-tiles{gap:8px}#arenaGameTitle .arena-game-btn.is-tile{font-size:18px;padding:8px 2px 6px}}
#arenaGameTitle .arena-game-btn.is-tile .aic{width:26px;height:26px;color:var(--g-gold)}
#arenaGameTitle .arena-game-btn .aic[data-ic="users"]{color:var(--g-teal)}
.arena-game-corner{position:absolute;z-index:2;top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));display:flex;align-items:center;justify-content:center;width:48px;height:48px;padding:0;border:3px solid var(--g-ink);border-radius:0;background:#2f2b3dcc;color:var(--g-gold-lit);box-shadow:inset 0 2px 0 #ffffff18,0 4px 0 var(--g-ink);cursor:pointer;touch-action:manipulation}
.arena-game-corner[hidden]{display:none}.arena-game-corner svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:square}
.arena-game-corner:active{transform:translateY(3px);box-shadow:inset 0 2px 0 #ffffff18,0 1px 0 var(--g-ink)}.arena-game-corner:focus-visible{outline:3px solid var(--g-gold-lit);outline-offset:2px}
.arena-game-corner[aria-pressed="true"]{background:var(--g-gold);color:var(--g-ink)}
.arena-game-version{position:absolute;bottom:max(8px,env(safe-area-inset-bottom));font-size:16px;color:#ffffff88}
.arena-game-btn{display:block;width:100%;min-height:48px;padding:8px 10px 6px;border:3px solid var(--g-ink);border-radius:0;background:#2f2b3d;color:#efe6d2;font:400 26px/1 "Jersey 15",system-ui,sans-serif;letter-spacing:.04em;box-shadow:inset 0 2px 0 #ffffff18,0 4px 0 var(--g-ink);cursor:pointer;touch-action:manipulation}
.arena-game-btn:active{transform:translateY(3px);box-shadow:inset 0 2px 0 #ffffff18,0 1px 0 var(--g-ink)}
.arena-game-btn:focus-visible,.arena-game-seg button:focus-visible{outline:3px solid var(--g-gold-lit);outline-offset:2px}
.arena-game-btn.is-go{background:var(--g-ember);color:#fff4d6;font-size:34px;-webkit-text-stroke:1px var(--g-ink);paint-order:stroke fill}
.arena-game-btn.is-quiet{background:#1f1c29;color:#cfc5ad}a.arena-game-btn{box-sizing:border-box;text-align:center;text-decoration:none}.arena-game-btn[hidden]{display:none}
.arena-game-sheet{display:grid;gap:12px;width:min(92vw,380px);max-height:calc(100dvh - 32px);overflow-y:auto;padding:16px;background:#1d1a27;border:3px solid var(--g-ink);outline:2px solid var(--g-gold);box-shadow:0 8px 0 var(--g-ink)}
.arena-game-sheet h2{margin:0 0 4px;text-align:center;font:400 40px/1 "Jersey 15",system-ui,sans-serif;color:var(--g-gold-lit);letter-spacing:.06em;text-shadow:2px 2px 0 var(--g-ink)}
.arena-game-row{display:grid;grid-template-columns:96px 1fr;align-items:center;gap:10px;font-size:22px}
.arena-game-row input[type=range]{width:100%;accent-color:var(--g-gold);min-height:32px}
.arena-game-row select{min-height:40px;font:400 20px "Jersey 15",system-ui,sans-serif;background:#1a1823;color:#efe6d2;border:2px solid #4a4358}
.arena-game-seg{display:flex;gap:4px}
.arena-game-seg button{flex:1;min-height:40px;border:2px solid var(--g-ink);background:#2f2b3d;color:#cfc5ad;font:400 19px/1 "Jersey 15",system-ui,sans-serif;cursor:pointer}
.arena-game-seg button[aria-pressed="true"]{background:var(--g-gold);color:#1a1206}
.arena-game-combat{display:grid;gap:10px;border:2px solid #4a4358;padding:8px}
.arena-game-combat>summary{cursor:pointer;font-size:22px;color:var(--g-gold-lit);list-style:none}
.arena-game-combat>summary::-webkit-details-marker{display:none}
.arena-game-combat[open]>summary{margin-bottom:4px}
.arena-game-combat .arena-game-row{grid-template-columns:112px 1fr;font-size:19px}#arenaGamePcRow[hidden]{display:none}#arenaGamePcMode{min-height:38px;font-size:20px}
.arena-game-combat .arena-game-seg button{font-size:16px;padding:0 2px}
.arena-game-combat output{color:var(--g-gold-lit)}
.arena-game-row[hidden]{display:none}
.arena-game-cols,.arena-game-col{display:grid;gap:12px;align-content:start;min-width:0}
.arena-game-box-title{font-weight:400;font-size:22px;color:var(--g-gold-lit)}
@media (orientation:landscape) and (min-aspect-ratio:5/4){#arenaGameOptions .arena-game-sheet{width:min(94vw,820px)}#arenaGameOptions .arena-game-cols{grid-template-columns:1fr 1fr;align-items:start}}
@media (orientation:landscape) and (max-height:559px){#arenaGameOptions .arena-game-sheet{gap:8px;padding:10px 12px;max-height:calc(100dvh - 16px)}#arenaGameOptions .arena-game-sheet h2{font-size:30px;margin:0}#arenaGameOptions .arena-game-cols,#arenaGameOptions .arena-game-col{gap:8px}#arenaGameOptions .arena-game-combat{gap:6px;padding:6px 8px}#arenaGameOptions .arena-game-seg button{min-height:34px}#arenaGameOptions .arena-game-row input[type=range]{min-height:26px}}
/* v1.98 · Opciones fits a narrow phone, and an arrow says that Pantalla, Pelea and the groups of Avanzados open. */
#arenaGameOptions .arena-game-col,#arenaGameOptions .arena-game-combat{grid-template-columns:minmax(0,1fr)}@media not all and (orientation:landscape) and (min-aspect-ratio:5/4){#arenaGameOptions .arena-game-cols{grid-template-columns:minmax(0,1fr)}}
#arenaGameOptions .arena-game-combat{min-width:0;box-sizing:border-box}#arenaGameOptions .arena-game-combat .arena-game-row:not(.arena-play-level){grid-template-columns:112px minmax(0,1fr)}#arenaGameOptions .arena-game-combat :is(input,select){min-width:0;max-width:100%;box-sizing:border-box}
#arenaGameOptions .arena-game-seg{flex-wrap:wrap;min-width:0}#arenaGameOptions .arena-game-combat .arena-game-seg button{flex:1 1 auto;padding-inline:4px;font-size:clamp(13px,3.6vw,16px);letter-spacing:0}
#arenaGameOptions summary{position:relative;padding-right:28px}#arenaGameOptions summary::after{content:"▾";position:absolute;right:4px;top:0;font:22px/1 system-ui,sans-serif}#arenaGameOptions details[open]>summary::after{content:"▴"}
.arena-game-more{border-top:2px solid #4a4358;padding-top:8px;min-width:0}.arena-game-more>summary{cursor:pointer;list-style:none;font-size:20px;min-height:28px}.arena-game-more>summary::-webkit-details-marker{display:none}.arena-game-more[open]{display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}
#arenaGameOptions summary[data-changes]::before{content:attr(data-changes);float:right;min-width:20px;margin-right:4px;padding:1px 4px;background:var(--g-gold);color:#1a1206;font:800 13px/18px system-ui,sans-serif;text-align:center}
.arena-game-streamer{display:flex;gap:10px;align-items:flex-start;padding:10px;border:2px dashed #4a4358;cursor:pointer}
.arena-game-streamer input{width:24px;height:24px;margin-top:2px;accent-color:var(--g-gold);flex:none}
.arena-game-streamer b{display:block;font-size:22px;font-weight:400;color:var(--g-gold-lit)}
.arena-game-streamer small{display:block;font:13px/1.35 system-ui,sans-serif;color:#b3a991}
#arenaGameResult h2{font-size:52px}
.arena-game-help{display:grid;gap:6px}
.arena-game-help h3{margin:6px 0 0;font:400 24px/1 "Jersey 15",system-ui,sans-serif;color:var(--g-teal);letter-spacing:.04em}
.arena-game-move{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;align-items:baseline;padding:6px 8px;background:#2a2637;border:2px solid var(--g-ink)}
.arena-game-move b{font:400 22px/1 "Jersey 15",system-ui,sans-serif;color:#efe6d2}
.arena-game-move>summary{display:grid;grid-template-columns:auto 1fr auto;gap:2px 8px;align-items:baseline;min-height:28px;cursor:pointer;list-style:none}
.arena-game-move>summary::-webkit-details-marker{display:none}.arena-game-move>summary::after{content:"i";grid-column:3;grid-row:1;align-self:center;width:18px;height:18px;border:1px solid #b3a991;border-radius:50%;font:italic 700 11px/17px Georgia,serif;text-align:center;color:#d9cfb8}
.arena-game-move[open]>summary::after{background:var(--g-gold);border-color:var(--g-gold);color:#1a1206}.arena-game-move>summary:focus-visible{outline:3px solid var(--g-gold-lit);outline-offset:2px}
details.arena-game-move{display:block}details.arena-game-move[open]>small{display:block;margin-top:5px}
.arena-game-move>span,.arena-game-move>summary>span{justify-self:end;text-align:right;font:600 13px/1.2 Inter,system-ui,sans-serif;color:var(--g-gold-lit)}
.arena-game-move kbd{grid-column:1/-1;justify-self:start;font:600 11px/1.2 Inter,system-ui,sans-serif;color:#9d94ad;background:none;padding:0}
body.touch-device .arena-game-keys{display:none}
.arena-game-move small{grid-column:1/-1;font:12px/1.3 Inter,system-ui,sans-serif;color:#b3a991}
.arena-game-tip{margin:4px 0 0;text-align:center;font:13px/1.3 Inter,system-ui,sans-serif;color:#cfc5ad}
body.touch-device .arena-game-move kbd{display:none}
#arenaGameResult[data-outcome="win"] h2{color:var(--g-gold-lit);text-shadow:3px 3px 0 var(--g-ember)}
#arenaGameResultLine{margin:0;text-align:center;font:14px/1.3 Inter,system-ui,sans-serif;color:#b3a991}
.arena-game-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.arena-game-stats div{padding:6px 4px 4px;border:2px solid var(--g-ink);background:#16141e;text-align:center}
.arena-game-stats b{display:block;font:400 30px/1 "Jersey 15",system-ui,sans-serif;color:#efe6d2}
.arena-game-stats small{font:400 15px/1 "Jersey 15",system-ui,sans-serif;color:#b3a991;letter-spacing:.1em}
@media (orientation:landscape) and (min-aspect-ratio:5/4){#arenaGameTitle:not([hidden]){flex-direction:row;justify-content:flex-end;align-items:center;gap:4vw}.arena-game-logo{margin:0 auto 0 4vw;align-self:flex-start;margin-top:max(5vh,14px)}.arena-game-logo b{font-size:min(19vh,150px)}.arena-game-logo i{font-size:min(5vh,30px)}.arena-game-menu{margin:0 max(5vw,64px) 0 0;width:min(36vw,380px);gap:10px}}
@media (orientation:landscape) and (max-height:559px){.arena-game-btn{min-height:42px;font-size:22px}.arena-game-btn.is-go{font-size:28px}.arena-game-menu{gap:8px}.arena-game-tiles{gap:8px}#arenaGameTitle .arena-game-btn{min-height:42px;font-size:22px}#arenaGameTitle .arena-game-btn.is-go{min-height:50px;font-size:28px}#arenaGameTitle .arena-game-btn.is-tile{min-height:56px;font-size:17px}#arenaGameTitle .arena-game-btn.is-tile .aic{width:20px;height:20px}.arena-game-tiles .aic-run{gap:3px}}
html.arena-mobile-game.arena-mobile-offline body :is(#victoryOverlay16,#victoryOverlay9,.arena-hud-community){display:none!important}
html.arena-game-sheet-open #touchControlDock,html.arena-game-sheet-open #arenaMobileActionLayer{visibility:hidden!important}
html.arena-mobile-console.arena-mobile-offline :is(body>header:first-of-type,#arenaMobileFullscreenBar){position:fixed!important;top:0!important;left:0!important;right:auto!important;width:auto!important;height:auto!important;min-height:0!important;background:transparent!important;border:0!important;box-shadow:none!important;backdrop-filter:none!important;padding:calc(6px + env(safe-area-inset-top)) 0 0 calc(6px + env(safe-area-inset-left))!important;pointer-events:none!important;z-index:1100!important}
html.arena-mobile-console.arena-mobile-offline :is(body>header:first-of-type,#arenaMobileFullscreenBar) .arena-brand-block{display:none!important}
html.arena-mobile-console.arena-mobile-offline :is(body>header:first-of-type,#arenaMobileFullscreenBar,#arenaTopBarInner){height:auto!important;min-height:0!important;align-items:flex-start!important;padding-top:0!important;padding-bottom:0!important}
html.arena-mobile-console.arena-mobile-offline #arenaMobileFloating{flex-direction:column!important;align-items:flex-start!important;gap:6px!important;margin:0!important;height:auto!important}
html.arena-mobile-console.arena-mobile-offline :is(body>header:first-of-type,#arenaMobileFullscreenBar){padding-top:calc(6px + env(safe-area-inset-top))!important}
html.arena-mobile-console.arena-mobile-offline[data-console-bar="row"] :is(body>header:first-of-type,#arenaMobileFullscreenBar){padding-left:var(--arena-console-bar-left)!important}
html.arena-mobile-console.arena-mobile-offline[data-console-bar="row"] #arenaMobileFloating{flex-direction:row!important}
html.arena-mobile-console.arena-mobile-offline #arenaMobileFloating button:not([hidden]):not(#arenaPortableToggleGuide){pointer-events:auto!important;width:36px!important;height:36px!important;min-width:36px!important;min-height:36px!important;padding:0!important;opacity:.82}
html.arena-mobile-console.arena-mobile-offline #arenaMobileFloating #arenaPortableFullscreen{position:fixed!important;top:calc(6px + env(safe-area-inset-top))!important;right:calc(6px + env(safe-area-inset-right))!important}
html.arena-mobile-console.arena-mobile-offline #viewport16x9 div:has(>.hud-glass>#hudTimer16){padding-right:calc(50px + env(safe-area-inset-right))}
html.arena-mobile-console.arena-mobile-offline #viewport16x9 #lobbyOverlay16{right:calc(56px + env(safe-area-inset-right))}
html.arena-mobile-console.arena-mobile-offline #dualMonitorsGrid[data-focus]>:is(#card-9x16,#card-16x9):is(*,:fullscreen,:not([hidden])),html.arena-mobile-console.arena-mobile-offline :is(#card-9x16,#card-16x9):is(:fullscreen,:not([hidden])){padding-top:0!important}
html.arena-mobile-console.arena-mobile-offline #dualMonitorsGrid #card-16x9 #viewport16x9:is(div),html.arena-mobile-console.arena-mobile-offline :is(#card-16x9:fullscreen,.arena-mobile-theater #card-16x9) #viewport16x9:is(div){width:100vw!important;height:var(--arena-mobile-video-height,100dvh)!important;max-width:100vw!important;max-height:100dvh!important;aspect-ratio:auto!important}
html.arena-mobile-console.arena-mobile-offline #arenaWorkspace{padding:0!important}
html.arena-mobile-console.arena-mobile-offline #arenaWorkspace>#broadcastStageSection{padding:0!important;border:0!important}
html.arena-mobile-console.arena-mobile-offline #dualMonitorsGrid #card-16x9 #viewport16x9:is(div){border-width:0!important;border-radius:0!important}
html.arena-mobile-console.arena-mobile-offline #arenaWorkspace #broadcastStageSection #dualMonitorsGrid #viewport16x9{border-width:0!important;box-shadow:none!important}
html.arena-mobile-console.arena-mobile-offline #viewport16x9 #canvas16x9{object-fit:contain!important}
html.arena-mobile-console.arena-mobile-game.arena-mobile-offline #arenaMobileFullscreenBar{background:transparent!important;border:0!important}
html.arena-mobile-offline #touchJoystick:not(.is-active){opacity:var(--arena-button-opacity,1)}
html.arena-mobile-console.arena-mobile-offline #touchJoystick:not(.is-active){opacity:calc(.78*var(--arena-button-opacity,1))}
html.arena-mobile-gamepad #touchControlDock,html.arena-mobile-gamepad #arenaMobileActionLayer{visibility:hidden!important}
html.arena-mobile-console:not(.arena-no-console) #arenaPortableToast:not([hidden]){position:fixed!important;left:50%!important;right:auto!important;top:calc(8px + env(safe-area-inset-top))!important;transform:translateX(-50%);max-width:min(72vw,480px)!important;pointer-events:auto;z-index:1200}
html.arena-mobile-game.arena-mobile-offline body :is(#arenaLiveTicker16,#arenaLiveTicker9,#arenaHypeBar16,#arenaHypeBar9,#arenaTopStats,#arenaRail,#arenaViewBar,#arenaDockLeft,#arenaDockRight,#arenaDockBottom,#arenaDockFloat,#arenaLeftResizer,#arenaRightResizer,#arenaStreamLeftColumn,#arenaDualOperatorDock,#audienceSimulatorPanel,#arenaTopBarInner>.hidden.md\\:flex){display:none!important}
html.arena-mobile-game.arena-mobile-offline body>main#arenaWorkspace{grid-template-columns:0 minmax(0,1fr) 0!important;column-gap:0!important}
html.arena-mobile-game.arena-mobile-offline.arena-cabin body>main#arenaWorkspace{grid-template-columns:0 0 minmax(0,1fr)!important;grid-template-rows:0 minmax(0,1fr)!important;gap:0!important}
html.arena-mobile-game.arena-mobile-offline body:not(.touch-device) :is(#arenaMobileActionLayer,#arenaMobileControlShelf,#touchControlDock){display:none!important}
html.arena-mobile-game.arena-mobile-offline:not(.arena-mobile-edit-controls):is([data-mobile-prota="out"],[data-mobile-prota="back"]) :is(#arenaMobileActionLayer,#arenaMobileControlShelf,#touchControlDock){display:none!important}
html.arena-mobile-game.arena-mobile-offline[data-mobile-prota="out"][data-mobile-phase="COMBAT"] #arenaGameSpectating{display:block}
html.arena-mobile-game.arena-mobile-offline body{background:#16141e!important}
html.arena-mobile-game.arena-mobile-offline body>header:first-of-type,html.arena-mobile-game.arena-mobile-offline #arenaMobileFullscreenBar{background:#16141e!important;border-bottom:2px solid #0d0b12!important}
html.arena-mobile-game.arena-mobile-offline #arenaMobileFloating button:not([hidden]){border-radius:0!important;border:2px solid #0d0b12!important;background:#2f2b3d!important;color:#ffd98a!important;box-shadow:0 3px 0 #0d0b12!important}
html.arena-mobile-game.arena-mobile-offline #arenaMobilePause[aria-pressed="true"]{background:#e8b04a!important;color:#1a1206!important}
html.arena-mobile-offline :is(#viewport9x16,#viewport16x9),html.arena-mobile-offline #arenaWorkspace #broadcastStageSection #dualMonitorsGrid :is(#viewport9x16,#viewport16x9){border:2px solid #0d0b12!important;border-radius:0!important;box-shadow:0 0 0 2px #e8b04a55!important}
html.arena-mobile-game.arena-mobile-offline #pausedBadgeHeader,html.arena-game-sheet-open #arenaGameSpectating,html.arena-mobile-game.arena-mobile-offline[data-mobile-prota="out"] #keyboardHintOverlay{display:none!important}
html.arena-mobile-game.arena-mobile-offline #broadcastStageSection:not(:fullscreen){background:transparent!important;border:0!important;box-shadow:none!important}
html.arena-mobile-game.arena-mobile-offline body.touch-device #keyboardHintOverlay{display:none!important}
html.arena-mobile-game.arena-mobile-offline #keyboardHintOverlay{border-radius:0!important;border:2px solid #0d0b12!important;background:#16141eeb!important;color:#efe6d2!important;font-family:Inter,system-ui,sans-serif!important}
html:not([lang=es]) #arenaGameRoster small{display:none}
#arenaGameSpectating{display:none;position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:1190;padding:6px 14px 4px;background:#0d0b12d9;border:2px solid #e8b04a;color:#ffd98a;font:400 24px/1 "Jersey 15",system-ui,sans-serif;letter-spacing:.12em;cursor:pointer}
/* v0.71 Modo espectador keeps only what a learner needs: one way to switch modes, no Prota shortcut without Prota, no test-only tools. */
html.arena-mobile-offline body #arenaMobileFloating #arenaMobileModeShortcut,html.arena-mobile-offline[data-mobile-mode="director"] body #arenaMobileFloating #arenaMobileProtaShortcut{display:none!important}
html.arena-mobile-offline #arenaPortableTestDrawer #arenaPortableTestHead .arena-tests-transparency,html.arena-mobile-offline #arenaPortableTestDrawer :is(#arenaTestClassChoice,.arena-test-adapt,#arenaTargetCommandForm>small,#arenaTargetCommandForm>label,#arenaTargetCommandForm .arena-target-command-row){display:none!important}
html.arena-mobile-offline #arenaPortableTestDrawer #arenaPortableTestHead #arenaPortableTestCollapse{margin-left:auto!important}
/* v1.02.1 Celular de lado: el panel del Modo espectador usa todo el alto libre, Ajustes no queda bajo los poderes y Cómo pelear va en 2 columnas. */
@media (orientation:landscape) and (max-height:540px){html.arena-mobile-offline #arenaPortableTestDrawer:not([hidden]):not(.is-collapsed){width:min(48vw,440px)!important;height:calc(100dvh - var(--arena-tests-bottom,76px) - 14px)!important;max-height:calc(100dvh - var(--arena-tests-bottom,76px) - 14px)!important}html.arena-mobile-offline #arenaPortableTestDrawer .arena-portable-test-picker{flex-direction:row!important}}
html.arena-mobile-offline body:has(#settingsPauseModal:not(.hidden)) #arenaStreamerSkillsDock{display:none!important}
html.arena-mobile-offline[data-mobile-mode="director"] #arenaStreamerSkillsDock .arena-skill-buttons>button:nth-child(6){background:#2f2b3d!important;border-color:#0d0b12!important;box-shadow:inset 0 4px 0 #f97316,0 3px 0 #0d0b12!important}
html.arena-mobile-offline[data-mobile-mode="director"] #arenaStreamerSkillsDock .arena-skill-buttons>button:nth-child(7){background:#2f2b3d!important;border-color:#0d0b12!important;box-shadow:inset 0 4px 0 #60a5fa,0 3px 0 #0d0b12!important}
/* Modo espectador on a PC: menu icons sit level with their text. The hidden emoji inside each icon wrapped to a
   second line wherever the menu has letter spacing, and that pushed the icon above the title. */
html.arena-mobile-offline :is(.arena-dock,#settingsPauseModal,#arenaOperatorPopover,#arenaMobileQuickPanel,#arenaPortableTestDrawer) .aic{white-space:nowrap;letter-spacing:0;vertical-align:middle}
html.arena-mobile-offline .arena-dock .arena-panel-title .aic{margin-right:.2em}
/* The game header is fixed over the page: side panels and Ajustes start under it instead of behind it. */
@media(min-width:768px){
html.arena-mobile-offline :is(#arenaDockLeft,#arenaDockRight){margin-top:54px}
html.arena-mobile-offline #arenaDockFloat{top:54px}
html.arena-mobile-offline .arena-dock-resizer{top:62px}
html.arena-mobile-offline .arena-dock #arenaPanelSimulation .arena-panel-body>div:has(>#autoAttackToggleLive){display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px}
}
@media(min-width:1024px){
html.arena-mobile-offline body:not(:has(#broadcastStageSection:fullscreen)) #settingsPauseModal{padding-top:60px!important}
html.arena-mobile-offline body:not(:has(#broadcastStageSection:fullscreen)) #settingsPauseModal>div{height:calc(100dvh - 66px);max-height:calc(100dvh - 66px)!important}
}
/* Smaller windows: with Ajustes open the right column steps aside, so the fight keeps a usable size. */
@media(min-width:1024px) and (max-width:1399px){
html.arena-mobile-offline.arena-settings-open body>main#arenaWorkspace{grid-template-columns:var(--arena-left-width) minmax(0,1fr) 0}
html.arena-mobile-offline.arena-settings-open :is(#arenaDockRight,#arenaRightResizer){display:none}
}
@media (orientation:landscape) and (min-width:600px){#arenaGameHelp .arena-game-sheet{width:min(94vw,860px)}.arena-game-help{grid-template-columns:1fr 1fr;align-items:start}.arena-game-help h3{grid-column:1/-1}}
#arenaGameRoom{--g-ink:#0d0b12;--g-gold:#e8b04a;--g-gold-lit:#ffd98a;--g-ember:#e2603a;--g-teal:#5fd8c4;position:fixed;inset:0;z-index:1720;font-family:"Jersey 15",system-ui,sans-serif;color:#efe6d2}
#arenaGameRoom:not([hidden]){display:flex;align-items:center;justify-content:center;padding:16px;background:#0b0a10c4}#arenaGameRoom[hidden]{display:none!important}#arenaGameRoster{z-index:1730}
.arena-room-code{display:grid;gap:2px;padding:8px;text-align:center;background:#141220;border:2px solid var(--g-ink)}.arena-room-code small{font-size:18px;color:#cfc5ad}.arena-room-code b{font-size:40px;overflow-wrap:anywhere;line-height:1;letter-spacing:.18em;color:var(--g-gold-lit);text-shadow:2px 2px 0 var(--g-ink)}#arenaRoomLinkText{font:600 13px Inter,system-ui,sans-serif;color:#a69c88;word-break:break-all}
#arenaRoomCreate{display:grid;gap:6px}.arena-room-tabs button{min-height:42px;font-size:22px}.arena-room-heading{margin:0;font:400 24px/1 "Jersey 15",system-ui,sans-serif;color:var(--g-gold)}.arena-room-heading span{color:#cfc5ad}.arena-room-players{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.arena-room-players li{display:flex;align-items:center;gap:10px;padding:4px 8px;background:#2a2637;border:2px solid var(--g-ink);font-size:22px}.arena-room-players li.is-me{outline:2px solid var(--g-teal)}.arena-room-players canvas{width:48px;height:48px;flex:none;image-rendering:pixelated;background:#16141e}.arena-room-players li>span{display:grid;gap:2px;line-height:1;min-width:0}.arena-room-players b{font-weight:400;overflow-wrap:anywhere}.arena-room-players small{font-size:17px;color:#cfc5ad}
#arenaRoomSquads{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:start}#arenaRoomSquads section{display:grid;grid-template-columns:minmax(0,1fr);min-width:0;border:2px solid var(--squad)}#arenaRoomSquads button{min-height:40px;padding:4px 4px 2px;border:0;border-radius:0;background:var(--squad);color:#fff;font:400 22px/1 "Jersey 15",system-ui,sans-serif;cursor:pointer}#arenaRoomSquads button[aria-pressed=true]{box-shadow:inset 0 -4px 0 #fff4d6}#arenaRoomSquads button:disabled{opacity:.6;cursor:default}#arenaRoomSquads button:focus-visible{outline:3px solid #fff4d6}
#arenaRoomSquads ul{grid-template-columns:minmax(0,1fr);padding:5px;gap:5px}#arenaRoomSquads .arena-net-link{font-size:12px}#arenaRoomSquads li{font-size:19px;gap:6px;padding:3px 5px}#arenaRoomSquads canvas{width:36px;height:36px}#arenaRoomSquads .is-bots{justify-content:center;background:none;border-style:dashed;border-color:#4a4358;color:#cfc5ad}#arenaRoomSquads p{grid-column:1/-1}#arenaRoomPlayers:empty{display:none}
.arena-room-field{display:grid;gap:4px;font-size:20px;color:#cfc5ad}.arena-room-code-row{display:grid;grid-template-columns:1fr auto;gap:8px}.arena-room-code-row .arena-game-btn{width:auto;padding:6px 14px 4px}#arenaRoomName,#arenaRoomCodeInput,#arenaRoomPassword{min-width:0;min-height:44px;padding:4px 8px;font:400 22px "Jersey 15",system-ui,sans-serif;background:#1a1823;color:#efe6d2;border:2px solid #4a4358;border-radius:0}#arenaRoomCodeInput{text-transform:uppercase;letter-spacing:.06em}
.arena-room-sheet #arenaRoomJoin,.arena-room-sheet #arenaRoomInside{display:grid;gap:12px}.arena-room-sheet [hidden]{display:none!important}.arena-room-invite{margin:0;text-align:center;font-size:24px}.arena-room-invite b{color:var(--g-gold-lit);letter-spacing:.12em}.arena-room-sheet .arena-game-note{margin:0;font-size:18px;opacity:.85;text-align:center}.arena-room-status{min-height:1em;text-align:center;font-size:20px;color:#ffb38a}.arena-room-status:empty{display:none}
:is(#arenaRoomInside>div,.arena-room-fields){display:grid;gap:12px;align-content:start;min-width:0}
/* v1.102 · Low phones: each label beside its field, so Crear sala stays in sight. On its side, two columns. */
@media (max-height:700px){.arena-room-sheet{gap:8px;padding:10px 14px}.arena-room-sheet h2{font-size:30px;margin:0}.arena-room-sheet #arenaRoomJoin,.arena-room-fields{gap:7px}.arena-room-tabs button{min-height:36px}.arena-room-field{grid-template-columns:92px minmax(0,1fr);align-items:center;font-size:18px;line-height:1}#arenaRoomName,#arenaRoomCodeInput,#arenaRoomPassword{min-height:38px}.arena-room-sheet .arena-game-btn{min-height:42px;font-size:24px}}
@media (orientation:landscape) and (max-height:700px){.arena-room-sheet{width:min(94vw,780px)}.arena-room-sheet #arenaRoomJoin,.arena-room-sheet #arenaRoomInside{grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:14px;align-items:start}#arenaRoomJoin>:is(.arena-room-invite,.arena-room-tabs){grid-column:1/-1}#arenaRoomCreate .arena-room-heading{display:none}}
@media (orientation:landscape) and (max-height:430px){.arena-room-sheet{gap:6px;padding:7px 14px;max-height:calc(100dvh - 12px)}.arena-room-sheet h2{font-size:25px}.arena-room-tabs button{min-height:32px}.arena-room-sheet :is(.arena-rule-stages,.arena-rule-sides)>*{min-height:32px}.arena-room-sheet .arena-rule-tiles>*{min-height:36px;font-size:17px}.arena-room-sheet .arena-game-btn{min-height:38px;padding-block:4px 2px}}`;
// v1.50 · Where the PC mode is: the root of the local server (also in the Windows app) or /desktop/ on the web.
// The downloaded single file has none next to it.
function arenaGamePcUrl(href=location.href){
    const url=new URL(href);if(!/^https?:$/.test(url.protocol))return null;
    if(/^\/mobile\/?$/.test(url.pathname))return url.origin+'/';
    return /\/mobile\.html$/.test(url.pathname)?url.origin+url.pathname.replace(/mobile\.html$/,'desktop/'):null;
}
function arenaGameInstall(){
    if(!document.getElementById('arenaGameStyle')){const style=document.createElement('style');style.id='arenaGameStyle';style.textContent=ARENA_GAME_CSS;document.head.appendChild(style);}
    const lang=Object.keys(typeof LANGUAGE_LABELS==='object'?LANGUAGE_LABELS:{es:'Español'});
    const title=document.createElement('section');title.id='arenaGameTitle';title.hidden=true;title.setAttribute('aria-label','Arena Live');title.setAttribute('data-no-translate','');
    title.innerHTML='<canvas id="arenaGameTitleArt" aria-hidden="true"></canvas><div class="arena-game-logo"><b>ARENA</b><b>LIVE</b><i>PELEA · SALTA · GANA</i></div><button type="button" id="arenaGameFullscreen" class="arena-game-corner" aria-pressed="false" aria-label="Pantalla completa" title="Pantalla completa" hidden></button><div class="arena-game-menu"><button type="button" id="arenaGamePlay" class="arena-game-btn is-go">▶ JUGAR AHORA</button><button type="button" id="arenaGameFriends" class="arena-game-btn">👥 Multijugador</button><div class="arena-game-tiles"><button type="button" id="arenaGameFighters" class="arena-game-btn is-tile">🥊 Luchadores</button><button type="button" id="arenaGameOptionsBtn" class="arena-game-btn is-tile">⚙ Opciones</button><button type="button" id="arenaGameHelpBtn" class="arena-game-btn is-tile">❔ Cómo pelear</button></div></div><small class="arena-game-version">v'+escapeHTML(ARENA_PORTABLE_BUILD.version)+'</small>';
    const pause=document.createElement('section');pause.id='arenaGamePause';pause.hidden=true;pause.setAttribute('role','dialog');pause.setAttribute('aria-modal','true');pause.setAttribute('aria-labelledby','arenaGamePauseTitle');pause.setAttribute('data-no-translate','');
    pause.innerHTML='<div class="arena-game-sheet"><h2 id="arenaGamePauseTitle">Pausa</h2><button type="button" id="arenaGameResume" class="arena-game-btn is-go">▶ Continuar</button><button type="button" id="arenaGameRematch" class="arena-game-btn">Revancha</button><button type="button" id="arenaGameChange" class="arena-game-btn">Cambiar luchador</button><button type="button" id="arenaGamePauseOptions" class="arena-game-btn">Opciones</button><button type="button" id="arenaGamePauseHelp" class="arena-game-btn">❓ Cómo pelear</button><button type="button" id="arenaGameExit" class="arena-game-btn is-quiet">Salir al inicio</button></div>';
    const options=document.createElement('section');options.id='arenaGameOptions';options.hidden=true;options.setAttribute('role','dialog');options.setAttribute('aria-modal','true');options.setAttribute('aria-labelledby','arenaGameOptionsTitle');options.setAttribute('data-no-translate','');
    // v1.02.1: options grouped by topic; two columns when the phone is sideways.
    options.innerHTML='<div class="arena-game-sheet"><h2 id="arenaGameOptionsTitle">Opciones</h2><div class="arena-game-cols"><div class="arena-game-col">'
        +'<div class="arena-game-combat arena-game-box"><b class="arena-game-box-title">🔊 Sonido</b>'
        +'<label class="arena-game-row"><span>General</span><input type="range" id="arenaGameVolume" min="0" max="100" step="5"></label></div>'
        +'<div class="arena-game-combat arena-game-box"><b class="arena-game-box-title">🎮 Controles</b>'
        +'<div class="arena-game-row"><span>Controles</span><div class="arena-game-seg"><button type="button" data-game-touch="joystick">Joystick</button><button type="button" data-game-touch="touch">Táctil</button></div></div>'
        // v0.89: short vibration when touching the joystick and the buttons (Android; iPhone Safari does not allow it).
        +'<div class="arena-game-row"><span>Vibrar al tocar</span><div class="arena-game-seg"><button type="button" data-mobile-vibration="on">Sí</button><button type="button" data-mobile-vibration="off">No</button></div></div>'
        +'<p id="arenaGameVibrationNote" class="arena-game-note" hidden>Este navegador no deja vibrar a las páginas web (en iPhone no se puede).</p>'
        +'<div class="arena-game-row" id="arenaGameArrangeRow"><span>Acomodar botones</span><button type="button" id="arenaGameArrange" class="arena-game-btn is-quiet">Mover y agrandar</button></div>'
        +'<div class="arena-game-row arena-game-keys"><span>Teclado</span><div class="arena-game-seg"><button type="button" data-key-scheme="classic">Clásico</button><button type="button" data-key-scheme="dir">Direccional</button></div></div></div>'
        // v0.78: visual settings that already exist in Ajustes, here for Jugar ahora.
        +'<details id="arenaGameDisplay" class="arena-game-combat" open><summary>👁 Pantalla</summary>'
        +'<div class="arena-game-row"><span>Gráficos</span><div class="arena-game-seg"><button type="button" data-game-resolution="540">Ahorro</button><button type="button" data-game-resolution="720">Normal</button><button type="button" data-game-resolution="1080">Detalle</button></div></div>'
        +'<label class="arena-game-row"><span>Idioma</span><select id="arenaGameLanguage">'+lang.map(code=>'<option value="'+code+'">'+escapeHTML((typeof LANGUAGE_LABELS==='object'&&LANGUAGE_LABELS[code])||code)+'</option>').join('')+'</select></label>'
        +'</details></div><div class="arena-game-col">'
        +'<details id="arenaGameCombat" class="arena-game-combat" open><summary>🥊 Pelea</summary>'
        // v1.02: how many fight and which rule, from the game's own rules.
        +arenaGameRulesHTML(true)
        +'<div class="arena-game-row"><span>Velocidad</span><div class="arena-game-seg">'+[[0.5,'0.5×'],[0.75,'0.75×'],[1,'1×'],[1.25,'1.25×']].map(([v,l])=>'<button type="button" data-game-pace="'+v+'">'+l+'</button>').join('')+'</div></div>'
        +'</details>'
        // v1.105 · PolKent: the basic settings above and the rest in Avanzados, one closed group for each topic.
        +'<div class="arena-game-combat arena-game-box" id="arenaGameAdvanced"><b class="arena-game-box-title">⚙ Avanzados</b>'
        +'<details id="arenaGameSoundMore" class="arena-game-more"><summary>🔊 Sonido</summary>'
        +'<label class="arena-game-row"><span>Efectos</span><input type="range" id="arenaGameSfx" min="0" max="100" step="5"></label>'
        +'<label class="arena-game-row"><span>Música</span><input type="range" id="arenaGameMusic" min="0" max="100" step="5"></label></details>'
        // v1.104: the action buttons aim by sliding (arenaMobileSlideButton in mobile-touch.js). Only with the joystick.
        +'<details id="arenaGameControlsMore" class="arena-game-more"><summary>🎮 Controles</summary>'
        +'<div class="arena-game-row" id="arenaGameAimRow"><span>Apuntar al deslizar</span><div class="arena-game-seg"><button type="button" data-mobile-aim="direct">Directo</button><button type="button" data-mobile-aim="sling">Resortera</button><button type="button" data-mobile-aim="off">Apagado</button></div></div>'
        +'<p id="arenaGameAimNote" class="arena-game-note"></p></details>'
        +'<details id="arenaGameDisplayMore" class="arena-game-more"><summary>👁 Pantalla</summary>'
        +'<label class="arena-game-row"><span>Transparencia de los botones <output id="arenaGameClearValue"></output></span><input type="range" id="arenaGameClear" min="0" max="70" step="5"></label>'
        +[['names','Nombres'],['hpBars','Barras de vida'],['numbers','Números de daño'],['bubbles','Globos de texto'],['aimArrow','Flecha al apuntar']].map(([key,label])=>'<div class="arena-game-row"><span>'+label+'</span><div class="arena-game-seg"><button type="button" data-game-display="'+key+'" data-game-show="on">Mostrar</button><button type="button" data-game-display="'+key+'" data-game-show="off">Ocultar</button></div></div>').join('')
        +'<label class="arena-game-row"><span>Vibración de cámara <output id="arenaGameShakeValue"></output></span><input type="range" id="arenaGameShake" min="0" max="100" step="5"></label>'
        +'<div class="arena-game-row"><span>FPS</span><div class="arena-game-seg"><button type="button" data-game-fps="30">30</button><button type="button" data-game-fps="60">60</button></div></div>'
        // v1.50: the way back to the cabin (Hacer stream), tucked at the end of Pantalla. Hidden where there is no cabin to open.
        +'<div class="arena-game-row" id="arenaGamePcRow" hidden><span>Modo PC</span><button type="button" id="arenaGamePcMode" class="arena-game-btn is-quiet">Cambiar</button></div></details>'
        +'<details id="arenaGameTuning" class="arena-game-more"><summary>🥊 Pelea</summary>'
        +'<div class="arena-game-row"><span>Poderes</span><div class="arena-game-seg"><button type="button" data-game-powers="full">Permitidos</button><button type="button" data-game-powers="melee">Solo golpes</button></div></div>'
        +'<div class="arena-game-row"><span>Golpe final</span><div class="arena-game-seg"><button type="button" data-game-finisher="auto">Automático</button><button type="button" data-game-finisher="smash">Volando</button><button type="button" data-game-finisher="ko">Noqueado</button></div></div>'
        +'<div class="arena-game-row"><span>Bots</span><div class="arena-game-seg"><button type="button" data-game-attack="on">Pelean</button><button type="button" data-game-attack="off">Quietos</button></div></div>'
        +'<div class="arena-game-row"><span>Chat simulado</span><div class="arena-game-seg">'+[[0.5,'Lento'],[1,'Normal'],[2,'Rápido'],[4,'Caos']].map(([v,l])=>'<button type="button" data-game-bot-rate="'+v+'">'+l+'</button>').join('')+'</div></div>'
        +[['maxHp','Vida',50,1000,10],['damage','Daño',0.25,3,0.25],['knockback','Empuje',0,2,0.25],['movement','Movimiento',0.5,2,0.25]].map(([key,label,min,max,step])=>'<label class="arena-game-row"><span>'+label+' <output data-game-rule-value="'+key+'"></output></span><input type="range" data-game-rule="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>').join('')
        +'<div class="arena-game-row"><span>Al cambiar de modo</span><div class="arena-game-seg"><button type="button" data-game-mode-heal="full">Vida llena</button><button type="button" data-game-mode-heal="keep">Conservar vida</button></div></div>'
        +'<button type="button" id="arenaGameRulesReset" class="arena-game-btn is-quiet">Reglas de fábrica</button></details></div></div></div>'
        +'<button type="button" id="arenaGameOptionsClose" class="arena-game-btn is-go">Listo</button></div>';
    const roster=document.createElement('section');roster.id='arenaGameRoster';roster.hidden=true;roster.setAttribute('role','dialog');roster.setAttribute('aria-modal','true');roster.setAttribute('aria-labelledby','arenaGameRosterTitle');roster.setAttribute('data-no-translate','');
    roster.innerHTML='<div class="arena-game-sheet"></div>';
    const result=document.createElement('section');result.id='arenaGameResult';result.hidden=true;result.setAttribute('role','dialog');result.setAttribute('aria-labelledby','arenaGameResultTitle');result.setAttribute('data-no-translate','');
    result.innerHTML='<div class="arena-game-sheet"><h2 id="arenaGameResultTitle"></h2><p id="arenaGameResultLine"></p><div class="arena-game-stats"><div><b id="arenaGameResultPlace"></b><small>PUESTO</small></div><div><b id="arenaGameResultKills"></b><small>K.O.</small></div><div><b id="arenaGameResultDamage"></b><small>DAÑO</small></div></div><button type="button" id="arenaGameResultRematch" class="arena-game-btn is-go">Revancha</button><button type="button" id="arenaGameResultChange" class="arena-game-btn">Cambiar luchador</button><button type="button" id="arenaGameResultExit" class="arena-game-btn is-quiet">Salir al inicio</button></div>';
    const help=document.createElement('section');help.id='arenaGameHelp';help.hidden=true;help.setAttribute('role','dialog');help.setAttribute('aria-modal','true');help.setAttribute('aria-labelledby','arenaGameHelpTitle');help.setAttribute('data-no-translate','');
    help.innerHTML='<div class="arena-game-sheet"><h2 id="arenaGameHelpTitle">Cómo pelear</h2><div id="arenaGameHelpList" class="arena-game-help"></div><button type="button" id="arenaGameHelpClose" class="arena-game-btn is-go">Listo</button></div>';
    const spectating=document.createElement('button');spectating.type='button';spectating.id='arenaGameSpectating';spectating.textContent='ESPECTANDO · ▶ REVANCHA';
    document.body.append(title,pause,options,roster,result,help,spectating);
    document.body.classList.toggle('touch-device',('ontouchstart' in window)||(navigator.maxTouchPoints||0)>0||matchMedia('(pointer: coarse)').matches);
    document.getElementById('arenaGamePlay').onclick=()=>arenaGameOpenSetup();
    // On the web, a PC that opened the phone game gets the way back to streaming: on PC, playing means streaming.
    document.getElementById('arenaGameFighters').onclick=()=>arenaGameShowRoster(true);
    document.getElementById('arenaGameFullscreen').onclick=arenaGameTogglePageFullscreen;document.addEventListener('fullscreenchange',()=>{arenaGameSyncFullscreenButton();if(!document.getElementById('arenaGameTitle')?.hidden)requestAnimationFrame(arenaGameDrawTitle);});arenaGameSyncFullscreenButton();
    const rematch=()=>{arenaGameShowPause(false);arenaGameShowResult(null);const p=arenaPortableProfile;arenaPortableStart({count:p.count,classKey:p.classKey,mode:ARENA_MOBILE_MODES.PLAYER,touchMode:p.touchMode});};
    document.getElementById('arenaGameResultRematch').onclick=rematch;spectating.onclick=rematch;
    document.getElementById('arenaGameResultChange').onclick=()=>{arenaGameShowResult(null);arenaGameLastResult=null;arenaGameOpenSetup();};
    document.getElementById('arenaGameResultExit').onclick=()=>{arenaGameShowResult(null);arenaGameMatchStarted=false;arenaPortableOpen();arenaGameShowTitle(true);};
    document.getElementById('arenaGameOptionsBtn').onclick=()=>arenaGameShowOptions(true);
    document.getElementById('arenaGameResume').onclick=arenaGameLeavePause;
    document.getElementById('arenaGameRematch').onclick=rematch;
    document.getElementById('arenaGameChange').onclick=()=>{arenaGameLeavePause();arenaGameOpenSetup();};
    document.getElementById('arenaGamePauseOptions').onclick=()=>arenaGameShowOptions(true);
    document.getElementById('arenaGameExit').onclick=()=>{arenaGameLeavePause();arenaGameMatchStarted=false;arenaPortableOpen();arenaGameShowTitle(true);};
    const pcUrl=arenaGamePcUrl();document.getElementById('arenaGamePcRow').hidden=!pcUrl;
    document.getElementById('arenaGamePcMode').onclick=()=>{if(pcUrl)location.assign(pcUrl);};
    document.getElementById('arenaGameOptionsClose').onclick=()=>arenaGameShowOptions(false);
    document.getElementById('arenaGameHelpBtn').onclick=()=>arenaGameShowHelp(true);
    document.getElementById('arenaGamePauseHelp').onclick=()=>arenaGameShowHelp(true);
    document.getElementById('arenaGameHelpClose').onclick=()=>arenaGameShowHelp(false);
    const audio=()=>{if(typeof refreshArenaAudioVolume==='function')try{refreshArenaAudioVolume();}catch(_){}};
    document.getElementById('arenaGameVolume').oninput=event=>{setArenaRuntimeOption('masterVolume',Number(event.target.value));audio();};
    document.getElementById('arenaGameSfx').oninput=event=>{setArenaRuntimeOption('sfxVolume',Number(event.target.value));audio();};
    document.getElementById('arenaGameMusic').oninput=event=>{setArenaRuntimeOption('musicVolume',Number(event.target.value));audio();};
    options.querySelectorAll('[data-game-touch]').forEach(b=>b.onclick=()=>{
        const mode=b.dataset.gameTouch;
        if(typeof arenaMobileSetTouchMode==='function')arenaMobileSetTouchMode(mode);else{arenaPortableProfile.touchMode=mode;arenaPortableRemember();}
        const radio=document.querySelector('input[name="arenaPortableTouch"][value="'+mode+'"]');if(radio)radio.checked=true;
        arenaGameSyncOptions();
    });
    options.querySelectorAll('[data-game-resolution]').forEach(b=>b.onclick=()=>{arenaPortableResolution(b.dataset.gameResolution);const s=document.getElementById('arenaPortableResolution');if(s)s.value=b.dataset.gameResolution;arenaGameSyncOptions();});
    document.getElementById('arenaGameLanguage').onchange=event=>{if(typeof setLanguage==='function')setLanguage(event.target.value);arenaGameSyncOptions();arenaGameSyncFullscreenButton();};
    arenaGameBindRules(options,arenaGameSyncOptions);arenaPortableRuleFor(arenaPortableProfile.mode);arenaGameRestoreRules();
    if(arenaPortableProfile.stillBots&&autoAttackEnabled&&!arenaPlayRestore&&arenaGameMode())toggleAutoAttackLive();
    options.querySelectorAll('[data-game-pace]').forEach(b=>b.onclick=()=>{setGamePace(Number(b.dataset.gamePace));arenaGameSyncOptions();});
    options.querySelectorAll('[data-game-attack]').forEach(b=>b.onclick=()=>{arenaGameSetBots(b.dataset.gameAttack==='on');arenaGameSyncOptions();});
    options.querySelectorAll('[data-game-bot-rate]').forEach(b=>b.onclick=()=>{setAutoAudienceRate(b.dataset.gameBotRate);arenaGameSyncOptions();});
    options.querySelectorAll('[data-game-powers]').forEach(b=>b.onclick=()=>{setArenaCombatRule('powerMode',b.dataset.gamePowers);arenaGameSyncOptions();});
    options.querySelectorAll('[data-game-rule]').forEach(input=>input.oninput=()=>{setArenaCombatRule(input.dataset.gameRule,input.value);arenaGameSyncOptions();});
    options.querySelectorAll('[data-game-mode-heal]').forEach(b=>b.onclick=()=>{setArenaCombatRule('modeHeal',b.dataset.gameModeHeal);arenaGameSyncOptions();});
    options.querySelectorAll('[data-game-finisher]').forEach(b=>b.onclick=()=>{setArenaCombatRule('finisher',b.dataset.gameFinisher);arenaGameSyncOptions();});
    options.querySelectorAll('[data-mobile-aim]').forEach(b=>b.onclick=()=>{if(typeof arenaMobileSetAimMode==='function')arenaMobileSetAimMode(b.dataset.mobileAim);arenaGameSyncOptions();});
    options.querySelectorAll('[data-mobile-vibration]').forEach(b=>b.onclick=()=>{if(typeof arenaMobileSetVibration==='function')arenaMobileSetVibration(b.dataset.mobileVibration==='on');arenaGameSyncOptions();});
    options.querySelectorAll('[data-key-scheme]').forEach(b=>b.onclick=()=>{setArenaKeyScheme(b.dataset.keyScheme);arenaGameBuildHelp();arenaGameSyncOptions();});
    options.querySelectorAll('[data-game-display]').forEach(b=>b.onclick=()=>{if(b.dataset.gameDisplay==='bubbles')setArenaEngageOption('bubbles',b.dataset.gameShow==='on');else setCombatDisplayOption(b.dataset.gameDisplay,b.dataset.gameShow==='on');arenaGameSyncOptions();});
    document.getElementById('arenaGameShake').oninput=event=>{setArenaScreenShake(event.target.value);arenaGameSyncOptions();};
    options.querySelectorAll('[data-game-fps]').forEach(b=>b.onclick=()=>{setArenaRuntimeOption('renderFps',b.dataset.gameFps);const s=document.getElementById('arenaPortableFps');if(s)s.value=b.dataset.gameFps;arenaGameSyncOptions();});
    document.getElementById('arenaGameRulesReset').onclick=()=>{resetArenaCombatRules();setAutoAudienceRate(ARENA_START_DEFAULTS.autoAudienceRate);arenaGameSetBots(true);arenaGameSyncOptions();};
    document.getElementById('arenaGameArrange').onclick=arenaGameArrangeButtons;
    document.getElementById('arenaGameClear').oninput=event=>arenaGameSetClearButtons(event.target.value);
    for(const type of ['click','input'])options.addEventListener(type,()=>arenaGameSyncAdvanced());
    for(const sheet of [pause,options,roster,help])sheet.addEventListener('keydown',event=>{
        if(event.key!=='Escape')return;event.preventDefault();
        if(sheet===help)arenaGameShowHelp(false);else if(sheet===options)arenaGameShowOptions(false);else if(sheet===roster)arenaGameShowRoster(false);else arenaGameLeavePause();
    });
    const close=document.getElementById('arenaPortableClose');if(close)close.onclick=arenaGameClosePortableSetup;
    window.addEventListener('resize',()=>{if(!document.getElementById('arenaGameTitle')?.hidden)arenaGameDrawTitle();});
    arenaRoomInstall();
    arenaGameApplyShell();
}
// v0.98: Multijugador. A shared room by link: everyone in it sees each other and the fighter they chose.
// The room lives in a public Supabase Realtime channel (presence only, no tables). The key below is the
// project's public anon key, meant for web pages. v1.00: the shared fight itself goes player to player
// (portable/mobile-net.js); the room only helps the players find each other.
const ARENA_ROOM_SOCKET='wss://rfgkoqkvkixdqcitxqef.supabase.co/realtime/v1/websocket';
const ARENA_ROOM_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJmZ2tvcWt2a2l4ZHFjaXR4cWVmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczMDI0MjYsImV4cCI6MjExMjg3ODQyNn0.kd0Ez8g9GFylvYKrGFzSRvXhpuZIWjI6UPh8FWk8x0Y';
const ARENA_ROOM_WEB='https://poldkent.github.io/arena-live/';
const ARENA_ROOM_NAME_KEY='arenaLive.friendName';
// <arena-room-core>
const ARENA_ROOM_MAX=16;
const ARENA_ROOM_ANIMALS=['TIGRE','LOBO','HALCON','DRAGON','ZORRO','OSO','PUMA','CONDOR','TITAN','RAYO','COMETA','NINJA','JAGUAR','TIBURON','FENIX','VOLCAN'];
const ARENA_ROOM_ADJECTIVES=['ROJO','AZUL','VELOZ','FIERO','BRAVO','FEROZ','VERDE','NEGRO','DORADO','LOCO','VALIENTE','SALVAJE','PLATEADO','GIGANTE'];
// A random room name that is easy to say and type, like TIGREROJO27.
function arenaRoomNewCode(random=Math.random){const pick=list=>list[Math.floor(random()*list.length)];return pick(ARENA_ROOM_ANIMALS)+pick(ARENA_ROOM_ADJECTIVES)+(10+Math.floor(random()*90));}
function arenaRoomCleanCode(value){const code=String(value??'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9]/g,'');return /^[A-Z0-9]{4,20}$/.test(code)?code:'';}
function arenaRoomCleanPassword(value){return String(value??'').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,32);}
// With a password the room lives on a channel only that password leads to; an open room keeps the plain name.
function arenaRoomTopic(code,password=''){
    const pass=arenaRoomCleanPassword(password);if(!pass)return 'arena-sala-'+code;
    const text='arena:'+code+':'+pass;let h1=0xdeadbeef,h2=0x41c6ce57;
    for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677);}
    h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
    return 'arena-sala-'+code+'-'+(h2>>>0).toString(16).padStart(8,'0')+(h1>>>0).toString(16).padStart(8,'0');
}
function arenaRoomCleanName(value){return String(value??'').replace(/[\u0000-\u001f\u007f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,16);}
// One member per presence key; the earliest arrival is the host. Extra members past the limit are not listed.
function arenaRoomMembers(state){
    const list=[];
    for(const [key,entry] of Object.entries(state||{})){
        const meta=entry?.metas?.[entry.metas.length-1];if(!meta)continue;
        const cls=typeof meta.cls==='string'?meta.cls:'kame';
        list.push({key,name:arenaRoomCleanName(meta.name)||'Jugador',cls,skin:Math.max(0,Math.min(3,Number(meta.skin)||0)),look:Math.max(0,Math.min(4,Number(meta.look)||0)),at:Number(meta.at)||0,rules:typeof meta.rules==='string'?meta.rules.slice(0,120):'',team:/^(blue|red|green|yellow)$/.test(meta.team)?meta.team:''});
    }
    list.sort((a,b)=>a.at-b.at||(a.key<b.key?-1:1));
    list.forEach((member,i)=>member.host=i===0);
    return list.slice(0,ARENA_ROOM_MAX);
}
function arenaRoomApplyDiff(state,diff){
    const next={...state};
    for(const [key,entry] of Object.entries(diff?.leaves||{})){
        const gone=new Set((entry?.metas||[]).map(m=>m.phx_ref));
        const left=(next[key]?.metas||[]).filter(m=>!gone.has(m.phx_ref));
        if(left.length)next[key]={metas:left};else delete next[key];
    }
    for(const [key,entry] of Object.entries(diff?.joins||{}))next[key]={metas:[...(next[key]?.metas||[]).filter(m=>!(entry?.metas||[]).some(j=>j.phx_ref===m.phx_ref)),...(entry?.metas||[])]};
    return next;
}
// A small Phoenix channel client for one room: join, track who I am, follow who is there, and reconnect.
function arenaRoomClient({code,password='',me,key=ARENA_ROOM_KEY,url=ARENA_ROOM_SOCKET,Socket=globalThis.WebSocket,onMembers=()=>{},onStatus=()=>{},onBroadcast=()=>{},timers=globalThis}){
    const topic='realtime:'+arenaRoomTopic(code,password),locked=!!arenaRoomCleanPassword(password),self='p'+Math.random().toString(36).slice(2,10);
    let socket=null,ref=0,joinRef=null,state={},heartbeat=null,retry=null,attempts=0,closed=false,profile={...me},joined=false;
    const send=(event,payload,to=topic)=>{if(socket?.readyState!==1)return false;socket.send(JSON.stringify({topic:to,event,payload,ref:String(++ref),join_ref:to===topic?joinRef:null}));return true;};
    const track=()=>joined&&send('presence',{type:'presence',event:'track',payload:{...profile}});
    const report=()=>onMembers(arenaRoomMembers(state),self);
    function open(){
        if(closed)return;
        onStatus(attempts?'reconnecting':'connecting');
        try{socket=new Socket(url+'?apikey='+encodeURIComponent(key)+'&vsn=1.0.0');}catch(_){schedule();return;}
        socket.onopen=()=>{
            joinRef=String(++ref);state={};joined=false;
            socket.send(JSON.stringify({topic,event:'phx_join',ref:joinRef,join_ref:joinRef,payload:{config:{broadcast:{ack:false,self:false},presence:{key:self,enabled:true},postgres_changes:[],private:false},access_token:key}}));
            timers.clearInterval(heartbeat);heartbeat=timers.setInterval(()=>send('heartbeat',{},'phoenix'),25000);
        };
        socket.onmessage=event=>{
            let data;try{data=JSON.parse(event.data);}catch(_){return;}
            if(data.topic!==topic)return;
            if(data.event==='phx_reply'&&data.ref===joinRef){
                if(data.payload?.status==='ok'){joined=true;attempts=0;onStatus('online');track();}
                else{onStatus('refused');socket.close();}
            }else if(data.event==='presence_state'){state=data.payload||{};report();}
            else if(data.event==='presence_diff'){state=arenaRoomApplyDiff(state,data.payload);report();}
            else if(data.event==='broadcast'&&data.payload&&typeof data.payload.event==='string')onBroadcast(data.payload.event,data.payload.payload);
            else if(data.event==='phx_error'||data.event==='phx_close')socket.close();
        };
        socket.onclose=()=>{timers.clearInterval(heartbeat);heartbeat=null;joined=false;if(!closed)schedule();};
        socket.onerror=()=>{};
    }
    function schedule(){attempts++;onStatus('reconnecting');timers.clearTimeout(retry);retry=timers.setTimeout(open,Math.min(10000,1000*2**Math.min(attempts-1,4)));}
    open();
    return {
        self,code,locked,
        update(next){const changed=Object.keys(next).some(k=>profile[k]!==next[k]);profile={...profile,...next};if(changed)track();return changed;},
        members:()=>arenaRoomMembers(state),
        // v1.00 · Short messages to everyone in the room (the shared fight uses them to connect).
        broadcast:(event,payload)=>joined&&send('broadcast',{type:'broadcast',event:String(event),payload}),
        leave(){closed=true;timers.clearTimeout(retry);timers.clearInterval(heartbeat);if(joined)send('phx_leave',{});try{socket?.close();}catch(_){}socket=null;onStatus('left');}
    };
}
// </arena-room-core>
let arenaRoom=null,arenaRoomList=[],arenaRoomStatusValue='left',arenaRoomInvite='',arenaRoomTrackTimer=null,arenaRoomPassword='',arenaRoomTab='create',arenaRoomRulesTimer=null;
function arenaRoomProfile(){
    const name=arenaRoomCleanName(document.getElementById('arenaRoomName')?.value)||arenaRoomSavedName();
    return {name,cls:arenaPortableProfile.classKey,skin:arenaPortableProfile.skin||0,look:arenaPortableProfile.look||0,team:'',at:Date.now(),v:ARENA_PORTABLE_BUILD.version};
}
function arenaRoomSavedName(){let name='';try{name=arenaRoomCleanName(localStorage.getItem(ARENA_ROOM_NAME_KEY));}catch(_){}return name||'Jugador '+(10+Math.floor(Math.random()*90));}
function arenaRoomLink(code,password=arenaRoomPassword){
    // Only a published page (https) can be opened by a friend: the Windows app and the local server run at
    // http://127.0.0.1, which leads each friend to their own device, so there the link goes to the web game.
    const base=location.protocol==='https:'?new URL('./',location.href).href:ARENA_ROOM_WEB;
    const pass=arenaRoomCleanPassword(password);
    return base+'?sala='+code+(pass?'&clave='+encodeURIComponent(pass):'');
}
// Called whenever the profile is saved: the room hears about a new fighter, colour or outfit.
function arenaRoomTrack(){
    if(!arenaRoom)return;
    clearTimeout(arenaRoomTrackTimer);
    arenaRoomTrackTimer=setTimeout(()=>arenaRoom?.update({cls:arenaPortableProfile.classKey,skin:arenaPortableProfile.skin||0,look:arenaPortableProfile.look||0}),300);
}
// The host's mode and rules travel with the list of people, so a friend sees them on arriving.
function arenaRoomShareRules(){
    if(!arenaRoom||!arenaNetIAmHost())return;
    clearTimeout(arenaRoomRulesTimer);arenaRoomRulesTimer=setTimeout(()=>{if(arenaRoom&&arenaNetIAmHost())arenaRoom.update({rules:arenaRulesText()});},250);
}
// v1.102 · Crear sala shows the mode and the rules; Unirse only asks for the room.
function arenaRoomSetTab(tab){
    arenaRoomTab=tab==='join'?'join':'create';const join=arenaRoomTab==='join',code=document.getElementById('arenaRoomCodeInput'),go=document.getElementById('arenaRoomGo');
    document.querySelectorAll('[data-room-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.roomTab===arenaRoomTab)));
    document.getElementById('arenaRoomDice').hidden=join;document.getElementById('arenaRoomCreate').hidden=join;
    go.textContent=arenaMobileText(join?'▶ Entrar a la sala':'▶ Crear sala');
    if(!join){if(!code.value)code.value=arenaRoomNewCode();arenaRulesMount(document.getElementById('arenaRoomRules'));}
}
// One button for both: entering a room nobody is in yet creates it, and you are its host.
function arenaRoomEnter(code=document.getElementById('arenaRoomCodeInput')?.value,password=document.getElementById('arenaRoomPassword')?.value){
    code=arenaRoomCleanCode(code);if(!code){arenaRoomSetStatus('badcode');return false;}
    password=arenaRoomCleanPassword(password);
    const nameInput=document.getElementById('arenaRoomName');
    const name=arenaRoomCleanName(nameInput?.value);if(nameInput&&!name){arenaRoomSetStatus('noname');nameInput.focus();return false;}
    try{localStorage.setItem(ARENA_ROOM_NAME_KEY,name);}catch(_){}
    if(arenaRoom&&typeof arenaNetReset==='function')arenaNetReset('left');
    arenaRoom?.leave();
    if(typeof WebSocket!=='function'){arenaRoomSetStatus('nosocket');return false;}
    arenaRoomList=[];
    arenaRoomPassword=password;
    arenaRoom=arenaRoomClient({code,password,me:arenaRoomProfile(),onMembers:list=>{arenaRoomList=list;if(typeof arenaNetOnMembers==='function')arenaNetOnMembers(list);arenaRoomRender();},onStatus:arenaRoomSetStatus,
        onBroadcast:(event,payload)=>{if(typeof arenaNetOnBroadcast==='function')arenaNetOnBroadcast(event,payload);}});
    arenaRoomInvite='';
    try{const url=new URL(location.href);url.searchParams.set('sala',code);if(password)url.searchParams.set('clave',password);else url.searchParams.delete('clave');history.replaceState(history.state,'',url.href);}catch(_){}
    arenaRoomRender();return true;
}
function arenaRoomLeave(){
    if(typeof arenaNetReset==='function')arenaNetReset('left');
    arenaRoom?.leave();arenaRoom=null;arenaRoomList=[];arenaRoomPassword='';
    const input=document.getElementById('arenaRoomCodeInput');if(input)input.value=arenaRoomNewCode();
    arenaRoomTab='create';
    const pass=document.getElementById('arenaRoomPassword');if(pass)pass.value='';
    try{const url=new URL(location.href);url.searchParams.delete('sala');url.searchParams.delete('clave');history.replaceState(history.state,'',url.href);}catch(_){}
    arenaRoomRender();
}
const ARENA_ROOM_STATUS={connecting:'Conectando…',reconnecting:'Sin conexión, reintentando…',online:'',refused:'No se pudo entrar a la sala.',left:'',badcode:'Ese nombre de sala no es válido.',noname:'Escribe tu nombre.',nosocket:'Este navegador no puede conectarse.',full:'La sala está llena (16 de 16).'};
function arenaRoomSetStatus(value){
    arenaRoomStatusValue=value;
    const out=document.getElementById('arenaRoomStatus');if(out)out.textContent=arenaMobileText(ARENA_ROOM_STATUS[value]??'');
    arenaRoomRenderTitle();
}
function arenaRoomRenderTitle(){
    const button=document.getElementById('arenaGameFriends');if(!button)return;
    button.textContent=arenaRoom?'👥 '+arenaMobileText('Sala')+' '+arenaRoom.code+' · '+Math.max(1,arenaRoomList.length):'👥 '+arenaMobileText('Multijugador');
}
function arenaRoomRender(){arenaRoomDraw();arenaNetRender();}
function arenaRoomDraw(){
    arenaRoomRenderTitle();
    const sheet=document.getElementById('arenaGameRoom');if(!sheet)return;
    const inside=!!arenaRoom,invite=!inside&&!!arenaRoomInvite;
    sheet.querySelector('#arenaRoomJoin').hidden=inside;sheet.querySelector('#arenaRoomInside').hidden=!inside;
    sheet.querySelector('#arenaRoomInviteNote').hidden=!invite;
    sheet.querySelector('#arenaRoomInviteCode').textContent=arenaRoomInvite;
    if(!inside){arenaRoomSetTab(arenaRoomTab);return;}
    sheet.querySelector('#arenaRoomCode').textContent=arenaRoom.code;
    sheet.querySelector('#arenaRoomLock').textContent=arenaMobileText(arenaRoom.locked?'🔒 Con contraseña':'🌐 Abierta');
    sheet.querySelector('#arenaRoomLinkText').textContent=arenaRoomLink(arenaRoom.code).replace(/^https?:\/\//,'');
    sheet.querySelector('#arenaRoomShare').hidden=typeof navigator.share!=='function';
    const all=arenaRoom.members(),mine=all.findIndex(m=>m.key===arenaRoom.self);
    if(arenaRoomStatusValue==='online'&&all.length>=ARENA_ROOM_MAX&&mine<0&&arenaRoomList.length){arenaRoom.leave();arenaRoom=null;arenaRoomSetStatus('full');arenaRoomRender();return;}
    const list=sheet.querySelector('#arenaRoomPlayers');
    list.replaceChildren(...arenaRoomList.map(member=>{
        const li=document.createElement('li');li.dataset.member=member.key;if(member.key===arenaRoom.self)li.className='is-me';
        const canvas=document.createElement('canvas');canvas.width=48;canvas.height=48;canvas.setAttribute('aria-hidden','true');
        const text=document.createElement('span'),name=document.createElement('b'),cls=document.createElement('small');
        name.textContent=(member.host?'👑 ':'')+member.name+(member.key===arenaRoom.self?' ('+arenaMobileText('tú')+')':'');
        cls.textContent=Object.hasOwn(CLASS_COMMANDS,member.cls)?localizedClassName(member.cls):member.cls;
        text.append(name,cls);li.append(canvas,text);
        const ctx=canvas.getContext('2d');
        if(ctx&&typeof ArenaRender!=='undefined'&&Object.hasOwn(CLASS_COMMANDS,member.cls)){ctx.imageSmoothingEnabled=false;ArenaRender.drawPixelFighter?.(ctx,{x:24,y:45,r:10,archetype:member.cls,state:'idle',frame:0,facing:1,skin:member.skin,look:member.look});}
        return li;
    }));
    arenaRoomDrawSquads(sheet.querySelector('#arenaRoomSquads'),[...list.children]);
    sheet.querySelector('#arenaRoomCount').textContent=arenaRoomList.length+' / '+ARENA_ROOM_MAX;
    const waiting=arenaRoomStatusValue==='online'&&arenaRoomList.length<=1;
    sheet.querySelector('#arenaRoomAlone').hidden=!waiting;
    sheet.querySelector('#arenaRoomCheckPassword').hidden=!(waiting&&arenaRoom.locked);
}
// v1.112 · By teams, the people of the room stand in their team and each one taps the team to fight in.
function arenaRoomPlan(){
    if(arenaNetIAmHost())return arenaSquads.on?{plan:ARENA_SQUAD_SIZES[arenaSquadSize()],bots:arenaNetBots}:null;
    const rules=arenaRulesRead(arenaRoomList.find(m=>m.host)?.rules);return rules&&rules.squads!=='off'?{plan:ARENA_SQUAD_SIZES[rules.squads],bots:rules.bots}:null;
}
function arenaRoomDrawSquads(box,people){
    const now=arenaRoomPlan(),focus=box.contains(document.activeElement)?document.activeElement.dataset.squad:'';box.hidden=!now;box.replaceChildren();if(!now)return;
    const [teams,size]=now.plan,seats=arenaSquadSeats(arenaRoomList.map(m=>m.team),now.plan),mine=seats[arenaRoomList.findIndex(m=>m.key===arenaRoom.self)];
    for(const squad of ARENA_SQUADS.slice(0,teams)){
        const team=document.createElement('section'),b=document.createElement('button'),list=document.createElement('ul'),count=seats.filter(seat=>seat===squad.key).length;
        team.style.setProperty('--squad',squad.deep);b.type='button';b.dataset.squad=squad.key;b.textContent=arenaSquadName(squad.key)+' '+count+'/'+size;
        b.setAttribute('aria-pressed',String(mine===squad.key));b.disabled=count>=size&&mine!==squad.key;b.onclick=()=>arenaRoomJoinSquad(squad.key);
        list.className='arena-room-players';people.forEach((li,i)=>{if(seats[i]===squad.key)list.append(li);});
        if(now.bots&&count<size){const li=document.createElement('li');li.className='is-bots';li.textContent='+ '+(size-count)+' '+(size-count===1?'bot':'bots');list.append(li);}
        team.append(b,list);box.append(team);
    }
    const note=document.createElement('p');note.className='arena-game-note';note.textContent=arenaMobileText('Toca un equipo para entrar.');box.append(note);
    if(focus)box.querySelector('[data-squad="'+focus+'"]')?.focus({preventScroll:true});
}
function arenaRoomJoinSquad(team){arenaRoom?.update({team});}
function arenaRoomShow(show){
    const sheet=document.getElementById('arenaGameRoom');if(!sheet)return;
    sheet.hidden=!show;
    if(show){
        const name=document.getElementById('arenaRoomName');if(name&&!name.value)name.value=arenaRoomSavedName();
        const code=document.getElementById('arenaRoomCodeInput');if(code&&!code.value&&arenaRoomTab==='create')code.value=arenaRoomNewCode();
        if(arenaRoomStatusValue==='badcode'||arenaRoomStatusValue==='noname')arenaRoomStatusValue='left';
        arenaRoomRender();arenaRoomSetStatus(arenaRoomStatusValue);
        arenaMobileLocalizeAll();
        (arenaRoom?document.getElementById('arenaRoomClose'):document.getElementById('arenaRoomGo'))?.focus({preventScroll:true});
    }
    arenaGameApplyShell();requestAnimationFrame(arenaMobileSyncOverlayNavigation);
    if(!show&&!document.getElementById('arenaGameTitle')?.hidden)document.getElementById('arenaGameFriends')?.focus({preventScroll:true});
}
async function arenaRoomCopy(){
    if(!arenaRoom)return;const link=arenaRoomLink(arenaRoom.code);let ok=false;
    try{await navigator.clipboard.writeText(link);ok=true;}catch(_){ok=arenaRoomCopyOld(link);}
    const button=document.getElementById('arenaRoomCopy');if(!button)return;
    button.textContent=arenaMobileText(ok?'¡Copiado!':'Mantén el enlace para copiarlo');
    setTimeout(()=>{button.textContent=arenaMobileText('Copiar enlace');},2000);
}
// The game opened as a file has no clipboard of its own: the old way still copies.
function arenaRoomCopyOld(text){
    const field=document.createElement('textarea'),back=document.activeElement;let ok=false;
    field.value=text;field.readOnly=true;field.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.append(field);
    try{field.select();ok=document.execCommand('copy');}catch(_){}
    field.remove();back?.focus?.({preventScroll:true});return ok;
}
// v1.99 · PolKent: one touch on «Invitar» opens a room if there is none and the phone asks where to send its link.
// The link is ready at once, so the share sheet opens inside the same touch; without a share sheet the link is copied.
function arenaRoomInviteFriend(){
    if(!arenaRoom){
        const name=document.getElementById('arenaRoomName');if(name&&!arenaRoomCleanName(name.value))name.value=arenaRoomSavedName();
        const entered=arenaRoomEnter(arenaRoomNewCode(),'');
        arenaRoomShow(true);if(!entered)return false;
    }else arenaRoomShow(true);
    arenaRoomShareLink();return true;
}
function arenaRoomShareLink(){
    if(!arenaRoom)return;
    if(typeof navigator.share!=='function'){arenaRoomCopy();return;}
    // Closing the share sheet is not a failure; anything else falls back to copying.
    try{Promise.resolve(navigator.share({title:'Arena Live',text:arenaMobileText('¡Entra a mi sala de Arena Live!')+' '+arenaRoom.code,url:arenaRoomLink(arenaRoom.code)})).catch(error=>{if(error?.name!=='AbortError')arenaRoomCopy();});}catch(_){arenaRoomCopy();}
}
function arenaRoomInstall(){
    const sheet=document.createElement('section');sheet.id='arenaGameRoom';sheet.hidden=true;sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-labelledby','arenaRoomTitle');sheet.setAttribute('data-no-translate','');
    sheet.innerHTML='<div class="arena-game-sheet arena-room-sheet"><h2 id="arenaRoomTitle">Multijugador</h2>'
        +'<div id="arenaRoomJoin"><p id="arenaRoomInviteNote" class="arena-room-invite" hidden>Te invitaron a la sala <b id="arenaRoomInviteCode"></b></p>'
        +'<div class="arena-game-seg arena-room-tabs"><button type="button" data-room-tab="create">Crear sala</button><button type="button" data-room-tab="join">Unirse</button></div>'
        +'<div class="arena-room-fields"><label class="arena-room-field"><span>Tu nombre</span><input id="arenaRoomName" maxlength="16" autocomplete="nickname" enterkeyhint="go"></label>'
        +'<label class="arena-room-field"><span>Nombre de la sala</span><span class="arena-room-code-row"><input id="arenaRoomCodeInput" maxlength="20" autocapitalize="characters" autocomplete="off" spellcheck="false" enterkeyhint="go"><button type="button" id="arenaRoomDice" class="arena-game-btn" aria-label="Otro nombre" title="Otro nombre">🎲</button></span></label>'
        +'<label class="arena-room-field"><span>Contraseña</span><input id="arenaRoomPassword" maxlength="32" autocomplete="off" spellcheck="false" placeholder="Sin contraseña: sala abierta" enterkeyhint="go"></label>'
        +'</div><div class="arena-room-fields"><div id="arenaRoomCreate"><h3 class="arena-room-heading">Modo y reglas</h3><div id="arenaRoomRules" class="arena-room-rules"></div></div>'
        +'<button type="button" id="arenaRoomGo" class="arena-game-btn is-go">▶ Entrar a la sala</button></div></div>'
        +'<div id="arenaRoomInside" hidden><div><div class="arena-room-code"><small>Nombre de la sala</small><b id="arenaRoomCode"></b><small id="arenaRoomLock"></small><span id="arenaRoomLinkText"></span></div>'
        +'<div class="arena-game-seg arena-room-share"><button type="button" id="arenaRoomShare">🔗 Invitar</button><button type="button" id="arenaRoomCopy">Copiar enlace</button></div>'
        +'<h3 class="arena-room-heading">En la sala <span id="arenaRoomCount"></span></h3><ul id="arenaRoomPlayers" class="arena-room-players"></ul><div id="arenaRoomSquads" hidden></div>'
        +'<p id="arenaRoomAlone" class="arena-game-note" hidden>Comparte el enlace: cuando tus amigos lo abran, aparecen aquí.</p>'
        +'<p id="arenaRoomCheckPassword" class="arena-game-note" hidden>Si esperabas a alguien, revisa que la contraseña sea la misma.</p>'
        +'</div><div><div id="arenaNetPanel"></div>'
        +'<button type="button" id="arenaRoomFighter" class="arena-game-btn">Cambiar luchador</button>'
        +'<button type="button" id="arenaRoomLeave" class="arena-game-btn is-quiet">Salir de la sala</button></div></div>'
        +'<output id="arenaRoomStatus" role="status" class="arena-room-status"></output>'
        +'<button type="button" id="arenaRoomClose" class="arena-game-btn is-quiet">Volver</button></div>';
    document.body.appendChild(sheet);
    document.getElementById('arenaGameFriends').onclick=()=>arenaRoomShow(true);
    document.getElementById('arenaRoomGo').onclick=()=>arenaRoomEnter();
    // Each tab keeps its own name: a made-up one to create, and an empty field to write a friend's.
    sheet.querySelectorAll('[data-room-tab]').forEach(b=>b.onclick=()=>{if(b.dataset.roomTab===arenaRoomTab)return;const code=document.getElementById('arenaRoomCodeInput');code.value=b.dataset.roomTab==='join'?arenaRoomInvite:'';arenaRoomSetTab(b.dataset.roomTab);if(arenaRoomTab==='join'&&!code.value)code.focus();});
    document.getElementById('arenaRoomDice').onclick=()=>{document.getElementById('arenaRoomCodeInput').value=arenaRoomNewCode();};
    for(const id of ['arenaRoomName','arenaRoomCodeInput','arenaRoomPassword'])document.getElementById(id).addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();arenaRoomEnter();}});
    document.getElementById('arenaRoomShare').onclick=arenaRoomShareLink;
    document.getElementById('arenaRoomCopy').onclick=arenaRoomCopy;
    document.getElementById('arenaRoomFighter').onclick=()=>arenaGameShowRoster(true);
    document.getElementById('arenaRoomLeave').onclick=arenaRoomLeave;
    document.getElementById('arenaRoomClose').onclick=()=>arenaRoomShow(false);
    sheet.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();arenaRoomShow(false);}});
    window.addEventListener('pagehide',()=>arenaRoom?.leave());
    window.ArenaRoom=Object.freeze({state:()=>({code:arenaRoom?.code||'',locked:!!arenaRoom?.locked,status:arenaRoomStatusValue,members:arenaRoomList.map(m=>({...m})),invite:arenaRoomInvite}),enter:arenaRoomEnter,leave:arenaRoomLeave,link:arenaRoomLink});
    arenaRoomRenderTitle();
}
// A link with ?sala=CODE opens the game with the invitation ready: the friend types a name and enters.
function arenaRoomOpenInvite(){
    let invited='',password='';try{const params=new URLSearchParams(location.search);invited=arenaRoomCleanCode(params.get('sala'));password=arenaRoomCleanPassword(params.get('clave'));}catch(_){}
    if(!invited)return false;
    arenaRoomInvite=invited;arenaRoomTab='join';
    const code=document.getElementById('arenaRoomCodeInput');if(code)code.value=invited;
    const pass=document.getElementById('arenaRoomPassword');if(pass)pass.value=password;
    if(arenaPortableProfile.streamerTools)arenaPortableSetStreamerTools(false);
    if(!arenaGameMatchStarted)arenaGameShowTitle(true);
    arenaRoomShow(true);
    const name=document.getElementById('arenaRoomName');if(name){name.value=arenaRoomSavedName();name.select?.();}
    return true;
}

// v1.03 · Nueva partida in the game's own look. Only what this fight needs: mode, fighter, how many and rules.
// Controls and graphics stay in Opciones (the ⚙ Opciones button opens that sheet); the old fields stay hidden
// so the stream tools keep working. Kept here so the shared phone stylesheet stays within its size budget.
const ARENA_SETUP_CSS=`#arenaPortableSetup{--g-ink:#0d0b12;--g-gold:#e8b04a;--g-gold-lit:#ffd98a;--g-ember:#e2603a;--g-teal:#5fd8c4}
#arenaPortableSetup .arena-portable-actions{display:grid;grid-template-columns:auto 1fr;gap:8px;align-items:stretch;position:sticky;bottom:0;z-index:2;grid-column:1/-1;padding-top:4px;background:#1d1a27}
#arenaPortableSetup .arena-portable-actions #arenaPortableStart{position:static;margin:0!important;grid-column:auto!important;min-height:48px!important}
html.arena-mobile-game #arenaPortableSetup .arena-mobile-mode-choice .aic-run{display:inline-flex;align-items:center;gap:6px}
#arenaPortableOptions{display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;min-height:48px;padding:6px 14px 4px;border:3px solid var(--g-ink);border-radius:0;background:#2f2b3d;color:#efe6d2;font:400 22px/1 "Jersey 15",system-ui,sans-serif;letter-spacing:.04em;box-shadow:inset 0 2px 0 #ffffff18,0 4px 0 var(--g-ink);cursor:pointer}
#arenaPortableOptions:active{transform:translateY(3px);box-shadow:inset 0 2px 0 #ffffff18,0 1px 0 var(--g-ink)}
#arenaPortableOptions:focus-visible{outline:3px solid var(--g-gold-lit);outline-offset:2px}
html:not(.arena-mobile-game) #arenaPortableSetup :is(#arenaPortableOptions,.arena-portable-rules){display:none!important}
html:not(.arena-mobile-game) #arenaPortableSetup .arena-portable-actions{grid-template-columns:1fr}
html.arena-mobile-game #arenaPortableSetup .arena-portable-legacy{display:none!important}
html.arena-mobile-game #arenaPortableSetup[data-setup-mode=player] .is-crowd,#arenaPortableSetup[data-setup-mode=director] :is(.arena-play-level,.arena-play-values,#arenaPortablePlay :is(.arena-rule-sides,[data-roster-rule=count])),#arenaPortableSetup:not([data-setup-mode=director]) #arenaPortablePresets,html:not(.arena-mobile-game) #arenaPortablePresets,html.arena-mobile-game #arenaPortableSetup :is(#arenaPortableModeOptions,#arenaPortableDescription),html:not(.arena-mobile-game) #arenaPortablePlay{display:none!important}
html.arena-mobile-game #arenaPortableSetup[data-setup-mode=player] .arena-portable-chips{grid-template-columns:repeat(4,minmax(0,1fr))}
html.arena-mobile-game #arenaPortableSetup .arena-portable-card{box-shadow:0 8px 0 var(--g-ink)}
html.arena-mobile-game #arenaPortableSetup h2{text-align:left;font-size:36px!important;color:var(--g-gold-lit);-webkit-text-stroke:0;text-shadow:2px 2px 0 var(--g-ink)}
html.arena-mobile-game #arenaPortableSetup .arena-portable-step h3{font-size:18px!important;letter-spacing:.08em}
html.arena-mobile-game #arenaPortableSetup .arena-mobile-mode-choice b{font:400 19px/1.1 "Jersey 15",system-ui,sans-serif!important}
html.arena-mobile-game #arenaPortableSetup .arena-mobile-mode-choice b{display:flex;align-items:center;gap:6px}
html.arena-mobile-game #arenaPortableSetup .arena-mobile-mode-choice{min-height:44px!important}
html.arena-mobile-game #arenaPortableSetup :is(.arena-mobile-mode-choice small,[data-portable-count] small){font:400 15px/1.1 "Jersey 15",system-ui,sans-serif!important;color:#cfc5ad!important}
html.arena-mobile-game #arenaPortableSetup [data-portable-count].is-selected{background:var(--g-gold)!important;color:#1a1206!important}
html.arena-mobile-game #arenaPortableSetup [data-portable-count].is-selected small{color:#1a1206!important}
html.arena-mobile-game #arenaPortableSetup [data-portable-count] b{font-size:24px}
#arenaPortableSetup .arena-portable-rules{display:grid;gap:6px;padding:8px;background:#16141e;border:2px solid var(--g-ink)}
#arenaPortableSetup .arena-portable-rules .arena-game-row{grid-template-columns:84px 1fr;font:400 19px/1 "Jersey 15",system-ui,sans-serif;color:#efe6d2}
#arenaPortableSetup .arena-portable-rules .arena-game-seg button{min-height:38px;font-size:17px;padding:0 2px}
#arenaPortableSetup .arena-portable-rules .arena-game-seg button{background:#2f2b3d!important;color:#cfc5ad!important;border:2px solid var(--g-ink)!important}
#arenaPortableSetup .arena-portable-rules .arena-game-seg button[aria-pressed="true"]{background:var(--g-gold)!important;color:#1a1206!important}
@media (orientation:landscape) and (max-height:559px){html.arena-mobile-game #arenaPortableSetup h2{font-size:28px!important}
#arenaPortableSetup .arena-portable-rules .arena-game-seg button{min-height:32px}
#arenaPortableOptions{min-height:42px;font-size:19px}}
/* v1.11 · Wide windows (PC, phone on its side): fighter on the left, how many + rules + play on the right.
   arenaPortableFitSetup() sets .is-wide by the window's shape and scales the whole card to it. */
#arenaPortableSetup.is-wide,#arenaPortableSetup.is-fitted{padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
#arenaPortableSetup:is(.is-wide,.is-fitted) .arena-portable-card{max-height:none!important;overflow:visible!important;flex:none;margin:auto}
#arenaPortableSetup.is-wide .arena-portable-card{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.3fr) minmax(0,1.05fr);grid-template-rows:auto auto auto auto auto 1fr;column-gap:14px;row-gap:8px;width:var(--setup-w,760px)!important;padding:12px 14px!important;align-items:start}
#arenaPortableSetup.is-wide #arenaPortableForm{display:contents}
#arenaPortableSetup.is-wide .arena-portable-step{margin:0!important}
#arenaPortableSetup.is-wide h2{grid-area:1/1/auto/-1;margin:0!important;font-size:36px!important;line-height:1!important;white-space:nowrap}
#arenaPortableSetup.is-wide .arena-mobile-mode-choice{min-height:40px!important;justify-content:center;padding:4px 6px!important}
#arenaPortableSetup.is-wide .arena-mobile-mode-choice b{white-space:nowrap}
#arenaPortableSetup.is-wide .arena-mobile-mode-choice :is(b,.aic-run){display:flex;flex-direction:row;align-items:center;gap:6px}
#arenaPortableSetup.is-wide #arenaPortableStart{font-size:20px!important;letter-spacing:.02em;white-space:nowrap;padding:0 6px!important}
#arenaPortableSetup.is-wide #arenaPortableOptions{font-size:19px;padding:6px 10px 4px}
#arenaPortableSetup.is-wide #arenaPortableClose{top:12px;right:14px}
/* Your fight: the fighter, the stage and its rules on the left; how many, lives and play on the right. To watch: the same, with the rotation on the right. */
#arenaPortableSetup.is-wide .arena-portable-step[aria-labelledby=arenaPortableClassHeading]{grid-area:3/1/auto/span 2}
#arenaPortableSetup.is-wide .arena-portable-step[aria-labelledby=arenaPortableCountHeading]{grid-area:3/3;align-self:start}
#arenaPortableSetup.is-wide .arena-portable-rules{grid-area:4/3}
#arenaPortableSetup.is-wide[data-setup-mode=player] #arenaPortableRules,#arenaPortableSetup.is-wide[data-setup-mode=director] #arenaPortableRotation{grid-area:3/3/span 2/auto;align-self:start;margin-top:84px!important}
#arenaPortableSetup.is-wide:has(.arena-portable-step[aria-labelledby=arenaPortableCountHeading][hidden]) :is(#arenaPortableRules,#arenaPortableRotation){margin-top:0!important}
#arenaPortableSetup.is-wide[data-setup-mode=player] #arenaPortableRotation{grid-area:4/1/auto/span 2;padding:4px 6px}
#arenaPortableSetup.is-wide #arenaPortablePlay{grid-area:5/1/auto/span 2}
#arenaPortableSetup.is-wide .arena-portable-actions{grid-area:5/3;position:static;align-self:end}
#arenaPortableSetup.is-wide[data-setup-mode=director] .arena-portable-card{grid-template-rows:repeat(6,auto) 1fr}
#arenaPortableSetup.is-wide[data-setup-mode=director] #arenaPortablePresets{grid-area:4/1/auto/span 2}
#arenaPortableSetup.is-wide[data-setup-mode=director] #arenaPortableRules{grid-area:5/1/auto/span 2;align-self:start}
#arenaPortableSetup.is-wide[data-setup-mode=director] #arenaPortableRotation{grid-row-end:span 3}
#arenaPortableSetup.is-wide[data-setup-mode=director] #arenaPortablePlay{grid-row:6}
#arenaPortableSetup.is-wide[data-setup-mode=director] .arena-portable-actions{grid-row:6}
#arenaPortableSetup.is-wide #arenaPortableStatus{grid-column:1/-1}
/* Phones on their side are short: the fighter's card and the titles give way so nothing has to shrink. */
#arenaPortableSetup.is-wide.is-short .arena-portable-card{row-gap:6px;padding:8px 12px!important}
#arenaPortableSetup.is-wide.is-short #arenaPortableStart{font-size:18px!important}
#arenaPortableSetup.is-wide.is-short #arenaPortableClose{top:8px;right:12px}
#arenaPortableSetup [data-stages]{display:block!important}
#arenaPortableSetup [data-stages]>span{display:block;margin-bottom:3px}
#arenaPortableSetup.is-wide.is-short [data-stages]>span{display:none}
#arenaPortableSetup.is-wide{--face:168px}#arenaPortableSetup.is-wide.is-short{--face:112px}
#arenaPortableSetup.is-wide #arenaPortableFighter{min-height:0;height:var(--face);grid-template-columns:var(--face) minmax(0,1fr);gap:6px}#arenaPortableSetup.is-wide #arenaPortableFighter canvas{width:var(--face);height:calc(var(--face) - 4px)}
html.arena-mobile-edit-controls :is(#lobbyOverlay16,#lobbyOverlay9,#arenaMobilePause){visibility:hidden!important}
#arenaMobileEditBar{position:fixed;z-index:1300;left:50%;top:calc(64px + env(safe-area-inset-top));transform:translateX(-50%);box-sizing:border-box;width:min(340px,calc(100vw - 24px));display:grid;grid-template-columns:1fr auto;gap:8px 10px;align-items:center;padding:10px 12px;border:2px solid #e8b04a;background:#1d1a27f0;color:#efe6d2;font:400 19px/1.1 "Jersey 15",system-ui,sans-serif}
#arenaMobileEditBar[hidden]{display:none}#arenaMobileEditBar p{grid-column:1/-1;margin:0;text-align:center;color:#ffd98a}
#arenaMobileEditBar label{display:flex;align-items:center;gap:8px;min-width:0}#arenaMobileEditBar input{flex:1;min-width:0;min-height:32px;accent-color:#e8b04a}
#arenaMobileEditBar button{min-height:38px;padding:2px 10px;border:2px solid #0d0b12;background:#3a3450;color:#efe6d2;font:inherit;cursor:pointer}
#arenaPortablePresets{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}
#arenaPortablePresets button{min-width:0;min-height:42px;padding:2px 1px;border:2px solid var(--g-ink);background:linear-gradient(180deg,#3a3450,#1d1a27);color:#efe6d2;font:400 17px/1 "Jersey 15",system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
#arenaPortablePresets button[aria-pressed=true]{background:var(--g-gold)!important;color:#1a1206!important}
#arenaPortablePresets button:focus-visible{outline:3px solid #fff4d6;outline-offset:1px}
#arenaPortablePlay .arena-rule-sides [aria-pressed=true]{background:var(--g-gold)!important;color:#1a1206!important}
@media (max-width:374px){html #arenaPortableSetup #arenaPortableStart{font-size:18px!important;white-space:nowrap;padding-inline:2px!important}}
#arenaPortableSetup [data-stages] button{padding-left:2px!important;padding-right:2px!important}
#arenaPortableSetup.is-wide.is-short h2{font-size:30px!important}`;
// Natural size first, then one scale for the whole card. Upright windows keep their layout and only
// grow when there is plenty of room (a monitor on its side); phones held upright are left alone.
function arenaPortableFitSetup(){
    const host=document.getElementById('arenaPortableSetup'),card=host?.querySelector('.arena-portable-card');
    if(!card||host.hidden)return;
    const game=document.documentElement.classList.contains('arena-mobile-game');
    const wide=game&&innerWidth>=innerHeight*1.2,style=getComputedStyle(host);
    host.classList.toggle('is-wide',wide);host.classList.toggle('is-short',wide&&innerHeight<460);
    host.classList.remove('is-fitted');card.style.zoom='';
    if(!game)return;
    const roomW=innerWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),roomH=innerHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)-8;
    if(wide)host.style.setProperty('--setup-w',Math.round(Math.max(620,Math.min(760,roomW)))+'px');
    const fit=Math.min(roomW/card.offsetWidth,roomH/Math.max(card.offsetHeight,card.scrollHeight,wide?0:900));
    // An upright card counts as its tallest version, so changing the mode does not make it jump in size.
    // Big screens take 70 % of the extra room, so the card grows without filling the whole monitor.
    let scale=fit>1?1+(fit-1)*.7:wide?Math.max(.6,fit):1;
    if(!wide&&scale<1.15)scale=1;
    scale=Math.min(4,Math.floor(scale*100)/100);
    if(scale!==1){card.style.zoom=scale;host.classList.add('is-fitted');}
    // Widths round differently at each scale, so the short labels are fitted once the card has its own.
    arenaRulesFitText(card.querySelectorAll('#arenaPortablePresets button,#arenaPortablePlay :is(.arena-rule-sides button,.arena-rule-tiles :is(b,small))'));
}
function arenaPortableReady() {
    const host=document.createElement('section');host.id='arenaPortableSetup';host.hidden=true;
    host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-labelledby','arenaPortableTitle');host.setAttribute('aria-describedby','arenaPortableDescription');host.setAttribute('data-no-translate','');
    host.innerHTML=`<div class="arena-portable-card"><button type="button" id="arenaPortableClose" aria-label="Cerrar prueba rápida">×</button><div class="arena-portable-kicker">ARENA LIVE · MODO ESPECTADOR</div><h2 id="arenaPortableTitle">Nueva partida</h2><p id="arenaPortableDescription">Elige tu luchador, cuántos peleadores y pulsa jugar.</p><form id="arenaPortableForm" autocomplete="off"><fieldset id="arenaPortableModeOptions"><legend>¿Cómo quieres jugar?</legend><label class="arena-mobile-mode-choice"><input type="radio" name="arenaPortableMode" value="player" checked><span><b>🎮 Modo jugador</b><small>Tú peleas en la arena.</small></span></label><label class="arena-mobile-mode-choice"><input type="radio" name="arenaPortableMode" value="director"><span><b>🎛 Modo espectador</b><small>Diriges la partida y simulas el chat.</small></span></label></fieldset><section class="arena-portable-step" aria-labelledby="arenaPortableClassHeading"><h3 id="arenaPortableClassHeading">Tu luchador</h3><button type="button" id="arenaPortableFighter"><canvas aria-hidden="true"></canvas><span><strong></strong><small></small><i>Cambiar luchador</i></span></button><label class="arena-portable-native">Tu clase<select id="arenaPortableClass">${Object.keys(CLASS_COMMANDS).map(key=>`<option value="${key}">${escapeHTML(localizedClassName(key))}</option>`).join('')}</select></label></section><section class="arena-portable-step" aria-labelledby="arenaPortableCountHeading"><h3 id="arenaPortableCountHeading">Luchadores</h3><div class="arena-portable-chips" role="radiogroup" aria-labelledby="arenaPortableCountHeading">${ARENA_PORTABLE_COUNTS.map(n=>`<button type="button" data-portable-count="${n}" role="radio" aria-checked="false"${n>12?' class="is-crowd"':''}><b>${n}</b><small>${n===2?'Duelo':n<=8?'Smash':'Arena'}</small></button>`).join('')}</div><label class="arena-portable-native">Peleadores<select id="arenaPortableCount">${ARENA_PORTABLE_COUNTS.map(n=>`<option value="${n}">${n} · ${n===2?'Duelo':n<=8?'Smash':'Arena'}</option>`).join('')}</select></label></section><section id="arenaPortablePresets" class="arena-portable-step" role="group">${Object.keys(ARENA_PRESETS).map(id=>`<button type="button" data-game-preset="${id}"></button>`).join('')}</section><section id="arenaPortableRules" class="arena-portable-step arena-portable-rules" aria-label="Reglas">${arenaGameRulesHTML(false,text=>text,true)}</section><section id="arenaPortableRotation" class="arena-portable-step arena-portable-rules" hidden><div class="arena-game-row" data-stages><span></span><div class="arena-game-seg">${ARENA_FIXED_STAGES.map(stage=>`<button type="button" data-stage="${stage}"></button>`).join('')}</div></div><div class="arena-game-row"><span></span><div class="arena-game-seg"><button type="button" data-rotation="full"></button><button type="button" data-rotation="calm"></button><button type="button" data-rotation="off"></button></div></div><div class="arena-game-row" data-rotation-minutes><span></span><div class="arena-game-seg">${ARENA_CALM.minutes.map(n=>`<button type="button" data-minutes="${n}"></button>`).join('')}</div></div><p class="arena-game-note"></p></section><section id="arenaPortablePlay" class="arena-portable-step"></section><div class="arena-portable-legacy"><fieldset id="arenaPortableTouchOptions"><legend>Controles del jugador</legend><label class="arena-mobile-mode-choice"><input type="radio" name="arenaPortableTouch" value="touch"><span><b>👆 Controles táctiles</b><small>Gestos sobre la arena.</small></span></label><label class="arena-mobile-mode-choice"><input type="radio" name="arenaPortableTouch" value="joystick" checked><span><b>🕹 Joystick y botones</b><small>Joystick y cuatro botones.</small></span></label></fieldset><details class="arena-portable-more"><summary>⚙ Gráficos y rendimiento</summary><div class="arena-portable-grid"><label>Resolución de dibujo<select id="arenaPortableResolution"><option value="540">540p · Ahorro</option><option value="720">720p · Normal</option><option value="1080">1080p · Detalle</option></select></label><label>Fluidez de dibujo<select id="arenaPortableFps"><option value="30">30 FPS · Ahorro</option><option value="60">60 FPS · Fluidez</option></select></label></div></details></div><output id="arenaPortableStatus" role="status"></output><div class="arena-portable-actions"><button type="button" id="arenaPortableOptions">⚙ Opciones</button><button type="submit" id="arenaPortableStart">▶ Iniciar partida</button></div></form><aside id="arenaPortableNotice" aria-label="Sobre Arena Live"><strong>ⓘ ¿Qué es Arena Live?</strong><p>Un juego para streaming: quienes te ven se unen escribiendo en el chat, eligen clase y lanzan poderes con comandos. Aquí juegas sin conexión y el chat se simula.</p><label class="arena-portable-check"><input type="checkbox" id="arenaPortableDontShow"> No mostrar de nuevo</label></aside></div>`;
    document.body.appendChild(host);
    // v1.03: the count is the same one Opciones › Pelea shows, so both always agree.
    host.querySelectorAll('[data-portable-count]').forEach(chip=>chip.addEventListener('click',()=>{
        const select=document.getElementById('arenaPortableCount');
        select.value=chip.dataset.portableCount;arenaGameSetCount(chip.dataset.portableCount);select.dispatchEvent(new Event('change',{bubbles:true}));
    }));
    host.querySelectorAll('[data-game-preset]').forEach(b=>b.onclick=()=>arenaPortablePickPreset(b.dataset.gamePreset));
    arenaGameBindRules(document.getElementById('arenaPortableRules'));
    host.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>setArenaFixedStage(b.dataset.stage));
    host.querySelectorAll('[data-rotation]').forEach(b=>b.onclick=()=>setArenaShowType(b.dataset.rotation));
    host.querySelectorAll('[data-minutes]').forEach(b=>b.onclick=()=>{setArenaEngageOption('calmMinutes',b.dataset.minutes);refreshArenaShowSettings();});
    // v1.03: one place for settings. Controls and graphics live in Opciones; this button opens that same sheet.
    document.getElementById('arenaPortableOptions').onclick=()=>arenaGameShowOptions(true);
    if(!document.getElementById('arenaSetupStyle')){const style=document.createElement('style');style.id='arenaSetupStyle';style.textContent=ARENA_SETUP_CSS;document.head.appendChild(style);}
    // Turning the phone, resizing the window or a content change (mode, language, fonts) fits it again.
    addEventListener('resize',arenaPortableFitSetup);
    new ResizeObserver(()=>requestAnimationFrame(arenaPortableFitSetup)).observe(document.getElementById('arenaPortableForm'));
    document.getElementById('arenaPortableClass').addEventListener('change',arenaPortableSyncPickers);
    document.getElementById('arenaPortableCount').addEventListener('change',arenaPortableSyncPickers);
    document.getElementById('arenaPortableClose').onclick=arenaPortableClose;
    document.getElementById('arenaPortableDontShow').onchange=event=>{
        try{localStorage.setItem(ARENA_PORTABLE_NOTICE_KEY,event.target.checked?'1':'0');}catch(_){}
    };
    // The initial setup is a draft: choosing a radio does not change an active match
    // until the user explicitly presses "Iniciar partida".
    document.querySelectorAll('input[name="arenaPortableMode"]').forEach(input=>input.addEventListener('change',event=>{
        if(event.target.checked){
            arenaPortableRuleFor(event.target.value);arenaPortableSetupFor(event.target.value);
            arenaPortableSyncPickers();
        }
    }));
    document.getElementById('arenaPortableResolution').onchange=event=>arenaPortableResolution(event.target.value);
    document.getElementById('arenaPortableFps').onchange=event=>setArenaRuntimeOption('renderFps',event.target.value);
    document.getElementById('arenaPortableCount').onchange=()=>{
        const selected=Number(document.getElementById('arenaPortableCount').value),limit=getArenaPlayerLimit();
        document.getElementById('arenaPortableStatus').textContent=selected>limit?`Tus reglas admiten ${limit} peleadores. Cambia ese límite en Ajustes para probar ${selected}.`:'';
    };
    // A direct start handler prevents native form navigation in offline Android/file:// browsers.
    // The submit handler still supports Enter and programmatic form submission.
    const startPortableSession=()=>arenaGameMode()&&document.querySelector('input[name="arenaPortableMode"]:checked')?.value===ARENA_MOBILE_MODES.DIRECTOR?arenaViewerStart():arenaPortableStart({count:document.getElementById('arenaPortableCount').value,classKey:document.getElementById('arenaPortableClass').value,mode:document.querySelector('input[name="arenaPortableMode"]:checked')?.value,touchMode:document.querySelector('input[name="arenaPortableTouch"]:checked')?.value});
    document.getElementById('arenaPortableForm').onsubmit=event=>{event.preventDefault();startPortableSession();};
    document.getElementById('arenaPortableStart').onclick=event=>{event.preventDefault();startPortableSession();arenaMobileConsoleFullscreen();};
    host.addEventListener('keydown',event=>{
        if(event.key==='Escape'){event.preventDefault();arenaGameClosePortableSetup();}
        if(event.key!=='Tab')return;
        const nodes=[...host.querySelectorAll('button,select,input')].filter(n=>!n.disabled),first=nodes[0],last=nodes.at(-1);
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    });
    const quick=document.createElement('button');quick.type='button';quick.id='arenaPortableQuick';quick.textContent='🎮 Nueva partida';quick.onclick=arenaPortableOpen;quick.setAttribute('aria-controls',host.id);
    document.querySelector('[data-operator-panel="mobile"]')?.prepend(quick);
    const launch=document.createElement('button');launch.id='arenaPortableLaunch';launch.type='button';launch.textContent=arenaMobileText('🎮 Prueba rápida para celular');launch.onclick=arenaPortableOpen;document.querySelector('#arenaPanelScenarios .arena-panel-body')?.appendChild(launch);
    document.documentElement.classList.add('arena-mobile-offline');
    const trim=document.createElement('style');trim.textContent='html[data-mobile-mode=director] :is([data-settings-tab=controls],.arena-settings-section[data-settings-category=controls],#arenaSettingsRoomRow,div:has(>.grid>#btnViewDual),#arenaObsCalibrationPanel,#arenaObsPositionSettings,#arenaDownloadReport,#arenaWorkspaceReset){display:none!important}';document.head.appendChild(trim);
    for(const id of ['lobbyOverlay9','lobbyOverlay16']){
        const lobby=document.getElementById(id);
        if(lobby)lobby.setAttribute('aria-label','Preparar combate');
    }
    installArenaPortableFloatingUI();
    arenaMobileInstallBackAndMenuClose();
    const playerShelf=document.createElement('section');playerShelf.id='arenaMobileControlShelf';playerShelf.setAttribute('aria-label','Controles del juego y herramientas');
    document.getElementById('card-9x16')?.appendChild(playerShelf);
    const playerStatus=document.createElement('output');
    playerStatus.id='arenaMobileProtaStatus';playerStatus.hidden=true;
    playerStatus.setAttribute('role','status');playerStatus.setAttribute('aria-live','polite');
    playerShelf.appendChild(playerStatus);
    function arenaMobileRefreshProtaStatus(){
        if(arenaPortableProfile.mode!==ARENA_MOBILE_MODES.PLAYER||arenaPortableSetupOpen||typeof fighters==='undefined'||gameState!=='COMBAT'){
            playerStatus.hidden=true;return;
        }
        const alive=fighters.filter(f=>!f.eliminated);
        const video=document.getElementById(arenaPortableActiveRatio()==='16:9'?'viewport16x9':'viewport9x16');
        const vr=video?.getBoundingClientRect();
        if(vr&&vr.width>20&&vr.height>30){
            const right=Math.max(8,window.innerWidth-vr.right+7);
            const maxTop=Math.max(58,window.innerHeight-42);
            const top=Math.min(maxTop,Math.max(58,vr.bottom-46));
            playerStatus.style.setProperty('--arena-prota-right',Math.round(right)+'px');
            playerStatus.style.setProperty('--arena-prota-top',Math.round(top)+'px');
        }
        const prota=alive.find(f=>f.isStreamer);
        if(!prota){playerStatus.textContent='Anfitrión fuera de combate';playerStatus.hidden=false;}
        else if(alive.length>=24){playerStatus.textContent='🎮 Anfitrión en combate · '+alive.length+' luchadores';playerStatus.hidden=false;}
        else playerStatus.hidden=true;
    }
    setInterval(arenaMobileRefreshProtaStatus,700);
    const gestureGuide=document.createElement('aside');gestureGuide.id='arenaMobileGestureGuide';gestureGuide.setAttribute('aria-label','Cómo controlar al Anfitrión');
    gestureGuide.innerHTML='<strong class="arena-mobile-gesture-title">👆 CONTROLES TÁCTILES</strong><span class="arena-mobile-gesture-side"><strong>IZQUIERDA</strong> Desliza · mover <i>·</i> Toca · defensa</span><span class="arena-mobile-gesture-side"><strong>DERECHA</strong> Toca · saltar <i>·</i> Desliza ↑↓←→ · golpear <i>·</i> Mantén + ↑↓ · especial <i>·</i> Desliza y mantén · remate</span>';
    document.getElementById('viewport9x16')?.appendChild(gestureGuide);
    const unavailable=document.getElementById('arenaTikTokChatStatus');if(unavailable)unavailable.textContent=arenaMobileText('Sin conexión LIVE');
    showArenaChat();
    // Offline labels only: keep the platform identity keys and all LIVE integrations unchanged.
    for(const platform of Object.values(PLATFORMS))platform.name='Simulación';
    const versionLabel=document.getElementById('arenaVersionInfo');
    if(versionLabel)versionLabel.textContent='Arena Live v'+ARENA_PORTABLE_BUILD.version+' · Móvil sin conexión';
    const shortcutLabel=document.querySelector('#settingsPauseModal>div>div:last-child>span:last-child');
    if(shortcutLabel&&shortcutLabel.textContent.trim()==='Esc / P')shortcutLabel.textContent='Offline';
    function dockForView(){
        const fullscreen=arenaFullscreenElement()?.id || (arenaPortableTheater ? (monitorFocus==='16:9'?'card-16x9':'card-9x16') : null);
        const horizontal=fullscreen==='card-16x9'||(fullscreen!=='card-9x16'&&monitorFocus==='16:9');
        const view=document.getElementById(horizontal?'viewport16x9':'viewport9x16');
        if(!view)return;
        const card=view.closest('#card-9x16,#card-16x9');
        const toolbar=document.getElementById('arenaMobileFloating');
        const menu=document.getElementById('arenaOperatorPopover');
        const guide=document.getElementById('arenaMobileGestureGuide');
        const header=document.getElementById('arenaTopBarInner');
        const fullscreenBar=document.getElementById('arenaMobileFullscreenBar');
        const brand=document.querySelector('.arena-brand-block');
        if(fullscreen&&card&&fullscreenBar){
            fullscreenBar.hidden=false;
            if(fullscreenBar.parentElement!==card)card.appendChild(fullscreenBar);
            if(brand)fullscreenBar.prepend(brand);
            if(toolbar)fullscreenBar.appendChild(toolbar);
        }else{
            if(brand&&header)header.prepend(brand);
            if(toolbar&&header)header.appendChild(toolbar);
            if(fullscreenBar){fullscreenBar.hidden=true;if(fullscreenBar.parentElement!==document.body)document.body.appendChild(fullscreenBar);}
        }
        if(menu)(fullscreen?card:document.body)?.appendChild(menu);
        const quickPanel=document.getElementById('arenaMobileQuickPanel');
        if(quickPanel)(fullscreen?card:document.body)?.appendChild(quickPanel);
        if(guide&&guide.parentElement!==view)view.appendChild(guide);
        const shelfHost=fullscreen?card:document.body;
        if(playerShelf&&shelfHost&&playerShelf.parentElement!==shelfHost)shelfHost.appendChild(playerShelf);
        // The compact tests panel is independent of the skill shelf. Mount it
        // on body in normal mode and inside the fullscreen card when necessary.
        for(const id of ['arenaMobileActionLayer','touchControlDock']){const node=document.getElementById(id);if(node)playerShelf?.appendChild(node);}
        if(typeof arenaMobileKeepStreamerSkillsVisible==='function')arenaMobileKeepStreamerSkillsVisible();
        if(typeof arenaMobileMountTestDrawer==='function')arenaMobileMountTestDrawer();
        if(typeof arenaMobileApplyLayout==='function')requestAnimationFrame(arenaMobileApplyLayout);
        const setup=document.getElementById('arenaPortableSetup');
        if(setup)(fullscreen?card:document.body).appendChild(setup);
        // v0.69: in fullscreen only the card is drawn, so the pause, options and result screens go inside it too.
        for(const id of [...ARENA_GAME_SHEETS,'arenaGameSpectating','arenaPlayTraining']){const node=document.getElementById(id),host=fullscreen?card:document.body;if(node&&host&&node.parentElement!==host)host.appendChild(node);}
        refreshArenaPortableFloatingUI();
        requestAnimationFrame(arenaPortableFitMobileStage);
    }
    // Direct touch and floating UI follow the active portrait/landscape view.
    arenaPortableDockForView=dockForView;arenaLinkUp({viewChanged:dockForView});
    dockForView();
    document.addEventListener('fullscreenchange',()=>{
        document.dispatchEvent(new Event('arena-touch-disable'));
        // Leaving with the phone's own gesture or Back button also closes the match view.
        if(arenaPortableTheaterNative&&!document.fullscreenElement)void arenaPortableLeaveTheater();
        dockForView();
        requestAnimationFrame(arenaPortableFitMobileStage);
        if(arenaFullscreenElement())document.getElementById('arenaMobileFloating')?.querySelector('#arenaPortableFullscreen')?.focus({preventScroll:true});
    });
    window.matchMedia('(orientation:portrait)').addEventListener('change',()=>{
        document.dispatchEvent(new Event('arena-touch-disable'));
        if(!arenaFullscreenElement()){setMonitorFocus(arenaPreparationDefaultFocus());requestAnimationFrame(fitDualMonitorsSideBySide);}else requestAnimationFrame(arenaPortableFitMobileStage);
    });
    document.addEventListener('visibilitychange',()=>{
        arenaPortableSuspended=document.hidden;previousFrameTime=null;simulationAccumulator=0;arenaLastRenderTime=null;
        if(document.hidden)document.dispatchEvent(new Event('arena-touch-disable'));
    });
    window.addEventListener('resize',()=>requestAnimationFrame(arenaPortableFitMobileStage));
    window.visualViewport?.addEventListener('resize',()=>requestAnimationFrame(arenaPortableFitMobileStage));
    // v0.63: during a fight the page itself never scrolls, so the scoreboard stays under the header.
    window.addEventListener('scroll',()=>{
        const root=document.documentElement;
        if(!root.classList.contains('arena-mobile-offline')||root.dataset.mobilePhase!=='COMBAT')return;
        if(root.classList.contains('arena-mobile-setup-open')||root.classList.contains('arena-mobile-overlay-open')||root.classList.contains('arena-mobile-edit-controls'))return;
        if(window.scrollY)window.scrollTo(0,0);
    },{passive:true});
    if(window.ResizeObserver){const ro=new ResizeObserver(()=>requestAnimationFrame(arenaPortableFitMobileStage));ro.observe(document.getElementById('broadcastStageSection'));}
    setArenaPortableGuideVisible(arenaPortableGuideVisible,false);
    arenaPortableSyncModeControls();
    arenaGameInstall();
    arenaPortableOpen();
    if(arenaGameMode())arenaGameShowTitle(true);
    arenaRoomOpenInvite();
}
window.addEventListener('load',arenaPortableReady,{once:true});
// Browsers may restore old form selections after load, independently of the
// saved profile. Reconcile the visible draft after that restoration, without
// reopening the dialog or changing the match's manual pause.
window.addEventListener('pageshow',()=>{if(arenaPortableSetupOpen)arenaPortableSyncSetupFields();});
window.ArenaPortable=Object.freeze({build:ARENA_PORTABLE_BUILD,open:arenaPortableOpen,close:arenaPortableClose,start:arenaPortableStart,setMode:arenaPortableSetMode,setResolution:arenaPortableResolution,setStreamerTools:arenaPortableSetStreamerTools,setSkin:arenaGameSetSkin,
    getProfile(){return Object.freeze({...arenaPortableProfile,fps:arenaRuntime.renderFps});}});

// Mobile-only presentation strings in eight languages. IDs and chat commands never change.
const ARENA_MOBILE_LANGUAGE_CODES=Object.freeze(["es","en","fr","de","zh","ja","pt","it"]);
const ARENA_MOBILE_TRANSLATIONS=Object.freeze([["Jugar ahora", "Play now", "Jouer", "Jetzt spielen", "立即开玩", "プレイ", "Jogar agora", "Gioca ora"], ["▶ Entrar", "▶ Enter", "▶ Entrer", "▶ Los geht’s", "▶ 进入", "▶ 入る", "▶ Entrar", "▶ Entra"], ["Entrar con {n}", "Join with {n}", "Entrer avec {n}", "Mit {n} rein", "用{n}加入", "{n}で参加", "Entrar com {n}", "Entra con {n}"], ["Volver a entrar", "Join again", "Revenir", "Zurück rein", "重新加入", "もう一度参加", "Voltar a entrar", "Rientra"], ["Apoyar", "Support", "Soutenir", "Helfen", "支援", "応援", "Apoiar", "Aiuta"], ["¡Hola!", "Hi!", "Salut !", "Hallo!", "你好！", "やあ！", "Oi!", "Ciao!"], ["¡Vamos!", "Let’s go!", "Allez !", "Los!", "加油！", "いけー！", "Vamos!", "Dai!"], ["¡Qué golpe!", "What a hit!", "Quel coup !", "Was ein Hit!", "好一击！", "ナイス！", "Que golpe!", "Che colpo!"], ["¡Cuidado!", "Watch out!", "Attention !", "Pass auf!", "小心！", "危ない！", "Cuidado!", "Attento!"], ["Jajaja", "Hahaha", "Mdr", "Hahaha", "哈哈哈", "www", "Kkkk", "Ahahah"], ["¡Otra!", "One more!", "Encore !", "Nochmal!", "再来！", "もう一回！", "Mais uma!", "Ancora!"], ["¡Qué pelea!", "What a fight!", "Quel combat !", "Was ein Kampf!", "好精彩！", "熱い！", "Que luta!", "Che lotta!"], ["Todos contra todos", "Free for all", "Chacun pour soi", "Jeder gegen jeden", "各自为战", "バトルロイヤル", "Todos contra todos", "Tutti contro tutti"],["Por equipos", "Teams", "Par équipes", "Teams", "组队", "チーム戦", "Por equipes", "A squadre"],["Equipos", "Teams", "Équipes", "Teams", "队伍", "チーム", "Equipes", "Squadre"],["4 de 3", "4 × 3", "4 × 3", "4 × 3", "4 × 3", "4 × 3", "4 de 3", "4 da 3"],["Daño entre compañeros", "Friendly fire", "Dégâts alliés", "Teamschaden", "队友伤害", "味方へのダメージ", "Dano entre aliados", "Danni tra compagni"],["Toca un equipo para entrar.", "Tap a team to join it.", "Touche une équipe pour la rejoindre.", "Tippe auf ein Team, um beizutreten.", "点击队伍即可加入。", "チームをタップして参加。", "Toque em uma equipe para entrar.", "Tocca una squadra per entrare."],["Falta alguien en otro equipo.", "Someone must join another team.", "Il manque quelqu'un dans une autre équipe.", "Im anderen Team fehlt noch jemand.", "另一队还缺人。", "別のチームに誰か必要です。", "Falta alguém em outra equipe.", "Manca qualcuno in un'altra squadra."],["Flecha al apuntar","Aiming arrow","Flèche de visée","Zielpfeil","瞄准箭头","照準の矢印","Seta ao mirar","Freccia di mira"],["Apuntar al deslizar", "Aim by sliding", "Viser en glissant", "Zielen durch Wischen", "滑动瞄准", "スライドで照準", "Mirar ao deslizar", "Mira scorrendo"],["Resortera", "Slingshot", "Lance-pierre", "Schleuder", "弹弓", "パチンコ式", "Estilingue", "Fionda"],["Directo", "Direct", "Direct", "Direkt", "直接", "ダイレクト", "Direto", "Diretto"],["Apagado", "Off", "Désactivé", "Aus", "关闭", "オフ", "Desligado", "Spento"],["Aprieta un botón, desliza y suelta: la acción sale al lado contrario.", "Press a button, slide and let go: the action goes the opposite way.", "Appuie sur un bouton, glisse et relâche : l'action part du côté opposé.", "Taste drücken, wischen und loslassen: Die Aktion geht in die Gegenrichtung.", "按住按钮，滑动后松开：动作朝相反方向发出。", "ボタンを押してスライドし、離すと反対方向に技が出ます。", "Aperte um botão, deslize e solte: a ação sai para o lado contrário.", "Premi un pulsante, scorri e rilascia: l'azione va dalla parte opposta."],["Aprieta un botón, desliza y suelta: la acción sale hacia tu dedo.", "Press a button, slide and let go: the action goes toward your finger.", "Appuie sur un bouton, glisse et relâche : l'action part vers ton doigt.", "Taste drücken, wischen und loslassen: Die Aktion geht zu deinem Finger.", "按住按钮，滑动后松开：动作朝手指方向发出。", "ボタンを押してスライドし、離すと指の方向に技が出ます。", "Aperte um botão, deslize e solte: a ação sai na direção do seu dedo.", "Premi un pulsante, scorri e rilascia: l'azione va verso il tuo dito."],["La acción sale al tocar y apunta con el joystick.", "The action comes out on touch and aims with the stick.", "L'action part au toucher et vise avec le stick.", "Die Aktion kommt beim Tippen und zielt mit dem Stick.", "触摸即发出动作，用摇杆瞄准。", "触れるとすぐに技が出て、スティックで狙います。", "A ação sai ao tocar e mira com o analógico.", "L'azione parte al tocco e mira con la levetta."],["Apuntar con el botón", "Aim with the button", "Viser avec le bouton", "Mit der Taste zielen", "用按钮瞄准", "ボタンで狙う", "Mirar com o botão", "Mirare con il pulsante"],["Aprieta, desliza y suelta", "Press, slide and let go", "Appuie, glisse et relâche", "Drücken, wischen, loslassen", "按住、滑动、松开", "押してスライドして離す", "Aperte, deslize e solte", "Premi, scorri e rilascia"],["Solo con joystick", "Joystick only", "Joystick uniquement", "Nur mit Joystick", "仅限摇杆", "ジョイスティックのみ", "Só com joystick", "Solo con joystick"],["Golpe, Especial y Dash salen hacia donde deslizas, y una flecha pequeña en el botón lo muestra. Regresa el dedo al centro para cancelar. Se cambia en Opciones, Avanzados.", "Hit, Special and Dash go where you slide, and a small arrow on the button shows it. Bring your finger back to the middle to cancel. Change it in Options, Advanced.", "Coup, Spécial et Dash partent dans le sens de ton glissement, et une petite flèche sur le bouton le montre. Ramène le doigt au centre pour annuler. Réglable dans Options, Avancés.", "Schlag, Spezial und Dash gehen in die Wischrichtung, ein kleiner Pfeil an der Taste zeigt sie an. Finger zurück zur Mitte bricht ab. Änderbar unter Optionen, Erweitert.", "攻击、必杀和冲刺会朝滑动的方向发出，按钮上的小箭头会显示方向。手指回到中间即可取消。可在“选项 › 高级”中更改。", "攻撃、必殺技、ダッシュはスライドした方向に出ます。ボタンの小さな矢印が方向を示します。指を中央に戻すとキャンセル。オプションの詳細設定で変更できます。", "Golpe, Especial e Dash saem para onde você desliza, e uma setinha no botão mostra a direção. Volte o dedo ao centro para cancelar. Mude em Opções, Avançados.", "Colpo, Speciale e Dash vanno dove scorri, e una piccola freccia sul pulsante lo mostra. Riporta il dito al centro per annullare. Si cambia in Opzioni, Avanzate."],["Golpe final","Final blow","Coup final","Finaler Schlag","最后一击","フィニッシュ","Golpe final","Colpo finale"],["Volando","Sent flying","Éjecté","Weggeschleudert","击飞","吹っ飛ばし","Voando","In volo"],["Noqueado","Knocked out","K.-O.","K.o.","击倒","ダウン","Nocauteado","K.O."],["Agarre","Grab","Saisie","Griff","抓投","つかみ","Agarrão","Presa"],["Mantén 🛡 y toca ⚔","Hold 🛡 and tap ⚔","Maintiens 🛡 et touche ⚔","Halte 🛡 und tippe ⚔","按住 🛡 再点 ⚔","🛡 を押したまま ⚔ をタップ","Segure 🛡 e toque ⚔","Tieni 🛡 e tocca ⚔"],["Toca a la izquierda y desliza a un lado","Tap left, then swipe sideways on the right","Touche à gauche, puis glisse à droite de l’écran","Links tippen, dann rechts seitlich wischen","点左侧，再在右侧横滑","左をタップして右側で横にスワイプ","Toque à esquerda e deslize para o lado à direita","Tocca a sinistra, poi scorri di lato a destra"],["Mantén J y pulsa K","Hold J and press K","Maintiens J et appuie sur K","J halten und K drücken","按住 J 再按 K","J を押したまま K","Segure J e aperte K","Tieni J e premi K"],["Mantén la contraria y pulsa hacia el rival","Hold the key away from the rival and press toward them","Maintiens la touche opposée et appuie vers le rival","Taste weg vom Gegner halten und zu ihm drücken","按住远离对手的键，再按朝向对手的键","相手と逆のキーを押したまま相手側のキー","Segure a tecla oposta e aperte na direção do rival","Tieni il tasto opposto e premi verso il rivale"],["Atraviesa la defensa, sujeta al rival y lo lanza hacia donde apuntes. Si fallas, quedas quieto un momento.","Goes through a guard, holds the rival and throws them where you aim. If you miss, you stand still for a moment.","Traverse la garde, tient le rival et le lance où tu vises. Si tu rates, tu restes immobile un instant.","Durchbricht die Deckung, hält den Gegner und wirft ihn, wohin du zielst. Bei einem Fehlgriff stehst du kurz still.","穿过防御，抓住对手并朝你瞄准的方向扔出。落空时会短暂停顿。","ガードを破って相手をつかみ、狙った方向へ投げる。外すと少し動けない。","Atravessa a defesa, segura o rival e o lança para onde você mirar. Se errar, você fica parado um instante.","Attraversa la guardia, tiene il rivale e lo lancia dove miri. Se sbagli, resti fermo un attimo."],["Globos de texto","Speech bubbles","Bulles de texte","Sprechblasen","对话气泡","吹き出し","Balões de fala","Fumetti"],["🎮 Mando listo: A/✕ salta · X/□ golpe · B/○ defensa · Y/△ especial · Start pausa","🎮 Controller ready: A/✕ jump · X/□ hit · B/○ defend · Y/△ special · Start pause","🎮 Manette prête : A/✕ saut · X/□ coup · B/○ défense · Y/△ spécial · Start pause","🎮 Controller bereit: A/✕ Sprung · X/□ Schlag · B/○ Abwehr · Y/△ Spezial · Start Pause","🎮 手柄已就绪：A/✕ 跳跃 · X/□ 攻击 · B/○ 防御 · Y/△ 必杀 · Start 暂停","🎮 コントローラー準備OK：A/✕ ジャンプ · X/□ 攻撃 · B/○ 防御 · Y/△ 必殺技 · Start ポーズ","🎮 Controle pronto: A/✕ pula · X/□ golpe · B/○ defesa · Y/△ especial · Start pausa","🎮 Controller pronto: A/✕ salto · X/□ colpo · B/○ difesa · Y/△ speciale · Start pausa"],["En el aire el botón pasa a ⇈ Doble: un segundo salto.","In the air the button becomes ⇈ Double: a second jump.","En l'air, le bouton devient ⇈ Double : un second saut.","In der Luft wird die Taste zu ⇈ Doppel: ein zweiter Sprung.","在空中按钮变为 ⇈ 二段：再跳一次。","空中ではボタンが⇈ 二段になり、もう一度ジャンプできる。","No ar o botão vira ⇈ Duplo: um segundo pulo.","In aria il pulsante diventa ⇈ Doppio: un secondo salto."],["Apunta arriba, abajo o en diagonal. Una flecha en ⚔ muestra hacia dónde sale.","Aim up, down or diagonally. An arrow on ⚔ shows where it goes.","Vise en haut, en bas ou en diagonale. Une flèche sur ⚔ montre où part le coup.","Ziele nach oben, unten oder diagonal. Ein Pfeil auf ⚔ zeigt die Richtung.","向上、向下或斜向瞄准。⚔ 上的箭头显示出招方向。","上・下・斜めに狙える。⚔の矢印が攻撃の向きを示す。","Mire para cima, para baixo ou na diagonal. Uma seta no ⚔ mostra para onde sai.","Mira in alto, in basso o in diagonale. Una freccia su ⚔ mostra dove parte."],["Tres golpes rápidos, una estocada, un gancho que los sube, dos en el aire y el 💥 Remate, que sale hacia donde apuntes. Cada golpe aturde más que el anterior.","Three quick hits, a lunge, an uppercut that lifts you both, two in the air and the 💥 Finisher, which goes where you aim. Each hit stuns longer than the last.","Trois coups rapides, une estocade, un uppercut qui vous élève, deux coups en l'air et le 💥 Coup final, qui part où tu vises. Chaque coup étourdit plus que le précédent.","Drei schnelle Treffer, ein Ausfall, ein Aufwärtshaken nach oben, zwei in der Luft und der 💥 Finisher in deine Zielrichtung. Jeder Treffer betäubt länger als der vorige.","三次快攻、一次突刺、一记把双方带上空中的上勾拳、空中两击，最后 💥 终结 朝你瞄准的方向打出。每一击的眩晕都比上一击更长。","素早い3発、踏み込み、2人とも浮く昇り技、空中で2発、最後の💥 決め技は狙った方向へ。1発ごとにひるみが長くなる。","Três golpes rápidos, uma estocada, um gancho que sobe os dois, dois no ar e o 💥 Final, que sai para onde você apontar. Cada golpe atordoa mais que o anterior.","Tre colpi rapidi, un affondo, un montante che vi solleva, due in aria e il 💥 Finale, che va dove miri. Ogni colpo stordisce più del precedente."],["Bloqueo justo","Just block","Blocage parfait","Perfekter Block","精准防御","ジャストガード","Bloqueio exato","Parata perfetta"],["Dentro de una cadena: aprieta Defensa justo antes del siguiente golpe y la cortas. Los primeros golpes son más fáciles; si te equivocas, espera medio segundo.","Inside a chain: press Defend right before the next hit and you cut it. The first hits are easier; if you miss, wait half a second.","Pendant un enchaînement : appuie sur Défense juste avant le coup suivant et tu le coupes. Les premiers coups sont plus faciles ; si tu rates, attends une demi-seconde.","In einer Trefferkette: Drück Abwehr kurz vor dem nächsten Treffer und du brichst sie ab. Die ersten Treffer sind leichter; daneben heißt eine halbe Sekunde warten.","被连击时：在下一击到来前一刻按防御即可打断。前几击更容易；按错需等半秒。","連続攻撃を受けている時、次の一発の直前に防御で断ち切れる。最初のほうが簡単。失敗すると0.5秒待つ。","Dentro de uma sequência: aperte Defesa logo antes do próximo golpe e você a corta. Os primeiros golpes são mais fáceis; se errar, espere meio segundo.","Dentro una catena: premi Difesa subito prima del colpo successivo e la interrompi. I primi colpi sono più facili; se sbagli, aspetta mezzo secondo."],["Mantén ⚔ (💥 Cargando) y suelta","Hold ⚔ (💥 Charging) and release","Maintiens ⚔ (💥 Charge) puis relâche","⚔ halten (💥 Lädt) und loslassen","按住 ⚔（💥 蓄力）后松开","⚔を長押し（💥 チャージ）して離す","Segure ⚔ (💥 Carregando) e solte","Tieni ⚔ (💥 Carica) e rilascia"],["Mantén 🛡 Defensa","Hold 🛡 Defend","Maintiens 🛡 Défense","🛡 Abwehr halten","按住 🛡 防御","🛡 防御を長押し","Segure 🛡 Defesa","Tieni 🛡 Difesa"],["Joystick a un lado + 💨 Dash","Joystick to one side + 💨 Dash","Joystick sur le côté + 💨 Dash","Joystick zur Seite + 💨 Dash","摇杆推向一侧 + 💨 冲刺","スティックを横に + 💨 ダッシュ","Joystick para o lado + 💨 Dash","Joystick di lato + 💨 Dash"],["Un paso rápido sin recibir daño.","A quick step where you take no damage.","Un pas rapide sans subir de dégâts.","Ein schneller Schritt ohne Schaden.","快速一步，期间不受伤害。","ダメージを受けない素早いステップ。","Um passo rápido sem levar dano.","Un passo rapido senza subire danni."],["En el aire: 🌀 Esquiva","In the air: 🌀 Dodge","En l'air : 🌀 Esquive","In der Luft: 🌀 Ausweichen","空中：🌀 闪避","空中で🌀 回避","No ar: 🌀 Esquiva","In aria: 🌀 Schivata"],["En el aire, toca a la izquierda y desliza","In the air, tap on the left, then swipe","En l'air, touche à gauche puis glisse","In der Luft links tippen, dann wischen","空中点击左侧再滑动","空中で左側をタップしてスワイプ","No ar, toque à esquerda e deslize","In aria, tocca a sinistra e scorri"],["J + A/D en el aire","J + A/D in the air","J + A/D en l'air","J + A/D in der Luft","空中 J + A/D","空中でJ + A/D","J + A/D no ar","J + A/D in aria"],["Un instante sin recibir daño, una vez por salto.","A moment where you take no damage, once per jump.","Un instant sans subir de dégâts, une fois par saut.","Ein Moment ohne Schaden, einmal pro Sprung.","短暂无敌，每次跳跃一次。","一瞬ダメージを受けない。ジャンプごとに1回。","Um instante sem levar dano, uma vez por pulo.","Un istante senza subire danni, una volta per salto."],["🛡 Defensa justo antes del golpe","🛡 Defend right before the hit","🛡 Défense juste avant le coup","🛡 Abwehr kurz vor dem Treffer","在被击中前一刻 🛡 防御","攻撃の直前に🛡 防御","🛡 Defesa logo antes do golpe","🛡 Difesa subito prima del colpo"],["Toca Especial","Tap Special","Touche Spécial","Spezial tippen","点击 必杀","必殺技をタップ","Toque Especial","Tocca Speciale"],["Especial con energía llena","Special with full energy","Spécial avec l'énergie pleine","Spezial mit voller Energie","能量满时按 必杀","エネルギー満タンで必殺技","Especial com energia cheia","Speciale con energia piena"],["Joystick + 💨 Dash","Joystick + 💨 Dash","Joystick + 💨 Dash","Joystick + 💨 Dash","摇杆 + 💨 冲刺","スティック + 💨 ダッシュ","Joystick + 💨 Dash","Joystick + 💨 Dash"],["Contraria + A/D en el aire","Away key + A/D in the air","Opposée + A/D en l'air","Weg-Taste + A/D in der Luft","空中 反方向键 + A/D","空中で反対キー + A/D","Oposta + A/D no ar","Opposto + A/D in aria"],["Dash","Dash","Dash","Dash","冲刺","ダッシュ","Dash","Dash"],["Doble","Double","Double","Doppel","二段","二段","Duplo","Doppio"],["Remate","Finisher","Coup final","Finisher","终结","決め技","Final","Finale"],["Cargando","Charging","Charge","Lädt","蓄力","チャージ","Carregando","Carica"],["Vibrar al tocar","Vibrate on touch","Vibrer au toucher","Beim Tippen vibrieren","触摸时振动","タッチで振動","Vibrar ao tocar","Vibra al tocco"],["Sí","Yes","Oui","Ja","是","はい","Sim","Sì"],["No","No","Non","Nein","否","いいえ","Não","No"],["Este navegador no deja vibrar a las páginas web (en iPhone no se puede).","This browser does not let web pages vibrate (not possible on iPhone).","Ce navigateur ne laisse pas les pages web vibrer (impossible sur iPhone).","Dieser Browser lässt Webseiten nicht vibrieren (auf dem iPhone nicht möglich).","此浏览器不允许网页振动（iPhone 上无法使用）。","このブラウザはウェブページの振動を許可していません（iPhoneでは不可）。","Este navegador não deixa páginas web vibrarem (no iPhone não é possível).","Questo browser non lascia vibrare le pagine web (su iPhone non si può)."],["Salto","Jump","Saut","Sprung","跳跃","ジャンプ","Pulo","Salto"],["Toca ↑","Tap ↑","Touche ↑","Tippe ↑","点击 ↑","↑をタップ","Toque ↑","Tocca ↑"],["Toca a la derecha","Tap the right side","Touche à droite","Tippe rechts","点击右侧","右側をタップ","Toque à direita","Tocca a destra"],["I o Espacio","I or Space","I ou Espace","I oder Leertaste","I 或空格","Iかスペース","I ou Espaço","I o Spazio"],["Dos toques: doble salto.","Two taps: double jump.","Deux appuis : double saut.","Zweimal: Doppelsprung.","按两次：二段跳。","2回押すと二段ジャンプ。","Dois toques: pulo duplo.","Due tocchi: doppio salto."],["▶ JUGAR AHORA","▶ PLAY NOW","▶ JOUER","▶ JETZT SPIELEN","▶ 立即开玩","▶ プレイ","▶ JOGAR AGORA","▶ GIOCA ORA"],["Hacer stream en la PC","Stream on PC","Streamer sur PC","Auf dem PC streamen","在电脑上直播","PCで配信","Fazer live no PC","Streaming su PC"],["Controles táctiles","Touch controls","Commandes tactiles","Touch-Steuerung","触控操作","タッチ操作","Controles de toque","Controlli touch"],["Joystick y botones","Joystick and buttons","Joystick et boutons","Joystick und Tasten","摇杆与按钮","スティックとボタン","Joystick e botões","Joystick e pulsanti"],["Gráficos y rendimiento","Graphics and performance","Graphismes et performances","Grafik und Leistung","图形与性能","グラフィックと性能","Gráficos e desempenho","Grafica e prestazioni"],["Controles del jugador","Player controls","Commandes du joueur","Spielersteuerung","玩家操作","プレイヤー操作","Controles do jogador","Controlli giocatore"],["ESPECTANDO · ▶ REVANCHA","WATCHING · ▶ REMATCH","SPECTATEUR · ▶ REVANCHE","ZUSCHAUEN · ▶ REVANCHE","观战中 · ▶ 再战","観戦中 · ▶ 再戦","ASSISTINDO · ▶ REVANCHE","SPETTATORE · ▶ RIVINCITA"],["¡GANASTE!","YOU WIN!","VICTOIRE !","GEWONNEN!","你赢了！","勝利！","VOCÊ VENCEU!","HAI VINTO!"],["EMPATE","DRAW","ÉGALITÉ","UNENTSCHIEDEN","平局","引き分け","EMPATE","PAREGGIO"],["PUESTO","PLACE","PLACE","PLATZ","名次","順位","POSIÇÃO","POSTO"],["DAÑO","DAMAGE","DÉGÂTS","SCHADEN","伤害","ダメージ","DANO","DANNI"],["Ganador:","Winner:","Gagnant :","Sieger:","胜者：","勝者：","Vencedor:","Vincitore:"],["Nadie quedó en pie.","Nobody is left standing.","Personne n'est debout.","Niemand steht mehr.","无人幸存。","誰も残らなかった。","Ninguém ficou de pé.","Nessuno è rimasto in piedi."],["Fuiste el último en pie.","You were the last one standing.","Tu es le dernier debout.","Du hast als Letzter gestanden.","你坚持到了最后。","最後まで立っていた。","Você foi o último de pé.","Sei l'ultimo in piedi."],["Escribe en el chat tu clase y tu poder:","Type your class and power in chat:","Écris ta classe et ton pouvoir dans le chat :","Schreib Klasse und Kraft in den Chat:","在聊天中输入职业和技能：","チャットにクラスと技を書こう：","Escreva no chat sua classe e poder:","Scrivi in chat classe e potere:"],["Sin poderes · con regalos","No powers · gifts on","Sans pouvoirs · cadeaux","Ohne Kräfte · mit Geschenken","无技能 · 有礼物","必殺技なし・ギフトあり","Sem poderes · com presentes","Senza poteri · con regali"],["60 FPS · Fluidez","60 FPS · Smooth","60 FPS · Fluide","60 FPS · Flüssig","60 FPS · 流畅","60 FPS · なめらか","60 FPS · Fluidez","60 FPS · Fluidità"],["Elige tu luchador, cuántos peleadores y pulsa jugar.","Pick your fighter, how many fighters, and press play.","Choisis ton combattant, le nombre de combattants, puis joue.","Wähle deinen Kämpfer, die Anzahl der Kämpfer und drück auf Spielen.","选择你的斗士和人数，然后开始游戏。","ファイターと人数を選んでプレイしよう。","Escolha seu lutador, quantos lutadores e toque em jogar.","Scegli il tuo lottatore, quanti lottatori e premi gioca."],["Tu luchador","Your fighter","Ton combattant","Dein Kämpfer","你的斗士","あなたのファイター","Seu lutador","Il tuo lottatore"],["Peleadores en la arena","Fighters in the arena","Combattants dans l'arène","Kämpfer in der Arena","竞技场人数","アリーナの人数","Lutadores na arena","Lottatori nell'arena"],["Onda de energía","Energy wave","Onde d'énergie","Energiewelle","能量波","エネルギー波","Onda de energia","Onda di energia"],["Esfera giratoria","Spinning sphere","Sphère tournoyante","Wirbelkugel","旋转球","回転球","Esfera giratória","Sfera rotante"],["Terremoto","Earthquake","Séisme","Erdbeben","地震","地震","Terremoto","Terremoto"],["Relámpago","Lightning","Éclair","Blitz","闪电","稲妻","Relâmpago","Fulmine"],["Corte de katana","Katana cut","Coupe de katana","Katana-Schnitt","武士刀斩","居合斬り","Corte de katana","Fendente di katana"],["Un tajo de luz que sale de la katana y corta todo a su paso.","A slash of light flies from the katana and cuts everything in its way.","Une lame de lumière jaillit du katana et tranche tout sur son passage.","Ein Lichtschnitt fliegt aus dem Katana und trifft alles auf seinem Weg.","刀光自武士刀飞出，斩断沿途一切。","刀から放たれる光の斬撃が進路の敵をすべて斬る。","Um golpe de luz sai da katana e corta tudo no caminho.","Un fendente di luce parte dalla katana e taglia tutto ciò che incontra."],["Giro de espada","Sword spin","Tourbillon d’épée","Schwertwirbel","旋风斩","回転斬り","Giro de espada","Giro di spada"],["Gira 760° con la espada y golpea a todos los que toca.","Spins 760° with the sword and hits everyone it touches.","Tourne à 760° avec l’épée et frappe tous ceux qu’elle touche.","Dreht sich 760° mit dem Schwert und trifft alle, die es berührt.","持剑旋转760°，击中所有碰到的人。","剣で760°回転し、触れた相手すべてに当てる。","Gira 760° com a espada e acerta todos que tocar.","Ruota di 760° con la spada e colpisce tutti quelli che tocca."],["Enredaderas","Vines","Lianes","Ranken","藤蔓","ツタ","Trepadeiras","Rampicanti"],["Tú peleas en la arena.","You fight in the arena.","Tu combats dans l'arène.","Du kämpfst in der Arena.","你在竞技场中战斗。","アリーナで戦う。","Você luta na arena.","Combatti nell'arena."],["Diriges la partida y simulas el chat.","You run the match and simulate chat.","Tu diriges la partie et simules le chat.","Du leitest das Match und simulierst den Chat.","你主持比赛并模拟聊天。","試合を進行し、チャットを再現する。","Você comanda a partida e simula o chat.","Dirigi la partita e simuli la chat."],["Gestos sobre la arena.","Gestures on the arena.","Gestes sur l'arène.","Gesten auf der Arena.","在竞技场上手势操作。","アリーナ上でジェスチャー。","Gestos sobre a arena.","Gesti sull'arena."],["⚙ Gráficos y rendimiento","⚙ Graphics and performance","⚙ Graphismes et performances","⚙ Grafik und Leistung","⚙ 图形与性能","⚙ グラフィックと性能","⚙ Gráficos e desempenho","⚙ Grafica e prestazioni"],["ⓘ ¿Qué es Arena Live?","ⓘ What is Arena Live?","ⓘ Qu'est-ce qu'Arena Live ?","ⓘ Was ist Arena Live?","ⓘ 什么是 Arena Live？","ⓘ Arena Liveとは？","ⓘ O que é Arena Live?","ⓘ Cos'è Arena Live?"],["Un juego para streaming: quienes te ven se unen escribiendo en el chat, eligen clase y lanzan poderes con comandos. Aquí juegas sin conexión y el chat se simula.","A game for streaming: viewers join by typing in chat, pick a class and launch powers with commands. Here you play offline and the chat is simulated.","Un jeu pour le streaming : les spectateurs rejoignent en écrivant dans le chat, choisissent une classe et lancent des pouvoirs avec des commandes. Ici, tu joues hors ligne et le chat est simulé.","Ein Spiel fürs Streaming: Zuschauer treten per Chat bei, wählen eine Klasse und lösen Kräfte mit Befehlen aus. Hier spielst du offline und der Chat wird simuliert.","一款直播游戏：观众在聊天中输入即可加入、选择职业并用指令释放能力。这里离线游玩，聊天为模拟。","配信向けのゲーム：視聴者はチャットに書き込んで参加し、クラスを選び、コマンドで技を出します。ここではオフラインでプレイし、チャットは再現されます。","Um jogo para streaming: quem assiste entra escrevendo no chat, escolhe a classe e lança poderes com comandos. Aqui você joga offline e o chat é simulado.","Un gioco per lo streaming: chi guarda entra scrivendo in chat, sceglie la classe e lancia poteri con comandi. Qui giochi offline e la chat è simulata."],["Arena","Arena","Arène","Arena","竞技场","アリーナ","Arena","Arena"],["Copiar a Jugador…","Copy to Player…","Copier vers Joueur…","Zu Spieler kopieren…","复制到玩家…","プレイヤーへコピー…","Copiar para Jogador…","Copia su Giocatore…"],["Copiar a Espectador…","Copy to Spectator…","Copier vers Spectateur…","Zu Zuschauer kopieren…","复制到观众…","観戦へコピー…","Copiar para Espectador…","Copia su Spettatore…"],["¿Reemplazar la distribución de Jugador con la de Espectador?","Replace the Player layout with the Spectator layout?","Remplacer la disposition Joueur par Spectateur ?","Spieler-Layout durch Zuschauer-Layout ersetzen?","用观众布局替换玩家布局？","プレイヤー配置を観戦配置で置き換えますか？","Substituir o layout Jogador pelo Espectador?","Sostituire il layout Giocatore con Spettatore?"],["¿Reemplazar la distribución de Espectador con la de Jugador?","Replace the Spectator layout with the Player layout?","Remplacer la disposition Spectateur par Joueur ?","Zuschauer-Layout durch Spieler-Layout ersetzen?","用玩家布局替换观众布局？","観戦配置をプレイヤー配置で置き換えますか？","Substituir o layout Espectador pelo Jogador?","Sostituire il layout Spettatore con Giocatore?"],["Distribución copiada a Jugador.","Layout copied to Player.","Disposition copiée vers Joueur.","Layout zu Spieler kopiert.","已复制到玩家布局。","プレイヤーへコピーしました。","Layout copiado para Jogador.","Layout copiato su Giocatore."],["Distribución copiada a Espectador.","Layout copied to Spectator.","Disposition copiée vers Spectateur.","Layout zu Zuschauer kopiert.","已复制到观众布局。","観戦へコピーしました。","Layout copiado para Espectador.","Layout copiato su Spettatore."],["Cambiar","Switch","Changer","Wechseln","切换","切り替え","Mudar","Cambia"],["Modo PC","PC mode","Mode PC","PC-Modus","电脑模式","PCモード","Modo PC","Modalità PC"],["Modo jugador","Player mode","Mode joueur","Spielermodus","玩家模式","プレイヤーモード","Modo jogador","Modalità giocatore"],["Modo espectador","Spectator mode","Mode spectateur","Zuschauermodus","观众模式","観戦モード","Modo espectador","Modalità spettatore"],["🎮 Modo jugador","🎮 Player mode","🎮 Mode joueur","🎮 Spielermodus","🎮 玩家模式","🎮 プレイヤーモード","🎮 Modo jogador","🎮 Modalità giocatore"],["🎛 Modo espectador","🎛 Spectator mode","🎛 Mode spectateur","🎛 Zuschauermodus","🎛 观众模式","🎛 観戦モード","🎛 Modo espectador","🎛 Modalità spettatore"],["Modo de juego","Game mode","Mode de jeu","Spielmodus","游戏模式","ゲームモード","Modo de jogo","Modalità di gioco"],["ARENA LIVE · OPCIONES","ARENA LIVE · OPTIONS","ARENA LIVE · OPTIONS","ARENA LIVE · OPTIONEN","ARENA LIVE · 选项","ARENA LIVE · オプション","ARENA LIVE · OPÇÕES","ARENA LIVE · OPZIONI"],["❔ Instrucciones","❔ Instructions","❔ Instructions","❔ Anleitung","❔ 说明","❔ 操作説明","❔ Instruções","❔ Istruzioni"],["ⓘ Acerca del juego","ⓘ About the game","ⓘ À propos du jeu","ⓘ Über das Spiel","ⓘ 关于游戏","ⓘ ゲームについて","ⓘ Sobre o jogo","ⓘ Info sul gioco"],["🎮 Partida","🎮 Match","🎮 Partie","🎮 Spiel","🎮 对局","🎮 対戦","🎮 Partida","🎮 Partita"],["Partida","Match","Partie","Spiel","对局","対戦","Partida","Partita"],["Sala · Nueva · Revancha","Lobby · New · Rematch","Lobby · Nouvelle · Revanche","Lobby · Neu · Rückkampf","大厅 · 新对局 · 再战","ロビー · 新規 · 再戦","Sala · Nova · Revanche","Sala · Nuova · Rivincita"],["＋ Nueva partida","＋ New match","＋ Nouvelle partie","＋ Neues Spiel","＋ 新对局","＋ 新しい対戦","＋ Nova partida","＋ Nuova partita"],["🎮 Nueva partida","🎮 New match","🎮 Nouvelle partie","🎮 Neues Spiel","🎮 新对局","🎮 新しい対戦","🎮 Nova partida","🎮 Nuova partita"],["Nueva partida","New match","Nouvelle partie","Neues Spiel","新对局","新しい対戦","Nova partida","Nuova partita"],["🚪 Abrir sala","🚪 Open lobby","🚪 Ouvrir le lobby","🚪 Lobby öffnen","🚪 打开大厅","🚪 ロビーを開く","🚪 Abrir sala","🚪 Apri sala"],["Cambiar a Modo espectador","Switch to spectator mode","Passer au mode spectateur","Zum Zuschauermodus wechseln","切换到观众模式","観戦モードに切り替える","Mudar para modo espectador","Passa alla modalità spettatore"],["Cambiar a Modo jugador","Switch to player mode","Passer au mode joueur","Zum Spielermodus wechseln","切换到玩家模式","プレイヤーモードに切り替える","Mudar para modo jogador","Passa alla modalità giocatore"],["Continuar combate","Resume match","Reprendre le combat","Kampf fortsetzen","继续战斗","対戦を再開","Retomar combate","Riprendi combattimento"],["Pausar combate","Pause match","Mettre le combat en pause","Kampf pausieren","暂停战斗","対戦を一時停止","Pausar combate","Pausa combattimento"],["Salir de pantalla completa","Exit fullscreen","Quitter le plein écran","Vollbild verlassen","退出全屏","全画面を終了","Sair da tela cheia","Esci da schermo intero"],["Pantalla completa","Fullscreen","Plein écran","Vollbild","全屏","全画面表示","Tela cheia","Schermo intero"],["Ocultar instrucciones","Hide instructions","Masquer les instructions","Anleitung ausblenden","隐藏说明","操作説明を隠す","Ocultar instruções","Nascondi istruzioni"],["Mostrar instrucciones","Show instructions","Afficher les instructions","Anleitung anzeigen","显示说明","操作説明を表示","Mostrar instruções","Mostra istruzioni"],["🙈 Ocultar instrucciones","🙈 Hide instructions","🙈 Masquer les instructions","🙈 Anleitung ausblenden","🙈 隐藏说明","🙈 操作説明を隠す","🙈 Ocultar instruções","🙈 Nascondi istruzioni"],["❔ Mostrar instrucciones","❔ Show instructions","❔ Afficher les instructions","❔ Anleitung anzeigen","❔ 显示说明","❔ 操作説明を表示","❔ Mostrar instruções","❔ Mostra istruzioni"],["Cerrar menú","Close menu","Fermer le menu","Menü schließen","关闭菜单","メニューを閉じる","Fechar menu","Chiudi menu"],["Cerrar prueba rápida","Close quick setup","Fermer la configuration rapide","Schnelleinrichtung schließen","关闭快速设置","クイック設定を閉じる","Fechar teste rápido","Chiudi prova rapida"],["Abrir opciones del Modo espectador","Open spectator options","Ouvrir les options spectateur","Zuschauer-Optionen öffnen","打开观众选项","観戦オプションを開く","Abrir opções do Espectador","Apri opzioni spettatore"],["Opciones del Modo espectador","Spectator options","Options spectateur","Zuschauer-Optionen","观众选项","観戦オプション","Opções do Espectador","Opzioni spettatore"],["🎛 Opciones del Modo espectador","🎛 Spectator options","🎛 Options spectateur","🎛 Zuschauer-Optionen","🎛 观众选项","🎛 観戦オプション","🎛 Opções do Espectador","🎛 Opzioni spettatore"],["Arrastra para mover el panel","Drag to move panel","Glisser pour déplacer","Zum Verschieben ziehen","拖动以移动面板","ドラッグで移動","Arraste para mover o painel","Trascina per spostare"],["Transparencia del panel","Panel transparency","Transparence du panneau","Paneltransparenz","面板透明度","パネルの透明度","Transparência do painel","Trasparenza del pannello"],["Transparencia del panel de pruebas","Test panel transparency","Transparence du panneau de test","Testpanel-Transparenz","测试面板透明度","テストパネルの透明度","Transparência do painel de testes","Trasparenza del pannello test"],["Minimizar panel","Minimize panel","Réduire le panneau","Panel minimieren","最小化面板","パネルを最小化","Minimizar painel","Riduci pannello"],["Expandir panel","Expand panel","Agrandir le panneau","Panel erweitern","展开面板","パネルを展開","Expandir painel","Espandi pannello"],["Cerrar pruebas","Close tests","Fermer les tests","Tests schließen","关闭测试","テストを閉じる","Fechar testes","Chiudi test"],["Herramienta","Tool","Outil","Werkzeug","工具","ツール","Ferramenta","Strumento"],["Jugador y comandos","Player and commands","Joueur et commandes","Spieler und Befehle","玩家与指令","プレイヤーとコマンド","Jogador e comandos","Giocatore e comandi"],["Participantes y K.O.","Participants and K.O.","Participants et K.O.","Teilnehmer und K.O.","参与者与 K.O.","参加者と K.O.","Participantes e K.O.","Partecipanti e K.O."],["Escenarios","Scenarios","Scénarios","Szenarien","场景","シナリオ","Cenários","Scenari"],["Habilidades del modo espectador","Spectator abilities","Compétences du spectateur","Zuschauer-Fähigkeiten","观众技能","観戦のスキル","Habilidades do Espectador","Abilità spettatore"],["Acciones táctiles del Anfitrión","Host touch actions","Actions tactiles de l’Hôte","Touch-Aktionen des Hosts","主播触控操作","配信者のタッチ操作","Ações táteis do Anfitrião","Azioni touch dell’Host"],["IZQUIERDA","LEFT","GAUCHE","LINKS","左侧","左側","ESQUERDA","SINISTRA"],["DERECHA","RIGHT","DROITE","RECHTS","右侧","右側","DIREITA","DESTRA"],["Desliza · mover","Swipe · move","Glisser · déplacer","Wischen · bewegen","滑动 · 移动","スワイプ · 移動","Deslize · mover","Scorri · muovi"],["Toca · saltar","Tap · jump","Toucher · sauter","Tippen · springen","点击 · 跳跃","タップ · ジャンプ","Toque · pular","Tocca · salta"],["Desliza ↑↓←→ · golpear","Swipe ↑↓←→ · attack","Glisser ↑↓←→ · frapper","Wischen ↑↓←→ · schlagen","滑动 ↑↓←→ · 攻击","スワイプ ↑↓←→ · 攻撃","Deslize ↑↓←→ · atacar","Scorri ↑↓←→ · colpisci"],["Mantén + ↑↓ · especial","Hold + ↑↓ · special","Maintenir + ↑↓ · spécial","Halten + ↑↓ · Spezial","长按 + ↑↓ · 特技","長押し + ↑↓ · 必殺技","Segure + ↑↓ · especial","Tieni premuto + ↑↓ · speciale"],["ARENA LIVE · MODO ESPECTADOR","ARENA LIVE · SPECTATOR MODE","ARENA LIVE · MODE SPECTATEUR","ARENA LIVE · ZUSCHAUERMODUS","ARENA LIVE · 观众模式","ARENA LIVE · 観戦モード","ARENA LIVE · MODO ESPECTADOR","ARENA LIVE · MODALITÀ SPETTATORE"],["Sobre Arena Live","About Arena Live","À propos d’Arena Live","Über Arena Live","关于 Arena Live","Arena Liveについて","Sobre Arena Live","Informazioni su Arena Live"],["🎥 Un juego pensado para streaming","🎥 Built for streaming","🎥 Conçu pour le streaming","🎥 Für Livestreams gemacht","🎥 专为直播设计","🎥 配信向けゲーム","🎥 Feito para lives","🎥 Pensato per le dirette"],["No mostrar de nuevo","Don't show again","Ne plus afficher","Nicht mehr anzeigen","不再显示","今後表示しない","Não mostrar novamente","Non mostrare più"],["Peleadores","Fighters","Combattants","Kämpfer","战斗角色","ファイター","Lutadores","Combattenti"],["Tu clase","Your class","Votre classe","Deine Klasse","你的职业","自分のクラス","Sua classe","La tua classe"],["¿Cómo quieres jugar?","How do you want to play?","Comment voulez-vous jouer ?","Wie möchtest du spielen?","你想怎么玩？","どのモードで遊びますか？","Como você quer jogar?","Come vuoi giocare?"],["▶ Iniciar partida","▶ Start match","▶ Démarrer la partie","▶ Spiel starten","▶ 开始对局","▶ 対戦開始","▶ Iniciar partida","▶ Inizia partita"],["540p · Ahorro","540p · Battery saver","540p · Économie","540p · Sparmodus","540p · 省电","540p · 省電力","540p · Economia","540p · Risparmio"],["720p · Normal","720p · Normal","720p · Normal","720p · Normal","720p · 标准","720p · 標準","720p · Normal","720p · Normale"],["1080p · Detalle","1080p · Detail","1080p · Détails","1080p · Details","1080p · 高清","1080p · 高画質","1080p · Detalhe","1080p · Dettaglio"],["30 FPS · Ahorro","30 FPS · Battery saver","30 FPS · Économie","30 FPS · Sparmodus","30 FPS · 省电","30 FPS · 省電力","30 FPS · Economia","30 FPS · Risparmio"],["Duelo","Duel","Duel","Duell","决斗","デュエル","Duelo","Duello"],["Smash","Smash","Smash","Smash","Smash","Smash","Smash","Smash"],["Preparar combate","Prepare match","Préparer le combat","Kampf vorbereiten","准备战斗","対戦準備","Preparar combate","Prepara combattimento"],["Sin conexión LIVE","LIVE disconnected","LIVE déconnecté","LIVE nicht verbunden","直播未连接","LIVE未接続","LIVE desconectado","LIVE non connesso"],["· Archivo móvil sin conexión","· Offline mobile file","· Fichier mobile hors ligne","· Offline-Mobilversion","· 离线移动版","· オフラインモバイル版","· Arquivo móvel offline","· File mobile offline"],["Anfitrión fuera de combate","Host eliminated","Hôte éliminé","Host ausgeschieden","主播已出局","配信者は脱落しました","Anfitrião eliminado","Host eliminato"],["Acomodar botones","Arrange buttons","Disposer les boutons","Tasten anordnen","排列按钮","ボタンを配置","Organizar botões","Disponi pulsanti"],["📱 Modo jugador: controles","📱 Player controls","📱 Commandes du joueur","📱 Spielersteuerung","📱 玩家控制","📱 プレイヤー操作","📱 Controles do jogador","📱 Comandi giocatore"],["✥ Acomodar analógico y botones","✥ Arrange stick and buttons","✥ Disposer joystick et boutons","✥ Stick und Tasten anordnen","✥ 调整摇杆与按钮","✥ スティックとボタンを配置","✥ Organizar analógico e botões","✥ Disponi levetta e pulsanti"],["Tamaño de botones","Button size","Taille des boutons","Tastengröße","按钮大小","ボタンサイズ","Tamanho dos botões","Dimensione pulsanti"],["Guardar posiciones","Save positions","Enregistrer les positions","Positionen speichern","保存位置","位置を保存","Salvar posições","Salva posizioni"],["Formato de pantalla completa","Fullscreen format","Format plein écran","Vollbildformat","全屏格式","全画面形式","Formato de tela cheia","Formato schermo intero"],["Saltar","Jump","Sauter","Springen","跳跃","ジャンプ","Pular","Salta"],["Golpe básico","Basic attack","Coup de base","Normaler Angriff","普通攻击","通常攻撃","Golpe básico","Attacco base"],["Poder especial","Special ability","Pouvoir spécial","Spezialfähigkeit","特殊技能","必殺技","Poder especial","Potere speciale"],["Ahorro","Battery saver","Économie","Sparmodus","省电","省電力","Economia","Risparmio"],["PELEA · SALTA · GANA","FIGHT · JUMP · WIN","COMBATS · SAUTE · GAGNE","KÄMPFE · SPRING · SIEGE","战斗 · 跳跃 · 获胜","戦え · 跳べ · 勝て","LUTE · PULE · VENÇA","LOTTA · SALTA · VINCI"],["▶ JUGAR","▶ PLAY","▶ JOUER","▶ SPIELEN","▶ 开始","▶ プレイ","▶ JOGAR","▶ GIOCA"],["Luchadores","Fighters","Combattants","Kämpfer","斗士","ファイター","Lutadores","Lottatori"],["Opciones","Options","Options","Optionen","选项","オプション","Opções","Opzioni"],["Pausa","Pause","Pause","Pause","暂停","ポーズ","Pausa","Pausa"],["▶ Continuar","▶ Resume","▶ Reprendre","▶ Weiter","▶ 继续","▶ 再開","▶ Continuar","▶ Riprendi"],["Revancha","Rematch","Revanche","Revanche","再战","再戦","Revanche","Rivincita"],["Cambiar luchador","Change fighter","Changer de combattant","Kämpfer wechseln","更换斗士","ファイター変更","Trocar lutador","Cambia lottatore"],["Salir al inicio","Back to title","Retour à l'accueil","Zum Startbildschirm","返回主页","タイトルへ","Voltar ao início","Torna all'inizio"],["General","Master","Général","Gesamt","总音量","全体","Geral","Generale"],["Efectos","Effects","Effets","Effekte","音效","効果音","Efeitos","Effetti"],["Música","Music","Musique","Musik","音乐","音楽","Música","Musica"],["Controles","Controls","Commandes","Steuerung","操控","操作","Controles","Comandi"],["Joystick","Joystick","Joystick","Joystick","摇杆","スティック","Joystick","Joystick"],["Táctil","Touch","Tactile","Touch","触控","タッチ","Toque","Tocco"],["Gráficos","Graphics","Graphismes","Grafik","画质","画質","Gráficos","Grafica"],["Normal","Normal","Normal","Normal","标准","標準","Normal","Normale"],["Detalle","Detail","Détail","Detail","精细","高画質","Detalhe","Dettaglio"],["Idioma","Language","Langue","Sprache","语言","言語","Idioma","Lingua"],["Para aprender a jugar como espectador: comandos y chat simulados, como en un LIVE, sin transmitir nada.","Learn to play as a viewer: simulated commands and chat, like in a LIVE, without streaming anything.","Pour apprendre à jouer comme spectateur : commandes et chat simulés, comme dans un LIVE, sans rien diffuser.","Lerne, als Zuschauer zu spielen: simulierte Befehle und Chat wie in einem LIVE, ohne etwas zu streamen.","以观众身份学习玩法：模拟指令和聊天，就像在直播中一样，但不会直播任何内容。","視聴者としての遊び方を学ぼう：LIVE と同じようにコマンドとチャットを再現、配信はしません。","Para aprender a jogar como espectador: comandos e chat simulados, como numa LIVE, sem transmitir nada.","Per imparare a giocare da spettatore: comandi e chat simulati, come in una LIVE, senza trasmettere nulla."],["Listo","Done","OK","Fertig","完成","完了","Pronto","Fatto"],["Aspecto","Look","Apparence","Aussehen","外观","見た目","Aparência","Aspetto"],["🎮 Volver al modo juego","🎮 Back to game mode","🎮 Retour au mode jeu","🎮 Zurück zum Spielmodus","🎮 返回游戏模式","🎮 ゲームモードに戻る","🎮 Voltar ao modo jogo","🎮 Torna alla modalità gioco"],["🔊 Sonido","🔊 Sound","🔊 Son","🔊 Ton","🔊 声音","🔊 サウンド","🔊 Som","🔊 Audio"],["🎮 Controles","🎮 Controls","🎮 Commandes","🎮 Steuerung","🎮 操控","🎮 操作","🎮 Controles","🎮 Comandi"],["🥊 Pelea","🥊 Fight","🥊 Combat","🥊 Kampf","🥊 战斗","🥊 バトル","🥊 Luta","🥊 Lotta"],["⚙ Avanzados","⚙ Advanced","⚙ Avancés","⚙ Erweitert","⚙ 高级","⚙ 詳細設定","⚙ Avançados","⚙ Avanzate"],["⚔ Combate y dificultad","⚔ Combat and difficulty","⚔ Combat et difficulté","⚔ Kampf und Schwierigkeit","⚔ 战斗与难度","⚔ バトルと難易度","⚔ Combate e dificuldade","⚔ Combattimento e difficoltà"],["Velocidad","Speed","Vitesse","Tempo","速度","スピード","Velocidade","Velocità"],["Bots","Bots","Bots","Bots","机器人","ボット","Bots","Bot"],["Pelean","Fight","Combattent","Kämpfen","会战斗","戦う","Lutam","Combattono"],["Quietos","Idle","Immobiles","Ruhig","不动","待機","Parados","Fermi"],["Chat simulado","Simulated chat","Chat simulé","Simulierter Chat","模拟聊天","再現チャット","Chat simulado","Chat simulata"],["💬 Chat simulado","💬 Simulated chat","💬 Chat simulé","💬 Simulierter Chat","💬 模拟聊天","💬 再現チャット","💬 Chat simulado","💬 Chat simulata"],["Lento","Slow","Lent","Langsam","慢","遅い","Lento","Lento"],["Rápido","Fast","Rapide","Schnell","快","速い","Rápido","Veloce"],["Caos","Chaos","Chaos","Chaos","混乱","カオス","Caos","Caos"],["Poderes","Powers","Pouvoirs","Kräfte","技能","必殺技","Poderes","Poteri"],["Permitidos","Allowed","Autorisés","Erlaubt","允许","あり","Permitidos","Permessi"],["Solo golpes","Hits only","Coups seulement","Nur Schläge","仅普攻","打撃のみ","Só golpes","Solo colpi"],["Vida","Health","Vie","Leben","生命","体力","Vida","Vita"],["Daño","Damage","Dégâts","Schaden","伤害","ダメージ","Dano","Danni"],["Empuje","Knockback","Recul","Rückstoß","击退","ふっとび","Empurrão","Spinta"],["Movimiento","Movement","Déplacement","Bewegung","移动","移動","Movimento","Movimento"],["Reglas de fábrica","Factory rules","Règles d’usine","Werksregeln","恢复默认规则","初期ルール","Regras de fábrica","Regole di fabbrica"],["👁 Pantalla","👁 Display","👁 Affichage","👁 Anzeige","👁 显示","👁 表示","👁 Tela","👁 Schermo"],["Nombres","Names","Noms","Namen","名字","名前","Nomes","Nomi"],["Barras de vida","Health bars","Barres de vie","Lebensbalken","血条","体力ゲージ","Barras de vida","Barre della vita"],["Números de daño","Damage numbers","Chiffres de dégâts","Schadenszahlen","伤害数字","ダメージ数値","Números de dano","Numeri dei danni"],["Vibración de cámara","Camera shake","Tremblement de caméra","Kamerawackeln","镜头震动","画面の揺れ","Tremor da câmera","Vibrazione telecamera"],["Mostrar","Show","Afficher","Zeigen","显示","表示","Mostrar","Mostra"],["Ocultar","Hide","Masquer","Ausblenden","隐藏","非表示","Ocultar","Nascondi"],["Al cambiar de modo","On mode change","Au changement de mode","Beim Moduswechsel","切换模式时","モード切替時","Ao mudar de modo","Al cambio di modalità"],["Vida llena","Full health","Vie pleine","Volles Leben","满血","体力全快","Vida cheia","Vita piena"],["Conservar vida","Keep health","Garder la vie","Leben behalten","保留生命","体力そのまま","Manter vida","Mantieni vita"],["Cómo pelear","How to fight","Comment combattre","So kämpfst du","战斗指南","戦い方","Como lutar","Come combattere"],["Defensa","Defend","Défense","Abwehr","防御","防御","Defesa","Difesa"],["Toca · defensa","Tap · defend","Toucher · défense","Tippen · Abwehr","点击 · 防御","タップ · 防御","Toque · defesa","Tocca · difesa"],["Desliza y mantén · remate","Swipe and hold · finisher","Glisser et maintenir · coup chargé","Wischen und halten · Finisher","滑动并按住 · 蓄力终结","スワイプして長押し · ため攻撃","Deslize e segure · golpe final","Scorri e tieni · colpo finale"],["Smash y Duelo (de 8 a 2 en pie)","Smash and Duel (8 to 2 standing)","Smash et Duel (de 8 à 2 debout)","Smash und Duell (8 bis 2 übrig)","Smash 与决斗（剩 8 到 2 人）","Smashとデュエル（残り8〜2人）","Smash e Duelo (de 8 a 2 de pé)","Smash e Duello (da 8 a 2 in piedi)"],["Solo en Duelo","Only in Duel","Seulement en Duel","Nur im Duell","仅限决斗","デュエルのみ","Só no Duelo","Solo in Duello"],["Arena (9 o más en pie)","Arena (9 or more standing)","Arène (9 ou plus debout)","Arena (9 oder mehr übrig)","竞技场（剩 9 人以上）","アリーナ（残り9人以上）","Arena (9 ou mais de pé)","Arena (9 o più in piedi)"],["Golpe","Hit","Coup","Schlag","攻击","攻撃","Golpe","Colpo"],["Golpe con dirección","Aimed hit","Coup orienté","Gezielter Schlag","方向攻击","方向攻撃","Golpe com direção","Colpo direzionale"],["Remate cargado","Charged finisher","Coup chargé","Aufgeladener Finisher","蓄力终结","ため攻撃","Golpe final carregado","Colpo caricato"],["Escudo","Shield","Bouclier","Schild","护盾","シールド","Escudo","Scudo"],["Esquiva","Dodge","Esquive","Ausweichen","闪避","回避","Esquiva","Schivata"],["Contra","Counter","Contre","Konter","反击","カウンター","Contra-ataque","Contrattacco"],["Especial","Special","Spécial","Spezial","必杀","必殺技","Especial","Speciale"],["Cadena","Combo","Enchaînement","Kombo","连击","連続攻撃","Sequência","Combo"],["Ultra","Ultra","Ultra","Ultra","终极技","ウルトラ","Ultra","Ultra"],["Embestida","Rush","Charge","Ansturm","冲撞","突進","Investida","Carica"],["Bolos","Bowling","Quilles","Kegeln","保龄球","ボウリング","Boliche","Birilli"],["Eventos de arena","Arena events","Événements d'arène","Arena-Ereignisse","竞技场事件","アリーナイベント","Eventos da arena","Eventi dell'arena"],["Toca ⚔","Tap ⚔","Touche ⚔","⚔ tippen","点击 ⚔","⚔をタップ","Toque ⚔","Tocca ⚔"],["Joystick + ⚔","Joystick + ⚔","Joystick + ⚔","Joystick + ⚔","摇杆 + ⚔","スティック + ⚔","Joystick + ⚔","Joystick + ⚔"],["Mantén ⚔ y suelta","Hold ⚔ and release","Maintiens ⚔ puis relâche","⚔ halten und loslassen","按住 ⚔ 再松开","⚔を長押しして離す","Segure ⚔ e solte","Tieni ⚔ e rilascia"],["Mantén 🛡","Hold 🛡","Maintiens 🛡","🛡 halten","按住 🛡","🛡を長押し","Segure 🛡","Tieni 🛡"],["🛡 + ← →","🛡 + ← →","🛡 + ← →","🛡 + ← →","🛡 + ← →","🛡 + ← →","🛡 + ← →","🛡 + ← →"],["🛡 justo antes del golpe","🛡 right before the hit","🛡 juste avant le coup","🛡 kurz vor dem Treffer","在被击中前按 🛡","攻撃の直前に🛡","🛡 logo antes do golpe","🛡 appena prima del colpo"],["Toca ⚡","Tap ⚡","Touche ⚡","⚡ tippen","点击 ⚡","⚡をタップ","Toque ⚡","Tocca ⚡"],["Ocho veces ⚔","⚔ eight times","⚔ huit fois","Achtmal ⚔","连按八次 ⚔","⚔を8回","Oito vezes ⚔","⚔ otto volte"],["⚡ con energía llena","⚡ with full energy","⚡ avec l'énergie pleine","⚡ mit voller Energie","能量满时按 ⚡","エネルギー満タンで⚡","⚡ com energia cheia","⚡ con energia piena"],["🛡 + dirección","🛡 + direction","🛡 + direction","🛡 + Richtung","🛡 + 方向","🛡 + 方向","🛡 + direção","🛡 + direzione"],["Automático","Automatic","Automatique","Automatisch","自动","自動","Automático","Automatico"],["Desliza a un lado","Swipe sideways","Glisse sur le côté","Zur Seite wischen","向侧面滑动","横にスワイプ","Deslize para o lado","Scorri di lato"],["Desliza ↑ ↓ o en diagonal","Swipe ↑ ↓ or diagonally","Glisse ↑ ↓ ou en diagonale","↑ ↓ oder diagonal wischen","向 ↑ ↓ 或斜向滑动","↑ ↓ か斜めにスワイプ","Deslize ↑ ↓ ou na diagonal","Scorri ↑ ↓ o in diagonale"],["Desliza a un lado y mantén","Swipe sideways and hold","Glisse sur le côté et maintiens","Zur Seite wischen und halten","向侧面滑动并按住","横にスワイプして長押し","Deslize para o lado e segure","Scorri di lato e tieni"],["Toca rápido a la izquierda","Quick tap on the left","Touche vite à gauche","Links kurz tippen","在左侧快速点击","左側をすばやくタップ","Toque rápido à esquerda","Tocca veloce a sinistra"],["Toca a la izquierda y desliza","Tap on the left, then swipe","Touche à gauche puis glisse","Links tippen, dann wischen","在左侧点击后滑动","左側をタップしてスワイプ","Toque à esquerda e deslize","Tocca a sinistra e scorri"],["Toca a la izquierda justo antes del golpe","Tap on the left right before the hit","Touche à gauche juste avant le coup","Kurz vor dem Treffer links tippen","在被击中前点击左侧","攻撃の直前に左側をタップ","Toque à esquerda logo antes do golpe","Tocca a sinistra appena prima del colpo"],["Mantén el pulgar derecho","Hold your right thumb","Maintiens le pouce droit","Rechten Daumen halten","按住右手拇指","右手の親指で長押し","Segure o polegar direito","Tieni premuto il pollice destro"],["Desliza ocho veces","Swipe eight times","Glisse huit fois","Achtmal wischen","滑动八次","8回スワイプ","Deslize oito vezes","Scorri otto volte"],["Mantén el pulgar derecho con energía llena","Hold your right thumb with full energy","Maintiens le pouce droit avec l'énergie pleine","Rechten Daumen bei voller Energie halten","能量满时按住右手拇指","エネルギー満タンで右手の親指を長押し","Segure o polegar direito com energia cheia","Tieni premuto il pollice destro con energia piena"],["Mantén K y suelta","Hold K and release","Maintiens K puis relâche","K halten und loslassen","按住 K 再松开","Kを長押しして離す","Segure K e solte","Tieni K e rilascia"],["Mantén J","Hold J","Maintiens J","J halten","按住 J","Jを長押し","Segure J","Tieni J"],["J justo antes del golpe","J right before the hit","J juste avant le coup","J kurz vor dem Treffer","在被击中前按 J","攻撃の直前にJ","J logo antes do golpe","J appena prima del colpo"],["L con energía llena","L with full energy","L avec l'énergie pleine","L mit voller Energie","能量满时按 L","エネルギー満タンでL","L com energia cheia","L con energia piena"],["J + dirección","J + direction","J + direction","J + Richtung","J + 方向","J + 方向","J + direção","J + direzione"],["Golpe rápido hacia donde miras.","A quick hit where you are facing.","Un coup rapide devant toi.","Ein schneller Schlag in Blickrichtung.","朝面对的方向快速攻击。","向いている方へすばやく攻撃。","Golpe rápido para onde você olha.","Un colpo rapido verso dove guardi."],["Apunta arriba, abajo o en diagonal.","Aim up, down or diagonally.","Vise en haut, en bas ou en diagonale.","Ziele nach oben, unten oder diagonal.","向上、向下或斜向瞄准。","上・下・斜めに狙える。","Mire para cima, para baixo ou na diagonal.","Mira in alto, in basso o in diagonale."],["Más daño y lanza más lejos. Mientras cargas aguantas 3 golpes.","More damage and a longer launch. While charging you withstand 3 hits.","Plus de dégâts et projette plus loin. En chargeant, tu encaisses 3 coups.","Mehr Schaden und weiterer Wurf. Beim Aufladen hältst du 3 Treffer aus.","伤害更高，击飞更远。蓄力时可承受 3 次攻击。","ダメージが増え、遠くまで吹き飛ばす。ためている間は3発耐える。","Mais dano e arremessa mais longe. Enquanto carrega, você aguenta 3 golpes.","Più danno e lancia più lontano. Mentre carichi resisti a 3 colpi."],["Para los golpes de frente; se gasta si lo usas mucho.","Blocks hits from the front; it wears down if you use it a lot.","Bloque les coups de face ; il s'use si tu l'utilises trop.","Blockt Schläge von vorn; nutzt sich bei viel Gebrauch ab.","挡住正面攻击；用太多会耗尽。","正面の攻撃を防ぐ。使いすぎると削れる。","Bloqueia golpes de frente; gasta se você usar muito.","Para i colpi frontali; si consuma se lo usi troppo."],["Un instante sin recibir daño. En el aire, una vez por salto.","A moment where you take no damage. In the air, once per jump.","Un instant sans subir de dégâts. En l'air, une fois par saut.","Ein Moment ohne Schaden. In der Luft einmal pro Sprung.","短暂无敌。空中每次跳跃一次。","一瞬ダメージを受けない。空中ではジャンプごとに1回。","Um instante sem levar dano. No ar, uma vez por pulo.","Un istante senza subire danni. In aria, una volta per salto."],["Paras el golpe y devuelves uno.","You stop the hit and strike back.","Tu bloques le coup et tu ripostes.","Du stoppst den Schlag und schlägst zurück.","挡下攻击并立即还击。","攻撃を止めて反撃する。","Você para o golpe e revida.","Fermi il colpo e rispondi."],["El poder de tu luchador; gasta energía.","Your fighter's power; it uses energy.","Le pouvoir de ton combattant ; il coûte de l'énergie.","Die Kraft deines Kämpfers; kostet Energie.","你角色的能力；消耗能量。","キャラの必殺技。エネルギーを使う。","O poder do seu lutador; gasta energia.","Il potere del tuo lottatore; consuma energia."],["En todos los modos: hasta 8 golpes seguidos. El rival queda aturdido y el octavo lo lanza.","In every mode: up to 8 hits in a row. The rival is stunned and the eighth launches them.","Dans tous les modes : jusqu'à 8 coups d'affilée. Le rival est étourdi et le huitième le projette.","In jedem Modus: bis zu 8 Schläge hintereinander. Der Gegner ist benommen, der achte schleudert ihn weg.","所有模式：最多连续 8 击。对手被定住，第八击将其击飞。","全モード：最大8連続攻撃。相手はひるみ、8発目で吹き飛ぶ。","Em todos os modos: até 8 golpes seguidos. O rival fica atordoado e o oitavo o arremessa.","In ogni modalità: fino a 8 colpi di fila. Il rivale resta stordito e l'ottavo lo lancia."],["Con la energía llena, tu especial es un ultra, con su propia escena. En Arena y Smash, aguanta antes 60 s con la energía llena, sin gastarla (20 s en Solo Arena y Solo Smash).","With full energy, your special becomes an ultra with its own scene. In Arena and Smash, first hold full energy for 60 s without spending it (20 s in Arena only and Smash only).","Avec l'énergie pleine, ton spécial devient un ultra avec sa propre scène. En Arène et en Smash, garde d'abord l'énergie pleine 60 s sans la dépenser (20 s en Arène seule et Smash seul).","Mit voller Energie wird dein Spezial zum Ultra mit eigener Szene. In Arena und Smash musst du vorher 60 s volle Energie halten, ohne sie auszugeben (20 s bei Nur Arena und Nur Smash).","能量满时，你的必杀会变成有专属动画的终极技。在竞技场和 Smash 中，需先保持能量全满 60 秒且不使用（仅竞技场和仅 Smash 时为 20 秒）。","エネルギー満タンなら必殺技が専用演出のウルトラになる。アリーナとSmashでは、先に満タンのまま使わず60秒ためる（アリーナのみ・Smashのみでは20秒）。","Com a energia cheia, seu especial vira um ultra com cena própria. Na Arena e no Smash, segure antes a energia cheia por 60 s, sem gastar (20 s em Só Arena e Só Smash).","Con l'energia piena, il tuo speciale diventa un ultra con la sua scena. In Arena e in Smash, tieni prima l'energia piena per 60 s senza usarla (20 s in Solo Arena e Solo Smash)."],["Corres hacia un lado y empujas a quien choques.","You rush in a direction and push whoever you hit.","Tu fonces dans une direction et pousses ceux que tu touches.","Du stürmst los und schubst, wen du triffst.","朝一个方向冲刺，撞开碰到的人。","一方向に突進し、ぶつかった相手を押し出す。","Você avança para um lado e empurra quem acertar.","Scatti in una direzione e spingi chi colpisci."],["Quien sale volando tumba a los que choca.","A fighter sent flying knocks down whoever it hits.","Un combattant projeté renverse ceux qu'il percute.","Wer fliegt, reißt andere um.","被击飞的人会撞倒碰到的人。","吹き飛んだキャラはぶつかった相手を倒す。","Quem sai voando derruba quem atingir.","Chi vola via abbatte chi colpisce."],["Viento, derrumbe o arena que se achica: mira el aviso.","Wind, collapsing floor or a shrinking arena: watch for the warning.","Vent, effondrement ou arène qui rétrécit : guette l'alerte.","Wind, Einsturz oder schrumpfende Arena: achte auf die Warnung.","大风、塌陷或缩小的场地：注意提示。","風、崩落、縮むアリーナ：警告に注意。","Vento, desabamento ou arena que encolhe: veja o aviso.","Vento, crollo o arena che si restringe: guarda l'avviso."],["Con menos vida sales volando más lejos.","The less health you have, the farther you fly.","Moins tu as de vie, plus tu es projeté loin.","Je weniger Leben, desto weiter fliegst du.","生命越少，被击飞得越远。","体力が少ないほど遠くまで吹き飛ぶ。","Com menos vida, você voa mais longe.","Con meno vita voli più lontano."],["Teclado","Keyboard","Clavier","Tastatur","键盘","キーボード","Teclado","Tastiera"],["Clásico","Classic","Classique","Klassisch","经典","クラシック","Clássico","Classico"],["Direccional","Directional","Directionnel","Richtungen","方向","方向","Direcional","Direzionale"],["Espacio","Space","Espace","Leertaste","空格","スペース","Espaço","Spazio"],["J o L hacia el rival","J or L toward the rival","J ou L vers le rival","J oder L zum Gegner","朝对手按 J 或 L","相手の方へJかL","J ou L na direção do rival","J o L verso il rivale"],["I arriba · K abajo, o W/S con J o L","I up · K down, or W/S with J or L","I haut · K bas, ou W/S avec J ou L","I oben · K unten, oder W/S mit J oder L","I 向上 · K 向下，或 W/S 加 J 或 L","I上 · K下、またはW/SとJかL","I cima · K baixo, ou W/S com J ou L","I su · K giù, o W/S con J o L"],["Mantén hacia el rival y suelta","Hold toward the rival and release","Maintiens vers le rival puis relâche","Zum Gegner halten und loslassen","朝对手按住后松开","相手の方へ長押しして離す","Segure na direção do rival e solte","Tieni verso il rivale e rilascia"],["Mantén la tecla contraria al rival","Hold the key away from the rival","Maintiens la touche opposée au rival","Halte die Taste weg vom Gegner","按住与对手相反的方向键","相手と反対のキーを長押し","Segure a tecla oposta ao rival","Tieni il tasto opposto al rivale"],["Contraria + A/D, o dos toques de A/D","Away key + A/D, or tap A/D twice","Opposée + A/D, ou deux appuis sur A/D","Weg-Taste + A/D, oder A/D zweimal tippen","反方向键 + A/D，或连按两次 A/D","反対キー + A/D、またはA/Dを2回","Oposta + A/D, ou dois toques em A/D","Opposto + A/D, o due tocchi su A/D"],["Contraria justo antes del golpe","Away key right before the hit","Opposée juste avant le coup","Weg-Taste kurz vor dem Treffer","在被击中前按反方向键","攻撃を受ける直前に反対キー","Oposta logo antes do golpe","Opposto appena prima del colpo"],["O (con W o I apunta arriba)","O (W or I aims up)","O (W ou I vise en haut)","O (W oder I zielt nach oben)","O（W 或 I 向上瞄准）","O（WかIで上を狙う）","O (W ou I mira para cima)","O (W o I mira in alto)"],["Ocho veces hacia el rival","Eight times toward the rival","Huit fois vers le rival","Achtmal zum Gegner","朝对手连按八次","相手の方へ8回","Oito vezes na direção do rival","Otto volte verso il rivale"],["O con energía llena","O with full energy","O avec l’énergie pleine","O mit voller Energie","能量满时按 O","エネルギー満タンでO","O com energia cheia","O con energia piena"],["IJKL lejos del rival, o dos toques de WASD","IJKL away from the rival, or tap WASD twice","IJKL loin du rival, ou deux appuis sur WASD","IJKL weg vom Gegner, oder WASD zweimal tippen","背向对手按 IJKL，或连按两次 WASD","相手から離れる方へIJKL、またはWASDを2回","IJKL longe do rival, ou dois toques em WASD","IJKL lontano dal rivale, o due tocchi su WASD"],["Salto corto","Short hop","Petit saut","Kleiner Sprung","小跳","小ジャンプ","Pulo curto","Salto corto"],["Toca ↑ muy rápido","Tap ↑ very quickly","Touche ↑ très vite","Tippe ↑ ganz kurz","快速点一下 ↑","↑を素早くタップ","Toque ↑ bem rápido","Tocca ↑ molto in fretta"],["Solo con joystick o mando","Only with joystick or controller","Seulement au joystick ou à la manette","Nur mit Joystick oder Controller","仅限摇杆或手柄","スティックかコントローラーのみ","Só com joystick ou controle","Solo con joystick o controller"],["Toque rápido de I o Espacio","Quick tap of I or Space","Appui bref sur I ou Espace","I oder Leertaste kurz tippen","快速点按 I 或空格","Iかスペースを短く押す","Toque rápido em I ou Espaço","Tocco breve di I o Spazio"],["Toque rápido de Espacio","Quick tap of Space","Appui bref sur Espace","Leertaste kurz tippen","快速点按空格","スペースを短く押す","Toque rápido em Espaço","Tocco breve di Spazio"],["Si sueltas el salto enseguida, saltas a media altura.","Let go of jump right away and you jump half as high.","Relâche le saut tout de suite et tu sautes à mi-hauteur.","Lässt du Sprung sofort los, springst du nur halb so hoch.","立刻松开跳跃键，就只跳一半高。","すぐに離すと半分の高さでジャンプする。","Se soltar o pulo na hora, você pula até a metade da altura.","Se lasci subito il salto, salti a metà altezza."],["Golpe rápido hacia donde miras. En el aire, hacia atrás sale una patada hacia atrás.","Quick hit where you face. In the air, backward is a back kick.","Coup rapide vers où tu regardes. En l'air, vers l'arrière sort un coup de pied arrière.","Schneller Schlag in Blickrichtung. In der Luft wird rückwärts ein Rückwärtstritt.","朝面向方向快速攻击。空中向后是后踢。","向いている方へ素早く攻撃。空中で後ろに入れると後ろ蹴り。","Golpe rápido para onde você olha. No ar, para trás sai um chute para trás.","Colpo rapido verso dove guardi. In aria, all'indietro esce un calcio all'indietro."],["Colgarse del borde","Ledge grab","S'accrocher au bord","Kante greifen","抓住边缘","崖つかまり","Agarrar a borda","Aggrapparsi al bordo"],["Automático al caer junto al borde","Automatic when falling next to the edge","Automatique en tombant près du bord","Automatisch beim Fallen an der Kante","在边缘旁下落时自动","端のそばで落ちると自動","Automático ao cair perto da borda","Automatico cadendo vicino al bordo"],["Te agarras solo y recuperas tus saltos. Solo en los bordes del escenario, no en las plataformas chicas. Abajo mientras caes lo deja pasar.","You grab on by yourself and get your jumps back. Only at the edges of the stage, not on the small platforms. Down while falling lets it pass.","Tu t'accroches tout seul et récupères tes sauts. Seulement aux bords de la scène, pas aux petites plateformes. Bas en tombant le laisse passer.","Du greifst von selbst zu und bekommst deine Sprünge zurück. Nur an den Rändern der Bühne, nicht an den kleinen Plattformen. Unten beim Fallen lässt sie vorbei.","会自动抓住并恢复跳跃次数。只限舞台两端的边缘，小平台不行。下落时按下可以放过边缘。","自動でつかまり、ジャンプ回数が戻る。ステージの両端だけで、小さい足場ではつかまらない。落下中に下を入れると素通りする。","Você se agarra sozinho e recupera seus pulos. Só nas bordas do cenário, não nas plataformas pequenas. Para baixo enquanto cai deixa passar.","Ti aggrappi da solo e recuperi i salti. Solo ai bordi dello scenario, non alle piattaforme piccole. Giù mentre cadi lo lascia passare."],["Desde el borde","From the ledge","Depuis le bord","Von der Kante","在边缘上","崖から","Da borda","Dal bordo"],["Joystick hacia el escenario sube · ⚔ golpea · 🛡 rueda","Joystick toward the stage climbs · ⚔ hits · 🛡 rolls","Joystick vers la scène monte · ⚔ frappe · 🛡 roule","Joystick zur Bühne klettert · ⚔ schlägt · 🛡 rollt","摇杆朝舞台方向爬上 · ⚔ 攻击 · 🛡 翻滚","スティックをステージ側で上る · ⚔攻撃 · 🛡回避上り","Joystick para o cenário sobe · ⚔ golpeia · 🛡 rola","Joystick verso il palco sale · ⚔ colpisce · 🛡 rotola"],["Desliza a la izquierda hacia el escenario y subes","Swipe on the left toward the stage to climb","Glisse à gauche vers la scène pour monter","Links zur Bühne wischen zum Hochklettern","在左侧朝舞台滑动即可爬上","左側でステージ側へスワイプすると上る","Deslize à esquerda para o cenário e você sobe","Scorri a sinistra verso il palco e sali"],["W o hacia el escenario sube · I salta · K golpea · J rueda","W or toward the stage climbs · I jumps · K hits · J rolls","W ou vers la scène monte · I saute · K frappe · J roule","W oder zur Bühne klettert · I springt · K schlägt · J rollt","W 或朝舞台方向爬上 · I 跳 · K 攻击 · J 翻滚","Wかステージ側で上る · Iジャンプ · K攻撃 · J回避上り","W ou para o cenário sobe · I pula · K golpeia · J rola","W o verso il palco sale · I salta · K colpisce · J rotola"],["W o hacia el escenario sube · Espacio salta","W or toward the stage climbs · Space jumps","W ou vers la scène monte · Espace saute","W oder zur Bühne klettert · Leertaste springt","W 或朝舞台方向爬上 · 空格 跳","Wかステージ側で上る · スペースでジャンプ","W ou para o cenário sobe · Espaço pula","W o verso il palco sale · Spazio salta"],["Salto da un salto alto; abajo o hacia afuera te sueltas. A los 3 s te sueltas solo.","Jump gives a high jump; down or away lets go. After 3 s you let go by yourself.","Saut donne un grand saut ; bas ou vers l'extérieur te lâche. Après 3 s tu lâches tout seul.","Sprung gibt einen hohen Sprung; unten oder nach außen lässt los. Nach 3 s lässt du von selbst los.","跳跃键高高跳起；按下或朝外松手。3 秒后自动松手。","ジャンプで高く跳ぶ。下か外側で手を離す。3秒たつと自動で離す。","Pulo dá um pulo alto; para baixo ou para fora você solta. Depois de 3 s você solta sozinho.","Salto dà un salto alto; giù o verso l'esterno ti lasci. Dopo 3 s ti lasci da solo."],["Con mando (Xbox, PlayStation o genérico)","With a controller (Xbox, PlayStation or generic)","À la manette (Xbox, PlayStation ou générique)","Mit Controller (Xbox, PlayStation oder generisch)","使用手柄（Xbox、PlayStation 或通用）","コントローラー（Xbox、PlayStation、汎用）","Com controle (Xbox, PlayStation ou genérico)","Con controller (Xbox, PlayStation o generico)"],["Mover y apuntar","Move and aim","Bouger et viser","Bewegen und zielen","移动和瞄准","移動と照準","Mover e mirar","Muovere e mirare"],["Stick izquierdo o cruceta","Left stick or D-pad","Stick gauche ou croix","Linker Stick oder Steuerkreuz","左摇杆或十字键","左スティックか十字キー","Analógico esquerdo ou direcional","Levetta sinistra o croce"],["Dos veces: doble salto. Un toque rápido: salto corto.","Twice: double jump. A quick tap: short hop.","Deux fois : double saut. Un appui bref : petit saut.","Zweimal: Doppelsprung. Kurz tippen: kleiner Sprung.","按两次：二段跳。快速点一下：小跳。","2回で二段ジャンプ。短く押すと小ジャンプ。","Duas vezes: pulo duplo. Um toque rápido: pulo curto.","Due volte: doppio salto. Un tocco breve: salto corto."],["Mantenlo para el remate cargado.","Hold it for the charged finisher.","Maintiens-le pour le coup chargé.","Halten für den aufgeladenen Finisher.","按住可蓄力终结。","長押しでため決め技。","Segure para o golpe final carregado.","Tienilo premuto per il colpo caricato."],["B / ○, LB o LT","B / ○, LB or LT","B / ○, LB ou LT","B / ○, LB oder LT","B / ○、LB 或 LT","B / ○、LB、LT","B / ○, LB ou LT","B / ○, LB o LT"],["Con una dirección: dash. En el aire: esquiva.","With a direction: dash. In the air: dodge.","Avec une direction : dash. En l'air : esquive.","Mit Richtung: Dash. In der Luft: Ausweichen.","加方向：冲刺。空中：闪避。","方向と一緒にダッシュ。空中では回避。","Com uma direção: dash. No ar: esquiva.","Con una direzione: dash. In aria: schivata."],["Y / △, RB o RT","Y / △, RB or RT","Y / △, RB ou RT","Y / △, RB oder RT","Y / △、RB 或 RT","Y / △、RB、RT","Y / △, RB ou RT","Y / △, RB o RT"],["Pausa o continúa.","Pauses or resumes.","Met en pause ou reprend.","Pausiert oder setzt fort.","暂停或继续。","ポーズ・再開。","Pausa ou continua.","Mette in pausa o riprende."],["Mientras usas el mando, los botones de la pantalla se ocultan; toca la pantalla para que vuelvan.","While you use the controller, the on-screen buttons hide; touch the screen to bring them back.","Quand tu utilises la manette, les boutons à l'écran se cachent ; touche l'écran pour les faire revenir.","Solange du den Controller nutzt, verschwinden die Bildschirmtasten; tippe auf den Bildschirm, damit sie zurückkommen.","使用手柄时屏幕按钮会隐藏；触摸屏幕即可恢复。","コントローラー使用中は画面のボタンが隠れる。画面に触れると戻る。","Enquanto você usa o controle, os botões da tela somem; toque na tela para eles voltarem.","Mentre usi il controller, i pulsanti sullo schermo si nascondono; tocca lo schermo per farli tornare."],["Joystick y cuatro botones.","Joystick and four buttons.","Joystick et quatre boutons.","Joystick und vier Tasten.","摇杆和四个按钮。","スティックと4つのボタン。","Joystick e quatro botões.","Joystick e quattro pulsanti."],["Multijugador","Multiplayer","Multijoueur","Mehrspieler","多人游戏","マルチプレイ","Multijogador","Multigiocatore"],["Sala","Room","Salon","Raum","房间","ルーム","Sala","Stanza"],["Te invitaron a la sala","You were invited to room","Tu es invité dans le salon","Du wurdest eingeladen in Raum","你被邀请加入房间","ルームに招待されました","Você foi convidado para a sala","Sei stato invitato nella stanza"],["Tu nombre","Your name","Ton nom","Dein Name","你的名字","あなたの名前","Seu nome","Il tuo nome"],["▶ Entrar a la sala","▶ Join the room","▶ Entrer dans le salon","▶ Raum betreten","▶ 进入房间","▶ ルームに入る","▶ Entrar na sala","▶ Entra nella stanza"],["🔗 Invitar","🔗 Invite","🔗 Inviter","🔗 Einladen","🔗 邀请","🔗 招待","🔗 Convidar","🔗 Invita"],["🔗 Invitar a un amigo","🔗 Invite a friend","🔗 Inviter un ami","🔗 Freund einladen","🔗 邀请好友","🔗 友だちを招待","🔗 Convidar um amigo","🔗 Invita un amico"],["Copiar enlace","Copy link","Copier le lien","Link kopieren","复制链接","リンクをコピー","Copiar link","Copia link"],["En la sala","In the room","Dans le salon","Im Raum","房间里","ルームにいる人","Na sala","Nella stanza"],["Comparte el enlace: cuando tus amigos lo abran, aparecen aquí.","Share the link: when your friends open it, they show up here.","Partage le lien : quand tes amis l'ouvrent, ils apparaissent ici.","Teile den Link: Wenn deine Freunde ihn öffnen, erscheinen sie hier.","分享链接：朋友打开后会出现在这里。","リンクを共有しよう。友だちが開くとここに表示されます。","Compartilhe o link: quando seus amigos abrirem, eles aparecem aqui.","Condividi il link: quando i tuoi amici lo aprono, compaiono qui."],["Salir de la sala","Leave the room","Quitter le salon","Raum verlassen","离开房间","ルームを出る","Sair da sala","Esci dalla stanza"],["Volver","Back","Retour","Zurück","返回","戻る","Voltar","Indietro"],["tú","you","toi","du","你","あなた","você","tu"],["¡Copiado!","Copied!","Copié !","Kopiert!","已复制！","コピーしました！","Copiado!","Copiato!"],["Mantén el enlace para copiarlo","Long-press the link to copy it","Appuie longuement sur le lien pour le copier","Halte den Link gedrückt, um ihn zu kopieren","长按链接即可复制","リンクを長押ししてコピー","Segure o link para copiá-lo","Tieni premuto il link per copiarlo"],["¡Entra a mi sala de Arena Live!","Join my Arena Live room!","Rejoins mon salon Arena Live !","Komm in meinen Arena-Live-Raum!","来我的 Arena Live 房间！","私の Arena Live ルームに来て！","Entre na minha sala do Arena Live!","Entra nella mia stanza di Arena Live!"],["Conectando…","Connecting…","Connexion…","Verbinden…","连接中…","接続中…","Conectando…","Connessione…"],["Sin conexión, reintentando…","No connection, retrying…","Pas de connexion, nouvel essai…","Keine Verbindung, neuer Versuch…","无连接，正在重试…","接続なし、再試行中…","Sem conexão, tentando de novo…","Nessuna connessione, nuovo tentativo…"],["No se pudo entrar a la sala.","Couldn't join the room.","Impossible d'entrer dans le salon.","Raum konnte nicht betreten werden.","无法进入房间。","ルームに入れませんでした。","Não foi possível entrar na sala.","Impossibile entrare nella stanza."],["Escribe tu nombre.","Type your name.","Écris ton nom.","Gib deinen Namen ein.","请输入你的名字。","名前を入力してください。","Digite seu nome.","Scrivi il tuo nome."],["Este navegador no puede conectarse.","This browser can't connect.","Ce navigateur ne peut pas se connecter.","Dieser Browser kann sich nicht verbinden.","此浏览器无法连接。","このブラウザは接続できません。","Este navegador não consegue se conectar.","Questo browser non può connettersi."],["La sala está llena (16 de 16).","The room is full (16 of 16).","Le salon est plein (16 sur 16).","Der Raum ist voll (16 von 16).","房间已满（16/16）。","ルームは満員です（16/16）。","A sala está cheia (16 de 16).","La stanza è piena (16 su 16)."],["Nombre de la sala","Room name","Nom du salon","Raumname","房间名称","ルーム名","Nome da sala","Nome della stanza"],["Contraseña","Password","Mot de passe","Passwort","密码","パスワード","Senha","Password"],["Sin contraseña: sala abierta","No password: open room","Sans mot de passe : salon ouvert","Ohne Passwort: offener Raum","不设密码：公开房间","パスワードなし：オープンルーム","Sem senha: sala aberta","Senza password: stanza aperta"],["Otro nombre","Another name","Un autre nom","Anderer Name","换个名字","別の名前","Outro nome","Un altro nome"],["🔒 Con contraseña","🔒 Password protected","🔒 Protégé par mot de passe","🔒 Mit Passwort","🔒 有密码","🔒 パスワードあり","🔒 Com senha","🔒 Con password"],["🌐 Abierta","🌐 Open","🌐 Ouvert","🌐 Offen","🌐 公开","🌐 オープン","🌐 Aberta","🌐 Aperta"],["Si esperabas a alguien, revisa que la contraseña sea la misma.","If you're expecting someone, check that the password is the same.","Si tu attends quelqu'un, vérifie que le mot de passe est le même.","Wenn du jemanden erwartest, prüfe, ob das Passwort gleich ist.","如果你在等人，请确认密码相同。","誰かを待っているなら、パスワードが同じか確認してね。","Se você espera alguém, confira se a senha é a mesma.","Se aspetti qualcuno, controlla che la password sia la stessa."],["Ese nombre de sala no es válido.","That room name isn't valid.","Ce nom de salon n'est pas valide.","Dieser Raumname ist ungültig.","该房间名称无效。","そのルーム名は無効です。","Esse nome de sala não é válido.","Quel nome di stanza non è valido."],["El anfitrión empieza la próxima pelea.","The host starts the next fight.","L'hôte lance le prochain combat.","Der Gastgeber startet den nächsten Kampf.","由房主开始下一场战斗。","次のバトルはホストが始めます。","O anfitrião começa a próxima luta.","L'host avvia il prossimo combattimento."],["⏳ Esperando al anfitrión… La pelea sigue cuando vuelva.","⏳ Waiting for the host… The fight goes on when they are back.","⏳ En attente de l'hôte… Le combat reprend à son retour.","⏳ Warte auf den Gastgeber… Der Kampf geht weiter, sobald er zurück ist.","⏳ 等待房主…房主回来后战斗继续。","⏳ ホストを待っています…戻るとバトルが続きます。","⏳ Esperando o anfitrião… A luta continua quando ele voltar.","⏳ In attesa dell'host… Lo scontro riprende al suo ritorno."],["El anfitrión salió de la sala.","The host left the room.","L'hôte a quitté le salon.","Der Gastgeber hat den Raum verlassen.","房主已离开房间。","ホストがルームを出ました。","O anfitrião saiu da sala.","L'host ha lasciato la stanza."],["El anfitrión terminó la pelea.","The host ended the fight.","L'hôte a terminé le combat.","Der Gastgeber hat den Kampf beendet.","房主结束了战斗。","ホストがバトルを終了しました。","O anfitrião encerrou a luta.","L'host ha terminato il combattimento."],["⏳ Conectando…","⏳ Connecting…","⏳ Connexion…","⏳ Verbinde…","⏳ 连接中…","⏳ 接続中…","⏳ Conectando…","⏳ Connessione…"],["✔ Conectado","✔ Connected","✔ Connecté","✔ Verbunden","✔ 已连接","✔ 接続済み","✔ Conectado","✔ Connesso"],["↪ Conectado por la sala","↪ Connected through the room","↪ Connecté via le salon","↪ Über den Raum verbunden","↪ 通过房间连接","↪ ルーム経由で接続","↪ Conectado pela sala","↪ Connesso tramite la stanza"],["✖ Sin conexión","✖ Not connected","✖ Pas de connexion","✖ Keine Verbindung","✖ 未连接","✖ 未接続","✖ Sem conexão","✖ Non connesso"],["Pelear juntos","Fight together","Combattre ensemble","Zusammen kämpfen","一起战斗","一緒に戦う","Lutar juntos","Combattere insieme"],["Luchadores en la pelea","Fighters in the fight","Combattants dans le combat","Kämpfer im Kampf","参战斗士","バトルのファイター数","Lutadores na luta","Lottatori nel combattimento"],["Los lugares libres los ocupan bots.","Bots fill the free spots.","Des bots prennent les places libres.","Freie Plätze übernehmen Bots.","空位由机器人补上。","空いた枠はボットが入ります。","Bots ocupam os lugares livres.","I posti liberi li occupano i bot."],["▶ Empezar pelea","▶ Start fight","▶ Lancer le combat","▶ Kampf starten","▶ 开始战斗","▶ バトル開始","▶ Começar luta","▶ Inizia combattimento"],["▶ Empezar otra pelea","▶ Start another fight","▶ Lancer un autre combat","▶ Neuen Kampf starten","▶ 再开一场","▶ もう一戦始める","▶ Começar outra luta","▶ Inizia un altro combattimento"],["Esperando que tus amigos se conecten…","Waiting for your friends to connect…","En attente de la connexion de tes amis…","Warte, bis sich deine Freunde verbinden…","正在等待好友连接…","友だちの接続を待っています…","Esperando seus amigos se conectarem…","In attesa che i tuoi amici si colleghino…"],["Listo. Cuando el anfitrión empiece, la pelea se abre sola.","Ready. When the host starts, the fight opens by itself.","Prêt. Quand l'hôte lance, le combat s'ouvre tout seul.","Bereit. Wenn der Gastgeber startet, öffnet sich der Kampf von selbst.","准备好了。房主开始后，战斗会自动打开。","準備完了。ホストが始めるとバトルが自動で開きます。","Pronto. Quando o anfitrião começar, a luta abre sozinha.","Pronto. Quando l'host inizia, il combattimento si apre da solo."],["Conectando con el anfitrión…","Connecting to the host…","Connexion à l'hôte…","Verbinde mit dem Gastgeber…","正在连接房主…","ホストに接続中…","Conectando ao anfitrião…","Connessione all'host…"],["Reglas", "Rules", "Règles", "Regeln", "规则", "ルール", "Regras", "Regole"],["Entrada libre", "Free entry", "Entrée libre", "Freier Eintritt", "自由加入", "自由参加", "Entrada livre", "Ingresso libero"], ["Por vidas", "By lives", "Par vies", "Nach Leben", "按生命", "ライフ制", "Por vidas", "A vite"],["Por tiempo", "By time", "Au temps", "Nach Zeit", "按时间", "時間制", "Por tempo", "A tempo"],["Vidas", "Lives", "Vies", "Leben", "生命", "ライフ", "Vidas", "Vite"],["Tiempo", "Time", "Temps", "Zeit", "时间", "時間", "Tempo", "Tempo"],["Se aplica en la próxima pelea.", "Applies from the next fight.", "S'applique au prochain combat.", "Gilt ab dem nächsten Kampf.", "下一场战斗生效。", "次の試合から反映されます。", "Vale a partir da próxima luta.", "Vale dal prossimo combattimento."],["👁 Modo espectador", "👁 Spectator mode", "👁 Mode spectateur", "👁 Zuschauermodus", "👁 观众模式", "👁 観戦モード", "👁 Modo espectador", "👁 Modalità spettatore"],["Tú", "You", "Toi", "Du", "你", "あなた", "Você", "Tu"],["Derribo", "Knockout", "K.-O.", "K. o.", "击倒", "KO", "Nocaute", "K.O."],["Ganaste la ronda", "You won the round", "Manche gagnée", "Runde gewonnen", "你赢得了本回合", "ラウンド勝利", "Você venceu a rodada", "Hai vinto il round"],["Ahora no se puede", "Not possible now", "Impossible pour le moment", "Gerade nicht möglich", "现在不可用", "今はできません", "Agora não dá", "Ora non si può"],["Compartiste el LIVE", "You shared the LIVE", "Tu as partagé le LIVE", "Du hast das LIVE geteilt", "你分享了 LIVE", "LIVE をシェアしました", "Você compartilhou a LIVE", "Hai condiviso la LIVE"],["Escribe tu nombre de espectador", "Type your viewer name", "Écris ton nom de spectateur", "Gib deinen Zuschauernamen ein", "输入你的观众名", "観戦者名を入力", "Escreva seu nome de espectador", "Scrivi il tuo nome da spettatore"],["Terminó la ronda", "The round is over", "La manche est finie", "Die Runde ist vorbei", "回合结束", "ラウンド終了", "A rodada terminou", "Il round è finito"],["Comenta algo o toca ❤ para entrar", "Comment or tap ❤ to join", "Commente ou touche ❤ pour entrer", "Kommentiere oder tippe ❤ zum Mitmachen", "评论或点击 ❤ 加入", "コメントか ❤ で参加", "Comente ou toque ❤ para entrar", "Commenta o tocca ❤ per entrare"],["Luchador: G S T Z E B C · Voto: 1 o 2", "Fighter: G S T Z E B C · Vote: 1 or 2", "Combattant : G S T Z E B C · Vote : 1 ou 2", "Kämpfer: G S T Z E B C · Stimme: 1 oder 2", "战士：G S T Z E B C · 投票：1 或 2", "ファイター：G S T Z E B C · 投票：1 か 2", "Lutador: G S T Z E B C · Voto: 1 ou 2", "Lottatore: G S T Z E B C · Voto: 1 o 2"],["Escribe P para lanzar tu poder", "Type P to use your power", "Écris P pour lancer ton pouvoir", "Schreib P für deine Kraft", "输入 P 释放技能", "P と書いてパワー発動", "Escreva P para usar seu poder", "Scrivi P per usare il potere"],["Esperas tu turno · escribe + para apoyar", "Waiting for your turn · type + to support", "Tu attends ton tour · écris + pour soutenir", "Du wartest · schreib + zum Anfeuern", "等待上场 · 输入 + 支持", "順番待ち · + で応援", "Esperando a vez · escreva + para apoiar", "Aspetti il turno · scrivi + per sostenere"],["Escribe + para apoyar a un luchador", "Type + to support a fighter", "Écris + pour soutenir un combattant", "Schreib +, um jemanden anzufeuern", "输入 + 支持一名战士", "+ と書いて応援", "Escreva + para apoiar um lutador", "Scrivi + per sostenere un lottatore"],["Toca ❤ para volver o escribe + para apoyar", "Tap ❤ to return or type + to support", "Touche ❤ pour revenir ou écris +", "Tippe ❤ zum Zurückkehren oder schreib +", "点击 ❤ 返回或输入 + 支持", "❤ で復帰、+ で応援", "Toque ❤ para voltar ou escreva + para apoiar", "Tocca ❤ per tornare o scrivi + per sostenere"],["Escribe un comentario…", "Write a comment…", "Écris un commentaire…", "Kommentar schreiben…", "写评论…", "コメントを書く…", "Escreva um comentário…", "Scrivi un commento…"],["Rosa", "Rose", "Rose", "Rose", "玫瑰", "バラ", "Rosa", "Rosa"],["Dona", "Donut", "Donut", "Donut", "甜甜圈", "ドーナツ", "Donut", "Ciambella"],["Sombrero", "Hat", "Chapeau", "Hut", "帽子", "帽子", "Chapéu", "Cappello"],["León", "Lion", "Lion", "Löwe", "狮子", "ライオン", "Leão", "Leone"],["Regalos", "Gifts", "Cadeaux", "Geschenke", "礼物", "ギフト", "Presentes", "Regali"],["Compartir", "Share", "Partager", "Teilen", "分享", "シェア", "Compartilhar", "Condividi"],["Tap tap", "Tap tap", "Tap tap", "Tap tap", "Tap tap", "Tap tap", "Tap tap", "Tap tap"],["Cambiar nombre", "Change name", "Changer de nom", "Name ändern", "更改名字", "名前を変更", "Mudar nome", "Cambia nome"],["Enviar", "Send", "Envoyer", "Senden", "发送", "送信", "Enviar", "Invia"]]);
const ARENA_MOBILE_DICTIONARY=new Map(ARENA_MOBILE_TRANSLATIONS.map(row=>[row[0],row]));
// v0.63: the same rows without their leading icon, for labels whose icon is drawn in its own span.
const ARENA_MOBILE_BARE_DICTIONARY=(()=>{const strip=v=>{const m=/^[^\p{L}\p{N}¡¿@!#(]+\s*(?=\S)/u.exec(v);return m?v.slice(m[0].length):v;};const map=new Map();
    for(const row of ARENA_MOBILE_TRANSLATIONS){const bare=strip(row[0]);if(bare!==row[0]&&bare&&!ARENA_MOBILE_DICTIONARY.has(bare)&&!map.has(bare))map.set(bare,row.map(strip));}return map;})();
// The game's own translator asks here first, so a whole mobile label is never translated word by word.
globalThis.arenaMobileExactRow=key=>ARENA_MOBILE_DICTIONARY.get(key)||ARENA_MOBILE_BARE_DICTIONARY.get(key)||null;
const arenaMobileI18nTextSource=new WeakMap(),arenaMobileI18nAttrSource=new WeakMap();
globalThis.arenaMobileSource=node=>{const state=arenaMobileI18nTextSource.get(node);return state&&state.output===node.nodeValue?state.source:undefined;};
function arenaMobileText(span,lang=currentLanguage){
    const source=String(span??'');const idx=ARENA_MOBILE_LANGUAGE_CODES.indexOf(lang);
    if(idx<=0)return source;
    const direct=ARENA_MOBILE_DICTIONARY.get(source);
    if(direct)return direct[idx];
    const value=source.trim(),row=ARENA_MOBILE_DICTIONARY.get(value)||ARENA_MOBILE_BARE_DICTIONARY.get(value);
    if(row){const i=source.indexOf(value);return source.slice(0,i)+row[idx]+source.slice(i+value.length);}
    if(value.includes(' · '))return value.split(' · ').map(part=>arenaMobileText(part,lang)).join(' · ');
    return typeof localizeText==='function'?localizeText(source,lang):source;
}
// Labels the mobile screens write themselves, already in one language, are written again when it changes.
function arenaMobileRefreshLanguage(){
    if(!document.getElementById('arenaGameTitle'))return;
    arenaRoomRender();arenaGameSyncFullscreenButton();arenaMobileNameSimulatedChat();
    if(typeof arenaRosterDrawSetup==='function')arenaRosterDrawSetup();
}
function arenaMobileLocalizeAll(){
    if(typeof document==='undefined')return;
    const roots=document.querySelectorAll('#arenaPortableSetup,#arenaMobileFloating,#arenaMobileEditBar,#arenaMobileFullscreenBar,#arenaPortableTestDrawer,#arenaMobileControlSettings,#arenaMobileDisplaySettings,#arenaMobileGestureGuide,#arenaMobileControlShelf,#arenaOperatorPopover [data-operator-panel="mobile"],#arenaProtaClassLabel,#arenaTikTokChatStatus,#arenaMobileTestFab,#arenaMobileMoreBtn,#arenaPortableGuideMenu,#arenaMobileMatchShortcut,#arenaPortableLaunch,#arenaMobileTestsShortcut,#arenaMobileModeShortcut,#arenaGameTitle,#arenaGamePause,#arenaGameOptions,#arenaGameRoster,#arenaGameResult,#arenaGameSpectating,#arenaGameRoom,#arenaGamePath,#arenaGameProgress,#arenaPlayTraining');
    for(const root of roots){
        const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;
        while((node=walker.nextNode())){
            if(node.parentElement?.closest('script,style,textarea,code,kbd,.arena-work-panel,.arena-game-logo b'))continue;
            let state=arenaMobileI18nTextSource.get(node);
            if(!state||state.output!==node.nodeValue){state={source:arenaTextSource(node),output:node.nodeValue};arenaMobileI18nTextSource.set(node,state);}
            const next=arenaMobileText(state.source);
            if(next!==node.nodeValue)node.nodeValue=next;state.output=next;
        }
        for(const el of [root,...root.querySelectorAll('*')]){
            if(el.closest('.arena-work-panel'))continue;
            let state=arenaMobileI18nAttrSource.get(el);
            if(!state){state={};arenaMobileI18nAttrSource.set(el,state);}
            for(const attribute of ['title','aria-label','aria-description','placeholder']){
                if(!el.hasAttribute(attribute))continue;
                const actual=el.getAttribute(attribute);
                if(!state[attribute]||state[attribute].output!==actual)state[attribute]={source:arenaAttributeSource(el,attribute),output:actual};
                const next=arenaMobileText(state[attribute].source);
                if(actual!==next)el.setAttribute(attribute,next);state[attribute].output=next;
            }
        }
    }
    if(typeof arenaViewerLanguage==='function')arenaViewerLanguage();
}
window.addEventListener('load',()=>arenaMobileLocalizeAll(),{once:true});
