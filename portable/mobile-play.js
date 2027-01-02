// v1.18 · The game around the fight in Jugar ahora: Camino del campeón (the fights are in portable/mobile-path.js), Entrenamiento,
// Dificultad, Mi progreso with medals, the full fighter picker and menus that work with a controller or arrows.
// Combat stays in engine/arena-game.js: this file only picks who fights, with which rules, and keeps the score.
const ARENA_PLAY_KEY='arenaLivePlayProgressV1';
const ARENA_PLAY_RESTORE_KEY='arenaLivePlayRestoreV1';
// Difficulty changes how much the bots hurt and push your fighter, and how many go after you at once.
const ARENA_PLAY_LEVELS=Object.freeze({
    easy:Object.freeze({label:'Fácil',damage:.65,push:.7,chase:1}),
    normal:Object.freeze({label:'Medio',damage:1,push:1,chase:1}),
    hard:Object.freeze({label:'Difícil',damage:1.45,push:1.4,chase:2}),
    own:Object.freeze({label:'Personalizada',damage:1.2,push:1.2,chase:2})
});
// Personalizada: the player sets the three values. [name, unit, lowest, highest, step].
const ARENA_PLAY_OWN=Object.freeze({damage:['Daño que te hacen','×',.25,2,.05],push:['Cuánto te empujan','×',0,2,.1],chase:['Bots detrás de ti','',1,4,1]});
function arenaPlayOwnValue(key,value){
    const [,,low,high,step]=ARENA_PLAY_OWN[key],n=typeof value==='number'||typeof value==='string'&&value!==''?Number(value):NaN;
    return Number.isFinite(n)?Number(Math.max(low,Math.min(high,Math.round(n/step)*step)).toFixed(2)):ARENA_PLAY_LEVELS.own[key];
}
function arenaPlayLevelValues(key=arenaPlayProgress.level){return key==='own'?arenaPlayProgress.own:ARENA_PLAY_LEVELS[key];}
// ARENA_PLAY_PATH, the fights of the path, comes from portable/mobile-path.js. top: the place that clears the fight. bonus: the second and third star.
const ARENA_PLAY_PATH_EDITION=2; // another list of fights starts its stars from zero; medals already won stay
const ARENA_PLAY_MEDALS=Object.freeze([
    ['first','Primera victoria','Gana una pelea.',s=>[s.wins,1]],
    ['ten','Diez coronas','Gana 10 peleas.',s=>[s.wins,10]],
    ['fifty','Leyenda viva','Gana 50 peleas.',s=>[s.wins,50]],
    ['ko25','Puño de piedra','Suma 25 K.O.',s=>[s.kos,25]],
    ['ko250','Tormenta de K.O.','Suma 250 K.O.',s=>[s.kos,250]],
    ['streak','Imparable','Gana 3 peleas seguidas.',s=>[s.best,3]],
    ['crowd','Rey de la arena','Gana con 12 luchadores.',s=>[s.crowd,1]],
    ['clean','Casi intocable','Gana un duelo con 80 % de vida o más.',s=>[s.clean,1]],
    ['hard','Sin miedo','Gana en Difícil.',s=>[s.hard,1]],
    ['all','Maestro de todo','Gana con todas las clases.',s=>[Object.keys(CLASS_COMMANDS).filter(k=>s.classes[k]?.wins>0).length,Object.keys(CLASS_COMMANDS).length]],
    ['trained','Bien entrenado','Completa el entrenamiento.',s=>[s.trained,1]],
    ['path','Campeón de la arena','Termina el Camino del campeón.',s=>[ARENA_PLAY_PATH.filter((_,i)=>s.path[i]>0).length,ARENA_PLAY_PATH.length]],
    ['stars','Camino perfecto','Consigue las 90 estrellas.',s=>[arenaPlayStars(s),ARENA_PLAY_PATH.length*3]]
]);
const arenaPlayCount=value=>Math.max(0,Math.min(1e9,Math.floor(Number(value)||0)));
function arenaPlayStars(progress){return ARENA_PLAY_PATH.reduce((sum,_,i)=>sum+(progress.path[i]||0),0);}
// Anything can be in storage: every field is read as what it should be, or starts from zero.
function arenaPlayNormalize(saved){
    const s=saved&&typeof saved==='object'?saved:{},out={level:Object.hasOwn(ARENA_PLAY_LEVELS,s.level)?s.level:'normal',own:{},path:[],classes:{},medals:[]};
    for(const key of Object.keys(ARENA_PLAY_OWN))out.own[key]=arenaPlayOwnValue(key,s.own?.[key]);
    for(const key of ['fights','wins','kos','damage','streak','best','crowd','clean','hard','trained'])out[key]=arenaPlayCount(s[key]);
    out.pathEdition=ARENA_PLAY_PATH_EDITION;const path=s.pathEdition===ARENA_PLAY_PATH_EDITION&&Array.isArray(s.path)?s.path:[];
    for(let i=0;i<ARENA_PLAY_PATH.length;i++)out.path.push(Math.min(3,arenaPlayCount(path[i])));
    if(s.classes&&typeof s.classes==='object')for(const key of Object.keys(CLASS_COMMANDS))if(s.classes[key])out.classes[key]={fights:arenaPlayCount(s.classes[key].fights),wins:arenaPlayCount(s.classes[key].wins)};
    if(Array.isArray(s.medals))out.medals=ARENA_PLAY_MEDALS.map(m=>m[0]).filter(id=>s.medals.includes(id));
    return out;
}
function arenaPlayRead(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch(_){return null;}}
let arenaPlayProgress=arenaPlayNormalize(arenaPlayRead(ARENA_PLAY_KEY));
function arenaPlaySave(){try{localStorage.setItem(ARENA_PLAY_KEY,JSON.stringify(arenaPlayProgress));}catch(_){/* Without storage the progress lasts until the game closes. */}}
// kind: quick (Nueva partida), path (Camino del campeón) or training.
let arenaPlaySession={kind:'quick',stage:-1,startTick:0,done:false};
let arenaPlayStarting=false,arenaPlayRestore=null;
const arenaPlayMe=()=>typeof fighters==='undefined'?null:fighters.find(f=>f.isStreamer);
const arenaPlayShared=()=>typeof arenaNetMatch!=='undefined'&&!!arenaNetMatch;
function arenaPlayFactor(){
    if(arenaPlayShared()||arenaLocalOn()||['training','comic'].includes(arenaPlaySession.kind))return ARENA_PLAY_LEVELS.normal;
    return arenaPlayLevelValues();
}
arenaLinkUp({
    // A path fight says by itself how much its rivals hurt, however many are left.
    damage:scale=>(arenaPathStage()?.damage??scale)*arenaPlayFactor().damage,
    push:(scale,target)=>target.isStreamer?scale*(arenaPathStage()?.push||1)*arenaPlayFactor().push:scale,
    chase:cap=>cap*(arenaPathStage()?.chase||1)*arenaPlayFactor().chase,
    // The chat is not on screen while you fight, so Don Ulo does not read it either.
    hostChatOff:()=>arenaGameMode()&&document.documentElement.dataset.mobileMode!=='director',
    shared:()=>arenaPlayShared()||arenaLocalOn()
});
// The rules of a path fight or the training are borrowed: the player's own come back afterwards, also when the
// game was closed in the middle of one.
function arenaPlayBorrowRules({lives=1,time=0,powers='full',bots=true,path=false}){
    arenaPortableRuleFor(ARENA_MOBILE_MODES.PLAYER);
    if(!arenaPlayRestore){
        arenaPlayRestore={rule:rejoinRuleMode,lives:MAX_OPPORTUNITIES,time:matchDurationSeconds,powers:arenaCombatRules.powerMode,count:arenaPortableProfile.count,bots:autoAttackEnabled,classRule:arenaCombatRules.classRule,maxPlayers:arenaCombatRules.maxPlayers,modeHeal:arenaCombatRules.modeHeal};
        try{localStorage.setItem(ARENA_PLAY_RESTORE_KEY,JSON.stringify(arenaPlayRestore));}catch(_){}
    }
    setRejoinRuleMode(time?'timed':'3_lives');
    if(time)setMatchDuration(time);else setPlayerLives(lives);
    setArenaCombatRule('powerMode',powers);
    // The path brings its own cast: a single class or a small limit would leave part of it out.
    // A change of stage gives you your whole life back, and only you.
    if(path){setArenaCombatRule('classRule','any');setArenaCombatRule('modeHeal','full');if(arenaCombatRules.maxPlayers<12)setArenaCombatRule('maxPlayers',12);}
    if(autoAttackEnabled!==bots)toggleAutoAttackLive();
}
function arenaPlayReturnRules(){
    const r=arenaPlayRestore;if(!r)return;
    arenaPlayRestore=null;try{localStorage.removeItem(ARENA_PLAY_RESTORE_KEY);}catch(_){}
    // Lives and time can only be written while their own rule is on, so both go back before the rule itself.
    setRejoinRuleMode('3_lives');setPlayerLives(r.lives);setRejoinRuleMode('timed');setMatchDuration(r.time);
    setRejoinRuleMode(['timed','free','3_lives'].includes(r.rule)?r.rule:'3_lives');
    setArenaCombatRule('powerMode',r.powers);
    if(r.classRule)setArenaCombatRule('classRule',r.classRule);if(r.maxPlayers)setArenaCombatRule('maxPlayers',r.maxPlayers);if(r.modeHeal)setArenaCombatRule('modeHeal',r.modeHeal);
    if(typeof r.bots==='boolean'&&autoAttackEnabled!==r.bots)toggleAutoAttackLive();
    if(ARENA_PORTABLE_COUNTS.includes(r.count)){arenaPortableProfile={...arenaPortableProfile,count:r.count};arenaPortableRemember();}
    // Nueva partida may already be open behind the title with the borrowed count and rules.
    if(arenaPortableSetupOpen){arenaPortableSyncSetupFields();arenaGameSyncRules(document.getElementById('arenaPortableRules'));}
}
function arenaPlayLaunch(session,count){
    // Leaving a shared fight comes first: its rematch would start another one with the same friends.
    if(arenaPlayShared())return false;
    arenaPlaySession={startTick:0,done:false,stage:-1,...session};arenaPlayStarting=true;clearArenaNarrator();
    arenaPlayShowPath(false);arenaPlayShowProgress(false);
    try{const p=arenaPortableProfile;return arenaPortableStart({count,classKey:p.classKey,mode:ARENA_MOBILE_MODES.PLAYER,touchMode:p.touchMode});}
    finally{arenaPlayStarting=false;}
}
function arenaPlayOpenStage(index){return index===0||arenaPlayProgress.path[index-1]>0;}
function arenaPlayStartStage(index){
    const stage=ARENA_PLAY_PATH[index];if(!stage||!arenaPlayOpenStage(index)||arenaPlayShared())return false;
    arenaPlayBorrowRules({time:stage.last||stage.time||0,lives:arenaPathLives(stage)||1,powers:stage.powers||'full',path:true});
    const cast=1+arenaPathList(stage.with).length+arenaPathList(stage.foes).length;
    // The nearest number of fighters the game knows; mobile-path.js puts the cast of the fight in their place.
    const ok=arenaPlayLaunch({kind:'path',stage:index},ARENA_PORTABLE_COUNTS.find(n=>n>=cast));if(!ok)return false;
    arenaPathStarted(stage);
    return true;
}
function arenaPlayGoal(stage){return stage.last?arenaMobileText('Resiste {n} segundos').replace('{n}',stage.last):stage.time&&!stage.free?arenaMobileText('Más K.O. que el otro bando'):stage.top>1?arenaMobileText('Queda entre los {n} primeros').replace('{n}',stage.top):arenaMobileText('Gana la pelea');}
function arenaPlayBonusText([kind,value]){
    return arenaMobileText({hp:'Termina con {n} % de vida o más',fast:'Gana en {n} segundos o menos',ko:'Consigue {n} K.O.',win:'Queda en primer lugar',ally:'Que {n} siga en pie'}[kind]).replace('{n}',kind==='ally'?arenaPathName(value):value);
}
// What one finished path fight earned: the place first, then each extra star on its own.
function arenaPlayJudge(stage,{place,kills,hp,seconds,standing=[]}){
    if(!(place>0&&place<=stage.top))return [false,false,false];
    return [true,...stage.bonus.map(([kind,value])=>kind==='hp'?hp>=value:kind==='fast'?seconds<=value:kind==='ko'?kills>=value:kind==='ally'?standing.includes(value):place===1)];
}
// By teams, everyone in the winning team wins, also whoever fell on the way.
function arenaPlayWon(result){
    const winner=result?.winner;if(!winner)return false;
    return winner.isStreamer||!!arenaSquadOf(winner)&&(result.standings||[]).some(f=>f.isStreamer&&f.side===winner.side);
}
function arenaPlayFacts(result){
    const standings=result?.standings||[],index=standings.findIndex(f=>f.isStreamer);if(index<0)return null;
    const me=standings[index],live=arenaPlayMe();
    return {place:result.draw?standings.length:index+1,total:standings.length,won:arenaPlayWon(result),kills:arenaPlayCount(me.kills),damage:arenaPlayCount(me.damageDealt),
        hp:live?Math.max(0,live.hp)/Math.max(1,live.maxHp)*100:0,seconds:Math.max(0,arenaSimulationTick-arenaPlaySession.startTick)/60,standing:standings.filter(f=>f.castId&&!f.eliminated).map(f=>f.castId),classKey:me.archetypeKey||arenaPortableProfile.classKey};
}
// Adds one finished fight to the record and returns the medals it earned.
function arenaPlayRecord(progress,facts,{level='normal',shared=false}={}){
    progress.fights++;progress.kos+=facts.kills;progress.damage+=facts.damage;
    const row=progress.classes[facts.classKey]??={fights:0,wins:0};row.fights++;
    if(facts.won){
        progress.wins++;row.wins++;progress.streak++;progress.best=Math.max(progress.best,progress.streak);
        if(facts.total>=12)progress.crowd++;
        if(facts.total===2&&facts.hp>=80)progress.clean++;
        if(level==='hard'&&!shared)progress.hard++;
    }else progress.streak=0;
    return arenaPlayNewMedals(progress);
}
function arenaPlayNewMedals(progress){
    const fresh=ARENA_PLAY_MEDALS.filter(([id,,,goal])=>{const [have,need]=goal(progress);return have>=need&&!progress.medals.includes(id);});
    progress.medals.push(...fresh.map(m=>m[0]));return fresh;
}
function arenaGameOnResult(result){
    if(!arenaGameMode()){arenaGameLastResult=result||null;return;}
    const session=arenaPlaySession;
    // The training never ends on a result: it goes on with both fighters fresh.
    if(session.kind==='training'){setTimeout(()=>{if(arenaPlaySession===session&&gameState==='VICTORY'&&arenaGameMode())arenaPlayStartTraining(true);},0);return;}
    if(session.kind==='comic')return;
    // A fight on a shared screen belongs to everybody: it does not count for the record of whoever owns the game.
    const facts=arenaLocalOn()?null:arenaPlayFacts(result),first=!session.done;let earned=null,fresh=[];
    if(facts&&first){
        session.done=true;
        if(session.kind==='path'){
            earned=arenaPlayJudge(ARENA_PLAY_PATH[session.stage],facts);
            arenaPlayProgress.path[session.stage]=Math.max(arenaPlayProgress.path[session.stage],earned.filter(Boolean).length);
        }
        fresh=arenaPlayRecord(arenaPlayProgress,facts,{level:arenaPlayProgress.level,shared:arenaPlayShared()});
        session.earned=earned;session.fresh=fresh;arenaPlaySave();
    }
    arenaGameLastResult=result||null;if(!arenaPortableSetupOpen)arenaGameShowResult(result);
    if(session.kind==='path')arenaPlayReturnRules();
}
const arenaPlayStarText=count=>'★'.repeat(count)+'☆'.repeat(3-count);
function arenaPlayDecorateResult(){
    const box=document.getElementById('arenaPlayResult'),next=document.getElementById('arenaPlayNext'),again=document.getElementById('arenaGameResultRematch');if(!box||!next||!again)return;
    const s=arenaPlaySession,t=arenaMobileText,path=s.kind==='path'&&!arenaPlayShared(),passed=path&&s.earned?.[0],stage=path?ARENA_PLAY_PATH[s.stage]:null;
    const goals=path&&s.earned?[arenaPlayGoal(stage),...stage.bonus.map(arenaPlayBonusText)]:[];
    box.innerHTML=(passed?arenaPathLastWord(s.stage):'')+(goals.length?'<ul class="arena-play-goals">'+goals.map((g,i)=>'<li data-ok="'+!!s.earned[i]+'"><b>'+(s.earned[i]?'★':'☆')+'</b>'+escapeHTML(g)+'</li>').join('')+'</ul>':'')
        +(s.fresh||[]).map(m=>'<p class="arena-play-fresh">🏅 '+escapeHTML(t('Medalla nueva:'))+' <b>'+escapeHTML(t(m[1]))+'</b></p>').join('')
        +(!path&&arenaPlayProgress.streak>1&&s.fresh?'<p class="arena-play-fresh">🔥 '+escapeHTML(t('Racha de victorias:'))+' <b>'+arenaPlayProgress.streak+'</b></p>':'');
    box.hidden=!box.innerHTML;
    if(path&&s.earned)document.getElementById('arenaGameResultTitle').textContent=t(passed?'¡SUPERADO!':'DERROTA');
    const last=path&&s.stage===ARENA_PLAY_PATH.length-1;
    next.hidden=!passed;next.textContent=t(last?'Ver el camino':'Siguiente pelea');
    again.classList.toggle('is-go',!passed);
    if(passed){if(last)document.getElementById('arenaGameResultLine').textContent=t('¡Eres el campeón de la arena!');next.focus({preventScroll:true});}
}
function arenaPlayRematch(){
    if(arenaPlaySession.kind==='path'&&!arenaPlayShared()){arenaPlayStartStage(arenaPlaySession.stage);return true;}
    if(arenaPlaySession.kind==='training'){arenaPlayStartTraining();return true;}
    if(arenaPlaySession.kind==='comic'){arenaPlayStartComic();return true;}
    return false;
}
// ----- Entrenamiento: one rival, energy that comes back and a list of moves that ticks itself off. -----
const ARENA_PLAY_LESSONS=Object.freeze([
    ['Moverte',(m,l)=>Math.abs(m.x-l.x)>70],
    ['Salto',m=>!m.onGround&&m.vy<0&&!(m.knockbackTimer>0)],
    ['Golpe',m=>m.attackAnimTimer>0],
    ['Golpe con dirección',m=>m.attackAnimTimer>0&&!['forward','back',undefined].includes(m.lastAttackAim)],
    ['Defensa',m=>!!m.guarding],
    ['Dash',m=>m.dodgeTimer>0&&!m.dodgeAir],
    ['Especial',m=>!!m.castingSkill],
    ['Remate cargado',(m,l)=>{if(m.chargeFrames>=ARENA_MOVES.chargeMin)l.charged=true;return !!l.charged&&!(m.chargeFrames>0);}],
    ['Cadena',m=>(m.chainCount||0)>=5]
]);
// v1.106 · PolKent: the training also teaches to aim by sliding a button, where there are buttons to slide.
const arenaPlayAimed=(id,l)=>window.ArenaMobileAimed?.id===id&&window.ArenaMobileAimed.at>=l.wait;
const ARENA_PLAY_AIM_LESSONS=Object.freeze([
    ['Golpe apuntado',(m,l)=>arenaPlayAimed('arenaMobileAttack',l)&&m.attackAnimTimer>0],
    ['Especial apuntado',(m,l)=>arenaPlayAimed('arenaMobilePower',l)&&!!m.castingSkill],
    ['Dash apuntado',(m,l)=>arenaPlayAimed('arenaMobileGuard',l)&&(m.dodgeTimer>0||m.dashTimer>0)]
]);
// v1.121 · PolKent: the gestures of Táctil are not shown over a fight, so the training teaches the ones a player would not guess.
const ARENA_PLAY_TOUCH_LESSONS=Object.freeze([
    ['Agacharse',m=>!!m.crouching],
    ['Esquiva',m=>m.dodgeTimer>0&&!!m.dodgeAir],
    ['Agarre',m=>m.grabWindup>0||m.grabHold>0]
]);
function arenaPlayLessons(){
    if(document.body.classList.contains('touch-device')&&!document.documentElement.classList.contains('arena-mobile-gamepad')&&arenaPortableProfile.touchMode==='touch')return [...ARENA_PLAY_LESSONS,...ARENA_PLAY_TOUCH_LESSONS];
    const slides=document.body.classList.contains('touch-device')&&!document.documentElement.classList.contains('arena-mobile-gamepad')&&arenaPortableProfile.touchMode==='joystick'&&arenaMobileAimMode!=='off';
    return slides?[...ARENA_PLAY_LESSONS,...ARENA_PLAY_AIM_LESSONS]:ARENA_PLAY_LESSONS;
}
let arenaPlayLesson={index:0,x:0,wait:0},arenaPlayTrainingTimer=null;
function arenaPlayStartTraining(keep=false){
    if(arenaPlayShared())return false;
    const fights=keep&&autoAttackEnabled;
    arenaPlayBorrowRules({lives:9,bots:fights});
    if(!arenaPlayLaunch({kind:'training'},2))return false;
    if(!keep)arenaPlayLesson={index:0,x:0,wait:0};
    const me=arenaPlayMe();arenaPlayLesson.x=me?me.x:0;arenaPlaySyncTraining();return true;
}
// Both ways to learn, the list of moves and the level of Gorr and Zumbo, give the same medal.
function arenaPlayTrained(){
    if(arenaPlayProgress.trained)return;
    arenaPlayProgress.trained=1;const fresh=arenaPlayNewMedals(arenaPlayProgress);arenaPlaySave();
    if(fresh.length)arenaPortableReport?.('🏅 '+arenaMobileText('Medalla nueva:')+' '+arenaMobileText(fresh[0][1]));
}
function arenaPlayTrainingTick(){
    if(arenaPlaySession.kind!=='training'||!arenaGameMode())return arenaPlaySyncTraining();
    if(gameState!=='COMBAT'||isGamePaused)return;
    const me=arenaPlayMe(),lessons=arenaPlayLessons(),lesson=lessons[arenaPlayLesson.index];
    for(const f of fighters){
        f.joinsUsed=1;f.permanentlyOut=false;
        if(f.eliminated)continue;
        if(f.hp<f.maxHp*.55)f.hp=f.maxHp;
        if(f===me&&!f.castingSkill&&f.energy<45)f.energy=45;
    }
    if(!me||me.eliminated||!lesson||arenaPlayLesson.wait>Date.now())return;
    if(lesson[1](me,arenaPlayLesson)){
        arenaPlayLesson={index:arenaPlayLesson.index+1,x:me.x,wait:Date.now()+700,skipped:arenaPlayLesson.skipped};
        playSound('hype');
        if(arenaPlayLesson.index>=lessons.length&&!arenaPlayLesson.skipped)arenaPlayTrained();
        arenaPlaySyncTraining();
    }
}
function arenaPlayLessonHint(name){
    const t=(text,sides)=>sides?arenaMobileSides(arenaMobileText(text)):arenaMobileText(text),pad=document.documentElement.classList.contains('arena-mobile-gamepad'),keys=!document.body.classList.contains('touch-device'),touch=arenaPortableProfile.touchMode==='touch';
    const dir=typeof window.arenaKeySchemeValue==='function'&&window.arenaKeySchemeValue()==='dir';
    if(name==='Moverte')return keys&&!pad?arenaGameKeys(name,'A y D'):t(pad?'Stick izquierdo o cruceta':touch?'Desliza a la izquierda de la pantalla':'Mueve el joystick',touch&&!pad);
    if(ARENA_PLAY_AIM_LESSONS.some(l=>l[0]===name))return t(ARENA_GAME_AIM_NOTES[arenaMobileAimMode]);
    const row=ARENA_GAME_HELP[0][1].find(m=>m[0]===name);if(!row)return '';
    if(pad){const button=ARENA_GAME_HELP_PAD.find(m=>m[0]===({Cadena:'Golpe','Remate cargado':'Golpe'}[name]||name));return button?arenaGamePadKeys(button):'';}
    return keys?arenaGameKeys(name,dir&&(row[5]||ARENA_GAME_HELP_DIR[name])||row[3]):t(touch?row[2]:row[1],touch);
}
function arenaPlaySyncTraining(){
    const hud=document.getElementById('arenaPlayTraining');if(!hud)return;
    const on=arenaPlaySession.kind==='training'&&arenaGameMode()&&arenaGameMatchStarted;
    hud.hidden=!on;
    if(on&&!arenaPlayTrainingTimer)arenaPlayTrainingTimer=setInterval(arenaPlayTrainingTick,60);
    if(!on){clearInterval(arenaPlayTrainingTimer);arenaPlayTrainingTimer=null;return;}
    const t=arenaMobileText,index=arenaPlayLesson.index,lessons=arenaPlayLessons(),lesson=lessons[index];
    document.getElementById('arenaPlayLesson').innerHTML=lesson?'<b>'+(index+1)+'/'+lessons.length+' '+escapeHTML(t(lesson[0]))+'</b><span>'+escapeHTML(arenaPlayLessonHint(lesson[0]))+'</span>'
        :'<b>'+escapeHTML(t('¡Todo aprendido!'))+'</b><span>'+escapeHTML(t('Sigue practicando o sal cuando quieras.'))+'</span>';
    document.getElementById('arenaPlayRival').textContent=t(autoAttackEnabled?'Rival: pelea':'Rival: quieto');
    const skip=document.getElementById('arenaPlaySkip');skip.hidden=!lesson;skip.textContent=t('Saltar paso');
}
// ----- Screens -----
function arenaPlaySheet(id,show,build,opener){
    const sheet=document.getElementById(id);if(!sheet||sheet.hidden===!show)return;
    if(show)build();sheet.hidden=!show;arenaGameApplyShell();requestAnimationFrame(arenaMobileSyncOverlayNavigation);
    if(show){sheet.querySelector('.arena-game-sheet').scrollTop=0;(sheet.querySelector('[data-focus]')||sheet.querySelector('.is-go'))?.focus({preventScroll:true});}
    else if(!document.getElementById('arenaGameTitle')?.hidden)document.getElementById(opener)?.focus({preventScroll:true});
}
function arenaPlayShowLearn(show){arenaPlaySheet('arenaGameLearn',show,()=>{},'arenaGameTrainBtn');}
function arenaPlayShowGate(show){arenaPlaySheet('arenaGameGate',show,()=>{},'arenaGamePathBtn');}
function arenaPlayShowPath(show){arenaPlaySheet('arenaGamePath',show,arenaPlayBuildPath,'arenaGamePathBtn');}
function arenaPlayShowProgress(show){arenaPlaySheet('arenaGameProgress',show,arenaPlayBuildProgress,'arenaGameProgressBtn');}
function arenaPlayNextStage(){const i=ARENA_PLAY_PATH.findIndex((_,n)=>!arenaPlayProgress.path[n]);return i<0?ARENA_PLAY_PATH.length-1:i;}
function arenaPlayBuildPath(){
    const t=arenaMobileText,next=arenaPlayNextStage(),list=document.getElementById('arenaPlayStages');
    document.getElementById('arenaPlayPathStars').textContent='★ '+arenaPlayStars(arenaPlayProgress)+' / '+ARENA_PLAY_PATH.length*3;
    document.getElementById('arenaPlayPathHint').hidden=ARENA_PLAY_PATH.every((_,i)=>i===0||arenaPlayProgress.path[i-1]>0);
    arenaPathStyle();
    // Before the first fight, the gate: it gives no stars and closes nothing.
    list.innerHTML='<button type="button" class="arena-play-stage" id="arenaPlayPrologue"><b>0</b><span><strong>'+escapeHTML(t('Prólogo: la puerta'))+'</strong><small>'+escapeHTML(t('Nadie entra sin examen.'))+'</small><span class="arena-path-faces">'+arenaPathFaceHTML({id:'gorr'},false)+arenaPathFaceHTML({id:'zumbo'},false)+'</span></span><i>'+(arenaPlayProgress.trained?'✓':'')+'</i></button>'
        +ARENA_PLAY_PATH.map((stage,i)=>arenaPathStageHTML(stage,i,{open:arenaPlayOpenStage(i),stars:arenaPlayProgress.path[i],next:i===next})).join('');
    list.querySelectorAll('[data-play-stage]').forEach(b=>b.onclick=()=>arenaPlayStartStage(Number(b.dataset.playStage)));
    document.getElementById('arenaPlayPrologue').onclick=arenaPlayStartComic;
    const go=document.getElementById('arenaPlayPathGo');go.textContent='▶ '+t('Pelea')+' '+(next+1);
    requestAnimationFrame(()=>list.querySelector('[data-focus]')?.scrollIntoView({block:'nearest'}));
}
function arenaPlayBuildProgress(){
    const t=arenaMobileText,p=arenaPlayProgress,number=n=>n.toLocaleString(currentLanguage);
    const rate=p.fights?Math.round(p.wins/p.fights*100)+' %':'—';
    document.getElementById('arenaPlayStats').innerHTML=[[number(p.fights),'PELEAS'],[number(p.wins),'VICTORIAS'],[rate,'GANADAS'],[number(p.kos),'K.O.'],[number(p.best),'MEJOR RACHA'],[arenaPlayStars(p)+'/'+ARENA_PLAY_PATH.length*3,'ESTRELLAS']]
        .map(([value,label])=>'<div><b>'+value+'</b><small>'+escapeHTML(t(label))+'</small></div>').join('');
    document.getElementById('arenaPlayClasses').innerHTML=Object.keys(CLASS_COMMANDS).map(key=>{const row=p.classes[key]||{fights:0,wins:0};
        return '<li><b>'+escapeHTML(localizedClassName(key))+'</b><span>'+number(row.wins)+' / '+number(row.fights)+'</span><i style="--w:'+(row.fights?Math.round(row.wins/row.fights*100):0)+'%"></i></li>';}).join('');
    document.getElementById('arenaPlayMedalCount').textContent=p.medals.length+' / '+ARENA_PLAY_MEDALS.length;
    document.getElementById('arenaPlayMedals').innerHTML=ARENA_PLAY_MEDALS.map(([id,name,about,goal])=>{const got=p.medals.includes(id),[have,need]=goal(p);
        return '<li data-got="'+got+'"><b>'+(got?'🏅':'🔒')+'</b><span><strong>'+escapeHTML(t(name))+'</strong><small>'+escapeHTML(t(about))+(got||need<2?'':' '+Math.min(have,need)+' / '+need)+'</small></span></li>';}).join('');
    arenaPlayAskErase(false);
}
function arenaPlayAskErase(ask){
    document.getElementById('arenaPlayErase').hidden=ask;document.getElementById('arenaPlayEraseAsk').hidden=!ask;
    // «Listo» stays stuck to the bottom of the sheet, so the question goes above it.
    if(ask){document.getElementById('arenaPlayEraseNo').focus({preventScroll:true});document.getElementById('arenaPlayEraseAsk').scrollIntoView({block:'center'});}
}
function arenaPlayErase(){
    arenaPlayProgress=arenaPlayNormalize({level:arenaPlayProgress.level,own:arenaPlayProgress.own});arenaPlaySave();arenaPlayBuildProgress();arenaPlaySyncTitle();
    document.getElementById('arenaPlayProgressClose').focus({preventScroll:true});
}
function arenaPlaySetLevel(level){
    if(!Object.hasOwn(ARENA_PLAY_LEVELS,level))return false;
    arenaPlayProgress.level=level;arenaPlaySave();arenaPlaySyncLevel();return true;
}
function arenaPlaySetOwn(key,value){
    if(!Object.hasOwn(ARENA_PLAY_OWN,key))return false;
    arenaPlayProgress.own[key]=arenaPlayOwnValue(key,value);arenaPlaySave();arenaPlaySyncLevel();return true;
}
// The three values are always in sight; only Personalizada lets you move them.
function arenaPlaySyncLevel(){
    document.querySelectorAll('[data-play-level]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.playLevel===arenaPlayProgress.level)));
    const values=arenaPlayLevelValues(),own=arenaPlayProgress.level==='own',language=typeof currentLanguage==='string'?currentLanguage:'es';
    document.querySelectorAll('[data-play-value]').forEach(row=>{
        const key=row.dataset.playValue,input=row.querySelector('input');
        row.querySelector('b').textContent=values[key].toLocaleString(language)+ARENA_PLAY_OWN[key][1];
        input.hidden=!own;if(document.activeElement!==input||Number(input.value)!==values[key])input.value=String(values[key]);
    });
}
function arenaPlaySyncTitle(){
    const badge=document.getElementById('arenaPlayPathBadge');if(badge)badge.textContent='★ '+arenaPlayStars(arenaPlayProgress)+'/'+ARENA_PLAY_PATH.length*3;
    const first=document.getElementById('arenaGameFirst');if(first)first.hidden=arenaPlayProgress.fights>0||arenaPlayProgress.trained>0;
}
// ----- Menus with a controller or the arrow keys -----
const ARENA_PLAY_MENU_ORDER=['arenaGameHelp','arenaGameOptions','arenaGameAdvancedSheet','arenaGameRoster','arenaGameLocal','arenaGameRoom','arenaGameLearn','arenaGameGate','arenaGamePath','arenaGameProgress','arenaGameResult','arenaGamePause','arenaGameTitle','arenaPortableSetup'];
function arenaPlayMenu(){return ARENA_PLAY_MENU_ORDER.map(id=>document.getElementById(id)).find(n=>n&&!n.hidden)||null;}
function arenaPlayMenuItems(menu){
    return [...menu.querySelectorAll('button,input,select,summary,a[href]')].filter(n=>{if(n.disabled||n.type==='hidden')return false;const r=(n.type==='radio'?n.closest('label')||n:n).getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(n).visibility!=='hidden';});
}
const arenaPlayMenuBox=n=>(n.type==='radio'?n.closest('label')||n:n).getBoundingClientRect();
function arenaPlayMenuMove(dx,dy){
    const menu=arenaPlayMenu();if(!menu)return false;
    const items=arenaPlayMenuItems(menu),now=items.includes(document.activeElement)?document.activeElement:null;
    if(!now){(menu.querySelector('.is-go')||items[0])?.focus();return true;}
    if(dx&&now.type==='range'){now.stepUp(dx);now.dispatchEvent(new Event('input',{bubbles:true}));return true;}
    if(dx&&now.nodeName==='SELECT'){const i=now.selectedIndex+dx;if(i>=0&&i<now.options.length){now.selectedIndex=i;now.dispatchEvent(new Event('change',{bubbles:true}));}return true;}
    // The nearest control that way: distance along the direction, and three times that for being off to a side.
    const a=arenaPlayMenuBox(now);let best=null,score=Infinity;
    for(const n of items){
        if(n===now)continue;const b=arenaPlayMenuBox(n);
        const along=dx?(dx>0?b.left-a.right:a.left-b.right):(dy>0?b.top-a.bottom:a.top-b.bottom);
        const across=dx?Math.max(0,b.top-a.bottom,a.top-b.bottom):Math.max(0,b.left-a.right,a.left-b.right);
        const middle=dx?Math.abs(b.top+b.bottom-a.top-a.bottom)/2:Math.abs(b.left+b.right-a.left-a.right)/2;
        // Left and right stay in the row; up and down also reach what is off to a side.
        if(along<-6||dx&&across>24)continue;
        const value=Math.max(0,along)+across*3+middle*.3;if(value<score){score=value;best=n;}
    }
    if(best){best.focus();best.scrollIntoView({block:'nearest'});}
    return true;
}
function arenaPlayMenuBack(){
    const menu=arenaPlayMenu();if(!menu||menu.id==='arenaGameTitle')return false;
    if(menu.id==='arenaGameResult'){document.getElementById('arenaGameResultExit')?.click();return true;}
    return !!arenaMobileCloseTopPanel();
}
let arenaPlayPadRepeat={key:'',at:0};
// Called by the controller loop while no fight is being controlled. Returns true when a menu took the input.
function arenaPlayPadMenu(nx,ny,pressed){
    if(!arenaGameMode()||!arenaPlayMenu()){arenaPlayPadRepeat.key='';return false;}
    const dx=Math.abs(nx)>.5&&Math.abs(nx)>=Math.abs(ny)?Math.sign(nx):0,dy=!dx&&Math.abs(ny)>.5?Math.sign(ny):0,key=dx||dy?dx+','+dy:'',now=performance.now();
    if(!key)arenaPlayPadRepeat.key='';
    else if(key!==arenaPlayPadRepeat.key||now>=arenaPlayPadRepeat.at){arenaPlayPadRepeat={key,at:now+(key===arenaPlayPadRepeat.key?120:380)};arenaPlayMenuMove(dx,dy);}
    if(pressed('accept')){const n=document.activeElement;if(n&&arenaPlayMenu().contains(n))n.click();else arenaPlayMenuMove(0,1);}
    else if(pressed('back'))arenaPlayMenuBack();
    return true;
}
document.addEventListener('keydown',event=>{
    const step={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[event.key];
    if(!step||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||!arenaGameMode()||!arenaPlayMenu())return;
    const n=document.activeElement;
    // Text fields, sliders and lists keep their own left and right.
    if(n?.nodeName==='INPUT'&&['text','password','search'].includes(n.type)&&step[0])return;
    if(step[0]&&(n?.type==='range'||n?.nodeName==='SELECT'))return;
    event.preventDefault();event.stopPropagation();arenaPlayMenuMove(...step);
},true);
// ----- Don Ulo in your own fights (v1.18): his switch in Opciones is not the one of the LIVE cabin. -----
const ARENA_PLAY_NARRATOR_KEY='arenaLivePlayNarratorV1';
let arenaPlayNarrator=(()=>{try{return localStorage.getItem(ARENA_PLAY_NARRATOR_KEY)!=='0';}catch(_){return true;}})();
// In the story he only narrates the tournament fights (host).
function arenaGameNarrates(){const session=arenaPlaySession;return arenaPlayNarrator&&(session.kind!=='path'||!!ARENA_PLAY_PATH[session.stage]?.host)&&arenaGameMatchStarted&&!['training','comic'].includes(arenaPlaySession.kind)&&document.getElementById('arenaGameTitle')?.hidden!==false;}
function arenaPlaySetNarrator(on){
    arenaPlayNarrator=!!on;try{localStorage.setItem(ARENA_PLAY_NARRATOR_KEY,on?'1':'0');}catch(_){}
    if(!on)clearArenaNarrator();
}
// A call or another app leaves the fight on the pause menu instead of throwing the player back into it.
document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&arenaGameMode()&&gameState==='COMBAT'&&arenaGameMatchStarted&&!isGamePaused&&!arenaPortableSetupOpen&&!arenaPlayShared()&&!arenaGameSheetsOpen())arenaGameShowPause(true);
});
const ARENA_PLAY_CSS=`#arenaGamePath,#arenaGameProgress,#arenaGameLearn,#arenaGameGate{--g-ink:#0d0b12;--g-gold:#e8b04a;--g-gold-lit:#ffd98a;--g-ember:#e2603a;--g-teal:#5fd8c4;position:fixed;inset:0;z-index:1720;display:flex;align-items:center;justify-content:center;padding:16px;background:#0b0a10c4;font-family:"Jersey 15",system-ui,sans-serif;color:#efe6d2}
#arenaGamePath[hidden],#arenaGameProgress[hidden],#arenaGameLearn[hidden],#arenaGameGate[hidden],.arena-game-sheet [hidden]{display:none!important}
#arenaGameTitle .arena-game-duo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}#arenaGameTitle .arena-game-duo .arena-game-btn{padding-inline:4px;font-size:min(20px,5.2vw)}#arenaGameTitle #arenaGameInvite{padding-inline:4px;font-size:min(20px,5.2vw);border-color:var(--g-teal);color:#efe6d2}:is(#arenaGameInvite,#arenaRoomShare) .aic{color:var(--g-teal)}.arena-room-share #arenaRoomShare{border-color:var(--g-teal)}#arenaGameTitle .arena-game-tiles{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}#arenaGameTitle .arena-game-btn.is-tile{letter-spacing:0}
#arenaGameTitle .arena-game-btn.is-tile{font-size:17px;padding:8px 1px 6px}
#arenaGameTitle .arena-play-main{position:relative;flex-wrap:wrap;background:#3a3350}#arenaPlayPathBadge{color:var(--g-gold-lit);font-size:20px;white-space:nowrap}
.arena-game-sheet>:is(.is-go:last-child,.arena-play-foot),#arenaRoomClose{position:sticky;bottom:0;z-index:3;box-shadow:0 4px 0 var(--g-ink),0 18px 0 4px #1d1a27}
.arena-play-foot{display:grid;grid-template-columns:auto 1fr;gap:8px;background:#1d1a27}.arena-play-foot .is-quiet{padding-inline:16px}#arenaPlayPathTitle{font-size:34px}
.arena-game-sheet .arena-game-btn .aic-run{display:inline-flex;align-items:center;justify-content:center;gap:.3em}
#arenaPortableSetup:not(.is-wide,.is-fitted) .arena-portable-actions{box-shadow:0 18px 0 #1d1a27}
.arena-play-sub{margin:-6px 0 0;text-align:center;font-size:24px;line-height:1;color:var(--g-gold)}
.arena-game-row.arena-play-level,#arenaPortableSetup .arena-portable-rules .arena-play-level{grid-template-columns:minmax(0,1fr);gap:4px}.arena-play-level .arena-game-seg button{flex:1 1 auto;min-width:0}@media (max-height:480px){#arenaPortableSetup.is-wide .arena-play-level>span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}#arenaPortableSetup.is-wide .arena-play-values:not(:has(input:not([hidden]))){display:none}}.arena-play-values{display:grid;margin-bottom:6px;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 10px}.arena-play-values label{display:grid;gap:3px;align-content:start;min-width:0;font:600 12px/1.25 Inter,system-ui,sans-serif;color:#cfc5ad}.arena-play-values b{order:-1;font:400 22px/1 "Jersey 15",system-ui,sans-serif;color:var(--g-gold-lit,#ffd98a)}.arena-play-values input{width:100%;min-width:0;min-height:28px;margin:0;accent-color:#e8b04a}.arena-play-values input[hidden]{display:none}
#arenaPlayStages{display:grid;gap:7px}
.arena-play-stage{display:grid;grid-template-columns:34px 1fr auto;gap:8px;align-items:center;min-height:52px;padding:6px 8px;border:2px solid var(--g-ink);background:#2f2b3d;color:#efe6d2;text-align:left;font:inherit;cursor:pointer;box-shadow:0 3px 0 var(--g-ink)}
.arena-play-stage>b{font-weight:400;font-size:30px;line-height:1;text-align:center;color:var(--g-gold)}.arena-play-stage strong{display:block;font-weight:400;font-size:22px;line-height:1}.arena-play-stage em{font-style:normal;color:var(--g-ember)}
.arena-play-stage small{display:block;margin-top:3px;font:12px/1.25 Inter,system-ui,sans-serif;color:#b3a991}.arena-play-stage i{font-style:normal;font-size:19px;letter-spacing:.04em;color:var(--g-gold-lit);white-space:nowrap}
.arena-play-stage[data-focus]{outline:2px solid var(--g-gold);background:#3d3850}.arena-play-stage:disabled{opacity:.55;cursor:default;box-shadow:none}
.arena-play-stage:focus-visible{outline:3px solid var(--g-gold-lit);outline-offset:1px}
.arena-play-goals,.arena-play-classes,.arena-play-medals{list-style:none;margin:0;padding:0;display:grid;gap:6px}
#arenaPlayResult{display:grid;gap:6px}.arena-play-goals li{display:flex;gap:8px;align-items:center;font-size:20px;line-height:1.05;color:#8f8798}.arena-play-goals li[data-ok=true]{color:#efe6d2}.arena-play-goals b{font-weight:400;font-size:26px;line-height:1;color:var(--g-gold-lit)}
.arena-play-fresh{margin:0;padding:6px 8px;text-align:center;font-size:20px;line-height:1.1;background:#16141e;border:2px solid var(--g-gold)}.arena-play-fresh b{font-weight:400;color:var(--g-gold-lit)}
.arena-play-heading{display:flex;justify-content:space-between;margin:4px 0 0;font:400 24px/1 "Jersey 15",system-ui,sans-serif;color:var(--g-teal)}.arena-play-heading span{color:var(--g-gold-lit)}
.arena-play-classes li{display:grid;grid-template-columns:1fr auto;gap:3px 8px;font-size:20px;line-height:1}.arena-play-classes b{font-weight:400}.arena-play-classes span{color:var(--g-gold-lit)}.arena-play-classes i{grid-column:1/-1;height:6px;background:linear-gradient(90deg,var(--g-gold) var(--w),#16141e var(--w))}
.arena-play-medals li{display:grid;grid-template-columns:28px 1fr;gap:8px;align-items:center;padding:6px 8px;background:#2a2637;border:2px solid var(--g-ink)}.arena-play-medals li[data-got=false]{opacity:.6}.arena-play-medals li>b{font-size:22px;color:var(--g-gold)}
.arena-play-medals strong{display:block;font-weight:400;font-size:21px;line-height:1}.arena-play-medals li[data-got=true] strong{color:var(--g-gold-lit)}.arena-play-medals small{font:12px/1.25 Inter,system-ui,sans-serif;color:#b3a991}
#arenaPlayEraseAsk{display:grid;grid-template-columns:1fr 1fr;gap:8px}#arenaPlayEraseAsk p{grid-column:1/-1;margin:0;text-align:center;font-size:20px;line-height:1.1}
#arenaPlayTraining{position:fixed;z-index:1200;left:50%;top:calc(max(8px,env(safe-area-inset-top)) + 236px);transform:translateX(-50%);display:grid;gap:5px;width:min(86vw,330px);padding:6px 8px;background:#16141ed9;border:2px solid #e8b04a;color:#efe6d2;font-family:"Jersey 15",system-ui,sans-serif;pointer-events:none}
#arenaPlayTraining[hidden],html.arena-game-sheet-open #arenaPlayTraining,html.arena-mobile-setup-open #arenaPlayTraining{display:none}#arenaPlayLesson b{display:block;font-weight:400;font-size:21px;line-height:1;color:#ffd98a}#arenaPlayLesson span{display:block;margin-top:2px;font:600 13px/1.2 Inter,system-ui,sans-serif}
#arenaPlayTraining div:last-child{display:flex;gap:6px}#arenaPlayTraining button{flex:1;min-height:34px;padding:2px 6px;border:2px solid #0d0b12;background:#2f2b3d;color:#efe6d2;font:400 17px/1 "Jersey 15",system-ui,sans-serif;cursor:pointer;pointer-events:auto;touch-action:manipulation}
html:is(.arena-mobile-game,.arena-mobile-viewer) .arena-narrator{left:max(8px,env(safe-area-inset-left))!important;right:auto!important;top:calc(max(8px,env(safe-area-inset-top)) + 170px);bottom:auto!important;width:auto!important;max-width:min(76%,340px);flex-direction:row-reverse!important;align-items:center!important;gap:6px!important}
html:is(.arena-mobile-game,.arena-mobile-viewer) .arena-narrator .arena-narrator-frame{width:46px!important;border-width:2px;outline-width:2px;animation:none!important}html:is(.arena-mobile-game,.arena-mobile-viewer) .arena-narrator .arena-narrator-frame b{display:none!important}
html:is(.arena-mobile-game,.arena-mobile-viewer) .arena-narrator .arena-narrator-line{display:-webkit-box!important;margin:0!important;max-width:none!important;padding:4px 8px!important;border-width:2px;outline-width:2px;font:700 12px/1.25 Inter,system-ui,sans-serif!important;text-transform:none!important;-webkit-line-clamp:2!important}
html.arena-mobile-game .arena-narrator[data-phase="VICTORY"]{visibility:hidden}
html.arena-mobile-gamepad :is(.arena-game-sheet,#arenaGameTitle,#arenaPortableSetup) :focus{outline:3px solid #ffd98a!important;outline-offset:2px}
@media (max-width:380px){#arenaGameTitle .arena-game-tiles{gap:5px}#arenaGameTitle .arena-game-btn.is-tile{font-size:14px}}
@media (min-height:560px) and (orientation:landscape) and (min-aspect-ratio:5/4){html:is(.arena-mobile-game,.arena-mobile-viewer) .arena-narrator{top:32vh!important;max-width:min(40%,460px)}html:is(.arena-mobile-game,.arena-mobile-viewer) .arena-narrator .arena-narrator-frame{width:68px!important}html:is(.arena-mobile-game,.arena-mobile-viewer) .arena-narrator .arena-narrator-line{font-size:16px!important}}
@media (orientation:landscape) and (min-aspect-ratio:5/4){html:is(.arena-mobile-game,.arena-mobile-viewer) .arena-narrator{top:calc(max(8px,env(safe-area-inset-top)) + 84px)}#arenaGamePath .arena-game-sheet,#arenaGameProgress .arena-game-sheet{width:min(94vw,760px)}#arenaPlayStages,.arena-play-medals{grid-template-columns:1fr 1fr}.arena-play-classes{grid-template-columns:1fr 1fr;gap:6px 16px}#arenaPlayStats{grid-template-columns:repeat(6,1fr)}#arenaPlayTraining{top:max(8px,env(safe-area-inset-top));width:min(40vw,330px)}}
@media (orientation:landscape) and (max-height:559px){:is(#arenaGamePath,#arenaGameProgress,#arenaGamePause,#arenaGameResult,#arenaGameHelp) .arena-game-sheet{gap:8px;padding:10px 12px;max-height:calc(100dvh - 16px)}:is(#arenaGamePath,#arenaGameProgress,#arenaGamePause,#arenaGameHelp) .arena-game-sheet h2{font-size:30px;margin:0}
:is(#arenaGamePause,#arenaGameResult) .arena-game-sheet{width:min(94vw,600px);grid-template-columns:1fr 1fr}:is(#arenaGamePause,#arenaGameResult) .arena-game-sheet>:is(h2,p,.arena-game-stats,#arenaPlayResult,.is-go,.is-quiet){grid-column:1/-1}#arenaGameResult .arena-game-sheet h2{margin:0}
#arenaGameTitle .arena-game-tiles{gap:5px}#arenaGameTitle .arena-game-btn.is-tile{font-size:clamp(12px,1.75vw,17px);padding-inline:0}#arenaGameTitle .arena-game-menu{width:min(47vw,380px)}#arenaGameResult .arena-game-sheet{width:min(94vw,680px);grid-template-columns:repeat(3,1fr)}#arenaGameResult .arena-game-sheet>.arena-game-btn.is-quiet{grid-column:auto}#arenaGameResult .arena-game-btn:not(.is-go){font-size:20px;padding-inline:2px}#arenaGameResult .arena-game-sheet h2{font-size:32px}#arenaPlayResult{grid-template-columns:1fr 1fr;align-items:center}.arena-play-goals{gap:2px}.arena-play-goals li{font-size:18px}.arena-play-goals b{font-size:20px}.arena-play-goals:only-child{grid-column:1/-1;grid-template-columns:repeat(3,auto)}.arena-play-goals{grid-row:1/4}#arenaPlayTraining{padding:4px 6px;gap:3px;top:calc(max(8px,env(safe-area-inset-top)) + 84px)}#arenaPlayLesson b{font-size:18px}#arenaPlayLesson span{font-size:12px}#arenaPlayTraining button{min-height:30px;font-size:15px}#arenaGameTitle .arena-game-btn.is-tile{min-height:58px;font-size:16px}}
/* v1.103 · On a short phone standing up the menu gives the fighters room between the title and Jugar ahora. */
@media (orientation:portrait) and (max-height:700px),(orientation:landscape) and (max-height:430px){#arenaGameTitle .arena-game-menu{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:dense}#arenaGameTitle .arena-game-menu>*{grid-column:1/-1}#arenaGameTitle .arena-game-menu>:is(#arenaGameWatch,#arenaGameInvite){grid-column:auto;padding-inline:2px;font-size:clamp(14px,2.2vmax,17px)}#arenaGameTitle #arenaGameFirst{font-size:min(18px,4.8vw)}}
@media (orientation:landscape) and (max-height:430px){#arenaGameTitle .arena-game-menu{gap:6px}#arenaGameTitle .arena-game-btn{min-height:38px;padding-block:3px}#arenaGameTitle .arena-play-main{font-size:18px}}
@media (orientation:portrait) and (max-height:700px){#arenaGameTitle .arena-game-logo{margin-top:1vh}#arenaGameTitle .arena-game-logo b{font-size:min(19vw,72px)}#arenaGameTitle .arena-game-logo i{font-size:min(5vw,20px);margin-top:6px}#arenaGameTitle .arena-game-menu{gap:6px;margin-bottom:20px}#arenaGameTitle .arena-game-btn{min-height:42px;padding-block:5px 4px}#arenaGameTitle .arena-game-btn.is-go{min-height:52px;font-size:30px}#arenaGameTitle .arena-game-btn.is-tile{min-height:56px}}`;
function arenaPlayInstall(){
    if(!document.getElementById('arenaGameTitle')||document.getElementById('arenaGamePath'))return;
    const style=document.createElement('style');style.id='arenaPlayStyle';style.textContent=ARENA_PLAY_CSS;document.head.appendChild(style);
    const make=(id,label,html)=>{const n=document.createElement('section');n.id=id;n.hidden=true;n.setAttribute('role','dialog');n.setAttribute('aria-modal','true');n.setAttribute('aria-labelledby',label);n.setAttribute('data-no-translate','');n.innerHTML='<div class="arena-game-sheet">'+html+'</div>';document.body.append(n);ARENA_GAME_SHEETS.push(id);return n;};
    const path=make('arenaGamePath','arenaPlayPathTitle','<h2 id="arenaPlayPathTitle">Camino del campeón</h2><p id="arenaPlayPathStars" class="arena-play-sub"></p><p id="arenaPlayPathHint" class="arena-play-sub">Gana cada pelea para abrir la siguiente.</p><div id="arenaPlayStages"></div><div class="arena-play-foot"><button type="button" id="arenaPlayPathClose" class="arena-game-btn is-quiet">Volver</button><button type="button" id="arenaPlayPathGo" class="arena-game-btn is-go"></button></div>');
    const progress=make('arenaGameProgress','arenaPlayProgressTitle','<h2 id="arenaPlayProgressTitle">Mi progreso</h2><div id="arenaPlayStats" class="arena-game-stats"></div><h3 class="arena-play-heading">Victorias por clase</h3><ul id="arenaPlayClasses" class="arena-play-classes"></ul><h3 class="arena-play-heading"><b style="font-weight:400">Medallas</b><span id="arenaPlayMedalCount"></span></h3><ul id="arenaPlayMedals" class="arena-play-medals"></ul>'
        +'<button type="button" id="arenaPlayErase" class="arena-game-btn is-quiet">Borrar progreso</button><div id="arenaPlayEraseAsk" hidden><p>¿Borrar tus peleas, medallas y estrellas? No se puede deshacer.</p><button type="button" id="arenaPlayEraseNo" class="arena-game-btn">No</button><button type="button" id="arenaPlayEraseYes" class="arena-game-btn is-quiet">Sí, borrar</button></div>'
        +'<button type="button" id="arenaPlayProgressClose" class="arena-game-btn is-go">Listo</button>');
    const learn=make('arenaGameLearn','arenaPlayLearnTitle','<h2 id="arenaPlayLearnTitle">Entrenar</h2><button type="button" id="arenaPlayLearnComic" class="arena-game-btn is-go">Prólogo: la puerta</button><button type="button" id="arenaPlayLearnMoves" class="arena-game-btn">Practicar movimientos</button><button type="button" id="arenaPlayLearnClose" class="arena-game-btn is-quiet">Volver</button>');
    // The gate of the tournament: where the prologue of Gorr and Zumbo ends and the Camino begins.
    const gate=make('arenaGameGate','arenaPlayGateTitle','<h2 id="arenaPlayGateTitle">La puerta está abierta</h2><p class="arena-play-sub">Kai te espera en la primera pelea.</p><button type="button" id="arenaPlayGateGo" class="arena-game-btn is-go">▶ Empezar el Camino</button><button type="button" id="arenaPlayGateClose" class="arena-game-btn is-quiet">Salir al inicio</button>');
    gate.addEventListener('keydown',event=>{if(event.key!=='Escape')return;event.preventDefault();event.stopPropagation();arenaPlayShowGate(false);});
    learn.addEventListener('keydown',event=>{if(event.key!=='Escape')return;event.preventDefault();event.stopPropagation();arenaPlayShowLearn(false);});
    for(const sheet of [path,progress])sheet.addEventListener('keydown',event=>{if(event.key!=='Escape')return;event.preventDefault();event.stopPropagation();if(sheet===path)arenaPlayShowPath(false);else arenaPlayShowProgress(false);});
    const on=(id,run)=>{const n=document.getElementById(id);if(n)n.onclick=run;return n;};
    on('arenaPlayPathClose',()=>arenaPlayShowPath(false));on('arenaPlayPathGo',()=>arenaPlayStartStage(arenaPlayNextStage()));
    on('arenaPlayProgressClose',()=>arenaPlayShowProgress(false));on('arenaPlayErase',()=>arenaPlayAskErase(true));on('arenaPlayEraseNo',()=>arenaPlayAskErase(false));on('arenaPlayEraseYes',arenaPlayErase);
    // Title: the path and the training under JUGAR AHORA, and the progress next to the other tiles.
    document.getElementById('arenaGamePlay').insertAdjacentHTML('afterend','<button type="button" id="arenaGameFirst" class="arena-game-btn" hidden>👋 ¿Primera vez? Empieza aquí</button><button type="button" id="arenaGameWatch" class="arena-game-btn">👁 Modo espectador</button><button type="button" id="arenaGamePathBtn" class="arena-game-btn arena-play-main"><span>🏆 Camino del campeón</span><span id="arenaPlayPathBadge"></span></button><div class="arena-game-duo"></div>');
    const duo=document.querySelector('#arenaGameTitle .arena-game-duo');
    duo.innerHTML='<button type="button" id="arenaGameTrainBtn" class="arena-game-btn">🎯 Entrenar</button>';duo.append(document.getElementById('arenaGameFriends'));
    duo.insertAdjacentHTML('afterend','<button type="button" id="arenaGameInvite" class="arena-game-btn">🔗 Invitar a un amigo</button>');document.getElementById('arenaGameInvite').onclick=arenaRoomInviteFriend;
    const friends=document.getElementById('arenaGameFriends');arenaRoomRenderTitle();
    document.getElementById('arenaGameFighters').insertAdjacentHTML('afterend','<button type="button" id="arenaGameProgressBtn" class="arena-game-btn is-tile">🏅 Progreso</button>');
    on('arenaGameFirst',()=>{arenaPlayStartComic();arenaMobileConsoleFullscreen();});on('arenaGamePathBtn',()=>arenaPlayShowPath(true));on('arenaGameTrainBtn',()=>arenaPlayShowLearn(true));on('arenaPlayLearnClose',()=>arenaPlayShowLearn(false));
    on('arenaPlayGateClose',()=>arenaPlayShowGate(false));on('arenaPlayGateGo',()=>{arenaPlayShowGate(false);arenaPlayStartStage(0);});
    for(const [id,start] of [['arenaPlayLearnComic',arenaPlayStartComic],['arenaPlayLearnMoves',arenaPlayStartTraining]])on(id,()=>{arenaPlayShowLearn(false);start();arenaMobileConsoleFullscreen();});on('arenaGameProgressBtn',()=>arenaPlayShowProgress(true));
    // Difficulty, where the other rules of a fight are.
    const level='<div class="arena-game-row arena-play-level"><span><i class="arena-help-name" data-arena-help="level">Dificultad</i></span><div class="arena-game-seg">'+Object.entries(ARENA_PLAY_LEVELS).map(([key,value])=>'<button type="button" data-play-level="'+key+'">'+value.label+'</button>').join('')+'</div></div>'
        +'<div class="arena-play-values">'+Object.entries(ARENA_PLAY_OWN).map(([key,[name,,low,high,step]])=>'<label data-play-value="'+key+'"><span>'+name+'</span><b></b><input type="range" min="'+low+'" max="'+high+'" step="'+step+'" hidden></label>').join('')+'</div>';
    document.getElementById('arenaPortableRules')?.insertAdjacentHTML('beforeend',level);
    document.querySelectorAll('[data-play-level]').forEach(b=>b.onclick=()=>arenaPlaySetLevel(b.dataset.playLevel));
    document.querySelectorAll('[data-play-value] input').forEach(input=>input.oninput=()=>arenaPlaySetOwn(input.closest('label').dataset.playValue,input.value));arenaPlaySyncLevel();
    // Result: stars, medals and the next fight.
    const again=document.getElementById('arenaGameResultRematch');
    again.insertAdjacentHTML('beforebegin','<div id="arenaPlayResult" hidden></div><button type="button" id="arenaPlayNext" class="arena-game-btn is-go" hidden></button>');
    on('arenaPlayNext',()=>{const next=arenaPlaySession.stage+1;arenaGameShowResult(null);if(next<ARENA_PLAY_PATH.length)arenaPlayStartStage(next);else{document.getElementById('arenaGameResultExit').click();arenaPlayShowPath(true);}});
    for(const id of ['arenaGameResultRematch','arenaGameRematch','arenaGameSpectating']){const n=document.getElementById(id),normal=n?.onclick;if(n)n.onclick=event=>{if(!arenaPlayRematch())normal?.call(n,event);};}
    // In the path and the training, Cambiar luchador goes to the fighters screen: there is no Nueva partida to fill in.
    for(const [id,exit] of [['arenaGameResultChange','arenaGameResultExit'],['arenaGameChange','arenaGameExit']]){const n=document.getElementById(id),normal=n?.onclick;
        if(n)n.onclick=event=>{const kind=arenaPlaySession.kind;if(kind==='quick'||arenaPlayShared())return normal?.call(n,event);document.getElementById(exit).click();if(kind==='path')arenaPlayShowPath(true);arenaGameShowRoster(true);};}
    document.getElementById('arenaGamePauseHelp').textContent='❔ Cómo pelear';
    // Training strip over the fight.
    const hud=document.createElement('section');hud.id='arenaPlayTraining';hud.hidden=true;hud.setAttribute('data-no-translate','');hud.setAttribute('aria-label','Entrenamiento');
    hud.innerHTML='<div id="arenaPlayLesson" role="status" aria-live="polite"></div><div><button type="button" id="arenaPlayRival"></button><button type="button" id="arenaPlaySkip"></button></div>';document.body.append(hud);
    on('arenaPlayRival',()=>{toggleAutoAttackLive();arenaPlaySyncTraining();});
    on('arenaPlaySkip',()=>{arenaPlayLesson={index:arenaPlayLesson.index+1,x:arenaPlayMe()?.x||0,wait:Date.now()+300,skipped:true};arenaPlaySyncTraining();});
    const pending=arenaPlayRead(ARENA_PLAY_RESTORE_KEY);if(pending&&typeof pending==='object'){arenaPlayRestore=pending;arenaPlayReturnRules();}
    arenaPlaySyncTitle();arenaPortableDockForView?.();arenaMobileLocalizeAll();
    if(!document.getElementById('arenaGameTitle').hidden)arenaGameDrawTitle();
}
// Labels of this file in eight languages (es, en, fr, de, zh, ja, pt, it), added to the phone's dictionary.
const ARENA_PLAY_TRANSLATIONS=Object.freeze([
    ["Camino del campeón","Champion's path","Voie du champion","Weg des Champions","冠军之路","王者への道","Caminho do campeão","Via del campione"],
    ["🏆 Camino del campeón","🏆 Champion's path","🏆 Voie du champion","🏆 Weg des Champions","🏆 冠军之路","🏆 王者への道","🏆 Caminho do campeão","🏆 Via del campione"],
    ["🎯 Entrenar","🎯 Training","🎯 S'entraîner","🎯 Training","🎯 训练","🎯 練習","🎯 Treinar","🎯 Allenati"],
    ["Entrenamiento","Training","Entraînement","Training","训练","トレーニング","Treino","Allenamento"],
    ["🏅 Progreso","🏅 Progress","🏅 Progrès","🏅 Erfolge","🏅 进度","🏅 記録","🏅 Progresso","🏅 Progressi"],
    ["Mi progreso","My progress","Mes progrès","Mein Fortschritt","我的进度","マイ記録","Meu progresso","I miei progressi"],
    ["Arrastra cada botón a su lugar","Drag each button to its place","Fais glisser chaque bouton à sa place","Zieh jede Taste an ihren Platz","把每个按钮拖到想要的位置","ボタンを好きな場所へ動かそう","Arraste cada botão para o lugar","Trascina ogni pulsante al suo posto"],
    ["Tamaño","Size","Taille","Größe","大小","サイズ","Tamanho","Dimensione"],
    ["Como venían","Original layout","Disposition d'origine","Wie am Anfang","恢复原样","元に戻す","Como vinham","Com'erano"],
    ["Importar","Import","Importer","Importieren","导入","読み込む","Importar","Importa"],
    ["Volumen","Volume","Volume","Lautstärke","音量","音量","Volume","Volume"],
    ["Narrador","Narrator","Narrateur","Erzähler","解说","実況","Narrador","Narratore"],
    ["Eco","Echo","Écho","Echo","回声","エコー","Eco","Eco"],
    ["Megáfono","Megaphone","Mégaphone","Megafon","喇叭","メガホン","Megafone","Megafono"],
    ["Voz","Voice","Voix","Stimme","声音","声","Voz","Voce"],
    ["Voz propia","Your voice","Ta voix","Eigene Stimme","自定义声音","自分の声","Voz própria","Voce propria"],
    ["Quitar","Remove","Retirer","Entfernen","移除","外す","Remover","Rimuovi"],
    ["Control","Control","Contrôle","Eingabe","方式","方式","Controle","Controllo"],
    ["Invertir los lados","Swap sides","Inverser les côtés","Seiten tauschen","左右互换","左右を入れ替え","Inverter os lados","Inverti i lati"],
    ["Vibrar","Vibrate","Vibrer","Vibrieren","震动","振動","Vibrar","Vibra"],
    ["Botones","Buttons","Boutons","Tasten","按钮","ボタン","Botões","Pulsanti"],
    ["Acomodar","Arrange","Placer","Anordnen","调整","配置","Organizar","Disponi"],
    ["Transparencia","Transparency","Transparence","Transparenz","透明度","透明度","Transparência","Trasparenza"],
    ["Apuntar","Aim","Viser","Zielen","瞄准","照準","Mirar","Mira"],
    ["Temblor","Shake","Secousse","Wackeln","抖动","画面の揺れ","Tremor","Tremolio"],
    ["Mostrar en la pelea","Show in the fight","Afficher en combat","Im Kampf zeigen","战斗中显示","バトル中の表示","Mostrar na luta","Mostra nel combattimento"],
    ["Medio","Medium","Moyen","Mittel","普通","ふつう","Médio","Medio"],
    ["Personalizada","Custom","Perso","Eigene","自定义","カスタム","Personalizada","Personalizzata"],
    ["Daño que te hacen","Damage you take","Dégâts subis","Schaden an dir","你受到的伤害","受けるダメージ","Dano que você leva","Danni che subisci"],
    ["Cuánto te empujan","Push you take","Recul subi","Stoß gegen dich","你受到的击退","受けるふっとび","Empurrão que você leva","Spinta che subisci"],
    ["Bots detrás de ti","Bots after you","Bots après toi","Bots hinter dir","追你的机器人","追ってくるボット","Bots atrás de você","Bot che ti inseguono"],
    ["Dificultad","Difficulty","Difficulté","Schwierigkeit","难度","難易度","Dificuldade","Difficoltà"],
    ["Fácil","Easy","Facile","Leicht","简单","かんたん","Fácil","Facile"],
    ["Normal","Normal","Normal","Normal","普通","ふつう","Normal","Normale"],
    ["Difícil","Hard","Difficile","Schwer","困难","むずかしい","Difícil","Difficile"],
    ["Gana la pelea","Win the fight","Gagne le combat","Gewinne den Kampf","赢得战斗","戦いに勝つ","Vença a luta","Vinci l'incontro"],
    ["Queda entre los {n} primeros","Finish in the top {n}","Finis dans les {n} premiers","Komm unter die ersten {n}","进入前 {n} 名","{n}位以内に入る","Fique entre os {n} primeiros","Arriva tra i primi {n}"],
    ["Resiste {n} segundos","Hold out for {n} seconds","Tiens {n} secondes","Halte {n} Sekunden durch","坚持 {n} 秒","{n}秒間耐える","Resista {n} segundos","Resisti {n} secondi"],
    ["Más K.O. que el otro bando","More K.O.s than the other side","Plus de K.O. que l’autre camp","Mehr K.O.s als die andere Seite","击倒数超过对方","相手より多くK.O.する","Mais K.O. que o outro lado","Più K.O. dell’altra squadra"],
    ["Que {n} siga en pie","Keep {n} standing","{n} doit rester debout","{n} muss stehen bleiben","让 {n} 坚持到最后","{n}を最後まで残す","Mantenha {n} de pé","{n} deve restare in piedi"],
    ["Capítulo","Chapter","Chapitre","Kapitel","章节","章","Capítulo","Capitolo"],
    ["DERROTA","DEFEAT","DÉFAITE","NIEDERLAGE","失败","敗北","DERROTA","SCONFITTA"],
    ["Queda en primer lugar","Finish first","Finis premier","Werde Erster","获得第一名","1位になる","Fique em primeiro lugar","Arriva primo"],
    ["Termina con {n} % de vida o más","Finish with {n}% health or more","Finis avec {n} % de vie ou plus","Beende mit mindestens {n} % Leben","剩余生命不低于 {n}%","体力{n}%以上で勝つ","Termine com {n}% de vida ou mais","Finisci con almeno il {n}% di vita"],
    ["Gana en {n} segundos o menos","Win in {n} seconds or less","Gagne en {n} secondes ou moins","Gewinne in höchstens {n} Sekunden","在 {n} 秒内获胜","{n}秒以内に勝つ","Vença em até {n} segundos","Vinci in {n} secondi o meno"],
    ["Consigue {n} K.O.","Get {n} K.O.","Obtiens {n} K.O.","Schaffe {n} K.O.","取得 {n} 次 K.O.","K.O.を{n}回取る","Consiga {n} K.O.","Ottieni {n} K.O."],
    ["Gana cada pelea para abrir la siguiente.","Win each fight to unlock the next.","Gagne chaque combat pour ouvrir le suivant.","Gewinne jeden Kampf, um den nächsten zu öffnen.","赢得每场战斗以解锁下一场。","勝つと次の戦いが開く。","Vença cada luta para abrir a próxima.","Vinci ogni incontro per sbloccare il successivo."],
    ["Pelea","Fight","Combat","Kampf","战斗","戦い","Luta","Incontro"],
    ["Volver","Back","Retour","Zurück","返回","戻る","Voltar","Indietro"],
    ["Victorias por clase","Wins by class","Victoires par classe","Siege nach Klasse","各职业胜场","クラス別の勝利","Vitórias por classe","Vittorie per classe"],
    ["Victorias","Wins","Victoires","Siege","胜场","勝利","Vitórias","Vittorie"],
    ["Medallas","Medals","Médailles","Medaillen","奖牌","メダル","Medalhas","Medaglie"],
    ["Borrar progreso","Erase progress","Effacer les progrès","Fortschritt löschen","清除进度","記録を消す","Apagar progresso","Cancella progressi"],
    ["¿Borrar tus peleas, medallas y estrellas? No se puede deshacer.","Erase your fights, medals and stars? This cannot be undone.","Effacer tes combats, médailles et étoiles ? C'est irréversible.","Kämpfe, Medaillen und Sterne löschen? Das lässt sich nicht rückgängig machen.","清除你的战斗、奖牌和星星？此操作无法撤销。","戦績・メダル・星を消しますか？元に戻せません。","Apagar suas lutas, medalhas e estrelas? Não dá para desfazer.","Cancellare incontri, medaglie e stelle? Non si può annullare."],
    ["No","No","Non","Nein","否","いいえ","Não","No"],
    ["Sí, borrar","Yes, erase","Oui, effacer","Ja, löschen","是，清除","はい、消す","Sim, apagar","Sì, cancella"],
    ["PELEAS","FIGHTS","COMBATS","KÄMPFE","战斗","試合","LUTAS","INCONTRI"],
    ["VICTORIAS","WINS","VICTOIRES","SIEGE","胜场","勝利","VITÓRIAS","VITTORIE"],
    ["GANADAS","WIN RATE","RÉUSSITE","QUOTE","胜率","勝率","VENCIDAS","VINTI"],
    ["MEJOR RACHA","BEST STREAK","MEILLEURE SÉRIE","BESTE SERIE","最长连胜","最高連勝","MELHOR SÉRIE","MIGLIOR SERIE"],
    ["ESTRELLAS","STARS","ÉTOILES","STERNE","星星","星","ESTRELAS","STELLE"],
    ["Primera victoria","First win","Première victoire","Erster Sieg","首次胜利","初勝利","Primeira vitória","Prima vittoria"],
    ["Gana una pelea.","Win a fight.","Gagne un combat.","Gewinne einen Kampf.","赢得一场战斗。","1回勝つ。","Vença uma luta.","Vinci un incontro."],
    ["Diez coronas","Ten crowns","Dix couronnes","Zehn Kronen","十顶王冠","十の王冠","Dez coroas","Dieci corone"],
    ["Gana 10 peleas.","Win 10 fights.","Gagne 10 combats.","Gewinne 10 Kämpfe.","赢得 10 场战斗。","10回勝つ。","Vença 10 lutas.","Vinci 10 incontri."],
    ["Leyenda viva","Living legend","Légende vivante","Lebende Legende","活着的传奇","生ける伝説","Lenda viva","Leggenda vivente"],
    ["Gana 50 peleas.","Win 50 fights.","Gagne 50 combats.","Gewinne 50 Kämpfe.","赢得 50 场战斗。","50回勝つ。","Vença 50 lutas.","Vinci 50 incontri."],
    ["Puño de piedra","Stone fist","Poing de pierre","Steinfaust","石拳","石の拳","Punho de pedra","Pugno di pietra"],
    ["Suma 25 K.O.","Reach 25 K.O.","Cumule 25 K.O.","Sammle 25 K.O.","累计 25 次 K.O.","K.O.を合計25回。","Some 25 K.O.","Raggiungi 25 K.O."],
    ["Tormenta de K.O.","K.O. storm","Tempête de K.O.","K.O.-Sturm","K.O. 风暴","K.O.の嵐","Tempestade de K.O.","Tempesta di K.O."],
    ["Suma 250 K.O.","Reach 250 K.O.","Cumule 250 K.O.","Sammle 250 K.O.","累计 250 次 K.O.","K.O.を合計250回。","Some 250 K.O.","Raggiungi 250 K.O."],
    ["Imparable","Unstoppable","Inarrêtable","Unaufhaltsam","势不可挡","止まらない","Imparável","Inarrestabile"],
    ["Gana 3 peleas seguidas.","Win 3 fights in a row.","Gagne 3 combats de suite.","Gewinne 3 Kämpfe in Folge.","连续赢得 3 场战斗。","3連勝する。","Vença 3 lutas seguidas.","Vinci 3 incontri di fila."],
    ["Rey de la arena","King of the arena","Roi de l'arène","König der Arena","竞技场之王","アリーナの王","Rei da arena","Re dell'arena"],
    ["Gana con 12 luchadores.","Win against 11 rivals.","Gagne à 12 combattants.","Gewinne mit 12 Kämpfern.","在 12 人战中获胜。","12人戦で勝つ。","Vença com 12 lutadores.","Vinci con 12 lottatori."],
    ["Casi intocable","Almost untouchable","Presque intouchable","Fast unberührbar","几乎无伤","ほぼ無傷","Quase intocável","Quasi intoccabile"],
    ["Gana un duelo con 80 % de vida o más.","Win a duel with 80% health or more.","Gagne un duel avec 80 % de vie ou plus.","Gewinne ein Duell mit mindestens 80 % Leben.","以 80% 以上生命赢得决斗。","デュエルに体力80%以上で勝つ。","Vença um duelo com 80% de vida ou mais.","Vinci un duello con almeno l'80% di vita."],
    ["Sin miedo","Fearless","Sans peur","Furchtlos","无所畏惧","恐れ知らず","Sem medo","Senza paura"],
    ["Gana en Difícil.","Win on Hard.","Gagne en Difficile.","Gewinne auf Schwer.","在困难难度获胜。","「むずかしい」で勝つ。","Vença no Difícil.","Vinci in Difficile."],
    ["Maestro de todo","Master of all","Maître de tout","Meister aller Klassen","全能大师","全てを極めし者","Mestre de tudo","Maestro di tutto"],
    ["Gana con todas las clases.","Win with every class.","Gagne avec toutes les classes.","Gewinne mit jeder Klasse.","用所有职业各赢一场。","全クラスで勝つ。","Vença com todas as classes.","Vinci con tutte le classi."],
    ["Bien entrenado","Well trained","Bien entraîné","Gut trainiert","训练有素","鍛錬の成果","Bem treinado","Ben allenato"],
    ["Golpe apuntado","Aimed hit","Coup visé","Gezielter Schlag","瞄准攻击","狙って攻撃","Golpe mirado","Colpo mirato"],
    ["Especial apuntado","Aimed special","Spécial visé","Gezielter Spezial","瞄准必杀","狙って必殺技","Especial mirado","Speciale mirato"],
    ["Dash apuntado","Aimed dash","Dash visé","Gezielter Dash","瞄准冲刺","狙ってダッシュ","Dash mirado","Dash mirato"],
    ["Completa el entrenamiento.","Complete the training.","Termine l'entraînement.","Schließe das Training ab.","完成训练。","トレーニングを終える。","Complete o treino.","Completa l'allenamento."],
    ["Campeón de la arena","Arena champion","Champion de l'arène","Champion der Arena","竞技场冠军","アリーナ王者","Campeão da arena","Campione dell'arena"],
    ["Termina el Camino del campeón.","Finish the Champion's path.","Termine la Voie du champion.","Beende den Weg des Champions.","完成冠军之路。","「王者への道」を終える。","Termine o Caminho do campeão.","Completa la Via del campione."],
    ["Camino perfecto","Perfect path","Voie parfaite","Perfekter Weg","完美之路","完璧な道","Caminho perfeito","Via perfetta"],
    ["Consigue las 90 estrellas.","Earn all 90 stars.","Obtiens les 90 étoiles.","Hol dir alle 90 Sterne.","获得全部 90 颗星。","星を90個集める。","Consiga as 90 estrelas.","Ottieni tutte le 90 stelle."],
    ["Medalla nueva:","New medal:","Nouvelle médaille :","Neue Medaille:","新奖牌：","新しいメダル：","Medalha nova:","Nuova medaglia:"],
    ["Racha de victorias:","Win streak:","Série de victoires :","Siegesserie:","连胜：","連勝：","Sequência de vitórias:","Serie di vittorie:"],
    ["¡SUPERADO!","CLEARED!","RÉUSSI !","GESCHAFFT!","通过！","クリア！","SUPERADO!","SUPERATO!"],
    ["Ver el camino","See the path","Voir la voie","Zum Weg","查看道路","道を見る","Ver o caminho","Vedi la via"],
    ["Siguiente pelea","Next fight","Combat suivant","Nächster Kampf","下一场","次の戦い","Próxima luta","Prossimo incontro"],
    ["¡Eres el campeón de la arena!","You are the arena champion!","Tu es le champion de l'arène !","Du bist der Champion der Arena!","你是竞技场冠军！","あなたがアリーナの王者だ！","Você é o campeão da arena!","Sei il campione dell'arena!"],
    ["Moverte","Move","Se déplacer","Bewegen","移动","移動","Mover-se","Muoversi"],
    ["A y D","A and D","A et D","A und D","A 和 D","AとD","A e D","A e D"],
    ["Mueve el joystick","Move the joystick","Bouge le joystick","Beweg den Joystick","移动摇杆","スティックを動かす","Mova o joystick","Muovi il joystick"],
    ["Desliza a la izquierda de la pantalla","Swipe on the left of the screen","Glisse à gauche de l'écran","Wische links auf dem Bildschirm","在屏幕左侧滑动","画面の左側をスワイプ","Deslize no lado esquerdo da tela","Scorri sul lato sinistro dello schermo"],
    ["¡Todo aprendido!","All learned!","Tout est appris !","Alles gelernt!","全部学会！","全部覚えた！","Tudo aprendido!","Tutto imparato!"],
    ["Sigue practicando o sal cuando quieras.","Keep practising or leave whenever you like.","Continue ou quitte quand tu veux.","Übe weiter oder geh, wann du willst.","继续练习，或随时退出。","続けても、いつでも終わってもOK。","Continue praticando ou saia quando quiser.","Continua ad allenarti o esci quando vuoi."],
    ["Rival: pelea","Rival: fights","Rival : combat","Gegner: kämpft","对手：战斗","相手：戦う","Rival: luta","Rivale: combatte"],
    ["Rival: quieto","Rival: still","Rival : immobile","Gegner: still","对手：静止","相手：動かない","Rival: parado","Rivale: fermo"],
    ["Saltar paso","Skip step","Passer l'étape","Schritt überspringen","跳过此步","スキップ","Pular etapa","Salta passo"],
    ["Luchador","Fighter","Combattant","Kämpfer","战士","ファイター","Lutador","Lottatore"],
    ["Traje","Outfit","Tenue","Outfit","服装","衣装","Traje","Costume"],
    ["Clásico","Classic","Classique","Klassisch","经典","クラシック","Clássico","Classico"]
]);
// An icon drawn over its emoji leaves the label alone in its own text, so labels with an icon are known both ways.
for(const row of ARENA_PLAY_TRANSLATIONS)for(const r of [row,/^\p{Extended_Pictographic}\uFE0F? /u.test(row[0])?row.map(text=>text.replace(/^\S+ /,'')):null])
    if(r&&!ARENA_MOBILE_DICTIONARY.has(r[0]))ARENA_MOBILE_DICTIONARY.set(r[0],r);
window.addEventListener('load',arenaPlayInstall,{once:true});
window.ArenaPlay=Object.freeze({startStage:arenaPlayStartStage,startTraining:arenaPlayStartTraining,setLevel:arenaPlaySetLevel,setOwn:arenaPlaySetOwn,
    getProgress(){return JSON.parse(JSON.stringify(arenaPlayProgress));},getSession(){return {kind:arenaPlaySession.kind,stage:arenaPlaySession.stage};}});
