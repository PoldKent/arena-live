// Touch-first controls and a movable test panel for the standalone phone edition.
// Desktop/OBS retains its own controls; this adapter never changes combat rules.
const ARENA_MOBILE_TAP_GAP=325;
const ARENA_MOBILE_LAYOUT_KEY='arenaLiveMobileButtonsV2';
const ARENA_MOBILE_LAYOUT_LEGACY_KEY='arenaLiveMobileButtonsV1';
// Two-handed Gameboy layout: analog left, power/jump/attack on a staggered right cluster.
// v1.13 · Pablo: Defensa/Dash and Especial trade places. The older places still count as "never moved".
const arenaMobileLayoutDefaults=Object.freeze({touchJoystick:[15,50],arenaMobilePower:[45,22],arenaMobileJump:[75,22],arenaMobileAttack:[90,74],arenaMobileGuard:[60,74]});
const arenaMobileV089Defaults=Object.freeze({touchJoystick:[15,50],arenaMobilePower:[60,74],arenaMobileJump:[75,22],arenaMobileAttack:[90,74],arenaMobileGuard:[45,22]});
const arenaMobileRC2Defaults={touchJoystick:[14,50],arenaMobilePower:[58,70],arenaMobileJump:[74,30],arenaMobileAttack:[88,70],arenaMobileGuard:[-1,-1]};
const arenaMobileLegacyDefaults={touchJoystick:[13,50],arenaMobilePower:[46,50],arenaMobileJump:[67,50],arenaMobileAttack:[89,50],arenaMobileGuard:[-1,-1]};
// v0.89 · "Arco" layout in units of a 70 px button: [distance from the left (L) or right (R) edge, top].
// ⚔ is the biggest button in the corner; ↑, 🛡 and ✦ sit around it in a half circle.
// A layout uses these places until the player drags a control in "Acomodar"; then it keeps their percentages.
const ARENA_MOBILE_PAD=Object.freeze({height:2.5,zone:.46,
    scale:{arenaMobileAttack:1.3,arenaMobileJump:1,arenaMobilePower:.9,arenaMobileGuard:.92},
    points:{touchJoystick:['L',72,100],arenaMobileAttack:['R',64,116],arenaMobilePower:['R',122,46],arenaMobileGuard:['R',156,118],arenaMobileJump:['R',38,36]}});
// v0.89 · Short vibration on every touch control, where the browser allows it (Android; not iPhone Safari).
const ARENA_MOBILE_VIBRATION_KEY='arenaLiveMobileVibrationV1';
const ARENA_MOBILE_BUZZ=Object.freeze({attack:14,jump:9,double:[12,35,12],power:[16,28,22],guard:18,stick:7,special:16,swipe:12});
let arenaMobileVibration=true;
try{arenaMobileVibration=localStorage.getItem(ARENA_MOBILE_VIBRATION_KEY)!=='off';}catch(_){}
function arenaMobileCanVibrate(){return typeof navigator.vibrate==='function';}
function arenaMobileBuzz(kind){
    if(!arenaMobileVibration||!arenaMobileCanVibrate())return false;
    try{return navigator.vibrate(ARENA_MOBILE_BUZZ[kind]??10);}catch(_){return false;}
}
function arenaMobileSetVibration(on){
    arenaMobileVibration=!!on;
    try{localStorage.setItem(ARENA_MOBILE_VIBRATION_KEY,on?'on':'off');}catch(_){}
    document.querySelectorAll('[data-mobile-vibration]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.mobileVibration==='on')===arenaMobileVibration)));
    if(on)arenaMobileBuzz('attack');
}
// v1.104 · PolKent: ⚔, Especial and 💨 are aimed by pressing, sliding and letting go. 'direct' goes toward the finger (from
// the factory since v1.106); 'sling' the opposite way, like a slingshot; 'off' acts on the press and aims with the stick.
const ARENA_MOBILE_AIM_KEY='arenaLiveMobileAimV2',ARENA_MOBILE_AIM_MODES=Object.freeze(['direct','sling','off']);
// How far the finger slides before it aims (a quick tap that slips needs more), in CSS pixels.
const ARENA_MOBILE_AIM=Object.freeze({px:18,slipPx:30,slipMs:130});
let arenaMobileAimMode='direct';
// A slingshot saved by v1.104 or v1.105 was the factory value then, so it does not carry over; the other two were chosen.
try{const old=localStorage.getItem('arenaLiveMobileAimV1'),saved=localStorage.getItem(ARENA_MOBILE_AIM_KEY)||(old==='sling'?null:old);if(ARENA_MOBILE_AIM_MODES.includes(saved))arenaMobileAimMode=saved;}catch(_){}
function arenaMobileSetAimMode(mode){
    if(!ARENA_MOBILE_AIM_MODES.includes(mode))return false;
    document.dispatchEvent(new Event('arena-touch-disable'));
    arenaMobileAimMode=mode;
    try{localStorage.setItem(ARENA_MOBILE_AIM_KEY,mode);}catch(_){}
    return true;
}
// A slide -> one of 8 ways: x and y (-1, 0, 1) on the picture and the aim the hits use. null while it is too short.
function arenaMobileSlideWay(dx,dy,ms,mode=arenaMobileAimMode){
    if(Math.hypot(dx,dy)<(ms<ARENA_MOBILE_AIM.slipMs?ARENA_MOBILE_AIM.slipPx:ARENA_MOBILE_AIM.px))return null;
    if(mode==='sling'){dx=-dx;dy=-dy;}
    const aim=arenaAimFromVector(dx,dy);
    return {aim,x:aim==='up'||aim==='down'?0:Math.sign(dx),y:aim==='forward'?0:Math.sign(dy)};
}
function arenaMobileDefaultPoints(){return Object.fromEntries(Object.entries(arenaMobileLayoutDefaults).map(([k,v])=>[k,[...v]]));}
function arenaMobileIsOldDefault(points,sets=[arenaMobileLayoutDefaults,arenaMobileV089Defaults]){
    return sets.some(places=>Object.entries(places).every(([id,d])=>{const p=points?.[id];return !p||d.every((n,i)=>Math.abs(n-p[i])<0.5);}));
}
let arenaMobileLayout={size:70,points:Object.fromEntries(Object.entries(arenaMobileLayoutDefaults).map(([k,v])=>[k,[...v]]))};
let arenaMobileEditing=false;
const ARENA_MOBILE_MODE_LAYOUT_KEY='arenaLiveMobileModeLayoutsV1';
let arenaMobileLayouts={player:arenaMobileLayout,director:null};
function arenaMobileCloneLayout(source=arenaMobileLayout){
    return {size:source.size,custom:!!source.custom,points:Object.fromEntries(Object.entries(source.points).map(([id,p])=>[id,[...p]]))};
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
            const custom=layout.custom===true||(layout.custom!==false&&!arenaMobileIsOldDefault(points));
            arenaMobileLayouts[mode]={size:Math.max(56,Math.min(94,layout.size)),points:custom?points:arenaMobileDefaultPoints(),custom};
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
    arenaMobileLayout.custom=!arenaMobileIsOldDefault(arenaMobileLayout.points,[arenaMobileLayoutDefaults]);
    if(!arenaMobileLayout.custom)arenaMobileLayout.points=arenaMobileDefaultPoints();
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
    const fullscreen=arenaFullscreenElement();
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
    if(st.tapCount===1){triggerManualJump();arenaMobileBuzz('jump');}
    else {st.tapCount=0;arenaMobileSecondJump();arenaMobileBuzz('double');}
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
                if(triggerProtagonistSpecialAttack(a.aim,a.moved?a.side:undefined))arenaMobileBuzz('special');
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
        a.side=Math.sign(Math.round(dx/8));
        if(Math.hypot(dx,dy)>20)a.aim=arenaSpecialAim(arenaAimFromVector(dx,dy));
        if(Math.hypot(dx,dy)>16){a.moved=true;if(a.aim==='forward'||Math.abs(dy)>120)arenaMobileClearHold();}
        // v0.72 · A sideways swipe hits as soon as it is long enough; keep the thumb down to charge a finisher.
        if(!a.struck&&!a.special&&Math.hypot(dx,dy)>=ARENA_MOBILE_SWIPE_PX&&arenaAimFromVector(dx,dy)==='forward'
            &&performance.now()-a.startedAt<=500&&arenaMobileCanControl()&&typeof arenaProtaAttackPress==='function'){
            const fighter=arenaMobileActor();
            if(fighter&&Math.abs(dx)>6)fighter.facing=dx>0?1:-1;
            a.struck=true;arenaMobileClearHold();arenaProtaAttackPress('forward');arenaMobileBuzz('swipe');arenaMobileTouchState.tapCount=0;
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
            if(triggerProtagonistSpecialAttack(aim,moved?Math.sign(Math.round(dx/8)):undefined))arenaMobileBuzz('special');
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
    if(tap&&arenaMobileCanControl()&&typeof arenaMobileDefenseTap==='function'){arenaMobileDefenseTap(480);arenaMobileBuzz('guard');}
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
    const fullscreen=arenaFullscreenElement();
    const host=fullscreen?.matches?.('#card-9x16,#card-16x9')?fullscreen:document.body;
    if(host&&skills.parentElement!==host)host.appendChild(skills);
    skills.hidden=arenaPortableProfile.mode!==ARENA_MOBILE_MODES.DIRECTOR;
}
function arenaMobilePositionTestDrawer(){
    const drawer=document.getElementById('arenaPortableTestDrawer');
    if(!drawer)return;
    arenaMobileKeepStreamerSkillsVisible();
    const skills=document.getElementById('arenaStreamerSkillsDock');
    const fullscreen=arenaFullscreenElement();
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
    const fullscreen=arenaFullscreenElement();
    const card=fullscreen?.matches?.('#card-9x16,#card-16x9')
        ?fullscreen:fullscreen?.querySelector?.('#card-9x16,#card-16x9') ||
        (document.documentElement.classList.contains('arena-mobile-theater')?document.getElementById(monitorFocus==='16:9'?'card-16x9':'card-9x16'):null);
    const host=card||document.body;
    if(drawer.parentElement!==host)host.appendChild(drawer);
    // Position and opacity persist across opening, rotation and fullscreen.
    requestAnimationFrame(arenaMobilePositionTestDrawer);
}
// The drawer borrows a panel. On a PC it goes back to the same place in its side dock when the drawer lets it go;
// on a phone the docks are not used and it waits in arenaMobilePanelHost.
let arenaMobileBorrowedPanel=null;
function arenaMobileBorrowTestPanel(panel,mount){
    const marker=document.createComment('arena-test-panel');
    if(panel.parentElement?.classList.contains('arena-dock'))panel.before(marker);
    arenaMobileBorrowedPanel={panel,marker,open:panel.open,style:panel.style.cssText};
    mount.appendChild(panel);
}
function arenaMobileReturnTestPanel(mount){
    const panel=mount?.querySelector('.arena-work-panel'),borrowed=arenaMobileBorrowedPanel;
    arenaMobileBorrowedPanel=null;
    if(panel&&borrowed?.panel===panel&&borrowed.marker.isConnected&&!arenaWorkspace.mobile){
        borrowed.marker.replaceWith(panel);panel.open=borrowed.open;panel.style.cssText=borrowed.style;
        return;
    }
    borrowed?.marker.remove();
    if(panel)document.getElementById('arenaMobilePanelHost')?.appendChild(panel);
}
function arenaMobileSelectTestPanel(id){
    // v0.71: Modo espectador shows only what a viewer does; join, K.O. and scenario loaders stay on the PC.
    const allowed=['arenaPanelPowers','arenaPanelSocial','arenaPanelSimulation'];
    if(!allowed.includes(id))return false;
    const host=document.getElementById('arenaMobilePanelHost');
    const mount=document.getElementById('arenaPortableTestBody');
    if(!host||!mount)return false;
    arenaMobileReturnTestPanel(mount);
    const panel=document.getElementById(id);
    if(!panel)return false;
    arenaMobileBorrowTestPanel(panel,mount);panel.hidden=false;panel.open=true;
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
        arenaMobileReturnTestPanel(document.getElementById('arenaPortableTestBody'));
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
function arenaMobileNameSimulatedChat(){
    const label=document.querySelector('#arenaPanelSimulation label[for="autoAudienceRateLive"]'),select=document.getElementById('autoAudienceRateLive');
    if(label)label.textContent=arenaMobileText('💬 Chat simulado');if(select)select.setAttribute('aria-label',arenaMobileText('Chat simulado'));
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
    arenaMobileNameSimulatedChat();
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
    if(/titan|coloso/.test(cls))return ['🗿','Coloso'];
    if(/bushido/.test(cls))return ['🗡️','Katana'];
    if(/guardian/.test(cls))return ['🛡️','Giro'];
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
        const slot=button.querySelector('.arena-pad-icon');
        if(slot)slot.textContent=icon;else button.textContent=icon;
        button.dataset.skillIcon=icon;
    }
    const actor=arenaMobileActor(),command=CLASS_COMMANDS[actor?.archetypeKey]?.powers?.[0];
    const name=command?arenaPowerName(command):arenaMobileText(fallbackName);
    const validation=validateArenaSpecialAction(actor,command,'operator');
    const reason=actor?.castingSkill?'charging':validation.reason||'unavailable';
    const ready=arenaMobileCanControl()&&validation.allowed;
    const state=arenaMobileEditing?'editing':ready?'ready':reason;
    const seconds=state==='cooldown'?Math.ceil(Math.max(0,actor.aiSpecialCooldown)/60):null;
    // Never while the finger is on it: a disabled button would not hear it let go.
    const disabled=!arenaMobileEditing&&!ready&&!button.classList.contains('is-pressed');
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

// v0.89 · Each button shows what it will do right now: its picture and its name change with the
// stick and the fighter (🛡 Defensa → 💨 Dash with a direction, 🌀 Esquiva in the air; ↑ Salto → ⇈ Doble
// in the air; ⚔ Golpe → 💥 Remate on the 8th hit or while charging). A small arrow shows where it aims.
const ARENA_MOBILE_AIM_ARROWS=Object.freeze({up:'↑',down:'↓',upForward:['↖','↗'],downForward:['↙','↘']});
let arenaMobilePadContextKey='';
function arenaMobilePadContext(){
    const f=typeof arenaProta==='function'?arenaProta():null,iso=typeof activeMode!=='undefined'&&activeMode==='iso';
    const aim=typeof arenaMobileCurrentAim==='function'?arenaMobileCurrentAim():'forward';
    const arrow=a=>{const v=ARENA_MOBILE_AIM_ARROWS[a];return Array.isArray(v)?v[(f?.facing||1)>0?1:0]:v||'';};
    const dir=typeof arenaProtaDirection==='function'?arenaProtaDirection():[0,0];
    const out={arenaMobileGuard:['🛡','Defensa','',true],arenaMobileJump:['↑','Salto','',true],arenaMobileAttack:['⚔','Golpe',arrow(aim),true],
        arenaMobilePower:[null,'Especial',arrow(aim),true]};
    if(!f)return out;
    const air=!iso&&!f.onGround,moves=typeof ARENA_MOVES!=='undefined'?ARENA_MOVES:null;
    if(iso)out.arenaMobileGuard=['💨','Dash','',!(f.dashCooldown>0)];
    else if(air)out.arenaMobileGuard=['🌀','Esquiva','',!f.airDodgeUsed];
    else if(dir[0]&&!f.guarding)out.arenaMobileGuard=['💨','Dash','',!(f.dodgeCooldown>0)];
    if(air)out.arenaMobileJump=['⇈','Doble','',(f.jumpsLeft||0)>0];
    const tick=typeof arenaSimulationTick!=='undefined'?arenaSimulationTick:0;
    const charging=moves&&f.chargeFrames>=moves.chargeMin;
    const finisher=moves&&typeof arenaComboHits==='function'&&(f.chainCount||0)===arenaComboHits()-1&&tick-(f.chainAt??-999)<=moves.chainWindow;
    if(charging)out.arenaMobileAttack=['💥','Cargando',arrow(f.chargeAim||aim),true];
    else if(finisher)out.arenaMobileAttack=['💥','Remate',arrow(aim),true];
    return out;
}
function arenaMobileRefreshPadContext(){
    const ctx=arenaMobilePadContext(),key=JSON.stringify(ctx)+(typeof currentLanguage!=='undefined'?currentLanguage:'');
    if(key===arenaMobilePadContextKey)return;
    arenaMobilePadContextKey=key;
    for(const [id,[icon,label,aim,ready]] of Object.entries(ctx)){
        const node=document.getElementById(id);if(!node)continue;
        const text=arenaMobileText(label),slot=node.querySelector('.arena-pad-icon'),mark=node.querySelector('.arena-pad-aim');
        if(node.dataset.padLabel!==text)node.dataset.padLabel=text;
        node.dataset.padAction=label;
        if(icon&&slot&&slot.textContent!==icon)slot.textContent=icon;
        if(mark&&mark.textContent!==aim)mark.textContent=aim;
        node.classList.toggle('is-spent',!ready);
        if(id!=='arenaMobilePower'){node.title=text;node.setAttribute('aria-label',text);}
    }
}
function arenaMobilePadContextLoop(){
    const run=()=>{
        if(document.body?.classList.contains('touch-controls-active')&&!document.hidden)arenaMobileRefreshPadContext();
        requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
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
        actionLayer.setAttribute('aria-label','Acciones táctiles del Anfitrión');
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
    const size=Math.min(desiredSize,Math.max(56,Math.floor(Math.min(bounds.width,560)*.24)));
    const pad=ARENA_MOBILE_PAD,k=size/70;
    // v0.89 · ⚔ is the biggest button; the shelf is tall enough for the chosen pad.
    const controlHeight=Math.max(144,Math.ceil(size*pad.height));
    const root=document.documentElement;
    root.style.setProperty('--arena-mobile-button-size',size+'px');
    root.style.setProperty('--arena-mobile-player-shelf-height',controlHeight+'px');
    root.style.setProperty('--arena-mobile-joy-size',Math.round(116*k)+'px');
    root.style.setProperty('--arena-mobile-pad-zone',Math.round(pad.zone*100)+'%');
    const ids=['touchJoystick','arenaMobilePower','arenaMobileJump','arenaMobileAttack','arenaMobileGuard'];
    const sizes=Object.fromEntries(ids.map(id=>[id,id==='touchJoystick'?Math.round(116*k):Math.round(size*(pad.scale[id]||1))]));
    const clampPoint=(id,x,y)=>{const r=sizes[id]/2+4;return [
        Math.min(Math.max(r,x),Math.max(r,bounds.width-r)),
        id==='touchJoystick'?y:Math.min(Math.max(r,y),Math.max(r,controlHeight-r))];};
    const presetPoint=id=>{const [side,dx,top]=pad.points[id];return clampPoint(id,side==='R'?bounds.width-dx*k:dx*k,top*k);};
    const points={};
    for(const id of ids){
        const position=arenaMobileLayout.points[id];
        points[id]=arenaMobileLayout.custom&&position
            ?clampPoint(id,bounds.width*position[0]/100,controlHeight*position[1]/100)
            :presetPoint(id);
    }
    const actions=['arenaMobilePower','arenaMobileJump','arenaMobileAttack','arenaMobileGuard'];
    // v1.117 · Jump and ⚔ touch each other in the original layout: asking for a gap here undid every change of the player.
    const collides=()=>actions.some((id,i)=>actions.slice(i+1).some(other=>
        Math.hypot(points[id][0]-points[other][0],points[id][1]-points[other][1])<(sizes[id]+sizes[other])/2-4));
    if(collides()){
        // A saved custom layout may have intersecting hitboxes. Keep the user's
        // saved data, but show safe positions until it is moved again in Edit.
        for(const id of actions)points[id]=presetPoint(id);
        root.dataset.mobileAutoSeparated='true';
    }else delete root.dataset.mobileAutoSeparated;
    window.ArenaMobileLayoutPx={points,sizes,width:bounds.width,height:controlHeight};
    arenaMobilePadContextKey='';arenaMobileRefreshPadContext();
    for(const [id,[x,y]] of Object.entries(points)){
        const btn=document.getElementById(id);if(!btn)continue;
        if(id==='touchJoystick'){
            analog?.style.setProperty('--mobile-joy-x',x+'px');
            analog?.style.setProperty('--mobile-joy-y',y+'px');
        }else {
            btn.style.setProperty('--mobile-x',x+'px');
            btn.style.setProperty('--mobile-y',y+'px');
            btn.style.setProperty('--mobile-size',sizes[id]+'px');
        }
        btn.setAttribute('data-mobile-positioned','true');
        btn.setAttribute('aria-description',arenaMobileEditing?'Desliza para colocar el botón':'Posición ajustable desde Ajustes');
    }
    document.documentElement.classList.toggle('arena-mobile-edit-controls',arenaMobileEditing);
    const edit=document.getElementById('arenaMobileEditDone');if(edit)edit.hidden=!arenaMobileEditing;
    for(const id of ['arenaMobileSize','arenaMobileEditSize']){const slider=document.getElementById(id);if(slider)slider.value=String(desiredSize);}
    const bar=document.getElementById('arenaMobileEditBar');if(bar)bar.hidden=!arenaMobileEditing;
    const copy=document.getElementById('arenaMobileCopyLayout');
    if(copy)copy.textContent=arenaMobileText('Copiar a '+(arenaMobileModeKey()==='player'?'Espectador':'Jugador')+'…');
    const text=document.getElementById('arenaMobileSizeValue');
    if(text)text.textContent=size===desiredSize?size+' px':size+' px (adaptado; preferencia '+desiredSize+' px)';
}
// v1.69 · What the controls cover of the sideways picture, in its own units, for the camera (arenaPadNow in arena-game.js).
// Measured a few times per second, never while the stick is away under the thumb.
const arenaMobileCover={at:-1e9,list:null};
function arenaMobilePadCover(){
    const now=performance.now(),cover=arenaMobileCover;
    if(now-cover.at<300)return cover.list;
    if(document.getElementById('touchJoystick')?.classList.contains('is-floating')&&cover.list)return cover.list;
    cover.at=now;cover.list=null;
    if(!document.documentElement.classList.contains('arena-mobile-console')||!document.body.classList.contains('touch-controls-active')||arenaPortableProfile.touchMode!=='joystick')return null;
    const view=document.getElementById('viewport16x9')?.getBoundingClientRect();if(!view?.width)return null;
    const sx=arenaMobileView16W/view.width,sy=540/view.height,list=[];
    for(const id of ['touchJoystick','arenaMobilePower','arenaMobileJump','arenaMobileAttack','arenaMobileGuard']){
        const box=document.getElementById(id)?.getBoundingClientRect();if(!box?.width)continue;
        const left=box.left+box.width/2<view.left+view.width/2;
        list.push({side:left?-1:1,edge:((left?box.right:box.left)-view.left)*sx,top:(box.top-view.top)*sy});
    }
    return cover.list=list;
}
// v0.89 · The joystick follows the thumb: touching anywhere in the left part of the
// control area puts the stick under it; letting go sends it back to its place.
function arenaMobileInstallFloatingStick(){
    const dock=document.getElementById('touchControlDock'),stick=document.getElementById('touchJoystick');
    if(!dock||!stick||dock.dataset.floatingStick==='1')return;
    dock.dataset.floatingStick='1';
    const home=()=>{stick.classList.remove('is-floating');stick.style.removeProperty('--stick-float-x');stick.style.removeProperty('--stick-float-y');};
    dock.addEventListener('pointerdown',event=>{
        if(event.pointerType==='mouse'||arenaMobileEditing||arenaPortableProfile.touchMode!=='joystick'||!arenaMobileCanControl())return;
        if(stick.contains(event.target)){if(event.isTrusted)arenaMobileBuzz('stick');return;}
        event.preventDefault();event.stopPropagation();
        const rect=dock.getBoundingClientRect();
        stick.style.setProperty('--stick-float-x',Math.round(event.clientX-rect.left)+'px');
        stick.style.setProperty('--stick-float-y',Math.round(event.clientY-rect.top)+'px');
        stick.classList.add('is-floating');arenaMobileBuzz('stick');
        stick.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:event.pointerId,pointerType:event.pointerType,isPrimary:event.isPrimary,clientX:event.clientX,clientY:event.clientY,button:0,buttons:1}));
    },true);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,home);
    document.addEventListener('arena-touch-disable',home);
}
// back: what to do when the player ends with ✓.
let arenaMobileEditBack=null;
function arenaMobileEditButtons(on=true,back=null){
    if(on&&arenaPortableProfile.touchMode!=='joystick'&&arenaMobileModeKey()==='player')return;
    arenaMobileEditing=!!on;
    if(arenaMobileEditing){
        if(isSettingsOpen)toggleSettingsModal(false);
        closeArenaOperatorPopover(false);
        arenaMobileShowTestDrawer(false);
        document.dispatchEvent(new Event('arena-touch-disable'));
        arenaMobileEditBack=back;
    }else arenaMobileSaveLayout();
    arenaMobileApplyLayout();
    updateTouchControlsVisibility();
    requestAnimationFrame(arenaPortableFitMobileStage);
    if(!arenaMobileEditing&&arenaMobileEditBack){const then=arenaMobileEditBack;arenaMobileEditBack=null;then();}
}
function arenaMobileSetButtonSize(size){
    arenaMobileLayout.size=Math.max(56,Math.min(94,Number(size)||70));
    arenaMobileApplyLayout();arenaMobileSaveLayout();
    requestAnimationFrame(arenaPortableFitMobileStage);
}
function arenaMobileResetButtons(){
    arenaMobileLayout={size:70,custom:false,points:Object.fromEntries(Object.entries(arenaMobileLayoutDefaults).map(([k,v])=>[k,[...v]]))};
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
    control.innerHTML='<h3>📱 Controles y distribución por modo</h3><fieldset id="arenaMobileTouchModeOptions"><legend>Elige cómo controlar al Anfitrión</legend><label><input type="radio" name="arenaMobileTouchMode" value="touch"> Táctil total — sin botones sobre el juego</label><label><input type="radio" name="arenaMobileTouchMode" value="joystick"> Joystick — analógico izquierdo y botones acomodables</label></fieldset><p id="arenaMobileTouchHelp">Elige un esquema de controles. Tus preferencias se guardan.</p><div id="arenaMobileArrangeSettings"><p>Mueve el analógico y los botones a posiciones cómodas. Guarda cada cambio para próximas partidas.</p><button type="button" id="arenaMobileArrange">✥ Acomodar analógico y botones</button><label for="arenaMobileSize">Tamaño de botones <output id="arenaMobileSizeValue">70 px</output></label><input id="arenaMobileSize" type="range" min="56" max="94" step="2" value="70"><button type="button" id="arenaMobileReset">↺ Restablecer posiciones</button><small>Multitáctil: hasta 5 dedos. Apunta ↑ o ↓ con el joystick y pulsa ⚔ (golpe) o ⚡ (especial). Mantén ⚔ para un remate y 🛡 para defenderte. ↑ salta; 2 toques hacen doble salto.</small></div>';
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
            if(!arenaMobileLayout.custom){
                // First drag: freeze the preset where it is shown, then move only this control.
                const shown=window.ArenaMobileLayoutPx;
                if(shown)for(const [key,[px,py]] of Object.entries(shown.points))arenaMobileLayout.points[key]=[Math.round(px/rect.width*1000)/10,Math.round(py/rect.height*1000)/10];
                arenaMobileLayout.custom=true;
            }
            const radius=(window.ArenaMobileLayoutPx?.sizes?.[id]||arenaMobileLayout.size)/2+3;
            const x=Math.max(radius,Math.min(rect.width-radius,event.clientX-rect.left));
            const y=Math.max(radius,Math.min(rect.height-radius,event.clientY-rect.top));
            const before=arenaMobileLayout.points[id];
            arenaMobileLayout.points[id]=[Math.round(x/rect.width*1000)/10,Math.round(y/rect.height*1000)/10];
            arenaMobileApplyLayout();
            // A button stops beside its neighbour; on top of it all of them would jump to the original layout.
            if(document.documentElement.dataset.mobileAutoSeparated&&before){arenaMobileLayout.points[id]=before;arenaMobileApplyLayout();}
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
        ['arenaMobileJump',()=>{if(typeof arenaJumpHoldPress==='function')arenaJumpHoldPress();arenaMobileJumpTap();},()=>{if(typeof arenaJumpHoldRelease==='function')arenaJumpHoldRelease();}],
        ['arenaMobileAttack',()=>attackHeld()?arenaProtaAttackPress(arenaMobileCurrentAim()):arenaMobileMelee(arenaMobileCurrentAim()),
            ()=>{if(attackHeld())arenaProtaAttackRelease(arenaMobileCurrentAim());},
            ()=>{if(!attackHeld())return arenaMobileMelee(arenaMobileCurrentAim());const aim=arenaMobileCurrentAim();arenaProtaAttackPress(aim);arenaProtaAttackRelease(aim);}],
        ['arenaMobilePower',()=>triggerProtagonistSpecialAttack(arenaMobileCurrentAim())],
        ['arenaMobileGuard',()=>triggerProtagonistDefense(true),()=>triggerProtagonistDefense(false),()=>arenaMobileDefenseTap()]
    ]){
        const button=document.getElementById(id);if(!button)continue;
        button.onclick=null;
        const held=new Set();let lastTouchAt=-1000;
        const slide=id==='arenaMobileJump'?null:arenaMobileSlideButton(id,button);
        button.addEventListener('pointerdown',event=>{
            if(!['touch','pen'].includes(event.pointerType)||arenaMobileEditing
                ||arenaPortableProfile.touchMode!=='joystick'||!arenaMobileCanControl())return;
            if(!arenaMobileClaimTouchContact(event))return;
            lastTouchAt=performance.now();held.add(event.pointerId);
            event.preventDefault();event.stopImmediatePropagation();
            try{button.setPointerCapture(event.pointerId);}catch(_){}
            button.classList.add('is-pressed');
            if(slide&&arenaMobileAimMode!=='off'&&(slide.active()||slide.press(event)))return;
            if(id==='arenaMobileAttack')arenaMobileBuzz('attack');else if(id==='arenaMobilePower')arenaMobileBuzz('power');else if(id==='arenaMobileGuard')arenaMobileBuzz('guard');
            action();
        });
        const release=event=>{
            if(!held.has(event.pointerId))return;
            held.delete(event.pointerId);arenaMobileReleaseTouchContact(event);
            event.preventDefault();event.stopPropagation();lastTouchAt=performance.now();
            if(!held.size)button.classList.remove('is-pressed');
            if(slide?.active()){slide.release(event,event.type==='pointerup');return;}
            if(!held.size)letGo?.();
        };
        button.addEventListener('pointermove',event=>slide?.move(event));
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
        document.addEventListener('arena-touch-disable',()=>{button.classList.remove('is-pressed');if(held.size){held.clear();if(slide?.active())slide.stop();else letGo?.();}});
    }
    arenaMobileInstallFloatingStick();
    const done=document.createElement('button');done.id='arenaMobileEditDone';done.type='button';
    done.textContent='✓';done.title='Guardar posiciones';done.setAttribute('aria-label','Guardar posiciones');done.hidden=true;
    done.onclick=()=>arenaMobileEditButtons(false);
    document.getElementById('arenaMobileFloating')?.appendChild(done);
    // v1.117 · The size and the way back to the factory, in sight while the buttons are being moved.
    const bar=document.createElement('div');bar.id='arenaMobileEditBar';bar.hidden=true;
    bar.innerHTML='<p>Arrastra cada botón a su lugar</p><label><span>Tamaño</span><input type="range" id="arenaMobileEditSize" min="56" max="94" step="1"></label><button type="button" id="arenaMobileEditReset">Como venían</button>';
    document.body.appendChild(bar);
    document.getElementById('arenaMobileEditSize').oninput=event=>arenaMobileSetButtonSize(event.target.value);
    document.getElementById('arenaMobileEditReset').onclick=arenaMobileResetButtons;
    arenaMobileInstallLayoutSettings();
    window.addEventListener('resize',()=>requestAnimationFrame(arenaMobileApplyLayout));
    document.addEventListener('fullscreenchange',()=>requestAnimationFrame(arenaMobileApplyLayout));
    arenaMobileApplyLayout();
    if(typeof arenaMobileLocalizeAll==='function')arenaMobileLocalizeAll();
}

// v1.104 · One finger on ⚔, Especial or 💨/🛡: it aims while it slides and acts when it lets go.
// Without a slide it is a tap, and goes where the stick points. Back to the middle of the button, nothing comes out.
function arenaMobileSlideButton(id,button){
    let touch=null;
    const attack=id==='arenaMobileAttack',power=id==='arenaMobilePower';
    const way=()=>{
        const w=arenaMobileSlideWay(touch.x-touch.startX,touch.y-touch.startY,performance.now()-touch.at);
        // On the platforms a dodge from the floor only goes to the sides.
        if(w&&!attack&&!power&&activeMode!=='iso'&&arenaMobileActor()?.onGround){if(!w.x)return null;w.y=0;}
        return w;
    };
    const show=w=>{
        const len=w?Math.hypot(w.x,w.y):1;
        window.ArenaMobileAim=w?{x:w.x/len,y:w.y/len}:null;
        button.classList.toggle('is-aiming',!!w);
        if(w)button.style.setProperty('--aim-edge',Math.round(button.offsetWidth/2-5)+'px');
        if(w)button.style.setProperty('--aim-turn',Math.round(Math.atan2(w.y,w.x)*180/Math.PI)+'deg');
    };
    const end=()=>{touch=null;show(null);};
    // Turns the fighter toward the hit. In the air of the platforms it keeps its side, and a hit behind is the back kick.
    const face=(f,w)=>{
        if(!w.x||activeMode!=='iso'&&!f.onGround)return arenaAirBackAim(f,w.aim,w.x);
        f.facing=w.x;return w.aim;
    };
    const tapAim=f=>arenaAirBackAim(f,arenaMobileCurrentAim(),arenaProtaDirection()[0]);
    return {
        active:()=>!!touch,
        // false: this press is not for aiming and acts at once, as always (a grab, a block just in time, the edge).
        press(event){
            const f=arenaMobileActor();if(!f)return false;
            let guard=false;
            if(attack){
                if(f.guarding)return false;
                arenaProtaAttackPress(arenaMobileCurrentAim(),true);
            }else if(!power){
                if(f.staggerTimer>0||f.ledgeHang||!f.onGround&&f.launchFly)return false;
                if(activeMode!=='iso'&&f.onGround&&!arenaProtaDirection()[0]){guard=true;triggerProtagonistDefense(true);}
            }
            touch={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,at:performance.now(),moved:false,aim:'',guard};
            arenaMobileBuzz(attack?'attack':power?'power':'guard');
            return true;
        },
        move(event){
            if(touch?.pointerId!==event.pointerId)return;
            touch.x=event.clientX;touch.y=event.clientY;
            const w=way(),name=w?w.aim+w.x:'';
            if(w)touch.moved=true;
            if(name&&name!==touch.aim)arenaMobileBuzz('stick');
            touch.aim=name;show(w);
        },
        release(event,done){
            if(touch?.pointerId!==event.pointerId)return;
            if(!done||!arenaMobileCanControl()){this.stop();return;}
            touch.x=event.clientX;touch.y=event.clientY;
            const w=way(),cancel=!w&&touch.moved,guard=touch.guard,f=arenaMobileActor();end();
            if(w)window.ArenaMobileAimed={id,at:Date.now()}; // the training ticks its steps with it
            if(attack)arenaProtaAttackRelease(cancel?'forward':w?face(f,w):tapAim(f),cancel);
            else if(power){if(!cancel){if(w)triggerProtagonistSpecialAttack(w.aim,w.x);else triggerProtagonistSpecialAttack(arenaMobileCurrentAim());}}
            else{
                if(guard)triggerProtagonistDefense(false);
                if(w)arenaDefensePress(f,w.x,w.y);
                else if(!guard&&!cancel)arenaDefensePress(f,...arenaProtaDirection());
            }
        },
        stop(){
            const guard=touch?.guard;end();
            if(attack)arenaProtaAttackRelease('forward',true);else if(guard)triggerProtagonistDefense(false);
        }
    };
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
        if(id==='arenaMobileMoreBtn')node.textContent=label;
        else node.replaceChildren(Object.assign(document.createElement('span'),{className:'arena-pad-icon',textContent:label}),
            Object.assign(document.createElement('span'),{className:'arena-pad-aim',ariaHidden:'true'}));
        node.removeAttribute('data-workspace-copy');node.classList.add('arena-portable-round-control');
        node.title=arenaMobileText({arenaMobileJump:'Saltar',arenaMobileAttack:'Golpe básico',arenaMobilePower:'Poder especial',arenaMobileGuard:'Defensa',arenaMobileMoreBtn:'Abrir menú'}[id]);
        node.setAttribute('aria-label',node.title);
    }
    arenaMobileLoadModeLayout();
    arenaMobileSwitchLayout();
    arenaMobileInstallTestDrawer();
    arenaMobileInstallStreamerSkills();
    arenaMobileInstallControlDragging();
    setInterval(arenaMobileRefreshSkillIcon,250);
    arenaMobilePadContextLoop();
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
// v0.92 · Mando: an Xbox, PlayStation or other controller (Bluetooth or cable) plays like the touch pad.
// Stick or cross moves and aims, A/✕ jumps, X/□ hits (hold to charge), B/○ or L defends, Y/△ or R is the special,
// Start pauses. While the controller is in use the touch buttons hide; touching the screen brings them back.
const ARENA_MOBILE_PAD_BUTTONS=Object.freeze({jump:[0],attack:[2],guard:[1,4,6],power:[3,5,7],start:[9],back:[1],up:[12],down:[13],left:[14],right:[15]});
const arenaMobileGamepad={frame:0,held:{},moving:false,used:false,announced:false};
function arenaMobileGamepadList(){try{return [...(navigator.getGamepads?.()||[])].filter(Boolean);}catch(_){return [];}}
function arenaMobileGamepadUse(on){
    arenaMobileGamepad.used=on;document.documentElement.classList.toggle('arena-mobile-gamepad',on);
    if(on&&!arenaMobileGamepad.announced){arenaMobileGamepad.announced=true;
        arenaPortableReport?.(arenaMobileText('🎮 Mando listo: A/✕ salta · X/□ golpe · B/○ defensa · Y/△ especial · Start pausa'));}
}
function arenaMobileGamepadRelease(){
    const held=arenaMobileGamepad.held;
    if(held.attack&&typeof arenaProtaAttackRelease==='function')arenaProtaAttackRelease(arenaMobileCurrentAim());
    if(held.guard)triggerProtagonistDefense(false);
    arenaMobileGamepad.held={};
    if(arenaMobileGamepad.moving){arenaMobileGamepad.moving=false;arenaMobileClearDirections();window.ArenaMobileJoystickAim='forward';}
}
function arenaMobileGamepadPoll(){
    arenaMobileGamepad.frame=0;
    const pads=arenaMobileGamepadList();
    if(!pads.length){arenaMobileGamepadRelease();arenaMobileGamepadUse(false);return;}
    const down=name=>pads.some(pad=>ARENA_MOBILE_PAD_BUTTONS[name].some(i=>{const b=pad.buttons[i];return !!b&&(b.pressed||b.value>.5);}));
    const now=Object.fromEntries(Object.keys(ARENA_MOBILE_PAD_BUTTONS).map(name=>[name,down(name)]));
    let nx=(now.right?1:0)-(now.left?1:0),ny=(now.down?1:0)-(now.up?1:0);
    for(const pad of pads){const x=pad.axes[0]||0,y=pad.axes[1]||0;if(Math.hypot(x,y)>Math.hypot(nx,ny)*.99&&Math.hypot(x,y)>.25){nx=x;ny=y;}}
    const held=arenaMobileGamepad.held,pressed=name=>now[name]&&!held[name];
    if(Object.values(now).some(Boolean)||Math.hypot(nx,ny)>.5){if(!arenaMobileGamepad.used)arenaMobileGamepadUse(true);}
    if(pressed('start')){
        const sheet=document.getElementById('arenaGamePause');
        if(sheet&&!sheet.hidden)arenaGameLeavePause();else if(arenaMobileCanControl())document.getElementById('arenaMobilePause')?.click();
    }
    if(!arenaMobileCanControl()){if(typeof arenaPlayPadMenu==='function')arenaPlayPadMenu(nx,ny,pressed);arenaMobileGamepadRelease();arenaMobileGamepad.held={...now,attack:false,guard:false};
        arenaMobileGamepad.frame=requestAnimationFrame(arenaMobileGamepadPoll);return;}
    const len=Math.hypot(nx,ny);
    if(len>.32){
        const dead=.32;arenaMobileGamepad.moving=true;
        window.ArenaMobileJoystickAim=len<.44?'forward':arenaAimFromVector(nx,ny);
        keys.a=nx<-dead;keys.d=nx>dead;keys.s=ny>dead;keys.w=activeMode==='iso'&&ny<-dead;
    }else if(arenaMobileGamepad.moving){arenaMobileGamepad.moving=false;arenaMobileClearDirections();window.ArenaMobileJoystickAim='forward';}
    const charge=typeof arenaProtaAttackPress==='function';
    if(pressed('jump')){if(typeof arenaJumpHoldPress==='function')arenaJumpHoldPress();arenaMobileJumpTap();}
    else if(held.jump&&!now.jump&&typeof arenaJumpHoldRelease==='function')arenaJumpHoldRelease();
    if(pressed('attack'))charge?arenaProtaAttackPress(arenaMobileCurrentAim()):arenaMobileMelee(arenaMobileCurrentAim());
    else if(held.attack&&!now.attack&&charge)arenaProtaAttackRelease(arenaMobileCurrentAim());
    if(pressed('guard'))triggerProtagonistDefense(true);else if(held.guard&&!now.guard)triggerProtagonistDefense(false);
    if(pressed('power'))triggerProtagonistSpecialAttack(arenaMobileCurrentAim());
    arenaMobileGamepad.held=now;
    arenaMobileGamepad.frame=requestAnimationFrame(arenaMobileGamepadPoll);
}
function arenaMobileInstallGamepad(){
    if(typeof navigator.getGamepads!=='function')return;
    const start=()=>{if(!arenaMobileGamepad.frame)arenaMobileGamepad.frame=requestAnimationFrame(arenaMobileGamepadPoll);};
    window.addEventListener('gamepadconnected',start);
    window.addEventListener('gamepaddisconnected',()=>{if(!arenaMobileGamepadList().length){arenaMobileGamepadRelease();arenaMobileGamepadUse(false);}});
    document.addEventListener('pointerdown',event=>{if(arenaMobileGamepad.used&&event.pointerType==='touch')arenaMobileGamepadUse(false);},true);
    document.addEventListener('arena-touch-disable',arenaMobileGamepadRelease);
    if(arenaMobileGamepadList().length)start();
}
window.addEventListener('load',arenaMobileInstallGamepad,{once:true});
window.addEventListener('load',installArenaMobileTouch,{once:true});
window.ArenaMobileTouch=Object.freeze({
    openTests:arenaMobileShowTestDrawer,selectTest:arenaMobileSelectTestPanel,editButtons:arenaMobileEditButtons,setButtonSize:arenaMobileSetButtonSize,resetButtons:arenaMobileResetButtons,
    setTouchMode:arenaMobileSetTouchMode,getTouchMode(){return arenaPortableProfile.touchMode;},
    setAimMode:arenaMobileSetAimMode,getAimMode(){return arenaMobileAimMode;},
    setVibration:arenaMobileSetVibration,getVibration(){return arenaMobileVibration;},
    getGamepad(){return {used:arenaMobileGamepad.used,polling:!!arenaMobileGamepad.frame,pads:arenaMobileGamepadList().length};},
    getLayout(){return JSON.parse(JSON.stringify(arenaMobileLayout));},
    getLayouts(){return JSON.parse(JSON.stringify(arenaMobileLayouts));},switchLayout:arenaMobileSwitchLayout,copyLayout:arenaMobileCopyLayout,
    getState(){return {gestureActive:arenaMobileTouchState.pointerId!==null||arenaMobileActionState.pointerId!==null,tapCount:arenaMobileTouchState.tapCount,contacts:window.ArenaMobileContacts?.size||0,testOpen:arenaMobileTestState.open,testPanel:arenaMobileTestState.active};}
});
