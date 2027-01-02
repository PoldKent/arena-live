// v1.120 · Multijugador «En esta pantalla», asked by PolKent: from 2 to 8 people on one screen, without internet. Each one has a
// controller, half of the keyboard or the touch screen, in any mix. They all choose at the same time and fight under one camera.
// A person who shares the screen fights like a friend of a room: the fighter has its own buttons (`netCtl`, engine/arena-game.js)
// and `arenaNetAct` does each action for it. Whoever plays with the touch is the protagonist of always, with the same gestures.
const ARENA_LOCAL_COLORS=Object.freeze(['#ff5548','#4aa3ff','#ffd23f','#4fd06f','#ff8a2b','#c07bff','#5fe3e0','#ff8fd0']);
const ARENA_LOCAL_MAX=ARENA_LOCAL_COLORS.length,ARENA_LOCAL_WAIT=3000;
// Two hands on one keyboard. Neither uses P nor Esc, which pause.
const ARENA_LOCAL_KEYS=Object.freeze({
    left:Object.freeze({w:'up',a:'left',s:'down',d:'right',space:'jump',f:'attack',g:'special',r:'guard',t:'grab'}),
    right:Object.freeze({arrowup:'up',arrowleft:'left',arrowdown:'down',arrowright:'right',i:'jump',k:'attack',l:'special',j:'guard',u:'grab',o:'dash'})
});
// What the keys of the fight do while choosing.
const ARENA_LOCAL_CHOOSE=Object.freeze({jump:'ok',attack:'ok',special:'look',guard:'back',grab:'team',dash:'back',up:'up',down:'down',left:'left',right:'right'});
// slots: who is choosing, by place (P1 to P8). fight: those of the fight that is on. `on` lasts from the first fight to the title.
const arenaLocal={on:false,slots:Array(ARENA_LOCAL_MAX).fill(null),fight:[],bots:false,startAt:0,timer:0,bars:0,pads:null,pointer:'',froze:false,calmUntil:0,rule:0};
const arenaLocalOn=()=>arenaLocal.on;
const arenaLocalSheetOpen=()=>document.getElementById('arenaGameLocal')?.hidden===false;
const arenaLocalFighting=()=>arenaLocal.on&&gameState==='COMBAT'&&!isGamePaused&&!isSettingsOpen&&!arenaPortableSetupOpen&&!arenaLocalSheetOpen();
const arenaLocalSeats=()=>arenaLocal.slots.filter(Boolean);
const arenaLocalFighter=seat=>fighters.find(f=>f.id===seat.id)||null;
const arenaLocalPadState=held=>({held,moving:false,used:true,stick:null,felt:null});
const arenaLocalHand=name=>Object.keys(ARENA_LOCAL_KEYS).find(hand=>Object.hasOwn(ARENA_LOCAL_KEYS[hand],name))||null;

// ----- Choosing -----
function arenaLocalCast(){
    const only=arenaCombatRules.classRule,classes=Object.keys(ARENA_PICK_TINT).filter(key=>only==='any'||only===key);
    return classes.flatMap(key=>[0,1,2,3].map(skin=>[key,skin]));
}
function arenaLocalJoin(device){
    const slot=arenaLocal.slots.indexOf(null);if(slot<0||arenaLocal.slots.some(s=>s?.device===device))return null;
    // The first one starts with the fighter of the game; the others with somebody nobody has.
    const cast=arenaLocalCast(),taken=new Set(arenaLocalSeats().map(s=>s.classKey+s.skin)),p=arenaPortableProfile,mine=cast.find(([key,skin])=>key===p.classKey&&skin===(p.skin||0));
    const free=cast.filter(([key,skin])=>!taken.has(key+skin)),[classKey,skin]=!taken.size&&mine||free[Math.floor(Math.random()*free.length)]||cast[0];
    const seat={slot,device,classKey,skin,look:arenaRosterLook(classKey,skin),team:['blue','red'][slot%2],ready:false,taps:{},pad:arenaLocalPadState({}),id:null,lost:false};
    arenaLocal.slots[slot]=seat;arenaLocalChanged();return seat;
}
function arenaLocalLeave(seat){arenaLocal.slots[seat.slot]=null;arenaLocalChanged();}
function arenaLocalTurn(seat,by,rows=false){
    const cast=arenaLocalCast(),at=cast.findIndex(([key,skin])=>key===seat.classKey&&skin===seat.skin);
    const [classKey,skin]=cast[((at<0?0:at)+by*(rows?4:1)+cast.length)%cast.length];
    Object.assign(seat,{classKey,skin,look:arenaRosterLook(classKey,skin)});arenaLocalChanged();
}
// By teams they are always two, as small as the people allow.
const arenaLocalSquadSize=(people=arenaLocalSeats().length)=>people<=4?'2x2':people<=6?'2x3':'2x4';
function arenaLocalTeams(seats=arenaLocalSeats()){return arenaSquads.on?arenaSquadSeats(seats.map(s=>s.team),ARENA_SQUAD_SIZES[arenaLocalSquadSize(seats.length)]):seats.map(()=>'');}
function arenaLocalSwapTeam(seat){
    if(!arenaSquads.on)return;
    const seats=arenaLocalSeats(),teams=arenaLocalTeams(seats),me=seats.indexOf(seat),from=teams[me],to=from==='blue'?'red':'blue',size=ARENA_SQUAD_SIZES[arenaLocalSquadSize(seats.length)][1];
    seats.forEach((s,i)=>{s.team=teams[i];});
    // A full team changes its last one for whoever comes.
    if(teams.filter(team=>team===to).length>=size)seats.filter((s,i)=>teams[i]===to).pop().team=from;
    seat.team=to;arenaLocalChanged();
}
// Why the fight cannot start yet, or '' when it can.
function arenaLocalMissing(){
    const seats=arenaLocalSeats();
    if(seats.length<2)return 'Faltan jugadores';
    if(arenaSquads.on&&!arenaLocal.bots&&new Set(arenaLocalTeams(seats)).size<2)return 'Falta un equipo';
    return seats.every(s=>s.ready)?'':'Empieza con todos listos';
}
function arenaLocalChanged(){
    if(arenaFixed.choice==='1v1'&&arenaLocalSeats().length>2)setArenaFixedStage('smash'); // a duel is between two
    arenaLocal.startAt=arenaLocalMissing()?0:performance.now()+ARENA_LOCAL_WAIT;
    arenaLocalDraw();
}
// One step of whoever sits there, from any device.
function arenaLocalInput(seat,act){
    const chief=seat.ready&&seat===arenaLocalSeats()[0]; // once ready, the first one also goes through the rules
    if(act==='start'){if(!arenaLocalMissing())arenaLocalGo();else if(!seat.ready)arenaLocalInput(seat,'ok');return;}
    if(act==='back'){if(seat.ready){seat.ready=false;arenaLocal.rule=-1;arenaLocalChanged();}else arenaLocalLeave(seat);return;}
    if(chief&&act!=='team'&&act!=='look'){
        const rules=[...document.querySelectorAll('#arenaLocalRules [data-local-rule]')],at=arenaLocal.rule;
        if(act==='left'||act==='right'){arenaLocal.rule=at<0?0:(at+(act==='left'?-1:1)+rules.length)%rules.length;arenaLocalDraw();}
        else if(at>=0)arenaLocalRule(rules[at].dataset.localRule,act==='down'?-1:1);
        return;
    }
    if(seat.ready&&act!=='team')return;
    if(act==='ok'){seat.ready=true;arenaLocal.rule=-1;arenaLocalChanged();}
    else if(act==='left'||act==='right')arenaLocalTurn(seat,act==='left'?-1:1);
    else if(act==='up'||act==='down')arenaLocalTurn(seat,act==='up'?-1:1,true);
    else if(act==='look'){seat.look=(seat.look+1)%5;arenaLocalChanged();}
    else if(act==='team')arenaLocalSwapTeam(seat);
}
function arenaLocalRule(key,step=1){
    const turn=(list,now)=>list[(Math.max(0,list.indexOf(now))+step+list.length)%list.length];
    if(key==='stage')setArenaFixedStage(turn(Object.keys(ARENA_RULE_STAGES).filter(stage=>stage!=='1v1'||arenaLocalSeats().length<3),arenaFixed.choice));
    else if(key==='sides')setArenaSquads({on:!arenaSquads.on});
    else if(key==='bots')arenaLocal.bots=!arenaLocal.bots;
    else{ // the lives and, after them, the time
        const list=[...ARENA_GAME_LIVES.map(n=>'lives:'+n),...ARENA_GAME_TIMES.map(([n])=>'time:'+n)],[kind,value]=turn(list,arenaGameRuleKind()+':'+ARENA_ROSTER_RULES.amount.now()).split(':');
        arenaGameSetRule(kind,Number(value));
    }
    arenaRulesChanged();arenaLocalChanged();
}
function arenaLocalRuleText(key){
    const t=arenaMobileText,amount=ARENA_ROSTER_RULES.amount;
    return key==='stage'?t(ARENA_RULE_STAGES[arenaFixed.choice]):key==='sides'?t(ARENA_RULE_SIDES[arenaSquads.on?'on':'off'])
        :key==='bots'?t('Bots')+': '+t(arenaLocal.bots?'Sí':'No'):t(amount.label())+': '+amount.text(amount.now());
}
const ARENA_LOCAL_MOVES=Object.freeze([['Salto','jump'],['Golpe','attack'],['Especial','special'],['Defensa','guard'],['Agarre','grab'],['Dash','dash']]);
const arenaLocalKeyOf=(hand,action)=>{const name=Object.keys(ARENA_LOCAL_KEYS[hand]).find(key=>ARENA_LOCAL_KEYS[hand][key]===action);return name?arenaKeyLabel(name):'';};
// Once ready, whoever plays with half of the keyboard sees its keys on the card. They are also in Cómo pelear.
const arenaLocalKeysText=hand=>ARENA_LOCAL_MOVES.filter(([,action])=>arenaLocalKeyOf(hand,action)).map(([name,action])=>arenaLocalKeyOf(hand,action)+' '+arenaMobileText(name)).join(' · ');
function arenaLocalHelpHTML(){
    const t=text=>escapeHTML(arenaMobileText(text)),row=(name,left,right)=>'<div class="arena-game-move"><b>'+t(name)+'</b><span>'+escapeHTML(left+' | '+right)+'</span></div>',twice=arenaMobileText('Dos toques');
    return '<h3>'+t('En esta pantalla')+'</h3>'+row('Teclado',arenaMobileText('Teclado izquierdo'),arenaMobileText('Teclado derecho'))+row('Moverse','W A S D','↑ ← ↓ →')
        +ARENA_LOCAL_MOVES.map(([name,action])=>row(name,arenaLocalKeyOf('left',action)||twice,arenaLocalKeyOf('right',action))).join('')+row('Pausa','Esc','Esc');
}
const ARENA_LOCAL_ICONS=Object.freeze({
    pad:'<svg viewBox="0 0 24 16" aria-hidden="true"><path fill="currentColor" d="M5 1h14l4 9v4h-4l-3-4H8l-3 4H1v-4z"/><path fill="#0b0a14" d="M6 4h2v2h2v2H8v2H6V8H4V6h2zM16 4h2v2h-2zM18 7h2v2h-2z"/></svg>',
    keys:'<svg viewBox="0 0 24 16" aria-hidden="true"><path fill="currentColor" d="M1 2h22v12H1z"/><path fill="#0b0a14" d="M4 4h2v2H4zM8 4h2v2H8zM12 4h2v2h-2zM16 4h4v2h-4zM4 8h2v2H4zM8 8h2v2H8zM12 8h2v2h-2zM16 8h4v2h-4zM7 11h10v2H7z"/></svg>',
    touch:'<svg viewBox="0 0 24 16" aria-hidden="true"><path fill="currentColor" d="M7 0h10v16H7z"/><path fill="#0b0a14" d="M9 2h6v10H9zM11 13h2v2h-2z"/></svg>'
});
const arenaLocalIcon=device=>ARENA_LOCAL_ICONS[typeof device==='number'?'pad':device==='touch'?'touch':'keys'];
function arenaLocalDeviceName(device){const t=arenaMobileText;return typeof device==='number'?t('Mando')+' '+(device+1):t(device==='left'?'Teclado izquierdo':device==='right'?'Teclado derecho':'Táctil');}
function arenaLocalDraw(){
    const grid=document.getElementById('arenaLocalGrid');if(!grid||!arenaLocalSheetOpen())return;
    const t=arenaMobileText,seats=arenaLocalSeats(),teams=arenaLocalTeams(seats),next=arenaLocal.slots.indexOf(null);
    document.getElementById('arenaLocalTitle').textContent=t('En esta pantalla');
    document.getElementById('arenaLocalCount').textContent=t('{n} de {m} jugadores').replace('{n}',seats.length).replace('{m}',ARENA_LOCAL_MAX);
    document.getElementById('arenaLocalHint').textContent=t('◀ ▶ luchador · ▲ ▼ clase · salto: listo · defensa: atrás · especial: traje');
    [...grid.children].forEach((card,slot)=>{
        const seat=arenaLocal.slots[slot],key=seat?[seat.device,currentLanguage].join():'';
        if(card.dataset.seat!==key||!card.firstChild){
            card.dataset.seat=key;card.className='arena-local-card'+(seat?'':' is-empty');
            card.innerHTML=seat?'<header><b>P'+(slot+1)+'</b>'+arenaLocalIcon(seat.device)+'<span>'+escapeHTML(arenaLocalDeviceName(seat.device))+'</span><button type="button" data-local="leave" tabindex="-1" aria-label="'+escapeHTML(t('Salir'))+'">✕</button></header>'
                    +'<div><button type="button" data-local="left" tabindex="-1" aria-label="◀">◀</button><button type="button" data-local="look" tabindex="-1" aria-label="'+escapeHTML(t('Cambiar traje'))+'"><canvas></canvas></button><button type="button" data-local="right" tabindex="-1" aria-label="▶">▶</button></div>'
                    +'<strong></strong><small></small><button type="button" data-local="team" tabindex="-1" hidden></button><button type="button" data-local="ready" tabindex="-1"></button>'
                :'<button type="button" data-local="join" tabindex="-1"><b>P'+(slot+1)+'</b><i>'+Object.values(ARENA_LOCAL_ICONS).join('')+'</i><span></span></button>';
        }
        if(!seat){card.classList.toggle('is-next',slot===next);card.querySelector('span').textContent=slot===next?t('Pulsa un botón o toca aquí para entrar'):'';return;}
        const [tint,deep]=ARENA_ROSTER_TINT[seat.classKey];card.style.setProperty('--tint',tint);card.style.setProperty('--deep',deep);
        card.classList.toggle('is-ready',seat.ready);
        card.querySelector('strong').textContent=arenaRosterName(seat.classKey,seat.skin);const small=card.querySelector('small');small.textContent=seat.ready&&ARENA_LOCAL_KEYS[seat.device]?arenaLocalKeysText(seat.device):localizedClassName(seat.classKey);card.classList.toggle('is-keys',seat.ready&&!!ARENA_LOCAL_KEYS[seat.device]);
        const ready=card.querySelector('[data-local=ready]');ready.textContent=t(seat.ready?'¡Listo!':'Eligiendo');ready.setAttribute('aria-pressed',String(seat.ready));
        const team=card.querySelector('[data-local=team]'),side=ARENA_SQUADS.find(s=>s.key===teams[seats.indexOf(seat)]);team.hidden=!side;
        if(side){team.textContent=arenaSquadName(side.key);team.style.background=side.color;}
        arenaRosterDrawFace(card.querySelector('canvas'),seat.classKey,seat.skin,seat.look,true);
    });
    const rules=[...document.querySelectorAll('#arenaLocalRules [data-local-rule]')];
    rules.forEach((b,i)=>{b.textContent=arenaLocalRuleText(b.dataset.localRule);b.classList.toggle('is-at',i===arenaLocal.rule);});arenaRulesFitText(rules);
    arenaLocalTick();
}
function arenaLocalTick(){
    const go=document.getElementById('arenaLocalGo');if(!go||!arenaLocalSheetOpen())return;
    const missing=arenaLocalMissing(),left=arenaLocal.startAt-performance.now();
    if(!missing&&left<=0){arenaLocalGo();return;}
    const text=missing?arenaMobileText(missing):arenaMobileText('Empieza en {n}').replace('{n}',Math.ceil(left/1000));
    if(go.textContent!==text){go.textContent=text;arenaRulesFitText([go]);}
    go.disabled=!!missing;
}
function arenaLocalShow(show){
    const sheet=document.getElementById('arenaGameLocal');if(!sheet)return;
    sheet.hidden=!show;clearInterval(arenaLocal.timer);arenaLocal.timer=0;
    if(show){
        // Behind this screen the fight waits; Volver goes on with it.
        arenaLocal.froze=arenaLocal.on&&gameState==='COMBAT'&&!isGamePaused;if(arenaLocal.froze)arenaGameSetPaused(true);
        for(const seat of arenaLocalSeats())seat.ready=false;
        arenaLocal.pads=null;arenaLocal.rule=-1;arenaLocal.timer=setInterval(arenaLocalTick,100);sheet.focus({preventScroll:true});arenaLocalChanged();
    }
    arenaGameApplyShell();requestAnimationFrame(arenaMobileSyncOverlayNavigation);
    if(!show&&document.getElementById('arenaGameTitle')?.hidden===false)document.getElementById('arenaGameFriends')?.focus({preventScroll:true});
}
function arenaLocalBack(){
    arenaLocalShow(false);if(!arenaLocal.on)return;
    if(gameState!=='COMBAT'){document.getElementById('arenaGameResultExit').click();return;}
    arenaLocal.slots.fill(null);for(const seat of arenaLocal.fight)arenaLocal.slots[seat.slot]={...seat};
    if(arenaLocal.froze)arenaGameSetPaused(false);
}

// ----- The fight -----
function arenaLocalGo(){
    if(arenaLocalMissing())return;
    const seats=arenaLocalSeats(),teams=arenaLocalTeams(seats);
    arenaLocal.fight=seats.map((seat,i)=>({...seat,team:teams[i]||seat.team}));arenaLocal.on=true;
    arenaLocalShow(false);arenaPortableStart();
}
// The start of each fight here, also of a rematch; null when nobody shares the screen.
function arenaLocalStart(){
    if(!arenaLocal.on)return null;
    const fight=arenaLocal.fight,lead=fight.find(s=>s.device==='touch')||fight[0],others=fight.filter(s=>s!==lead),who=s=>({name:'P'+(s.slot+1),classKey:s.classKey,skin:s.skin,look:s.look,team:s.team});
    if(arenaSquads.on)setArenaSquads({size:arenaLocalSquadSize(fight.length)});
    const room=arenaSquads.on?ARENA_SQUAD_SIZES[arenaSquadSize()][0]*ARENA_SQUAD_SIZES[arenaSquadSize()][1]:arenaFixed.choice==='1v1'?2:ARENA_LOCAL_MAX,bots=arenaLocal.bots?Math.max(0,room-fight.length):0;
    const list=arenaPeopleLobby({size:fight.length+bots,bots,me:who(lead),others:others.map(who)});
    const sit=(seat,f)=>{
        if(!f)return;
        Object.assign(seat,{id:f.id,taps:{},lost:false,pad:arenaLocalPadState(seat.pad.held)});
        f.seat=Object.freeze({name:'P'+(seat.slot+1),color:ARENA_LOCAL_COLORS[seat.slot]});f.netCtl=seat.device==='touch'?null:arenaNewNetCtl();
    };
    sit(lead,fighters.find(f=>f.isStreamer));others.forEach((seat,i)=>sit(seat,list[i]));
    document.documentElement.classList.add('arena-local');document.documentElement.classList.toggle('arena-local-touch',lead.device==='touch');
    arenaMobileGamepadUse(false);arenaPeopleGo();
    arenaLocalBuildBars();return true;
}
function arenaLocalEnd(){
    if(!arenaLocal.on)return;
    arenaLocalRelease();arenaLocal.on=false;arenaLocal.fight=[];clearInterval(arenaLocal.bars);
    for(const f of fighters)if(f.seat){f.seat=null;f.netCtl=null;}
    document.documentElement.classList.remove('arena-local','arena-local-touch');document.getElementById('arenaLocalBars')?.remove();arenaLocalResult(null);
}
// Lets go of everything each one holds: a pause, a lost controller or the end.
function arenaLocalRelease(seats=arenaLocal.fight){
    for(const seat of seats){
        arenaNetAct(arenaLocalFighter(seat),()=>{
            if(arenaProtaChargeHeld)arenaProtaAttackRelease('forward',true);
            if(arenaProtaGuardHeld)triggerProtagonistDefense(false);
            arenaMobileClearDirections();keys.space=false;arenaJumpHoldRelease();window.ArenaMobileJoystickAim='forward';
        });
        seat.pad=arenaLocalPadState(seat.pad.held);
    }
}
// The keys belong to these two hands and to nobody else while they share the screen.
function arenaLocalKey(event,down){
    if(!arenaLocal.on)return false;
    const name=arenaKeyName(event),hand=arenaLocalHand(name);if(!hand)return true;
    if(down&&(name==='space'||name.startsWith('arrow')))event.preventDefault();
    const seat=arenaLocal.fight.find(s=>s.device===hand),f=seat&&arenaLocalFighter(seat);if(!f)return true;
    const action=ARENA_LOCAL_KEYS[hand][name];
    if(!down)arenaNetAct(f,()=>arenaKeyUp(action));
    else if(arenaLocalFighting()&&!f.eliminated)arenaNetAct(f,()=>arenaKeyDown(action,event.repeat,seat.taps,false));
    return true;
}
arenaLinkUp({key:arenaLocalKey});
// Every frame with a controller connected. True when it was for somebody here, and then no menu listens to it.
function arenaLocalPads(pads){
    if(arenaLocalSheetOpen()){arenaLocalPadsChoose(pads);return true;}
    if(!arenaLocal.on)return false;
    arenaLocalPadsCheck(pads);
    const fighting=arenaLocalFighting();let pause=false;
    for(const seat of arenaLocal.fight){
        const pad=pads.find(p=>p.index===seat.device);if(!pad)continue;
        const read=arenaMobilePadRead([pad]),f=arenaLocalFighter(seat);
        if(fighting&&read.now.start&&!seat.pad.held.start)pause=true;
        if(fighting&&f&&!f.eliminated)arenaNetAct(f,()=>arenaMobilePadFight([pad],read,seat.pad,f,()=>{keys.jumpPressed=true;arenaJumpHoldPress();}));
        seat.pad.held=read.now; // what is held in a menu does nothing in the fight until it is pressed again
    }
    if(pause)arenaGameShowPause(true);
    return fighting||performance.now()<arenaLocal.calmUntil;
}
// A controller that goes away stops the fight. It comes back by itself, or another one takes its place by pressing a button.
function arenaLocalPadsCheck(pads){
    if(!arenaLocal.on)return;
    const seats=arenaLocal.fight.filter(s=>typeof s.device==='number'),there=seat=>pads.some(p=>p.index===seat.device);
    for(const seat of seats)if(seat.lost&&there(seat))seat.lost=false;
    for(const pad of pads){
        const seat=seats.find(s=>s.lost);if(!seat)break;
        if(seats.some(s=>s.device===pad.index))continue;
        const read=arenaMobilePadRead([pad]);
        if(Array.from({length:17},(_,i)=>i).some(read.press)){seat.device=pad.index;seat.lost=false;seat.pad=arenaLocalPadState(read.now);const slot=arenaLocal.slots[seat.slot];if(slot)slot.device=pad.index;}
    }
    const gone=seats.filter(seat=>!seat.lost&&!there(seat));
    if(gone.length){for(const seat of gone){arenaLocalRelease([seat]);seat.pad=arenaLocalPadState({});seat.lost=true;}if(arenaLocalFighting())arenaGameShowPause(true);}
    const note=document.getElementById('arenaLocalLost');if(!note)return;
    const lost=seats.filter(s=>s.lost).map(s=>'P'+(s.slot+1)).join(', '),text=lost?lost+': '+arenaMobileText('se desconectó el mando. Conéctalo o pulsa un botón en otro.'):'';
    if(note.textContent!==text){note.textContent=text;note.hidden=!text;}
}
function arenaLocalPadsChoose(pads){
    const first=!arenaLocal.pads,before=arenaLocal.pads||{},now=performance.now();arenaLocal.pads={};
    for(const seat of arenaLocalSeats())if(typeof seat.device==='number'&&!pads.some(p=>p.index===seat.device))arenaLocalLeave(seat);
    for(const pad of pads){
        const {press,nx,ny}=arenaMobilePadRead([pad]),was=before[pad.index]||{down:{},way:'',at:0},down={};
        for(const [act,list] of Object.entries({ok:[0,2],back:[1],look:[3],team:[4,5],start:[9]}))down[act]=list.some(press);
        const way=Math.max(Math.abs(nx),Math.abs(ny))<.5?'':Math.abs(nx)>=Math.abs(ny)?nx<0?'left':'right':ny<0?'up':'down';
        const again=way&&way===was.way,step=way&&(!again||now>=was.at);
        arenaLocal.pads[pad.index]={down,way,at:step?now+(again?130:380):was.at};
        if(first)continue; // the button that opened this screen does not choose anything
        const acts=Object.keys(down).filter(act=>down[act]&&!was.down[act]);if(step)acts.push(way);
        for(const act of acts){
            if(!arenaLocalSheetOpen())return; // the fight has just started
            const seat=arenaLocalSeats().find(s=>s.device===pad.index);
            if(seat)arenaLocalInput(seat,act);else if(act==='back'){arenaLocalBack();return;}else{arenaLocalJoin(pad.index);break;}
        }
    }
}

// ----- The bars of the fight: one for each person, inside the picture so they are also there in fullscreen. -----
function arenaLocalBuildBars(){
    document.getElementById('arenaLocalBars')?.remove();clearInterval(arenaLocal.bars);
    const host=document.createElement('div');host.id='arenaLocalBars';host.setAttribute('data-no-translate','');host.style.setProperty('--n',arenaLocal.fight.length);
    host.innerHTML='<div>'+arenaLocal.fight.map(seat=>'<section style="--c:'+ARENA_LOCAL_COLORS[seat.slot]+'"><canvas></canvas><span><b>P'+(seat.slot+1)+'</b><em></em><u><s></s></u><u class="is-energy"><s></s></u></span></section>').join('')+'</div>';
    arenaLocalDrawBars(host);arenaLocal.bars=setInterval(arenaLocalDrawBars,100);
}
function arenaLocalDrawBars(host=document.getElementById('arenaLocalBars')){
    if(!host||!arenaLocal.on)return;
    const view=document.getElementById(arenaPortableActiveRatio()==='16:9'?'viewport16x9':'viewport9x16');
    if(view&&host.parentElement!==view){view.append(host);host.classList.toggle('is-tall',view.id==='viewport9x16');host.dataset.faces='';}
    // In the duel its own two big bars say all of this.
    const show=gameState==='COMBAT'&&!(activeMode==='1v1'&&arenaDuelActive());if(host.hidden===show)host.hidden=!show;if(!show)return;
    const faces=arenaRosterReady&&host.dataset.faces!==String(host.offsetWidth),lives=rejoinRuleMode==='3_lives';if(faces)host.dataset.faces=host.offsetWidth;
    [...host.firstChild.children].forEach((box,i)=>{
        const seat=arenaLocal.fight[i],f=seat&&arenaLocalFighter(seat);if(!f)return;
        if(faces)arenaRosterDrawFace(box.firstChild,seat.classKey,seat.skin,seat.look,true);
        const [,mark,life,energy]=box.lastChild.children,left=f.permanentlyOut?0:Math.max(0,MAX_OPPORTUNITIES-(f.joinsUsed||1)+(f.eliminated?0:1)),text=lives?left>2?'<i></i>'+left:'<i></i>'.repeat(left):(f.kills||0)+' K.O.';
        if(box.dataset.mark!==text)box.dataset.mark=mark.innerHTML=text;
        const width=(bar,share)=>{const value=Math.round(Math.max(0,Math.min(1,share))*100)+'%';if(bar.firstChild.style.width!==value)bar.firstChild.style.width=value;};
        width(life,f.eliminated?0:f.hp/Math.max(1,f.maxHp));width(energy,f.eliminated?0:(f.energy||0)/100);
        box.classList.toggle('is-out',!!f.eliminated&&!f.benched);
    });
}
// The result of everybody, instead of the place of one.
function arenaLocalResult(result){
    const sheet=document.querySelector('#arenaGameResult .arena-game-sheet');if(!sheet)return;
    let list=document.getElementById('arenaLocalPlaces');const on=arenaLocal.on&&!!result;
    sheet.classList.toggle('is-local',on);if(list)list.hidden=!on;if(!on)return;
    if(!list){list=document.createElement('ol');list.id='arenaLocalPlaces';document.getElementById('arenaGameResultLine').after(list);}
    const t=arenaMobileText,squad=arenaSquadOf(result.winner),winner=result.winner,seatOf=f=>arenaLocal.fight.find(s=>s.id===f.id),won=winner&&seatOf(winner);
    document.getElementById('arenaGameResult').dataset.outcome=result.draw?'draw':'win';
    document.getElementById('arenaGameResultTitle').textContent=result.draw?t('EMPATE'):squad?arenaSquadWins(squad.key):t('¡Ganó {n}!').replace('{n}',getFighterDisplayName(winner));
    document.getElementById('arenaGameResultLine').textContent=result.draw?t('Nadie quedó en pie.'):won&&!squad?arenaRosterName(won.classKey,won.skin)+' · '+localizedClassName(won.classKey):'';
    const places=result.standings.map((f,i)=>({f,seat:seatOf(f),place:i+1})).filter(row=>row.seat);
    list.innerHTML=places.map(({f,seat,place})=>'<li style="--c:'+ARENA_LOCAL_COLORS[seat.slot]+'"><i>'+place+'</i><b>P'+(seat.slot+1)+'</b><span>'+escapeHTML(arenaRosterName(seat.classKey,seat.skin))+'</span><em>'+(f.kills||0)+' K.O.</em></li>').join('');
    // Whoever is still hitting when it ends does not press anything here.
    const box=document.getElementById('arenaGameResult');arenaLocal.calmUntil=performance.now()+1200;box.inert=true;
    setTimeout(()=>{box.inert=false;if(!box.hidden)document.getElementById('arenaGameResultRematch')?.focus({preventScroll:true});},1200);
}

const ARENA_LOCAL_CSS=`#arenaGameLocal{--v:min(1vh,.92vw);--g-ink:#0d0b12;--g-gold:#e8b04a;--g-gold-lit:#ffd98a;position:fixed;inset:0;z-index:1725;box-sizing:border-box;padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right),calc(50vw - 620px)) max(10px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left),calc(50vw - 620px));background:repeating-linear-gradient(115deg,#1d2148 0 60px,#222757 60px 120px);font-family:"Jersey 15",system-ui,sans-serif;color:#efe6d2;outline:0;overflow:auto}
#arenaGameLocal:not([hidden]){display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:clamp(6px,calc(1.6*var(--v)),14px)}#arenaGameLocal[hidden]{display:none!important}#arenaGameLocal [hidden]{display:none!important}
#arenaGameLocal>header{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 18px}#arenaLocalTitle{margin:0;font:400 clamp(26px,calc(5.4*var(--v)),46px)/1 "Jersey 15",system-ui,sans-serif;color:var(--g-gold-lit)}#arenaLocalHint{flex:1;min-width:0;font-size:clamp(14px,calc(2.6*var(--v)),20px);line-height:1;color:#b9b6d6}#arenaLocalCount{font-size:clamp(18px,calc(3.6*var(--v)),28px);line-height:1;color:#fff}
#arenaLocalGrid{display:grid;grid-template:repeat(2,minmax(0,1fr))/repeat(4,minmax(0,1fr));gap:clamp(5px,calc(1.4*var(--v)),14px);min-height:0;max-height:620px}
.arena-local-card{display:grid;grid-template-rows:auto minmax(0,1fr) repeat(4,auto);min-width:0;min-height:0;border:clamp(2px,calc(.5*var(--v)),4px) solid var(--c);background:linear-gradient(115deg,var(--tint,#2a2740),var(--deep,#15131f));text-align:center;overflow:hidden}
.arena-local-card button{min-width:0;margin:0;padding:0;border:0;border-radius:0;background:none;color:#fff;font:inherit;cursor:pointer;touch-action:manipulation}
.arena-local-card>header{display:flex;align-items:center;gap:7px;min-width:0;padding-right:2px;background:#0b0a14;color:#fff;font-size:clamp(15px,calc(2.9*var(--v)),23px);line-height:1.15}.arena-local-card>header b{padding:1px 8px 0;background:var(--c);color:#0b0a14;font-weight:400;align-self:stretch;display:flex;align-items:center}.arena-local-card>header span{flex:1;min-width:0;overflow:hidden;text-align:left;white-space:nowrap;text-overflow:ellipsis}.arena-local-card>header button{padding:3px 7px;color:#a69fc0}
.arena-local-card svg{flex:none;width:1.25em;height:.85em}
.arena-local-card>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.2fr) minmax(0,1fr);min-height:0}.arena-local-card>div button{font-size:clamp(18px,calc(4*var(--v)),30px)}.arena-local-card>div button:active{background:#ffffff22}.arena-local-card>div [data-local=look]{position:relative;min-height:0}.arena-local-card canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
.arena-local-card>strong{background:#0b0a14b0;font-weight:400;font-size:clamp(18px,calc(3.8*var(--v)),30px);line-height:1;padding-top:3px;white-space:nowrap}.arena-local-card>small{background:#0b0a14b0;font-size:clamp(13px,calc(2.5*var(--v)),20px);line-height:1.05;padding-bottom:2px;white-space:nowrap}
.arena-local-card>[data-local=team]{color:#0b0a14;font-size:clamp(14px,calc(2.6*var(--v)),20px);line-height:1.2}.arena-local-card>[data-local=ready]{min-height:clamp(22px,calc(5*var(--v)),38px);background:#2a2740;color:#cfc8de;font-size:clamp(16px,calc(3.2*var(--v)),25px);line-height:1}.arena-local-card.is-ready>[data-local=ready]{background:#2f8f4e;color:#fff}.arena-local-card.is-ready>div>[data-local=left],.arena-local-card.is-ready>div>[data-local=right]{visibility:hidden}
.arena-local-card.is-empty{display:block;border-style:dashed;background:#0b0a1480;opacity:.5}.arena-local-card.is-next{opacity:1}.arena-local-card.is-empty button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(3px,calc(1.2*var(--v)),10px);width:100%;height:100%;padding:4px;font-size:clamp(15px,calc(3.1*var(--v)),25px);line-height:1.05}.arena-local-card.is-empty b{font-weight:400;font-size:1.6em;line-height:1;color:var(--c)}.arena-local-card.is-empty i{display:flex;gap:10px;font-style:normal}.arena-local-card.is-empty:not(.is-next) :is(i,span){display:none}
#arenaLocalRules{display:flex;gap:clamp(5px,.9vw,10px)}#arenaLocalRules button{flex:1;min-width:0;min-height:clamp(36px,calc(7*var(--v)),52px);padding:2px 6px 0;border:3px solid transparent;border-radius:0;background:#2a2740;color:#efe6d2;font:400 clamp(17px,calc(3.3*var(--v)),25px)/1 "Jersey 15",system-ui,sans-serif;white-space:nowrap;overflow:hidden;cursor:pointer;touch-action:manipulation}#arenaLocalRules button.is-at,#arenaLocalRules button:focus-visible{outline:0;border-color:var(--g-gold-lit)}#arenaLocalRules #arenaLocalGo{flex:1.7;background:#e4572e;color:#fff}#arenaLocalRules #arenaLocalGo:disabled{background:#6b3a33;color:#e9cfc6}#arenaLocalRules #arenaLocalClose{flex:.7;background:#1a1830;color:#cfc8de}
@media (max-aspect-ratio:1/1){#arenaLocalGrid{grid-template:repeat(4,minmax(0,1fr))/repeat(2,minmax(0,1fr));max-height:none}#arenaLocalRules{flex-wrap:wrap}#arenaLocalRules button,#arenaLocalRules #arenaLocalClose{flex:1 1 30%}#arenaLocalRules #arenaLocalGo{flex:2 1 60%}#arenaLocalHint{order:3;flex-basis:100%;font-size:15px}#arenaLocalTitle{flex:1}}
#arenaLocalGrid .is-keys>small{display:block;padding:1px 4px 3px;white-space:normal;line-height:1}@media (max-height:430px){#arenaLocalHint{font-size:14px}.arena-local-card>small{display:none}}
#arenaLocalLost{margin:0;padding:8px;background:#6b2a2a;color:#fff;text-align:center;font-size:22px;line-height:1.05}#arenaLocalLost[hidden]{display:none!important}
#arenaGameResult .is-local .arena-game-stats{display:none}#arenaLocalPlaces{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}#arenaLocalPlaces[hidden]{display:none}#arenaLocalPlaces li{display:flex;align-items:center;gap:7px;min-width:0;padding:3px 7px 2px 3px;background:#0b0a14;border:2px solid var(--c);font-size:20px;line-height:1}#arenaLocalPlaces i{min-width:1.1em;font-style:normal;text-align:center;color:#cfc5ad}#arenaLocalPlaces b{padding:2px 6px 1px;background:var(--c);color:#0b0a14;font-weight:400}#arenaLocalPlaces span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#arenaLocalPlaces em{font-style:normal;color:#cfc5ad;white-space:nowrap;font-size:17px}
html.arena-local:not(.arena-local-touch) :is(#touchControlDock,#arenaMobileActionLayer,#arenaMobileControlShelf){visibility:hidden!important}html.arena-local #arenaGameSpectating{display:none!important}
#arenaLocalBars{position:absolute;inset:0;z-index:24;pointer-events:none;container-type:inline-size;font-family:"Jersey 15",system-ui,sans-serif}#arenaLocalBars[hidden]{display:none!important}
#arenaLocalBars>div{position:absolute;top:1cqw;left:50%;transform:translateX(-50%);display:flex;gap:.5cqw;width:calc(var(--n)*8.7cqw);max-width:72cqw}#arenaLocalBars section{flex:1;min-width:0;display:flex;height:4.6cqw;background:#0b0a14e6;border:max(1.5px,.22cqw) solid var(--c);box-sizing:border-box}#arenaLocalBars canvas{width:42%;height:100%;image-rendering:pixelated}#arenaLocalBars span{position:relative;flex:1;min-width:0;padding:.25cqw .35cqw}
#arenaLocalBars b{display:block;font-weight:400;font-size:1.75cqw;line-height:1;color:var(--c)}#arenaLocalBars em{position:absolute;right:.3cqw;top:.4cqw;font:700 .92cqw/1.2 Arial,sans-serif;color:#ff6b6b;white-space:nowrap}#arenaLocalBars em i{display:inline-block;width:1em;height:.9em;margin-left:.15em;vertical-align:-.05em;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 7 6'%3E%3Cpath fill='%23ff5f5f' d='M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z'/%3E%3C/svg%3E") center/contain no-repeat}html.arena-mobile-console #arenaLocalBars:not(.is-tall)>div{left:55.5%;max-width:57cqw}html.arena-mobile-console #arenaLocalBars:not(.is-tall) canvas{width:34%}html.arena-mobile-console #arenaLocalBars:not(.is-tall) b{font-size:1.6cqw}html.arena-mobile-console #arenaLocalBars:not(.is-tall) em{font-size:.95cqw}#arenaLocalBars u{display:block;height:.75cqw;margin-top:.25cqw;background:#39344e;text-decoration:none}#arenaLocalBars u.is-energy{height:.45cqw}#arenaLocalBars s{display:block;height:100%;background:#4fd06f}#arenaLocalBars .is-energy s{background:#4aa3ff}#arenaLocalBars .is-out{opacity:.45;filter:grayscale(1)}
#arenaLocalBars.is-tall>div{top:19cqw;display:grid;grid-template-columns:repeat(4,1fr);gap:1cqw;width:94cqw;max-width:none}#arenaLocalBars.is-tall section{height:11cqw}#arenaLocalBars.is-tall b{font-size:4.6cqw}#arenaLocalBars.is-tall em{font-size:2.6cqw;top:.8cqw}#arenaLocalBars.is-tall u{height:1.8cqw;margin-top:.5cqw}#arenaLocalBars.is-tall u.is-energy{height:1.1cqw}`;
function arenaLocalInstall(){
    const style=document.createElement('style');style.id='arenaLocalStyle';style.textContent=ARENA_LOCAL_CSS;document.head.appendChild(style);
    const sheet=document.createElement('section');sheet.id='arenaGameLocal';sheet.hidden=true;sheet.tabIndex=-1;sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-labelledby','arenaLocalTitle');sheet.setAttribute('data-no-translate','');
    sheet.innerHTML='<header><h2 id="arenaLocalTitle"></h2><span id="arenaLocalHint"></span><span id="arenaLocalCount" role="status"></span></header>'
        +'<div id="arenaLocalGrid">'+ARENA_LOCAL_COLORS.map((color,slot)=>'<article data-slot="'+slot+'" style="--c:'+color+'"></article>').join('')+'</div>'
        +'<div id="arenaLocalRules"><button type="button" id="arenaLocalClose">Volver</button>'+['stage','sides','amount','bots'].map(key=>'<button type="button" data-local-rule="'+key+'"></button>').join('')+'<button type="button" id="arenaLocalGo"></button></div>';
    document.body.append(sheet);
    const lost=document.createElement('p');lost.id='arenaLocalLost';lost.hidden=true;lost.setAttribute('role','alert');document.getElementById('arenaGamePauseTitle').after(lost);
    sheet.addEventListener('pointerdown',event=>{arenaLocal.pointer=event.pointerType;},true);
    sheet.addEventListener('click',event=>{
        const button=event.target.closest('button');if(!button)return;
        if(button.id==='arenaLocalClose'){arenaLocalBack();return;}
        if(button.id==='arenaLocalGo'){arenaLocalGo();return;}
        if(button.dataset.localRule){const box=button.getBoundingClientRect();arenaLocalRule(button.dataset.localRule,event.detail&&event.clientX<box.left+box.width/2?-1:1);return;}
        const act=button.dataset.local,seat=arenaLocal.slots[Number(button.closest('article').dataset.slot)];
        if(act==='join'){if(arenaLocal.pointer==='touch'||arenaLocal.pointer==='pen')arenaLocalJoin('touch');return;} // a mouse does not fight
        if(!seat)return;
        if(act==='leave')arenaLocalLeave(seat);
        else if(act==='ready'){seat.ready=!seat.ready;arenaLocal.rule=-1;arenaLocalChanged();}
        else if(act==='team'||!seat.ready)arenaLocalInput(seat,act);
    });
    // Here the keys choose: they go to no button nor to the arrows of the menus.
    window.addEventListener('keydown',event=>{
        if(!arenaLocalSheetOpen()||event.ctrlKey||event.metaKey||event.altKey)return;
        const name=arenaKeyName(event),hand=arenaLocalHand(name);if(!hand)return;
        event.preventDefault();event.stopPropagation();
        const act=ARENA_LOCAL_CHOOSE[ARENA_LOCAL_KEYS[hand][name]],seat=arenaLocalSeats().find(s=>s.device===hand);
        if(event.repeat&&!['left','right','up','down'].includes(act))return;
        if(seat)arenaLocalInput(seat,act);else if(!event.repeat)arenaLocalJoin(hand);
    },true);
    window.addEventListener('keyup',event=>{if(arenaLocalSheetOpen()&&arenaLocalHand(arenaKeyName(event)))event.preventDefault();},true);
    window.addEventListener('blur',()=>{if(arenaLocal.on)arenaLocalRelease();});
    window.addEventListener('gamepaddisconnected',()=>{if(arenaLocalSheetOpen())arenaLocalPadsChoose(arenaMobileGamepadList());else arenaLocalPadsCheck(arenaMobileGamepadList());});
    new ResizeObserver(()=>requestAnimationFrame(arenaLocalDraw)).observe(sheet);
}
window.addEventListener('load',arenaLocalInstall,{once:true});
for(const row of [
    ["🎮 En esta pantalla · 2 a 8","🎮 On this screen · 2 to 8","🎮 Sur cet écran · 2 à 8","🎮 An diesem Bildschirm · 2 bis 8","🎮 同屏对战 · 2至8人","🎮 この画面で · 2〜8人","🎮 Nesta tela · 2 a 8","🎮 Su questo schermo · 2-8"],
    ["En esta pantalla","On this screen","Sur cet écran","An diesem Bildschirm","同屏对战","この画面で","Nesta tela","Su questo schermo"],
    ["{n} de {m} jugadores","{n} of {m} players","{n} joueurs sur {m}","{n} von {m} Spielern","{n}/{m} 名玩家","{n}/{m} 人","{n} de {m} jogadores","{n} giocatori su {m}"],
    ["◀ ▶ luchador · ▲ ▼ clase · salto: listo · defensa: atrás · especial: traje","◀ ▶ fighter · ▲ ▼ class · jump: ready · guard: back · special: outfit","◀ ▶ combattant · ▲ ▼ classe · saut : prêt · défense : retour · spécial : tenue","◀ ▶ Kämpfer · ▲ ▼ Klasse · Sprung: bereit · Abwehr: zurück · Spezial: Outfit","◀ ▶ 战士 · ▲ ▼ 职业 · 跳跃：准备 · 防御：返回 · 必杀：服装","◀ ▶ ファイター · ▲ ▼ クラス · ジャンプ：準備OK · ガード：戻る · 必殺：衣装","◀ ▶ lutador · ▲ ▼ classe · pulo: pronto · defesa: voltar · especial: traje","◀ ▶ lottatore · ▲ ▼ classe · salto: pronto · difesa: indietro · speciale: costume"],
    ["Dos toques","Double tap","Deux appuis","Zweimal tippen","双击","2回押し","Dois toques","Due tocchi"],["Teclado","Keyboard","Clavier","Tastatur","键盘","キーボード","Teclado","Tastiera"],["Moverse","Move","Se déplacer","Bewegen","移动","移動","Mover-se","Muoversi"],
    ["Salir","Leave","Quitter","Verlassen","离开","抜ける","Sair","Esci"],
    ["Teclado izquierdo","Left keyboard","Clavier gauche","Tastatur links","键盘左侧","キーボード左","Teclado esquerdo","Tastiera sinistra"],
    ["Teclado derecho","Right keyboard","Clavier droit","Tastatur rechts","键盘右侧","キーボード右","Teclado direito","Tastiera destra"],
    ["Pulsa un botón o toca aquí para entrar","Press a button or tap here to join","Appuie sur un bouton ou touche ici pour entrer","Drück eine Taste oder tippe hier, um mitzumachen","按任意键或点击此处加入","ボタンを押すか、ここをタップして参加","Aperte um botão ou toque aqui para entrar","Premi un pulsante o tocca qui per entrare"],
    ["Eligiendo","Choosing","Choix en cours","Wählt aus","选择中","選択中","Escolhendo","Sta scegliendo"],["¡Listo!","Ready!","Prêt !","Bereit!","准备好了！","準備OK！","Pronto!","Pronto!"],
    ["Faltan jugadores","More players needed","Il manque des joueurs","Es fehlen Spieler","玩家不足","プレイヤーが足りません","Faltam jogadores","Mancano giocatori"],
    ["Falta un equipo","One team is empty","Il manque une équipe","Ein Team fehlt","缺少一支队伍","チームが足りません","Falta uma equipe","Manca una squadra"],
    ["Empieza con todos listos","Starts when all are ready","Début quand tous sont prêts","Start, wenn alle bereit sind","全员准备后开始","全員の準備ができたら開始","Começa com todos prontos","Si parte quando tutti sono pronti"],
    ["Empieza en {n}","Starts in {n}","Début dans {n}","Start in {n}","{n} 秒后开始","開始まで {n}","Começa em {n}","Si parte tra {n}"],
    ["¡Ganó {n}!","{n} wins!","{n} gagne !","{n} gewinnt!","{n} 获胜！","{n} の勝ち！","{n} venceu!","Vince {n}!"],
    ["se desconectó el mando. Conéctalo o pulsa un botón en otro.","controller disconnected. Plug it in or press a button on another one.","manette déconnectée. Rebranche-la ou appuie sur un bouton d’une autre.","Controller getrennt. Schließ ihn an oder drück eine Taste an einem anderen.","手柄已断开。请重新连接，或按另一个手柄的按键。","コントローラーが外れました。つなぎ直すか、別のもののボタンを押してください。","controle desconectado. Conecte-o ou aperte um botão em outro.","controller scollegato. Ricollegalo o premi un pulsante su un altro."]
]) // also without the emoji, which the page turns into a drawing
    for(const r of [row,row.map(text=>text.replace(/^🎮 /u,''))])if(!ARENA_MOBILE_DICTIONARY.has(r[0]))ARENA_MOBILE_DICTIONARY.set(r[0],r);
