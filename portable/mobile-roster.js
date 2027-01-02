// v1.65 · Fighter select screen: one box per class with the faces of its four fighters, as in Smash, and slanted portraits
// with a big one of the fighter you take, as in Marvel vs. Capcom. A tap takes a fighter; a tap on the one taken opens its outfits.
const ARENA_ROSTER_LOOKS_KEY='arenaLiveRosterLooksV1';
const ARENA_ROSTER_TINT=ARENA_PICK_TINT; // engine/arena-game.js: the mini select of the LIVE uses the same colours
const arenaRosterSheet=new Image();let arenaRosterReady=false,arenaRosterTimer=null,arenaRosterFrame=0;
// Outfit last worn by each fighter, so going back to one keeps it.
const arenaRosterLooks=(value=>value&&typeof value==='object'?value:{})(arenaPlayRead(ARENA_ROSTER_LOOKS_KEY));
const arenaRosterLook=(classKey,skin)=>{const p=arenaPortableProfile;if(p.classKey===classKey&&p.skin===skin)return p.look;const n=Number(arenaRosterLooks[classKey+skin]);return Number.isInteger(n)&&n>=0&&n<=4?n:0;};
const arenaRosterName=(classKey,skin)=>ArenaRender.pixelFighterSkins(classKey)[skin];
// The canvas takes the pixels of the screen and every pixel of the drawing is a whole number of them.
function arenaRosterFit(canvas){
    const box=canvas.getBoundingClientRect(),dpr=Math.max(1,Math.min(3,devicePixelRatio||1)),w=Math.round(canvas.offsetWidth*dpr),h=Math.round(canvas.offsetHeight*dpr);
    if(!w||!h||!box.width)return null;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,w,h);return {ctx,w,h};
}
// In the grid the face fills its box, above the name; `whole` shows the head and as much of the chest as there is room for. Faces are centred at (40,39) of 80.
function arenaRosterDrawFace(canvas,classKey,skin,look,whole=false){
    const fit=arenaRosterReady&&arenaRosterFit(canvas);if(!fit)return;
    const {ctx,w,h}=fit,size=ARENA_FACES.size,index=(ARENA_FACES.classes.indexOf(classKey)*4+skin)*5+look,sx=index%ARENA_FACES.cols*size,sy=Math.floor(index/ARENA_FACES.cols)*size;
    const steps=h>=canvas.offsetHeight*1.9?2:1; // on a fine screen half a step more is not noticed, and the face fills its box
    const k=Math.max(1,whole?Math.floor(Math.min(w/64,h/64)):Math.round(Math.max(w/78,h/72)*steps)/steps),name=whole?0:canvas.nextElementSibling?.offsetHeight*h/Math.max(1,canvas.offsetHeight)||0;
    const x=Math.round(w/2)-size/2*k,y=whole?Math.max(h-size*k,h<size*k?-4*k:0):Math.max(h-size*k,Math.min(0,Math.round((h-name)/2)-39*k));
    ctx.drawImage(arenaRosterSheet,sx,sy,size,size,x,y,size*k,size*k);
}
// Every fighter stands at the same zoom, so the menu shows the sizes of the fight: tall is tall and Zumbo is small. The box is
// the widest and the tallest body of the cast; among the outfits of one fighter it is that fighter's own. Feet on the floor.
const ARENA_ROSTER_BODY=Object.freeze({w:86,h:97});
function arenaRosterZoom(classKey,skin,w,h,own){
    const all=own?[0,1,2,3,4].map(look=>ArenaRender.pixelFighterSprite(classKey,'idle',0,1,false,skin,look)).filter(Boolean):[],box=all.length?{w:Math.max(...all.map(s=>s.width)),h:Math.max(...all.map(s=>s.height))}:ARENA_ROSTER_BODY;
    return Math.max(1,Math.floor(Math.min(h/(box.h+3),w/(box.w+2))*2)/2);
}
function arenaRosterDrawBody(canvas,classKey,skin,look,frame,own=false){
    const fit=arenaRosterFit(canvas);if(!fit)return;const {ctx,w,h}=fit,still=ArenaRender.pixelFighterSprite(classKey,'idle',0,1,false,skin,look);if(!still)return;
    const k=arenaRosterZoom(classKey,skin,w,h,own);
    ArenaRender.drawPixelFighter(ctx,{x:Math.round(w/2-(still.ox+still.width/2-74)*k),y:h-3*k,r:k*ArenaRender.PIXEL_FIGHTER.artHeight/3,archetype:classKey,skin,look,state:'idle',frame,facing:1});
}
function arenaRosterDrawFaces(){
    if(document.getElementById('arenaGameRoster')?.hidden===false){
        for(const b of document.querySelectorAll('[data-roster-pick]')){const [key,skin]=b.dataset.rosterPick.split(':');arenaRosterDrawFace(b.querySelector('canvas'),key,+skin,arenaRosterLook(key,+skin));}
        const p=arenaPortableProfile;arenaRosterDrawFace(document.getElementById('arenaRosterFace'),p.classKey,p.skin,p.look,true);arenaRosterDrawMoving();
    }
    arenaRosterDrawSetup();
}
function arenaRosterDrawMoving(){
    const p=arenaPortableProfile;arenaRosterFrame=performance.now()/85%12;
    if(document.getElementById('arenaRosterSkins').hidden)arenaRosterDrawBody(document.getElementById('arenaPlayPickArt'),p.classKey,p.skin,p.look,arenaRosterFrame);
    else for(const b of document.querySelectorAll('[data-roster-look]')){const look=Number(b.dataset.rosterLook),on=look===p.look;if(on||b.dataset.drawn!==p.classKey+p.skin){arenaRosterDrawBody(b.querySelector('canvas'),p.classKey,p.skin,look,on?arenaRosterFrame:0,true);b.dataset.drawn=on?'':p.classKey+p.skin;}}
}
// A rule that asks for one class leaves only its box open while a match is being prepared.
const arenaRosterLocked=key=>arenaPortableSetupOpen&&arenaCombatRules.classRule!=='any'&&arenaCombatRules.classRule!==key;
function arenaGameSyncRoster(){
    const sheet=document.getElementById('arenaGameRoster');if(!sheet||!document.getElementById('arenaRosterStage'))return;
    const p=arenaPortableProfile,t=arenaMobileText,name=arenaRosterName(p.classKey,p.skin),power=ARENA_GAME_POWER_TEXT[p.classKey],row=arenaPlayProgress.classes[p.classKey]||{fights:0,wins:0},looks=ArenaRender.pixelFighterLooks(p.classKey,p.skin);
    const lookName=i=>i?arenaLookName(looks[i]):t('Clásico');
    for(const box of sheet.querySelectorAll('[data-game-class]')){box.dataset.on=String(box.dataset.gameClass===p.classKey);box.querySelector('h3').textContent=localizedClassName(box.dataset.gameClass);}
    for(const b of sheet.querySelectorAll('[data-roster-pick]')){const [key,skin]=b.dataset.rosterPick.split(':'),on=key===p.classKey&&+skin===p.skin;
        b.setAttribute('aria-pressed',String(on));b.disabled=arenaRosterLocked(key)&&!on;b.title=on?t('Cambiar traje'):'';}
    sheet.style.setProperty('--tint',ARENA_ROSTER_TINT[p.classKey][0]);sheet.style.setProperty('--deep',ARENA_ROSTER_TINT[p.classKey][1]);
    document.getElementById('arenaPlayPickName').textContent=name;
    document.getElementById('arenaPlayPickAbout').innerHTML='<i>'+escapeHTML(localizedClassName(p.classKey))+' · '+escapeHTML(t(power[0]))+'</i><small class="is-long">'+escapeHTML(t(power[1]))+'</small><small>'+escapeHTML(t('Victorias'))+': '+row.wins+' / '+row.fights+'</small>';
    document.getElementById('arenaRosterLookBtn').textContent=t('Traje')+': '+lookName(p.look)+' ▸';
    document.getElementById('arenaRosterSkinsTitle').textContent=t('Traje')+' · '+name;
    for(const b of sheet.querySelectorAll('[data-roster-look]')){const i=Number(b.dataset.rosterLook);b.setAttribute('aria-pressed',String(i===p.look));b.querySelector('b').textContent=lookName(i);b.dataset.drawn='';}
    arenaRosterDrawFaces();
};
function arenaRosterShowSkins(open){
    const panel=document.getElementById('arenaRosterSkins');panel.hidden=!open;document.getElementById('arenaRosterStage').classList.toggle('is-skins',open);
    arenaGameSyncRoster();
    if(open){panel.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});panel.scrollIntoView({block:'nearest'});}
    else document.querySelector('[data-roster-pick][aria-pressed="true"]')?.focus({preventScroll:true});
}
function arenaRosterPick(classKey,skin){
    const p=arenaPortableProfile;
    if(p.classKey===classKey&&p.skin===skin){arenaRosterShowSkins(document.getElementById('arenaRosterSkins').hidden);return;}
    const look=arenaRosterLook(classKey,skin);
    arenaPortableProfile={...p,skin};arenaGameSetClass(classKey);arenaGameSetLook(look);
    document.getElementById('arenaRosterSkins').hidden=true;const stage=document.getElementById('arenaRosterStage');stage.classList.remove('is-skins','is-new');void stage.offsetWidth;stage.classList.add('is-new');
    arenaGameSyncRoster();
}
function arenaRosterWear(look){
    if(!arenaGameSetLook(look))return;const p=arenaPortableProfile;arenaRosterLooks[p.classKey+p.skin]=p.look;
    try{localStorage.setItem(ARENA_ROSTER_LOOKS_KEY,JSON.stringify(arenaRosterLooks));}catch(_){/* Without storage they last until the game closes. */}
    arenaGameSyncRoster();
}
// ----- Jugar ahora: the rules of the match sit under the fighter, as in Super Smash Bros., and the fight starts from here. -----
// They are the same rules as in Nueva partida, which stays one tap away («Más reglas») with Modo espectador and the rest.
let arenaRosterMatch=false;
const arenaRulesPeople=()=>Math.max(1,arenaRoomList.length);
const arenaRulesFit=list=>{const room=arenaPortablePlayRoom();return list.filter(n=>n<=room);};
const arenaRulesTimes=v=>v+'×';
const arenaRulesCombat=(key,label,step,text=arenaRulesTimes)=>({label,step,now:()=>arenaCombatRules[key],text,set:v=>setArenaCombatRule(key,v)});
const ARENA_ROSTER_RULES=Object.freeze({
    count:{label:'Luchadores',list:()=>arenaRulesFit(ARENA_GAME_COUNTS),now:()=>Math.min(arenaPortableProfile.count,arenaPortablePlayRoom()),text:String,set:v=>arenaGameSetCount(v)},
    // In a room: never fewer places than people, and without bots only the people fight.
    seats:{label:'Luchadores',list:()=>arenaNetBots?arenaRulesFit(ARENA_NET.sizes).filter(n=>n>=Math.min(arenaRulesPeople(),arenaPortablePlayRoom())):[],
        now:()=>Math.min(arenaPortablePlayRoom(),Math.max(arenaNetBots?arenaNetSize:2,arenaRulesPeople())),text:String,set:v=>arenaNetSetSize(v)},
    kind:{label:'Reglas',list:()=>['lives','time'],now:()=>arenaGameRuleKind(),text:v=>v==='time'?'Tiempo':'Vidas',set:v=>arenaGameSetRule(v)},
    amount:{label:()=>arenaGameRuleKind()==='time'?'Tiempo':'Vidas',list:()=>arenaGameRuleKind()==='time'?ARENA_GAME_TIMES.map(t=>t[0]):ARENA_GAME_LIVES,
        now:()=>arenaGameRuleKind()==='time'?matchDurationSeconds:rejoinRuleMode==='3_lives'?MAX_OPPORTUNITIES:1,
        text:v=>v>=30?Math.floor(v/60)+':'+String(v%60).padStart(2,'0'):String(v),set:v=>arenaGameSetRule(arenaGameRuleKind(),v)},
    level:{label:'Dificultad',list:()=>Object.keys(ARENA_PLAY_LEVELS),now:()=>arenaPlayProgress.level,text:v=>ARENA_PLAY_LEVELS[v].label,set:v=>arenaPlaySetLevel(v)},
    bots:{label:'Bots',list:()=>[true,false],now:()=>arenaNetBots,text:v=>v?'Sí':'No',set:v=>arenaNetSetBots(v)},
    powers:{label:'Poderes',list:()=>['full','melee'],now:()=>arenaCombatRules.powerMode==='full'?'full':'melee',text:v=>v==='full'?'Sí':'No',set:v=>setArenaCombatRule('powerMode',v)},
    pace:{label:'Velocidad',list:()=>[.5,.75,1,1.25],now:()=>gamePace,text:arenaRulesTimes,set:v=>setGamePace(v)},
    finisher:{label:'Golpe final',list:()=>['auto','smash','ko'],now:()=>arenaCombatRules.finisher||'auto',text:v=>v==='smash'?'Volando':v==='ko'?'Noqueado':'Auto',set:v=>setArenaCombatRule('finisher',v)},
    maxHp:arenaRulesCombat('maxHp','Vida',20,String),
    damage:arenaRulesCombat('damage','Daño',.25),
    knockback:arenaRulesCombat('knockback','Empuje',.25),
    movement:arenaRulesCombat('movement','Movimiento',.25),
    attack:{label:'Bots',list:()=>[true,false],now:()=>autoAttackEnabled,text:v=>v?'Pelean':'Quietos',set:v=>{if(v!==autoAttackEnabled)toggleAutoAttackLive();}},
    modeHeal:{label:'Al cambiar de modo',list:()=>['full','keep'],now:()=>arenaCombatRules.modeHeal==='keep'?'keep':'full',text:v=>v==='keep'?'Conservar vida':'Vida llena',set:v=>setArenaCombatRule('modeHeal',v)},
    squads:{label:'Equipos',list:()=>Object.keys(ARENA_SQUAD_SIZES).filter(key=>arenaFixed.choice!=='1v1'||ARENA_SQUAD_SIZES[key][0]===2),now:()=>arenaSquads.on?arenaSquadSize():'off',
        text:v=>v==='off'?'No':v==='4x3'?'4 de 3':v[2]+' vs '+v[2],set:v=>setArenaSquads({size:v})},
    mates:{label:'Daño entre compañeros',list:()=>[false,true],now:()=>arenaSquads.hurt,text:v=>v?'Sí':'No',set:v=>setArenaSquads({hurt:v})}
});
// By teams, the place of «Luchadores» says how many there are in each team.
const arenaRulesAt=(key,teams=arenaSquads.on)=>ARENA_ROSTER_RULES[teams&&(key==='count'||key==='seats')?'squads':key];
// v1.102 · PolKent: the stage and every rule in sight, the same in Jugar ahora and in a room of Multijugador. The last tile
// opens the rest on a screen of its own (v1.110).
const ARENA_RULE_TILES=Object.freeze({
    play:['count','kind','amount','level','powers','pace','finisher','more'],
    room:['seats','kind','amount','bots','powers','pace','finisher','more']
});
const ARENA_RULE_STAGES=Object.freeze({rotate:'Rotar',iso:'Arena',smash:'Smash','1v1':'Duelo'});
const arenaRulesStagesHTML=()=>'<div class="arena-rule-stages" role="group">'+Object.keys(ARENA_RULE_STAGES).map(key=>'<button type="button" data-rule-stage="'+key+'"></button>').join('')+'</div>';
const ARENA_RULE_SIDES=Object.freeze({off:'Todos contra todos',on:'Por equipos'});
const arenaRulesSidesHTML=()=>'<div class="arena-rule-sides" role="group">'+Object.keys(ARENA_RULE_SIDES).map(key=>'<button type="button" data-rule-sides="'+key+'"></button>').join('')+'</div>';
const arenaRulesTilesHTML=kind=>'<div class="arena-rule-tiles" data-rules="'+kind+'" role="group">'+ARENA_RULE_TILES[kind].map(key=>'<button type="button" '
    +(key==='more'?'data-rule-more':'data-roster-rule="'+key+'"')+'><small></small><b></b></button>').join('')+'</div>';
function arenaRulesFitText(parts){
    // Long words such as «Personalizada» or «Schwierigkeit» shrink until they fit.
    for(const n of parts){if(!n.offsetWidth)continue;n.style.fontSize='';for(let px=parseFloat(getComputedStyle(n).fontSize);px>7&&n.scrollWidth>n.clientWidth;)n.style.fontSize=--px+'px';}
}
function arenaRulesWrite(b,label,value){
    const t=arenaMobileText,[small,big]=b.children;small.textContent=t(label);big.textContent=t(value);arenaRulesFitText(b.children);
}
function arenaRosterSyncRules(){
    const t=arenaMobileText;
    for(const box of document.querySelectorAll('.arena-rule-stages:not([data-read])')){box.setAttribute('aria-label',arenaFixedCopy().title);
        for(const b of box.children){b.textContent=t(ARENA_RULE_STAGES[b.dataset.ruleStage]);b.setAttribute('aria-pressed',String(b.dataset.ruleStage===arenaFixed.choice));}arenaRulesFitText(box.children);}
    for(const box of document.querySelectorAll('.arena-rule-sides:not([data-read])')){box.setAttribute('aria-label',t('Equipos'));
        for(const b of box.children){b.textContent=t(ARENA_RULE_SIDES[b.dataset.ruleSides]);b.setAttribute('aria-pressed',String((b.dataset.ruleSides==='on')===arenaSquads.on));}arenaRulesFitText(box.children);}
    for(const box of document.querySelectorAll('.arena-rule-tiles:not([data-read])')){box.setAttribute('aria-label',t('Reglas'));
        for(const b of box.children){
            if('ruleMore' in b.dataset){arenaRulesWrite(b,'Opciones','Avanzadas');continue;}
            const rule=arenaRulesAt(b.dataset.rosterRule),value=rule.now();b.disabled=rule.list().filter(v=>v!==value).length===0;
            arenaRulesWrite(b,typeof rule.label==='function'?rule.label():rule.label,rule.text(value));
        }}
    arenaAdvancedSync();arenaRoomShareRules();
}
function arenaRosterTurnRule(key,step){
    const rule=arenaRulesAt(key),list=rule.list(),now=rule.now(),at=list.indexOf(now);if(!list.length)return;
    let next=(at+step+list.length)%list.length;
    if(at<0)next=typeof now==='number'?(step>0?Math.min(list.length-1,list.filter(v=>v<now).length):Math.max(0,list.filter(v=>v<now).length-1)):0;
    rule.set(list[next]);arenaRulesChanged();
}
function arenaRulesChanged(){arenaGameSyncRules(document.getElementById('arenaPortableRules'));arenaRosterSyncRules();if(arenaRoom)arenaRoomRender();}
function arenaRulesBind(root){
    root.querySelectorAll('[data-rule-stage]').forEach(b=>b.onclick=()=>{setArenaFixedStage(b.dataset.ruleStage);arenaRulesChanged();});
    root.querySelectorAll('[data-rule-sides]').forEach(b=>b.onclick=()=>{
        // Turning it on keeps as many fighters as there were.
        const on=b.dataset.ruleSides==='on',tiles=b.parentElement.parentElement.querySelector('.arena-rule-tiles')?.dataset.rules;
        if(on!==arenaSquads.on)setArenaSquads(on?{on,size:arenaSquadSizeFor(ARENA_ROSTER_RULES[tiles==='room'?'seats':'count'].now())}:{on});arenaRulesChanged();});
    // The left half of a rule goes back and the right half forward, like the arrows it shows; keys and the controller go forward.
    root.querySelectorAll('[data-roster-rule]').forEach(b=>b.onclick=event=>{const box=b.getBoundingClientRect();arenaRosterTurnRule(b.dataset.rosterRule,event.detail&&event.clientX<box.left+box.width/2?-1:1);});
    root.querySelectorAll('[data-rule-more]').forEach(b=>b.onclick=()=>arenaAdvancedShow(true,b));
}
// ----- v1.110 · PolKent: Opciones avanzadas on a full screen of its own, from Jugar ahora and from a room. -----
let arenaAdvancedOpener=null;
const arenaAdvancedSlider=key=>{const [min,max,step]=ARENA_COMBAT_PARAM_LIMITS[key];return '<div class="arena-advanced-slide" data-advanced="'+key+'"><span><i></i><b></b></span><button type="button" data-step="-1">−</button><input type="range" min="'+min+'" max="'+max+'" step="'+step+'"><button type="button" data-step="1">+</button></div>';};
const arenaAdvancedChoice=key=>'<div class="arena-advanced-pick" data-advanced="'+key+'" role="group"><span><i></i></span>'+ARENA_ROSTER_RULES[key].list().map((_,i)=>'<button type="button" data-pick="'+i+'"></button>').join('')+'</div>';
function arenaAdvancedInstall(){
    const sheet=document.createElement('section');sheet.id='arenaGameAdvancedSheet';sheet.hidden=true;sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-labelledby','arenaAdvancedTitle');sheet.setAttribute('data-no-translate','');
    sheet.innerHTML='<h2 id="arenaAdvancedTitle" data-text="Opciones avanzadas"></h2><div class="arena-advanced-body">'
        +'<section><h3 data-text="Luchadores"></h3>'+['maxHp','damage','knockback','movement'].map(arenaAdvancedSlider).join('')+'</section>'
        +'<section><h3 data-text="Pelea"></h3>'+['attack','modeHeal','mates'].map(arenaAdvancedChoice).join('')+'</section>'
        +'<section id="arenaAdvancedWatch"><h3 data-text="Solo mirar"></h3><div class="arena-advanced-pick"><span><i data-text="Espectador"></i></span><button type="button" id="arenaRosterMore" data-text="Abrir"></button></div></section>'
        +'</div><footer><button type="button" id="arenaAdvancedReset" data-text="De fábrica"></button><button type="button" id="arenaAdvancedClose" data-text="Listo"></button></footer>';
    document.body.append(sheet);
    for(const row of sheet.querySelectorAll('[data-advanced]')){
        const rule=ARENA_ROSTER_RULES[row.dataset.advanced],set=v=>{rule.set(v);arenaRulesChanged();},range=row.querySelector('input');
        row.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>set(rule.list()[Number(b.dataset.pick)]));
        if(!range)continue;
        range.oninput=()=>set(Number(range.value));
        row.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>set(Math.max(Number(range.min),Math.min(Number(range.max),rule.now()+Number(b.dataset.step)*rule.step))));
    }
    document.getElementById('arenaAdvancedClose').onclick=()=>arenaAdvancedShow(false);
    document.getElementById('arenaAdvancedReset').onclick=()=>{document.getElementById('arenaGameRulesReset').click();setArenaSquads({hurt:false});arenaRulesChanged();};
    document.getElementById('arenaRosterMore').onclick=()=>{arenaAdvancedShow(false);arenaGameShowRoster(false);};
    sheet.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();arenaAdvancedShow(false);}});
}
function arenaAdvancedShow(show,opener=null){
    const sheet=document.getElementById('arenaGameAdvancedSheet');if(!sheet||sheet.hidden===!show)return;
    if(show){arenaAdvancedOpener=opener;document.getElementById('arenaAdvancedWatch').hidden=opener?.parentNode.dataset.rules==='room';}
    sheet.hidden=!show;if(show){sheet.querySelector('.arena-advanced-body').scrollTop=0;arenaAdvancedSync();}
    arenaGameApplyShell();requestAnimationFrame(arenaMobileSyncOverlayNavigation);
    (show?document.getElementById('arenaAdvancedClose'):arenaAdvancedOpener)?.focus({preventScroll:true});
}
function arenaAdvancedSync(){
    const sheet=document.getElementById('arenaGameAdvancedSheet'),t=arenaMobileText;if(!sheet||sheet.hidden)return;
    for(const n of sheet.querySelectorAll('[data-text]'))n.textContent=t(n.dataset.text);
    sheet.querySelector('[data-advanced=mates]').hidden=!arenaSquads.on;
    for(const row of sheet.querySelectorAll('[data-advanced]')){
        const rule=ARENA_ROSTER_RULES[row.dataset.advanced],now=rule.now(),label=t(rule.label),range=row.querySelector('input');
        row.querySelector('i').textContent=label;
        row.querySelectorAll('[data-pick]').forEach(b=>{const v=rule.list()[Number(b.dataset.pick)];b.textContent=t(rule.text(v));b.setAttribute('aria-pressed',String(v===now));});
        if(!range){row.setAttribute('aria-label',label);continue;}
        row.querySelector('b').textContent=rule.text(now);range.value=String(now);range.setAttribute('aria-label',label);
        range.style.setProperty('--at',(now-range.min)/(range.max-range.min)*100+'%');
        row.querySelectorAll('[data-step]').forEach(b=>{const up=b.dataset.step==='1';b.setAttribute('aria-label',label+(up?' +':' −'));b.setAttribute('aria-disabled',String(up?now>=Number(range.max):now<=Number(range.min)));});
    }
    arenaRulesFitText(sheet.querySelectorAll('button:not([data-step]),h2,i'));
}
// What the friends of a room see: the rules of the host in one short text that travels with the list of people.
const ARENA_RULE_SHARED=['seats','kind','amount','bots','powers','pace','finisher','maxHp','damage','knockback','movement','attack','squads','mates'];
function arenaRulesText(){return [arenaFixed.choice,...ARENA_RULE_SHARED.map(key=>String(ARENA_ROSTER_RULES[key].now()))].join('|');}
function arenaRulesRead(text){
    const parts=String(text||'').split('|'),stage=parts.shift(),out={stage};
    if(!Object.hasOwn(ARENA_RULE_STAGES,stage)||parts.length!==ARENA_RULE_SHARED.length)return null;
    for(const [i,key] of ARENA_RULE_SHARED.entries()){
        const v=parts[i],words={kind:['lives','time'],bots:['true','false'],powers:['full','melee'],finisher:['auto','smash','ko'],attack:['true','false'],squads:['off',...Object.keys(ARENA_SQUAD_SIZES)],mates:['true','false']}[key];
        if(words?!words.includes(v):!/^\d{1,4}(\.\d{1,2})?$/.test(v))return null;
        out[key]=v==='true'?true:v==='false'?false:words?v:Number(v);
    }
    return out;
}
function arenaRulesShow(host,text){
    const rules=arenaRulesRead(text),key=currentLanguage+text;host.hidden=!rules;if(!rules||host.dataset.shown===key&&host.offsetWidth)return;
    host.dataset.shown=key;const teams=rules.squads!=='off',shown=ARENA_RULE_SHARED.filter(key=>key!=='squads'&&(key!=='mates'||teams));
    host.innerHTML='<div class="arena-rule-stages" data-read>'+Object.entries(ARENA_RULE_STAGES).map(([id,name])=>'<span aria-current="'+(id===rules.stage)+'">'+escapeHTML(arenaMobileText(name))+'</span>').join('')+'</div>'
        +'<div class="arena-rule-sides" data-read>'+Object.entries(ARENA_RULE_SIDES).map(([id,name])=>'<span aria-current="'+((id==='on')===teams)+'">'+escapeHTML(arenaMobileText(name))+'</span>').join('')+'</div>'
        +'<div class="arena-rule-tiles" data-read>'+shown.map(()=>'<span><small></small><b></b></span>').join('')+'</div>';
    arenaRulesFitText(host.firstElementChild.children);arenaRulesFitText(host.children[1].children);const tiles=host.lastElementChild.children;
    shown.forEach((key,i)=>arenaRulesWrite(tiles[i],key==='amount'?(rules.kind==='time'?'Tiempo':'Vidas'):arenaRulesAt(key,teams).label,arenaRulesAt(key,teams).text(rules[teams&&key==='seats'?'squads':key])));
}
function arenaRulesMount(host){if(!host.firstChild){host.innerHTML=arenaRulesStagesHTML()+arenaRulesSidesHTML()+arenaRulesTilesHTML('room');arenaRulesBind(host);}arenaRosterSyncRules();}
// Modo espectador takes no fighter and a fight with friends has the rules of its host: both keep their own screens.
function arenaRosterOpenMatch(){
    if(!arenaGameMode()||!arenaPortableSetupOpen||arenaPlayShared()||arenaPortableProfile.mode!==ARENA_MOBILE_MODES.PLAYER)return false;
    arenaRosterMatch=true;arenaGameShowRoster(true);return true;
}
function arenaRosterLeave(){const match=arenaRosterMatch;arenaGameShowRoster(false);if(match)arenaGameClosePortableSetup();}
function arenaRosterStart(){arenaGameShowRoster(false);document.getElementById('arenaPortableStart').click();}
// Nueva partida shows the fighter you take and one button to this screen, instead of a second list of its own.
function arenaRosterDrawSetup(){
    const card=document.getElementById('arenaPortableFighter');if(!card||document.getElementById('arenaPortableSetup').hidden)return;
    const p=arenaPortableProfile,classKey=document.getElementById('arenaPortableClass').value||p.classKey,t=arenaMobileText;
    card.style.setProperty('--tint',ARENA_ROSTER_TINT[classKey][0]);card.style.setProperty('--deep',ARENA_ROSTER_TINT[classKey][1]);
    card.querySelector('strong').textContent=arenaRosterName(classKey,p.skin);
    card.querySelector('small').textContent=localizedClassName(classKey)+' · '+(p.look?arenaLookName(ArenaRender.pixelFighterLooks(classKey,p.skin)[p.look]):t('Clásico'));
    card.querySelector('i').textContent=t('Cambiar luchador');
    arenaRosterDrawFace(card.querySelector('canvas'),classKey,p.skin,p.look,true);
}
function arenaGameShowRoster(show){
    const sheet=document.getElementById('arenaGameRoster');if(!show)arenaRosterMatch=false;if(!sheet)return;
    if(show){sheet.dataset.match=String(arenaRosterMatch);document.getElementById('arenaGameRosterClose').textContent=arenaMobileText(arenaRosterMatch?'Volver':'Listo');document.getElementById('arenaRosterSkins').hidden=true;document.getElementById('arenaRosterStage').classList.remove('is-skins','is-new');}
    sheet.hidden=!show;
    if(show){arenaGameSyncRoster();sheet.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});}
    arenaGameApplyShell();requestAnimationFrame(arenaMobileSyncOverlayNavigation);
    if(!show&&!document.getElementById('arenaGameTitle')?.hidden)document.getElementById('arenaGameFighters')?.focus({preventScroll:true});
    if(show&&arenaRosterMatch)arenaRosterSyncRules();
    clearInterval(arenaRosterTimer);arenaRosterTimer=show?setInterval(arenaRosterDrawMoving,34):null;
    if(!show&&document.getElementById('arenaGameTitle')?.hidden===false)arenaGameDrawTitle();
    if(!show&&arenaPortableSetupOpen){arenaRosterDrawSetup();document.getElementById('arenaPortableFighter')?.focus({preventScroll:true});}
}
const ARENA_ROSTER_CSS=`#arenaGameAdvancedSheet{--g-gold:#e8b04a;--g-gold-lit:#ffd98a;--g-ember:#e2603a;position:fixed;inset:0;z-index:1740;box-sizing:border-box;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:10px;padding:max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right),calc(50vw - 300px)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left),calc(50vw - 300px));background:repeating-linear-gradient(115deg,#ffffff07 0 14px,transparent 14px 28px),linear-gradient(160deg,#251f45,#0d0b12 62%),#0d0b12;color:#efe6d2;font:400 20px/1 "Jersey 15",system-ui,sans-serif}
#arenaGameAdvancedSheet[hidden],#arenaGameAdvancedSheet [hidden]{display:none!important}
#arenaGameAdvancedSheet h2{margin:0;font:italic 400 34px/1 "Jersey 15",system-ui,sans-serif;color:var(--g-gold-lit);text-shadow:2px 2px 0 #0d0b12;white-space:nowrap;overflow:hidden}
.arena-advanced-body{display:grid;gap:10px;grid-template-rows:minmax(auto,4fr) minmax(auto,2fr) minmax(auto,1fr);min-height:0;overflow-y:auto;overscroll-behavior:contain}
.arena-advanced-body section{min-width:0;display:grid;align-content:space-evenly;gap:9px;padding:9px 12px 11px;border:2px solid #4a4360;background:#16141ee0}
.arena-advanced-body h3{margin:0;font:400 22px/1 "Jersey 15",system-ui,sans-serif;color:var(--g-gold)}
.arena-advanced-slide{display:grid;grid-template-columns:104px 48px minmax(0,1fr) 48px;gap:8px;align-items:center}
.arena-advanced-pick{display:grid;grid-template-columns:104px;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px;align-items:center}
.arena-advanced-body span{min-width:0}.arena-advanced-body i{display:block;font-style:normal;overflow-wrap:break-word;overflow:hidden}.arena-advanced-body b{display:block;font-weight:400;font-size:27px;color:var(--g-gold-lit)}
#arenaGameAdvancedSheet button{box-sizing:border-box;min-width:0;min-height:46px;padding:2px 4px 0;border:2px solid #0d0b12;border-radius:0;background:linear-gradient(180deg,#3a3450,#1d1a27);color:#efe6d2;font:400 20px/1 "Jersey 15",system-ui,sans-serif;white-space:nowrap;overflow:hidden;cursor:pointer;touch-action:manipulation}
#arenaGameAdvancedSheet [data-step]{padding:0;font-size:30px;color:var(--g-gold-lit)}#arenaGameAdvancedSheet [aria-disabled=true]{opacity:.4}
#arenaGameAdvancedSheet [aria-pressed=true]{background:var(--g-gold);color:#1a1206}
#arenaGameAdvancedSheet :is(button,input):focus-visible{outline:3px solid #fff4d6;outline-offset:-1px}
.arena-advanced-slide input{-webkit-appearance:none;appearance:none;width:100%;min-width:0;height:46px;margin:0;background:none;cursor:pointer;touch-action:pan-y}
.arena-advanced-slide input::-webkit-slider-runnable-track{box-sizing:border-box;height:14px;border:2px solid #4a4360;background:linear-gradient(90deg,var(--g-gold) var(--at),#0d0b12 var(--at))}
.arena-advanced-slide input::-moz-range-track{box-sizing:border-box;height:14px;border:2px solid #4a4360;background:linear-gradient(90deg,var(--g-gold) var(--at),#0d0b12 var(--at))}
.arena-advanced-slide input::-webkit-slider-thumb{-webkit-appearance:none;box-sizing:border-box;width:18px;height:30px;margin-top:-10px;border:2px solid #0d0b12;border-radius:0;background:var(--g-gold-lit)}
.arena-advanced-slide input::-moz-range-thumb{box-sizing:border-box;width:18px;height:30px;border:2px solid #0d0b12;border-radius:0;background:var(--g-gold-lit)}
#arenaGameAdvancedSheet footer{display:grid;grid-template-columns:1fr 2fr;gap:8px}#arenaGameAdvancedSheet #arenaAdvancedClose{min-height:54px;background:var(--g-ember);color:#fff4d6;font-size:30px}
@media (max-height:700px) and (orientation:portrait){#arenaGameAdvancedSheet{gap:7px;padding-block:8px}.arena-advanced-body{gap:7px}.arena-advanced-body section{gap:6px;padding:7px 10px}#arenaGameAdvancedSheet button,.arena-advanced-slide input{min-height:42px;height:42px}#arenaGameAdvancedSheet #arenaAdvancedClose{min-height:46px}#arenaGameAdvancedSheet:has([data-advanced=mates]:not([hidden])) :is(.arena-advanced-body button,input){min-height:37px;height:37px}#arenaGameAdvancedSheet:has([data-advanced=mates]:not([hidden])) :is(.arena-advanced-body,section){gap:3px}}
@media (orientation:landscape) and (min-aspect-ratio:5/4){#arenaGameAdvancedSheet{gap:clamp(6px,1.6dvh,14px);padding-block:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-bottom));padding-inline:max(14px,env(safe-area-inset-left),calc(50vw - 560px)) max(14px,env(safe-area-inset-right),calc(50vw - 560px))}#arenaGameAdvancedSheet h2{font-size:clamp(27px,5dvh,48px)}.arena-advanced-body{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:minmax(auto,2fr) minmax(auto,1fr)}.arena-advanced-body section{align-content:space-between;gap:5px;padding:7px 10px}.arena-advanced-body section:first-child,.arena-advanced-body:has(#arenaAdvancedWatch[hidden]) section{grid-row:1/3}#arenaGameAdvancedSheet button,.arena-advanced-slide input{min-height:40px;height:40px}#arenaGameAdvancedSheet #arenaAdvancedClose{min-height:42px;height:auto;font-size:26px}}
@media (orientation:landscape) and (min-aspect-ratio:5/4) and (max-height:430px){#arenaGameAdvancedSheet:has([data-advanced=mates]:not([hidden])) :is(.arena-advanced-body button,input){min-height:34px;height:34px}#arenaGameAdvancedSheet:has([data-advanced=mates]:not([hidden])) :is(.arena-advanced-body,section){gap:3px}#arenaGameAdvancedSheet:has([data-advanced=mates]:not([hidden])) .arena-advanced-pick i{font-size:16px}}
@media (orientation:landscape) and (min-aspect-ratio:5/4) and (min-height:560px){#arenaGameAdvancedSheet{font-size:28px}.arena-advanced-body h3{font-size:32px}.arena-advanced-body b{font-size:38px}.arena-advanced-body section{align-content:space-evenly;padding:14px 20px}.arena-advanced-slide{grid-template-columns:150px 64px minmax(0,1fr) 64px;gap:12px}.arena-advanced-pick{grid-template-columns:150px;gap:12px}#arenaGameAdvancedSheet button,.arena-advanced-slide input{min-height:60px;height:60px;font-size:26px}#arenaGameAdvancedSheet [data-step]{font-size:40px}#arenaGameAdvancedSheet #arenaAdvancedClose{min-height:64px;font-size:38px}}
.arena-rule-tiles [data-rule-more]{border-color:var(--g-gold)}
#arenaGameRoster:not([hidden]){padding:0;background:#0d0b12;align-items:stretch}
#arenaGameRoster .arena-game-sheet{--gap:5px;box-sizing:border-box;width:100%;max-width:none;height:100dvh;max-height:none;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto minmax(124px,1fr);gap:7px;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));border:0;outline:0;box-shadow:none;overflow-x:hidden;background:repeating-linear-gradient(115deg,#ffffff07 0 14px,transparent 14px 28px),linear-gradient(160deg,var(--deep,#251640),#0d0b12 62%)}
#arenaGameRosterTitle{margin:0!important;font-size:32px!important;line-height:.9!important;font-style:italic}
#arenaRosterGrid{display:grid;gap:var(--gap);align-content:start}
.arena-roster-class{--tint:#555;--deep:#222;display:grid;grid-template-columns:24px minmax(0,1fr);gap:4px;min-width:0;padding:3px;background:#16141e;border:2px solid #37324a}
.arena-roster-class[data-on=true]{border-color:var(--g-gold);background:#2a2438}
.arena-roster-class h3{margin:0;writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;font:400 14px/22px "Jersey 15",system-ui,sans-serif;color:#fff4d6;background:var(--tint);text-shadow:1px 1px 0 #0009;overflow:hidden;white-space:nowrap}
.arena-roster-faces{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;padding:0 5px}
.arena-roster-faces button{position:relative;min-width:0;height:clamp(44px,7.3dvh,78px);padding:0;border:2px solid #0d0b12;background:linear-gradient(165deg,var(--tint),var(--deep));color:#fff4d6;cursor:pointer;transform:skewX(-7deg);overflow:hidden;touch-action:manipulation}
.arena-roster-faces canvas,.arena-roster-look canvas{position:absolute;inset:0 -6px;width:calc(100% + 12px);height:100%;transform:skewX(7deg);image-rendering:pixelated;pointer-events:none}
.arena-roster-faces b{position:absolute;left:0;right:0;bottom:0;padding:1px 2px 0;font:400 13px/13px "Jersey 15",system-ui,sans-serif;text-align:center;background:#0d0b12b8;white-space:nowrap;overflow:hidden}
.arena-roster-faces button[aria-pressed=true]{border-color:var(--g-gold-lit);box-shadow:0 0 0 2px var(--g-ember);z-index:1}
.arena-roster-faces button[aria-pressed=true]:before{content:"P1";position:absolute;z-index:2;left:0;top:0;padding:1px 5px 0;background:var(--g-ember);color:#fff4d6;font:400 14px/14px "Jersey 15",system-ui,sans-serif}
.arena-roster-faces button[aria-pressed=true] b{background:var(--g-ember)}
.arena-roster-faces button:disabled{filter:grayscale(1);opacity:.35;cursor:default}
#arenaGameRoster button:focus-visible{outline:3px solid #fff4d6;outline-offset:1px;z-index:2}
#arenaRosterStage{position:relative;display:grid;grid-template-columns:minmax(0,42%) minmax(0,1fr);min-height:0;overflow:hidden;border:2px solid var(--g-gold);background:repeating-linear-gradient(115deg,#ffffff0d 0 22px,transparent 22px 44px),linear-gradient(115deg,var(--tint),var(--deep) 70%)}
#arenaRosterFace{width:100%;height:100%;min-height:0;image-rendering:pixelated;filter:drop-shadow(3px 0 0 #0d0b12)}
#arenaRosterStage.is-new #arenaRosterFace{animation:arenaRosterIn .2s steps(5) both}@keyframes arenaRosterIn{from{transform:translateX(-40%);opacity:0}}
@media (prefers-reduced-motion:reduce){#arenaRosterStage.is-new #arenaRosterFace{animation:none}}
#arenaRosterInfo{position:relative;min-width:0;min-height:0;display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:8px 8px 8px 0}
#arenaPlayPickArt{position:absolute;right:0;bottom:0;width:50%;height:100%;image-rendering:pixelated;pointer-events:none}
#arenaPlayPickName{position:relative;font:italic 400 clamp(34px,10.5vw,52px)/.85 "Jersey 15",system-ui,sans-serif;color:var(--g-gold-lit);text-shadow:2px 3px 0 #0d0b12;white-space:nowrap}
#arenaPlayPickAbout{position:relative;max-width:56%;text-shadow:1px 1px 0 #0d0b12}#arenaPlayPickAbout i{display:block;font:400 18px/1 "Jersey 15",system-ui,sans-serif;color:#fff4d6}#arenaPlayPickAbout small{display:block;margin-top:4px;font:600 12px/1.25 Inter,system-ui,sans-serif;color:#e9dfca}#arenaPlayPickAbout .is-long{display:none}html #arenaPlayPickAbout small:not(.is-long){display:block}
#arenaRosterLookBtn{position:relative;margin-top:auto;max-width:100%;min-height:40px;padding:4px 10px 2px;border:2px solid #0d0b12;background:#1d1a27e6;color:var(--g-gold-lit);font:400 19px/1 "Jersey 15",system-ui,sans-serif;text-align:left;cursor:pointer}
.arena-rule-tiles,.arena-rule-stages,.arena-rule-sides{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;min-width:0}.arena-rule-sides{grid-template-columns:repeat(2,minmax(0,1fr))}.arena-room-sheet .arena-room-rules{display:grid;gap:5px}
#arenaGameRoster:not([data-match=true]) :is(#arenaRosterRules,#arenaRosterStages,#arenaRosterSides,#arenaRosterStart){display:none!important}
:is(.arena-rule-tiles,.arena-rule-stages,.arena-rule-sides)>*{box-sizing:border-box;position:relative;min-width:0;display:grid;align-content:center;justify-items:center;border:2px solid #0d0b12;background:linear-gradient(180deg,#3a3450,#1d1a27);color:#efe6d2;font:400 19px/1 "Jersey 15",system-ui,sans-serif;text-align:center}
:is(.arena-rule-tiles,.arena-rule-stages,.arena-rule-sides)>button{cursor:pointer;touch-action:manipulation}:is(.arena-rule-tiles,.arena-rule-stages,.arena-rule-sides)>button:focus-visible{outline:3px solid #fff4d6;outline-offset:1px;z-index:2}
html #arenaGameRoster .arena-rule-tiles small{display:block!important}
:is(.arena-rule-stages,.arena-rule-sides)>*{min-height:38px;padding:2px 1px 0;white-space:nowrap;overflow:hidden}:is(.arena-rule-stages,.arena-rule-sides)>:is([aria-pressed=true],[aria-current=true]){background:var(--g-gold);color:#1a1206}
.arena-rule-tiles>*{min-height:46px;padding:3px 2px 2px}
.arena-rule-tiles small{max-width:100%;font:400 13px/1 "Jersey 15",system-ui,sans-serif;color:#cfc4b2;white-space:nowrap;overflow:hidden}.arena-rule-tiles b{box-sizing:border-box;max-width:100%;font-weight:400;color:var(--g-gold-lit);white-space:nowrap;overflow:hidden}.arena-rule-tiles [data-roster-rule] b{padding-inline:12px}
.arena-rule-tiles [data-roster-rule]:enabled:before,.arena-rule-tiles [data-roster-rule]:enabled:after{position:absolute;top:66%;translate:0 -50%;font:400 13px/1 system-ui,sans-serif;color:var(--g-ember)}.arena-rule-tiles [data-roster-rule]:enabled:before{content:"◂";left:3px}.arena-rule-tiles [data-roster-rule]:enabled:after{content:"▸";right:3px}.arena-rule-tiles [data-roster-rule]:disabled{cursor:default}
#arenaGameRoster[data-match=true] .arena-roster-faces button{height:clamp(34px,4.8dvh,68px)}
#arenaRosterStart{position:static!important;width:100%;min-height:50px;margin:0!important}
#arenaGameRoster[data-match=true] #arenaGameRosterClose{position:absolute!important;right:max(8px,env(safe-area-inset-right));top:max(6px,env(safe-area-inset-top));bottom:auto!important;left:auto;height:auto;width:auto;min-width:0;min-height:30px;padding:4px 10px 2px;background:#1d1a27!important;color:var(--g-gold-lit)!important;border:2px solid #0d0b12!important;box-shadow:none!important;font-size:18px!important}
#arenaGameRoster[data-match=true] #arenaGameRosterTitle{text-align:left!important}#arenaGameRoster .arena-game-sheet{position:relative}
#arenaRosterSkins{grid-column:1/-1;min-width:0;min-height:0;display:grid;grid-template-rows:auto minmax(0,1fr);gap:4px;padding:4px 10px 6px}#arenaRosterSkins header{display:flex;align-items:center;justify-content:space-between;gap:8px;font:italic 400 26px/1 "Jersey 15",system-ui,sans-serif;color:var(--g-gold-lit);text-shadow:2px 2px 0 #0d0b12}
#arenaRosterSkinsBack{min-width:44px;min-height:36px;border:2px solid #0d0b12;background:#1d1a27;color:#fff4d6;font:400 22px/1 "Jersey 15",system-ui,sans-serif;cursor:pointer}
#arenaRosterStage.is-skins>:is(#arenaRosterFace,#arenaRosterInfo){display:none}
.arena-roster-looks{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;min-height:0;padding:0 6px}
.arena-roster-look{position:relative;min-width:0;padding:0;border:2px solid #0d0b12;background:linear-gradient(165deg,#0d0b1266,#0d0b12d0);color:#fff4d6;cursor:pointer;transform:skewX(-7deg);overflow:hidden;touch-action:manipulation}.arena-roster-look canvas{height:calc(100% - 26px)}
.arena-roster-look b{position:absolute;left:0;right:0;bottom:0;height:26px;display:grid;place-items:center;font:400 14px/13px "Jersey 15",system-ui,sans-serif;background:#0d0b12d0;overflow-wrap:anywhere}
.arena-roster-look[aria-pressed=true]{border-color:var(--g-gold-lit);background:linear-gradient(165deg,var(--g-gold),var(--tint))}.arena-roster-look[aria-pressed=true] b{background:var(--g-ember)}
#arenaPortableFighter{display:grid;grid-template-columns:104px minmax(0,1fr);align-items:center;gap:12px;width:100%;min-height:104px;padding:0 10px 0 0;border:2px solid #e8b04a;border-radius:0;background:repeating-linear-gradient(115deg,#ffffff0d 0 18px,transparent 18px 36px),linear-gradient(115deg,var(--tint),var(--deep) 75%)!important;color:#fff4d6;overflow:hidden;text-align:left;cursor:pointer}
#arenaPortableFighter canvas{width:104px;height:104px;image-rendering:pixelated}#arenaPortableFighter span{display:grid;gap:4px;min-width:0}#arenaPortableFighter strong{font:italic 400 40px/.85 "Jersey 15",system-ui,sans-serif;color:#ffd98a;text-shadow:2px 2px 0 #0d0b12}#arenaPortableFighter small{font:400 19px/1 "Jersey 15",system-ui,sans-serif;text-shadow:1px 1px 0 #0d0b12}
#arenaPortableFighter i{justify-self:start;margin-top:4px;padding:5px 10px 3px;background:#1d1a27;border:2px solid #0d0b12;font:400 19px/1 "Jersey 15",system-ui,sans-serif;color:#ffd98a}
#arenaPortableSetup.is-wide #arenaPortableFighter{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto;gap:0;padding:0;justify-items:center;text-align:center}#arenaPortableSetup.is-wide #arenaPortableFighter canvas{width:100%;height:210px}#arenaPortableSetup.is-wide #arenaPortableFighter span{justify-items:center;width:100%;padding:8px 6px 10px;background:#0d0b12a8}#arenaPortableSetup.is-wide #arenaPortableFighter i{justify-self:center}#arenaPortableSetup.is-wide.is-short #arenaPortableFighter canvas{height:150px}
@media (max-height:900px) and (orientation:portrait){:is(#arenaRosterStages,#arenaRosterSides) button{min-height:33px}}
@media (max-width:374px),(max-height:700px) and (orientation:portrait){#arenaGameRoster .arena-game-sheet{gap:5px}#arenaGameRosterTitle{font-size:25px!important}.arena-roster-class{padding:2px}}
@media (max-height:700px) and (orientation:portrait){#arenaGameRoster .arena-game-sheet{--gap:3px;gap:4px;grid-template-rows:auto auto minmax(96px,1fr)}.arena-roster-faces button{height:clamp(34px,7.4dvh,50px)}#arenaGameRoster[data-match=true] .arena-roster-faces button{height:clamp(25px,4.7dvh,42px)}:is(#arenaRosterStages,#arenaRosterSides) button{min-height:28px;font-size:17px}#arenaRosterRules button{min-height:34px;font-size:16px}#arenaRosterRules small{font-size:11px}#arenaRosterStart{min-height:40px;padding-block:4px 2px;font-size:24px}.arena-roster-class h3{font-size:11px}#arenaGameRosterClose{min-height:42px;padding-block:4px 2px;font-size:26px}#arenaPlayPickName{font-size:32px}#arenaPlayPickAbout i{font-size:16px}#arenaPlayPickAbout small{margin-top:1px}#arenaRosterInfo{padding-block:5px}#arenaRosterLookBtn{min-height:32px;font-size:17px}#arenaRosterSkins header{font-size:20px}#arenaRosterSkinsBack{min-height:28px}.arena-roster-look canvas{height:calc(100% - 18px)}.arena-roster-look b{height:18px;font-size:13px}}
@media (min-width:700px) and (orientation:portrait){#arenaPlayPickAbout .is-long{display:block}#arenaPlayPickName{font-size:68px}.arena-roster-faces b{font-size:18px;line-height:18px}}
@media (orientation:landscape) and (min-aspect-ratio:5/4){#arenaGameRoster .arena-game-sheet{grid-template-rows:auto auto minmax(0,1fr) auto auto;grid-template-columns:auto minmax(0,1fr) auto;gap:clamp(5px,1.2dvh,12px);padding-inline:max(12px,env(safe-area-inset-left),2vw) max(12px,env(safe-area-inset-right),2vw)}#arenaRosterGrid,#arenaRosterStage{grid-column:1/-1}#arenaRosterStages{grid-column:2/-1;grid-row:1;align-self:center;margin-right:clamp(112px,11vw,170px)}#arenaRosterStages button{min-height:clamp(32px,5.4dvh,50px);font-size:clamp(17px,2.8dvh,28px)}#arenaRosterRules{grid-column:1/3;grid-row:4/6}#arenaRosterSides{grid-column:3;grid-row:4}#arenaRosterSides button{min-height:clamp(26px,5dvh,50px);font-size:clamp(15px,2.4dvh,24px)}#arenaRosterStart{grid-column:3;grid-row:5;min-height:clamp(30px,6.4dvh,60px);width:auto;min-width:min(26vw,320px)}#arenaRosterRules button{min-height:clamp(29px,5.8dvh,60px);padding-block:1px 0;font-size:clamp(16px,2.7dvh,28px)}#arenaRosterRules small{font-size:clamp(11px,1.8dvh,17px)}#arenaGameRoster[data-match=true] #arenaGameRosterClose{position:static!important;justify-self:end;min-height:clamp(30px,5dvh,46px);padding-inline:18px}
#arenaGameRosterTitle{align-self:center;text-align:left!important;font-size:clamp(28px,5dvh,54px)!important}#arenaGameRoster[data-match=true] #arenaGameRosterTitle{font-size:clamp(23px,4.8dvh,52px)!important}#arenaGameRoster:not([data-match=true]) #arenaGameRosterTitle{grid-column:1/3}#arenaGameRosterClose{grid-column:3;grid-row:1;position:static!important;width:auto;min-width:min(26vw,280px);box-shadow:0 4px 0 var(--g-ink)!important;min-height:clamp(38px,6.4dvh,60px)}
#arenaRosterGrid{grid-template-columns:repeat(7,minmax(0,1fr));gap:clamp(4px,.7vw,12px)}.arena-roster-class{grid-template-columns:minmax(0,1fr);gap:3px;padding:3px 3px 5px}.arena-roster-class h3{writing-mode:horizontal-tb;transform:none;font-size:clamp(15px,1.7vw,26px);line-height:1.2}.arena-roster-faces{grid-template-columns:1fr 1fr;gap:4px;padding:0 5px}.arena-roster-faces button{height:clamp(52px,16dvh,190px)}#arenaGameRoster[data-match=true] .arena-roster-faces button{height:clamp(38px,12dvh,170px)}.arena-roster-faces b{font-size:clamp(12px,1.25vw,20px);line-height:1.05}
#arenaRosterStage{grid-template-columns:minmax(0,34%) minmax(0,1fr)}#arenaPlayPickArt{width:52%;height:100%}#arenaPlayPickName{font-size:clamp(38px,11dvh,110px)}#arenaPlayPickAbout i{font-size:clamp(18px,3dvh,34px)}#arenaPlayPickAbout small{font-size:clamp(12px,1.8dvh,18px)}#arenaPlayPickAbout .is-long{display:block}#arenaRosterLookBtn{font-size:clamp(19px,2.8dvh,30px)}
#arenaRosterStage.is-skins #arenaRosterFace{display:block}#arenaRosterSkins{grid-column:2}.arena-roster-look b{font-size:clamp(14px,2.2dvh,22px);line-height:1}}
@media (orientation:landscape) and (max-height:559px){#arenaRosterInfo{padding-block:4px;gap:1px}#arenaPlayPickName{font-size:34px}#arenaPlayPickAbout .is-long{display:none!important}#arenaPlayPickAbout small{margin-top:1px}#arenaRosterLookBtn{min-height:36px}.arena-roster-faces button{height:clamp(46px,16dvh,80px)}.arena-roster-faces b{font-size:clamp(9.5px,1.36vw,11.5px);padding-inline:0}#arenaRosterSkins{padding:2px 8px 4px;gap:2px}#arenaRosterSkins header{font-size:20px}#arenaRosterSkinsBack{min-height:28px}.arena-roster-look canvas{height:calc(100% - 18px)}.arena-roster-look b{height:18px;font-size:13px}#arenaRosterStage{grid-template-columns:minmax(0,24%) minmax(0,1fr)}}`;
function arenaRosterInstall(){
    const sheet=document.getElementById('arenaGameRoster');if(!sheet||document.getElementById('arenaRosterStage'))return;
    arenaAdvancedInstall();
    const style=document.createElement('style');style.id='arenaRosterStyle';style.textContent=ARENA_ROSTER_CSS;document.head.appendChild(style);
    sheet.querySelector('.arena-game-sheet').innerHTML='<h2 id="arenaGameRosterTitle">Elige tu luchador</h2><div id="arenaRosterGrid">'
        +Object.keys(CLASS_COMMANDS).map(key=>'<section class="arena-roster-class" data-game-class="'+key+'" style="--tint:'+ARENA_ROSTER_TINT[key][0]+';--deep:'+ARENA_ROSTER_TINT[key][1]+'"><h3>'+escapeHTML(localizedClassName(key))+'</h3><div class="arena-roster-faces">'
            +[0,1,2,3].map(i=>'<button type="button" data-roster-pick="'+key+':'+i+'" aria-pressed="false"><canvas aria-hidden="true"></canvas><b>'+escapeHTML(arenaRosterName(key,i))+'</b></button>').join('')+'</div></section>').join('')
        +'</div><div id="arenaRosterStage"><canvas id="arenaRosterFace" aria-hidden="true"></canvas><div id="arenaRosterInfo"><canvas id="arenaPlayPickArt" aria-hidden="true"></canvas><b id="arenaPlayPickName"></b><div id="arenaPlayPickAbout"></div><button type="button" id="arenaRosterLookBtn"></button></div>'
        +'<div id="arenaRosterSkins" hidden><header><span id="arenaRosterSkinsTitle"></span><button type="button" id="arenaRosterSkinsBack" aria-label="Volver">✕</button></header><div class="arena-roster-looks">'
        +[0,1,2,3,4].map(i=>'<button type="button" class="arena-roster-look" data-roster-look="'+i+'" aria-pressed="false"><canvas aria-hidden="true"></canvas><b></b></button>').join('')+'</div></div></div>'
        +arenaRulesStagesHTML().replace('<div','<div id="arenaRosterStages"')+arenaRulesSidesHTML().replace('<div','<div id="arenaRosterSides"')+arenaRulesTilesHTML('play').replace('<div','<div id="arenaRosterRules"')
        +'<button type="button" id="arenaRosterStart" class="arena-game-btn is-go">▶ <span>Iniciar partida</span></button>'
        +'<button type="button" id="arenaGameRosterClose" class="arena-game-btn is-go">Listo</button>';
    document.getElementById('arenaGameRosterClose').onclick=arenaRosterLeave;document.getElementById('arenaRosterStart').onclick=arenaRosterStart;arenaRulesBind(sheet);
    // Jugar ahora and Cambiar luchador come straight here.
    for(const id of ['arenaGamePlay','arenaGameResultChange','arenaGameChange']){const n=document.getElementById(id),before=n?.onclick;if(n)n.onclick=event=>{before?.call(n,event);if(document.getElementById('arenaGameRoster').hidden&&document.getElementById('arenaGameTitle').hidden)arenaRosterOpenMatch();};}
    document.getElementById('arenaRosterLookBtn').onclick=()=>arenaRosterShowSkins(true);
    document.getElementById('arenaRosterSkinsBack').onclick=()=>arenaRosterShowSkins(false);
    sheet.querySelectorAll('[data-roster-pick]').forEach(b=>b.onclick=()=>{const [key,skin]=b.dataset.rosterPick.split(':');arenaRosterPick(key,Number(skin));});
    sheet.querySelectorAll('[data-roster-look]').forEach(b=>b.onclick=()=>arenaRosterWear(b.dataset.rosterLook));
    document.getElementById('arenaPortableFighter').onclick=()=>arenaGameShowRoster(true);
    new ResizeObserver(()=>requestAnimationFrame(arenaRosterDrawFaces)).observe(document.getElementById('arenaRosterStage'));
    new ResizeObserver(()=>requestAnimationFrame(arenaRosterDrawSetup)).observe(document.getElementById('arenaPortableFighter'));
    arenaRosterSheet.onload=()=>{arenaRosterReady=true;arenaRosterDrawFaces();};arenaRosterSheet.src=ARENA_FACES.src;
}
for(const row of [["Elige tu luchador","Choose your fighter","Choisis ton combattant","Wähle deinen Kämpfer","选择你的战士","ファイターを選ぼう","Escolha seu lutador","Scegli il lottatore"],
    ["Cambiar traje","Change outfit","Changer de tenue","Outfit wechseln","更换服装","衣装を変える","Trocar traje","Cambia costume"],
    ["Más reglas","More rules","Plus de règles","Mehr Regeln","更多规则","その他のルール","Mais regras","Altre regole"],
    ["Rotar","Rotate","Alterner","Wechseln","轮换","切り替え","Alternar","Alterna"],["Auto","Auto","Auto","Auto","自动","自動","Auto","Auto"],["Avanzadas","Advanced","Avancées","Erweitert","高级","詳細","Avançadas","Avanzate"],["Opciones avanzadas","Advanced options","Options avancées","Erweiterte Optionen","高级选项","詳細オプション","Opções avançadas","Opzioni avanzate"],["Solo mirar","Just watch","Juste regarder","Nur zuschauen","只观看","観るだけ","Só assistir","Solo guardare"],
    ["De fábrica","Factory","D’usine","Standard","默认","初期値","De fábrica","Predefinite"],
    ["Espectador","Spectator","Spectateur","Zuschauer","观众","観戦","Espectador","Spettatore"],["Abrir","Open","Ouvrir","Öffnen","打开","開く","Abrir","Apri"],
    ["Modo y reglas","Mode and rules","Mode et règles","Modus und Regeln","模式与规则","モードとルール","Modo e regras","Modalità e regole"],
    ["Crear sala","Create room","Créer un salon","Raum erstellen","创建房间","ルームを作る","Criar sala","Crea stanza"],["▶ Crear sala","▶ Create room","▶ Créer le salon","▶ Raum erstellen","▶ 创建房间","▶ ルームを作る","▶ Criar sala","▶ Crea stanza"],
    ["Unirse","Join","Rejoindre","Beitreten","加入","参加する","Entrar","Unisciti"],
    ["El anfitrión elige el modo y las reglas.","The host chooses the mode and the rules.","L’hôte choisit le mode et les règles.","Der Host wählt Modus und Regeln.","由主持人选择模式和规则。","モードとルールはホストが選びます。","O anfitrião escolhe o modo e as regras.","L’host sceglie modalità e regole."],
    ["Los que no caben miran esta pelea y entran en la próxima.","Those who do not fit watch this fight and play the next one.","Ceux qui n’ont pas de place regardent ce combat et jouent le suivant.","Wer keinen Platz hat, schaut zu und kämpft beim nächsten Mal.","没有位置的人先观战，下一场上场。","入れない人はこの試合を観戦し、次の試合に参加します。","Quem não couber assiste a esta luta e entra na próxima.","Chi non trova posto guarda questo scontro ed entra nel prossimo."]])
    if(!ARENA_MOBILE_DICTIONARY.has(row[0]))ARENA_MOBILE_DICTIONARY.set(row[0],row);
window.addEventListener('load',arenaRosterInstall,{once:true});
