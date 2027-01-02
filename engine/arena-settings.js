// Operator session controls. Existing storage keys and the OBS calibration stay intact.
const ARENA_RUNTIME_COPY=Object.freeze({
 es:['Rendimiento','Especiales','Mismas reglas para todos','Público libre','En pausa','Guardar y ejecutar después','Solo mostrar','Chispas y efectos','Alta','Equilibrada','Rendimiento','FPS máximos','Prioridad de Guerrero','Rival cercano · preferencia hasta 25 %','Siempre otros Guerreros','Volumen general','Reglas comunes: mínimo 33 de energía y 8 s de espera. El especial usa hasta 33 de energía.','La cola conserva 8 s, hasta 64 personas; ejecuta 4 acciones por segundo al reanudar.','Solo cambia el dibujo; las capturas siguen en Full HD.','Guardar configuración','Cargar configuración','Reiniciar sesión','Guardar diagnóstico','Configuración cargada','Archivo de configuración no válido','No incluye perfiles ni la partida en curso. Conserva la calibración OBS.'],
 en:['Performance','Specials','Same rules for everyone','Open audience','While paused','Queue for later','Show only','Sparks & effects','High','Balanced','Performance','Max FPS','Warrior priority','Nearby rival · preference up to 25%','Always other Warriors','Master volume','Shared rules: minimum 33 energy and 8 s cooldown. Specials use up to 33 energy.','The queue keeps 8 s, up to 64 people; drains 4 actions/s after resume.','Only drawing changes; captures stay Full HD.','Save configuration','Load configuration','Reset session','Save diagnostics','Configuration loaded','Invalid configuration file','Excludes profiles and the current match. Preserves OBS calibration.'],
 fr:['Performances','Pouvoirs','Mêmes règles pour tous','Public libre','En pause','Mettre en file','Afficher seulement','Étincelles et effets','Haute','Équilibrée','Performance','FPS max','Priorité du Guerrier','Proche · préférence jusqu’à 25 %','Toujours les Guerriers','Volume général','Règles communes : 33 énergie minimum, recharge 8 s. Le pouvoir utilise jusqu’à 33 énergie.','File : 8 s, 64 personnes maximum ; 4 actions/s après reprise.','Seul le rendu change ; captures en Full HD.','Enregistrer la configuration','Charger la configuration','Réinitialiser la session','Enregistrer le diagnostic','Configuration chargée','Fichier de configuration invalide','Sans profils ni partie en cours. Conserve le calibrage OBS.'],
 de:['Leistung','Spezialangriffe','Gleiche Regeln für alle','Offenes Publikum','In der Pause','Für später speichern','Nur anzeigen','Funken & Effekte','Hoch','Ausgewogen','Leistung','Max. FPS','Kriegerpriorität','Naher Gegner · bis 25 % weiter','Immer andere Krieger','Gesamtlautstärke','Gemeinsame Regeln: mindestens 33 Energie, 8 s Abklingzeit. Bis zu 33 Energie pro Spezialangriff.','Warteschlange: 8 s, höchstens 64 Personen; danach 4 Aktionen/s.','Nur die Grafik ändert sich; Aufnahmen bleiben Full HD.','Konfiguration speichern','Konfiguration laden','Sitzung zurücksetzen','Diagnose speichern','Konfiguration geladen','Ungültige Konfigurationsdatei','Ohne Profile und laufendes Spiel. OBS-Kalibrierung bleibt erhalten.'],
 zh:['性能','技能规则','所有人相同规则','观众自由参与','暂停时','稍后执行','仅显示','火花与特效','高','均衡','性能','最高 FPS','战士目标偏好','近处敌人 · 同类可远25%','始终优先战士','总音量','共同规则：至少33能量，冷却8秒。每次最多使用33能量。','队列保留8秒，最多64人；恢复后每秒执行4次操作。','只影响绘制；画面保持全高清。','保存配置','加载配置','重置会话','保存诊断','配置已加载','配置文件无效','不包含玩家档案或当前比赛，保留OBS校准。'],
 ja:['パフォーマンス','必殺技','全員同じルール','視聴者は自由参加','一時停止中','あとで実行','表示のみ','火花とエフェクト','高','バランス','軽量','最大 FPS','戦士の優先順位','近い相手 · 同種は25%遠くまで','常に他の戦士','全体の音量','共通ルール：最低33エネルギー、クールダウン8秒。最大33消費。','待機列は8秒、最大64人。再開後は毎秒4操作。','描画のみ変更。映像は Full HD のまま。','設定を保存','設定を読み込む','セッションをリセット','診断を保存','設定を読み込みました','無効な設定ファイル','プロフィールと試合は含みません。OBS調整を保持。'],
 pt:['Desempenho','Especiais','Mesmas regras para todos','Público livre','Em pausa','Guardar para depois','Só mostrar','Faíscas e efeitos','Alta','Equilibrada','Desempenho','FPS máximo','Prioridade do Guerreiro','Rival próximo · preferência até 25%','Sempre outros Guerreiros','Volume geral','Regras comuns: mínimo de 33 energia e recarga de 8 s. O especial usa até 33 energia.','Fila: 8 s, até 64 pessoas; 4 ações/s após retomar.','Só muda o desenho; capturas em Full HD.','Salvar configuração','Carregar configuração','Reiniciar sessão','Salvar diagnóstico','Configuração carregada','Arquivo de configuração inválido','Sem perfis nem partida atual. Preserva a calibração OBS.'],
 it:['Prestazioni','Speciali','Stesse regole per tutti','Pubblico libero','In pausa','Metti in coda','Solo mostra','Scintille ed effetti','Alta','Bilanciata','Prestazioni','FPS massimi','Priorità del Guerriero','Rivale vicino · preferenza fino al 25%','Sempre altri Guerrieri','Volume generale','Regole comuni: minimo 33 energia, attesa 8 s. Lo speciale usa fino a 33 energia.','Coda: 8 s, massimo 64 persone; 4 azioni/s alla ripresa.','Cambia solo il disegno; catture in Full HD.','Salva configurazione','Carica configurazione','Reimposta sessione','Salva diagnostica','Configurazione caricata','File di configurazione non valido','Esclude profili e partita attuale. Mantiene la calibrazione OBS.']
});
// The music and effects sliders have their own short label in each language.
const ARENA_SFX_VOLUME_COPY=Object.freeze({es:'Efectos',en:'Effects',fr:'Effets',de:'Effekte',zh:'音效',ja:'効果音',pt:'Efeitos',it:'Effetti'});
const ARENA_MUSIC_VOLUME_COPY=Object.freeze({es:'Música de fondo',en:'Background music',fr:'Musique de fond',de:'Hintergrundmusik',zh:'背景音乐',ja:'BGM',pt:'Música de fundo',it:'Musica di sottofondo'});
function installArenaRuntimeSettings(){
    const card=document.createElement('div');card.id='arenaRuntimeCard';card.dataset.noTranslate='';card.className='bg-slate-900/75 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3';
    const select=(key,label,values)=>`<label class="flex flex-col gap-1 text-xs"><span data-runtime-copy="${label}"></span><select id="arenaRuntime_${key}" data-runtime-option="${key}">${values.map(([value,index])=>`<option value="${value}"${typeof index==='number'?` data-runtime-copy="${index}"`:''}>${typeof index==='string'?index:''}</option>`).join('')}</select></label>`;
    card.innerHTML='<h3 class="font-bold text-xs" data-runtime-copy="0"></h3>'
      +'<label class="flex flex-col gap-1 text-xs"><span id="arenaSpecialSourceLabel">Origen de ataques especiales</span><select id="arenaRuntime_specialSource" data-runtime-option="specialSource"><option value="both">IA y comandos</option><option value="commands">Solo comandos y controles</option><option value="none">Desactivados</option></select></label>'
      +select('specialPolicy',1,[['fair',2],['audience',3]])+select('pausePolicy',4,[['queue',5],['show',6]])
      +'<p id="arenaSpecialPolicyHelp" class="text-[10px] text-slate-400" data-runtime-copy="16"></p><p class="text-[10px] text-slate-400" data-runtime-copy="17"></p>'
      +select('quality',7,[['high',8],['balanced',9],['performance',10]])+select('renderFps',11,[['30','30 FPS'],['60','60 FPS']])
      +'<p class="text-[10px] text-slate-400" data-runtime-copy="18"></p>'+renderArenaClassPreferenceControls()
      +'<label class="flex flex-col gap-1 text-xs"><span><span data-runtime-copy="15"></span>: <output id="arenaRuntimeVolumeValue"></output></span><input id="arenaRuntime_masterVolume" data-runtime-option="masterVolume" type="range" min="0" max="100" step="5"></label>'
      +'<label class="flex flex-col gap-1 text-xs"><span><span id="arenaSfxVolumeLabel"></span>: <output id="arenaRuntimeSfxValue"></output></span><input id="arenaRuntime_sfxVolume" data-runtime-option="sfxVolume" type="range" min="0" max="100" step="5"></label>'
      +'<label class="flex flex-col gap-1 text-xs"><span><span id="arenaMusicVolumeLabel"></span>: <output id="arenaRuntimeMusicValue"></output></span><input id="arenaRuntime_musicVolume" data-runtime-option="musicVolume" type="range" min="0" max="100" step="5"></label>'
      +'<div class="flex flex-wrap gap-2"><button type="button" id="arenaResetRuntime" data-runtime-copy="21"></button><button type="button" id="arenaExportDiagnostics" data-runtime-copy="22"></button></div>';
    for(const select of card.querySelectorAll('select')){select.className='min-w-0 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-200';select.style.colorScheme='dark';}
    for(const button of card.querySelectorAll('button'))button.className='rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-xs text-slate-200';
    for(const range of card.querySelectorAll('input[type=range]'))range.className='w-full accent-cyan-400';
    document.getElementById('settingsGeneralPanel').appendChild(card);
    for(const control of card.querySelectorAll('[data-runtime-option]'))control.addEventListener(control.type==='range'?'input':'change',()=>setArenaRuntimeOption(control.dataset.runtimeOption,control.value));
    card.querySelector('#arenaResetRuntime').onclick=()=>{for(const [key,value]of Object.entries(ARENA_RUNTIME_DEFAULTS))setArenaRuntimeOption(key,value);};
    card.querySelector('#arenaExportDiagnostics').onclick=()=>downloadArenaJSON(getArenaDiagnostics(),'arena-live-diagnostico');
    document.getElementById('arenaBalancePanel').insertBefore(document.getElementById('arenaClassPreferences'),document.getElementById('arenaBalanceEvidence'));
    refreshArenaRuntimeControls();
}
function refreshArenaRuntimeControls(){
    const words=ARENA_RUNTIME_COPY[currentLanguage]||ARENA_RUNTIME_COPY.es;
    const sources={es:['Quién lanza especiales','IA y comandos','Solo comandos y controles','Desactivados'],en:['Special attack origin','AI and commands','Commands and manual controls only','Disabled'],fr:['Origine des pouvoirs','IA et commandes','Commandes uniquement','Désactivés'],de:['Spezialattacken','KI und Befehle','Nur Befehle','Deaktiviert'],zh:['特殊攻击来源','AI和指令','仅指令','禁用'],ja:['必殺技の発動元','AIとコマンド','コマンドのみ','無効'],pt:['Origem dos especiais','IA e comandos','Apenas comandos','Desativados'],it:['Origine delle abilità','IA e comandi','Solo comandi','Disattivati']};
    const labels=sources[currentLanguage]||sources.es;
    const sourceLabel=document.getElementById('arenaSpecialSourceLabel');if(sourceLabel)sourceLabel.textContent=labels[0];
    const sourceSelect=document.getElementById('arenaRuntime_specialSource');
    if(sourceSelect)for(const [index,option]of [...sourceSelect.options].entries())option.textContent=labels[index+1];
    for(const node of document.querySelectorAll('[data-runtime-copy]'))writeArenaHudText(node,words[Number(node.dataset.runtimeCopy)]);
    const help={specialPolicy:arenaRuntime.specialPolicy==='fair'?words[16]:(ARENA_PARTICIPATION_HELP[currentLanguage]||ARENA_PARTICIPATION_HELP.es),pausePolicy:words[17],quality:words[18],renderFps:words[18],masterVolume:words[15]+' · 0–100 %',musicVolume:(ARENA_MUSIC_VOLUME_COPY[currentLanguage]||ARENA_MUSIC_VOLUME_COPY.es)+' · 0–100 %',sfxVolume:(ARENA_SFX_VOLUME_COPY[currentLanguage]||ARENA_SFX_VOLUME_COPY.es)+' · 0–100 %',specialSource:labels[0]};
    for(const [classKey,key]of Object.entries(ArenaCore.targetingKeys))help[key]=arenaClassPolicyText(classKey);
    for(const node of document.querySelectorAll('[data-runtime-option]')){node.value=String(arenaRuntime[node.dataset.runtimeOption]);const tip=help[node.dataset.runtimeOption];if(tip)node.title=tip;else node.removeAttribute('title');}
    writeArenaHudText(document.getElementById('arenaSpecialPolicyHelp'),help.specialPolicy);
    writeArenaHudText(document.getElementById('arenaRuntimeVolumeValue'),arenaRuntime.masterVolume+' %');
    writeArenaHudText(document.getElementById('arenaSfxVolumeLabel'),ARENA_SFX_VOLUME_COPY[currentLanguage]||ARENA_SFX_VOLUME_COPY.es);
    writeArenaHudText(document.getElementById('arenaRuntimeSfxValue'),arenaRuntime.sfxVolume+' %');
    writeArenaHudText(document.getElementById('arenaMusicVolumeLabel'),ARENA_MUSIC_VOLUME_COPY[currentLanguage]||ARENA_MUSIC_VOLUME_COPY.es);
    writeArenaHudText(document.getElementById('arenaRuntimeMusicValue'),arenaRuntime.musicVolume+' %');
    document.documentElement.style.setProperty('--arena-hud-opacity',String(arenaRuntime.hudOpacity/100));
    const opacity=document.getElementById('hudOpacityRange');if(opacity)opacity.value=String(arenaRuntime.hudOpacity);
    writeArenaHudText(document.getElementById('hudOpacityValue'),arenaRuntime.hudOpacity+' %');
    refreshArenaAudioVolume();
    refreshArenaClassPreferenceControls();
    refreshArenaTrainingControls();
}
function getArenaDiagnostics(){return {version:window.ArenaLive.version,...arenaDiagnostics.snapshot(),timing:'CPU: simulation and canvas command submission; not GPU execution time',gpu:'Managed by browser; hardware acceleration cannot be verified from Canvas 2D',captures:[[canvas16.width,canvas16.height],[canvas9.width,canvas9.height]],quality:arenaRuntime.quality,renderFps:arenaRuntime.renderFps,activeFighters:fighters.filter(f=>!f.eliminated).length,droppedTimeMs:arenaDroppedTimeMs,memory:performance.memory?{usedJSHeapSize:performance.memory.usedJSHeapSize,jsHeapSizeLimit:performance.memory.jsHeapSizeLimit}:null};}
function downloadArenaJSON(value,name){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=name+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
// Configuration is an integration contract even when manual file buttons are hidden.
// Keep schema 1 and existing storage keys so older layouts remain importable.
function exportArenaConfiguration(){
    saveArenaWorkspace();
    return JSON.parse(JSON.stringify({format:'arena-live-configuration',schema:1,version:window.ArenaLive.version,
        rules:arenaCombatRules,runtime:arenaRuntime,camera:{shake:arenaScreenShake},obs:arenaObsCalibration,
        language:currentLanguage,display:{focus:monitorFocus},
        round:{mode:rejoinRuleMode,lives:MAX_OPPORTUNITIES,duration:matchDurationSeconds,pace:gamePace,countdowns:countdownsEnabled},
        layouts:arenaWorkspace.layouts}));
}
function importArenaConfiguration(value){
    const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
    if(!object(value)||value.format!=='arena-live-configuration'||value.schema!==1||!object(value.rules)||!object(value.runtime))return false;
    for(const key of ['camera','obs','display','round','layouts'])if(value[key]!==undefined&&!object(value[key]))return false;
    if(value.layouts)for(const mode of ['preparation','stream'])if(value.layouts[mode]!==undefined&&!object(value.layouts[mode]))return false;
    const rules=normalizeArenaCombatRules(value.rules),runtime=ArenaCore.normalizeRuntime(value.runtime);
    const layouts=Object.fromEntries(['preparation','stream'].map(mode=>[mode,readArenaWorkspace(mode,value.layouts?.[mode]||arenaWorkspace.layouts[mode])]));
    for(const [key,v]of Object.entries(rules))setArenaCombatRule(key,v);
    for(const [key,v]of Object.entries(runtime))setArenaRuntimeOption(key,v);
    if(value.camera)setArenaScreenShake(value.camera.shake);
    if(value.obs)for(const key of Object.keys(ARENA_OBS_DEFAULTS))if(Object.hasOwn(value.obs,key))setArenaObsCalibration(key,value.obs[key]);
    if(value.language&&Object.hasOwn(LANGUAGE_LABELS,value.language))setLanguage(value.language);
    const round=value.round||{};
    if(['free','3_lives','timed'].includes(round.mode))setRejoinRuleMode(round.mode);
    if(Number.isFinite(round.lives)){if(rejoinRuleMode==='3_lives')setPlayerLives(round.lives);else MAX_OPPORTUNITIES=Math.max(1,Math.min(9,Math.round(round.lives)));}
    if(Number.isFinite(round.duration)){if(rejoinRuleMode==='timed')setMatchDuration(round.duration);else matchDurationSeconds=Math.max(30,Math.min(300,Math.round(round.duration)));}
    if([.5,.75,1,1.25].includes(round.pace))setGamePace(round.pace);
    if(typeof round.countdowns==='boolean')setCountdownsEnabled(round.countdowns);
    syncArenaMatchChoices();saveArenaMatchSettings();
    for(const mode of ['preparation','stream']){arenaWorkspace.layouts[mode]=layouts[mode];try{localStorage.setItem(ARENA_WORKSPACE_KEYS[mode],JSON.stringify(layouts[mode]));}catch(_){}}
    applyArenaWorkspaceLayout();
    if(['16:9','9:16','dual'].includes(value.display?.focus))setMonitorFocus(value.display.focus);
    refreshArenaRuntimeControls();return true;
}
const ARENA_CLASS_PREFERENCE_COPY=Object.freeze({
 es:['¿A quién ataca cada clase?','Más cercano','Mi clase cerca · +25 %','Otra clase cerca · +15 %','Siempre mi clase','Siempre otra clase','Ventaja cerca · +25 %','Otra clase cerca · +25 %','Volver a lo normal','El margen es distancia extra al rival más cercano.','Preferencias personalizadas: la muestra de victorias usa los valores originales.'],
 en:['Who each class attacks','Nearest rival','My class nearby · +25%','Other class nearby · +15%','Always my class','Always another class','Favorable rival nearby · +25%','Other class nearby · +25%','Back to default','Margin = extra distance to the nearest rival.','Custom preferences: measured wins use the original settings.'],
 fr:['Qui chaque classe attaque','Le plus proche','Ma classe proche · +25 %','Autre classe proche · +15 %','Toujours ma classe','Toujours une autre classe','Rival favorable proche · +25 %','Autre classe proche · +25 %','Retour par défaut','Marge = distance en plus vers le rival le plus proche.','Préférences personnalisées : les victoires mesurées utilisent les réglages initiaux.'],
 de:['Wen jede Klasse angreift','Nächster Gegner','Eigene Klasse nah · +25 %','Andere Klasse nah · +15 %','Immer eigene Klasse','Immer andere Klasse','Günstiger Gegner nah · +25 %','Andere Klasse nah · +25 %','Zurück zum Standard','Spielraum = Zusatzdistanz zum nächsten Gegner.','Eigene Prioritäten: gemessene Siege verwenden die ursprünglichen Einstellungen.'],
 zh:['各职业攻击谁','最近对手','附近同职业 · +25%','附近其他职业 · +15%','始终优先同职业','始终优先其他职业','附近克制目标 · +25%','附近其他职业 · +25%','恢复默认','余量 = 到最近对手的额外距离。','自定义偏好：实测胜率使用原始设置。'],
 ja:['各クラスの狙い','最も近い相手','近くの同クラス · +25%','近くの他クラス · +15%','常に同クラス','常に他クラス','近くの有利な相手 · +25%','近くの他クラス · +25%','初期に戻す','余裕 = 最寄りの敵への追加距離。','優先順位変更済み：実測勝率は初期設定の結果です。'],
 pt:['Quem cada classe ataca','Rival mais próximo','Minha classe perto · +25%','Outra classe perto · +15%','Sempre minha classe','Sempre outra classe','Rival favorável perto · +25%','Outra classe perto · +25%','Voltar ao padrão','Margem = distância extra ao rival mais perto.','Preferências alteradas: vitórias medidas usam os ajustes originais.'],
 it:['Chi attacca ogni classe','Rivale più vicino','Mia classe vicina · +25%','Altra classe vicina · +15%','Sempre la mia classe','Sempre un’altra classe','Rivale favorevole vicino · +25%','Altra classe vicina · +25%','Torna al predefinito','Margine = distanza extra dal rivale più vicino.','Preferenze personalizzate: le vittorie misurate usano i valori iniziali.']
});
function arenaClassPolicyLabel(classKey,mode){
 const w=ARENA_CLASS_PREFERENCE_COPY[currentLanguage]||ARENA_CLASS_PREFERENCE_COPY.es;
 const index=mode==='local'?(classKey==='kame'?2:3):mode==='always'?(classKey==='kame'?4:5):({nearest:1,same:2,other:7,prey:6}[mode]);
 return w[index]+(mode==='prey'?' · '+localizedClassName(ARENA_CLASS_RIVALRIES.beats[classKey]):'');
}
function arenaClassPolicyText(classKey){return arenaClassPolicyLabel(classKey,ArenaCore.targetingMode(classKey,arenaRuntime));}
function renderArenaClassPreferenceControls(){
 return '<fieldset id="arenaClassPreferences" class="flex flex-col gap-2"><legend id="arenaClassPreferencesTitle" class="font-bold text-xs"></legend>'
 +Object.entries(ArenaCore.targetingKeys).map(([classKey,key])=>`<label class="flex flex-col gap-1 text-xs"><span data-class-preference-label="${classKey}"></span><select id="arenaRuntime_${key}" data-runtime-option="${key}" data-class-preference="${classKey}" aria-describedby="arenaClassPreferencesHelp">${ArenaCore.targetingOptions[classKey].map(mode=>`<option value="${mode}"></option>`).join('')}</select></label>`).join('')
 +'<small id="arenaClassPreferencesHelp"></small><button type="button" id="arenaResetClassPreferences" onclick="resetArenaClassPreferences()"></button></fieldset>';
}
function refreshArenaClassPreferenceControls(){
 const w=ARENA_CLASS_PREFERENCE_COPY[currentLanguage]||ARENA_CLASS_PREFERENCE_COPY.es;
 writeArenaHudText(document.getElementById('arenaClassPreferencesTitle'),w[0]);writeArenaHudText(document.getElementById('arenaClassPreferencesHelp'),w[9]);writeArenaHudText(document.getElementById('arenaResetClassPreferences'),w[8]);
 for(const node of document.querySelectorAll('[data-class-preference-label]'))writeArenaHudText(node,localizedClassName(node.dataset.classPreferenceLabel));
 for(const node of document.querySelectorAll('[data-class-preference]'))for(const option of node.options)writeArenaHudText(option,arenaClassPolicyLabel(node.dataset.classPreference,option.value));
}
function resetArenaClassPreferences(){for(const key of Object.values(ArenaCore.targetingKeys))setArenaRuntimeOption(key,ARENA_RUNTIME_DEFAULTS[key]);}

const ARENA_TRAINING_COPY=Object.freeze({
 es:['Poderes','Jugador','Al azar (puede usar el poder)','Clase','Cambiar clase para probar','El elegido lanza el poder.','Energía llena al instante. En la sala, empieza la pelea.','Comando','Enviar','Última prueba','No hay jugadores activos','Partida pausada: reanuda para probar','Ronda terminada: usa Revancha','El jugador está cayendo: elige otro','Poderes desactivados por las reglas','Clase bloqueada por las reglas','No hay un compatible: activa Adaptar clase','Elige su poder o activa Adaptar clase','¡Listo!','Su clase','Clase de prueba','El jugador ya no está en la ronda','Abrir poderes y comandos','Aún sin probar','Comando enviado','Todas las clases pueden dañarse entre sí y disputar la final.'],
 en:['Powers','Player','Random (power-ready)','Class','Switch class to test','The chosen one fires the power.','Full energy at once. In the lobby it starts the fight.','Command','Send','Last test','No active players','Paused: resume to test','Round finished: use Rematch','Player is falling: choose another','Powers disabled by rules','Class blocked by rules','No compatible player: enable Adapt class','Choose their power or enable Adapt class','Ready!','Their class','Test class','Player is no longer in this round','Open powers and commands','Not tested yet','Command sent','All classes can damage each other and contest the final.'],
 fr:['Pouvoirs','Joueur','Au hasard (pouvoir prêt)','Classe','Changer de classe','L\'élu lance le pouvoir.','Énergie pleine. Au lobby, lance le combat.','Commande','Envoyer','Dernier test','Aucun joueur actif','En pause : reprenez pour tester','Manche terminée : utilisez Revanche','Le joueur tombe : choisissez un autre','Pouvoirs désactivés par les règles','Classe bloquée par les règles','Aucun compatible : activez Adapter la classe','Choisissez son pouvoir ou adaptez sa classe','Prêt !','Sa classe','Classe de test','Ce joueur ne participe plus à la manche','Ouvrir pouvoirs et commandes','Pas encore testé','Commande envoyée','Toutes les classes peuvent se blesser et disputer la finale.'],
 de:['Kräfte','Spieler','Zufällig (Kraft bereit)','Klasse','Klasse wechseln','Der Gewählte setzt die Kraft ein.','Volle Energie. In der Lobby startet der Kampf.','Befehl','Senden','Letzter Test','Keine aktiven Spieler','Pausiert: zum Testen fortsetzen','Runde beendet: Revanche wählen','Spieler fällt: anderen wählen','Kräfte durch Regeln deaktiviert','Klasse durch Regeln gesperrt','Kein passender Spieler: Klasse anpassen aktivieren','Passende Kraft wählen oder Klasse anpassen','Bereit!','Eigene Klasse','Testklasse','Spieler ist nicht mehr in dieser Runde','Kräfte und Befehle öffnen','Noch nicht getestet','Befehl gesendet','Alle Klassen können einander verletzen und das Finale bestreiten.'],
 zh:['技能','玩家','随机（可用技能）','职业','切换职业测试','被选中者释放技能。','能量立即充满。在大厅会开战。','指令','发送','上次测试','没有活跃玩家','已暂停：继续后测试','本轮结束：请重赛','玩家正在坠落：请选择其他人','规则已禁用技能','规则禁止该职业','没有兼容玩家：启用调整职业','选择其技能或启用调整职业','就绪！','原职业','测试职业','玩家已不在本轮中','打开技能和指令','尚未测试','指令已发送','所有职业都能互相伤害并争夺最终胜利。'],
 ja:['必殺技','プレイヤー','ランダム（必殺技可）','クラス','クラスを変えて試す','選ばれた人が必殺技を出す。','即エネルギー満タン。ロビーなら開戦。','コマンド','送信','直前のテスト','参加中のプレイヤーなし','一時停止中：再開してテスト','ラウンド終了：再戦を選択','落下中：別のプレイヤーを選択','ルールで能力が無効','ルールでクラスが禁止','適合者なし：クラス変更を有効に','本人の能力かクラス変更を選択','準備OK！','自分のクラス','テスト用クラス','このプレイヤーはラウンドにいません','能力とコマンドを開く','まだ未テスト','コマンド送信済み','全クラスが互いにダメージを与え決勝を戦えます。'],
 pt:['Poderes','Jogador','Aleatório (com poder)','Classe','Trocar classe','O escolhido lança o poder.','Energia cheia. Na sala, começa a luta.','Comando','Enviar','Último teste','Sem jogadores ativos','Em pausa: retome para testar','Rodada encerrada: use Revanche','Jogador caindo: escolha outro','Poderes desativados pelas regras','Classe bloqueada pelas regras','Sem compatível: ative Adaptar classe','Escolha o poder dele ou adapte a classe','Pronto!','Classe dele','Classe de teste','O jogador não está mais nesta rodada','Abrir poderes e comandos','Ainda sem teste','Comando enviado','Todas as classes podem se ferir e disputar a final.'],
 it:['Poteri','Giocatore','Casuale (potere pronto)','Classe','Cambia classe','Il prescelto lancia il potere.','Energia piena. In sala avvia lo scontro.','Comando','Invia','Ultimo test','Nessun giocatore attivo','In pausa: riprendi per il test','Round concluso: usa Rivincita','Giocatore in caduta: scegline un altro','Poteri disattivati dalle regole','Classe bloccata dalle regole','Nessun compatibile: attiva Adatta classe','Scegli il suo potere o adatta la classe','Pronto!','Sua classe','Classe di test','Il giocatore non è più in questo round','Apri poteri e comandi','Non ancora provato','Comando inviato','Tutte le classi possono ferirsi e disputare la finale.']
});
function arenaTrainingText(index){return(ARENA_TRAINING_COPY[currentLanguage]||ARENA_TRAINING_COPY.es)[index];}
function installArenaTrainingControls(){
 const body=document.querySelector('#arenaPanelPowers .arena-panel-body');body.dataset.noTranslate='';body.dataset.operatorKeepOpen='';
 const card=document.getElementById('arenaTrainingTargetCard');
 card.insertAdjacentHTML('beforeend','<div class="arena-training-identity"><strong id="arenaPowerTargetName"></strong><span id="arenaPowerTargetClass"></span></div><div id="arenaPowerTargetState"></div><label id="arenaTestClassChoice"><span data-training-copy="3"></span><select id="arenaTestClassSelect"><option value=""></option>'+CLASS_KEY_ORDER.map(key=>`<option value="${key}"></option>`).join('')+'</select></label><label class="arena-test-adapt"><input type="checkbox" id="arenaTestAdaptClass"><span data-training-copy="4"></span></label><small data-training-copy="5"></small><output id="arenaPowerTargetStatus" role="status"></output>');
 const form=document.createElement('form');form.id='arenaTargetCommandForm';
 form.innerHTML='<small data-training-copy="6"></small><label for="arenaTargetCommandInput" data-training-copy="7"></label><div class="arena-target-command-row"><input id="arenaTargetCommandInput" maxlength="160" autocomplete="off" placeholder="P, G, S, !jugar…"><button type="submit" data-training-copy="8"></button></div><output id="arenaLastTestAction" role="status" aria-live="polite"></output>';
 body.appendChild(form);form.addEventListener('submit',event=>{event.preventDefault();sendArenaTargetTestCommand();});
 document.getElementById('arenaTestAdaptClass').addEventListener('change',event=>{setArenaRuntimeOption('testAdaptClass',event.target.checked);refreshArenaTargetPanel();});
 document.getElementById('arenaTestClassSelect').addEventListener('change',event=>setArenaTestTargetClass(event.target.value));
 document.querySelector('#arenaPanelPowers .arena-panel-title').removeAttribute('data-workspace-copy');document.querySelector('#arenaPanelPowers .arena-panel-title').dataset.trainingCopy='0';
 updateTargetSelectDropdown();
}
function refreshArenaTrainingControls(){
 for(const node of document.querySelectorAll('[data-training-copy]'))writeArenaHudText(node,(node.dataset.emoji?node.dataset.emoji+' ':'')+arenaTrainingText(Number(node.dataset.trainingCopy)));
 const select=document.getElementById('arenaTestClassSelect');if(!select)return;
 const target=peekArenaTestTarget(),fixed=document.getElementById('targetFighterSelect').value!=='random';
 document.getElementById('arenaTestClassChoice').hidden=!fixed;
 document.getElementById('arenaTestAdaptClass').checked=arenaRuntime.testAdaptClass;
 for(const option of select.options)writeArenaHudText(option,option.value?localizedClassName(option.value):arenaTrainingText(19));
 select.value=fixed&&target?target.archetypeKey:'';select.disabled=!fixed||!target||target.eliminated||isGamePaused||koSequenceActive||gameState==='VICTORY'||arenaCombatRules.classRule!=='any';
 select.title=arenaCombatRules.classRule!=='any'?arenaTrainingText(15):arenaTrainingText(3);
 let available=0;const alivePool=fixed?null:fighters.filter(f=>!f.eliminated&&!(f.fallDrop>0));
 for(const button of document.querySelectorAll('.arena-skill-buttons button')){
  const cmd=button.querySelector('[data-command-label]').dataset.commandLabel,state=getArenaTestPowerState(cmd,alivePool);
  button.disabled=!state.allowed;const title=localizedClassName(SKILL_REQUIRED_CLASS[cmd])+' · '+localizedChatCommand(cmd)+' · '+arenaTrainingText(state.reason);
  if(button.title!==title)button.title=title;
  const label=arenaPowerName(cmd)+' · '+title;if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);if(state.allowed)available++;
 }
 const warning=available?arenaTrainingText(18):arenaTrainingText(getArenaTestPowerState('!kame').reason);
 writeArenaHudText(document.getElementById('arenaPowerTargetStatus'),warning);
 const last=arenaLastTestAction?.round===arenaRoundRevision?arenaLastTestAction:null;
 writeArenaHudText(document.getElementById('arenaLastTestAction'),last?`${arenaTrainingText(9)}: ${last.name} · ${localizedClassName(last.classKey)} · ${localizeVisibleCommands(last.command,currentLanguage)}`:arenaTrainingText(23));
}
const ARENA_EVIDENCE_COPY=Object.freeze({
 es:['Resultados medidos','Muestra','Duelo','Inicio','Victorias','IC 95 %','IA sin apoyos ni reingresos; rondas completas con cambios de modo. Arena usa siete rotaciones por semilla. Los intervalos reflejan incertidumbre; no garantizan igualdad.','partidas','Ver metodología y datos','Si cambias reglas, cambian los resultados.'],
 en:['Measured results','Sample','Duel','Starting players','Wins','95% CI','AI without boosts or re-entry; full matches with mode transitions. Arena groups use seven rotations per seed. Intervals show uncertainty, not guaranteed equality.','matches','Method and data','Change rules, change results.'],
 fr:['Résultats mesurés','Échantillon','Duel','Joueurs au départ','Victoires','IC 95 %','IA sans aide ni retour ; parties complètes avec transitions. Sept rotations par graine en arène. Intervalles d’incertitude, sans garantie d’égalité.','parties','Méthode et données','Autres règles, autres résultats.'],
 de:['Gemessene Ergebnisse','Stichprobe','Duell','Spieler am Start','Siege','95%-KI','KI ohne Hilfen oder Wiedereinstieg; ganze Spiele mit Moduswechsel. Sieben Rotationen je Seed in Arenen. Intervalle zeigen Unsicherheit, keine garantierte Gleichheit.','Spiele','Methode und Daten','Andere Regeln, andere Ergebnisse.'],
 zh:['实测结果','样本','决斗','起始人数','胜率','95%区间','AI无支援和重新入场，完整比赛包含模式切换。竞技场每个种子有七次轮换。区间表示不确定性，不保证胜率相等。','场比赛','方法与数据','规则变化会改变结果。'],
 ja:['実測結果','サンプル','決闘','開始人数','勝率','95%区間','支援と再参加なしのAI。モード移行を含む全試合。アリーナはシードごとに7配置。区間は不確実性を表し、同率を保証しません。','試合','方法とデータ','ルールで結果も変わる。'],
 pt:['Resultados medidos','Amostra','Duelo','Jogadores iniciais','Vitórias','IC 95%','IA sem apoios ou reentrada; partidas completas com transições. Sete rotações por semente nas arenas. Intervalos indicam incerteza, sem garantir igualdade.','partidas','Método e dados','Outras regras, outros resultados.'],
 it:['Risultati misurati','Campione','Duello','Giocatori iniziali','Vittorie','IC 95%','IA senza aiuti né rientri; partite complete con cambi di modalità. Sette rotazioni per seme nelle arene. Intervalli di incertezza, senza garanzia di parità.','partite','Metodo e dati','Regole diverse, risultati diversi.']
});
function refreshArenaBalanceEvidence(){
 const host=document.getElementById('arenaBalanceEvidence');if(!host)return;const w=ARENA_EVIDENCE_COPY[currentLanguage]||ARENA_EVIDENCE_COPY.es;
 // Each choice of the rule "Números de las clases" has its own measured matches.
 const evidence=arenaClassNumbersByMode()?ARENA_BALANCE_EVIDENCE_BY_MODE:ARENA_BALANCE_EVIDENCE;
 const restoreFocus=host.contains(document.activeElement);
 const key=host.querySelector('select')?.value||'duel',group=evidence.groups[key],fair=key==='duel'?50:100/group.classes.length;
 host.innerHTML=`<h4 class="font-bold text-xs">${w[0]}</h4><label class="flex flex-col gap-1 text-xs">${w[1]}<select id="arenaBalanceEvidenceScenario" class="min-w-0 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-200" style="color-scheme:dark">${Object.keys(evidence.groups).sort((a,b)=>(a==='duel'?0:a)-(b==='duel'?0:b)).map(k=>`<option value="${k}"${k===key?' selected':''}>${k==='duel'?w[2]:w[3]+': '+k}</option>`).join('')}</select></label><p class="arena-balance-hint">${group.matches} ${w[7]} · ≤ ${evidence.sample.maxSeconds} s</p>${arenaPolygonChart({ring:.5,series:[{key:'wins',className:'is-a',levels:group.classes.map(row=>Math.min(1,row.winPct/fair/2))}],labels:group.classes.map(row=>({attribute:`data-balance-win="${row.classKey}"`,name:escapeHTML(localizedClassName(row.classKey)),html:`<span class="is-a is-best">${Math.round(row.winPct)} %</span><small>(${Math.round(row.ci95.low)}–${Math.round(row.ci95.high)})</small>`}))})}<p class="arena-balance-hint">${w[4]} (${w[5]}). ${escapeHTML(arenaBalanceText('even'))}</p><p class="arena-balance-hint">${w[6]}</p><p class="arena-balance-hint">${w[9]}</p><a class="text-xs text-cyan-300" href="https://github.com/PoldKent/arena-live/blob/main/docs/RELEASE-0.41-ESTABILIDAD.md" target="_blank" rel="noopener">${w[8]}</a>`;
 const custom=Object.keys(ArenaCore.targetingKeys).some(key=>ArenaCore.targetingMode(key,arenaRuntime)!==ArenaCore.targetingOptions[key][0]);
 if(custom){const note=document.createElement('p');note.dataset.evidenceCustomPreferences='';note.className='arena-balance-hint';note.textContent=(ARENA_CLASS_PREFERENCE_COPY[currentLanguage]||ARENA_CLASS_PREFERENCE_COPY.es)[10];host.prepend(note);}
 host.querySelector('select').onchange=refreshArenaBalanceEvidence;if(restoreFocus)host.querySelector('select').focus({preventScroll:true});
}

const ARENA_PARTICIPATION_HELP=Object.freeze({
 es:'Participación libre: chat, Anfitrión y pruebas pueden lanzar sin energía ni espera. Con cero energía, el poder usa el 25 %. La IA conserva sus límites.',
 en:'Free participation: chat, Host and tests can cast without energy or cooldown. Zero energy uses 25% power. AI keeps its limits.',
 fr:'Participation libre : chat, Hôte et tests sans énergie ni recharge. À zéro énergie, puissance 25 %. IA toujours limitée.',
 de:'Freie Teilnahme: Chat, Host und Tests ohne Energie oder Abklingzeit. Bei null Energie 25 % Kraft. KI behält Grenzen.',
 zh:'自由参与：聊天、主播和测试无需能量或冷却。零能量时威力为25%。AI仍有原限制。',
 ja:'自由参加：チャット・配信者・テストはエネルギーと待機不要。ゼロでは威力25%。AIは制限を維持。',
 pt:'Participação livre: chat, Anfitrião e testes sem energia ou recarga. Com zero energia, poder de 25%. IA mantém os limites.',
 it:'Partecipazione libera: chat, Host e test senza energia o attesa. A zero energia, potenza 25%. IA mantiene i limiti.'
});

// v1.42 · Presets: one tap changes Partida, Combate, Clases and Público together. PolKent approved the five of them and
// their values. A preset sets the whole list below; what it does not name goes back to the factory value.
const ARENA_PRESET_TABS=Object.freeze(['match','combat','classes','audience']);
const ARENA_PRESET_KEY='arenaLivePresetV1';
const ARENA_PRESETS=Object.freeze({
 factory:Object.freeze({set:Object.freeze({})}),
 calm:Object.freeze({set:Object.freeze({maxHp:500,damage:.75,knockback:.75,victorySeconds:12})}),
 party:Object.freeze({set:Object.freeze({pace:1,maxHp:300,damage:1.5,knockback:1.5,energyRegen:2,specialSource:'both',specialPolicy:'audience',finisher:'smash',boost:2,hypeGoal:200,targeting:'nearest'})}),
 cup:Object.freeze({set:Object.freeze({rule:'3_lives',lives:1,modeHeal:'keep',boost:.5,hypeGoal:1000,vote:false,bossVote:false,teams:false,finisher:'ko'})}),
 full:Object.freeze({set:Object.freeze({pace:1,maxHp:240,damage:1.25,movement:1,victorySeconds:8,hypeGoal:1500})})
});
const ARENA_PRESET_COPY=Object.freeze({
 es:{title:'Presets',names:['De fábrica','Tranquilo','Fiesta','Torneo','Sala llena'],about:['Como viene','Para charlar con el chat','Poderes y vuelos sin parar','Una vida y sin ayudas','Mucho público, rondas cortas'],mine:'con tus cambios',own:'Tuyo',was:'de fábrica:',on:'Sí',off:'No',reset:'Volver a fábrica',back:'Volver a lo anterior'},
 en:{title:'Presets',names:['Factory','Relaxed','Party','Tournament','Full house'],about:['As it comes','To talk with the chat','Powers and launches nonstop','One life, no help','Big audience, short rounds'],mine:'with your changes',own:'Yours',was:'factory:',on:'On',off:'Off',reset:'Back to factory',back:'Go back to before'},
 fr:{title:'Préréglages',names:['D’origine','Tranquille','Fête','Tournoi','Salle pleine'],about:['Tel quel','Pour parler avec le chat','Pouvoirs et envols sans arrêt','Une vie, sans aide','Grand public, manches courtes'],mine:'avec tes changements',own:'À toi',was:'d’origine :',on:'Oui',off:'Non',reset:'Revenir à l’origine',back:'Revenir à avant'},
 de:{title:'Voreinstellungen',names:['Standard','Ruhig','Party','Turnier','Volles Haus'],about:['Wie geliefert','Zum Plaudern mit dem Chat','Kräfte und Flüge ohne Pause','Ein Leben, keine Hilfen','Viel Publikum, kurze Runden'],mine:'mit deinen Änderungen',own:'Deins',was:'Standard:',on:'An',off:'Aus',reset:'Zurück zum Standard',back:'Zurück zu vorher'},
 zh:{title:'预设',names:['出厂','轻松','派对','锦标赛','满场'],about:['默认设置','适合和聊天互动','技能和击飞不停','一条命，无辅助','观众多，回合短'],mine:'含你的更改',own:'你的',was:'出厂：',on:'开',off:'关',reset:'恢复出厂',back:'恢复之前的设置'},
 ja:{title:'プリセット',names:['初期設定','のんびり','パーティー','大会','満員'],about:['そのまま','チャットと話すとき','必殺技とふっとび連発','ライフ1つ、助けなし','視聴者多め、短いラウンド'],mine:'自分の変更あり',own:'自分',was:'初期設定：',on:'オン',off:'オフ',reset:'初期設定に戻す',back:'前の設定に戻す'},
 pt:{title:'Predefinições',names:['De fábrica','Tranquilo','Festa','Torneio','Casa cheia'],about:['Como vem','Para conversar com o chat','Poderes e voos sem parar','Uma vida e sem ajudas','Muito público, rodadas curtas'],mine:'com suas mudanças',own:'Seu',was:'de fábrica:',on:'Sim',off:'Não',reset:'Voltar ao de fábrica',back:'Voltar ao anterior'},
 it:{title:'Preset',names:['Di fabbrica','Tranquillo','Festa','Torneo','Sala piena'],about:['Come arriva','Per parlare con la chat','Poteri e voli senza sosta','Una vita, senza aiuti','Tanto pubblico, round brevi'],mine:'con le tue modifiche',own:'Tuo',was:'di fabbrica:',on:'Sì',off:'No',reset:'Torna alla fabbrica',back:'Torna a prima'}
});
const arenaPresetTargets=()=>Object.values(ArenaCore.targetingKeys);
// The whole list a preset decides, with the factory values. PolKent (v1.88): only rules of the game, never how the bots behave.
function arenaPresetFactory(){
 return {stage:'rotate',rule:'free',lives:ARENA_START_DEFAULTS.lives,duration:90,pace:ARENA_START_DEFAULTS.gamePace,countdowns:true,...ARENA_COMBAT_RULE_START,
  specialSource:ARENA_RUNTIME_DEFAULTS.specialSource,specialPolicy:ARENA_RUNTIME_DEFAULTS.specialPolicy,...Object.fromEntries(arenaPresetTargets().map(key=>[key,ARENA_RUNTIME_DEFAULTS[key]])),
  boost:ARENA_START_DEFAULTS.socialBoost,
  ...Object.fromEntries(['lobbySeconds','victorySeconds','hypeGoal','vote','bossVote','teams','crown','season','seasonRounds'].map(key=>[key,ARENA_ENGAGE_DEFAULTS[key]]))};
}
function arenaPresetValues(id){
 const {targeting,...set}=ARENA_PRESETS[id].set;
 return {...arenaPresetFactory(),...set,...(targeting?Object.fromEntries(arenaPresetTargets().map(key=>[key,targeting])):{})};
}
function arenaPresetCurrent(){
 const own={stage:arenaFixed.choice,rule:rejoinRuleMode,lives:MAX_OPPORTUNITIES,duration:matchDurationSeconds,pace:gamePace,countdowns:countdownsEnabled,boost:socialBoostMultiplier};
 return Object.fromEntries(Object.keys(arenaPresetFactory()).map(key=>[key,Object.hasOwn(own,key)?own[key]:Object.hasOwn(arenaCombatRules,key)?arenaCombatRules[key]:Object.hasOwn(arenaRuntime,key)?arenaRuntime[key]:arenaEngageStored[key]]));
}
// Lives only count By lives and the time only By time: a difference nobody can see is not a change.
function arenaPresetDifferences(a,b){
 return Object.keys(b).filter(key=>a[key]!==b[key]&&!(key==='lives'&&a.rule!=='3_lives'&&b.rule!=='3_lives')&&!(key==='duration'&&a.rule!=='timed'&&b.rule!=='timed'));
}
function setArenaPresetValues(values){
 const now=arenaPresetCurrent(),changed=Object.keys(now).filter(key=>Object.hasOwn(values,key)&&values[key]!==now[key]);
 const setters={stage:setArenaFixedStage,rule:setRejoinRuleMode,pace:setGamePace,countdowns:setCountdownsEnabled,boost:setSocialBoostMultiplier,
  lives:value=>{if(rejoinRuleMode==='3_lives')setPlayerLives(value);else{MAX_OPPORTUNITIES=value;syncArenaMatchChoices();}},
  duration:value=>{if(rejoinRuleMode==='timed')setMatchDuration(value);else{matchDurationSeconds=value;syncArenaMatchChoices();}}};
 for(const key of changed){
  if(setters[key])setters[key](values[key]);
  else if(Object.hasOwn(ARENA_COMBAT_RULE_DEFAULTS,key))setArenaCombatRule(key,values[key]);
  else if(Object.hasOwn(ARENA_RUNTIME_DEFAULTS,key))setArenaRuntimeOption(key,values[key]);
  else setArenaEngageOption(key,values[key]);
 }
 saveArenaMatchSettings();return changed;
}
// before: what was set when the preset was picked, so one tap also goes back.
let arenaPreset=(()=>{
 const start={id:'factory',before:null};
 try{const saved=JSON.parse(localStorage.getItem(arenaPresetStore())||'null');if(saved&&Object.hasOwn(ARENA_PRESETS,saved.id))return {id:saved.id,before:saved.before&&typeof saved.before==='object'?saved.before:null};}catch(_){/* Broken or blocked storage starts from the factory. */}
 return start;
})();
function arenaPresetStore(){return typeof document!=='undefined'&&document.querySelector('meta[name="arena-portable-version"]')?ARENA_PRESET_KEY+'Juego':ARENA_PRESET_KEY;}
function rememberArenaPreset(next){arenaPreset=next;try{localStorage.setItem(arenaPresetStore(),JSON.stringify(next));}catch(_){/* It still works until the page closes. */}}
function applyArenaPreset(id){
 if(!Object.hasOwn(ARENA_PRESETS,id))return false;
 const before=arenaPresetCurrent(),changed=setArenaPresetValues(arenaPresetValues(id));
 rememberArenaPreset({id,before:changed.length?{id:arenaPreset.id,values:before}:arenaPreset.before});
 refreshArenaPresets();return true;
}
// The one button of the list: to the factory and, from there, back to what was set before.
function arenaPresetGoesBack(){return arenaPreset.id==='factory'&&!!arenaPreset.before?.values&&Object.hasOwn(ARENA_PRESETS,arenaPreset.before.id)&&!arenaPresetDifferences(arenaPresetCurrent(),arenaPresetFactory()).length;}
function resetArenaPreset(){
 if(!arenaPresetGoesBack())return applyArenaPreset('factory');
 const before=arenaPreset.before;setArenaPresetValues(before.values);rememberArenaPreset({id:before.id,before:null});refreshArenaPresets();return true;
}
function arenaPresetTab(key){
 if(['stage','rule','lives','duration','pace','countdowns','maxPlayers','classRule'].includes(key))return 'match';
 if(Object.hasOwn(ARENA_COMBAT_RULE_DEFAULTS,key)||key==='specialSource'||key==='specialPolicy')return 'combat';
 return Object.hasOwn(ARENA_RUNTIME_DEFAULTS,key)?'classes':'audience';
}
function arenaPresetRow(key){
 const id={stage:'arenaFixedTitle',rule:'ruleBtn-free',lives:'playerLivesSelect',duration:'matchDurationSelect',pace:'arenaPaceSettingsGroup',countdowns:'enableCountdownsToggle',boost:'socialBoostSettings'}[key];
 const node=id?document.getElementById(id):document.querySelector(`#settingsGeneralPanel [data-combat-rule="${key}"]`)||document.getElementById('arenaRuntime_'+key)||document.getElementById('arenaEngage_'+key);
 return key==='rule'?node?.parentElement?.parentElement:key==='pace'||key==='rotation'||key==='stage'?node:node?.closest('label');
}
let arenaPresetTimer=0;
function scheduleArenaPresets(){if(!arenaPresetTimer&&typeof document!=='undefined')arenaPresetTimer=setTimeout(refreshArenaPresets,60);}
function showArenaPresets(yes){const box=document.getElementById('arenaPresets');if(box)box.hidden=!yes;}
function arenaPresetFactoryText(key,row,value,copy){
 const text=node=>node?.textContent.replace(/\s+/g,' ').replace(/^[^\p{L}\p{N}]+/u,'').trim();
 if(key==='rule')return text(document.getElementById('ruleBtn-'+value)?.firstElementChild);
 if(key==='stage')return text(row.parentElement.querySelector(`input[value="${value}"]`)?.closest('label'));
 if(typeof value==='boolean')return value?copy.on:copy.off;
 const option=[...(row.querySelector('select')?.options||[])].find(item=>item.value===String(value));if(option)return text(option);
 return key==='maxHp'?value+' HP':['pace','damage','knockback','movement','energyRegen'].includes(key)?value+'×':String(value);
}
// v1.90 · PolKent: a preset is not something apart, it fills the settings and each one says so. Gold: the preset put it.
// Light blue: the operator did. The arrow takes that one setting back to the factory.
function refreshArenaPresetMarks(changes,now,preset,factory,copy,name){
 const kept=new Set(),rows=new Set();
 for(const key of changes){
  const row=arenaPresetRow(key);if(!row)continue;
  const own=now[key]!==preset[key];rows.add(row);row.classList.add('arena-preset-changed');row.classList.toggle('arena-preset-own',own);
  let mark=document.querySelector(`[data-preset-mark="${key}"]`);
  if(!mark){
   mark=document.createElement('span');mark.className='arena-preset-mark';mark.dataset.presetMark=key;mark.setAttribute('data-no-translate','');
   mark.innerHTML='<b></b><span></span><button type="button">↺</button>';
   mark.querySelector('button').addEventListener('click',event=>{event.preventDefault();event.stopPropagation();setArenaPresetValues({[key]:arenaPresetFactory()[key]});refreshArenaPresets();});
  }
  // Under its control: after the row where the row is one line, and before a hidden note otherwise.
  if(!mark.isConnected){const list=row.querySelector('select');if(key==='stage'||row.matches('.arena-engage-option,.arena-engage-number'))row.after(mark);else if(list)list.after(mark);else row.append(mark);}
  kept.add(mark);mark.classList.toggle('arena-preset-mark-own',own);
  const parts=[[mark.children[0],own?copy.own:name],[mark.children[1],copy.was+' '+arenaPresetFactoryText(key,row,factory[key],copy)]];
  for(const [node,text] of parts)if(node.textContent!==text)node.textContent=text;
  if(mark.children[2].title!==copy.reset){mark.children[2].title=copy.reset;mark.children[2].setAttribute('aria-label',copy.reset);}
 }
 for(const mark of document.querySelectorAll('[data-preset-mark]'))if(!kept.has(mark))mark.remove();
 for(const node of document.querySelectorAll('.arena-preset-changed'))if(!rows.has(node))node.classList.remove('arena-preset-changed','arena-preset-own');
}
function refreshArenaPresets(){
 clearTimeout(arenaPresetTimer);arenaPresetTimer=0;
 const box=document.getElementById('arenaPresets');if(!box)return;
 const copy=ARENA_PRESET_COPY[currentLanguage]||ARENA_PRESET_COPY.es,ids=Object.keys(ARENA_PRESETS),now=arenaPresetCurrent(),factory=arenaPresetFactory(),preset=arenaPresetValues(arenaPreset.id),changes=arenaPresetDifferences(now,factory);
 const mine=arenaPresetDifferences(now,preset).length>0,write=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
 write(document.getElementById('arenaPresetsTitle').firstElementChild,copy.title);
 const pick=document.getElementById('arenaPresetsPick');
 ids.forEach((id,index)=>write(pick.options[index],copy.names[index]+' · '+(mine&&id===arenaPreset.id?copy.mine:copy.about[index])));
 if(pick.value!==arenaPreset.id)pick.value=arenaPreset.id;
 const reset=document.getElementById('arenaPresetsReset'),back=arenaPresetGoesBack();reset.hidden=!back&&arenaPreset.id==='factory'&&!mine;write(reset,back?copy.back:copy.reset);
 refreshArenaPresetMarks(changes,now,preset,factory,copy,copy.names[ids.indexOf(arenaPreset.id)]);
 for(const tab of document.querySelectorAll('[data-settings-tab]')){
  if(tab.dataset.settingsTab==='advanced')continue;
  const count=changes.filter(key=>arenaPresetTab(key)===tab.dataset.settingsTab&&!arenaPresetRow(key)?.closest('#arenaAdvancedSettings')).length;
  if(count)tab.dataset.changes=String(count);else delete tab.dataset.changes;
 }
 refreshArenaAdvanced();
}
// v1.105 · PolKent: every category shows its basic settings and the rest wait in one more category, Avanzados, with a group
// for each of them. The controls are moved, never copied: same ids, handlers and saved values.
const ARENA_ADVANCED_GROUPS=Object.freeze(['match','combat','classes','audience','broadcast','audio','system']);
function installArenaAdvanced(){
 const panel=document.getElementById('settingsGeneralPanel');if(!panel||document.getElementById('arenaAdvancedSettings'))return;
 const section=document.createElement('details');section.id='arenaAdvancedSettings';section.className='arena-settings-section';section.dataset.settingsCategory='advanced';
 section.innerHTML='<summary data-no-translate><h3></h3></summary><div class="arena-settings-content">'+ARENA_ADVANCED_GROUPS.map(key=>`<details class="arena-advanced-group" data-advanced="${key}"><summary data-no-translate><span></span></summary><div></div></details>`).join('')+'</div>';
 const by=id=>document.getElementById(id),row=id=>by(id)?.closest('label'),group=key=>section.querySelector(`[data-advanced="${key}"]>div`);
 const add=(key,...nodes)=>group(key).append(...nodes.filter(Boolean)),box=(tag,id,...nodes)=>{const node=document.createElement(tag);node.id=id;node.append(...nodes.filter(Boolean));return node;};
 add('match',row('enableCountdownsToggle'),by('countdownToggleInfo'),row('arenaMaxPlayers'),by('arenaPlayerCapacityHelp'),by('arenaPlayerCapacityStatus'),row('arenaClassRule'));
 add('combat',row('arenaClassNumbers'),by('arenaClassNumbersHelp'),row('arenaModeHeal'),by('arenaModeHealHelp'),row('arenaRuleKnockback'),row('arenaRuleMovement'),row('arenaRuleEnergyRegen'),row('arenaRuntime_specialSource'),row('arenaRuntime_specialPolicy'),by('arenaSpecialPolicyHelp'),by('arenaResetCombatRules'));
 add('classes',by('arenaClassPreferences'));
 add('audience',by('arenaEngageSettings'),by('arenaStaySettings'),by('arenaCommunitySettings'),row('autoAudienceRateSettings')?.parentElement,by('btnAutoChatSettings')?.parentElement.parentElement,row('arenaRuntime_pausePolicy'));
 add('broadcast',box('div','arenaObsPositionSettings',by('arenaObsVerticalOffset')?.parentElement,row('arenaObsFooterHeight'),by('arenaObsResetCalibration')),
  box('div','arenaAdvancedHud',...['showSimulatedFighterNamesToggle','showSimulatedFighterHpBarsToggle','showFighterEnergyBarsToggle','showSimulatedFighterEnergyBarsToggle','showPowerTextToggle','showEventIconsToggle','showStatusIconsToggle'].map(row)),row('hudOpacityRange'),by('arenaCameraSettings'));
 // The narrator's own box goes whole; only its switch stays with the basic settings.
 const narrator=by('arenaNarratorSettings'),on=row('arenaNarrator_on');
 if(narrator&&on){const basic=box('div','arenaNarratorBasic',on);basic.className='arena-engage-settings arena-narrator-settings';basic.setAttribute('data-no-translate','');narrator.before(basic);add('audio',narrator);}
 // Paneles only holds one button, so its card goes away.
 const tidy=by('arenaWorkspaceReset'),card=tidy?.closest('.arena-settings-section');if(tidy)tidy.className='arena-engage-reset';
 add('system',tidy,by('arenaResetRuntime')?.parentElement);if(card)card.dataset.settingsCategory='none';
 panel.append(section);
 for(const type of ['input','change'])by('settingsPauseModal')?.addEventListener(type,scheduleArenaPresets);
 refreshArenaSettingsNavigation();selectArenaSettingsTab(arenaSettingsActiveTab,false);
}
function refreshArenaAdvancedLabels(labels){
 const section=document.getElementById('arenaAdvancedSettings');if(!section)return;
 const tabs=['match','combat','classes','audience','broadcast','audio','controls','system'],plain=text=>text.replace(/^[^\p{L}\p{N}]+/u,'');
 const write=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
 write(section.querySelector('h3'),plain(labels[8]));
 for(const group of section.querySelectorAll('.arena-advanced-group'))write(group.querySelector('summary>span'),plain(labels[tabs.indexOf(group.dataset.advanced)]));
}
function closeArenaAdvanced(){for(const group of document.querySelectorAll('.arena-advanced-group'))group.open=false;}
function arenaSettingsMatch(node,query){
 return node.textContent.toLocaleLowerCase().includes(query)||arenaSettingsHelpMatches(node,query)
  ||[...node.querySelectorAll('input,select,button')].some(el=>(el.title+' '+el.placeholder+' '+el.id).toLocaleLowerCase().includes(query));
}
// The search opens the groups that hold what it looks for; without a search they go back to closed.
let arenaAdvancedQuery='';
function filterArenaAdvanced(query){
 for(const group of document.querySelectorAll('.arena-advanced-group')){
  const match=!query||arenaSettingsMatch(group,query);group.hidden=!match;
  if(query)group.open=match;else if(arenaAdvancedQuery)group.open=false;
 }
 arenaAdvancedQuery=query;
}
// Control → factory value, for everything in Avanzados that has one.
function arenaAdvancedFactory(){
 const rules=ARENA_COMBAT_RULE_START,start=ARENA_START_DEFAULTS,all=(prefix,values)=>Object.fromEntries(Object.entries(values).map(([key,value])=>[prefix+key,value]));
 return {enableCountdownsToggle:true,arenaMaxPlayers:rules.maxPlayers,arenaClassRule:rules.classRule,arenaClassNumbers:rules.classNumbers,arenaModeHeal:rules.modeHeal,arenaRuleKnockback:rules.knockback,arenaRuleMovement:rules.movement,arenaRuleEnergyRegen:rules.energyRegen,
  ...all('arenaRuntime_',ARENA_RUNTIME_DEFAULTS),...all('arenaEngage_',ARENA_ENGAGE_DEFAULTS),...all('arenaNarrator_',ARENA_NARRATOR_DEFAULTS),
  autoAudienceRateSettings:start.autoAudienceRate,socialBoostSettings:start.socialBoost,chatRetentionSettings:120,arenaObsVerticalOffset:ARENA_OBS_DEFAULTS.offset,arenaObsFooterHeight:ARENA_OBS_DEFAULTS.footer,
  showSimulatedFighterNamesToggle:true,showSimulatedFighterHpBarsToggle:true,showFighterEnergyBarsToggle:true,showSimulatedFighterEnergyBarsToggle:true,showPowerTextToggle:start.combatText,showEventIconsToggle:start.eventIcons,showStatusIconsToggle:false,
  hudOpacityRange:ARENA_RUNTIME_DEFAULTS.hudOpacity,arenaShakeRange:ARENA_DEFAULT_SCREEN_SHAKE};
}
function refreshArenaAdvanced(){
 const section=document.getElementById('arenaAdvancedSettings');if(!section)return;
 const factory=arenaAdvancedFactory();let total=0;
 const mark=(node,count)=>{if(count)node.dataset.changes=String(count);else delete node.dataset.changes;};
 for(const group of section.querySelectorAll('.arena-advanced-group')){
  let count=0;
  for(const control of group.querySelectorAll('input[id],select[id]')){
   if(!Object.hasOwn(factory,control.id))continue;
   // What the operator chose, also while a fixed mode shows something else.
   const key=control.dataset.engageOption,now=key?arenaEngageStored[key]:control.type==='checkbox'?control.checked:control.value,changed=String(now)!==String(factory[control.id]);
   control.closest('label,#arenaObsPositionSettings>div')?.classList.toggle('arena-advanced-changed',changed);if(changed)count++;
  }
  mark(group.querySelector('summary'),count);total+=count;
 }
 mark(document.querySelector('[data-settings-tab="advanced"]'),total);
}
// Clases: who each class attacks comes first; the chart and the measured results open only for whoever wants them.
const ARENA_CLASS_DATA_COPY=Object.freeze(['Ver datos','See data','Voir les données','Daten ansehen','查看数据','データを見る','Ver dados','Vedi i dati']);
function installArenaClassData(){
 const panel=document.getElementById('arenaBalancePanel'),targets=document.getElementById('arenaClassPreferences'),body=targets?.parentElement;
 if(!body||!panel||document.getElementById('arenaClassData'))return;
 const data=document.createElement('details');data.id='arenaClassData';data.appendChild(document.createElement('summary'));
 for(const node of [...body.children])if(node!==targets&&node.tagName!=='SUMMARY')data.appendChild(node);
 body.append(targets,data);data.addEventListener('toggle',()=>{if(data.open)refreshArenaBalancePanel(true);});
 refreshArenaClassData();
}
function refreshArenaClassData(){const node=document.querySelector('#arenaClassData>summary'),text=ARENA_CLASS_DATA_COPY[arenaLanguageIndex()];if(node&&node.textContent!==text)node.textContent=text;}
function installArenaPresets(){
 const panel=document.getElementById('settingsGeneralPanel');if(!panel||document.getElementById('arenaPresets'))return;
 const box=document.createElement('section');box.id='arenaPresets';box.setAttribute('data-no-translate','');box.setAttribute('aria-labelledby','arenaPresetsTitle');
 box.innerHTML='<select id="arenaPresetsPick" aria-labelledby="arenaPresetsTitle">'+Object.keys(ARENA_PRESETS).map(id=>`<option value="${id}"></option>`).join('')
  +'</select><h3 id="arenaPresetsTitle"><span></span></h3><button type="button" id="arenaPresetsReset" hidden></button>';
 panel.before(box);
 document.getElementById('arenaPresetsPick').addEventListener('change',event=>applyArenaPreset(event.target.value));
 document.getElementById('arenaPresetsReset').addEventListener('click',resetArenaPreset);
 refreshArenaPresets();
}

// v1.42 · PolKent: as few words as possible, with the explanation there for whoever looks for it. The label is short in
// every language; the sentence it replaced is what the "i" says. Order: es, en, fr, de, zh, ja, pt, it.
const ARENA_SHORT_LABELS=Object.freeze({
 ticker:['Cinta de avisos','Alert strip','Bandeau d’alertes','Hinweisleiste','通知条','お知らせ帯','Faixa de avisos','Striscia avvisi'],
 stands:['Tribuna de espera','Waiting stands','Tribune d’attente','Wartetribüne','候场看台','待機スタンド','Arquibancada de espera','Tribuna d’attesa'],
 picker:['Animación al elegir luchador','Fighter pick animation','Animation du choix','Animation bei der Auswahl','选择战士动画','ファイター選択の演出','Animação ao escolher lutador','Animazione di scelta'],
 giftStreak:['Racha de regalos','Gift streak','Série de cadeaux','Geschenkserie','礼物连击','ギフト連打','Sequência de presentes','Serie di regali'],
 spotlight:['Resaltar al que participa','Highlight who takes part','Mettre en avant qui participe','Aktive hervorheben','突出互动者','参加者を強調','Destacar quem participa','Evidenzia chi partecipa'],
 camera:['Cámara al que apoya','Camera on supporters','Caméra sur les soutiens','Kamera auf Unterstützer','镜头对准支持者','応援者にカメラ','Câmera em quem apoia','Camera su chi sostiene'],
 zoom:['Zoom en momentos clave','Zoom on key moments','Zoom sur les moments clés','Zoom bei Höhepunkten','关键时刻变焦','見せ場ズーム','Zoom nos momentos-chave','Zoom nei momenti chiave'],
 welcome:['Saludar al entrar','Greet arrivals','Saluer les arrivées','Neue begrüßen','欢迎新观众','入室時に挨拶','Saudar quem entra','Saluta chi entra'],
 bubbles:['Globos de texto','Speech bubbles','Bulles de texte','Sprechblasen','对话气泡','吹き出し','Balões de fala','Fumetti'],
 lobbySeconds:['Sala (segundos)','Lobby (seconds)','Lobby (secondes)','Lobby (Sekunden)','大厅（秒）','ロビー（秒）','Sala (segundos)','Sala (secondi)'],
 victorySeconds:['Campeón (segundos)','Champion (seconds)','Champion (secondes)','Sieger (Sekunden)','冠军（秒）','王者（秒）','Campeão (segundos)','Campione (secondi)'],
 hype:['Barra de taps','Tap bar','Barre de taps','Tipp-Leiste','点击条','タップバー','Barra de toques','Barra dei tap'],
 vote:['Votar la regla','Vote the rule','Voter la règle','Regel wählen','投票选规则','ルール投票','Votar a regra','Vota la regola'],
 bossVote:['Votar un jefe','Vote a boss','Voter un boss','Boss wählen','投票选首领','ボス投票','Votar um chefe','Vota un boss'],
 crown:['Corona del campeón','Champion’s crown','Couronne du champion','Siegerkrone','冠军王冠','王者の冠','Coroa do campeão','Corona del campione'],
 teams:['Rojos contra Azules','Reds vs Blues','Rouges contre Bleus','Rot gegen Blau','红队对蓝队','赤対青','Vermelhos contra Azuis','Rossi contro Blu'],
 season:['Temporadas','Seasons','Saisons','Saisons','赛季','シーズン','Temporadas','Stagioni'],
 ranks:['Rangos y premios','Ranks and rewards','Rangs et bonus','Ränge und Boni','段位与奖励','ランクと報酬','Níveis e prêmios','Gradi e premi'],
 report:['Descargar informe','Download report','Télécharger le rapport','Bericht laden','下载报告','レポート保存','Baixar relatório','Scarica report'],
 resetNight:['Reiniciar la noche','Reset the night','Réinitialiser la soirée','Abend zurücksetzen','重置今晚','今夜をリセット','Reiniciar a noite','Azzera la serata'],
 narrator_on:['Narrar la pelea','Narrate the fight','Raconter le combat','Kampf ansagen','解说战斗','実況する','Narrar a luta','Racconta lo scontro'],
 narrator_show:['Ver al narrador','Show the narrator','Voir le narrateur','Sprecher zeigen','显示解说员','実況者を表示','Ver o narrador','Mostra il narratore'],
 narrator_host:['Animar el LIVE','Host the LIVE','Animer le LIVE','LIVE moderieren','主持直播','LIVEを盛り上げる','Animar a LIVE','Anima la LIVE'],
 narrator_chat:['Leer el chat','Read the chat','Lire le chat','Chat vorlesen','朗读聊天','チャットを読む','Ler o chat','Leggi la chat'],
 narrator_joins:['Entradas','Joins','Arrivées','Beitritte','加入','参加','Entradas','Ingressi'],
 narrator_bots:['Nombrar bots','Name bots','Nommer les bots','Bots nennen','念机器人名字','ボット名を呼ぶ','Nomear bots','Nomina i bot'],
 narrator_volume:['Volumen','Volume','Volume','Lautstärke','音量','音量','Volume','Volume'],
 narrator_echo:['Eco','Echo','Écho','Echo','回声','エコー','Eco','Eco'],
 narrator_mega:['Megáfono','Megaphone','Mégaphone','Megafon','扩音器','メガホン','Megafone','Megafono']
});
const arenaLanguageIndex=()=>Math.max(0,['es','en','fr','de','zh','ja','pt','it'].indexOf(typeof currentLanguage==='string'?currentLanguage:'es'));
function arenaShortLabel(key){return ARENA_SHORT_LABELS[key]?.[arenaLanguageIndex()]||'';}
// Notes that used to be always in sight. They stay in the page, translated and up to date, and the "i" reads them out.
const ARENA_SETTINGS_HELP_NOTES=Object.freeze({
 stage:['#arenaFixedSettings .arena-engage-help'],rotation:['#arenaShowSettings .arena-engage-help'],combatRules:['#arenaCombatRuleHelp'],hud:['#arenaHudInfoHelp','#arenaHudDisplayHelp'],
 obs:['#arenaObsCalibrationHint','#arenaObsGeometrySummary','#arenaCaptureResolution'],narrator_fx:['#arenaNarratorSettings [data-narrator-text="fxHelp"]'],
 narrator_chat:['#arenaNarratorSettings [data-narrator-text="help"]'],narrator_live:['#arenaLiveStatus'],narrator_import:['#arenaPackBox [data-narrator-text="names"]','#arenaPackBox [data-narrator-text="maker"]'],
 pausePolicy:['#arenaRuntimeCard [data-runtime-copy="17"]'],targeting:['#arenaClassPreferencesHelp']
});
// The sentence the short label replaced, already written in the eight languages.
const ARENA_SETTINGS_HELP_LONG=Object.freeze({
 giftStreak:()=>arenaBossText('giftStreak')+'.',bossVote:()=>arenaBossText('bossVote')+'.',bubbles:()=>ARENA_ENGAGE_COPY[currentLanguage].bubbles+'.',
 rotation:()=>{const copy=ARENA_SHOW_COPY[currentLanguage]||ARENA_SHOW_COPY.es,type=arenaShowType();return type==='off'?'':copy[type]+'.';},
 ...Object.fromEntries(['on','show','host','chat','bots','echo','mega'].map(key=>['narrator_'+key,()=>arenaNarratorText(key)+'.']))
});

// v0.98: a short description for each setting, shown on mouse hover or with the small "i" icon.
const ARENA_SETTINGS_HELP=Object.freeze({
 presets:["Al elegir uno se llenan los ajustes de Partida, Combate, Clases y Público. La marca dorada es lo que puso el preset; la celeste, lo que cambiaste tú. La flecha devuelve ese ajuste a fábrica. Los bots no cambian.","Picking one fills in the Match, Combat, Classes and Audience settings. The gold mark is what the preset set; the light blue one, what you changed. The arrow takes that setting back to factory. Bots do not change.","En choisir un remplit les réglages Partie, Combat, Classes et Public. La marque dorée vient du préréglage ; la bleue, de toi. La flèche remet ce réglage à l’origine. Les bots ne changent pas.","Die Auswahl füllt Spiel, Kampf, Klassen und Publikum aus. Gold markiert, was die Voreinstellung gesetzt hat; Hellblau, was du geändert hast. Der Pfeil stellt diesen Wert auf Standard. Bots ändern sich nicht.","选择后会填好对局、战斗、职业和观众的设置。金色标记是预设更改的，浅蓝色是你更改的。箭头可将该项恢复出厂。机器人不受影响。","選ぶと対戦・戦闘・クラス・視聴者の設定が入ります。金色の印はプリセット、水色は自分が変えた項目です。矢印でその項目を初期設定に戻せます。ボットは変わりません。","Ao escolher um, os ajustes de Partida, Combate, Classes e Público são preenchidos. A marca dourada é o que a predefinição mudou; a azul-clara, o que você mudou. A seta devolve esse ajuste ao de fábrica. Os bots não mudam.","Sceglierne uno compila Partita, Combattimento, Classi e Pubblico. Il segno dorato è ciò che ha messo il preset; quello azzurro, ciò che hai cambiato tu. La freccia riporta quell’impostazione alla fabbrica. I bot non cambiano."],
 level:["Cambia lo que los bots te hacen a ti. No cuenta en Modo espectador, Entrenar ni Multijugador. Los primeros 12 segundos nadie te puede sacar, y con más gente viva te pegan menos.","Changes what the bots do to you. It doesn't count in Spectator mode, Training or Multiplayer. For the first 12 seconds nobody can knock you out, and with more fighters alive they hit you less.","Change ce que les bots te font. Ne compte pas en Mode spectateur, Entraînement ni Multijoueur. Les 12 premières secondes, personne ne peut te sortir, et plus il y a de monde, moins ils frappent fort.","Ändert, was die Bots dir antun. Zählt nicht im Zuschauermodus, Training oder Mehrspieler. In den ersten 12 Sekunden kann dich niemand rauswerfen, und bei mehr Lebenden treffen sie schwächer.","改变机器人对你的影响。观战、训练和多人模式不生效。前 12 秒没人能把你打出场；场上人越多，对你的伤害越低。","ボットがあなたに与える影響を変えます。観戦・練習・マルチプレイでは無効。最初の12秒は落とされず、残り人数が多いほど受けるダメージは少なめです。","Muda o que os bots fazem com você. Não conta em Modo espectador, Treino nem Multijogador. Nos primeiros 12 segundos ninguém te tira, e com mais gente viva eles batem menos.","Cambia ciò che i bot fanno a te. Non vale in Modalità spettatore, Allenamento o Multigiocatore. Nei primi 12 secondi nessuno può buttarti fuori, e con più vivi colpiscono meno."],
 join:["Cómo entra y vuelve la gente con !jugar: por vidas, mientras dure el reloj o libremente.","How people join and come back with !jugar: by lives, while the clock runs, or freely.","Comment les gens entrent et reviennent avec !jugar : par vies, tant que dure le chrono, ou librement.","Wie Leute mit !jugar einsteigen und zurückkommen: nach Leben, solange die Uhr läuft, oder frei.","观众用 !jugar 加入和重返的方式：按生命、在计时内，或自由进出。","!jugar での参加と復帰の方法：ライフ制、時間内、または自由。","Como as pessoas entram e voltam com !jugar: por vidas, enquanto o relógio corre ou livremente.","Come si entra e si rientra con !jugar: a vite, finché dura il tempo o liberamente."],
 countdown:["Encendida, cada ronda empieza y sigue sola. Apagada, tú inicias el combate y la pantalla de victoria espera a que sigas.","On: each round starts and moves on by itself. Off: you start the fight and the victory screen waits for you.","Activé : chaque manche démarre et s’enchaîne seule. Désactivé : vous lancez le combat et l’écran de victoire vous attend.","An: Jede Runde startet und läuft von selbst weiter. Aus: Du startest den Kampf und der Siegerbildschirm wartet auf dich.","开启时每轮自动开始并继续；关闭时由你开始战斗，胜利画面会等你继续。","オンなら各ラウンドが自動で始まり進みます。オフなら戦闘は自分で開始し、勝利画面は待機します。","Ligada, cada rodada começa e segue sozinha. Desligada, você inicia o combate e a tela de vitória espera.","Attivo: ogni round parte e prosegue da solo. Disattivo: avvii tu il combattimento e la schermata di vittoria aspetta."],
 duration:["Cuánto dura cada pelea. Al llegar a cero gana el mejor que siga vivo.","How long each fight lasts. At zero, the best fighter still standing wins.","Durée de chaque combat. À zéro, le meilleur encore debout gagne.","Wie lange jeder Kampf dauert. Bei null gewinnt der Beste, der noch steht.","每场战斗的时长。归零时，仍存活的最佳者获胜。","各バトルの長さ。0 になると生き残った中で一番の人が勝ちます。","Quanto dura cada luta. Ao chegar a zero, vence o melhor que ainda estiver vivo.","Quanto dura ogni combattimento. A zero vince il migliore ancora in piedi."],
 lives:["Cuántas vidas tiene cada jugador en el modo Por vidas. Entrar ya gasta la primera.","How many lives each player has in the By lives mode. Joining already uses the first one.","Nombre de vies par joueur en mode Par vies. Entrer utilise déjà la première.","Wie viele Leben jeder Spieler im Modus Nach Leben hat. Der Einstieg kostet schon das erste.","按生命模式下每位玩家的生命数。加入时已消耗第一条。","ライフ制での各プレイヤーのライフ数。参加した時点で 1 つ目を使います。","Quantas vidas cada jogador tem no modo Por vidas. Entrar já gasta a primeira.","Quante vite ha ogni giocatore nella modalità A vite. Entrare usa già la prima."],
 pace:["Velocidad de toda la pelea. Más lento se sigue mejor; más rápido da rondas más cortas.","Speed of the whole fight. Slower is easier to follow; faster makes shorter rounds.","Vitesse de tout le combat. Plus lent, c’est plus facile à suivre ; plus rapide, les manches sont plus courtes.","Tempo des ganzen Kampfes. Langsamer ist leichter zu verfolgen, schneller gibt kürzere Runden.","整场战斗的速度。慢一些更容易看清，快一些回合更短。","バトル全体の速さ。遅いと追いやすく、速いとラウンドが短くなります。","Velocidade de toda a luta. Mais lento é mais fácil de acompanhar; mais rápido deixa rodadas mais curtas.","Velocità di tutto il combattimento. Più lento si segue meglio; più veloce dà round più brevi."],
 maxPlayers:["Cuántos luchadores caben en la ronda, contando al Anfitrión y a los caídos. Bajarlo en combate cierra la entrada.","How many fighters fit in the round, counting the Host and fallen players. Lowering it mid-fight closes entry.","Nombre de combattants par manche, Hôte et éliminés compris. Le baisser en combat ferme les entrées.","Wie viele Kämpfer in die Runde passen, inklusive Host und Ausgeschiedenen. Im Kampf gesenkt, sperrt es neue Einstiege.","本轮可容纳的战士数，包括主播和已倒下者。战斗中调低会停止新加入。","ラウンドに入れる人数（配信者と脱落者を含む）。戦闘中に下げると新規参加が止まります。","Quantos lutadores cabem na rodada, contando o Anfitrião e os caídos. Baixar durante o combate fecha a entrada.","Quanti lottatori entrano nel round, Host ed eliminati compresi. Abbassarlo in combattimento chiude gli ingressi."],
 classRule:["Deja elegir cualquier clase o hace que todos usen la misma clase en esta ronda.","Lets everyone pick any class, or makes everyone use the same class this round.","Laisse choisir n’importe quelle classe ou impose la même classe à tous pour cette manche.","Erlaubt jede Klasse oder lässt alle in dieser Runde dieselbe Klasse spielen.","允许选择任意职业，或让本轮所有人使用同一职业。","どのクラスでも選べるか、このラウンドは全員同じクラスにします。","Permite escolher qualquer classe ou faz todos usarem a mesma classe nesta rodada.","Permette di scegliere qualsiasi classe o fa usare a tutti la stessa classe in questo round."],
 powerMode:["Permitidos: todo vale. Sin poderes: solo los regalos activan poderes. Solo golpes: nadie usa poderes.","Allowed: anything goes. No powers: only gifts trigger powers. Punches only: nobody uses powers.","Autorisés : tout est permis. Sans pouvoirs : seuls les cadeaux déclenchent des pouvoirs. Coups seulement : aucun pouvoir.","Erlaubt: alles geht. Ohne Kräfte: nur Geschenke lösen Kräfte aus. Nur Schläge: niemand nutzt Kräfte.","允许：全部可用。无能力：只有礼物能触发能力。仅普通攻击：没人使用能力。","許可：すべて使用可。能力なし：ギフトだけが能力を発動。打撃のみ：誰も能力を使いません。","Permitidos: vale tudo. Sem poderes: só os presentes ativam poderes. Só golpes: ninguém usa poderes.","Consentiti: vale tutto. Senza poteri: solo i regali attivano poteri. Solo colpi: nessuno usa poteri."],
 powersM:["Permitidos: se pueden usar poderes. Solo golpes: nadie usa poderes.","Allowed: powers can be used. Punches only: nobody uses powers.","Autorisés : les pouvoirs sont utilisables. Coups seulement : aucun pouvoir.","Erlaubt: Kräfte sind nutzbar. Nur Schläge: niemand nutzt Kräfte.","允许：可以使用能力。仅普通攻击：没人使用能力。","許可：能力を使えます。打撃のみ：誰も能力を使いません。","Permitidos: dá para usar poderes. Só golpes: ninguém usa poderes.","Consentiti: si possono usare i poteri. Solo colpi: nessuno usa poteri."],
 modeHeal:["Qué pasa con la vida cuando la arena cambia a Smash o Duelo: todos vuelven con vida llena o cada uno conserva la suya.","What happens to health when the arena switches to Smash or Duel: everyone refills or each keeps their own.","Ce qui arrive à la vie quand l’arène passe en Smash ou Duel : tout le monde repart plein ou chacun garde la sienne.","Was mit dem Leben passiert, wenn die Arena zu Smash oder Duell wechselt: alle voll oder jeder behält seins.","竞技场切换到 Smash 或决斗时的生命处理：全员回满，或各自保留当前生命。","Smashやデュエルに切り替わるときの体力：全員全回復か、それぞれそのままか。","O que acontece com a vida quando a arena muda para Smash ou Duelo: todos voltam com vida cheia ou cada um mantém a sua.","Cosa succede alla vita quando l’arena passa a Smash o Duello: tutti al massimo o ognuno tiene la propria."],
 finisher:["Cómo cae quien pierde su última vida. Volando: sale disparado del mapa. Noqueado: rebota y queda en el piso. Automático: volando en Arena y Smash, noqueado en Duelo.", "How a fighter goes down when their health runs out. Sent flying: off the map. Knocked out: bounces and stays on the floor. Automatic: flying in Arena and Smash, knocked out in Duel.", "Comment tombe celui qui n’a plus de vie. Éjecté : il quitte la carte. K.-O. : il rebondit et reste au sol. Automatique : éjecté en Arène et Smash, K.-O. en Duel.", "Wie ein Kämpfer ohne Leben fällt. Weggeschleudert: aus der Karte. K.o.: prallt ab und bleibt liegen. Automatisch: weggeschleudert in Arena und Smash, K.o. im Duell.", "生命耗尽时的倒下方式。击飞：飞出场外。击倒：弹起后倒地不起。自动：竞技场和 Smash 中击飞，决斗中击倒。", "体力がなくなったときの倒れ方。吹っ飛ばし：場外へ飛んでいく。ダウン：跳ねて床に倒れる。自動：アリーナと Smash は吹っ飛ばし、デュエルはダウン。", "Como cai quem fica sem vida. Voando: sai disparado do mapa. Nocauteado: quica e fica no chão. Automático: voando na Arena e no Smash, nocauteado no Duelo.", "Come cade chi resta senza vita. In volo: esce dalla mappa. K.O.: rimbalza e resta a terra. Automatico: in volo in Arena e Smash, K.O. nel Duello."],
 maxHp:["Vida con la que empieza cada luchador. Más vida, peleas más largas.","Health each fighter starts with. More health means longer fights.","Vie de départ de chaque combattant. Plus de vie, des combats plus longs.","Startleben jedes Kämpfers. Mehr Leben heißt längere Kämpfe.","每位战士的初始生命。生命越多，战斗越久。","各ファイターの初期体力。多いほどバトルが長くなります。","Vida com que cada lutador começa. Mais vida, lutas mais longas.","Vita iniziale di ogni lottatore. Più vita, combattimenti più lunghi."],
 damage:["Multiplica el daño de todos los ataques. 1× es lo normal.","Multiplies the damage of every attack. 1× is normal.","Multiplie les dégâts de toutes les attaques. 1× est la normale.","Multipliziert den Schaden aller Angriffe. 1× ist normal.","所有攻击伤害的倍率。1× 为正常。","すべての攻撃のダメージ倍率。1× が標準です。","Multiplica o dano de todos os ataques. 1× é o normal.","Moltiplica il danno di tutti gli attacchi. 1× è il normale."],
 knockback:["Cuánto salen despedidos los luchadores al recibir golpes. Más alto, más lejos vuelan.","How far fighters get knocked back when hit. Higher sends them flying farther.","À quel point les combattants sont projetés quand ils sont touchés. Plus haut, plus loin.","Wie weit Kämpfer bei Treffern zurückgeschleudert werden. Höher heißt weiter.","被击中时被击飞的程度。数值越高飞得越远。","攻撃を受けたときの吹っ飛び具合。高いほど遠くへ飛びます。","Quanto os lutadores são arremessados ao levar golpes. Mais alto, mais longe voam.","Quanto vengono sbalzati i lottatori quando vengono colpiti. Più alto, più lontano volano."],
 movement:["Qué tan rápido se mueven los luchadores por el escenario.","How fast fighters move around the stage.","Vitesse de déplacement des combattants sur la scène.","Wie schnell sich die Kämpfer über die Bühne bewegen.","战士在场地中移动的速度。","ステージ上でのファイターの移動速度。","Quão rápido os lutadores se movem pelo cenário.","Quanto velocemente si muovono i lottatori sul palco."],
 energyRegen:["Cuánta energía recuperan solos con el tiempo para lanzar especiales. Con 0 no hay recarga sola.","How much energy fighters regain over time to use specials. At 0 there is no passive recharge.","Énergie récupérée avec le temps pour lancer les spéciaux. À 0, pas de recharge passive.","Wie viel Energie sich mit der Zeit für Spezialangriffe auflädt. Bei 0 gibt es keine passive Aufladung.","随时间自动恢复、用于必杀技的能量。为 0 时不会自动恢复。","必殺技用のエネルギーが時間でどれだけ回復するか。0 だと自然回復しません。","Quanta energia recuperam sozinhos com o tempo para lançar especiais. Com 0 não há recarga passiva.","Quanta energia si ricarica da sola nel tempo per le mosse speciali. A 0 non c’è ricarica passiva."],
 pcMode:["Abre la cabina de la PC, con TikTok LIVE y OBS. La pelea en curso se pierde.","Opens the PC cabin, with TikTok LIVE and OBS. The current fight is lost.","Ouvre la cabine du PC, avec TikTok LIVE et OBS. Le combat en cours est perdu.","Öffnet die PC-Kabine mit TikTok LIVE und OBS. Der laufende Kampf geht verloren.","打开电脑控制台，含 TikTok LIVE 和 OBS。当前战斗将丢失。","TikTok LIVE と OBS のある PC 画面を開きます。進行中の試合は失われます。","Abre a cabine do PC, com TikTok LIVE e OBS. A luta em andamento se perde.","Apre la cabina del PC, con TikTok LIVE e OBS. Il combattimento in corso va perso."],
 resetCombat:["Devuelve las reglas de combate a sus valores de fábrica.","Puts the combat rules back to their factory values.","Remet les règles de combat à leurs valeurs d’origine.","Setzt die Kampfregeln auf die Werkseinstellungen zurück.","将战斗规则恢复为出厂值。","戦闘ルールを初期値に戻します。","Volta as regras de combate aos valores de fábrica.","Riporta le regole di combattimento ai valori di fabbrica."],
 streamer:["Encendido, tú manejas al Anfitrión con teclado, mando o pantalla. Apagado, el Anfitrión pelea solo.","On: you control the Host with keyboard, controller or touch. Off: the Host fights on its own.","Activé : vous contrôlez l’Hôte au clavier, à la manette ou au tactile. Désactivé : l’Hôte se bat seul.","An: Du steuerst den Host mit Tastatur, Controller oder Touch. Aus: Der Host kämpft allein.","开启时由你用键盘、手柄或触屏操控主播；关闭时主播自动战斗。","オンならキーボード、コントローラー、タッチで配信者を操作。オフなら配信者は自動で戦います。","Ligado, você controla o Anfitrião com teclado, controle ou tela. Desligado, o Anfitrião luta sozinho.","Attivo: controlli l’Host con tastiera, controller o touch. Disattivo: l’Host combatte da solo."],
 keyScheme:["Clásico: I salta, K golpea, J defiende, L especial. Direccional: IJKL son direcciones; hacia el rival golpeas y hacia atrás te defiendes.","Classic: I jumps, K hits, J defends, L special. Directional: IJKL are directions; toward the rival you hit, away you defend.","Classique : I saute, K frappe, J défend, L spécial. Directionnel : IJKL sont des directions ; vers l’adversaire on frappe, à l’opposé on se défend.","Klassisch: I springt, K schlägt, J blockt, L Spezial. Richtung: IJKL sind Richtungen; zum Gegner schlägst du, weg davon blockst du.","经典：I 跳、K 攻击、J 防御、L 必杀。方向：IJKL 是方向键，朝对手攻击，反方向防御。","クラシック：I ジャンプ、K 攻撃、J 防御、L 必殺。方向：IJKL が方向で、相手側で攻撃、反対側で防御。","Clássico: I pula, K golpeia, J defende, L especial. Direcional: IJKL são direções; na direção do rival você golpeia e para trás se defende.","Classico: I salta, K colpisce, J para, L speciale. Direzionale: IJKL sono direzioni; verso il rivale colpisci, all’indietro pari."],
 specialSource:["Quién puede lanzar ataques especiales: la IA y el chat, solo comandos y controles, o nadie.","Who can use special attacks: the AI and chat, only commands and controls, or nobody.","Qui peut lancer les attaques spéciales : l’IA et le chat, seulement commandes et contrôles, ou personne.","Wer Spezialangriffe auslösen darf: KI und Chat, nur Befehle und Steuerung oder niemand.","谁可以发动必杀技：AI 和聊天、仅指令与操控，或无人。","必殺技を出せるのは誰か：AI とチャット、コマンドと操作のみ、または誰も出せない。","Quem pode lançar ataques especiais: a IA e o chat, só comandos e controles, ou ninguém.","Chi può lanciare gli attacchi speciali: IA e chat, solo comandi e controlli, o nessuno."],
 specialPolicy:["Mismas reglas: hacen falta 33 de energía y 8 s de espera. Público libre: chat, Anfitrión y pruebas lanzan sin energía ni espera.","Same rules: 33 energy and an 8 s wait are needed. Free audience: chat, Host and tests use them with no energy or wait.","Mêmes règles : il faut 33 d’énergie et 8 s d’attente. Public libre : chat, Hôte et tests lancent sans énergie ni attente.","Gleiche Regeln: 33 Energie und 8 s Wartezeit nötig. Freies Publikum: Chat, Host und Tests ohne Energie und Wartezeit.","相同规则：需要 33 能量并等待 8 秒。观众自由：聊天、主播和测试无需能量与等待。","共通ルール：エネルギー 33 と 8 秒の待ちが必要。観客自由：チャット、配信者、テストはエネルギーも待ちも不要。","Mesmas regras: precisam de 33 de energia e 8 s de espera. Público livre: chat, Anfitrião e testes lançam sem energia nem espera.","Stesse regole: servono 33 di energia e 8 s di attesa. Pubblico libero: chat, Host e test lanciano senza energia né attesa."],
 pausePolicy:["Qué hacer con los comandos del chat durante la pausa: guardarlos y ejecutarlos al seguir, o solo mostrarlos.","What to do with chat commands while paused: save them and run them on resume, or just show them.","Que faire des commandes du chat en pause : les garder et les exécuter à la reprise, ou seulement les afficher.","Was mit Chat-Befehlen in der Pause passiert: speichern und beim Fortsetzen ausführen oder nur anzeigen.","暂停时如何处理聊天指令：保存并在继续时执行，或只显示。","一時停止中のチャットコマンド：保存して再開時に実行するか、表示だけにするか。","O que fazer com os comandos do chat durante a pausa: guardar e executar ao continuar, ou só mostrar.","Cosa fare con i comandi della chat in pausa: salvarli ed eseguirli alla ripresa, o solo mostrarli."],
 targeting:["A quién prefiere atacar esta clase cuando tiene varios rivales cerca.","Who this class prefers to attack when several rivals are nearby.","Qui cette classe préfère attaquer quand plusieurs adversaires sont proches.","Wen diese Klasse bevorzugt angreift, wenn mehrere Gegner in der Nähe sind.","附近有多个对手时，此职业优先攻击谁。","近くに複数の相手がいるとき、このクラスが優先して狙う相手。","Quem esta classe prefere atacar quando há vários rivais por perto.","Chi preferisce attaccare questa classe quando ha più rivali vicino."],
 resetTargeting:["Vuelve a poner como venían las preferencias de ataque de todas las clases.","Puts every class's attack preferences back to default.","Remet par défaut les préférences d’attaque de toutes les classes.","Setzt die Angriffsvorlieben aller Klassen zurück.","将所有职业的攻击偏好恢复为默认。","全クラスの攻撃の優先設定を初期状態に戻します。","Volta ao padrão as preferências de ataque de todas as classes.","Riporta ai valori predefiniti le preferenze d’attacco di tutte le classi."],
 classNumbers:["Iguales: cada clase pega y carga lo mismo en Duelo, Smash y Arena. Distintos: el poder se ajusta a cada modo y las clases quedan más parejas con la arena llena.","Same: every class hits and charges alike in Duel, Smash and Arena. Different: powers adapt to each mode, and classes stay more even in a full arena.","Identiques : chaque classe frappe et charge pareil en Duel, Smash et Arène. Différentes : le pouvoir s’adapte au mode et les classes sont plus équilibrées quand l’arène est pleine.","Gleich: Jede Klasse trifft und lädt in Duell, Smash und Arena gleich. Anders: Die Kraft passt sich dem Modus an, und in der vollen Arena sind die Klassen ausgeglichener.","相同：每个职业在决斗、Smash和竞技场中的伤害与蓄力一致。不同：技能随模式调整，满员竞技场中职业更均衡。","同じ：デュエル・Smash・アリーナで各クラスの威力と溜めが同じ。変わる：必殺技がモードに合わせて変わり、満員のアリーナでもクラスの差が小さくなります。","Iguais: cada classe bate e carrega igual em Duelo, Smash e Arena. Diferentes: o poder se ajusta a cada modo e as classes ficam mais equilibradas com a arena cheia.","Uguali: ogni classe colpisce e carica allo stesso modo in Duello, Smash e Arena. Diversi: il potere si adatta alla modalità e le classi sono più equilibrate con l’arena piena."],
 balanceMode:["Elige qué modo muestra el gráfico de equilibrio. Solo cambia lo que ves.","Picks which mode the balance chart shows. It only changes what you see.","Choisit le mode affiché par le graphique d’équilibre. Ne change que l’affichage.","Wählt, welchen Modus das Balance-Diagramm zeigt. Ändert nur die Anzeige.","选择平衡图表显示的模式。只改变显示内容。","バランスグラフに表示するモードを選びます。表示だけが変わります。","Escolhe qual modo o gráfico de equilíbrio mostra. Só muda o que você vê.","Sceglie quale modalità mostra il grafico di bilanciamento. Cambia solo la visualizzazione."],
 balanceProfile:["Muestra en el gráfico los valores base de la clase o los de las reglas de esta ronda.","Shows the class's base values or this round's rules in the chart.","Affiche dans le graphique les valeurs de base de la classe ou celles des règles de cette manche.","Zeigt im Diagramm die Grundwerte der Klasse oder die Regeln dieser Runde.","图表显示职业基础数值，或本轮规则下的数值。","グラフにクラスの基本値か、このラウンドのルールの値を表示します。","Mostra no gráfico os valores base da classe ou os das regras desta rodada.","Mostra nel grafico i valori base della classe o quelli delle regole di questo round."],
 balanceSample:["Elige qué pruebas grabadas mostrar: duelo o partidas que empiezan con 5, 10, 25 o 125 luchadores.","Picks which recorded tests to show: duel or matches starting with 5, 10, 25 or 125 fighters.","Choisit les tests enregistrés à afficher : duel ou parties commençant avec 5, 10, 25 ou 125 combattants.","Wählt, welche aufgezeichneten Tests gezeigt werden: Duell oder Partien mit 5, 10, 25 oder 125 Kämpfern zu Beginn.","选择显示哪些已记录的测试：决斗，或以 5、10、25、125 名战士开局的对局。","表示する記録済みテスト：決闘、または 5・10・25・125 人で始まる試合。","Escolhe quais testes gravados mostrar: duelo ou partidas que começam com 5, 10, 25 ou 125 lutadores.","Sceglie quali test registrati mostrare: duello o partite che iniziano con 5, 10, 25 o 125 lottatori."],
 ticker:["Muestra una cinta con avisos de regalos, seguidores nuevos y compartidos.","Shows a ticker with alerts for gifts, new followers and shares.","Affiche un bandeau avec les cadeaux, nouveaux abonnés et partages.","Zeigt ein Laufband mit Geschenken, neuen Followern und Teilungen.","显示滚动横幅，提示礼物、新关注和分享。","ギフト、新規フォロー、シェアのお知らせを帯で表示します。","Mostra uma faixa com avisos de presentes, novos seguidores e compartilhamentos.","Mostra una barra con avvisi di regali, nuovi follower e condivisioni."],
 stands:["Con entrada libre, quien llega espera en la tribuna del fondo y salta a la pelea por turnos cortos. Con vidas o por tiempo, espera ahí hasta la próxima ronda. Apagada, no se ve: con entrada libre se entra al instante, y con vidas o por tiempo se espera igual.","With free entry, newcomers wait in the stands at the back and jump into the fight in short turns. With lives or a timer, they wait there for the next round. When off, it is hidden: with free entry they come in at once, and with lives or a timer they still wait.","Entrée libre : les nouveaux attendent dans la tribune du fond et sautent dans le combat à tour de rôle. Avec des vies ou un chrono, ils y attendent la prochaine manche. Désactivée, elle ne se voit pas : l’entrée libre est immédiate, et avec des vies ou un chrono on attend quand même.","Bei freiem Eintritt warten Neue hinten auf der Tribüne und springen nacheinander in den Kampf. Mit Leben oder auf Zeit warten sie dort auf die nächste Runde. Ausgeschaltet ist sie nicht zu sehen: Bei freiem Eintritt kommt man sofort hinein, mit Leben oder auf Zeit wartet man trotzdem.","自由加入时，新来的观众在后方看台等候，轮流跳入战斗。按生命或按时间时，在看台等到下一回合。关闭后看台不显示：自由加入时立即入场，按生命或按时间时仍需等待。","自由参加では、来た人は奥のスタンドで待ち、短い順番で戦いに飛び込みます。ライフ制・時間制では次のラウンドまでそこで待ちます。オフにすると表示されません。自由参加ではすぐ参戦し、ライフ制・時間制では同じように待ちます。","Com entrada livre, quem chega espera na arquibancada do fundo e pula na luta em turnos curtos. Com vidas ou por tempo, espera ali até a próxima rodada. Desligada, ela não aparece: com entrada livre se entra na hora, e com vidas ou por tempo se espera do mesmo jeito.","Con ingresso libero, chi arriva aspetta nella tribuna sul fondo e salta nel combattimento a turni brevi. Con le vite o a tempo, aspetta lì il prossimo round. Spenta, non si vede: con ingresso libero si entra subito, con le vite o a tempo si aspetta lo stesso."],
 picker:["Cuando alguien del chat elige clase, un selector pequeño pasa por varios rostros y se detiene en su luchador.","When someone in the chat picks a class, a small select screen passes over several faces and stops on their fighter.","Quand quelqu’un du chat choisit une classe, un petit sélecteur parcourt plusieurs visages et s’arrête sur son combattant.","Wählt jemand im Chat eine Klasse, läuft eine kleine Auswahl über mehrere Gesichter und hält bei seinem Kämpfer an.","观众在聊天中选择职业时，小型选择画面会扫过几个头像并停在其战士上。","チャットで誰かがクラスを選ぶと、小さな選択画面がいくつかの顔を巡り、そのファイターで止まります。","Quando alguém do chat escolhe uma classe, um seletor pequeno passa por vários rostos e para no lutador dessa pessoa.","Quando qualcuno in chat sceglie una classe, un piccolo selettore passa su vari volti e si ferma sul suo lottatore."],
 spotlight:["Pone en grande el nombre de quien comenta, regala o comparte.","Shows the name of whoever comments, sends gifts or shares in large letters.","Affiche en grand le nom de qui commente, offre ou partage.","Zeigt den Namen von allen, die kommentieren, schenken oder teilen, groß an.","放大显示评论、送礼或分享者的名字。","コメント、ギフト、シェアをした人の名前を大きく表示します。","Mostra em destaque o nome de quem comenta, presenteia ou compartilha.","Mostra in grande il nome di chi commenta, regala o condivide."],
 camera:["Durante el combate, la vista vertical enfoca un momento a quien manda regalos o comparte.","During combat, the vertical view briefly focuses on whoever sends gifts or shares.","Pendant le combat, la vue verticale cadre un instant qui offre ou partage.","Im Kampf zeigt die vertikale Ansicht kurz, wer schenkt oder teilt.","战斗中，竖屏画面会短暂聚焦送礼或分享的人。","戦闘中、縦画面がギフトやシェアをした人を少しの間映します。","Durante o combate, a visão vertical foca por um momento quem envia presentes ou compartilha.","Durante il combattimento la vista verticale inquadra per un attimo chi regala o condivide."],
 zoom:["Las dos vistas se acercan solas en un ultra, un golpe que saca a alguien, el K.O. final y la caída del jefe.","Both views move in on their own for an ultra, a hit that sends someone out, the final K.O. and the fall of the boss.","Les deux vues se rapprochent seules pour un ultra, un coup qui éjecte quelqu’un, le K.O. final et la chute du boss.","Beide Ansichten zoomen von selbst bei einem Ultra, einem Schlag, der jemanden hinauswirft, beim letzten K.O. und beim Fall des Bosses.","出现奥义、把人击出场外、最后一次K.O.和首领倒下时，两个画面会自动拉近。","ウルトラ、場外への一撃、最後のK.O.、ボスが倒れる瞬間に、両方の画面が自動で寄ります。","As duas visões se aproximam sozinhas em um ultra, um golpe que tira alguém, o K.O. final e a queda do chefe.","Le due viste si avvicinano da sole per un ultra, un colpo che butta fuori qualcuno, il K.O. finale e la caduta del boss."],
 welcome:["Saluda en la cinta a quien entra al LIVE. Necesita la cinta de avisos y TikTok conectado.","Greets people who join the LIVE in the ticker. Needs the ticker and TikTok connected.","Salue dans le bandeau qui rejoint le LIVE. Nécessite le bandeau et TikTok connecté.","Begrüßt Neuankömmlinge im LIVE im Laufband. Braucht das Laufband und verbundenes TikTok.","在横幅中欢迎进入直播间的人。需要开启横幅并连接 TikTok。","LIVE に来た人を帯であいさつします。お知らせ帯と TikTok 接続が必要です。","Cumprimenta na faixa quem entra na LIVE. Precisa da faixa de avisos e do TikTok conectado.","Saluta nella barra chi entra nella LIVE. Servono la barra avvisi e TikTok collegato."],
 lobbySeconds:["Cuántos segundos espera la sala antes de empezar la ronda (de 5 a 300).","How many seconds the lobby waits before the round starts (5 to 300).","Secondes d’attente du lobby avant la manche (5 à 300).","Wie viele Sekunden die Lobby vor der Runde wartet (5 bis 300).","开始回合前大厅等待的秒数（5 到 300）。","ラウンド開始前にロビーで待つ秒数（5〜300）。","Quantos segundos a sala espera antes da rodada (de 5 a 300).","Quanti secondi aspetta la sala prima del round (da 5 a 300)."],
 victorySeconds:["Cuántos segundos se muestra al campeón antes de volver a la sala (de 5 a 60).","How many seconds the champion is shown before returning to the lobby (5 to 60).","Secondes d’affichage du champion avant le retour au lobby (5 à 60).","Wie viele Sekunden der Champion gezeigt wird, bevor es zur Lobby geht (5 bis 60).","返回大厅前展示冠军的秒数（5 到 60）。","ロビーに戻る前にチャンピオンを表示する秒数（5〜60）。","Quantos segundos o campeão aparece antes de voltar à sala (de 5 a 60).","Quanti secondi si mostra il campione prima di tornare alla sala (da 5 a 60)."],
 top:["Muestra el Top de la noche con quienes más destacan en la sesión.","Shows the night's Top with the standout players of the session.","Affiche le Top de la soirée avec les meilleurs de la session.","Zeigt die Top-Liste des Abends mit den Besten der Sitzung.","显示今晚榜单，列出本场最突出的玩家。","今夜のトップ（セッションで活躍した人）を表示します。","Mostra o Top da noite com quem mais se destaca na sessão.","Mostra la Top della serata con chi si distingue di più nella sessione."],
 crown:["El campeón lleva corona y suma racha; quien lo derrota gana 300 puntos extra.","The champion wears a crown and builds a streak; whoever beats them gets 300 bonus points.","Le champion porte une couronne et cumule une série ; qui le bat gagne 300 points bonus.","Der Champion trägt eine Krone und baut eine Serie auf; wer ihn besiegt, bekommt 300 Bonuspunkte.","冠军戴上王冠并累计连胜；击败冠军者额外获得 300 分。","チャンピオンは王冠をかぶり連勝を重ねます。倒した人は 300 ポイント追加。","O campeão usa coroa e soma sequência; quem o derrota ganha 300 pontos extras.","Il campione porta la corona e accumula serie; chi lo batte guadagna 300 punti extra."],
 hype:["Los taps del público llenan una barra común; al llenarse, todos los que siguen en pie recargan su energía.","Audience taps fill a shared bar; when it's full, everyone still standing gets full energy.","Les taps du public remplissent une barre commune ; une fois pleine, tous ceux encore debout rechargent leur énergie.","Taps des Publikums füllen einen gemeinsamen Balken; ist er voll, laden alle, die noch stehen, ihre Energie auf.","观众点赞填满共享进度条；满了后，所有存活者能量回满。","観客のタップで共通バーがたまり、満タンになると生き残り全員のエネルギーが回復します。","Os taps do público enchem uma barra comum; quando enche, todos que seguem de pé recarregam a energia.","I tap del pubblico riempiono una barra comune; quando è piena, tutti quelli ancora in piedi ricaricano l’energia."],
 vote:["En la sala, el público vota con 1 o 2 la regla especial de la próxima ronda.","In the lobby, the audience votes 1 or 2 for the next round's special rule.","Dans le lobby, le public vote 1 ou 2 pour la règle spéciale de la prochaine manche.","In der Lobby stimmt das Publikum mit 1 oder 2 über die Sonderregel der nächsten Runde ab.","在大厅中，观众用 1 或 2 投票决定下一轮的特殊规则。","ロビーで観客が 1 か 2 で次のラウンドの特別ルールを投票します。","Na sala, o público vota com 1 ou 2 a regra especial da próxima rodada.","Nella sala il pubblico vota con 1 o 2 la regola speciale del prossimo round."],
 hypeGoal:["Cuántos taps hacen falta para llenar la barra colectiva.","How many taps it takes to fill the shared bar.","Nombre de taps nécessaires pour remplir la barre commune.","Wie viele Taps nötig sind, um den gemeinsamen Balken zu füllen.","填满共享进度条所需的点赞数。","共通バーを満タンにするのに必要なタップ数。","Quantos taps são necessários para encher a barra coletiva.","Quanti tap servono per riempire la barra comune."],
 teams:["Divide al público en Rojos y Azules; cada bando suma puntos con sus luchadores.","Splits the audience into Reds and Blues; each side scores points with its fighters.","Divise le public en Rouges et Bleus ; chaque camp marque des points avec ses combattants.","Teilt das Publikum in Rote und Blaue; jede Seite sammelt Punkte mit ihren Kämpfern.","把观众分为红队和蓝队；各队靠自己的战士得分。","観客を赤と青に分け、それぞれのファイターでポイントを稼ぎます。","Divide o público em Vermelhos e Azuis; cada lado soma pontos com seus lutadores.","Divide il pubblico in Rossi e Blu; ogni squadra fa punti con i suoi lottatori."],
 season:["Agrupa varias rondas en una temporada que termina con una gran final.","Groups several rounds into a season that ends with a grand final.","Regroupe plusieurs manches en une saison qui se termine par une grande finale.","Fasst mehrere Runden zu einer Saison mit großem Finale zusammen.","把多轮组成一个赛季，最后进行总决赛。","複数ラウンドをまとめたシーズンで、最後にグランドファイナルがあります。","Agrupa várias rodadas em uma temporada que termina com uma grande final.","Raggruppa più round in una stagione che finisce con una grande finale."],
 ranks:["Premia los minutos activos con rangos, apariencias y premios sorpresa.","Rewards active minutes with ranks, looks and surprise prizes.","Récompense les minutes actives avec des rangs, des apparences et des prix surprises.","Belohnt aktive Minuten mit Rängen, Looks und Überraschungspreisen.","用段位、外观和惊喜奖励回馈活跃分钟。","アクティブな時間に応じてランク、見た目、サプライズ賞を与えます。","Premia os minutos ativos com patentes, visuais e prêmios surpresa.","Premia i minuti attivi con gradi, aspetti e premi a sorpresa."],
 seasonRounds:["Cuántas rondas dura cada temporada antes de la gran final.","How many rounds each season lasts before the grand final.","Nombre de manches par saison avant la grande finale.","Wie viele Runden jede Saison vor dem großen Finale dauert.","每个赛季在总决赛前的回合数。","グランドファイナルまでの各シーズンのラウンド数。","Quantas rodadas dura cada temporada antes da grande final.","Quanti round dura ogni stagione prima della grande finale."],
 report:["Descarga un archivo CSV con los datos de la sesión: público, rondas y jugadores.","Downloads a CSV file with the session data: audience, rounds and players.","Télécharge un fichier CSV avec les données de la session : public, manches et joueurs.","Lädt eine CSV-Datei mit den Sitzungsdaten herunter: Publikum, Runden und Spieler.","下载包含本场数据（观众、回合、玩家）的 CSV 文件。","セッションのデータ（観客、ラウンド、プレイヤー）を CSV で保存します。","Baixa um arquivo CSV com os dados da sessão: público, rodadas e jogadores.","Scarica un file CSV con i dati della sessione: pubblico, round e giocatori."],
 resetSession:["Borra el Top, la temporada, los bandos y el informe para empezar de cero.","Clears the Top, season, teams and report to start from scratch.","Efface le Top, la saison, les camps et le rapport pour repartir de zéro.","Löscht Top-Liste, Saison, Teams und Bericht für einen Neustart.","清空榜单、赛季、阵营和报告，从头开始。","トップ、シーズン、チーム、レポートを消して最初からにします。","Apaga o Top, a temporada, os lados e o relatório para começar do zero.","Cancella Top, stagione, squadre e report per ripartire da zero."],
 autoRate:["Cada cuánto escriben y actúan los espectadores simulados (bots).","How often the simulated viewers (bots) write and act.","Fréquence à laquelle les spectateurs simulés (bots) écrivent et agissent.","Wie oft die simulierten Zuschauer (Bots) schreiben und handeln.","模拟观众（机器人）发言和行动的频率。","シミュレーションの視聴者（ボット）が書き込み、行動する頻度。","Com que frequência os espectadores simulados (bots) escrevem e agem.","Ogni quanto scrivono e agiscono gli spettatori simulati (bot)."],
 socialBoost:["Cuánto pesa el público: multiplica la energía y los efectos que dan comentarios, likes y regalos.","How much the audience counts: multiplies the energy and effects from comments, likes and gifts.","Poids du public : multiplie l’énergie et les effets des commentaires, likes et cadeaux.","Wie stark das Publikum wirkt: multipliziert Energie und Effekte aus Kommentaren, Likes und Geschenken.","观众影响力：放大评论、点赞和礼物带来的能量与效果。","観客の影響の強さ：コメント、いいね、ギフトによるエネルギーと効果を倍増します。","Quanto pesa o público: multiplica a energia e os efeitos de comentários, curtidas e presentes.","Quanto conta il pubblico: moltiplica energia ed effetti di commenti, like e regali."],
 chatRetention:["Cuántos mensajes se guardan en la lista del chat antes de borrar los más viejos.","How many messages the chat list keeps before removing the oldest.","Nombre de messages gardés dans le chat avant de supprimer les plus anciens.","Wie viele Nachrichten die Chatliste behält, bevor die ältesten gelöscht werden.","聊天列表保留的消息数，超过后删除最早的。","古いものを消す前にチャット欄に残すメッセージ数。","Quantas mensagens a lista do chat guarda antes de apagar as mais antigas.","Quanti messaggi tiene la chat prima di cancellare i più vecchi."],
 clearChat:["Vacía la lista de mensajes del chat. No cambia la partida.","Empties the chat message list. It doesn't change the match.","Vide la liste des messages du chat. Ne change pas la partie.","Leert die Chatliste. Ändert nichts an der Partie.","清空聊天消息列表，不影响对局。","チャット欄を空にします。試合には影響しません。","Esvazia a lista de mensagens do chat. Não muda a partida.","Svuota l’elenco dei messaggi della chat. Non cambia la partita."],
 autoChat:["Enciende o apaga el chat simulado. Apagado, los bots no escriben ni entran solos; tu botón «+1» sigue funcionando.","Turns the simulated chat on or off. When off, bots neither write nor join by themselves; your “+1” button still works.","Active ou coupe le chat simulé. Coupé, les bots n’écrivent pas et n’entrent pas seuls ; ton bouton « +1 » marche toujours.","Schaltet den simulierten Chat an oder aus. Ausgeschaltet schreiben Bots nicht und kommen nicht von selbst; dein Knopf „+1“ geht weiter.","开启或关闭模拟聊天。关闭后机器人不会发言，也不会自行加入；你的“+1”按钮仍然有效。","疑似チャットをオン・オフします。オフの間、ボットは書き込まず自分では参加しません。「+1」ボタンは使えます。","Liga ou desliga o chat simulado. Desligado, os bots não escrevem nem entram sozinhos; seu botão “+1” continua funcionando.","Attiva o disattiva la chat simulata. Se è spenta, i bot non scrivono e non entrano da soli; il tuo pulsante «+1» funziona ancora."],
 views:["Qué ves en tu pantalla mientras preparas: las dos vistas, solo la horizontal o solo la vertical.","What you see on your screen while preparing: both views, only horizontal or only vertical.","Ce que vous voyez à l’écran pendant la préparation : les deux vues, seulement l’horizontale ou la verticale.","Was du beim Vorbereiten siehst: beide Ansichten, nur horizontal oder nur vertikal.","准备时你屏幕上显示的内容：两个画面、只显示横屏或只显示竖屏。","準備中に画面に表示するもの：両方、横のみ、縦のみ。","O que você vê na tela enquanto prepara: as duas visões, só a horizontal ou só a vertical.","Cosa vedi sullo schermo durante la preparazione: entrambe le viste, solo orizzontale o solo verticale."],
 obsReset:["Vuelve la calibración de OBS a sus valores iniciales.","Puts the OBS calibration back to its starting values.","Remet la calibration OBS à ses valeurs initiales.","Setzt die OBS-Kalibrierung auf die Anfangswerte zurück.","将 OBS 校准恢复为初始值。","OBS の調整を初期値に戻します。","Volta a calibração do OBS aos valores iniciais.","Riporta la calibrazione OBS ai valori iniziali."],
 obsFormat:["Proporción del marco vertical en Modo Stream y OBS. 9:16 no deja márgenes.","Shape of the vertical frame in Stream Mode and OBS. 9:16 leaves no margins.","Format du cadre vertical en mode Stream et dans OBS. 9:16 ne laisse pas de marges.","Format des vertikalen Rahmens im Stream-Modus und in OBS. 9:16 ohne Ränder.","直播模式和 OBS 中竖屏画框的比例。9:16 没有边距。","ストリームモードと OBS での縦枠の比率。9:16 は余白なし。","Proporção do quadro vertical no Modo Stream e no OBS. 9:16 não deixa margens.","Proporzione della cornice verticale in Modalità Stream e in OBS. 9:16 non lascia margini."],
 obsOffset:["Mueve la vista vertical a la izquierda o a la derecha para que calce con tu recorte en OBS.","Moves the vertical view left or right so it matches your crop in OBS.","Déplace la vue verticale à gauche ou à droite pour l’aligner sur votre recadrage OBS.","Verschiebt die vertikale Ansicht nach links oder rechts, passend zu deinem OBS-Zuschnitt.","左右移动竖屏画面，使其与 OBS 裁剪对齐。","OBS の切り抜きに合うよう縦画面を左右に動かします。","Move a visão vertical para a esquerda ou a direita para encaixar no seu recorte do OBS.","Sposta la vista verticale a sinistra o a destra per allinearla al ritaglio in OBS."],
 obsCenter:["Vuelve la vista vertical al centro (0 px).","Puts the vertical view back in the center (0 px).","Recentre la vue verticale (0 px).","Setzt die vertikale Ansicht wieder in die Mitte (0 px).","把竖屏画面移回中间（0 px）。","縦画面を中央（0 px）に戻します。","Volta a visão vertical para o centro (0 px).","Riporta la vista verticale al centro (0 px)."],
 obsExact:["Escribe la posición horizontal exacta de la vista vertical, en píxeles.","Type the exact horizontal position of the vertical view, in pixels.","Saisissez la position horizontale exacte de la vue verticale, en pixels.","Gib die genaue horizontale Position der vertikalen Ansicht in Pixeln ein.","输入竖屏画面的精确水平位置（像素）。","縦画面の正確な横位置をピクセルで入力します。","Digite a posição horizontal exata da visão vertical, em pixels.","Scrivi la posizione orizzontale esatta della vista verticale, in pixel."],
 obsFooter:["Espacio libre abajo en la vista 16:9 para las herramientas de tu transmisión.","Free space at the bottom of the 16:9 view for your streaming tools.","Espace libre en bas de la vue 16:9 pour vos outils de diffusion.","Freier Platz unten in der 16:9-Ansicht für deine Streaming-Werkzeuge.","16:9 画面底部为直播工具留出的空间。","配信ツール用に 16:9 画面の下に空ける余白。","Espaço livre embaixo na visão 16:9 para as ferramentas da sua transmissão.","Spazio libero in basso nella vista 16:9 per gli strumenti della diretta."],
 names:["Muestra u oculta el nombre sobre cada luchador.","Shows or hides the name above each fighter.","Affiche ou masque le nom au-dessus de chaque combattant.","Zeigt oder verbirgt den Namen über jedem Kämpfer.","显示或隐藏每位战士头上的名字。","各ファイターの頭上の名前を表示・非表示にします。","Mostra ou oculta o nome acima de cada lutador.","Mostra o nasconde il nome sopra ogni lottatore."],
 simNames:["También muestra el nombre de los bots.","Also shows the bots' names.","Affiche aussi le nom des bots.","Zeigt auch die Namen der Bots.","也显示机器人的名字。","ボットの名前も表示します。","Também mostra o nome dos bots.","Mostra anche il nome dei bot."],
 hpBars:["Muestra u oculta la barra de vida sobre cada luchador.","Shows or hides the health bar above each fighter.","Affiche ou masque la barre de vie au-dessus de chaque combattant.","Zeigt oder verbirgt den Lebensbalken über jedem Kämpfer.","显示或隐藏每位战士头上的生命条。","各ファイターの頭上の体力バーを表示・非表示にします。","Mostra ou oculta a barra de vida acima de cada lutador.","Mostra o nasconde la barra della vita sopra ogni lottatore."],
 simHp:["También muestra la barra de vida de los bots.","Also shows the bots' health bars.","Affiche aussi la barre de vie des bots.","Zeigt auch die Lebensbalken der Bots.","也显示机器人的生命条。","ボットの体力バーも表示します。","Também mostra a barra de vida dos bots.","Mostra anche la barra della vita dei bot."],
 energyBars:["Muestra la barra de energía sobre cada jugador.","Shows the energy bar above each player.","Affiche la barre d’énergie au-dessus de chaque joueur.","Zeigt den Energiebalken über jedem Spieler.","在每位玩家头上显示能量条。","各プレイヤーの頭上にエネルギーバーを表示します。","Mostra a barra de energia acima de cada jogador.","Mostra la barra dell’energia sopra ogni giocatore."],
 simEnergy:["También muestra la energía de los bots.","Also shows the bots' energy.","Affiche aussi l’énergie des bots.","Zeigt auch die Energie der Bots.","也显示机器人的能量。","ボットのエネルギーも表示します。","Também mostra a energia dos bots.","Mostra anche l’energia dei bot."],
 numbers:["Muestra con números flotantes cuánto daño o curación hace cada golpe.","Shows floating numbers for the damage or healing of each hit.","Affiche des nombres flottants pour les dégâts ou soins de chaque coup.","Zeigt schwebende Zahlen für Schaden oder Heilung jedes Treffers.","用浮动数字显示每次攻击的伤害或治疗量。","各攻撃のダメージや回復を浮かぶ数字で表示します。","Mostra com números flutuantes quanto dano ou cura cada golpe causa.","Mostra con numeri fluttuanti il danno o la cura di ogni colpo."],
 powerText:["Muestra el nombre del poder cuando alguien lo lanza. Apagado, solo queda su ícono.","Shows the power's name when someone uses it. Off, only its icon remains.","Affiche le nom du pouvoir quand quelqu’un le lance. Désactivé, seule son icône reste.","Zeigt den Namen der Kraft, wenn jemand sie einsetzt. Aus: nur das Symbol bleibt.","有人发动能力时显示其名称。关闭后只保留图标。","能力を使ったときに名前を表示します。オフならアイコンだけ。","Mostra o nome do poder quando alguém o lança. Desligado, fica só o ícone.","Mostra il nome del potere quando qualcuno lo lancia. Disattivo, resta solo l’icona."],
 eventIcons:["Agrega íconos a los avisos que salen en la arena. Apagado, solo se ven las palabras.","Adds icons to the alerts shown in the arena. Off, only the words are shown.","Ajoute des icônes aux annonces dans l’arène. Désactivé, seuls les mots restent.","Fügt den Meldungen in der Arena Symbole hinzu. Aus: nur die Wörter.","为竞技场中的提示加上图标。关闭后只显示文字。","アリーナのお知らせにアイコンを付けます。オフなら文字だけ。","Adiciona ícones aos avisos que aparecem na arena. Desligado, só aparecem as palavras.","Aggiunge icone agli avvisi nell’arena. Disattivo, restano solo le parole."],
 statusIcons:["Muestra sobre la cabeza íconos de los efectos que tiene cada luchador.","Shows icons above the head for the effects each fighter has.","Affiche au-dessus de la tête les icônes des effets de chaque combattant.","Zeigt über dem Kopf Symbole für die Effekte jedes Kämpfers.","在头顶显示每位战士身上效果的图标。","各ファイターにかかっている効果のアイコンを頭上に表示します。","Mostra acima da cabeça ícones dos efeitos de cada lutador.","Mostra sopra la testa le icone degli effetti di ogni lottatore."],
 hudOpacity:["Qué tan visibles son los textos y barras del juego en las dos vistas. 100 % se ve del todo.","How visible the game's texts and bars are in both views. 100% is fully visible.","Visibilité des textes et barres du jeu dans les deux vues. 100 % = entièrement visible.","Wie sichtbar Texte und Balken des Spiels in beiden Ansichten sind. 100 % ist voll sichtbar.","两个画面中游戏文字和条的可见度。100% 为完全可见。","両方の画面でのゲームの文字やバーの見え方。100 % で完全表示。","Quão visíveis são os textos e barras do jogo nas duas visões. 100 % aparece por completo.","Quanto sono visibili testi e barre del gioco nelle due viste. 100 % è del tutto visibile."],
 shake:["Cuánto tiembla la cámara con los golpes fuertes. 0 % la deja quieta.","How much the camera shakes on strong hits. 0% keeps it still.","Tremblement de la caméra sur les coups forts. 0 % la laisse immobile.","Wie stark die Kamera bei harten Treffern wackelt. 0 % hält sie ruhig.","重击时镜头的震动程度。0% 为不震动。","強い攻撃でのカメラの揺れ。0 % で揺れません。","Quanto a câmera treme com golpes fortes. 0 % a deixa parada.","Quanto trema la telecamera con i colpi forti. 0 % la lascia ferma."],
 quality:["Cantidad de chispas y efectos. Rendimiento ayuda en equipos lentos; las capturas siguen en Full HD.","Amount of sparks and effects. Performance helps on slow devices; captures stay Full HD.","Quantité d’étincelles et d’effets. Performance aide sur les appareils lents ; les captures restent en Full HD.","Menge an Funken und Effekten. Leistung hilft auf langsamen Geräten; Aufnahmen bleiben Full HD.","火花和特效的数量。性能模式适合较慢的设备；画面输出仍为全高清。","火花やエフェクトの量。パフォーマンスは遅い機器向け。キャプチャはフル HD のまま。","Quantidade de faíscas e efeitos. Desempenho ajuda em aparelhos lentos; as capturas seguem em Full HD.","Quantità di scintille ed effetti. Prestazioni aiuta sui dispositivi lenti; le catture restano in Full HD."],
 fps:["Cuadros por segundo máximos. 30 gasta menos; 60 se ve más fluido.","Maximum frames per second. 30 uses less power; 60 looks smoother.","Images par seconde maximum. 30 consomme moins ; 60 est plus fluide.","Maximale Bilder pro Sekunde. 30 spart Leistung, 60 wirkt flüssiger.","最大帧率。30 更省电，60 更流畅。","最大フレームレート。30 は省電力、60 はなめらか。","Quadros por segundo máximos. 30 gasta menos; 60 fica mais fluido.","Fotogrammi al secondo massimi. 30 consuma meno; 60 è più fluido."],
 workspace:["Devuelve los paneles de este modo a su lugar. No toca la partida ni la calibración de OBS.","Puts this mode's panels back in place. It doesn't touch the match or the OBS calibration.","Remet les panneaux de ce mode en place. Ne touche ni la partie ni la calibration OBS.","Setzt die Panels dieses Modus zurück. Partie und OBS-Kalibrierung bleiben.","把此模式的面板恢复原位，不影响对局和 OBS 校准。","このモードのパネルを元の位置に戻します。試合と OBS の調整はそのまま。","Volta os painéis deste modo ao lugar. Não mexe na partida nem na calibração do OBS.","Rimette a posto i pannelli di questa modalità. Non tocca la partita né la calibrazione OBS."],
 language:["Idioma de los menús y textos del juego.","Language of the game's menus and texts.","Langue des menus et textes du jeu.","Sprache der Menüs und Texte des Spiels.","游戏菜单和文字的语言。","ゲームのメニューと文字の言語。","Idioma dos menus e textos do jogo.","Lingua dei menu e dei testi del gioco."],
 sound:["Activa o silencia todo el sonido del juego.","Turns all game sound on or off.","Active ou coupe tout le son du jeu.","Schaltet den gesamten Spielton an oder aus.","开启或关闭游戏全部声音。","ゲームの音をすべてオン・オフします。","Liga ou silencia todo o som do jogo.","Attiva o silenzia tutto l’audio del gioco."],
 volume:["Volumen de todo: efectos, música y narrador.","Volume of everything: effects, music and narrator.","Volume de tout : effets, musique et narrateur.","Lautstärke von allem: Effekte, Musik und Sprecher.","音效、音乐和解说的总音量。","効果音・音楽・実況すべての音量。","Volume de tudo: efeitos, música e narrador.","Volume di tutto: effetti, musica e narratore."],
 sfx:["Volumen de golpes, saltos y poderes.","Volume of hits, jumps and powers.","Volume des coups, sauts et pouvoirs.","Lautstärke von Treffern, Sprüngen und Spezialangriffen.","打击、跳跃和技能的音量。","打撃・ジャンプ・必殺技の音量。","Volume de golpes, saltos e poderes.","Volume di colpi, salti e poteri."],
 music:["Volumen de la música de fondo.","Volume of the background music.","Volume de la musique de fond.","Lautstärke der Hintergrundmusik.","背景音乐的音量。","BGM の音量。","Volume da música de fundo.","Volume della musica di sottofondo."],
 resetRuntime:["Vuelve a lo normal especiales, pausa, calidad, FPS, preferencias de clase, volumen y opacidad. No borra la partida.","Resets specials, pause, quality, FPS, class preferences, volume and opacity. The match is kept.","Rétablit spéciaux, pause, qualité, FPS, préférences de classe, volume et opacité. La partie est conservée.","Setzt Spezialangriffe, Pause, Qualität, FPS, Klassenvorlieben, Lautstärke und Deckkraft zurück. Die Partie bleibt.","将必杀技、暂停、画质、帧率、职业偏好、音量和不透明度恢复默认，不清除对局。","必殺技、一時停止、画質、FPS、クラスの優先、音量、不透明度を標準に戻します。試合は消えません。","Volta ao normal especiais, pausa, qualidade, FPS, preferências de classe, volume e opacidade. Não apaga a partida.","Ripristina speciali, pausa, qualità, FPS, preferenze di classe, volume e opacità. La partita resta."],
 diagnostics:["Guarda un archivo con datos técnicos de rendimiento y ajustes, por si hay que revisar un problema.","Saves a file with technical performance and settings data, in case a problem needs checking.","Enregistre un fichier de données techniques (performances et réglages) pour analyser un problème.","Speichert eine Datei mit technischen Leistungs- und Einstellungsdaten, falls ein Problem geprüft werden muss.","保存包含性能和设置技术数据的文件，便于排查问题。","問題を調べるための性能と設定の技術データをファイルに保存します。","Salva um arquivo com dados técnicos de desempenho e ajustes, caso seja preciso revisar um problema.","Salva un file con dati tecnici di prestazioni e impostazioni, nel caso serva controllare un problema."],
 touch:["Joystick: un stick y botones en pantalla. Táctil: te mueves y atacas con toques y deslizamientos.","Joystick: an on-screen stick and buttons. Touch: you move and attack with taps and swipes.","Joystick : un stick et des boutons à l’écran. Tactile : on se déplace et attaque avec des touches et glissements.","Joystick: Stick und Tasten auf dem Bildschirm. Touch: Bewegen und Angreifen mit Tippen und Wischen.","摇杆：屏幕上的摇杆和按钮。触控：用点击和滑动来移动和攻击。","ジョイスティック：画面のスティックとボタン。タッチ：タップとスワイプで移動と攻撃。","Joystick: um direcional e botões na tela. Toque: você se move e ataca com toques e deslizes.","Joystick: stick e pulsanti a schermo. Touch: ti muovi e attacchi con tocchi e scorrimenti."],
 vibration:["Vibra un poco al tocar los controles y el mando vibra con los golpes. En iPhone la pantalla no vibra.", "Vibrates a little when you touch the controls, and the controller shakes with the hits. On iPhone the screen can't vibrate.", "Vibre légèrement quand on touche les commandes, et la manette vibre avec les coups. Sur iPhone, l'écran ne vibre pas.", "Vibriert kurz beim Berühren der Steuerung, und der Controller vibriert bei Treffern. Auf dem iPhone vibriert der Bildschirm nicht.", "触碰操作时轻微振动，手柄会随打击振动。iPhone 屏幕不支持振动。", "操作に触れると軽く振動し、コントローラーは攻撃に合わせて振動します。iPhone の画面は振動しません。", "Vibra um pouco ao tocar os controles, e o controle vibra com os golpes. No iPhone a tela não vibra.", "Vibra un po’ quando tocchi i comandi, e il controller vibra con i colpi. Su iPhone lo schermo non vibra."],
 keyBinds:["Cambia la tecla de cada movimiento. Si la tecla ya se usaba, las dos se intercambian. Cada modo de teclado guarda las suyas.", "Change the key of each move. If the key was already in use, the two swap. Each keyboard mode keeps its own.", "Change la touche de chaque mouvement. Si elle servait déjà, les deux s'échangent. Chaque mode de clavier garde les siennes.", "Ändere die Taste jeder Aktion. War sie schon belegt, tauschen beide. Jeder Tastaturmodus merkt sich seine eigenen.", "更改每个动作的按键。若按键已被占用，两者会互换。每种键盘模式各自保存。", "動作ごとのキーを変更します。使用中のキーなら入れ替わります。キーボードの方式ごとに保存されます。", "Muda a tecla de cada movimento. Se a tecla já era usada, as duas trocam. Cada modo de teclado guarda as suas.", "Cambia il tasto di ogni mossa. Se era già in uso, i due si scambiano. Ogni modalità di tastiera conserva i suoi."],
 padBinds:["Cambia los botones del mando. El stick derecho siempre golpea hacia donde lo mueves, y Start pausa.", "Change the controller buttons. The right stick always hits where you push it, and Start pauses.", "Change les boutons de la manette. Le stick droit frappe toujours où tu le pousses, et Start met en pause.", "Ändere die Knöpfe des Controllers. Der rechte Stick schlägt immer dorthin, wohin du ihn drückst, und Start pausiert.", "更改手柄按钮。右摇杆始终朝推动方向攻击，Start 为暂停。", "コントローラーのボタンを変更します。右スティックは常に倒した方向を攻撃し、Start はポーズです。", "Muda os botões do controle. O analógico direito sempre golpeia para onde você move, e Start pausa.", "Cambia i pulsanti del controller. La levetta destra colpisce sempre dove la muovi, e Start mette in pausa."],
 resolution:["Calidad de imagen. Ahorro va más fluido y gasta menos batería; Detalle se ve más nítido.","Image quality. Saver runs smoother and uses less battery; Detail looks sharper.","Qualité d’image. Économie est plus fluide et consomme moins ; Détail est plus net.","Bildqualität. Sparen läuft flüssiger und spart Akku; Detail ist schärfer.","画面质量。省电更流畅、更省电；细节更清晰。","画質。節約はなめらかで電池が長持ち、詳細はくっきり。","Qualidade da imagem. Economia roda mais fluido e gasta menos bateria; Detalhe fica mais nítido.","Qualità dell’immagine. Risparmio è più fluido e consuma meno; Dettaglio è più nitido."],
 botsAttack:["Pelean: los bots atacan solos. Quietos: no persiguen ni saltan, pero el empuje y la gravedad siguen.","Fight: bots attack on their own. Still: they don't chase or jump, but knockback and gravity still apply.","Combattent : les bots attaquent seuls. Immobiles : ils ne poursuivent ni ne sautent, mais recul et gravité restent.","Kämpfen: Bots greifen selbst an. Still: kein Verfolgen oder Springen, Rückstoß und Schwerkraft bleiben.","战斗：机器人会自己攻击。静止：不追击也不跳跃，但击退和重力仍然有效。","戦う：ボットが自分で攻撃。静止：追いかけもジャンプもしませんが、吹っ飛びと重力は有効。","Lutam: os bots atacam sozinhos. Parados: não perseguem nem pulam, mas o empurrão e a gravidade continuam.","Combattono: i bot attaccano da soli. Fermi: non inseguono né saltano, ma spinta e gravità restano."],
 narratorVoice:["Cambia la voz con un archivo .arenavoz o con audios que lleven el nombre del momento, como ko.mp3.","Change the voice with an .arenavoz file or with audio named after the moment, such as ko.mp3.","Change la voix avec un fichier .arenavoz ou des audios nommés selon le moment, comme ko.mp3.","Ändere die Stimme mit einer .arenavoz-Datei oder Audios mit dem Namen des Moments, etwa ko.mp3.","用 .arenavoz 文件或以时刻命名的音频（如 ko.mp3）更换声音。",".arenavozファイルか、場面の名前を付けた音声（ko.mp3など）で声を変えられます。","Troque a voz com um arquivo .arenavoz ou áudios com o nome do momento, como ko.mp3.","Cambia la voce con un file .arenavoz o audio con il nome del momento, come ko.mp3."],
 narratorVolume:["Volumen de la voz del narrador, aparte de los efectos y la música.","Volume of the narrator's voice, apart from effects and music.","Volume de la voix du narrateur, à part des effets et de la musique.","Lautstärke der Erzählerstimme, getrennt von Effekten und Musik.","解说声音的音量，与音效和音乐分开。","実況の声の音量。効果音や音楽とは別です。","Volume da voz do narrador, separado dos efeitos e da música.","Volume della voce del narratore, separato da effetti e musica."],
 clearButtons:["Cuánto se ve la pelea a través del joystick y los botones. Al tocarlos se ven completos.","How much of the fight shows through the joystick and the buttons. They turn solid when touched.","Combien on voit le combat à travers le joystick et les boutons. Au toucher, ils sont pleins.","Wie viel vom Kampf durch Joystick und Tasten zu sehen ist. Beim Berühren sind sie voll sichtbar.","透过摇杆和按钮能看到多少战斗画面。触摸时会完全显示。","ジョイスティックとボタン越しに戦いがどれだけ見えるか。触れると完全に表示されます。","Quanto da luta aparece através do joystick e dos botões. Ao tocar, ficam inteiros.","Quanto si vede il combattimento attraverso joystick e pulsanti. Al tocco sono pieni."],
 narratorOn:["La voz que comenta la pelea.","The voice that comments on the fight.","La voix qui commente le combat.","Die Stimme, die den Kampf kommentiert.","解说战斗的声音。","バトルを実況する声。","A voz que comenta a luta.","La voce che commenta il combattimento."],
 narratorEcho:["Da eco a la voz del narrador, como en un estadio.","Adds echo to the narrator's voice, like in a stadium.","Ajoute de l'écho à la voix du narrateur, comme dans un stade.","Gibt der Erzählerstimme Hall wie im Stadion.","为解说声音加上体育场般的回声。","実況の声に、スタジアムのようなエコーをかけます。","Dá eco à voz do narrador, como em um estádio.","Dà eco alla voce del narratore, come in uno stadio."],
 narratorMega:["La voz del narrador suena como por un megáfono.","The narrator's voice sounds like it comes from a megaphone.","La voix du narrateur sonne comme dans un mégaphone.","Die Erzählerstimme klingt wie durch ein Megafon.","解说声音听起来像用喇叭喊话。","実況の声がメガホンを通したように聞こえます。","A voz do narrador soa como em um megafone.","La voce del narratore suona come da un megafono."],
 speechBubbles:["Lo que dicen los luchadores sale en un globo sobre ellos.","What the fighters say appears in a bubble above them.","Ce que disent les combattants apparaît dans une bulle au-dessus d'eux.","Was die Kämpfer sagen, steht in einer Blase über ihnen.","战士说的话会显示在头顶的气泡里。","ファイターの発言が頭上の吹き出しに出ます。","O que os lutadores dizem aparece em um balão sobre eles.","Quello che dicono i lottatori appare in un fumetto sopra di loro."],
 aimArrow:["La flecha junto a tu luchador que muestra hacia dónde irá la acción.","The arrow beside your fighter that shows where the action will go.","La flèche près de ton combattant qui montre où ira l'action.","Der Pfeil neben deinem Kämpfer zeigt, wohin die Aktion geht.","战士旁的箭头，指示动作的方向。","ファイターの横の矢印。アクションの向きを示します。","A seta ao lado do seu lutador que mostra para onde vai a ação.","La freccia accanto al tuo lottatore che mostra dove andrà l'azione."],
 flipSides:["Cambia los lados de la pantalla. Táctil: mueves con el pulgar derecho y golpeas con el izquierdo. Joystick: el joystick va a la derecha y los botones a la izquierda.","Swaps the sides of the screen. Touch: move with your right thumb and hit with your left. Joystick: the stick goes on the right and the buttons on the left.","Échange les côtés de l'écran. Tactile : bouge avec le pouce droit et frappe avec le gauche. Joystick : le stick passe à droite et les boutons à gauche.","Tauscht die Seiten des Bildschirms. Touch: mit dem rechten Daumen bewegen, mit dem linken schlagen. Joystick: Stick rechts, Tasten links.","交换屏幕两侧。触控：右拇指移动，左拇指攻击。摇杆：摇杆在右侧，按钮在左侧。","画面の左右を入れ替えます。タッチ：右の親指で移動、左の親指で攻撃。スティック：スティックが右、ボタンが左。","Troca os lados da tela. Toque: mova com o polegar direito e golpeie com o esquerdo. Joystick: o analógico vai para a direita e os botões para a esquerda.","Scambia i lati dello schermo. Tocco: muovi col pollice destro e colpisci col sinistro. Joystick: la levetta va a destra e i pulsanti a sinistra."],
 aimSlide:["Aprieta un botón, desliza y suelta. Directo: la acción sale hacia tu dedo. Resortera: al lado contrario. Apagado: apunta el joystick.","Press a button, slide and let go. Direct: the action goes toward your finger. Slingshot: the opposite way. Off: the joystick aims.","Appuie sur un bouton, glisse et relâche. Direct : l'action part vers ton doigt. Lance-pierre : à l'opposé. Désactivé : le joystick vise.","Taste drücken, ziehen und loslassen. Direkt: Die Aktion geht zum Finger. Schleuder: in die Gegenrichtung. Aus: Der Joystick zielt.","按住按钮，滑动后松开。直接：动作朝手指方向。弹弓：朝相反方向。关闭：用摇杆瞄准。","ボタンを押してスライドし、離します。ダイレクト：指の方向へ。パチンコ：反対の方向へ。オフ：スティックで狙います。","Aperte um botão, deslize e solte. Direto: a ação sai para o seu dedo. Estilingue: para o lado contrário. Desligado: o joystick mira.","Premi un pulsante, scorri e rilascia. Diretto: l'azione va verso il dito. Fionda: dalla parte opposta. Spento: mira il joystick."],
 cameraNear:["Encendido, la cámara de la Arena va cerca de tu luchador. Apagado, se ve la Arena entera.","On, the Arena camera stays close to your fighter. Off, you see the whole Arena.","Activé, la caméra de l'Arena reste près de ton combattant. Désactivé, on voit toute l'Arena.","An: Die Kamera der Arena bleibt nah an deinem Kämpfer. Aus: Du siehst die ganze Arena.","开启时，Arena 的镜头靠近你的战士。关闭时，可看到整个 Arena。","オンにすると、Arenaのカメラがあなたのファイターに寄ります。オフならArena全体が見えます。","Ligado, a câmera da Arena fica perto do seu lutador. Desligado, você vê a Arena inteira.","Acceso, la telecamera dell'Arena sta vicina al tuo lottatore. Spento, vedi tutta l'Arena."],
 arrangeButtons:["Mueve el joystick y los botones con el dedo y cambia su tamaño. Solo con joystick.","Move the joystick and the buttons with your finger and change their size. Joystick only.","Déplace le joystick et les boutons du doigt et change leur taille. Joystick uniquement.","Verschiebe Joystick und Tasten mit dem Finger und ändere ihre Größe. Nur mit Joystick.","用手指移动摇杆和按钮并改变大小。仅限摇杆模式。","ジョイスティックとボタンを指で動かし、大きさも変えられます。ジョイスティック操作のみ。","Mova o joystick e os botões com o dedo e mude o tamanho. Só com joystick.","Sposta il joystick e i pulsanti con il dito e cambia la dimensione. Solo con joystick."],
});
const ARENA_SETTINGS_HELP_TARGETS=Object.freeze([["join","#ruleBtn-3_lives","prev"],["countdown","#enableCountdownsToggle"],["duration","#matchDurationSelect"],["lives","#playerLivesSelect"],["pace","#paceBtn-1","prev"],["maxPlayers","#arenaMaxPlayers"],["classRule","#arenaClassRule"],["classNumbers","#arenaClassNumbers"],["powerMode","#arenaPowerMode"],["modeHeal","#arenaModeHeal"],["finisher","#arenaFinisher"],["maxHp","#arenaRuleMaxHp"],["damage","#arenaRuleDamage"],["knockback","#arenaRuleKnockback"],["movement","#arenaRuleMovement"],["energyRegen","#arenaRuleEnergyRegen"],["resetCombat","#arenaResetCombatRules","hover"],["streamer","#manualControlTitle","in"],["keyScheme","#arenaKeyScheme"],["presets","#arenaPresetsTitle","in"],["stage","#arenaFixedTitle","in"],["rotation","#arenaShowTitle","in"],["combatRules","#arenaCombatRulesCard>summary>h3","in"],["hud","#arenaHudInfoTitle","after"],["obs","#arenaObsCalibrationTitle","after"],["giftStreak","#arenaEngage_giftStreak"],["bubbles","#arenaEngage_bubbles"],["bossVote","#arenaEngage_bossVote"],["narrator_on","#arenaNarrator_on"],["narrator_show","#arenaNarrator_show"],["narrator_host","#arenaNarrator_host"],["narrator_chat","#arenaNarrator_chat"],["narrator_bots","#arenaNarrator_bots"],["narrator_echo","#arenaNarrator_echo"],["narrator_mega","#arenaNarrator_mega"],["narrator_fx","#arenaNarrator_engine"],["narrator_live","#arenaNarrator_rest"],["narrator_import","#arenaPackImport","after"],["specialSource","#arenaRuntime_specialSource"],["specialPolicy","#arenaRuntime_specialPolicy"],["pausePolicy","#arenaRuntime_pausePolicy"],["targeting","select[data-class-preference]"],["resetTargeting","#arenaResetClassPreferences","hover"],["balanceMode","#arenaBalanceMode"],["balanceProfile","#arenaBalanceProfile"],["balanceSample","#arenaBalanceEvidenceScenario"],["ticker","#arenaEngage_ticker"],["stands","#arenaEngage_stands"],["picker","#arenaEngage_picker"],["spotlight","#arenaEngage_spotlight"],["camera","#arenaEngage_camera"],["zoom","#arenaEngage_zoom"],["welcome","#arenaEngage_welcome"],["lobbySeconds","#arenaEngage_lobbySeconds"],["victorySeconds","#arenaEngage_victorySeconds"],["top","#arenaEngage_top"],["crown","#arenaEngage_crown"],["hype","#arenaEngage_hype"],["vote","#arenaEngage_vote"],["hypeGoal","#arenaEngage_hypeGoal"],["teams","#arenaEngage_teams"],["season","#arenaEngage_season"],["ranks","#arenaEngage_ranks"],["seasonRounds","#arenaEngage_seasonRounds"],["report","#arenaDownloadReport","hover"],["resetSession","#arenaResetSessionTop","hover"],["autoRate","#autoAudienceRateSettings"],["socialBoost","#socialBoostSettings"],["chatRetention","#chatRetentionSettings"],["clearChat","button[onclick=\"clearChatFeed()\"]","hover"],["autoChat","#btnAutoChatSettings","hover"],["views","#btnViewDual","prev"],["obsReset","#arenaObsResetCalibration","hover"],["obsFormat","#arenaObsVerticalFormat"],["obsOffset","#arenaObsVerticalOffsetLabel","in"],["obsCenter","#arenaObsCenterVertical","hover"],["obsExact","#arenaObsVerticalOffsetExact"],["obsFooter","#arenaObsFooterHeight"],["names","#showFighterNamesToggle"],["simNames","#showSimulatedFighterNamesToggle"],["hpBars","#showFighterHpBarsToggle"],["simHp","#showSimulatedFighterHpBarsToggle"],["energyBars","#showFighterEnergyBarsToggle"],["simEnergy","#showSimulatedFighterEnergyBarsToggle"],["numbers","#showCombatNumbersToggle"],["powerText","#showPowerTextToggle"],["eventIcons","#showEventIconsToggle"],["statusIcons","#showStatusIconsToggle"],["hudOpacity","#hudOpacityRange"],["shake","#arenaShakeRange"],["quality","#arenaRuntime_quality"],["fps","#arenaRuntime_renderFps"],["workspace","#arenaWorkspaceReset","hover"],["language","label[for=\"languageSelect\"]","in"],["sound","#btnAudioToggle","hover"],["volume","#arenaRuntime_masterVolume"],["sfx","#arenaRuntime_sfxVolume"],["music","#arenaRuntime_musicVolume"],["resetRuntime","#arenaResetRuntime","hover"],["diagnostics","#arenaExportDiagnostics","hover"]]);
const ARENA_SETTINGS_HELP_ROOTS='#settingsPauseModal,#arenaGameOptions,#arenaPortableSetup,#arenaGameAdvancedSheet,#arenaGameRoom';
// In Modo Juego the name of a setting opens its explanation, without an icon beside it.
const ARENA_SETTINGS_HELP_TAP='.arena-help-i,.arena-help-name';
let arenaSettingsHelpTip=null,arenaSettingsHelpAnchor=null,arenaSettingsHelpPinned=false,arenaSettingsHelpTimer=0,arenaSettingsHelpScanTimer=0;
const arenaSettingsHelpWatched=new WeakSet();
function arenaSettingsHelpText(key){
 const notes=(ARENA_SETTINGS_HELP_NOTES[key]||[]).map(selector=>document.querySelector(selector)?.textContent.trim());
 return [ARENA_SETTINGS_HELP[key]?.[arenaLanguageIndex()],ARENA_SETTINGS_HELP_LONG[key]?.(),...notes].filter(Boolean).join(' ');
}
// The search also finds a setting by what its "i" explains.
function arenaSettingsHelpMatches(section,query){return [...section.querySelectorAll('[data-arena-help]')].some(node=>arenaSettingsHelpText(node.dataset.arenaHelp).toLocaleLowerCase().includes(query));}
function arenaSettingsHelpPlace(control,mode){
 // Returns where the icon goes, next to the option's own label.
 if(mode==='in')return{parent:control,before:null};
 if(mode==='after')return{parent:control.parentElement,before:control.nextSibling}; // the text of these is rewritten whole
 if(mode==='prev'){const caption=control.parentElement?.previousElementSibling;return caption?{parent:caption,before:null}:null;}
 const label=control.closest('label');
 if(label){
  if(control.type==='checkbox'||control.type==='radio')return{parent:label,before:null};
  let last=null;
  for(const node of label.childNodes){
   if(node===control||(node.nodeType===1&&node.contains(control)))break;
   if(node.nodeType===1&&!node.classList.contains('arena-help-i'))last=node;
   else if(node.nodeType===3&&node.nodeValue.trim())last=node;
  }
  if(!last)return{parent:label,before:null};
  if(last.nodeType===1&&last.tagName!=='OUTPUT')return{parent:last,before:null};
  return{parent:label,before:last.nextSibling};
 }
 const row=control.closest('.arena-game-row');
 return row&&row.firstElementChild&&row.firstElementChild!==control?{parent:row.firstElementChild,before:null}:null;
}
function arenaSettingsHelpRow(icon){return icon.closest('label,.arena-game-row')||icon.parentElement?.parentElement||icon.parentElement;}
function ensureArenaSettingsHelp(){
 arenaSettingsHelpScanTimer=0;
 const roots=document.querySelectorAll(ARENA_SETTINGS_HELP_ROOTS);if(!roots.length)return;
 const lang=typeof currentLanguage==='string'?currentLanguage:'es';
 for(const root of roots){
  if(!arenaSettingsHelpWatched.has(root)&&typeof MutationObserver==='function'){
   arenaSettingsHelpWatched.add(root);
   // Language changes and refreshes can rewrite a label; put its icon back.
   new MutationObserver(scheduleArenaSettingsHelp).observe(root,{childList:true,subtree:true});
  }
  for(const [key,selector,mode] of ARENA_SETTINGS_HELP_TARGETS){
   for(const control of root.querySelectorAll(selector)){
    if(mode==='hover'){if(control.dataset.arenaHelp!==key)control.dataset.arenaHelp=key;continue;}
    let icon=control.arenaHelpIcon;
    if(!icon||!icon.isConnected){
     const place=arenaSettingsHelpPlace(control,mode);if(!place)continue;
     icon=document.createElement('button');icon.type='button';icon.className='arena-help-i';
     icon.dataset.arenaHelp=key;icon.setAttribute('data-no-translate','');icon.tabIndex=0;
     place.parent.insertBefore(icon,place.before);control.arenaHelpIcon=icon;
     const row=arenaSettingsHelpRow(icon);if(row&&!row.dataset.arenaHelpRow)row.dataset.arenaHelpRow=key;
    }
    if(icon.dataset.lang!==lang){icon.dataset.lang=lang;icon.setAttribute('aria-label','i: '+arenaSettingsHelpText(key));}
   }
  }
 }
}
function scheduleArenaSettingsHelp(){if(!arenaSettingsHelpScanTimer)arenaSettingsHelpScanTimer=setTimeout(ensureArenaSettingsHelp,120);}
function showArenaSettingsHelp(anchor,key,pinned){
 const text=arenaSettingsHelpText(key),rect=anchor.getBoundingClientRect();if(!text||!anchor.isConnected||(!rect.width&&!rect.height))return;
 if(!arenaSettingsHelpTip){arenaSettingsHelpTip=document.createElement('div');arenaSettingsHelpTip.id='arenaHelpTip';arenaSettingsHelpTip.setAttribute('role','tooltip');arenaSettingsHelpTip.setAttribute('data-no-translate','');document.body.appendChild(arenaSettingsHelpTip);}
 hideArenaSettingsHelp();
 arenaSettingsHelpTip.textContent=text;arenaSettingsHelpAnchor=anchor;arenaSettingsHelpPinned=!!pinned;
 if(anchor.classList.contains('arena-help-i')){anchor.setAttribute('aria-expanded','true');anchor.setAttribute('aria-describedby','arenaHelpTip');}
 // While our description shows, hold the row's own browser tooltips so two boxes never overlap.
 const row=anchor.classList.contains('arena-help-i')?anchor.closest('[data-arena-help-row]')||anchor:anchor;
 for(const node of [row,...row.querySelectorAll('[title]')])if(node.hasAttribute('title')){node.dataset.arenaHeldTitle=node.getAttribute('title');node.removeAttribute('title');}
 const tip=arenaSettingsHelpTip;tip.style.left='0px';tip.style.top='0px';tip.classList.add('is-on');
 const box=anchor.getBoundingClientRect(),own=tip.getBoundingClientRect(),gap=8,vw=innerWidth,vh=innerHeight;
 let left=Math.min(Math.max(8,box.left+box.width/2-own.width/2),vw-own.width-8),top=box.bottom+gap;
 if(top+own.height>vh-8)top=Math.max(8,box.top-gap-own.height);
 tip.style.left=Math.round(left)+'px';tip.style.top=Math.round(top)+'px';
}
function hideArenaSettingsHelp(){
 clearTimeout(arenaSettingsHelpTimer);
 if(arenaSettingsHelpTip)arenaSettingsHelpTip.classList.remove('is-on');
 const anchor=arenaSettingsHelpAnchor;arenaSettingsHelpAnchor=null;arenaSettingsHelpPinned=false;
 if(!anchor)return;
 if(anchor.classList.contains('arena-help-i')){anchor.setAttribute('aria-expanded','false');anchor.removeAttribute('aria-describedby');}
 const row=anchor.classList.contains('arena-help-i')?anchor.closest('[data-arena-help-row]')||anchor:anchor;
 for(const node of [row,...row.querySelectorAll('[data-arena-held-title]')]){if(node.dataset.arenaHeldTitle===undefined)continue;if(!node.hasAttribute('title'))node.setAttribute('title',node.dataset.arenaHeldTitle);delete node.dataset.arenaHeldTitle;}
}
function arenaSettingsHelpTarget(node){
 if(!node||!node.closest||!node.closest(ARENA_SETTINGS_HELP_ROOTS))return null;
 const icon=node.closest('.arena-help-i');if(icon)return{anchor:icon,key:icon.dataset.arenaHelp};
 const own=node.closest('[data-arena-help]');if(own)return{anchor:own,key:own.dataset.arenaHelp};
 const row=node.closest('[data-arena-help-row]');if(!row)return null;
 const rowIcon=[...row.querySelectorAll('.arena-help-i')].find(item=>item.dataset.arenaHelp===row.dataset.arenaHelpRow);
 return rowIcon?{anchor:rowIcon,key:rowIcon.dataset.arenaHelp}:null;
}
const ARENA_HIDDEN_NOTES='#arenaSettingsNote,#countdownToggleInfo,#arenaPlayerCapacityHelp,#matchDurationSetting>span:last-child,#playerLivesSetting>span:last-child,#arenaKeySchemeHelp,#arenaObsCalibrationHint,#arenaObsGeometrySummary,#arenaCaptureResolution,#arenaHudInfoHelp,#arenaHudDisplayHelp,#arenaHudOpacityHelp,#arenaShakeHelp,'
 +'#arenaModeHealHelp,#arenaFinisherHelp,#arenaCombatRuleHelp,#arenaCombatRulesCard [data-combat-rule-copy="saved"],#arenaSpecialPolicyHelp,#arenaClassPreferencesHelp,#arenaRuntimeCard :is([data-runtime-copy="17"],[data-runtime-copy="18"]),#settingsGeneralPanel [data-workspace-copy="layoutHint"],[data-engage-help],'
 +'#arenaFixedSettings .arena-engage-help,#arenaShowSettings:not([data-fixed]):has(#arenaShowFree[hidden]) .arena-engage-help,#arenaNarratorSettings :is([data-narrator-text="fxHelp"],[data-narrator-text="help"],[data-narrator-text="names"],[data-narrator-text="maker"]),#arenaLiveStatus.is-steady';
function installArenaSettingsHelp(){
 if(typeof document==='undefined'||document.getElementById('arenaHelpStyle'))return;
 const style=document.createElement('style');style.id='arenaHelpStyle';
 style.textContent='.arena-help-i{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:none;width:15px;height:15px;margin:0 0 0 6px;padding:0;border-radius:50%;border:1px solid rgba(148,163,184,.6);background:rgba(15,23,42,.65);color:#b6c3d4;font:italic 700 10px/1 Georgia,serif;cursor:help;vertical-align:middle;text-transform:none;letter-spacing:0}'
  +'.arena-help-name{font-style:normal;cursor:help;text-decoration:underline dotted #8f86a5 2px;text-underline-offset:5px}'
  +'.arena-help-i::before{content:"i"}.arena-help-i::after{content:"";position:absolute;inset:-7px}'
  +'.arena-help-i:hover,.arena-help-i:focus-visible,.arena-help-i[aria-expanded="true"]{color:#082f49;background:#67e8f9;border-color:#67e8f9;outline:none}'
  +'@media (pointer:coarse){.arena-help-i{width:19px;height:19px;font-size:12px;margin-left:8px}}'
  +ARENA_HIDDEN_NOTES+'{display:none!important}'
  +'#arenaHelpTip{position:fixed;left:0;top:0;z-index:2147483600;max-width:min(290px,calc(100vw - 16px));padding:8px 11px;border-radius:10px;background:#0b1220;border:1px solid rgba(103,232,249,.5);color:#e2e8f0;font:500 12.5px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:left;white-space:normal;box-shadow:0 10px 28px rgba(0,0,0,.5);pointer-events:none;visibility:hidden;opacity:0;transition:opacity .12s}'
  +'#arenaHelpTip.is-on{visibility:visible;opacity:1}';
 document.head.appendChild(style);
 document.addEventListener('pointerover',event=>{
  if(event.pointerType&&event.pointerType!=='mouse')return;
  const target=arenaSettingsHelpTarget(event.target);
  if(!target){if(!arenaSettingsHelpPinned)hideArenaSettingsHelp();return;}
  if(target.anchor===arenaSettingsHelpAnchor)return;
  clearTimeout(arenaSettingsHelpTimer);
  const now=event.target.closest('.arena-help-i')?0:350;
  arenaSettingsHelpTimer=setTimeout(()=>showArenaSettingsHelp(target.anchor,target.key,false),now);
 },true);
 document.addEventListener('click',event=>{
  const icon=event.target.closest?.(ARENA_SETTINGS_HELP_TAP);
  if(icon&&icon.closest(ARENA_SETTINGS_HELP_ROOTS)){
   // The icon sits inside the option's label: never toggle the option itself.
   event.preventDefault();event.stopPropagation();
   if(arenaSettingsHelpAnchor===icon&&arenaSettingsHelpPinned)hideArenaSettingsHelp();else showArenaSettingsHelp(icon,icon.dataset.arenaHelp,true);
   return;
  }
  if(arenaSettingsHelpPinned)hideArenaSettingsHelp();
  scheduleArenaSettingsHelp();
 },true);
 // Held: what a tile of the rules does, because a tap changes it.
 document.addEventListener('contextmenu',event=>{const tile=event.target.closest?.('.arena-rule-tiles [data-arena-help]');if(tile&&tile.closest(ARENA_SETTINGS_HELP_ROOTS)){event.preventDefault();showArenaSettingsHelp(tile,tile.dataset.arenaHelp,true);}},true);
 document.addEventListener('focusin',event=>{const icon=event.target.closest?.('.arena-help-i');if(icon&&icon.matches(':focus-visible'))showArenaSettingsHelp(icon,icon.dataset.arenaHelp,false);},true);
 document.addEventListener('focusout',event=>{if(event.target===arenaSettingsHelpAnchor&&!arenaSettingsHelpPinned)hideArenaSettingsHelp();},true);
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&arenaSettingsHelpAnchor){hideArenaSettingsHelp();event.stopPropagation();}},true);
 document.addEventListener('change',scheduleArenaSettingsHelp,true);
 addEventListener('scroll',event=>{const anchor=arenaSettingsHelpAnchor;if(anchor&&(event.target===document||event.target.contains?.(anchor)))hideArenaSettingsHelp();},true);
 addEventListener('resize',()=>{if(arenaSettingsHelpAnchor)hideArenaSettingsHelp();});
 if(typeof MutationObserver==='function')new MutationObserver(()=>{if(!document.documentElement.classList.contains('arena-settings-open')&&arenaSettingsHelpAnchor?.closest('#settingsPauseModal'))hideArenaSettingsHelp();scheduleArenaSettingsHelp();}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
 ensureArenaSettingsHelp();
}
if(typeof document!=='undefined'){
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installArenaSettingsHelp,{once:true});else installArenaSettingsHelp();
 addEventListener('load',scheduleArenaSettingsHelp,{once:true});
}
