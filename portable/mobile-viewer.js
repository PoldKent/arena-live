// v1.114 · PolKent: «Modo espectador» of Modo Juego. You are one more viewer of a simulated LIVE: you write the same comments
// as on TikTok (your fighter's letter, P, 1, 2, +) and on screen there is only the heart, the gift and share. Everything goes
// in through window.ArenaLive, the same door a real LIVE uses, so the rules are the fight's own.
const ARENA_VIEWER_KEY='arenaLive.viewer';
const ARENA_VIEWER_COINS=Object.freeze({start:20,minute:5,ko:10,win:50,max:99999});
const ARENA_VIEWER_GIFTS=Object.freeze([['🌹','Rosa',1],['🍩','Dona',10],['🎩','Sombrero',100],['🦁','León',1000]]);
const ARENA_VIEWER_SHARE_MS=60000,ARENA_VIEWER_TAP_MS=400,ARENA_VIEWER_LINES=12;
const arenaViewer={name:'',coins:ARENA_VIEWER_COINS.start,taps:0,tapTimer:0,timer:0,at:0,paidMs:0,shareAt:0,wroteAt:0,ko:0,phase:'',naming:false,note:'',noteAt:0,watched:null,aloneAt:0,dressed:false,keys:false,typed:false,drawn:''};
function arenaViewerCleanName(value){return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/^@+/,'').replace(/\s+/g,'_').replace(/[^a-zA-Z0-9_.-]/g,'').slice(0,20);}
// A bot's handle would make the viewer count as that bot.
function arenaViewerFreeName(value){let name=arenaViewerCleanName(value);while(name&&isBuiltInSpectatorBot('@'+name))name=name.slice(0,18)+'_1';return name;}
function arenaViewerLoad(){
    let saved=null;try{saved=JSON.parse(localStorage.getItem(ARENA_VIEWER_KEY)||'null');}catch(_){/* Starts anew. */}
    arenaViewer.name=arenaViewerFreeName(saved?.name);
    if(Number.isSafeInteger(saved?.coins)&&saved.coins>=0)arenaViewer.coins=Math.min(ARENA_VIEWER_COINS.max,saved.coins);
}
function arenaViewerSave(){try{localStorage.setItem(ARENA_VIEWER_KEY,JSON.stringify({name:arenaViewer.name,coins:arenaViewer.coins}));}catch(_){/* Only for this visit. */}}
const arenaViewerHandle=()=>'@'+arenaViewer.name;
const arenaViewerMine=name=>String(name||'').toLocaleLowerCase()===arenaViewerHandle().toLocaleLowerCase();
function arenaViewerFighter(){return fighters.find(f=>!f.isStreamer&&f.platformKey==='tiktok'&&arenaViewerMine(f.name))||null;}
function arenaViewerPay(coins,why=''){
    arenaViewer.coins=Math.min(ARENA_VIEWER_COINS.max,arenaViewer.coins+coins);arenaViewerSave();
    if(why)arenaViewerSay('🪙 +'+coins+' · '+arenaMobileText(why));arenaViewerDraw();
}
function arenaViewerSay(text){arenaViewer.note=text;arenaViewer.noteAt=Date.now();arenaViewerDraw();}
// PolKent: «no estoy notando el zoom». In the arena the camera stays close to your fighter; while you are out, to whoever has the
// most fighters around, until it falls or is left alone for two seconds.
const ARENA_VIEWER_NEAR=170;
function arenaViewerCrowd(f){let n=0;for(const o of fighters)if(o!==f&&!o.eliminated&&Math.hypot(o.x-f.x,(o.y-f.y)*1.4)<ARENA_VIEWER_NEAR)n++;return n;}
function arenaViewerFollow(){
    if(!arenaViewerOn)return null;
    const mine=arenaViewerFighter();if(mine&&!mine.eliminated)return arenaViewer.watched=mine;
    const now=arenaSimulationTick,was=arenaViewer.watched,here=was&&!was.eliminated&&fighters.includes(was);
    if(here&&arenaViewerCrowd(was))arenaViewer.aloneAt=now;
    if(here&&now>=arenaViewer.aloneAt&&now-arenaViewer.aloneAt<120)return was;
    let best=null,most=-1;
    for(const f of fighters)if(!f.eliminated){const n=arenaViewerCrowd(f);if(n>most){most=n;best=f;}}
    arenaViewer.aloneAt=now;return arenaViewer.watched=best;
}
// ----- Comments -----
function arenaViewerLine(username,message){
    if(!arenaViewerOn)return;
    const system=/^@(?:arenasystem|sistemaarena)$/i.test(username);
    // The fight's own notices are for the operator; here only the ones that answer what you have just written.
    if(system?Date.now()-arenaViewer.wroteAt>1500:/^@arenaevent$/i.test(username))return;
    const mine=arenaViewerMine(username),text=system?localizeText(message,currentLanguage):message;
    // «!jugar · Se unió»: the operator's command is left out, only what happened is told.
    arenaViewerWrite(system?'Arena Live':mine?arenaMobileText('Tú'):username,String(text).replace(/![^\s·]+ · /,''),mine?'is-me':system?'is-note':'');
}
// The notices strip would cover the comments: what is about you, and the rain of powers of all, goes in the chat instead.
function arenaViewerNews(item){
    if(!arenaViewerOn)return;
    if(arenaViewerMine(item.name))arenaViewerWrite(arenaMobileText('Tú'),(item.icon||'')+' '+item.text,'is-me');
    else if(item.tone==='hype')arenaViewerWrite(item.name,(item.icon||'')+' '+item.text,'is-note');
}
function arenaViewerWrite(name,text,kind){
    const list=document.getElementById('arenaViewerChat'),line=document.createElement('p'),who=document.createElement('b');
    who.textContent=name;line.className=kind;line.append(who,' '+text);list.append(line);
    while(list.children.length>ARENA_VIEWER_LINES)list.firstChild.remove();
    list.scrollTop=list.scrollHeight;
}
function arenaViewerSend(){
    const input=document.getElementById('arenaViewerText'),text=input.value.trim();
    if(arenaViewer.naming){
        const name=arenaViewerFreeName(text);if(!name)return;
        arenaViewer.name=name;arenaViewer.naming=arenaViewer.typed=false;input.value='';input.blur();arenaViewerSave();arenaViewerDraw();return;
    }
    if(!text)return;
    input.value='';arenaViewer.typed=false;input.blur();arenaViewerComment(text);
}
function arenaViewerComment(message){
    arenaViewer.wroteAt=Date.now();arenaViewerDress();
    window.ArenaLive.sendChat({username:arenaViewerHandle(),platformKey:'tiktok',message});arenaViewerDraw();
}
// v1.116 · The fighter chosen in the menu comes in with the first comment, heart, share or gift; a letter changes it as always.
function arenaViewerDress(){
    if(arenaViewer.dressed)return;
    const {classKey,skin,look}=arenaPortableProfile,name=arenaViewerHandle();arenaViewer.dressed=true;
    keepArenaChosenFighter(name,'tiktok',{classKey,skin,look});rememberViewerProfile(name,'tiktok',classKey,true);
}
// ----- v1.116 · PolKent: keys of the game's own instead of the phone's keyboard, with what is useful right now -----
const arenaViewerPhrase=text=>({send:arenaMobileText(text),big:arenaMobileText(text)});
function arenaViewerKeys(){
    const t=arenaMobileText,f=arenaViewerFighter(),seat=arenaStandsSeatOf(arenaViewerHandle(),'tiktok'),out=!f&&!seat,say=(...list)=>list.map(arenaViewerPhrase),keyboard={run:'type',big:'⌨',small:t('Teclado')};
    const enter={run:'tap',span:3,tone:'go',big:t('Entrar con {n}').replace('{n}',arenaRosterName(arenaPortableProfile.classKey,arenaPortableProfile.skin))};
    if(gameState==='VICTORY'||koSequenceActive)return [...say('GG','¡Otra!','¡Qué pelea!'),keyboard];
    if(gameState==='LOBBY'){
        const letters=Object.entries(QUICK_CHAT_LETTERS).map(([letter,command])=>[CLASS_SELECTION_COMMANDS[command],letter.toUpperCase()]).map(([key,letter])=>({send:letter,big:letter,small:localizedClassName(key),tint:key}));
        const votes=arenaEngage.vote?arenaVote.options.map((key,i)=>({send:String(i+1),span:2,big:String(i+1),small:ARENA_ROUND_MODS[key].icon+' '+arenaModName(key)})):[];
        return out&&!arenaViewer.dressed?[enter,keyboard,...letters,...say('¡Hola!'),...votes]:[...letters,keyboard,...votes];
    }
    if(out)return [enter,keyboard,...say('¡Hola!','¡Vamos!','¡Qué golpe!','GG')];
    if(f&&!f.eliminated){
        const ultra=arenaUltraReady(f);
        return [{send:'P',span:2,tone:'go',big:ultra?'P · ULTRA':'P',small:arenaTechnique(f,ultra),off:!arenaClassPowersAllowed()||f.energy<AI_SPECIAL_RULES.minEnergy||f.aiSpecialCooldown>0},...say('¡Vamos!','¡Qué golpe!','¡Cuidado!','Jajaja','GG'),keyboard];
    }
    const back=f&&!f.permanentlyOut&&!arenaEntryLocked()&&rejoinRuleMode==='free'&&!seat;
    return [...(back?[{run:'tap',span:2,tone:'go',big:t('Volver a entrar')}]:[]),{send:'+',span:2,tone:back?'':'go',big:'+',small:t('Apoyar')},...say('¡Vamos!','¡Qué golpe!','GG'),keyboard];
}
function arenaViewerPress(key){
    if(key.run==='type'){const input=document.getElementById('arenaViewerText');arenaViewerShowKeys(false);arenaViewer.typed=true;arenaViewerDraw();input.focus();}
    else if(key.run==='tap')arenaViewerTap();
    else arenaViewerComment(key.send);
}
function arenaViewerShowKeys(show){arenaViewer.keys=show;if(show){arenaViewer.typed=false;document.getElementById('arenaViewerGifts').hidden=true;}arenaViewerDraw();}
function arenaViewerDrawKeys(){
    const pad=document.getElementById('arenaViewerKeys');pad.hidden=!arenaViewer.keys||arenaViewer.naming;if(pad.hidden)return;
    const keys=arenaViewerKeys(),drawn=JSON.stringify(keys.map(({off,...key})=>key));
    // A key is never replaced under the finger just because its power came back.
    if(drawn===arenaViewer.drawn){keys.forEach((key,i)=>{pad.children[i].disabled=!!key.off;});return;}
    arenaViewer.drawn=drawn;pad.replaceChildren(...keys.map(key=>{
        const b=document.createElement('button'),big=document.createElement('b');b.type='button';big.textContent=key.big;b.append(big);
        if(key.small){const small=document.createElement('small');small.textContent=key.small;b.append(small);}
        if(key.span)b.style.gridColumn='span '+key.span;if(key.tint)b.style.setProperty('--tint',ARENA_ROSTER_TINT[key.tint][0]);
        if(key.tone)b.className='is-'+key.tone;b.disabled=!!key.off;b.onclick=()=>arenaViewerPress(key);return b;
    }));
    arenaRulesFitText(pad.querySelectorAll('b,small'));
}
// ----- Heart, share and gifts: as in the bridge, whoever is not in yet comes in first -----
function arenaViewerTap(){
    arenaViewerDress();
    const heart=document.createElement('i');heart.textContent='❤';heart.style.setProperty('--x',Math.round(Math.random()*50-25)+'px');
    const button=document.getElementById('arenaViewerHeart');button.append(heart);setTimeout(()=>heart.remove(),900);
    arenaViewer.taps=Math.min(100,arenaViewer.taps+1);
    if(!arenaViewer.tapTimer)arenaViewer.tapTimer=setTimeout(arenaViewerFlushTaps,ARENA_VIEWER_TAP_MS);
}
function arenaViewerFlushTaps(){
    const count=arenaViewer.taps;arenaViewer.taps=0;arenaViewer.tapTimer=0;if(!count||!arenaViewerOn||isGamePaused)return;
    const username=arenaViewerHandle();if(window.ArenaLive.joinOnTap({username,platformKey:'tiktok'}))return arenaViewerDraw();
    const f=arenaViewerFighter();if(f&&!f.eliminated)window.ArenaLive.support({eventType:'taps',targetId:f.id,tapCount:count});
}
function arenaViewerSupport(detail){
    if(isGamePaused)return false;
    arenaViewerDress();
    const targetId=window.ArenaLive.joinOnShare({username:arenaViewerHandle(),platformKey:'tiktok'});
    return targetId!=null&&window.ArenaLive.support({...detail,targetId})===true;
}
function arenaViewerShare(){
    if(Date.now()<arenaViewer.shareAt)return;
    if(!arenaViewerSupport({eventType:'share'})){arenaViewerSay(arenaMobileText('Ahora no se puede'));return;}
    arenaViewer.shareAt=Date.now()+ARENA_VIEWER_SHARE_MS;arenaViewerSay('↗ '+arenaMobileText('Compartiste el LIVE'));
}
function arenaViewerGift(index){
    const [icon,name,price]=ARENA_VIEWER_GIFTS[index];if(arenaViewer.coins<price)return;
    // The coins leave only when the fight has taken the gift.
    if(!arenaViewerSupport({eventType:'gift',giftName:arenaMobileText(name),diamonds:price,repeatCount:1})){arenaViewerSay(arenaMobileText('Ahora no se puede'));return;}
    arenaViewer.coins-=price;arenaViewerSave();arenaViewerSay(icon+' '+arenaMobileText(name)+' · −'+price+' 🪙');
}
function arenaViewerShowGifts(show){if(show)arenaViewer.keys=false;document.getElementById('arenaViewerGifts').hidden=!show;document.getElementById('arenaViewerGift').setAttribute('aria-expanded',String(show));arenaViewerDraw();}
// ----- What can be written now -----
function arenaViewerHint(){
    if(arenaViewer.naming)return 'Escribe tu nombre de espectador';
    if(Date.now()-arenaViewer.noteAt<2600)return arenaViewer.note;
    const f=arenaViewerFighter(),seat=arenaStandsSeatOf(arenaViewerHandle(),'tiktok');
    if(gameState==='VICTORY'||koSequenceActive)return 'Terminó la ronda';
    if(!f&&!seat)return 'Comenta algo o toca ❤ para entrar';
    if(gameState==='LOBBY')return 'Luchador: G S T Z E B C · Voto: 1 o 2';
    if(f&&!f.eliminated)return 'Escribe P para lanzar tu poder';
    if(seat)return 'Esperas tu turno · escribe + para apoyar';
    return f.permanentlyOut||arenaEntryLocked()||rejoinRuleMode!=='free'?'Escribe + para apoyar a un luchador':'Toca ❤ para volver o escribe + para apoyar';
}
function arenaViewerDraw(){
    const root=document.getElementById('arenaViewer');if(!root||!arenaViewerOn)return;
    const put=(id,text)=>{const n=document.getElementById(id);if(n.textContent!==text)n.textContent=text;};
    const input=document.getElementById('arenaViewerText'),wait=Math.ceil((arenaViewer.shareAt-Date.now())/1000),share=document.getElementById('arenaViewerShare'),typing=arenaViewer.naming||arenaViewer.typed||!!input.value.trim();
    // The name is the fighter's: it changes only while you are out of the fight and of the queue.
    const locked=arenaViewer.naming||!!arenaViewerFighter()||!!arenaStandsSeatOf(arenaViewerHandle(),'tiktok');
    put('arenaViewerHint',arenaMobileText(arenaViewerHint()));put('arenaViewerCoins','🪙 '+arenaViewer.coins);put('arenaViewerName',arenaViewerHandle()+(locked?'':' ✎'));put('arenaViewerHype',arenaEngage.hype?'❤ '+arenaHype.value+'/'+arenaHype.goal:'');
    document.getElementById('arenaViewerName').disabled=locked;
    input.placeholder=arenaMobileText(arenaViewer.naming?'Tu nombre':'Escribe un comentario…');input.maxLength=arenaViewer.naming?20:160;
    input.readOnly=!arenaViewer.naming&&!arenaViewer.typed;root.classList.toggle('is-typing',typing);arenaViewerDrawKeys();
    put('arenaViewerShare',wait>0?String(wait):'↗');share.disabled=wait>0;
    root.querySelectorAll('[data-viewer-gift]').forEach(b=>{b.disabled=arenaViewer.coins<ARENA_VIEWER_GIFTS[b.dataset.viewerGift][2];});
}
function arenaViewerTick(){
    const now=performance.now(),passed=Math.min(1000,now-arenaViewer.at);arenaViewer.at=now;
    if(!document.hidden&&!isGamePaused&&!arenaViewer.naming)arenaViewer.paidMs+=passed;
    if(arenaViewer.paidMs>=60000){arenaViewer.paidMs-=60000;arenaViewerPay(ARENA_VIEWER_COINS.minute);}
    const kills=arenaViewerFighter()?.kills||0;
    if(kills>arenaViewer.ko)arenaViewerPay(ARENA_VIEWER_COINS.ko*(kills-arenaViewer.ko),'Derribo');
    arenaViewer.ko=kills;
    if(gameState!==arenaViewer.phase){
        arenaViewer.phase=gameState;const winner=arenaRoundResult?.winner;
        if(gameState==='VICTORY'&&winner&&!winner.isStreamer&&arenaViewerMine(winner.name))arenaViewerPay(ARENA_VIEWER_COINS.win,'Ganaste la ronda');
    }
    arenaViewerDraw();
}
// ----- In and out -----
function arenaViewerShow(show){
    const root=document.getElementById('arenaViewer');if(!root||arenaViewerOn===show)return;
    arenaViewerOn=show;root.hidden=document.getElementById('arenaViewerExit').hidden=!show;document.documentElement.classList.toggle('arena-mobile-viewer',show);
    clearInterval(arenaViewer.timer);clearTimeout(arenaViewer.tapTimer);arenaViewer.timer=arenaViewer.tapTimer=arenaViewer.taps=0;
    if(show){
        document.getElementById('arenaViewerChat').replaceChildren();document.getElementById('arenaViewerText').value='';arenaViewerShowGifts(false);
        Object.assign(arenaViewer,{watched:null,aloneAt:0,dressed:false,keys:false,typed:false,drawn:'',at:performance.now(),phase:gameState,ko:0,note:'',noteAt:0,naming:!arenaViewer.name});
        if(arenaViewer.naming){arenaViewer.name='Espectador'+(10+Math.floor(Math.random()*90));document.getElementById('arenaViewerText').value=arenaViewerFreeName(typeof arenaRoomSavedName==='function'?arenaRoomSavedName():'')||arenaViewer.name;}
        arenaViewer.timer=setInterval(arenaViewerTick,250);arenaViewerDraw();
    }
    requestAnimationFrame(arenaPortableFitMobileStage);
}
function arenaViewerStart(){
    const p=arenaPortableProfile;
    if(!arenaPortableStart({count:p.count,classKey:p.classKey,mode:ARENA_MOBILE_MODES.DIRECTOR}))return false;
    arenaViewerShow(true);return true;
}
function arenaViewerLeave(){
    arenaViewerShow(false);arenaGameMatchStarted=false;
    arenaPortableOpen();arenaPortableSetStreamerTools(false);arenaGameShowTitle(true);
}
// The phone's keyboard covers what is fixed to the bottom; the bar goes up with it.
function arenaViewerFitKeyboard(){
    const view=window.visualViewport;if(!arenaViewerOn||!view)return;
    document.getElementById('arenaViewer').style.bottom=Math.max(0,Math.round(innerHeight-view.height-view.offsetTop))+'px';
}
const ARENA_VIEWER_CSS=`#arenaViewer{position:fixed;left:0;right:0;bottom:0;z-index:1180;display:grid;grid-template-columns:minmax(0,1fr);gap:6px;padding:0 max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));pointer-events:none;color:#efe6d2;font:500 14px/1.25 Inter,system-ui,sans-serif}#arenaViewer[hidden],#arenaViewer [hidden]{display:none!important}
#arenaViewerChat{display:flex;flex-direction:column;gap:3px;max-width:78%;max-height:88px;overflow:hidden;-webkit-mask-image:linear-gradient(#0000,#000 14px);mask-image:linear-gradient(#0000,#000 14px)}#arenaViewerChat p:first-child{margin-top:auto}#arenaViewerChat p{flex:none;width:fit-content;max-width:100%;margin:0;padding:3px 8px;background:#0d0b12b8;overflow-wrap:anywhere}#arenaViewerChat b{color:#ffd98a}#arenaViewerChat .is-me b{color:#5fd8c4}#arenaViewerChat .is-note{color:#ffb38a}
#arenaViewer :is(button,input){pointer-events:auto;min-width:0;height:44px;margin:0;border:2px solid #0d0b12;border-radius:0;background:#2f2b3d;color:#efe6d2;font:600 15px Inter,system-ui,sans-serif}#arenaViewer button{cursor:pointer}#arenaViewer button:disabled{opacity:.55;cursor:default}#arenaViewer :is(button,input):focus-visible{outline:3px solid #fff4d6}
#arenaViewerInfo{display:flex;align-items:center;gap:8px;min-width:0}#arenaViewerInfo #arenaViewerName{height:32px;padding:0 8px;font-size:13px;color:#5fd8c4;white-space:nowrap}#arenaViewer #arenaViewerName:disabled{opacity:1}#arenaViewerHype:empty{display:none}#arenaViewerInfo>span{white-space:nowrap;padding:5px 8px;background:#0d0b12d9;color:#ffd98a;font-weight:700}#arenaViewerHint{margin:0;width:fit-content;max-width:100%;padding:3px 8px;background:#0d0b12d9;color:#fff4d6;font-size:13px}
#arenaViewerForm{display:flex;gap:6px;align-items:center;margin:0}#arenaViewer #arenaViewerText{flex:1;padding:0 12px;background:#1a1823f2;border-color:#4a4358;font-size:16px;font-weight:500}#arenaViewerForm button{flex:none;width:46px;font-size:20px}#arenaViewer #arenaViewerSend{display:none;background:#e8b04a;color:#1a1206}#arenaViewer.is-typing #arenaViewerSend{display:block}#arenaViewer.is-typing :is(#arenaViewerGift,#arenaViewerShare){display:none}
#arenaViewer #arenaViewerHeart{position:relative;width:58px;height:52px;background:#d8385a;color:#fff;font-size:24px;touch-action:manipulation;user-select:none;-webkit-user-select:none}#arenaViewerHeart:active{transform:translateY(2px)}#arenaViewerHeart *{color:#fff!important}#arenaViewerHeart i{position:absolute;left:0;right:0;top:0;font-style:normal;color:#ff6f8d!important;pointer-events:none;animation:arenaViewerUp .9s ease-out forwards}@keyframes arenaViewerUp{to{transform:translate(var(--x),-110px);opacity:0}}@media(prefers-reduced-motion:reduce){#arenaViewerHeart i{animation:none;opacity:0}}
#arenaViewerGifts{pointer-events:auto;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:8px;background:#16141ef5;border:2px solid #e8b04a}#arenaViewer #arenaViewerGifts button{height:74px;display:grid;place-content:center;justify-items:center;gap:1px;font-size:13px}#arenaViewerGifts button>span{font-size:24px;line-height:1.1}#arenaViewerGifts small{display:flex;align-items:center;gap:3px;color:#ffd98a;font-size:13px;white-space:nowrap}
#arenaViewerKeys{pointer-events:auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;padding:6px;background:#16141ef5;border:2px solid #4a4358}#arenaViewer #arenaViewerKeys button{--tint:#3a3450;height:46px;padding:0 3px;display:grid;align-content:center;justify-items:center;overflow:hidden;background:linear-gradient(180deg,var(--tint),#1d1a27);touch-action:manipulation}#arenaViewer #arenaViewerKeys .is-go{background:#e2603a;color:#fff4d6}#arenaViewerKeys button:active{transform:translateY(2px)}#arenaViewerKeys :is(b,small){max-width:100%;overflow:hidden;white-space:nowrap;line-height:1.15}#arenaViewerKeys b{font-size:17px}#arenaViewerKeys small{font-size:12px;font-weight:600;color:#fff4d6}
html.arena-mobile-viewer #arenaMobileFloating>button:not(#arenaMobileOptions,#arenaMobilePause,#arenaPortableFullscreen,#arenaViewerExit){display:none!important}
html.arena-mobile-offline.arena-mobile-viewer body :is(.arena-live-ticker,.arena-hype-bar,#arenaStreamerSkillsDock,#arenaMobileControlShelf,.arena-onboarding-tools,.arena-onboarding-rules,[id^=btnPauseLobbyTimer]){display:none!important}
/* v1.122: it has its own chat and gifts, so on a tablet or a PC the panels of the streamer do not show under them. */
html.arena-mobile-offline.arena-mobile-viewer body :is(#arenaDockLeft,#arenaDockRight,#arenaDockBottom,#arenaDockFloat,#arenaLeftResizer,#arenaRightResizer,#arenaTopStats){display:none!important}
@media (orientation:portrait){html.arena-mobile-viewer .arena-narrator{top:calc(max(8px,env(safe-area-inset-top)) + 232px)}}@media (orientation:landscape) and (max-height:559px){html.arena-mobile-viewer .arena-narrator{top:calc(max(8px,env(safe-area-inset-top)) + 124px)}}
html.arena-mobile-viewer:is(.arena-game-sheet-open,.arena-mobile-overlay-open) #arenaViewer{display:none}
html.arena-mobile-offline.arena-mobile-viewer #viewport9x16 #lobbyOverlay9{top:52px;bottom:auto}html.arena-mobile-offline.arena-mobile-console.arena-mobile-viewer #viewport16x9 #lobbyOverlay16{right:calc(182px + env(safe-area-inset-right));width:min(calc(100% - 300px - env(safe-area-inset-right)),640px)}@media (max-height:700px) and (orientation:portrait){#arenaViewerChat{max-height:58px}}
@media (orientation:landscape) and (max-height:559px){#arenaViewer{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);align-items:end;gap:4px 10px}#arenaViewerChat{grid-row:1/4;max-width:100%;max-height:84px}#arenaViewerGifts,#arenaViewerKeys{grid-column:2}#arenaViewerInfo{grid-column:2;justify-content:flex-end}#arenaViewerHint{grid-column:2;justify-self:end}#arenaViewerForm{grid-column:2}#arenaViewer :is(#arenaViewerText,#arenaViewerForm button){height:40px}#arenaViewer #arenaViewerGifts button{height:60px}#arenaViewer #arenaViewerKeys button{height:38px}#arenaViewerKeys b{font-size:15px}#arenaViewerKeys small{font-size:10.5px}}`;
function arenaViewerInstall(){
    arenaViewerLoad();
    const style=document.createElement('style');style.id='arenaViewerStyle';style.textContent=ARENA_VIEWER_CSS;document.head.append(style);
    const root=document.createElement('section');root.id='arenaViewer';root.hidden=true;root.setAttribute('aria-label','Modo espectador');root.setAttribute('data-no-translate','');
    root.innerHTML='<div id="arenaViewerChat" role="log"></div>'
        +'<div id="arenaViewerInfo"><button type="button" id="arenaViewerName"></button><span id="arenaViewerCoins"></span><span id="arenaViewerHype"></span></div><p id="arenaViewerHint"></p>'
        +'<div id="arenaViewerGifts" hidden>'+ARENA_VIEWER_GIFTS.map(([icon,name,price],i)=>'<button type="button" data-viewer-gift="'+i+'"><span>'+icon+'</span><b data-viewer-text="'+name+'"></b><small>'+price+' 🪙</small></button>').join('')+'</div>'
        +'<div id="arenaViewerKeys" hidden></div><form id="arenaViewerForm" autocomplete="off"><input id="arenaViewerText" type="text" enterkeyhint="send" autocapitalize="off"><button type="submit" id="arenaViewerSend">➤</button><button type="button" id="arenaViewerGift" aria-expanded="false">🎁</button><button type="button" id="arenaViewerShare">↗</button><button type="button" id="arenaViewerHeart">❤</button></form>';
    document.body.append(root);
    const exit=document.createElement('button');exit.type='button';exit.id='arenaViewerExit';exit.hidden=true;exit.textContent='✕';exit.setAttribute('aria-label','Salir al inicio');exit.onclick=arenaViewerLeave;document.getElementById('arenaMobileFloating').append(exit);
    const on=(id,run)=>{document.getElementById(id).onclick=run;};
    document.getElementById('arenaViewerForm').onsubmit=event=>{event.preventDefault();arenaViewerSend();};
    const text=document.getElementById('arenaViewerText');text.oninput=arenaViewerDraw;text.onclick=()=>{if(text.readOnly)arenaViewerShowKeys(!arenaViewer.keys);};
    text.onblur=()=>{if(!text.value.trim())arenaViewer.typed=false;};
    on('arenaViewerHeart',arenaViewerTap);on('arenaViewerShare',arenaViewerShare);on('arenaViewerGift',()=>arenaViewerShowGifts(document.getElementById('arenaViewerGifts').hidden));
    on('arenaViewerName',()=>{arenaViewer.naming=true;const input=document.getElementById('arenaViewerText');input.value=arenaViewer.name;arenaViewerDraw();input.focus();});
    root.querySelectorAll('[data-viewer-gift]').forEach(b=>b.onclick=()=>arenaViewerGift(Number(b.dataset.viewerGift)));
    // With friends in a room, starting a fight would start theirs: first the room is left.
    on('arenaGameWatch',()=>{if(typeof arenaRoom!=='undefined'&&arenaRoom)arenaRoomShow(true);else arenaGameOpenSetup(ARENA_MOBILE_MODES.DIRECTOR);});
    for(const type of ['resize','scroll'])window.visualViewport?.addEventListener(type,arenaViewerFitKeyboard);
    arenaLinkUp({chatLine:arenaViewerLine,news:arenaViewerNews,follow:arenaViewerFollow});arenaViewerLanguage();
}
function arenaViewerLanguage(){
    const t=arenaMobileText,name=(id,text)=>document.getElementById(id)?.setAttribute('aria-label',t(text));
    document.querySelectorAll('[data-viewer-text]').forEach(n=>{n.textContent=t(n.dataset.viewerText);});
    name('arenaViewerSend','Enviar');name('arenaViewerGift','Regalos');name('arenaViewerShare','Compartir');name('arenaViewerHeart','Tap tap');name('arenaViewerName','Cambiar nombre');name('arenaViewerText','Escribe un comentario…');
    arenaViewerDraw();
}
window.addEventListener('load',arenaViewerInstall,{once:true});
