// Touch-first controls and a movable test panel for the standalone phone edition.
// Desktop/OBS retains its own controls; this adapter never changes combat rules.
const ARENA_MOBILE_TAP_GAP=325;
const ARENA_MOBILE_LAYOUT_KEY='arenaLiveMobileButtonsV2';
const ARENA_MOBILE_LAYOUT_LEGACY_KEY='arenaLiveMobileButtonsV1';
// Two-handed Gameboy layout: analog left, power/jump/attack on a staggered right cluster.
const arenaMobileLayoutDefaults=Object.freeze({touchJoystick:[15,50],arenaMobilePower:[60,74],arenaMobileJump:[75,22],arenaMobileAttack:[90,74],arenaMobileGuard:[45,22]});
const arenaMobileRC2Defaults={touchJoystick:[14,50],arenaMobilePower:[58,70],arenaMobileJump:[74,30],arenaMobileAttack:[88,70],arenaMobileGuard:[-1,-1]};
const arenaMobileLegacyDefaults={touchJoystick:[13,50],arenaMobilePower:[46,50],arenaMobileJump:[67,50],arenaMobileAttack:[89,50],arenaMobileGuard:[-1,-1]};
let arenaMobileLayout={size:70,points:Object.fromEntries(Object.entries(arenaMobileLayoutDefaults).map(([k,v])=>[k,[...v]]))};
let arenaMobileEditing=false;
const ARENA_MOBILE_MODE_LAYOUT_KEY='arenaLiveMobileModeLayoutsV1';
let arenaMobileLayouts={player:arenaMobileLayout,director:null};
function arenaMobileCloneLayout(source=arenaMobileLayout){
    return {size:source.size,points:Object.fromEntries(Object.entries(source.points).map(([id,p])=>[id,[...p]]))};
}
function arenaMobileModeKey(){return arenaPortableProfile.mode===ARENA_MOBILE_MODES.DIRECTOR?'director':'player';}
function arenaMobileLoadModeLayout(){
    try{
        const saved=JSON.parse(localStorage.getItem(ARENA_MOBILE_MODE_LAYOUT_KEY)||'null');
        for(const mode of ['player','director']){
            const layout=saved?.[mode];
            if(!layout||!Number.isFinite(layout.size))continue;
            const points={};
            for(const id of Object.keys(arenaMobileLayoutDefaults)){
                const p=layout.points?.[id];
                points[id]=Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
                    ?[Math.max(7,Math.min(93,p[0])),Math.max(8,Math.min(95,p[1]))]
                    :[...arenaMobileLayoutDefaults[id]];
            }
            arenaMobileLayouts[mode]={size:Math.max(56,Math.min(94,layout.size)),points};
        }
    }catch(_){}
    arenaMobileLayouts.director??=arenaMobileCloneLayout(arenaMobileLayouts.player);
}
function arenaMobileSwitchLayout(){
    if(arenaMobileEditing){arenaMobileEditing=false;document.dispatchEvent(new Event('arena-touch-disable'));}
    if(!arenaMobileLayouts.director)arenaMobileLoadModeLayout();
    arenaMobileLayout=arenaMobileLayouts[arenaMobileModeKey()];
    arenaMobileApplyLayout();
}

try{
    const current=JSON.parse(localStorage.getItem(ARENA_MOBILE_LAYOUT_KEY)||'null');
    const legacy=current?null:JSON.parse(localStorage.getItem(ARENA_MOBILE_LAYOUT_LEGACY_KEY)||'null');
    // Old default positions were widely spaced and often clipped the buttons.
    // Migrate ONLY user-customized coordinates; preserve their size preference.
    const saved=current||legacy;
    if(saved&&Number.isFinite(saved.size))arenaMobileLayout.size=Math.max(56,Math.min(94,saved.size));
    for(const [id,p] of Object.entries(saved?.points||{})){
        if(!Object.hasOwn(arenaMobileLayoutDefaults,id)||!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))continue;
        const isOldDefault=(!current&&arenaMobileLegacyDefaults[id].every((n,i)=>Math.abs(n-p[i])<0.5))||
            (!!current&&arenaMobileRC2Defaults[id].every((n,i)=>Math.abs(n-p[i])<0.5));
        if(!isOldDefault)arenaMobileLayout.points[id]=[Math.max(7,Math.min(93,p[0])),Math.max(8,Math.min(95,p[1]))];
    }
}catch(_){}
const ARENA_MOBILE_HOLD_MS=460;
const ARENA_MOBILE_SWIPE_PX=34;
const arenaMobileTouchState={pointerId:null,startX:0,startY:0,x:0,y:0,startedAt:0,moved:false,tapCount:0,lastTapAt:0,lastTapX:0,lastTapY:0,jumpRetry:null};
const arenaMobileActionState={pointerId:null,startX:0,startY:0,x:0,y:0,startedAt:0,moved:false,special:false,hold:null,aim:'forward',struck:false};
function arenaMobileClaimTouchContact(e){const ids=window.ArenaMobileContacts||(window.ArenaMobileContacts=new Set());if(ids.has(e.pointerId))return true;if(ids.size>=5)return false;ids.add(e.pointerId);return true;}
function arenaMobileReleaseTouchContact(e){window.ArenaMobileContacts?.delete(e.pointerId);}
function arenaMobileCurrentAim(){return arenaAttackAim(window.ArenaMobileJoystickAim);}
const ARENA_MOBILE_TEST_PREFS_KEY='arenaLiveMobileTestPanelV2';
const arenaMobileTestState={open:false,active:'arenaPanelPowers',position:null,transparency:0,drag:null};
try {
    const saved=JSON.parse(localStorage.getItem(ARENA_MOBILE_TEST_PREFS_KEY)||'null');
    // v0.71: the transparency slider is no longer shown, so the panel always opens solid.
    if(saved?.position&&Number.isFinite(saved.position.x)&&Number.isFinite(saved.position.y))
        arenaMobileTestState.position={x:Math.min(1,Math.max(0,saved.position.x)),y:Math.min(1,Math.max(0,saved.position.y))};
} catch (_) {}
function arenaMobileSaveTestPrefs(){
    try {localStorage.setItem(ARENA_MOBILE_TEST_PREFS_KEY,JSON.stringify({
        transparency:arenaMobileTestState.transparency,position:arenaMobileTestState.position
    }));} catch (_) {}
}
function arenaMobileApplyTestOpacity(){
    const drawer=document.getElementById('arenaPortableTestDrawer');
    if(!drawer)return;
    // Preserve full text/controls legibility; only the drawer backdrop fades.
    drawer.style.setProperty('--arena-tests-opacity','1');
    drawer.style.setProperty('--arena-tests-background-alpha',String(1-arenaMobileTestState.transparency/100));
    const input=document.getElementById('arenaPortableTestTransparency');
    if(input){input.value=String(arenaMobileTestState.transparency);input.setAttribute('aria-valuetext',arenaMobileTestState.transparency+'% de transparencia');}
    const label=document.getElementById('arenaPortableTransparencyValue');
    if(label)label.textContent=arenaMobileTestState.transparency+'%';
}
function arenaMobileTestSurface(){
    const fullscreen=document.fullscreenElement;
    if(fullscreen?.matches?.('#card-9x16,#card-16x9'))return fullscreen.getBoundingClientRect();
    if(document.documentElement.classList.contains('arena-mobile-theater'))return document.getElementById(monitorFocus==='16:9'?'card-16x9':'card-9x16').getBoundingClientRect();
    return {left:0,top:0,width:window.innerWidth,height:window.innerHeight};
}
function arenaMobileTestLimits(drawer){
    const rect=drawer.getBoundingClientRect(),surface=arenaMobileTestSurface();
    const maxX=Math.max(0,surface.width-rect.width-6);
    let maxY=Math.max(0,surface.height-rect.height-6);
    const rail=document.getElementById('arenaStreamerSkillsDock');
    if(rail&&getComputedStyle(rail).display!=='none'){
        const box=rail.getBoundingClientRect();
        if(box.height>=30&&box.top>=surface.top&&box.top<surface.top+surface.height)
            maxY=Math.min(maxY,Math.max(0,box.top-surface.top-rect.height-7));
    }
    return {surface,maxX,maxY};
}
function arenaMobilePlaceTestPanel(){
    const drawer=document.getElementById('arenaPortableTestDrawer'),position=arenaMobileTestState.position;
    if(!drawer||!position||drawer.hidden||arenaMobileTestState.drag)return;
    const rect=drawer.getBoundingClientRect();
    if(rect.width<40||rect.height<20)return;
    const {maxX,maxY}=arenaMobileTestLimits(drawer);
    const x=Math.round(6+Math.max(0,maxX-6)*position.x);
    const y=Math.round(6+Math.max(0,maxY-6)*position.y);
    arenaMobileSetTestPosition(drawer,x,y);
}
function arenaMobileSetTestPosition(drawer,x,y){
    drawer.classList.add('is-positioned');
    drawer.style.setProperty('left',Math.round(x)+'px','important');
    drawer.style.setProperty('top',Math.round(y)+'px','important');
    drawer.style.setProperty('bottom','auto','important');
}
function arenaMobileBindPanelDrag(handle,{start,move,end}){
    let pointer=null;
    handle.addEventListener('pointerdown',event=>{
        if(event.button!==0||event.target.closest('button,input,label,select'))return;
        pointer=event.pointerId;start(event);
        try{handle.setPointerCapture(pointer);}catch(_){}
        handle.classList.add('is-dragging');event.preventDefault();
    });
    handle.addEventListener('pointermove',event=>{
        if(pointer!==event.pointerId)return;
        move(event);event.preventDefault();
    });
    const release=event=>{
        if(pointer!==event.pointerId)return;
        pointer=null;handle.classList.remove('is-dragging');end?.(event);
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(type,release);
}
function arenaMobileInstallTestDragging(drawer){
    const head=drawer.querySelector('#arenaPortableTestHead');
    arenaMobileBindPanelDrag(head,{
        start(event){
            const surface=arenaMobileTestSurface(),rect=drawer.getBoundingClientRect();
            arenaMobileTestState.drag={startX:event.clientX,startY:event.clientY,x:rect.left-surface.left,y:rect.top-surface.top};
        },
        move(event){
            const drag=arenaMobileTestState.drag,{maxX,maxY}=arenaMobileTestLimits(drawer);
            const x=Math.min(maxX,Math.max(6,drag.x+event.clientX-drag.startX));
            const y=Math.min(maxY,Math.max(6,drag.y+event.clientY-drag.startY));
            arenaMobileSetTestPosition(drawer,x,y);
            arenaMobileTestState.position={x:maxX>6?(x-6)/(maxX-6):0,y:maxY>6?(y-6)/(maxY-6):0};
        },
        end(){arenaMobileTestState.drag=null;arenaMobileSaveTestPrefs();}
    });
    drawer.querySelector('#arenaPortableTestTransparency').addEventListener('input',event=>{
        arenaMobileTestState.transparency=Math.min(100,Math.max(0,Number(event.target.value)||0));
        arenaMobileApplyTestOpacity();
        arenaMobileSaveTestPrefs();
    });
    arenaMobileApplyTestOpacity();
}
function arenaMobileActor(){
    return fighters.find(f=>f.isStreamer&&!f.eliminated)||null;
}
function arenaMobileCanControl(){
    return !arenaMobileEditing&&arenaPortableProfile.mode===ARENA_MOBILE_MODES.PLAYER&&!arenaPortableSetupOpen&&!isGamePaused&&!isSettingsOpen&&gameState==='COMBAT'&&streamerManualControl&&!!arenaMobileActor();
}
function arenaMobileClearDirections(){
    keys.a=false;keys.d=false;keys.w=false;keys.s=false;
}
function arenaMobileClearHold(){const a=arenaMobileActionState;if(a.hold!==null){clearTimeout(a.hold);a.hold=null;}}
function arenaMobileClearRetry(){if(arenaMobileTouchState.jumpRetry!==null){clearTimeout(arenaMobileTouchState.jumpRetry);arenaMobileTouchState.jumpRetry=null;}}
function arenaMobileResetAction(){arenaMobileClearHold();const a=arenaMobileActionState;if(a.pointerId!==null)arenaMobileReleaseTouchContact({pointerId:a.pointerId});if(a.struck&&typeof arenaProtaAttackRelease==='function')arenaProtaAttackRelease('forward');a.pointerId=null;a.moved=false;a.special=false;a.struck=false;a.aim='forward';}
function arenaMobileResetTouch(){
    if(arenaMobileTouchState.pointerId!==null)arenaMobileReleaseTouchContact({pointerId:arenaMobileTouchState.pointerId});
    arenaMobileTouchState.pointerId=null;arenaMobileResetAction();arenaMobileClearDirections();
    document.querySelectorAll('.arena-mobile-contact').forEach(n=>n.hidden=true);
}
function arenaMobileSecondJump(){
    arenaMobileClearRetry();
    const deadline=performance.now()+430;
    const attempt=()=>{
        arenaMobileTouchState.jumpRetry=null;
        if(!arenaMobileCanControl())return;
        const fighter=arenaMobileActor();
        if(!fighter||fighter.jumpsLeft<=0)return;
        if(fighter.doubleJumpCooldown>0 && performance.now()<deadline){
            arenaMobileTouchState.jumpRetry=setTimeout(attempt,35);return;
        }
        if(activeMode==='iso')performIsometricJump(fighter,true);
        else if(!fighter.onGround)triggerManualJump();
    };
    attempt();
}
function arenaMobileJumpTap(x=0,y=0){
    const st=arenaMobileTouchState,now=performance.now();
    if(now-st.lastTapAt<=ARENA_MOBILE_TAP_GAP&&Math.hypot(x-st.lastTapX,y-st.lastTapY)<65)st.tapCount++;
    else st.tapCount=1;
    st.lastTapAt=now;st.lastTapX=x;st.lastTapY=y;
    if(st.tapCount===1){triggerManualJump();if(navigator.vibrate)navigator.vibrate(8);}
    else {st.tapCount=0;arenaMobileSecondJump();if(navigator.vibrate)navigator.vibrate([12,35,12]);}
}
function arenaMobileTouchPoint(view,x,y){
    const dot=view.querySelector('.arena-mobile-contact');
    if(!dot)return;
    const rect=view.getBoundingClientRect();
    dot.hidden=false;dot.style.left=(x-rect.left)+'px';dot.style.top=(y-rect.top)+'px';
}
// Táctil total: both thumbs work at the same time, with separate pointer IDs.
// Left half steers; right half provides instant jump, swipe attack and hold power.
function arenaMobileTouchStart(event){
    if(event.pointerType==='mouse'||!arenaMobileCanControl())return;
    if(event.target instanceof Element&&event.target.closest('button,input,select,textarea,summary,a,dialog,#touchControlDock,#arenaPortableSetup,#arenaMobileFloating,#arenaHeaderActions,#arenaOperatorPopover,#arenaPortableTestDrawer,.arena-onboarding'))return;
    if(arenaPortableProfile.touchMode!=='touch')return;
    event.preventDefault();event.stopImmediatePropagation();
    if(!arenaMobileClaimTouchContact(event))return;
    const view=event.currentTarget,rect=view.getBoundingClientRect();
    if(event.clientX-rect.left>=rect.width*.53){
        const a=arenaMobileActionState;if(a.pointerId!==null){arenaMobileReleaseTouchContact(event);return;}
        a.pointerId=event.pointerId;a.startX=a.x=event.clientX;a.startY=a.y=event.clientY;
        a.startedAt=performance.now();a.moved=false;a.special=false;a.struck=false;a.aim='forward';
        a.hold=setTimeout(()=>{
            a.hold=null;
            if(a.pointerId===event.pointerId&&(!a.moved||a.aim!=='forward')&&arenaMobileCanControl()){
                a.special=true;
                if(triggerProtagonistSpecialAttack(a.aim)&&navigator.vibrate)navigator.vibrate(16);
            }
        },ARENA_MOBILE_HOLD_MS);
    }else{
        const st=arenaMobileTouchState;if(st.pointerId!==null){arenaMobileReleaseTouchContact(event);return;}
        st.pointerId=event.pointerId;st.startX=st.x=event.clientX;st.startY=st.y=event.clientY;
        st.startedAt=performance.now();st.moved=false;
        arenaMobileTouchPoint(view,st.x,st.y);
    }
    try{view.setPointerCapture(event.pointerId);}catch(_){}
}
function arenaMobileTouchMove(event){
    if(arenaMobileActionState.pointerId===event.pointerId){
        event.preventDefault();event.stopImmediatePropagation();
        const a=arenaMobileActionState;a.x=event.clientX;a.y=event.clientY;
        const dx=a.x-a.startX,dy=a.y-a.startY;
        if(Math.hypot(dx,dy)>20)a.aim=arenaSpecialAim(arenaAimFromVector(dx,dy));
        if(Math.hypot(dx,dy)>16){a.moved=true;if(a.aim==='forward'||Math.abs(dy)>120)arenaMobileClearHold();}
        // v0.72 · A sideways swipe hits as soon as it is long enough; keep the thumb down to charge a finisher.
        if(!a.struck&&!a.special&&Math.hypot(dx,dy)>=ARENA_MOBILE_SWIPE_PX&&arenaAimFromVector(dx,dy)==='forward'
            &&performance.now()-a.startedAt<=500&&arenaMobileCanControl()&&typeof arenaProtaAttackPress==='function'){
            const fighter=arenaMobileActor();
            if(fighter&&Math.abs(dx)>6)fighter.facing=dx>0?1:-1;
            a.struck=true;arenaMobileClearHold();arenaProtaAttackPress('forward');arenaMobileTouchState.tapCount=0;
        }
        return;
    }
    const st=arenaMobileTouchState;
    if(st.pointerId!==event.pointerId)return;
    event.preventDefault();event.stopImmediatePropagation();
    st.x=event.clientX;st.y=event.clientY;
    const dx=st.x-st.startX,dy=st.y-st.startY,dead=13;
    if(Math.hypot(dx,dy)>dead)st.moved=true;
    keys.a=dx< -dead;keys.d=dx>dead;
    keys.w=activeMode==='iso'&&dy< -dead;keys.s=activeMode==='iso'&&dy>dead;
    const fighter=arenaMobileActor();
    if(fighter&&Math.abs(dx)>dead)fighter.facing=dx>0?1:-1;
    arenaMobileTouchPoint(event.currentTarget,st.x,st.y);
}
function arenaMobileTouchEnd(event){
    if(arenaMobileActionState.pointerId===event.pointerId){
        event.preventDefault();event.stopImmediatePropagation();
        const a=arenaMobileActionState;a.x=event.clientX;a.y=event.clientY;
        const dx=a.x-a.startX,dy=a.y-a.startY,elapsed=performance.now()-a.startedAt;
        const special=a.special,moved=a.moved,aim=a.aim,struck=a.struck;
        a.struck=false;arenaMobileResetAction();
        if(struck){if(typeof arenaProtaAttackRelease==='function')arenaProtaAttackRelease('forward');return;}
        if(!arenaMobileCanControl()||special)return;
        if(elapsed>=ARENA_MOBILE_HOLD_MS&&(!moved||aim!=='forward')){
            if(triggerProtagonistSpecialAttack(aim)&&navigator.vibrate)navigator.vibrate(16);
        }else if(Math.hypot(dx,dy)>=ARENA_MOBILE_SWIPE_PX&&elapsed<=500){
            const fighter=arenaMobileActor();
            if(fighter){
                const attackAim=arenaAimFromVector(dx,dy);
                if(attackAim!=='up'&&attackAim!=='down'&&Math.abs(dx)>6)fighter.facing=dx>0?1:-1;
                performMeleeAttack(fighter,attackAim);
            }
            arenaMobileTouchState.tapCount=0;
        }else if(!moved&&elapsed<ARENA_MOBILE_HOLD_MS){
            arenaMobileJumpTap(a.x,a.y);
        }
        return;
    }
    if(arenaMobileTouchState.pointerId!==event.pointerId)return;
    event.preventDefault();event.stopImmediatePropagation();
    const st=arenaMobileTouchState,tap=!st.moved&&performance.now()-st.startedAt<240;
    arenaMobileReleaseTouchContact(event);st.pointerId=null;arenaMobileClearDirections();
    document.querySelectorAll('.arena-mobile-contact').forEach(n=>n.hidden=true);
    // v0.72 · A quick tap with the left thumb is Defensa: shield, then slide again at once to dodge.
    if(tap&&arenaMobileCanControl()&&typeof arenaMobileDefenseTap==='function'){arenaMobileDefenseTap(480);if(navigator.vibrate)navigator.vibrate(10);}
}
function arenaMobileTouchCancel(event){
    if(arenaMobileActionState.pointerId===event.pointerId){event.stopImmediatePropagation();arenaMobileResetAction();return;}
    if(arenaMobileTouchState.pointerId!==event.pointerId)return;
    event.stopImmediatePropagation();arenaMobileReleaseTouchContact(event);arenaMobileTouchState.pointerId=null;arenaMobileClearDirections();
    document.querySelectorAll('.arena-mobile-contact').forEach(n=>n.hidden=true);
}
function arenaMobileKeepStreamerSkillsVisible(){
    const skills=document.getElementById('arenaStreamerSkillsDock');
    if(!skills)return;
    // Move the same original five skill buttons to their independent physical-bottom layer.
    const fullscreen=document.fullscreenElement;
    const host=fullscreen?.matches?.('#card-9x16,#card-16x9')?fullscreen:document.body;
    if(host&&skills.parentElement!==host)host.appendChild(skills);
    skills.hidden=arenaPortableProfile.mode!==ARENA_MOBILE_MODES.DIRECTOR;
}
function arenaMobilePositionTestDrawer(){
    const drawer=document.getElementById('arenaPortableTestDrawer');
    if(!drawer)return;
    arenaMobileKeepStreamerSkillsVisible();
    const skills=document.getElementById('arenaStreamerSkillsDock');
    const fullscreen=document.fullscreenElement;
    const host=fullscreen?.matches?.('#card-9x16,#card-16x9')?fullscreen:(document.documentElement.classList.contains('arena-mobile-theater')?document.getElementById(monitorFocus==='16:9'?'card-16x9':'card-9x16'):null);
    const bottom=host?host.getBoundingClientRect().bottom:window.innerHeight;
    const rail=skills?.getBoundingClientRect();
    const usable=rail&&rail.height>=30&&rail.top>=0&&rail.top<bottom;
    const clearance=usable?Math.ceil(bottom-rail.top+8):86;
    // A hidden or unmounted rail must never push the tests offscreen.
    drawer.style.setProperty('--arena-tests-bottom',Math.max(72,Math.min(bottom*.5,clearance))+'px');
    arenaMobileApplyTestOpacity();
    arenaMobilePlaceTestPanel();
}
function arenaMobileMountTestDrawer(){
    const drawer=document.getElementById('arenaPortableTestDrawer');
    if(!drawer)return;
    // The 9:16 viewport and the compact skill shelf must never clip advanced tests.
    // Native fullscreen hides normal document siblings; move the SAME drawer into
    // the fullscreen card (not into the 9:16 video) and restore it afterward.
    const fullscreen=document.fullscreenElement;
    const card=fullscreen?.matches?.('#card-9x16,#card-16x9')
        ?fullscreen:fullscreen?.querySelector?.('#card-9x16,#card-16x9') ||
        (document.documentElement.classList.contains('arena-mobile-theater')?document.getElementById(monitorFocus==='16:9'?'card-16x9':'card-9x16'):null);
    const host=card||document.body;
    if(drawer.parentElement!==host)host.appendChild(drawer);
    // Position and opacity persist across opening, rotation and fullscreen.
    requestAnimationFrame(arenaMobilePositionTestDrawer);
}
function arenaMobileSelectTestPanel(id){
    // v0.71: Modo espectador shows only what a viewer does; join, K.O. and scenario loaders stay on the PC.
    const allowed=['arenaPanelPowers','arenaPanelSocial','arenaPanelSimulation'];
    if(!allowed.includes(id))return false;
    const host=document.getElementById('arenaMobilePanelHost');
    const mount=document.getElementById('arenaPortableTestBody');
    if(!host||!mount)return false;
    const prior=mount.querySelector('.arena-work-panel');
    if(prior)host.appendChild(prior);
    const panel=document.getElementById(id);
    if(!panel)return false;
    mount.appendChild(panel);panel.hidden=false;panel.open=true;
    panel.style.cssText='';panel.querySelector('.arena-panel-body')?.style.removeProperty('height');
    arenaMobileTestState.active=id;
    document.getElementById('arenaPortableTestSelect').value=id;
    refreshArenaTargetPanel();
    return true;
}
function arenaMobileShowTestDrawer(open=true){
    const drawer=document.getElementById('arenaPortableTestDrawer');
    if(!drawer)return;
    arenaMobileTestState.open=!!open;
    arenaMobileKeepStreamerSkillsVisible();
    if(open){
        closeArenaOperatorPopover(false);
        if(isSettingsOpen)toggleSettingsModal(false);
        arenaMobileMountTestDrawer();
        arenaMobileSelectTestPanel(arenaMobileTestState.active);
    }else{
        const panel=drawer.querySelector('.arena-work-panel');
        if(panel)document.getElementById('arenaMobilePanelHost')?.appendChild(panel);
    }
    drawer.hidden=!open;
    drawer.classList.remove('is-collapsed'); // Always reopen with actual options visible.
    document.getElementById('arenaPortableTestCollapse')?.setAttribute('aria-label','Minimizar panel');
    const collapse=document.getElementById('arenaPortableTestCollapse');if(collapse)collapse.textContent='−';
    document.getElementById('arenaMobileControlShelf')?.classList.toggle('has-open-tests',!!open);
    for(const id of ['card-9x16','card-16x9'])document.getElementById(id)?.classList.toggle('arena-tests-visible',!!open);
    const shortcut=document.getElementById('arenaMobileTestsShortcut');
    if(shortcut){shortcut.setAttribute('aria-expanded',String(!!open));shortcut.setAttribute('aria-controls','arenaPortableTestDrawer');}
    const fab=document.getElementById('arenaMobileTestFab');
    if(fab)fab.setAttribute('aria-expanded',String(!!open));
    // Do not resize the game or move the existing five active power buttons.
    if(open)requestAnimationFrame(arenaMobilePositionTestDrawer);
}
function arenaMobileInstallTestDrawer(){
    const drawer=document.createElement('aside');
    drawer.id='arenaPortableTestDrawer';drawer.hidden=true;
    drawer.setAttribute('role','region');drawer.setAttribute('aria-live','off');
    drawer.setAttribute('aria-label','Opciones del Modo espectador');
    drawer.innerHTML='<div id="arenaPortableTestHead" title="Arrastra para mover el panel"><span>🎛 Modo espectador</span><label class="arena-tests-transparency" title="Transparencia del panel"><span>◐</span><input type="range" id="arenaPortableTestTransparency" min="0" max="100" step="5" value="0" aria-label="Transparencia del panel de pruebas"><output id="arenaPortableTransparencyValue">0%</output></label><button type="button" id="arenaPortableTestCollapse" aria-label="Minimizar panel">−</button><button type="button" id="arenaPortableTestClose" aria-label="Cerrar pruebas">×</button></div><label class="arena-portable-test-picker">Herramienta<select id="arenaPortableTestSelect"><option value="arenaPanelPowers">Jugador y comandos</option><option value="arenaPanelSocial">Interacciones</option><option value="arenaPanelSimulation">Simulación</option></select></label><div id="arenaPortableTestBody"></div>';
    document.body.appendChild(drawer);
    arenaMobileInstallTestDragging(drawer);
    drawer.querySelector('#arenaPortableTestSelect').addEventListener('change',event=>arenaMobileSelectTestPanel(event.target.value));
    drawer.querySelector('#arenaPortableTestClose').onclick=()=>arenaMobileShowTestDrawer(false);
    drawer.querySelector('#arenaPortableTestCollapse').onclick=()=>{
        drawer.classList.toggle('is-collapsed');
        drawer.querySelector('#arenaPortableTestCollapse').textContent=drawer.classList.contains('is-collapsed')?'+':'−';
        drawer.querySelector('#arenaPortableTestCollapse').setAttribute('aria-label',drawer.classList.contains('is-collapsed')?'Expandir panel':'Minimizar panel');
        requestAnimationFrame(arenaMobilePositionTestDrawer);
    };
    // Compact tests are docked below the video, not draggable across the fight.
    // v0.71: the same setting as Chat simulado in the game's Options, under the same name.
    const rateLabel=document.querySelector('#arenaPanelSimulation label[for="autoAudienceRateLive"]');if(rateLabel)rateLabel.textContent='💬 Chat simulado';
    const rateSelect=document.getElementById('autoAudienceRateLive');if(rateSelect)rateSelect.setAttribute('aria-label','Chat simulado');
    arenaMobileMountTestDrawer();
    const fab=document.createElement('button');fab.id='arenaMobileTestFab';fab.type='button';
    fab.textContent='🎛 Modo espectador';fab.title='Opciones del Modo espectador';fab.setAttribute('aria-label','Abrir opciones del Modo espectador');fab.setAttribute('aria-expanded','false');fab.hidden=true;
    fab.onclick=()=>arenaMobileShowTestDrawer(!arenaMobileTestState.open);
    // Keep the existing control ID for compatibility; access is through the main Menu.
    document.getElementById('arenaOperatorPopover')?.appendChild(fab);
    const menu=document.querySelector('#arenaOperatorPopover [data-operator-panel="mobile"] [data-forward-control="arenaDualTestsToggle"]');
    if(menu){
        menu.textContent='🎛 Opciones del Modo espectador';
        menu.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();arenaMobileShowTestDrawer(true);},true);
    }
    document.addEventListener('fullscreenchange',()=>requestAnimationFrame(()=>{
        arenaMobileMountTestDrawer();
        arenaMobileKeepStreamerSkillsVisible();
        arenaMobilePositionTestDrawer();
    }));
    window.addEventListener('resize',()=>{
        requestAnimationFrame(()=>{
            arenaMobileMountTestDrawer();
            if(arenaMobileTestState.open){
                arenaMobileSelectTestPanel(arenaMobileTestState.active);
                arenaMobilePositionTestDrawer();
            }
        });
    });
    const previousFocus=setMonitorFocus;
    setMonitorFocus=function(focus){previousFocus(focus);arenaMobileMountTestDrawer();};
}
function arenaMobileInstallStreamerSkills(){
    // Keep the exact original five skill buttons and their onclick handlers.
    const source=document.querySelector('#arenaPanelPowers .arena-skill-buttons');
    if(!source)return;
    const dock=document.createElement('nav');
    dock.id='arenaStreamerSkillsDock';
    dock.setAttribute('aria-label','Habilidades del modo espectador');
    dock.appendChild(source);
    document.body.appendChild(dock);
    arenaMobileMountTestDrawer();
}
function arenaMobileSaveLayout(){
    arenaMobileLayouts[arenaMobileModeKey()]=arenaMobileLayout;
    try{
        localStorage.setItem(ARENA_MOBILE_MODE_LAYOUT_KEY,JSON.stringify(arenaMobileLayouts));
        // Preserve the old player's key for compatible upgrades.
        localStorage.setItem(ARENA_MOBILE_LAYOUT_KEY,JSON.stringify(arenaMobileLayouts.player));
    }catch(_){}
}
function arenaMobileCopyLayout(){
    const source=arenaMobileModeKey(),target=source==='player'?'director':'player';
    const name=target==='player'?'Jugador':'Espectador';
    if(!window.confirm(arenaMobileText('¿Reemplazar la distribución de '+name+' con la de '+(source==='player'?'Jugador':'Espectador')+'?')))return false;
    arenaMobileLayouts[target]=arenaMobileCloneLayout();
    arenaMobileSaveLayout();arenaPortableReport(arenaMobileText('Distribución copiada a '+name+'.'));
    return true;
}
function arenaMobileSkillIcon(){
    const actor=arenaMobileActor();
    const cls=String(actor?.archetypeKey??'').toLowerCase();
    if(/shinobi|ninja/.test(cls))return ['🌀','Esfera'];
    if(/titan|coloso/.test(cls))return ['🛡️','Coloso'];
    if(/rayo|trueno/.test(cls))return ['⚡','Trueno'];
    if(/esmeralda|espirit|spirit/.test(cls))return ['🌿','Enred'];
    if(/kame|guerrero|warrior/.test(cls))return ['🔥','Onda'];
    return ['✦','Habilidad especial'];
}
function arenaMobileRefreshSkillIcon(){
    const button=document.getElementById('arenaMobilePower');
    if(!button)return;
    const [icon,fallbackName]=arenaMobileSkillIcon();
    if(button.dataset.skillIcon!==icon){
        button.textContent=icon;
        button.dataset.skillIcon=icon;
    }
    const actor=arenaMobileActor(),command=CLASS_COMMANDS[actor?.archetypeKey]?.powers?.[0];
    const name=command?arenaPowerName(command):arenaMobileText(fallbackName);
    const validation=validateArenaSpecialAction(actor,command,'operator');
    const reason=actor?.castingSkill?'charging':validation.reason||'unavailable';
    const ready=arenaMobileCanControl()&&validation.allowed;
    const state=arenaMobileEditing?'editing':ready?'ready':reason;
    const seconds=state==='cooldown'?Math.ceil(Math.max(0,actor.aiSpecialCooldown)/60):null;
    const disabled=!arenaMobileEditing&&!ready;
    if(button.disabled!==disabled)button.disabled=disabled;
    if(button.dataset.skillState!==state)button.dataset.skillState=state;
    if(seconds!==null){const remaining=String(seconds)+'s';if(button.dataset.skillRemaining!==remaining)button.dataset.skillRemaining=remaining;}
    else if(button.dataset.skillRemaining!==undefined)delete button.dataset.skillRemaining;
    const status=state==='ready'?'✓':state==='editing'?'✥':arenaActionText(['energy','cooldown','charging','paused'].includes(state)?state:'unavailable')+(seconds!==null?' · '+seconds+' s':'');
    const label=name+' · '+status;
    if(button.title!==label)button.title=label;
    if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
    if(button.getAttribute('aria-disabled')!==String(!ready))button.setAttribute('aria-disabled',String(!ready));
}

function arenaMobileApplyLayout(){
    arenaMobileRefreshSkillIcon();
    const shelf=document.getElementById('arenaMobileControlShelf');
    if(!shelf)return;
    // Move the three ORIGINAL action buttons, preserving their handlers.
    // The old operator toolbar never becomes part of the touch overlay.
    let actionLayer=document.getElementById('arenaMobileActionLayer');
    if(!actionLayer){
        actionLayer=document.createElement('nav');
        actionLayer.id='arenaMobileActionLayer';
        actionLayer.setAttribute('aria-label','Acciones táctiles del protagonista');
        shelf.appendChild(actionLayer);
    }
    for(const id of ['arenaMobileJump','arenaMobileAttack','arenaMobilePower','arenaMobileGuard']){
        const button=document.getElementById(id);
        if(button&&button.parentElement!==actionLayer)actionLayer.appendChild(button);
    }
    const analog=document.getElementById('touchControlDock');
    if(analog&&analog.parentElement!==shelf)shelf.appendChild(analog);
    const bounds=shelf.getBoundingClientRect();
    // Keep each full hit-target visible on narrow devices, after rotation and
    // when the user increases button size. Percentages remain stored in settings.
    const desiredSize=Math.max(56,Math.min(94,arenaMobileLayout.size));
    const size=Math.min(desiredSize,Math.max(56,Math.floor(bounds.width*.24)));
    // The Gameboy controls require two staggered rows, not a 94px dock
    // with 70-94px circles. Match dock height to the chosen button size.
    const controlHeight=Math.max(144,Math.ceil(size*2.07));
    const root=document.documentElement;
    root.style.setProperty('--arena-mobile-button-size',size+'px');
    root.style.setProperty('--arena-mobile-player-shelf-height',controlHeight+'px');
    const radius=size/2+4;
    const points={};
    for(const [id,position] of Object.entries(arenaMobileLayout.points)){
        if(!['touchJoystick','arenaMobilePower','arenaMobileJump','arenaMobileAttack','arenaMobileGuard'].includes(id))continue;
        const x=Math.min(Math.max(radius,bounds.width*position[0]/100),Math.max(radius,bounds.width-radius));
        const y=id==='touchJoystick'
            ?controlHeight*position[1]/100 // Joystick may extend beyond the arena frame.
            :Math.min(Math.max(radius,controlHeight*position[1]/100),Math.max(radius,controlHeight-radius));
        points[id]=[x,y];
    }
    const actions=['arenaMobilePower','arenaMobileJump','arenaMobileAttack','arenaMobileGuard'];
    const collides=()=>actions.some((id,i)=>actions.slice(i+1).some(other=>
        points[id]&&points[other]&&Math.hypot(points[id][0]-points[other][0],points[id][1]-points[other][1])<size+7));
    if(collides()){
        // A saved custom layout may have intersecting hitboxes. Keep the user's
        // saved data, but show safe positions until it is moved again in Edit.
        for(const id of actions){
            const p=arenaMobileLayoutDefaults[id];
            points[id]=[
                Math.min(Math.max(radius,bounds.width*p[0]/100),Math.max(radius,bounds.width-radius)),
                Math.min(Math.max(radius,controlHeight*p[1]/100),Math.max(radius,controlHeight-radius))
            ];
        }
        root.dataset.mobileAutoSeparated='true';
    }else delete root.dataset.mobileAutoSeparated;
    for(const [id,[x,y]] of Object.entries(points)){
        const btn=document.getElementById(id);if(!btn)continue;
        if(id==='touchJoystick'){
            analog?.style.setProperty('--mobile-joy-x',x+'px');
            analog?.style.setProperty('--mobile-joy-y',y+'px');
        }else {
            btn.style.setProperty('--mobile-x',x+'px');
            btn.style.setProperty('--mobile-y',y+'px');
        }
        btn.setAttribute('data-mobile-positioned','true');
        btn.setAttribute('aria-description',arenaMobileEditing?'Desliza para colocar el botón':'Posición ajustable desde Ajustes');
    }
    document.documentElement.classList.toggle('arena-mobile-edit-controls',arenaMobileEditing);
    const edit=document.getElementById('arenaMobileEditDone');if(edit)edit.hidden=!arenaMobileEditing;
    const slider=document.getElementById('arenaMobileSize');if(slider)slider.value=String(desiredSize);
    const copy=document.getElementById('arenaMobileCopyLayout');
    if(copy)copy.textContent=arenaMobileText('Copiar a '+(arenaMobileModeKey()==='player'?'Espectador':'Jugador')+'…');
    const text=document.getElementById('arenaMobileSizeValue');
    if(text)text.textContent=size===desiredSize?size+' px':size+' px (adaptado; preferencia '+desiredSize+' px)';
}
function arenaMobileEditButtons(on=true){
    if(on&&arenaPortableProfile.touchMode!=='joystick'&&arenaMobileModeKey()==='player')return;
    arenaMobileEditing=!!on;
    if(arenaMobileEditing){
        if(isSettingsOpen)toggleSettingsModal(false);
        closeArenaOperatorPopover(false);
        arenaMobileShowTestDrawer(false);
        document.dispatchEvent(new Event('arena-touch-disable'));
    }else arenaMobileSaveLayout();
    arenaMobileApplyLayout();
    updateTouchControlsVisibility();
    requestAnimationFrame(arenaPortableFitMobileStage);
}
function arenaMobileSetButtonSize(size){
    arenaMobileLayout.size=Math.max(56,Math.min(94,Number(size)||70));
    arenaMobileApplyLayout();arenaMobileSaveLayout();
    requestAnimationFrame(arenaPortableFitMobileStage);
}
function arenaMobileResetButtons(){
    arenaMobileLayout={size:70,points:Object.fromEntries(Object.entries(arenaMobileLayoutDefaults).map(([k,v])=>[k,[...v]]))};
    arenaMobileLayouts[arenaMobileModeKey()]=arenaMobileLayout;
    arenaMobileSaveLayout();arenaMobileApplyLayout();
    requestAnimationFrame(arenaPortableFitMobileStage);
}
function arenaMobileInstallSettingsDragging(){
    const pane=document.querySelector('#settingsPauseModal>div'),head=pane?.firstElementChild;
    if(!head)return;
    let origin=null,position={x:0,y:0};
    arenaMobileBindPanelDrag(head,{
        start(event){origin={x:event.clientX,y:event.clientY,px:position.x,py:position.y};},
        move(event){
            const rect=pane.getBoundingClientRect(),surface=arenaMobileTestSurface();
            const x=origin.px+event.clientX-origin.x,y=origin.py+event.clientY-origin.y;
            const minX=position.x+surface.left+8-rect.left;
            const maxX=position.x+surface.left+surface.width-8-rect.right;
            const minY=position.y+surface.top+54-rect.top;
            const maxY=position.y+surface.top+surface.height-8-rect.bottom;
            position={x:Math.round(Math.max(minX,Math.min(maxX,x))),
                y:Math.round(Math.max(minY,Math.min(maxY,y)))};
            pane.style.setProperty('--arena-settings-x',position.x+'px');
            pane.style.setProperty('--arena-settings-y',position.y+'px');
        },
        end(){origin=null;}
    });
    window.addEventListener('resize',()=>{
        position={x:0,y:0};
        pane.style.removeProperty('--arena-settings-x');
        pane.style.removeProperty('--arena-settings-y');
    });
}
function arenaMobileInstallLayoutSettings(){
    const sections=[...document.querySelectorAll('#settingsGeneralPanel>.arena-settings-section')];
    const section=sections.find(section=>section.dataset.settingsCategory==='controls');
    const target=section?.querySelector('.arena-settings-content')||document.getElementById('settingsPanelsScroll');
    if(!target)return;
    const control=document.createElement('section');control.id='arenaMobileControlSettings';control.setAttribute('aria-label','Acomodar botones');
    control.innerHTML='<h3>📱 Controles y distribución por modo</h3><fieldset id="arenaMobileTouchModeOptions"><legend>Elige cómo controlar al protagonista</legend><label><input type="radio" name="arenaMobileTouchMode" value="touch"> Táctil total — sin botones sobre el juego</label><label><input type="radio" name="arenaMobileTouchMode" value="joystick"> Joystick — analógico izquierdo y botones acomodables</label></fieldset><p id="arenaMobileTouchHelp">Elige un esquema de controles. Tus preferencias se guardan.</p><div id="arenaMobileArrangeSettings"><p>Mueve el analógico y los botones a posiciones cómodas. Guarda cada cambio para próximas partidas.</p><button type="button" id="arenaMobileArrange">✥ Acomodar analógico y botones</button><label for="arenaMobileSize">Tamaño de botones <output id="arenaMobileSizeValue">70 px</output></label><input id="arenaMobileSize" type="range" min="56" max="94" step="2" value="70"><button type="button" id="arenaMobileReset">↺ Restablecer posiciones</button><small>Multitáctil: hasta 5 dedos. Apunta ↑ o ↓ con el joystick y pulsa ⚔ (golpe) o ⚡ (especial). Mantén ⚔ para un remate y 🛡 para defenderte. ↑ salta; 2 toques hacen doble salto.</small></div>';
    target.appendChild(control);
    // HUD transparency has one canonical control in Pantalla y HUD, shared
    // with desktop. Do not create or move a second opacity slider here.
    const note=document.createElement('small');
    note.textContent='La transparencia de menús y HUD está en Pantalla y HUD.';
    control.appendChild(note);
    control.querySelectorAll('input[name="arenaMobileTouchMode"]').forEach(input=>input.onchange=()=>{if(input.checked)arenaMobileSetTouchMode(input.value);});
    arenaMobileSyncTouchMode();
    control.querySelector('#arenaMobileArrange').onclick=()=>arenaMobileEditButtons(true);
    control.querySelector('#arenaMobileSize').oninput=e=>arenaMobileSetButtonSize(e.target.value);
    control.querySelector('#arenaMobileReset').onclick=arenaMobileResetButtons;
    const copy=document.createElement('button');copy.type='button';copy.id='arenaMobileCopyLayout';
    control.querySelector('#arenaMobileArrangeSettings').appendChild(copy);
    copy.onclick=arenaMobileCopyLayout;
    arenaMobileApplyLayout();
    arenaMobileInstallSettingsDragging();
}
function arenaMobileSetTouchMode(mode){
    if(!['joystick','touch'].includes(mode))return false;
    document.dispatchEvent(new Event('arena-touch-disable'));
    if(arenaMobileEditing)arenaMobileEditButtons(false);
    arenaPortableProfile.touchMode=mode;arenaPortableRemember();
    arenaMobileSyncTouchMode();
    if(typeof arenaMobileLocalizeAll==='function')arenaMobileLocalizeAll();
    return true;
}
function arenaMobileSyncTouchMode(){
    const mode=arenaPortableProfile.touchMode;
    document.documentElement.dataset.mobileTouchMode=mode;
    document.querySelectorAll('input[name="arenaMobileTouchMode"]').forEach(input=>input.checked=input.value===mode);
    const advanced=document.getElementById('arenaMobileArrangeSettings');if(advanced)advanced.hidden=mode!=='joystick'&&arenaMobileModeKey()==='player';
    const help=document.getElementById('arenaMobileTouchHelp');if(help)help.textContent=mode==='touch'?'Táctil total: izquierda para moverte; toca rápido a la izquierda para defenderte. Derecha: toca para saltar, doble toque para doble salto; desliza en 8 direcciones (también en diagonal) para golpear, desliza a un lado y mantén para un remate, o mantén y apunta arriba/abajo para un especial vertical.':'Joystick: hasta 5 dedos simultáneos. Mueve y apunta con el analógico en 8 direcciones (también en diagonal) y pulsa ⚔, ⚡ o 🛡. Cuatro botones ajustables sin reducir el escenario.';
    if(typeof arenaMobileApplyLayout==='function')arenaMobileApplyLayout();
}
function arenaMobileInstallControlDragging(){
    for(const id of Object.keys(arenaMobileLayoutDefaults)){
        const btn=document.getElementById(id);if(!btn)continue;
        let drag=null;
        btn.addEventListener('pointerdown',event=>{
            if(!arenaMobileEditing)return;
            event.preventDefault();event.stopImmediatePropagation();
            drag=event.pointerId;
            try{btn.setPointerCapture(event.pointerId);}catch(_){}
        },true);
        btn.addEventListener('pointermove',event=>{
            if(!arenaMobileEditing||drag!==event.pointerId)return;
            event.preventDefault();event.stopImmediatePropagation();
            const view=btn.closest('#arenaMobileControlShelf');
            if(!view)return;
            const rect=view.getBoundingClientRect();
            const radius=arenaMobileLayout.size/2+3;
            const x=Math.max(radius,Math.min(rect.width-radius,event.clientX-rect.left));
            const y=Math.max(radius,Math.min(rect.height-radius,event.clientY-rect.top));
            arenaMobileLayout.points[id]=[Math.round(x/rect.width*1000)/10,Math.round(y/rect.height*1000)/10];
            arenaMobileApplyLayout();
        },true);
        const release=event=>{if(drag!==event.pointerId)return;event.preventDefault();event.stopImmediatePropagation();drag=null;arenaMobileSaveLayout();};
        btn.addEventListener('pointerup',release,true);btn.addEventListener('pointercancel',release,true);
        btn.addEventListener('click',event=>{if(arenaMobileEditing){event.preventDefault();event.stopImmediatePropagation();}},true);
    }
    // Action buttons live in the viewport but must not also trigger the legacy
    // viewport gesture listener when the user presses them.
    for(const id of ['arenaMobileJump','arenaMobileAttack','arenaMobilePower','arenaMobileGuard']){
        const action=document.getElementById(id);
        for(const type of ['pointerdown','pointerup','pointercancel'])action?.addEventListener(type,event=>event.stopPropagation());
    }
    // Five simultaneous pointers: joystick + buttons + arena gesture.
    // v0.72 · ⚔ held charges a finisher; 🛡 held guards (with a direction it dodges).
    const attackHeld=()=>typeof arenaProtaAttackPress==='function';
    for(const [id,action,letGo,click] of [
        ['arenaMobileJump',()=>arenaMobileJumpTap()],
        ['arenaMobileAttack',()=>attackHeld()?arenaProtaAttackPress(arenaMobileCurrentAim()):arenaMobileMelee(arenaMobileCurrentAim()),
            ()=>{if(attackHeld())arenaProtaAttackRelease(arenaMobileCurrentAim());},
            ()=>{if(!attackHeld())return arenaMobileMelee(arenaMobileCurrentAim());const aim=arenaMobileCurrentAim();arenaProtaAttackPress(aim);arenaProtaAttackRelease(aim);}],
        ['arenaMobilePower',()=>triggerProtagonistSpecialAttack(arenaMobileCurrentAim())],
        ['arenaMobileGuard',()=>triggerProtagonistDefense(true),()=>triggerProtagonistDefense(false),()=>arenaMobileDefenseTap()]
    ]){
        const button=document.getElementById(id);if(!button)continue;
        button.onclick=null;
        const held=new Set();let lastTouchAt=-1000;
        button.addEventListener('pointerdown',event=>{
            if(!['touch','pen'].includes(event.pointerType)||arenaMobileEditing
                ||arenaPortableProfile.touchMode!=='joystick'||!arenaMobileCanControl())return;
            if(!arenaMobileClaimTouchContact(event))return;
            lastTouchAt=performance.now();held.add(event.pointerId);
            event.preventDefault();event.stopImmediatePropagation();
            try{button.setPointerCapture(event.pointerId);}catch(_){}
            action();
        });
        const release=event=>{
            if(!held.has(event.pointerId))return;
            held.delete(event.pointerId);arenaMobileReleaseTouchContact(event);
            event.preventDefault();event.stopPropagation();
            if(!held.size)letGo?.();
        };
        button.addEventListener('pointerup',release);
        button.addEventListener('pointercancel',release);
        button.addEventListener('lostpointercapture',release);
        button.addEventListener('click',event=>{
            if(performance.now()-lastTouchAt<650&&event.detail!==0){
                event.preventDefault();event.stopImmediatePropagation();return;
            }
            if(arenaMobileEditing||!arenaMobileCanControl())return;
            (click||action)();
        },true);
        document.addEventListener('arena-touch-disable',()=>{if(held.size){held.clear();letGo?.();}});
    }
    const done=document.createElement('button');done.id='arenaMobileEditDone';done.type='button';
    done.textContent='✓';done.title='Guardar posiciones';done.setAttribute('aria-label','Guardar posiciones');done.hidden=true;
    done.onclick=()=>arenaMobileEditButtons(false);
    document.getElementById('arenaMobileFloating')?.appendChild(done);
    arenaMobileInstallLayoutSettings();
    window.addEventListener('resize',()=>requestAnimationFrame(arenaMobileApplyLayout));
    document.addEventListener('fullscreenchange',()=>requestAnimationFrame(arenaMobileApplyLayout));
    arenaMobileApplyLayout();
    if(typeof arenaMobileLocalizeAll==='function')arenaMobileLocalizeAll();
}

function installArenaMobileTouch(){
    for(const id of ['viewport16x9','viewport9x16']){
        const view=document.getElementById(id);
        if(!view||view.dataset.arenaDirectTouch==='1')continue;
        view.dataset.arenaDirectTouch='1';
        const dot=document.createElement('div');dot.className='arena-mobile-contact';dot.hidden=true;dot.setAttribute('aria-hidden','true');view.appendChild(dot);
        view.addEventListener('pointerdown',arenaMobileTouchStart,true);
        view.addEventListener('pointermove',arenaMobileTouchMove,true);
        view.addEventListener('pointerup',arenaMobileTouchEnd,true);
        view.addEventListener('pointercancel',arenaMobileTouchCancel,true);
        view.addEventListener('lostpointercapture',arenaMobileTouchCancel,true);
    }
    // Reuse the original analog, including its existing pointer handling and dead zone.
    // The same joystick moves between the 9:16 and 16:9 previews.
    const labels={arenaMobileJump:'↑',arenaMobileAttack:'⚔',arenaMobilePower:'✦',arenaMobileGuard:'🛡',arenaMobileMoreBtn:'☰'};
    for(const [id,label]of Object.entries(labels)){
        const node=document.getElementById(id);if(!node)continue;
        node.textContent=label;node.removeAttribute('data-workspace-copy');node.classList.add('arena-portable-round-control');
        node.title=arenaMobileText({arenaMobileJump:'Saltar',arenaMobileAttack:'Golpe básico',arenaMobilePower:'Poder especial',arenaMobileGuard:'Defensa',arenaMobileMoreBtn:'Abrir menú'}[id]);
        node.setAttribute('aria-label',node.title);
    }
    arenaMobileLoadModeLayout();
    arenaMobileSwitchLayout();
    arenaMobileInstallTestDrawer();
    arenaMobileInstallStreamerSkills();
    arenaMobileInstallControlDragging();
    setInterval(arenaMobileRefreshSkillIcon,250);
    // Controls are recreated or relabeled when switching modes or opening tools.
    // Translate visible labels and accessible names after the originating click.
    for(const eventName of ['click','change']){
        document.addEventListener(eventName,()=>queueMicrotask(()=>{
            if(typeof arenaMobileLocalizeAll==='function')arenaMobileLocalizeAll();
        }),true);
    }
    if(typeof arenaMobileLocalizeAll==='function')arenaMobileLocalizeAll();
    const stop=()=>{arenaMobileResetTouch();arenaMobileClearRetry();};
    document.addEventListener('arena-touch-disable',stop);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
    window.addEventListener('blur',stop);
}
window.addEventListener('load',installArenaMobileTouch,{once:true});
window.ArenaMobileTouch=Object.freeze({
    openTests:arenaMobileShowTestDrawer,selectTest:arenaMobileSelectTestPanel,editButtons:arenaMobileEditButtons,setButtonSize:arenaMobileSetButtonSize,resetButtons:arenaMobileResetButtons,
    setTouchMode:arenaMobileSetTouchMode,getTouchMode(){return arenaPortableProfile.touchMode;},
    getLayout(){return JSON.parse(JSON.stringify(arenaMobileLayout));},
    getLayouts(){return JSON.parse(JSON.stringify(arenaMobileLayouts));},switchLayout:arenaMobileSwitchLayout,copyLayout:arenaMobileCopyLayout,
    getState(){return {gestureActive:arenaMobileTouchState.pointerId!==null||arenaMobileActionState.pointerId!==null,tapCount:arenaMobileTouchState.tapCount,contacts:window.ArenaMobileContacts?.size||0,testOpen:arenaMobileTestState.open,testPanel:arenaMobileTestState.active};}
});
