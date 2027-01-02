// v1.118 · Opciones of Modo Juego. PolKent: three tabs, one line for each setting, few words and the explanation on the name.
// Every setting is one row of the table below; the rules of a fight live in the menu of Jugar ahora (mobile-roster.js).
const arenaOptionSlide=(key,label,help,factory,now,set,min=0,max=100)=>({kind:'slide',key,label,help,factory,now,set,min,max});
const arenaOptionSwitch=(key,label,help,factory,now,set)=>({kind:'switch',key,label,help,factory,now,set});
const arenaOptionPick=(key,label,help,factory,list,now,set)=>({kind:'pick',key,label,help,factory,list,now,set});
const arenaOptionButton=(key,label,help,text,run)=>({kind:'button',key,label,help,text,run});
const arenaOptionVolume=(key,label)=>arenaOptionSlide(key,label,{masterVolume:'volume',sfxVolume:'sfx',musicVolume:'music'}[key],ARENA_RUNTIME_DEFAULTS[key],()=>arenaRuntime[key],v=>{setArenaRuntimeOption(key,v);refreshArenaAudioVolume();});
const arenaOptionVoice=(key,label)=>arenaOptionSwitch(key,label,{echo:'narratorEcho',mega:'narratorMega'}[key],ARENA_NARRATOR_DEFAULTS[key],()=>arenaNarratorSettings[key],v=>setArenaNarratorOption(key,v));
const arenaOptionShown=(key,label,help,factory,now)=>arenaOptionSwitch(key,label,help,factory,now,v=>setCombatDisplayOption(key,v));
// A viewer and who plays by touch have no buttons on the screen to arrange.
const arenaOptionsStick=()=>arenaPortableProfile.touchMode==='joystick'&&arenaPortableProfile.mode!==ARENA_MOBILE_MODES.DIRECTOR;
// How many phrases the voice of one's own has, and what its files could not say.
function arenaOptionsVoiceNote(){const count=arenaPack.clips.size;return [arenaPack.note,count?arenaNarratorText('packCount').replace('{n}',String(count))+(arenaPack.voice?' '+arenaPack.voice:''):''].filter(Boolean).join(' ');}
let arenaOptionsTab='sound',arenaOptionsOpen=false,arenaOptionsTable=null;
function arenaOptionsRows(){
    const t=arenaMobileText,with_=(row,more)=>({...row,...more});
    return arenaOptionsTable||={
        sound:{label:'Sonido',icon:'🔊',basic:[
            arenaOptionVolume('masterVolume','Volumen'),arenaOptionVolume('musicVolume','Música'),
            arenaOptionSwitch('narrator','Narrador','narratorOn',true,()=>arenaPlayNarrator,v=>arenaPlaySetNarrator(v))
        ],more:[
            arenaOptionVolume('sfxVolume','Efectos'),
            {kind:'title',label:'Narrador'},
            arenaOptionSlide('volume','Volumen','narratorVolume',ARENA_NARRATOR_DEFAULTS.volume,()=>arenaNarratorSettings.volume,v=>setArenaNarratorOption('volume',v)),
            arenaOptionVoice('echo','Eco'),arenaOptionVoice('mega','Megáfono'),
            arenaOptionButton('voice','Voz','narratorVoice','Importar',()=>document.getElementById('arenaGameVoiceFiles').click()),
            with_(arenaOptionButton('voiceBack',()=>arenaPack.voice||t('Voz propia'),'','Quitar',()=>{void useArenaBuiltinVoice().then(arenaGameSyncOptions);}),{shown:()=>arenaPack.clips.size>0}),
            {kind:'note',key:'voiceNote',label:arenaOptionsVoiceNote,shown:()=>!!arenaOptionsVoiceNote()}
        ]},
        controls:{label:'Controles',icon:'🎮',basic:[
            with_(arenaOptionPick('touch','Control','touch',null,{joystick:'Joystick',touch:'Táctil'},()=>arenaPortableProfile.touchMode,v=>{
                arenaMobileSetTouchMode(v);const radio=document.querySelector('input[name="arenaPortableTouch"][value="'+v+'"]');if(radio)radio.checked=true;}),{shown:()=>document.body.classList.contains('touch-device')}),
            // v0.89: a short vibration on the joystick and the buttons (Android; iPhone Safari does not allow it, so there it is not offered).
            with_(arenaOptionSwitch('vibration','Vibrar','vibration',null,()=>arenaMobileVibration,v=>arenaMobileSetVibration(v)),{shown:()=>arenaMobileCanVibrate()||arenaMobileGamepadList().some(pad=>pad.vibrationActuator)}),
            with_(arenaOptionPick('keys','Teclado','keyScheme',null,{classic:'Clásico',dir:'Direccional'},()=>window.arenaKeySchemeValue(),v=>{setArenaKeyScheme(v);arenaGameBuildHelp();}),{shown:()=>!document.body.classList.contains('touch-device')}),
            with_(arenaOptionButton('keyBinds','Teclas','keyBinds','Cambiar',()=>arenaBindsShow('keys')),{shown:()=>!document.body.classList.contains('touch-device')}),
            with_(arenaOptionButton('padBinds','Mando','padBinds','Cambiar',()=>arenaBindsShow('pad')),{shown:()=>!document.body.classList.contains('touch-device')||arenaMobileGamepadList().length>0})
        ],more:[
            with_(arenaOptionButton('arrange','Botones','arrangeButtons','Acomodar',arenaGameArrangeButtons),{shown:arenaOptionsStick}),
            // v1.121 · PolKent: one switch for both modes, off from the factory.
            with_(arenaOptionSwitch('flip','Invertir los lados','flipSides',false,()=>arenaMobileFlipped,v=>arenaMobileSetFlipped(v)),{shown:()=>document.body.classList.contains('touch-device')}),
            with_(arenaOptionSlide('clear','Transparencia','clearButtons',0,arenaGameClearButtons,arenaGameSetClearButtons,0,70),{shown:arenaOptionsStick}),
            // v1.104: the action buttons aim by sliding (arenaMobileSlideButton in mobile-touch.js).
            with_(arenaOptionPick('aim','Apuntar','aimSlide','direct',{direct:'Directo',sling:'Resortera',off:'Apagado'},()=>arenaMobileAimMode,v=>arenaMobileSetAimMode(v)),{shown:arenaOptionsStick})
        ]},
        screen:{label:'Pantalla',icon:'👁',basic:[
            arenaOptionPick('resolution','Gráficos','resolution',null,{540:'Ahorro',720:'Normal',1080:'Detalle'},()=>String(arenaPortableProfile.resolution),v=>{
                arenaPortableResolution(v);const s=document.getElementById('arenaPortableResolution');if(s)s.value=v;}),
            arenaOptionPick('language','Idioma','language',null,LANGUAGE_LABELS,()=>currentLanguage,v=>{setLanguage(v);arenaGameSyncFullscreenButton();})
        ],more:[
            arenaOptionSwitch('zoom','Zoom','cameraNear',true,arenaGameCameraNear,arenaGameSetCameraNear),
            arenaOptionSlide('shake','Temblor','shake',ARENA_DEFAULT_SCREEN_SHAKE,()=>arenaScreenShake,v=>setArenaScreenShake(v)),
            arenaOptionPick('fps','FPS','fps',String(ARENA_RUNTIME_DEFAULTS.renderFps),{30:'30',60:'60'},()=>String(arenaRuntime.renderFps),v=>{
                setArenaRuntimeOption('renderFps',v);const s=document.getElementById('arenaPortableFps');if(s)s.value=v;}),
            // v1.50: the way back to the cabin (Hacer stream), only where there is one to open.
            with_(arenaOptionButton('pcMode','Modo PC','pcMode','Cambiar',()=>location.assign(arenaGamePcUrl())),{shown:()=>!!arenaGamePcUrl()}),
            {kind:'title',label:'Mostrar en la pelea'},
            arenaOptionShown('names','Nombres','names',true,()=>showFighterNames),
            arenaOptionShown('hpBars','Barras de vida','hpBars',true,()=>showFighterHpBars),
            arenaOptionShown('numbers','Números de daño','numbers',ARENA_START_DEFAULTS.combatNumbers,()=>showCombatNumbers),
            arenaOptionSwitch('bubbles','Globos de texto','speechBubbles',ARENA_ENGAGE_DEFAULTS.bubbles,()=>arenaEngageStored.bubbles,v=>setArenaEngageOption('bubbles',v)),
            arenaOptionShown('aimArrow','Flecha al apuntar','aimArrow',true,()=>showAimArrow)
        ]}
    };
}
const arenaOptionsAll=()=>Object.values(arenaOptionsRows()).flatMap(tab=>[...tab.basic,...tab.more]);
const arenaOptionsRow=key=>arenaOptionsAll().find(row=>row.key===key);
function arenaOptionsRowHTML(row){
    if(row.kind==='title')return '<h3 data-option-title></h3>';
    if(row.kind==='note')return '<p data-option="'+row.key+'" role="status"></p>';
    const control={slide:()=>'<input type="range" min="'+row.min+'" max="'+row.max+'" step="5">',switch:()=>'<button type="button" role="switch" class="arena-option-switch"></button>',
        pick:()=>'<button type="button" class="arena-option-pick"><i aria-hidden="true">◂</i><b></b><i aria-hidden="true">▸</i></button>',button:()=>'<button type="button" class="arena-option-run"></button>'}[row.kind]();
    return '<div class="arena-option" data-option="'+row.key+'"><span'+(row.help?' class="arena-help-name" data-arena-help="'+row.help+'"':'')+'></span>'+control+'</div>';
}
function arenaOptionsInstall(){
    const style=document.createElement('style');style.id='arenaOptionsStyle';style.textContent=ARENA_OPTIONS_CSS;document.head.appendChild(style);
    const sheet=document.createElement('section');sheet.id='arenaGameOptions';sheet.hidden=true;sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-labelledby','arenaGameOptionsTitle');sheet.setAttribute('data-no-translate','');
    const tabs=Object.entries(arenaOptionsRows());
    sheet.innerHTML='<div class="arena-game-sheet"><h2 id="arenaGameOptionsTitle"></h2><div class="arena-option-tabs" role="tablist">'
        +tabs.map(([id,tab])=>'<button type="button" role="tab" data-option-tab="'+id+'" aria-controls="arenaOptions-'+id+'"><i aria-hidden="true">'+tab.icon+'</i><span></span></button>').join('')+'</div><div class="arena-option-body">'
        +tabs.map(([id,tab])=>'<div id="arenaOptions-'+id+'" class="arena-option-panel" role="tabpanel"><div class="arena-option-rows">'+tab.basic.map(arenaOptionsRowHTML).join('')+'</div>'
            +'<button type="button" class="arena-option-more" aria-expanded="false"><span></span></button><div class="arena-option-rows" data-more>'+tab.more.map(arenaOptionsRowHTML).join('')+'</div></div>').join('')
        +'</div><div id="arenaBinds" class="arena-option-body" hidden></div><button type="button" id="arenaGameOptionsClose" class="arena-game-btn is-go"></button></div><input type="file" id="arenaGameVoiceFiles" multiple hidden>';
    document.body.append(sheet);
    sheet.querySelectorAll('[data-option-tab]').forEach(b=>b.onclick=()=>arenaOptionsShowTab(b.dataset.optionTab));
    sheet.querySelectorAll('.arena-option-more').forEach(b=>b.onclick=()=>{arenaOptionsOpen=!arenaOptionsOpen;arenaGameSyncOptions();});
    for(const node of sheet.querySelectorAll('.arena-option')){
        const row=arenaOptionsRow(node.dataset.option),control=node.lastElementChild,done=()=>arenaGameSyncOptions();
        if(row.kind==='slide')control.oninput=()=>{row.set(Number(control.value));done();};
        else if(row.kind==='switch')control.onclick=()=>{row.set(!row.now());done();};
        else if(row.kind==='button')control.onclick=()=>row.run();
        // The left half goes back and the right half forward, like the arrows; keys and the controller go forward.
        else control.onclick=event=>{const list=Object.keys(row.list),box=control.getBoundingClientRect(),step=event.detail&&event.clientX<box.left+box.width/2?-1:1;
            row.set(list[(list.indexOf(String(row.now()))+step+list.length)%list.length]);done();};
    }
    const files=document.getElementById('arenaGameVoiceFiles');
    files.onchange=()=>{void importArenaPack(files.files).then(()=>{files.value='';arenaGameSyncOptions();});};
    document.getElementById('arenaGameOptionsClose').onclick=()=>arenaBindsOpen?arenaBindsShow(''):arenaGameShowOptions(false);
    window.addEventListener('keydown',arenaBindsKey,true);
    sheet.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();arenaGameShowOptions(false);}});
}
function arenaOptionsShowTab(id){arenaOptionsTab=id;arenaOptionsOpen=false;arenaGameSyncOptions();document.querySelector('#arenaGameOptions .arena-option-body').scrollTop=0;}
function arenaGameShowOptions(show){
    const sheet=document.getElementById('arenaGameOptions');if(!sheet)return;
    // v1.105 · PolKent: Avanzados is always closed when coming in.
    if(arenaBindsOpen)arenaBindsShow('');
    sheet.hidden=!show;if(show){arenaOptionsShowTab(arenaOptionsTab);void loadArenaPack().then(arenaGameSyncOptions);}
    arenaGameApplyShell();requestAnimationFrame(arenaMobileSyncOverlayNavigation);
    if(show)document.getElementById('arenaGameOptionsClose').focus({preventScroll:true});
    else if(arenaPortableSetupOpen){arenaPortableSyncSetupFields({keepDraft:true});arenaGameSyncRules(document.getElementById('arenaPortableRules'));document.getElementById('arenaPortableOptions')?.focus({preventScroll:true});}
}
function arenaGameSyncOptions(){
    document.documentElement.style.setProperty('--arena-button-opacity',String(1-arenaGameClearButtons()/100));
    const sheet=document.getElementById('arenaGameOptions');if(!sheet||sheet.hidden)return;
    const write=(node,text)=>{if(node.textContent!==text)node.textContent=text;},t=arenaMobileText,name=row=>typeof row.label==='function'?row.label():t(row.label);
    write(document.getElementById('arenaGameOptionsTitle'),t(arenaBindsOpen?ARENA_BINDS[arenaBindsOpen].title:'Opciones'));write(document.getElementById('arenaGameOptionsClose'),t('Listo'));
    for(const [id,tab] of Object.entries(arenaOptionsRows())){
        const button=sheet.querySelector('[data-option-tab='+id+']'),panel=document.getElementById('arenaOptions-'+id),on=id===arenaOptionsTab;
        write(button.lastElementChild,t(tab.label));button.setAttribute('aria-selected',String(on));panel.hidden=!on;panel.setAttribute('aria-label',t(tab.label));
        const more=panel.querySelector('.arena-option-more'),shown=tab.more.filter(row=>!row.shown||row.shown());
        write(more.firstElementChild,t('Avanzados'));more.hidden=!shown.length;more.setAttribute('aria-expanded',String(arenaOptionsOpen));panel.querySelector('[data-more]').hidden=!arenaOptionsOpen;
        // A gold number: how many of them are not the factory ones.
        const changes=shown.filter(row=>row.factory!=null&&String(row.now())!==String(row.factory)).length;
        if(changes)more.dataset.changes=String(changes);else delete more.dataset.changes;
        const titles=panel.querySelectorAll('[data-option-title]');let title=0;
        for(const row of [...tab.basic,...tab.more]){
            if(row.kind==='title'){write(titles[title++],t(row.label));continue;}
            const node=panel.querySelector('[data-option='+row.key+']');node.hidden=!!row.shown&&!row.shown();if(node.hidden)continue;
            if(row.kind==='note'){write(node,name(row));continue;}
            const control=node.lastElementChild,label=name(row);write(node.firstElementChild,label);control.setAttribute('aria-label',label);
            if(row.kind==='button')write(control,t(row.text));
            else if(row.kind==='switch')control.setAttribute('aria-checked',String(!!row.now()));
            else if(row.kind==='pick'){const value=t(row.list[row.now()]??'');write(control.children[1],value);control.setAttribute('aria-label',label+': '+value);}
            else{const now=row.now();if(Number(control.value)!==now)control.value=String(now);control.style.setProperty('--at',(now-row.min)/(row.max-row.min)*100+'%');}
        }
        if(on)arenaRulesFitText(panel.querySelectorAll('.arena-option>span,.arena-option-pick b,.arena-option-run'));
    }
    arenaRulesFitText(sheet.querySelectorAll('.arena-option-tabs span'));
}
// v1.119 · PolKent: every key and every button of the controller can be changed. One row for each move, with two places; the
// place touched waits for the new key or button. The tables are ARENA_KEY_DEFAULTS (engine) and ARENA_MOBILE_PAD_DEFAULTS.
const ARENA_BINDS_NAMES=Object.freeze({up:'Arriba',left:'Izquierda',down:'Abajo',right:'Derecha',jump:'Salto',attack:'Golpe',hitUp:'Golpe ↑',hitLeft:'Golpe ←',hitDown:'Golpe ↓',hitRight:'Golpe →',special:'Especial',guard:'Defensa',grab:'Agarre',dash:'Dash'});
const ARENA_BINDS=Object.freeze({
    keys:{title:'Teclas',hint:'Toca un cuadro y pulsa la tecla nueva.',list:()=>arenaKeyBinds[arenaKeyScheme],label:name=>name?arenaKeyLabel(name):'',set:setArenaKeyBind,reset:resetArenaKeyBinds},
    pad:{title:'Mando',hint:'Toca un cuadro y pulsa el botón nuevo del mando.',list:()=>arenaMobilePadBinds,label:arenaMobilePadLabel,set:arenaMobileSetPadBind,reset:arenaMobileResetPadBinds}
});
let arenaBindsOpen='',arenaBindsWait=null;
function arenaBindsShow(kind){
    const box=document.getElementById('arenaBinds'),sheet=document.getElementById('arenaGameOptions'),from=arenaBindsOpen;
    arenaBindsStop();arenaBindsOpen=kind;sheet.classList.toggle('is-binding',!!kind);box.hidden=!kind;
    if(!kind){box.replaceChildren();arenaGameSyncOptions();arenaGameBuildHelp();sheet.querySelector('[data-option='+(from==='pad'?'padBinds':'keyBinds')+']>button')?.focus({preventScroll:true});return;}
    const set=ARENA_BINDS[kind],t=text=>escapeHTML(arenaMobileText(text));
    box.innerHTML='<p role="status"></p><div class="arena-option-rows">'+Object.keys(set.list()).map(action=>'<div class="arena-option"><span>'+t(ARENA_BINDS_NAMES[action])+'</span><div class="arena-bind">'
        +[0,1].map(slot=>'<button type="button" data-bind="'+action+'" data-slot="'+slot+'"></button>').join('')+'</div></div>').join('')+'</div><button type="button" class="arena-option-more" data-bind-reset><span>'+t('Como venían')+'</span></button>';
    box.scrollTop=0;
    box.querySelectorAll('[data-bind]').forEach(button=>button.onclick=()=>arenaBindsAsk(button));
    box.querySelector('[data-bind-reset]').onclick=()=>{arenaBindsStop();set.reset();arenaBindsSync();};
    arenaGameSyncOptions();arenaBindsSync();box.querySelector('[data-bind]').focus({preventScroll:true});
}
function arenaBindsSync(text=''){
    if(!arenaBindsOpen)return;
    const box=document.getElementById('arenaBinds'),set=ARENA_BINDS[arenaBindsOpen],list=set.list();
    box.querySelector('p').textContent=arenaMobileText(text||(arenaBindsOpen==='pad'&&!arenaMobileGamepadList().length?'Conecta un mando y pulsa un botón.':set.hint));
    for(const button of box.querySelectorAll('[data-bind]')){
        const on=arenaBindsWait?.button===button,value=set.label(list[button.dataset.bind][button.dataset.slot]);
        button.textContent=on?'…':value||'—';button.classList.toggle('is-waiting',on);
        button.setAttribute('aria-label',arenaMobileText(ARENA_BINDS_NAMES[button.dataset.bind])+': '+(value||'—'));
    }
    arenaRulesFitText(box.querySelectorAll('.arena-option>span,.arena-bind button'));
}
function arenaBindsStop(){arenaBindsWait=null;arenaMobilePadAsk(null);}
function arenaBindsAsk(button){
    const again=arenaBindsWait?.button===button;arenaBindsStop();
    if(!again){arenaBindsWait={button};if(arenaBindsOpen==='pad')arenaMobilePadAsk(arenaBindsTake);}
    arenaBindsSync();
}
// A key or a button that cannot be used says so and goes on waiting for another.
function arenaBindsTake(value){
    const button=arenaBindsWait?.button;if(!button)return;
    const done=ARENA_BINDS[arenaBindsOpen].set(button.dataset.bind,Number(button.dataset.slot),value);
    if(done)arenaBindsStop();else if(arenaBindsOpen==='pad')arenaMobilePadAsk(arenaBindsTake);
    arenaBindsSync(done?'':'Esa no se puede usar. Prueba otra.');
}
function arenaBindsKey(event){
    if(!arenaBindsWait||event.repeat)return;
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();arenaBindsStop();arenaBindsSync();return;}
    if(arenaBindsOpen!=='keys')return;
    event.preventDefault();event.stopImmediatePropagation();arenaBindsTake(arenaKeyName(event));
}
const ARENA_OPTIONS_CSS=`#arenaGameOptions [hidden]{display:none!important}
#arenaGameOptions .arena-game-sheet{box-sizing:border-box;width:min(94vw,420px);height:min(calc(100dvh - 32px),830px);grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr) auto;overflow:hidden}
#arenaGameOptions h2{margin:0}
.arena-option-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.arena-option-tabs button{box-sizing:border-box;min-width:0;min-height:62px;display:grid;gap:4px;place-items:center;align-content:center;padding:6px 2px 4px;border:2px solid var(--g-ink);background:#2f2b3d;color:#efe6d2;font:400 20px/1 "Jersey 15",system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.arena-option-tabs i{font-style:normal;font-size:24px;line-height:1}.arena-option-tabs span{max-width:100%;white-space:nowrap;overflow:hidden}
.arena-option-tabs [aria-selected=true]{background:var(--g-gold);color:#1a1206}.arena-option-tabs [aria-selected=true] .aic{color:#1a1206}
/* A glow at the bottom edge while there is more below; the cover travels with the rows and hides it at the end. */
.arena-option-body{--sheet:#1d1a27;min-height:0;overflow-y:auto;overscroll-behavior:contain;background:linear-gradient(transparent,var(--sheet) 60%) bottom/100% 52px no-repeat local,linear-gradient(transparent,#e9b04a59) bottom/100% 26px no-repeat scroll}
.arena-option-panel,.arena-option-rows{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;min-width:0}.arena-option-panel{gap:10px}
.arena-option{display:grid;grid-template-columns:minmax(0,1fr) 150px;gap:10px;align-items:center;min-height:48px;border-bottom:1px solid #37324a;font-size:22px;line-height:1}
.arena-option>span{min-width:0;white-space:nowrap;overflow:hidden;padding:6px 0}
#arenaGameOptions .arena-help-name{width:fit-content;max-width:100%;box-sizing:border-box}
.arena-option>button{box-sizing:border-box;min-width:0;min-height:38px;border:2px solid var(--g-ink);background:#2f2b3d;color:var(--g-gold-lit);font:400 20px/1 "Jersey 15",system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.arena-option>.arena-option-run{background:#3a3450;color:#efe6d2;white-space:nowrap;overflow:hidden;padding:0 6px}
.arena-option-pick{display:grid;grid-template-columns:20px minmax(0,1fr) 20px;align-items:center;padding:0 5px}.arena-option-pick i{font:400 15px/1 system-ui,sans-serif;color:var(--g-ember)}.arena-option-pick b{font-weight:400;white-space:nowrap;overflow:hidden}
.arena-option>.arena-option-switch{justify-self:end;position:relative;width:60px;min-height:32px;background:#3a3450}
.arena-option-switch:before{content:"";position:absolute;inset:-6px 0}.arena-option-switch:after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;background:#8f86a5}
.arena-option>.arena-option-switch[aria-checked=true]{background:var(--g-gold)}.arena-option-switch[aria-checked=true]:after{left:auto;right:3px;background:#1a1206}
.arena-option input{-webkit-appearance:none;appearance:none;width:100%;min-width:0;height:44px;margin:0;background:none;cursor:pointer;touch-action:pan-y}
.arena-option input::-webkit-slider-runnable-track{height:8px;background:linear-gradient(90deg,var(--g-gold) var(--at),#4a4358 var(--at))}.arena-option input::-moz-range-track{height:8px;background:linear-gradient(90deg,var(--g-gold) var(--at),#4a4358 var(--at))}
.arena-option input::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;margin-top:-7px;border:0;border-radius:50%;background:var(--g-gold)}.arena-option input::-moz-range-thumb{width:22px;height:22px;border:0;border-radius:50%;background:var(--g-gold)}
.arena-option-more{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 12px;border:2px solid #4a4358;background:#262233;color:var(--g-gold-lit);font:400 22px/1 "Jersey 15",system-ui,sans-serif;text-align:left;cursor:pointer}
.arena-option-more span{flex:1}.arena-option-more:after{content:"▾";font:20px/1 system-ui,sans-serif}.arena-option-more[aria-expanded=true]{border-color:var(--g-gold)}.arena-option-more[aria-expanded=true]:after{content:"▴"}
.arena-option-more[data-changes]:before{content:attr(data-changes);order:1;min-width:20px;padding:1px 4px;background:var(--g-gold);color:#1a1206;font:800 13px/18px system-ui,sans-serif;text-align:center}.arena-option-more:after{order:2}
#arenaGameOptions.is-binding :is(.arena-option-tabs,.arena-option-body:not(#arenaBinds)){display:none}#arenaGameOptions.is-binding .arena-game-sheet{grid-template-rows:auto minmax(0,1fr) auto}
#arenaBinds p{margin:0 0 6px;font:15px/1.35 system-ui,sans-serif;color:#d8cba8}#arenaBinds .arena-option-more{width:100%;margin-top:12px}#arenaBinds .arena-option-more:after{content:"↺"}
.arena-bind{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.arena-bind button{box-sizing:border-box;min-width:0;min-height:44px;padding:0 4px;border:2px solid var(--g-ink);background:#2f2b3d;color:var(--g-gold-lit);font:400 20px/1 "Jersey 15",system-ui,sans-serif;white-space:nowrap;overflow:hidden;cursor:pointer}.arena-bind .is-waiting{background:var(--g-gold);color:#1a1206}
.arena-option-rows h3{margin:0;padding:12px 0 2px;font:400 20px/1 "Jersey 15",system-ui,sans-serif;color:var(--g-gold)}.arena-option-rows p{margin:6px 0;font:13px/1.35 system-ui,sans-serif;color:#b3a991}
#arenaGameOptions :is(button,input):focus-visible{outline:3px solid #fff4d6;outline-offset:-2px}
#arenaGameOptions #arenaGameOptionsClose{position:static;box-shadow:none}
/* Lying down: the tabs at the left and the settings in two columns, so nearly everything is seen at once. */
@media (orientation:landscape) and (min-aspect-ratio:5/4){#arenaGameOptions .arena-game-sheet{width:min(94vw,820px);height:min(calc(100dvh - 16px),560px);padding:12px;gap:8px 18px;grid-template-columns:150px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto}#arenaGameOptions h2{font-size:32px;text-align:left}
.arena-option-tabs{grid-template-columns:minmax(0,1fr);align-content:start}.arena-option-tabs button{min-height:46px;grid-template-columns:28px minmax(0,1fr);justify-items:start;padding:4px 10px}.arena-option-body{grid-column:2;grid-row:1/span 2}#arenaGameOptions #arenaGameOptionsClose{grid-column:1/-1}
.arena-option-rows{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:22px}.arena-option-rows :is(h3,p){grid-column:1/-1}.arena-option{min-height:42px;grid-template-columns:minmax(0,1fr) 132px}.arena-option-more{min-height:38px}#arenaGameOptions #arenaGameOptionsClose{min-height:46px;font-size:26px}#arenaGameOptions.is-binding .arena-game-sheet{grid-template-columns:minmax(0,1fr)}#arenaGameOptions.is-binding #arenaBinds{grid-column:1;grid-row:auto}}`;
arenaLinkUp({near:arenaGameCameraNear});
