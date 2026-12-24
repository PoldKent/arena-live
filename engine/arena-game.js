
        /*************************************************************************
         * ARENA LIVE · MONOLITHIC ENGINE INDEX
         * Future extraction guide (keep globals stable until each boundary is tested):
         *   A. I18N + display copy             -> js/i18n.js
         *   B. audio / Web Audio               -> js/audio.js
         *   C. runtime config + shared state   -> js/config.js, js/state.js
         *   D. fighter data + lifecycle        -> js/fighters.js
         *   E. input + streamer controls       -> js/input.js
         *   F. combat, damage and K.O.         -> js/combat.js
         *   G. AI + physics                    -> js/physics.js
         *   H. canvas drawing + VFX            -> js/render.js
         *   J. DOM UI, HUD and monitor layout -> js/ui.js
         *   K. social events + audience        -> js/audience.js
         *   L. chat, commands and anti-spam     -> js/chat.js
         *   M. application bootstrap            -> js/boot.js
         * Extraction rule: move one block at a time, export only its explicit API,
         * and update inline onclick handlers before switching away from a classic script.
         * ----------------------------------------------------------------------
         * Coding convention: stable camelCase functions/state, PascalCase classes,
         * SCREAMING_SNAKE_CASE for immutable rule tables; stable engine keys are never translated.
         * Presentation copy is grouped by locale (UI_COPY, RUNTIME_COPY,
         * PAUSE_MENU_LABELS, ARENA_PRESENTATION, PRESENTATION_UI_COPY).
         * Avoid translating HTML/JS identifiers or runtime command keys.
         * Spectator recovery belongs in physics; no manual-player auto-jump.
         * Existing logical sections:

         * 1) Localization and UI copy
         * 2) Shared helpers, world settings and character data
         * 3) Input (keyboard + touch)
         * 4) Fighter lifecycle, combat rules and auto-scaling
         * 5) HUD, rendering, chat and social events
         * 6) Main loop and initialization
         * All rules use stable keys (e.g. COMBAT, 'smash', !jugar), never translated labels.
         *************************************************************************/
        // MODULE BLOCK A: I18N + display copy (future js/i18n.js)
        // ==================== 1. LOCALIZATION & DISPLAY-ONLY COPY ====================
        // Engine state, modes and commands are language-neutral; only UI presentation is localized.
        const LANGUAGE_LABELS = { es: 'Español', en: 'English', fr: 'Français', de: 'Deutsch', zh: '中文', ja: '日本語', pt: 'Português', it: 'Italiano' };
        const PROTAGONIST_LABELS = Object.freeze({
            es: 'Prota', pt: 'Prota', it: 'Prota',
            en: 'MC (Main Character)', fr: 'MC (personnage principal)', de: 'MC (Hauptfigur)',
            ja: '主人公', zh: '主角'
        });
        const PROTAGONIST_SHORT_LABELS = Object.freeze({ es: 'Prota', pt: 'Prota', it: 'Prota', en: 'MC', fr: 'MC', de: 'MC', ja: '主人公', zh: '主角' });
        const UI_COPY = Object.freeze({
            es: { join: 'Unirse como Prota', rejoin: 'Reingresar Prota', lobbyJoined: 'Prota inscrito', inArena: 'Prota en arena', available: 'Disponible en lobby', finalizing: 'Partida finalizando', joinTitle: 'Prota puede unirse en el lobby o durante Arena/Smash, excepto 1vs1.', ai: 'IA', manual: 'manual', manualTitle: '🎮 Lo controlo yo', timerRemaining: 'Tiempo restante', timerUnlimited: 'Sin límite', joinStatus: 'Prota puede unirse con cualquier regla, excepto durante 1vs1.', specialAttack: 'ataque especial', specialAttackTitle: 'Ataque especial (R)' , "classShort": "Clase", "audio": "Audio", "playerTarget": "🎯 Jugador objetivo"},
            en: { join: 'Join as MC', rejoin: 'Rejoin MC', lobbyJoined: 'MC joined', inArena: 'MC in arena', available: 'Available in lobby', finalizing: 'Match ending', joinTitle: 'MC can join in the lobby or during Arena/Smash, except 1v1.', ai: 'AI', manual: 'manual', manualTitle: '🎮 MC manual controls', timerRemaining: 'Time remaining', timerUnlimited: 'No time limit', joinStatus: 'MC can join with any rule except during 1v1.', specialAttack: 'special attack', specialAttackTitle: 'Special attack (R)' , "classShort": "Class", "audio": "Audio", "playerTarget": "🎯 Target Player"},
            fr: { join: 'Rejoindre avec MC', rejoin: 'Réintégrer avec MC', lobbyJoined: 'MC inscrit', inArena: 'MC dans l’arène', available: 'Disponible au lobby', finalizing: 'Fin du match', joinTitle: 'MC peut rejoindre depuis le lobby ou pendant tout mode de combat.', ai: 'IA', manual: 'manuel', manualTitle: '🎮 Commandes manuelles MC', timerRemaining: 'Temps restant', timerUnlimited: 'Sans limite', joinStatus: 'MC peut rejoindre le lobby ou le combat, quelle que soit la règle.', specialAttack: 'attaque spéciale', specialAttackTitle: 'Attaque spéciale (R)' , "classShort": "Classe", "audio": "Audio", "playerTarget": "🎯 Joueur ciblé"},
            de: { join: 'Als MC beitreten', rejoin: 'MC erneut beitreten', lobbyJoined: 'MC angemeldet', inArena: 'MC in der Arena', available: 'In der Lobby verfügbar', finalizing: 'Match endet', joinTitle: 'MC kann in der Lobby oder in jedem Kampfmodus beitreten.', ai: 'KI', manual: 'manuell', manualTitle: '🎮 MC-Steuerung', timerRemaining: 'Verbleibende Zeit', timerUnlimited: 'Kein Zeitlimit', joinStatus: 'MC kann unabhängig von der Regel in der Lobby oder im Kampf beitreten.', specialAttack: 'Spezialangriff', specialAttackTitle: 'Spezialangriff (R)' , "classShort": "Klasse", "audio": "Audio", "playerTarget": "🎯 Zielspieler"},
            zh: { join: '加入主角', rejoin: '主角重新加入', lobbyJoined: '主角已加入', inArena: '主角在竞技场', available: '大厅可加入', finalizing: '对局结束中', joinTitle: '主角可在大厅或任何战斗模式中加入。', ai: 'AI', manual: '手动', manualTitle: '🎮 主角手动控制', timerRemaining: '剩余时间', timerUnlimited: '不限时', joinStatus: '主角可在大厅或战斗中加入，不受规则限制。', specialAttack: '特殊攻击', specialAttackTitle: '特殊攻击 (R)' , "classShort": "职业", "audio": "音频", "playerTarget": "🎯 目标玩家"},
            ja: { join: '主人公として参加', rejoin: '主人公再参加', lobbyJoined: '主人公参加中', inArena: '主人公アリーナ参加中', available: 'ロビーで参加可能', finalizing: '試合終了処理中', joinTitle: '主人公はロビーまたはどの対戦モードでも参加できます。', ai: 'AI', manual: '手動', manualTitle: '🎮 主人公手動操作', timerRemaining: '残り時間', timerUnlimited: '時間制限なし', joinStatus: '主人公はルールに関係なくロビーまたは対戦中に参加できます。', specialAttack: '必殺技', specialAttackTitle: '必殺技 (R)' , "classShort": "クラス", "audio": "音声", "playerTarget": "🎯 対象プレイヤー"},
            pt: { join: 'Entrar como Prota', rejoin: 'Prota voltar', lobbyJoined: 'Prota inscrito', inArena: 'Prota na arena', available: 'Disponível no lobby', finalizing: 'Partida encerrando', joinTitle: 'Prota pode entrar no lobby ou durante qualquer modo de combate.', ai: 'IA', manual: 'manual', manualTitle: '🎮 Controles manuais do Prota', timerRemaining: 'Tempo restante', timerUnlimited: 'Sem limite de tempo', joinStatus: 'Prota pode entrar no lobby ou durante o combate, com qualquer regra.', specialAttack: 'ataque especial', specialAttackTitle: 'Ataque especial (R)' , "classShort": "Classe", "audio": "Áudio", "playerTarget": "🎯 Jogador alvo"},
            it: { join: 'Entra come Prota', rejoin: 'Fai rientrare Prota', lobbyJoined: 'Prota registrato', inArena: 'Prota nell’arena', available: 'Disponibile nella lobby', finalizing: 'Partita in chiusura', joinTitle: 'Prota può entrare nella lobby o durante qualsiasi modalità di combattimento.', ai: 'IA', manual: 'manuale', manualTitle: '🎮 Comandi manuali di Prota', timerRemaining: 'Tempo rimanente', timerUnlimited: 'Nessun limite di tempo', joinStatus: 'Prota può entrare nella lobby o durante il combattimento, con qualsiasi regola.', specialAttack: 'attacco speciale', specialAttackTitle: 'Attacco speciale (R)', classShort: 'Classe', audio: 'Audio', playerTarget: '🎯 Giocatore bersaglio' }
        });
        // Critical runtime notices are translated as complete sentences, not token-by-token.
        const RUNTIME_COPY = Object.freeze({
            es: {system:'Arena', knocked:'derribó a', reentry:'Reingreso', livesOut:'agotó sus vidas', eliminated:'Eliminado', fell:'cayó', mayJoin:'Puede volver con', paused:'JUEGO EN PAUSA', live:'LIVE · JUEGO ACTIVO', resume:'Reanudar partida', finish:'Cerrar ajustes'},
            en: {system:'Arena', knocked:'knocked out', reentry:'Rejoin', livesOut:'ran out of lives', eliminated:'Eliminated', fell:'fell', mayJoin:'Rejoin with', paused:'GAME PAUSED', live:'LIVE · GAME RUNNING', resume:'Resume game', finish:'Close settings'},
            fr: {system:'Arène', knocked:'a éliminé', reentry:'Retour', livesOut:'a épuisé ses vies', eliminated:'Éliminé', fell:'est tombé', mayJoin:'Revenir avec', paused:'JEU EN PAUSE', live:'LIVE · JEU EN COURS', resume:'Reprendre la partie', finish:'Fermer les réglages'},
            de: {system:'Arena', knocked:'hat besiegt', reentry:'Wiedereinstieg', livesOut:'hat alle Leben verloren', eliminated:'Ausgeschieden', fell:'ist gefallen', mayJoin:'Wieder beitreten mit', paused:'SPIEL PAUSIERT', live:'LIVE · SPIEL LÄUFT', resume:'Spiel fortsetzen', finish:'Einstellungen schließen'},
            zh: {system:'竞技场', knocked:'击倒了', reentry:'重新加入', livesOut:'生命次数已用尽', eliminated:'已淘汰', fell:'倒下了', mayJoin:'使用命令重新加入', paused:'游戏已暂停', live:'直播 · 游戏进行中', resume:'继续游戏', finish:'关闭设置'},
            ja: {system:'アリーナ', knocked:'が倒した相手：', reentry:'再参加', livesOut:'ライフを使い切った', eliminated:'脱落', fell:'倒れた', mayJoin:'再参加コマンド：', paused:'ゲーム一時停止', live:'LIVE · ゲーム進行中', resume:'ゲームを再開', finish:'設定を閉じる'},
            pt: {system:'Arena', knocked:'derrubou', reentry:'Reentrada', livesOut:'esgotou suas vidas', eliminated:'Eliminado', fell:'caiu', mayJoin:'Voltar com', paused:'JOGO PAUSADO', live:'LIVE · JOGO ATIVO', resume:'Retomar partida', finish:'Fechar ajustes'},
            it: {system:'Arena', knocked:'ha messo KO', reentry:'Rientro', livesOut:'ha esaurito le vite', eliminated:'Eliminato', fell:'è caduto', mayJoin:'Rientra con', paused:'GIOCO IN PAUSA', live:'LIVE · GIOCO ATTIVO', resume:'Riprendi partita', finish:'Chiudi impostazioni'}
        });
        function runtimeCopy(key) { return (RUNTIME_COPY[currentLanguage] || RUNTIME_COPY.es)[key]; }
        function localizedSystemActor() { return runtimeCopy('system'); }
        function localizedKONotice(attacker, victim) {
            const a = attacker ? getFighterDisplayName(attacker, true) : localizedSystemActor();
            const v = getFighterDisplayName(victim, true);
            return `💀 ${a} ${runtimeCopy('knocked')} ${v}`+(typeof arenaPlayGameActive==='function'&&arenaPlayGameActive()?'':` (${runtimeCopy('reentry')} ♾️)`);
        }
        function localizeKnownFighterNames(value) {
            return String(value).replace(/__ARENA_HOST__|\bArena Host\b|\b@ArenaHost\b/gi, protagonistShortLabel());
        }
        const PAUSE_MENU_LABELS = Object.freeze({
            es: {pauseNow:'Pausar ahora', editLive:'Editar durante LIVE', rules:'1 · Reglas de partida', pace:'2 · Combate y controles', screen:'3 · Pantallas y sonido', audience:'4 · Audiencia y chat', close:'Cerrar menú (ESC)', title:'Pausa y ajustes de partida'},
            en: {pauseNow:'Pause now', editLive:'Edit while LIVE', rules:'1 · Match rules', pace:'2 · Combat and controls', screen:'3 · Displays and sound', audience:'4 · Audience and chat', close:'Close menu (ESC)', title:'Pause and match settings'},
            fr: {pauseNow:'Mettre en pause', editLive:'Modifier pendant le LIVE', rules:'1 · Règles du match', pace:'2 · Combat et commandes', screen:'3 · Écrans et audio', audience:'4 · Public et chat', close:'Fermer le menu (ESC)', title:'Pause et paramètres du match'},
            de: {pauseNow:'Jetzt pausieren', editLive:'Im LIVE-Modus bearbeiten', rules:'1 · Spielregeln', pace:'2 · Kampf und Steuerung', screen:'3 · Bildschirme und Ton', audience:'4 · Publikum und Chat', close:'Menü schließen (ESC)', title:'Pause und Spieleinstellungen'},
            zh: {pauseNow:'立即暂停', editLive:'直播时调整', rules:'1 · 对局规则', pace:'2 · 战斗与操作', screen:'3 · 画面与声音', audience:'4 · 观众与聊天', close:'关闭菜单 (ESC)', title:'暂停与对局设置'},
            ja: {pauseNow:'今すぐ一時停止', editLive:'LIVE中に設定変更', rules:'1 · 試合ルール', pace:'2 · バトルと操作', screen:'3 · 画面と音声', audience:'4 · 視聴者とチャット', close:'メニューを閉じる (ESC)', title:'一時停止と試合設定'},
            pt: {pauseNow:'Pausar agora', editLive:'Editar durante a LIVE', rules:'1 · Regras da partida', pace:'2 · Combate e controles', screen:'3 · Telas e áudio', audience:'4 · Público e chat', close:'Fechar menu (ESC)', title:'Pausa e configurações da partida'},
            it: {pauseNow:'Metti in pausa', editLive:'Modifica durante la LIVE', rules:'1 · Regole della partita', pace:'2 · Combattimento e comandi', screen:'3 · Schermi e audio', audience:'4 · Pubblico e chat', close:'Chiudi menu (ESC)', title:'Pausa e impostazioni della partita'},
        });
        // ==================== UI / CURATED LABELS (8 LOCALES) ====================
        // Prefer concise, full phrases over piecemeal dictionary substitution.
        // Keep LIVE, K.O., 16:9, 9:16 and control keys unchanged in every locale.
        const ARENA_PRESENTATION = Object.freeze({
            es: { abyss:'ABISMO', soundOn:'Sonido activado', soundOff:'Sonido desactivado', autoAttackOn:'Ataque automático', autoAttackOff:'Ataque desactivado', autoAttackHelpOn:'Los bots pelean solos.', autoAttackHelpOff:'Sin persecución ni saltos. El empuje y la gravedad siguen activos.', maxDuration:'Duración máxima', life:'vida', lives:'vidas', freeEntry:'Entrada libre', rejoinTimed:'Reingreso hasta 00:00', timed:'Contrarreloj', rule:'Regla', noTime:'Sin límite', live:'En vivo', ringArena:'salió de la arena', ringStage:'cayó de la plataforma', out:'Fuera'},
            en: { abyss:'ABYSS', soundOn:'Sound on', soundOff:'Sound off', autoAttackOn:'Auto attack', autoAttackOff:'Attack off', autoAttackHelpOn:'Audience fighters battle automatically. They jump only to recover.', autoAttackHelpOff:'No chasing or jumping. Hits and gravity still move fighters.', maxDuration:'Maximum duration', life:'life', lives:'lives', freeEntry:'Free entry', rejoinTimed:'Rejoin until 00:00', timed:'Timed match', rule:'Rule', noTime:'No limit', live:'Live', ringArena:'fell out of the arena', ringStage:'fell off the platform', out:'Out'},
            fr: { abyss:'VIDE', soundOn:'Son activé', soundOff:'Son coupé', autoAttackOn:'Attaque auto', autoAttackOff:'Attaque désactivée', autoAttackHelpOn:'Le public combat automatiquement. Il saute seulement pour se sauver.', autoAttackHelpOff:'Pas de poursuite ni de saut ; les coups et la gravité restent actifs.', maxDuration:'Durée maximale', life:'vie', lives:'vies', freeEntry:'Entrée libre', rejoinTimed:'Retour jusqu’à 00:00', timed:'Match chronométré', rule:'Règle', noTime:'Sans limite', live:'En direct', ringArena:'est tombé hors de l’arène', ringStage:'est tombé de la plateforme', out:'Éliminé'},
            de: { abyss:'ABGRUND', soundOn:'Ton an', soundOff:'Ton aus', autoAttackOn:'Auto-Angriff', autoAttackOff:'Angriff aus', autoAttackHelpOn:'Zuschauer kämpfen automatisch und springen nur zur Rettung.', autoAttackHelpOff:'Keine Verfolgung oder Sprünge; Treffer und Schwerkraft wirken weiter.', maxDuration:'Maximale Dauer', life:'Leben', lives:'Leben', freeEntry:'Freier Beitritt', rejoinTimed:'Wiedereinstieg bis 00:00', timed:'Zeitkampf', rule:'Regel', noTime:'Ohne Limit', live:'Live', ringArena:'ist aus der Arena gefallen', ringStage:'ist von der Plattform gefallen', out:'Raus'},
            zh: { abyss:'深渊', soundOn:'声音已开启', soundOff:'声音已关闭', autoAttackOn:'自动攻击', autoAttackOff:'已关闭攻击', autoAttackHelpOn:'观众角色自动战斗，仅在坠落边缘时跳跃自救。', autoAttackHelpOff:'观众不会追击或跳跃，但仍受击退和重力影响。', maxDuration:'最长时长', life:'条命', lives:'条命', freeEntry:'自由加入', rejoinTimed:'可重返至 00:00', timed:'限时对战', rule:'规则', noTime:'不限时', live:'直播', ringArena:'跌出了竞技场', ringStage:'跌下了平台', out:'淘汰'},
            ja: { abyss:'奈落', soundOn:'サウンド ON', soundOff:'サウンド OFF', autoAttackOn:'自動攻撃', autoAttackOff:'攻撃 OFF', autoAttackHelpOn:'視聴者は自動で戦い、落下しそうな時だけジャンプします。', autoAttackHelpOff:'追跡とジャンプは停止。被弾と重力は有効です。', maxDuration:'制限時間', life:'ライフ', lives:'ライフ', freeEntry:'自由参加', rejoinTimed:'00:00まで再参加可能', timed:'時間制バトル', rule:'ルール', noTime:'時間無制限', live:'ライブ', ringArena:'アリーナから落下', ringStage:'足場から落下', out:'脱落'},
            pt: { abyss:'ABISMO', soundOn:'Som ligado', soundOff:'Som desligado', autoAttackOn:'Ataque automático', autoAttackOff:'Ataque desligado', autoAttackHelpOn:'O público luta sozinho e só pula para se salvar.', autoAttackHelpOff:'Sem perseguição nem saltos. Golpes e gravidade continuam.', maxDuration:'Duração máxima', life:'vida', lives:'vidas', freeEntry:'Entrada livre', rejoinTimed:'Voltar até 00:00', timed:'Partida cronometrada', rule:'Regra', noTime:'Sem limite', live:'Ao vivo', ringArena:'caiu da arena', ringStage:'caiu da plataforma', out:'Fora'},
            it: { abyss:'ABISSO', soundOn:'Audio attivo', soundOff:'Audio disattivato', autoAttackOn:'Attacco automatico', autoAttackOff:'Attacco disattivato', autoAttackHelpOn:'Il pubblico combatte da solo e salta solo per salvarsi.', autoAttackHelpOff:'Niente inseguimento o salti. Colpi e gravità restano attivi.', maxDuration:'Durata massima', life:'vita', lives:'vite', freeEntry:'Ingresso libero', rejoinTimed:'Rientro fino a 00:00', timed:'Partita a tempo', rule:'Regola', noTime:'Senza limite', live:'In diretta', ringArena:'è caduto fuori dall’arena', ringStage:'è caduto dalla piattaforma', out:'Fuori'}
        });
        function arenaText(key, language = currentLanguage) {
            return (ARENA_PRESENTATION[language] || ARENA_PRESENTATION.es)[key] || ARENA_PRESENTATION.es[key] || '';
        }
        function arenaLifeCount(count) {
            const lang = currentLanguage;
            const word = arenaText(count === 1 ? 'life' : 'lives');
            return lang === 'zh' ? `${count}${word}` : `${count} ${word}`;
        }

        function refreshPauseMenuLabels() {
            const version = document.getElementById('arenaVersionInfo');
            if (version) version.textContent = `Arena Live v${ARENA_RELEASE_VERSION} · TikTok`;
            const copy = PAUSE_MENU_LABELS[currentLanguage] || PAUSE_MENU_LABELS.es;
            document.querySelectorAll('[data-menu-key]').forEach(element => {
                const value = copy[element.dataset.menuKey];
                if (value) element.textContent = value;
            });
        }
        const HOST_INTERNAL_NAME = '__ARENA_HOST__';
        // v0.63: Jugar ahora shows the short, natural player label (no "(Main Character)" or romanised Japanese/Chinese).
        const PROTAGONIST_GAME_LABELS = Object.freeze({ es: 'Prota', pt: 'Prota', it: 'Prota', en: 'MC', fr: 'MC', de: 'MC', ja: '主人公', zh: '主角' });
        function protagonistLabel(language = currentLanguage) {
            if (typeof arenaPlayGameActive === 'function' && arenaPlayGameActive()) return PROTAGONIST_GAME_LABELS[language] || PROTAGONIST_GAME_LABELS.es;
            return PROTAGONIST_LABELS[language] || PROTAGONIST_LABELS.es;
        }
        function protagonistShortLabel(language = currentLanguage) {
            if (typeof arenaPlayGameActive === 'function' && arenaPlayGameActive()) return PROTAGONIST_GAME_LABELS[language] || PROTAGONIST_GAME_LABELS.es;
            return PROTAGONIST_SHORT_LABELS[language] || PROTAGONIST_SHORT_LABELS.es;
        }
        function getFighterDisplayName(fighter, compact = false) {
            if (!fighter) return '';
            if (fighter.isStreamer) return compact ? protagonistShortLabel() : protagonistLabel();
            // v0.62: Jugar ahora shows rivals as fighters, not as chat handles.
            if (typeof arenaPlayGameActive === 'function' && arenaPlayGameActive()) return arenaGameFighterName(fighter.name);
            return fighter.name;
        }
        function arenaGameFighterName(name) {
            const raw = String(name || '');
            const clean = raw.replace(/^@/, '').replace(/_(YT|TT|TV|MX|Fan)$/i, '').replace(/\d+$/, '')
                .replace(/_/g, ' ').replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, '$1 $2').trim();
            return clean || raw;
        }
        function getFighterClassTitle(fighter) { return localizedClassName(fighter?.archetypeKey) || fighter?.classTitle || ARCHETYPES.find(a => a.key === fighter?.archetypeKey)?.title || ''; }
        function uiCopy(key) { return (UI_COPY[currentLanguage] || UI_COPY.es)[key] || UI_COPY.es[key] || ''; }
        let currentLanguage = 'es';
        const localizedTextSources = new WeakMap();
        const translatedTextWrites = new WeakMap();
        const localizedAttributeSources = new WeakMap();
        const translatedAttributeWrites = new WeakMap();
        // v0.63: last localized value written per node/attribute. A value that no longer matches it
        // was changed by the game while the node was detached, so it becomes the new source text.
        const localizedTextApplied = new WeakMap();
        const localizedAttributeApplied = new WeakMap();

        // Phrase-first translations give natural wording for the main interface; the lexicon covers dynamic notices.
        const I18N_EXTRA_PHRASES = [
            ['Arena Live — Prototipo Interactivo para Streams','Arena Live — Protótipo interativo para lives','Arena Live — Prototipo interattivo per live'],
            ['LOBBY ABIERTO','LOBBY ABERTO','LOBBY APERTO'], ['EN COMBATE','EM COMBATE','IN COMBATTIMENTO'], ['VICTORIA','VITÓRIA','VITTORIA'],
            ['⏸️ PAUSADO','⏸️ PAUSADO','⏸️ IN PAUSA'], ['Auto-Escala:','Escala automática:','Scala automatica:'], ['⚙️ Ajustes','⚙️ Configurações','⚙️ Impostazioni'],
 
            ['HORIZONTAL · Twitch / YouTube / Kick','HORIZONTAL · Twitch / YouTube / Kick','ORIZZONTALE · Twitch / YouTube / Kick'],
            ['Activos','Ativos','Attivi'], ['Auto-Inicio','Início automático','Avvio automatico'], ['Tiempo restante','Tempo restante','Tempo rimanente'],
            ['Nuevo Lobby','Novo lobby','Nuova lobby'], ['Lobby 16:9 en Vivo','Lobby 16:9 ao vivo','Lobby 16:9 dal vivo'],
            ['¡ESCRIBE','DIGITE','SCRIVI'],  ['Clases:','Classes:','Classi:'],
             ['Inicio:','Início:','Inizio:'],
            ['3 vidas','3 vidas','3 vite'], ['Por tiempo','Por tempo','A tempo'],  ['Entrada libre','Entrada livre','Ingresso libero'],
            ['+4 Espectadores','+4 espectadores','+4 spettatori'], 
            ['🏆 CAMPEÓN DE LA ARENA 🏆','🏆 CAMPEÃO DA ARENA 🏆','🏆 CAMPIONE DELL’ARENA 🏆'], ['Daño','Dano','Danni'], ['Apoyo','Apoio','Supporto'],
            ['Lobby en','Lobby em','Lobby tra'], ['🔥 Revancha','🔥 Revanche','🔥 Rivincita'], ['TAPS / LIKES','TOQUES / CURTIDAS','TAP / MI PIACE'],
            ['= +Energía y +Crítico','= +Energia e +Crítico','= +Energia e +Critico'], ['🔥 Poderes:','🔥 Poderes:','🔥 Poteri:'],
            ['VERTICAL · TikTok LIVE','VERTICAL · TikTok LIVE','VERTICALE · TikTok LIVE'], ['🎯 Auto-Zoom','🎯 Zoom automático','🎯 Zoom automatico'],
            ['Jug.','Jog.','Gioc.'], ['¡COMENTA','COMENTE','COMMENTA'], ['Inicia en','Começa em','Inizia tra'],
            ['⚔️ ¡INICIAR YA!','⚔️ COMEÇAR AGORA!','⚔️ INIZIA ORA!'], 
            ['Taps = Crítico','Toques = Crítico','Tap = Critico'], ['Simulador de Audiencia & Chat','Simulador de público e chat','Simulatore pubblico e chat'],

 
            ['⚡ COMANDOS DE HABILIDAD (Carga + Impacto):','⚡ COMANDOS DE HABILIDADE (Carga + Impacto):','⚡ COMANDI ABILITÀ (Carica + Impatto):'],
            ['1-Clic','Um clique','Un clic'], ['Escribe un comando 👇','Digite um comando 👇','Inserisci un comando 👇'], ['Enviar','Enviar','Invia'],
            ['Pausa y ajustes de partida','Menu de pausa e configurações','Menu pausa e impostazioni'], ['⏸️ JUEGO EN PAUSA','⏸️ JOGO PAUSADO','⏸️ GIOCO IN PAUSA'],
            ['Cerrar menú (ESC)','Fechar (ESC)','Chiudi (ESC)'], 
            ['🎮 Prota:','🎮 Prota:','🎮 Prota:'], 

            ['Mover','Mover','Muovi'], ['Espacio','Espaço','Spazio'], ['Saltar','Pular','Salta'], ['Golpe','Golpe','Colpo'], ['Especial','Especial','Speciale'],
            ['🏟️ ARENA ISOMÉTRICA 2.5D','🏟️ ARENA ISOMÉTRICA 2.5D','🏟️ ARENA ISOMETRICA 2.5D'],
            ['SMASH PLATAFORMAS','SMASH DE PLATAFORMAS','SMASH A PIATTAFORME'], ['1 VS 1 • DUELO FINAL','1 VS 1 • DUELO FINAL','1 VS 1 • DUELLO FINALE'],
            ['WASD','WASD','WASD'], ['¡Doble Salto!','Salto duplo!','Doppio salto!'], ['🪽 ¡DOBLE SALTO!','🪽 SALTO DUPLO!','🪽 DOPPIO SALTO!'],
            ['⚡ MODO POR TIEMPO','⚡ MODO POR TEMPO','⚡ MODALITÀ A TEMPO'], ['🌐 ENTRADA LIBRE','🌐 ENTRADA LIVRE','🌐 INGRESSO LIBERO'],
            ['Idioma','Idioma','Lingua'],
            ['1. Duración, Vidas y Reingreso','1. Duração, vidas e retorno','1. Durata, vite e rientro'],
            ['2. Ritmo de combate y Controles','2. Ritmo de combate e controles','2. Ritmo di combattimento e controlli'],

            ['🐢 0.75× Táctico','🐢 0,75× tático','🐢 0,75× tattico'], ['⚖️ 1.0× Normal','⚖️ 1,0× normal','⚖️ 1,0× normale'], ['⚡ 1.25× Rápido','⚡ 1,25× rápido','⚡ 1,25× veloce'],
            ['WASD · Espacio/🪽 salto · E golpe · R poder','WASD · Espaço/🪽 pulo · E golpe · R poder','WASD · Spazio/🪽 salto · E colpo · R potere'],


            ['Dual 16:9 + 9:16','Duas telas 16:9 + 9:16','Doppio 16:9 + 9:16'], ['Solo 16:9','Apenas 16:9','Solo 16:9'], ['Solo 9:16','Apenas 9:16','Solo 9:16'],
            ['Sonido: ON','Som: ON','Audio: ON'], 
            ['Preajustes de Cantidad de Jugadores (Auto-Escala):','Predefinições de jogadores (escala automática):','Preset numero giocatori (scalabilità automatica):'],
            ['🏟️ 9 Vivos (Iso)','🏟️ 9 vivos (Iso)','🏟️ 9 vivi (Iso)'], ['⚡ 4 Vivos (Smash)','⚡ 4 vivos (Smash)','⚡ 4 vivi (Smash)'], ['🥊 2 Vivos (1v1)','🥊 2 vivos (1v1)','🥊 2 vivi (1v1)'],
             ['💥 K.O. 1 Rival','💥 K.O. em 1 rival','💥 K.O. 1 rivale'],
             ['⏩ -15s Reloj','⏩ -15s no relógio','⏩ -15s timer'], ['💡 Atajo rápido:','💡 Atalho rápido:','💡 Scorciatoia:'],
            ['Reanudar Partida','Retomar partida','Riprendi partita'], ['⏱️ Por tiempo','⏱️ Por tempo','⏱️ A tempo'], ['🌐 Entrada libre','🌐 Entrada livre','🌐 Ingresso libero'],
            ['+ Unir Espectador (!jugar)','+ Entrar como espectador (!jugar)','+ Unisci spettatore (!jugar)'],
            ['+ Unir / Re-ingresar (!jugar)','+ Entrar / voltar (!jugar)','+ Entra / rientra (!jugar)'],
            ['Re-ingresar Caído (!jugar)','Trazer eliminado de volta (!jugar)','Fai rientrare eliminato (!jugar)'],
            ['Ráfaga Taps (+Crit)','Rajada de toques (+crítico)','Raffica tap (+critico)'], ['Regalo / Berserk 💎','Presente / Berserk 💎','Regalo / Berserk 💎'],
            ['Chat simulado: activo','Chat simulado: ativo','Chat simulato: attivo'], ['Chat simulado: apagado','Chat simulado: desligado','Chat simulato: spento'],
            ['¡Arena Live lista! Vistas 16:9 y 9:16 sincronizadas.','Arena Live pronta! Telas 16:9 e 9:16 sincronizadas.','Arena Live pronta! Schermi 16:9 e 9:16 sincronizzati.'],
            ['🥊 ¡ÚLTIMOS 2 EN PIE! DUELO FINAL 1 VS 1','🥊 ÚLTIMOS 2! DUELO FINAL 1 VS 1','🥊 ULTIMI 2! DUELLO FINALE 1 VS 1'],
            ['Modo 1 vs 1 Duelo Final + Doble Salto activado','Modo duelo final 1 vs 1 + salto duplo ativado','Modalità duello finale 1 vs 1 + doppio salto attivo'],
            ['Modo Smash Plataformas (8–3 Vivos) + Doble Salto activado','Modo Smash de plataformas (8–3 vivos) + salto duplo ativado','Modalità Smash a piattaforme (8–3 vivi) + doppio salto attivo'],
            ['⚡ Smash Plataformas + Doble Salto (Cae a 1v1 en 2 Vivos)','⚡ Smash de plataformas + salto duplo (vira 1v1 com 2 vivos)','⚡ Smash a piattaforme + doppio salto (passa a 1v1 con 2 vivi)'],
            ['SMASH PLATAFORMAS (8-3 VIVOS • 2x SALTO)','SMASH DE PLATAFORMAS (8–3 VIVOS • SALTO DUPLO)','SMASH A PIATTAFORME (8–3 VIVI • DOPPIO SALTO)'],
            ['LOBBY • 1 VS 1 • DUELO FINAL (DOBLE SALTO)','LOBBY • 1 VS 1 • DUELO FINAL (SALTO DUPLO)','LOBBY • 1 VS 1 • DUELLO FINALE (DOPPIO SALTO)'],
            ['🎮 Prota: WASD mover · Espacio/🪽 doble salto · E golpe · R poder','🎮 Prota: WASD mover · Espaço/🪽 salto duplo · E golpe · R poder','🎮 Prota: WASD muovi · Spazio/🪽 doppio salto · E colpo · R potere']
        ];
        const I18N_EXTRA_WORDS = {
            'luchador': ['lutador','combattente'], 'luchadores': ['lutadores','combattenti'], 'espectador': ['espectador','spettatore'], 'espectadores': ['espectadores','spettatori'],
            'energía': ['energia','energia'], 'energía:': ['energia:','energia:'], 'energía y': ['energia e','energia e'], 'crítico': ['crítico','critico'], 'vidas': ['vidas','vite'], 'vida': ['vida','vita'],
            'jugador': ['jogador','giocatore'], 'jugadores': ['jogadores','giocatori'], 'partida': ['partida','partita'], 'combate': ['combate','combattimento'],
            'campeón': ['campeão','campione'], 'daño': ['dano','danni'], 'apoyo': ['apoio','supporto'],
            'mover': ['mover','muovere'], 'saltar': ['pular','saltare'], 'golpe': ['golpe','colpo'], 'poder': ['poder','potere'], 'poderes': ['poderes','poteri'],
            'pausa': ['pausa','pausa'], 'ajustes': ['configurações','impostazioni'], 'cerrar': ['fechar','chiudi'], 'iniciar': ['começar','iniziare'], 'inicia': ['começa','inizia'],
            'automático': ['automático','automatico'], 'automática': ['automática','automatica'], 'restante': ['restante','rimanente'], 'activos': ['ativos','attivi'],
            'escribe': ['digite','scrivi'], 'comenta': ['comente','commenta'], 'comando': ['comando','comando'], 'comandos': ['comandos','comandi'], 'enviar': ['enviar','invia'],
            'público': ['público','pubblico'], 'audiencia': ['público','pubblico'], 'chat': ['chat','chat'], 'control': ['controle','controllo'], 'manual': ['manual','manuale'],
            'modo': ['modo','modalità'], 'tiempo': ['tempo','tempo'], 'entrada': ['entrada','ingresso'], 'libre': ['livre','libero'], 'reingresar': ['voltar','rientrare'],
            'disponible': ['disponível','disponibile'], 'activo': ['ativo','attivo'], 'apagado': ['desligado','spento'], 'encendido': ['ligado','acceso'], 'desactivar': ['desativar','disattivare'],
            'plataformas': ['plataformas','piattaforme'], 'doble': ['duplo','doppio'], 'salto': ['salto','salto'], 'isométrica': ['isométrica','isometrica'], 'arena': ['arena','arena'],
            'regla': ['regra','regola'], 'reglas': ['regras','regole'], 'botón': ['botão','pulsante'], 'superior': ['acima','in alto'], 'reloj': ['relógio','timer'], 'segundos': ['segundos','secondi'],
            'minutos': ['minutos','minuti'], 'resultado': ['resultado','risultato'], 'ganador': ['vencedor','vincitore'],
            'prota': ['Prota','Prota']
        };
        const I18N_PHRASES = [
            ['Arena Live — Prototipo Interactivo para Streams','Arena Live — Interactive Streaming Prototype','Arena Live — Prototype interactif pour le streaming','Arena Live — Interaktiver Streaming-Prototyp','Arena Live — 直播互动原型','Arena Live — 配信インタラクティブ試作'],
            ['LOBBY ABIERTO','OPEN LOBBY','LOBBY OUVERT','LOBBY OFFEN','大厅开放','ロビー公開'],
            ['EN COMBATE','IN COMBAT','EN COMBAT','IM KAMPF','战斗中','戦闘中'],
            ['VICTORIA','VICTORY','VICTOIRE','SIEG','胜利','勝利'],
            ['⏸️ PAUSADO','⏸️ PAUSED','⏸️ EN PAUSE','⏸️ PAUSIERT','⏸️ 已暂停','⏸️ 一時停止'],
            ['Auto-Escala:','Auto-scaling:','Mise à l’échelle auto :','Auto-Skalierung:','自动缩放：','自動スケール：'],
            ['⚙️ Ajustes','⚙️ Settings','⚙️ Paramètres','⚙️ Einstellungen','⚙️ 设置','⚙️ 設定'],



            ['HORIZONTAL · Twitch / YouTube / Kick','HORIZONTAL · Twitch / YouTube / Kick','HORIZONTAL · Twitch / YouTube / Kick','HORIZONTAL · Twitch / YouTube / Kick','横屏 · Twitch / YouTube / Kick','横画面 · Twitch / YouTube / Kick'],
            ['Activos','Active','Actifs','Aktiv','存活','活動中'],
            ['Auto-Inicio','Auto-start','Démarrage auto','Autostart','自动开始','自動開始'],
            ['Tiempo restante','Time remaining','Temps restant','Verbleibende Zeit','剩余时间','残り時間'],
            ['Nuevo Lobby','New Lobby','Nouveau lobby','Neue Lobby','新大厅','新しいロビー'],
            ['Lobby 16:9 en Vivo','16:9 Live Lobby','Lobby 16:9 en direct','16:9-Live-Lobby','16:9直播大厅','16:9ライブロビー'],
            ['¡ESCRIBE','TYPE','ÉCRIS','SCHREIBE','输入','チャットに'],

            ['Clases:','Classes:','Classes :','Klassen:','职业：','クラス：'],

            ['Inicio:','Start:','Début :','Start:','开始：','開始：'],
            ['3 vidas','3 lives','3 vies','3 Leben','3条命','ライフ3'],
            ['Por tiempo','Timed mode','Mode chronométré','Zeitmodus','限时模式','時間制モード'],

            ['Entrada libre','Free entry','Entrée libre','Freier Eintritt','自由加入','自由参加'],
            ['+1 (!jugar)','+1 (!jugar)','+1 (!jugar)','+1 (!jugar)','+1（!jugar）','+1（!jugar）'],
            ['+4 Espectadores','+4 Viewers','+4 spectateurs','+4 Zuschauer','+4名观众','視聴者+4'],

            ['🏆 CAMPEÓN DE LA ARENA 🏆','🏆 ARENA CHAMPION 🏆','🏆 CHAMPION DE L’ARÈNE 🏆','🏆 ARENA-CHAMPION 🏆','🏆 竞技场冠军 🏆','🏆 アリーナ王者 🏆'],
            ['K.O.s','KOs','K.-O.','K.-o.','击倒','KO'],
            ['Daño','Damage','Dégâts','Schaden','伤害','ダメージ'],
            ['Apoyo','Support','Soutien','Unterstützung','助攻','サポート'],
            ['Lobby en','Lobby in','Lobby dans','Lobby in','大厅倒计时','ロビーまで'],
            ['🔄 Lobby','🔄 Lobby','🔄 Lobby','🔄 Lobby','🔄 大厅','🔄 ロビー'],
            ['🔥 Revancha','🔥 Rematch','🔥 Revanche','🔥 Revanche','🔥 再战','🔥 再戦'],
            ['16:9 LIVE','16:9 LIVE','16:9 EN DIRECT','16:9 LIVE','16:9直播','16:9ライブ'],
            ['TAPS / LIKES','TAPS / LIKES','TAPS / J’AIME','TAPS / LIKES','点赞','いいね'],
            ['= +Energía y +Crítico','= +Energy and +Critical','= +Énergie et +Critique','= +Energie und +Kritisch','= +能量和暴击','= +エネルギー・会心'],
            ['🔥 Poderes:','🔥 Powers:','🔥 Pouvoirs :','🔥 Kräfte:','🔥 技能：','🔥 技：'],

            ['VERTICAL · TikTok LIVE','VERTICAL · TikTok LIVE','VERTICAL · TikTok LIVE','VERTIKAL · TikTok LIVE','竖屏 · TikTok LIVE','縦画面 · TikTok LIVE'],
            ['🎯 Auto-Zoom','🎯 Auto-zoom','🎯 Zoom auto','🎯 Auto-Zoom','🎯 自动缩放','🎯 自動ズーム'],
            ['Jug.','Players','Joueurs','Spieler','玩家','人'],
            ['TikTok Live 9:16','TikTok Live 9:16','TikTok Live 9:16','TikTok Live 9:16','TikTok直播 9:16','TikTokライブ 9:16'],
            ['¡COMENTA','COMMENT','ÉCRIS','KOMMENTIERE','评论','コメント'],
            ['Inicia en','Starts in','Début dans','Start in','开始于','開始まで'],
            ['+ Unir Espectador (!jugar)','+ Join Viewer (!jugar)','+ Ajouter un spectateur (!jugar)','+ Zuschauer hinzufügen (!jugar)','+ 添加观众（!jugar）','+ 視聴者を追加（!jugar）'],
            ['⚔️ ¡INICIAR YA!','⚔️ START NOW!','⚔️ DÉMARRER !','⚔️ JETZT STARTEN!','⚔️ 立即开始！','⚔️ 今すぐ開始！'],

            ['Taps = Crítico','Taps = Critical','Taps = Critique','Taps = Kritisch','点赞=暴击','いいね=会心'],

            ['Mover','Move','Déplacer','Bewegen','移动','移動'],
            ['Espacio','Space','Espace','Leertaste','空格','スペース'],
            ['Saltar','Jump','Sauter','Springen','跳跃','ジャンプ'],
            ['Golpe','Attack','Frapper','Schlag','攻击','攻撃'],
            ['Especial','Special','Spécial','Spezial','必杀技','必殺技'],
            ['Simulador de Audiencia & Chat','Audience & Chat Simulator','Simulateur d’audience et de chat','Publikums- und Chat-Simulator','观众与聊天模拟器','視聴者・チャットシミュレーター'],

            ['Chat simulado: activo','Simulated chat: on','Chat simulé : activé','Simulierter Chat: an','模拟聊天：开','模擬チャット：ON'],
            ['Chat simulado: apagado','Simulated chat: off','Chat simulé : désactivé','Simulierter Chat: aus','模拟聊天：关','模擬チャット：OFF'],


            ['👑 EL STREAMER (Boss)','👑 THE STREAMER (Boss)','👑 LE STREAMER (Boss)','👑 DER STREAMER (Boss)','👑 主播（Boss）','👑 配信者（ボス）'],
            ['+ Unir / Re-ingresar (!jugar)','+ Join / Re-enter (!jugar)','+ Rejoindre / revenir (!jugar)','+ Beitreten / zurückkehren (!jugar)','+ 加入/重返（!jugar）','+ 参加/再参加（!jugar）'],
            ['Re-ingresar Caído (!jugar)','Re-enter Eliminated Player (!jugar)','Faire revenir un joueur éliminé (!jugar)','Ausgeschiedenen zurückholen (!jugar)','让淘汰玩家重返（!jugar）','脱落プレイヤーを再参加（!jugar）'],
            ['Ráfaga Taps (+Crit)','Tap Burst (+Crit)','Rafale de likes (+critique)','Tap-Serie (+Kritisch)','点赞连击（+暴击）','いいね連打（会心+）'],
            ['Regalo / Berserk 💎','Gift / Berserk 💎','Cadeau / Berserk 💎','Geschenk / Berserk 💎','礼物 / 狂暴 💎','ギフト / 狂暴 💎'],
            ['⚡ COMANDOS DE HABILIDAD (Carga + Impacto):','⚡ SKILL COMMANDS (Charge + Impact):','⚡ COMMANDES DE COMPÉTENCE (charge + impact) :','⚡ FÄHIGKEITSBEFEHLE (Aufladen + Wirkung):','⚡ 技能指令（蓄力+冲击）：','⚡ スキルコマンド（チャージ+発動）：'],
            ['1-Clic','One click','Un clic','Ein Klick','单击','ワンクリック'],
            ['Enviar','Send','Envoyer','Senden','发送','送信'],
            ['Pausa y ajustes de partida','Pause & Settings Menu','Menu pause et paramètres','Pausen- und Einstellungsmenü','暂停与设置菜单','一時停止・設定メニュー'],
            ['⏸️ JUEGO EN PAUSA','⏸️ GAME PAUSED','⏸️ JEU EN PAUSE','⏸️ SPIEL PAUSIERT','⏸️ 游戏已暂停','⏸️ ゲーム一時停止'],
            ['Configura reglas, pantallas, ritmo, controles y pruebas de escalado. Presiona','Configure rules, displays, pace, controls and scaling tests. Press','Configurez les règles, l’affichage, le rythme, les commandes et les tests de mise à l’échelle. Appuyez sur','Regeln, Anzeigen, Tempo, Steuerung und Skalierungstests konfigurieren. Drücken Sie','配置规则、画面、节奏、控制和缩放测试。按','ルール、画面、速度、操作、スケールテストを設定。押すキー：'],
            ['Reanudar Partida','Resume Match','Reprendre la partie','Spiel fortsetzen','继续比赛','試合を再開'],
            ['1. Duración, Vidas y Reingreso','1. Match Time, Lives & Re-entry','1. Durée, vies et réentrée','1. Spielzeit, Leben und Wiedereinstieg','1. 时长、生命与重返','1. 試合時間・ライフ・再参加'],
            ['❤️ Por vidas (','❤️ Lives (','❤️ Par vies (','❤️ Leben (','❤️ 生命制（','❤️ ライフ制（'],
            ['Reingresos ilimitados','Unlimited re-entry','Réentrées illimitées','Unbegrenzter Wiedereinstieg','无限重返','無制限の再参加'],
            ['Puede volver con !jugar hasta que termine el reloj','Can rejoin with !jugar until the timer ends','Retour possible avec !jugar jusqu’à la fin du chrono','Mit !jugar bis zum Ende der Zeit zurückkehren','可通过 !jugar 重返，直到计时结束','タイマー終了まで !jugar で再参加できます'],
            ['30 segundos · Rápida','30 seconds · Quick','30 secondes · Rapide','30 Sekunden · Schnell','30秒 · 快速','30秒・クイック'],
            ['45 segundos','45 seconds','45 secondes','45 Sekunden','45秒','45秒'],
            ['1 minuto','1 minute','1 minute','1 Minute','1分钟','1分'],
            ['1 min 30 s · Normal','1 min 30 s · Normal','1 min 30 s · Normal','1 Min. 30 Sek. · Normal','1分30秒 · 普通','1分30秒・標準'],
            ['2 minutos','2 minutes','2 minutes','2 Minuten','2分钟','2分'],
            ['3 minutos','3 minutes','3 minutes','3 Minuten','3分钟','3分'],
            ['5 minutos','5 minutes','5 minutes','5 Minuten','5分钟','5分'],
            ['1 vida · Sin reingreso','1 life · No re-entry','1 vie · Aucun retour','1 Leben · Kein Wiedereinstieg','1条命 · 不可重返','ライフ1・再参加不可'],
            ['2 vidas','2 lives','2 vies','2 Leben','2条命','ライフ2'],
            ['4 vidas','4 lives','4 vies','4 Leben','4条命','ライフ4'],
            ['5 vidas','5 lives','5 vies','5 Leben','5条命','ライフ5'],
            ['6 vidas','6 lives','6 vies','6 Leben','6条命','ライフ6'],
            ['7 vidas','7 lives','7 vies','7 Leben','7条命','ライフ7'],
            ['8 vidas','8 lives','8 vies','8 Leben','8条命','ライフ8'],
            ['9 vidas','9 lives','9 vies','9 Leben','9条命','ライフ9'],
            ['2. Ritmo de Combate y Controles','2. Combat Pace and Controls','2. Rythme du combat et commandes','2. Kampftempo und Steuerung','2. 战斗节奏与控制','2. 戦闘速度と操作'],

            ['🐢 0.75× Táctico','🐢 0.75× Tactical','🐢 0,75× Tactique','🐢 0,75× Taktisch','🐢 0.75倍 战术','🐢 0.75倍・戦術'],
            ['⚖️ 1.0× Normal','⚖️ 1.0× Normal','⚖️ 1,0× Normal','⚖️ 1,0× Normal','⚖️ 1.0倍 普通','⚖️ 1.0倍・標準'],
            ['⚡ 1.25× Rápido','⚡ 1.25× Fast','⚡ 1,25× Rapide','⚡ 1,25× Schnell','⚡ 1.25倍 快速','⚡ 1.25倍・高速'],
            ['Idioma','Language','Langue','Sprache','语言','言語'],

            ['🎮 Prota:','🎮 MC:','🎮 MC :','🎮 MC:','🎮 主角：','🎮 主人公：'],


            ['Mover con WASD, Espacio (Doble Salto), E (Golpe), R (Poder)','Move with WASD, Space (Double Jump), E (Attack), R (Skill)','Déplacement : WASD, Espace (double saut), E (attaque), R (pouvoir)','Bewegen mit WASD, Leertaste (Doppelsprung), E (Angriff), R (Fähigkeit)','WASD移动，空格双跳，E攻击，R技能','WASD移動、スペース二段ジャンプ、E攻撃、Rスキル'],
            ['Streamer: IA','Streamer: AI','Streamer : IA','Streamer: KI','主播：AI','配信者：AI'],


            ['Dual 16:9 + 9:16','Dual 16:9 + 9:16','Double 16:9 + 9:16','Dual 16:9 + 9:16','双画面 16:9 + 9:16','デュアル 16:9 + 9:16'],
            ['Solo 16:9','16:9 Only','16:9 seul','Nur 16:9','仅16:9','16:9のみ'],
            ['Solo 9:16','9:16 Only','9:16 seul','Nur 9:16','仅9:16','9:16のみ'],
            ['Sonido: ON','Sound: ON','Son : ACTIVÉ','Ton: EIN','声音：开','音声：ON'],

            ['Preajustes de Cantidad de Jugadores (Auto-Escala):','Player Count Presets (Auto-scaling):','Préréglages du nombre de joueurs (échelle auto) :','Spielerzahl-Voreinstellungen (Auto-Skalierung):','玩家数量预设（自动缩放）：','プレイヤー数プリセット（自動スケール）：'],
            ['🏟️ 9 Vivos (Iso)','🏟️ 9 Players (Iso)','🏟️ 9 joueurs (Iso)','🏟️ 9 Spieler (Iso)','🏟️ 9人（等距竞技场）','🏟️ 9人（アイソメ）'],
            ['⚡ 4 Vivos (Smash)','⚡ 4 Players (Smash)','⚡ 4 joueurs (Smash)','⚡ 4 Spieler (Smash)','⚡ 4人（Smash）','⚡ 4人（Smash）'],
            ['🥊 2 Vivos (1v1)','🥊 2 Players (1v1)','🥊 2 joueurs (1v1)','🥊 2 Spieler (1v1)','🥊 2人（1对1）','🥊 2人（1対1）'],

            ['💥 K.O. 1 Rival','💥 K.O. 1 Rival','💥 K.-O. d’un rival','💥 Einen Gegner K. o.','💥 击倒1名对手','💥 相手を1人KO'],

            ['⏩ -15s Reloj','⏩ -15s Timer','⏩ Chrono -15 s','⏩ Timer -15 s','⏩ 计时器-15秒','⏩ タイマー-15秒'],
            ['Atajo rápido:','Quick shortcut:','Raccourci :','Tastenkürzel:','快捷键：','ショートカット：'],
            ['Pulsa','Press','Appuyez sur','Drücke','按下','押す'],
            ['Cerrar menú (ESC)','Close (ESC)','Fermer (ESC)','Schließen (ESC)','关闭（ESC）','閉じる（ESC）'],






            ['El streamer puede unirse desde el lobby o durante el combate, con cualquier regla.','The streamer can join from the lobby or during combat under any rule.','Le streamer peut rejoindre depuis le lobby ou pendant le combat, quelle que soit la règle.','Der Streamer kann unabhängig von der Regel aus der Lobby oder während des Kampfes beitreten.','无论采用哪种规则，主播都可以从大厅或战斗中加入。','ルールに関係なく、配信者はロビーまたは戦闘中に参加できます。'],


            ['Guerrero','Warrior','Guerrier','Krieger','战士','戦士'],
            ['Guerrero','Warrior','Guerrier','Krieger','战士','戦士'],
            ['Shinobi','Shinobi','Shinobi','Shinobi','忍者','忍者'],
            ['Titan','Titan','Titan','Titan','巨人','巨人'],
            ['Rayo','Lightning','Foudre','Blitz','闪电','稲妻'],
            ['Hay reingresos ilimitados hasta que el reloj llegue a cero. El streamer también puede participar.','Unlimited re-entry is allowed until the timer reaches zero. The streamer can also participate.','Les retours sont illimités jusqu’à zéro au chronomètre. Le streamer peut également participer.','Bis der Timer null erreicht, sind Wiedereinstiege unbegrenzt. Der Streamer kann ebenfalls teilnehmen.','计时器归零前可无限重返，主播也可以参与。','タイマーがゼロになるまで何度でも再参加でき、配信者も参加できます。'],
            ['El streamer puede unirse desde el lobby o durante el combate, con cualquier regla.','The streamer can join from the lobby or during combat under any rule.','Le streamer peut rejoindre depuis le lobby ou pendant le combat, quelle que soit la règle.','Der Streamer kann unabhängig von der Regel aus der Lobby oder während des Kampfes beitreten.','无论采用哪种规则，主播都可以从大厅或战斗中加入。','ルールに関係なく、配信者はロビーまたは戦闘中に参加できます。'],
            ['para unirte (Escalado automático 1v1 ➔ Smash ➔ Isométrico)','to join (automatic scaling 1v1 ➔ Smash ➔ Isometric)','pour rejoindre (échelle auto 1v1 ➔ Smash ➔ isométrique)','zum Beitreten (automatische Skalierung 1v1 ➔ Smash ➔ Isometrisch)','即可加入（自动切换 1对1 ➔ Smash ➔ 等距模式）','参加するには（自動切替 1対1 ➔ Smash ➔ アイソメトリック）'],


            ['⚡ Smash Plataformas + Doble Salto (Cae a 1v1 en 2 Vivos)','⚡ Smash Platforms + Double Jump (drops to 1v1 at 2 players alive)','⚡ Smash sur plateformes + double saut (passe en 1v1 à 2 joueurs vivants)','⚡ Smash-Plattformen + Doppelsprung (wechselt bei 2 Überlebenden zu 1-gegen-1)','⚡ 平台 Smash + 二段跳（剩余2人时切换至1对1）','⚡ プラットフォームSmash＋二段ジャンプ（生存者2人で1対1に移行）'],



            ['¡El jugador cayó! Escribe !jugar para reingresar.','The player fell! Type !jugar to re-enter.','Le joueur est tombé ! Tapez !jugar pour revenir.','Der Spieler ist gefallen! Gib !jugar ein, um wieder einzusteigen.','玩家倒下了！输入 !jugar 重返战斗。','プレイヤーが倒れました！再参加するには !jugar と入力。'],



            ['❤️ REGLA ACTIVA:','❤️ ACTIVE RULE:','❤️ RÈGLE ACTIVE :','❤️ AKTIVE REGEL:','❤️ 当前规则：','❤️ 現在のルール：'],
            ['⏱️ MODO POR TIEMPO','⏱️ TIMED MODE','⏱️ MODE CHRONOMÉTRÉ','⏱️ ZEITMODUS','⏱️ 限时模式','⏱️ 時間制モード'],
            ['🌐 ENTRADA LIBRE','🌐 FREE ENTRY','🌐 ENTRÉE LIBRE','🌐 FREIER EINTRITT','🌐 自由加入','🌐 自由参加'],

            ['Cada caída consume una vida. Al agotarlas, el participante no puede reingresar hasta la siguiente partida.','Each fall costs one life. Once they run out, the player cannot re-enter until the next match.','Chaque chute coûte une vie. Une fois toutes les vies utilisées, le joueur ne peut plus revenir avant la prochaine partie.','Jeder Sturz kostet ein Leben. Sind alle Leben aufgebraucht, kann der Spieler erst im nächsten Match zurückkehren.','每次倒下会消耗一条命。生命耗尽后，玩家只能在下一场比赛重新加入。','落下すたびにライフを1つ失います。ライフが尽きると次の試合まで再参加できません。'],
            ['Los espectadores pueden entrar y reingresar. El streamer puede unirse desde el botón superior.','Viewers can join and re-enter. The streamer can join using the button above.','Les spectateurs peuvent rejoindre et revenir. Le streamer peut participer avec le bouton ci-dessus.','Zuschauer können beitreten und zurückkehren. Der Streamer kann über die Schaltfläche oben beitreten.','观众可以加入和重返。主播可使用上方按钮加入。','視聴者は参加・再参加できます。配信者は上のボタンから参加できます。'],
            ['¡El jugador cayó! Escribe ','The player fell! Type ','Le joueur est tombé ! Tapez ','Der Spieler ist gefallen! Gib ','玩家倒下了！输入 ','プレイヤーが倒れました！'],
            [' para reingresar.',' to re-enter.',' pour revenir.',' um wieder einzusteigen.','即可重返战斗。','再参加するには'],
            ['⚡ ESCALADO AUTOMÁTICO: MODO SMASH','⚡ AUTO-SCALING: SMASH MODE','⚡ MISE À L’ÉCHELLE AUTO : MODE SMASH','⚡ AUTO-SKALIERUNG: SMASH-MODUS','⚡ 自动切换：Smash模式','⚡ 自動スケール：Smashモード'],
            ['🏟️ ESCALADO AUTOMÁTICO: ARENA ISOMÉTRICA','🏟️ AUTO-SCALING: ISOMETRIC ARENA','🏟️ MISE À L’ÉCHELLE AUTO : ARÈNE ISOMÉTRIQUE','🏟️ AUTO-SKALIERUNG: ISOMETRISCHE ARENA','🏟️ 自动切换：等距竞技场','🏟️ 自動スケール：アイソメトリックアリーナ'],
            ['3 a 8 Jugadores (','3 to 8 Players (','3 à 8 joueurs (','3 bis 8 Spieler (','3至8名玩家（','プレイヤー3～8人（'],
            [') ➔ Plataformas y Doble Salto listos',') ➔ Platforms and Double Jump ready',') ➔ Plateformes et double saut prêts',') ➔ Plattformen und Doppelsprung bereit',') ➔ 平台与二段跳已就绪',') ➔ 平台と二段ジャンプ準備完了'],
            ['9+ Jugadores (','9+ Players (','9+ joueurs (','9+ Spieler (','9名以上玩家（','プレイヤー9人以上（'],
            [') ➔ Coliseo 2.5D activado',') ➔ 2.5D Colosseum activated',') ➔ Colisée 2.5D activé',') ➔ 2.5D-Kolosseum aktiviert',') ➔ 2.5D竞技场已启用',') ➔ 2.5Dコロシアム起動'],
            ['1 VS 1 • DUELO FINAL (DOBLE SALTO)','1 VS 1 • FINAL DUEL (DOUBLE JUMP)','1 VS 1 • DUEL FINAL (DOUBLE SAUT)','1 GEGEN 1 • FINALDUELL (DOPPELSPRUNG)','1对1 • 最终决斗（二段跳）','1対1 • ファイナルデュエル（二段ジャンプ）'],
            ['SMASH PLATAFORMAS (8-3 VIVOS • 2x SALTO)','SMASH PLATFORMS (8–3 ALIVE • DOUBLE JUMP)','SMASH SUR PLATEFORMES (8–3 VIVANTS • DOUBLE SAUT)','SMASH-PLATTFORMEN (8–3 AM LEBEN • DOPPELSPRUNG)','平台Smash（存活8–3人 • 二段跳）','プラットフォームSmash（生存8～3人・二段ジャンプ）'],
            ['ARENA ISOMÉTRICA 2.5D (9+ VIVOS)','2.5D ISOMETRIC ARENA (9+ ALIVE)','ARÈNE ISOMÉTRIQUE 2.5D (9+ VIVANTS)','ISOMETRISCHE ARENA 2.5D (9+ AM LEBEN)','2.5D等距竞技场（存活9人以上）','2.5Dアイソメトリックアリーナ（生存者9人以上）'],
            ['Modo 1 vs 1 Duelo Final + Doble Salto activado','1 vs 1 Final Duel + Double Jump activated','Mode duel final 1 contre 1 + double saut activé','1-gegen-1-Finalduell + Doppelsprung aktiviert','1对1最终决斗+二段跳已启用','1対1ファイナルデュエル＋二段ジャンプを有効化'],
            ['Modo Smash Plataformas (8–3 Vivos) + Doble Salto activado','Smash Platforms mode (8–3 alive) + Double Jump activated','Mode Smash sur plateformes (8–3 vivants) + double saut activé','Smash-Plattformmodus (8–3 am Leben) + Doppelsprung aktiviert','平台Smash模式（存活8–3人）+二段跳已启用','プラットフォームSmashモード（生存8～3人）＋二段ジャンプを有効化'],
            ['Modo Arena Isométrica 2.5D (9+ Vivos) activado — Al caer a 8 cambiará a Smash','2.5D Isometric Arena mode (9+ alive) activated — switches to Smash at 8','Mode arène isométrique 2.5D (9+ vivants) activé — passe à Smash à 8','Modus isometrische Arena 2.5D (9+ am Leben) aktiviert — bei 8 Wechsel zu Smash','2.5D等距竞技场模式（存活9人以上）已启用——降至8人时切换为Smash','2.5Dアイソメトリックアリーナ（生存者9人以上）を有効化—8人でSmashへ切替'],
            ['¡Escenario de Plataformas + Bordes de Abismo + DOBLE SALTO activados!','Platforms, abyss edges and DOUBLE JUMP enabled!','Plateformes, bords du vide et DOUBLE SAUT activés !','Plattformen, Abgrundkanten und DOPPELSPRUNG aktiviert!','平台、深渊边缘和二段跳已启用！','平台・奈落の端・二段ジャンプを有効化！'],
            ['🥊 ¡ÚLTIMOS 2 EN PIE! DUELO FINAL 1 VS 1','🥊 LAST 2 STANDING! FINAL 1 VS 1 DUEL','🥊 DERNIERS 2 DEBOUT ! DUEL FINAL 1 CONTRE 1','🥊 LETZTE 2 IM RING! FINALES 1-GEGEN-1-DUELL','🥊 最后两人！最终1对1决斗','🥊 最後の2人！ファイナル1対1'],
            [' • ¡Doble Salto y Bordes Activos!',' • Double Jump and Stage Edges Active!',' • Double saut et bords actifs !',' • Doppelsprung und Arenaränder aktiv!',' • 二段跳与场地边缘机制已启用！',' • 二段ジャンプとステージ端が有効！'],
            ['¡Coliseo abierto activado para ','Open colosseum activated for ','Colisée ouvert activé pour ','Offenes Kolosseum aktiviert für ','开放竞技场已为','オープンコロシアムを有効化：'],
            [' luchadores!',' fighters!',' combattants !',' Kämpfer!','名战士！','人のファイター！'],
            ['Espíritu','Spirit','Esprit','Geist','精灵','精霊']
        ];

        const I18N_WORDS = {
            'ajustes': ['settings','paramètres','Einstellungen','设置','設定'], 'ajuste': ['setting','réglage','Einstellung','设置','設定'],
            'pausa': ['pause','pause','Pause','暂停','一時停止'], 'pausado': ['paused','en pause','pausiert','已暂停','一時停止'],
            'partida': ['match','partie','Spiel','比赛','試合'], 'jugador': ['player','joueur','Spieler','玩家','プレイヤー'],
            'jugadores': ['players','joueurs','Spieler','玩家','プレイヤー'], 'vivos': ['alive','vivants','am Leben','存活','生存'],
            
            'reingresar': ['re-enter','revenir','wieder beitreten','重新加入','再参加'], 'reingresa': ['re-enters','revient','tritt wieder bei','重新加入','再参加'],
            'caído': ['fallen','éliminé','ausgeschieden','倒下','脱落'], 
            'eliminado': ['eliminated','éliminé','ausgeschieden','淘汰','脱落'], 'eliminada': ['eliminated','éliminée','ausgeschieden','淘汰','脱落'],
            'eliminados': ['eliminated','éliminés','ausgeschieden','淘汰','脱落'], 'tiempo': ['time','temps','Zeit','时间','時間'],
            'restante': ['remaining','restant','verbleibend','剩余','残り'], 'restantes': ['remaining','restantes','verbleibende','剩余','残り'],
            'inicia': ['starts','commence','startet','开始','開始'], 'iniciar': ['start','démarrer','starten','开始','開始'],
            'escribir': ['type','écrire','schreiben','输入','入力'], 'comenta': ['comment','commente','kommentiere','评论','コメント'],
            'unir': ['join','rejoindre','beitreten','加入','参加'], 'entrar': ['join','entrer','beitreten','进入','参加'],
            'libre': ['free','libre','frei','自由','自由'], 
            'máxima': ['maximum','maximale','maximale','最长','最大'], 'máximo': ['maximum','maximum','Maximum','最大','最大'], 'duración': ['duration','durée','Dauer','时长','時間'],
            'rapida': ['quick','rapide','schnell','快速','クイック'], 'rápida': ['quick','rapide','schnell','快速','クイック'], 'normal': ['normal','normal','normal','普通','標準'],
            'superviviente': ['survivor','survivant','Überlebende','幸存者','生存者'], 'campeona': ['champion','championne','Champion','冠军','王者'],
            'puntuación': ['score','score','Punktzahl','得分','スコア'], 'apoyo': ['support','soutien','Unterstützung','支援','サポート'],
            'regla': ['rule','règle','Regel','规则','ルール'], 'reglas': ['rules','règles','Regeln','规则','ルール'], 
            'modo': ['mode','mode','Modus','模式','モード'], 'automática': ['automatic','automatique','automatisch','自动','自動'],
            'jugando': ['playing','en jeu','spielt','正在玩','プレイ中'], 'control': ['control','contrôle','Steuerung','控制','操作'], 'controles': ['controls','commandes','Steuerung','控制','操作'],
            'velocidad': ['speed','vitesse','Geschwindigkeit','速度','速度'], 'simulación': ['simulation','simulation','Simulation','模拟','シミュレーション'], 'ritmo': ['pace','rythme','Tempo','节奏','テンポ'],
            'combate': ['combat','combat','Kampf','战斗','戦闘'], 'pelea': ['fight','combat','Kampf','战斗','戦闘'], 'pantalla': ['screen','écran','Bildschirm','屏幕','画面'], 'pantallas': ['screens','écrans','Bildschirme','屏幕','画面'],
            'sonido': ['sound','son','Ton','声音','音声'], 'mostrar': ['show','afficher','anzeigen','显示','表示'], 'ocultar': ['hide','masquer','ausblenden','隐藏','非表示'],
            'chat': ['chat','chat','Chat','聊天','チャット'], 'audiencia': ['audience','audience','Publikum','观众','視聴者'], 'espectador': ['viewer','spectateur','Zuschauer','观众','視聴者'], 'espectadores': ['viewers','spectateurs','Zuschauer','观众','視聴者'],
            'aleatorio': ['random','aléatoire','zufällig','随机','ランダム'], 'luchador': ['fighter','combattant','Kämpfer','战士','ファイター'], 'aplicar': ['apply','appliquer','anwenden','应用','適用'],
            'acción': ['action','action','Aktion','操作','アクション'], 'habilidad': ['skill','compétence','Fähigkeit','技能','スキル'], 'habilidades': ['skills','compétences','Fähigkeiten','技能','スキル'], 'poderes': ['powers','pouvoirs','Kräfte','技能','技'],
            'regalo': ['gift','cadeau','Geschenk','礼物','ギフト'], 'vidas': ['lives','vies','Leben','条命','ライフ'], 'clases': ['classes','classes','Klassen','职业','クラス'], 'clase': ['class','classe','Klasse','职业','クラス'],
            'campeones': ['champions','champions','Champions','冠军','王者'], 'nuevo': ['new','nouveau','neu','新','新しい'], 'cerrar': ['close','fermer','schließen','关闭','閉じる'], 'reanudar': ['resume','reprendre','fortsetzen','继续','再開'],
            'volver': ['return','retourner','zurückkehren','返回','戻る'], 'reiniciar': ['restart','redémarrer','neu starten','重新开始','再起動'], 'gestión': ['management','gestion','Verwaltung','管理','管理'],
            'laboratorio': ['lab','laboratoire','Labor','实验室','ラボ'], 'pruebas': ['tests','tests','Tests','测试','テスト'], 'cantidad': ['count','nombre','Anzahl','数量','数'], 'acciones': ['actions','actions','Aktionen','操作','アクション'],
            'disposición': ['layout','disposition','Layout','布局','レイアウト'], 'ambos': ['both','les deux','beide','两者','両方'], 'activos': ['active','actifs','aktiv','活动','アクティブ'],
            'presiona': ['press','appuyez','drücke','按','押す'], 'pulsa': ['press','appuyez','drücke','按','押す'], 'atajo': ['shortcut','raccourci','Tastenkürzel','快捷键','ショートカット'],
            'veloz': ['fast','rapide','schnell','快速','高速'], 'rápido': ['fast','rapide','schnell','快速','高速'], 
            'streamer': ['streamer','streamer','Streamer','主播','配信者'], 'jefe': ['boss','chef','Boss','首领','ボス'], 'arena': ['arena','arène','Arena','竞技场','アリーナ'],
            'ganador': ['winner','gagnant','Sieger','赢家','勝者'], 'ganó': ['won','a gagné','gewann','获胜','勝利'], 'gana': ['wins','gagne','gewinnt','获胜','勝つ'],
            'cae': ['falls','tombe','fällt','掉落','落下'], 'cayó': ['fell','est tombé','fiel','倒下','落下した'], 'quedan': ['remain','restent','bleiben','剩余','残る'], 'queda': ['remains','reste','bleibt','剩余','残る'],
            'hasta': ['until','jusqu’à','bis','直到','まで'], 'terminar': ['end','finir','enden','结束','終了'], 'termine': ['ends','se termine','endet','结束','終了'], 'agotadas': ['used up','épuisées','aufgebraucht','用完','使い切った'], 'agotó': ['used up','a épuisé','hat aufgebraucht','用完','使い切った'],
            'vida restante': ['life remaining','vie restante','Leben übrig','剩余生命','残りライフ'], 'vidas restantes': ['lives remaining','vies restantes','Leben übrig','剩余生命','残りライフ'],
            'nuevo lobby': ['new lobby','nouveau lobby','neue Lobby','新大厅','新しいロビー'], 'abierto': ['open','ouvert','offen','开放','公開'], 'entrada': ['entry','entrée','Eintritt','加入','参加'],
            'disponible': ['available','disponible','verfügbar','可用','利用可能'], 'participando': ['participating','participe','nimmt teil','参与中','参加中'],
            'arriba': ['above','ci-dessus','oben','上方','上部'], 'durante': ['during','pendant','während','期间','中'], 'ambas': ['both','les deux','beide','两个','両方'], 'sincronizadas': ['synchronized','synchronisées','synchronisiert','同步','同期'],
            'táctico': ['tactical','tactique','taktisch','战术','戦術'], 'dentro': ['inside','dans','innerhalb','内','内'], 'juego': ['game','jeu','Spiel','游戏','ゲーム'], 'listos': ['ready','prêts','bereit','准备就绪','準備完了'],
            'lista': ['ready','prête','bereit','就绪','準備完了'], 'activo': ['active','actif','aktiv','活动','アクティブ'], 'activa': ['active','active','aktiv','活动','有効'], 'encendido': ['on','activé','ein','开','オン'], 'apagado': ['off','désactivé','aus','关','オフ'],
            'inicio': ['start','début','Start','开始','開始'], 'lobby': ['lobby','lobby','Lobby','大厅','ロビー'], 'por': ['by','par','pro','按',''],
            'minuto': ['minute','minute','Minute','分钟','分'], 'minutos': ['minutes','minutes','Minuten','分钟','分'], 'segundo': ['second','seconde','Sekunde','秒','秒'], 'segundos': ['seconds','secondes','Sekunden','秒','秒'],
            'ráfaga': ['burst','rafale','Serie','连击','連打'], 'crítico': ['critical','critique','kritisch','暴击','会心'], 'energía': ['energy','énergie','Energie','能量','エネルギー'], 'daño': ['damage','dégâts','Schaden','伤害','ダメージ'],
            'escribe': ['type','écris','schreibe','输入','入力'], 'comando': ['command','commande','Befehl','指令','コマンド'], 'enviar': ['send','envoyer','senden','发送','送信'], 'revancha': ['rematch','revanche','Revanche','再战','再戦'],
            'campeón': ['champion','champion','Champion','冠军','王者'], 'caídos': ['fallen','tombés','Gefallene','倒下','脱落'], 'vida': ['life','vie','Leben','命','ライフ'],
            'para': ['to','pour','um zu','以便','ために'], 'unirte': ['join','rejoindre','beitreten','加入','参加'],
            'puede': ['can','peut','kann','可以','できる'], 'botón': ['button','bouton','Schaltfläche','按钮','ボタン'],
            'superior': ['above','supérieur','oben','上方','上部'], 'entradas': ['entries','entrées','Eintritte','加入次数','参加回数'],
            'ilimitados': ['unlimited','illimités','unbegrenzt','无限','無制限'], 'ilimitadas': ['unlimited','illimitées','unbegrenzt','无限','無制限'],
            'plataformas': ['platforms','plateformes','Plattformen','平台','プラットフォーム'], 'doble': ['double','double','Doppel','二段','ダブル'],
            'salto': ['jump','saut','Sprung','跳跃','ジャンプ'], 'isométrico': ['isometric','isométrique','isometrisch','等距','アイソメトリック'],
            'reanudar.': ['resume.','reprendre.','fortsetzen.','继续。','再開する。'], 'cualquier': ['any','tout','jeder','任何','いつでも'],
            'momento': ['time','moment','Zeitpunkt','时候','時'], 'abrir': ['open','ouvrir','öffnen','打开','開く'],
            'o': ['or','ou','oder','或','または'], 'menú': ['menu','menu','Menü','菜单','メニュー'],
            'cambiar': ['switch','changer','wechseln','切换','切り替える'], 'cambia': ['switch','changez','wechsle','切换','切り替え'],
            'unión': ['joining','participation','Beitritt','加入','参加'], 'no puede': ['cannot','ne peut pas','kann nicht','不能','できません'],
            'regresos': ['returns','retours','Rückkehr','返回','再参加'], 'reingreso': ['re-entry','retour','Wiedereinstieg','重返','再参加'],
            'reingresos': ['re-entries','retours','Wiedereinstiege','重返','再参加'], 'reloj': ['timer','chronomètre','Timer','计时器','タイマー'],
            'debe': ['must','doit','muss','必须','必要があります'], 'unirse': ['join','rejoindre','beitreten','加入','参加'],
            'escalado': ['scaling','échelle','Skalierung','切换','スケール'], 'automático': ['automatic','automatique','automatisch','自动','自動']
        };

        function escapeRegExp(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
        function translationIndex(language) { return ({en:0, fr:1, de:2, zh:3, ja:4})[language] ?? -1; }

        // Precompile and sort translation rules once. Language switching walks a large DOM,
        // so sorting lists and constructing hundreds of regular expressions per text node is avoidable work.
        // Explicit UI phrase translations prevent mixed Spanish/text on locale changes.
        // Longer phrases are compiled before shorter words, in all eight languages.
        const UI_ADDITIONAL_PHRASES = [
            // Concise copy for controls and the pause menu. Whole phrases prevent hybrid-language sentences.

            ['Los espectadores pueden entrar y reingresar. El streamer puede unirse desde el botón superior.',
             'Viewers can join or rejoin. The streamer can use the button above.',
             'Les spectateurs peuvent entrer ou revenir. Le streamer utilise le bouton ci-dessus.',
             'Zuschauer können beitreten oder zurückkehren. Der Streamer nutzt die Schaltfläche oben.',
             '观众可加入或重新加入；主播可通过上方按钮参战。',
             '視聴者は参加・再参加できます。配信者は上のボタンから参加できます。',
             'O público pode entrar ou voltar. O streamer usa o botão acima.',
             'Gli spettatori possono entrare o rientrare. Lo streamer usa il pulsante in alto.'],
            ['Simulador de Audiencia','Audience Simulator','Simulateur de spectateurs','Zuschauer-Simulator','观众模拟器','視聴者シミュレーター','Simulador de público','Simulatore del pubblico'],
            ['Comandos, habilidades y eventos sociales de prueba','Test commands, skills and social events','Tester les commandes, compétences et événements sociaux','Testbefehle, Fähigkeiten und soziale Ereignisse','测试指令、技能和社交事件','テスト用コマンド・スキル・ソーシャルイベント','Comandos, habilidades e eventos sociais de teste','Comandi, abilità ed eventi social di prova'],










            ['Eventos · jugadores · reloj','Events · players · timer','Événements · joueurs · chronomètre','Ereignisse · Spieler · Timer','事件 · 玩家 · 计时器','イベント · プレイヤー · タイマー','Eventos · jogadores · relógio','Eventi · giocatori · timer'],
            ['⚔️ Ataque ON','⚔️ Attack ON','⚔️ Attaque ON','⚔️ Angriff EIN','⚔️ 攻击开','⚔️ 攻撃オン','⚔️ Ataque ON','⚔️ Attacco ON'],
            ['⚔️ Ataque OFF','⚔️ Attack OFF','⚔️ Attaque OFF','⚔️ Angriff AUS','⚔️ 攻击关','⚔️ 攻撃オフ','⚔️ Ataque OFF','⚔️ Attacco OFF'],




            ['Lento · 0.5×','Slow · 0.5×','Lent · 0,5×','Langsam · 0,5×','慢速 · 0.5×','低速 · 0.5×','Lento · 0,5×','Lento · 0,5×'],
            ['Rápido · 2×','Fast · 2×','Rapide · 2×','Schnell · 2×','快速 · 2×','高速 · 2×','Rápido · 2×','Veloce · 2×'],
            ['Caos · 4×','Chaos · 4×','Chaos · 4×','Chaos · 4×','混乱 · 4×','カオス · 4×','Caos · 4×','Caos · 4×'],
            ['Suave · 0.5×','Mild · 0.5×','Doux · 0,5×','Sanft · 0,5×','轻微 · 0.5×','弱 · 0.5×','Suave · 0,5×','Leggero · 0,5×'],
            ['Fuerte · 1.5×','Strong · 1.5×','Fort · 1,5×','Stark · 1,5×','强力 · 1.5×','強 · 1.5×','Forte · 1,5×','Forte · 1,5×'],
            ['Épico · 2×','Epic · 2×','Épique · 2×','Episch · 2×','史诗 · 2×','エピック · 2×','Épico · 2×','Epico · 2×'],
            ['Máximo · 3×','Maximum · 3×','Maximum · 3×','Maximum · 3×','最大 · 3×','最大 · 3×','Máximo · 3×','Massimo · 3×'],

            ['Objetivo:','Target:','Cible :','Ziel:','目标：','対象：','Alvo:','Bersaglio:'],

            ['Clase:','Class:','Classe :','Klasse:','职业：','クラス：','Classe:','Classe:'],
            ['sin clase','no class','sans classe','ohne Klasse','无职业','クラスなし','sem classe','senza classe'],
            ['ninguno','none','aucun','keine','无','なし','nenhum','nessuno'],

            ['✏️ Personaje renombrado','✏️ Fighter renamed','✏️ Combattant renommé','✏️ Kämpfer umbenannt','✏️ 角色已更名','✏️ キャラ名を変更','✏️ Personagem renomeado','✏️ Personaggio rinominato']
        ];
        I18N_PHRASES.push(...UI_ADDITIONAL_PHRASES.map(row => row.slice(0, 6)));
        I18N_EXTRA_PHRASES.push(...UI_ADDITIONAL_PHRASES.map(row => [row[0], row[6], row[7]]));
        const UI_PORTUGUESE_ITALIAN_POLISH = [
            ['Clase del protagonista','Protagonist class','Classe du protagoniste','Hauptfigurenklasse','主角职业','主人公のクラス','Classe do Prota','Classe del Prota'],
            ['Unirse como Prota','Join as MC','Rejoindre en tant que MC','Als MC beitreten','作为主角加入','主人公として参加','Entrar como Prota','Entra come Prota'],
            ['Clase → ataque:','Class → attack:','Classe → attaque :','Klasse → Angriff:','职业 → 攻击：','クラス → 攻撃：','Classe → ataque:','Classe → attacco:'],
            ['🎲 poder aleatorio','🎲 random power','🎲 pouvoir aléatoire','🎲 zufällige Fähigkeit','🎲 随机技能','🎲 ランダムスキル','🎲 poder aleatório','🎲 potere casuale'],
            ['🔄 Reingreso','🔄 Re-entry','🔄 Retour','🔄 Wiedereinstieg','🔄 重新加入','🔄 再参加','🔄 Retorno','🔄 Rientro'],
            ['Seguir jugando · LIVE','Keep playing · LIVE','Continuer à jouer · LIVE','Weiter spielen · LIVE','继续游戏 · LIVE','ゲームを続ける · LIVE','Continuar jogando · LIVE','Continua a giocare · LIVE'],
            ['❤️ Por vidas (','❤️ Lives (','❤️ Par vies (','❤️ Leben (','❤️ 生命制（','❤️ ライフ制（','❤️ Por vidas (','❤️ A vite ('],
            ['30 segundos · Rápida','30 seconds · Fast','30 secondes · Rapide','30 Sekunden · Schnell','30秒 · 快速','30秒 · 高速','30 segundos · Rápida','30 secondi · Veloce'],
            ['1 min 30 s · Normal','1 min 30 s · Normal','1 min 30 s · Normal','1 Min. 30 Sek. · Normal','1分30秒 · 普通','1分30秒 · 標準','1 min 30 s · Normal','1 min 30 s · Normale'],
            ['1 vida · Sin reingreso','1 life · No re-entry','1 vie · Sans retour','1 Leben · Kein Wiedereinstieg','1条命 · 不可重返','ライフ1 · 再参加不可','1 vida · Sem retorno','1 vita · Senza rientro'],
            ['Mostrar texto de los poderes','Show power labels','Afficher les noms des pouvoirs','Fähigkeitsnamen anzeigen','显示技能文字','技名を表示','Mostrar texto dos poderes','Mostra nomi delle abilità'],
            ['Atajo rápido:','Quick shortcut:','Raccourci :','Tastenkürzel:','快捷键：','ショートカット：','Atalho rápido:','Scorciatoia:'],
            ['Regalo / Berserk 💎','Gift / Berserk 💎','Cadeau / Berserk 💎','Geschenk / Berserk 💎','礼物 / 狂暴 💎','ギフト / バーサーク 💎','Presente / Berserk 💎','Regalo / Berserk 💎'],
            ['LOBBY • SMASH (8-3)','LOBBY • SMASH (8-3)','LOBBY • SMASH (8-3)','LOBBY • SMASH (8-3)','大厅 • SMASH (8-3)','ロビー • SMASH (8-3)','LOBBY • SMASH (8-3)','LOBBY • SMASH (8-3)'],
            ['⚡ SMASH (8-3)','⚡ SMASH (8-3)','⚡ SMASH (8-3)','⚡ SMASH (8-3)','⚡ SMASH（8-3）','⚡ SMASH（8-3）','⚡ SMASH (8-3)','⚡ SMASH (8-3)'],
            ['HORIZONTAL · Twitch / YouTube / Kick','HORIZONTAL · Twitch / YouTube / Kick','HORIZONTAL · Twitch / YouTube / Kick','HORIZONTAL · Twitch / YouTube / Kick','横屏 · Twitch / YouTube / Kick','横画面 · Twitch / YouTube / Kick','HORIZONTAL · Twitch / YouTube / Kick','ORIZZONTALE · Twitch / YouTube / Kick'],
            ['VERTICAL · TikTok LIVE','VERTICAL · TikTok LIVE','VERTICAL · TikTok LIVE','VERTIKAL · TikTok LIVE','竖屏 · TikTok LIVE','縦画面 · TikTok LIVE','VERTICAL · TikTok LIVE','VERTICALE · TikTok LIVE']
        ];
        I18N_PHRASES.push(...UI_PORTUGUESE_ITALIAN_POLISH.map(row => row.slice(0, 6)));
        I18N_EXTRA_PHRASES.push(...UI_PORTUGUESE_ITALIAN_POLISH.map(row => [row[0],row[6],row[7]]));

        const UI_ACCESSIBILITY_PHRASES = [
            ['Estadísticas de audiencia','Audience statistics','Statistiques du public','Zuschauerstatistik','观众统计','視聴者統計','Estatísticas do público','Statistiche del pubblico'],


            ['Controles táctiles flotantes','Floating touch controls','Commandes tactiles flottantes','Schwebende Touch-Steuerung','浮动触控操作','フローティングタッチ操作','Controles de toque flutuantes','Comandi touch flottanti'],

            ['Joystick virtual de movimiento','Virtual movement joystick','Joystick virtuel de déplacement','Virtueller Bewegungsjoystick','虚拟移动摇杆','移動用バーチャルスティック','Joystick virtual de movimento','Joystick virtuale di movimento'],


            ['Ej: !jugar, G, S, T, Z, E, P…','E.g.: !jugar, G, S, T, Z, E, P…','Ex. : !jugar, G, S, T, Z, E, P…','Z. B.: !jugar, G, S, T, Z, E, P…','例如：!jugar、G、S、T、Z、E、P…','例：!jugar、G、S、T、Z、E、P…','Ex.: !jugar, G, S, T, Z, E, P…','Es.: !jugar, G, S, T, Z, E, P…']
        ];
        I18N_PHRASES.push(...UI_ACCESSIBILITY_PHRASES.map(row => row.slice(0, 6)));
        I18N_EXTRA_PHRASES.push(...UI_ACCESSIBILITY_PHRASES.map(row => [row[0],row[6],row[7]]));

        const UI_FINAL_POLISH = [
            ['Ej:','E.g.:','Ex. :','Z. B.:','例如：','例：','Ex.:','Es.:'],
            ['👑 Prota','👑 MC','👑 MC','👑 MC','👑 主角','👑 主人公','👑 Prota','👑 Prota'],
            ['⚡ Toques/s','⚡ Taps/s','⚡ Taps/s','⚡ Taps/s','⚡ 点赞/秒','⚡ タップ/秒','⚡ Toques/s','⚡ Tocchi/s'],
            ['MANTÉN · GOLPE','HOLD · ATTACK','MAINTENIR · FRAPPER','HALTEN · ANGRIFF','长按 · 攻击','長押し · 攻撃','SEGURE · GOLPE','TIENI PREMUTO · COLPO'],
            ['💥 ¡K.O. DECISIVO! 💥','💥 DECISIVE K.O.! 💥','💥 K.O. DÉCISIF ! 💥','💥 ENTSCHEIDENDER K.O.! 💥','💥 决胜击倒！💥','💥 決着のKO！💥','💥 K.O. DECISIVO! 💥','💥 K.O. DECISIVO! 💥'],
            ['💥 ¡K.O. FINAL! 💥','💥 FINAL K.O.! 💥','💥 K.O. FINAL ! 💥','💥 FINALER K.O.! 💥','💥 最终击倒！💥','💥 ファイナルKO！💥','💥 K.O. FINAL! 💥','💥 K.O. FINALE! 💥'],
            ['Con Ataque OFF, los espectadores quedan inmóviles: no se mueven, saltan ni atacan automáticamente. El protagonista del streamer mantiene sus controles.','With Attack OFF, audience fighters stay still: they do not move, jump or attack automatically. The streamer keeps manual controls.','Quand l’attaque est désactivée, les spectateurs restent immobiles : ils ne bougent pas, ne sautent pas et n’attaquent pas automatiquement. Le streamer conserve ses commandes.','Bei Angriff AUS bleiben Zuschauer unbeweglich: Sie laufen, springen und greifen nicht automatisch an. Der Streamer behält seine Steuerung.','关闭自动攻击时，观众角色保持静止：不会自动移动、跳跃或攻击。主播仍可手动控制。','自動攻撃オフ時、視聴者キャラは自動で移動・ジャンプ・攻撃しません。配信者の手動操作は有効です。','Com Ataque OFF, os lutadores do público ficam parados: não se movem, pulam nem atacam automaticamente. O streamer mantém os controles.','Con Attacco OFF, i combattenti del pubblico restano fermi: non si muovono, saltano o attaccano automaticamente. Lo streamer mantiene i controlli.'],
            ['La simulación está detenida.','The simulation is paused.','La simulation est en pause.','Die Simulation ist pausiert.','模拟已暂停。','シミュレーション一時停止中。','A simulação está pausada.','La simulazione è in pausa.'],
            ['La simulación continúa mientras editas.','The simulation continues while you edit.','La simulation continue pendant vos modifications.','Die Simulation läuft während der Bearbeitung weiter.','编辑设置时模拟继续运行。','設定の編集中もシミュレーションは継続します。','A simulação continua enquanto você edita.','La simulazione continua mentre modifichi le impostazioni.'],
            ['Pausar ahora','Pause now','Mettre en pause','Jetzt pausieren','立即暂停','今すぐ一時停止','Pausar agora','Metti in pausa'],
            ['Mostrar números de daño/curación','Show damage/healing numbers','Afficher les valeurs de dégâts/soins','Schadens-/Heilungszahlen anzeigen','显示伤害/治疗数值','ダメージ・回復数値を表示','Mostrar números de dano/cura','Mostra valori danni/cure'],
            ['Los ajustes de audiencia, boosts y visualización se aplican al instante; no reinician la partida.','Audience, boost and display settings apply instantly without restarting the match.','Les réglages du public, des bonus et de l’affichage s’appliquent immédiatement sans redémarrer la partie.','Zuschauer-, Boost- und Anzeigeeinstellungen werden sofort übernommen; das Match startet nicht neu.','观众、加成和显示设置会立即生效，不会重新开始比赛。','視聴者・ブースト・表示設定は試合を再開せずにすぐ適用されます。','As configurações de público, bônus e exibição são aplicadas imediatamente sem reiniciar a partida.','Le impostazioni di pubblico, bonus e visualizzazione si applicano subito senza riavviare la partita.'],
            ['0.5× · Suave','0.5× · Mild','0,5× · Doux','0,5× · Sanft','0.5× · 轻微','0.5× · 弱','0,5× · Suave','0,5× · Leggero'],
            ['1.5× · Fuerte','1.5× · Strong','1,5× · Fort','1,5× · Stark','1.5× · 强力','1.5× · 強','1,5× · Forte','1,5× · Forte'],
            ['2× · Épico','2× · Epic','2× · Épique','2× · Episch','2× · 史诗','2× · エピック','2× · Épico','2× · Epico'],
            ['❤️ Like / Follow','❤️ Like / Follow','❤️ J’aime / Suivre','❤️ Gefällt mir / Folgen','❤️ 点赞 / 关注','❤️ いいね / フォロー','❤️ Curtir / Seguir','❤️ Mi piace / Segui'],
            ['⭐ Sub / Bits','⭐ Sub / Bits','⭐ Abonnement / Bits','⭐ Abo / Bits','⭐ 订阅 / Bits','⭐ サブスク / Bits','⭐ Inscrição / Bits','⭐ Abbonamento / Bits'],
            ['Normal · 1×','Normal · 1×','Normal · 1×','Normal · 1×','普通 · 1×','標準 · 1×','Normal · 1×','Normale · 1×'],
            ['⚖️ 1.0× Normal','⚖️ 1.0× Normal','⚖️ 1,0× Normal','⚖️ 1,0× Normal','⚖️ 1.0× 普通','⚖️ 1.0× 標準','⚖️ 1,0× Normal','⚖️ 1,0× Normale'],
            ['⚡ Smash (8–3)','⚡ Smash (8–3)','⚡ Smash (8–3)','⚡ Smash (8–3)','⚡ Smash（8–3）','⚡ Smash（8–3）','⚡ Smash (8–3)','⚡ Smash (8–3)'],
            ['Dual 16:9 + 9:16','Dual 16:9 + 9:16','Double 16:9 + 9:16','Beide 16:9 + 9:16','双画面 16:9 + 9:16','両画面 16:9 + 9:16','Duplo 16:9 + 9:16','Doppio 16:9 + 9:16']
        ];
        I18N_PHRASES.push(...UI_FINAL_POLISH.map(row => row.slice(0, 6)));
        I18N_EXTRA_PHRASES.push(...UI_FINAL_POLISH.map(row => [row[0], row[6], row[7]]));
        I18N_EXTRA_PHRASES.push(
            ['Guerrero','Guerreiro','Guerriero'],
            ['Shinobi','Shinobi','Shinobi'],
            ['Titan','Titã','Titano'],
            ['Rayo','Raio','Fulmine'],
            ['Espíritu','Espírito','Spirito']
        );

        Object.assign(I18N_WORDS, {
            'prota':['MC','MC','MC','主角','主人公'],
            'guerrero':['warrior','guerrier','Krieger','战士','戦士'],
            'guerreros':['warriors','guerriers','Krieger','战士','戦士'],
            'shinobi':['shinobi','shinobi','Shinobi','忍者','忍者'],
            'titán':['titan','titan','Titan','巨人','巨人'],
            'titan':['titan','titan','Titan','巨人','巨人'],
            'rayo':['lightning','foudre','Blitz','闪电','稲妻'],
            'espíritu':['spirit','esprit','Geist','精灵','精霊'],
            'objetivo':['target','cible','Ziel','目标','対象'],
            'personaje':['character','personnage','Charakter','角色','キャラクター'],
            'seleccionado':['selected','sélectionné','ausgewählt','已选','選択中'],
            'selecciona':['select','sélectionne','wähle','选择','選ぶ'],
            'comandos':['commands','commandes','Befehle','指令','コマンド'],
            'mensajes':['messages','messages','Nachrichten','消息','メッセージ'],
            'mensaje':['message','message','Nachricht','消息','メッセージ'],
            'automático':['automatic','automatique','automatisch','自动','自動'],
            'on':['on','activé','ein','开启','オン'],
            'off':['off','désactivé','aus','关闭','オフ'],
            'donación':['donation','don','Spende','打赏','寄付'],
            'compartir':['share','partager','teilen','分享','共有'],
            'prueba':['test','test','Test','测试','テスト'],
            'evento':['event','événement','Ereignis','事件','イベント']
        });
        Object.assign(I18N_EXTRA_WORDS, {
            'guerrero':['guerreiro','guerriero'],
            'guerreros':['guerreiros','guerrieri'],
            'shinobi':['shinobi','shinobi'],
            'titan':['titã','titano'],
            'titán':['titã','titano'],
            'rayo':['raio','fulmine'],
            'espíritu':['espírito','spirito'],
            'objetivo':['alvo','bersaglio'],
            'personaje':['personagem','personaggio'],
            'seleccionado':['selecionado','selezionato'],
            'selecciona':['selecione','seleziona'],
            'comandos':['comandos','comandi'],
            'mensajes':['mensagens','messaggi'],
            'mensaje':['mensagem','messaggio'],
            'donación':['doação','donazione'],
            'compartir':['compartilhar','condividi'],
            'prueba':['teste','test'],
            'evento':['evento','evento']
        });

        // Newly introduced social controls: explicit 8-language labels (not word-by-word guessing).
        const SOCIAL_RULE_LABELS = [
            ['Ráfaga Taps (+Empuje)', 'Tap burst (+Knockback)', 'Rafale de taps (+Projection)', 'Tap-Serie (+Rückstoß)', '连点（+击退）', '連続タップ（吹き飛ばし強化）', 'Rajada de toques (+Empurrão)', 'Raffica di tap (+Spinta)'],
            ['❤️ Me gusta (+Daño/Velocidad)', '❤️ Like (+Damage/Speed)', '❤️ J’aime (+Dégâts/Vitesse)', '❤️ Like (+Schaden/Tempo)', '❤️ 点赞（+伤害/速度）', '❤️ いいね（攻撃力・速度アップ）', '❤️ Curtir (+Dano/Velocidade)', '❤️ Mi piace (+Danni/Velocità)'],
            ['🔄 Compartir (+Vida/Inmunidad 10s)', '🔄 Share (+Heal/Immunity 10s)', '🔄 Partager (+Soin/Immunité 10 s)', '🔄 Teilen (+Heilung/Immunität 10 s)', '🔄 分享（+治疗/免疫10秒）', '🔄 シェア（回復・10秒無敵）', '🔄 Compartilhar (+Cura/Imunidade 10s)', '🔄 Condividi (+Cura/Immunità 10s)'],
            ['➕ Seguir', '➕ Follow', '➕ Suivre', '➕ Folgen', '➕ 关注', '➕ フォロー', '➕ Seguir', '➕ Segui']
        ];
        I18N_PHRASES.push(...SOCIAL_RULE_LABELS.map(row => row.slice(0, 6)));
        I18N_EXTRA_PHRASES.push(...SOCIAL_RULE_LABELS.map(row => [row[0], row[6], row[7]]));

        // Social event categories are deliberately short and translated as whole labels.
        const SOCIAL_UNIQUE_POWER_LABELS = [
            ['⭐ Suscripción · Escudo', '⭐ Subscription · Shield', '⭐ Abonnement · Bouclier', '⭐ Abo · Schild', '⭐ 订阅 · 护盾', '⭐ サブスク · シールド', '⭐ Inscrição · Escudo', '⭐ Abbonamento · Scudo'],
            ['💜 Bits · Especial', '💜 Bits · Special', '💜 Bits · Spécial', '💜 Bits · Spezial', '💜 Bits · 必杀技', '💜 Bits · 必殺技', '💜 Bits · Especial', '💜 Bits · Speciale'],
            ['💸 Donación · Regeneración', '💸 Donation · Regeneration', '💸 Don · Régénération', '💸 Spende · Regeneration', '💸 打赏 · 恢复', '💸 寄付 · 回復', '💸 Doação · Regeneração', '💸 Donazione · Rigenerazione'],
            ['💬 Super Chat · Onda', '💬 Super Chat · Shockwave', '💬 Super Chat · Onde de choc', '💬 Super Chat · Schockwelle', '💬 Super Chat · 冲击波', '💬 Super Chat · 衝撃波', '💬 Super Chat · Onda', '💬 Super Chat · Onda d’urto'],
            ['➕ Seguir · Energía', '➕ Follow · Energy', '➕ Suivre · Énergie', '➕ Folgen · Energie', '➕ 关注 · 能量', '➕ フォロー · エネルギー', '➕ Seguir · Energia', '➕ Segui · Energia'],
            ['🌟 Estrella · Crítico', '🌟 Star · Critical', '🌟 Étoile · Critique', '🌟 Stern · Kritisch', '🌟 星星 · 暴击', '🌟 スター · 会心', '🌟 Estrela · Crítico', '🌟 Stella · Critico'],
            ['🌠 Estrellas · Impacto', '🌠 Stars · Strike', '🌠 Étoiles · Frappe', '🌠 Sterne · Angriff', '🌠 星星 · 打击', '🌠 スター · 攻撃', '🌠 Estrelas · Golpe', '🌠 Stelle · Colpo'],
        ];
        I18N_PHRASES.push(...SOCIAL_UNIQUE_POWER_LABELS.map(row => row.slice(0, 6)));
        I18N_EXTRA_PHRASES.push(...SOCIAL_UNIQUE_POWER_LABELS.map(row => [row[0], row[6], row[7]]));

        // UI audit 0.44: whole-phrase translations for every remaining mixed-language text (es,en,fr,de,zh,ja,pt,it).
        const UI_AUDIT_PHRASES = [
            ["Táctil total: izquierda para moverte. Derecha: toca para saltar, doble toque para doble salto; desliza en 8 direcciones (también en diagonal) para golpear, o mantén y apunta arriba/abajo para un especial vertical.","Full touch: left side moves. Right side: tap to jump, double tap for a double jump; swipe in 8 directions (diagonals too) to hit, or hold and aim up/down for a vertical special.","Tactile complet : à gauche pour bouger. À droite : touche pour sauter, double touche pour double saut ; glisse dans 8 directions (diagonales comprises) pour frapper, ou maintiens et vise haut/bas pour un spécial vertical.","Voll-Touch: links bewegen. Rechts: tippen zum Springen, doppelt tippen für Doppelsprung; in 8 Richtungen wischen (auch diagonal) zum Schlagen, oder halten und nach oben/unten zielen für einen vertikalen Spezialangriff.","全触控：左侧移动。右侧：轻点跳跃，双击二段跳；向 8 个方向滑动（含斜向）攻击，或按住并向上/下瞄准释放垂直必杀。","フルタッチ：左で移動。右：タップでジャンプ、ダブルタップで二段ジャンプ。8方向（斜めも）にスワイプで攻撃、長押しで上下に狙うと縦の必殺技。","Toque total: esquerda para mover. Direita: toque para pular, toque duplo para pulo duplo; deslize em 8 direções (diagonais também) para golpear, ou segure e mire para cima/baixo para um especial vertical.","Touch completo: a sinistra ti muovi. A destra: tocca per saltare, doppio tocco per doppio salto; scorri in 8 direzioni (anche in diagonale) per colpire, o tieni premuto e mira su/giù per una speciale verticale."],
            ["Joystick: hasta 5 dedos simultáneos. Mueve y apunta con el analógico en 8 direcciones (también en diagonal) y pulsa ⚔ o ⚡. Tres botones ajustables sin reducir el escenario.","Joystick: up to 5 fingers at once. Move and aim with the stick in 8 directions (diagonals too) and press ⚔ or ⚡. Three adjustable buttons that never shrink the stage.","Joystick : jusqu'à 5 doigts à la fois. Déplace-toi et vise avec le stick dans 8 directions (diagonales comprises) et appuie sur ⚔ ou ⚡. Trois boutons réglables sans réduire la scène.","Joystick: bis zu 5 Finger gleichzeitig. Mit dem Stick in 8 Richtungen (auch diagonal) bewegen und zielen, dann ⚔ oder ⚡ drücken. Drei verstellbare Tasten, ohne die Bühne zu verkleinern.","摇杆：最多同时 5 指。用摇杆向 8 个方向（含斜向）移动和瞄准，再按 ⚔ 或 ⚡。三个可调按钮，不缩小画面。","ジョイスティック：最大5本指まで同時。スティックで8方向（斜めも）に移動・照準し、⚔ か ⚡ を押す。画面を縮めない調整可能な3ボタン。","Joystick: até 5 dedos ao mesmo tempo. Mova e mire com o analógico em 8 direções (diagonais também) e toque ⚔ ou ⚡. Três botões ajustáveis sem reduzir o cenário.","Joystick: fino a 5 dita insieme. Muoviti e mira con la levetta in 8 direzioni (anche in diagonale) e premi ⚔ o ⚡. Tre pulsanti regolabili senza ridurre la scena."],
            ["Escribe una sola letra en el chat:","Type a single letter in chat:","Écris une seule lettre dans le chat :","Schreib nur einen Buchstaben in den Chat:","在聊天中只输入一个字母：","チャットに1文字だけ書こう：","Escreva só uma letra no chat:","Scrivi una sola lettera in chat:"],
            ["Tu poder","Your power","Ton pouvoir","Deine Kraft","你的技能","自分の技","Seu poder","Il tuo potere"],
            ["¡A UN MENSAJE DE PELEAR!","ONE MESSAGE FROM THE FIGHT!","À UN MESSAGE DU COMBAT !","EINE NACHRICHT BIS ZUM KAMPF!","一条消息就能参战！","メッセージ1つでバトル！","A UMA MENSAGEM DA LUTA!","A UN MESSAGGIO DALLA LOTTA!"],
            ["en el LIVE y entra a la arena!","on the LIVE and jump in!","dans le LIVE et entre dans l'arène !","im LIVE und spring in die Arena!","进入竞技场！","で今すぐ参戦！","na LIVE e entre na arena!","nella LIVE ed entra nell'arena!"],
            ["Luego elige clase con los comandos de arriba.","Then pick a class with the commands above.","Puis choisis ta classe avec les commandes ci-dessus.","Dann Klasse mit den Befehlen oben wählen.","然后用上方指令选择职业。","上のコマンドでクラスを選ぼう。","Depois escolha a classe com os comandos acima.","Poi scegli la classe con i comandi sopra."],
            ["⚔ ¡A PELEAR!","⚔ FIGHT!","⚔ COMBAT !","⚔ KAMPF!","⚔ 开战！","⚔ ファイト！","⚔ LUTAR!","⚔ COMBATTI!"],
            ["en TikTok y entra ya!","on TikTok and jump in!","sur TikTok et entre !","auf TikTok und mach mit!","立即加入！","で今すぐ参戦！","no TikTok e entre já!","su TikTok ed entra ora!"],
            ["Elige clase con los comandos de arriba.","Pick a class with the commands above.","Choisis ta classe avec les commandes ci-dessus.","Klasse mit den Befehlen oben wählen.","用上方指令选择职业。","上のコマンドでクラスを選ぼう。","Escolha a classe com os comandos acima.","Scegli la classe con i comandi sopra."],
            ["Público","Audience","Public","Publikum","观众","視聴者","Público","Pubblico"],
            ["Poderes","Powers","Pouvoirs","Kräfte","技能","必殺技","Poderes","Poteri"],
            ["Bots","Bots","Bots","Bots","机器人","ボット","Bots","Bot"],
            ["Los bots pelean solos.","Bots fight on their own.","Les bots se battent seuls.","Bots kämpfen allein.","机器人自动战斗。","ボットが自動で戦う。","Os bots lutam sozinhos.","I bot combattono da soli."],
            ["Para TikTok LIVE, abre la app en tu PC (npm.cmd start).","For TikTok LIVE, run the app on your PC (npm.cmd start).","Pour TikTok LIVE, lance l'app sur ton PC (npm.cmd start).","Für TikTok LIVE die App am PC starten (npm.cmd start).","连接 TikTok LIVE 请在电脑运行（npm.cmd start）。","TikTok LIVE は PC で起動（npm.cmd start）。","Para TikTok LIVE, abra o app no PC (npm.cmd start).","Per TikTok LIVE avvia l'app sul PC (npm.cmd start)."],
            ["Modo OBS","OBS Mode","Mode OBS","OBS-Modus","OBS 模式","OBS モード","Modo OBS","Modalità OBS"],
            ["Salir de OBS","Exit OBS","Quitter OBS","OBS beenden","退出 OBS","OBS を終了","Sair do OBS","Esci da OBS"],
            ["🎥 Modo OBS","🎥 OBS Mode","🎥 Mode OBS","🎥 OBS-Modus","🎥 OBS 模式","🎥 OBS モード","🎥 Modo OBS","🎥 Modalità OBS"],
            ["Una vista","One view","Une vue","Eine Ansicht","单画面","単独表示","Uma vista","Una vista"],
            ["⛶ Una vista","⛶ One view","⛶ Une vue","⛶ Eine Ansicht","⛶ 单画面","⛶ 単独表示","⛶ Uma vista","⛶ Una vista"],
            ["Pruebas","Tests","Tests","Tests","测试","テスト","Testes","Test"],
            ["🧪 Pruebas","🧪 Tests","🧪 Tests","🧪 Tests","🧪 测试","🧪 テスト","🧪 Testes","🧪 Test"],
            ["Pausa y ajustes","Pause & settings","Pause et réglages","Pause & Optionen","暂停与设置","一時停止と設定","Pausa e ajustes","Pausa e opzioni"],
            ["Se aplica al momento. Cierra para seguir.","Applies instantly. Close to resume.","Effet immédiat. Fermez pour reprendre.","Wirkt sofort. Schließen zum Weitermachen.","立即生效。关闭后继续。","すぐ反映。閉じて再開。","Vale na hora. Feche para seguir.","Effetto immediato. Chiudi per riprendere."],
            ["⤡ Salir","⤡ Exit","⤡ Quitter","⤡ Beenden","⤡ 退出","⤡ 終了","⤡ Sair","⤡ Esci"],
            ["⛶ Solo 16:9","⛶ 16:9 only","⛶ 16:9 seul","⛶ Nur 16:9","⛶ 仅 16:9","⛶ 16:9 のみ","⛶ Só 16:9","⛶ Solo 16:9"],
            ["⛶ Solo 9:16","⛶ 9:16 only","⛶ 9:16 seul","⛶ Nur 9:16","⛶ 仅 9:16","⛶ 9:16 のみ","⛶ Só 9:16","⛶ Solo 9:16"],
            ["↺ Ordenar paneles","↺ Reset panels","↺ Réinitialiser panneaux","↺ Panels zurücksetzen","↺ 重置面板","↺ パネルを戻す","↺ Reorganizar painéis","↺ Riordina pannelli"],
            ["Ordenar paneles","Reset panels","Réinitialiser panneaux","Panels zurücksetzen","重置面板","パネルを戻す","Reorganizar painéis","Riordina pannelli"],
            ["🔄 ¡Revancha!","🔄 Rematch!","🔄 Revanche !","🔄 Revanche!","🔄 再战！","🔄 再戦！","🔄 Revanche!","🔄 Rivincita!"],
            ["🚪 Al lobby","🚪 To lobby","🚪 Au lobby","🚪 Zur Lobby","🚪 回大厅","🚪 ロビーへ","🚪 Ao lobby","🚪 Alla lobby"],
            ["💬 Chat","💬 Chat","💬 Chat","💬 Chat","💬 聊天","💬 チャット","💬 Chat","💬 Chat"],
            ["Chat de prueba","Test chat","Chat de test","Testchat","测试聊天","テストチャット","Chat de teste","Chat di prova"],
            ["Aquí sale el chat.","Chat shows up here.","Le chat apparaît ici.","Hier erscheint der Chat.","聊天显示在这里。","ここにチャットが出ます。","O chat aparece aqui.","Qui compare la chat."],
            ["Chat y comandos","Chat & commands","Chat et commandes","Chat & Befehle","聊天与指令","チャットとコマンド","Chat e comandos","Chat e comandi"],
            ["Escribe y envía","Type and send","Écris et envoie","Schreiben und senden","输入并发送","入力して送信","Escreva e envie","Scrivi e invia"],
            ["Escribe un comando 👇","Type a command 👇","Tape une commande 👇","Befehl eingeben 👇","输入指令 👇","コマンドを入力 👇","Digite um comando 👇","Scrivi un comando 👇"],
            ["💬 Burbuja al hablar","💬 Speech bubble","💬 Bulle de dialogue","💬 Sprechblase","💬 显示气泡","💬 吹き出し","💬 Balão de fala","💬 Fumetto"],
            ["⚡ Poderes","⚡ Powers","⚡ Pouvoirs","⚡ Kräfte","⚡ 技能","⚡ 必殺技","⚡ Poderes","⚡ Poteri"],
            ["❤️ Público","❤️ Audience","❤️ Public","❤️ Publikum","❤️ 观众","❤️ 視聴者","❤️ Público","❤️ Pubblico"],
            ["👥 Jugadores","👥 Players","👥 Joueurs","👥 Spieler","👥 玩家","👥 プレイヤー","👥 Jogadores","👥 Giocatori"],
            ["🏟 Arenas","🏟 Arenas","🏟 Arènes","🏟 Arenen","🏟 场地","🏟 ステージ","🏟 Arenas","🏟 Arene"],
            ["No sale en la captura de OBS.","Not shown in the OBS capture.","Absent de la capture OBS.","Nicht in der OBS-Aufnahme.","不会出现在 OBS 画面中。","OBS の映像には映りません。","Não aparece na captura do OBS.","Non appare nella cattura OBS."],
            ["🧪 Arena de prueba","🧪 Test arena","🧪 Arène de test","🧪 Testarena","🧪 测试场地","🧪 テストステージ","🧪 Arena de teste","🧪 Arena di prova"],
            ["Arena de prueba","Test arena","Arène de test","Testarena","测试场地","テストステージ","Arena de teste","Arena di prova"],
            ["💬 Chat simulado","💬 Simulated chat","💬 Chat simulé","💬 Simulierter Chat","💬 模拟聊天","💬 模擬チャット","💬 Chat simulado","💬 Chat simulato"],
            ["¡Cargar!","Load!","Charger !","Laden!","载入！","ロード！","Carregar!","Carica!"],
            ["Regalos","Gifts","Cadeaux","Geschenke","礼物","ギフト","Presentes","Regali"],
            ["Twitch, YouTube y Facebook","Twitch, YouTube and Facebook","Twitch, YouTube et Facebook","Twitch, YouTube und Facebook","Twitch、YouTube 和 Facebook","Twitch・YouTube・Facebook","Twitch, YouTube e Facebook","Twitch, YouTube e Facebook"],
            ["➕ Entrar","➕ Join","➕ Entrer","➕ Beitreten","➕ 加入","➕ 参加","➕ Entrar","➕ Entra"],
            ["Al azar (puede usar el poder)","Random (power-ready)","Au hasard (pouvoir prêt)","Zufällig (Kraft bereit)","随机（可用技能）","ランダム（必殺技可）","Aleatório (com poder)","Casuale (potere pronto)"],
            ["Clase","Class","Classe","Klasse","职业","クラス","Classe","Classe"],
            ["Su clase","Their class","Sa classe","Eigene Klasse","原职业","自分のクラス","Classe dele","Sua classe"],
            ["Cambiar clase para probar","Switch class to test","Changer de classe","Klasse wechseln","切换职业测试","クラスを変えて試す","Trocar classe","Cambia classe"],
            ["El elegido lanza el poder.","The chosen one fires the power.","L'élu lance le pouvoir.","Der Gewählte setzt die Kraft ein.","被选中者释放技能。","選ばれた人が必殺技を出す。","O escolhido lança o poder.","Il prescelto lancia il potere."],
            ["¡Listo!","Ready!","Prêt !","Bereit!","就绪！","準備OK！","Pronto!","Pronto!"],
            ["Energía llena al instante. En el lobby, empieza la pelea.","Full energy at once. In the lobby it starts the fight.","Énergie pleine. Au lobby, lance le combat.","Volle Energie. In der Lobby startet der Kampf.","能量立即充满。在大厅会开战。","即エネルギー満タン。ロビーなら開戦。","Energia cheia. No lobby, começa a luta.","Energia piena. In lobby avvia lo scontro."],
            ["Comando","Command","Commande","Befehl","指令","コマンド","Comando","Comando"],
            ["Aún sin probar","Not tested yet","Pas encore testé","Noch nicht getestet","尚未测试","まだ未テスト","Ainda sem teste","Non ancora provato"],
            ["⚔️ Atacan solos","⚔️ Auto attack","⚔️ Attaque auto","⚔️ Auto-Angriff","⚔️ 自动攻击","⚔️ 自動攻撃","⚔️ Atacan solos","⚔️ Attacco automatico"],
            ["💬 Ritmo del chat","💬 Chat pace","💬 Rythme du chat","💬 Chat-Tempo","💬 聊天节奏","💬 チャットの速さ","💬 Ritmo do chat","💬 Ritmo della chat"],
            ["⚡ Fuerza del público","⚡ Audience power","⚡ Force du public","⚡ Publikumskraft","⚡ 观众力量","⚡ 視聴者パワー","⚡ Força do público","⚡ Forza del pubblico"],
            ["⏩ +15 s","⏩ +15 s","⏩ +15 s","⏩ +15 s","⏩ +15 秒","⏩ +15 秒","⏩ +15 s","⏩ +15 s"],
            ["▶ Conectar LIVE","▶ Connect LIVE","▶ Connecter LIVE","▶ LIVE verbinden","▶ 连接直播","▶ LIVE に接続","▶ Conectar LIVE","▶ Collega LIVE"],
            ["Probar","Test","Tester","Testen","测试","テスト","Testar","Prova"],
            ["La pelea sigue mientras ajustas.","The fight goes on while you adjust.","Le combat continue pendant les réglages.","Der Kampf läuft weiter.","调整时战斗继续。","調整中も試合は続く。","A luta segue enquanto ajusta.","Lo scontro continua mentre regoli."],
            ["✕ Cerrar","✕ Close","✕ Fermer","✕ Schließen","✕ 关闭","✕ 閉じる","✕ Fechar","✕ Chiudi"],
            ["📡 Público","📡 Audience","📡 Public","📡 Publikum","📡 观众","📡 視聴者","📡 Público","📡 Pubblico"],
            ["🖥 Pantalla y OBS","🖥 Screen & OBS","🖥 Écran et OBS","🖥 Bild & OBS","🖥 画面与 OBS","🖥 画面と OBS","🖥 Tela e OBS","🖥 Schermo e OBS"],
            ["🔊 Sonido e idioma","🔊 Sound & language","🔊 Son et langue","🔊 Ton & Sprache","🔊 声音与语言","🔊 音と言語","🔊 Som e idioma","🔊 Audio e lingua"],
            ["Sin pausar la pelea.","No pause needed.","Sans mettre en pause.","Ohne Pause.","无需暂停。","一時停止不要。","Sem pausar a luta.","Senza pausa."],
            ["Reglas de entrada","Entry rules","Règles d'entrée","Beitrittsregeln","加入规则","参加ルール","Regras de entrada","Regole di ingresso"],
            ["Cada caída gasta una vida.","Each fall costs a life.","Chaque chute coûte une vie.","Jeder Sturz kostet ein Leben.","每次掉落扣一条命。","落ちるたびにライフ −1。","Cada queda custa uma vida.","Ogni caduta costa una vita."],
            ["Vuelve sin límite hasta que acabe el reloj.","Rejoin freely until time runs out.","Retour libre jusqu'à la fin du temps.","Unbegrenzt zurück bis Zeitende.","时间结束前可无限复活。","時間切れまで何度でも復帰。","Volta à vontade até o tempo acabar.","Rientri liberi fino allo scadere."],
            ["Entra y vuelve cuando quieras.","Join and rejoin anytime.","Entrée et retour libres.","Jederzeit beitreten.","随时加入与复活。","いつでも参加・復帰。","Entre e volte quando quiser.","Entra e rientra quando vuoi."],
            ["⏱️ Cuenta atrás automática","⏱️ Auto countdown","⏱️ Compte à rebours auto","⏱️ Auto-Countdown","⏱️ 自动倒计时","⏱️ 自動カウントダウン","⏱️ Contagem automática","⏱️ Conto alla rovescia auto"],
            ["Apagado: tú decides cuándo empieza.","Off: you start each round.","Désactivé : vous lancez.","Aus: du startest selbst.","关闭：手动开始。","オフ：手動で開始。","Desligado: você inicia.","Spento: avvii tu."],
            ["⏱️ Tiempo de pelea","⏱️ Fight time","⏱️ Durée du combat","⏱️ Kampfzeit","⏱️ 战斗时长","⏱️ 試合時間","⏱️ Tempo de luta","⏱️ Durata scontro"],
            ["A cero gana el mejor que siga vivo.","At zero, the best survivor wins.","À zéro, le meilleur survivant gagne.","Bei null gewinnt der beste Überlebende.","归零时存活最佳者获胜。","0 で生存トップが勝利。","No zero, vence o melhor vivo.","A zero vince il miglior superstite."],
            ["❤️ Vidas","❤️ Lives","❤️ Vies","❤️ Leben","❤️ 生命","❤️ ライフ","❤️ Vidas","❤️ Vite"],
            ["Entrar ya gasta la vida 1.","Joining uses life 1.","Entrer utilise la vie 1.","Beitritt zählt als Leben 1.","加入即消耗第 1 条命。","参加でライフ 1 を使用。","Entrar já usa a vida 1.","Entrare usa la vita 1."],
            ["Sala:","Room:","Salle :","Raum:","房间：","ルーム：","Sala:","Sala:"],
            ["Al lobby","To lobby","Au lobby","Zur Lobby","回大厅","ロビーへ","Ao lobby","Alla lobby"],
            ["Reiniciar","Restart","Recommencer","Neu starten","重新开始","リスタート","Reiniciar","Ricomincia"],
            ["Velocidad de la pelea:","Fight speed:","Vitesse du combat :","Kampftempo:","战斗速度：","試合スピード：","Velocidade da luta:","Velocità scontro:"],
            ["Máx. jugadores (2–128)","Max players (2–128)","Joueurs max (2–128)","Max. Spieler (2–128)","最多玩家（2–128）","最大人数（2–128）","Máx. jogadores (2–128)","Max giocatori (2–128)"],
            ["Clase de la ronda","Round class","Classe de la manche","Rundenklasse","本轮职业","ラウンドのクラス","Classe da rodada","Classe del round"],
            ["🎮 Tu luchador (Prota)","🎮 Your fighter (MC)","🎮 Ton combattant (MC)","🎮 Dein Kämpfer (MC)","🎮 你的斗士（主角）","🎮 あなた（主人公）","🎮 Seu lutador (Prota)","🎮 Il tuo lottatore (MC)"],
            ["🎮 Lo controlo yo","🎮 I control it","🎮 Je le contrôle","🎮 Ich steuere","🎮 我来操控","🎮 自分で操作","🎮 Eu controlo","🎮 Lo controllo io"],
            ["🖥 Pantallas y OBS","🖥 Screens & OBS","🖥 Écrans et OBS","🖥 Bildschirme & OBS","🖥 屏幕与 OBS","🖥 画面と OBS","🖥 Telas e OBS","🖥 Schermi e OBS"],
            ["Qué ves al preparar","Prep view","Vue de préparation","Vorbereitungsansicht","准备视图","準備中の表示","Vista de preparo","Vista di preparazione"],
            ["▥ Las dos","▥ Both","▥ Les deux","▥ Beide","▥ 双画面","▥ 両方","▥ As duas","▥ Entrambe"],
            ["📐 Ajuste para OBS","📐 OBS fit","📐 Réglage OBS","📐 OBS-Anpassung","📐 OBS 调整","📐 OBS 調整","📐 Ajuste para OBS","📐 Regolazione OBS"],
            ["Ajústalo antes de salir en vivo. Se ve en Modo OBS.","Set it before going live. Visible in OBS Mode.","À régler avant le direct. Visible en mode OBS.","Vor dem Livegang einstellen. Sichtbar im OBS-Modus.","开播前调整，在 OBS 模式中可见。","配信前に調整。OBS モードで確認。","Ajuste antes da live. Veja no Modo OBS.","Regola prima della diretta. Visibile in modalità OBS."],
            ["Abre Modo OBS para ver los tamaños.","Open OBS Mode to see sizes.","Ouvrez le mode OBS pour voir les tailles.","OBS-Modus öffnen, um Größen zu sehen.","打开 OBS 模式查看尺寸。","OBS モードでサイズを確認。","Abra o Modo OBS para ver tamanhos.","Apri la modalità OBS per le misure."],
            ["👁 Info en pantalla","👁 On-screen info","👁 Infos à l'écran","👁 Bildschirm-Infos","👁 画面信息","👁 画面の情報","👁 Info na tela","👁 Info a schermo"],
            ["Solo cambia lo que se ve.","Only changes what is shown.","Change seulement l'affichage.","Ändert nur die Anzeige.","只改变显示内容。","表示だけ変わります。","Só muda o que aparece.","Cambia solo ciò che si vede."],
            ["100 % = se ve del todo.","100% = fully visible.","100 % = totalement visible.","100 % = voll sichtbar.","100% = 完全可见。","100% = 完全表示。","100% = totalmente visível.","100% = del tutto visibile."],
            ["0 % = cámara quieta.","0% = steady camera.","0 % = caméra fixe.","0 % = ruhige Kamera.","0% = 镜头不晃。","0% = カメラ固定。","0% = câmera parada.","0% = camera ferma."],
            ["👥 Público y chat","👥 Audience & chat","👥 Public et chat","👥 Publikum & Chat","👥 观众与聊天","👥 視聴者とチャット","👥 Público e chat","👥 Pubblico e chat"],
            ["🤝 Frecuencia de bots","🤝 Bot frequency","🤝 Fréquence des bots","🤝 Bot-Häufigkeit","🤝 机器人频率","🤝 ボットの頻度","🤝 Frequência dos bots","🤝 Frequenza dei bot"],
            ["💬 Mensajes guardados","💬 Messages kept","💬 Messages gardés","💬 Gespeicherte Nachrichten","💬 保留消息数","💬 保存件数","💬 Mensagens guardadas","💬 Messaggi tenuti"],
            ["Borrar chat","Clear chat","Vider le chat","Chat leeren","清空聊天","チャット消去","Limpar chat","Svuota chat"],
            ["En pausa","While paused","En pause","In der Pause","暂停时","一時停止中","Em pausa","In pausa"],
            ["Guardar y ejecutar después","Queue for later","Mettre en file","Für später speichern","稍后执行","あとで実行","Guardar para depois","Metti in coda"],
            ["Solo mostrar","Show only","Afficher seulement","Nur anzeigen","仅显示","表示のみ","Só mostrar","Solo mostra"],
            ["🧩 Paneles","🧩 Panels","🧩 Panneaux","🧩 Panels","🧩 面板","🧩 パネル","🧩 Painéis","🧩 Pannelli"],
            ["Se guarda solo.","Saved automatically.","Enregistré automatiquement.","Wird automatisch gespeichert.","自动保存。","自動で保存。","Salvo automaticamente.","Salvato in automatico."],
            ["Reglas","Rules","Règles","Regeln","规则","ルール","Regras","Regole"],
            ["Sin poderes · con regalos","No powers · gifts on","Sans pouvoirs · cadeaux","Ohne Kräfte · mit Geschenken","无技能 · 有礼物","必殺技なし・ギフトあり","Sem poderes · com presentes","Senza poteri · con regali"],
            ["Solo golpes","Punches only","Coups seulement","Nur Schläge","仅普通攻击","通常攻撃のみ","Só golpes","Solo colpi"],
            ["Guardado en este navegador.","Saved in this browser.","Enregistré dans ce navigateur.","In diesem Browser gespeichert.","已保存在此浏览器。","このブラウザに保存。","Salvo neste navegador.","Salvato in questo browser."],
            ["Reglas de fábrica","Default rules","Règles par défaut","Standardregeln","恢复默认规则","初期ルールに戻す","Regras padrão","Regole predefinite"],
            ["Quién lanza especiales","Who fires specials","Qui lance les spéciaux","Wer Spezialangriffe auslöst","谁释放必杀","必殺技を出すのは","Quem lança especiais","Chi lancia le speciali"],
            ["Público libre","Open audience","Public libre","Offenes Publikum","观众自由参与","視聴者は自由参加","Público livre","Pubblico libero"],
            ["⚖️ Equilibrio","⚖️ Balance","⚖️ Équilibre","⚖️ Balance","⚖️ 平衡","⚖️ バランス","⚖️ Equilíbrio","⚖️ Equilibrio"],
            ["¿A quién ataca cada clase?","Who each class attacks","Qui chaque classe attaque","Wen jede Klasse angreift","各职业攻击谁","各クラスの狙い","Quem cada classe ataca","Chi attacca ogni classe"],
            ["El margen es distancia extra al rival más cercano.","Margin = extra distance to the nearest rival.","Marge = distance en plus vers le rival le plus proche.","Spielraum = Zusatzdistanz zum nächsten Gegner.","余量 = 到最近对手的额外距离。","余裕 = 最寄りの敵への追加距離。","Margem = distância extra ao rival mais perto.","Margine = distanza extra dal rivale più vicino."],
            ["Volver a lo normal","Back to default","Retour par défaut","Zurück zum Standard","恢复默认","初期に戻す","Voltar ao padrão","Torna al predefinito"],
            ["Si cambias reglas, cambian los resultados.","Change rules, change results.","Autres règles, autres résultats.","Andere Regeln, andere Ergebnisse.","规则变化会改变结果。","ルールで結果も変わる。","Outras regras, outros resultados.","Regole diverse, risultati diversi."],
            ["El radar solo informa.","The radar is just info.","Le radar est informatif.","Das Radar dient nur zur Info.","雷达仅供参考。","レーダーは参考用。","O radar só informa.","Il radar è solo informativo."],
            ["Rendimiento","Performance","Performances","Leistung","性能","パフォーマンス","Desempenho","Prestazioni"],
            ["Chispas y efectos","Sparks & effects","Étincelles et effets","Funken & Effekte","火花与特效","火花とエフェクト","Faíscas e efeitos","Scintille ed effetti"],
            ["FPS máximos","Max FPS","FPS max","Max. FPS","最高 FPS","最大 FPS","FPS máximo","FPS massimi"],
            ["Solo cambia el dibujo; las capturas siguen en Full HD.","Only drawing changes; captures stay Full HD.","Seul le rendu change ; captures en Full HD.","Nur die Grafik ändert sich; Aufnahmen bleiben Full HD.","只影响绘制；画面保持全高清。","描画のみ変更。映像は Full HD のまま。","Só muda o desenho; capturas em Full HD.","Cambia solo il disegno; catture in Full HD."],
            ["Reiniciar sesión","Reset session","Réinitialiser la session","Sitzung zurücksetzen","重置会话","セッションをリセット","Reiniciar sessão","Reimposta sessione"],
            ["Guardar diagnóstico","Save diagnostics","Enregistrer le diagnostic","Diagnose speichern","保存诊断","診断を保存","Salvar diagnóstico","Salva diagnostica"],
            ["Paneles izquierdos", "Left panels", "Panneaux de gauche", "Linke Panels", "左侧面板", "左パネル", "Painéis à esquerda", "Pannelli a sinistra"],
            ["Paneles derechos", "Right panels", "Panneaux de droite", "Rechte Panels", "右侧面板", "右パネル", "Painéis à direita", "Pannelli a destra"],
            ["Paneles inferiores", "Bottom panels", "Panneaux du bas", "Untere Panels", "底部面板", "下パネル", "Painéis inferiores", "Pannelli in basso"],
            ["Paneles flotantes", "Floating panels", "Panneaux flottants", "Schwebende Panels", "浮动面板", "フローティングパネル", "Painéis flutuantes", "Pannelli fluttuanti"],
            ["Izquierda", "Left", "Gauche", "Links", "左侧", "左", "Esquerda", "Sinistra"],
            ["Derecha", "Right", "Droite", "Rechts", "右侧", "右", "Direita", "Destra"],
            ["Abajo", "Bottom", "Bas", "Unten", "底部", "下", "Embaixo", "In basso"],
            ["Flotante", "Floating", "Flottant", "Schwebend", "浮动", "フローティング", "Flutuante", "Fluttuante"],
            ["Ancho de columna izquierda", "Left column width", "Largeur de la colonne de gauche", "Breite der linken Spalte", "左栏宽度", "左列の幅", "Largura da coluna esquerda", "Larghezza colonna sinistra"],
            ["Ancho de columna derecha", "Right column width", "Largeur de la colonne de droite", "Breite der rechten Spalte", "右栏宽度", "右列の幅", "Largura da coluna direita", "Larghezza colonna destra"],
            ["Ancho de herramientas de Stream", "Stream tools width", "Largeur des outils de stream", "Breite der Stream-Werkzeuge", "直播工具宽度", "配信ツールの幅", "Largura das ferramentas de stream", "Larghezza strumenti stream"],
            ["Herramientas de Stream", "Stream tools", "Outils de stream", "Stream-Werkzeuge", "直播工具", "配信ツール", "Ferramentas de stream", "Strumenti stream"],
            ["Ocultar herramientas", "Hide tools", "Masquer les outils", "Werkzeuge ausblenden", "隐藏工具", "ツールを隠す", "Ocultar ferramentas", "Nascondi strumenti"],
            ["Acoplar panel", "Dock panel", "Ancrer le panneau", "Panel andocken", "停靠面板", "パネルをドッキング", "Encaixar painel", "Aggancia pannello"],
            ["Arrastrar panel", "Drag panel", "Déplacer le panneau", "Panel ziehen", "拖动面板", "パネルをドラッグ", "Arrastar painel", "Trascina pannello"],
            ["Arrastra para mover el panel", "Drag to move the panel", "Faites glisser pour déplacer le panneau", "Ziehen, um das Panel zu verschieben", "拖动以移动面板", "ドラッグしてパネルを移動", "Arraste para mover o painel", "Trascina per spostare il pannello"],
            ["Mover panel", "Move panel", "Déplacer le panneau", "Panel verschieben", "移动面板", "パネルを移動", "Mover painel", "Sposta pannello"],
            ["Minimizar panel", "Minimize panel", "Réduire le panneau", "Panel minimieren", "最小化面板", "パネルを最小化", "Minimizar painel", "Riduci pannello"],
            ["Transparencia del panel de pruebas", "Test panel transparency", "Transparence du panneau de test", "Transparenz des Testpanels", "测试面板透明度", "テストパネルの透明度", "Transparência do painel de testes", "Trasparenza del pannello di prova"],
            ["Transparencia del panel", "Panel transparency", "Transparence du panneau", "Panel-Transparenz", "面板透明度", "パネルの透明度", "Transparência do painel", "Trasparenza del pannello"],
            ["Arrastra un panel aquí", "Drag a panel here", "Faites glisser un panneau ici", "Panel hierher ziehen", "将面板拖到这里", "ここにパネルをドラッグ", "Arraste um painel aqui", "Trascina qui un pannello"],
            ["Restablece solo la distribución de este modo; conserva la partida y la calibración OBS", "Resets only this mode's layout; keeps the match and OBS calibration", "Réinitialise seulement la disposition de ce mode ; conserve la partie et le calibrage OBS", "Setzt nur das Layout dieses Modus zurück; Spiel und OBS-Kalibrierung bleiben erhalten", "仅重置此模式的布局；保留比赛和 OBS 校准", "このモードのレイアウトだけをリセットし、試合とOBS調整は保持します", "Redefine só a distribuição deste modo; mantém a partida e a calibração OBS", "Ripristina solo la disposizione di questa modalità; conserva la partita e la calibrazione OBS"],
            ["Restablece solo la distribución del modo actual; conserva la partida y calibración OBS", "Resets only the current mode's layout; keeps the match and OBS calibration", "Réinitialise seulement la disposition du mode actuel ; conserve la partie et le calibrage OBS", "Setzt nur das Layout des aktuellen Modus zurück; Spiel und OBS-Kalibrierung bleiben erhalten", "仅重置当前模式的布局；保留比赛和 OBS 校准", "現在のモードのレイアウトだけをリセットし、試合とOBS調整は保持します", "Redefine só a distribuição do modo atual; mantém a partida e a calibração OBS", "Ripristina solo la disposizione della modalità attuale; conserva la partita e la calibrazione OBS"],
            ["Controles de Arena Live", "Arena Live controls", "Commandes d’Arena Live", "Arena-Live-Steuerung", "Arena Live 控制", "Arena Live の操作", "Controles do Arena Live", "Controlli di Arena Live"],
            ["Control del directo", "Live control", "Contrôle du direct", "Live-Steuerung", "直播控制", "配信コントロール", "Controle da live", "Controllo della diretta"],
            ["Opciones del operador", "Operator options", "Options de l’opérateur", "Operator-Optionen", "操作员选项", "オペレーターのオプション", "Opções do operador", "Opzioni dell’operatore"],
            ["Controles del operador", "Operator controls", "Commandes de l’opérateur", "Operator-Steuerung", "操作员控制", "オペレーター操作", "Controles do operador", "Controlli dell’operatore"],
            ["Operador", "Operator", "Opérateur", "Operator", "操作员", "オペレーター", "Operador", "Operatore"],
            ["Versión del juego", "Game version", "Version du jeu", "Spielversion", "游戏版本", "ゲームのバージョン", "Versão do jogo", "Versione del gioco"],
            ["Accesos rápidos de Partida y Prota", "Match and MC shortcuts", "Raccourcis Partie et MC", "Schnellzugriff für Spiel und MC", "比赛与主角快捷入口", "試合と主人公のショートカット", "Atalhos de Partida e Prota", "Scorciatoie Partita e Prota"],
            ["Accesos de Partida y Prota", "Match and MC shortcuts", "Raccourcis Partie et MC", "Schnellzugriff für Spiel und MC", "比赛与主角快捷入口", "試合と主人公のショートカット", "Atalhos de Partida e Prota", "Scorciatoie Partita e Prota"],
            ["Iniciar una partida nueva sin conservar al campeón anterior", "Start a new match without keeping the previous champion", "Lancer une nouvelle partie sans garder le champion précédent", "Neues Spiel ohne den bisherigen Champion starten", "开始新比赛，不保留上届冠军", "前回の王者を残さず新しい試合を開始", "Iniciar uma nova partida sem manter o campeão anterior", "Avvia una nuova partita senza mantenere il campione precedente"],
            ["＋ Nueva partida", "＋ New match", "＋ Nouvelle partie", "＋ Neues Spiel", "＋ 新比赛", "＋ 新しい試合", "＋ Nova partida", "＋ Nuova partita"],
            ["Nueva partida en", "New match in", "Nouvelle partie dans", "Neues Spiel in", "新比赛倒计时", "次の試合まで", "Nova partida em", "Nuova partita tra"],
            ["¿Crear un nuevo lobby y reiniciar la ronda actual?", "Create a new lobby and restart the current round?", "Créer un nouveau lobby et relancer la manche en cours ?", "Neue Lobby erstellen und die aktuelle Runde neu starten?", "创建新大厅并重新开始本轮？", "新しいロビーを作成し、現在のラウンドをやり直しますか？", "Criar um novo lobby e reiniciar a rodada atual?", "Creare una nuova lobby e riavviare il round attuale?"],
            ["Vista · 16:9", "View · 16:9", "Vue · 16:9", "Ansicht · 16:9", "画面 · 16:9", "表示 · 16:9", "Visualização · 16:9", "Vista · 16:9"],
            ["Vista · 9:16", "View · 9:16", "Vue · 9:16", "Ansicht · 9:16", "画面 · 9:16", "表示 · 9:16", "Visualização · 9:16", "Vista · 9:16"],
            ["Vista 16:9", "16:9 view", "Vue 16:9", "16:9-Ansicht", "16:9 画面", "16:9表示", "Visualização 16:9", "Vista 16:9"],
            ["Vista 9:16", "9:16 view", "Vue 9:16", "9:16-Ansicht", "9:16 画面", "9:16表示", "Visualização 9:16", "Vista 9:16"],
            ["Salir de pantalla completa", "Exit fullscreen", "Quitter le plein écran", "Vollbild beenden", "退出全屏", "全画面を終了", "Sair da tela cheia", "Esci da schermo intero"],
            ["Pantalla completa", "Fullscreen", "Plein écran", "Vollbild", "全屏", "全画面", "Tela cheia", "Schermo intero"],
            ["Barra de Arena Live en pantalla completa", "Arena Live fullscreen bar", "Barre Arena Live en plein écran", "Arena-Live-Leiste im Vollbild", "Arena Live 全屏工具栏", "Arena Live 全画面バー", "Barra do Arena Live em tela cheia", "Barra di Arena Live a schermo intero"],
            ["Conectar TikTok · LIVE desconectado", "Connect TikTok · LIVE disconnected", "Connecter TikTok · LIVE déconnecté", "TikTok verbinden · LIVE getrennt", "连接 TikTok · LIVE 未连接", "TikTokに接続 · LIVE未接続", "Conectar TikTok · LIVE desconectada", "Connetti TikTok · LIVE disconnessa"],
            ["Conectar TikTok · Puente local no disponible", "Connect TikTok · Local bridge unavailable", "Connecter TikTok · Pont local indisponible", "TikTok verbinden · Lokale Brücke nicht verfügbar", "连接 TikTok · 本地桥接不可用", "TikTokに接続 · ローカルブリッジ利用不可", "Conectar TikTok · Ponte local indisponível", "Connetti TikTok · Ponte locale non disponibile"],
            ["Chat TikTok · recibido", "TikTok chat · received", "Chat TikTok · reçu", "TikTok-Chat · empfangen", "TikTok 聊天 · 已接收", "TikTokチャット · 受信", "Chat do TikTok · recebido", "Chat TikTok · ricevuta"],
            ["Desconectado", "Disconnected", "Déconnecté", "Getrennt", "未连接", "未接続", "Desconectado", "Disconnesso"],
            ["Sin conexión LIVE", "No LIVE connection", "Pas de connexion LIVE", "Keine LIVE-Verbindung", "无直播连接", "LIVE未接続", "Sem conexão LIVE", "Nessuna connessione LIVE"],
            ["Sin datos LIVE", "No LIVE data", "Pas de données LIVE", "Keine LIVE-Daten", "无直播数据", "LIVEデータなし", "Sem dados LIVE", "Nessun dato LIVE"],
            ["recibidos · ", "received · ", "reçus · ", "empfangen · ", "条已接收 · ", "件受信 · ", "recebidas · ", "ricevuti · "],
            ["visibles", "visible", "visibles", "sichtbar", "条可见", "件表示", "visíveis", "visibili"],
            ["◀ Anteriores", "◀ Earlier", "◀ Précédents", "◀ Ältere", "◀ 更早", "◀ 以前", "◀ Anteriores", "◀ Precedenti"],
            ["↓ Directo", "↓ Latest", "↓ Direct", "↓ Live", "↓ 最新", "↓ 最新", "↓ Ao vivo", "↓ In diretta"],
            ["Mensajes recibidos de TikTok", "Messages received from TikTok", "Messages reçus de TikTok", "Von TikTok empfangene Nachrichten", "来自 TikTok 的消息", "TikTokから受信したメッセージ", "Mensagens recebidas do TikTok", "Messaggi ricevuti da TikTok"],
            ["Mensajes recibidos", "Messages received", "Messages reçus", "Empfangene Nachrichten", "已接收消息", "受信メッセージ", "Mensagens recebidas", "Messaggi ricevuti"],
            ["Limpiar historial del chat", "Clear chat history", "Effacer l’historique du chat", "Chatverlauf löschen", "清除聊天记录", "チャット履歴を消去", "Limpar histórico do chat", "Cancella la cronologia della chat"],
            ["Abrir", "Open", "Ouvrir", "Öffnen", "打开", "開く", "Abrir", "Apri"],
            ["Centro de pruebas", "Test center", "Centre de test", "Testzentrum", "测试中心", "テストセンター", "Central de testes", "Centro prove"],
            ["Jugador y comandos", "Player and commands", "Joueur et commandes", "Spieler und Befehle", "玩家与命令", "プレイヤーとコマンド", "Jogador e comandos", "Giocatore e comandi"],
            ["Interacciones", "Interactions", "Interactions", "Interaktionen", "互动", "インタラクション", "Interações", "Interazioni"],
            ["Interacción", "Interaction", "Interaction", "Interaktion", "互动", "インタラクション", "Interação", "Interazione"],
            ["APOYOS", "SUPPORT", "SOUTIENS", "UNTERSTÜTZUNG", "支援", "応援", "APOIOS", "SUPPORTI"],
            ["Participantes y K.O.", "Participants and K.O.", "Participants et K.O.", "Teilnehmer und K.O.", "参与者与击倒", "参加者とK.O.", "Participantes e K.O.", "Partecipanti e K.O."],
            ["El escenario se ajusta al cupo.", "The scenario fits the capacity.", "Le scénario s’adapte à la capacité.", "Das Szenario passt sich der Kapazität an.", "场景会按容量调整。", "シナリオは定員に合わせて調整されます。", "O cenário se ajusta à capacidade.", "Lo scenario si adatta alla capienza."],
            ["Selecciona el escenario y pulsa Cargar para sustituir los jugadores de prueba", "Choose a scenario and press Load to replace the test players", "Choisis un scénario et appuie sur Charger pour remplacer les joueurs de test", "Wähle ein Szenario und drücke Laden, um die Testspieler zu ersetzen", "选择场景并点击“加载”以替换测试玩家", "シナリオを選び「読み込み」でテストプレイヤーを置き換えます", "Escolha o cenário e toque em Carregar para substituir os jogadores de teste", "Scegli lo scenario e premi Carica per sostituire i giocatori di prova"],
            ["Cargar los jugadores del escenario elegido", "Load the chosen scenario's players", "Charger les joueurs du scénario choisi", "Spieler des gewählten Szenarios laden", "加载所选场景的玩家", "選んだシナリオのプレイヤーを読み込む", "Carregar os jogadores do cenário escolhido", "Carica i giocatori dello scenario scelto"],
            ["Cupo de jugadores", "Player capacity", "Capacité de joueurs", "Spielerkapazität", "玩家容量", "プレイヤー定員", "Capacidade de jogadores", "Capienza giocatori"],
            ["Cupo", "Capacity", "Capacité", "Kapazität", "容量", "定員", "Capacidade", "Capienza"],
            ["Incluye Prota y los jugadores caídos inscritos en esta ronda. Durante el combate, bajar el cupo bloquea nuevas entradas; el recorte se aplica al preparar el próximo lobby.", "Includes the MC and fallen players registered this round. During combat, lowering the capacity blocks new entries; the roster is trimmed when the next lobby is prepared.", "Inclut le MC et les joueurs tombés inscrits à cette manche. Pendant le combat, réduire la capacité bloque les nouvelles entrées ; la réduction s’applique à la préparation du prochain lobby.", "Umfasst den MC und gefallene Spieler dieser Runde. Im Kampf blockiert eine geringere Kapazität neue Beitritte; gekürzt wird beim Vorbereiten der nächsten Lobby.", "包含主角和本轮已登记的倒下玩家。战斗中降低容量会阻止新加入；裁减会在准备下一个大厅时执行。", "主人公と今ラウンドに登録済みの脱落プレイヤーを含みます。戦闘中に定員を下げると新規参加を止め、人数の削減は次のロビー準備時に行われます。", "Inclui o Prota e os jogadores caídos inscritos nesta rodada. Durante o combate, reduzir a capacidade bloqueia novas entradas; o corte é aplicado ao preparar o próximo lobby.", "Include Prota e i giocatori caduti iscritti a questo round. Durante il combattimento, ridurre la capienza blocca nuovi ingressi; il taglio si applica alla preparazione della prossima lobby."],
            ["♥ Me gusta", "♥ Like", "♥ J’aime", "♥ Like", "♥ 点赞", "♥ いいね", "♥ Curtir", "♥ Mi piace"],
            ["⭐ Suscripción", "⭐ Subscription", "⭐ Abonnement", "⭐ Abo", "⭐ 订阅", "⭐ サブスク", "⭐ Inscrição", "⭐ Abbonamento"],
            ["💎 Regalo", "💎 Gift", "💎 Cadeau", "💎 Geschenk", "💎 礼物", "💎 ギフト", "💎 Presente", "💎 Regalo"],
            ["🌟 Estrella", "🌟 Star", "🌟 Étoile", "🌟 Stern", "🌟 星星", "🌟 スター", "🌟 Estrela", "🌟 Stella"],
            ["🌠 Estrellas", "🌠 Stars", "🌠 Étoiles", "🌠 Sterne", "🌠 星星雨", "🌠 スター多数", "🌠 Estrelas", "🌠 Stelle"],
            ["💬 Comando", "💬 Command", "💬 Commande", "💬 Befehl", "💬 命令", "💬 コマンド", "💬 Comando", "💬 Comando"],
            ["Chat simulado", "Simulated chat", "Chat simulé", "Simulierter Chat", "模拟聊天", "模擬チャット", "Chat simulado", "Chat simulato"],
            ["Ráfaga de 10 taps: aumenta el empuje", "Burst of 10 taps: more knockback", "Rafale de 10 taps : plus de recul", "10er-Tap-Serie: mehr Rückstoß", "10 次连点：增强击退", "10連タップ：ノックバック強化", "Rajada de 10 toques: mais empurrão", "Raffica di 10 tap: più spinta"],
            ["Aumenta daño y velocidad", "Boosts damage and speed", "Augmente dégâts et vitesse", "Erhöht Schaden und Tempo", "提升伤害与速度", "ダメージと速度アップ", "Aumenta dano e velocidade", "Aumenta danni e velocità"],
            ["Activa un escudo", "Activates a shield", "Active un bouclier", "Aktiviert einen Schild", "启动护盾", "シールドを発動", "Ativa um escudo", "Attiva uno scudo"],
            ["Activa Berserk", "Activates Berserk", "Active Berserk", "Aktiviert Berserk", "启动狂暴", "バーサーク発動", "Ativa Berserk", "Attiva Berserk"],
            ["Recupera vida y concede inmunidad durante 10 segundos", "Restores health and grants immunity for 10 seconds", "Rend de la vie et donne l’immunité pendant 10 secondes", "Heilt und gewährt 10 Sekunden Immunität", "恢复生命并获得 10 秒免疫", "体力を回復し10秒間無敵になる", "Recupera vida e dá imunidade por 10 segundos", "Recupera vita e concede immunità per 10 secondi"],
            ["Recupera energía", "Restores energy", "Rend de l’énergie", "Stellt Energie wieder her", "恢复能量", "エネルギー回復", "Recupera energia", "Recupera energia"],
            ["Lanza un especial", "Fires a special", "Lance une attaque spéciale", "Löst eine Spezialattacke aus", "释放必杀技", "必殺技を放つ", "Lança um especial", "Lancia uno speciale"],
            ["Onda de impacto", "Shockwave", "Onde de choc", "Schockwelle", "冲击波", "衝撃波", "Onda de impacto", "Onda d’urto"],
            ["Regeneración", "Regeneration", "Régénération", "Regeneration", "恢复", "回復", "Regeneração", "Rigenerazione"],
            ["Impacto", "Impact", "Impact", "Einschlag", "冲击", "インパクト", "Impacto", "Impatto"],
            ["Golpe crítico", "Critical hit", "Coup critique", "Kritischer Treffer", "暴击", "会心の一撃", "Golpe crítico", "Colpo critico"],
            ["Simular !jugar de un espectador", "Simulate !jugar from a viewer", "Simuler !jugar d’un spectateur", "!jugar eines Zuschauers simulieren", "模拟观众发送 !jugar", "視聴者の !jugar をシミュレート", "Simular !jugar de um espectador", "Simula !jugar di uno spettatore"],
            ["Simular !jugar de un jugador caído", "Simulate !jugar from a fallen player", "Simuler !jugar d’un joueur tombé", "!jugar eines gefallenen Spielers simulieren", "模拟倒下玩家发送 !jugar", "脱落プレイヤーの !jugar をシミュレート", "Simular !jugar de um jogador caído", "Simula !jugar di un giocatore caduto"],
            ["Eliminar un rival de prueba", "Eliminate a test rival", "Éliminer un rival de test", "Einen Testgegner ausschalten", "淘汰一名测试对手", "テスト相手を1人脱落させる", "Eliminar um rival de teste", "Elimina un rivale di prova"],
            ["Mensaje de prueba", "Test message", "Message de test", "Testnachricht", "测试消息", "テストメッセージ", "Mensagem de teste", "Messaggio di prova"],
            ["Partida pausada: reanuda para probar", "Match paused: resume to test", "Partie en pause : reprends pour tester", "Spiel pausiert: zum Testen fortsetzen", "比赛已暂停：继续后才能测试", "試合一時停止中：再開してテスト", "Partida pausada: retome para testar", "Partita in pausa: riprendi per provare"],
            ["Ronda terminada: usa Revancha", "Round over: use Rematch", "Manche terminée : utilise Revanche", "Runde beendet: Revanche verwenden", "本轮已结束：请使用再战", "ラウンド終了：再戦を使用", "Rodada encerrada: use Revanche", "Round finito: usa Rivincita"],
            ["Se aplica al espectador seleccionado de clase", "Applies to the selected viewer of class", "S’applique au spectateur sélectionné de classe", "Gilt für den gewählten Zuschauer der Klasse", "作用于所选的该职业观众：", "選択中のこのクラスの視聴者に適用：", "Aplica-se ao espectador selecionado da classe", "Si applica allo spettatore selezionato di classe"],
            ["Se aplica al espectador seleccionado compatible", "Applies to the selected compatible viewer", "S’applique au spectateur sélectionné compatible", "Gilt für den gewählten passenden Zuschauer", "作用于所选的兼容观众", "選択中の対応する視聴者に適用", "Aplica-se ao espectador selecionado compatível", "Si applica allo spettatore selezionato compatibile"],
            ["Habilidad especial · Poder no disponible", "Special ability · Power unavailable", "Capacité spéciale · Pouvoir indisponible", "Spezialfähigkeit · Kraft nicht verfügbar", "特殊技能 · 能力不可用", "特殊能力 · 能力は使用不可", "Habilidade especial · Poder indisponível", "Abilità speciale · Potere non disponibile"],
            ["Ataque especial", "Special attack", "Attaque spéciale", "Spezialangriff", "必杀技", "必殺技", "Ataque especial", "Attacco speciale"],
            ["Golpe básico", "Basic attack", "Coup de base", "Grundangriff", "普通攻击", "通常攻撃", "Golpe básico", "Colpo base"],
            ["Habilidades del modo espectador", "Spectator mode abilities", "Capacités du mode spectateur", "Fähigkeiten im Zuschauermodus", "观众模式技能", "観戦モードの能力", "Habilidades do modo espectador", "Abilità della modalità spettatore"],
            ["TikTok LIVE — conexión local", "TikTok LIVE — local connection", "TikTok LIVE — connexion locale", "TikTok LIVE — lokale Verbindung", "TikTok LIVE — 本地连接", "TikTok LIVE — ローカル接続", "TikTok LIVE — conexão local", "TikTok LIVE — connessione locale"],
            ["LIVE desconectado", "LIVE disconnected", "LIVE déconnecté", "LIVE getrennt", "LIVE 未连接", "LIVE未接続", "LIVE desconectada", "LIVE disconnessa"],
            ["Desconectar", "Disconnect", "Déconnecter", "Trennen", "断开连接", "切断", "Desconectar", "Disconnetti"],
            ["LIVE: 💬 chat · ❤️ taps · 🔄 compartir · ➕ seguir · 💎 regalos · ⭐ suscripciones · 👥 audiencia", "LIVE: 💬 chat · ❤️ taps · 🔄 shares · ➕ follows · 💎 gifts · ⭐ subscriptions · 👥 audience", "LIVE : 💬 chat · ❤️ taps · 🔄 partages · ➕ abonnés · 💎 cadeaux · ⭐ abonnements · 👥 public", "LIVE: 💬 Chat · ❤️ Taps · 🔄 Teilen · ➕ Folgen · 💎 Geschenke · ⭐ Abos · 👥 Publikum", "LIVE：💬 聊天 · ❤️ 点赞 · 🔄 分享 · ➕ 关注 · 💎 礼物 · ⭐ 订阅 · 👥 观众", "LIVE：💬 チャット · ❤️ タップ · 🔄 シェア · ➕ フォロー · 💎 ギフト · ⭐ サブスク · 👥 視聴者", "LIVE: 💬 chat · ❤️ toques · 🔄 compartilhar · ➕ seguir · 💎 presentes · ⭐ inscrições · 👥 público", "LIVE: 💬 chat · ❤️ tap · 🔄 condivisioni · ➕ follow · 💎 regali · ⭐ abbonamenti · 👥 pubblico"],
            ["Probar 10 taps", "Test 10 taps", "Tester 10 taps", "10 Taps testen", "测试 10 次点赞", "10タップをテスト", "Testar 10 toques", "Prova 10 tap"],
            ["Probar compartir", "Test share", "Tester un partage", "Teilen testen", "测试分享", "シェアをテスト", "Testar compartilhamento", "Prova condivisione"],
            ["Probar seguir", "Test follow", "Tester un abonnement", "Folgen testen", "测试关注", "フォローをテスト", "Testar seguir", "Prova follow"],
            ["Probar regalo", "Test gift", "Tester un cadeau", "Geschenk testen", "测试礼物", "ギフトをテスト", "Testar presente", "Prova regalo"],
            ["Probar suscripción", "Test subscription", "Tester un abonnement payant", "Abo testen", "测试订阅", "サブスクをテスト", "Testar inscrição", "Prova abbonamento"],
            ["entradas/reingresos", "entries/rejoins", "entrées/retours", "Beitritte/Wiedereinstiege", "加入/重新加入", "参加/再参加", "entradas/reentradas", "ingressi/rientri"],
            ["mejoras", "boosts", "bonus", "Boosts", "强化", "強化", "melhorias", "potenziamenti"],
            ["Compartidos recibidos", "Shares received", "Partages reçus", "Empfangene Teilungen", "收到的分享", "受信したシェア", "Compartilhamentos recebidos", "Condivisioni ricevute"],
            ["Suscripciones", "Subscriptions", "Abonnements", "Abos", "订阅", "サブスク", "Inscrições", "Abbonamenti"],
            ["Espectadores LIVE", "LIVE viewers", "Spectateurs LIVE", "LIVE-Zuschauer", "LIVE 观众", "LIVE視聴者", "Espectadores LIVE", "Spettatori LIVE"],
            ["entradas a sala", "room joins", "entrées dans la salle", "Raumbeitritte", "进入直播间", "入室", "entradas na sala", "ingressi in sala"],
            ["Archivo autónomo sin conexión a redes: los comandos y apoyos son pruebas locales.", "Standalone file with no network connection: commands and support are local tests.", "Fichier autonome sans connexion réseau : les commandes et soutiens sont des tests locaux.", "Eigenständige Datei ohne Netzverbindung: Befehle und Unterstützung sind lokale Tests.", "离线独立文件：命令和支援均为本地测试。", "ネット接続のない単体ファイル：コマンドと応援はローカルテストです。", "Arquivo autônomo sem conexão com redes: comandos e apoios são testes locais.", "File autonomo senza connessione: comandi e supporti sono prove locali."],
            ["¡DALE", "👉", "👉", "👉", "👉", "👉", "👉", "👉"],
            ["¡Dale", "👉", "👉", "👉", "👉", "👉", "👉", "👉"],
            ["PARA UNIRTE!", "TO JOIN!", "POUR REJOINDRE !", "ZUM MITMACHEN!", "即可加入！", "で参加！", "PARA ENTRAR!", "PER UNIRTI!"],
            ["¡TÚ PUEDES PELEAR!", "YOU CAN FIGHT TOO!", "TOI AUSSI, COMBATS !", "DU KANNST MITKÄMPFEN!", "你也能参战！", "あなたも戦える！", "VOCÊ PODE LUTAR!", "ANCHE TU PUOI COMBATTERE!"],
            ["⏱ Inicio", "⏱ Start", "⏱ Départ", "⏱ Start", "⏱ 开始", "⏱ 開始", "⏱ Início", "⏱ Inizio"],
            ["EN DIRECTO", "LIVE NOW", "EN DIRECT", "LIVE", "直播中", "配信中", "AO VIVO", "IN DIRETTA"],
            ["RESULTADO FINAL", "FINAL RESULT", "RÉSULTAT FINAL", "ENDERGEBNIS", "最终结果", "最終結果", "RESULTADO FINAL", "RISULTATO FINALE"],
            ["¡CAMPEÓN DE LA ARENA!", "ARENA CHAMPION!", "CHAMPION DE L’ARÈNE !", "ARENA-CHAMPION!", "竞技场冠军！", "アリーナ王者！", "CAMPEÃO DA ARENA!", "CAMPIONE DELL’ARENA!"],
            ["¡REVANCHA!", "REMATCH!", "REVANCHE !", "REVANCHE!", "再战！", "再戦！", "REVANCHE!", "RIVINCITA!"],
            ["Vivos", "Alive", "En vie", "Aktiv", "存活", "生存", "Vivos", "Vivi"],
            ["Cómo jugar en directo", "How to play live", "Comment jouer en direct", "So spielst du live mit", "如何在直播中参与", "ライブでの遊び方", "Como jogar ao vivo", "Come giocare in diretta"],
            ["Instrucciones del lobby", "Lobby instructions", "Instructions du lobby", "Lobby-Anleitung", "大厅说明", "ロビーの説明", "Instruções do lobby", "Istruzioni della lobby"],
            ["Resultado de la partida", "Match result", "Résultat de la partie", "Spielergebnis", "比赛结果", "試合結果", "Resultado da partida", "Risultato della partita"],
            ["Estadísticas del campeón", "Champion stats", "Statistiques du champion", "Statistiken des Champions", "冠军数据", "王者の成績", "Estatísticas do campeão", "Statistiche del campione"],
            ["Estadísticas de audiencia", "Audience stats", "Statistiques du public", "Publikumsstatistik", "观众数据", "視聴者の統計", "Estatísticas da audiência", "Statistiche del pubblico"],
            ["Otros finalistas", "Other finalists", "Autres finalistes", "Weitere Finalisten", "其他决赛选手", "その他のファイナリスト", "Outros finalistas", "Altri finalisti"],
            ["derribó a", "knocked out", "a éliminé", "hat besiegt", "击倒了", "が倒した相手：", "derrubou", "ha messo KO"],
            ["(Reingreso ♾️)", "(Rejoin ♾️)", "(Retour ♾️)", "(Wiedereinstieg ♾️)", "(重新加入 ♾️)", "(再参加 ♾️)", "(Reentrada ♾️)", "(Rientro ♾️)"],
            ["cayó al abismo.", "fell into the abyss.", "est tombé dans le vide.", "ist in den Abgrund gestürzt.", "坠入了深渊。", "は奈落に落ちた。", "caiu no abismo.", "è caduto nel vuoto."],
            ["¡Arena Live lista! Vistas 16:9 y 9:16 sincronizadas.", "Arena Live ready! 16:9 and 9:16 views are synced.", "Arena Live prête ! Vues 16:9 et 9:16 synchronisées.", "Arena Live bereit! 16:9- und 9:16-Ansicht sind synchron.", "Arena Live 已就绪！16:9 与 9:16 画面已同步。", "Arena Live準備完了！16:9と9:16の画面を同期しました。", "Arena Live pronta! Vistas 16:9 e 9:16 sincronizadas.", "Arena Live pronta! Viste 16:9 e 9:16 sincronizzate."],
            ["Sin límite", "No limit", "Sans limite", "Ohne Limit", "无限制", "制限なし", "Sem limite", "Senza limite"],
            ["Pausa manual activa: los ajustes conservan esta pausa.", "Manual pause on: settings keep this pause.", "Pause manuelle active : les réglages conservent cette pause.", "Manuelle Pause aktiv: Einstellungen behalten diese Pause bei.", "手动暂停中：设置会保持此暂停。", "手動一時停止中：設定はこの一時停止を維持します。", "Pausa manual ativa: os ajustes mantêm esta pausa.", "Pausa manuale attiva: le impostazioni mantengono questa pausa."],
            ["Navegación rápida de ajustes", "Quick settings navigation", "Navigation rapide des réglages", "Schnellnavigation der Einstellungen", "设置快速导航", "設定のクイック移動", "Navegação rápida de ajustes", "Navigazione rapida impostazioni"],
            ["Categorías de ajustes", "Settings categories", "Catégories de réglages", "Einstellungskategorien", "设置分类", "設定カテゴリー", "Categorias de ajustes", "Categorie di impostazioni"],
            ["Buscar cualquier ajuste", "Search any setting", "Rechercher un réglage", "Beliebige Einstellung suchen", "搜索任意设置", "設定を検索", "Buscar qualquer ajuste", "Cerca un’impostazione"],
            ["🔎 Buscar: vida, nombres, daño, poderes, OBS…", "🔎 Search: health, names, damage, powers, OBS…", "🔎 Rechercher : vie, noms, dégâts, pouvoirs, OBS…", "🔎 Suchen: Leben, Namen, Schaden, Kräfte, OBS…", "🔎 搜索：生命、名字、伤害、能力、OBS…", "🔎 検索：体力、名前、ダメージ、能力、OBS…", "🔎 Buscar: vida, nomes, dano, poderes, OBS…", "🔎 Cerca: vita, nomi, danni, poteri, OBS…"],
            ["Muy lento", "Very slow", "Très lent", "Sehr langsam", "很慢", "とても遅い", "Muito lento", "Molto lento"],
            ["Todas las clases", "All classes", "Toutes les classes", "Alle Klassen", "全部职业", "全クラス", "Todas as classes", "Tutte le classi"],
            ["Solo Guerrero", "Warrior only", "Guerrier uniquement", "Nur Krieger", "仅战士", "戦士のみ", "Só Guerreiro", "Solo Guerriero"],
            ["Solo Shinobi", "Shinobi only", "Shinobi uniquement", "Nur Shinobi", "仅忍者", "忍者のみ", "Só Shinobi", "Solo Shinobi"],
            ["Solo Titán", "Titan only", "Titan uniquement", "Nur Titan", "仅巨人", "巨人のみ", "Só Titã", "Solo Titano"],
            ["Solo Rayo", "Lightning only", "Foudre uniquement", "Nur Blitz", "仅闪电", "稲妻のみ", "Só Raio", "Solo Fulmine"],
            ["Solo Espíritu", "Spirit only", "Esprit uniquement", "Nur Geist", "仅精灵", "精霊のみ", "Só Espírito", "Solo Spirito"],
            ["Clase de Prota", "MC class", "Classe du MC", "MC-Klasse", "主角职业", "主人公のクラス", "Classe do Prota", "Classe di Prota"],
            ["Elige la clase con la que entra Prota", "Choose the class the MC joins with", "Choisis la classe d’entrée du MC", "Wähle die Klasse, mit der der MC beitritt", "选择主角加入时的职业", "主人公が参加するクラスを選択", "Escolha a classe com que o Prota entra", "Scegli la classe con cui entra Prota"],
            ["Control del protagonista", "Main character control", "Contrôle du personnage principal", "Steuerung der Hauptfigur", "主角控制", "主人公の操作", "Controle do protagonista", "Controllo del protagonista"],
            ["Información de combate", "Combat info", "Infos de combat", "Kampfinfos", "战斗信息", "戦闘情報", "Informações de combate", "Informazioni di combattimento"],
            ["Nombres y clases", "Names and classes", "Noms et classes", "Namen und Klassen", "名字与职业", "名前とクラス", "Nomes e classes", "Nomi e classi"],
            ["Incluir nombres de bots", "Include bot names", "Inclure les noms des bots", "Bot-Namen einbeziehen", "包括机器人名字", "ボットの名前を含める", "Incluir nomes de bots", "Includi i nomi dei bot"],
            ["Barras de vida sobre jugadores", "Health bars above players", "Barres de vie au-dessus des joueurs", "Lebensbalken über Spielern", "玩家头顶血条", "プレイヤー上の体力バー", "Barras de vida sobre os jogadores", "Barre della vita sui giocatori"],
            ["Incluir vida de bots", "Include bot health", "Inclure la vie des bots", "Bot-Leben einbeziehen", "包括机器人血量", "ボットの体力を含める", "Incluir vida de bots", "Includi la vita dei bot"],
            ["Barras de energía sobre jugadores", "Energy bars above players", "Barres d’énergie au-dessus des joueurs", "Energiebalken über Spielern", "玩家头顶能量条", "プレイヤー上のエネルギーバー", "Barras de energia sobre os jogadores", "Barre dell’energia sui giocatori"],
            ["Incluir energía de bots", "Include bot energy", "Inclure l’énergie des bots", "Bot-Energie einbeziehen", "包括机器人能量", "ボットのエネルギーを含める", "Incluir energia de bots", "Includi l’energia dei bot"],
            ["Los controles de bots solo afectan los indicadores sobre los personajes. Las barras del duelo 1v1 siempre aparecen para ambos.", "Bot toggles only affect indicators above characters. 1v1 duel bars always show for both fighters.", "Les options des bots n’affectent que les indicateurs au-dessus des personnages. Les barres du duel 1v1 s’affichent toujours pour les deux.", "Bot-Optionen betreffen nur Anzeigen über den Figuren. Die 1v1-Duellbalken erscheinen immer für beide.", "机器人开关只影响角色头顶的指示。1v1 对决血条始终为双方显示。", "ボット設定はキャラ上の表示だけに影響します。1v1のバーは常に両者に表示されます。", "Os controles de bots só afetam os indicadores sobre os personagens. As barras do duelo 1v1 sempre aparecem para ambos.", "I controlli dei bot influiscono solo sugli indicatori sopra i personaggi. Le barre del duello 1v1 compaiono sempre per entrambi."],
            ["Mostrar números de daño y curación", "Show damage and healing numbers", "Afficher les dégâts et soins", "Schadens- und Heilungszahlen anzeigen", "显示伤害与治疗数值", "ダメージと回復の数値を表示", "Mostrar números de dano e cura", "Mostra i numeri di danni e cure"],
            ["Opacidad de textos y barras del juego en ambas vistas; 100 % es totalmente visible", "Opacity of in-game text and bars in both views; 100 % is fully visible", "Opacité des textes et barres du jeu dans les deux vues ; 100 % est entièrement visible", "Deckkraft von Spieltexten und Balken in beiden Ansichten; 100 % ist voll sichtbar", "两个画面中游戏文字与血条的不透明度；100 % 为完全可见", "両方の画面のゲーム文字とバーの不透明度。100 %で完全に表示", "Opacidade dos textos e barras do jogo nas duas vistas; 100 % é totalmente visível", "Opacità di testi e barre del gioco in entrambe le viste; 100 % è completamente visibile"],
            ["Opacidad de la información del juego", "Game info opacity", "Opacité des infos du jeu", "Deckkraft der Spielinfos", "游戏信息不透明度", "ゲーム情報の不透明度", "Opacidade das informações do jogo", "Opacità delle informazioni di gioco"],
            ["La transparencia de menús y HUD está en Pantalla y HUD.", "Menu and HUD transparency is under Display & HUD.", "La transparence des menus et du HUD se trouve dans Écran et HUD.", "Die Transparenz von Menüs und HUD findest du unter Bildschirm & HUD.", "菜单和 HUD 透明度位于“画面与 HUD”。", "メニューとHUDの透明度は「画面とHUD」にあります。", "A transparência de menus e HUD está em Tela e HUD.", "La trasparenza di menu e HUD è in Schermo e HUD."],
            ["Volumen", "Volume", "Volume", "Lautstärke", "音量", "音量", "Volume", "Volume"],
            ["Los ajustes de audiencia, interacciones y chat se aplican al instante; no reinician la partida.", "Audience, interaction and chat settings apply instantly; they do not restart the match.", "Les réglages du public, des interactions et du chat s’appliquent immédiatement ; ils ne relancent pas la partie.", "Publikums-, Interaktions- und Chat-Einstellungen gelten sofort und starten das Spiel nicht neu.", "观众、互动与聊天设置立即生效，不会重启比赛。", "視聴者・インタラクション・チャットの設定は即時反映され、試合はリセットされません。", "Os ajustes de audiência, interações e chat se aplicam na hora; não reiniciam a partida.", "Le impostazioni di pubblico, interazioni e chat si applicano subito; non riavviano la partita."],
            ["Ayuda: ajustes en vivo", "Help: live settings", "Aide : réglages en direct", "Hilfe: Live-Einstellungen", "帮助：实时设置", "ヘルプ：ライブ設定", "Ajuda: ajustes ao vivo", "Aiuto: impostazioni dal vivo"],
            ["Vida máxima", "Max health", "Vie maximale", "Maximales Leben", "最大生命", "最大体力", "Vida máxima", "Vita massima"],
            ["Daño de los ataques", "Attack damage", "Dégâts des attaques", "Angriffsschaden", "攻击伤害", "攻撃ダメージ", "Dano dos ataques", "Danno degli attacchi"],
            ["Empuje recibido", "Knockback taken", "Recul subi", "Erlittener Rückstoß", "受到的击退", "受けるノックバック", "Empurrão recebido", "Spinta subita"],
            ["Velocidad de movimiento", "Movement speed", "Vitesse de déplacement", "Bewegungstempo", "移动速度", "移動速度", "Velocidade de movimento", "Velocità di movimento"],
            ["Recarga pasiva de energía", "Passive energy regen", "Recharge passive d’énergie", "Passive Energieregeneration", "被动能量恢复", "エネルギーの自然回復", "Recarga passiva de energia", "Ricarica passiva di energia"],
            ["Los parámetros se aplican al instante. Cambiar la vida máxima conserva su porcentaje actual. La clase única también afecta a Prota y a las pruebas, y conserva las preferencias para cuando vuelvas a Todas.", "Parameters apply instantly. Changing max health keeps each fighter's current percentage. A single class also applies to the MC and tests, and your preferences return when you switch back to All.", "Les paramètres s’appliquent immédiatement. Modifier la vie maximale conserve le pourcentage actuel. La classe unique s’applique aussi au MC et aux tests, et tes préférences reviennent quand tu repasses à Toutes.", "Parameter gelten sofort. Eine neue maximale Lebensenergie behält den aktuellen Prozentsatz. Die Einzelklasse gilt auch für den MC und Tests; deine Vorlieben kehren mit Alle zurück.", "参数立即生效。修改最大生命会保留当前百分比。单一职业同样作用于主角和测试，切回“全部”时会恢复偏好。", "パラメーターは即時に反映されます。最大体力を変えても現在の割合は維持されます。単一クラスは主人公とテストにも適用され、「すべて」に戻すと好みの設定が戻ります。", "Os parâmetros se aplicam na hora. Mudar a vida máxima mantém a porcentagem atual. A classe única também afeta o Prota e os testes, e guarda as preferências para quando voltar a Todas.", "I parametri si applicano subito. Cambiare la vita massima mantiene la percentuale attuale. La classe unica vale anche per Prota e per le prove e conserva le preferenze per quando torni a Tutte."],
            ["IA y comandos", "AI and commands", "IA et commandes", "KI und Befehle", "AI 与命令", "AIとコマンド", "IA e comandos", "IA e comandi"],
            ["Solo comandos y controles", "Commands and controls only", "Commandes et contrôles uniquement", "Nur Befehle und Steuerung", "仅命令与操控", "コマンドと操作のみ", "Só comandos e controles", "Solo comandi e controlli"],
            ["Mismas reglas para todos", "Same rules for everyone", "Mêmes règles pour tous", "Gleiche Regeln für alle", "所有人规则相同", "全員同じルール", "Mesmas regras para todos", "Stesse regole per tutti"],
            ["Resolución de dibujo", "Render resolution", "Résolution de rendu", "Render-Auflösung", "渲染分辨率", "描画解像度", "Resolução de desenho", "Risoluzione di rendering"],
            ["Fluidez de dibujo", "Render smoothness", "Fluidité du rendu", "Render-Flüssigkeit", "渲染流畅度", "描画の滑らかさ", "Fluidez do desenho", "Fluidità del rendering"],
            ["9:16 (sin márgenes)", "9:16 (no margins)", "9:16 (sans marges)", "9:16 (ohne Ränder)", "9:16（无边距）", "9:16（余白なし）", "9:16 (sem margens)", "9:16 (senza margini)"],
            ["Ajustar el marco vertical hacia la izquierda o derecha", "Move the vertical frame left or right", "Déplacer le cadre vertical vers la gauche ou la droite", "Hochformat-Rahmen nach links oder rechts verschieben", "向左或向右移动竖屏画框", "縦フレームを左右に移動", "Mover o quadro vertical para a esquerda ou a direita", "Sposta la cornice verticale a sinistra o a destra"],
            ["Desplazamiento horizontal exacto en píxeles", "Exact horizontal offset in pixels", "Décalage horizontal exact en pixels", "Genauer horizontaler Versatz in Pixeln", "精确水平偏移（像素）", "水平方向の正確なずれ（ピクセル）", "Deslocamento horizontal exato em pixels", "Spostamento orizzontale esatto in pixel"],
            ["Proporción del marco vertical en Modo Stream", "Vertical frame ratio in Stream Mode", "Proportion du cadre vertical en mode Stream", "Seitenverhältnis des Hochformat-Rahmens im Stream-Modus", "直播模式竖屏画框比例", "配信モードの縦フレーム比率", "Proporção do quadro vertical no Modo Stream", "Proporzione della cornice verticale in modalità Stream"],
            ["Calibración OBS", "OBS calibration", "Calibrage OBS", "OBS-Kalibrierung", "OBS 校准", "OBS調整", "Calibração OBS", "Calibrazione OBS"],
            ["Controles de teclado", "Keyboard controls", "Commandes clavier", "Tastatursteuerung", "键盘控制", "キーボード操作", "Controles do teclado", "Controlli da tastiera"],


            ["En Modo jugador elige Controles táctiles o Joystick y botones. También puedes cambiarlos en Ajustes → Controles.", "In Player mode choose Touch controls or Joystick and buttons. You can also change them in Settings → Controls.", "En mode joueur, choisis Commandes tactiles ou Joystick et boutons. Tu peux aussi les changer dans Réglages → Commandes.", "Im Spielermodus wähle Touch-Steuerung oder Joystick und Tasten. Du kannst sie auch unter Einstellungen → Steuerung ändern.", "在玩家模式中选择触控操作或摇杆加按钮，也可在“设置 → 控制”中更改。", "プレイヤーモードでタッチ操作またはジョイスティック＋ボタンを選択。設定→操作でも変更できます。", "No Modo jogador escolha Controles de toque ou Joystick e botões. Também pode mudá-los em Ajustes → Controles.", "In modalità giocatore scegli Comandi touch o Joystick e pulsanti. Puoi cambiarli anche in Impostazioni → Controlli."],
            ["Multitáctil: hasta 5 dedos. Apunta ↑ o ↓ con el joystick y pulsa ⚔ (golpe) o ⚡ (especial). ↑ salta; 2 toques hacen doble salto.", "Multi-touch: up to 5 fingers. Aim ↑ or ↓ with the joystick and press ⚔ (attack) or ⚡ (special). ↑ jumps; 2 taps make a double jump.", "Multitouch : jusqu’à 5 doigts. Vise ↑ ou ↓ avec le joystick et appuie sur ⚔ (coup) ou ⚡ (spécial). ↑ saute ; 2 touches font un double saut.", "Multitouch: bis zu 5 Finger. Ziele mit dem Joystick ↑ oder ↓ und drücke ⚔ (Schlag) oder ⚡ (Spezial). ↑ springt; 2 Tipps ergeben einen Doppelsprung.", "多点触控：最多 5 指。用摇杆瞄准 ↑ 或 ↓ 并按 ⚔（攻击）或 ⚡（必杀）。↑ 跳跃；连点 2 次二段跳。", "マルチタッチ：最大5本指。ジョイスティックで↑か↓を狙い、⚔（攻撃）か⚡（必殺）を押します。↑でジャンプ、2回タップで二段ジャンプ。", "Multitoque: até 5 dedos. Mire ↑ ou ↓ com o joystick e toque ⚔ (golpe) ou ⚡ (especial). ↑ pula; 2 toques fazem pulo duplo.", "Multitouch: fino a 5 dita. Mira ↑ o ↓ con il joystick e premi ⚔ (colpo) o ⚡ (speciale). ↑ salta; 2 tocchi fanno il doppio salto."],
            ["Gestos sobre la arena, sin botones.", "Gestures on the arena, no buttons.", "Gestes sur l’arène, sans boutons.", "Gesten in der Arena, ohne Tasten.", "在竞技场上手势操作，无按钮。", "アリーナ上のジェスチャー、ボタンなし。", "Gestos sobre a arena, sem botões.", "Gesti sull’arena, senza pulsanti."],
            ["Táctil total — sin botones sobre el juego", "Full touch — no buttons over the game", "Tactile intégral — sans boutons sur le jeu", "Voll-Touch — keine Tasten über dem Spiel", "全触控 — 游戏画面上无按钮", "フルタッチ — ゲーム上にボタンなし", "Toque total — sem botões sobre o jogo", "Touch totale — nessun pulsante sul gioco"],
            ["Joystick — analógico izquierdo y botones acomodables", "Joystick — left stick and movable buttons", "Joystick — stick gauche et boutons déplaçables", "Joystick — linker Stick und verschiebbare Tasten", "摇杆 — 左侧摇杆与可移动按钮", "ジョイスティック — 左スティックと配置可能なボタン", "Joystick — analógico esquerdo e botões ajustáveis", "Joystick — stick sinistro e pulsanti spostabili"],
            ["Mueve el analógico y los botones a posiciones cómodas. Guarda cada cambio para próximas partidas.", "Move the stick and buttons to comfortable spots. Each change is kept for future matches.", "Place le stick et les boutons où ils sont confortables. Chaque changement est conservé pour les prochaines parties.", "Verschiebe Stick und Tasten an bequeme Stellen. Jede Änderung bleibt für künftige Spiele erhalten.", "把摇杆和按钮移到顺手的位置，每次更改都会保存到之后的比赛。", "スティックとボタンを使いやすい位置へ。変更は次の試合以降も保存されます。", "Mova o analógico e os botões para posições confortáveis. Cada mudança fica salva para as próximas partidas.", "Sposta lo stick e i pulsanti in posizioni comode. Ogni modifica viene salvata per le prossime partite."],
            ["Tamaño de botones", "Button size", "Taille des boutons", "Tastengröße", "按钮大小", "ボタンの大きさ", "Tamanho dos botões", "Dimensione dei pulsanti"],
            ["↺ Restablecer posiciones", "↺ Reset positions", "↺ Réinitialiser les positions", "↺ Positionen zurücksetzen", "↺ 重置位置", "↺ 位置をリセット", "↺ Redefinir posições", "↺ Ripristina posizioni"],
            ["✥ Acomodar analógico y botones", "✥ Arrange stick and buttons", "✥ Placer le stick et les boutons", "✥ Stick und Tasten anordnen", "✥ 调整摇杆与按钮", "✥ スティックとボタンを配置", "✥ Ajustar analógico e botões", "✥ Sistema stick e pulsanti"],
            ["Acomodar botones", "Arrange buttons", "Placer les boutons", "Tasten anordnen", "调整按钮", "ボタンを配置", "Ajustar botões", "Sistema i pulsanti"],
            ["Guardar posiciones", "Save positions", "Enregistrer les positions", "Positionen speichern", "保存位置", "位置を保存", "Salvar posições", "Salva posizioni"],
            ["Copiar a Espectador…", "Copy to Spectator…", "Copier vers Spectateur…", "Zu Zuschauer kopieren…", "复制到观众模式…", "観戦へコピー…", "Copiar para Espectador…", "Copia su Spettatore…"],
            ["📱 Controles y distribución por modo", "📱 Controls and layout by mode", "📱 Commandes et disposition par mode", "📱 Steuerung und Layout je Modus", "📱 各模式的控制与布局", "📱 モード別の操作とレイアウト", "📱 Controles e distribuição por modo", "📱 Controlli e disposizione per modalità"],
            ["Elige cómo controlar al protagonista", "Choose how to control the main character", "Choisis comment contrôler le personnage principal", "Wähle, wie du die Hauptfigur steuerst", "选择主角的操作方式", "主人公の操作方法を選択", "Escolha como controlar o protagonista", "Scegli come controllare il protagonista"],
            ["Cómo controlar el protagonista", "How to control the main character", "Comment contrôler le personnage principal", "So steuerst du die Hauptfigur", "如何操作主角", "主人公の操作方法", "Como controlar o protagonista", "Come controllare il protagonista"],
            ["Acciones táctiles del protagonista", "Main character touch actions", "Actions tactiles du personnage principal", "Touch-Aktionen der Hauptfigur", "主角触控动作", "主人公のタッチ操作", "Ações de toque do protagonista", "Azioni touch del protagonista"],
            ["Controles del juego y herramientas", "Game controls and tools", "Commandes du jeu et outils", "Spielsteuerung und Werkzeuge", "游戏控制与工具", "ゲーム操作とツール", "Controles do jogo e ferramentas", "Controlli di gioco e strumenti"],
            ["Controles del jugador", "Player controls", "Commandes du joueur", "Spielersteuerung", "玩家控制", "プレイヤー操作", "Controles do jogador", "Controlli del giocatore"],
            ["Accesos flotantes del juego", "Floating game shortcuts", "Raccourcis flottants du jeu", "Schwebende Spiel-Shortcuts", "游戏浮动快捷入口", "ゲームのフローティングショートカット", "Atalhos flutuantes do jogo", "Scorciatoie mobili del gioco"],
            ["Abrir opciones del Modo espectador", "Open Spectator Mode options", "Ouvrir les options du mode spectateur", "Optionen des Zuschauermodus öffnen", "打开观众模式选项", "観戦モードのオプションを開く", "Abrir opções do Modo espectador", "Apri le opzioni della modalità Spettatore"],
            ["Opciones del Modo espectador", "Spectator Mode options", "Options du mode spectateur", "Optionen des Zuschauermodus", "观众模式选项", "観戦モードのオプション", "Opções do Modo espectador", "Opzioni della modalità Spettatore"],
            ["Cambiar a Modo espectador", "Switch to Spectator Mode", "Passer en mode spectateur", "Zum Zuschauermodus wechseln", "切换到观众模式", "観戦モードに切り替え", "Mudar para Modo espectador", "Passa alla modalità Spettatore"],
            ["🎛 Modo espectador", "🎛 Spectator Mode", "🎛 Mode Spectateur", "🎛 Zuschauermodus", "🎛 观众模式", "🎛 観戦モード", "🎛 Modo espectador", "🎛 Modalità Spettatore"],
            ["👆 CONTROLES TÁCTILES", "👆 TOUCH CONTROLS", "👆 COMMANDES TACTILES", "👆 TOUCH-STEUERUNG", "👆 触控操作", "👆 タッチ操作", "👆 CONTROLES DE TOQUE", "👆 COMANDI TOUCH"],
            ["👆 Controles táctiles", "👆 Touch controls", "👆 Commandes tactiles", "👆 Touch-Steuerung", "👆 触控操作", "👆 タッチ操作", "👆 Controles de toque", "👆 Comandi touch"],
            ["🕹 Joystick y botones", "🕹 Joystick and buttons", "🕹 Joystick et boutons", "🕹 Joystick und Tasten", "🕹 摇杆与按钮", "🕹 ジョイスティックとボタン", "🕹 Joystick e botões", "🕹 Joystick e pulsanti"],
            ["Toca · saltar", "Tap · jump", "Touche · sauter", "Tippen · springen", "点按 · 跳跃", "タップ · ジャンプ", "Toque · pular", "Tocca · salta"],
            ["Desliza · mover", "Swipe · move", "Glisse · bouger", "Wischen · bewegen", "滑动 · 移动", "スワイプ · 移動", "Deslize · mover", "Scorri · muovi"],
            ["Desliza ↑↓←→ · golpear", "Swipe ↑↓←→ · attack", "Glisse ↑↓←→ · frapper", "Wischen ↑↓←→ · schlagen", "滑动 ↑↓←→ · 攻击", "スワイプ ↑↓←→ · 攻撃", "Deslize ↑↓←→ · atacar", "Scorri ↑↓←→ · colpisci"],
            ["Habilidad especial", "Special ability", "Capacité spéciale", "Spezialfähigkeit", "特殊技能", "特殊能力", "Habilidade especial", "Abilità speciale"],
            ["Ocultar instrucciones", "Hide instructions", "Masquer les instructions", "Anleitung ausblenden", "隐藏说明", "説明を隠す", "Ocultar instruções", "Nascondi istruzioni"],
            ["🙈 Ocultar instrucciones", "🙈 Hide instructions", "🙈 Masquer les instructions", "🙈 Anleitung ausblenden", "🙈 隐藏说明", "🙈 説明を隠す", "🙈 Ocultar instruções", "🙈 Nascondi istruzioni"],
            ["Poder especial", "Special power", "Pouvoir spécial", "Spezialkraft", "特殊能力", "必殺技", "Poder especial", "Potere speciale"],
            ["Saltar", "Jump", "Sauter", "Springen", "跳跃", "ジャンプ", "Pular", "Salta"],
            ["Mantén + ↑↓ · especial", "Hold + ↑↓ · special", "Maintiens + ↑↓ · spécial", "Halten + ↑↓ · Spezial", "按住 + ↑↓ · 必杀", "長押し + ↑↓ · 必殺", "Segure + ↑↓ · especial", "Tieni premuto + ↑↓ · speciale"],
            ["🎮 Prueba rápida para celular", "🎮 Quick phone test", "🎮 Test rapide sur téléphone", "🎮 Schnelltest fürs Handy", "🎮 手机快速测试", "🎮 スマホでクイックテスト", "🎮 Teste rápido no celular", "🎮 Prova rapida sul telefono"],
            ["❔ Mostrar instrucciones", "❔ Show instructions", "❔ Afficher les instructions", "❔ Anleitung anzeigen", "❔ 显示说明", "❔ 説明を表示", "❔ Mostrar instruções", "❔ Mostra istruzioni"],
            ["Mostrar instrucciones", "Show instructions", "Afficher les instructions", "Anleitung anzeigen", "显示说明", "説明を表示", "Mostrar instruções", "Mostra istruzioni"],
            ["Abrir menú", "Open menu", "Ouvrir le menu", "Menü öffnen", "打开菜单", "メニューを開く", "Abrir menu", "Apri menu"],
            ["☰ Menú", "☰ Menu", "☰ Menu", "☰ Menü", "☰ 菜单", "☰ メニュー", "☰ Menu", "☰ Menu"],
            ["Menú · Modo jugador", "Menu · Player mode", "Menu · Mode joueur", "Menü · Spielermodus", "菜单 · 玩家模式", "メニュー · プレイヤーモード", "Menu · Modo jogador", "Menu · Modalità giocatore"],
            ["🎮 Modo jugador", "🎮 Player mode", "🎮 Mode joueur", "🎮 Spielermodus", "🎮 玩家模式", "🎮 プレイヤーモード", "🎮 Modo jogador", "🎮 Modalità giocatore"],
            ["Controles táctiles flotantes", "Floating touch controls", "Commandes tactiles flottantes", "Schwebende Touch-Steuerung", "浮动触控按钮", "フローティングのタッチ操作", "Controles de toque flutuantes", "Comandi touch mobili"],
            ["Joystick virtual de movimiento", "Virtual movement joystick", "Joystick virtuel de déplacement", "Virtueller Bewegungs-Joystick", "虚拟移动摇杆", "移動用バーチャルジョイスティック", "Joystick virtual de movimento", "Joystick virtuale di movimento"],
            ["🎭 Protagonista", "🎭 Main character", "🎭 Personnage principal", "🎭 Hauptfigur", "🎭 主角", "🎭 主人公", "🎭 Protagonista", "🎭 Protagonista"],
        ];
        I18N_PHRASES.push(...UI_AUDIT_PHRASES.map(row => row.slice(0, 6)));
        I18N_EXTRA_PHRASES.push(...UI_AUDIT_PHRASES.map(row => [row[0], row[6], row[7]]));
        I18N_EXTRA_PHRASES.push(
            ["Duración máxima", "Duração máxima", "Durata massima"],
            ["⚡ Toques/s", "⚡ Toques/s", "⚡ Tap/s"],
            ["+4 pruebas", "+4 testes", "+4 prove"],
            ["+1 prueba", "+1 teste", "+1 prova"],
            ["pruebas", "testes", "prove"],
            ["Solo 16:9", "Só 16:9", "Solo 16:9"],
            ["Solo 9:16", "Só 9:16", "Solo 9:16"],
            ["▶ JUEGO ACTIVO", "▶ JOGO ATIVO", "▶ GIOCO ATTIVO"],
            ["⏸ JUEGO EN PAUSA", "⏸ JOGO PAUSADO", "⏸ GIOCO IN PAUSA"],
            ["⚖️ Clases", "⚖️ Classes", "⚖️ Classi"],
            ["🖥 Vista", "🖥 Visualização", "🖥 Vista"],
            ["🚪 Abrir lobby", "🚪 Abrir lobby", "🚪 Apri lobby"],
            ["Chat simulado: apagado", "Chat simulado: desligado", "Chat simulato: spento"],
            ["golpear", "atacar", "colpire"],
        );
        for (const [word, t] of Object.entries({"coloso": ["Colossus", "Colosse", "Koloss", "重击", "巨撃", "Colosso", "Colosso"], "trueno": ["Thunder", "Tonnerre", "Donner", "雷电", "雷", "Trovão", "Tuono"], "enredadera": ["Vine", "Liane", "Ranke", "藤蔓", "つる", "Cipó", "Liana"], "duelo": ["Duel", "Duel", "Duell", "对决", "決闘", "Duelo", "Duello"], "básico": ["basic", "base", "Basis", "普通", "通常", "básico", "base"]})) {
            if (!I18N_WORDS[word]) I18N_WORDS[word] = t.slice(0, 5);
            if (!I18N_EXTRA_WORDS[word]) I18N_EXTRA_WORDS[word] = t.slice(5);
        }

        // v0.63 · Whole-label translations are looked up first, so a complete label never falls back
        // to word-by-word mixing ("Preparar Kampf"). A label whose icon sits in its own span is found
        // without the icon too. Columns: es, en, fr, de, zh, ja, pt, it.
        const I18N_EXACT_LANGUAGES = ['es','en','fr','de','zh','ja','pt','it'];
        const I18N_EXACT_ROWS = [
            ['ARENA LIVE','ARENA LIVE','ARENA LIVE','ARENA LIVE','ARENA LIVE','ARENA LIVE','ARENA LIVE','ARENA LIVE'],
            ['Final','Final','Finale','Finale','决赛','決勝','Final','Finale'],
            ['Duelo','Duel','Duel','Duell','决斗','デュエル','Duelo','Duello'],
            ['🥊 Duelo (2)','🥊 Duel (2)','🥊 Duel (2)','🥊 Duell (2)','🥊 决斗 (2)','🥊 デュエル (2)','🥊 Duelo (2)','🥊 Duello (2)'],
            ['🥊 Duelo · 2','🥊 Duel · 2','🥊 Duel · 2','🥊 Duell · 2','🥊 决斗 · 2','🥊 デュエル · 2','🥊 Duelo · 2','🥊 Duello · 2'],
            ['Menú','Menu','Menu','Menü','菜单','メニュー','Menu','Menu'],
            ['Audio','Audio','Audio','Audio','音频','オーディオ','Áudio','Audio'],
            ['Prota','MC','MC','MC','主角','主人公','Prota','Prota'],
            ['Clásico','Classic','Classique','Klassisch','经典','クラシック','Clássico','Classico'],
            ['Traje','Outfit','Tenue','Outfit','服装','衣装','Traje','Costume']
        ];
        const I18N_EXACT = new Map();
        function i18nStripLeadingIcon(value) {
            const match = /^[^\p{L}\p{N}¡¿@!#(]+\s*(?=\S)/u.exec(value);
            return match ? value.slice(match[0].length) : value;
        }
        function registerI18nExactRows(rows) {
            for (const row of rows) {
                if (!Array.isArray(row) || row.length < 8 || !row[0]) continue;
                const source = String(row[0]).trim();
                if (!I18N_EXACT.has(source)) I18N_EXACT.set(source, row);
                const bare = i18nStripLeadingIcon(source);
                if (bare !== source && bare && !I18N_EXACT.has(bare)) I18N_EXACT.set(bare, row.map(cell => i18nStripLeadingIcon(String(cell || '').trim())));
            }
        }
        registerI18nExactRows(I18N_EXACT_ROWS);
        for (const table of [UI_ADDITIONAL_PHRASES, UI_PORTUGUESE_ITALIAN_POLISH, UI_ACCESSIBILITY_PHRASES, UI_FINAL_POLISH, UI_AUDIT_PHRASES]) registerI18nExactRows(table);
        registerI18nExactRows(SOCIAL_RULE_LABELS);
        registerI18nExactRows(SOCIAL_UNIQUE_POWER_LABELS);
        // A streak badge drawn before a language change keeps its number: "RACHA ×8" -> "STREAK ×8".
        I18N_PHRASES.push(['RACHA','STREAK','SÉRIE','SERIE','连胜','連勝']);
        I18N_EXTRA_PHRASES.push(['RACHA','SEQUÊNCIA','SERIE']);
        I18N_PHRASES.push(['PUESTO','PLACE','PLACE','PLATZ','名次','順位']);
        I18N_EXTRA_PHRASES.push(['PUESTO','POSIÇÃO','POSTO']);
        function i18nExactText(value, language) {
            const idx = I18N_EXACT_LANGUAGES.indexOf(language);
            if (idx <= 0) return null;
            const text = String(value);
            const key = text.trim();
            if (!key) return null;
            const row = I18N_EXACT.get(key)
                || (typeof globalThis.arenaMobileExactRow === 'function' ? globalThis.arenaMobileExactRow(key) : null);
            const translated = row && row[idx];
            if (!translated) return null;
            return text.replace(key, () => translated);
        }

        // A phrase never matches inside a longer word ("golpe" must not rewrite "golpear").
        function i18nPhrasePattern(source) {
            const start = /^[\p{L}\p{N}]/u.test(source) ? '(?<![\\p{L}\\p{N}_])' : '';
            const end = /[\p{L}\p{N}]$/u.test(source) ? '(?![\\p{L}\\p{N}_])' : '';
            return new RegExp(start + escapeRegExp(source) + end, 'giu');
        }
        // Keep the capitalisation the text had: "Pruebas" -> "Tests", "PRUEBAS" -> "TESTS".
        function matchI18nCase(matched, source, translated, language) {
            if (!translated || language === 'zh' || language === 'ja') return translated;
            const letters = String(matched).replace(/[^\p{L}]/gu, '');
            const sourceLetters = String(source).replace(/[^\p{L}]/gu, '');
            const upper = value => value === value.toLocaleUpperCase() && value !== value.toLocaleLowerCase();
            if (letters.length > 1 && upper(letters) && !upper(sourceLetters)) return translated.toLocaleUpperCase(language);
            const first = letters.charAt(0), sourceFirst = sourceLetters.charAt(0);
            const index = translated.search(/\p{L}/u);
            if (index < 0 || !first || !upper(first) || upper(sourceFirst) && sourceFirst === first) return translated;
            const target = translated.charAt(index);
            if (target !== target.toLocaleLowerCase() || target === target.toLocaleUpperCase()) return translated;
            return translated.slice(0, index) + target.toLocaleUpperCase(language) + translated.slice(index + 1);
        }
        const COMPILED_I18N_PHRASES = {
            standard: [...I18N_PHRASES].sort((a,b) => b[0].length - a[0].length).map(([source, ...targets]) => ({
                source, targets, pattern: i18nPhrasePattern(source)
            })),
            extra: [...I18N_EXTRA_PHRASES].sort((a,b) => b[0].length - a[0].length).map(([source, ...targets]) => ({
                source, targets, pattern: i18nPhrasePattern(source)
            }))
        };
        const COMPILED_I18N_WORDS = {
            standard: Object.entries(I18N_WORDS).sort((a,b) => b[0].length - a[0].length).map(([word, translations]) => ({
                word, translations, pattern: new RegExp(`(^|[^\\p{L}\\p{N}_])${escapeRegExp(word)}(?=$|[^\\p{L}\\p{N}_])`, 'giu')
            })),
            extra: Object.entries(I18N_EXTRA_WORDS).sort((a,b) => b[0].length - a[0].length).map(([word, translations]) => ({
                word, translations, pattern: new RegExp(`(^|[^\\p{L}\\p{N}_])${escapeRegExp(word)}(?=$|[^\\p{L}\\p{N}_])`, 'giu')
            }))
        };

        function localizeText(value, language = currentLanguage) {
            if (value == null || language === 'es') return String(value ?? '');
            const exact = i18nExactText(value, language);
            if (exact !== null) return exact;
            if (String(value).includes(' · ')) {
                const parts = String(value).split(' · ');
                if (parts.length > 1 && parts.some(part => i18nExactText(part, language) !== null)) {
                    return parts.map(part => i18nExactText(part, language) ?? localizeText(part, language)).join(' · ');
                }
            }
            const idx = translationIndex(language);
            if (idx < 0 && language !== 'pt' && language !== 'it') return String(value);
            let text = String(value);
            const protectedValues = [];
            // Phrase-first localization is display-only. Commands and handles are protected above.
            const isExtraLanguage = language === 'pt' || language === 'it';
            const phraseRules = isExtraLanguage ? COMPILED_I18N_PHRASES.extra : COMPILED_I18N_PHRASES.standard;
            for (const phrase of phraseRules) {
                const translated = isExtraLanguage ? phrase.targets[language === 'pt' ? 0 : 1] : phrase.targets[idx];
                if (!phrase.source || !translated) continue;
                phrase.pattern.lastIndex = 0;
                text = text.replace(phrase.pattern, matched => `\uE000${protectedValues.push(matchI18nCase(matched, phrase.source, translated, language)) - 1}\uE001`);
                phrase.pattern.lastIndex = 0;
            }
            text = text.replace(/K\.O\./gi, token => `\uE000${protectedValues.push(token)-1}\uE001`);
            text = text.replace(/@[\p{L}\p{N}_.-]+|![\p{L}\p{N}_-]+/gu, token => `\uE000${protectedValues.push(token)-1}\uE001`);
            const wordRules = isExtraLanguage ? COMPILED_I18N_WORDS.extra : COMPILED_I18N_WORDS.standard;
            for (const rule of wordRules) {
                const translated = isExtraLanguage ? rule.translations[language === 'pt' ? 0 : 1] : rule.translations[idx];
                if (!translated) continue;
                rule.pattern.lastIndex = 0;
                text = text.replace(rule.pattern, (match, prefix) => prefix + matchI18nCase(match.slice(prefix.length), rule.word, translated, language));
                rule.pattern.lastIndex = 0;
            }
            text = text.replace(/\uE000(\d+)\uE001/g, (_m, n) => protectedValues[Number(n)] ?? _m);
            text = localizeVisibleCommands(text, language);
            if (language === 'zh') {
                text = text.replace(/([\u3400-\u9fff])\s+([\u3400-\u9fff])/g, '$1$2').replace(/\s+([，。！？：；）】])/g, '$1').replace(/([（【])\s+/g, '$1');
            } else if (language === 'ja') {
                text = text.replace(/([\u3040-\u30ff\u3400-\u9fff])\s+([\u3040-\u30ff\u3400-\u9fff])/g, '$1$2').replace(/\s+([、。！？：；）】])/g, '$1').replace(/([（【])\s+/g, '$1');
            }
            return text;
        }

        function shouldLocalizeNode(node) {
            const el = node && node.parentElement;
            if (!el) return false;
            if (el.closest('#languageSelect,[data-no-translate],script,style,textarea,code,kbd')) return false;
            return true;
        }

        function writeLocalizedText(node, translated) {
            if (node.nodeValue === translated) return;
            translatedTextWrites.set(node, (translatedTextWrites.get(node) || 0) + 1);
            node.nodeValue = translated;
        }

        function localizeNode(node, rebase = false) {
            if (!node || node.nodeType !== Node.TEXT_NODE || !shouldLocalizeNode(node)) return;
            const stale = localizedTextApplied.has(node) && localizedTextApplied.get(node) !== node.nodeValue;
            if (rebase || stale || !localizedTextSources.has(node)) localizedTextSources.set(node, node.nodeValue);
            const translated = localizeText(localizedTextSources.get(node), currentLanguage);
            localizedTextApplied.set(node, translated);
            writeLocalizedText(node, translated);
        }

        const I18N_ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'aria-description', 'data-empty-label'];
        function localizeAttributes(element, rebaseAttr = null) {
            if (!element || element.nodeType !== Node.ELEMENT_NODE || element.closest('#languageSelect') || element.parentElement?.closest('[data-no-translate]')) return;
            let sources = localizedAttributeSources.get(element);
            if (!sources) { sources = new Map(); localizedAttributeSources.set(element, sources); }
            let expected = translatedAttributeWrites.get(element);
            if (!expected) { expected = new Map(); translatedAttributeWrites.set(element, expected); }
            let applied = localizedAttributeApplied.get(element);
            if (!applied) { applied = new Map(); localizedAttributeApplied.set(element, applied); }
            // v0.62: a change to one attribute rebases only that attribute; the others keep their own updates.
            (rebaseAttr ? [rebaseAttr] : I18N_ATTRIBUTES).forEach(attr => {
                if (!element.hasAttribute(attr)) return;
                const current = element.getAttribute(attr);
                const stale = applied.has(attr) && applied.get(attr) !== current;
                if (rebaseAttr === attr || stale || !sources.has(attr)) sources.set(attr, current);
                const next = localizeText(sources.get(attr), currentLanguage);
                applied.set(attr, next);
                if (current !== next) {
                    expected.set(attr, next);
                    element.setAttribute(attr, next);
                }
            });
        }


        // ===== Phase 3 · localized presentation contract =====
        // Engine identifiers remain stable, while all public labels are locale-specific.
        const PRESENTATION_UI_COPY = Object.freeze({
            es: {"groupProta": "Prota", "groupAudio": "Audio / Idioma", "groupSettings": "Ajustes", "chat": "Chat", "pause": "Pausa", "classLabel": "Clase de Prota", "testTools": "Herramientas de Prueba", "testSubtitle": "Jugador · Comandos · Interacciones · Opciones", "testPlayer": "Jugador", "interaction": "Interacción", "loyalty": "Fidelidad", "sharing": "Compartir", "support": "Apoyos", "commandEntry": "Mensaje / Comando", "liveChatSub": "Chat y comandos", "expand": "Abrir", "collapse": "Cerrar", "hudOpacity": "Opacidad del HUD", "clearChat": "Borrar chat", "commands": "Comandos"},
            en: {"groupProta": "MC", "groupAudio": "Audio / Language", "groupSettings": "Settings", "chat": "Chat", "pause": "Pause", "classLabel": "MC Class", "testTools": "Test Tools", "testSubtitle": "Player · Commands · Interactions · Options", "testPlayer": "Player", "interaction": "Interactions", "loyalty": "Loyalty", "sharing": "Share", "support": "Support", "commandEntry": "Message / Command", "liveChatSub": "Messages and commands", "expand": "Open", "collapse": "Close", "hudOpacity": "HUD Opacity", "clearChat": "Clear Chat", "commands": "Commands"},
            fr: {"groupProta": "MC", "groupAudio": "Audio / Langue", "groupSettings": "Réglages", "chat": "Chat", "pause": "Pause", "classLabel": "Classe de MC", "testTools": "Outils de Test", "testSubtitle": "Joueur · Commandes · Interactions · Options", "testPlayer": "Joueur", "interaction": "Interactions", "loyalty": "Fidélité", "sharing": "Partager", "support": "Soutien", "commandEntry": "Message / Commande", "liveChatSub": "Messages et commandes", "expand": "Ouvrir", "collapse": "Fermer", "hudOpacity": "Opacité du HUD", "clearChat": "Effacer le Chat", "commands": "Commandes"},
            de: {"groupProta": "MC", "groupAudio": "Audio / Sprache", "groupSettings": "Einstellungen", "chat": "Chat", "pause": "Pause", "classLabel": "MC-Klasse", "testTools": "Testwerkzeuge", "testSubtitle": "Spieler · Befehle · Interaktionen · Optionen", "testPlayer": "Spieler", "interaction": "Interaktion", "loyalty": "Treue", "sharing": "Teilen", "support": "Unterstützung", "commandEntry": "Nachricht / Befehl", "liveChatSub": "Nachrichten und Befehle", "expand": "Öffnen", "collapse": "Schließen", "hudOpacity": "HUD-Deckkraft", "clearChat": "Chat leeren", "commands": "Befehle"},
            zh: {"groupProta": "主角", "groupAudio": "音频 / 语言", "groupSettings": "设置", "chat": "聊天", "pause": "暂停", "classLabel": "主角职业", "testTools": "测试工具", "testSubtitle": "玩家 · 指令 · 互动 · 选项", "testPlayer": "玩家", "interaction": "互动", "loyalty": "忠诚", "sharing": "分享", "support": "支持", "commandEntry": "消息 / 指令", "liveChatSub": "消息与指令", "expand": "展开", "collapse": "收起", "hudOpacity": "HUD 透明度", "clearChat": "清空聊天", "commands": "指令"},
            ja: {"groupProta": "主人公", "groupAudio": "音声 / 言語", "groupSettings": "設定", "chat": "チャット", "pause": "一時停止", "classLabel": "主人公のクラス", "testTools": "テストツール", "testSubtitle": "プレイヤー · コマンド · 交流 · 設定", "testPlayer": "プレイヤー", "interaction": "交流", "loyalty": "応援", "sharing": "共有", "support": "支援", "commandEntry": "メッセージ / コマンド", "liveChatSub": "メッセージとコマンド", "expand": "開く", "collapse": "閉じる", "hudOpacity": "HUD の不透明度", "clearChat": "チャットを消去", "commands": "コマンド"},
            pt: {"groupProta": "Prota", "groupAudio": "Áudio / Idioma", "groupSettings": "Configurações", "chat": "Chat", "pause": "Pausa", "classLabel": "Classe do Prota", "testTools": "Ferramentas de Teste", "testSubtitle": "Jogador · Comandos · Interações · Opções", "testPlayer": "Jogador", "interaction": "Interação", "loyalty": "Fidelidade", "sharing": "Compartilhar", "support": "Apoios", "commandEntry": "Mensagem / Comando", "liveChatSub": "Mensagens e comandos", "expand": "Abrir", "collapse": "Fechar", "hudOpacity": "Opacidade do HUD", "clearChat": "Limpar Chat", "commands": "Comandos"},
            it: {"groupProta": "Prota", "groupAudio": "Audio / Lingua", "groupSettings": "Impostazioni", "chat": "Chat", "pause": "Pausa", "classLabel": "Classe del Prota", "testTools": "Strumenti di Test", "testSubtitle": "Giocatore · Comandi · Interazioni · Opzioni", "testPlayer": "Giocatore", "interaction": "Interazioni", "loyalty": "Fedeltà", "sharing": "Condividi", "support": "Supporto", "commandEntry": "Messaggio / Comando", "liveChatSub": "Messaggi e comandi", "expand": "Apri", "collapse": "Chiudi", "hudOpacity": "Opacità HUD", "clearChat": "Svuota Chat", "commands": "Comandi"},
        });
        function presentationText(key) { return (PRESENTATION_UI_COPY[currentLanguage] || PRESENTATION_UI_COPY.es)[key] || key; }
        function refreshPresentationLabels() {
            document.querySelectorAll('[data-ui-label]').forEach(node => {
                const key = node.dataset.uiLabel;
                if (!key) return;
                node.textContent = presentationText(key === 'expand' && document.getElementById('chatSimulatorSidebar')?.classList.contains('mobile-chat-expanded') ? 'collapse' : key);
            });
            const classLabel = document.getElementById('arenaProtaClassLabel');
            if (classLabel) classLabel.textContent = `🎭 ${presentationText('groupProta')}`;
            const toolTitle = document.querySelector('#audienceSimulatorPanel h2');
            if (toolTitle) toolTitle.textContent = presentationText('testTools');
            document.querySelectorAll('[data-command-label]').forEach(node => {
                node.textContent = arenaPowerName(node.dataset.commandLabel);
            });
        }
        document.addEventListener('click', event => {
            const skill = event.target.closest('.arena-skill-buttons button');
            if (!skill) return;
            document.querySelectorAll('.arena-skill-buttons button.is-selected').forEach(button => button.classList.remove('is-selected'));
            skill.classList.add('is-selected');
            document.querySelectorAll('.arena-skill-buttons button').forEach(button => button.setAttribute('aria-pressed', String(button === skill)));
        });
        function openArenaChatComposer() {
            toggleArenaOperatorPopover('chat', document.getElementById('arenaDualChatToggleBtn'), true);
            selectArenaChatTab('local');
            document.getElementById('chatMessageInput')?.focus({preventScroll:true});
        }
        function syncChatDisclosureState() {
            document.getElementById('arenaDualChatToggleBtn')?.setAttribute('aria-expanded', String(arenaOperatorOpenMenu === 'chat'));
        }
        function setArenaHudOpacity(input) {
            const amount = Math.max(35,Math.min(100,Math.round(Number(input)||85)));
            document.documentElement.style.setProperty('--arena-hud-opacity',String(amount/100));
            setArenaRuntimeOption('hudOpacity',amount);
            const output = document.getElementById('hudOpacityValue');
            if (output) output.textContent = `${amount} %`;
        }

        function setLanguage(language) {
            currentLanguage = Object.prototype.hasOwnProperty.call(LANGUAGE_LABELS, language) ? language : 'es';
            document.documentElement.lang = currentLanguage;
            const selector = document.getElementById('languageSelect');
            if (selector && selector.value !== currentLanguage) selector.value = currentLanguage;
            if (selector) selector.title = ({
                es:'Seleccionar idioma', en:'Select language', fr:'Choisir la langue',
                de:'Sprache auswählen', zh:'选择语言', ja:'言語を選択',
                pt:'Selecionar idioma', it:'Seleziona lingua'
            })[currentLanguage];
            try { localStorage.setItem('arenaLiveLanguage', currentLanguage); } catch (_e) { /* Private browsing may block storage. */ }
            document.title = `Arena Live v${ARENA_RELEASE_VERSION} · TikTok`;
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let node;
            while ((node = walker.nextNode())) localizeNode(node);
            document.querySelectorAll('*').forEach(el => localizeAttributes(el));
            updateStreamerJoinButton();
            refreshStreamerControlLabels();
            updateTargetSelectDropdown();

            refreshLocalizedWinnerLabels();
            syncSettingsModalState();
            refreshPauseMenuLabels();
            refreshArenaLocalizedStatus();
            updateArenaPreparationSwitchLabel();
            refreshArenaDualOperatorLabels();
            refreshArenaExtraControls();
            refreshPresentationLabels();
            refreshArenaFullscreenLabels();
            refreshArenaCameraSettings();
            refreshArenaRuntimeControls();
            refreshArenaBalancePanel(true);
            refreshArenaCombatRuleControls();
            syncChatDisclosureState();
            refreshArenaOperatorToolbar();
            if(typeof syncArenaGuidePhase==='function'){syncArenaGuidePhase();refreshArenaEngageSettings();renderArenaLobbyExtras();renderArenaHypeBar();renderArenaCommunityHud();}
            document.querySelectorAll('#killFeed16 [data-original-notice], #killFeed9 [data-original-notice]').forEach(badge => {
                badge.textContent = localizeArenaNotice(badge.dataset.originalNotice);
            });
            updateRuleSpecificSettings();
            updateCombatTimerDisplay();
            refreshLocalizedChatMessages();
            if(typeof arenaMobileLocalizeAll==='function')arenaMobileLocalizeAll();
            const viewerPlaceholder = document.getElementById('chatUsernameInput');
            if (viewerPlaceholder) {
                const examples = {es:'@TuUsuario', en:'@YourName', fr:'@VotrePseudo', de:'@DeinName', zh:'@你的昵称', ja:'@あなたの名前', pt:'@SeuNome', it:'@IlTuoNome'};
                const label = examples[currentLanguage];
                const sources = localizedAttributeSources.get(viewerPlaceholder);
                if (sources) sources.set('placeholder', '@TuUsuario');
                const expected = translatedAttributeWrites.get(viewerPlaceholder);
                if (expected) expected.set('placeholder', label);
                viewerPlaceholder.setAttribute('placeholder', label);
            }
        }

        function refreshLocalizedWinnerLabels() {
            if (gameState !== 'VICTORY' || !currentWinner) return;
            ['16', '9'].forEach(sfx => {
                const name = document.getElementById(`victoryWinnerName${sfx}`);
                const meta = document.getElementById(`victoryWinnerPlatform${sfx}`);
                if (name) name.textContent = getFighterDisplayName(currentWinner);
                if (meta) meta.textContent = `${currentWinner.platform.icon} ${currentWinner.platform.name} • ${getFighterClassTitle(currentWinner)}`;
            });
        }

        const localizationObserver = new MutationObserver(records => {
            for (const record of records) {
                if (record.type === 'characterData') {
                    const node = record.target;
                    const pendingWrites = translatedTextWrites.get(node) || 0;
                    if (pendingWrites > 0) {
                        if (pendingWrites === 1) translatedTextWrites.delete(node);
                        else translatedTextWrites.set(node, pendingWrites - 1);
                        continue;
                    }
                    if (shouldLocalizeNode(node)) localizeNode(node, true);
                } else if (record.type === 'childList') {
                    record.addedNodes.forEach(added => {
                        if (added.nodeType === Node.TEXT_NODE) localizeNode(added);
                        else if (added.nodeType === Node.ELEMENT_NODE) {
                            // LIVE special bursts can add 128 chat rows in a single
                            // simulation tick. Their data-no-translate payloads are
                            // already escaped/localized by the sender, so skip an
                            // unnecessary deep DOM traversal per event.
                            if (added.closest('[data-no-translate]')) return;
                            const walker = document.createTreeWalker(added, NodeFilter.SHOW_TEXT);
                            let node;
                            while ((node = walker.nextNode())) localizeNode(node);
                            localizeAttributes(added);
                            added.querySelectorAll && added.querySelectorAll('*').forEach(el => localizeAttributes(el));
                        }
                    });
                } else if (record.type === 'attributes') {
                    const element = record.target;
                    const attr = record.attributeName;
                    const expected = translatedAttributeWrites.get(element);
                    if (expected && expected.get(attr) === element.getAttribute(attr)) { expected.delete(attr); continue; }
                    localizeAttributes(element, attr);
                }
            }
        });
        localizationObserver.observe(document.body, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:I18N_ATTRIBUTES});

        /* MODULE BLOCK B: AUDIO SYNTHESIZER (future js/audio.js). Public API: playSound(), toggleSound(). */
        /*************************************************************************
         * 1. SOUND SYNTHESIZER (Web Audio API - Zero External Assets Needed)
         *************************************************************************/
        let isGamePaused = false;
        let isSettingsOpen = false;

        const ARENA_SETTINGS_STATE_COPY=Object.freeze({
            es:['Pausa manual activa: los ajustes conservan esta pausa.','La pelea sigue mientras ajustas.'],
            en:['Manual pause is active. Changing settings will not resume the match.','The fight goes on while you adjust.'],
            fr:['Pause manuelle active. Modifier les réglages ne relance pas la partie.','Le combat continue pendant les réglages.'],
            de:['Manuelle Pause aktiv. Änderungen setzen das Spiel nicht fort.','Der Kampf läuft weiter.'],
            zh:['已手动暂停。修改设置不会恢复比赛。','调整时战斗继续。'],
            ja:['手動で一時停止中です。設定を変えても試合は再開しません。','調整中も試合は続く。'],
            pt:['Pausa manual ativa. Alterar ajustes não retoma a partida.','A luta segue enquanto ajusta.'],
            it:['Pausa manuale attiva. Le modifiche non riprendono la partita.','Lo scontro continua mentre regoli.']
        });
        function syncSettingsModalState() {
            const modal = document.getElementById('settingsPauseModal');
            if (!modal) return;
            modal.setAttribute('role',arenaWorkspace.mode==='stream'?'region':'dialog');
            if(arenaWorkspace.mode==='stream')modal.removeAttribute('aria-modal');else modal.setAttribute('aria-modal','true');
            modal.classList.toggle('hidden', !isSettingsOpen);
            document.getElementById('pausedBadgeHeader')?.classList.toggle('hidden', !isGamePaused);
            const badge = document.getElementById('settingsModeBadge');
            if (badge) badge.textContent = isGamePaused ? `⏸ ${runtimeCopy('paused')}` : (`▶ ${runtimeCopy('live').replace(/^LIVE · /,'')}`);
            const hint=document.getElementById('settingsModeDescription');
            if(hint)hint.textContent=(ARENA_SETTINGS_STATE_COPY[currentLanguage]||ARENA_SETTINGS_STATE_COPY.es)[isGamePaused?0:1];
            refreshPauseMenuLabels();
            refreshArenaOperatorToolbar();
            updateTouchControlsVisibility();
        }
        function toggleSettingsModal(forceState = null) {
            const open = typeof forceState === 'boolean' ? forceState : !isSettingsOpen;
            closeArenaOperatorPopover(false);
            isSettingsOpen = open;
            // Opening or closing settings must not change a manual pause.
            syncSettingsModalState();
            document.documentElement.classList.toggle('arena-settings-open', open);
            updateTouchControlsVisibility();
            if(open&&arenaWorkspace.mode==='stream')document.getElementById('arenaStreamLeftTitle').textContent=`⚙ ${arenaOperatorText('settings')}`;
            if (open) {
                requestAnimationFrame(() => {
                    updateArenaObsGeometrySummary();
                    document.querySelector('#settingsPauseModal .arena-settings-resume')?.focus({preventScroll:true});
                });
            } else document.getElementById('arenaDualSettingsBtn')?.focus({preventScroll:true});
        }

        /*************************************************************************
         * 2. SHARED WORLD STATE & DUAL SIMULTANEOUS CANVASES (16:9 + 9:16)
         *************************************************************************/
        // MODULE BLOCK C: WORLD CONFIG + SHARED RUNTIME STATE (future js/config.js / js/state.js).
        // Canonical World Coordinate Space (Used by physics & rendered to both canvases simultaneously)
        const WORLD_W = 960;
        const WORLD_H = 540;
        const ARENA_BASE_MELEE_DAMAGE = 12;
        // Main Floating Stage Bounds for Smash & 1v1 (Left & Right Abyss Blast Zones outside these bounds)
        const STAGE_LEFT = 125;
        const STAGE_RIGHT = 835;
        // One visible floor shared by drawing, spawns, falling and recovery.
        // About 7% larger in each axis than the original colosseum.
        const ISOMETRIC_ARENA = Object.freeze({
            centerX: WORLD_W * 0.5, centerY: WORLD_H * 0.56,
            radiusX: WORLD_W * 0.47, radiusY: WORLD_H * 0.32,
            gravity: 0.38, jumpSpeed: 6.2, rescueSpeed: 8.2,
            returnSpeed: 9.5, rescueDepth: 60, deathDepth: 150,
            maxAirFrames: 120
        });

        const canvas16 = document.getElementById('canvas16x9');
        // Both captures always paint an opaque sky. Leave rasterization eligible
        // for browser GPU acceleration; production never reads canvas pixels.
        const ARENA_CAPTURE_CONTEXT_OPTIONS = Object.freeze({alpha:false, willReadFrequently:false});
        const ctx16 = canvas16.getContext('2d', ARENA_CAPTURE_CONTEXT_OPTIONS);
        const canvas9 = document.getElementById('canvas9x16');
        const ctx9 = canvas9.getContext('2d', ARENA_CAPTURE_CONTEXT_OPTIONS);

        // Smart Dynamic Tracking Camera for the 9:16 Vertical Stream
        const camera9x16 = {
            x: WORLD_W / 2,
            y: WORLD_H * 0.62,
            zoom: 1.15
        };
        // v0.76: the 16:9 camera rests at the old framing outside the 1v1.
        const ARENA_CAMERA16_REST={x:WORLD_W*.5,y:WORLD_H*.54,zoom:1,live:false},camera16x9={...ARENA_CAMERA16_REST};

        const arenaInitialSeed=Math.floor(Math.random()*4294967296)>>>0;
        const arenaCombatRandom=ArenaCore.createRandom(arenaInitialSeed);
        const arenaVisualRandomSource=ArenaCore.createRandom(arenaInitialSeed^0x9e3779b9);
        let arenaFighterSerial=0;
        function arenaRandom(){return arenaCombatRandom.next();}
        function arenaVisualRandom(){return arenaVisualRandomSource.next();}
        function setArenaRandomSeed(seed){if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295)return false;arenaCombatRandom.reset(seed);arenaVisualRandomSource.reset(seed^0x9e3779b9);return true;}
        const ARENA_RUNTIME_KEY='arenaLiveRuntimeV1';
        // v0.67: once per browser, the settings Pablo chose as the start (rules, specials, class targets,
        // on-screen info, graphics, fighters on the phone) replace older saved choices. Volume, language,
        // layouts and the night's scores stay. Anything changed after this is kept as usual.
        (function migrateArenaStartDefaults(){
            const FLAG='arenaLiveStartDefaultsV067';
            try{
                if(localStorage.getItem(FLAG))return;
                const runtime=JSON.parse(localStorage.getItem(ARENA_RUNTIME_KEY)||'null');
                if(runtime&&typeof runtime==='object'){
                    for(const key of ['specialSource','specialPolicy','quality','renderFps','hudOpacity','warriorTargeting','shinobiTargeting','titanTargeting','lightningTargeting','spiritTargeting'])delete runtime[key];
                    localStorage.setItem(ARENA_RUNTIME_KEY,JSON.stringify(runtime));
                }
                for(const key of ['arenaLiveCombatRulesV04','arenaLiveCombatDisplayV1','arenaLiveCameraV1','arenaLiveRejoinModeV1'])localStorage.removeItem(key);
                const portable=JSON.parse(localStorage.getItem('arenaLivePortableV1')||'null');
                if(portable&&typeof portable==='object'){portable.count=12;localStorage.setItem('arenaLivePortableV1',JSON.stringify(portable));}
                localStorage.setItem(FLAG,'1');
            }catch(_){/* Blocked storage simply starts from the defaults. */}
        })();
        const ARENA_RUNTIME_DEFAULTS=Object.freeze(ArenaCore.normalizeRuntime());
        let arenaRuntime={...ARENA_RUNTIME_DEFAULTS};
        function setArenaRuntimeOption(key,value,remember=true){
            if(!Object.hasOwn(ARENA_RUNTIME_DEFAULTS,key))return false;
            const next=ArenaCore.normalizeRuntime({...arenaRuntime,[key]:value});
            if(String(next[key])!==String(value))return false;
            arenaRuntime=next;
            if(key==='pausePolicy'&&value==='show')arenaAudienceQueue.length=0;
            // A live policy change must cancel already charging disallowed specials.
            if(key==='specialSource')for(const fighter of fighters){
                if(fighter.castingSkill&&(value==='none'||(value==='commands'&&fighter.castingSkill.origin==='ai')))fighter.castingSkill=null;
            }
            if(remember)try{localStorage.setItem(ARENA_RUNTIME_KEY,JSON.stringify(arenaRuntime));}catch(_){}
            if(typeof refreshArenaRuntimeControls==='function')refreshArenaRuntimeControls();
            if(Object.values(ArenaCore.targetingKeys).includes(key))refreshArenaBalancePanel(true);
            return true;
        }
        function loadArenaRuntimeOptions(){let saved;try{saved=JSON.parse(localStorage.getItem(ARENA_RUNTIME_KEY)||'null');}catch(_){}arenaRuntime=ArenaCore.normalizeRuntime(saved);}
        let gameState = 'LOBBY';   // 'LOBBY', 'COMBAT', 'VICTORY'
        let autoAttackEnabled = true;

        function refreshArenaLocalizedStatus() {
            const soundLabel = document.getElementById('audioStatusLabel');
            if (soundLabel) soundLabel.textContent = arenaText(soundEnabled ? 'soundOn' : 'soundOff');
            const attackButton = document.getElementById('autoAttackToggleLive');
            if (attackButton) attackButton.textContent = `⚔️ ${arenaText(autoAttackEnabled ? 'autoAttackOn' : 'autoAttackOff')}`;
            const attackStatus = document.getElementById('autoAttackStatusLive');
            if (attackStatus) attackStatus.textContent = arenaText(autoAttackEnabled ? 'autoAttackHelpOn' : 'autoAttackHelpOff');
            updateRuleLabels();
            updateDurationRuleText();
        }

        function toggleAutoAttackLive() {
            autoAttackEnabled = !autoAttackEnabled;
            const button = document.getElementById('autoAttackToggleLive');
            const status = document.getElementById('autoAttackStatusLive');
            if (button) {
                button.textContent = `⚔️ ${arenaText(autoAttackEnabled ? 'autoAttackOn' : 'autoAttackOff')}`;
                button.setAttribute('aria-pressed', String(autoAttackEnabled));
                button.classList.toggle('bg-amber-900/60', autoAttackEnabled);
                button.classList.toggle('text-amber-100', autoAttackEnabled);
                button.classList.toggle('bg-slate-800', !autoAttackEnabled);
                button.classList.toggle('text-slate-200', !autoAttackEnabled);
            }
            if (status) status.textContent = arenaText(autoAttackEnabled ? 'autoAttackHelpOn' : 'autoAttackHelpOff');
            return autoAttackEnabled;
        }
        let monitorFocus = 'dual'; // 'dual' (both visible side-by-side), '16:9', or '9:16'
        let activeMode = '1v1';  // Initial state; evaluateArenaMode selects by alive-player count.
        let rejoinRuleMode = 'free'; // Default: free-to-join; alternatives are '3_lives' and 'timed'.
        let MAX_OPPORTUNITIES = 1; // Smash-style lives are separate from HP; the default is one life.
        let totalParticipants = 0; // Actual number of registered fighter bodies, capped at 128.
        // v0.67: Pablo's settings are the starting point in every mode; all of them can still be changed.
        const ARENA_START_DEFAULTS = Object.freeze({gamePace:1, autoChat:true, autoAudienceRate:0.5, socialBoost:3, fighters:12,
            // The browser checks replay the start from before v0.67, so each check keeps testing what it names.
            ...(window.arenaTestStart && typeof window.arenaTestStart === 'object' ? window.arenaTestStart : {})});
        // v0.68: a game started on the phone keeps the number of fighters it chose (2, 4…) in every round.
        let arenaChosenFighters = null;
        let gamePace = ARENA_START_DEFAULTS.gamePace;
        // v0.81 · 1× moves, jumps and falls at a Smash pace; punches keep the rhythm they had at the old 0.5× start.
        const ARENA_PUNCH_TEMPO = 0.5;
        let slowMoFactor = 1.0;    // Drops to 0.22 during final K.O. sequence
        let koSequenceActive = false;

        let streamerManualControl = true; // Default: protagonist is controlled manually
        let autoChatEnabled = ARENA_START_DEFAULTS.autoChat; // Synthetic chat/commands only, never paid/social boosts.
        let autoAudienceRate = ARENA_START_DEFAULTS.autoAudienceRate; // 0.5x, 1x, 2x, or 4x simulator cadence.
        let lastAutoAudienceAt = 0;
        let socialBoostMultiplier = ARENA_START_DEFAULTS.socialBoost; // Scales crowd-generated energy and temporary effects.
        let chatRetention = 40;         // Number of messages kept in the native scroll area.
        // Client-side demo guardrails only. Production integrations must repeat these checks server-side.
        const CHAT_RATE_WINDOW_MS = 5000;
        const CHAT_MAX_MESSAGES_PER_WINDOW = 12;
        const CHAT_MAX_COMMANDS_PER_WINDOW = 4;
        const CHAT_DUPLICATE_COMMAND_MS = 650;
        const chatRateLimits = new Map();

        // Timers
        // v0.49: shorter dead time between rounds, adjustable in Settings › Audience.
        const ARENA_ENGAGE_KEY='arenaLiveEngageV1';
        const ARENA_ENGAGE_DEFAULTS=Object.freeze({ticker:true,spotlight:true,camera:true,welcome:true,lobbySeconds:18,victorySeconds:10,top:true,crown:true,hype:true,vote:true,hypeGoal:300,teams:true,season:true,seasonRounds:5,ranks:true,botShow:true,bubbles:true});
        const ARENA_ENGAGE_LIMITS=Object.freeze({lobbySeconds:[5,60],victorySeconds:[5,60],hypeGoal:[50,5000],seasonRounds:[2,20]});
        const arenaEngageStored={...ARENA_ENGAGE_DEFAULTS};
        // v0.62: Jugar ahora is a plain game. The live extras read as off there, while the saved
        // streamer settings stay exactly as the streamer left them.
        const ARENA_PLAY_GAME_ENGAGE_OFF=new Set(['ticker','spotlight','welcome','top','crown','hype','vote','teams','season','ranks']);
        const arenaEngage=new Proxy(arenaEngageStored,{get(target,key){return ARENA_PLAY_GAME_ENGAGE_OFF.has(key)&&arenaPlayGameActive()?false:target[key];}});
        try{
            const saved=JSON.parse(localStorage.getItem(ARENA_ENGAGE_KEY)||'null');
            if(saved&&typeof saved==='object'){
                for(const key of Object.keys(ARENA_ENGAGE_DEFAULTS))if(typeof ARENA_ENGAGE_DEFAULTS[key]==='boolean'&&typeof saved[key]==='boolean')arenaEngage[key]=saved[key];
                for(const [key,[lo,hi]] of Object.entries(ARENA_ENGAGE_LIMITS)){const n=Math.round(Number(saved[key]));if(Number.isFinite(n))arenaEngage[key]=Math.max(lo,Math.min(hi,n));}
            }
            // v1.15 · Don Ulo needs a few seconds to host the lobby: whoever kept the old 12 s moves to 18 once.
            if(!localStorage.getItem('arenaLiveLobbyV115')){localStorage.setItem('arenaLiveLobbyV115','1');if(arenaEngage.lobbySeconds===12)arenaEngage.lobbySeconds=18;}
        }catch(_e){/* Corrupt or blocked storage keeps the defaults. */}
        // One-round modifier picked by the lobby vote (v0.50); never written to saved rules.
        let arenaRoundMod={icon:'⚖',damage:1,knockback:1,energyRegen:1,movement:1,startEnergy:null};
        let countdownsEnabled = true;
        let lobbyCountdown = arenaEngage.lobbySeconds;
        let lobbyTimerPaused = false;
        let matchDurationSeconds = 90;
        let matchTimeSeconds = matchDurationSeconds;
        let victoryCountdown = arenaEngage.victorySeconds;
        let currentWinner=null,pendingArenaResult=null,arenaRoundResult=null,arenaVictoryActor=null;
        let arenaLobbyChampion=null; // Previous round's winner remains in the next lobby.
        let arenaSimulationTick=0;
        const ARENA_RESULT_COPY=Object.freeze({es:['🤝 Empate','Sin un ganador único'],en:['🤝 Draw','No single winner'],fr:['🤝 Égalité','Aucun vainqueur unique'],de:['🤝 Unentschieden','Kein eindeutiger Sieger'],zh:['🤝 平局','没有唯一获胜者'],ja:['🤝 引き分け','単独の勝者なし'],pt:['🤝 Empate','Sem vencedor único'],it:['🤝 Pareggio','Nessun vincitore unico']});
        function arenaResultText(key){return (ARENA_RESULT_COPY[currentLanguage]||ARENA_RESULT_COPY.es)[key==='draw'?0:1];}

        // Visual & Stream Metrics
        let simulatedViewers=0;
        let simulatedTapsPerSec=0;
        let screenShake = 0;
        const ARENA_CAMERA_SETTINGS_KEY = 'arenaLiveCameraV1';
        const ARENA_DEFAULT_SCREEN_SHAKE = 25;
        let arenaScreenShake = ARENA_DEFAULT_SCREEN_SHAKE;
        const ARENA_CAMERA_COPY = Object.freeze({
            es: ['Vibración de cámara', '0 % = cámara quieta.'],
            en: ['Camera shake', '0% = steady camera.'],
            fr: ['Vibration de la caméra', '0 % = caméra fixe.'],
            de: ['Kamerawackeln', '0 % = ruhige Kamera.'],
            zh: ['镜头震动', '0% = 镜头不晃。'],
            ja: ['画面の揺れ', '0% = カメラ固定。'],
            pt: ['Vibração da câmera', '0% = câmera parada.'],
            it: ['Vibrazione della camera', '0% = camera ferma.']
        });
        function refreshArenaCameraSettings() {
            const copy = ARENA_CAMERA_COPY[currentLanguage] || ARENA_CAMERA_COPY.es;
            const label = document.getElementById('arenaShakeLabel');
            const help = document.getElementById('arenaShakeHelp');
            const range = document.getElementById('arenaShakeRange');
            if (label) label.textContent = copy[0];
            if (help) help.textContent = copy[1];
            if (range) { range.value = String(arenaScreenShake); range.title = copy[1]; range.setAttribute('aria-label', copy[0]); }
            const output = document.getElementById('arenaShakeValue');
            if (output) output.textContent = `${arenaScreenShake} %`;
        }
        function setArenaScreenShake(value, remember = true) {
            const parsed = Number(value);
            const numeric = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '');
            arenaScreenShake = numeric && Number.isFinite(parsed)
                ? Math.max(0, Math.min(100, Math.round(parsed / 5) * 5)) : ARENA_DEFAULT_SCREEN_SHAKE;
            if (remember) try { localStorage.setItem(ARENA_CAMERA_SETTINGS_KEY, JSON.stringify({shake: arenaScreenShake})); } catch (_) {}
            refreshArenaCameraSettings();
        }
        function loadArenaCameraSettings() {
            try { setArenaScreenShake(JSON.parse(localStorage.getItem(ARENA_CAMERA_SETTINGS_KEY) || 'null')?.shake, false); }
            catch (_) { setArenaScreenShake(ARENA_DEFAULT_SCREEN_SHAKE, false); }
        }
        function sampleArenaScreenShake(time = performance.now()) {
            const amplitude = !isGamePaused && screenShake > 0.4 ? Math.min(14, screenShake) * arenaScreenShake / 100 : 0;
            if (!amplitude) return {x:0, y:0};
            // Visual motion never consumes combat randomness, and both captures use one sample.
            return {x: Math.sin(time * 0.071) * amplitude, y: Math.sin(time * 0.093 + 1) * amplitude * 0.7};
        }
        let skyFlashTimer = 0;
        let skyFlashColor = '#ffffff';

        // Entities & Rosters
        let fighters = [];
        let arenaRoundRevision = 0;
        let arenaRosterBatchDepth = 0;
        function refreshArenaRosterUI() {
            if (arenaRosterBatchDepth) return;
            updateTargetSelectDropdown();

            updateStreamerJoinButton();
            refreshArenaCombatRuleControls();
        }
        function withArenaRosterBatch(action) {
            const previousMode = activeMode;
            arenaRosterBatchDepth++;
            try { return action(); }
            finally {
                arenaRosterBatchDepth--;
                if (!arenaRosterBatchDepth) {
                    activeMode = previousMode;
                    evaluateArenaMode(true);
                    refreshArenaRosterUI();
                }
            }
        }
        let eliminationOrder = [];
        let lastMatchRoster = [];
        // Spectator identity/class data persists across rounds and page reloads.
        const viewerProfiles = new Map();
        const VIEWER_PROFILES_STORAGE_KEY = 'arenaLiveViewerProfiles';
        const MAX_SAVED_VIEWER_PROFILES = 256;
        const ARENA_MAX_ACTIVE_MINUTES = 100000;
        const FALLBACK_ARENA_BOTS = new Set(['@darkninja_tt', '@gokulatam99', '@arenabot']);
        // Strict shared limit for live spectators, streamer and simulator NPCs together.
        const MAX_INDIVIDUAL_FIGHTERS = 128;
        // MODULE BLOCK: operator rules. Every admission/attack path uses these shared rules.
        const ARENA_COMBAT_RULES_KEY = 'arenaLiveCombatRulesV04';
        const ARENA_COMBAT_RULE_DEFAULTS = Object.freeze({maxPlayers:128,classRule:'any',powerMode:'full',maxHp:360,damage:1,knockback:1,movement:0.5,energyRegen:1,modeHeal:'full',finisher:'auto'});
        const ARENA_COMBAT_PARAM_LIMITS = Object.freeze({maxPlayers:[2,128,1],maxHp:[50,1000,10],damage:[0.25,3,0.25],knockback:[0,2,0.25],movement:[0.5,2,0.25],energyRegen:[0,3,0.25]});
        let arenaCombatRules = {...ARENA_COMBAT_RULE_DEFAULTS};
        let arenaUnrestrictedProtaClass = 'kame';
        function normalizeArenaCombatRules(values) {
            const result={...ARENA_COMBAT_RULE_DEFAULTS};
            if(!values || typeof values!=='object')return result;
            for(const [key,[min,max,step]] of Object.entries(ARENA_COMBAT_PARAM_LIMITS)){
                const value=Number(values[key]);
                if(values[key]!=='' && values[key]!=null && Number.isFinite(value))result[key]=Math.max(min,Math.min(max,Math.round(value/step)*step));
            }
            if(values.classRule==='any'||CLASS_KEY_ORDER.includes(values.classRule))result.classRule=values.classRule;
            if(['full','noSpecials','melee'].includes(values.powerMode))result.powerMode=values.powerMode;
            if(['full','keep'].includes(values.modeHeal))result.modeHeal=values.modeHeal;
            if(['auto','smash','ko'].includes(values.finisher))result.finisher=values.finisher;
            return result;
        }
        function getArenaPlayerLimit(){return Math.min(MAX_INDIVIDUAL_FIGHTERS,arenaCombatRules.maxPlayers);}
        function resolveArenaClass(preferred){return arenaCombatRules.classRule==='any'?preferred:arenaCombatRules.classRule;}
        function arenaClassPowersAllowed(){return arenaCombatRules.powerMode==='full';}
        function arenaSocialPowersAllowed(){return arenaCombatRules.powerMode!=='melee';}
        function loadArenaCombatRules(){
            try{arenaCombatRules=normalizeArenaCombatRules(JSON.parse(localStorage.getItem(ARENA_COMBAT_RULES_KEY)||'null'));}catch(_){arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};}
            refreshArenaCombatRuleControls();
        }
        function trimArenaRosterToLimit(){
            if(fighters.length<=getArenaPlayerLimit())return false;
            // Preserve the current protagonist when preparing a smaller roster; do not delete profiles.
            const priority=[...fighters.filter(f=>f.isStreamer),...fighters.filter(f=>!f.isStreamer)];
            const keep=new Set(priority.slice(0,getArenaPlayerLimit()).map(f=>f.id));
            fighters=fighters.filter(f=>keep.has(f.id));
            totalParticipants=fighters.reduce((sum,f)=>sum+(f.coopCount||1),0);
            if(manualSpectatorFighter&&!keep.has(manualSpectatorFighter.id))manualSpectatorFighter=null;
            return true;
        }
        function applyArenaCombatRuleEffects(previous){
            if(previous.classRule==='any'&&arenaCombatRules.classRule!=='any'){
                arenaUnrestrictedProtaClass=document.getElementById('protagonistClassSelect')?.value||'kame';
            }
            for(const fighter of fighters){
                if(previous.maxHp!==arenaCombatRules.maxHp){
                    const healthRatio=Math.max(0,Math.min(1,fighter.hp/Math.max(1,fighter.maxHp)));
                    fighter.maxHp=arenaCombatRules.maxHp;
                    fighter.hp=fighter.eliminated?0:Math.max(1,Math.round(healthRatio*fighter.maxHp));
                }
                if(previous.classRule!==arenaCombatRules.classRule){fighter.castingSkill=null;fighter.activeSpecialFactor=1;applyFighterArchetype(fighter,fighter.preferredArchetypeKey||fighter.archetypeKey);}
                if(!arenaClassPowersAllowed()){
                    fighter.castingSkill=null;fighter.activeSpecialFactor=1;
                }
                if(!arenaSocialPowersAllowed()){
                    for(const key of ['critBoostTimer','shieldTimer','shieldHP','berserkTimer','tapKnockbackTimer','tapKnockbackBonus','likeBoostTimer','immunityTimer','specialAmplifyTimer','energyRegenerationTimer','healthRegenerationTimer'])fighter[key]=0;
                    fighter.radius=17.5;
                }
            }
            if(previous.classRule!==arenaCombatRules.classRule||(previous.powerMode!==arenaCombatRules.powerMode&&!arenaClassPowersAllowed()))activeEffects=activeEffects.filter(effect=>!['energyWave','spinOrb','lightning','thornVine','titanQuake'].includes(effect.type));
            if(gameState==='LOBBY')trimArenaRosterToLimit();
            if(previous.classRule!=='any'&&arenaCombatRules.classRule==='any'){
                const select=document.getElementById('protagonistClassSelect');if(select)select.value=arenaUnrestrictedProtaClass;
            }
            updateTargetSelectDropdown();evaluateArenaMode(true);arrangeFightersForCurrentState();
            updateStreamerJoinButton();refreshArenaCombatRuleControls();
        }
        function setArenaCombatRule(key,value){
            if(!Object.hasOwn(ARENA_COMBAT_RULE_DEFAULTS,key))return false;
            if(value===''||value==null){refreshArenaCombatRuleControls();return false;}
            if(key==='classRule'&&value!=='any'&&!CLASS_KEY_ORDER.includes(value))return false;
            if(key==='powerMode'&&!['full','noSpecials','melee'].includes(value))return false;
            if(key==='modeHeal'&&!['full','keep'].includes(value))return false;
            if(key==='finisher'&&!['auto','smash','ko'].includes(value))return false;
            if(Object.hasOwn(ARENA_COMBAT_PARAM_LIMITS,key)&&!Number.isFinite(Number(value)))return false;
            const previous=arenaCombatRules;
            arenaCombatRules=normalizeArenaCombatRules({...previous,[key]:value});
            try{localStorage.setItem(ARENA_COMBAT_RULES_KEY,JSON.stringify(arenaCombatRules));}catch(_){}
            applyArenaCombatRuleEffects(previous);return true;
        }
        function resetArenaCombatRules(){
            const previous=arenaCombatRules;arenaCombatRules={...ARENA_COMBAT_RULE_DEFAULTS};
            try{localStorage.removeItem(ARENA_COMBAT_RULES_KEY);}catch(_){}
            setGamePace(ARENA_START_DEFAULTS.gamePace);
            for(const key of ['specialSource','specialPolicy'])setArenaRuntimeOption(key,ARENA_RUNTIME_DEFAULTS[key]);
            applyArenaCombatRuleEffects(previous);
        }
        const ARENA_COMBAT_RULE_COPY = Object.freeze({
            es:['Reglas','Máx. jugadores (2–128)','Incluye Prota y los jugadores caídos inscritos en esta ronda. Durante el combate, bajar el cupo bloquea nuevas entradas; el recorte se aplica al preparar el próximo lobby.','Clase de la ronda','Todas las clases','Poderes','Permitidos','Sin poderes · con regalos','Solo golpes','Vida máxima','Daño de los ataques','Empuje recibido','Velocidad de movimiento','Recarga pasiva de energía','Los parámetros se aplican al instante. Cambiar la vida máxima conserva su porcentaje actual. La clase única también afecta a Prota y a las pruebas, y conserva las preferencias para cuando vuelvas a Todas.','Reglas de fábrica','Cupo','Esta ronda supera el cupo; se ajustará al preparar el próximo lobby.','Poderes desactivados por las reglas de la ronda.','Esta ronda solo permite','El escenario se ajusta al cupo.','Cupo completo','Solo','Guardado en este navegador.','Al cambiar de modo','Vida llena','Conservar vida','Cuando la arena pasa a Smash o a Duelo, los que siguen en pie vuelven con toda la vida. Los eliminados no vuelven.','Golpe final','Automático','Volando','Noqueado','Automático: en Arena y Smash sale volando del mapa; en el 1v1 queda noqueado.','Volando: sale disparado del mapa en todos los modos.','Noqueado: rebota y queda en el piso en todos los modos.'],
            en:['Rules','Max players (2–128)','Includes the MC and eliminated players registered this round. Lowering capacity during combat blocks new entries; the roster is trimmed when preparing the next lobby.','Round class','All classes','Powers','Allowed','No powers · gifts on','Punches only','Maximum health','Attack damage','Received knockback','Movement speed','Passive energy recharge','Parameters apply immediately. Maximum health preserves the current percentage. A single class also applies to MC and tests; preferences return with All classes.','Default rules','Capacity','This round exceeds capacity; it will be trimmed when preparing the next lobby.','Powers are disabled by the round rules.','This round only allows','The scenario respects capacity.','Capacity reached','Only','Saved in this browser.','On mode change','Full health','Keep health','When the arena switches to Smash or Duel, everyone still standing returns with full health. Eliminated fighters do not return.','Final blow','Automatic','Sent flying','Knocked out','Automatic: in Arena and Smash they fly off the map; in the 1v1 they are knocked out.','Sent flying: they fly off the map in every mode.','Knocked out: they bounce and stay on the floor in every mode.'],
            fr:['Règles','Joueurs max (2–128)','Inclut le MC et les joueurs éliminés inscrits. Réduire la capacité en combat bloque les nouvelles entrées; la liste sera réduite au prochain lobby.','Classe de la manche','Toutes les classes','Pouvoirs','Autorisés','Sans pouvoirs · cadeaux','Coups seulement','Vie maximale','Dégâts des attaques','Projection reçue','Vitesse de déplacement','Recharge passive d’énergie','Application immédiate; la vie conserve son pourcentage. La classe unique concerne aussi le MC et les tests; les préférences reviennent avec Toutes.','Règles par défaut','Capacité','Cette manche dépasse la capacité; réduction au prochain lobby.','Pouvoirs désactivés par les règles.','Cette manche autorise seulement','Le scénario respecte la capacité.','Capacité atteinte','Seulement','Enregistré dans ce navigateur.','Au changement de mode','Vie pleine','Garder la vie','Quand l’arène passe en Smash ou en Duel, ceux encore debout reviennent avec toute leur vie. Les éliminés ne reviennent pas.','Coup final','Automatique','Éjecté','K.-O.','Automatique : en Arène et Smash, éjecté de la carte ; en 1v1, K.-O. au sol.','Éjecté : il quitte la carte dans tous les modes.','K.-O. : il rebondit et reste au sol dans tous les modes.'],
            de:['Regeln','Max. Spieler (2–128)','Enthält MC und ausgeschiedene Teilnehmer. Ein kleineres Limit sperrt neue Eintritte; die Liste wird in der nächsten Lobby gekürzt.','Rundenklasse','Alle Klassen','Kräfte','Erlaubt','Ohne Kräfte · mit Geschenken','Nur Schläge','Maximales Leben','Angriffsschaden','Erhaltener Rückstoß','Bewegungstempo','Passive Energieladung','Gilt sofort; der Lebensanteil bleibt erhalten. Die Klassenregel gilt auch für MC und Tests; Alle stellt die Auswahl wieder her.','Standardregeln','Limit','Diese Runde überschreitet das Limit; Kürzung in der nächsten Lobby.','Kräfte sind durch die Regeln deaktiviert.','Diese Runde erlaubt nur','Das Szenario beachtet das Limit.','Limit erreicht','Nur','In diesem Browser gespeichert.','Beim Moduswechsel','Volles Leben','Leben behalten','Wechselt die Arena zu Smash oder Duell, kehren alle Übrigen mit vollem Leben zurück. Ausgeschiedene kehren nicht zurück.','Finaler Schlag','Automatisch','Weggeschleudert','K.o.','Automatisch: In Arena und Smash fliegt er aus der Karte, im 1v1 bleibt er K.o. liegen.','Weggeschleudert: fliegt in jedem Modus aus der Karte.','K.o.: prallt ab und bleibt in jedem Modus liegen.'],
            zh:['规则','最多玩家（2–128）','包括主播与本轮已淘汰玩家。战斗中降低上限会阻止新加入；下次准备大厅时才缩减名单。','本轮职业','所有职业','技能','允许','无技能 · 有礼物','仅普通攻击','最大生命值','攻击伤害','受到的击退','移动速度','被动能量恢复','立即生效，最大生命值保留当前比例。单职业也适用于主播和测试；选择所有职业可恢复偏好。','恢复默认规则','人数','本轮超出上限，下次准备大厅时缩减。','本轮规则已禁用技能。','本轮仅允许','场景遵守人数上限。','人数已满','仅','已保存在此浏览器。','切换模式时','满血','保留生命','竞技场切换到乱斗或决斗时，仍在场上的人恢复满血。已淘汰者不会回来。','最后一击','自动','击飞','击倒','自动：竞技场和 Smash 中被击飞出场；1v1 中倒地 K.O.。','击飞：所有模式中都被击飞出场。','击倒：所有模式中都弹起后倒地不起。'],
            ja:['ルール','最大人数（2–128）','主人公と敗退者を含みます。戦闘中の引き下げは新規参加を止め、次のロビー準備時に人数を調整します。','ラウンドのクラス','すべてのクラス','必殺技','許可','必殺技なし・ギフトあり','通常攻撃のみ','最大体力','攻撃ダメージ','受ける吹き飛ばし','移動速度','自然エネルギー回復','すぐに適用し、体力の割合を保持します。クラス指定は主人公とテストにも適用し、すべてに戻すと元の選択を復元します。','初期ルールに戻す','定員','今回は定員超過です。次のロビーで調整します。','ルールにより能力は無効です。','このラウンドは限定です','シナリオは定員に従います。','定員です','限定','このブラウザに保存。','モード切替時','体力全快','体力そのまま','アリーナがスマッシュやデュエルに変わると、残っている全員が体力全快で戻ります。脱落者は戻りません。','フィニッシュ','自動','吹っ飛ばし','ダウン','自動：アリーナと Smash では場外へ吹っ飛び、1v1 ではダウンします。','吹っ飛ばし：すべてのモードで場外へ吹っ飛びます。','ダウン：すべてのモードで跳ねて床に倒れます。'],
            pt:['Regras','Máx. jogadores (2–128)','Inclui Prota e eliminados inscritos. Reduzir durante o combate bloqueia novas entradas; a lista será reduzida no próximo lobby.','Classe da rodada','Todas as classes','Poderes','Permitidos','Sem poderes · com presentes','Só golpes','Vida máxima','Dano dos ataques','Empurrão recebido','Velocidade de movimento','Recarga passiva de energia','Aplicação imediata; a vida mantém a porcentagem. A classe única inclui Prota e testes; Todas restaura as preferências.','Regras padrão','Limite','Esta rodada supera o limite; a lista será reduzida no próximo lobby.','Poderes desativados pelas regras.','Esta rodada permite apenas','O cenário respeita o limite.','Limite completo','Só','Salvo neste navegador.','Ao mudar de modo','Vida cheia','Manter vida','Quando a arena muda para Smash ou Duelo, quem segue de pé volta com toda a vida. Os eliminados não voltam.','Golpe final','Automático','Voando','Nocauteado','Automático: na Arena e no Smash sai voando do mapa; no 1v1 fica nocauteado.','Voando: sai disparado do mapa em todos os modos.','Nocauteado: quica e fica no chão em todos os modos.'],
            it:['Regole','Max giocatori (2–128)','Include Prota e giocatori eliminati iscritti. Ridurre in combattimento blocca nuovi ingressi; la lista sarà ridotta nella prossima lobby.','Classe del round','Tutte le classi','Poteri','Consentiti','Senza poteri · con regali','Solo colpi','Salute massima','Danni degli attacchi','Spinta ricevuta','Velocità di movimento','Ricarica passiva energia','Applicazione immediata; la vita conserva la percentuale. La classe unica include Prota e test; Tutte ripristina le preferenze.','Regole predefinite','Limite','Questo round supera il limite; riduzione nella prossima lobby.','Poteri disabilitati dalle regole.','Questo round consente solo','Lo scenario rispetta il limite.','Limite raggiunto','Solo','Salvato in questo browser.','Al cambio di modalità','Vita piena','Mantieni vita','Quando l’arena passa a Smash o Duello, chi è ancora in piedi torna con tutta la vita. Gli eliminati non tornano.','Colpo finale','Automatico','In volo','K.O.','Automatico: in Arena e Smash vola fuori dalla mappa; nell’1v1 resta K.O.','In volo: esce dalla mappa in tutte le modalità.','K.O.: rimbalza e resta a terra in tutte le modalità.']
        });
        const ARENA_COMBAT_RULE_WORDS=['title','capacity','capacityHelp','class','allClasses','powerMode','full','noSpecials','melee','maxHp','damage','knockback','movement','energyRegen','help','reset','count','overCapacity','powersOff','classOnly','scenarioHelp','fullCapacity','only','saved','modeHeal','modeHealFull','modeHealKeep','modeHealHelp','finisher','finisherAuto','finisherSmash','finisherKo','finisherHelp','finisherHelpSmash','finisherHelpKo'];
        function arenaCombatRuleText(key){return (ARENA_COMBAT_RULE_COPY[currentLanguage]||ARENA_COMBAT_RULE_COPY.es)[ARENA_COMBAT_RULE_WORDS.indexOf(key)]||key;}
        function refreshArenaCombatRuleControls(){
            document.querySelectorAll('[data-combat-rule-copy]').forEach(node=>node.textContent=arenaCombatRuleText(node.dataset.combatRuleCopy));
            // v1.06.1 · The line under Golpe final explains the choice that is picked, not always Automático.
            const finisherHelp=document.getElementById('arenaFinisherHelp');
            if(finisherHelp)finisherHelp.textContent=arenaCombatRuleText({smash:'finisherHelpSmash',ko:'finisherHelpKo'}[arenaCombatRules.finisher]||'finisherHelp');
            for(const [key,value] of Object.entries(arenaCombatRules)){
                const input=document.querySelector(`[data-combat-rule="${key}"]`);
                if(input && (document.activeElement!==input||input.type==='range'))input.value=String(value);
                const output=document.querySelector(`[data-combat-rule-value="${key}"]`);if(output)output.textContent=key==='maxHp'?`${value} HP`:`${value.toFixed(2).replace(/0+$/,'').replace(/\.$/,'')}×`;
            }
            const powerSelect=document.getElementById('arenaPowerMode');if(powerSelect)powerSelect.title=powerSelect.selectedOptions[0]?.textContent||'';
            const classSelect=document.getElementById('arenaClassRule');
            if(classSelect)for(const option of classSelect.options)option.textContent=option.value==='any'?arenaCombatRuleText('allClasses'):`${arenaCombatRuleText('only')} ${localizedClassName(option.value)}`;
            const capacity=document.getElementById('arenaPlayerCapacityStatus');
            if(capacity)capacity.textContent=`${arenaCombatRuleText('count')}: ${fighters.length}/${getArenaPlayerLimit()}${fighters.length>getArenaPlayerLimit()?' · '+arenaCombatRuleText('overCapacity'):''}`;
            const hint=document.getElementById('arenaScenarioLimitHint');if(hint)hint.textContent=`${arenaCombatRuleText('count')}: ${getArenaPlayerLimit()}. ${arenaCombatRuleText('scenarioHelp')}`;
            for(const button of document.querySelectorAll('.arena-skill-buttons button')){
                if(!button.dataset.ruleBaseTitle)button.dataset.ruleBaseTitle=button.title;
                const required=SKILL_REQUIRED_CLASS[button.querySelector('[data-command-label]')?.dataset.commandLabel];
                button.disabled=!arenaClassPowersAllowed()||(arenaCombatRules.classRule!=='any'&&required!==arenaCombatRules.classRule);
                button.title=!arenaClassPowersAllowed()?arenaCombatRuleText('powersOff'):button.dataset.ruleBaseTitle;
            }
            for(const button of document.querySelectorAll('#arenaPanelSocial button'))button.disabled=!arenaSocialPowersAllowed();
            refreshArenaBalancePanel();
            if(typeof refreshArenaTrainingControls==='function')refreshArenaTrainingControls();
        }

        let particles = [];
        let confetti = [];
        let floatingTexts = [];
        // v0.56 · Drawn effects that replace the on-stage emoji (engine/arena-render.js).
        const arenaFx = [];
        let showCombatNumbers = true;
        let showPowerText = true;
        // v0.66: events and boosts show drawn effects; their old icons are optional.
        let showEventIcons = false;
        let showStatusIcons = false;
        let showFighterNames = true;
        let showSimulatedFighterNames = true;
        let showFighterHpBars = true;
        let showSimulatedFighterHpBars = true;
        let showFighterEnergyBars = true;
        let showSimulatedFighterEnergyBars = true;
        // The 1v1 top HUD always displays both sides; these controls govern only
        // names and bars anchored above fighters inside the two game canvases.
        function isConfirmedArenaParticipant(fighter) {
            return fighter?.isStreamer === true || fighter?.joinedByTikTok === true;
        }
        function shouldShowFighterLabel(fighter) {
            // v0.80 · The duel's health bars at the top already show names, life and energy.
            if (typeof arenaDuelActive === 'function' && arenaDuelActive()) return false;
            return showFighterNames && (showSimulatedFighterNames || isConfirmedArenaParticipant(fighter));
        }
        function shouldShowFighterHpBar(fighter) {
            if (typeof arenaDuelActive === 'function' && arenaDuelActive()) return false;
            return showFighterHpBars && (showSimulatedFighterHpBars || isConfirmedArenaParticipant(fighter));
        }
        function shouldShowFighterEnergyBar(fighter) {
            if (typeof arenaDuelActive === 'function' && arenaDuelActive()) return false;
            return showFighterEnergyBars && (showSimulatedFighterEnergyBars || isConfirmedArenaParticipant(fighter));
        }
        // Compatibility for older v0.34-v0.39 integrations that queried this predicate.
        function shouldShowFighterInformation(fighter) {
            return (showSimulatedFighterNames && showSimulatedFighterHpBars && showSimulatedFighterEnergyBars)
                || isConfirmedArenaParticipant(fighter);
        }
        const ARENA_COMBAT_DISPLAY_KEY = 'arenaLiveCombatDisplayV1';

        function setCombatDisplayOption(option, enabled, remember = true) {
            const valid=['numbers','powerText','eventIcons','statusIcons','names','simulatedNames','hpBars','simulatedHpBars','energyBars','simulatedEnergyBars','tiktokNamesOnly'];
            if (!valid.includes(option)) return;
            const value=!!enabled;
            if (option === 'numbers') showCombatNumbers = value;
            if (option === 'powerText') showPowerText = value;
            if (option === 'eventIcons') showEventIcons = value;
            if (option === 'statusIcons') showStatusIcons = value;
            if (option === 'names') showFighterNames = value;
            if (option === 'simulatedNames') showSimulatedFighterNames = value;
            if (option === 'hpBars') showFighterHpBars = value;
            if (option === 'simulatedHpBars') showSimulatedFighterHpBars = value;
            if (option === 'energyBars') showFighterEnergyBars = value;
            if (option === 'simulatedEnergyBars') showSimulatedFighterEnergyBars = value;
            // Legacy toggle: maps to the independent bot-display controls without
            // reintroducing the oversized, combined checkbox.
            if (option === 'tiktokNamesOnly') {
                showSimulatedFighterNames = !value;
                showSimulatedFighterHpBars = !value;
                showSimulatedFighterEnergyBars = !value;
            }
            for (const ft of floatingTexts) {
                const visible = (ft.kind === 'number' && showCombatNumbers) || (ft.kind === 'power' && showPowerText);
                ft.text = visible ? ft.labelText : ft.iconText;
            }
            for(const [id,checked] of [
                ['showCombatNumbersToggle',showCombatNumbers],
                ['showPowerTextToggle',showPowerText],
                ['showEventIconsToggle',showEventIcons],
                ['showStatusIconsToggle',showStatusIcons],
                ['showFighterNamesToggle',showFighterNames],
                ['showSimulatedFighterNamesToggle',showSimulatedFighterNames],
                ['showFighterHpBarsToggle',showFighterHpBars],
                ['showSimulatedFighterHpBarsToggle',showSimulatedFighterHpBars],
                ['showFighterEnergyBarsToggle',showFighterEnergyBars],
                ['showSimulatedFighterEnergyBarsToggle',showSimulatedFighterEnergyBars]
            ]){
                const toggle=document.getElementById(id);
                if(toggle)toggle.checked=checked;
            }
            // Grey out only the dependent bot checkbox; never change its saved value.
            for(const [id,enabledParent] of [
                ['showSimulatedFighterNamesToggle',showFighterNames],
                ['showSimulatedFighterHpBarsToggle',showFighterHpBars],
                ['showSimulatedFighterEnergyBarsToggle',showFighterEnergyBars]
            ]){
                const toggle=document.getElementById(id);
                if(toggle)toggle.disabled=!enabledParent;
            }
            if (remember) try { localStorage.setItem(ARENA_COMBAT_DISPLAY_KEY, JSON.stringify({
                numbers:showCombatNumbers,powerText:showPowerText,eventIcons:showEventIcons,statusIcons:showStatusIcons,names:showFighterNames,
                simulatedNames:showSimulatedFighterNames,hpBars:showFighterHpBars,
                simulatedHpBars:showSimulatedFighterHpBars,energyBars:showFighterEnergyBars,
                simulatedEnergyBars:showSimulatedFighterEnergyBars,
                tiktokNamesOnly:!showSimulatedFighterNames&&!showSimulatedFighterHpBars&&!showSimulatedFighterEnergyBars
            })); } catch (_) {}
        }
        function loadCombatDisplayOptions() {
            let saved;
            try { saved = JSON.parse(localStorage.getItem(ARENA_COMBAT_DISPLAY_KEY) || 'null'); } catch (_) {}
            const legacyShowBots=saved?.tiktokNamesOnly !== true;
            setCombatDisplayOption('numbers', typeof saved?.numbers === 'boolean' ? saved.numbers : true, false);
            setCombatDisplayOption('powerText', typeof saved?.powerText === 'boolean' ? saved.powerText : true, false);
            setCombatDisplayOption('eventIcons', saved?.eventIcons === true, false);
            setCombatDisplayOption('statusIcons', saved?.statusIcons === true, false);
            setCombatDisplayOption('names', saved?.names !== false, false);
            setCombatDisplayOption('simulatedNames', saved?.simulatedNames ?? legacyShowBots, false);
            setCombatDisplayOption('hpBars', saved?.hpBars !== false, false);
            setCombatDisplayOption('simulatedHpBars', saved?.simulatedHpBars ?? legacyShowBots, false);
            setCombatDisplayOption('energyBars', saved?.energyBars !== false, false);
            setCombatDisplayOption('simulatedEnergyBars', saved?.simulatedEnergyBars ?? legacyShowBots, false);
        }
        let activeEffects = [];

        // Hard limits keep long-running streams from accumulating excessive transient objects.
        // MODULE BLOCK D: SHARED HELPERS + FIGHTER DATA (future js/fighters.js).
        // ==================== 2. SHARED HELPERS, WORLD SETTINGS & CHARACTER DATA ====================
        const MAX_PARTICLES = 1800;
        const MAX_FLOATING_TEXTS = 120;
        const MAX_ACTIVE_EFFECTS = 240;

        // All audience-provided values must be escaped before entering HTML templates.
        function escapeHTML(value) {
            return String(value ?? '').replace(/[&<>"']/g, char => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            })[char]);
        }

        function addActiveEffect(effect) {
            if (activeEffects.length >= MAX_ACTIVE_EFFECTS) {
                activeEffects.splice(0, activeEffects.length - MAX_ACTIVE_EFFECTS + 1);
            }
            activeEffects.push(effect);
        }

        // Smash Floating Platforms (normalized 0..1 coordinates of WORLD_W / WORLD_H)
        const smashPlatforms = [
            { xPct: 0.16, yPct: 0.63, wPct: 0.24 },
            { xPct: 0.60, yPct: 0.63, wPct: 0.24 },
            { xPct: 0.35, yPct: 0.44, wPct: 0.32 }
        ];

        // Fighter classes: short, single-word names. Class commands select in the lobby.
        const ARCHETYPES = [
            { key: 'kame', title: 'Guerrero', color: '#00f3ff', secondary: '#0284c7', headband: '#f43f5e' },
            { key: 'ninja', title: 'Shinobi', color: '#a855f7', secondary: '#6b21a8', headband: '#00f3ff' },
            { key: 'titan', title: 'Titan', color: '#f43f5e', secondary: '#9f1239', headband: '#facc15' },
            { key: 'trueno', title: 'Rayo', color: '#facc15', secondary: '#ca8a04', headband: '#ef4444' },
            { key: 'esmeralda', title: 'Espíritu', color: '#10b981', secondary: '#047857', headband: '#ffffff' }
        ];

        // Each class has one selection command and one short special-attack command.
        const CLASS_COMMANDS = Object.freeze({
            kame: { title: 'Guerrero', command: '!guerrero', icon: '☄️', powers: ['!kame'] },
            ninja: { title: 'Shinobi', command: '!shinobi', icon: '🥷', powers: ['!rasen'] },
            titan: { title: 'Titan', command: '!titan', icon: '🗿', powers: ['!coloso'] },
            trueno: { title: 'Rayo', command: '!rayo', icon: '⚡', powers: ['!trueno'] },
            esmeralda: { title: 'Espíritu', command: '!espiritu', icon: '🌿', powers: ['!enred'] }
        });
        const CLASS_SELECTION_COMMANDS = Object.freeze({
            '!guerrero': 'kame',
            '!shinobi': 'ninja',
            '!titan': 'titan',
            '!rayo': 'trueno',
            '!espiritu': 'esmeralda'
        });
        const SKILL_REQUIRED_CLASS = Object.freeze({
            '!kame': 'kame',
            '!rasen': 'ninja',
            '!coloso': 'titan',
            '!trueno': 'trueno',
            '!enred': 'esmeralda'
        });


        // Command aliases are compiled once and kept language-neutral. This is also
        // used by manual chat and the future platform adapters to resolve skill targets.
        const CHAT_COMMAND_ALIASES = Object.freeze({
                '!jugar': ['!jugar','!join','!play','!jouer','!spielen','!加入','!参加','!entrar','!gioca','!jogar'],
                '!guerrero': ['!guerrero','!guerreiro','!guerriero'],
                '!shinobi': ['!shinobi','!ninja','!ninjae','!忍者','!忍'],
                '!titan': ['!titan','!titán','!巨人','!巨人化'],
                '!rayo': ['!rayo','!rayodorado','!goldenthunder','!foudredorée','!goldenerblitz','!黄金雷电','!黄金雷電','!raiodourado','!fulminedorato'],
                '!espiritu': ['!espiritu','!espíritu','!esmeralda','!verde','!espirituverde','!green','!grün','!grünergeist','!espritvert','!緑','!翠绿','!翠綠','!绿灵'],
                '!kame': ['!onda','!ondaenergetica','!wave','!energywave','!onde','!vaguedenergie','!welle','!energiestrahl','!能量波','!光波'],
                '!rasen': ['!esfera','!esferagiratoria','!sphere','!spinsphere','!sphère','!kugel','!sfera','!旋转球','!旋球'],
                '!coloso': ['!coloso','!golpecolosal','!golpecolossal','!colossalblow','!coupcolossal','!kolossalschlag','!巨人重击','!巨人重擊','!巨人の一撃','!colpocolossale'],
                '!trueno': ['!trueno','!thunder','!tonnerre','!donner','!gewitter','!雷','!かみなり','!trovão','!tuono'],
                '!enred': ['!enred','!enredadera','!vine','!thornvine','!liane','!rankenpeitsche','!蔓藤','!藤蔓','!つる','!liana']
        });

        // Language-neutral engine keys; each UI language has a real, accepted chat command.
        // Existing aliases remain accepted for backward compatibility with streams.
        const LOCALIZED_CHAT_COMMANDS = Object.freeze({
            es: { '!jugar':'!jugar', '!guerrero':'!guerrero', '!shinobi':'!shinobi', '!titan':'!titan', '!rayo':'!rayo', '!espiritu':'!espiritu', '!kame':'!onda', '!rasen':'!esfera', '!coloso':'!coloso', '!trueno':'!trueno', '!enred':'!enred' },
            en: { '!jugar':'!join', '!guerrero':'!warrior', '!shinobi':'!ninja', '!titan':'!titan', '!rayo':'!lightning', '!espiritu':'!spirit', '!kame':'!wave', '!rasen':'!sphere', '!coloso':'!colossus', '!trueno':'!thunder', '!enred':'!vine' },
            fr: { '!jugar':'!jouer', '!guerrero':'!guerrier', '!shinobi':'!shinobi', '!titan':'!titan', '!rayo':'!foudre', '!espiritu':'!esprit', '!kame':'!onde', '!rasen':'!sphère', '!coloso':'!colosse', '!trueno':'!tonnerre', '!enred':'!liane' },
            de: { '!jugar':'!spielen', '!guerrero':'!krieger', '!shinobi':'!shinobi', '!titan':'!titan', '!rayo':'!blitz', '!espiritu':'!geist', '!kame':'!welle', '!rasen':'!kugel', '!coloso':'!koloss', '!trueno':'!donner', '!enred':'!ranke' },
            zh: { '!jugar':'!加入', '!guerrero':'!战士', '!shinobi':'!忍者', '!titan':'!巨人', '!rayo':'!闪电', '!espiritu':'!精灵', '!kame':'!能量波', '!rasen':'!旋转球', '!coloso':'!重击', '!trueno':'!雷电', '!enred':'!藤蔓' },
            ja: { '!jugar':'!参加', '!guerrero':'!戦士', '!shinobi':'!忍者', '!titan':'!巨人', '!rayo':'!稲妻', '!espiritu':'!精霊', '!kame':'!光波', '!rasen':'!旋球', '!coloso':'!巨撃', '!trueno':'!雷', '!enred':'!つる' },
            pt: { '!jugar':'!jogar', '!guerrero':'!guerreiro', '!shinobi':'!shinobi', '!titan':'!tita', '!rayo':'!raio', '!espiritu':'!espirito', '!kame':'!onda', '!rasen':'!esfera', '!coloso':'!colosso', '!trueno':'!trovao', '!enred':'!cipó' },
            it: { '!jugar':'!gioca', '!guerrero':'!guerriero', '!shinobi':'!shinobi', '!titan':'!titano', '!rayo':'!fulmine', '!espiritu':'!spirito', '!kame':'!onda', '!rasen':'!sfera', '!coloso':'!colosso', '!trueno':'!tuono', '!enred':'!liana' }
        });
        const ALL_CHAT_COMMAND_ALIASES = Object.freeze(Object.fromEntries(
            Object.keys(CHAT_COMMAND_ALIASES).map(canonical => [canonical, new Set([
                ...CHAT_COMMAND_ALIASES[canonical],
                ...Object.values(LOCALIZED_CHAT_COMMANDS).map(locale => locale[canonical])
            ].filter(Boolean).map(alias => alias.toLowerCase().normalize('NFKC')))])
        ));
        function localizedChatCommand(canonical, language = currentLanguage) {
            return (LOCALIZED_CHAT_COMMANDS[language] || LOCALIZED_CHAT_COMMANDS.es)[canonical] || canonical;
        }
        function localizeVisibleCommands(source, language = currentLanguage) {
            // v0.73: Spanish chat also shows the real command (!onda, !esfera), never the engine key.
            return String(source).replace(/![\p{L}\p{N}_-]+/gu, match => {
                const canonical = canonicalizeChatCommandText(match);
                return localizedChatCommand(canonical, language);
            });
        }
        const LOCALIZED_CLASS_NAMES = Object.freeze({
            es: ['Guerrero','Shinobi','Titán','Rayo','Espíritu'],
            en: ['Warrior','Shinobi','Titan','Lightning','Spirit'],
            fr: ['Guerrier','Shinobi','Titan','Foudre','Esprit'],
            de: ['Krieger','Shinobi','Titan','Blitz','Geist'],
            zh: ['战士','忍者','巨人','闪电','精灵'],
            ja: ['戦士','忍者','巨人','稲妻','精霊'],
            pt: ['Guerreiro','Shinobi','Titã','Raio','Espírito'],
            it: ['Guerriero','Shinobi','Titano','Fulmine','Spirito']
        });
        const CLASS_KEY_ORDER = ['kame','ninja','titan','trueno','esmeralda'];
        function localizedClassName(key, language = currentLanguage) {
            const index = CLASS_KEY_ORDER.indexOf(key);
            return index < 0 ? '' : (LOCALIZED_CLASS_NAMES[language] || LOCALIZED_CLASS_NAMES.es)[index];
        }

        const SKILL_COMMANDS = Object.freeze(Object.keys(SKILL_REQUIRED_CLASS));

        // v0.52 · one-letter chat commands with no "!": on a phone the "!" needs the symbols keyboard.
        // Only a message that is exactly the letter counts; every "!" command keeps working.
        const QUICK_CHAT_LETTERS = Object.freeze({ g:'!guerrero', s:'!shinobi', t:'!titan', z:'!rayo', e:'!espiritu' });
        const ARENA_POWER_REQUEST = '!poder';
        // "p", "pp", "ppp"…: repeating the letter lets a viewer fire again without sending the very same comment.
        const QUICK_POWER_PATTERN = /^p{1,8}$/;
        const ARENA_POWER_WORDS = new Set(['!poder','!power','!pouvoir','!kraft','!potere','!p']);
        function isArenaPowerRequest(lower) {
            return lower === ARENA_POWER_REQUEST || !!findSkillCommandInCanonicalText(lower);
        }

        function canonicalizeChatCommandText(value) {
            let lower = String(value ?? '').toLowerCase().normalize('NFKC').trim();
            if (QUICK_POWER_PATTERN.test(lower) || ARENA_POWER_WORDS.has(lower)) return ARENA_POWER_REQUEST;
            if (Object.hasOwn(QUICK_CHAT_LETTERS, lower)) return QUICK_CHAT_LETTERS[lower];
            for (const [canonical, aliases] of Object.entries(ALL_CHAT_COMMAND_ALIASES)) {
                if (aliases.has(lower)) return canonical;
            }
            return lower;
        }

        function findSkillCommandInCanonicalText(lower) {
            return SKILL_COMMANDS.find(command => lower === command || lower.startsWith(command + ' ')) || null;
        }

        function getMatchedSkillCommand(value) {
            return findSkillCommandInCanonicalText(canonicalizeChatCommandText(value));
        }

        function arenaPowerName(command, language = currentLanguage) {
            const canonical = getMatchedSkillCommand(command) || command;
            if (canonical === '!enred' && language === 'es') return 'Enredadera';
            const name = localizedChatCommand(canonical, language).replace(/^!/, '');
            return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
        }

        const PLATFORMS = {
            tiktok: { name: 'TikTok', icon: '🎵', color: '#00f3ff', badgeBg: '#000000' },
            twitch: { name: 'Twitch', icon: '🟣', color: '#c084fc', badgeBg: '#3b0764' },
            youtube: { name: 'YouTube', icon: '🔴', color: '#f87171', badgeBg: '#7f1d1d' },
            kick: { name: 'Kick', icon: '🟢', color: '#4ade80', badgeBg: '#064e3b' },
            facebook: { name: 'Facebook', icon: '🔵', color: '#93c5fd', badgeBg: '#1e3a8a' }
        };

        // MODULE BLOCK: CURATED SIMULATOR ROSTER (128 unique names, each with its own fighter).
        // v1.13 · Pablo: every virtual spectator wears the fighter that looks most like its name. Each row is
        // name|character (0-3 of its class)|outfit (0 classic, 1-4)|what it says of itself (Spanish; see ARENA_BOT_VOICE).
        // Real TikTok viewers keep their own class, rank look and gift outfit.
        const BOT_CAST_BY_CLASS = Object.freeze({
            kame: Object.freeze([
                "GokuLatam99|0|2|¡Entrené toda la semana para esto!",
                "ElProaso_YT|2|2|Clip o no pasó, mi gente.",
                "LuffyGear5|0|1|¡Voy a ser el rey de esta arena!",
                "PunoDeAcero|2|0|Mis puños no se oxidan.",
                "LuchadorSolar|3|4|Mientras haya sol, tengo energía.",
                "ReyDelCombo|2|4|Uno, dos, tres… ¡y van ocho!",
                "GuerreroAndino|0|3|A esta altura me falta aire a mí, ¡a ustedes más!",
                "CapitanOnda|1|3|¡Onda lista, capitán a bordo!",
                "CampeonDelRing|0|4|El cinturón se queda conmigo.",
                "FuriaLatina|1|1|¡Con ritmo y con furia!",
                "MaestroDelPuno|2|3|Primero un té, después la lección.",
                "SuperGuerreroX|0|0|¡Todavía no vieron mi máximo poder!",
                "TigreDeAcero|3|2|Garras afiladas. ¿Quién empieza?",
                "HeroeDeBarrio|0|1|Esta va por mi barrio.",
                "GuerreroNebular|1|0|Vengo de otra galaxia a ganar.",
                "AsDelDojo|2|1|En mi dojo esto era el calentamiento.",
                "LoboSilencioso|3|3|… (el lobo no avisa)",
                "HadaDelViento|1|2|El viento me dijo quién gana hoy.",
            ]),
            ninja: Object.freeze([
                "DarkNinja_TT|0|0|Si me ves, ya es tarde.",
                "SakuraChan_TV|1|2|¡Pétalos y patadas para todos!",
                "ShadowKick|0|3|Patada primero, pregunto después.",
                "SamuraiCyber|2|1|Honor.exe cargado al 100 %.",
                "ZoroPerdido|0|2|¿Por dónde quedaba la arena?",
                "ShurikenRojo|0|1|Rojo es el último color que verán.",
                "KunoichiLuna|0|4|La luna está de mi lado.",
                "NinjaDeMedianoche|1|3|A medianoche nadie me gana.",
                "SombraFugaz|3|0|Estuve aquí… ya no.",
                "VientoEspiral|3|3|Giro, giro y golpe.",
                "KatanaOscura|2|0|Mi katana habla poco y claro.",
                "ShinobiAndino|2|3|Bajé de la montaña sin hacer ruido.",
                "PasoFantasma|3|1|Buuu. Perdón, la costumbre.",
                "KunaiDePlata|1|4|Plata pura, puntería perfecta.",
                "RoninNocturno|2|2|Sin maestro, sin miedo.",
                "NieblaNinja|1|0|¿Ves la niebla? Yo a ti sí.",
                "SelloSecreto|3|4|El sello se rompe hoy.",
                "TormentaKunai|0|3|Se vienen cien kunais.",
                "HojaInvisible|0|2|Una hoja más en el bosque…",
                "DagaVeloz|1|1|Dos dagas, cero segundos.",
                "MascaraNegra|1|3|Nadie sabe quién soy. Ni yo.",
                "NinjaSinRastro|3|2|Borren este mensaje.",
                "SilencioEspiral|2|0|Shhh.",
                "FiloSombra|2|4|El filo ya eligió a su rival.",
                "NekoMistico|1|0|Miau… digo, ¡en guardia!",
                "GuardianaLunar|0|4|Cuido la noche y esta arena.",
            ]),
            titan: Object.freeze([
                "TitanColosal|0|0|Avisen al piso que voy a caminar.",
                "TacosDeCanasta|2|3|¡Hay tacos y golpes, bien calientitos!",
                "ColosoGranito|3|0|Soy piedra. Pega tú primero.",
                "MurallaAndina|1|2|Por aquí no pasa nadie.",
                "MontanaViva|1|0|Las montañas no retroceden.",
                "RocaImparable|3|0|Cuando ruedo, no freno.",
                "GolemDeHierro|0|2|Hierro. Fuerte. Yo. Ganar.",
                "TitanDePiedra|3|4|Dos mil años esperando esta pelea.",
                "PunoColosal|0|1|Un puño basta.",
                "GiganteDelNorte|2|1|En el norte esto es un abrazo.",
                "EscudoRocoso|1|3|Mi escudo aguanta, ¿y tu puño?",
                "PesoPesadoX|2|0|No es panza, es blindaje.",
                "OgroDeArena|0|3|¡OGRO TENER HAMBRE DE VICTORIA!",
                "FortalezaViva|0|4|La fortaleza abre sus puertas… de golpe.",
                "MartilloTitan|1|1|Todo rival me parece un clavo.",
                "ReyDeLaRoca|3|4|Arrodíllense, guijarros.",
                "GranTerremoto|3|2|¿Sintieron el temblor? Era yo saludando.",
                "MonolitoAzul|3|3|Brillo, pero pego.",
                "HierroInfinito|0|2|Me doblan, no me rompen.",
                "GuardianColosal|3|4|Nadie cruza mientras yo esté de pie.",
                "BestiaDeGranito|3|2|¡GRRROCA!",
                "RocaEterna|3|1|Ya tengo musgo de tanto ganar.",
                "TortugaGigante|3|1|Lento, pero llego. Y pego.",
                "TitanDeLosAndes|1|2|La cordillera entera me aplaude.",
                "BloqueIndestructible|3|0|Bloque nivel máximo.",
                "NekoValkyrie|1|3|¡Al Valhalla con siete vidas!",
                "ForjaDelValor|1|1|El valor se forja a golpes.",
                "ElUltimoGuardian|0|4|Mientras quede yo, queda esperanza.",
                "JadeEterno|1|4|El jade no se raya.",
            ]),
            trueno: Object.freeze([
                "PikaFlash|3|4|¡Chispa lista, a toda velocidad!",
                "RayoDoradito|0|0|Doradito y crocante, así los dejo.",
                "Vegeta777_Fan|1|4|¡Mi orgullo no me deja perder!",
                "VoltioAzul|1|4|Azul significa más caliente.",
                "RelampagoX|0|4|Parpadea y te lo pierdes.",
                "ChispaVeloz|3|0|¡Zum! ¿Me vieron pasar?",
                "TormentaVolt|0|4|Pronóstico: tormenta con golpes.",
                "TruenoDelSur|1|0|Primero el rayo, después el trueno.",
                "PikaCentella|3|0|Mejillas cargadas, cuidado.",
                "ElectroLoco|0|2|¡Toqué el enchufe y me gustó!",
                "VoltajeMaximo|1|3|No toquen, alto voltaje.",
                "RayoNeon|0|2|Con luces, siempre con luces.",
                "ZeusDeBarrio|1|1|El Olimpo queda a la vuelta, vecino.",
                "FulgorElectrico|0|0|Ilumino la arena y de paso gano.",
                "ImpactoVolt|1|0|Impacto directo en 3, 2, 1…",
                "ChispaAndina|0|3|Despegue autorizado desde los Andes.",
                "LuzRelampago|2|2|La luz siempre llega primero.",
                "RayoOscuro|3|3|También hay rayos de noche.",
                "FuerzaElectrica|1|2|Cargando al cien por ciento.",
                "SparkLatino|0|1|Yo arreglo cables y arruino rivales.",
                "ArcoElectrico|2|0|Un arco azul y a dormir.",
                "MegaVoltio|1|3|Mega es poco.",
                "CentellaNocturna|2|1|Las auroras también golpean.",
                "CorrienteViva|2|3|La corriente se los lleva.",
                "NubeDeTrueno|2|2|Traigan paraguas.",
                "RayoDePlata|2|4|Plata fría, golpe caliente.",
                "NeonTempestad|0|2|Tempestad en modo fiesta.",
                "DragonFeroz|3|1|¡RAAAWR! Pequeño, pero dragón.",
                "RugeDragon|3|2|¿Escucharon ese rugido? Fui yo.",
                "CobraNocturna|3|3|Sssigan distraídos…",
                "TormentaDelSur|0|4|Desde el sur sopla fuerte hoy.",
                "BrazoDeFuego|1|3|¡Este brazo quema!",
                "GojoSatoru_MX|2|0|Tranquilos, yo soy el más fuerte.",
            ]),
            esmeralda: Object.freeze([
                "KiraStream|2|2|¡Chat, hoy sí ganamos!",
                "EspirituBosque|3|0|El bosque los está mirando.",
                "FlorEsmeralda|3|3|Florezco a golpes.",
                "AuraCelestial|1|1|Mi aura está en su mejor día.",
                "AlmaVerde|0|0|Alma verde, espada lista.",
                "BosqueSagrado|0|4|Respeten el bosque y a su rey.",
                "HechizoDeLuna|2|3|Abracadabra… ¡y golpe!",
                "OrquideaMagica|3|3|Bonita, sí. Inofensiva, no.",
                "EcoDelBosque|0|1|Golpe… golpe… golpe…",
                "BrujaEsmeralda|2|1|Mi caldero ya tiene sus nombres.",
                "RaizAncestral|3|4|Tengo raíces más viejas que tu clase.",
                "LuzDeJade|0|4|La luz verde es para avanzar.",
                "SaviaVital|3|0|Me regaron bien esta mañana.",
                "GuardianDelRoble|0|3|El roble no se tala hoy.",
                "ManaDeCristal|3|1|Maná lleno, paciencia vacía.",
                "SusurroVerde|0|1|Susurro: van a perder.",
                "DriadaNocturna|3|2|De noche las hojas cortan.",
                "EspirituAurora|3|1|Amanece mi victoria.",
                "EnredaderaZen|0|3|Respira… enreda… gana.",
                "ArenaChampion|1|0|El campeón ya llegó, pueden empezar.",
                "RivalLegendario|1|3|Todo héroe necesita un rival. Presente.",
                "EspadaBrava|1|2|¡En guardia! Mi espada no espera.",
            ]),
        });
        // Interleave classes so even a small test preset gets varied abilities.
        const BOT_ROSTER = Object.freeze(Array.from({length: Math.max(...Object.values(BOT_CAST_BY_CLASS).map(rows => rows.length))}, (_, rank) =>
            Object.entries(BOT_CAST_BY_CLASS).flatMap(([classKey, rows]) => {
                if (!rows[rank]) return [];
                const [name, skin, look, line] = rows[rank].split('|');
                return [Object.freeze({name: '@' + name, classKey, skin: Number(skin), look: Number(look), line})];
            })
        ).flat());
        const BOT_NAMES = Object.freeze(BOT_ROSTER.map(entry => entry.name));
        const BOT_PROFILE_BY_HANDLE = new Map(BOT_ROSTER.map(entry => [entry.name.toLocaleLowerCase(), entry]));
        if (BOT_ROSTER.length !== 128 || new Set(BOT_NAMES.map(name => name.toLocaleLowerCase())).size !== 128) {
            throw new Error('Arena Live: la plantilla de prueba debe contener 128 nombres únicos.');
        }

        function isBuiltInSpectatorBot(username) {
            const normalized = String(username ?? '').trim().toLocaleLowerCase();
            return FALLBACK_ARENA_BOTS.has(normalized) || BOT_PROFILE_BY_HANDLE.has(normalized);
        }

        // MODULE BLOCK E: INPUT + MANUAL CONTROLS (future js/input.js).
        // ==================== 3. INPUT: KEYBOARD + TOUCH ====================
        // Keyboard and touch feed the same canonical key state and combat methods.
        const keys = { w: false, a: false, s: false, d: false, space: false, jumpPressed: false };
        const arenaMobileContacts=window.ArenaMobileContacts||(window.ArenaMobileContacts=new Set());
        function arenaMobileClaimContact(e){if(e.pointerType!=='touch'&&e.pointerType!=='pen')return true;if(arenaMobileContacts.has(e.pointerId))return true;if(arenaMobileContacts.size>=5)return false;arenaMobileContacts.add(e.pointerId);return true;}
        function arenaMobileReleaseContact(e){if(e?.pointerId!=null)arenaMobileContacts.delete(e.pointerId);}
        // Basic hits aim in 8 directions: forward (left/right by facing), up, down and the
        // 4 diagonals (up/down + forward). Specials keep 3 aims: diagonals count as vertical.
        const ARENA_MELEE_AIMS=['forward','up','down','upForward','downForward'];
        function arenaAttackAim(a){return ARENA_MELEE_AIMS.includes(a)?a:'forward';}
        function arenaSpecialAim(a){return a==='up'||a==='upForward'?'up':a==='down'||a==='downForward'?'down':'forward';}
        // Screen-space drag or stick vector -> aim; 45° sectors centred on each direction.
        function arenaAimFromVector(dx,dy){
            const ax=Math.abs(dx),ay=Math.abs(dy);
            if(ay<=ax*.4142)return 'forward';           // within 22.5° of horizontal
            if(ax<=ay*.4142)return dy<0?'up':'down';     // within 22.5° of vertical
            return dy<0?'upForward':'downForward';
        }
        function arenaKeyboardAttackAim(){
            const vertical=keys.w?'up':keys.s?'down':null,side=keys.a!==keys.d;
            return vertical?(side?vertical+'Forward':vertical):'forward';
        }
        // One deterministic special for each class, triggered by R or a sustained touch.
        // Both inputs call this same action; class selection remains in the lobby.
        function triggerProtagonistSpecialAttack(aim='forward') {
            if (!arenaClassPowersAllowed() || isGamePaused || isSettingsOpen || gameState !== 'COMBAT' || !streamerManualControl) return false;
            const protagonist = arenaProta();
            if (!protagonist || protagonist.castingSkill) return false;
            const classConfig = CLASS_COMMANDS[protagonist.archetypeKey];
            const command = classConfig?.powers?.[0];
            if (!command) return false;
            spawnFloatingText(protagonist.x, protagonist.y - 48, `${classConfig.icon} ${protagonistShortLabel()}: ${localizedChatCommand(command, currentLanguage)}`, '#ffbe0b', 14);
            queueFighterSkillWindup(protagonist, command, 'operator', aim);
            return true;
        }

        window.addEventListener('keydown', (e) => {
            const activeTag = document.activeElement?.tagName;
            const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag) || document.activeElement?.isContentEditable;
            // Esc exits native fullscreen; it must not open the pause menu on the same key press.
            if (e.key === 'Escape' && document.fullscreenElement) return;
            if (!e.repeat && (e.key === 'Escape' || (e.key.toLowerCase() === 'p' && !isTyping))) {
                // v0.62: in Jugar ahora, Esc and P open the game's own pause menu, not the streamer settings.
                if (arenaPlayGameActive() && typeof arenaGamePauseKey === 'function') { if (!e.defaultPrevented) arenaGamePauseKey(); e.preventDefault(); return; }
                e.preventDefault();
                toggleSettingsModal();
                return;
            }
            if (isTyping || isGamePaused || isSettingsOpen) return;
            const k = e.key.toLowerCase();
            if (arenaKeySchemeDirectional()) { arenaDirKeyDown(e, k); return; }
            if (k === 'w' || k === 'arrowup') {
                // v0.82 · W and ↑ only aim up (and move in isometric); I and Space jump.
                keys.w = true;
            }
            if (k === 'a' || k === 'arrowleft') keys.a = true;
            if (k === 's' || k === 'arrowdown') keys.s = true;
            if (k === 'd' || k === 'arrowright') keys.d = true;
            if (e.code === 'Space' || k === 'i') {
                if (!keys.space) keys.jumpPressed = true;
                if (!keys.space) arenaJumpHoldPress();
                keys.space = true;
                if (e.code === 'Space') e.preventDefault();
            }
            if (!e.repeat && streamerManualControl && gameState === 'COMBAT') {
                const streamer = fighters.find(f => f.isStreamer && !f.eliminated);
                if (streamer) {
                    // v0.82 · Fight buttons on IJKL: I jumps (as does Space), K hits (hold K for a finisher that
                    // lands when you let go), J is Defensa and L is the special (was W/Space, E, Q and R).
                    if (k === 'k') {if (keys.a !== keys.d && (activeMode === 'iso' || streamer.onGround)) streamer.facing = keys.d ? 1 : -1; arenaProtaAttackPress(arenaKeyboardAttackAim());}
                    if (k === 'j') triggerProtagonistDefense(true);
                    if (k === 'l') triggerProtagonistSpecialAttack(arenaKeyboardAttackAim());
                }
            }
        });

        window.addEventListener('keyup', (e) => {
            const k = e.key.toLowerCase();
            if (arenaKeySchemeDirectional()) { arenaDirKeyUp(e, k); return; }
            if (k === 'w' || k === 'arrowup') keys.w = false;
            if (k === 'a' || k === 'arrowleft') keys.a = false;
            if (k === 's' || k === 'arrowdown') keys.s = false;
            if (k === 'd' || k === 'arrowright') keys.d = false;
            if (e.code === 'Space' || k === 'i') { keys.space = false; arenaJumpHoldRelease(); }
            if (k === 'k' && arenaProtaChargeHeld) arenaProtaAttackRelease(arenaKeyboardAttackAim());
            if (k === 'j' && arenaProtaGuardHeld) triggerProtagonistDefense(false);
        });

        // v0.83 · Two keyboard schemes on the PC. «Clásico» is v0.82 (I jump, K hit, J Defensa, L special,
        // W/S aim). «Direccional»: I, J, K and L are up, left, down and right, and what each does depends
        // on where the nearest rival is. Toward a rival: hit (press again to chain, hold for a finisher).
        // Away from the nearest rival: Defensa (in isometric, a dash away). I hits up, K hits down.
        // O is the special, aimed by the IJKL key held. W and Space jump. Two quick taps of A or D dash.
        const ARENA_KEY_SCHEME_KEY='arenaLiveKeySchemeV1';
        let arenaKeyScheme=(()=>{try{return localStorage.getItem(ARENA_KEY_SCHEME_KEY)==='dir'?'dir':'classic';}catch(_){return 'classic';}})();
        const ARENA_DIR=Object.freeze({zone:220,rowY:90,tapMs:260});
        const arenaDir={held:new Map(),taps:{}};
        function arenaKeySchemeDirectional(){return arenaKeyScheme==='dir';}
        function setArenaKeyScheme(value,remember=true){
            arenaDirReleaseAll();
            arenaKeyScheme=value==='dir'?'dir':'classic';
            if(remember)try{localStorage.setItem(ARENA_KEY_SCHEME_KEY,arenaKeyScheme);}catch(_){}
            document.querySelectorAll('[data-key-scheme]').forEach(b=>{const on=b.dataset.keyScheme===arenaKeyScheme;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
            const sel=document.getElementById('arenaKeyScheme');if(sel)sel.value=arenaKeyScheme;
            if(typeof refreshStreamerControlLabels==='function')refreshStreamerControlLabels();
            return arenaKeyScheme;
        }
        window.setArenaKeyScheme=setArenaKeyScheme;window.arenaKeySchemeValue=()=>arenaKeyScheme;
        // Nearest fighter this one may hit; in isometric distance counts both floor axes.
        function arenaDirNearestRival(f){
            let best=null,bestD=Infinity;
            for(const o of fighters){
                if(o===f||o.eliminated||o.fallDrop>0||!canFighterAttack(f,o))continue;
                const d=Math.hypot(o.x-f.x,(o.y-f.y)*(activeMode==='iso'?1:.6));
                if(d<bestD){bestD=d;best=o;}
            }
            return best&&bestD<=ARENA_DIR.zone?best:null;
        }
        // Is some rival close on the side (or, in isometric, the direction) of this key?
        function arenaDirRivalToward(f,vx,vy){
            for(const o of fighters){
                if(o===f||o.eliminated||o.fallDrop>0||!canFighterAttack(f,o))continue;
                const dx=o.x-f.x,dy=o.y-f.y;
                if(activeMode==='iso'){const d=Math.hypot(dx,dy);if(d>0&&d<=ARENA_DIR.zone&&(dx*vx+dy*vy)/d>.35)return o;}
                else if(vx&&Math.sign(dx)===vx&&Math.abs(dx)<=ARENA_DIR.zone&&Math.abs(dy)<ARENA_DIR.rowY)return o;
            }
            return null;
        }
        const ARENA_DIR_KEYS=Object.freeze({i:[0,-1],j:[-1,0],k:[0,1],l:[1,0]});
        function arenaDirAim(vx,vy){if(vy)return vy<0?'up':'down';if(activeMode!=='iso'){if(keys.w&&!keys.s)return 'up';if(keys.s&&!keys.w)return 'down';}return 'forward';}
        function arenaDirPress(k){
            const f=arenaProta(),[vx,vy]=ARENA_DIR_KEYS[k];
            if(!f||isGamePaused||isSettingsOpen||gameState!=='COMBAT'||!streamerManualControl)return;
            const iso=activeMode==='iso';
            const side=iso||vx!==0;
            // v0.91 · In the air a side key hits forward or kicks back without turning.
            if(!iso&&vx&&!f.onGround&&!f.ledgeHang){arenaDir.held.set(k,'hit');arenaProtaAttackPress(vx===f.facing?'forward':'back');return;}
            if(side){
                const toward=arenaDirRivalToward(f,vx,vy),near=arenaDirNearestRival(f);
                const away=!toward&&near&&(iso?((near.x-f.x)*vx+(near.y-f.y)*vy)<0:Math.sign(near.x-f.x)===-vx);
                if(away){
                    if(iso){arenaDefensePress(f,vx,vy);arenaDir.held.set(k,'dash');return;}
                    f.facing=Math.sign(near.x-f.x)||f.facing;
                    arenaDir.held.set(k,'guard');triggerProtagonistDefense(true);return;
                }
                if(vx)f.facing=vx;
            }else{
                // I and K turn toward the nearest rival so an up or down hit lands on them.
                const near=arenaDirNearestRival(f);if(near&&Math.abs(near.x-f.x)>f.radius*.5&&(iso||f.onGround))f.facing=Math.sign(near.x-f.x);
            }
            arenaDir.held.set(k,'hit');arenaProtaAttackPress(arenaDirAim(vx,vy));
        }
        function arenaDirRelease(k){
            const what=arenaDir.held.get(k);arenaDir.held.delete(k);
            if(what==='hit'&&arenaProtaChargeHeld){const [vx,vy]=ARENA_DIR_KEYS[k];arenaProtaAttackRelease(arenaDirAim(vx,vy));}
            else if(what==='guard'&&arenaProtaGuardHeld&&![...arenaDir.held.values()].includes('guard'))triggerProtagonistDefense(false);
        }
        function arenaDirReleaseAll(){for(const k of [...arenaDir.held.keys()])arenaDirRelease(k);}
        // The special aims with the IJKL key held: I up, K down, else forward toward the nearest rival.
        function arenaDirSpecial(){
            const f=arenaProta();if(!f)return;
            const near=arenaDirNearestRival(f);if(near&&Math.abs(near.x-f.x)>f.radius*.5)f.facing=Math.sign(near.x-f.x);
            if(arenaDir.held.has('j')!==arenaDir.held.has('l'))f.facing=arenaDir.held.has('l')?1:-1;
            triggerProtagonistSpecialAttack(arenaDir.held.has('i')?'up':arenaDir.held.has('k')?'down':arenaDirAim(0,0));
        }
        // Two quick taps of A or D (W or S too in isometric) dash that way: the quick dodge in
        // Smash and Duelo, the embestida in isometric.
        function arenaDirTap(k){
            const now=performance.now(),last=arenaDir.taps[k]||0;arenaDir.taps[k]=now;
            if(now-last>ARENA_DIR.tapMs)return;arenaDir.taps[k]=0;
            const f=arenaProta();if(!f||isGamePaused||isSettingsOpen||gameState!=='COMBAT'||!streamerManualControl)return;
            const v={a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]}[k];
            if(activeMode==='iso')arenaStartDash(f,v[0],v[1]);
            else if(v[0])arenaStartDodge(f,v[0],0);
        }
        function arenaDirKeyDown(e,k){
            const move={w:'w',arrowup:'w',a:'a',arrowleft:'a',s:'s',arrowdown:'s',d:'d',arrowright:'d'}[k];
            if(move){
                if(!e.repeat&&!keys[move])arenaDirTap(move);
                keys[move]=true;
                // Outside isometric W and S only aim (up or down), as in Clásico; Space jumps.
                return;
            }
            if(e.code==='Space'){if(!keys.space)keys.jumpPressed=true;if(!keys.space)arenaJumpHoldPress();keys.space=true;e.preventDefault();return;}
            if(e.repeat)return;
            if(ARENA_DIR_KEYS[k]&&!arenaDir.held.has(k))arenaDirPress(k);
            else if(k==='o'&&streamerManualControl&&gameState==='COMBAT')arenaDirSpecial();
        }
        function arenaDirKeyUp(e,k){
            const move={w:'w',arrowup:'w',a:'a',arrowleft:'a',s:'s',arrowdown:'s',d:'d',arrowright:'d'}[k];
            if(move){keys[move]=false;return;}
            if(e.code==='Space'){keys.space=false;arenaJumpHoldRelease();return;}
            if(arenaDir.held.has(k))arenaDirRelease(k);
        }
        window.addEventListener('blur',()=>{if(arenaKeySchemeDirectional())arenaDirReleaseAll();});

        function setAutoAudienceRate(value) {
            const parsed = Number(value);
            autoAudienceRate = [0.5, 1, 2, 4].includes(parsed) ? parsed : 1;
            ['autoAudienceRateLive', 'autoAudienceRateSettings'].forEach(id => {
                const control = document.getElementById(id);
                if (control) control.value = String(autoAudienceRate);
            });
            lastAutoAudienceAt = 0;
        }

        function setSocialBoostMultiplier(value) {
            const parsed = Number(value);
            socialBoostMultiplier = Math.max(0.5, Math.min(3, Number.isFinite(parsed) ? parsed : 1));
            ['socialBoostLive', 'socialBoostSettings'].forEach(id => {
                const control = document.getElementById(id);
                if (control) control.value = String(socialBoostMultiplier);
            });
        }

        function setChatRetention(value) {
            const parsed = Number(value);
            chatRetention = [20, 40, 80, 120].includes(parsed) ? parsed : 40;
            const control = document.getElementById('chatRetentionSettings');
            if (control) control.value = String(chatRetention);
            const feed = document.getElementById('chatFeed');
            if (feed) while (feed.children.length > chatRetention) feed.removeChild(feed.firstChild);
        }

        function clearChatFeed() {
            const feed = document.getElementById('chatFeed');
            if (feed) feed.replaceChildren();
        }

        function updateRuleSpecificSettings() {
            const isTimed = rejoinRuleMode === 'timed';
            const isLives = rejoinRuleMode === '3_lives';
            const grid = document.getElementById('ruleSpecificSettingsGrid');
            const durationSetting = document.getElementById('matchDurationSetting');
            const livesSetting = document.getElementById('playerLivesSetting');

            if (grid) grid.classList.toggle('hidden', !isTimed && !isLives);
            if (durationSetting) {
                durationSetting.classList.toggle('hidden', !isTimed);
                durationSetting.classList.toggle('sm:col-span-2', isTimed && !isLives);
            }
            if (livesSetting) {
                livesSetting.classList.toggle('hidden', !isLives);
                livesSetting.classList.toggle('sm:col-span-2', isLives && !isTimed);
            }

            // The clock test is available only in time-based matches.
            ['advancedFastForwardTimerButton'].forEach(id => {
                const button = document.getElementById(id);
                if (button) button.classList.toggle('hidden', !isTimed);
            });
            const advancedTimerGroup = document.getElementById('advancedTimerTestGroup');
            if (advancedTimerGroup) advancedTimerGroup.classList.toggle('hidden', !isTimed);
        }

        function updateCombatTimerDisplay() {
            if (gameState !== 'COMBAT') return;
            const timed = rejoinRuleMode === 'timed';
            const mins = String(Math.floor(matchTimeSeconds / 60)).padStart(2, '0');
            const secs = String(matchTimeSeconds % 60).padStart(2, '0');
            ['16', '9'].forEach(sfx => {
                const label = document.getElementById(`hudTimerLabel${sfx}`);
                const timer = document.getElementById(`hudTimer${sfx}`);
                if (label) label.textContent = timed ? uiCopy('timerRemaining') : uiCopy('timerUnlimited');
                if (timer) timer.textContent = timed ? `${mins}:${secs}` : '∞';
            });
        }

        function setMatchDuration(value) {
            // Duration is configurable only when the match uses the timed rule.
            if (rejoinRuleMode !== 'timed') {
                updateRuleSpecificSettings();
                return;
            }
            const duration = Math.max(30, Math.min(300, Number(value) || 90));
            matchDurationSeconds = duration;
            const durationSelect = document.getElementById('matchDurationSelect');
            if (durationSelect) durationSelect.value = String(duration);
            matchTimeSeconds = duration;
            if (gameState === 'COMBAT') updateCombatTimerDisplay();
            updateDurationRuleText();
        }

        function updateDurationRuleText() {
            const secs = matchDurationSeconds;
            const durationText = secs < 60 ? `${secs}s` : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
            const el = document.getElementById('stageRuleExplainBadge');
            if (el) el.title = `${arenaText('maxDuration')}: ${durationText}`;
        }

        function setPlayerLives(value) {
            // Lives are configurable only when the match uses the life-based rule.
            if (rejoinRuleMode !== '3_lives') {
                updateRuleSpecificSettings();
                return;
            }
            const parsed = Number(value);
            MAX_OPPORTUNITIES = Math.max(1, Math.min(9, Number.isFinite(parsed) ? Math.round(parsed) : 1));
            const livesSelect = document.getElementById('playerLivesSelect');
            if (livesSelect) livesSelect.value = String(MAX_OPPORTUNITIES);
            const settingsLabel = document.getElementById('settingsLivesLabel');
            const lobbyLabel = document.getElementById('lobbyLivesRuleLabel');
            if (settingsLabel) settingsLabel.textContent = String(MAX_OPPORTUNITIES);
            if (lobbyLabel) lobbyLabel.textContent = arenaLifeCount(MAX_OPPORTUNITIES);
            fighters.forEach(f => {
                f.maxJoins = MAX_OPPORTUNITIES;
                f.permanentlyOut = rejoinRuleMode === '3_lives' && f.eliminated && f.joinsUsed >= MAX_OPPORTUNITIES;
            });
            updateRuleLabels();

            if (gameState === 'COMBAT') {
                showDualBanner(`❤️ REGLA ACTUALIZADA: ${MAX_OPPORTUNITIES} ${MAX_OPPORTUNITIES === 1 ? 'VIDA' : 'VIDAS'}`,
                    'El ajuste se aplica ahora. Los participantes ya caídos que agotaron sus vidas no pueden reingresar.');
            }
        }

        function setGamePace(pace) {
            if(![0.5,0.75,1,1.25].includes(Number(pace)))return;
            gamePace=Number(pace);
            [0.5,0.75,1,1.25].forEach(p=>{
                const btn=document.getElementById(`paceBtn-${p}`);
                if(!btn)return;
                const active=p===gamePace;
                btn.setAttribute('aria-pressed',String(active));
                btn.className=active
                    ? 'pace-btn px-2.5 py-2 rounded-xl text-xs font-bold transition-all bg-amber-950/80 text-amber-200 border border-amber-400 text-center'
                    : 'pace-btn px-2.5 py-2 rounded-xl text-xs font-semibold bg-slate-950 border border-slate-800 text-slate-300 hover:text-white transition-all text-center';
            });
        }

        /*************************************************************************
         * 3. FIGHTER CLASS & ROSTER MANAGEMENT
         *************************************************************************/
        // MODULE BLOCK F: FIGHTER LIFECYCLE + RULES (future js/fighters.js).
        // ==================== 4. FIGHTER LIFECYCLE, COMBAT RULES & AUTO-SCALING ====================
        class Fighter {
            constructor(username, platformKey = 'tiktok', isStreamer = false, preferredClassKey = null) {
                this.id='f_'+(++arenaFighterSerial).toString(36);
                this.name = username;
                this.platformKey = platformKey;
                this.platform = PLATFORMS[platformKey] || PLATFORMS.tiktok;
                this.isStreamer = isStreamer;
                // Las cuentas de simulación son espectadores de prueba; las identidades reales siguen separadas.
                this.isNPC = isBuiltInSpectatorBot(username);
                this.joinedByTikTok = false; // Explicit TikTok tap or !jugar, not a preset or ordinary message.

                const preferredArch = preferredClassKey
                    ? (ARCHETYPES.find(a => a.key === preferredClassKey) || ARCHETYPES[0])
                    : ARCHETYPES[Math.floor(arenaRandom() * ARCHETYPES.length)];
                this.preferredArchetypeKey=preferredArch.key;
                const arch=ARCHETYPES.find(a=>a.key===resolveArenaClass(preferredArch.key))||preferredArch;

                this.archetypeKey = arch.key;
                this.classTitle = arch.title;
                this.color = isStreamer ? '#ffbe0b' : arch.color;
                this.secondary = arch.secondary;
                this.headband = isStreamer ? '#00f3ff' : arch.headband;

                // Position & Velocity in Canonical World Space (960x540)
                this.x = WORLD_W * (0.2 + arenaRandom() * 0.6);
                this.y = WORLD_H * 0.6;
                this.z = 0;
                this.vx = 0;
                this.vy = 0;
                this.vz = 0;
                this.facing = arenaRandom() > 0.5 ? 1 : -1;
                this.radius = 17.5;

                // Combat Stats (Balanced for slower, readable fights)
                this.maxHp = arenaCombatRules.maxHp;
                this.hp = this.maxHp;
                this.energy = 50;
                this.baseDamage = ARENA_BASE_MELEE_DAMAGE; // Equal base stats for every class, including host.
                this.critChance = 0.14;
                this.coopCount = 1;
                // Knockback grows as a fighter accumulates damage, Smash-style.
                this.damageTaken = 0;
                this.knockbackTimer = 0;

                // Timers & States
                this.attackCooldown = 3 + arenaRandom() * 3;
                this.attackAnimTimer = 0;
                this.hurtTimer = 0;
                this.critBoostTimer = 0;
                this.shieldTimer = 0;
                this.shieldHP = 0; // Limited shield pool; consumed before character HP.
                this.berserkTimer = 0;
                this.tapKnockbackTimer = 0;  // Taps boost NORMAL-attack launch only.
                this.tapKnockbackBonus = 0;
                this.likeBoostTimer = 0;      // Likes: normal/special damage + movement speed.
                this.immunityTimer = 0;       // Shares: 65% damage reduction, not absolute immunity.
                this.castingSkill = null;
                this.aiSpecialCooldown = 60 + arenaRandom() * 100;
                this.specialAmplifyTimer = 0;
                this.energyRegenerationTimer = 0;
                this.healthRegenerationTimer = 0;
                this.classChangeCooldown = 0;

                // Match Telemetry & Re-Entry Opportunities Tracking
                this.kills = 0;
                this.damageDealt = 0;
                this.likesReceived = 0;
                this.eliminated = false;
                this.joinsUsed = 1;           // First entry consumes life 1
                this.maxJoins = MAX_OPPORTUNITIES;
                this.permanentlyOut = false;  // Set when no configured lives remain
                this.blockedAttempts = 0;     // Rejected !jugar attempts after exhausting configured lives
                this.lastAttacker=null;this.lastHitTick=null;this.lastHitLife=null;this.lifeSerial=1;

                // Animation & Double Jump System (2 Jumps: 1 Ground + 1 Air Double Jump in Smash/1v1)
                this.onGround = false;
                this.ringOutTimer = 0;
                this.fallDrop = 0;
                this.maxJumps = 2;
                this.jumpsLeft = 2;
                this.doubleJumpCooldown = 0;
                this.recoveryJumpUsed = false; // Reset only after a real landing or a new round.
                this.edgeRecoveryPending = false; // Armed by launches; accidental falls can also be rescued.
                this.extraRecoveryUsed = false; // One emergency aerial jump per fall, if normal jumps ran out.
                this.smashDropTimer = 0;
                this.aiJumpCooldown = 0;
                this.walkCycle = arenaVisualRandom() * 10;
            }
        }

        // Re-entry rules govern audience lives; the streamer may join in every rule and gameplay mode.
        function setRejoinRuleMode(mode) {
            const previousMode = rejoinRuleMode;
            rejoinRuleMode = ['timed', 'free'].includes(mode) ? mode : '3_lives';
            try {localStorage.setItem('arenaLiveRejoinModeV1',rejoinRuleMode);}catch(_e){}
            // Keep the configured lives count (1 by default); changing rule mode never silently changes it.
            updateRuleSpecificSettings();
            if (gameState === 'COMBAT') {
                if (rejoinRuleMode === 'timed' && previousMode !== 'timed') {
                    matchTimeSeconds = matchDurationSeconds;
                }
                updateCombatTimerDisplay();
            }
            const configs = [
                ['3_lives', 'ruleBtn-3_lives', 'lobbyRuleBtn16_3lives', 'bg-amber-950/80 text-amber-200 border border-amber-400 shadow-md shadow-amber-500/20', 'border-amber-400 bg-amber-500/20 text-amber-200'],
                ['timed', 'ruleBtn-timed', 'lobbyRuleBtn16_timed', 'bg-amber-950/80 text-amber-200 border border-amber-400 shadow-md shadow-amber-500/20', 'border-cyan-400 bg-cyan-500/20 text-cyan-200'],
                ['free', 'ruleBtn-free', 'lobbyRuleBtn16_free', 'bg-amber-950/80 text-amber-200 border border-amber-400 shadow-md shadow-amber-500/20', 'border-emerald-400 bg-emerald-500/20 text-emerald-200']
            ];
            configs.forEach(([key, settingsId, lobbyId, activeTone, lobbyActiveTone]) => {
                const settingsBtn = document.getElementById(settingsId);
                const lobbyBtn = document.getElementById(lobbyId);
                const active = rejoinRuleMode === key;
                if (settingsBtn) {settingsBtn.className = `px-3 py-2.5 rounded-xl text-xs ${active ? 'font-extrabold' : 'font-semibold'} transition-all ${active ? activeTone : 'bg-slate-950 border border-slate-800 text-slate-300 hover:text-white'} flex flex-col items-start gap-0.5 text-left`;settingsBtn.setAttribute('aria-pressed',String(active));}
                if (lobbyBtn) lobbyBtn.className = `px-2.5 py-0.5 rounded-lg text-[10px] ${active ? 'font-extrabold' : 'font-bold'} border transition-all ${active ? lobbyActiveTone : 'border-slate-700 bg-slate-900/80 text-slate-400 hover:text-white'}`;
            });

            fighters.forEach(f => {
                f.maxJoins = MAX_OPPORTUNITIES;
                f.permanentlyOut = rejoinRuleMode === '3_lives' && f.eliminated && f.joinsUsed >= MAX_OPPORTUNITIES;
            });

            if (rejoinRuleMode === '3_lives') {
                showDualBanner(`❤️ REGLA ACTIVA: ${MAX_OPPORTUNITIES} ${MAX_OPPORTUNITIES === 1 ? 'VIDA' : 'VIDAS'}`,
                    'Cada caída consume una vida. Al agotarlas, el participante no puede reingresar hasta la siguiente partida.');
            } else if (rejoinRuleMode === 'timed') {
                    showDualBanner('⏱️ MODO POR TIEMPO',
                    'Hay reingresos ilimitados hasta que el reloj llegue a cero. El streamer también puede participar.');
            } else {
                    showDualBanner('🌐 ENTRADA LIBRE',
                    'Los espectadores pueden entrar y reingresar. El streamer puede unirse desde el botón superior.');
            }
            updateRuleLabels();
            updatePhaseUI();

            updateStreamerJoinButton();
        }

        function updateRuleLabels() {
            // Centralized labels avoid translating piecemeal HUD strings after a locale switch.
            const stage = document.getElementById('stageRuleExplainBadge');
            const horizontal = document.getElementById('hudRuleSub16');
            const vertical = document.getElementById('hudRuleSub9');
            const lobby = document.getElementById('lobbyRuleText9');
            let stageText, hudText, lobbyText;
            if (rejoinRuleMode === '3_lives') {
                const count = arenaLifeCount(MAX_OPPORTUNITIES);
                stageText = hudText = `❤️ ${count}`;
                lobbyText = `❤️ ${arenaText('rule')}: ${count}`;
            } else if (rejoinRuleMode === 'timed') {
                stageText = `⏱️ ${arenaText('rejoinTimed')}`;
                hudText = `⏱️ ${arenaText('timed')}`;
                lobbyText = stageText;
            } else {
                stageText = hudText = lobbyText = `🌐 ${arenaText('freeEntry')}`;
            }
            if (stage) stage.textContent = stageText;
            if (horizontal) horizontal.textContent = hudText;
            if (vertical) vertical.textContent = hudText;
            if (lobby) lobby.textContent = lobbyText;
        }

        // ==================== COMBAT / EDGE RECOVERY ====================
        // Recover near the real rim instead of waiting until the fighter is
        // too far over the abyss to make an aerial double jump meaningful.
        const SPECTATOR_RECOVERY = Object.freeze({
            normalJumpHorizontalRange: 1.95 * (2 * 9.4 / 0.36),
            rescueDistanceMultiplier: 0.72,
            minimumOutwardSpeed: 0.5,
            recoveryKnockbackFrames: 3,
            maximumLateHeight: 125
        });
        const SPECTATOR_RECOVERY_DISTANCE = SPECTATOR_RECOVERY.normalJumpHorizontalRange
            * SPECTATOR_RECOVERY.rescueDistanceMultiplier;

        function isSpectatorLaunchRecoverable(fighter) {
            // Only an unspent aerial charge can rescue an AI fighter.
            // v0.62: in Jugar ahora the player's fighter gets the same edge rescue as the bots.
            return !!(fighter && (!fighter.isStreamer || (typeof arenaPlayGameActive==='function'&&arenaPlayGameActive())) && !fighter.eliminated
                && !fighter.recoveryJumpUsed && fighter.jumpsLeft > 0);
        }

        // MODULE BLOCK v0.72: MOVES.
        // One Defensa button: in the isometric arena it is a dash (embestida); in Smash and
        // 1v1 it is a guard while held, a dodge with a direction and an air dodge in the air.
        // Golpe held longer becomes a charged finisher; three hits in rhythm end in a finisher;
        // in 1v1 a full energy bar casts a super. Hits launch farther the less life is left.
        // In the isometric arena launched fighters knock others over and the arena changes.
        // Bots and chat fighters use all of it on their own.
        const ARENA_MOVES=Object.freeze({guardDrain:.28,guardRegen:.45,guardRegenDelay:40,guardHitCost:1.1,guardBreakFrames:96,
            perfectFrames:8,counterStun:22,counterDamage:1.3,dodgeFrames:16,dodgeInvulnerable:12,dodgeSpeed:7.2,airDodgeSpeed:5.5,dodgeCooldown:42,
            dashFrames:14,dashInvulnerable:8,dashSpeed:9.5,dashCooldown:48,dashShove:6,chainGap:10,chainWindow:42,chainFinisherDamage:1.3,
            chainFinisherLaunch:1.45,chainFinisherCooldown:16,chargeMin:27,chargeMax:72,chargeDamage:1.8,chargeLaunch:1.6,chargeCooldown:20,
            superEnergy:100,superFreeze:36,superFactor:2,superDamageShare:.4,bowlSpeed:5.5,bowlShare:.55,bowlDamage:3,eventEvery:18*60,eventWarn:120,eventFrames:300,
            windForce:.09,shrinkScale:.78,holeRadius:.15});
        // v1.09 · Smash-style launches, blast zones and floor bounce (Smash and 1v1). A launched fighter
        // that crosses the side or top limit is KO, like leaving the screen in Smash; one that hits the
        // floor hard bounces once before landing.
        const ARENA_SMASH_LAUNCH=Object.freeze({angle:30,angleSpecial:33,angleLost:3,speed:.86,speedSpecial:.6,flyDrag:.982,flyDuel:180,flySmash:228,influence:.24,
            bounceMin:7,bounce:.42,bounceKeepX:.6,topLimit:-160,normalCap:18,capLost:.6,superCap:0,lostGrowth:.75,speedLost:.5,riseBase:.62,riseLost:.7});
        // v1.09 · A super launches with its full power (x2) but only adds 40 % of it to the damage (x1.4),
        // so it wins by sending the rival flying, not by erasing half the life bar.
        function arenaSpecialDamageFactor(fighter){
            const f=fighter?.activeSpecialFactor??1;
            return f>1&&typeof ARENA_MOVES!=='undefined'?1+(f-1)*ARENA_MOVES.superDamageShare:f;
        }
        let arenaLaunchBoost=1,arenaSkipKnockback=false,arenaSuperFreeze=0,arenaProtaGuardHeld=false,arenaProtaChargeHeld=false,arenaNetActor=null;
        // v0.80 · 1v1 duel in a Street Fighter style: close camera (fighters at about a third of the
        // screen), a short freeze on every hit, hits 1 and 2 of a chain push the rival a little on the
        // floor so the chain connects, the screen edges act as a wall, a launched fighter falls down and gets up.
        const ARENA_DUEL=Object.freeze({zoom:3.52,zoomJump:3,zoom9:2.35,floor:.86,floor9:.76,stop:6,stopBig:11,push:3.4,stun:16,
            startup:2,down:30,getup:10,edge:70});
        let arenaDuelHitstop=0;const arenaDuelSparks=[];
        function arenaDuelActive(){return gameState==='COMBAT'&&activeMode==='1v1';}
        // v1.06.1 · 1v1: a hit that only pushes along the floor stops at the stage corner, like a wall, so a fighter
        // left still is not pushed off by itself. Going off takes walking or jumping there, or a hit that launches.
        function arenaDuelFloorWall(f){
            if(!arenaDuelActive())return false;
            const ctl=arenaHumanCtl(f),walkingOut=!!ctl&&((ctl.keys.a&&f.x<WORLD_W*.5)||(ctl.keys.d&&f.x>WORLD_W*.5));
            if(walkingOut)return false;
            if(f.x<STAGE_LEFT+8){f.x=STAGE_LEFT+8;f.vx=Math.max(0,f.vx||0);return true;}
            if(f.x>STAGE_RIGHT-8){f.x=STAGE_RIGHT-8;f.vx=Math.min(0,f.vx||0);return true;}
            return false;
        }
        // Two duelists never get farther apart than the close camera shows; the one moving
        // away faster stops at the edge of the screen, like a wall.
        function arenaDuelTether(){
            let live=0;for(const sp of arenaDuelSparks)if(++sp.t<11)arenaDuelSparks[live++]=sp;arenaDuelSparks.length=live;
            if(!arenaDuelActive())return;
            let a=null,b=null;for(const f of fighters){if(f.eliminated||f.fallDrop>0)continue;if(!a)a=f;else if(!b)b=f;else return;}
            if(!a||!b)return;if(a.x>b.x){const t=a;a=b;b=t;}
            const max=WORLD_W/ARENA_DUEL.zoom-a.radius-b.radius-8,over=b.x-a.x-max;if(over<=0)return;
            // v1.09 · A fighter flying from a launch is never stopped by this wall: it flies away (off the
            // screen if the hit was strong, with the arrow marking it), Smash style.
            const flying=f=>f.launchFly||(f.knockbackTimer>10&&!(f.staggerTimer>0))||f.x<STAGE_LEFT||f.x>STAGE_RIGHT;
            // v1.12 · It only stops walking farther away; it never drags or teleports anyone back.
            if(a.vx<0&&!flying(a)){a.x+=Math.min(over,-a.vx+.5);a.vx=0;}
            if(b.vx>0&&!flying(b)){b.x-=Math.min(over,b.vx+.5);b.vx=0;}
        }
        const arenaEvent={kind:null,timer:0,warn:0,clock:0,windX:0,windY:0,holes:[],scale:1};
        function arenaProta(){return arenaNetActor||fighters.find(f=>f.isStreamer&&!f.eliminated)||null;}
        // v0.85 · Combo of 8: hits 1-7 of a chain stagger the rival on the floor (it can't punch, jump,
        // guard or walk for a moment), hit 8 is the finisher that launches. In every mode. A charged punch
        // carries a small armor: while it glows and until it lands, the first 2 hits only scratch it.
        // v1.12 · Pablo: every hit of the chain stuns a little longer than the one before (stunByHit, in frames), and the
        // chain has a shape, like the auto combos of the anime fighters: three quick hits, a heavy one that carries both
        // forward, a launcher, two hits in the air and the finisher, which goes where you aim it.
        const ARENA_COMBO=Object.freeze({hits:8,stun:18,stunByHit:Object.freeze([15,17,20,23,27,30,34]),push:1.6,follow:1.4,armorFrom:10,scaleFrom:3,scale:.42,armorHits:3,armorDamage:.6,clashPush:.5,
            heavy:4,launcher:5,heavyPush:4.6,launchVY:7,airVY:3,airGravity:.24,airFrames:34,cooldown:4.6,finishFreeze:22,
            justWindow:Object.freeze([10,10,9,9,8,7,6]),justRetry:28,justStun:24,justPush:4.2,justAI:.035,downHits:2,linkAI:.82});
        // Which hit of a chain (1-8) is landing right now, for the stun, the push and the drawing; 0 outside a chain.
        let arenaComboStep=0;
        let arenaComboOn=true;
        function arenaComboHits(){return arenaComboOn?ARENA_COMBO.hits:3;}
        function arenaMoveLocked(f){return !!f&&(!!f.guarding||f.staggerTimer>0||f.dizzyTimer>0||f.downTimer>0||f.dodgeTimer>0||f.dashTimer>0||f.counterStunTimer>0||f.chargeFrames>=ARENA_MOVES.chargeMin);}
        function arenaMoveInvulnerable(f){return f.dodgeTimer>ARENA_MOVES.dodgeFrames-ARENA_MOVES.dodgeInvulnerable||f.dashTimer>ARENA_MOVES.dashFrames-ARENA_MOVES.dashInvulnerable||f.ledgeSafe>0||f.ledgeClimb>0;}
        // v0.91 · Ledge grab, Smash style (Smash and 1v1, not the big arena): a fighter falling past
        // the stage corner hangs from it. While hanging: Salto jumps up, toward the stage or up climbs,
        // down or away lets go, Golpe climbs with a hit and Defensa rolls in. The first grab gives about
        // a second of protection, later grabs before landing give less; after 3 s the fighter drops.
        // One fighter per corner: whoever grabs it knocks the one hanging there off. Bots grab too.
        const ARENA_LEDGE=Object.freeze({reachX:34,above:.6,below:3.1,hang:2.55,inset:.2,hangMax:180,safe:[60,40,20],maxGrabs:4,
            climb:16,regrab:30,trumpCooldown:50,jumpVY:10.2,jumpVX:2.2,aiWaitMin:15,aiWaitSpread:30,armDelay:6});
        function arenaLedgeOn(){return gameState==='COMBAT'&&activeMode!=='iso';}
        // v0.97 · Ledges: the two stage corners and, in Smash, the six corners of the three small platforms.
        function arenaLedgeList(){
            const floor=WORLD_H*.79,list=[{side:-1,x:STAGE_LEFT,y:floor},{side:1,x:STAGE_RIGHT,y:floor}];
            if(activeMode==='smash'&&typeof smashPlatforms!=='undefined')for(const p of smashPlatforms){
                const px=p.xPct*WORLD_W,py=p.yPct*WORLD_H,pw=p.wPct*WORLD_W;
                list.push({side:-1,x:px,y:py,plat:true},{side:1,x:px+pw,y:py,plat:true});
            }
            return list;
        }
        function arenaLedgeAt(side,at){const list=arenaLedgeList();return list[at??(side<0?0:1)]||null;}
        function arenaLedgeSpot(f,side,at){
            const r=f.radius||17.5,l=arenaLedgeAt(side,at)||{x:side<0?STAGE_LEFT:STAGE_RIGHT,y:WORLD_H*.79};
            return {x:l.x+side*r*ARENA_LEDGE.inset,y:l.y+r*ARENA_LEDGE.hang};
        }
        // v0.97 · Smash physics on the platforms (Smash and 1v1): the jump rises fast and falls slower with a
        // top fall speed; a tap is a short hop, holding is a full jump; down in the air falls fast. The time a
        // launched fighter can't act grows with the launch (Smash: 0.4 frames per knockback unit) and every hit
        // freezes the two fighters a moment (Smash hitlag: damage x 0.65 + 6 frames, less with more fighters).
        // Pablo chose "Como hoy y salto corto" (2026-12-15): today's heights plus a Smash-style short hop on a very quick tap (3 frames).
        // v1.09 · Pablo (2026-12-21): jumps "mucho mas como los de smash": same heights, a quicker fall with a top fall speed.
        const ARENA_SMASH_PHYS=Object.freeze({gUp:.36,gDown:.46,gLaunch:.36,fallCap:8.6,fastFall:12.5,fallEase:.6,jumpV:9.4,doubleV:10.4,rescueV:10.4,
            shortCut:.65,shortWindow:3,hitstunPerPower:1.7,hitstunMax:60,hitstunMaxSpecial:72,lagBase:6,lagPerPct:.65,hpPerPct:3,lagMax:20,
            lagCrowd:[1,1,1,.925,.86,.81,.775,.75],bufferFrames:16});
        const arenaJumpHold={tracked:false,held:false,tick:-99};
        function arenaJumpHoldPress(){arenaJumpHold.tracked=true;arenaJumpHold.held=true;arenaJumpHold.tick=arenaSimulationTick;}
        function arenaJumpHoldRelease(){arenaJumpHold.held=false;}
        // v1.00 · Pelea con amigos: on the host a friend's fighter (f.netCtl) moves with the friend's buttons,
        // the way the protagonist moves with the local ones, and the AI never drives it.
        const ARENA_LOCAL_CTL={keys,jump:arenaJumpHold,get guard(){return arenaProtaGuardHeld;},get charge(){return arenaProtaChargeHeld;},get aim(){return String(window.ArenaMobileJoystickAim||'');}};
        function arenaNewNetCtl(){return {keys:{w:false,a:false,s:false,d:false,space:false,jumpPressed:false},jump:{tracked:false,held:false,tick:-99},guard:false,charge:false,aim:''};}
        function arenaHumanCtl(f){return f?(f.netCtl||(f.isStreamer&&streamerManualControl?ARENA_LOCAL_CTL:null)):null;}
        function arenaCtlDirection(c){const k=c.keys,aim=String(c.aim||'');return [(k.d?1:0)-(k.a?1:0),k.s?1:(k.w||aim.startsWith('up'))?-1:0];}
        // Runs one protagonist action for a friend's fighter: during the call that fighter is the
        // protagonist and its buttons stand in for the local ones, which come back untouched afterwards.
        function arenaNetAct(f,fn){
            if(!f||!f.netCtl)return false;
            const c=f.netCtl,saved={keys:{...keys},jump:{...arenaJumpHold},guard:arenaProtaGuardHeld,charge:arenaProtaChargeHeld,manual:streamerManualControl,aim:window.ArenaMobileJoystickAim,actor:arenaNetActor};
            Object.assign(keys,c.keys);Object.assign(arenaJumpHold,c.jump);arenaProtaGuardHeld=!!c.guard;arenaProtaChargeHeld=!!c.charge;
            streamerManualControl=true;window.ArenaMobileJoystickAim=c.aim||'';arenaNetActor=f;
            try{return fn();}finally{
                Object.assign(c.keys,keys);Object.assign(c.jump,arenaJumpHold);c.guard=arenaProtaGuardHeld;c.charge=arenaProtaChargeHeld;
                Object.assign(keys,saved.keys);Object.assign(arenaJumpHold,saved.jump);arenaProtaGuardHeld=saved.guard;arenaProtaChargeHeld=saved.charge;
                streamerManualControl=saved.manual;window.ArenaMobileJoystickAim=saved.aim;arenaNetActor=saved.actor;
            }
        }
        function arenaHitlagFrames(amount){
            const P=ARENA_SMASH_PHYS,pct=Math.max(0,Number(amount)||0)/P.hpPerPct;
            let alive=0;for(const o of fighters)if(!o.eliminated)alive++;
            const crowd=P.lagCrowd[Math.min(P.lagCrowd.length-1,alive)];
            return Math.max(0,Math.floor(Math.min(P.lagMax,Math.floor(P.lagBase+pct*P.lagPerPct))*crowd));
        }
        // Gravity and top fall speed for one tick on the platforms.
        function arenaSmashGravity(f,dt){
            const P=ARENA_SMASH_PHYS,free=!(f.knockbackTimer>0),ctl=typeof arenaHumanCtl==='function'?arenaHumanCtl(f):(f.isStreamer&&streamerManualControl?{keys,jump:arenaJumpHold}:null),manual=!!ctl;
            if(f.jumpCut>0){
                f.jumpCut-=dt;
                if(manual&&!ctl.jump.held&&f.vy<0){f.vy*=P.shortCut;f.jumpCut=0;}
            }
            if(f.comboFloat>0){f.comboFloat=Math.max(0,f.comboFloat-dt);f.vy+=ARENA_COMBO.airGravity*dt;return;}
            if(f.vy>=0)f.rescueRise=false;
            // v1.09 · Smash jump: same rise and height as before, a quicker fall with a top fall speed
            // (down in the air falls fast); a fighter flying from a hit keeps the old gravity, so launches carry.
            f.vy+=(!free?P.gLaunch:f.vy<0&&!f.rescueRise?P.gUp:P.gDown)*dt;
            if(P.fallCap>0&&free&&f.vy>0){
                const fast=manual&&ctl.keys.s;
                const cap=fast?P.fastFall:P.fallCap;
                if(fast&&f.vy<cap)f.vy=cap;
                else if(f.vy>cap)f.vy=Math.max(cap,f.vy-P.fallEase*dt);
            }
        }
        function arenaTryLedgeGrab(f){
            if(!arenaLedgeOn()||!f||f.eliminated||f.ledgeHang||f.ledgeClimb>0||f.onGround||!(f.vy>0)||f.ledgeCooldown>0||f.smashDropTimer>0
                ||f.knockbackTimer>6||f.fallDrop>0||f.downTimer>0||f.castingSkill||(f.ledgeGrabs||0)>=ARENA_LEDGE.maxGrabs)return false;
            // Holding down falls past the corner on purpose.
            if(arenaHumanCtl(f)?.keys.s)return false;
            const r=f.radius||17.5,list=arenaLedgeList();
            let side=0,at=-1;
            for(let i=0;i<list.length;i++){
                const l=list[i],out=(f.x-l.x)*l.side;
                if(out>=-4&&out<=ARENA_LEDGE.reachX&&f.y>=l.y-r*ARENA_LEDGE.above&&f.y<=l.y+r*ARENA_LEDGE.below){side=l.side;at=i;break;}
            }
            if(!side)return false;
            for(const other of fighters)if(other!==f&&!other.eliminated&&other.ledgeHang&&(other.ledgeAt??(other.ledgeHang<0?0:1))===at){
                arenaLedgeRelease(other);other.ledgeCooldown=ARENA_LEDGE.trumpCooldown;other.vx=side*1.6;other.vy=2;other.knockbackTimer=Math.max(other.knockbackTimer||0,10);
            }
            arenaStopGuard(f);f.launchFly=false;f.comboFloat=0;
            const grabs=(f.ledgeGrabs||0)+1,spot=arenaLedgeSpot(f,side,at);
            Object.assign(f,{ledgeHang:side,ledgeAt:at,ledgeTimer:0,ledgeGrabs:grabs,ledgeSafe:ARENA_LEDGE.safe[Math.min(grabs,3)-1],ledgeArmed:false,ledgeAIWait:null,
                x:spot.x,y:spot.y,vx:0,vy:0,facing:-side,knockbackTimer:0,chargeFrames:0,attackAnimTimer:0,dodgeTimer:0,jumpCut:0,rescueRise:false,
                jumpsLeft:f.maxJumps??2,recoveryJumpUsed:false,extraRecoveryUsed:false,edgeRecoveryPending:false,airDodgeUsed:false});
            return true;
        }
        function arenaLedgeRelease(f,cooldown=ARENA_LEDGE.regrab){
            if(!f)return;f.ledgeHang=0;f.ledgeAt=null;f.ledgeTimer=0;f.ledgeSafe=0;f.ledgeCooldown=Math.max(f.ledgeCooldown||0,cooldown);
        }
        // act: 'jump', 'climb', 'attack' (climb with a hit), 'roll' (climb rolling in) or 'drop'.
        function arenaLedgeAction(f,act){
            const side=f&&f.ledgeHang;if(!side)return false;
            if(act==='drop'){arenaLedgeRelease(f);f.vx=side*1.2;f.vy=1;return true;}
            if(act==='jump'){
                arenaLedgeRelease(f);f.vy=-ARENA_LEDGE.jumpVY;f.vx=-side*ARENA_LEDGE.jumpVX;f.jumpsLeft=Math.max(0,(f.maxJumps??2)-1);
                if(!(!f.isStreamer&&typeof arenaPlayGameActive==='function'&&arenaPlayGameActive()))playSound('jump');return true;
            }
            const at=f.ledgeAt;arenaLedgeRelease(f,0);f.ledgeSafe=0;f.ledgeClimb=ARENA_LEDGE.climb;f.ledgeClimbSide=side;f.ledgeClimbAt=at;f.ledgeClimbAct=act==='attack'||act==='roll'?act:'climb';
            return true;
        }
        // Runs before the platform physics; true while the fighter hangs or climbs (physics skipped).
        function arenaLedgeTick(f,dt,passive){
            if(f.ledgeCooldown>0)f.ledgeCooldown-=dt;
            if(f.ledgeSafe>0)f.ledgeSafe-=dt;
            if(f.onGround)f.ledgeGrabs=0;
            if(f.ledgeClimb>0){
                const side=f.ledgeClimbSide,r=f.radius||17.5,l=arenaLedgeAt(side,f.ledgeClimbAt)||{x:side<0?STAGE_LEFT:STAGE_RIGHT,y:WORLD_H*.79};
                const from=arenaLedgeSpot(f,side,f.ledgeClimbAt),toX=l.x-side*r*.9,toY=l.y-r;
                f.ledgeClimb=Math.max(0,f.ledgeClimb-dt);
                const k=1-f.ledgeClimb/ARENA_LEDGE.climb,ky=Math.min(1,k*1.5),kx=Math.min(1,Math.max(0,(k-.3)/.5));
                f.x=from.x+(toX-from.x)*kx;f.y=from.y+(toY-from.y)*ky;f.vx=0;f.vy=0;f.facing=-side;f.onGround=false;
                if(f.ledgeClimb<=0){
                    f.x=toX;f.y=toY;f.onGround=true;f.jumpsLeft=f.maxJumps??2;f.ledgeGrabs=0;
                    const act=f.ledgeClimbAct;f.ledgeClimbAct=null;
                    if(act==='attack'){f.attackCooldown=0;performMeleeAttack(f,'forward');}
                    else if(act==='roll'){f.dodgeCooldown=0;arenaStartDodge(f,-side,0);}
                    return false;
                }
                return true;
            }
            if(!f.ledgeHang)return false;
            if(!arenaLedgeOn()||(f.knockbackTimer>0&&!(f.ledgeSafe>0))){arenaLedgeRelease(f);return false;}
            const side=f.ledgeHang;
            if(f.ledgeAt!=null&&!arenaLedgeList()[f.ledgeAt]){arenaLedgeRelease(f);return false;}
            const spot=arenaLedgeSpot(f,side,f.ledgeAt);
            f.x=spot.x;f.y=spot.y;f.vx=0;f.vy=0;f.onGround=false;f.facing=-side;f.knockbackTimer=0;
            f.ledgeTimer=(f.ledgeTimer||0)+dt;
            if(f.ledgeTimer>=ARENA_LEDGE.hangMax){arenaLedgeRelease(f,60);return false;}
            const ctl=arenaHumanCtl(f);
            if(ctl){
                if(ctl.keys.jumpPressed){ctl.keys.jumpPressed=false;arenaLedgeAction(f,'jump');return false;}
                const [dx,dy]=arenaCtlDirection(ctl),inward=-side;
                // A direction held while grabbing does nothing until it is let go once.
                if(!dx&&!dy)f.ledgeArmed=true;
                if(f.ledgeArmed&&f.ledgeTimer>=ARENA_LEDGE.armDelay){
                    if(dy<0||dx===inward)return arenaLedgeAction(f,'climb');
                    if(dy>0||dx===-inward){arenaLedgeAction(f,'drop');return false;}
                }
                return true;
            }
            if(f.ledgeAIWait==null)f.ledgeAIWait=ARENA_LEDGE.aiWaitMin+Math.floor(arenaRandom()*ARENA_LEDGE.aiWaitSpread);
            if(f.ledgeTimer>=f.ledgeAIWait){
                const roll=arenaRandom(),act=roll<.3?'jump':roll<.65?'climb':roll<.85?'attack':'roll';
                arenaLedgeAction(f,act);return act!=='jump';
            }
            return true;
        }
        // v0.91 · In the air on the platforms a fighter keeps facing the same way; Golpe toward the
        // back is a back kick instead of a turn.
        function arenaAirBackAim(f,aim,dirX){
            if(!f||activeMode==='iso'||f.onGround||!dirX||Math.sign(dirX)===f.facing)return aim;
            return aim==='forward'?'back':aim==='upForward'?'upBack':aim==='downForward'?'downBack':aim;
        }
        function arenaCanUseMove(f){return !!f&&!f.eliminated&&gameState==='COMBAT'&&!koSequenceActive&&!(f.fallDrop>0)&&!f.castingSkill&&!(f.staggerTimer>0)&&!(f.dizzyTimer>0)&&!(f.downTimer>0)&&!(f.counterStunTimer>0);}
        function arenaStartGuard(f,automatic=false){
            if(activeMode==='iso'||!arenaCanUseMove(f)||f.knockbackTimer>0||f.guarding||!f.onGround||f.dodgeTimer>0||f.chargeFrames>0)return false;
            if((f.guardMeter??100)<8)return false;
            f.guardMeter??=100;f.guarding=true;f.guardStartTick=automatic?-9999:arenaSimulationTick;f.vx*=.3;
            return true;
        }
        function arenaStopGuard(f){if(f&&f.guarding){f.guarding=false;f.guardRestTick=arenaSimulationTick;}}
        function arenaGuardBreak(f){
            f.guarding=false;f.guardAITimer=0;f.guardMeter=35;f.guardRestTick=arenaSimulationTick;f.dizzyTimer=ARENA_MOVES.guardBreakFrames;f.vx=0;
            spawnFloatingText(f.x,f.y-44,'💫 '+arenaMoveText('guardBreak'),'#f5b83d',16);
            screenShake=Math.max(screenShake,7);playSound('crit');
        }
        function arenaStartDodge(f,dirX=0,dirY=0){
            if(activeMode==='iso'||!arenaCanUseMove(f)||f.knockbackTimer>12||f.dodgeTimer>0||f.dodgeCooldown>0)return false;
            const air=!f.onGround;if(air&&f.airDodgeUsed)return false;
            arenaStopGuard(f);f.guardAITimer=0;
            const x=Math.sign(dirX||0),y=air?Math.sign(dirY||0):0,len=Math.hypot(x,y)||1,speed=air?ARENA_MOVES.airDodgeSpeed:ARENA_MOVES.dodgeSpeed;
            f.dodgeTimer=ARENA_MOVES.dodgeFrames;f.dodgeCooldown=ARENA_MOVES.dodgeCooldown;f.dodgeAir=air;f.knockbackTimer=0;
            f.dodgeVX=x/len*speed;f.dodgeVY=y/len*speed;if(air)f.airDodgeUsed=true;if(x)f.facing=x;
            // v0.74 Jugar ahora: only your own jumps, dodges and dashes make a sound (Hacer stream keeps all).
            if(!(f&&!f.isStreamer&&typeof arenaPlayGameActive==='function'&&arenaPlayGameActive()))playSound('jump');return true;
        }
        function arenaStartDash(f,dirX=0,dirY=0){
            if(activeMode!=='iso'||!arenaCanUseMove(f)||f.knockbackTimer>0||f.dashTimer>0||f.dashCooldown>0||(f.z||0)>14)return false;
            let x=dirX||0,y=dirY||0;if(!x&&!y)x=f.facing||1;const len=Math.hypot(x,y);
            f.dashDX=x/len;f.dashDY=y/len;f.dashTimer=ARENA_MOVES.dashFrames;f.dashCooldown=ARENA_MOVES.dashCooldown;f.dashHits=[];
            if(Math.abs(f.dashDX)>.2)f.facing=f.dashDX>0?1:-1;
            // v0.74 Jugar ahora: only your own jumps, dodges and dashes make a sound (Hacer stream keeps all).
            if(!(f&&!f.isStreamer&&typeof arenaPlayGameActive==='function'&&arenaPlayGameActive()))playSound('jump');return true;
        }
        // v1.12 · Bloqueo justo: pressing Defensa right before the next hit of a chain blocks it, even while stunned.
        // The window is wide on the first hits and narrow on the last ones; a wrong press costs half a second.
        function arenaJustGuardPress(f){
            if(!f||!(f.staggerTimer>0)||f.eliminated||gameState!=='COMBAT'||koSequenceActive)return false;
            if(arenaSimulationTick-(f.justTick??-999)<ARENA_COMBO.justRetry)return true;
            f.justTick=arenaSimulationTick;f.guardFlash=6;
            return true;
        }
        function arenaJustBlock(target,attacker){
            if(!arenaComboOn||!(target.staggerTimer>0)||attacker===target||!(arenaComboStep>1))return false;
            const window=ARENA_COMBO.justWindow[Math.min(ARENA_COMBO.justWindow.length-1,arenaComboStep-2)],human=!!(target.isStreamer||target.netCtl);
            const pressed=arenaSimulationTick-(target.justTick??-999)<=window+(target.hitlag>0?target.hitlag:0);
            if(!(human?pressed:arenaRandom()<ARENA_COMBO.justAI))return false;
            const dir=target.x>=attacker.x?1:-1;
            Object.assign(target,{staggerTimer:0,hurtTimer:0,knockbackTimer:0,comboTaken:0,comboFloat:0,justTick:-999,guardFlash:10,facing:-dir,energy:Math.min(100,(target.energy||0)+12)});
            Object.assign(attacker,{chainCount:0,comboFloat:0,chargeFrames:0,aiCharge:0,counterStunTimer:ARENA_COMBO.justStun,attackCooldown:Math.max(attacker.attackCooldown||0,ARENA_COMBO.justStun*ARENA_PUNCH_TEMPO)});
            target.vx=dir*ARENA_COMBO.justPush*.5;attacker.vx=-dir*ARENA_COMBO.justPush;
            if(typeof arenaDuelActive==='function'&&arenaDuelActive())arenaDuelHitstop=Math.max(arenaDuelHitstop,8);
            spawnFloatingText(target.x,target.y-46,'🛡 '+arenaMoveText('justBlock'),'#5fd8c4',18);
            arenaAddComboFx('block',target.x-dir*target.radius,target.y-target.radius,-dir>0?0:Math.PI,1,'#5fd8c4');
            screenShake=Math.max(screenShake,6);playSound('clash');if(typeof arenaBotMoment==='function')arenaBotMoment('block',target,attacker);
            return true;
        }
        // The fighter hit bends the launch a little with the direction held, Smash style (bots, a little at random).
        function arenaLaunchInfluence(f){
            const speed=Math.hypot(f.vx||0,f.vy||0);if(speed<8)return;
            const ctl=typeof arenaHumanCtl==='function'?arenaHumanCtl(f):null;let turn=0;
            if(ctl){const [dx,dy]=arenaCtlDirection(ctl),len=Math.hypot(dx,dy);if(!len)return;turn=(f.vx*dy-f.vy*dx)/(speed*len);}
            else if(!f.isStreamer)turn=(arenaRandom()-.5)*.8;
            const a=turn*ARENA_SMASH_LAUNCH.influence,c=Math.cos(a),n=Math.sin(a),vx=f.vx,vy=f.vy;
            f.vx=vx*c-vy*n;f.vy=vx*n+vy*c;
        }
        function arenaStepIn(f,dt){
            if(!(f.stepIn>0))return false;
            if(f.knockbackTimer>0||f.staggerTimer>0||f.counterStunTimer>0||f.castingSkill||(activeMode!=='iso'&&!f.onGround)){f.stepIn=0;return false;}
            f.stepIn=Math.max(0,f.stepIn-dt);f.vx=f.stepVX;if(activeMode==='iso')f.vy=f.stepVY;
            if(f.stepIn===0){f.vx*=.3;if(activeMode==='iso')f.vy*=.3;}
            return arenaHumanCtl(f)?!arenaHumanCtl(f).keys.jumpPressed:true;
        }
        function arenaDefensePress(f,dirX=0,dirY=0){
            if(!f)return false;
            if(f.staggerTimer>0)return arenaJustGuardPress(f);
            if(f.ledgeHang)return arenaLedgeAction(f,'roll');
            if(activeMode==='iso')return arenaStartDash(f,dirX,dirY);
            if(!f.onGround||dirX)return arenaStartDodge(f,dirX,dirY);
            return arenaStartGuard(f);
        }
        function arenaProtaDirection(){
            const aim=String(window.ArenaMobileJoystickAim||'');
            return [(keys.d?1:0)-(keys.a?1:0),keys.s?1:(keys.w||aim.startsWith('up'))?-1:0];
        }
        // Defensa from the keyboard (J), the 🛡 button or a still left thumb in Táctil.
        function triggerProtagonistDefense(pressed=true){
            arenaProtaGuardHeld=!!pressed;
            const f=arenaProta();
            if(!pressed){if(f)arenaStopGuard(f);return false;}
            if(isGamePaused||isSettingsOpen||gameState!=='COMBAT'||!streamerManualControl||!f)return false;
            const [x,y]=arenaProtaDirection();
            return arenaDefensePress(f,x,y);
        }
        // Golpe: a press hits at once; held past chargeMin it charges a finisher, released on letting go.
        function arenaProtaAttackPress(aim){
            const f=arenaProta();if(!f||isGamePaused||isSettingsOpen||gameState!=='COMBAT'||!streamerManualControl)return false;
            aim=arenaAirBackAim(f,aim,arenaProtaDirection()[0]);
            const hit=performMeleeAttack(f,aim);
            arenaProtaChargeHeld=true;f.chargeFrames=.01;f.chargeAim=aim;f.armorHits=0;return hit;
        }
        function arenaProtaAttackRelease(aim){
            arenaProtaChargeHeld=false;const f=arenaProta();if(!f)return false;
            const charged=f.chargeFrames>=ARENA_MOVES.chargeMin;
            if(charged)arenaReleaseCharge(f,aim||f.chargeAim||'forward');
            f.chargeFrames=0;return charged;
        }
        function arenaReleaseCharge(f,aim='forward'){
            const power=Math.max(0,Math.min(1,(f.chargeFrames-ARENA_MOVES.chargeMin)/(ARENA_MOVES.chargeMax-ARENA_MOVES.chargeMin)));
            f.chargeFrames=0;f.attackCooldown=0;
            const damage=1+(ARENA_MOVES.chargeDamage-1)*(.6+.4*power),launch=1+(ARENA_MOVES.chargeLaunch-1)*(.6+.4*power);
            f.armorUntil=arenaSimulationTick+4;
            performMeleeAttack(f,aim,{damage,launch,reach:1.25,charged:true,label:'💥 '+arenaMoveText('charged')});
            f.attackCooldown=Math.max(f.attackCooldown||0,ARENA_MOVES.chargeCooldown);
            addActiveEffect({type:'doubleJump',x:f.x+f.facing*f.radius*1.4,y:f.y,color:'#f5b83d',timer:14,maxTimer:14});
            return true;
        }
        // A guarded hit: blocked, chipped (specials) or turned into a counter (perfect guard).
        function arenaGuardCheck(target,attacker,special,amount){
            if(activeMode==='iso'||!target.guarding||!attacker||attacker===target)return null;
            const dx=attacker.x-target.x;
            if(Math.abs(dx)>target.radius*.6&&Math.sign(dx)!==target.facing)return null;
            if(!special&&arenaSimulationTick-(target.guardStartTick??-9999)<=ARENA_MOVES.perfectFrames){
                arenaStopGuard(target);
                attacker.counterStunTimer=ARENA_MOVES.counterStun;attacker.attackCooldown=Math.max(attacker.attackCooldown||0,ARENA_MOVES.counterStun);
                attacker.chargeFrames=0;attacker.aiCharge=0;
                spawnFloatingText(target.x,target.y-42,'✨ '+arenaMoveText('counter'),'#5fd8c4',17);
                screenShake=Math.max(screenShake,6);playSound('clash');
                return {blocked:true,counter:Math.max(1,Math.round(target.baseDamage*getFighterAttackDamageMultiplier(target)*ARENA_MOVES.counterDamage))};
            }
            target.guardMeter=(target.guardMeter??100)-amount*ARENA_MOVES.guardHitCost*(special?1.5:1);
            target.guardRestTick=arenaSimulationTick;target.guardFlash=6;
            target.vx=(target.x>=attacker.x?1:-1)*(special?3.5:2.2);
            for(let i=0;i<4;i++)spawnParticle(target.x+target.facing*target.radius,target.y-6,'#5fd8c4',3,14);
            if(target.guardMeter<=0){arenaGuardBreak(target);return special?{blocked:false,amount,noKnock:false}:{blocked:true};}
            if(special){spawnFloatingText(target.x,target.y-30,'🛡','#5fd8c4',13);return {blocked:false,amount:Math.max(1,Math.ceil(amount*.35)),noKnock:true};}
            playSound('blocked');
            return {blocked:true};
        }
        // A launched fighter that flies into others in the isometric arena knocks them over.
        function arenaTryBowl(f,other){
            const speed=Math.hypot(f.vx||0,f.vy||0);
            if(speed<ARENA_MOVES.bowlSpeed||(f.z||0)>30||(other.z||0)>30||arenaMoveInvulnerable(other))return;
            f.bowled??=new Set();if(f.bowled.has(other.id))return;f.bowled.add(other.id);
            const credit=f.lastAttacker&&f.lastAttacker!==other?f.lastAttacker:null;
            if(credit&&canFighterAttack(credit,other)){
                arenaSkipKnockback=true;try{applyDamage(other,ARENA_MOVES.bowlDamage,credit,false,'normal','forward');}finally{arenaSkipKnockback=false;}
                if(other.eliminated)return;
            }
            const share=ARENA_MOVES.bowlShare;
            other.vx=(other.vx||0)+f.vx*share;other.vy=(other.vy||0)+f.vy*share;other.vz=Math.max(other.vz||0,3);
            other.knockbackTimer=Math.max(other.knockbackTimer||0,16);other.bowled=new Set([f.id]);other.bowlCount=0;
            if(!!!(other&&(other.isStreamer||other.netCtl))||arenaPlayGameActive())other.edgeRecoveryPending=true;
            f.vx*=1-share*.5;f.vy*=1-share*.5;
            f.bowlCount=(f.bowlCount||0)+1;
            if(f.bowlCount>=2)spawnFloatingText(f.x,f.y-36,'🎳 '+arenaMoveText('bowling')+' ×'+f.bowlCount,'#f08a2a',15);
            playSound('hit',{combo:Math.min(6,f.bowlCount)});
        }
        // Per-tick timers, held inputs and bot charges.
        function arenaMovesTick(f,dt){
            if(f.dodgeCooldown>0)f.dodgeCooldown=Math.max(0,f.dodgeCooldown-dt);
            if(f.dashCooldown>0)f.dashCooldown=Math.max(0,f.dashCooldown-dt);
            if(f.counterStunTimer>0)f.counterStunTimer=Math.max(0,f.counterStunTimer-dt);
            if(f.guardFlash>0)f.guardFlash=Math.max(0,f.guardFlash-dt);
            if(f.dizzyTimer>0){f.dizzyTimer=Math.max(0,f.dizzyTimer-dt);f.vx*=Math.pow(.85,dt);}
            if(f.staggerTimer>0){f.staggerTimer=Math.max(0,f.staggerTimer-dt);if(f.staggerTimer===0)f.comboTaken=0;}else if(f.comboTaken)f.comboTaken=0;
            if(f.downTimer>0){f.downTimer=Math.max(0,f.downTimer-dt);f.vx*=Math.pow(.8,dt);if(!arenaDuelActive())f.downTimer=0;if(f.downTimer===0)f.downHits=0;}
            if(f.onGround)f.airDodgeUsed=false;
            const ctl=typeof arenaHumanCtl==='function'?arenaHumanCtl(f):(f.isStreamer&&streamerManualControl?{keys,guard:arenaProtaGuardHeld,charge:arenaProtaChargeHeld}:null),manual=!!ctl;
            if(f.guardAITimer>0){f.guardAITimer=Math.max(0,f.guardAITimer-dt);if(f.guardAITimer===0)arenaStopGuard(f);}
            if(manual&&f.guarding&&!ctl.guard)arenaStopGuard(f);
            if(manual&&ctl.guard&&activeMode!=='iso'){
                // Defensa + a direction is a dodge; holding Defensa still and on the ground guards.
                const dir=(ctl.keys.d?1:0)-(ctl.keys.a?1:0);
                if(f.guarding&&dir)arenaStartDodge(f,dir,0);
                else if(!f.guarding&&!dir&&f.onGround&&!arenaMoveLocked(f)&&f.knockbackTimer<=0)arenaStartGuard(f,true);
            }
            if(f.guarding){
                if(activeMode==='iso'||!f.onGround&&f.vy>2)arenaStopGuard(f);
                else{f.guardMeter=(f.guardMeter??100)-ARENA_MOVES.guardDrain*dt;f.vx*=Math.pow(.7,dt);if(f.guardMeter<=0)arenaGuardBreak(f);}
            }else if((f.guardMeter??100)<100&&arenaSimulationTick-(f.guardRestTick||0)>ARENA_MOVES.guardRegenDelay)
                f.guardMeter=Math.min(100,(f.guardMeter??100)+ARENA_MOVES.guardRegen*dt);
            if(f.dodgeTimer>0){
                const k=f.dodgeTimer/ARENA_MOVES.dodgeFrames;f.vx=f.dodgeVX*(.4+.6*k);
                if(f.dodgeAir)f.vy=f.dodgeVY?f.dodgeVY*(.4+.6*k):Math.min(f.vy,1.2);
                f.dodgeTimer=Math.max(0,f.dodgeTimer-dt);
            }
            if(f.dashTimer>0){
                const k=f.dashTimer/ARENA_MOVES.dashFrames,speed=ARENA_MOVES.dashSpeed*(.35+.65*k);
                f.vx=f.dashDX*speed;f.vy=f.dashDY*speed*.78;f.walkCycle+=.3*dt;
                for(const other of fighters){
                    if(other===f||other.eliminated||other.fallDrop>0||f.dashHits.includes(other.id)||!canFighterAttack(f,other))continue;
                    if(Math.abs(other.x-f.x)>(f.radius+other.radius)*1.1||Math.abs(other.y-f.y)>(f.radius+other.radius)*1.1)continue;
                    f.dashHits.push(other.id);
                    arenaLaunchBoost=.8;try{applyDamage(other,Math.round(ARENA_MOVES.dashShove*getFighterAttackDamageMultiplier(f)),f,false,'normal','forward');}finally{arenaLaunchBoost=1;}
                }
                f.dashTimer=Math.max(0,f.dashTimer-dt);
            }
            if(f.chargeFrames>0){
                if(manual){if(ctl.charge)f.chargeFrames=Math.min(ARENA_MOVES.chargeMax,f.chargeFrames+dt);else f.chargeFrames=0;}
                else if(f.aiCharge>0){f.chargeFrames+=dt;if(f.chargeFrames>=f.aiCharge){f.aiCharge=0;arenaReleaseCharge(f,f.chargeAim||'forward');}}
                else f.chargeFrames=0;
            }
            if(f.knockbackTimer<=0){f.bowled=null;f.bowlCount=0;}
            if(activeMode!=='iso'&&f.hp<f.maxHp*.35&&arenaVisualRandom()<.1)spawnParticle(f.x+(arenaVisualRandom()-.5)*f.radius,f.y-f.radius*1.6,'#6b6478',1.2,22,-.06);
            if(activeMode==='1v1'&&f.energy>=ARENA_MOVES.superEnergy&&arenaClassPowersAllowed()){
                if(!f.superReadyShown){f.superReadyShown=true;spawnFloatingText(f.x,f.y-58,'⚡ '+arenaMoveText('superReady'),'#f5b83d',15);}
            }else f.superReadyShown=false;
        }
        // Bots and chat fighters use the moves on their own.
        function arenaMovesAI(f,target){
            if(!!(f&&(f.isStreamer||f.netCtl))||!target||!autoAttackEnabled||arenaMoveLocked(f)||f.knockbackTimer>0||f.castingSkill||f.fallDrop>0)return false;
            const dx=target.x-f.x,dy=target.y-f.y,dist=Math.hypot(dx,dy),reach=f.radius*3.15,r=arenaRandom();
            if(activeMode==='iso'){
                if(f.dashCooldown>0||dist<f.radius*2.2||getIsometricArenaPosition(f).radius>.72)return false;
                if((dist>150&&r<.012)||(dist<110&&r<.005))return arenaStartDash(f,dx/dist,dy/dist);
                return false;
            }
            if(!f.onGround)return false;
            const duel=activeMode==='1v1';
            // v1.09 · Bots read the rival: a super being charged makes them roll away or guard, a charged
            // punch makes them step out, and a swing in progress makes them guard (sometimes in time for a
            // perfect guard and its counter). Guarding at random is now rare.
            const edgeRoom=f.x>STAGE_LEFT+90&&f.x<STAGE_RIGHT-90,away=-Math.sign(dx)||-f.facing;
            if(target.castingSkill&&dist<220){
                if((target.castingSkill.powerFactor||1)>1&&f.dodgeCooldown<=0&&edgeRoom&&r<(duel?.06:.03))return arenaStartDodge(f,away,0);
                if(r<(duel?.08:.03)){f.facing=dx>=0?1:-1;if(arenaStartGuard(f)){f.guardAITimer=24+arenaRandom()*24;return true;}}
            }
            if(Math.abs(dx)<reach*1.2&&Math.abs(dy)<60){
                if(target.chargeFrames>=ARENA_MOVES.chargeMin&&f.dodgeCooldown<=0&&edgeRoom&&r<(duel?.05:.025))return arenaStartDodge(f,away,0);
                if(target.attackAnimTimer>0&&r<(duel?.035:.03)){f.facing=dx>=0?1:-1;if(arenaStartGuard(f)){f.guardAITimer=10+arenaRandom()*18;return true;}}
                if(r<(duel?.002:.001)){f.facing=dx>=0?1:-1;if(arenaStartGuard(f)){f.guardAITimer=18+arenaRandom()*30;return true;}}
                if(f.hp<f.maxHp*.5&&f.dodgeCooldown<=0&&r>.996&&f.x>STAGE_LEFT+90&&f.x<STAGE_RIGHT-90)return arenaStartDodge(f,-Math.sign(dx)||-f.facing,0);
                if(target.hp<target.maxHp*.45&&f.attackCooldown<=0&&arenaRandom()<.006){
                    f.facing=dx>=0?1:-1;f.chargeAim=arenaChooseMeleeAim(f,target,reach);
                    f.aiCharge=ARENA_MOVES.chargeMin+arenaRandom()*30;f.chargeFrames=.01;f.armorHits=0;return true;
                }
            }
            return false;
        }
        // Isometric arena events every ~18 s: wind, falling floor tiles or a shrinking ring.
        const ARENA_EVENT_KINDS=['wind','holes','shrink'];
        function arenaResetEvents(){arenaEvent.kind=null;arenaEvent.timer=0;arenaEvent.warn=0;arenaEvent.clock=0;arenaEvent.holes=[];arenaEvent.scale=1;}
        function arenaHurryEvent(){if(activeMode==='iso'&&gameState==='COMBAT'&&!arenaEvent.kind)arenaEvent.clock=Math.max(arenaEvent.clock,ARENA_MOVES.eventEvery-90);}
        function arenaStartEvent(){
            const choices=ARENA_EVENT_KINDS.filter(k=>k!==arenaEvent.last);
            const kind=choices[Math.floor(arenaRandom()*choices.length)%choices.length];
            arenaEvent.kind=kind;arenaEvent.last=kind;arenaEvent.warn=ARENA_MOVES.eventWarn;arenaEvent.timer=ARENA_MOVES.eventFrames;arenaEvent.holes=[];arenaEvent.scale=1;
            if(kind==='wind'){const a=arenaRandom()*Math.PI*2;arenaEvent.windX=Math.cos(a);arenaEvent.windY=Math.sin(a);}
            if(kind==='holes'){
                const start=arenaRandom()*Math.PI*2;
                for(let i=0;i<3;i++){const a=start+i*Math.PI*2/3+(arenaRandom()-.5)*.6,d=.3+arenaRandom()*.38;
                    arenaEvent.holes.push({x:Math.cos(a)*d,y:Math.sin(a)*d,r:ARENA_MOVES.holeRadius});}
            }
            const {centerX:cx,centerY:cy,radiusY:ry}=ISOMETRIC_ARENA;
            spawnFloatingText(cx,cy-ry-26,{wind:'🌪 ',holes:'🕳 ',shrink:'⭕ '}[kind]+arenaMoveText(kind),'#f5b83d',20);
            playSound('transition');
        }
        function arenaUpdateEvents(dt){
            if(activeMode!=='iso'||gameState!=='COMBAT'||koSequenceActive){if(arenaEvent.kind||arenaEvent.clock)arenaResetEvents();return;}
            if(!arenaEvent.kind){arenaEvent.clock+=dt;if(arenaEvent.clock>=ARENA_MOVES.eventEvery)arenaStartEvent();return;}
            if(arenaEvent.warn>0){arenaEvent.warn=Math.max(0,arenaEvent.warn-dt);if(arenaEvent.warn===0&&arenaEvent.kind==='shrink')arenaEvent.scale=ARENA_MOVES.shrinkScale;return;}
            arenaEvent.timer-=dt;
            if(arenaEvent.kind==='wind')for(const f of fighters){
                if(f.eliminated||f.fallDrop>0||(f.z||0)>40||f.dashTimer>0)continue;
                f.vx+=arenaEvent.windX*ARENA_MOVES.windForce*dt;f.vy+=arenaEvent.windY*ARENA_MOVES.windForce*.78*dt;
            }
            if(arenaEvent.timer<=0){const kind=arenaEvent.last;arenaResetEvents();arenaEvent.last=kind;}
        }
        // Bots step away from a warned hole or from the ring that is about to fall.
        function arenaEventAvoid(f){
            if(!arenaEvent.kind||!!(f&&(f.isStreamer||f.netCtl))||arenaEvent.kind==='wind')return null;
            const {centerX:cx,centerY:cy,radiusX:rx,radiusY:ry}=ISOMETRIC_ARENA;
            const nx=(f.x-cx)/rx,ny=(f.y+f.radius*.85-cy)/ry;
            if(arenaEvent.kind==='shrink'){const d=Math.hypot(nx,ny);return d>ARENA_MOVES.shrinkScale-.08?[-nx/Math.max(.01,d),-ny/Math.max(.01,d)]:null;}
            for(const h of arenaEvent.holes){const hx=nx-h.x,hy=ny-h.y,d=Math.hypot(hx,hy);if(d<h.r+.1)return [hx/Math.max(.01,d),hy/Math.max(.01,d)];}
            return null;
        }
        function drawArenaEventOverlay(targetCtx,animationTime){
            if(activeMode!=='iso'||gameState!=='COMBAT'||!arenaEvent.kind)return;
            const {centerX:cx,centerY:cy,radiusX:rx,radiusY:ry}=ISOMETRIC_ARENA,u=3,warn=arenaEvent.warn>0,blink=Math.floor(animationTime/140)%2===0;
            const pit=(x,y,ax,ay)=>{const rows=Math.max(1,Math.round(ay/u));targetCtx.fillStyle='#05060c';
                for(let j=-rows;j<rows;j++){const t=(j+.5)/rows,w=Math.round(ax*Math.sqrt(Math.max(0,1-t*t))/u)*u;if(w>0)targetCtx.fillRect(Math.round((x-w)/u)*u,Math.round((y+j*u)/u)*u,w*2,u);}};
            if(arenaEvent.kind==='holes')for(const h of arenaEvent.holes){
                const x=cx+h.x*rx,y=cy+h.y*ry,ax=h.r*rx,ay=h.r*ry;
                if(warn){if(blink)ArenaRender.pixelArc(targetCtx,x,y,ax,ay,0,Math.PI*2,u,'#d9482b','#0b0a14',1);}
                else{pit(x,y,ax,ay);ArenaRender.pixelArc(targetCtx,x,y,ax,ay,Math.PI,Math.PI*2,u,'#5c4d3f');ArenaRender.pixelArc(targetCtx,x,y,ax,ay,0,Math.PI,u,'#8a7660');}
            }
            if(arenaEvent.kind==='shrink'){
                const s=ARENA_MOVES.shrinkScale;
                if(warn){if(blink)ArenaRender.pixelArc(targetCtx,cx,cy,rx*s,ry*s,0,Math.PI*2,u,'#d9482b','#0b0a14',1);}
                else{targetCtx.save();targetCtx.beginPath();targetCtx.ellipse(cx,cy,rx+2,ry+2,0,0,Math.PI*2);targetCtx.ellipse(cx,cy,rx*s,ry*s,0,0,Math.PI*2);
                    targetCtx.fillStyle='rgba(5,6,12,0.82)';targetCtx.fill('evenodd');targetCtx.restore();
                    ArenaRender.pixelArc(targetCtx,cx,cy,rx*s,ry*s,0,Math.PI*2,u,'#d9482b','#0b0a14');}
            }
            if(arenaEvent.kind==='wind'&&!warn){
                const a=targetCtx.globalAlpha;targetCtx.globalAlpha=a*.55;targetCtx.fillStyle='#fff4d6';
                for(let i=0;i<22;i++){
                    const span=rx*2.2,base=((i*137.5+animationTime*.25)%span),x=cx-rx*1.1+(arenaEvent.windX>=0?base:span-base),y=cy-ry*1.05+((i*61)%(ry*2.1))+arenaEvent.windY*base*.3;
                    targetCtx.fillRect(Math.round(x/u)*u,Math.round(y/u)*u,u*(4+i%4),u);
                }
                targetCtx.globalAlpha=a;
            }
            if(warn){const t=Math.ceil(arenaEvent.warn/60);targetCtx.font='400 22px "Jersey 15",system-ui,sans-serif';targetCtx.textAlign='center';
                targetCtx.fillStyle='#0b0a14';targetCtx.fillText(String(t),cx+2,cy-ry-2);targetCtx.fillStyle='#f5b83d';targetCtx.fillText(String(t),cx,cy-ry-4);}
        }
        // Fighter overlays for the new moves, in square pixel blocks like the rest of the art.
        function drawArenaMoveOverlay(targetCtx,f,drawX,bodyY,headTop,r,animationTime,ink){
            if(f.guarding){
                const color=(f.guardMeter??100)<30?'#d9482b':f.guardFlash>0?'#fff4d6':'#5fd8c4',side=f.facing>=0?0:Math.PI;
                ArenaRender.pixelArc(targetCtx,drawX,bodyY,r*1.35,r*1.7,side-Math.PI/2,side+Math.PI/2,2,color,ink);
                const w=Math.round(r*1.6),fill=Math.round(w*Math.max(0,Math.min(100,f.guardMeter??100))/100),x=Math.round(drawX-w/2),y=Math.round(headTop-10);
                targetCtx.fillStyle='#0b0a14';targetCtx.fillRect(x-1,y-1,w+2,5);targetCtx.fillStyle=color;targetCtx.fillRect(x,y,fill,3);
            }
            if(f.dizzyTimer>0)for(let k=0;k<3;k++){
                const a=animationTime/220+k*Math.PI*2/3,x=Math.round((drawX+Math.cos(a)*r*.9)/2)*2,y=Math.round((headTop-6+Math.sin(a)*r*.25)/2)*2;
                targetCtx.fillStyle='#0b0a14';targetCtx.fillRect(x-4,y-1,10,4);targetCtx.fillRect(x-1,y-4,4,10);
                targetCtx.fillStyle='#f5b83d';targetCtx.fillRect(x-3,y,8,2);targetCtx.fillRect(x,y-3,2,8);
            }
            if(f.chargeFrames>=ARENA_MOVES.chargeMin){
                const pct=Math.min(1,(f.chargeFrames-ARENA_MOVES.chargeMin)/(ARENA_MOVES.chargeMax-ARENA_MOVES.chargeMin)),lit=1+Math.floor(pct*3),fx=Math.round(drawX+f.facing*r*1.3);
                for(let k=0;k<4;k++){const y=Math.round(bodyY+r*.6-k*r*.45);targetCtx.fillStyle='#0b0a14';targetCtx.fillRect(fx-4,y-4,8,8);targetCtx.fillStyle=k<lit?(pct>=1&&Math.floor(animationTime/90)%2?'#fff4d6':'#f5b83d'):'#5c4d3f';targetCtx.fillRect(fx-3,y-3,6,6);}
            }
        }
        function drawArenaMoveTrail(targetCtx,f,drawX,drawY,r,pose){
            if(!(f.dodgeTimer>0||f.dashTimer>0)||!ArenaRender.drawPixelFighter)return;
            const vx=f.dashTimer>0?f.dashDX*ARENA_MOVES.dashSpeed:f.dodgeVX||0,vy=f.dashTimer>0?f.dashDY*ARENA_MOVES.dashSpeed*.78:(f.dodgeAir?f.dodgeVY||0:0);
            const a=targetCtx.globalAlpha;
            for(const [step,alpha] of [[2,.32],[4,.16]]){
                targetCtx.globalAlpha=a*alpha;
                ArenaRender.drawPixelFighter(targetCtx,{x:drawX-vx*step,y:drawY+r-vy*step,r,archetype:f.archetypeKey,state:pose.state,frame:pose.frame,facing:f.facing,streamer:f.isStreamer,
                    skin:typeof arenaFighterSkin==='function'?arenaFighterSkin(f):0,look:typeof arenaFighterLook==='function'?arenaFighterLook(f):0});
            }
            targetCtx.globalAlpha=a;
        }
        const ARENA_MOVE_WORDS=['guardBreak','counter','charged','chain','bowling','superReady','super','wind','holes','shrink','dodge','hits','justBlock'];
        const ARENA_MOVE_COPY=Object.freeze({
            es:['¡GUARDIA ROTA!','¡CONTRA!','¡REMATE CARGADO!','¡REMATE!','¡BOLOS!','SÚPER LISTO','¡SÚPER!','¡VIENTO!','¡DERRUMBE!','¡LA ARENA SE ACHICA!','¡ESQUIVA!','GOLPES','¡BLOQUEO JUSTO!'],
            en:['GUARD BROKEN!','COUNTER!','CHARGED FINISHER!','FINISHER!','STRIKE!','SUPER READY','SUPER!','WIND!','CAVE-IN!','THE ARENA SHRINKS!','DODGE!','HITS','JUST BLOCK!'],
            fr:['GARDE BRISÉE !','CONTRE !','COUP CHARGÉ !','COUP FINAL !','STRIKE !','SUPER PRÊT','SUPER !','VENT !','EFFONDREMENT !','L’ARÈNE RÉTRÉCIT !','ESQUIVE !','COUPS','BLOCAGE PARFAIT !'],
            de:['DECKUNG GEBROCHEN!','KONTER!','AUFGELADENER SCHLAG!','FINISHER!','STRIKE!','SUPER BEREIT','SUPER!','WIND!','EINSTURZ!','DIE ARENA SCHRUMPFT!','AUSGEWICHEN!','TREFFER','PERFEKT GEBLOCKT!'],
            zh:['防御被破！','反击！','蓄力终结！','终结技！','全中！','超必杀就绪','超必杀！','狂风！','塌陷！','竞技场缩小！','闪避！','连击','精准防御！'],
            ja:['ガードブレイク！','カウンター！','チャージ決め技！','決め技！','ストライク！','スーパー準備完了','スーパー！','強風！','崩落！','アリーナが縮む！','回避！','ヒット','ジャストガード！'],
            pt:['GUARDA QUEBRADA!','CONTRA-ATAQUE!','GOLPE CARREGADO!','GOLPE FINAL!','STRIKE!','SUPER PRONTO','SUPER!','VENTO!','DESMORONAMENTO!','A ARENA ENCOLHE!','ESQUIVA!','GOLPES','BLOQUEIO EXATO!'],
            it:['GUARDIA ROTTA!','CONTRATTACCO!','COLPO CARICATO!','COLPO FINALE!','STRIKE!','SUPER PRONTO','SUPER!','VENTO!','CROLLO!','L’ARENA SI RESTRINGE!','SCHIVATA!','COLPI','PARATA PERFETTA!']
        });
        function arenaMoveText(key){return (ARENA_MOVE_COPY[currentLanguage]||ARENA_MOVE_COPY.es)[ARENA_MOVE_WORDS.indexOf(key)]||key;}

        // v1.12 · Real hit zones on the platforms (Smash and 1v1). The body is the drawing: head to feet (3 radii tall),
        // lying flat when down. A strike is a thick line from the body to the tip of the fist, foot or blade, in the
        // direction of the drawing. A hit lands when that line touches the rival's body, never by distance alone.
        const ARENA_STRIKE_REACH=2.08;// radii; the same for every class: measured, a longer blade alone won 2 of 3 duels
        const ARENA_STRIKES=Object.freeze({forward:[-.15,-1.15,1,-1.25,.55],back:[.15,-.95,-1,-.8,.55],up:[.1,-1.4,.12,-3.35,.75],down:[0,.35,.95,.7,.5],airDown:[0,0,.1,2.05,.65],
            upForward:[0,-1.1,.86,-2.7,.6],downForward:[0,-.35,.9,.65,.55],airDownForward:[0,-.2,.88,1.5,.55],upBack:[0,-1.1,-.86,-2.7,.6],downBack:[0,-.2,-.88,1.5,.55]});
        function arenaHurtBox(f){
            const r=f.radius||17.5;
            if(f.downTimer>0)return {left:f.x-r*1.35,right:f.x+r*1.35,top:f.y+r*.15,bottom:f.y+r};
            if(f.dodgeTimer>0&&!f.dodgeAir)return {left:f.x-r*.7,right:f.x+r*.7,top:f.y-r*1.4,bottom:f.y+r};
            return {left:f.x-r*.62,right:f.x+r*.62,top:f.y-r*1.95,bottom:f.y+r};
        }
        // The line of a strike in world units: start, end and thickness.
        function arenaStrikeLine(f,aim,scale=1){
            const r=17.5*Math.max(1,(f.radius||17.5)/17.5),air=!f.onGround,key=air&&aim==='down'?'airDown':air&&aim==='downForward'?'airDownForward':ARENA_STRIKES[aim]?aim:'forward';
            const [x0,y0,x1,y1,w]=ARENA_STRIKES[key],reach=ARENA_STRIKE_REACH*scale,side=f.facing<0?-1:1;
            // x1 of a sideways strike is a share of the reach; a vertical one keeps its own length.
            return {x0:f.x+side*x0*r,y0:f.y+y0*r,x1:f.x+side*x1*(Math.abs(x1)>.5?reach:1)*r,y1:f.y+y1*r*(Math.abs(y1)>2?scale:1),w:w*r};
        }
        function arenaStrikeTouches(f,target,aim,scale=1){
            const line=arenaStrikeLine(f,aim,scale),box=arenaHurtBox(target);
            for(let i=0;i<=8;i++){
                const t=i/8,x=line.x0+(line.x1-line.x0)*t,y=line.y0+(line.y1-line.y0)*t;
                const dx=x<box.left?box.left-x:x>box.right?x-box.right:0,dy=y<box.top?box.top-y:y>box.bottom?y-box.bottom:0;
                if(dx*dx+dy*dy<=line.w*line.w)return true;
            }
            return false;
        }
        // Backward strikes in the air push like their mirror: which side is decided by where the rival is.
        function arenaDamageAim(aim){return aim==='upBack'?'upForward':aim==='downBack'?'downForward':aim==='back'?'forward':aim;}
        // v1.12 · What a hit looks like. Each one throws its streaks in the direction of the strike, bigger as the chain
        // goes on; the finisher adds a star, a shock ring, a beam and speed lines, and holds the picture for a moment.
        const ARENA_COMBO_COLORS=Object.freeze(['#fff4d6','#fff4d6','#ffe08a','#ffd166','#f5b83d','#f08a2a','#ff6b3d','#d9482b']);
        const ARENA_AIM_ANGLE=Object.freeze({forward:0,back:0,up:-Math.PI/2,down:Math.PI/2,upForward:-Math.PI/4,downForward:Math.PI/4,upBack:-Math.PI/4,downBack:Math.PI/4});
        function arenaAddComboFx(kind,x,y,angle,step,color){
            const life=kind==='finish'?34:kind==='block'?16:12;
            addActiveEffect({type:'comboFx',kind,x,y,angle,step,color,timer:life,maxTimer:life});
        }
        function arenaComboImpact(attacker,target,aim,finisher,charged,damage){
            const step=finisher?ARENA_COMBO.hits:Math.max(1,attacker.chainCount||1),dir=target.x>=attacker.x?1:-1,base=ARENA_AIM_ANGLE[aim]||0;
            attacker.comboDamage=(step===1?0:attacker.comboDamage||0)+damage;
            if(fighters.length>24&&!finisher)return;
            const angle=dir>0?base:Math.PI-base,x=target.x-dir*target.radius*.5,y=target.y-(target.z||0)-target.radius*(aim==='down'||aim==='downForward'?.1:.8);
            arenaAddComboFx(finisher||charged?'finish':'hit',x,y,angle,step,ARENA_COMBO_COLORS[step-1]);
            if(!finisher)return;
            arenaComboLabel(attacker,target,ARENA_COMBO.hits,attacker.comboDamage);
            playSound('crit');if(typeof arenaBotMoment==='function')arenaBotMoment('combo',attacker,target);
            if(arenaDuelActive()){arenaDuelHitstop=Math.max(arenaDuelHitstop,ARENA_COMBO.finishFreeze);skyFlashTimer=Math.max(skyFlashTimer,10);skyFlashColor='#f5b83d';screenShake=Math.max(screenShake,15);}
            else if(attacker.isStreamer||target.isStreamer||fighters.length<=8){attacker.hitlag=Math.max(attacker.hitlag||0,14);target.hitlag=Math.max(target.hitlag||0,14);screenShake=Math.max(screenShake,11);}
        }

        function getIsometricArenaPosition(fighter) {
            // The ellipse supports the visible foot/shadow point, not the head or jump height.
            const dx = fighter.x - ISOMETRIC_ARENA.centerX;
            const dy = fighter.y + fighter.radius * 0.85 - ISOMETRIC_ARENA.centerY;
            const radius = Math.hypot(dx / ISOMETRIC_ARENA.radiusX, dy / ISOMETRIC_ARENA.radiusY);
            const distance = Math.hypot(dx, dy);
            // v0.72 arena events: a smaller ring or open floor tiles also count as outside.
            const event = typeof arenaEvent !== 'undefined' && arenaEvent.kind && arenaEvent.warn <= 0 ? arenaEvent : null;
            const scale = event && event.kind === 'shrink' ? event.scale : 1;
            const scaled = radius / scale;
            if (scaled <= 1 + 1e-9 && event && event.kind === 'holes') {
                const nx = dx / ISOMETRIC_ARENA.radiusX, ny = dy / ISOMETRIC_ARENA.radiusY;
                if (event.holes.some(h => Math.hypot(nx - h.x, ny - h.y) < h.r))
                    return {dx, dy, radius:1.02, distance, outside:true, outsideDistance:16, hole:true};
            }
            const outside = scaled > 1 + 1e-9; // Floating-point tolerance, less than a millionth of a pixel.
            return {dx, dy, radius:scaled, distance, outside,
                outsideDistance: outside ? distance * (1 - 1 / scaled) : 0};
        }

        function performIsometricJump(fighter, returnToArena = false) {
            if (!fighter || fighter.eliminated || fighter.castingSkill || fighter.doubleJumpCooldown > 0
                || fighter.z < -ISOMETRIC_ARENA.rescueDepth) return false;
            const position = getIsometricArenaPosition(fighter);
            const grounded = !position.outside && fighter.z === 0 && fighter.vz <= 0;
            if (grounded) fighter.jumpsLeft = fighter.maxJumps;
            else fighter.jumpsLeft = Math.min(1, fighter.jumpsLeft); // Stepping off uses the ground jump.
            if (fighter.jumpsLeft <= 0) return false;
            fighter.jumpsLeft--;
            fighter.onGround = false;
            fighter.vz = grounded ? ISOMETRIC_ARENA.jumpSpeed : ISOMETRIC_ARENA.rescueSpeed;
            fighter.doubleJumpCooldown = grounded ? 8 : 22;
            if (!grounded && (position.outside || fighter.fallDrop > 0)) {
                fighter.recoveryJumpUsed = true;
                fighter.edgeRecoveryPending = false;
                if (returnToArena && position.outside) {
                    const distance = Math.max(1, position.distance);
                    fighter.vx = -position.dx / distance * ISOMETRIC_ARENA.returnSpeed;
                    fighter.vy = -position.dy / distance * ISOMETRIC_ARENA.returnSpeed;
                    fighter.facing = fighter.vx >= 0 ? 1 : -1;
                    fighter.knockbackTimer = Math.min(fighter.knockbackTimer, SPECTATOR_RECOVERY.recoveryKnockbackFrames);
                }
            }
            if(!(fighter&&!fighter.isStreamer&&typeof arenaPlayGameActive==='function'&&arenaPlayGameActive()))playSound(grounded ? 'jump' : 'doublejump');
            addActiveEffect({type:'doubleJump', x:fighter.x, y:fighter.y, color:fighter.color, timer:22, maxTimer:22});
            return true;
        }

        function tryIsometricSpectatorRecovery(fighter) {
            if (!isSpectatorLaunchRecoverable(fighter)) return false;
            const position = getIsometricArenaPosition(fighter);
            if (!position.outside) return false;
            // If an upward launch is already far outside, rescue before the fall.
            if (fighter.vz > 0 && position.outsideDistance < 32) return false;
            if (fighter.z >= 0 && position.outsideDistance < 8 && fighter.knockbackTimer > 6) return false;
            return performIsometricJump(fighter, true);
        }

        function updateIsometricFloor(fighter, dt) {
            const position = getIsometricArenaPosition(fighter);
            const previousHeight = fighter.z;
            fighter.z += fighter.vz * dt;
            fighter.vz -= ISOMETRIC_ARENA.gravity * dt;
            if (!position.outside && previousHeight >= 0 && fighter.z <= 0) {
                // Only a real landing from above restores support and jump charges.
                fighter.z = 0; fighter.vz = 0; fighter.fallDrop = 0; fighter.ringOutTimer = 0;
                fighter.onGround = true; fighter.jumpsLeft = fighter.maxJumps;
                fighter.doubleJumpCooldown = 0;
                fighter.recoveryJumpUsed = false; fighter.extraRecoveryUsed = false;
                fighter.edgeRecoveryPending = false;
                return false;
            }
            fighter.onGround = false;
            if (position.outside) {
                fighter.jumpsLeft = Math.min(1, fighter.jumpsLeft);
                fighter.edgeRecoveryPending = true;
            }
            if ((position.outside || fighter.z < 0) && fighter.ringOutTimer <= 0) {
                fighter.ringOutTimer = ISOMETRIC_ARENA.maxAirFrames;
            }
            if (fighter.ringOutTimer > 0) fighter.ringOutTimer -= dt;
            fighter.fallDrop = Math.max(0, -fighter.z);
            if (fighter.fallDrop > 0) fighter.castingSkill = null;
            // No invisible floor or safe walking below the rim. A jump must clear the floor.
            return fighter.fallDrop >= ISOMETRIC_ARENA.deathDepth
                || (fighter.ringOutTimer <= 0 && (position.outside || fighter.z < 0));
        }

        function trySpectatorEdgeRecovery(fighter, floorY) {
            if (!isSpectatorLaunchRecoverable(fighter) || fighter.doubleJumpCooldown > 0) return false;
            const distanceBeyondLeft = STAGE_LEFT - fighter.x;
            const distanceBeyondRight = fighter.x - STAGE_RIGHT;
            const exceededDistance = Math.max(distanceBeyondLeft, distanceBeyondRight) > SPECTATOR_RECOVERY_DISTANCE;
            if (!exceededDistance) return false;
            if (fighter.y > floorY + SPECTATOR_RECOVERY.maximumLateHeight) return false;
            // Wait for the apex unless already well outside the stage.
            if (fighter.vy < -1 && fighter.y + fighter.radius < floorY - 20
                && Math.max(distanceBeyondLeft, distanceBeyondRight) < SPECTATOR_RECOVERY_DISTANCE * 1.5) return false;
            const escapingLeft = distanceBeyondLeft > 0;
            const escapingRight = distanceBeyondRight > 0;
            const outward = (escapingLeft && fighter.vx <= -SPECTATOR_RECOVERY.minimumOutwardSpeed)
                || (escapingRight && fighter.vx >= SPECTATOR_RECOVERY.minimumOutwardSpeed);
            if (!outward && fighter.knockbackTimer <= 0 && fighter.vy < 0) return false;

            // Falling off spends the ground jump, not the air charge.
            // No extra jump is granted if the fighter already spent both.
            if (fighter.jumpsLeft <= 0) return false;
            fighter.jumpsLeft = Math.min(1, fighter.jumpsLeft);
            const recovered = performFighterJump(fighter, true, true);
            if (!recovered) return false;
            fighter.recoveryJumpUsed = true;
            fighter.edgeRecoveryPending = false;
            fighter.knockbackTimer = Math.min(fighter.knockbackTimer, SPECTATOR_RECOVERY.recoveryKnockbackFrames);
            return true;
        }

        function performFighterJump(f, isDoubleJump = false, targetCenterOverride = false) {
            // v0.91 · Salto while hanging from the ledge is the ledge jump.
            if (f.ledgeHang && typeof arenaLedgeAction === 'function') return arenaLedgeAction(f, 'jump');
            if (f.ledgeClimb > 0) return false;
            if (f.jumpsLeft <= 0) return false;
            f.onGround = false; f.launchFly = false; f.comboFloat = 0;
            f.jumpsLeft--;
            const phys = typeof ARENA_SMASH_PHYS !== 'undefined' ? ARENA_SMASH_PHYS : {jumpV:9.4, doubleV:10.4, rescueV:10.4, shortWindow:0};
            const jumpCtl = typeof arenaHumanCtl === 'function' ? arenaHumanCtl(f) : null;
            const hold = jumpCtl ? jumpCtl.jump : (typeof arenaJumpHold !== 'undefined' ? arenaJumpHold : null);
            const holdTracked = !!hold && hold.tracked && arenaSimulationTick - hold.tick <= 3; if (hold) hold.tracked = false;

            if (isDoubleJump) {
                if(!(f&&!f.isStreamer&&typeof arenaPlayGameActive==='function'&&arenaPlayGameActive()))playSound('doublejump');
                // v0.97 · The double jump goes as high as the ground jump; the rescue off the stage keeps its v0.96 lift.
                const rescue = targetCenterOverride || f.x < STAGE_LEFT + 15 || f.x > STAGE_RIGHT - 15;
                f.vy = -(rescue ? phys.rescueV : phys.doubleV);
                f.rescueRise = rescue; f.jumpCut = 0;
                f.doubleJumpCooldown = 22;

                // If recovering from off-stage abyss, steer strongly toward the center of the arena
                if (rescue) {
                    const dirToCenter = f.x < WORLD_W * 0.5 ? 1 : -1;
                    f.vx = dirToCenter * 9.7;
                    f.facing = dirToCenter;
                } else {
                    f.vx = f.facing * 4.5;
                }

                // Spawn Double Jump Wing Shockwave Ring
                addActiveEffect({
                    type: 'doubleJump',
                    x: f.x,
                    y: f.y + f.radius,
                    color: f.color,
                    timer: 22,
                    maxTimer: 22
                });
                for (let i = 0; i < 10; i++) {
                    spawnParticle(f.x + (arenaVisualRandom() - 0.5) * 24, f.y + f.radius, '#a89478', 3.2, 20, 0.04);
                }
                spawnFloatingText(f.x, f.y - 34, '🪽', '#f5b83d', 18);
            } else {
                f.vy = -phys.jumpV;
                // A tap is a short hop: letting go of Salto in the first frames cuts the rise.
                f.jumpCut = (jumpCtl || (f.isStreamer && streamerManualControl)) && holdTracked ? phys.shortWindow : 0;
                f.rescueRise = false;
                f.doubleJumpCooldown = 16;
                for (let i = 0; i < 5; i++) {
                    spawnParticle(f.x, f.y + f.radius, '#8a7660', 2.2, 14, 0.05);
                }
            }
            return true;
        }

        function arenaEntryLocked(isStreamer = false) {
            return gameState === 'VICTORY' || koSequenceActive
                || (gameState === 'COMBAT' && (activeMode === '1v1'
                    || (rejoinRuleMode === 'timed' && matchTimeSeconds <= 0 && !isStreamer)));
        }

        function addOrBoostFighter(username, platformKey = 'tiktok', isStreamer = false, preferredClassKey = null, silentBanner = false) {
            if (!isStreamer) username = normalizeChatUsername(username);
            platformKey = Object.prototype.hasOwnProperty.call(PLATFORMS, platformKey) ? platformKey : 'tiktok';
            // Duel admission is closed; outside it, only timed/lives rules restrict re-entry.
            if (arenaEntryLocked(isStreamer)) {
                if (isStreamer) updateStreamerJoinButton();
                return null;
            }
            const alreadyRegistered = fighters.some(f => f.platformKey === platformKey
                && f.name.toLocaleLowerCase() === String(username).toLocaleLowerCase());
            // The configured capacity includes Prota and eliminated registered slots.
            // Existing identities keep their slot; no new body bypasses the operator limit.
            if (!alreadyRegistered && fighters.length >= getArenaPlayerLimit()) {
                if (isStreamer) {
                    // Prota has first right to an unused place, without ever
                    // displacing a real, active viewer or allowing 129 bodies.
                    const slot = fighters.findIndex(f => !f.isStreamer && f.eliminated)
                        !== -1 ? fighters.findIndex(f => !f.isStreamer && f.eliminated)
                        : fighters.findIndex(f => !f.isStreamer && isBuiltInSpectatorBot(f.name));
                    if (slot >= 0) {
                        const displaced = fighters.splice(slot, 1)[0];
                        if (manualSpectatorFighter === displaced) manualSpectatorFighter = null;
                        totalParticipants = fighters.reduce((sum, fighter) => sum + (fighter.coopCount || 1), 0);
                    }
                }
                if (fighters.length >= getArenaPlayerLimit()) {
                    if (!silentBanner) appendChatMessage('@ArenaSystem', platformKey,
                        `⛔ ${arenaCombatRuleText('fullCapacity')} (${fighters.length}/${getArenaPlayerLimit()}).`, 'normal');
                    return null;
                }
            }
            if (!preferredClassKey && !isStreamer) {
                preferredClassKey = BOT_PROFILE_BY_HANDLE.get(username.toLocaleLowerCase())?.classKey || null;
            }
            // Viewer profile remembers class/identity across rounds. Explicit class choices replace it.
            let profile = null;
            if (!isStreamer) {
                profile = rememberViewerProfile(username, platformKey, preferredClassKey, !!preferredClassKey);
                if (!preferredClassKey && profile?.archetypeKey) preferredClassKey = profile.archetypeKey;
            }
            // Free entry never consumes limited lives or expires on the match timer.
            // All admission sources share this logic; the final 1v1 remains closed.
            // Identity is platform-scoped: the same handle on two platforms is a different profile.
            const identityPlatform = Object.prototype.hasOwnProperty.call(PLATFORMS, platformKey) ? platformKey : 'tiktok';
            const normalizedIdentity = String(username ?? '').trim().toLocaleLowerCase();
            const existing = fighters.find(f => f.platformKey === identityPlatform && f.name.toLocaleLowerCase() === normalizedIdentity);

            if (existing) {
                // CASE A: Fighter is currently ALIVE in the arena -> a repeated !jugar is a small support boost.
                if (!existing.eliminated) {
                    if(!arenaSocialPowersAllowed())return existing;
                    existing.hp = Math.min(existing.maxHp, existing.hp + 35);
                    existing.energy = Math.min(100, existing.energy + 35);
                    existing.likesReceived += 1;
                    spawnFloatingText(existing.x, existing.y - 35, '¡BOOST +HP!', '#4ade80', 14);

                    return existing;
                }

                // CASE B: A fallen viewer tries !jugar under the lives rule.
                if (!isStreamer && rejoinRuleMode === '3_lives' && (existing.permanentlyOut || existing.joinsUsed >= MAX_OPPORTUNITIES)) {
                    existing.permanentlyOut = true;
                    existing.blockedAttempts += 1;
                    playSound('blocked');
                    const warnX = Math.max(140, Math.min(WORLD_W - 140, existing.x || WORLD_W * 0.5));
                    const warnY = WORLD_H * 0.35;
                    spawnFloatingText(warnX, warnY, `🚫 ${getFighterDisplayName(existing)}: ${MAX_OPPORTUNITIES}/${MAX_OPPORTUNITIES} VIDAS AGOTADAS`, '#f43f5e', 16);
                    appendChatMessage('@SistemaArena', existing.platformKey,
                        `🚫 ${getFighterDisplayName(existing)} agotó sus ${MAX_OPPORTUNITIES} ${MAX_OPPORTUNITIES === 1 ? 'vida' : 'vidas'}. No puede reingresar hasta la siguiente partida.`, 'gift');
                    showDualBanner(`🚫 RE-INGRESO BLOQUEADO: ${getFighterDisplayName(existing).toUpperCase()}`,
                        `Ya agotó sus ${MAX_OPPORTUNITIES} ${MAX_OPPORTUNITIES === 1 ? 'vida' : 'vidas'}. Debe esperar a la siguiente partida.`);

                    return null;
                }

                // Allowed to re-enter: lives count entries, while hp is the character's damage health.
                existing.joinsUsed += 1;
                if(!arenaFighterIsBot(existing))bumpArenaReport('rejoins');
                ArenaCore.resetLife(existing,{energy:65,protection:arenaSocialPowersAllowed()});
                if(existing.isStreamer)updateTouchControlsVisibility();
                arrangeFightersForCurrentState(existing);
                evaluateArenaMode(silentBanner);
                for (let i = 0; i < 18; i++) spawnParticle(existing.x, existing.y, existing.color, 4.5, 30);
                const oppTag = rejoinRuleMode === '3_lives'
                    ? (existing.joinsUsed === MAX_OPPORTUNITIES ? `🔴 ¡ÚLTIMA VIDA (${MAX_OPPORTUNITIES}/${MAX_OPPORTUNITIES})!` : `❤️ VIDA ${existing.joinsUsed}/${MAX_OPPORTUNITIES}`)
                    : `♾️ REINGRESO #${existing.joinsUsed}`;
                spawnFloatingText(existing.x, existing.y - 42, `🔄 ¡RE-INGRESÓ! ${oppTag}`, '#00f3ff', 15);
                appendFighterCommand(existing, '!jugar', 'rejoin');
                if (!silentBanner) {
                    playSound('powerup');
                    showDualBanner(`🔄 ¡${getFighterDisplayName(existing).toUpperCase()} RE-INGRESÓ A LA ARENA!`,
                        rejoinRuleMode === '3_lives'
                            ? `Vida ${existing.joinsUsed} de ${MAX_OPPORTUNITIES} ${existing.joinsUsed === MAX_OPPORTUNITIES ? '• ¡ÚLTIMA VIDA!' : ''}`
                            : `Reingreso ilimitado #${existing.joinsUsed} · ${rejoinRuleMode === 'free' ? 'Entrada libre' : 'Por tiempo'}`);
                }
                refreshArenaRosterUI();
                if (!arenaRosterBatchDepth && typeof arenaNarrateJoin === 'function') arenaNarrateJoin(existing, true);
                return existing;
            }

            // Hard cap already validated above; never merge overflow into a stronger fighter.
            // Below the cap, the sender gets their own fighter with their remembered/selected class.
            const f = new Fighter(username, platformKey, isStreamer, preferredClassKey);
            fighters.push(f);
            if (!isStreamer) rememberViewerProfile(username, platformKey, f.preferredArchetypeKey, false);
            // Silent presets suppress banners, never the operator's command history.
            appendFighterCommand(f, '!jugar', 'join');
            totalParticipants = fighters.reduce((acc, item) => acc + item.coopCount, 0);
            evaluateArenaMode(silentBanner);
            arrangeFightersForCurrentState(f);
            for (let i = 0; i < 14; i++) spawnParticle(f.x, f.y, f.color, 4, 28);
            const firstJoinLabel = gameState === 'LOBBY'
                ? `¡INSCRITO (1/${MAX_OPPORTUNITIES})!`
                : (rejoinRuleMode === '3_lives' ? `¡ENTRÓ (1/${MAX_OPPORTUNITIES})!` : '¡ENTRÓ A PELEAR!');
            // v1.06.1 · Jugar has no chat to join from, so the stream's sign-up tag stays off the phone game.
            if (!arenaPlayGameActive()) spawnFloatingText(f.x, f.y - 38, firstJoinLabel, f.color, 14);
            if (!silentBanner) playSound('powerup');
            refreshArenaRosterUI();
            // v1.14 · The narrator greets whoever joins; loading a whole roster at once is not a join.
            if (!arenaRosterBatchDepth && typeof arenaNarrateJoin === 'function') arenaNarrateJoin(f);
            return f;
        }

        function positionFighterOnIsometricArena(fighter, index, count, maxRadius = 0.82) {
            // Golden-angle spiral spreads all 128 possible fighters across the arena ellipse.
            const angle = index * (Math.PI * (3 - Math.sqrt(5)));
            const radial = Math.sqrt((index + 0.5) / Math.max(1, count));
            fighter.x = ISOMETRIC_ARENA.centerX + Math.cos(angle) * ISOMETRIC_ARENA.radiusX * maxRadius * radial;
            fighter.y = ISOMETRIC_ARENA.centerY + Math.sin(angle) * ISOMETRIC_ARENA.radiusY * maxRadius * radial - fighter.radius * 0.85;
            fighter.z = 0;
            fighter.facing = fighter.x <= WORLD_W * 0.5 ? 1 : -1;
        }

        function arrangeFightersForCurrentState(newFighter = null) {
            const groundY = WORLD_H * 0.79;

            if (gameState === 'LOBBY') {
                const count = fighters.length;
                fighters.forEach((f, idx) => {
                    if (activeMode === 'iso' && count >= 9) {
                        // Arrange in a 2.5D elliptical coliseum formation in Lobby when >= 9 players
                        positionFighterOnIsometricArena(f, idx, count);
                    } else {
                        const slotPct = count === 1 ? 0.5 : 0.15 + (idx / Math.max(1, count - 1)) * 0.70;
                        f.x = WORLD_W * slotPct;
                        f.y = groundY - f.radius;
                        f.z = 0;
                        f.facing = idx % 2 === 0 ? 1 : -1;
                    }
                    f.vx = 0;
                    f.vy = 0;
                });
            } else if (newFighter) {
                if (activeMode === 'iso') {
                    // Safe randomized spawn inside the circular floor, never beyond its rim.
                    const angle = arenaRandom() * Math.PI * 2;
                    const r = Math.sqrt(arenaRandom()) * 0.72;
                    newFighter.x = ISOMETRIC_ARENA.centerX + Math.cos(angle) * ISOMETRIC_ARENA.radiusX * r;
                    newFighter.y = ISOMETRIC_ARENA.centerY + Math.sin(angle) * ISOMETRIC_ARENA.radiusY * r - newFighter.radius * 0.85;
                } else {
                    newFighter.x = WORLD_W * (0.18 + arenaRandom() * 0.64);
                    newFighter.y = groundY - 60;
                }
            }
        }

        // Instant Scenario Preset Helper to Test Automatic 1v1 (2), Smash (5), Iso (11), or Co-op (20)
        function applyPlayerCountPreset(targetCount) {
            // Simulator presets use curated names and can never create a 129th body.
            targetCount = Math.max(0, Math.min(getArenaPlayerLimit(), Math.trunc(Number(targetCount) || 0)));
            const resumeCombat=gameState==='COMBAT';
            // Loading a scenario replaces the roster explicitly. Populate its lobby
            // before restoring combat, independently of the old duel admission lock.
            gameState='LOBBY';
            arenaRoundRevision++;
            arenaRoundClockTicks=0;arenaAudienceQueue.length=0;arenaNextQueueTick=arenaSimulationTick;if(typeof arenaDuelHitstop!=='undefined'){arenaDuelHitstop=0;arenaDuelSparks.length=0;}
            koSequenceActive = false;
            slowMoFactor = 1;
            if (gameState === 'VICTORY') gameState = 'LOBBY';
            currentWinner = null;
            activeEffects = []; particles = []; floatingTexts = []; confetti = []; arenaFx.length = 0;
            screenShake = 0; skyFlashTimer = 0;
            document.querySelectorAll('.fighter-speech-bubble').forEach(node => node.remove());
            fighters = [];
            totalParticipants = 0;
            document.getElementById('hudCoopBadge16').classList.add('hidden');
            document.getElementById('hudCoopBadge9').classList.add('hidden');

            const platforms = ['tiktok', 'twitch', 'youtube', 'kick', 'facebook'];
            withArenaRosterBatch(() => {
                for (const [index, bot] of BOT_ROSTER.slice(0, targetCount).entries()) {
                    addOrBoostFighter(bot.name, platforms[index % platforms.length], false, bot.classKey, true);
                }
            });

            if(resumeCombat)gameState='COMBAT';
            if (gameState === 'COMBAT') {
                // Re-space fighters cleanly for the new automatic mode
                const groundY = WORLD_H * 0.79;
                fighters.forEach((f, idx) => {
                    f.jumpsLeft = 2;
                    f.vz = 0;
                    if (activeMode === '1v1' && fighters.length === 2) {
                        f.x = idx === 0 ? WORLD_W * 0.32 : WORLD_W * 0.68;
                        f.y = groundY - f.radius;
                        f.facing = idx === 0 ? 1 : -1;
                    } else if (activeMode === 'iso') {
                        positionFighterOnIsometricArena(f, idx, fighters.length);
                    } else {
                        const spread = 0.22 + (idx / Math.max(1, fighters.length - 1)) * 0.56;
                        f.x = WORLD_W * spread;
                        f.y = groundY - f.radius - (idx % 2) * 50;
                    }
                });
            } else {
                arrangeFightersForCurrentState();
            }

            updatePhaseUI();
            playSound('powerup');
            showDualBanner(
                `⚡ ESCALADO AUTOMÁTICO (${targetCount} VIVOS)`,
                activeMode === '1v1'
                    ? 'Modo 1 vs 1 Duelo Final + Doble Salto activado'
                    : (activeMode === 'smash' ? 'Modo Smash Plataformas (8–3 Vivos) + Doble Salto activado' : 'Modo Arena Isométrica 2.5D (9+ Vivos) activado — Al caer a 8 cambiará a Smash')
            );
        }

        // Helper button to test dynamic mode transitions as players fall (9 -> 8 Iso to Smash, 3 -> 2 Smash to 1v1)
        function eliminateOneRivalForTest() {
            if (gameState === 'LOBBY') {
                startCombatFromLobby();
            }
            if (gameState !== 'COMBAT' || koSequenceActive) return;

            const alive = fighters.filter(f => !f.eliminated);
            if (alive.length <= 1) return;

            // Pick a non-streamer victim if possible so the Streamer stays alive to experience transitions
            const candidates = alive.filter(f => !f.isStreamer);
            const victim = candidates.length > 0 ? candidates[candidates.length - 1] : alive[alive.length - 1];
            const killer = alive.find(f => f.id !== victim.id) || alive[0];

            spawnFloatingText(victim.x, victim.y - 40, '💥 ¡ELIMINADO!', '#f43f5e', 17);
            handleFighterKO(victim, killer);
        }

        // Test helper: simulates !jugar for a fallen player and validates life limits.
        function simulateFallenRejoinForTest() {
            if (gameState === 'LOBBY') {
                startCombatFromLobby();
            }
            // Prefer a fallen fighter who can return; otherwise demonstrate the blocked re-entry state.
            const fallenWithLives = fighters.filter(f => f.eliminated && !f.permanentlyOut);
            const fallenBlocked = fighters.filter(f => f.eliminated && f.permanentlyOut);

            let candidate = fallenWithLives[0] || fallenBlocked[0];
            if (!candidate) {
                // If nobody is currently fallen, KO one rival first so the user sees the full cycle immediately
                eliminateOneRivalForTest();
                candidate = fighters.find(f => f.eliminated);
            }
            if (candidate) {
                processChatCommand(candidate.name, candidate.platformKey || 'tiktok', '!jugar', null, true);
            }
        }

        // Test helper: advances the currently configured match clock for quick testing.
        function fastForwardMatchTimer(secondsToSkip = 15) {
            if (rejoinRuleMode !== 'timed') {
                updateRuleSpecificSettings();
                return;
            }
            if (gameState === 'LOBBY') {
                startCombatFromLobby();
                return;
            }
            if (gameState !== 'COMBAT') return;

            matchTimeSeconds = Math.max(2, matchTimeSeconds - secondsToSkip);
            updateCombatTimerDisplay();
            playSound('powerup');
            spawnFloatingText(WORLD_W * 0.5, WORLD_H * 0.32, `⏩ RELOJ ADELANTADO (${matchTimeSeconds}s restantes)`, '#38bdf8', 15);
        }

        /*************************************************************************
         * 4. GAME STATE TRANSITIONS & 100% AUTOMATIC MODE ENGINE
         *************************************************************************/
        function ensureMinimumLobbyRoster() {
            // espectador seeds are a fallback only; real/simulated viewer profiles take precedence.
            const fallbackSeeds = [
                { name: '@DarkNinja_TT', platformKey: 'tiktok', classKey: 'ninja' },
                { name: '@GokuLatam99', platformKey: 'youtube', classKey: 'kame' }
            ];
            for (const seed of fallbackSeeds) {
                if (fighters.filter(f => !f.eliminated).length >= 2) break;
                const exists = fighters.some(f => f.platformKey === seed.platformKey && f.name.toLocaleLowerCase() === seed.name.toLocaleLowerCase());
                if (!exists) addOrBoostFighter(seed.name, seed.platformKey, false, seed.classKey, true);
            }
            // v0.67: every round starts with 12 fighters (or the number chosen on the phone); the bots fill whatever the audience has not.
            // v1.14 · In the show without audience the lobby fills up little by little instead.
            const target = typeof arenaShowActive === 'function' && arenaShowActive() ? ARENA_SHOW.open : Math.min(getArenaPlayerLimit(), arenaChosenFighters ?? ARENA_START_DEFAULTS.fighters);
            const platforms = ['tiktok', 'twitch', 'youtube', 'kick', 'facebook'];
            for (const [index, bot] of BOT_ROSTER.entries()) {
                if (fighters.length >= target) break;
                const taken = fighters.some(f => f.name.toLocaleLowerCase() === bot.name.toLocaleLowerCase());
                if (!taken) addOrBoostFighter(bot.name, platforms[index % platforms.length], false, bot.classKey, true);
            }
        }

        function openLobby(clearFighters = false) {
            const champion = currentWinner || arenaRoundResult?.winner || arenaLobbyChampion;
            arenaLobbyChampion = champion ? {
                name:champion.name,platformKey:champion.platformKey,isStreamer:!!champion.isStreamer,
                joinedByTikTok:!!champion.joinedByTikTok,
                archetypeKey:champion.archetypeKey,preferredArchetypeKey:champion.preferredArchetypeKey,
                coopCount:champion.coopCount||1
            } : null;
            arenaRoundRevision++;
            arenaRoundClockTicks=0;arenaAudienceQueue.length=0;arenaNextQueueTick=arenaSimulationTick;if(typeof arenaDuelHitstop!=='undefined'){arenaDuelHitstop=0;arenaDuelSparks.length=0;}
            currentWinner=pendingArenaResult=arenaRoundResult=arenaVictoryActor=null;
            gameState = 'LOBBY';
            koSequenceActive = false;
            slowMoFactor = 1.0;
            lobbyCountdown = arenaEngage.lobbySeconds;
            confetti = [];
            activeEffects = [];
            eliminationOrder = [];

            if (clearFighters) {
                fighters = [];
                totalParticipants = 0;
                if (arenaLobbyChampion) {
                    // Keep the champion's character and class even with "new lobby".
                    const title = arenaLobbyChampion;
                    const retained = new Fighter(title.name,title.platformKey,title.isStreamer,
                        title.preferredArchetypeKey||title.archetypeKey);
                    retained.coopCount=title.coopCount;
                    retained.joinedByTikTok=!!title.joinedByTikTok;
                    fighters.push(retained);
                    totalParticipants=retained.coopCount;
                }
                document.getElementById('hudCoopBadge16')?.classList.add('hidden');
                document.getElementById('hudCoopBadge9')?.classList.add('hidden');
                // Saved profiles keep class preferences; admission belongs to this round.
                ensureMinimumLobbyRoster();
                manualSpectatorFighter = null; // Roster replaced; reattach from the identity key below.
                if (manualSpectatorIdentity) {
                    manualSpectatorFighter = fighters.find(f => viewerIdentityKey(f.name, f.platformKey) === manualSpectatorIdentity) || null;
                }
            } else {
                if (typeof openArenaShow === 'function') openArenaShow();
                fighters.forEach(f => {
                    ArenaCore.resetLife(f,{round:true});
                });
                if(arenaLobbyChampion) {
                    const index=fighters.findIndex(f=>f.name===arenaLobbyChampion.name&&f.platformKey===arenaLobbyChampion.platformKey);
                    if(index>0)fighters.unshift(fighters.splice(index,1)[0]);
                }
                ensureMinimumLobbyRoster();
            }

            trimArenaRosterToLimit();
            evaluateArenaMode(true);
            arrangeFightersForCurrentState();
            refreshArenaCombatRuleControls();
            updateRuleLabels();
            updatePhaseUI();

            updateStreamerJoinButton();
            resetArenaRoundMod();prepareArenaVote();saveArenaSession();renderArenaHypeBar();
        }

        function startCombatFromLobby() {
            arenaRoundRevision++;
            arenaRoundClockTicks=0;arenaAudienceQueue.length=0;arenaNextQueueTick=arenaSimulationTick;if(typeof arenaDuelHitstop!=='undefined'){arenaDuelHitstop=0;arenaDuelSparks.length=0;}
            pendingMeleeAttacks.length=0;specialCastHits.clear();
            if(typeof arenaResetEvents!=='undefined')arenaResetEvents(); // a new round never inherits wind, holes or a smaller floor
            trimArenaRosterToLimit();
            currentWinner=pendingArenaResult=arenaRoundResult=arenaVictoryActor=null;
            if (fighters.length < 2) {
                triggerQuickJoin();
            }
            if (fighters.length < 2) {
                addOrBoostFighter('@ArenaBot', 'tiktok', false, 'ninja', true);
            }

            lastMatchRoster=fighters.map(ArenaCore.rosterEntry);

            gameState = 'COMBAT';
            arenaBotRoundTick=arenaSimulationTick;arenaBotQueue.length=0;
            startArenaShowRound();arenaNarrateStart();arenaHostGo();
            for(let i=0,bots=fighters.filter(arenaFighterIsBot);i<2&&bots.length;i++)arenaBotMoment('start',bots.splice(Math.floor(arenaVisualRandom()*bots.length)%bots.length,1)[0]);
            // v0.69: start protection for your fighter in Jugar ahora (shown with the usual shield).
            arenaPlayGraceUntil = arenaPlayGameActive() ? arenaSimulationTick + ARENA_PLAY_GRACE_TICKS : 0;
            if (arenaPlayGraceUntil) for (const f of fighters) if (!!(f&&(f.isStreamer||f.netCtl))) f.immunityTimer = Math.max(f.immunityTimer || 0, ARENA_PLAY_GRACE_TICKS);
            koSequenceActive = false;
            slowMoFactor = 1.0;
            matchTimeSeconds = matchDurationSeconds;
            eliminationOrder = [];

            evaluateArenaMode(true);
            const groundY = WORLD_H * 0.79;
            // v0.62: in Jugar ahora the player starts in the middle, never beside the abyss.
            const spawnSlots = fighters.map((f, idx) => idx);
            if (arenaPlayGameActive()) {
                const streamerIdx = fighters.findIndex(f => f.isStreamer);
                // In the round 9+ arena, slot 0 is the crowded centre and the last slots touch the abyss; start in between.
                const middle = activeMode === 'iso' ? Math.floor(fighters.length * 0.3) : Math.floor((fighters.length - 1) / 2);
                if (streamerIdx >= 0 && streamerIdx !== middle) { spawnSlots[streamerIdx] = middle; spawnSlots[middle] = streamerIdx; }
            }

            fighters.forEach((f, idx) => {
                ArenaCore.resetLife(f,{round:true});
                f.attackCooldown=3+arenaRandom()*3;
                f.aiSpecialCooldown=150+arenaRandom()*90;

                if (activeMode === '1v1' && fighters.length === 2) {
                    f.x = idx === 0 ? WORLD_W * 0.32 : WORLD_W * 0.68;
                    f.y = groundY - f.radius;
                    f.facing = idx === 0 ? 1 : -1;
                } else if (activeMode === 'iso') {
                    positionFighterOnIsometricArena(f, spawnSlots[idx], fighters.length);
                } else {
                    const slot = spawnSlots[idx];
                    const spread = 0.22 + (slot / Math.max(1, fighters.length - 1)) * 0.56;
                    f.x = WORLD_W * spread;
                    f.y = groundY - f.radius - (slot % 2) * 50;
                }
            });

            // v1.09 · Everyone starts the round with 3 s of the usual protection (hits count 35 %), so no one
            // who just joined is knocked out in the first seconds of a crowded round. Set after resetLife, which clears it.
            for (const f of fighters) f.immunityTimer = Math.max(f.immunityTimer || 0, ARENA_ROUND_START_GUARD_TICKS);
            // Round hooks run after resetLife so vote energy and the tap-bar rain stick (v0.51).
            advanceArenaSeasonRound();bumpArenaReport('rounds');
            for(const f of fighters){addArenaSessionPoints(f,20,'rounds');ensureArenaTeam(f);}
            applyArenaVoteResult();applyArenaPendingSurprises();renderArenaHypeBar();renderArenaCommunityHud();
            if(arenaEngage.hype&&arenaHype.value>=arenaHype.goal)fireArenaHype();
            updatePhaseUI();
            playSound('start');
            showDualBanner('⚔️ GO!', 'GO!', 'start');
        }

        function rematchSamePlayers() {
            const roster=(fighters.length?fighters.map(ArenaCore.rosterEntry):lastMatchRoster).slice(0,getArenaPlayerLimit());
            arenaRoundRevision++;
            arenaRoundClockTicks=0;arenaAudienceQueue.length=0;arenaNextQueueTick=arenaSimulationTick;if(typeof arenaDuelHitstop!=='undefined'){arenaDuelHitstop=0;arenaDuelSparks.length=0;}
            gameState='LOBBY';koSequenceActive=false;slowMoFactor=1;
            currentWinner=pendingArenaResult=arenaRoundResult=arenaVictoryActor=null;
            fighters=[];totalParticipants=0;eliminationOrder=[];
            particles.length=floatingTexts.length=activeEffects.length=arenaFx.length=0;
            withArenaRosterBatch(()=>{for(const entry of roster){const f=addOrBoostFighter(entry.name,entry.platformKey,entry.isStreamer,entry.archetypeKey,true);if(f)f.coopCount=entry.coopCount;}});
            ensureMinimumLobbyRoster();
            manualSpectatorFighter=manualSpectatorIdentity?fighters.find(f=>viewerIdentityKey(f.name,f.platformKey)===manualSpectatorIdentity)||null:null;
            startCombatFromLobby();updateStreamerJoinButton();
        }

        function triggerVictoryScreen(winner,result=pendingArenaResult) {
            arenaRoundResult=result||ArenaCore.result(fighters,winner,{eliminations:eliminationOrder});
            pendingArenaResult=null;currentWinner=arenaRoundResult.winner;
            gameState='VICTORY';koSequenceActive=false;slowMoFactor=1;victoryCountdown=arenaEngage.victorySeconds;
            activeEffects.length=particles.length=floatingTexts.length=arenaFx.length=0;
            arenaVictoryActor=currentWinner?{...currentWinner,eliminated:false,hp:Math.max(1,currentWinner.hp),x:WORLD_W*.5,y:WORLD_H*.76,
                vx:0,vy:0,z:0,vz:0,fallDrop:0,ringOutTimer:0,castingSkill:null,shieldTimer:0,shieldHP:0,hurtTimer:0,attackAnimTimer:0,knockbackTimer:0}:null;
            playSound('victory');
            recordArenaWinner(currentWinner);arenaHostWinner(currentWinner);
            // v1.13 · The winner celebrates and two of the others answer.
            arenaBotQueue.length=0;if(currentWinner)arenaBotMoment('win',fighters.find(f=>f.id===currentWinner.id));
            for(const f of fighters.filter(f=>arenaFighterIsBot(f)&&f.id!==currentWinner?.id).sort(()=>arenaVisualRandom()-.5).slice(0,2))if(currentWinner)arenaBotMoment('lose',f);
            for(const sfx of ['16','9']) {
                document.getElementById('victoryHeading'+sfx).textContent=currentWinner?'¡CAMPEÓN DE LA ARENA!':'¡EMPATE EN LA ARENA!';
                document.getElementById('victoryWinnerName'+sfx).textContent=currentWinner?getFighterDisplayName(currentWinner):arenaResultText('draw');
                document.getElementById('victoryWinnerPlatform'+sfx).textContent=currentWinner?(arenaFighterIsBot(currentWinner)?'🤖 '+arenaEngageText('bot'):currentWinner.platform.icon+' '+currentWinner.platform.name)+' • '+getFighterClassTitle(currentWinner):arenaResultText('help');
                document.getElementById('victoryStatKills'+sfx).textContent=currentWinner?currentWinner.kills:0;
                document.getElementById('victoryStatDamage'+sfx).textContent=currentWinner?Math.round(currentWinner.damageDealt):0;
                document.getElementById('victoryStatLikes'+sfx).textContent='❤️ '+(currentWinner?currentWinner.likesReceived:0);
            }
            const runners=currentWinner?arenaRoundResult.podium.slice(1):arenaRoundResult.podium.slice(0,2);
            const runnersMarkup=runners.map((f,i)=>
                '<div class="arena-victory-runner" data-podium-id="'+escapeHTML(String(f.id))+'">'+
                (currentWinner?(i?'🥉':'🥈'):'🏅')+' <strong>'+escapeHTML(getFighterDisplayName(f))+'</strong>'+
                '<small>'+Number(f.kills)+' K.O. · '+Math.round(f.damageDealt)+' daño</small></div>'
            ).join('');
            renderArenaVictorySession(currentWinner);
            for (const sfx of ['16','9']) {
                document.getElementById('victoryRunnersUp'+sfx).innerHTML=runnersMarkup;
                document.getElementById('victoryCountdownText'+sfx).textContent=countdownsEnabled?`${victoryCountdown}s`:'∞';
            }
            confetti=[];const colors=['#f5b83d','#d9482b','#5fd8c4','#86c06a','#fff4d6'];
            for(let i=0;i<85;i++)confetti.push({x:arenaVisualRandom()*WORLD_W,y:arenaVisualRandom()*WORLD_H-WORLD_H,vy:1.8+arenaVisualRandom()*2.5,vx:(arenaVisualRandom()-.5)*1.6,size:5+arenaVisualRandom()*5,color:colors[Math.floor(arenaVisualRandom()*colors.length)],angle:arenaVisualRandom()*Math.PI*2,spin:(arenaVisualRandom()-.5)*.15});
            updatePhaseUI();
            if(typeof arenaGameOnResult==='function')arenaGameOnResult(arenaRoundResult);
        }

        function updatePhaseUI() {
            const headerBadge = document.getElementById('headerStateBadge');
            syncArenaGuidePhase();renderArenaHypeBar();renderArenaCommunityHud();

            ['16', '9'].forEach(sfx => {
                document.getElementById(`lobbyOverlay${sfx}`).classList.toggle('hidden', gameState !== 'LOBBY');
                const championLabel = document.getElementById(`lobbyChampion${sfx}`);
                if (championLabel) {
                    championLabel.classList.toggle('hidden', gameState!=='LOBBY'||!arenaLobbyChampion);
                    writeArenaHudText(championLabel,arenaLobbyChampion?`🏆 Campeón anterior: ${arenaLobbyChampion.isStreamer?protagonistLabel():arenaLobbyChampion.name}`:'');
                }
                document.getElementById(`victoryOverlay${sfx}`).classList.toggle('hidden', gameState !== 'VICTORY');
                if (gameState !== 'COMBAT') document.getElementById(`arenaStartSplash${sfx}`)?.classList.add('hidden');
                if (!koSequenceActive) document.getElementById(`koSlowMoOverlay${sfx}`).classList.add('hidden');

                const timerLabel = document.getElementById(`hudTimerLabel${sfx}`);
                const timerPanel = timerLabel ? timerLabel.closest('.hud-glass') : null;
                const modeTitle = document.getElementById(`hudModeTitle${sfx}`);
                const modeIcon = document.getElementById(`hudModeIcon${sfx}`);
                const bars1v1 = document.getElementById(`hud1v1Bars${sfx}`);
                const isLobby = gameState === 'LOBBY';
                // The lobby overlay already shows mode, countdown and rule. Keep live player counts visible.
                if (timerPanel) timerPanel.classList.toggle('hidden', isLobby);
                if (modeTitle) modeTitle.classList.toggle('hidden', isLobby);
                if (modeIcon) modeIcon.classList.toggle('hidden', isLobby);

                if (gameState === 'LOBBY') {
                    timerLabel.textContent = 'Auto-Inicio';
                    bars1v1.classList.add('hidden');
                } else if (gameState === 'COMBAT') {
                    timerLabel.textContent = rejoinRuleMode === 'timed' ? uiCopy('timerRemaining') : uiCopy('timerUnlimited');
                    bars1v1.classList.toggle('hidden', activeMode !== '1v1');
                } else if (gameState === 'VICTORY') {
                    timerLabel.textContent = 'Nuevo Lobby';
                    bars1v1.classList.add('hidden');
                }
            });

            if (gameState === 'LOBBY') {
                headerBadge.className = 'px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 rounded-full flex items-center gap-1';
                headerBadge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping"></span> LOBBY ABIERTO';
            } else if (gameState === 'COMBAT') {
                headerBadge.className = 'px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest bg-rose-500/20 text-rose-400 border border-rose-500/40 rounded-full flex items-center gap-1';
                headerBadge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span> EN COMBATE';
            } else if (gameState === 'VICTORY') {
                headerBadge.className = 'px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full flex items-center gap-1';
                headerBadge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> VICTORIA';
            }
            updateStreamerJoinButton();
            if (gameState === 'COMBAT') updateCombatTimerDisplay();
            updateTouchControlsVisibility();
        }

        // 100% Automatic Mode Selection Based Strictly on ALIVE Players During Combat (9+ = Iso, 8..3 = Smash, 2 = 1v1)
        function evaluateArenaMode(silent = false) {
            const prevMode = activeMode;
            const aliveFighters = fighters.filter(f => !f.eliminated);
            const countForMode = gameState === 'LOBBY'
                ? fighters.length
                : aliveFighters.length + arenaPlayReturning();

            if (countForMode <= 2) {
                activeMode = '1v1';
            } else if (countForMode <= 8) {
                activeMode = 'smash';
            } else {
                activeMode = 'iso';
            }

            // Admission batches still update mode/physics immediately, then refresh
            // the HUD and controls once with the completed roster.
            if (arenaRosterBatchDepth) return;

            // Update Top Auto-Mode Pipeline Badges
            const b1v1 = document.getElementById('autoBadge-1v1');
            const bSmash = document.getElementById('autoBadge-smash');
            const bIso = document.getElementById('autoBadge-iso');

            const inactiveClass = 'px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all border border-transparent text-slate-400 flex items-center gap-1';
            let activeBadge, activeBadgeClass;

            let modeIcon = '⚡';
            let modeTitle16 = '';
            let modeTitle9 = '';

            if (activeMode === '1v1') {
                activeBadge = b1v1;
                activeBadgeClass = 'px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold transition-all bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30 flex items-center gap-1';
                modeIcon = '🥊';
                modeTitle16 = 'Duelo';
                modeTitle9 = 'Duelo';
            } else if (activeMode === 'smash') {
                activeBadge = bSmash;
                activeBadgeClass = 'px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold transition-all bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/30 flex items-center gap-1';
                modeIcon = '⚡';
                modeTitle16 = 'Smash';
                modeTitle9 = 'Smash';
            } else {
                activeBadge = bIso;
                activeBadgeClass = 'px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold transition-all bg-purple-500 text-white shadow-md shadow-purple-500/30 flex items-center gap-1';
                modeIcon = '🏟️';
                modeTitle16 = 'Arena';
                modeTitle9 = 'Arena';
            }

            for (const badge of [b1v1, bSmash, bIso]) {
                const className = badge === activeBadge ? activeBadgeClass : inactiveClass;
                if (badge.className !== className) badge.className = className;
            }
            // Update Both 16:9 and 9:16 Perimeter HUDs
            for (const [suffix, title] of [['16', modeTitle16], ['9', modeTitle9]]) {
                writeArenaHudText(document.getElementById(`hudModeIcon${suffix}`), modeIcon);
                writeArenaLocalizedHudText(document.getElementById(`hudModeTitle${suffix}`), title);
                writeArenaLocalizedHudText(document.getElementById(`lobbyDetectedMode${suffix}`), `${modeIcon} ${title}`);
            }

            const aliveCount = aliveFighters.length;
            const topHearts = document.getElementById('topHearts');
            writeArenaHudText(topHearts, String(fighters.reduce((sum, fighter) => sum + (Number(fighter.likesReceived) || 0), 0)));
            writeArenaHudText(document.getElementById('hudFighterCount16'), totalParticipants > fighters.length ? `${aliveCount}/${fighters.length} (${totalParticipants})` : `${aliveCount}/${fighters.length}`);
            writeArenaHudText(document.getElementById('topActivePlayers'), String(aliveCount));
            // v0.73: both captures show the same count with the same label (Vivos).
            writeArenaHudText(document.getElementById('hudFighterCount9'), totalParticipants > fighters.length ? `${aliveCount}/${fighters.length} (${totalParticipants})` : `${aliveCount}/${fighters.length}`);

            if (gameState === 'COMBAT') {
                document.getElementById('hud1v1Bars16').classList.toggle('hidden', activeMode !== '1v1');
                document.getElementById('hud1v1Bars9').classList.toggle('hidden', activeMode !== '1v1');
            }

            // Handle Dynamic Mid-Match or Lobby Mode Transitions!
            if (prevMode !== activeMode) {
                if (gameState === 'COMBAT' && aliveCount >= 2) {
                    triggerMidMatchModeTransition(prevMode, activeMode, aliveFighters);
                } else if (!silent && fighters.length >= 2) {
                    if (activeMode === 'smash') {
                        showDualBanner('⚡ ESCALADO AUTOMÁTICO: MODO SMASH', `3 a 8 Jugadores (${fighters.length}) ➔ Plataformas y Doble Salto listos`);
                    } else if (activeMode === 'iso') {
                        showDualBanner('🏟️ ESCALADO AUTOMÁTICO: ARENA ISOMÉTRICA', `9+ Jugadores (${fighters.length}) ➔ Coliseo 2.5D activado`);
                    }
                    if (gameState === 'LOBBY') arrangeFightersForCurrentState();
                }
            }
        }

        // Safely transitions surviving fighters when the Arena morphs mid-fight (Iso -> Smash at 8 alive, Smash -> 1v1 at 2 alive)
        function triggerMidMatchModeTransition(fromMode, toMode, aliveFighters) {
            keys.jumpPressed = false;
            for (const f of aliveFighters || []) if (f.netCtl) f.netCtl.keys.jumpPressed = false;
            playSound('transition');
            screenShake = 14;
            skyFlashTimer = 14;
            skyFlashColor = toMode === '1v1' ? '#ffbe0b' : '#00f3ff';
            if (toMode === '1v1' && typeof arenaHostDuel === 'function') arenaHostDuel((aliveFighters || []).filter(f => !f.eliminated));
            // v1.13 · The two finalists speak to each other; when few are left, one of them says so.
            if (typeof arenaBotMoment === 'function') {
                const left = (aliveFighters || []).filter(f => !f.eliminated);
                if (toMode === '1v1') left.forEach((f, i) => arenaBotMoment('duel', f, left[1 - i] || null));
                else if (toMode === 'smash' && left.length) arenaBotMoment('few', left[Math.floor(arenaVisualRandom() * left.length) % left.length]);
            }

            // Brief cinematic slow-motion so viewers appreciate the arena transformation
            if (!koSequenceActive) {
                slowMoFactor = 0.38;
                setTimeout(() => {
                    if (!koSequenceActive) slowMoFactor = 1.0;
                }, 1100);
            }

            const groundY = WORLD_H * 0.79;
            // v0.93 · Smash and the duel keep the sides from the arena: whoever was further left starts further left.
            const sideRank = new Map(aliveFighters.slice().sort((a, b) => (a.x - b.x) || (a.y - b.y)).map((f, rank) => [f, rank]));
            aliveFighters.forEach((f, order) => {
                const idx = toMode === 'iso' ? order : sideRank.get(f);
                f.z = 0;
                f.vz = 0;
                f.ringOutTimer = 0;
                f.fallDrop = 0;
                f.jumpsLeft = 2;
                f.doubleJumpCooldown = 0;
                f.recoveryJumpUsed = false;
                f.extraRecoveryUsed = false;
                f.edgeRecoveryPending = false;
                f.onGround = false;
                // v0.78 · Rule "Vida llena al cambiar de modo": survivors start the new mode with full health.
                if (arenaCombatRules.modeHeal === 'full' && !f.eliminated) f.hp = f.maxHp;
                f.shieldTimer = Math.max(f.shieldTimer, 95); // Brief transition protection
                f.shieldHP = Math.min(180, (f.shieldHP || 0) + 35);

                if (toMode === '1v1' && aliveFighters.length === 2) {
                    f.x = idx === 0 ? WORLD_W * 0.33 : WORLD_W * 0.67;
                    f.y = groundY - f.radius - 35;
                    f.vx = 0;
                    f.vy = -5.5;
                    f.facing = idx === 0 ? 1 : -1;
                } else if (toMode === 'smash') {
                    const span = STAGE_RIGHT - STAGE_LEFT - 90;
                    const step = aliveFighters.length > 1 ? span / (aliveFighters.length - 1) : 0;
                    f.x = (STAGE_LEFT + 45) + idx * step;
                    f.y = groundY - f.radius - 45 - (idx % 2) * 35;
                    f.vx = 0;
                    f.vy = -6.2;
                    f.facing = f.x <= WORLD_W * 0.5 ? 1 : -1;
                } else if (toMode === 'iso') {
                    positionFighterOnIsometricArena(f, idx, aliveFighters.length);
                    f.vx = 0;
                    f.vy = 0;
                }

                addActiveEffect({
                    type: 'doubleJump',
                    x: f.x,
                    y: f.y,
                    color: toMode === '1v1' ? '#ffbe0b' : '#00f3ff',
                    timer: 28,
                    maxTimer: 28
                });
            });

            if (toMode === 'smash') {
                showDualBanner(
                    `⚡ ¡QUEDAN ${aliveFighters.length} VIVOS! CAMBIO A SMASH`,
                    `¡Escenario de Plataformas + Bordes de Abismo + DOBLE SALTO activados!`
                );
                addKillFeed(`⚡ ¡${aliveFighters.length} Vivos! Arena cambia a SMASH PLATAFORMAS`);
            } else if (toMode === '1v1') {
                const p1Name = aliveFighters[0] ? aliveFighters[0].name : 'P1';
                const p2Name = aliveFighters[1] ? aliveFighters[1].name : 'P2';
                showDualBanner(
                    `🥊 ¡ÚLTIMOS 2 EN PIE! DUELO FINAL 1 VS 1`,
                    `${p1Name} vs ${p2Name} • ¡Doble Salto y Bordes Activos!`
                );
                addKillFeed(`🥊 ¡Duelo Final 1 vs 1: ${p1Name} vs ${p2Name}!`);
            } else if (toMode === 'iso') {
                showDualBanner(
                    `🏟️ ¡${aliveFighters.length} JUGADORES! ARENA ISOMÉTRICA 2.5D`,
                    `¡Coliseo abierto activado para ${aliveFighters.length} luchadores!`
                );
            }
        }

        // Presentation events are separate from combat events. Only phase changes of the
        // highest priority may interrupt play; routine mode changes update the HUD instead.
        const arenaGoSplashTimers=new Map();
        function showDualBanner(title, subtitle, priority = 'routine') {
            if (!['start', 'final', 'victory', 'premium'].includes(priority)) return;
            if (priority === 'start') {
                // Unboxed, large and exactly centered in each capture. Does not
                // consume the top HUD space or change the gameplay camera.
                for (const sfx of ['16','9']) {
                    const banner=document.getElementById(`epicBanner${sfx}`);
                    banner?.classList.add('hidden');
                    const splash=document.getElementById(`arenaStartSplash${sfx}`);
                    if (!splash) continue;
                    clearTimeout(arenaGoSplashTimers.get(sfx));
                    splash.classList.remove('hidden');
                    const text=splash.querySelector('span');
                    if (text) {text.style.animation='none';void text.offsetWidth;text.style.animation='';}
                    arenaGoSplashTimers.set(sfx,setTimeout(()=>{
                        splash.classList.add('hidden');arenaGoSplashTimers.delete(sfx);
                    },1600));
                }
                return;
            }
            ['16', '9'].forEach(sfx => {
                const banner = document.getElementById(`epicBanner${sfx}`);
                document.getElementById(`epicBannerTitle${sfx}`).textContent = localizeText(title, currentLanguage);
                document.getElementById(`epicBannerSub${sfx}`).textContent = localizeText(subtitle, currentLanguage);
                banner.classList.remove('hidden');
                setTimeout(() => banner.classList.add('hidden'), 3800);
            });
        }

        /*************************************************************************
         * 5. SLOWER COMBAT MECHANICS, WIND-UP SKILLS & FINAL K.O. SLOW-MO
         *************************************************************************/
        // Resolve basic attack intents together, after physics, to detect
        // reciprocal strikes on the same simulation step before applying damage.
        const pendingMeleeAttacks=[];
        // Fighter powers that reached a target this tick: target id -> caster ids.
        // A basic aimed back at that caster loses the clash (the special wins).
        const specialCastHits=new Map();
        let arenaSpecialCaster=null;
        function arenaChooseMeleeAim(attacker,target,reach){
            const dx=target.x-attacker.x,dy=target.y-attacker.y;
            const ax=Math.abs(dx),ay=Math.abs(dy);
            if(activeMode!=='iso'&&typeof arenaStrikeTouches==='function'){
                // A bot picks the direction that really reaches; the last hit of its chain also chooses where to send the rival.
                const aims=attacker.onGround?['forward','upForward','up','downForward','down']:['forward','back','upForward','downForward','up','down','upBack','downBack'];
                const reaching=aims.filter(aim=>arenaStrikeTouches(attacker,target,aim));
                if(reaching.length){
                    if(attacker.chainTarget===target.id&&(attacker.chainCount||0)>=arenaComboHits()-1&&reaching.includes('upForward')&&arenaRandom()<.3)return 'upForward';
                    return reaching[0];
                }
            }
            if(activeMode!=='iso'&&attacker.onGround===false&&Math.sign(dx)===-attacker.facing&&ax>attacker.radius*.8&&ay<58)return 'back';
            // Diagonal only when the target sits in the 45° lane on the side the fighter faces.
            if(activeMode!=='iso'&&Math.sign(dx)===attacker.facing&&ax>attacker.radius*.5&&ay>attacker.radius*.6
                &&ay>ax*.55&&ax>ay*.55&&Math.hypot(dx,dy)<reach*1.35)return dy<0?'upForward':'downForward';
            return ax<reach*.85&&ay>attacker.radius*.6&&ay<reach*1.65
                ?(dy<0?'up':'down'):'forward';
        }
        function arenaGroundBounceTargets(attacker,primaryTarget,reach){
            const floorY=WORLD_H*.79;
            const groundImpact=activeMode==='iso'
                ?attacker.z<=10&&attacker.fallDrop<=0
                :attacker.x>=STAGE_LEFT&&attacker.x<=STAGE_RIGHT
                    &&floorY-(attacker.y+attacker.radius)>=-12
                    &&floorY-(attacker.y+attacker.radius)<=reach;
            if(!groundImpact)return [];
            const closest=[null,null],distance=[Infinity,Infinity];
            // A direct downward victim already counts toward that side's one-hit cap.
            if(primaryTarget&&Math.abs(primaryTarget.x-attacker.x)>=attacker.radius*.7)
                distance[primaryTarget.x<attacker.x?0:1]=0;
            for(const other of fighters){
                if(other===primaryTarget||!canFighterAttack(attacker,other))continue;
                const dx=other.x-attacker.x,side=dx<0?0:1;
                if(Math.abs(dx)<attacker.radius*.7||Math.abs(dx)>reach*3.1)continue;
                const grounded=activeMode==='iso'
                    ?other.z<=10&&Math.abs(other.y-attacker.y)<=reach
                    :(other.onGround||Math.abs(other.y+other.radius-floorY)<=10)
                        &&Math.abs(other.y+other.radius-floorY)<=14;
                if(grounded&&Math.abs(dx)<distance[side]){
                    closest[side]=other;distance[side]=Math.abs(dx);
                }
            }
            return closest.filter(Boolean);
        }
        // v0.85 · "2 golpes", "3 golpes"... over the rival while a combo builds up.
        function arenaComboLabel(attacker,target,n,total=0){
            if(n<2||fighters.length>24)return;
            // v1.06.1 · The count replaces its own previous number instead of stacking «2 golpes», «3 golpes»...
            const shownTexts=typeof floatingTexts!=='undefined'?floatingTexts:null;
            if(shownTexts)for(let i=shownTexts.length-1;i>=0;i--)if(shownTexts[i].comboFor===target)shownTexts.splice(i,1);
            spawnFloatingText(target.x,total?target.y+target.radius*2.4:target.y-54,(total?'¡COMBO ×'+n+'!  −'+Math.round(total):n+' '+(typeof arenaMoveText==='function'?arenaMoveText('hits'):'golpes')),typeof ARENA_COMBO_COLORS!=='undefined'?ARENA_COMBO_COLORS[Math.min(7,n-1)]:'#fff4d6',total?24:11+n*1.3);
            const shown=shownTexts&&shownTexts[shownTexts.length-1];
            if(shown&&shown.x===target.x)shown.comboFor=target;
        }
        function performMeleeAttack(attacker,requestedAim='forward',opts=null){
            if(attacker&&attacker.isStreamer&&(attacker.hitlag>0||(attacker.hitlagAim&&attacker.attackCooldown>0))&&gameState==='COMBAT'){
                attacker.hitlagAim=requestedAim;attacker.hitlagAimUntil=arenaSimulationTick+(attacker.hitlag||0)+ARENA_SMASH_PHYS.bufferFrames;return false;
            }
            if(!attacker||attacker.eliminated||attacker.fallDrop>0||gameState!=='COMBAT'
                ||koSequenceActive||attacker.attackCooldown>0||attacker.castingSkill||(typeof arenaMoveLocked==='function'&&arenaMoveLocked(attacker)))return false;
            if(attacker.ledgeHang&&typeof arenaLedgeAction==='function')return arenaLedgeAction(attacker,'attack');
            if(attacker.ledgeClimb>0)return false;
            // v0.91 · On the platforms the air hits have their own moves; 'back' is the back kick.
            const air=activeMode!=='iso'&&!attacker.onGround&&!(attacker.fallDrop>0);
            const aim=air&&['back','upBack','downBack'].includes(requestedAim)?requestedAim:arenaAttackAim(requestedAim);attacker.lastAttackAim=aim;
            attacker.attackCooldown=attacker.berserkTimer>0?4:arenaComboOn&&attacker.chainCount>0&&arenaSimulationTick-(attacker.chainAt||-999)<=ARENA_MOVES.chainWindow?ARENA_COMBO.cooldown:6;
            attacker.attackAnimTimer=8;
            const baseReach=(attacker.radius*2.75)*(attacker.berserkTimer>0?1.25:1)*(opts?.reach||1);
            // v0.77 · Reach counts the rival's body: a bigger rival is hit at its edge.
            // Only a rival almost inside the attacker is hit from behind, iso included.
            const target=findPreferredCombatTarget(attacker,other=>{
                if(activeMode!=='iso')return arenaStrikeTouches(attacker,other,aim,(attacker.berserkTimer>0?1.25:1)*(opts?.reach||1));
                const dx=other.x-attacker.x,dy=other.y-attacker.y;
                const reach=baseReach+Math.max(0,(other.radius||17.5)-17.5);
                const forward=Math.sign(dx)===attacker.facing||Math.abs(dx)<attacker.radius*.8;
                if(aim==='back')return Math.sign(dx)===-attacker.facing&&Math.abs(dx)<=reach*1.05&&Math.abs(dy)<58;
                if(aim==='up'||aim==='down'){
                    const vertical=aim==='up'?-dy:dy;
                    return vertical>attacker.radius*.6&&vertical<reach*1.65
                        &&Math.abs(dx)<Math.max(36,reach*.85);
                }
                if(aim==='upForward'||aim==='downForward'){
                    // 45° lane toward the facing side: distance along it and width across it.
                    const ux=attacker.facing*Math.SQRT1_2,uy=(aim==='upForward'?-1:1)*Math.SQRT1_2;
                    const along=dx*ux+dy*uy,across=Math.abs(dx*uy-dy*ux);
                    return along>attacker.radius*.4&&along<reach*1.45&&across<Math.max(30,reach*.62);
                }
                return Math.hypot(dx,dy)<=reach&&forward&&Math.abs(dy)<58;
            });
            const hits=target?[{target,aim}]:[];
            // v0.77 · Each hit of the chain has its own drawing; the server never reads it.
            const vertical=air?({up:'airUp',down:'airDown',upForward:'airUpF',downForward:'airDownF',back:'airBack',upBack:'airUpB',downBack:'airDownB'})[aim]||''
                :({up:'hitUp',down:'hitDown',upForward:'hitUpF',downForward:'hitDownF'})[aim]||'';
            if(activeMode==='iso'&&!(typeof arenaComboOn!=='undefined'&&arenaComboOn)){attacker.isoSwing=((attacker.isoSwing||0)+1)%2;attacker.attackMove=attacker.isoSwing?'hit2':'attack';}
            else{
                const step=opts?.charged?3:target&&attacker.chainTarget===target.id
                    &&arenaSimulationTick-(attacker.chainAt||-999)<=(typeof ARENA_MOVES!=="undefined"?ARENA_MOVES.chainWindow:42)?(attacker.chainCount||0)+1:1;
                const last=typeof arenaComboHits==='function'?arenaComboHits():3;
                // v1.07 · On the ground every hit of the auto combo draws a different strike, in an order of each
                // fighter's own, and each new combo starts at another point of it.
                if(step===1)attacker.comboRun=(attacker.comboRun||0)+1;
                const combo=!vertical&&!air&&typeof ArenaRender!=='undefined'&&ArenaRender.pixelFighterCombo
                    ?ArenaRender.pixelFighterCombo(attacker.archetypeKey,typeof arenaFighterSkin==='function'?arenaFighterSkin(attacker):0,step,last,attacker.comboRun||0):'';
                attacker.attackMove=vertical||(arenaComboOn&&!air&&step===ARENA_COMBO.launcher&&activeMode!=='iso'?'hitUp':'')||combo||(air?(arenaComboOn&&step===last-1?'airUpF':step>=last||step%2===0?'airN':'airF'):step>=last?'hit3':step%2===0?'hit2':'attack');
            }
            const reach=baseReach;
            if(aim==='down'){
                const bounce=arenaGroundBounceTargets(attacker,target,reach);
                for(const other of bounce)hits.push({target:other,aim:'groundBounce'});
                if(bounce.length)addActiveEffect({type:'doubleJump',x:attacker.x,
                    y:activeMode==='iso'?attacker.y:WORLD_H*.79,color:attacker.color,timer:12,maxTimer:12});
            }
            if(!hits.length)return false;
            const isCrit=arenaRandom()<(attacker.critChance+(attacker.critBoostTimer>0?.35:0));
            let damage=attacker.baseDamage*(attacker.berserkTimer>0?1.6:1);
            damage*=getFighterAttackDamageMultiplier(attacker);
            if(isCrit)damage*=1.65;
            damage*=opts?.damage||1;
            const startup=(typeof arenaDuelActive==='function'&&arenaDuelActive())?ARENA_DUEL.startup:0,pressedAt=(typeof arenaSimulationTick!=='undefined'?arenaSimulationTick:0);
            if(startup){attacker.attackAnimTimer=8+startup;attacker.attackWindupUntil=pressedAt+startup;}
            pendingMeleeAttacks.push({attacker,hits,damage:Math.round(damage),isCrit,launch:opts?.launch||1,label:opts?.label||'',charged:!!opts?.charged,
                due:pressedAt+startup,reach:baseReach,scale:(attacker.berserkTimer>0?1.25:1)*(opts?.reach||1),pressed:pressedAt});
            return true;
        }
        function resolveMeleeAttacks(){
            // v0.80 · A duel hit waits for its wind-up; it misses if the rival moved out of reach
            // and is lost if the attacker was hit first.
            const now=(typeof arenaSimulationTick!=='undefined'?arenaSimulationTick:0),attacks=[];let waiting=0;
            for(const a of pendingMeleeAttacks){
                if((a.due??now)>now){pendingMeleeAttacks[waiting++]=a;continue;}
                if((a.due??0)>(a.pressed??0)){
                    const f=a.attacker;if(f.eliminated||(f.lastHitTick!=null&&f.lastHitTick>a.pressed&&!(a.charged&&arenaComboOn))||f.downTimer>0)continue;
                    a.hits=a.hits.filter(h=>h.aim==='groundBounce'||(!h.target.eliminated&&arenaStrikeTouches(f,h.target,h.aim,a.scale*1.15)));
                    if(!a.hits.length)continue;
                }
                attacks.push(a);
            }
            pendingMeleeAttacks.length=waiting;
            const specialHits=new Map(specialCastHits);specialCastHits.clear();
            if(!attacks.length||gameState!=='COMBAT'||koSequenceActive)return;
            const byAttacker=new Map(attacks.map(attack=>[attack.attacker.id,attack]));
            const cancelled=new Set(),clashes=new Set();
            for(const attack of attacks){
                for(const hit of attack.hits){
                    const rival=byAttacker.get(hit.target.id);
                    if(!rival||!rival.hits.some(other=>other.target===attack.attacker))continue;
                    const ids=[String(attack.attacker.id),String(rival.attacker.id)].sort();
                    const key=ids.join(':');
                    if(clashes.has(key))continue;
                    clashes.add(key);cancelled.add(attack);cancelled.add(rival);
                    const a=attack.attacker,b=rival.attacker;
                    const direction=a.x===b.x?(String(a.id)<String(b.id)?-1:1):(a.x<b.x?-1:1);
                    const push=Math.max(4,ARENA_GROUND_JUMP_IMPULSE*.68*arenaCombatRules.knockback);
                    const pushScale=typeof arenaPlayKnockbackScale==='function'?arenaPlayKnockbackScale:()=>1;
                    a.vx=direction*push*pushScale(a);b.vx=-direction*push*pushScale(b);
                    if(arenaComboOn){
                        // v0.85 · A clash only pushes both apart a little on the floor.
                        a.vx*=ARENA_COMBO.clashPush;b.vx*=ARENA_COMBO.clashPush;
                    }else if(activeMode==='iso'){
                        a.vz=Math.max(a.vz||0,3);b.vz=Math.max(b.vz||0,3);
                    }else{
                        a.vy=Math.min(a.vy,-4.5);b.vy=Math.min(b.vy,-4.5);
                        a.onGround=b.onGround=false;
                    }
                    a.knockbackTimer=Math.max(a.knockbackTimer||0,10);
                    b.knockbackTimer=Math.max(b.knockbackTimer||0,10);
                    spawnFloatingText((a.x+b.x)/2,Math.min(a.y,b.y)-22,'⚔️ ¡CHOQUE!','#facc15',15);
                    playSound('clash');
                }
            }
            // Basic against special in the same tick: the power keeps its full
            // impact and the basic thrown at its caster is cancelled whole.
            for(const attack of attacks){
                if(cancelled.has(attack))continue;
                const casters=specialHits.get(attack.attacker.id);
                if(!casters||!attack.hits.some(hit=>casters.has(hit.target.id)))continue;
                cancelled.add(attack);
                const b=attack.attacker;
                spawnFloatingText(b.x,b.y-22,'✨ ¡ESPECIAL GANA!','#22d3ee',15);
            }
            for(const attack of attacks){
                if(cancelled.has(attack)||attack.attacker.eliminated)continue;
                for(const {target,aim} of attack.hits){
                    if(target.eliminated||!canFighterAttack(attack.attacker,target))continue;
                    // v0.72 · Three hits in a row on the same rival end in a finisher (Smash and 1v1).
                    let damage=attack.damage,launch=attack.launch||1,label=attack.label;
                    const a0=attack.attacker,movesReady=typeof ARENA_MOVES!=='undefined';let finisher=false;arenaComboStep=0;
                    if(movesReady&&(activeMode!=='iso'||arenaComboOn)&&!attack.charged&&aim!=='groundBounce'){
                        const tick=arenaSimulationTick;
                        a0.chainCount=a0.chainTarget===target.id&&tick-(a0.chainAt||-999)<=ARENA_MOVES.chainWindow?(a0.chainCount||0)+1:1;
                        a0.chainTarget=target.id;a0.chainAt=tick;
                        if(arenaComboOn&&a0.chainCount>=ARENA_COMBO.scaleFrom&&a0.chainCount<ARENA_COMBO.hits)damage=Math.max(1,Math.round(damage*ARENA_COMBO.scale));
                        if(arenaComboOn&&a0.chainCount>=2&&a0.chainCount<ARENA_COMBO.hits)arenaComboLabel(a0,target,a0.chainCount);
                        arenaComboStep=arenaComboOn?Math.min(ARENA_COMBO.hits,a0.chainCount):0;
                        if(a0.chainCount>=arenaComboHits()){
                            finisher=arenaComboOn;a0.chainCount=0;damage=Math.round(damage*ARENA_MOVES.chainFinisherDamage);launch*=ARENA_MOVES.chainFinisherLaunch;
                            label='🔥 '+arenaMoveText('chain');a0.attackCooldown=Math.max(a0.attackCooldown||0,ARENA_MOVES.chainFinisherCooldown);
                        }else if(activeMode==='1v1'&&!(a0.isStreamer||a0.netCtl)&&(!arenaComboOn||arenaRandom()>ARENA_COMBO.linkAI))a0.attackCooldown=Math.max(a0.attackCooldown||0,12+arenaRandom()*8);
                    }
                    const hpBefore=target.hp;
                    if(movesReady)arenaLaunchBoost=launch;
                    try{applyDamage(target,damage,attack.attacker,attack.isCrit,'normal',arenaDamageAim(aim));}finally{if(movesReady)arenaLaunchBoost=1;arenaComboStep=0;}
                    if(target.hp<hpBefore&&aim!=='groundBounce')arenaComboImpact(a0,target,aim,finisher,!!attack.charged,hpBefore-target.hp);
                    if(label&&!finisher&&target.hp<hpBefore){
                        spawnFloatingText(a0.x,a0.y-48,label,'#f5b83d',16);
                        screenShake=Math.max(screenShake,attack.charged?9:6);
                    }
                    // v1.12 · From the fourth hit of a chain on, each one charges less, so a full chain is not a free super.
                    attack.attacker.energy=Math.min(100,attack.attacker.energy+(finisher||(a0.chainCount||0)>=4?6:14));
                    // v0.56 · Hits from the same fighter less than a second apart build a combo for the sound;
                    // the fight itself never reads this. Since v0.88 the combo finisher and the charged blow sound
                    // heavy, the hit sits on the side where the target is, and hits of the streamer keep their weight.
                    const hitAt=Date.now(),a=attack.attacker;
                    a.comboHits=hitAt-(a.comboAt||0)<900?(a.comboHits||0)+1:0;a.comboAt=hitAt;
                    playSound('hit',{combo:a.comboHits,heavy:!!attack.charged||label!==attack.label,pan:Math.max(-1,Math.min(1,target.x/(typeof WORLD_W==='number'?WORLD_W:960)*2-1)),focus:!!(a.isStreamer||target.isStreamer)});
                }
            }
        }

        // ==================== COMBAT RULES: BALANCE + LAUNCH ====================
        // One ground jump begins at 9.4 units/frame. Normal hit ~one jump;
        // special hit ~two jumps horizontally, before modest damage scaling.
        const ARENA_GROUND_JUMP_IMPULSE = 9.4;
        const ARENA_SPECIAL_LAUNCH_MULTIPLIER = 2;
        const ARENA_BONUS_DURATION_FRAMES = 10 * 60; // Fixed-step engine: 60 FPS.
        // One native profile for AI, Prota, chat and test powers. Null targets
        // means every valid target; finite caps choose the nearest, with stable ties.
        const ARENA_CLASS_BALANCE = Object.freeze({
            '1v1': Object.freeze({
                kame: Object.freeze({damage:41,windup:34,targets:null}),
                ninja: Object.freeze({damage:38,windup:34,targets:1}),
                titan: Object.freeze({damage:41,windup:34,targets:null}),
                trueno: Object.freeze({damage:33,windup:34,targets:3}),
                esmeralda: Object.freeze({damage:37,windup:34,targets:1})
            }),
            smash: Object.freeze({
                kame: Object.freeze({damage:44,windup:34,targets:null}),
                ninja: Object.freeze({damage:50,windup:18,targets:1}),
                titan: Object.freeze({damage:42,windup:34,targets:null}),
                trueno: Object.freeze({damage:25,windup:34,targets:2}),
                esmeralda: Object.freeze({damage:44,windup:22,targets:1})
            }),
            iso: Object.freeze({
                kame: Object.freeze({damage:38,windup:34,targets:2}),
                ninja: Object.freeze({damage:60,windup:20,targets:1}),
                titan: Object.freeze({damage:42,windup:34,targets:2}),
                trueno: Object.freeze({damage:29,windup:34,targets:2}),
                esmeralda: Object.freeze({damage:32,windup:28,targets:2})
            })
        });
        // Chain A: every class has one prey, one counter and three neutral matchups.
        // These multipliers affect damage, never eligibility, shields or win conditions.
        const ARENA_CLASS_RIVALRIES = Object.freeze({
            advantage: 1.10,
            disadvantage: 0.90,
            beats: Object.freeze({ kame:'titan', titan:'trueno', trueno:'esmeralda', esmeralda:'ninja', ninja:'kame' })
        });
        const COMBAT_TARGET_POLICY = 'class-priority-local';
        const ARENA_COMBAT_TARGET_RULES = Object.freeze({
            shinobiSimilarDistancePercent: 15, warriorSimilarDistancePercent: 25
        });

        function getArenaClassDamageMultiplier(attackerKey, defenderKey) {
            const prey = ARENA_CLASS_RIVALRIES.beats[attackerKey];
            if (!prey || !Object.hasOwn(ARENA_CLASS_RIVALRIES.beats, defenderKey)) return 1;
            if (prey === defenderKey) return ARENA_CLASS_RIVALRIES.advantage;
            if (ARENA_CLASS_RIVALRIES.beats[defenderKey] === attackerKey) return ARENA_CLASS_RIVALRIES.disadvantage;
            return 1;
        }

        const ARENA_BALANCE_COPY = Object.freeze({
            es: ["Equilibrio por clase","Modo","Modo actual","Duelo","Smash","Arena","Valores","Perfil de clase","Reglas de esta ronda","Básico","Especial","HP por objetivo, con energía completa y sin críticos, escudos ni apoyos.","Carga (f)","Cupo","Rango","Bloqueado","{warrior} Shinobi: el rival cercano; prefieren otra clase hasta un {distance} % más lejos. Pueden dañarse entre sí y disputan la final. Titanes: atacan a cualquiera.","El radar solo informa.","60 f ≈ 1 s a ritmo 1×. Cupo configurado; en Duelo solo hay un rival. Rango = sin cupo extra, dentro del alcance.","Rival del gráfico","Sin rivalidad","Ventaja al atacar a","Desventaja al atacar a","Afinidad de daño","Cadena A","Cada flecha indica +10 % de daño; en sentido contrario, −10 %. Los otros enfrentamientos son neutros. Se aplica a golpes y poderes antes de redondear a HP enteros.","Clase","Radar pentagonal de daño","Los ejes 1–5 corresponden a las clases de la lista."],
            en: ["Class balance","Mode","Current mode","Duel","Smash","Arena","Values","Class profile","Current round rules","Basic","Special","HP per target at full energy, without critical hits, shields or support.","Charge (f)","Cap","Range","Blocked","{warrior} Shinobi choose the nearest rival, preferring another class up to {distance}% farther away. They can hurt each other and fight the final. Titans attack anyone.","The radar is just info.","60 f ≈ 1 s at 1× pace. Configured cap; a Duel has one rival. Range = no extra cap, within attack reach.","Chart opponent","No rivalry","Advantage attacking","Disadvantage attacking","Damage affinity","Chain A","Each arrow means +10% damage; the reverse means −10%. Other matchups are neutral. Applies to basic and special attacks before rounding to whole HP.","Class","Pentagonal damage radar","Axes 1–5 match the classes in the list."],
            fr: ["Équilibre des classes","Mode","Mode actuel","Duel","Smash","Arène","Valeurs","Profil de classe","Règles de la manche","Base","Spécial","PV par cible à énergie pleine, sans critiques, boucliers ni soutien.","Charge (f)","Limite","Portée","Bloqué","{warrior} Les Shinobi choisissent le plus proche, préférant une autre classe jusqu’à {distance} % plus loin. Ils peuvent se blesser et disputent la finale. Les Titans attaquent tous.","Le radar est informatif.","60 f ≈ 1 s à 1×. Limite configurée ; un duel compte un adversaire. Portée = sans limite supplémentaire.","Adversaire du graphique","Sans rivalité","Avantage contre","Désavantage contre","Affinité de dégâts","Chaîne A","Chaque flèche indique +10 % de dégâts ; en sens inverse, −10 %. Les autres duels sont neutres. Coups et pouvoirs sont arrondis aux PV entiers après application.","Classe","Radar pentagonal de dégâts","Les axes 1–5 correspondent aux classes de la liste."],
            de: ["Klassenbalance","Modus","Aktueller Modus","Duell","Smash","Arena","Werte","Klassenprofil","Rundenregeln","Basis","Spezial","HP pro Ziel bei voller Energie, ohne kritische Treffer, Schilde oder Hilfe.","Ladung (f)","Limit","Reichw.","Gesperrt","{warrior} Shinobi wählen den nächsten Gegner und bevorzugen andere Klassen bis zu {distance} % weiter entfernt. Sie können einander verletzen und kämpfen im Finale. Titanen greifen jeden an.","Das Radar dient nur zur Info.","60 f ≈ 1 s bei 1×. Konfiguriertes Limit; im Duell ein Gegner. Reichweite = kein zusätzliches Limit.","Gegner im Diagramm","Ohne Rivalität","Vorteil gegen","Nachteil gegen","Schadensfaktor","Kette A","Jeder Pfeil bedeutet +10 % Schaden; umgekehrt −10 %. Andere Paarungen sind neutral. Gilt für normale und Spezialangriffe vor dem Runden auf ganze HP.","Klasse","Fünfeck-Schadensradar","Die Achsen 1–5 entsprechen den Klassen in der Liste."],
            zh: ["职业平衡","模式","当前模式","决斗","平台战","竞技场","数值","职业配置","本轮规则","普通","技能","每个目标的生命伤害：满能量，无暴击、护盾或支援。","蓄力(f)","上限","范围","禁用","{warrior}忍者选择最近的对手，若其他职业只比最近对手远不超过{distance}%，则优先攻击其他职业。忍者可互相伤害并在最后决出胜负。泰坦攻击任何人。","雷达仅供参考。","1×速度下60f约为1秒。决斗仅有一名对手；范围表示射程内无额外目标上限。","图表对手","无克制","攻击优势目标","攻击劣势目标","伤害克制","克制链A","顺箭头伤害+10%，逆箭头−10%，其他对阵中立。适用于普通攻击和技能，然后四舍五入为整数生命值。","职业","五边形伤害雷达图","轴1–5对应下方列表中的职业。"],
            ja: ["クラスバランス","モード","現在のモード","決闘","スマッシュ","アリーナ","数値","クラス設定","ラウンドルール","通常","必殺","各対象のHPダメージ。満タンのエネルギーで、クリティカル・シールド・支援なし。","溜め(f)","上限","範囲","無効","{warrior}忍者は最寄りの相手を選び、距離が{distance}%増以内なら他クラスを優先します。仲間にもダメージが入り、最後は忍者同士で決着。タイタンは全員を攻撃。","レーダーは参考用。","1×速度で60f ≈ 1秒。決闘の相手は1人。範囲＝射程内に追加の対象上限なし。","グラフの対戦相手","相性なし","攻撃有利","攻撃不利","ダメージ相性","相性チェーンA","矢印方向はダメージ+10%、逆方向は−10%。他は中立。通常・必殺技に適用してからHPを整数に丸めます。","クラス","五角形ダメージレーダー","軸1〜5は下のリストのクラスに対応します。"],
            pt: ["Equilíbrio por classe","Modo","Modo atual","Duelo","Smash","Arena","Valores","Perfil da classe","Regras da rodada","Básico","Especial","HP por alvo, energia cheia, sem críticos, escudos ou apoios.","Carga (f)","Limite","Alcance","Bloqueado","{warrior} Shinobi escolhem o mais próximo, preferindo outra classe até {distance}% mais longe. Podem ferir uns aos outros e disputam a final. Titãs atacam qualquer um.","O radar só informa.","60 f ≈ 1 s a 1×. Limite configurado; no duelo há um rival. Alcance = sem limite extra dentro do alcance.","Rival do gráfico","Sem rivalidade","Vantagem contra","Desvantagem contra","Afinidade de dano","Cadeia A","Cada seta indica +10% de dano; no sentido inverso, −10%. Os outros confrontos são neutros. Vale para golpes e poderes antes do arredondamento para HP inteiros.","Classe","Radar pentagonal de dano","Os eixos 1–5 correspondem às classes da lista."],
            it: ["Equilibrio delle classi","Modalità","Modalità attuale","Duello","Smash","Arena","Valori","Profilo classe","Regole del round","Base","Speciale","HP per bersaglio, energia piena, senza critici, scudi o supporti.","Carica (f)","Limite","Portata","Bloccato","{warrior} Gli Shinobi scelgono il più vicino, preferendo un’altra classe fino al {distance}% più lontano. Possono ferirsi e disputano la finale. I Titani attaccano chiunque.","Il radar è solo informativo.","60 f ≈ 1 s a 1×. Limite configurato; un rivale nel duello. Portata = nessun limite aggiuntivo nel raggio.","Rivale del grafico","Senza rivalità","Vantaggio contro","Svantaggio contro","Affinità danno","Catena A","Ogni freccia indica +10% di danno; al contrario, −10%. Gli altri scontri sono neutri. Vale per colpi e poteri prima di arrotondare agli HP interi.","Classe","Radar pentagonale dei danni","Gli assi 1–5 corrispondono alle classi della lista."]
        });
        const ARENA_BALANCE_WORDS = ['title','mode','current','duel','smash','iso','profile','nominal','round','basic','special','assumption','windup','targets','range','blocked','policy','readOnly','note','target','neutral','prey','counter','affinity','chain','rivalryHelp','class','radar','axesHint'];
        let arenaBalanceSelectedClass = 'kame';
        let arenaBalanceRenderKey = '';
        let arenaBalanceRenderWidth = 0;
        let arenaBalanceResizeObserver = null;
        function arenaBalanceText(key) {
            let text = (ARENA_BALANCE_COPY[currentLanguage] || ARENA_BALANCE_COPY.es)[ARENA_BALANCE_WORDS.indexOf(key)] || key;
            if(key==='policy')return CLASS_KEY_ORDER.map(classKey=>localizedClassName(classKey)+': '+arenaClassPolicyText(classKey)).join(' · ')+' · '+arenaTrainingText(25);
            return text.replace('{distance}', ARENA_COMBAT_TARGET_RULES.shinobiSimilarDistancePercent);
        }
        function getArenaBalanceSnapshot(mode = activeMode, profile = 'nominal', rival = null) {
            const selectedMode = Object.hasOwn(ARENA_CLASS_BALANCE, mode) ? mode : activeMode;
            const useRound = profile === 'round';
            const multiplier = useRound ? arenaCombatRules.damage : 1;
            const targetClass = Object.hasOwn(ARENA_CLASS_RIVALRIES.beats, rival) ? rival : null;
            const rows = CLASS_KEY_ORDER.map(key => {
                const rule = ARENA_CLASS_BALANCE[selectedMode][key];
                const allowed = !useRound || arenaCombatRules.classRule === 'any' || arenaCombatRules.classRule === key;
                const powers = allowed && (!useRound || arenaClassPowersAllowed());
                const matchupMultiplier = getArenaClassDamageMultiplier(key, targetClass);
                return Object.freeze({key, base: allowed ? Math.max(1, Math.round(ARENA_BASE_MELEE_DAMAGE * multiplier * matchupMultiplier)) : 0,
                    special: powers ? Math.max(1, Math.round(rule.damage * multiplier * matchupMultiplier)) : 0,
                    nominalBase:ARENA_BASE_MELEE_DAMAGE, nominalSpecial:rule.damage,
                    windup:rule.windup, targets:rule.targets, allowed, powers, matchupMultiplier,
                    command:CLASS_COMMANDS[key].powers[0]});
            });
            return Object.freeze({mode:selectedMode, profile:useRound?'round':'nominal', multiplier, targetClass, rows:Object.freeze(rows)});
        }
        function selectArenaBalanceClass(key) {
            if (!CLASS_KEY_ORDER.includes(key)) return;
            arenaBalanceSelectedClass = key;
            refreshArenaBalancePanel(true);
        }
        function renderArenaBalanceRadar(snapshot, max, width) {
            const chart = document.getElementById('arenaBalanceChart');
            const namedAxes = width >= 340;
            const radius = Math.max(20, Math.min(namedAxes ? width * .27 : (width - 60) / 2, 112));
            const cx = width / 2, cy = radius + (namedAxes ? 42 : 30);
            const height = cy + radius + (namedAxes ? 44 : 30);
            const point = (index, fraction = 1) => {
                const angle = -Math.PI / 2 + index * Math.PI * 2 / 5;
                return [cx + Math.cos(angle) * radius * fraction, cy + Math.sin(angle) * radius * fraction];
            };
            const pair = coordinates => coordinates.map(n => n.toFixed(3)).join(',');
            const polygon = fraction => snapshot.rows.map((row,index) => pair(point(index,fraction))).join(' ');
            const series = [['special','arena-radar-special','#22d3ee','COLPI'],['basic','arena-radar-basic','#cbd5e1']];
            const description = snapshot.rows.map(row => `${localizedClassName(row.key)}: ${arenaBalanceText('basic')} ${row.base} HP; ${arenaBalanceText('special')} ${row.special} HP`).join('. ');
            chart.innerHTML = `<div class="arena-balance-legend"><span><span class="arena-balance-swatch" aria-hidden="true"></span>${escapeHTML(arenaBalanceText('basic'))}</span><span><span class="arena-balance-swatch is-special" aria-hidden="true"></span>${escapeHTML(arenaBalanceText('special'))}</span></div>
                <svg id="arenaBalanceRadar" class="arena-balance-radar" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="arenaBalanceRadarTitle arenaBalanceRadarDescription" data-radar-max="${max}" data-radar-named-axes="${namedAxes}">
                    <title id="arenaBalanceRadarTitle">${escapeHTML(arenaBalanceText('radar'))} · ${escapeHTML(arenaBalanceText(snapshot.mode==='1v1'?'duel':snapshot.mode))} · 0–${max} HP</title>
                    <desc id="arenaBalanceRadarDescription">${escapeHTML(description)}</desc>
                    ${[.25,.5,.75,1].map(fraction=>`<polygon class="arena-radar-grid" points="${polygon(fraction)}"/>`).join('')}
                    ${snapshot.rows.map((row,index)=>{
                        const end=point(index),label=point(index,1+18/radius);
                        const anchor=namedAxes?(index===0?'middle':index<3?'start':'end'):'middle';
                        return `<line class="arena-radar-axis ${row.key===arenaBalanceSelectedClass?'is-selected':''}" data-radar-axis="${row.key}" x1="${cx}" y1="${cy}" x2="${end[0]}" y2="${end[1]}"/>
                            <text x="${label[0]}" y="${label[1]+4}" text-anchor="${anchor}">${index+1}${namedAxes?' · '+escapeHTML(localizedClassName(row.key)):''}</text>`;
                    }).join('')}
                    ${[.5,1].map(fraction=>`<text class="arena-radar-tick" x="${cx-10}" y="${cy-radius*fraction+4}" text-anchor="end">${max*fraction}</text>`).join('')}
                    ${series.map(([metric,style])=>`<polygon class="${style}" data-radar-series="${metric}" points="${snapshot.rows.map((row,index)=>pair(point(index,row[metric==='basic'?'base':'special']/max))).join(' ')}"/>`).join('')}
                    ${series.map(([metric,style,color])=>snapshot.rows.map((row,index)=>{
                        const value=row[metric==='basic'?'base':'special'],p=point(index,value/max);
                        return `<circle class="arena-radar-point ${row.key===arenaBalanceSelectedClass?'is-selected':''}" cx="${p[0]}" cy="${p[1]}" r="${row.key===arenaBalanceSelectedClass?5:3}" fill="${color}"><title>${escapeHTML(localizedClassName(row.key))} · ${escapeHTML(arenaBalanceText(metric))}: ${value} HP</title></circle>`;
                    }).join('')).join('')}
                </svg>
                ${namedAxes?'':`<p class="arena-balance-hint">${escapeHTML(arenaBalanceText('axesHint'))}</p>`}
                <div class="arena-balance-table-head" aria-hidden="true"><span>${escapeHTML(arenaBalanceText('class'))}</span><span>${escapeHTML(arenaBalanceText('basic'))}</span><span>${escapeHTML(arenaBalanceText('special'))}</span></div>
                ${snapshot.rows.map((row,index)=>`<button type="button" class="arena-balance-row" data-operator-keep-open data-balance-class="${row.key}" aria-pressed="${arenaBalanceSelectedClass===row.key}" onclick="selectArenaBalanceClass('${row.key}')">
                    <span class="arena-balance-name"><span>${index+1} · ${CLASS_COMMANDS[row.key].icon} ${escapeHTML(localizedClassName(row.key))}</span><small>${escapeHTML(arenaPowerName(row.command))} · <span data-balance-matchup>${Math.round((row.matchupMultiplier-1)*100)>0?'+':''}${Math.round((row.matchupMultiplier-1)*100)} %</span></small></span>
                    ${[['basic',row.base],['special',row.special]].map(([metric,value])=>`<output data-balance-value="${metric}" aria-label="${escapeHTML(arenaBalanceText(metric))}: ${value} HP">${value}</output>`).join('')}
                </button>`).join('')}`;
        }
        function refreshArenaBalancePanel(force = false) {
            const panel = document.getElementById('arenaBalancePanel');
            if (!panel) return;
            const section = panel.closest('.arena-settings-section');
            if (section && !section.open && !force) return;
            const modeSelect = document.getElementById('arenaBalanceMode');
            const profileSelect = document.getElementById('arenaBalanceProfile');
            const targetSelect = document.getElementById('arenaBalanceTarget');
            const snapshot = getArenaBalanceSnapshot(modeSelect.value, profileSelect.value, targetSelect.value);
            const chart = document.getElementById('arenaBalanceChart');
            arenaBalanceRenderWidth = Math.round(chart.clientWidth);
            const chartWidth = Math.min(360, arenaBalanceRenderWidth || 360);
            if (!arenaBalanceResizeObserver) {
                arenaBalanceResizeObserver = new ResizeObserver(() => {
                    const width = Math.round(chart.clientWidth);
                    if (width > 0 && width !== arenaBalanceRenderWidth) refreshArenaBalancePanel(true);
                });
                arenaBalanceResizeObserver.observe(chart);
            }
            const key = JSON.stringify([snapshot, currentLanguage, arenaBalanceSelectedClass, chartWidth]);
            if (!force && key === arenaBalanceRenderKey) return;
            arenaBalanceRenderKey = key;
            document.getElementById('arenaBalanceTitle').textContent = `⚖️ ${arenaBalanceText('title')}`;
            panel.querySelectorAll('[data-balance-copy]').forEach(node => node.textContent = arenaBalanceText(node.dataset.balanceCopy));
            modeSelect.querySelector('[value="current"]').textContent = `${arenaBalanceText('current')} · ${arenaBalanceText(activeMode === '1v1' ? 'duel' : activeMode)}`;
            targetSelect.querySelectorAll('[data-balance-target]').forEach(node => node.textContent = `${CLASS_COMMANDS[node.value].icon} ${localizedClassName(node.value)}`);
            document.getElementById('arenaBalanceRivalries').textContent = `${arenaBalanceText('chain')}: ${[...Object.keys(ARENA_CLASS_RIVALRIES.beats), 'kame'].map(key => `${CLASS_COMMANDS[key].icon} ${localizedClassName(key)}`).join(' → ')}`;
            // All modes share a scale so switching Duel/Smash/Arena cannot disguise a damage change.
            const referenceMax = Math.max(ARENA_BASE_MELEE_DAMAGE, ...Object.values(ARENA_CLASS_BALANCE).flatMap(mode => Object.values(mode).map(rule => rule.damage)));
            const max = Math.max(10, Math.ceil(referenceMax * snapshot.multiplier * ARENA_CLASS_RIVALRIES.advantage / 10) * 10);
            document.getElementById('arenaBalanceScale').textContent = `0–${max} HP`;
            const focusedClass = chart.contains(document.activeElement) ? document.activeElement.dataset.balanceClass : null;
            renderArenaBalanceRadar(snapshot, max, chartWidth);
            refreshArenaBalanceEvidence();
            if (focusedClass) chart.querySelector(`[data-balance-class="${focusedClass}"]`)?.focus({preventScroll:true});
            const selected = snapshot.rows.find(row => row.key === arenaBalanceSelectedClass);
            const prey = ARENA_CLASS_RIVALRIES.beats[selected.key];
            const counter = Object.keys(ARENA_CLASS_RIVALRIES.beats).find(key => ARENA_CLASS_RIVALRIES.beats[key] === selected.key);
            const comparison = ['1v1','smash','iso'].map(mode => {
                const rule = ARENA_CLASS_BALANCE[mode][selected.key];
                return `<tr><th scope="row">${escapeHTML(arenaBalanceText(mode==='1v1'?'duel':mode))}</th><td>${rule.damage}</td><td>${rule.windup}</td><td>${rule.targets ?? escapeHTML(arenaBalanceText('range'))}</td></tr>`;
            }).join('');
            document.getElementById('arenaBalanceDetail').innerHTML = `<strong>${escapeHTML(localizedClassName(selected.key))} · ${escapeHTML(arenaPowerName(selected.command))}</strong>
                <p>${snapshot.multiplier}× · ${escapeHTML(arenaBalanceText('basic'))}: ${selected.base} HP · ${escapeHTML(arenaBalanceText('special'))}: ${selected.special} HP${selected.allowed && selected.powers?'':' · '+escapeHTML(arenaBalanceText('blocked'))}</p>
                <p>${escapeHTML(arenaBalanceText('prey'))} ${escapeHTML(localizedClassName(prey))} (+10 %) · ${escapeHTML(arenaBalanceText('counter'))} ${escapeHTML(localizedClassName(counter))} (−10 %)</p>
                <table aria-label="${escapeHTML(arenaBalanceText('nominal'))}"><thead><tr><th>${escapeHTML(arenaBalanceText('mode'))}</th><th>${escapeHTML(arenaBalanceText('special'))}</th><th>${escapeHTML(arenaBalanceText('windup'))}</th><th>${escapeHTML(arenaBalanceText('targets'))}</th></tr></thead><tbody>${comparison}</tbody></table>
                <p class="arena-balance-hint">${escapeHTML(arenaBalanceText('note'))}</p>`;
        }

        function getFighterSpecialRule(fighter) {
            return ARENA_CLASS_BALANCE[activeMode]?.[fighter?.archetypeKey] || null;
        }

        function getFighterSpecialTargets(fighter, inRange) {
            const candidates = fighters.filter(other => canFighterAttack(fighter, other) && inRange(other));
            const limit = getFighterSpecialRule(fighter)?.targets;
            if (limit == null) return candidates;
            // Finite class powers hit at most three targets. Compute the exact
            // same distances once, retaining roster order for equal distances.
            const nearest = [];
            for (const other of candidates) {
                const distance = Math.hypot(other.x - fighter.x, other.y - fighter.y);
                let index = 0;
                while (index < nearest.length && distance >= nearest[index].distance) index++;
                if (index < limit) {
                    nearest.splice(index, 0, {fighter:other, distance});
                    if (nearest.length > limit) nearest.pop();
                }
            }
            return nearest.map(entry => entry.fighter);
        }

        function canFighterAttack(attacker, target) {
            return !!(attacker && target && attacker.id !== target.id && !attacker.eliminated && !target.eliminated
                && !(attacker.fallDrop > 0) && !(target.fallDrop > 0)
                );
        }

        // v0.74 Jugar ahora difficulty, measured over thousands of simulated matches against
        // Pablo's goal (win about 1 of 4 against 11 bots, 2-3 min matches). Hacer stream is untouched.
        function arenaPlayAliveCount(){let alive=0;for(const f of fighters)if(!f.eliminated)alive++;return alive;}
        // Jugar ahora: with 3+ alive only one bot goes after you at a time; the rest fight each other.
        let arenaPlayChaseTick=-1,arenaPlayChasers=new Set();
        function arenaPlayChaseCap(){
            if(!arenaPlayGameActive())return Infinity;
            return arenaPlayAliveCount()>=3?1:Infinity;
        }
        // Your fighter can't be pushed out for the first 12 s of a round. After that it is pushed
        // 80 % less with 6+ alive, 70 % less with 3-5 and 60 % less in the final duel.
        // Bots push each other 25 % less, so rounds last closer to 2 minutes.
        const ARENA_PLAY_GRACE_TICKS=720;
        const ARENA_ROUND_START_GUARD_TICKS=180;
        let arenaPlayGraceUntil=0;
        function arenaPlayKnockbackScale(target){
            if(!target||!arenaPlayGameActive())return 1;
            if(!!!(target&&(target.isStreamer||target.netCtl)))return 0.75;
            if(arenaSimulationTick<arenaPlayGraceUntil)return 0;
            const alive=arenaPlayAliveCount();
            return alive>=6?0.2:alive>=3?0.3:0.4;
        }
        // Each bot hit on your fighter counts less: 40 % with 9+ alive, 50 % with 6-8, 60 % with 3-5, 70 % in the duel.
        function arenaPlayDamageScale(){
            const alive=arenaPlayAliveCount();
            return alive>=9?0.4:alive>=6?0.5:alive>=3?0.6:0.7;
        }
        function arenaPlayChaseAllowed(attacker){
            const cap=arenaPlayChaseCap();if(cap===Infinity)return true;
            if(arenaPlayChaseTick!==arenaSimulationTick){arenaPlayChaseTick=arenaSimulationTick;arenaPlayChasers=new Set();}
            if(arenaPlayChasers.has(attacker.id)||arenaPlayChasers.size<cap){arenaPlayChasers.add(attacker.id);return true;}
            return false;
        }
        function findPreferredCombatTarget(attacker, inRange = null) {
            if (!attacker || attacker.eliminated || attacker.fallDrop > 0) return null;
            // One scan and cached policies preserve nearest ties and all default
            // narrative choices while allowing an independent policy per class.
            const policy = ArenaCore.combatTargetPolicy(attacker.archetypeKey,arenaRuntime);
            const prey = policy.kind==='prey'?ARENA_CLASS_RIVALRIES.beats[attacker.archetypeKey]:null;
            let closest = null;
            let closestDistanceSq = Infinity;
            let preferred = null;
            let preferredDistanceSq = Infinity;
            for (const other of fighters) {
                // Filter in place: at 128 fighters this avoids ~16,000 helper
                // calls per physics tick while retaining live roster order.
                if (!other || other.id === attacker.id || other.eliminated || other.fallDrop > 0) continue;
                if (inRange && !inRange(other)) continue;
                const sameClass = other.archetypeKey === attacker.archetypeKey;
                const dx = other.x - attacker.x, dy = other.y - attacker.y;
                const distanceSq = dx * dx + dy * dy;
                if (distanceSq < closestDistanceSq) {
                    closest = other;
                    closestDistanceSq = distanceSq;
                }
                if (((policy.kind==='same' && sameClass) || (policy.kind==='other' && !sameClass) || (policy.kind==='prey' && other.archetypeKey===prey)) && distanceSq < preferredDistanceSq) {
                    preferred = other;
                    preferredDistanceSq = distanceSq;
                }
            }
            // Integer percent comparison includes the exact boundary without a square root.
            const chosen = !preferred ? closest : policy.absolute||preferredDistanceSq*10000<=closestDistanceSq*policy.distanceFactor?preferred:closest;
            if (chosen && !!(chosen&&(chosen.isStreamer||chosen.netCtl)) && !!!(attacker&&(attacker.isStreamer||attacker.netCtl)) && typeof arenaPlayChaseAllowed === 'function' && !arenaPlayChaseAllowed(attacker))
                return findPreferredCombatTarget(attacker, other => !!!(other&&(other.isStreamer||other.netCtl)) && (!inRange || inRange(other)));
            return chosen;
        }

        function getFighterMoveSpeedMultiplier(fighter) {
            return (fighter && fighter.likeBoostTimer > 0 ? 1.23 : 1)*arenaCombatRules.movement*arenaRoundMod.movement;
        }

        function getFighterAttackDamageMultiplier(fighter, attackType = 'normal') {
            if (!fighter) return 1;
            const likeBonus = fighter.likeBoostTimer > 0 ? 1.30 : 1;
            const bitsBonus = attackType === 'special' && fighter.specialAmplifyTimer > 0 ? 1.5 : 1;
            return likeBonus * bitsBonus;
        }

        const AI_SPECIAL_RULES = Object.freeze({
            minEnergy: 25,
            cooldownFrames: 480,
            maxRangeByClass: Object.freeze({ kame: 260, ninja: 155, titan: 135, trueno: 300, esmeralda: 300 })
        });
        // v1.09 · Jugar: the bots also use the 1v1 super on their own (the stream keeps "Solo comandos y controles").
        function arenaAiSupersInPlay(){return arenaRuntime.specialSource==='commands'&&activeMode==='1v1'&&arenaPlayGameActive();}
        // v1.09 · A bot with a full bar waits for a good moment: the rival is hurt (40 % of life lost) or near
        // a stage corner, or the bar has been full for 8 s.
        function arenaAiSuperMoment(fighter,target){
            if(activeMode!=='1v1'||fighter.energy<ARENA_MOVES.superEnergy){fighter.superFullSince=null;return true;}
            fighter.superFullSince??=arenaSimulationTick;
            const lost=1-target.hp/Math.max(1,target.maxHp),nearEdge=Math.min(target.x-STAGE_LEFT,STAGE_RIGHT-target.x)<160;
            return lost>=.4||nearEdge||arenaSimulationTick-fighter.superFullSince>=480;
        }
        function tryAutonomousFighterSpecial(fighter, target) {
            if ((arenaRuntime.specialSource!=='both'&&!arenaAiSupersInPlay()) || !arenaClassPowersAllowed() || !autoAttackEnabled || !fighter || !!(fighter&&(fighter.isStreamer||fighter.netCtl)) || !target || fighter.eliminated
                || fighter.castingSkill || fighter.recoveryJumpUsed || fighter.edgeRecoveryPending
                || fighter.knockbackTimer > 0 || fighter.staggerTimer > 0 || fighter.aiSpecialCooldown > 0
                || fighter.energy < AI_SPECIAL_RULES.minEnergy
                // v0.72 · Not while guarding or dodging; in 1v1 bots save their energy for the super.
                || (typeof ARENA_MOVES !== 'undefined' && (arenaMoveLocked(fighter) || (activeMode === '1v1' && fighter.energy < ARENA_MOVES.superEnergy)))) return false;
            const command = CLASS_COMMANDS[fighter.archetypeKey]?.powers?.[0];
            const range = AI_SPECIAL_RULES.maxRangeByClass[fighter.archetypeKey] || 140;
            if (!command || Math.hypot(target.x - fighter.x, target.y - fighter.y) > range) return false;
            if (typeof ARENA_MOVES !== 'undefined' && !arenaAiSuperMoment(fighter,target)) return false;
            fighter.facing = target.x >= fighter.x ? 1 : -1;
            queueFighterSkillWindup(fighter,command,'ai');
            if (fighter.castingSkill) fighter.superFullSince = null;
            return !!fighter.castingSkill;
        }

        const ARENA_ACTION_COPY=Object.freeze({
            es:['Sin energía: mínimo 25','Especial recargando','Partida pausada','Poder no disponible','Cargando','Acción en cola','Acción omitida durante la pausa','Bots','Sin datos LIVE','Tiempo terminado'],
            en:['Not enough energy: minimum 25','Special on cooldown','Match paused','Power unavailable','Charging','Action queued','Action skipped during pause','Bots','No LIVE data','Time up'],
            fr:['Énergie insuffisante : minimum 25','Pouvoir en recharge','Partie en pause','Pouvoir indisponible','Chargement','Action en attente','Action ignorée pendant la pause','Bots','Aucune donnée LIVE','Temps écoulé'],
            de:['Zu wenig Energie: mindestens 25','Spezialangriff lädt nach','Spiel pausiert','Kraft nicht verfügbar','Lädt','Aktion vorgemerkt','Aktion während der Pause übersprungen','Bots','Keine LIVE-Daten','Zeit abgelaufen'],
            zh:['能量不足：至少25','技能冷却中','比赛已暂停','技能不可用','蓄力中','操作已排队','暂停期间忽略操作','机器人','无直播数据','时间到'],
            ja:['エネルギー不足：最低25','必殺技はクールダウン中','試合は一時停止中','技を使用できません','チャージ中','操作を待機中','一時停止中の操作をスキップ','ボット','ライブデータなし','時間切れ'],
            pt:['Energia insuficiente: mínimo 25','Especial em recarga','Partida pausada','Poder indisponível','Carregando','Ação na fila','Ação ignorada durante a pausa','Bots','Sem dados LIVE','Tempo esgotado'],
            it:['Energia insufficiente: minimo 25','Speciale in ricarica','Partita in pausa','Potere non disponibile','Caricamento','Azione in coda','Azione ignorata durante la pausa','Bot','Nessun dato LIVE','Tempo scaduto']
        });
        function arenaActionText(key){return (ARENA_ACTION_COPY[currentLanguage]||ARENA_ACTION_COPY.es)[['energy','cooldown','paused','unavailable','charging','queued','skipped','simulation','noData','timeUp'].indexOf(key)]||key;}
        function validateArenaSpecialAction(f,cmd,origin='operator'){
            if(arenaRuntime.specialSource==='none'||(arenaRuntime.specialSource==='commands'&&origin==='ai'&&!arenaAiSupersInPlay()))return {allowed:false,reason:'unavailable'};
            if(!arenaClassPowersAllowed()||!f||f.eliminated||f.fallDrop>0||!getFighterSpecialRule(f)||SKILL_REQUIRED_CLASS[cmd]!==f.archetypeKey||gameState!=='COMBAT'||koSequenceActive||f.castingSkill||f.dizzyTimer>0)return {allowed:false,reason:'unavailable'};
            if(isGamePaused)return {allowed:false,reason:'paused'};
            if(arenaRuntime.specialPolicy==='fair'||origin==='ai'){
                if(f.energy<AI_SPECIAL_RULES.minEnergy)return {allowed:false,reason:'energy'};
                if(f.aiSpecialCooldown>0)return {allowed:false,reason:'cooldown'};
            }
            return {allowed:true};
        }
        function announceArenaActionRejected(f,reason){const now=Date.now();if(f.lastActionFeedback===reason&&now-(f.lastActionFeedbackAt||0)<1000)return;f.lastActionFeedback=reason;f.lastActionFeedbackAt=now;appendChatMessage('@ArenaSystem',f.platformKey,'⏳ '+getFighterDisplayName(f)+' · '+arenaActionText(reason),'normal');}
        // Dramatic Skill Wind-up ("CARGANDO PODER...") before releasing attack
        function queueFighterSkillWindup(fighter,command,origin='operator',requestedAim='forward'){
            if(fighter&&(fighter.ledgeHang||fighter.ledgeClimb>0))return false;
            const cmd=getMatchedSkillCommand(command),validation=validateArenaSpecialAction(fighter,cmd,origin);
            if(!validation.allowed){if(fighter&&origin!=='ai'){announceArenaActionRejected(fighter,validation.reason);showArenaRejectionOnFighter(fighter,validation.reason,cmd);}return false;}
            const rule=getFighterSpecialRule(fighter);
            const movesReady=typeof ARENA_MOVES!=='undefined';
            if(movesReady){arenaStopGuard(fighter);fighter.chargeFrames=0;fighter.aiCharge=0;}
            // v0.72 · In 1v1 a full bar (from hits, gifts or !poder) becomes a super: double power and a short freeze.
            const isSuper=movesReady&&activeMode==='1v1'&&fighter.energy>=ARENA_MOVES.superEnergy;
            const spent=isSuper?ARENA_MOVES.superEnergy:Math.min(45,Math.max(0,fighter.energy));
            fighter.energy=Math.max(0,fighter.energy-spent);playSound(isSuper?'hype':'charge');
            fighter.castingSkill={cmd,origin,aim:arenaSpecialAim(requestedAim),timer:rule.windup,maxTimer:rule.windup,powerFactor:isSuper?ARENA_MOVES.superFactor:Math.max(.25,spent/45)};
            fighter.aiSpecialCooldown=Math.max(fighter.aiSpecialCooldown,AI_SPECIAL_RULES.cooldownFrames);
            if(isSuper){
                if(typeof arenaBotMoment==='function')arenaBotMoment('super',fighter,fighters.find(o=>o!==fighter&&!o.eliminated)||null);
                fighter.duelSuperCam=arenaSimulationTick+rule.windup+ARENA_MOVES.superFreeze+60;// v1.08 · the 1v1 camera follows a super from the floor
                arenaSuperFreeze=ARENA_MOVES.superFreeze;skyFlashTimer=Math.max(skyFlashTimer,18);skyFlashColor='#f5b83d';screenShake=Math.max(screenShake,10);
                spawnFloatingText(fighter.x,fighter.y-58,'⚡ '+arenaMoveText('super')+' '+cmd.toUpperCase(),'#f5b83d',22);
            }else spawnFloatingText(fighter.x,fighter.y-48,'⚡ '+arenaActionText('charging')+' '+cmd.toUpperCase(),'#ffbe0b',16);
            return true;
        }

        function arenaSpecialTargetInDirection(fighter,target,aim,range,width=85){
            const dx=target.x-fighter.x,dy=target.y-fighter.y;
            return aim==='forward'
                ?dx*fighter.facing>-10&&Math.abs(dy)<=width&&Math.hypot(dx,dy)<=range
                :(aim==='up'?-dy:dy)>10&&Math.abs(dx)<=width&&Math.hypot(dx,dy)<=range;
        }
        // MODULE BLOCK G: COMBAT ACTIONS + DAMAGE + K.O. (future js/combat.js).
        function executeFighterSkill(fighter, cmd) {
            if (arenaRuntime.specialSource==='none' || !arenaClassPowersAllowed() || !fighter || fighter.eliminated || fighter.fallDrop > 0) return false;
            cmd = getMatchedSkillCommand(cmd);
            const requiredClass=SKILL_REQUIRED_CLASS[cmd];
            if(!requiredClass||fighter.archetypeKey!==requiredClass)return false;
            if (!getFighterSpecialRule(fighter)) return false;
            const aim=arenaSpecialAim(fighter.activeSpecialAim);
            // Observe the real release once, for AI, chat, tools and Prota alike.
            // Never route this history entry back through commands (which would execute it twice).
            appendFighterCommand(fighter, cmd, 'special',aim);
            // Clear special-charge burst with class-colored particles. Both canvases render it.
            const specialColors = { kame:'#f5b83d', ninja:'#f08a2a', trueno:'#facc15', titan:'#d9482b', esmeralda:'#4ade80' };
            const burstColor = specialColors[fighter.archetypeKey] || fighter.color;
            reserveParticleSlots(22);
            for (let i = 0; i < 22; i++) {
                const angle = Math.PI * 2 * i / 22;
                spawnParticle(fighter.x + Math.cos(angle) * 12, fighter.y + Math.sin(angle) * 12,
                    burstColor, 2.4 + (i % 4) * 0.7, 22 + (i % 8) * 2);
            }

            // Special attacks respect the facing direction at cast time.
            if (cmd === '!kame') {
                playSound('laser');
                screenShake = 12;
                const dir=fighter.facing,dirY=aim==='up'?-1:aim==='down'?1:0;
                addActiveEffect({
                    type: 'energyWave',
                    x: fighter.x + (dirY?0:dir*20),
                    y: fighter.y + dirY*20,
                    dir:dir,dirY,
                    color: '#00f3ff',
                    timer: 36,
                    maxTimer: 36
                });
                spawnFloatingText(fighter.x, fighter.y - 44, `☄️ ${arenaPowerName('!kame')}`, '#f5b83d', 18, 'power');

                getFighterSpecialTargets(fighter,target=>aim==='forward'
                    ?(target.x-fighter.x)*dir>-10&&Math.abs(target.y-fighter.y)<75
                    :arenaSpecialTargetInDirection(fighter,target,aim,720,75)).forEach(target=>{
                    if(!canFighterAttack(fighter,target))return;
                    if(aim==='forward'?(target.x-fighter.x)*dir>-10&&Math.abs(target.y-fighter.y)<75
                        :arenaSpecialTargetInDirection(fighter,target,aim,720,75))
                        applyDamage(target,getFighterSpecialRule(fighter).damage,fighter,true,'special',aim);
                });

            } else if (cmd === '!rasen') {
                playSound('spiral');
                screenShake = 10;
                const dir = fighter.facing;
                if(aim==='forward')fighter.vx=dir*13;
                else{fighter.vx*=.35;fighter.vy=aim==='up'?-11:11;}
                addActiveEffect({
                    type: 'spinOrb',
                    fighterId: fighter.id,
                    x: fighter.x,
                    y: fighter.y,
                    timer: 32,
                    maxTimer: 32
                });
                spawnFloatingText(fighter.x, fighter.y - 44, `🌀 ${arenaPowerName('!rasen')}`, '#f08a2a', 18, 'power');

                const target = findPreferredCombatTarget(fighter, other =>
                    Math.hypot(other.x-fighter.x,other.y-fighter.y)<170
                    &&(aim==='forward'?Math.sign(other.x-fighter.x||dir)===dir:arenaSpecialTargetInDirection(fighter,other,aim,170,100)));
                if (target) applyDamage(target, getFighterSpecialRule(fighter).damage, fighter, true, 'special',aim);

            } else if (cmd === '!trueno') {
                playSound('thunder');
                screenShake = 11;
                skyFlashTimer = 10;
                skyFlashColor = '#c084fc';
                spawnFloatingText(fighter.x, fighter.y - 44, `⚡ ${arenaPowerName('!trueno')}`, '#c084fc', 18, 'power');

                let struck = 0;
                getFighterSpecialTargets(fighter,target=>
                    Math.hypot(target.x-fighter.x,target.y-fighter.y)<300
                    &&(aim==='forward'||arenaSpecialTargetInDirection(fighter,target,aim,300,165))).forEach(target=>{
                        struck++;
                        addActiveEffect({
                            type: 'lightning',
                            x: target.x,
                            y: target.y,
                            timer: 28,
                            maxTimer: 28
                        });
                        applyDamage(target, getFighterSpecialRule(fighter).damage, fighter, true, 'special',aim);
                });
                if (struck === 0) {
                    addActiveEffect({
                        type: 'lightning',
                        x: fighter.x + (aim==='forward'?fighter.facing*90:0),
                        y: fighter.y + (aim==='up'?-90:aim==='down'?90:0),
                        timer: 28,
                        maxTimer: 28
                    });
                }

            } else if (cmd === '!enred' || cmd === '!enredadera') {
                // Espíritu: one command, a chained vine; two targets only in Arena.
                playSound('vine');
                screenShake = Math.max(screenShake, 9);
                const dir = fighter.facing;
                const targets=getFighterSpecialTargets(fighter,other=>{
                    const dx=(other.x-fighter.x)*dir,dy=Math.abs(other.y-fighter.y);
                    if(aim!=='forward')return arenaSpecialTargetInDirection(fighter,other,aim,340,135);
                    return activeMode==='iso'?Math.hypot(other.x-fighter.x,other.y-fighter.y)<300:dx>0&&dx<340&&dy<135;
                });
                let previous=fighter;
                for(const target of targets){
                    reserveParticleSlots(12);
                    for(let step=1;step<=12;step++){const t=step/12;spawnParticle(previous.x+(target.x-previous.x)*t,previous.y+(target.y-previous.y)*t,'#4ade80',3.2+arenaVisualRandom()*1.4,22,.05);}
                    addActiveEffect({type:'thornVine',x:target.x,y:target.y,color:'#4ade80',timer:28,maxTimer:28});
                    applyDamage(target,getFighterSpecialRule(fighter).damage,fighter,true,'special',aim);previous=target;
                }
                if(!targets.length){reserveParticleSlots(8);for(let step=1;step<=8;step++)spawnParticle(fighter.x+(aim==='forward'?dir*step*22:0),fighter.y-6+(aim==='up'?-step*22:aim==='down'?step*22:0),'#4ade80',2.8,18,.05);}
                spawnFloatingText(fighter.x, fighter.y - 44, `🌿 ${arenaPowerName('!enred')}`, '#4ade80', 20, 'power');

            } else if (cmd === '!coloso' || cmd === '!golpecolosal') {
                playSound('colossus');
                screenShake = Math.max(screenShake, 14);
                addActiveEffect({ type: 'titanQuake', x: fighter.x, y: fighter.y + fighter.radius, color: '#f43f5e', timer: 25, maxTimer: 25 });
                getFighterSpecialTargets(fighter,target=>
                    Math.hypot(target.x-fighter.x,target.y-fighter.y)<=135
                    &&(aim==='forward'||arenaSpecialTargetInDirection(fighter,target,aim,135,105))).forEach(target=>{
                    if (!canFighterAttack(fighter, target)) return;
                    const distance = Math.hypot(target.x - fighter.x, target.y - fighter.y);
                    if (distance <= 135) {
                        target.vx += Math.sign(target.x - fighter.x || fighter.facing) * 16 * arenaCombatRules.knockback;
                        applyDamage(target, getFighterSpecialRule(fighter).damage, fighter, true, 'special',aim);
                    }
                });
                reserveParticleSlots(22);
                for (let i = 0; i < 22; i++) spawnParticle(fighter.x + (arenaVisualRandom() - 0.5) * 150, fighter.y + fighter.radius, '#8a7660', 4.5, 24, 0.15);
                spawnFloatingText(fighter.x, fighter.y - 45, `💥 ${arenaPowerName('!coloso')}`, '#fb7185', 21, 'power');

            }
        }

        function applyDamage(target, amount, attacker, isCrit = false, attackType = 'normal',requestedAim='forward') {
            if(target.eliminated||gameState!=='COMBAT'||koSequenceActive)return;
            if(attackType==='special'&&arenaCombatRules.powerMode==='melee')return;
            // v1.12 · Pablo: a fighter lying on the floor takes the hit and its push. After two of them on the
            // same fall it is safe until it gets up, so nobody can be kept on the floor forever.
            const lying=target.downTimer>0;
            if(lying&&(target.downHits||0)>=ARENA_COMBO.downHits)return;
            if (attacker && !canFighterAttack(attacker, target)) return;
            const movesReady = typeof ARENA_MOVES !== 'undefined';
            // v0.72 · The first frames of a dodge or a dash let every hit pass through.
            if (attacker && movesReady && arenaMoveInvulnerable(target)) {
                if (target.dodgeTextTick !== arenaSimulationTick) { target.dodgeTextTick = arenaSimulationTick; spawnFloatingText(target.x, target.y - 30, '💨', '#fff4d6', 14); }
                return;
            }
            if (attacker && attackType !== 'special' && arenaJustBlock(target, attacker)) return;
            if (attackType === 'special' && attacker && attacker === arenaSpecialCaster) {
                const casters = specialCastHits.get(target.id) || new Set();
                casters.add(attacker.id); specialCastHits.set(target.id, casters);
            }
            // Defensive priority: damage reduction -> absorb limited shield pool -> HP.
            if(attacker){target.lastAttacker=attacker;target.lastHitTick=arenaSimulationTick;target.lastHitLife=target.lifeSerial;}
            const damageBeforeHit = Math.max(0, Number(target.damageTaken) || 0);
            const special = attackType === 'special';
            const attackAim=['up','down','groundBounce','upForward','downForward'].includes(requestedAim)?requestedAim:'forward';
            const diagonal=attackAim==='upForward'||attackAim==='downForward';
            const boostedAmount = special
                ? Math.max(1, Math.round(amount * getFighterAttackDamageMultiplier(attacker, 'special') * arenaSpecialDamageFactor(attacker)))
                : amount;
            const rivalry = getArenaClassDamageMultiplier(attacker?.archetypeKey, target.archetypeKey);
            amount = Math.max(1,Math.round(boostedAmount*arenaCombatRules.damage*arenaRoundMod.damage*rivalry));
            // Jugar ahora: each bot hit on your fighter counts less, so a round stays winnable.
            if (!!(target&&(target.isStreamer||target.netCtl)) && attacker && !!!(attacker&&(attacker.isStreamer||attacker.netCtl)) && typeof arenaPlayDamageScale === 'function' && arenaPlayGameActive()) {
                amount = Math.max(1, Math.round(amount * arenaPlayDamageScale()));
            }

            if (target.immunityTimer > 0) amount = Math.max(1, Math.ceil(amount * 0.35));
            // v0.72 · A guard facing the hit blocks it, a perfect one counters, a special chips through.
            let guardChip = false;
            const guardResult = attacker && movesReady ? arenaGuardCheck(target, attacker, special, amount) : null;
            if (guardResult) {
                if (guardResult.blocked) {
                    if (guardResult.counter && !attacker.eliminated) {
                        target.facing = attacker.x >= target.x ? 1 : -1; target.attackAnimTimer = 8;
                        applyDamage(attacker, guardResult.counter, target, false, 'normal', 'forward');
                    }
                    return;
                }
                amount = guardResult.amount; guardChip = !!guardResult.noKnock;
            }
            // v0.85 · Armor of a charged punch: the hit only scratches and doesn't stop it.
            let armored = false;
            if (movesReady && arenaComboOn && !special && attacker && (target.chargeFrames >= ARENA_COMBO.armorFrom || (target.armorUntil || 0) >= arenaSimulationTick)
                && (target.armorHits || 0) < ARENA_COMBO.armorHits) {
                target.armorHits = (target.armorHits || 0) + 1; armored = true;
                amount = Math.max(1, Math.round(amount * ARENA_COMBO.armorDamage));
                target.guardFlash = 6;
                spawnFloatingText(target.x, target.y - 40, '🛡', '#f5b83d', 13);
            }
            let absorbed = 0;
            if (target.shieldTimer > 0 && target.shieldHP > 0) {
                absorbed = Math.min(target.shieldHP, amount);
                target.shieldHP -= absorbed;
                amount -= absorbed;
                if (target.shieldHP <= 0) target.shieldTimer = 0;
                spawnFloatingText(target.x, target.y - 30, `🛡️ −${absorbed}`, '#facc15', 12);
            }
            if (amount > 0) {
                spawnFloatingText(target.x, target.y - 28, isCrit ? `💥 −${amount}` : `−${amount}`,
                    isCrit ? '#ffbe0b' : '#f87171', isCrit ? 16 : 13);
                if (isCrit) { screenShake = Math.max(screenShake, 8); playSound('crit'); }
            }
            // Shield fully absorbs ordinary attacks, including their knockback.
            if (amount === 0) return;

            if (amount > 0 && target.castingSkill) {
                target.castingSkill = null;
                spawnFloatingText(target.x, target.y - 34, '⚡✕', '#fb7185', 15);
            }
            const effectiveDamage=Math.min(Math.max(0,target.hp),amount);
            target.hp=Math.max(0,target.hp-amount);
            target.damageTaken = damageBeforeHit + amount;
            if (!armored) target.hurtTimer = 12;
            // v0.80 · Which of the three hit reactions to draw: head back for hits from below, else they alternate.
            target.hurtPose = attackAim==='up'||attackAim==='upForward'?1:((target.hurtPose||0)+1)%3===1?2:0;
            if(attacker)attacker.damageDealt+=effectiveDamage;

            // Impulse reference is a ground jump (9.4). Specials get twice that.
            // Damage/critical scaling remains moderate, to avoid instant edge eliminations.
            const dirX = target.x >= (attacker ? attacker.x : WORLD_W * 0.5) ? 1 : -1;
            const accumulatedRatio = Math.min(1, damageBeforeHit / Math.max(1, target.maxHp));
            const damageFactor = 1 + Math.min(0.12, Math.max(0, amount - 10) * 0.003);
            // v0.72 · Smash and 1v1: the less life is left, the farther a hit launches.
            const lostRatio = activeMode === 'iso' ? 0 : Math.min(1, Math.max(0, 1 - target.hp / Math.max(1, target.maxHp)));
            const accumulatedFactor = activeMode === 'iso' ? 1 + accumulatedRatio * 0.16 : 1 + lostRatio * ARENA_SMASH_LAUNCH.lostGrowth;
            const criticalFactor = isCrit ? 1.06 : 1;
            // Taps amplify only the normal push, not special attacks or base damage.
            const tapBonus = (!special && attacker && attacker.tapKnockbackTimer > 0)
                ? Math.max(0, Number(attacker.tapKnockbackBonus) || 0) : 0;
            const baselineImpulse = ARENA_GROUND_JUMP_IMPULSE * (special
                ? ARENA_SPECIAL_LAUNCH_MULTIPLIER * (attacker?.activeSpecialFactor ?? 1) : 1);
            const playPushScale = typeof arenaPlayKnockbackScale === 'function' ? arenaPlayKnockbackScale(target) : 1;
            const launchBoost = movesReady ? arenaLaunchBoost : 1;
            if(arenaCombatRules.knockback>0&&playPushScale>0&&!(movesReady&&arenaSkipKnockback)&&!guardChip&&!armored){
                const launchPower = Math.min((special ? 27 * Math.max(1, 1 + ((attacker?.activeSpecialFactor ?? 1) - 1) * ARENA_SMASH_LAUNCH.superCap) : ARENA_SMASH_LAUNCH.normalCap) * (1 + lostRatio * ARENA_SMASH_LAUNCH.capLost) * Math.max(1, launchBoost),
                    baselineImpulse * damageFactor * accumulatedFactor * criticalFactor * (1 + tapBonus) * launchBoost)*arenaCombatRules.knockback*arenaRoundMod.knockback*playPushScale;
                if (movesReady) { arenaStopGuard(target); target.chargeFrames = 0; target.aiCharge = 0; }
                if (lying) { target.downTimer = 0; target.downHits = (target.downHits || 0) + 1; target.comboTaken = 0; }
                // v0.97 · Smash and 1v1: the stronger the launch, the longer the fighter can't act (never less than before).
                // v1.09 · Specials (and supers) leave the longest no-reaction time.
                const knockbackFrames = activeMode === 'iso' ? (special ? 34 : 24)
                    : Math.min(special ? ARENA_SMASH_PHYS.hitstunMaxSpecial : ARENA_SMASH_PHYS.hitstunMax, Math.max(special ? 38 : 24, Math.round(launchPower * ARENA_SMASH_PHYS.hitstunPerPower)));
                target.knockbackTimer = Math.max(Number(target.knockbackTimer) || 0, knockbackFrames);
                if (!!!(target&&(target.isStreamer||target.netCtl)) || arenaPlayGameActive()) target.edgeRecoveryPending = true;

                // v0.85 · Combo hits 1-7, in every mode: a short push on the floor and a stagger.
                const comboStagger=movesReady&&arenaComboOn&&!special&&launchBoost<=1&&target.hp>0&&attacker&&!lying
                    &&(activeMode==='iso'?attackAim!=='groundBounce':attackAim==='forward')&&(target.comboTaken||0)<ARENA_COMBO.hits-1;
                if(comboStagger){
                    const hitStep=arenaComboStep||1,heavy=hitStep===ARENA_COMBO.heavy,lift=hitStep>=ARENA_COMBO.launcher;
                    const push=(heavy?ARENA_COMBO.heavyPush:ARENA_COMBO.push)*arenaCombatRules.knockback*Math.max(.5,playPushScale);
                    if(activeMode==='iso'){
                        const angle=Math.atan2(target.y-attacker.y,target.x-attacker.x);
                        target.vx=Math.cos(angle)*push;target.vy=Math.sin(angle)*push*.78;if(lift)target.vz=hitStep===ARENA_COMBO.launcher?4.2:2.2;else if((target.z||0)<=0)target.vz=0;
                    }else{
                        target.vx=dirX*push;
                        if(lift){
                            // Launcher and air hits: both go up together and hang there while the chain lasts.
                            const up=hitStep===ARENA_COMBO.launcher&&target.onGround?ARENA_COMBO.launchVY:ARENA_COMBO.airVY;
                            target.vy=-up;target.onGround=false;target.comboFloat=ARENA_COMBO.airFrames;target.launchFly=false;
                            attacker.vy=-up*.97;attacker.onGround=false;attacker.comboFloat=ARENA_COMBO.airFrames;
                            attacker.jumpsLeft=Math.max(1,attacker.jumpsLeft||0);
                            const gap=(target.x-dirX*target.radius*1.75)-attacker.x;attacker.x+=Math.max(-14,Math.min(14,gap*.5));attacker.y+=Math.max(-12,Math.min(12,(target.y-attacker.y)*.5));
                        }else if(target.onGround)target.vy=0;
                    }
                    // The attacker steps in with the hit, so the next punch still reaches.
                    if(!!!(attacker&&(attacker.isStreamer||attacker.netCtl))||!arenaMoveLocked(attacker)){
                        // v1.12 · The attacker steps in just enough to stay at striking distance, whatever the push was.
                        const a2=activeMode==='iso'?Math.atan2(target.y-attacker.y,target.x-attacker.x):0;
                        const gap=(activeMode==='iso'?Math.hypot(target.x-attacker.x,target.y-attacker.y):Math.abs(target.x-attacker.x))+push*5.6-target.radius*2.05;
                        const pace=Math.max(-1.5,Math.min(8,gap/9));
                        if(activeMode==='iso'){attacker.stepIn=9;attacker.stepVX=Math.cos(a2)*pace;attacker.stepVY=Math.sin(a2)*pace;}
                        else if(lift)attacker.vx=dirX*push;
                        else if(attacker.onGround){attacker.stepIn=9;attacker.stepVX=dirX*pace;attacker.stepVY=0;}
                    }
                    target.knockbackTimer=Math.min(target.knockbackTimer,8);target.edgeRecoveryPending=false;
                    // v1.09 · Hitstun by hit: the first hits of a chain stun briefly (they can be escaped), later
                    // ones longer, and a heavier hit adds a little, so each hit has its own moment of no reaction.
                    const step=Math.min(ARENA_COMBO.stunByHit.length-1,target.comboTaken||0);
                    const stun=ARENA_COMBO.stunByHit[step]+Math.min(4,Math.max(0,Math.round((amount-12)*.25)));
                    target.hurtTimer=stun;target.staggerTimer=stun;target.comboTaken=(target.comboTaken||0)+1;
                    target.aiCharge=0;
                }else if(diagonal){
                    // Diagonal hits: away from the attacker plus up (launcher) or down (spike).
                    // A spike on a grounded target becomes a short skid instead of nothing.
                    const up=attackAim==='upForward';
                    target.vx=dirX*launchPower*.72;
                    if(activeMode==='iso'){
                        target.vy=(up?-1:1)*launchPower*.62;
                        target.vz=Math.min(9,4+launchPower*.12)*arenaCombatRules.knockback;
                    }else{
                        target.vy=up?-Math.min(22,launchPower*.82):(target.onGround?-launchPower*.3:Math.min(22,launchPower*.78));
                        target.onGround=false;
                    }
                }else if(activeMode==='iso'){
                    target.bowled=null;target.bowlCount=0;
                    const angle=Math.atan2(target.y-(attacker?attacker.y:WORLD_H*.5),target.x-(attacker?attacker.x:WORLD_W*.5));
                    target.vx=attackAim==='forward'?Math.cos(angle)*launchPower
                        :dirX*launchPower*(attackAim==='groundBounce'?.9:.25);
                    target.vy=attackAim==='forward'?Math.sin(angle)*launchPower*.78
                        :attackAim==='groundBounce'?-launchPower*.25:(attackAim==='up'?-1:1)*launchPower*.88;
                    target.vz=(attackAim==='forward'?Math.min(9,4.5+launchPower*.12)
                        :attackAim==='groundBounce'?Math.min(12,launchPower*.8):3.5)*arenaCombatRules.knockback;
                }else if(!arenaComboOn&&(typeof arenaDuelActive==='function'&&arenaDuelActive())&&attackAim==='forward'&&!special&&!isCrit&&launchBoost<=1&&target.hp>0){
                    // v0.80 · Duel: hits 1 and 2 of a chain push the rival a short way on the floor (stagger),
                    // so the chain connects; the finisher, charged hits, criticals and specials still launch.
                    target.vx=dirX*ARENA_DUEL.push*arenaCombatRules.knockback*playPushScale;
                    if(target.onGround)target.vy=0;
                    target.knockbackTimer=Math.min(target.knockbackTimer,10);target.edgeRecoveryPending=false;
                    target.hurtTimer=ARENA_DUEL.stun;
                }else{
                    // v1.09 · Smash launch: a forward hit sends the rival up and away on a diagonal (about 38°,
                    // 42° for specials, a little steeper the more life is lost), and both parts grow with the
                    // launch, so a strong hit carries the fighter off the screen instead of along a flat line.
                    if(attackAim==='forward'){
                        const L=ARENA_SMASH_LAUNCH,deg=(special?L.angleSpecial:L.angle)+lostRatio*L.angleLost,rad=deg*Math.PI/180;
                        const speed=launchPower*(special?L.speedSpecial:L.speed)*(1+lostRatio*L.speedLost);
                        target.vx=dirX*speed*Math.cos(rad);target.vy=-speed*Math.sin(rad)*(L.riseBase+lostRatio*L.riseLost);
                    }else{
                        target.vx=dirX*launchPower*(attackAim==='groundBounce'?.9:.28);
                        target.vy=attackAim==='groundBounce'?-Math.min(24,launchPower*1.05)
                            :(attackAim==='up'?-1:1)*Math.min(26,launchPower*(special?1.1:1));
                    }
                    // Hit while lying on the floor: it pops up off it, so the push really carries.
                    if(lying&&target.vy>-5)target.vy=-5;
                    target.floorBounced=false;
                    target.onGround=false;
                    if((typeof arenaDuelActive==='function'&&arenaDuelActive()))target.duelLaunchAt=arenaSimulationTick;
                }
                if(activeMode!=='iso'&&!comboStagger){
                    target.launchFly=!target.onGround;target.comboFloat=0;target.staggerTimer=0;
                    arenaLaunchInfluence(target);
                }

            }
            // v0.97 · Smash hitlag: the hit freezes the fighter hit and, for a punch, the one who punched.
            const hitlag=attacker&&!(movesReady&&arenaSkipKnockback)&&typeof arenaHitlagFrames==='function'?arenaHitlagFrames(amount):0;
            if((typeof arenaDuelActive==='function'&&arenaDuelActive())&&attacker){
                const big=isCrit||special||launchBoost>1;
                arenaDuelHitstop=Math.max(arenaDuelHitstop,hitlag||(big?ARENA_DUEL.stopBig:ARENA_DUEL.stop));
                if(arenaDuelSparks.length<8)arenaDuelSparks.push({x:target.x-dirX*target.radius*.55,y:target.y-target.radius*.7,t:0,big});
            }else if(hitlag>0){
                target.hitlag=Math.max(target.hitlag||0,hitlag);
                if(!special&&attacker!==target)attacker.hitlag=Math.max(attacker.hitlag||0,hitlag);
            }
            if(!(typeof arenaDuelActive==='function'&&arenaDuelActive())&&attacker&&gameState==='COMBAT'&&typeof arenaDuelSparks!=='undefined'&&arenaDuelSparks.length<24){
                // v0.91 · Every mode marks a landed hit with the contact spark (the white swing arc is gone).
                arenaDuelSparks.push({x:target.x-dirX*target.radius*.55,y:target.y-(target.z||0)-target.radius*.7,t:0,big:!!(isCrit||special)});
            }
            for (let i = 0; i < (isCrit ? 20 : 7); i++) {
                spawnParticle(target.x, target.y, isCrit ? '#ffbe0b' : target.color, isCrit ? 4.8 : 3.8, 26);
            }
            if (target.hp <= 0) handleFighterKO(target, attacker);
        }

        // v1.04 · Golpe final. The fighter who loses the last of their life no longer vanishes on the spot.
        // Volando: the body is sent off the map with a trail and a burst where it leaves. Noqueado: it flies
        // back, bounces on the floor and stays down with stars. Automático: Volando in Arena and Smash,
        // Noqueado in the 1v1. It is only a drawing: rules, returns and results work as before, and friends in
        // Pelear juntos see it because it travels like any other effect.
        const ARENA_ISO_BLAST_SPEED=9.5;
        const ARENA_KO_FLY=Object.freeze({hold:6,fly:26,burst:22}),ARENA_KO_DOWN=Object.freeze({hold:5,g:.55,vy:-8,vx:3.8,bounce:-2.8,life:120});
        function arenaFinisherStyle(mode=activeMode){const v=arenaCombatRules.finisher;return v==='smash'||v==='ko'?v:(mode==='1v1'?'ko':'smash');}
        function spawnArenaKoBody(victim,killer,forced=null){
            if(!victim||!(victim.radius>0))return null;
            const style=forced||arenaFinisherStyle(),r=victim.radius,iso=activeMode==='iso';
            const dir=killer&&killer!==victim&&killer.x!==victim.x?(victim.x>killer.x?1:-1):(victim.facing>0?-1:1);
            const x0=victim.x,y0=victim.y-Math.max(0,victim.z||0)+(victim.fallDrop||0)+r;
            const fx={type:'koBody',style,x:x0,y:y0,r,dir,facing:-dir,archetype:victim.archetypeKey,streamer:!!victim.isStreamer,
                skin:arenaFighterSkin(victim),look:arenaFighterLook(victim),color:victim.color||'#ffffff'};
            if(style==='smash'){
                // Up and away; fast enough to leave the whole map in the flight time.
                const a=.36,cx=Math.cos(a)*dir,cy=-Math.sin(a);// v1.12 · sideways, off the side of the screen
                const tx=cx>0?(WORLD_W+60-x0)/cx:(-60-x0)/cx,ty=(-80-y0)/cy,dist=Math.max(120,Math.min(tx,ty));
                const s=Math.max(16,dist/ARENA_KO_FLY.fly);
                Object.assign(fx,{vx:cx*s,vy:cy*s,ex:x0+cx*dist,ey:y0+cy*dist});
                fx.timer=fx.maxTimer=ARENA_KO_FLY.hold+ARENA_KO_FLY.fly+ARENA_KO_FLY.burst;
            }else{
                // The floor the body lands on: where it stood, or the stage under it; off the stage it just falls.
                const floor=iso?victim.y+r:(victim.onGround?y0:(x0>=STAGE_LEFT&&x0<=STAGE_RIGHT&&y0<=WORLD_H*.79?WORLD_H*.79:null));
                Object.assign(fx,{floor,vx:dir*ARENA_KO_DOWN.vx});
                fx.timer=fx.maxTimer=ARENA_KO_DOWN.hold+ARENA_KO_DOWN.life;
            }
            addActiveEffect(fx);
            return fx;
        }
        // Where a Noqueado body is u ticks after the hit: one arc, one small bounce, then on the floor.
        function arenaKoDownPath(e,u){
            const D=ARENA_KO_DOWN,g=D.g,arc=(vy,t)=>vy*t+g*t*t/2;
            if(e.floor==null)return {x:e.x+e.vx*u,y:e.y+arc(D.vy,u),air:true,land:-1};
            const drop=Math.max(0,e.floor-e.y),t1=(-D.vy+Math.sqrt(D.vy*D.vy+2*g*drop))/g;
            if(u<t1)return {x:e.x+e.vx*u,y:e.y+arc(D.vy,u),air:true,land:-1};
            const t2=-2*D.bounce/g,x1=e.x+e.vx*t1;
            if(u<t1+t2){const v=u-t1;return {x:x1+e.vx*.4*v,y:e.floor+arc(D.bounce,v),air:true,land:v};}
            return {x:x1+e.vx*.4*t2,y:e.floor,air:false,land:u-t1,rest:u-t1-t2};
        }
        function drawArenaKoBodies(ctx,bounds){
            if(gameState!=='COMBAT')return;
            const rays=(x,y,size,col)=>{for(let i=0;i<8;i++){const a=i*Math.PI/4,l=size*(i%2?.6:1);for(let j=1;j<=3;j++){const d=l*j/3;ctx.fillStyle=j===3?col:'#ffffff';ctx.fillRect(Math.round(x+Math.cos(a)*d)-2,Math.round(y+Math.sin(a)*d)-2,4,4);}}};
            const body=(e,x,feet,state,frame,rot)=>{
                ctx.save();ctx.translate(Math.round(x),Math.round(feet-e.r*1.5));if(rot)ctx.rotate(rot);
                ArenaRender.drawPixelFighter(ctx,{x:0,y:e.r*1.5,r:e.r,archetype:e.archetype,state,frame,facing:e.facing,streamer:e.streamer,skin:e.skin,look:e.look});
                ctx.restore();};
            for(const e of activeEffects){
                if(e.type!=='koBody')continue;
                const t=e.maxTimer-e.timer;
                if(e.style==='smash'){
                    const F=ARENA_KO_FLY;
                    if(t<F.hold){body(e,e.x+(Math.ceil(t)%2?2:-2),e.y,'hurt',7,0);rays(e.x,e.y-e.r*1.5,10+t*3,'#ffd166');continue;}
                    const u=Math.min(t-F.hold,F.fly),x=e.x+e.vx*u,y=e.y+e.vy*u,fade=t<F.hold+F.fly?1:Math.max(0,e.timer/F.burst);
                    // Trail: short bars along the path, fading toward the start.
                    const len=Math.hypot(x-e.x,y-e.y),steps=Math.min(fighters.length>16?10:28,Math.ceil(len/20));
                    for(let i=1;i<=steps;i++){const k=i/steps,px=e.x+(x-e.x)*k,py=e.y-e.r*1.4+(y-e.y)*k,w=k>.7?6:4;
                        ctx.globalAlpha=Math.ceil(k*k*fade*4)/4;if(!ctx.globalAlpha)continue;ctx.fillStyle=i%2?'#ffd166':'#ff6b3d';
                        ctx.save();ctx.translate(Math.round(px),Math.round(py));ctx.rotate(Math.atan2(e.vy,e.vx));ctx.fillRect(-12,-w/2,24,w);ctx.restore();}
                    ctx.globalAlpha=1;
                    if(t<F.hold+F.fly&&ArenaRender.intersects(bounds,x,y-e.r*1.5,160))body(e,x,y,'launched',Math.floor(t/5)%3,e.dir*u*.32);
                    if(t>=F.hold+F.fly*.8){
                        // Burst where the body leaves the view: stepped bands pointing back into the stage.
                        const p=Math.min(1,(t-F.hold-F.fly*.8)/(F.burst*.35)),q=Math.max(0,e.timer/F.burst),grow=Math.min(p,q*1.6);
                        const m=6,bx=Math.max(bounds.left+m,Math.min(bounds.right-m,e.ex)),by=Math.max(bounds.top+m,Math.min(bounds.bottom-m,e.ey));
                        const ang=Math.atan2(e.vy,e.vx)+Math.PI,len=200*grow,wid=110*grow;
                        ctx.save();ctx.translate(Math.round(bx),Math.round(by));ctx.rotate(ang);
                        ['#ffffff','#ffe08a','#ff8a3d',e.color].forEach((c,i)=>{const s=1-i*.2;ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(-10,-wid*s/2);ctx.lineTo(len*s,0);ctx.lineTo(-10,wid*s/2);ctx.closePath();ctx.fill();});
                        ctx.restore();
                    }
                }else{
                    const D=ARENA_KO_DOWN;
                    if(t<D.hold){body(e,e.x+(Math.ceil(t)%2?2:-2),e.y,'hurt',7,0);rays(e.x,e.y-e.r*1.5,10+t*3,'#ff8a3d');continue;}
                    const p=arenaKoDownPath(e,t-D.hold);
                    if(!ArenaRender.intersects(bounds,p.x,p.y-e.r*1.5,160))continue;
                    // Dust where it lands and where it bounces.
                    if(p.land>=0&&p.land<14){const a=1-p.land/14;ctx.globalAlpha=Math.ceil(a*4)/4;ctx.fillStyle='#c9b79a';
                        for(let i=0;i<6;i++){const dx=(i-2.5)*9*(1+p.land*.08),dy=-((i*7)%5)-p.land*.6;ctx.fillRect(Math.round(p.x+dx)-2,Math.round(e.floor+dy)-2,5,5);}ctx.globalAlpha=1;}
                    if(p.air)body(e,p.x,p.y,'launched',3+Math.floor(t/5)%3,-e.dir*.25);
                    else{
                        const blink=e.timer<24&&Math.floor(e.timer/3)%2===0;if(blink)continue;
                        body(e,p.x,p.y,'down',p.rest>8?2:p.rest>4?1:0,0);
                        // Three stars circling over the head.
                        const hx=p.x+e.dir*e.r*.85,hy=p.y-e.r*1.9,spin=p.rest*.12;
                        for(let i=0;i<3;i++){const a=spin+i*2.1,sx=Math.round(hx+Math.cos(a)*e.r),sy=Math.round(hy+Math.sin(a)*e.r*.3);
                            ctx.fillStyle='#0b0a14';ctx.fillRect(sx-4,sy-1,9,3);ctx.fillRect(sx-1,sy-4,3,9);ctx.fillStyle='#ffd23f';ctx.fillRect(sx-3,sy,7,1);ctx.fillRect(sx,sy-3,1,7);ctx.fillRect(sx-1,sy-1,3,3);}
                    }
                }
            }
        }

        // The freeze of a duel stops the fight, not the picture: the impact keeps moving.
        function arenaAgeComboFx(){for(let i=activeEffects.length-1;i>=0;i--){const e=activeEffects[i];if(e.type==='comboFx'&&(e.timer-=.6)<=0)activeEffects.splice(i,1);}}
        function drawArenaComboFx(ctx,bounds,zoom){
            if(gameState!=='COMBAT')return;
            for(const e of activeEffects){
                if(e.type==='blastKO'){drawArenaBlast(ctx,bounds,e,zoom);continue;}
                if(e.type!=='comboFx'||!ArenaRender.intersects(bounds,e.x,e.y,240))continue;
                const p=1-e.timer/e.maxTimer,q=1-p,fin=e.kind==='finish',u=fin?3:2,size=fin?52:15+e.step*4;
                if(fin&&e.timer>e.maxTimer*.35){
                    // Speed lines converge on the blow from every side.
                    const far=430/zoom,near=(120+60*p)/zoom;ctx.fillStyle=p<.3?'#ffffff':'#ffe08a';
                    for(let i=0;i<26;i++){const a=i*Math.PI/13+(i*37%10)*.02,from=near*(1+(i*53%10)*.05),len=(far-from)*(.35+(i*29%10)*.05);
                        ctx.save();ctx.translate(e.x,e.y);ctx.rotate(a);ctx.globalAlpha=.75*q;ctx.fillRect(Math.round(from),-1,Math.round(len),(i%3?2:4)/zoom+1);ctx.restore();}
                    ctx.globalAlpha=1;
                }
                ctx.save();ctx.translate(Math.round(e.x),Math.round(e.y));
                if(e.kind!=='block'){
                    // Streaks in a cone along the strike: the hit reads as up, down, sideways or diagonal at a glance.
                    ctx.save();ctx.rotate(e.angle);const n=fin?9:3+Math.ceil(e.step/2);
                    for(let i=0;i<n;i++){const k=(i-(n-1)/2)/Math.max(1,n-1),from=size*(.2+p*1.1),len=size*(1.25-Math.abs(k)*.9)*q*1.3,w=(fin?6:3+e.step*.3)*(1-Math.abs(k)*.8)*q;
                        ctx.save();ctx.rotate(k*.95);ctx.fillStyle='#0b0a14';ctx.fillRect(Math.round(from)-1,-w/2-1,len+2,w+2);ctx.fillStyle=i%2?e.color:'#ffffff';ctx.fillRect(Math.round(from),-w/2,len,w);ctx.restore();}
                    ctx.restore();
                }
                // Star at the point of contact.
                const star=size*(fin?.75:.5)*q*(fin?1:.8+e.step*.05);
                for(const [c,k] of [['#0b0a14',1.18],[e.color,1],['#ffffff',.55]]){ctx.fillStyle=c;for(let i=0;i<4;i++){ctx.save();ctx.rotate(e.angle+i*Math.PI/4);const l=star*k*(i%2?.62:1);ctx.fillRect(-l,-Math.max(1,l*.075),l*2,Math.max(2,l*.15));ctx.restore();}}
                ctx.restore();
                if(fin||e.kind==='block'||e.step===ARENA_COMBO.launcher){const rr=size*(.4+p*1.5);ArenaRender.pixelArc(ctx,e.x,e.y,rr,rr,0,Math.PI*2,q>.5?u+1:u,e.kind==='block'?'#5fd8c4':fin?'#ffffff':e.color,'#0b0a14',p>.6?1:0);}
            }
            ctx.globalAlpha=1;
        }
        // The burst sits on the edge of whatever each capture shows, so both 16:9 and 9:16 see where the fighter left.
        function drawArenaBlast(ctx,bounds,e,zoom){
            const t=e.maxTimer-e.timer,p=Math.min(1,t/7),q=Math.max(0,e.timer/(e.maxTimer*.6)),grow=Math.min(p,q*1.3),k=1/Math.max(.6,zoom);
            const side=Math.abs(Math.cos(e.angle))>.5,x=side?(Math.cos(e.angle)>0?bounds.right:bounds.left):Math.max(bounds.left+30,Math.min(bounds.right-30,e.x)),
                y=side?Math.max(bounds.top+60*k,Math.min(bounds.bottom-60*k,e.y)):bounds.top;
            ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(e.angle+Math.PI);
            const len=330*k*grow,wid=120*k*grow;
            ['#0b0a14',e.color,'#ff8a3d','#ffe08a','#ffffff'].forEach((c,i)=>{const s=1.06-i*.19;ctx.fillStyle=c;
                // Stepped wedge: blocks, not a smooth triangle.
                const rows=9;for(let j=0;j<rows;j++){const f=j/rows,w=wid*s*(1-f)*(j%2?.82:1);ctx.fillRect(Math.round(len*s*f)-4,-w/2,Math.ceil(len*s/rows)+1,w);}});
            ctx.fillStyle='#ffe08a';for(let i=0;i<8;i++){const a=(i-3.5)*.22,d=(60+t*11)*k*(1+(i*31%5)*.08),z=Math.max(2,7*k*q);ctx.fillRect(Math.cos(a)*d-z/2,Math.sin(a)*d-z/2,z,z);}
            ctx.restore();
        }
        // v1.12 · Out of the screen, Smash style: a burst at the edge it left by, pointing back to the stage.
        function arenaBlastKO(f, angle) {
            addActiveEffect({type:'blastKO', x:f.x, y:f.y - f.radius * .5, angle, color:f.color || '#ffffff', timer:40, maxTimer:40});
            screenShake = Math.max(screenShake, 16);
            addKillFeed(`💥 ${getFighterDisplayName(f)} salió volando (KO)`);
            f.hp = 0;
            handleFighterKO(f, f.lastAttacker, true);
        }
        function handleFighterKO(victim, killer, fellOut = false, bodyStyle = null) {
            if(victim.eliminated||koSequenceActive||gameState!=='COMBAT')return;
            victim.hp = 0;
            victim.eliminated = true;
            victim.castingSkill = null;
            if(victim.isStreamer)updateTouchControlsVisibility();
            eliminationOrder.push(ArenaCore.snapshot(victim));
            // v1.04 · A knockout by hits leaves the body on screen (Volando or Noqueado); a fall keeps its pillar.
            const koBody=fellOut?null:spawnArenaKoBody(victim,killer||victim.lastAttacker,bodyStyle);
            playSound('ko',koBody?{style:koBody.style}:undefined);

            const recentHit=victim.lastHitTick==null||(victim.lastHitLife===victim.lifeSerial&&arenaSimulationTick-victim.lastHitTick<=480);
            const creditKiller=recentHit?(killer||victim.lastAttacker):null;
            if (creditKiller && creditKiller.id !== victim.id) {
                creditKiller.kills += 1;
                if(!creditKiller.eliminated)creditKiller.hp=Math.min(creditKiller.maxHp,creditKiller.hp+30);
                recordArenaKO(victim,creditKiller);
            }
            if (typeof arenaNarrateKO === 'function') arenaNarrateKO(victim, creditKiller);
            // v1.13 · Both sides of the K.O. have something to say.
            if (typeof arenaBotMoment === 'function') {
                const by = creditKiller && creditKiller.id !== victim.id ? creditKiller : null;
                arenaBotMoment(by?.isStreamer ? 'outProta' : fellOut || bodyStyle ? 'outFall' : 'out', victim, by);
                if (by && !by.eliminated) arenaBotMoment(victim.isStreamer ? 'koProta' : 'ko', by, victim);
            }

            // Evaluate Re-entry status according to active Rejoin Rule Mode ('3_lives' vs 'timed')
            const playBack = arenaPlayCanReturn(victim);
            if (rejoinRuleMode === '3_lives') {
                if (victim.joinsUsed >= MAX_OPPORTUNITIES) {
                    victim.permanentlyOut = true;
                    announceArenaFallen(victim);
                    spawnFloatingText(
                        Math.max(120, Math.min(WORLD_W - 120, victim.x)),
                        Math.max(90, victim.y - 24),
                        `🚫 ¡${getFighterDisplayName(victim, true)} ${MAX_OPPORTUNITIES}/${MAX_OPPORTUNITIES} VIDAS AGOTADAS!`,
                        '#f43f5e',
                        15
                    );
                    addKillFeed(`🚫 ${getFighterDisplayName(victim, true)} ${runtimeCopy('livesOut')} (${runtimeCopy('eliminated')})`, 'ko');
                    appendChatMessage(
                        '@SistemaArena',
                        victim.platformKey,
                        `🚫 ${getFighterDisplayName(victim, true)} agotó sus ${MAX_OPPORTUNITIES} vidas. ¡Eliminado hasta la siguiente partida!`,
                        'gift'
                    );
                } else {
                    victim.permanentlyOut = false;
                    const remLives = MAX_OPPORTUNITIES - victim.joinsUsed;
                    // v1.06.1 · In Jugar nobody taps a LIVE to come back, so the stream's call to action stays out.
                    const playGame = playBack || arenaPlayGameActive();
                    spawnFloatingText(
                        Math.max(120, Math.min(WORLD_W - 120, victim.x)),
                        Math.max(90, victim.y - 24),
                        playGame
                            ? `❤️ ${getFighterDisplayName(victim, true)} · ${remLives} ${remLives === 1 ? 'vida' : 'vidas'}`
                            : `❤️ ${getFighterDisplayName(victim, true)} cayó (${victim.joinsUsed}/${MAX_OPPORTUNITIES}) • ¡Dale tap tap para reingresar! (${remLives} ${remLives === 1 ? 'vida restante' : 'vidas restantes'})`,
                        '#ffbe0b',
                        14
                    );
                    addKillFeed(playGame
                        ? `❤️ ${getFighterDisplayName(victim, true)} ${runtimeCopy('fell')} (${victim.joinsUsed}/${MAX_OPPORTUNITIES})`
                        : `❤️ ${getFighterDisplayName(victim, true)} ${runtimeCopy('fell')} (${victim.joinsUsed}/${MAX_OPPORTUNITIES}). ¡Dale tap tap!`, 'ko');
                }
            } else {
                // Free: unlimited while the fight remains open. Timed: until 00:00.
                victim.permanentlyOut = false;
                spawnFloatingText(
                    Math.max(120, Math.min(WORLD_W - 120, victim.x)),
                    Math.max(90, victim.y - 24),
                    playBack ? `⏱️ ${getFighterDisplayName(victim, true)} · ${arenaText('timed')}`
                        : arenaPlayGameActive() ? `💥 ${getFighterDisplayName(victim, true)} ${runtimeCopy('fell')}`
                        : `♾️ ${getFighterDisplayName(victim, true)} cayó • ¡Dale tap tap para reingresar!`,
                    '#00f3ff',
                    14
                );
                addKillFeed(localizedKONotice(creditKiller, victim), 'ko');
            }

            victim.playReturnAt = playBack ? arenaSimulationTick + ARENA_PLAY_RETURN_TICKS : 0;
            if (victim.isStreamer) updateTouchControlsVisibility();

            for (let i = 0, n = koBody ? 14 : 32; i < n; i++) {
                spawnParticle(victim.x, victim.y, victim.color, 5.5, 45);
            }
            screenShake = koBody ? 16 : 12;

            // Check how many fighters remain alive
            const remaining = fighters.filter(f => !f.eliminated);
            updateTargetSelectDropdown();


            // Dynamically evaluate if the mode must shift now that a fighter fell (e.g., 9 -> 8 Iso to Smash, or 3 -> 2 Smash to 1v1)
            if (remaining.length >= 2) {
                evaluateArenaMode(false);
            } else {
                // Update alive counters on HUD
                document.getElementById('hudFighterCount16').textContent = `${remaining.length}/${fighters.length}`;
                document.getElementById('hudFighterCount9').textContent = `${remaining.length}/${fighters.length}`;
            }

            // A sole survivor wins immediately in every rule set (lives, timed, or free entry).
            // Show the winner podium now; do not wait for a re-entry window, the clock, or a K.O. animation.
            if (remaining.length <= 1 && !koSequenceActive && !arenaPlayReturning()) {
                const winner=remaining[0]||null;
                triggerFinalKOSequence(winner,winner?'¡'+getFighterDisplayName(winner)+' queda como último luchador en pie!':arenaResultText('help'));
            }
        }

        function triggerFinalKOSequence(winner, subtitleText, titleText = '💥 ¡K.O. DECISIVO! 💥', reason='survival') {
            if (koSequenceActive) return;
            koSequenceActive = true;
            pendingArenaResult=ArenaCore.result(fighters,winner,{reason,eliminations:eliminationOrder});
            updateStreamerJoinButton();
            slowMoFactor = 0.22;
            const roundRevision = arenaRoundRevision;

            ['16', '9'].forEach(sfx => {
                const koOverlay = document.getElementById(`koSlowMoOverlay${sfx}`);
                const koTitle = document.getElementById(`koSlowMoTitle${sfx}`);
                if (koTitle) {
                    koTitle.textContent = reason === 'timed' ? 'FIN!' : 'KO!';
                    koTitle.style.animation = 'none';
                    void koTitle.offsetWidth;
                    koTitle.style.animation = '';
                }
                koOverlay.classList.remove('hidden');
            });

            setTimeout(() => {
                if (roundRevision !== arenaRoundRevision || !koSequenceActive) return;
                ['16', '9'].forEach(sfx => {
                    document.getElementById(`koSlowMoOverlay${sfx}`).classList.add('hidden');
                });
                triggerVictoryScreen(winner,pendingArenaResult);
            }, 2600);
        }

        /* MODULE BLOCK H: PHYSICS + AI + CAMERA TRACKING (future js/physics.js). */
        /*************************************************************************
         * 6. PHYSICS, AI & SMART 9:16 DYNAMIC CAMERA TRACKING
         *************************************************************************/
        // One-way platforms: ascend toward opponents above; drop through when below.
        // The underlying gravity/collision engine remains authoritative.
        function planSpectatorSmashTraversal(fighter, target, groundY, dt) {
            if (!target || !fighter || !autoAttackEnabled || !!(fighter&&(fighter.isStreamer||fighter.netCtl)) || fighter.aiJumpCooldown > 0) return false;
            if (fighter.knockbackTimer > 0 || fighter.comboFloat > 0 || fighter.recoveryJumpUsed || fighter.castingSkill) return false;
            if (fighter.x < STAGE_LEFT + 20 || fighter.x > STAGE_RIGHT - 20) return false;
            const dx = target.x - fighter.x;
            const dy = target.y - fighter.y;
            const nearby = Math.abs(dx) <= 215;
            // A target on a higher ledge requires leaving the lower level.
            if (dy < -50 && nearby) {
                if (fighter.onGround && fighter.jumpsLeft > 0) {
                    fighter.aiJumpCooldown = 38;
                    return performFighterJump(fighter, false, false);
                }
                if (!fighter.onGround && fighter.jumpsLeft > 0 && fighter.vy >= -1 && dy < -85) {
                    fighter.aiJumpCooldown = 46;
                    return performFighterJump(fighter, true, false);
                }
            }
            // Dropping off an elevated one-way ledge to find enemies below it.
            const onUpperPlatform = fighter.y + fighter.radius < groundY - 35;
            if (dy > 55 && fighter.onGround && onUpperPlatform && nearby) {
                fighter.smashDropTimer = 16;
                fighter.onGround = false;
                fighter.y += 5;
                fighter.vy = Math.max(1.5, fighter.vy);
                fighter.aiJumpCooldown = 25;
                return true;
            }
            // Dodging a close opponent's visible swing is an optional tactical jump.
            if (fighter.onGround && nearby && Math.abs(dy) < 50 && Math.abs(dx) < 100
                && target.attackAnimTimer > 4 && arenaRandom() < 0.045) {
                fighter.aiJumpCooldown = 60;
                return performFighterJump(fighter, false, false);
            }
            return false;
        }

        function updatePhysicsAndAI() {
            if(isGamePaused)return;
            // v0.72 · A super holds the whole arena still for a moment.
            if(typeof arenaSuperFreeze!=='undefined'&&arenaSuperFreeze>0){arenaSuperFreeze--;return;}
            // v0.80 · Duel: both fighters hold still for a few frames when a hit lands.
            if(typeof arenaDuelHitstop!=='undefined'&&arenaDuelHitstop>0){arenaDuelHitstop--;if(arenaDuelActive()){arenaAgeComboFx();return;}arenaDuelHitstop=0;}
            // 128 simultaneous special releases can create hundreds of chat
            // records. Attach them in one DOM batch when this tick finishes.
            arenaChatTickBatchActive=true;
            arenaSimulationTick++;drainArenaAudienceQueue();advanceArenaRoundClock();arenaPlayReturnsTick();
            const W = WORLD_W;
            const H = WORLD_H;
            const groundY = H * 0.79;
            const dt = gamePace * slowMoFactor;

            if (screenShake > 0) screenShake *= 0.88;
            if (skyFlashTimer > 0) skyFlashTimer--;

            // Update Confetti in Victory state
            if (gameState === 'VICTORY') {
                confetti.forEach(c => {
                    c.y += c.vy;
                    c.x += c.vx + Math.sin(c.y * 0.03) * 0.5;
                    c.angle += c.spin;
                    if (c.y > H + 120) {
                        c.y = -40;
                        c.x = arenaVisualRandom() * W;
                    }
                });
            }

            // v0.74 Fair turns: fighters move in alternating order each tick. A fixed order let the
            // fighter listed last win almost every even duel (the last to join had a hidden edge).
            const arenaTickOrder=(arenaSimulationTick&1)?fighters.slice().reverse():fighters;
            for (const f of arenaTickOrder) {
                if(f.eliminated||koSequenceActive)continue;

                // Lobby & Victory idle warmup animation
                if (gameState === 'LOBBY' || gameState === 'VICTORY') {
                    f.walkCycle += 0.09 * dt;
                    // Victory uses a presentation actor; battle positions remain unchanged.
                    continue;
                }

                // v0.97 · Hitlag: a fighter in a hit's freeze holds still; a punch pressed meanwhile waits for it.
                if (f.hitlag > 0) { f.hitlag = Math.max(0, f.hitlag - dt); continue; }
                if (f.hitlagAim && (arenaSimulationTick > f.hitlagAimUntil || f.eliminated)) f.hitlagAim = null;
                if (f.hitlagAim && !(f.attackCooldown > 0)) { const aim = f.hitlagAim; f.hitlagAim = null; performMeleeAttack(f, aim); }
                // COMBAT STATE TIMERS
                // v0.81 · Punch timers run at half the pace of movement, so 1× punches like a Smash jab, not twice as fast.
                if (f.attackCooldown > 0) f.attackCooldown -= dt * ARENA_PUNCH_TEMPO;
                if (f.attackAnimTimer > 0) f.attackAnimTimer -= dt * ARENA_PUNCH_TEMPO;
                if (f.hurtTimer > 0) f.hurtTimer -= dt;
                if (f.critBoostTimer > 0) f.critBoostTimer -= dt;
                if (f.shieldTimer > 0) {
                    f.shieldTimer = Math.max(0, f.shieldTimer - dt);
                    if (f.shieldTimer === 0) f.shieldHP = 0;
                }
                if (f.berserkTimer > 0) f.berserkTimer -= dt;
                if (f.tapKnockbackTimer > 0) {
                    f.tapKnockbackTimer = Math.max(0, f.tapKnockbackTimer - 1);
                    if (f.tapKnockbackTimer === 0) f.tapKnockbackBonus = 0;
                }
                // Timers are real simulation seconds, unaffected by the game-pace setting.
                if (f.likeBoostTimer > 0) f.likeBoostTimer = Math.max(0, f.likeBoostTimer - 1);
                if (f.immunityTimer > 0) f.immunityTimer = Math.max(0, f.immunityTimer - 1);
                if (f.knockbackTimer > 0) f.knockbackTimer = Math.max(0, f.knockbackTimer - dt);
                arenaMovesTick(f, dt);
                if (f.aiSpecialCooldown > 0) f.aiSpecialCooldown = Math.max(0, f.aiSpecialCooldown - 1);
                if (f.smashDropTimer > 0) f.smashDropTimer = Math.max(0, f.smashDropTimer - dt);
                if (f.aiJumpCooldown > 0) f.aiJumpCooldown = Math.max(0, f.aiJumpCooldown - dt);
                if (f.classChangeCooldown > 0) f.classChangeCooldown = Math.max(0, f.classChangeCooldown - 1);
                if (f.specialAmplifyTimer > 0) f.specialAmplifyTimer = Math.max(0, f.specialAmplifyTimer - 1);
                if (f.energyRegenerationTimer > 0) f.energyRegenerationTimer = Math.max(0, f.energyRegenerationTimer - 1);
                if (f.healthRegenerationTimer > 0) {
                    f.healthRegenerationTimer = Math.max(0, f.healthRegenerationTimer - 1);
                    f.hp = Math.min(f.maxHp, f.hp + 0.08);
                }
                f.energy = Math.min(100, f.energy + (f.energyRegenerationTimer > 0 ? 0.32 : 0.065) * dt * arenaCombatRules.energyRegen * arenaRoundMod.energyRegen);
                f.radius = 17.5 * (f.berserkTimer > 0 ? 1.28 : 1) * Math.min(1.35, 1 + (f.coopCount - 1) * 0.06);

                // Isometric charges still obey movement, gravity and the real floor edge.
                if (activeMode === 'iso' && f.fallDrop > 0) f.castingSkill = null;
                const castingAtStart = !!f.castingSkill;
                // Process Skill Wind-up Charge if casting
                if (f.castingSkill) {
                    f.vx *= 0.7;
                    f.castingSkill.timer -= dt;
                    if (arenaVisualRandom() < 0.45) {
                        spawnParticle(
                            f.x + (arenaVisualRandom() - 0.5) * 45,
                            f.y + (arenaVisualRandom() - 0.5) * 45,
                            '#ffbe0b', 2.5, 16, -0.1
                        );
                    }
                    if (f.castingSkill.timer <= 0) {
                        const skillToFire=f.castingSkill.cmd;
                        const powerFactor=f.castingSkill.powerFactor??1;
                        const attackAim=f.castingSkill.aim||'forward';
                        f.castingSkill=null;f.activeSpecialFactor=powerFactor;f.activeSpecialAim=attackAim;
                        try{arenaSpecialCaster=f;executeFighterSkill(f,skillToFire);}
                        finally{arenaSpecialCaster=null;f.activeSpecialFactor=1;f.activeSpecialAim='forward';}
                    }
                    if (activeMode !== 'iso') continue;
                }

                // Auto-attack OFF means passive AI: no pursuit, jumps or offensive AI.
                // Gravity, collision and received knockback ALWAYS continue.
                const passiveSpectator = !autoAttackEnabled && !!!(f&&(f.isStreamer||f.netCtl));
                const target = passiveSpectator || (activeMode === 'iso' && (castingAtStart || f.fallDrop > 0)) ? null : findPreferredCombatTarget(f);
                // Each spectator evaluates its own special once per tick. Casting
                // requires energy, an eligible target, range and a real cooldown.
                if (target && tryAutonomousFighterSpecial(f, target) && activeMode !== 'iso') continue;

                const maxSpeed = (f.berserkTimer > 0 ? 2.65 : 1.95)
                    * getFighterMoveSpeedMultiplier(f);
                if (target && !passiveSpectator) arenaMovesAI(f, target);

                // CASE A: ISOMETRIC 2.5D ARENA PHYSICS (9+ Players)
                if (activeMode === 'iso') {
                    if (f.doubleJumpCooldown > 0) f.doubleJumpCooldown -= dt;
                    if (arenaHumanCtl(f)?.keys.jumpPressed) {
                        arenaHumanCtl(f).keys.jumpPressed = false;
                        performIsometricJump(f, true);
                    }
                    if (arenaStepIn(f, dt)) {
                        // Stepping in with a chain hit.
                    } else if (f.knockbackTimer > 0 || castingAtStart || f.castingSkill || arenaMoveLocked(f)) {
                        // Respect the impulse (or a dash) before resuming pursuit or manual movement.
                    } else if (arenaHumanCtl(f)) {
                        const keys = arenaHumanCtl(f).keys;
                        let mx = 0, my = 0;
                        if (keys.a) mx -= 1;
                        if (keys.d) mx += 1;
                        if (keys.w) my -= 1;
                        if (keys.s) my += 1;
                        if (mx !== 0 || my !== 0) {
                            const len = Math.hypot(mx, my);
                            f.vx += (mx / len) * 0.52 * getFighterMoveSpeedMultiplier(f) * dt;
                            f.vy += (my / len) * 0.40 * getFighterMoveSpeedMultiplier(f) * dt;
                            f.facing = mx >= 0 ? 1 : -1;
                            f.walkCycle += 0.16 * dt;
                        }
                    } else if (!!(f&&(f.isStreamer||f.netCtl)) || passiveSpectator) {
                        // Passive spectator drifts to rest, but still flies when hit.
                        f.vx *= Math.pow(0.8, dt);
                        f.vy *= Math.pow(0.8, dt);
                    } else if (target) {
                        let dx = target.x - f.x;
                        let dy = target.y - f.y;
                        let dist = Math.hypot(dx, dy);
                        if (dist < 0.001) {
                            const sign = String(f.id) < String(target.id) ? -1 : 1;
                            dx = sign; dy = 0; dist = 1;
                        }
                        f.facing = dx >= 0 ? 1 : -1;

                        if (dist > f.radius * 2.0) {
                            f.vx += (dx / dist) * 0.42 * getFighterMoveSpeedMultiplier(f) * dt;
                            f.vy += (dy / dist) * 0.34 * getFighterMoveSpeedMultiplier(f) * dt;
                            f.walkCycle += 0.14 * dt;
                        } else {
                            // Don't pin the fighter in place while the attack cooldown is active.
                            if (autoAttackEnabled) performMeleeAttack(f,arenaChooseMeleeAim(f,target,f.radius*3.15));
                            if (dist > f.radius * 1.45) {
                                f.vx += (dx / dist) * 0.08 * dt;
                                f.vy += (dy / dist) * 0.06 * dt;
                            }
                        }
                        // Off-stage jumps use radial recovery rather than platform physics.
                    }

                    // v0.72 · Bots step away from a warned hole or a shrinking ring.
                    if (!!!(f&&(f.isStreamer||f.netCtl)) && !passiveSpectator && f.knockbackTimer <= 0 && !arenaMoveLocked(f) && arenaEvent.kind) {
                        const away = arenaEventAvoid(f);
                        if (away) { f.vx += away[0] * 0.55 * dt; f.vy += away[1] * 0.44 * dt; }
                    }
                    // More lateral momentum over the abyss, without extra physics loops.
                    const launchDrag = f.staggerTimer > 0 ? .86 : f.knockbackTimer > 0 ? 0.955 : (f.fallDrop > 0 ? 0.91 : 0.84);
                    f.vx *= Math.pow(launchDrag, dt);
                    f.vy *= Math.pow(launchDrag, dt);
                    f.x += f.vx * dt;
                    f.y += f.vy * dt;

                    // v1.12 · Arena: whoever crosses the rim still flying fast goes on, off the screen, instead of dropping by it.
                    if (f.knockbackTimer > 0 && Math.hypot(f.vx, f.vy) > ARENA_ISO_BLAST_SPEED && getIsometricArenaPosition(f).outside) {
                        f.hp = 0; addKillFeed(`💥 ${getFighterDisplayName(f)} salió volando (KO)`);
                        handleFighterKO(f, f.lastAttacker, false, 'smash');
                        continue;
                    }
                    if (updateIsometricFloor(f, dt)) {
                        f.castingSkill = null;
                        addActiveEffect({type:'ringOutPillar', x:Math.max(40, Math.min(W - 40, f.x)), y:f.y, color:f.color, timer:32, maxTimer:32});
                        appendChatMessage('@ArenaSystem', f.platformKey, `💥 ${getFighterDisplayName(f)} cayó al abismo.`, 'normal');
                        handleFighterKO(f, f.lastAttacker, true);
                        continue;
                    }
                    if ((!f.isStreamer || arenaPlayGameActive()) && !passiveSpectator) tryIsometricSpectatorRecovery(f);
                    // Sinking bodies cannot stand on, collide with or attack fighters on the floor.
                    if (f.fallDrop > 0) continue;
                }
                // CASE B: SMASH (8..3 Alive) & 1v1 (2 Alive) WITH STAGE EDGES & DOUBLE JUMP RECOVERY
                else {
                    if (f.doubleJumpCooldown > 0) f.doubleJumpCooldown -= dt;
                    // v0.91 · Hanging from or climbing the ledge skips the platform physics this tick.
                    if (arenaLedgeTick(f, dt, passiveSpectator)) continue;
                    const isOffStage = (f.x < STAGE_LEFT + 6 || f.x > STAGE_RIGHT - 6);
                    // Even while stunned by knockback, an expelled spectator attempts
                    // a single aerial recovery ONLY after exceeding the launch distance.
                    if ((!f.isStreamer || arenaPlayGameActive()) && !passiveSpectator) trySpectatorEdgeRecovery(f, groundY);

                    if (arenaStepIn(f, dt)) {
                        // Stepping in with a chain hit.
                    } else if (f.knockbackTimer > 0 || arenaMoveLocked(f)) {
                        // AI and joystick input must not overwrite active knockback, a guard or a dodge.
                        // Jump straight out of a guard.
                        if (arenaHumanCtl(f)?.keys.jumpPressed && f.guarding && f.onGround) {
                            arenaHumanCtl(f).keys.jumpPressed = false; arenaStopGuard(f); performFighterJump(f, false, false);
                        }
                    } else if (arenaHumanCtl(f)) {
                        const keys = arenaHumanCtl(f).keys;
                        if (f.launchFly) {
                            // v1.12 · Coming out of a launch the speed is kept and the direction held steers it.
                            f.vx += ((keys.d ? 1 : 0) - (keys.a ? 1 : 0)) * 0.42 * dt;
                        } else if (keys.a) {
                            f.vx = -maxSpeed * 1.22;
                            if (f.onGround) f.facing = -1;
                            f.walkCycle += 0.18 * dt;
                        } else if (keys.d) {
                            f.vx = maxSpeed * 1.22;
                            if (f.onGround) f.facing = 1;
                            f.walkCycle += 0.18 * dt;
                        } else {
                            f.vx *= Math.pow(0.84, dt);
                        }

                        if (keys.jumpPressed) {
                            keys.jumpPressed = false;
                            if (f.onGround) {
                                performFighterJump(f, false, false);
                            } else if (f.jumpsLeft > 0) {
                                performFighterJump(f, true, isOffStage);
                            }
                        }
                    } else if (passiveSpectator) {
                        if (!f.launchFly) f.vx *= Math.pow(0.85, dt);
                    } else if (!!!(f&&(f.isStreamer||f.netCtl))) {
                        // AI Logic: spectator fighters only. The streamer protagonist is never AI-driven.
                        if (isOffStage) {
                            const dirToCenter = f.x < W * 0.5 ? 1 : -1;
                            f.facing = dirToCenter;
                            f.vx += dirToCenter * 0.44 * dt;
                            if (!f.launchFly) f.vx = Math.max(-maxSpeed * 1.6, Math.min(maxSpeed * 1.6, f.vx));

                            // Edge recovery is the sole automatic jump; the inward steer continues afterward.
                        } else if (target) {
                            const dx = target.x - f.x;
                            const dy = target.y - f.y;
                            if (f.onGround) f.facing = dx >= 0 ? 1 : -1;

                            // Avoid walking blindly off the stage edge unless chasing an airborne target
                            const edgeBuffer = f.likeBoostTimer > 0 ? 16 : 32, flying = f.launchFly && !f.onGround;
                            const nearLeftEdge = f.x < STAGE_LEFT + edgeBuffer && dx < 0;
                            const nearRightEdge = f.x > STAGE_RIGHT - edgeBuffer && dx > 0;

                            const attackReach = f.radius * 3.15;
                            if (Math.abs(dx) > attackReach && !nearLeftEdge && !nearRightEdge) {
                                f.vx += Math.sign(dx) * 0.34 * dt;
                                if (!flying) f.vx = Math.max(-maxSpeed, Math.min(maxSpeed, f.vx));
                                f.walkCycle += 0.14 * dt;
                            } else {
                                if (!flying) f.vx *= Math.pow(0.8, dt);
                                if (autoAttackEnabled && Math.abs(dx) <= attackReach) performMeleeAttack(f,arenaChooseMeleeAim(f,target,attackReach));
                                if (Math.abs(dx) > f.radius * 2.0 && !nearLeftEdge && !nearRightEdge) f.vx += Math.sign(dx) * 0.08 * dt;
                            }

                            planSpectatorSmashTraversal(f, target, groundY, dt);
                        }
                    }

                    arenaSmashGravity(f, dt);
                    const prevY = f.y, wasOnGround = f.onGround;
                    f.x += f.vx * dt;
                    f.y += f.vy * dt;
                    if (wasOnGround) arenaDuelFloorWall(f);
                    // Never allow a damage launch or jump to carry the fighter beyond the visible top edge.
                    // v1.09 · The top of the screen is no ceiling for a fighter flying from a hit: it keeps going
                    // (KO past the top limit, Smash style) instead of bumping against it.
                    if (f.y < f.radius + 2 && !(f.knockbackTimer > 0)) {
                        f.y = f.radius + 2;
                        if (f.vy < 0) f.vy = 0;
                    }
                    // Airborne knockback drifts farther out; the double jump steers inward.
                    // v1.12 · A launched fighter keeps its speed until it lands, grabs the ledge or jumps: it crosses the
                    // screen sideways and leaves it, instead of braking in the air and dropping straight down.
                    if (f.launchFly && f.knockbackTimer > 0 && (arenaSimulationTick & 1)) spawnParticle(f.x - f.vx, f.y - f.vy - f.radius * .5, '#efe6d2', 1.1, 16, 0);
                    const launchDrag = f.launchFly ? ARENA_SMASH_LAUNCH.flyDrag : f.staggerTimer > 0 && wasOnGround ? .86 : f.knockbackTimer > 0
                        ? (isOffStage ? 0.975 : 0.96)
                        : (isOffStage ? 0.945 : 0.91);
                    f.vx *= Math.pow(launchDrag, dt);
                    f.onGround = false;

                    // Smash Floating Platforms Collision
                    if (activeMode === 'smash' && f.vy >= 0 && f.smashDropTimer <= 0 && !(arenaHumanCtl(f)?.keys.s)) {
                        smashPlatforms.forEach(plat => {
                            const px = plat.xPct * W;
                            const py = plat.yPct * H;
                            const pw = plat.wPct * W;
                            if (f.x >= px - 4 && f.x <= px + pw + 4) {
                                if (prevY + f.radius <= py + 11 && f.y + f.radius >= py) {
                                    f.y = py - f.radius;
                                    f.vy = 0;
                                    f.onGround = true;
                                    f.jumpsLeft = f.maxJumps;
                                    f.launchFly = false;
                                    f.recoveryJumpUsed = false;
                                    f.extraRecoveryUsed = false;
                                    f.edgeRecoveryPending = false;
                                }
                            }
                        });
                    }

                    // Main Floating Battle Stage Floor Collision (Only within STAGE_LEFT..STAGE_RIGHT!)
                    if (f.x >= STAGE_LEFT && f.x <= STAGE_RIGHT && f.vy >= 0) {
                        if (prevY + f.radius <= groundY + 14 && f.y + f.radius >= groundY) {
                            f.y = groundY - f.radius;
                            // v1.09 · A fighter thrown hard into the floor bounces once, Smash style, before landing.
                            const SL = ARENA_SMASH_LAUNCH;
                            if (f.knockbackTimer > 0 && !f.floorBounced && f.vy > SL.bounceMin) {
                                f.floorBounced = true; f.vy = -f.vy * SL.bounce; f.vx *= SL.bounceKeepX; f.onGround = false;
                                for (let k = 0; k < 6; k++) spawnParticle(f.x, groundY, '#c9b79a', 2.6, 18);
                                screenShake = Math.max(screenShake, 4);
                                continue;
                            }
                            // v0.80 · Duel: a fighter launched by a finisher, a charged hit or a special lands on the floor and gets up.
                            if (f.duelLaunchAt != null && arenaSimulationTick - f.duelLaunchAt < 180 && f.vy > 1 && (typeof arenaDuelActive==='function'&&arenaDuelActive())) {
                                f.downTimer = ARENA_DUEL.down; f.vx *= .35; f.duelLaunchAt = null; arenaStopGuard(f); f.chargeFrames = 0;
                                for (let k = 0; k < 6; k++) spawnParticle(f.x, groundY, '#c9b79a', 2.6, 18);
                            }
                            f.vy = 0;
                            f.onGround = true; f.launchFly = false; f.comboFloat = 0;
                            f.jumpsLeft = f.maxJumps;
                            f.recoveryJumpUsed = false;
                            f.extraRecoveryUsed = false;
                            f.edgeRecoveryPending = false;
                        }
                    }

                    // v0.91 · Falling past a stage corner grabs the ledge.
                    if (arenaTryLedgeGrab(f)) continue;

                    // The rescue trigger is farther out than the former 25 px
                    // blast bound: do not clamp off-stage fighters before rescue.
                    // A generous outer bound prevents unbounded coordinates.
                    // v1.12 · Blast zones: past the side limit (off the screen) is KO, whether still flying or not; there is no
                    // invisible wall any more. The top one needs a launch, so a jump never kills.
                    const outerReach = activeMode === '1v1' ? ARENA_SMASH_LAUNCH.flyDuel : ARENA_SMASH_LAUNCH.flySmash;
                    const blastSide = f.x < STAGE_LEFT - outerReach || f.x > STAGE_RIGHT + outerReach;
                    if (blastSide || (f.launchFly && f.y + f.radius < ARENA_SMASH_LAUNCH.topLimit)) {
                        arenaBlastKO(f, blastSide ? (f.x < WORLD_W * .5 ? Math.PI : 0) : -Math.PI / 2);
                        continue;
                    }

                    // Ring-out is a full KO: falling below the stage consumes all remaining HP/life.
                    if (f.y - f.radius > H + 48) {
                        addActiveEffect({
                            type: 'ringOutPillar',
                            x: Math.max(60, Math.min(W - 60, f.x)),
                            y: H,
                            color: f.color,
                            timer: 32,
                            maxTimer: 32
                        });
                        screenShake = Math.max(screenShake, 12);
                        spawnFloatingText(Math.max(90, Math.min(W - 90, f.x)), H - 45, `💥 RING OUT: ${getFighterDisplayName(f)} KO`, '#f43f5e', 17);
                        addKillFeed(`💥 ${getFighterDisplayName(f)} cayó fuera de la plataforma (KO)`);
                        f.hp = 0;
                        handleFighterKO(f, f.lastAttacker, true);
                        continue;
                    }
                }

                // Soft Fighter-to-Fighter Separation
                for (const other of fighters) {
                    if (other.id === f.id || other.eliminated || other.fallDrop > 0) continue;
                    const dx = f.x - other.x;
                    const dy = f.y - other.y;
                    const minSep = (f.radius + other.radius) * 0.9;
                    // v0.72 · A launched fighter knocks over the bodies it flies into.
                    if (activeMode === 'iso' && f.knockbackTimer > 0 && Math.abs(dx) < minSep * 1.25 && Math.abs(dy) < minSep * 1.25) arenaTryBowl(f, other);
                    // Reject distant bodies before computing a square root. Keep the
                    // original roster order and sequential separation response.
                    if (Math.abs(dx) >= minSep || Math.abs(dy) >= minSep) continue;
                    const distanceSq = dx * dx + dy * dy;
                    if (distanceSq > 0 && distanceSq < minSep * minSep) {
                        const dist = Math.sqrt(distanceSq);
                        const push = (minSep - dist) * 0.07 * dt;
                        f.x += (dx / dist) * push;
                        if (activeMode === 'iso') f.y += (dy / dist) * push;
                    }
                }
            }

            arenaUpdateEvents(dt);
            resolveMeleeAttacks(); // Update Smart 9:16 Vertical Camera follows; v0.80 duel tether first
            if(typeof arenaDuelTether==='function')arenaDuelTether();
            // Update Smart 9:16 Vertical Camera (Tracks Center of Mass & Bounding Spread of Active Fighters)
            updateSmartCamera9x16();

            let liveParticles = 0;
            for (const p of particles) {
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.vy += (p.gravity || 0.1) * dt;
                p.life -= dt;
                if (p.life > 0) particles[liveParticles++] = p;
            }
            particles.length = liveParticles;

            let liveTexts = 0;
            for (const ft of floatingTexts) {
                ft.y -= 0.85 * dt;
                ft.life -= dt;
                if (ft.life > 0) floatingTexts[liveTexts++] = ft;
            }
            floatingTexts.length = liveTexts;
            if (typeof ArenaFx !== 'undefined') ArenaFx.step(arenaFx);

            let liveEffects = 0;
            for (const effect of activeEffects) {
                effect.timer -= dt;
                if (effect.timer > 0) activeEffects[liveEffects++] = effect;
            }
            activeEffects.length = liveEffects;
            flushArenaTickChatBatch();
        }

        function arenaDuelCameraActive(){return gameState==='COMBAT'&&activeMode==='1v1';}
        // v0.80 · Duel hit spark: eight pixel rays from the point of contact, bigger on strong hits.
        const ARENA_DUEL_SPARK_PAL=['#fff7d6','#ffd166','#ff8a3d'];
        function drawArenaDuelSparks(ctx){
            if(gameState!=='COMBAT'){arenaDuelSparks.length=0;return;}
            for(const sp of arenaDuelSparks){const k=sp.big?1.5:1,n=Math.max(0,1-sp.t/10),u=2;
                for(let i=0;i<8;i++){const a=i*Math.PI/4+(sp.big?.2:0),len=(6+sp.t*2.2)*k*(i%2?.6:1);
                    for(let j=0;j<3;j++){const d=len*(.45+j*.28);ctx.fillStyle=ARENA_DUEL_SPARK_PAL[Math.min(2,j+(sp.t>5?1:0))];
                        ctx.fillRect(Math.round(sp.x+Math.cos(a)*d)-u,Math.round(sp.y+Math.sin(a)*d)-u,u*2*n+1,u*2*n+1);}}
                const c=Math.round(5*k*n);if(c>0){ctx.fillStyle='#ffffff';ctx.fillRect(Math.round(sp.x)-c,Math.round(sp.y)-c,c*2,c*2);}}
        }
        // v0.80 · Street Fighter style: a fixed close zoom, the floor low on the screen, the camera
        // slides sideways between the two fighters and rises only when a head nears the health bars (top).
        // v1.08 · Pablo: like Marvel vs Capcom it never pulls back to fit: 3.52 on the floor, one step back to 3
        // while anyone is in the air. It follows the one up high; the one lower down may leave the bottom of the
        // frame. It stops rising before the one lower down leaves when that one is doing a super (Pablo) or,
        // in Jugar ahora, is your own fighter. A fighter fully out of the frame gets an arrow at that edge (drawArenaDuelOffscreenMarks).
        function frameArenaDuelCamera(c,alive,w,h,zoom,g,top,jumpZoom=0){
            let l=1e9,r=-1e9,hi=null,lo=null,air=false;
            for(const f of alive){const rad=f.radius||17.5,head=f.y-(f.z||0)-rad*2.1,feet=f.y-(f.z||0)+rad;l=Math.min(l,f.x);r=Math.max(r,f.x);
                if((f.z||0)>2)air=true;if(!hi||head<hi.head)hi={f,head};if(!lo||feet>lo.feet)lo={f,feet};}
            // v1.08 · Pablo: 3.52 while both are on the floor, one step back to 3 while anyone is in the air.
            if(air&&jumpZoom)zoom=Math.min(zoom,jumpZoom);
            const p=arenaScreenShake?Math.max(0,Math.min(1,(screenShake-6)/6)):0,z=zoom*(1+.08*p);
            c.zoom+=(z-c.zoom)*(p||z<c.zoom?.25:.12);
            const half=w*.5/c.zoom,edge=ARENA_DUEL.edge,you=typeof arenaProta==='function'?arenaProta():null;
            let mid=(l+r)*.5;
            // v1.08 · The narrow vertical capture can't hold the duel's widest gap at its close zoom: it keeps
            // your fighter (or the one nearer the middle of the stage) and the other one leaves by the side.
            if(alive.length>1&&r-l>2*half-80){const a=you&&alive.includes(you)?you:alive.reduce((b,f)=>Math.abs(f.x-WORLD_W*.5)<Math.abs(b.x-WORLD_W*.5)?f:b);
                mid=Math.max(a.x-half+40,Math.min(a.x+half-40,mid));}
            const x=Math.max(STAGE_LEFT-edge+half,Math.min(STAGE_RIGHT+edge-half,mid));
            const rest=WORLD_H*.79-(g-.56)*h/c.zoom,headRoom=rest-h*.56/c.zoom+h*top/c.zoom;
            let rise=Math.max(0,headRoom-hi.head);
            const tick=typeof arenaSimulationTick==='number'?arenaSimulationTick:0,sup=f=>(f.duelSuperCam||0)>tick;
            if(hi.f!==lo.f&&((you&&lo.f===you)||(sup(lo.f)&&!sup(hi.f))))rise=Math.min(rise,Math.max(0,rest+h*.44/c.zoom-lo.feet-4));
            c.x+=(x-c.x)*.18;c.y+=(rest-rise-c.y)*.3;
        }
        // v1.08 · The arrow shows only while a duel fighter is fully out of the frame (or its body is hidden behind
        // the health bars): a small arrow in its own color at that edge, pointing to it, in screen pixels.
        function drawArenaDuelOffscreenMarks(ctx,viewW,viewH,bounds,zoom){
            if(!arenaDuelCameraActive())return;
            const hud=(viewW<viewH?.2:.17)*viewH,u=3,m=14;
            for(const f of fighters){
                if(f.eliminated||f.fallDrop>0)continue;const rad=f.radius||17.5;
                const sx=(f.x-bounds.left)*zoom,sy=(f.y-(f.z||0)-rad-bounds.top)*zoom,sr=rad*zoom;
                let dir=null;
                if(sy+sr*1.1<hud)dir='up';else if(sy-sr>viewH)dir='down';else if(sx+sr<0)dir='left';else if(sx-sr>viewW)dir='right';
                if(!dir)continue;
                const ax=Math.round(Math.max(m,Math.min(viewW-m,sx))),ay=Math.round(Math.max(hud+m,Math.min(viewH-m,sy)));
                const x=dir==='left'?m:dir==='right'?viewW-m:ax,y=dir==='up'?hud+m:dir==='down'?viewH-m:ay;
                ctx.save();ctx.setTransform(ctx.canvas.width/viewW,0,0,ctx.canvas.height/viewH,0,0);
                ctx.translate(x,y);ctx.rotate({up:0,right:Math.PI/2,down:Math.PI,left:-Math.PI/2}[dir]);
                for(const [col,grow] of [['#0b0a14',1],[f.color||'#ffbe0b',0]])
                    {ctx.fillStyle=col;for(let row=0;row<5;row++)ctx.fillRect((-row-.5-grow)*u,(row-2-grow)*u,(row*2+1+grow*2)*u,u*(1+grow*2));}
                ctx.restore();
            }
        }
        // v0.93 · Smash camera like Super Smash: it frames every fighter with the main floor in view,
        // comes closer when they fight close together and pulls back when one flies off the stage.
        const ARENA_SMASH_CAMERA=Object.freeze({zoom16:[.7,1.45,1],zoom9:[.64,1.18,.8],side:70,top:90,below:30,left:-60,right:1020,bottom:600});
        function arenaSmashCameraActive(){return gameState==='COMBAT'&&activeMode==='smash';}
        function frameArenaSmashCamera(c,alive,w,h,range){
            const S=ARENA_SMASH_CAMERA,floor=WORLD_H*.79;let l=1e9,r=-1e9,t=1e9,b=floor+S.below;
            for(const f of alive){const y=f.y-(f.z||0)+(f.fallDrop||0),rad=f.radius||17.5;
                // v1.12 · The camera stops before the KO limit, so whoever flies out really leaves the screen.
                l=Math.min(l,Math.max(S.left,f.x-rad-S.side));r=Math.max(r,Math.min(S.right,f.x+rad+S.side));t=Math.min(t,y-rad*2.2-S.top);b=Math.max(b,y+rad+S.below);}
            // range: [farthest zoom, closest zoom, share of the height above the phone buttons]
            const uh=h*range[2],z=Math.max(range[0],w/(S.right-S.left),Math.min(range[1],w/Math.max(1,r-l),uh/Math.max(1,b-t)));
            c.zoom+=(z-c.zoom)*(z<c.zoom?.12:.05);
            const hw=w*.5/c.zoom,above=h*.56/c.zoom,under=(uh-h*.56)/c.zoom;
            const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
            const x=clamp((l+r)*.5,S.left+hw,S.right-hw),y=clamp((t+b)*.5+(above-under)*.5,-80+above,S.bottom-under);
            c.x+=(x-c.x)*.1;c.y+=(y-c.y)*.1;
        }
        function updateArenaCamera16x9(alive){
            const R=ARENA_CAMERA16_REST,c=camera16x9;
            if(arenaDuelCameraActive()&&alive.length){c.live=true;return frameArenaDuelCamera(c,alive,960,540,ARENA_DUEL.zoom,ARENA_DUEL.floor,.17,ARENA_DUEL.zoomJump);}
            // v0.95 · Pablo: the 16:9 stream capture keeps its format but follows the Smash camera too.
            if(arenaSmashCameraActive()&&alive.length){c.live=true;return frameArenaSmashCamera(c,alive,typeof arenaMobileView16W==='number'?arenaMobileView16W:960,540,ARENA_SMASH_CAMERA.zoom16);} // v0.93 Consola: the phone's own width
            if(!c.live)return;
            for(const k of ['x','y','zoom'])c[k]+=(R[k]-c[k])*.12;
            if(Math.abs(c.x-R.x)+Math.abs(c.y-R.y)<1&&Math.abs(c.zoom-1)<.002)Object.assign(c,R);
        }
        function updateSmartCamera9x16() {
            const alive = fighters.filter(f => !f.eliminated);
            updateArenaCamera16x9(alive);
            if(arenaDuelCameraActive()&&alive.length){
                // v1.08 · The vertical capture keeps one fixed close zoom too (today's closest), whatever the distance.
                frameArenaDuelCamera(camera9x16,alive,540,960,ARENA_DUEL.zoom9,ARENA_DUEL.floor9,.2);return;}
            if (alive.length === 0 || gameState === 'VICTORY') {
                camera9x16.x += (WORLD_W * 0.5 - camera9x16.x) * 0.1;
                camera9x16.y += (WORLD_H * 0.64 - camera9x16.y) * 0.1;
                camera9x16.zoom += (1.15 - camera9x16.zoom) * 0.1;
                return;
            }

            let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

            alive.forEach(f => {
                minX = Math.min(minX, f.x - 75);
                maxX = Math.max(maxX, f.x + 75);
                minY = Math.min(minY, f.y - 90);
                maxY = Math.max(maxY, f.y + 60);
            });

            const centerX = (minX + maxX) * 0.5;
            const centerY = (minY + maxY) * 0.5;
            const spanX = Math.max(240, maxX - minX);

            // Fit horizontal spread into 540px wide vertical screen smoothly
            let targetZoom = 540 / (spanX * 1.18);
            if (gameState === 'LOBBY') {
                targetZoom = Math.max(0.62, Math.min(1.05, targetZoom));
            } else {
                targetZoom = Math.max(0.64, Math.min(1.18, targetZoom));
            }

            // A gift/share/follow briefly pulls the vertical camera toward its sender.
            let focusX=centerX,focusY=centerY;
            // Jugar ahora: in a crowd the camera leans on your fighter and stops zooming out so far.
            const you=arenaPlayGameActive()&&gameState==='COMBAT'?alive.find(f=>f.isStreamer):null;
            // v0.69: with any number of fighters, the camera keeps you on screen, also when a hit launches you high.
            if(you){const lean=alive.length>=6?.7:.5;focusX=centerX*(1-lean)+you.x*lean;focusY=centerY*(1-lean)+(you.y-(you.z||0)-30)*lean;if(alive.length>=6)targetZoom=Math.max(targetZoom,.82);}
            const focus=you?null:arenaCameraFocusTarget();
            if(!focus&&arenaSmashCameraActive())return frameArenaSmashCamera(camera9x16,alive,540,960,ARENA_SMASH_CAMERA.zoom9);
            if(focus){focusX=centerX*.25+focus.x*.75;focusY=centerY*.25+(focus.y-30)*.75;targetZoom=Math.max(targetZoom,Math.min(1.08,targetZoom+.32));}
            camera9x16.x += (focusX - camera9x16.x) * 0.09;
            camera9x16.y += (Math.min(WORLD_H * 0.68, Math.max(you ? WORLD_H * 0.2 : WORLD_H * 0.45, focusY)) - camera9x16.y) * 0.09;
            camera9x16.zoom += (targetZoom - camera9x16.zoom) * 0.08;
        }

        /*************************************************************************
         * 7. DUAL SIMULTANEOUS RENDERING ENGINE (16:9 AND 9:16 IN PARALLEL)
         *************************************************************************/
        // ==================== 5. HUD, RENDERING, CHAT & SOCIAL EVENTS ====================
        // MODULE BLOCK I: CANVAS RENDERING + HUD DRAWING (future js/render.js).
        function writeArenaHudText(node, text) {
            if (node && node.textContent !== text) node.textContent = text;
        }
        function writeArenaLocalizedHudText(node, source) {
            // Keep Spanish as the observer's source for later language switches,
            // while leaving already-correct localized text nodes untouched.
            if (node && node.textContent !== localizeText(source)) node.textContent = source;
        }
        // Duel HUD labels show actual remaining health; bar fill still uses percentages.
        function formatArenaFighterHp(fighter) {
            return Math.max(0, Math.ceil(fighter.hp)) + ' HP';
        }
        // v1.05 · Lives left for one fighter under Por vidas: the current life counts until it is lost.
        function arenaFighterLivesLeft(fighter) {
            if (!fighter || fighter.permanentlyOut) return 0;
            const max = fighter.maxJoins || MAX_OPPORTUNITIES, used = fighter.joinsUsed || 1;
            return Math.max(0, Math.min(max, fighter.eliminated ? max - used : max - used + 1));
        }
        // The character the skin picks (Kai, Mara…) and its outfit; the classic outfit reads «Clásico».
        function arenaFighterCharacterLabel(fighter) {
            const render = typeof ArenaRender !== 'undefined' ? ArenaRender : null;
            if (!render?.pixelFighterLooks) return '';
            const skin = typeof arenaFighterSkin === 'function' ? arenaFighterSkin(fighter) : 0;
            const look = typeof arenaFighterLook === 'function' ? arenaFighterLook(fighter) : 0;
            const looks = render.pixelFighterLooks(fighter.archetypeKey, skin) || [];
            if (!looks[0]) return '';
            return `${looks[0]} · ${look > 0 && looks[look] ? looks[look] : localizeText('Clásico')}`;
        }
        // Under the duel bar: the fighter's class (the character) and, under Por vidas, its stocks.
        function writeArenaDuelIdentity(side, sfx, fighter) {
            writeArenaHudText(document.getElementById(`${side}Class1v1_${sfx}`), `${CLASS_COMMANDS[fighter.archetypeKey]?.icon || ''} ${getFighterClassTitle(fighter)}`.trim());
            writeArenaHudText(document.getElementById(`${side}Char1v1_${sfx}`), arenaFighterCharacterLabel(fighter));
            const stocks = document.getElementById(`${side}Stocks1v1_${sfx}`);
            if (!stocks) return;
            const lives = rejoinRuleMode === '3_lives';
            if (stocks.classList.contains('hidden') === lives) stocks.classList.toggle('hidden', !lives);
            if (!lives) return;
            const max = fighter.maxJoins || MAX_OPPORTUNITIES, left = arenaFighterLivesLeft(fighter);
            const key = `${side}:${max}:${left}:${currentLanguage}`;
            if (stocks.dataset.stocks === key) return;
            stocks.dataset.stocks = key;
            // Pixel hearts drawn by CSS; lost ones stay grey on the side that faces the VS. Past 5 lives: one heart and ×N.
            const shown = max > 5 ? 1 : max, hearts = [];
            for (let i = 0; i < shown; i++) {
                const heart = document.createElement('i');
                const lost = max > 5 ? left === 0 : (side === 'p1' ? i >= left : i < max - left);
                if (lost) heart.className = 'is-lost';
                hearts.push(heart);
            }
            if (max > 5) hearts.push(document.createTextNode(`×${left}`));
            stocks.replaceChildren(...hearts);
            const label = arenaLifeCount(left);
            if (stocks.title !== label) { stocks.title = label; stocks.setAttribute('aria-label', label); }
        }
        function writeArenaHudWidth(node, percent) {
            const width = `${percent}%`;
            if (node && node.style.width !== width) node.style.width = width;
        }
        const arenaDrawOrder = [];
        let arenaRenderFighterCount=0,arenaLastRenderShake={x:0,y:0};
        const arenaFighterDepthOrder = (a, b) => a.y - b.y;
        const arenaRenderFighterIndex = new Map();
        function renderBothScreensSimultaneously() {
            const fullscreenId = document.fullscreenElement?.id;
            const draw16 = fullscreenId === 'broadcastStageSection' || fullscreenId === 'card-16x9'
                || (fullscreenId !== 'card-9x16' && monitorFocus !== '9:16');
            const draw9 = fullscreenId === 'broadcastStageSection' || fullscreenId === 'card-9x16'
                || (fullscreenId !== 'card-16x9' && monitorFocus !== '16:9');
            // Both captures share one depth order from the same simulation snapshot.
            const orderedFighters = arenaDrawOrder;
            orderedFighters.length = 0;
            if(gameState==='VICTORY'){if(arenaVictoryActor)orderedFighters.push(arenaVictoryActor);}
            else for (const fighter of fighters) if (!fighter.eliminated) orderedFighters.push(fighter);
            orderedFighters.sort(arenaFighterDepthOrder);
            arenaRenderFighterCount=orderedFighters.length;
            // Shared immutable-for-this-frame lookup; prevents 240 effects × 128
            // linear actor searches × two cameras in simultaneous skill bursts.
            arenaRenderFighterIndex.clear();
            for (const fighter of fighters) arenaRenderFighterIndex.set(fighter.id, fighter);
            const shake = sampleArenaScreenShake();arenaLastRenderShake=shake;
            const animationTime = Date.now();
            // Full HD backing stores; logical camera/world coordinates remain unchanged.
            // 1. Render 16:9 Horizontal Broadcast Canvas (1920x1080)
            if (draw16) renderWorldToViewport(ctx16, 960, 540, camera16x9.x, camera16x9.y, camera16x9.zoom, orderedFighters, shake, animationTime, arenaRenderFighterIndex);

            // 2. Render 9:16 Vertical Mobile Broadcast Canvas (1080x1920) with Smart Camera
            if (draw9) renderWorldToViewport(ctx9, 540, 960, camera9x16.x, camera9x16.y, camera9x16.zoom, orderedFighters, shake, animationTime, arenaRenderFighterIndex);

            // 3. Synchronize 1v1 Top Health Bars on Both Screens when in 1v1 Combat
            if (gameState === 'COMBAT' && activeMode === '1v1') {
                // Only surviving fighters are valid HUD contestants; eliminated roster entries stay in history.
                // v1.05 · A fighter about to come back (Jugar, Por vidas or Por tiempo) keeps its side so the lost life shows.
                const survivors = fighters.filter(f => !f.eliminated || f.playReturnAt).slice(0, 2);
                const [p1, p2] = survivors;
                if (p1 && p2) {
                    const p1Pct = Math.max(0, Math.min(100, Math.round((p1.hp / p1.maxHp) * 100)));
                    const p2Pct = Math.max(0, Math.min(100, Math.round((p2.hp / p2.maxHp) * 100)));
                    const p1Energy = Math.max(0, Math.min(100, Math.round(p1.energy)));
                    const p2Energy = Math.max(0, Math.min(100, Math.round(p2.energy)));

                    ['16', '9'].forEach(sfx => {
                        const p1Name = document.getElementById(`p1Name1v1_${sfx}`);
                        const p2Name = document.getElementById(`p2Name1v1_${sfx}`);
                        writeArenaHudText(p1Name, `${p1.platform.icon} ${getFighterDisplayName(p1)}`);
                        writeArenaHudText(p2Name, `${p2.platform.icon} ${getFighterDisplayName(p2)}`);
                        writeArenaHudWidth(document.getElementById(`p1Bar1v1_${sfx}`), p1Pct);
                        writeArenaHudWidth(document.getElementById(`p2Bar1v1_${sfx}`), p2Pct);
                        const p1HpText = document.getElementById(`p1HpText1v1_${sfx}`);
                        const p2HpText = document.getElementById(`p2HpText1v1_${sfx}`);
                        const p1EnergyBar = document.getElementById(`p1Energy1v1_${sfx}`);
                        const p2EnergyBar = document.getElementById(`p2Energy1v1_${sfx}`);
                        const p1EnergyText = document.getElementById(`p1EnergyText1v1_${sfx}`);
                        const p2EnergyText = document.getElementById(`p2EnergyText1v1_${sfx}`);
                        writeArenaHudText(p1HpText, formatArenaFighterHp(p1));
                        writeArenaHudText(p2HpText, formatArenaFighterHp(p2));
                        writeArenaHudWidth(p1EnergyBar, p1Energy);
                        writeArenaHudWidth(p2EnergyBar, p2Energy);
                        writeArenaHudText(p1EnergyText, `${p1Energy}%`);
                        writeArenaHudText(p2EnergyText, `${p2Energy}%`);
                        writeArenaDuelIdentity('p1', sfx, p1);
                        writeArenaDuelIdentity('p2', sfx, p2);
                    });
                }
            }
        }

        // Stage geometry stays separate from moving fighters, particles and HUD.
        function paintArenaStageGeometry(targetCtx) {
            const W = WORLD_W, H = WORLD_H, groundY = H * 0.79;
            // 3. Render Stage Geometry in World Coordinates
            if (activeMode === 'iso' && (gameState === 'COMBAT' || (gameState === 'LOBBY' && fighters.length >= 9))) {
                // ISOMETRIC 2.5D COLOSSEUM FLOOR
                const {centerX:cx, centerY:cy, radiusX:rx, radiusY:ry} = ISOMETRIC_ARENA;

                // The abyss around the ring: a dark void so the drop reads on both crops.
                targetCtx.beginPath();
                targetCtx.ellipse(cx, cy + 15, rx + 20, ry + 20, 0, 0, Math.PI * 2);
                targetCtx.fillStyle = 'rgba(3, 4, 10, 0.78)';
                targetCtx.fill();
                // v0.57: floating sand-and-stone ring drawn as pixel art, cached once.
                const pixelFloor = ArenaRender.paintPixelArenaFloor(targetCtx, cx, cy, rx, ry);
                // The exact edge where fighters fall out.
                targetCtx.beginPath();
                targetCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
                if (!pixelFloor) {
                    targetCtx.fillStyle = '#a88c62';
                    targetCtx.fill();
                }
                targetCtx.lineWidth = 2;
                targetCtx.strokeStyle = 'rgba(226, 96, 58, 0.55)';
                targetCtx.stroke();
            } else {
                // SMASH & 1v1 FLOATING BATTLE STAGE WITH LEFT & RIGHT ABYSS BLAST ZONES
                const stageL = (gameState === 'COMBAT') ? STAGE_LEFT : W * 0.06;
                const stageR = (gameState === 'COMBAT') ? STAGE_RIGHT : W * 0.94;
                const stageW = stageR - stageL;

                // Mist rising from the abyss under the floating stage.
                // v0.59: stone-blue bands that darken in steps (no soft teal mist).
                const abyssBands = ['rgba(44,52,64,0.35)', 'rgba(34,40,49,0.55)', 'rgba(24,28,35,0.72)', 'rgba(16,19,24,0.85)', 'rgba(10,12,16,0.92)'];
                const abyssStep = (H + 360) / abyssBands.length;
                abyssBands.forEach((band, i) => { targetCtx.fillStyle = band; targetCtx.fillRect(-W * 0.25, Math.round(groundY + 10 + i * abyssStep), W * 1.5, Math.ceil(abyssStep)); });

                // v0.57: floating stone island with a grass top; rune-lit corners mark the ledges.
                const deckTheme = gameState === 'VICTORY' ? 'VICTORY' : gameState === 'LOBBY' ? 'LOBBY' : (activeMode === '1v1' ? 'duel' : 'arena');
                if (!ArenaRender.paintPixelStage(targetCtx, stageL, groundY, stageW, deckTheme)) {
                    targetCtx.fillStyle = '#55505f';
                    targetCtx.fillRect(stageL, groundY, stageW, 18);
                }

                // Edge Warning Beacons & Abyss Drop Indicators in Combat
                if (gameState === 'COMBAT') {
                    [stageL, stageR].forEach(edgeX => {
                        targetCtx.fillStyle = '#e2603a';
                        targetCtx.fillRect(edgeX - 4, groundY - 2, 8, 8);
                        targetCtx.fillStyle = '#ffd08a';
                        targetCtx.fillRect(edgeX - 2, groundY, 4, 4);
                        // v0.97: no "ABISMO" label; the dark drop already reads as a fall.
                    });
                }

                // Smash Floating Platforms (Drawn when in Smash mode)
                if (activeMode === 'smash' && gameState === 'COMBAT') {
                    smashPlatforms.forEach(plat => {
                        const px = plat.xPct * W;
                        const py = plat.yPct * H;
                        const pw = plat.wPct * W;

                        // v0.57: mossy stone ledge.
                        if (!ArenaRender.paintPixelLedge(targetCtx, px, py, pw)) {
                            targetCtx.fillStyle = '#7d7788';
                            targetCtx.fillRect(px, py, pw, 12);
                        }
                    });
                }
            }

        }

        // At most one background per live context and one immutable isometric floor.
        // Never cache a whole gameplay frame: fighters, effects and flashes stay live.
        const arenaBackgroundCache = new WeakMap();
        const arenaStaticViewportCache = new WeakMap();
        let arenaIsometricFloorCache = null;
        function paintArenaViewportBackground(targetCtx, viewW, viewH) {
            const theme = gameState === 'LOBBY' || gameState === 'VICTORY' ? gameState : (activeMode === '1v1' ? 'duel' : 'arena');
            const key = `${targetCtx.canvas.width}:${targetCtx.canvas.height}:${theme}`;
            let entry = arenaBackgroundCache.get(targetCtx);
            if (!entry || entry.key !== key) {
                const layer = document.createElement('canvas');
                layer.width = targetCtx.canvas.width; layer.height = targetCtx.canvas.height;
                const painter = layer.getContext('2d');
                painter.setTransform(layer.width / viewW, 0, 0, layer.height / viewH, 0, 0);
                paintArenaSkyGradient(painter, viewW, viewH);
                entry = {key, layer}; arenaBackgroundCache.set(targetCtx, entry);
            }
            targetCtx.drawImage(entry.layer, 0, 0, viewW, viewH);
        }
        // Pixel backdrop (v0.57): one hand-shaded landscape per scene. Screen space,
        // painted once per canvas and theme, so both captures keep their own framing.
        const ARENA_ARCADE_SKIES = {
            LOBBY: ['#070a17', '#1d2853', '#04050c'],
            VICTORY: ['#2a1838', '#b45a4c', '#170a12'],
            duel: ['#12070c', '#712224', '#080305'],
            arena: ['#0e1226', '#41466f', '#06070e']
        };
        function paintArenaSkyGradient(targetCtx, viewW, viewH) {
            const theme = gameState === 'LOBBY' || gameState === 'VICTORY' ? gameState : (activeMode === '1v1' ? 'duel' : 'arena');
            // v0.57: hand-shaded pixel landscape per scene (moonlit ruins, ember crags, castle, golden dawn).
            if (ArenaRender.paintPixelBackdrop(targetCtx, viewW, viewH, theme)) return;
            const [top, mid, bottom] = ARENA_ARCADE_SKIES[theme];
            const bgGrad = targetCtx.createLinearGradient(0, 0, 0, viewH);
            bgGrad.addColorStop(0, top); bgGrad.addColorStop(0.55, mid); bgGrad.addColorStop(0.56, bottom); bgGrad.addColorStop(1, bottom);
            targetCtx.fillStyle = bgGrad;
            targetCtx.fillRect(0, 0, viewW, viewH);
        }
        function paintArenaCachedStage(targetCtx) {
            if (activeMode !== 'iso' || (gameState !== 'COMBAT' && !(gameState === 'LOBBY' && fighters.length >= 9))) {
                paintArenaStageGeometry(targetCtx);
                return;
            }
            const margin = 64, width = WORLD_W + margin * 2, height = WORLD_H + margin * 2;
            if (!arenaIsometricFloorCache) {
                const layer = document.createElement('canvas');
                layer.width = width * 2; layer.height = height * 2;
                const painter = layer.getContext('2d');
                painter.setTransform(2, 0, 0, 2, margin * 2, margin * 2);
                paintArenaStageGeometry(painter);
                arenaIsometricFloorCache = layer;
            }
            targetCtx.drawImage(arenaIsometricFloorCache, -margin, -margin, width, height);
        }
        function paintArenaStaticViewport(targetCtx,viewW,viewH,camX,camY,camZoom,shake) {
            // Only the fixed horizontal camera benefits. Reuse the static scene
            // through quiet frames; shake and flashes keep their original order.
            if(targetCtx!==ctx16||camera16x9.live||shake.x||shake.y||skyFlashTimer>0)return false;
            const platforms=activeMode==='smash'&&gameState==='COMBAT'?JSON.stringify(smashPlatforms):'';
            const key=[gameState,activeMode,fighters.length>=9,currentLanguage,arenaRenderFontRevision,camX,camY,camZoom,platforms].join(':');
            ArenaRender.paintCachedViewport(arenaStaticViewportCache,targetCtx,viewW,viewH,key,painter=>{
                paintArenaSkyGradient(painter,viewW,viewH);
                painter.translate(viewW*.5,viewH*.56);
                painter.scale(camZoom,camZoom);
                painter.translate(-camX,-camY);
                paintArenaCachedStage(painter);
            });
            return true;
        }
        function renderWorldToViewport(targetCtx, viewW, viewH, camX, camY, camZoom, orderedFighters = null, shake = sampleArenaScreenShake(), animationTime = Date.now(), actorIndex = null) {
            targetCtx.save();
            // Rasterize vectors and text at the actual capture resolution, not a CSS upscale.
            targetCtx.setTransform(targetCtx.canvas.width / viewW, 0, 0, targetCtx.canvas.height / viewH, 0, 0);
            const staticScenery=paintArenaStaticViewport(targetCtx,viewW,viewH,camX,camY,camZoom,shake);
            if(!staticScenery)paintArenaViewportBackground(targetCtx, viewW, viewH);

            if (skyFlashTimer > 0) {
                targetCtx.fillStyle = skyFlashColor + '33';
                targetCtx.fillRect(0, 0, viewW, viewH);
            }

            // 2. Apply Camera Transform (Pan, Zoom & Screen Shake)
            if (shake.x || shake.y) targetCtx.translate(shake.x, shake.y);

            targetCtx.translate(viewW * 0.5, viewH * 0.56);
            targetCtx.scale(camZoom, camZoom);
            targetCtx.translate(-camX, -camY);

            if(!staticScenery)paintArenaCachedStage(targetCtx);
            drawArenaEventOverlay(targetCtx, animationTime);

            // 4. Depth-Sort Living Fighters
            const visibleFighters=orderedFighters||(gameState==='VICTORY'?(arenaVictoryActor?[arenaVictoryActor]:[]):fighters.filter(f=>!f.eliminated).sort((a,b)=>a.y-b.y));

            const bounds=getArenaViewportBounds(viewW,viewH,camX,camY,camZoom,shake);
            drawArenaTeamRings(targetCtx,bounds,camZoom,visibleFighters);
            for (const fighter of visibleFighters)if(ArenaRender.intersects(bounds,fighter.x,fighter.y-(fighter.z||0)+(fighter.fallDrop||0),180))drawFighterOnCtx(targetCtx,fighter,animationTime);
            if(activeEffects.length){drawArenaKoBodies(targetCtx,bounds);drawArenaComboFx(targetCtx,bounds,camZoom);}
            if(typeof arenaDuelSparks!=="undefined"&&arenaDuelSparks.length)drawArenaDuelSparks(targetCtx);
            // v0.69 Jugar ahora: the wide view does not move, so a gold arrow at the top edge shows where you are when a hit launches you above it.
            drawArenaDuelOffscreenMarks(targetCtx,viewW,viewH,bounds,camZoom);
            if(gameState==='COMBAT'&&arenaPlayGameActive()&&!arenaDuelCameraActive()){const you=fighters.find(f=>f.isStreamer&&!f.eliminated);
                if(you&&you.y-(you.z||0)-you.radius*2<bounds.top){const u=Math.max(2,Math.round(3/camZoom)),x=Math.round(Math.max(bounds.left+30,Math.min(bounds.right-30,you.x))/u)*u,y=Math.round((bounds.top+6/camZoom)/u)*u;
                    targetCtx.fillStyle='#0b0a14';for(let row=0;row<5;row++)targetCtx.fillRect(x-(row+1)*u-u,y+row*u-u,(row*2+3)*u+u*2,u*3);
                    targetCtx.fillStyle='#ffbe0b';for(let row=0;row<5;row++)targetCtx.fillRect(x-row*u-u,y+row*u,(row*2+1)*u+u*2,u);}}

            // 5. Render Special Effects & Particles
            drawSpecialEffectsOnCtx(targetCtx,bounds,animationTime,actorIndex);

            ArenaRender.drawParticles(targetCtx,particles,bounds,arenaRuntime.quality);

            // 6. Confetti Rain in Victory State
            if (gameState === 'VICTORY') {
                targetCtx.save();
                targetCtx.setTransform(targetCtx.canvas.width / viewW, 0, 0, targetCtx.canvas.height / viewH, 0, 0);
                confetti.forEach(c => {
                    // Celebration covers each whole capture independently of its world camera.
                    // v0.61: square pixel pieces that flip by narrowing, never rotated.
                    const w = Math.max(2, Math.round(c.size * Math.abs(Math.cos(c.angle)))), h = Math.round(c.size * 0.6);
                    targetCtx.fillStyle = c.color;
                    targetCtx.fillRect(Math.round(c.x / WORLD_W * viewW - w / 2), Math.round(c.y / WORLD_H * viewH - h / 2), w, h);
                });
                targetCtx.restore();
            }

            drawArenaSpotlights(targetCtx,bounds,camZoom,animationTime);
            drawArenaChampionCrown(targetCtx,bounds,camZoom);

            if (typeof ArenaFx !== 'undefined') ArenaFx.draw(targetCtx, arenaFx, bounds);
            // 7. Floating Combat Texts
            for (const ft of floatingTexts) {
                if(!ArenaRender.intersects(bounds,ft.x,ft.y,220))continue;
                // A lone effect icon is shown as its drawn effect instead (v0.56).
                // v0.66: event icons are optional; without them only the words remain.
                if(ft.fx&&ft.text===ft.iconText&&!showEventIcons)continue;
                const ftText=showEventIcons||ft.kind==='notice'?ft.text:arenaTextWithoutIcons(ft.text);
                if(!ftText)continue;
                targetCtx.save();
                targetCtx.font = `400 ${Math.round(ft.size*1.25)}px "Jersey 15", "Inter", sans-serif`;
                targetCtx.textAlign = 'center';
                targetCtx.globalAlpha = Math.min(1, ft.life / 18);
                targetCtx.strokeStyle = '#000000';
                targetCtx.lineWidth = 3;
                targetCtx.strokeText(ftText, ft.x, ft.y);
                targetCtx.fillStyle = ft.color;
                targetCtx.fillText(ftText, ft.x, ft.y);
                targetCtx.restore();
            }

            targetCtx.restore();
        }

        // Label metrics are bounded to two entries per fighter. Reuse status
        // lists without allocating nine tiny arrays for every body and capture.
        // Prefer GPU-friendly sprite composition only when a hardware WebGL
        // renderer can be identified. Software Canvas 2D is faster drawing
        // the original vector glyphs/circles, so never force textures there.
        // 'off' and 'force' are explicit local diagnostics only.
        function detectArenaHardwareSpriteSupport() {
            const preference = new URLSearchParams(window.location.search).get('arenaSprites');
            if (preference === 'off') return false;
            if (preference === 'force') return true;
            try {
                const probe = document.createElement('canvas');
                probe.width = probe.height = 1;
                const gl = probe.getContext('webgl', {alpha:false, failIfMajorPerformanceCaveat:true});
                if (!gl) return false;
                const debug = gl.getExtension('WEBGL_debug_renderer_info');
                const renderer = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) || '') : '';
                gl.getExtension('WEBGL_lose_context')?.loseContext();
                return !!renderer && !/swiftshader|llvmpipe|softpipe|lavapipe|software|microsoft basic render/i.test(renderer);
            } catch { return false; }
        }
        const arenaGpuSpritesEnabled = detectArenaHardwareSpriteSupport();
        const arenaFighterLabelCache = new WeakMap();
        const ARENA_STATUS_ICONS = Object.freeze(['👊','❤️','💜','🌟','🔋','💚','🔹','🛡️','💎']);
        const arenaStatusIconCache = new Map([[0, Object.freeze([])]]);
        const MAX_STATUS_ICON_SETS = 64;
        let arenaRenderFontRevision = 0;
        document.fonts?.addEventListener('loadingdone', () => { arenaRenderFontRevision++; });
        // Textures use three pixels per world unit for crisp dual Full HD crops.
        // The WeakMap follows each fighter and invalidates on identity/font/class changes.
        function drawFighterLabelVectors(targetCtx, f, drawX, plateY, nameFont, classFont, packedFighterCount) {
            targetCtx.textAlign = 'center';
            targetCtx.textBaseline = 'alphabetic';
            const oppShort = rejoinRuleMode === '3_lives' ? `${f.joinsUsed}/${MAX_OPPORTUNITIES}` : `#${f.joinsUsed}`;
            const displayName = getFighterDisplayName(f, true);
            const nameLimit = packedFighterCount >= 70 ? 9 : packedFighterCount >= 30 ? 11 : 16;
            const compactName = displayName.length > nameLimit ? `${displayName.slice(0, nameLimit - 1)}…` : displayName;
            const badge = arenaFighterBadge(f);
            // v0.62: Jugar ahora drops the chat badge and the rejoin counter from name tags.
            const displayTag = arenaPlayGameActive() ? compactName : f.coopCount > 1
                ? `${badge} ${compactName} ${oppShort} x${f.coopCount}`
                : `${badge} ${compactName} ${oppShort}`;

            targetCtx.font = `400 ${Math.round(nameFont*1.25)}px "Jersey 15", "Inter", sans-serif`;
            const key = `${arenaRenderFontRevision}|${currentLanguage}|${nameFont}|${classFont}|${displayTag}|${f.archetypeKey}|${f.classTitle}`;
            let entries = arenaFighterLabelCache.get(f);
            if (!entries) { entries = []; arenaFighterLabelCache.set(f, entries); }
            const slot = targetCtx === ctx9 ? 1 : 0;
            if (!entries[slot] || entries[slot].key !== key) {
                entries[slot] = {key, width: targetCtx.measureText(displayTag).width + 10,
                    classTitle: getFighterClassTitle(f),
                    classFont: `400 ${Math.round(classFont*1.25)}px "Jersey 15", "Inter", sans-serif`};
            }
            const textWidth = entries[slot].width;
            targetCtx.fillStyle = 'rgba(16, 14, 22, 0.84)';
            targetCtx.fillRect(drawX - textWidth / 2, plateY - (nameFont + 2), textWidth, nameFont + 5);
            targetCtx.fillStyle = f.isStreamer ? '#ffbe0b' : (f.joinsUsed === MAX_OPPORTUNITIES && rejoinRuleMode === '3_lives' ? '#fda4af' : '#f8fafc');
            targetCtx.fillText(displayTag, drawX, plateY - 1);

            targetCtx.font = entries[slot].classFont;
            targetCtx.fillStyle = f.color;
            targetCtx.fillText(entries[slot].classTitle, drawX, plateY + classFont + 1, 90);

        }


        const ARENA_LABEL_SPRITE_SCALE = 3;
        function drawFighterLabel(targetCtx, f, drawX, plateY, nameFont, classFont, packedFighterCount) {
            if (!arenaGpuSpritesEnabled) return drawFighterLabelVectors(targetCtx, f, drawX, plateY, nameFont, classFont, packedFighterCount);
            const oppShort = rejoinRuleMode === '3_lives' ? `${f.joinsUsed}/${MAX_OPPORTUNITIES}` : `#${f.joinsUsed}`;
            const displayName = getFighterDisplayName(f, true);
            const nameLimit = packedFighterCount >= 70 ? 9 : packedFighterCount >= 30 ? 11 : 16;
            const compactName = displayName.length > nameLimit ? `${displayName.slice(0, nameLimit - 1)}…` : displayName;
            const badge = arenaFighterBadge(f);
            // v0.62: Jugar ahora drops the chat badge and the rejoin counter from name tags.
            const displayTag = arenaPlayGameActive() ? compactName : f.coopCount > 1
                ? `${badge} ${compactName} ${oppShort} x${f.coopCount}`
                : `${badge} ${compactName} ${oppShort}`;
            const key = `${arenaRenderFontRevision}|${currentLanguage}|${nameFont}|${classFont}|${displayTag}|${f.archetypeKey}|${f.classTitle}|${f.color}|${f.isStreamer}|${rejoinRuleMode}`;
            let entries = arenaFighterLabelCache.get(f);
            if (!entries) { entries = []; arenaFighterLabelCache.set(f, entries); }
            const slot = targetCtx === ctx9 ? 1 : 0;
            if (!entries[slot] || entries[slot].key !== key) {
                targetCtx.font = `400 ${Math.round(nameFont*1.25)}px "Jersey 15", "Inter", sans-serif`;
                const textWidth = targetCtx.measureText(displayTag).width + 10;
                const classTitle = getFighterClassTitle(f);
                const spriteWidth = Math.max(textWidth, 94) + 8;
                const spriteTop = -(nameFont + 4);
                const spriteHeight = nameFont + classFont + 11;
                const sprite = document.createElement('canvas');
                sprite.width = Math.ceil(spriteWidth * ARENA_LABEL_SPRITE_SCALE);
                sprite.height = Math.ceil(spriteHeight * ARENA_LABEL_SPRITE_SCALE);
                const brush = sprite.getContext('2d', {alpha:true, willReadFrequently:false});
                brush.setTransform(sprite.width / spriteWidth, 0, 0, sprite.height / spriteHeight, 0, 0);
                brush.translate(spriteWidth / 2, -spriteTop);
                brush.textAlign = 'center';
                brush.textBaseline = 'alphabetic';
                brush.fillStyle = 'rgba(16, 14, 22, 0.84)';
                brush.fillRect(-textWidth / 2, -(nameFont + 2), textWidth, nameFont + 5);
                brush.font = `400 ${Math.round(nameFont*1.25)}px "Jersey 15", "Inter", sans-serif`;
                brush.fillStyle = f.isStreamer ? '#ffbe0b' : (f.joinsUsed === MAX_OPPORTUNITIES && rejoinRuleMode === '3_lives' ? '#fda4af' : '#f8fafc');
                brush.fillText(displayTag, 0, -1);
                brush.font = `400 ${Math.round(classFont*1.25)}px "Jersey 15", "Inter", sans-serif`;
                brush.fillStyle = f.color;
                brush.fillText(classTitle, 0, classFont + 1, 90);
                entries[slot] = {key, sprite, spriteWidth, spriteTop, spriteHeight};
            }
            const entry = entries[slot];
            targetCtx.drawImage(entry.sprite, drawX - entry.spriteWidth / 2, plateY + entry.spriteTop, entry.spriteWidth, entry.spriteHeight);
        }


        function getArenaFighterStatusMask(f) {
            return (f.tapKnockbackTimer > 0 ? 1 : 0)
                | (f.likeBoostTimer > 0 ? 2 : 0) | (f.specialAmplifyTimer > 0 ? 4 : 0)
                | (f.critBoostTimer > 0 ? 8 : 0) | (f.energyRegenerationTimer > 0 ? 16 : 0)
                | (f.healthRegenerationTimer > 0 ? 32 : 0) | (f.immunityTimer > 0 ? 64 : 0)
                | (f.shieldTimer > 0 && f.shieldHP > 0 ? 128 : 0) | (f.berserkTimer > 0 ? 256 : 0);
        }
        function getArenaFighterStatusIcons(f) {
            const mask = getArenaFighterStatusMask(f);
            let icons = arenaStatusIconCache.get(mask);
            if (!icons) {
                icons = [];
                for (let bit = 0; bit < ARENA_STATUS_ICONS.length && icons.length < 5; bit++) {
                    if (mask & (1 << bit)) icons.push(ARENA_STATUS_ICONS[bit]);
                }
                Object.freeze(icons);
                arenaStatusIconCache.set(mask, icons);
                if (arenaStatusIconCache.size > MAX_STATUS_ICON_SETS) {
                    arenaStatusIconCache.delete(arenaStatusIconCache.keys().next().value);
                }
            }
            return icons;
        }

        // Static bodies are painted once and reused as transparent, high-DPI
        // textures by both GPU-compositable Canvas 2D broadcast outputs.
        const arenaFighterBodySprites = new Map();
        const MAX_ARENA_BODY_SPRITES = 72;
        const ARENA_BODY_SPRITE_SCALE = 3;
        function getArenaFighterBodySprite(f) {
            const hurt = f.hurtTimer > 0;
            const key = `${f.radius}|${f.archetypeKey}|${f.color}|${f.headband}|${f.isStreamer}|${f.facing}|${hurt}`;
            let entry = arenaFighterBodySprites.get(key);
            if (entry) return entry;
            const r = f.radius, extent = Math.ceil(r * ArenaRender.FIGHTER_ART_EXTENT + 4), size = extent * 2;
            const sprite = document.createElement('canvas');
            sprite.width = Math.ceil(size * ARENA_BODY_SPRITE_SCALE);
            sprite.height = Math.ceil(size * ARENA_BODY_SPRITE_SCALE);
            const brush = sprite.getContext('2d', {alpha:true, willReadFrequently:false});
            brush.setTransform(sprite.width / size, 0, 0, sprite.height / size, 0, 0);
            brush.translate(extent, extent);
            ArenaRender.drawFighterArt(brush, {r, archetype:f.archetypeKey, color:f.color, headband:f.headband, facing:f.facing, hurt, streamer:f.isStreamer});
            entry = {sprite, extent, size};
            arenaFighterBodySprites.set(key, entry);
            // Bound memory if a long broadcast switches many classes/colors.
            if (arenaFighterBodySprites.size > MAX_ARENA_BODY_SPRITES)
                arenaFighterBodySprites.delete(arenaFighterBodySprites.keys().next().value);
            return entry;
        }

        // v0.54 pixel-art fighters: pick the cached animation frame for the moment.
        // v1.07 · What each fighter did on its last drawing, so landings, turns, guards and dashes
        // can play their first drawings. Kept apart from the fighter so nothing new is sent to friends.
        const ARENA_NO_THRUST = Object.freeze([0, 0]);
        function arenaStrikeThrust(f) {
            if (!(f.attackAnimTimer > 0) || f.hurtTimer > 0 || gameState !== 'COMBAT' || f.attackWindupUntil > arenaSimulationTick) return ARENA_NO_THRUST;
            const t = 1 - Math.min(8, f.attackAnimTimer) / 8, k = t < .25 ? t * 4 : t < .6 ? 1 : Math.max(0, 1 - (t - .6) / .4);
            const aim = f.lastAttackAim || 'forward', back = /ack$/.test(aim), a = ARENA_AIM_ANGLE[aim] || 0, d = f.radius * .42 * k, side = (f.facing < 0 ? -1 : 1) * (back ? -1 : 1);
            // On the floor the feet stay on it: only upward and sideways strikes move the body.
            return [Math.cos(a) * d * side, f.onGround ? Math.min(0, Math.sin(a) * d * .8) : Math.sin(a) * d];
        }
        const arenaPixelAnimMemory = new WeakMap();
        function getArenaFighterPixelPose(f, animationTime) {
            const t = animationTime, pose = arenaFighterPixelPoseNow(f, t);
            // Big crowds (over 16) only use every other drawing, so they keep as many cached sprites as before.
            if (fighters.length > 16 && (pose.state === 'idle' || pose.state === 'run' || pose.state === 'attack' || /^(hit|air)/.test(pose.state))) pose.frame -= pose.frame % 2;
            // v1.13 · With over 32 on screen the strikes of a chain share two drawings: nearly a hundred looks at once stay light.
            if (fighters.length > 32 && /^k\d/.test(pose.state)) pose.state = Number(pose.state.slice(1)) % 2 ? 'hit2' : 'attack';
            if (fighters.length > 64 && pose.state !== 'run') pose.frame -= pose.frame % 4;
            return pose;
        }
        function arenaFighterPixelPoseNow(f, t) {
            let m = arenaPixelAnimMemory.get(f);
            if (!m) { m = {air:false, facing:f.facing, landAt:-1e9, turnAt:-1e9, guard:false, guardAt:-1e9, dash:false, dashAt:-1e9}; arenaPixelAnimMemory.set(f, m); }
            const rich = fighters.length <= 16, iso = activeMode === 'iso', combat = gameState === 'COMBAT';
            const airborne = rich && combat && (iso ? (f.z || 0) > 6 : !f.onGround && !(f.fallDrop > 0));
            if (m.air && !airborne && combat) m.landAt = t;
            m.air = airborne;
            if (f.facing !== m.facing) { if (!airborne && t - m.turnAt > 260) m.turnAt = t; m.facing = f.facing; }
            const guarding = !!f.guarding, dashing = f.dodgeTimer > 0 || f.dashTimer > 0;
            if (guarding && !m.guard) m.guardAt = t; m.guard = guarding;
            if (dashing && !m.dash) m.dashAt = t; m.dash = dashing;
            if (f.dizzyTimer > 0) return {state:'dizzy', frame:Math.floor(t / 110) % 8};
            // v0.80 · Lying on the floor after a launch (it bounces once), then getting up in five steps.
            if (f.downTimer > 0) {
                if (f.downTimer > ARENA_DUEL.getup) { const lying = ARENA_DUEL.down - f.downTimer; return {state:'down', frame:lying < 4 ? 0 : lying < 8 ? 1 : 2}; }
                return {state:'getup', frame:Math.max(0, Math.min(4, Math.floor((1 - f.downTimer / ARENA_DUEL.getup) * 5)))};
            }
            // v0.91 · Hanging from the ledge and climbing back up.
            if (f.ledgeHang) return {state:'hang', frame:Math.floor(t / 220) % 4};
            if (f.ledgeClimb > 0) return {state:'climb', frame:Math.max(0, Math.min(5, Math.floor((1 - f.ledgeClimb / ARENA_LEDGE.climb) * 6)))};
            const up = iso ? (f.vz || 0) : -(f.vy || 0);
            if (airborne && f.knockbackTimer > 0 && (f.hurtTimer > 0 || f.launchFly)) return {state:'launched', frame:(up > 0 ? 0 : 3) + Math.floor(t / 80) % 3};
            // Each reaction plays its snap, its pose and the way back.
            if (f.hurtTimer > 0) return {state:'hurt', frame:rich ? (f.hurtPose || 0) * 3 + (f.hurtTimer > 9 ? 0 : f.hurtTimer > 4 ? 1 : 2) : 1};
            if (dashing) { const left = f.dashTimer > 0 ? f.dashTimer : f.dodgeTimer, since = t - m.dashAt; return {state:'dash', frame:since < 60 ? 0 : left <= 3 ? 3 : 1 + Math.floor(since / 70) % 2}; }
            if (guarding) { const since = t - m.guardAt; return {state:'guard', frame:f.guardFlash > 0 ? 3 : since < 50 ? 0 : since < 100 ? 1 : 2}; }
            if (f.chargeFrames >= ARENA_MOVES.chargeMin) return {state:'attack', frame:2 + Math.floor(t / 120) % 2};
            if (f.castingSkill) {
                const charge = 1 - f.castingSkill.timer / Math.max(1, f.castingSkill.maxTimer);
                return {state:'attack', frame:1 + Math.max(0, Math.min(2, Math.floor(charge * 3)))};
            }
            // v0.80 · During the duel wind-up the drawing pulls back (frames 2-3) before the hit.
            if (f.attackAnimTimer > 0 && f.attackWindupUntil > (typeof arenaSimulationTick!=='undefined'?arenaSimulationTick:0))
                return {state:f.attackMove || 'attack', frame:f.attackWindupUntil - (typeof arenaSimulationTick!=='undefined'?arenaSimulationTick:0) > 1 ? 2 : 3};
            // The hit and its follow-through: drawings 4-11 over the same time as before.
            if (f.attackAnimTimer > 0)
                return {state:f.attackMove || 'attack', frame:Math.max(4, Math.min(11, 4 + Math.floor((1 - Math.min(8, f.attackAnimTimer) / 8) * 8)))};
            // v1.07 · In the air the drawing follows the jump: push-off, tuck, top, reaching for the floor.
            if (airborne) {
                const J = iso ? (typeof ISOMETRIC_ARENA !== 'undefined' ? ISOMETRIC_ARENA.jumpSpeed : 6.2) : (typeof ARENA_SMASH_PHYS !== 'undefined' ? ARENA_SMASH_PHYS.jumpV : 9.4), r = up / J;
                if (r < -1.1) return {state:'fall', frame:Math.floor(t / 120) % 4};
                return {state:'jump', frame:r > .75 ? 0 : r > .45 ? 1 : r > .15 ? 2 : r > -.15 ? 3 : r > -.6 ? 4 : 5};
            }
            const presenting = gameState === 'LOBBY' || gameState === 'VICTORY';
            const moving = !presenting && (Math.abs(f.vx || 0) > 0.5 || (iso && Math.abs(f.vy || 0) > 0.5));
            // v1.07 · Knees give on landing, and the body pivots when it turns around.
            const landed = t - m.landAt;
            if (rich && landed >= 0 && landed < (moving ? 100 : 150)) return {state:'land', frame:Math.min(2, Math.floor(landed / 50))};
            const turned = t - m.turnAt;
            if (rich && !presenting && turned >= 0 && turned < 135) return {state:'turn', frame:Math.min(2, Math.floor(turned / 45))};
            if (moving) {
                const tau = Math.PI * 2, cycle = (((f.walkCycle || 0) % tau) + tau) % tau;
                return {state:'run', frame:Math.floor(cycle / tau * 12) % 12};
            }
            return {state:'idle', frame:Math.floor(t / 85 + (f.walkCycle || 0) * 3) % 12};
        }

        function drawFighterOnCtx(targetCtx, f, animationTime = Date.now()) {
            targetCtx.save();
            // v0.80 · The fighter that was hit trembles during the duel's freeze.
            if (typeof arenaDuelHitstop !== 'undefined' && arenaDuelHitstop > 0 && f.hurtTimer > 0 && (typeof arenaDuelActive==='function'&&arenaDuelActive())) targetCtx.translate(arenaDuelHitstop % 2 ? 1.5 : -1.5, 0);
            else if (f.hitlag > 0 && f.hurtTimer > 0) targetCtx.translate(Math.ceil(f.hitlag) % 2 ? 1.5 : -1.5, 0);
            if (activeMode === 'iso' && f.fallDrop > 0) {
                // The floor occludes bodies below it, including a failed return under the rim.
                targetCtx.beginPath();
                targetCtx.rect(-WORLD_W * 2, -WORLD_H * 2, WORLD_W * 5, WORLD_H * 5);
                targetCtx.ellipse(ISOMETRIC_ARENA.centerX, ISOMETRIC_ARENA.centerY, ISOMETRIC_ARENA.radiusX, ISOMETRIC_ARENA.radiusY, 0, 0, Math.PI * 2);
                targetCtx.clip('evenodd');
            }
            const drawX = f.x;
            const drawY = f.y - Math.max(0, f.z || 0) + (f.fallDrop || 0);
            const r = f.radius;
            // The pixel body stands on the hitbox floor and reaches about two radii
            // above its centre; rings and labels follow the visible body.
            const bodyY = drawY - r * 0.46;
            if (f.fallDrop > 0) targetCtx.globalAlpha = Math.max(0.18, 1 - f.fallDrop / 140);

            if (gameState === 'LOBBY') {
                // v0.66: a low stone step with the fighter's colour, not a coloured oval.
                ArenaRender.pixelPedestal(targetCtx, f.x, f.y + r * 0.92, r * 1.3, 2, f.color, fighters.length > 64 ? null : '#0b0a14');
            } else if (f.fallDrop <= 0 && (activeMode !== 'iso' || !getIsometricArenaPosition(f).outside)) {
                // A fighter falling off the isometric floor no longer casts a floor shadow.
                // v0.66: the shadow is a flat stepped block shape, not a smooth oval.
                ArenaRender.pixelShadow(targetCtx, f.x, f.y + r * 0.85, r * 0.95, r * 0.3, 2);
            }
            // Jugar ahora: gold floor corners stay under your fighter, so you find yourself in a crowd.
            if (f.isStreamer && gameState === 'COMBAT' && f.fallDrop <= 0 && arenaPlayGameActive() && !(typeof arenaDuelActive==='function'&&arenaDuelActive())) {
                ArenaRender.pixelFloorMark(targetCtx, f.x, f.y + r * 0.9, r * 1.45, r * 0.46, 3, '#ffbe0b', '#0b0a14');
            }

            if (f.castingSkill) {
                // v0.59: eight square pips that light up in gold as the power charges.
                const chargePct = 1 - (f.castingSkill.timer / f.castingSkill.maxTimer), ringR = r * (2.2 - chargePct * 0.8);
                const lit = Math.ceil(Math.max(0, Math.min(1, chargePct)) * 8);
                for (let pip = 0; pip < 8; pip++) {
                    const a = pip * Math.PI / 4 - Math.PI / 2, px = Math.round(drawX + Math.cos(a) * ringR), py = Math.round(bodyY + Math.sin(a) * ringR);
                    targetCtx.fillStyle = '#0b0a14'; targetCtx.fillRect(px - 5, py - 5, 10, 10);
                    targetCtx.fillStyle = pip < lit ? '#f5b83d' : '#5c4d3f'; targetCtx.fillRect(px - 4, py - 4, 8, 8);
                }
            }

            if (f.berserkTimer > 0) {
                // v0.59: pixel flames that flicker in steps around the body (no soft glow).
                const flick = Math.floor(animationTime / 90), base = Math.round(drawY + r * 0.9), u = Math.max(3, Math.round(r / 6));
                for (let col = -5; col <= 5; col++) {
                    const h = u * (3 + ((col * 7 + flick + ((Number(f.id) || 0) * 3)) % 4 + 4) % 4) * (Math.abs(col) > 3 ? 0.7 : 1);
                    const x = Math.round(drawX + col * u * 1.1 - u / 2);
                    targetCtx.fillStyle = Math.abs(col) % 3 ? '#f08a2a' : '#d9482b'; targetCtx.fillRect(x, Math.round(base - h), u, Math.round(h));
                    if ((col + flick) % 3 === 0) { targetCtx.fillStyle = '#f5b83d'; targetCtx.fillRect(x, Math.round(base - h - u), u, u); }
                }
            }

            const pixelPose = getArenaFighterPixelPose(f, animationTime);
            if (gameState === 'COMBAT') drawArenaMoveTrail(targetCtx, f, drawX, drawY, r, pixelPose);
            // v1.12 · The whole body goes with the strike, in the direction it is thrown.
            const thrust = arenaStrikeThrust(f);
            const pixelDrawn = ArenaRender.drawPixelFighter && ArenaRender.drawPixelFighter(targetCtx, {x:drawX + thrust[0], y:drawY + r + thrust[1], r,
                archetype:f.archetypeKey, state:pixelPose.state, frame:pixelPose.frame, facing:f.facing, streamer:f.isStreamer,
                skin:typeof arenaFighterSkin==='function'?arenaFighterSkin(f):0,
                look:typeof arenaFighterLook==='function'?arenaFighterLook(f):0});
            if (!pixelDrawn) {
            const tailWave = Math.sin(animationTime * 0.01 + f.walkCycle) * 4.5;
            targetCtx.strokeStyle = f.headband;
            targetCtx.lineWidth = 4;
            targetCtx.lineCap = 'round';
            targetCtx.beginPath();
            targetCtx.moveTo(drawX - f.facing * r * 0.6, drawY - r * 0.35);
            targetCtx.quadraticCurveTo(
                drawX - f.facing * r * 1.4,
                drawY - r * 0.5 + tailWave,
                drawX - f.facing * r * 1.85,
                drawY - r * 0.2 - tailWave
            );
            targetCtx.stroke();

            const bob = Math.sin(f.walkCycle) * 2.2;
            if (arenaGpuSpritesEnabled) {
                const bodySprite = getArenaFighterBodySprite(f);
                targetCtx.drawImage(bodySprite.sprite, drawX - bodySprite.extent,
                    drawY + bob - bodySprite.extent, bodySprite.size, bodySprite.size);
            } else {
                // Software rendering draws the same arcade art, with less detail in big crowds.
                targetCtx.save();
                targetCtx.translate(drawX, drawY + bob);
                ArenaRender.drawFighterArt(targetCtx, {r, archetype:f.archetypeKey, color:f.color, headband:f.headband, facing:f.facing, hurt:f.hurtTimer > 0, streamer:f.isStreamer, lite:fighters.length > 64 ? 'min' : fighters.length > 24 ? 'crowd' : true});
                targetCtx.restore();
            }
            }
            // v0.91 · The white swing arc is gone in every mode: the sprite draws a streak in the class
            // color on the hit frames and a contact spark marks the hit.

            // Labels, icons and bars keep the old clearance above the top of the
            // drawn body: the pixel fighter's head or, as a fallback, the ball.
            const headTop = pixelDrawn ? drawY + r - ArenaRender.pixelFighterHeadroom(f.archetypeKey, r, typeof arenaFighterSkin === 'function' ? arenaFighterSkin(f) : 0, typeof arenaFighterLook === 'function' ? arenaFighterLook(f) : 0) : drawY - r;
            const markInk = fighters.length > 64 ? null : '#0b0a14';
            if (f.immunityTimer > 0) {
                // v0.66 immunity: teal sparks blink in turn around the body, no ring over it.
                ArenaRender.pixelImmunity(targetCtx, drawX, headTop, drawY + r, r * 1.35, 2, animationTime);
            }
            if (gameState === 'COMBAT') drawArenaMoveOverlay(targetCtx, f, drawX, bodyY, headTop, r, animationTime, markInk);
            if (f.shieldTimer > 0) {
                // v0.66 shield: four gold shield plates turn around the body in 45° steps.
                ArenaRender.pixelShieldPlates(targetCtx, drawX, bodyY, r * 1.5, Math.floor(animationTime / 160) % 8 * Math.PI / 4, 2, ArenaRender.FX_PAL.gold, markInk);
            }
            if (gameState === 'COMBAT') {
                // v0.66: active boosts are small looping pixel effects around the body.
                // Their old icons stay available as an option in the on-screen info menu.
                const statusMask = getArenaFighterStatusMask(f);
                if (statusMask & 63) ArenaRender.pixelStatusFx(targetCtx, {x:drawX, top:headTop, feet:drawY + r, r, mask:statusMask & 63,
                    time:animationTime, seed:Number(f.id) || 0, facing:f.facing || 1, unit:2});
                const statusIcons = showStatusIcons ? getArenaFighterStatusIcons(f) : [];
                if (statusIcons.length) {
                    targetCtx.font = '11px sans-serif';
                    targetCtx.textAlign = 'center';
                    targetCtx.textBaseline = 'middle';
                    const width = statusIcons.length * 14;
                    statusIcons.forEach((icon, i) => targetCtx.fillText(icon,
                        drawX + (i + 0.5) * 14 - width / 2, headTop - 47));
                }
            }
            const portraitLabel = targetCtx === ctx9;
            const packedFighterCount = arenaRenderFighterCount;
            const nameFont = portraitLabel
                ? (packedFighterCount <= 8 ? 12 : packedFighterCount <= 32 ? 10 : packedFighterCount <= 80 ? 9 : 7.4)
                : (packedFighterCount <= 8 ? 9 : packedFighterCount <= 80 ? 8 : 7.2);
            const classFont = portraitLabel
                ? (packedFighterCount <= 8 ? 9 : packedFighterCount <= 32 ? 8 : 7)
                : (packedFighterCount <= 8 ? 8 : 7);
            const plateY = headTop - (portraitLabel ? 24 : 22);
            if(shouldShowFighterLabel(f))drawFighterLabel(targetCtx, f, drawX, plateY, nameFont, classFont, packedFighterCount);

            if (gameState !== 'LOBBY' && (shouldShowFighterHpBar(f) || shouldShowFighterEnergyBar(f))) {
                const barW = 44;
                if (shouldShowFighterHpBar(f)) {
                    const hpPct = Math.max(0, f.hp / f.maxHp);
                    targetCtx.fillStyle = 'rgba(15, 23, 42, 0.92)';
                    targetCtx.fillRect(drawX - barW / 2, plateY + 13, barW, 5);
                    targetCtx.fillStyle = hpPct > 0.45 ? '#22c55e' : (hpPct > 0.2 ? '#f59e0b' : '#ef4444');
                    targetCtx.fillRect(drawX - barW / 2, plateY + 13, barW * hpPct, 5);
                }
                if (shouldShowFighterEnergyBar(f)) {
                    const enPct = Math.max(0, f.energy / 100);
                    targetCtx.fillStyle = '#38bdf8';
                    targetCtx.fillRect(drawX - barW / 2, plateY + (showFighterHpBars && shouldShowFighterHpBar(f) ? 19 : 13), barW * enPct, 2);
                }

            }

            targetCtx.restore();
        }

        function getArenaViewportBounds(viewW, viewH, camX, camY, camZoom, shake = {x:0, y:0}) {
            return {
                left: camX - (viewW * 0.5 + shake.x) / camZoom,
                right: camX + (viewW * 0.5 - shake.x) / camZoom,
                top: camY - (viewH * 0.56 + shake.y) / camZoom,
                bottom: camY + (viewH * 0.44 - shake.y) / camZoom
            };
        }

        function drawSpecialEffectsOnCtx(targetCtx, bounds = {left:0, right:WORLD_W, top:0, bottom:WORLD_H},animationTime=Date.now(),actorIndex=null) {
            ArenaRender.drawSpecialEffects(targetCtx,activeEffects,bounds,animationTime,actorIndex,fighters);
        }

        function reserveParticleSlots(count) {
            ArenaRender.reserveParticleSlots(particles, MAX_PARTICLES, count);
        }
        function spawnParticle(x, y, color, speed = 4, life = 25, gravity = 0.1) {
            const angle = arenaVisualRandom() * Math.PI * 2;
            const spd = arenaVisualRandom() * speed + 1;
            if (particles.length >= MAX_PARTICLES) {
                particles.splice(0, particles.length - MAX_PARTICLES + 1);
            }
            particles.push({
                x, y,
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd - 1.5,
                color,
                size: arenaVisualRandom() * 3.5 + 1.5,
                life,
                maxLife: life,
                gravity
            });
        }

        // Where each drawn effect sits relative to the text it replaces.
        const ARENA_FX_OFFSET = Object.freeze({doublejump:39, hit:22, crit:22, shield:22, heal:20, power:24, ko:22, rejoin:30, blocked:12, sparkle:20, streak:22});
        function arenaFxForText(iconText, lower, size) {
            if (typeof ArenaIcons === 'undefined' || typeof ArenaFx === 'undefined') return null;
            if (/eliminado|ring out|fuera de la arena|ca[ií]da al abismo/i.test(lower)) return 'ko';
            // v0.66: every event icon has a drawn effect; the icon itself is optional.
            if (/choque|clash/i.test(lower)) return 'clash';
            if (lower.includes('✕')) return 'blocked';
            if (/\bcay[oó]\b|\bfell\b/i.test(lower)) return 'fall';
            const icon = ArenaIcons.iconForEmoji(iconText);
            if (!icon) return /[\p{Extended_Pictographic}]/u.test(iconText) ? 'sparkle' : null;
            if (icon.name === 'burst') return (/cr[ií]tic|critical/i.test(lower) || size >= 16) ? 'crit' : 'hit';
            return ArenaFx.FX_FOR_ICON[icon.name] || 'sparkle';
        }
        const arenaIconlessTexts = new Map();
        function arenaTextWithoutIcons(text) {
            const raw = String(text ?? '');
            let plain = arenaIconlessTexts.get(raw);
            if (plain === undefined) {
                plain = raw.replace(/[\p{Extended_Pictographic}\u2600-\u27BF][\uFE0F\u200D\p{Extended_Pictographic}]*/gu, '').replace(/\s*·\s*(?=·|$)/g, '').replace(/^\s*·\s*/, '').replace(/\s{2,}/g, ' ').trim();
                if (arenaIconlessTexts.size > 400) arenaIconlessTexts.clear();
                arenaIconlessTexts.set(raw, plain);
            }
            return plain;
        }
        // v1.06.1 · Two notices born at the same spot (a hit count, «¡SÚPER!», a damage number) used to sit on top of
        // each other. A new one now starts one line above whatever it would cover; all of them rise at the same speed.
        function arenaFloatingTextFreeY(x, y, text, size) {
            const line = size * 1.25 * 1.15, half = String(text).length * size * 0.36 + 6;
            for (let tries = 0; tries < 5; tries++) {
                let moved = false;
                for (const ft of floatingTexts) {
                    if (ft.life < 10) continue;
                    const otherLine = ft.size * 1.25 * 1.15, otherHalf = String(ft.text).length * ft.size * 0.36 + 6;
                    if (Math.abs(ft.x - x) < half + otherHalf && Math.abs(ft.y - y) < (line + otherLine) * 0.5) {
                        y = ft.y - (line + otherLine) * 0.5;
                        moved = true;
                    }
                }
                if (!moved) break;
            }
            return y;
        }
        function spawnFloatingText(x, y, text, color = '#ffffff', size = 13, kindHint = null) {
            // v0.80 · The close duel camera would blow numbers up 3.5 times; keep them near their usual size.
            if (typeof arenaDuelActive === 'function' && arenaDuelActive()) size = size * .64;
            // On-stage text is intentionally minimal: visual effects + optional numbers/power labels only.
            const raw = String(text ?? '');
            let label = raw;
            let kind = 'effect';
            const lower = raw.toLocaleLowerCase();
            // A personal answer to a viewer command is shown word for word (v0.49).
            if (kindHint === 'notice') {
                if (floatingTexts.length >= MAX_FLOATING_TEXTS) floatingTexts.splice(0, floatingTexts.length - MAX_FLOATING_TEXTS + 1);
                const text = raw.slice(0, 48);
                if (typeof ArenaFx !== 'undefined' && /[\p{Extended_Pictographic}]/u.test(text)) ArenaFx.spawn(arenaFx, 'sparkle', x, y + 20);
                floatingTexts.push({x, y: typeof arenaFloatingTextFreeY === 'function' ? arenaFloatingTextFreeY(x, y, text, size) : y, text, labelText:text, iconText:text, color, size, life:80, kind:'notice'});
                return;
            }
            const powerMatch = kindHint === 'power' || /kame|rasen|onda|esfera|coloso|enred|tormenta el[eé]ctrica|electric storm|ninja|tit[aá]n|trueno|thunder|skill|poder|habilidad|ready:|cargando|charging/i.test(raw);
            const numberMatch = /[-−]\s*\d+|\+\s*\d+|\b\d+\s*(?:vida|hp|energ[ií]a|energy)|energ[ií]a\s*\d+/i.test(raw);
            if (powerMatch) {
                kind = 'power';
                if (!showPowerText) {
                    if (/kame|onda|wave/i.test(lower)) label = '☄️';
                    else if (/rasen|esfera|sphere/i.test(lower)) label = '🌀';
                    else if (/tormenta|trueno|thunder|electric/i.test(lower)) label = '⚡';
                    else if (/escudo|shield/i.test(lower)) label = '🛡️';
                    else if (/ninja/i.test(lower)) label = '🥷';
                    else if (/tit[aá]n/i.test(lower)) label = '🗿';
                    else label = '✨';
                }
            } else if (numberMatch) {
                kind = 'number';
                if (!showCombatNumbers) {
                    if (/tap|like/i.test(lower)) label = '❤️';
                    else if (/escudo|bloqueado|blocked/i.test(lower)) label = '🛡️';
                    else if (/cr[ií]tic|critical/i.test(lower)) label = '💥';
                    else if (/vida/i.test(lower)) label = '💚';
                    else label = '💥';
                } else if (/cr[ií]tic|critical/i.test(lower)) {
                    label = raw.replace(/¡?cr[ií]tico!?|critical!?/ig, '').replace(/-\s*(\d+)/, '−$1').trim();
                    if (!label.includes('💥')) label = `💥 ${label}`;
                } else if (/bloqueado|blocked/i.test(lower)) {
                    label = showCombatNumbers ? raw.replace(/bloqueado|blocked/ig, '').trim().replace(/-\s*(\d+)/, '−$1') : '🛡️';
                    if (!label.includes('🛡️')) label = `🛡️ ${label}`;
                }
            } else {
                // Strip broadcast-style announcements from the playfield; chat/banners retain the full details.
                if (/vidas agotadas|bloquead|re-ingres|reingres|eliminado|ring out|fuera de la arena|ca[ií]da al abismo|boost \+hp|coop x|listo:|cargando|energ[ií]a\)|\bshare\b|follow|donaci[oó]n|estrellas|sub \/ bits|modo berserk/i.test(raw)) {
                    if (/bloquead|vidas agotadas/i.test(lower)) label = '🚫';
                    else if (/re-ingres|reingres/i.test(lower)) label = '🔄';
                    else if (/eliminado|ring out|fuera de la arena|ca[ií]da al abismo/i.test(lower)) label = '💥';
                    else if (/boost|coop/i.test(lower)) label = '⚡';
                    else if (/share|escudo/i.test(lower)) label = '🛡️';
                    else if (/follow|tap|energ[ií]a/i.test(lower)) label = '❤️';
                    else if (/donaci[oó]n|estrellas|sub \/ bits|berserk/i.test(lower)) label = '✨';
                    else label = '✨';
                } else if (typeof localizeText === 'function' && showPowerText) {
                    label = localizeText(raw, currentLanguage);
                    kind = 'power';
                } else {
                    // For anything else, keep only the leading visual symbol and never a long sentence.
                    const emoji = raw.match(/^(?:[^\p{L}\p{N}\s]|[🪽💥🛡️💚🎁⚡✨🚫🔄❤️🤝💎☄️🌀🌟💸])/u);
                    label = emoji ? emoji[0] : '✨';
                }
            }
            // Retain the textual form so settings can reveal existing labels immediately.
            const labelText = kind === 'effect' ? label : (kind === 'number' && showCombatNumbers ? label : raw);
            const symbols = {number:'💥', power:'✨'};
            const iconPattern = /(?:[\p{Extended_Pictographic}][\uFE0F\u200D\p{Extended_Pictographic}]*)/u;
            const recognizable = raw.match(iconPattern) || String(label).match(iconPattern);
            const iconText = recognizable ? recognizable[0] : (symbols[kind] || '✨');
            const visible = (kind === 'number' && showCombatNumbers) || (kind === 'power' && showPowerText);
            label = visible ? labelText : iconText;
            if (floatingTexts.length >= MAX_FLOATING_TEXTS) floatingTexts.splice(0, floatingTexts.length - MAX_FLOATING_TEXTS + 1);
            const fx = typeof ArenaFx !== 'undefined' && typeof arenaFxForText === 'function' ? arenaFxForText(iconText, lower, size) : null;
            if (fx) ArenaFx.spawn(arenaFx, fx, x, y + (ARENA_FX_OFFSET[fx] || 20));
            const drawSize = kind === 'effect' ? Math.min(size, 18) : size;
            floatingTexts.push({ x, y: typeof arenaFloatingTextFreeY === 'function' ? arenaFloatingTextFreeY(x, y, label, drawSize) : y, text: label, labelText, iconText, color, size: drawSize, life: 48, kind, fx });
        }

        /*************************************************************************
         * 8. DUAL MONITOR FOCUS HELPER, HUD & CHAT SIMULATOR HANDLERS
         *************************************************************************/
        // Sizes the dual preview responsively: side-by-side on desktop, stacked on narrow/portrait screens.
        // MODULE BLOCK J: DOM UI + MONITOR LAYOUT (future js/ui.js).
        function fitDualMonitorsSideBySide() {
            const stageGrid = document.getElementById('dualMonitorsGrid');
            const stage = document.getElementById('broadcastStageSection');
            const wrap16 = document.getElementById('card-16x9');
            const wrap9 = document.getElementById('card-9x16');
            const vp16 = document.getElementById('viewport16x9');
            const vp9 = document.getElementById('viewport9x16');
            if (!stageGrid || !stage || !wrap16 || !wrap9 || !vp16 || !vp9) return;
            if (document.fullscreenElement === stage) {
                fitArenaDualOperatorMonitors();
                return;
            }

            // The window width includes chat and testing docks; it is NOT the
            // space available to the two streams. Cap measurements by the
            // central stage's actual content box to break intrinsic-size loops.
            const stageStyle = getComputedStyle(stage);
            const insetW = parseFloat(stageStyle.paddingLeft) + parseFloat(stageStyle.paddingRight);
            const insetH = parseFloat(stageStyle.paddingTop) + parseFloat(stageStyle.paddingBottom);
            const contentW = Math.max(1, stage.clientWidth - insetW);
            const contentH = Math.max(1, stage.clientHeight - insetH);
            const availW = Math.max(1, Math.floor(Math.min(contentW, stageGrid.clientWidth || contentW) - 8));
            const offline = document.documentElement.classList.contains('arena-mobile-offline');
            const shelf = offline ? document.getElementById('arenaMobileControlShelf') : null;
            const shelfHeight = shelf && getComputedStyle(shelf).display !== 'none'
                ? Math.max(0, Math.min(150, shelf.getBoundingClientRect().height)) : 0;
            const availH = Math.max(1, Math.floor(Math.min(contentH, stageGrid.clientHeight || contentH) - 8 -
                (monitorFocus === 'dual' ? shelfHeight : 0)));
            const setSize = (node, width, height, important = false) => {
                node.style.setProperty('width', Math.max(1, Math.floor(width)) + 'px', important ? 'important' : '');
                node.style.setProperty('height', Math.max(1, Math.floor(height)) + 'px', important ? 'important' : '');
            };
            stageGrid.classList.toggle('arena-dual-preview', monitorFocus === 'dual');
            if (monitorFocus === 'dual') {
                wrap16.classList.remove('hidden');
                wrap9.classList.remove('hidden');
                // A tall/narrow center dock has more room for a large stacked
                // 16:9 + 9:16 pair, even on a wide desktop monitor.
                const stacked = window.innerWidth < 760 || availW < 720 ||
                    availW / Math.max(1, availH) < 1.25;
                stageGrid.classList.toggle('mobile-dual-stacked', stacked);
                const gap = stacked ? 8 : 14;
                if (stacked) {
                    const h16 = Math.min(availW * 9 / 16, Math.max(1, (availH - gap) * .60));
                    const h9 = Math.min(availW * 16 / 9, Math.max(1, availH - gap - h16));
                    setSize(vp16, h16 * 16 / 9, h16);
                    setSize(vp9, h9 * 9 / 16, h9, offline);
                } else {
                    const h = Math.max(1, Math.min(availH, (availW - gap) / (16 / 9 + 9 / 16)));
                    setSize(vp16, h * 16 / 9, h);
                    setSize(vp9, h * 9 / 16, h, offline);
                }
            } else {
                stageGrid.classList.remove('mobile-dual-stacked');
                if (monitorFocus === '16:9') {
                    wrap16.classList.remove('hidden');
                    wrap9.classList.add('hidden');
                    const h = Math.max(1, Math.min(availH, availW * 9 / 16));
                    setSize(vp16, h * 16 / 9, h);
                    // Release the forced dual width so the phone's original
                    // single-view 9:16 styling remains authoritative.
                    if (offline) { vp9.style.removeProperty('width'); vp9.style.removeProperty('height'); }
                } else if (monitorFocus === '9:16') {
                    wrap16.classList.add('hidden');
                    wrap9.classList.remove('hidden');
                    const h = Math.max(1, Math.min(availH, availW * 16 / 9));
                    setSize(vp9, h * 9 / 16, h);
                }
            }
        }
        function setMonitorFocus(focusMode) {
            focusMode = ['16:9', '9:16', 'dual'].includes(focusMode) ? focusMode : 'dual';
            monitorFocus = focusMode;
            updateArenaPreparationSwitchLabel();
            const stageGrid = document.getElementById('dualMonitorsGrid');
            const wrap16 = document.getElementById('card-16x9');
            const wrap9 = document.getElementById('card-9x16');
            // Explicitly own which capture exists in the preview. A mobile
            // display:flex!important rule must never resurrect an inactive view.
            if (stageGrid) stageGrid.dataset.focus = focusMode;
            wrap16.hidden = focusMode === '9:16';
            wrap9.hidden = focusMode === '16:9';
            wrap16.classList.toggle('hidden', wrap16.hidden);
            wrap9.classList.toggle('hidden', wrap9.hidden);
            const btnDual = document.getElementById('btnViewDual');
            const btn16 = document.getElementById('btnView16x9');
            const btn9 = document.getElementById('btnView9x16');

            const inactiveClass = 'px-2.5 py-2 rounded-xl text-xs font-semibold bg-slate-950 border border-slate-800 text-slate-300 hover:text-white transition-all flex items-center justify-center gap-1.5';
            if (btnDual) btnDual.className = inactiveClass;
            if (btn16) btn16.className = inactiveClass;
            if (btn9) btn9.className = inactiveClass;

            if (focusMode === '16:9') {
                if (btn16) btn16.className = 'px-2.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 bg-cyan-500 text-slate-950 shadow-md';
            } else if (focusMode === '9:16') {
                if (btn9) btn9.className = 'px-2.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 bg-pink-500 text-white shadow-md';
            } else {
                if (btnDual) btnDual.className = 'px-2.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 bg-cyan-500 text-slate-950 shadow-md';
            }

            const quickViews = [
                ['btnQuickViewDual', 'dual'],
                ['btnQuickView16x9', '16:9'],
                ['btnQuickView9x16', '9:16']
            ];
            quickViews.forEach(([id, mode]) => {
                const btn = document.getElementById(id);
                if (!btn) return;
                btn.className = monitorFocus === mode
                    ? 'px-2 py-1.5 rounded-lg bg-cyan-500 text-slate-950 border border-cyan-400 text-[10px] font-bold'
                    : 'px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold';
            });
            refreshStreamerControlLabels();
            requestAnimationFrame(fitDualMonitorsSideBySide);
        }

        function toggleChatSidebar() {
            toggleArenaOperatorPopover('chat', document.getElementById('arenaDualChatToggleBtn'));
        }

        const ARENA_EXTRA_UI_COPY = Object.freeze({
            es: {countdown:'⏱️ Cuenta atrás automática', explanation:'Apagado: tú decides cuándo empieza.', general:'General',host:'🎙️ Streamer'},
            en: {countdown:'⏱️ Countdown for start and next lobby', explanation:'Without countdown: start manually and use Next round after victory.', general:'General',host:'🎙️ Streamer'},
            fr: {countdown:'⏱️ Compte à rebours pour le début et le lobby suivant', explanation:'Sans compte à rebours : démarrez et relancez manuellement.'},
            de: {countdown:'⏱️ Countdown für Start und nächste Lobby',explanation:'Ohne Countdown: Kampf und nächste Runde manuell starten.'},
            zh: {countdown:'⏱️ 开始和下一轮倒计时',explanation:'关闭后手动开始战斗和下一轮。'},
            ja: {countdown:'⏱️ 開始と次ロビーのカウントダウン',explanation:'オフにすると試合と次のラウンドを手動で開始します。'},
            pt: {countdown:'⏱️ Contador para início e próximo lobby',explanation:'Sem contador, inicie a luta e a próxima rodada manualmente.'},
            it: {countdown:'⏱️ Conto alla rovescia per inizio e nuova lobby',explanation:'Senza conto alla rovescia, avvia manualmente e passa al turno successivo.'}
        });
        function refreshArenaExtraControls() {
            const copy = ARENA_EXTRA_UI_COPY[currentLanguage] || ARENA_EXTRA_UI_COPY.es;
            const label = document.querySelector('[data-arena-copy="countdownToggle"]');
            if (label) label.textContent = copy.countdown;
            const hint = document.getElementById('countdownToggleInfo');
            if (hint) hint.textContent = copy.explanation;
        }

        function setCountdownsEnabled(enabled) {
            countdownsEnabled = !!enabled;
            const checkbox = document.getElementById('enableCountdownsToggle');
            if (checkbox) checkbox.checked = countdownsEnabled;
            ['16','9'].forEach(sfx => {
                const label = document.getElementById(`lobbyCountdownText${sfx}`);
                if (label) label.textContent = countdownsEnabled ? `${lobbyCountdown}s` : '∞';
            });
            const victoryLabel = document.getElementById('victoryCountdownText16');
            if (victoryLabel && !countdownsEnabled) victoryLabel.textContent = '∞';
        }

        function toggleLobbyTimerPause() {
            lobbyTimerPaused = !lobbyTimerPaused;
            const btn = document.getElementById('btnPauseLobbyTimer16');
            if (btn) btn.textContent = lobbyTimerPaused ? '▶️' : '⏸️';
        }

        const KEYBOARD_HINT_COPY = Object.freeze({
            es: {move:'mover', jump:'saltar · toque corto: salto bajo', hit:'golpe en 8 direcciones', special:'ataque especial', guard:'defensa · mantén K: remate'},
            en: {move:'move', jump:'jump · quick tap: short hop', hit:'attack in 8 directions', special:'special attack', guard:'defend · hold K: finisher'},
            fr: {move:'déplacer', jump:'sauter · appui bref : petit saut', hit:'frapper dans 8 directions', special:'attaque spéciale', guard:'défense · maintiens K : coup chargé'},
            de: {move:'bewegen', jump:'springen · kurz tippen: kleiner Sprung', hit:'in 8 Richtungen schlagen', special:'Spezialangriff', guard:'Abwehr · K halten: Finisher'},
            zh: {move:'移动', jump:'跳跃 · 轻点：小跳', hit:'八方向攻击', special:'特殊攻击', guard:'防御 · 按住 K：蓄力终结'},
            ja: {move:'移動', jump:'ジャンプ · 短く押す：小ジャンプ', hit:'8方向攻撃', special:'必殺技', guard:'防御 · K長押し：ため攻撃'},
            pt: {move:'mover', jump:'pular · toque rápido: pulo baixo', hit:'golpear em 8 direções', special:'ataque especial', guard:'defesa · segure K: golpe final'},
            it: {move:'muoversi', jump:'saltare · tocco breve: salto basso', hit:'colpire in 8 direzioni', special:'attacco speciale', guard:'difesa · tieni K: colpo finale'}
        });
        const KEYBOARD_DIR_COPY = Object.freeze({
            es: {"move": "mover", "aim": "apuntar arriba", "space": "Espacio", "jump": "saltar · toque corto: salto bajo", "hit": "hacia el rival golpe, al lado contrario defensa", "special": "especial", "dodge": "dash", "label": "Teclado", "classic": "Clásico", "dir": "Direccional", "help": "Clásico: I salto, K golpe, J defensa, L especial. Direccional: IJKL son direcciones; hacia el rival golpeas y al lado contrario te defiendes."},
            en: {"move": "move", "aim": "aim up", "space": "Space", "jump": "jump · quick tap: short hop", "hit": "toward the rival: attack, away: defend", "special": "special", "dodge": "dash", "label": "Keyboard", "classic": "Classic", "dir": "Directional", "help": "Classic: I jump, K attack, J defend, L special. Directional: IJKL are directions; toward the rival you attack, away from it you defend."},
            fr: {"move": "déplacer", "aim": "viser en haut", "space": "Espace", "jump": "sauter · appui bref : petit saut", "hit": "vers le rival : frapper, à l’opposé : défense", "special": "spécial", "dodge": "dash", "label": "Clavier", "classic": "Classique", "dir": "Directionnel", "help": "Classique : I saut, K coup, J défense, L spécial. Directionnel : IJKL sont des directions ; vers le rival tu frappes, à l’opposé tu te défends."},
            de: {"move": "bewegen", "aim": "nach oben zielen", "space": "Leertaste", "jump": "springen · kurz tippen: kleiner Sprung", "hit": "zum Gegner: schlagen, weg: abwehren", "special": "Spezial", "dodge": "Dash", "label": "Tastatur", "classic": "Klassisch", "dir": "Richtungen", "help": "Klassisch: I Sprung, K Schlag, J Abwehr, L Spezial. Richtungen: IJKL sind Richtungen; zum Gegner schlägst du, weg vom Gegner wehrst du ab."},
            zh: {"move": "移动", "aim": "向上瞄准", "space": "空格", "jump": "跳跃 · 轻点：小跳", "hit": "朝向对手：攻击，反方向：防御", "special": "特殊", "dodge": "冲刺", "label": "键盘", "classic": "经典", "dir": "方向", "help": "经典：I 跳跃，K 攻击，J 防御，L 特殊。方向：IJKL 是方向键；朝对手按攻击，反方向按防御。"},
            ja: {"move": "移動", "aim": "上を狙う", "space": "スペース", "jump": "ジャンプ · 短く押す：小ジャンプ", "hit": "相手の方向：攻撃、反対：防御", "special": "必殺技", "dodge": "ダッシュ", "label": "キーボード", "classic": "クラシック", "dir": "方向", "help": "クラシック：Iジャンプ、K攻撃、J防御、L必殺技。方向：IJKLは方向キー。相手の方へ押すと攻撃、反対へ押すと防御。"},
            pt: {"move": "mover", "aim": "mirar para cima", "space": "Espaço", "jump": "pular · toque rápido: pulo baixo", "hit": "na direção do rival: golpe, ao contrário: defesa", "special": "especial", "dodge": "dash", "label": "Teclado", "classic": "Clássico", "dir": "Direcional", "help": "Clássico: I pulo, K golpe, J defesa, L especial. Direcional: IJKL são direções; na direção do rival você golpeia e ao contrário se defende."},
            it: {"move": "muoversi", "aim": "mirare in alto", "space": "Spazio", "jump": "saltare · tocco breve: salto basso", "hit": "verso il rivale: colpo, all’opposto: difesa", "special": "speciale", "dodge": "dash", "label": "Tastiera", "classic": "Classico", "dir": "Direzionale", "help": "Classico: I salto, K colpo, J difesa, L speciale. Direzionale: IJKL sono direzioni; verso il rivale colpisci, all’opposto ti difendi."}
        });
        function refreshStreamerControlLabels() {
            const btn = document.getElementById('btnStreamerControl');
            const label = document.getElementById('streamerControlLabel');
            const title = document.getElementById('manualControlTitle');
            const hint = document.getElementById('keyboardHintOverlay');
            const copy = KEYBOARD_HINT_COPY[currentLanguage] || KEYBOARD_HINT_COPY.es;
            if (label) label.textContent = `${protagonistShortLabel()}: ${streamerManualControl ? uiCopy('manual') : uiCopy('ai')}`;
            if (title) title.textContent = uiCopy('manualTitle');
            for (const [id, value] of [
                ['keyboardProtagonistLabel', `🎮 ${protagonistShortLabel()}`],
                ['keyboardMoveLabel', copy.move],
                ['keyboardJumpLabel', copy.jump],
                ['keyboardHitLabel', copy.hit],
                ['specialAttackHintLabel', copy.special],
                ['keyboardGuardLabel', copy.guard]
            ]) {
                const item = document.getElementById(id);
                if (item) item.textContent = value;
            }
            const dirHint = document.getElementById('keyboardHintDir'), classicHint = document.getElementById('keyboardHintClassic');
            if (dirHint && classicHint) { dirHint.hidden = arenaKeyScheme !== 'dir'; classicHint.hidden = arenaKeyScheme === 'dir'; }
            const schemeSelect = document.getElementById('arenaKeyScheme'); if (schemeSelect) schemeSelect.value = arenaKeyScheme;
            const dirCopy = KEYBOARD_DIR_COPY[currentLanguage] || KEYBOARD_DIR_COPY.es;
            for (const [id, key] of [['keyboardDirMove','move'],['keyboardDirAim','aim'],['keyboardDirSpace','space'],['keyboardDirJump','jump'],['keyboardDirHit','hit'],['keyboardDirSpecial','special'],['keyboardDirDodge','dodge'],['arenaKeySchemeLabel','label'],['arenaKeySchemeHelp','help']]) {
                const item = document.getElementById(id); if (item) item.textContent = dirCopy[key];
            }
            if (schemeSelect && schemeSelect.options.length >= 2) { schemeSelect.options[0].textContent = dirCopy.classic; schemeSelect.options[1].textContent = dirCopy.dir; }
            // Never cover the broadcast or the portrait display with keyboard hints.
            // This legend is intentionally visible only below the dedicated 16:9 view.
            if (hint) hint.classList.toggle('hidden', !streamerManualControl || monitorFocus !== '16:9');
            if (btn) {
                btn.className = streamerManualControl
                    ? 'px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1.5 bg-amber-400 text-slate-950 border-amber-300 shadow-lg shadow-amber-500/20'
                    : 'px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1.5 bg-slate-800/90 hover:bg-slate-700 text-amber-300 border-amber-500/40';
            }
        }

        // v0.62: Jugar ahora (phone build in game mode, not the streamer tools).
        function arenaPlayGameActive() {
            const root = typeof document !== 'undefined' && document.documentElement;
            return !!(root && root.classList.contains('arena-mobile-game') && root.classList.contains('arena-mobile-offline'));
        }

        // v1.02 · Jugar (and Pelear juntos on the host): whoever falls comes back by themselves when the rule allows it,
        // with lives left under Por vidas, or while the clock runs under Por tiempo. Entrada libre stays one life here.
        const ARENA_PLAY_RETURN_TICKS = 90;
        function arenaPlayCanReturn(f) {
            if (!f || gameState !== 'COMBAT' || !arenaPlayGameActive()) return false;
            if (rejoinRuleMode === '3_lives') return !f.permanentlyOut && (f.joinsUsed || 1) < MAX_OPPORTUNITIES;
            if (rejoinRuleMode === 'timed') return matchTimeSeconds > 0;
            return false;
        }
        function arenaPlayReturning() {
            let n = 0;
            for (const f of fighters) if (f.eliminated && f.playReturnAt) n++;
            return n;
        }
        function arenaPlayFinishIfAlone() {
            if (gameState !== 'COMBAT' || koSequenceActive || arenaPlayReturning()) return;
            const remaining = fighters.filter(f => !f.eliminated);
            if (remaining.length > 1) return;
            const winner = remaining[0] || null;
            triggerFinalKOSequence(winner, winner ? '¡' + getFighterDisplayName(winner) + ' queda como último luchador en pie!' : arenaResultText('help'));
        }
        function arenaPlayReturnsTick() {
            if (gameState !== 'COMBAT' || koSequenceActive) return;
            let dropped = false, back = false;
            for (const f of fighters) {
                if (!f.eliminated || !f.playReturnAt || arenaSimulationTick < f.playReturnAt) continue;
                f.playReturnAt = 0;
                // The rule may have changed while this fighter waited.
                if (!arenaPlayCanReturn(f)) { if (rejoinRuleMode === '3_lives') f.permanentlyOut = true; dropped = true; continue; }
                back = true;
                f.joinsUsed = (f.joinsUsed || 1) + 1;
                ArenaCore.resetLife(f, { energy: 65, protection: true });
                arrangeFightersForCurrentState(f);
                for (let i = 0; i < 18; i++) spawnParticle(f.x, f.y, f.color, 4.5, 30);
                const tag = rejoinRuleMode === '3_lives'
                    ? (f.joinsUsed >= MAX_OPPORTUNITIES ? '🔴 ¡ÚLTIMA VIDA!' : `❤️ ${MAX_OPPORTUNITIES - f.joinsUsed + 1}`)
                    : '⏱️';
                spawnFloatingText(f.x, f.y - 42, `🔄 ${tag}`, '#00f3ff', 15);
                playSound('powerup');
                if (f.isStreamer) updateTouchControlsVisibility();
            }
            if (back || dropped) { evaluateArenaMode(true); refreshArenaRosterUI(); }
            if (dropped) arenaPlayFinishIfAlone();
        }

        function isTouchDevice() {
            return ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0 || window.matchMedia('(pointer: coarse)').matches;
        }

        function updateTouchControlsVisibility() {
            if(document.documentElement.classList.contains('arena-mobile-offline'))document.documentElement.dataset.mobilePhase=gameState;
            const aliveProtagonist = fighters.some(f => f.isStreamer && !f.eliminated);
            if(document.documentElement.classList.contains('arena-mobile-offline'))document.documentElement.dataset.mobileProta=aliveProtagonist?'in':(fighters.some(f=>f.isStreamer&&f.eliminated&&f.playReturnAt)?'back':'out');
            const active = isTouchDevice() && streamerManualControl && gameState === 'COMBAT' && aliveProtagonist && !isGamePaused && !isSettingsOpen;
            const wasActive = document.body.classList.contains('touch-controls-active');
            document.body.classList.toggle('touch-controls-active', active);
            document.body.classList.toggle('touch-device', isTouchDevice());
            const canAct=streamerManualControl&&gameState==='COMBAT'&&aliveProtagonist&&!isGamePaused&&!isSettingsOpen;
            const editing=document.documentElement.classList.contains('arena-mobile-edit-controls');
            for(const id of ['arenaMobileJump','arenaMobileAttack','arenaMobilePower','arenaMobileGuard']){const button=document.getElementById(id);if(button)button.disabled=!editing&&(!canAct||(id==='arenaMobilePower'&&!arenaClassPowersAllowed()));}
            if(typeof arenaMobileRefreshSkillIcon==='function')arenaMobileRefreshSkillIcon();
            if (wasActive && !active) document.dispatchEvent(new Event('arena-touch-disable'));
        }

        // A click or quick tap on 🛡 (no held pointer): defend briefly, then let go.
        let arenaMobileDefenseTapTimer=null;
        function arenaMobileDefenseTap(ms=350) {
            if(arenaProtaGuardHeld)return;
            clearTimeout(arenaMobileDefenseTapTimer);
            triggerProtagonistDefense(true);
            arenaMobileDefenseTapTimer=setTimeout(()=>{arenaMobileDefenseTapTimer=null;triggerProtagonistDefense(false);},ms);
        }

        function arenaMobileMelee(aim='forward') {
            if(isGamePaused||isSettingsOpen||gameState!=='COMBAT'||!streamerManualControl)return;
            const protagonist=fighters.find(f=>f.isStreamer&&!f.eliminated);if(protagonist)performMeleeAttack(protagonist,arenaAirBackAim(protagonist,aim,(keys.d?1:0)-(keys.a?1:0)));
        }

        function triggerManualJump() {
            if (isGamePaused || gameState !== 'COMBAT' || !streamerManualControl) return;
            const protagonist = fighters.find(f => f.isStreamer && !f.eliminated);
            if (!protagonist) return;
            if (activeMode === 'iso') {
                performIsometricJump(protagonist, true);
                return;
            }
            const isOffStage = protagonist.x < STAGE_LEFT + 6 || protagonist.x > STAGE_RIGHT - 6;
            if (protagonist.onGround) performFighterJump(protagonist, false, false);
            else if (protagonist.jumpsLeft > 0) performFighterJump(protagonist, true, isOffStage);
        }

        function installTouchControls() {
            const dock = document.getElementById('touchControlDock');
            const joystick = document.getElementById('touchJoystick');
            const knob = document.getElementById('touchJoystickKnob');
            if (!dock || !joystick || !knob || dock.dataset.bound === 'true') return;
            dock.dataset.bound = 'true';

            // Movement belongs exclusively to the left analog control. In platform
            // modes, vertical stick travel does NOT jump; jumping is a separate tap.
            let joystickPointerId = null;
            const setJoystickKeys = (nx, ny) => {
                const deadzone=0.32;
                window.ArenaMobileJoystickAim=Math.hypot(nx,ny)<.44?'forward':arenaAimFromVector(nx,ny);
                keys.a = nx < -deadzone;
                keys.d = nx > deadzone;
                keys.s = ny > deadzone;
                keys.w = activeMode === 'iso' && ny < -deadzone;
            };
            const moveJoystick = event => {
                if (joystickPointerId !== event.pointerId) return;
                const rect = joystick.getBoundingClientRect();
                const maxMove = Math.max(16, rect.width * 0.32);
                let dx = event.clientX - (rect.left + rect.width / 2);
                let dy = event.clientY - (rect.top + rect.height / 2);
                const length = Math.hypot(dx, dy);
                if (length > maxMove) {
                    dx = dx / length * maxMove;
                    dy = dy / length * maxMove;
                }
                knob.style.setProperty('--stick-x', `${dx}px`);
                knob.style.setProperty('--stick-y', `${dy}px`);
                setJoystickKeys(dx / maxMove, dy / maxMove);
            };
            const releaseJoystick = event => {
                if (joystickPointerId === null || (event && event.pointerId !== joystickPointerId)) return;
                arenaMobileReleaseContact({pointerId:joystickPointerId});
                joystickPointerId=null;window.ArenaMobileJoystickAim='forward';
                joystick.classList.remove('is-active');
                knob.style.setProperty('--stick-x', '0px');
                knob.style.setProperty('--stick-y', '0px');
                keys.w = keys.a = keys.s = keys.d = false;
            };
            joystick.addEventListener('pointerdown', event => {
                if (event.pointerType === 'mouse' || isGamePaused || isSettingsOpen || gameState !== 'COMBAT' || !streamerManualControl || joystickPointerId !== null) return;
                if(!arenaMobileClaimContact(event))return;
                event.preventDefault();event.stopPropagation();
                joystickPointerId=event.pointerId;
                joystick.classList.add('is-active');
                try { joystick.setPointerCapture(event.pointerId); } catch (_e) { /* Optional on embedded browsers. */ }
                moveJoystick(event);
            });
            joystick.addEventListener('pointermove', moveJoystick);
            joystick.addEventListener('pointerup', event => { event.preventDefault(); releaseJoystick(event); });
            joystick.addEventListener('pointercancel', releaseJoystick);
            joystick.addEventListener('lostpointercapture', releaseJoystick);

            // Right-hand area (anywhere OUTSIDE the analog):
            // quick tap = immediate jump / double jump;
            // short horizontal swipe = normal melee hit;
            // hold steady = one special attack from the protagonist's class.
            // There are no extra touch buttons, and movement + action work together.
            const HOLD_MS = 400;
            const TAP_SLOP_PX = 20;
            const SWIPE_PX = 32;
            const gesture = {
                pointerId: null, startX: 0, startY: 0, x: 0, y: 0,
                startedAt: 0, holdTimer: null, specialFired: false, moved: false
            };
            const canAct = () => !isGamePaused && !isSettingsOpen && gameState === 'COMBAT' && streamerManualControl && fighters.some(f => f.isStreamer && !f.eliminated);
            const clearHoldTimer = () => {
                if (gesture.holdTimer !== null) clearTimeout(gesture.holdTimer);
                gesture.holdTimer = null;
            };
            const resetGesture=()=>{
                clearHoldTimer();arenaMobileReleaseContact({pointerId:gesture.pointerId});
                gesture.pointerId=null;gesture.aim='forward';
                gesture.specialFired = false;
                gesture.moved = false;
            };
            const onScreenPointerDown = event => {
                if (event.pointerType === 'mouse' || !canAct() || gesture.pointerId !== null) return;
                if(event.target instanceof Element&&event.target.closest('#touchControlDock'))return;
                if(!arenaMobileClaimContact(event))return;
                event.preventDefault();gesture.pointerId=event.pointerId;
                gesture.startX = gesture.x = event.clientX;
                gesture.startY = gesture.y = event.clientY;
                gesture.startedAt = performance.now();
                gesture.specialFired=false;
                gesture.moved=false;gesture.aim='forward';
                try { event.currentTarget.setPointerCapture(event.pointerId); } catch (_e) { /* Optional in webviews. */ }
                gesture.holdTimer = setTimeout(() => {
                    if(gesture.pointerId!==event.pointerId||(gesture.moved&&gesture.aim==='forward')||!canAct())return;
                    gesture.holdTimer=null;gesture.specialFired=true;
                    if(triggerProtagonistSpecialAttack(gesture.aim)&&navigator.vibrate)navigator.vibrate(12);
                }, HOLD_MS);
            };
            const onScreenPointerMove = event => {
                if (gesture.pointerId !== event.pointerId) return;
                gesture.x = event.clientX;
                gesture.y = event.clientY;
                const dx=gesture.x-gesture.startX,dy=gesture.y-gesture.startY;
                if(Math.hypot(dx,dy)>22)gesture.aim=arenaSpecialAim(arenaAimFromVector(dx,dy));
                if(Math.hypot(dx,dy)>TAP_SLOP_PX){gesture.moved=true;if(gesture.aim==='forward'||Math.abs(dy)>120)clearHoldTimer();}
            };
            const finishScreenPointer = event => {
                if (gesture.pointerId !== event.pointerId) return;
                event.preventDefault();
                onScreenPointerMove(event);
                const dx = gesture.x - gesture.startX;
                const dy = gesture.y - gesture.startY;
                const elapsed = performance.now() - gesture.startedAt;
                const specialFired = gesture.specialFired;
                const moved=gesture.moved,aim=gesture.aim;
                resetGesture();
                if(!canAct()||specialFired)return;
                // When a hold callback is delayed by a busy frame, still recognize it.
                if(elapsed>=HOLD_MS&&(!moved||aim!=='forward')){
                    if(triggerProtagonistSpecialAttack(aim)&&navigator.vibrate)navigator.vibrate(12);
                }else if(Math.hypot(dx,dy)>=SWIPE_PX&&elapsed<=500){
                    const protagonist=fighters.find(f=>f.isStreamer&&!f.eliminated);
                    if(protagonist){const sideX=Math.abs(dx)>6?(dx>0?1:-1):0;let swipeAim=arenaAimFromVector(dx,dy);
                        if(activeMode!=='iso'&&!protagonist.onGround)swipeAim=arenaAirBackAim(protagonist,swipeAim,sideX);
                        else if(swipeAim!=='up'&&swipeAim!=='down'&&sideX)protagonist.facing=sideX;
                        performMeleeAttack(protagonist,swipeAim);
                    }
                }else if(Math.hypot(dx,dy)<=TAP_SLOP_PX&&elapsed<HOLD_MS){
                    triggerManualJump(); // no double-tap delay: responsive even for aerial recovery
                }
            };
            const cancelScreenPointer = event => {
                if (gesture.pointerId === event.pointerId) resetGesture();
            };
            ['viewport16x9', 'viewport9x16'].forEach(id => {
                const viewport = document.getElementById(id);
                if (!viewport || viewport.dataset.touchGesturesBound === 'true') return;
                viewport.dataset.touchGesturesBound = 'true';
                viewport.addEventListener('pointerdown', onScreenPointerDown);
                viewport.addEventListener('pointermove', onScreenPointerMove);
                viewport.addEventListener('pointerup', finishScreenPointer);
                viewport.addEventListener('pointercancel', cancelScreenPointer);
                viewport.addEventListener('lostpointercapture', cancelScreenPointer);
                // Do not allow a native long-press context menu to steal the special attack.
                viewport.addEventListener('contextmenu', event => {
                    if (isTouchDevice() && canAct()) event.preventDefault();
                });
            });
            const stopTouch = () => { releaseJoystick();resetGesture();arenaMobileContacts.clear(); };
            document.addEventListener('arena-touch-disable', stopTouch);
            window.addEventListener('blur', stopTouch);
            document.addEventListener('visibilitychange', () => { if (document.hidden) stopTouch(); });
            updateTouchControlsVisibility();
        }

        function toggleStreamerManualControl() {
            streamerManualControl = !streamerManualControl;
            refreshStreamerControlLabels();
            updateTouchControlsVisibility();
        }

        function updateTargetSelectDropdown() {
            const previousValue=document.getElementById('targetFighterSelect')?.value||'random';
            const select=document.getElementById('targetFighterSelect');
            if(select){
                const existing=new Map(Array.from(select.options,option=>[option.value,option])),desired=[],additions=document.createDocumentFragment();
                const include=(value,text,disabled=false)=>{let option=existing.get(value);if(!option){option=document.createElement('option');option.value=value;additions.appendChild(option);}writeArenaHudText(option,text);if(option.disabled!==disabled)option.disabled=disabled;desired.push(option);};
                include('random',arenaTrainingText(2));
                for(const f of fighters)if(!f.eliminated||String(f.id)===previousValue)include(String(f.id),`${getFighterDisplayName(f)} · ${localizedClassName(f.archetypeKey)}${f.eliminated?' · K.O.':''}`,!!f.eliminated);
                const keep=new Set(desired);for(const option of existing.values())if(!keep.has(option))option.remove();
                if(additions.childNodes.length)select.appendChild(additions);
                for(let i=0;i<desired.length;i++)if(select.options[i]!==desired[i])select.insertBefore(desired[i],select.options[i]||null);
                select.value=desired.some(option=>option.value===previousValue)?previousValue:'random';
            }
            refreshArenaTargetPanel();
        }

        function updateQuickSkillTargetStatus() {
            refreshArenaTrainingControls();
        }
        document.getElementById('targetFighterSelect')?.addEventListener('change', updateQuickSkillTargetStatus);

        function getSelectedTargetFighter(requiredClass = null, grounded = false) {
            const value=document.getElementById('targetFighterSelect')?.value||'random';
            if(value!=='random')return fighters.find(f=>String(f.id)===value&&!f.eliminated)||null;
            const alive=fighters.filter(f=>!f.eliminated&&(!(requiredClass||grounded)||!(f.fallDrop>0))&&(!requiredClass||f.archetypeKey===requiredClass));
            return alive.length?alive[Math.floor(arenaRandom()*alive.length)]:null;
        }

        let arenaLastTestAction=null;
        function peekArenaTestTarget(){
            const value=document.getElementById('targetFighterSelect')?.value||'random';
            const id=value==='random'?(arenaLastTestAction?.round===arenaRoundRevision?arenaLastTestAction.id:null):value;
            return id==null?null:fighters.find(f=>String(f.id)===String(id))||null;
        }
        function rememberArenaTestAction(fighter,command){
            arenaLastTestAction={id:String(fighter.id),name:getFighterDisplayName(fighter),classKey:fighter.archetypeKey,command,round:arenaRoundRevision};
            refreshArenaTargetPanel();
        }
        function getArenaTestPowerState(command, alivePool = null){
            const required=SKILL_REQUIRED_CLASS[command];
            if(!required)return {allowed:false,reason:17};
            if(!arenaClassPowersAllowed())return {allowed:false,reason:14};
            if(arenaCombatRules.classRule!=='any'&&arenaCombatRules.classRule!==required)return {allowed:false,reason:15};
            if(gameState==='VICTORY'||koSequenceActive)return {allowed:false,reason:12};
            if(isGamePaused)return {allowed:false,reason:11};
            const value=document.getElementById('targetFighterSelect')?.value||'random';
            if(value!=='random'){
                const f=fighters.find(f=>String(f.id)===value);
                if(!f||f.eliminated)return {allowed:false,reason:21};
                if(f.fallDrop>0)return {allowed:false,reason:13};
                if(f.archetypeKey!==required&&!arenaRuntime.testAdaptClass)return {allowed:false,reason:17};
            }else{
                const alive=alivePool||fighters.filter(f=>!f.eliminated&&!(f.fallDrop>0));
                if(!alive.length)return {allowed:false,reason:10};
                if(!arenaRuntime.testAdaptClass&&!alive.some(f=>f.archetypeKey===required))return {allowed:false,reason:16};
            }
            return {allowed:true,reason:18};
        }
        function setArenaTestTargetClass(classKey){
            const value=document.getElementById('targetFighterSelect')?.value||'random',target=peekArenaTestTarget();
            if(value==='random'||!target||target.eliminated||isGamePaused||koSequenceActive||gameState==='VICTORY'||arenaCombatRules.classRule!=='any'||!CLASS_COMMANDS[classKey])return false;
            target.castingSkill=null;target.classChangeCooldown=0;
            const accepted=processChatCommand(target.name,target.platformKey,CLASS_COMMANDS[classKey].command,target,true);
            if(accepted)rememberArenaTestAction(target,CLASS_COMMANDS[classKey].command);
            updateTargetSelectDropdown();if(target.isStreamer)updateStreamerJoinButton();return accepted;
        }
        function sendArenaTargetTestCommand(){
            const input=document.getElementById('arenaTargetCommandInput'),text=input.value.trim();if(!text)return false;
            const command=canonicalizeChatCommandText(text),skill=getMatchedSkillCommand(text);
            let accepted=false;
            if(skill)accepted=triggerQuickSkill(skill);
            else{
                const target=command==='!jugar'&&document.getElementById('targetFighterSelect').value!=='random'?peekArenaTestTarget():getSelectedTargetFighter();
                if(target){
                    if(CLASS_SELECTION_COMMANDS[command]&&!isGamePaused){target.castingSkill=null;target.classChangeCooldown=0;}
                    accepted=processChatCommand(target.name,target.platformKey,text,target,true);
                    if(accepted){if(!command.startsWith('!'))showFighterSpeechBubble(target,text);rememberArenaTestAction(target,text);updateTargetSelectDropdown();}
                }
            }
            if(accepted)input.value='';return accepted;
        }

        function triggerQuickJoin() {
            if (fighters.length >= getArenaPlayerLimit()) {
                appendChatMessage('@ArenaSystem', 'tiktok', `⛔ ${arenaCombatRuleText('fullCapacity')} (${getArenaPlayerLimit()}).`, 'normal');
                return null;
            }
            const unused = BOT_ROSTER.filter(bot => !fighters.some(f => f.name.toLocaleLowerCase() === bot.name.toLocaleLowerCase()));
            if (!unused.length) return null;
            const bot = unused[Math.floor(arenaRandom() * unused.length)];
            // Each test identity uses its assigned class regardless of join timing.
            return addOrBoostFighter(bot.name, 'tiktok', false, bot.classKey, true);
        }

        function triggerBatchJoin(count = 4) {
            for (let i = 0; i < count; i++) {
                setTimeout(() => triggerQuickJoin(), i * 160);
            }
        }

        function updateStreamerJoinButton() {
            const button = document.getElementById('btnStreamerJoin');
            const label = document.getElementById('streamerJoinLabel');
            const status = document.getElementById('streamerJoinStatus');
            if (!button || !label) return;
            const protagonist = fighters.find(f => f.isStreamer);
            const alive = !!protagonist && !protagonist.eliminated;
            const finalizing = koSequenceActive;
            const hasSlot=!!protagonist||fighters.length<getArenaPlayerLimit()||
                fighters.some(f=>!f.isStreamer&&(f.eliminated||isBuiltInSpectatorBot(f.name)));
            const allowed = !arenaEntryLocked(true) && !alive && hasSlot;
            button.disabled = !allowed;
            button.classList.toggle('opacity-50', !allowed);
            button.classList.toggle('cursor-not-allowed', !allowed);

            if (gameState === 'VICTORY') {
                label.textContent = uiCopy('available');
                button.title = uiCopy('joinTitle');
                if (status) status.textContent = uiCopy('joinStatus');
            } else if (finalizing) {
                label.textContent = uiCopy('finalizing');
                button.title = uiCopy('joinTitle');
                if (status) status.textContent = uiCopy('joinStatus');
            } else if (alive) {
                label.textContent = gameState === 'LOBBY' ? uiCopy('lobbyJoined') : uiCopy('inArena');
                button.title = uiCopy('joinTitle');
                if (status) status.textContent = uiCopy('joinStatus');
            } else {
                label.textContent = protagonist ? uiCopy('rejoin') : uiCopy('join');
                button.title = uiCopy('joinTitle');
                if (status) status.textContent = uiCopy('joinStatus');
            }
            if(!hasSlot&&!alive)button.title=`${arenaCombatRuleText('fullCapacity')} (${getArenaPlayerLimit()})`;
            const classSelect = document.getElementById('protagonistClassSelect');
            if (classSelect) {
                classSelect.disabled = arenaCombatRules.classRule!=='any' || gameState==='VICTORY' || koSequenceActive;
                if(arenaCombatRules.classRule!=='any')classSelect.value=arenaCombatRules.classRule;
                classSelect.classList.toggle('opacity-50', classSelect.disabled);
                if (alive && protagonist?.archetypeKey) classSelect.value = protagonist.archetypeKey;
            }
            refreshArenaOperatorToolbar();
            updateTouchControlsVisibility();
        }

        function changeProtaClassFromToolbar(event) {
            const select = event.currentTarget;
            const selectedKey = select.value;
            if (!Object.hasOwn(CLASS_COMMANDS, selectedKey)) return;
            const prota = fighters.find(f => f.isStreamer && !f.eliminated);
            if (!prota) {
                arenaUnrestrictedProtaClass = selectedKey;
                return; // Choice will apply when Prota joins or re-enters.
            }
            if (prota.archetypeKey === selectedKey) return;
            // Same class-selection/cooldown path used by ordinary spectators.
            // Invalid switches revert the selector instead of lying about the class.
            const changed = selectFighterClass(prota.name, prota.platformKey, selectedKey, prota);
            if (!changed || prota.archetypeKey !== selectedKey) select.value = prota.archetypeKey;
        }
        document.getElementById('protagonistClassSelect')?.addEventListener('change',changeProtaClassFromToolbar);

        function joinAsStreamer() {
            if (gameState === 'VICTORY' || koSequenceActive) {
                updateStreamerJoinButton();
                return;
            }
            const existing = fighters.find(f => f.isStreamer);
            if (existing && !existing.eliminated) {
                updateStreamerJoinButton();
                return;
            }
            const classSelect = document.getElementById('protagonistClassSelect');
            const selectedClassKey = arenaCombatRules.classRule!=='any'?arenaUnrestrictedProtaClass:(CLASS_COMMANDS[classSelect?.value] ? classSelect.value : 'kame');
            const streamerName = existing ? existing.name : HOST_INTERNAL_NAME;
            // The protagonist's class is chosen explicitly in the selector, not assigned at random.
            if (existing) applyFighterArchetype(existing, selectedClassKey);
            addOrBoostFighter(streamerName, 'twitch', true, selectedClassKey, false);
            updateStreamerJoinButton();
        }

        function triggerQuickSkill(skillCmd) {
            const cmd=getMatchedSkillCommand(skillCmd),state=getArenaTestPowerState(cmd);
            if(!state.allowed){writeArenaHudText(document.getElementById('arenaPowerTargetStatus'),arenaTrainingText(state.reason));return false;}
            if(gameState==='LOBBY')startCombatFromLobby();
            const required=SKILL_REQUIRED_CLASS[cmd];
            let target=getSelectedTargetFighter(required);
            if(!target&&arenaRuntime.testAdaptClass)target=getSelectedTargetFighter(null,true);
            if(!target||target.eliminated||target.fallDrop>0)return false;
            if(target.archetypeKey!==required){if(!arenaRuntime.testAdaptClass)return false;target.castingSkill=null;applyFighterArchetype(target,required);appendChatMessage('@ArenaSystem',target.platformKey,`${arenaTrainingText(20)}: ${getFighterDisplayName(target)} → ${localizedClassName(required)}`,'normal');}
            // Explicit training preparation, followed by the same canonical windup
            // and release as every real action. LIVE/chat/Prota retain their limits.
            target.castingSkill=null;target.energy=100;target.aiSpecialCooldown=0;
            const accepted=queueFighterSkillWindup(target,cmd,'operator');
            if(accepted)rememberArenaTestAction(target,cmd);
            updateTargetSelectDropdown();if(target.isStreamer)updateStreamerJoinButton();return accepted;
        }

        // MODULE BLOCK K: SOCIAL EVENTS + SIMULATED AUDIENCE (future js/audience.js).
        // ==================== AUDIENCE / SOCIAL POWER REGISTRY ====================
        // Every supported platform action owns exactly one primary effect.
        // Timers are simulation frames, not wall-clock time.
        const ARENA_SOCIAL_POWERS = Object.freeze({
            taps:      'normalKnockback',
            likes:     'damageAndSpeed',
            share:     'healingAndImmunity',
            follow:    'energyRegeneration',
            subscribe: 'shield',
            bits:      'specialAmplifier',
            donation:  'healthRegeneration',
            superchat: 'areaShockwave',
            star:      'criticalChance',
            stars:     'starStrike',
            gift:      'berserk'
        });

        const SOCIAL_EVENT_DESCRIPTIONS = Object.freeze({
            // Readable 8-language event messages. Avoid parsing Spanish combat text.
            es: {taps:'Más empuje normal',likes:'Más daño y velocidad',share:'Vida y daño reducido (10 s)',follow:'Recarga de energía',subscribe:'Escudo protector',bits:'Especial potenciado',donation:'Regeneración de vida',superchat:'Onda expansiva',star:'Más críticos',stars:'Lluvia de estrellas',gift:'Berserk'},
            en: {taps:'Stronger normal knockback',likes:'More damage and speed',share:'Healing and damage reduction (10 s)',follow:'Energy regeneration',subscribe:'Protective shield',bits:'Boosted special attack',donation:'Health regeneration',superchat:'Shockwave',star:'Critical hits boosted',stars:'Star strike',gift:'Berserk'},
            fr: {taps:'Projection normale accrue',likes:'Dégâts et vitesse accrus',share:'Soin et dégâts réduits (10 s)',follow:'Régénération d’énergie',subscribe:'Bouclier protecteur',bits:'Attaque spéciale renforcée',donation:'Régénération de vie',superchat:'Onde de choc',star:'Coups critiques renforcés',stars:'Frappe des étoiles',gift:'Berserk'},
            de: {taps:'Stärkerer Rückstoß',likes:'Mehr Schaden und Tempo',share:'Heilung und Schadensminderung (10 s)',follow:'Energieregeneration',subscribe:'Schutzschild',bits:'Verstärkter Spezialangriff',donation:'Lebensregeneration',superchat:'Schockwelle',star:'Höhere Krit-Chance',stars:'Sternenschlag',gift:'Berserk'},
            zh: {taps:'普通攻击击退增强',likes:'伤害与速度提升',share:'治疗与减伤（10秒）',follow:'能量恢复',subscribe:'防护盾',bits:'强化特殊攻击',donation:'生命恢复',superchat:'冲击波',star:'暴击率提升',stars:'星光打击',gift:'狂暴'},
            ja: {taps:'通常攻撃の吹き飛ばし強化',likes:'攻撃力と速度アップ',share:'回復と被ダメージ軽減（10秒）',follow:'エネルギー回復',subscribe:'防護シールド',bits:'必殺技強化',donation:'体力回復',superchat:'衝撃波',star:'会心率アップ',stars:'星の一撃',gift:'バーサーク'},
            pt: {taps:'Mais empurrão nos golpes normais',likes:'Mais dano e velocidade',share:'Cura e redução de dano (10 s)',follow:'Regeneração de energia',subscribe:'Escudo protetor',bits:'Especial fortalecido',donation:'Regeneração de vida',superchat:'Onda de choque',star:'Mais críticos',stars:'Ataque estelar',gift:'Berserk'},
            it: {taps:'Più spinta negli attacchi normali',likes:'Più danni e velocità',share:'Cura e riduzione dei danni (10 s)',follow:'Rigenerazione energia',subscribe:'Scudo protettivo',bits:'Speciale potenziato',donation:'Rigenerazione salute',superchat:'Onda d’urto',star:'Più colpi critici',stars:'Colpo stellare',gift:'Berserk'}
        });

        function triggerSocialEvent(eventType, customFighter = null, tapCount = null, detail = null) {
            if(!arenaSocialPowersAllowed())return false;
            const f = customFighter || getSelectedTargetFighter();
            if (!f || f.eliminated || !Object.prototype.hasOwnProperty.call(ARENA_SOCIAL_POWERS, eventType)) return false;
            if (koSequenceActive || gameState === 'VICTORY') return false;
            const scale = Math.max(0.25, socialBoostMultiplier);
            const targetName = getFighterDisplayName(f);
            const platformKey = f.platformKey || 'tiktok';
            const frames = ARENA_BONUS_DURATION_FRAMES;
            let value = '';
            let symbol = '✨';
            let color = '#a78bfa';
            let giftTier = 0;
            if (eventType === 'taps') {
                const taps = Math.max(1, Math.min(100, Math.round(Number(tapCount) || 10)));
                const bonus = Math.min(0.55, (0.12 + taps * 0.025) * scale);
                f.tapKnockbackBonus = Math.max(f.tapKnockbackBonus, bonus);
                f.tapKnockbackTimer = Math.max(f.tapKnockbackTimer, frames);
                value = `+${Math.round(bonus * 100)}%`;
                symbol = '👊'; color = '#fb7185';
            } else if (eventType === 'likes') {
                f.likeBoostTimer = Math.max(f.likeBoostTimer, frames);
                value = '+30% / +23%';
                symbol = '❤️'; color = '#ec4899';
                f.likesReceived += 1;
            } else if (eventType === 'share') {
                const healed = Math.max(0, Math.min(f.maxHp - f.hp, Math.round(f.maxHp * 0.32 * scale)));
                f.hp += healed;
                f.immunityTimer = Math.max(f.immunityTimer, frames);
                value = `+${healed} HP · 10 s`;
                symbol = '🛡️'; color = '#38bdf8';
            } else if (eventType === 'follow') {
                f.energyRegenerationTimer = Math.max(f.energyRegenerationTimer, frames);
                f.energy = Math.min(100, f.energy + Math.round(18 * scale));
                value = '10 s'; symbol = '🔋'; color = '#34d399';
            } else if (eventType === 'subscribe') {
                f.shieldTimer = Math.max(f.shieldTimer, frames);
                f.shieldHP = Math.min(180, (f.shieldHP || 0) + Math.round(55 * scale));
                value = `+${Math.round(55 * scale)} HP`; symbol = '⭐'; color = '#a78bfa';
            } else if (eventType === 'bits') {
                f.specialAmplifyTimer = Math.max(f.specialAmplifyTimer, frames);
                f.energy = Math.min(100, f.energy + Math.round(45 * scale));
                value = '+50% · 10 s'; symbol = '💜'; color = '#c084fc';
            } else if (eventType === 'donation') {
                f.healthRegenerationTimer = Math.max(f.healthRegenerationTimer, Math.round(frames * scale));
                value = '10 s'; symbol = '💚'; color = '#4ade80';
            } else if (eventType === 'superchat') {
                let hits = 0;
                if (gameState === 'COMBAT') {
                    fighters.forEach(other => {
                        if (!canFighterAttack(f, other)) return;
                        if (Math.hypot(other.x - f.x, other.y - f.y) > 155) return;
                        hits++;
                        applyDamage(other, Math.round(12 * scale), f, false, 'normal');
                    });
                }
                addActiveEffect({type:'titanQuake',x:f.x,y:f.y+f.radius,color:'#38bdf8',timer:23,maxTimer:23});
                value = String(hits);
                symbol = '💬'; color = '#38bdf8';
            } else if (eventType === 'star') {
                f.critBoostTimer = Math.max(f.critBoostTimer, Math.round(frames * scale));
                value = '10 s'; symbol = '🌟'; color = '#facc15';
            } else if (eventType === 'stars') {
                const targets = fighters.filter(other => canFighterAttack(f, other)
                    && Math.hypot(other.x - f.x, other.y - f.y) <= 240)
                    .sort((a,b) => Math.hypot(a.x-f.x,a.y-f.y)-Math.hypot(b.x-f.x,b.y-f.y));
                let hits = 0;
                if (gameState === 'COMBAT') {
                    targets.slice(0,2).forEach(other => {
                        hits++;
                        addActiveEffect({type:'lightning',x:other.x,y:other.y,timer:23,maxTimer:23});
                        applyDamage(other, Math.round(22 * scale), f, false, 'special');
                    });
                }
                value = String(hits); symbol = '🌠'; color = '#93c5fd';
            } else if (eventType === 'gift') {
                // Four tiers by coin value: Spark, Power, Fury (classic gift), Legend.
                giftTier = arenaGiftTier(detail);
                // v0.72 · A big gift in the isometric arena brings the next arena event forward.
                if (giftTier >= 3) arenaHurryEvent();
                symbol = '💎'; color = '#fbbf24';
                if (giveArenaNightLook(f, giftTier)) {
                    spawnFloatingText(f.x, f.y - 58, '👕', '#fbbf24', 18);
                    for (let n = 0; n < 14; n++) spawnParticle(f.x, f.y - 10, n % 2 ? '#fbbf24' : '#fff1c1', 3.2, 26, 0.05);
                }
                if (giftTier === 1) {
                    const healed = Math.max(0, Math.min(f.maxHp - f.hp, Math.round(f.maxHp * 0.15 * scale)));
                    f.hp += healed;
                    f.energy = Math.min(100, f.energy + Math.round(30 * scale));
                    f.tapKnockbackBonus = Math.max(f.tapKnockbackBonus, Math.min(0.55, 0.35 * scale));
                    f.tapKnockbackTimer = Math.max(f.tapKnockbackTimer, frames);
                    value = `+${healed} HP`;
                } else if (giftTier === 2) {
                    f.energy = 100;
                    f.shieldTimer = Math.max(f.shieldTimer, frames);
                    f.shieldHP = Math.min(180, (f.shieldHP || 0) + Math.round(40 * scale));
                    const command = arenaClassSkillCommand(f);
                    if (command && gameState === 'COMBAT' && !f.castingSkill) {
                        f.aiSpecialCooldown = 0;
                        queueFighterSkillWindup(f, command, 'gift');
                    }
                    value = '⚡100%';
                    screenShake = Math.max(screenShake, 6);
                } else {
                    // v0.74 A big gift helps a lot but no longer decides the round alone: 5 s of fury
                    // (was 23 s at the usual 3x boost) and 35 % of life back instead of all of it.
                    f.berserkTimer = Math.max(f.berserkTimer, 300);
                    f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * 0.35));
                    f.energy = 100;
                    f.shieldTimer = Math.max(f.shieldTimer, frames);
                    f.shieldHP = Math.min(180, (f.shieldHP || 0) + Math.round(55 * scale));
                    value = '100%';
                    screenShake = Math.max(screenShake, 10);
                    if (giftTier === 4 && gameState === 'COMBAT') {
                        let hits = 0;
                        for (const other of fighters) {
                            if (hits >= 12) break;
                            if (!canFighterAttack(f, other) || Math.hypot(other.x - f.x, other.y - f.y) > 300) continue;
                            hits++;
                            addActiveEffect({type:'lightning',x:other.x,y:other.y,timer:23,maxTimer:23});
                            applyDamage(other, Math.round(28 * scale), f, false, 'special');
                        }
                        addActiveEffect({type:'titanQuake',x:f.x,y:f.y+f.radius,color:'#fbbf24',timer:30,maxTimer:30});
                        screenShake = Math.max(screenShake, 18);
                        symbol = '🌠'; value = String(hits);
                    }
                }
            }
            playSound(eventType === 'gift' || eventType === 'superchat' || eventType === 'stars' ? 'gift' : 'powerup');
            const descriptions = SOCIAL_EVENT_DESCRIPTIONS[currentLanguage] || SOCIAL_EVENT_DESCRIPTIONS.es;
            const message = descriptions[eventType];
            // The HUD never duplicates social event cards. Taps and Share show a
            // momentary icon; other social events are explained by chat + particles.
            if (eventType === 'taps' || eventType === 'share') {
                spawnFloatingText(f.x, f.y - 42, symbol, color, 15);
            } else if (['gift', 'bits', 'donation', 'superchat', 'star', 'stars'].includes(eventType)) {
                for (let n = 0; n < 9; n++) spawnParticle(f.x, f.y, color, 2.7, 22, 0.06);
            }
            // Status messages come from a dedicated localized dictionary, never
            // from translating Spanish user-generated chat text word-by-word.
            const eventSummary = `${symbol} ${targetName} · ${message}${value ? ` · ${value}` : ''}`;
            appendChatMessage('@ArenaEvent', platformKey, eventSummary,
                ['gift','superchat','bits','subscribe','stars'].includes(eventType) ? 'gift' : 'social');
            // v0.49: name + effect on the in-capture alert strip; the sender is highlighted
            // and, for gifts/shares/follows, the vertical camera briefly focuses on them.
            arenaSpotlight(f, eventType === 'taps' || eventType === 'likes' ? 75 : 180);
            if (eventType === 'taps') {const taps=Math.max(1, Math.min(100, Math.round(Number(tapCount) || 10)));addArenaHype(taps);bumpArenaReport('taps',taps);}
            else if (eventType === 'likes') addArenaHype(1);
            const reportKey={gift:'gifts',share:'shares',follow:'follows',subscribe:'subs'}[eventType];
            if (reportKey) bumpArenaReport(reportKey);
            if (['gift','share','follow','subscribe'].includes(eventType)) {
                arenaFocusCamera(f, giftTier >= 3 ? 150 : 100);
                announceArenaSocial(f, eventType, detail, giftTier);
            }

            return true;
        }

        function normalizeChatUsername(value) {
            let username = String(value ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 24);
            if (!username) username = '@Espectador';
            if (!username.startsWith('@')) username = '@' + username;
            return username.slice(0, 25);
        }

        function viewerIdentityKey(username, platformKey = 'tiktok') {
            const platform = Object.prototype.hasOwnProperty.call(PLATFORMS, platformKey) ? platformKey : 'tiktok';
            return `${platform}:${normalizeChatUsername(username).toLocaleLowerCase()}`;
        }

        function isValidArchetypeKey(classKey) {
            return !!classKey && ARCHETYPES.some(item => item.key === classKey);
        }

        function persistViewerProfiles() {
            try {
                const rows = [...viewerProfiles.values()].slice(-MAX_SAVED_VIEWER_PROFILES);
                localStorage.setItem(VIEWER_PROFILES_STORAGE_KEY, JSON.stringify(rows));
            } catch (_e) {
                // Continue in memory if localStorage is disabled or full.
            }
        }

        function loadViewerProfiles() {
            try {
                const raw = localStorage.getItem(VIEWER_PROFILES_STORAGE_KEY);
                const parsed = raw ? JSON.parse(raw) : [];
                if (!Array.isArray(parsed)) return;
                viewerProfiles.clear();
                for (const item of parsed.slice(-MAX_SAVED_VIEWER_PROFILES)) {
                    if (!item || typeof item.name !== 'string' || !item.name.trim()) continue;
                    const platformKey = Object.prototype.hasOwnProperty.call(PLATFORMS, item.platformKey) ? item.platformKey : 'tiktok';
                    const name = normalizeChatUsername(item.name);
                    if (isBuiltInSpectatorBot(name)) continue;
                    const archetypeKey = isValidArchetypeKey(item.archetypeKey)
                        ? item.archetypeKey
                        : ARCHETYPES[Math.floor(arenaRandom() * ARCHETYPES.length)].key;
                    viewerProfiles.set(viewerIdentityKey(name, platformKey), {
                        name, platformKey, archetypeKey,
                        lastSeenAt: Number(item.lastSeenAt) || Date.now(),
                        minutes: Math.max(0, Math.min(ARENA_MAX_ACTIVE_MINUTES, Math.floor(Number(item.minutes) || 0)))
                    });
                }
            } catch (_e) {
                // An unavailable/corrupt local profile store must never prevent game startup.
            }
        }

        function rememberViewerProfile(username, platformKey = 'tiktok', classKey = null, replaceClass = false) {
            const name = normalizeChatUsername(username);
            const platform = Object.prototype.hasOwnProperty.call(PLATFORMS, platformKey) ? platformKey : 'tiktok';
            if (isBuiltInSpectatorBot(name)) return null;
            const key = viewerIdentityKey(name, platform);
            const previous = viewerProfiles.get(key);
            const validRequestedClass = isValidArchetypeKey(classKey) ? classKey : null;
            const archetypeKey = (replaceClass && validRequestedClass)
                ? validRequestedClass
                : (previous?.archetypeKey || validRequestedClass || ARCHETYPES[Math.floor(arenaRandom() * ARCHETYPES.length)].key);
            const profile = { name, platformKey: platform, archetypeKey, lastSeenAt: Date.now(), minutes: Math.max(0, Number(previous?.minutes) || 0) };
            viewerProfiles.delete(key);
            viewerProfiles.set(key, profile);
            while (viewerProfiles.size > MAX_SAVED_VIEWER_PROFILES) {
                const oldestKey = viewerProfiles.keys().next().value;
                if (oldestKey === undefined) break;
                viewerProfiles.delete(oldestKey);
            }
            persistViewerProfiles();
            return profile;
        }


        function allowIncomingChatMessage(username, platformKey, message) {
            const now = Date.now();
            const key = `${platformKey}:${username.toLocaleLowerCase()}`;
            let state = chatRateLimits.get(key);
            if (!state || now - state.windowStart >= CHAT_RATE_WINDOW_MS) {
                state = { windowStart: now, messageCount: 0, commandCount: 0, lastCommand: '', lastCommandAt: 0, lastSeen: now };
            }
            state.lastSeen = now;
            const command = message.startsWith('!');
            const normalizedMessage = message.toLocaleLowerCase();
            const fallen = normalizedMessage === '!jugar' && gameState === 'COMBAT'
                && fighters.find(f => f.eliminated && f.platformKey===platformKey
                    && f.name.toLocaleLowerCase()===username.toLocaleLowerCase());
            const legalReentry = !!fallen && !koSequenceActive
                && (rejoinRuleMode !== '3_lives'
                    || (!fallen.permanentlyOut && fallen.joinsUsed < MAX_OPPORTUNITIES));
            if (state.messageCount >= CHAT_MAX_MESSAGES_PER_WINDOW && !legalReentry) {
                chatRateLimits.set(key, state);
                return false;
            }
            if (command) {
                if (!legalReentry && normalizedMessage === state.lastCommand && now - state.lastCommandAt < CHAT_DUPLICATE_COMMAND_MS) {
                    chatRateLimits.set(key, state);
                    return false;
                }
                if (state.commandCount >= CHAT_MAX_COMMANDS_PER_WINDOW && !legalReentry) {
                    chatRateLimits.set(key, state);
                    return false;
                }
                state.commandCount++;
                state.lastCommand = normalizedMessage;
                state.lastCommandAt = now;
            }
            state.messageCount++;
            chatRateLimits.set(key, state);
            // Avoid unbounded map growth in long-running browser sessions.
            if (chatRateLimits.size > 2000) {
                for (const [entryKey, entry] of chatRateLimits) {
                    if (now - entry.lastSeen > 30000) chatRateLimits.delete(entryKey);
                }
            }
            return true;
        }

        function applyFighterArchetype(fighter, classKey) {
            if(!fighter||!isValidArchetypeKey(classKey))return false;
            fighter.preferredArchetypeKey=classKey;
            const archetype = ARCHETYPES.find(item => item.key === resolveArenaClass(classKey));
            if (!archetype) return false;
            fighter.archetypeKey = archetype.key;
            fighter.classTitle = archetype.title;
            fighter.color = fighter.isStreamer ? '#ffbe0b' : archetype.color;
            fighter.secondary = archetype.secondary;
            fighter.headband = archetype.headband;
            fighter.baseDamage = ARENA_BASE_MELEE_DAMAGE; // Class changes modify visuals and signature special only.
            return true;
        }

        function selectFighterClass(username, platformKey, classKey, explicitFighter = null) {
            if (!['LOBBY','COMBAT'].includes(gameState) || !isValidArchetypeKey(classKey)) return null;
            if(explicitFighter&&!fighters.includes(explicitFighter))return null;
            username = normalizeChatUsername(username);
            platformKey = Object.prototype.hasOwnProperty.call(PLATFORMS, platformKey) ? platformKey : 'tiktok';
            const existing = explicitFighter || fighters.find(f => f.platformKey === platformKey && f.name.toLocaleLowerCase() === username.toLocaleLowerCase());
            if(arenaCombatRules.classRule!=='any'&&classKey!==arenaCombatRules.classRule){
                appendChatMessage('@ArenaSystem',platformKey,`${arenaCombatRuleText('classOnly')} ${localizedClassName(arenaCombatRules.classRule)}.`, 'normal');
                return existing||addOrBoostFighter(username,platformKey,false,classKey);
            }
            if (!existing) return addOrBoostFighter(username, platformKey, false, classKey);
            if (existing.eliminated) {
                appendChatMessage('@ArenaSystem', platformKey, '⏳ Debes reingresar antes de cambiar de clase.', 'normal');
                return existing;
            }
            if (gameState === 'COMBAT' && (existing.classChangeCooldown || 0) > 0) {
                appendChatMessage('@ArenaSystem', platformKey, '⏳ Espera para volver a cambiar de clase.', 'normal');
                return existing;
            }
            applyFighterArchetype(existing, classKey);
            if(!existing.isStreamer)rememberViewerProfile(existing.name, existing.platformKey, classKey, true);
            if (gameState === 'COMBAT') existing.classChangeCooldown = 480;
            existing.hp = Math.min(existing.maxHp, Math.max(1, existing.hp));
            const cfg = CLASS_COMMANDS[classKey];
            const icon = cfg?.icon || '✨';
            spawnFloatingText(existing.x, existing.y - 42, icon, existing.color, 18);
            addKillFeed(`${icon} ${getFighterDisplayName(existing)} eligió ${cfg?.title || classKey}`);
            updateTargetSelectDropdown();
            if(existing.isStreamer)updateStreamerJoinButton();
            return existing;
        }

        function announceWrongClassPower(platformKey, command, requiredClassKey) {
            const cfg = CLASS_COMMANDS[requiredClassKey];
            const platform = Object.prototype.hasOwnProperty.call(PLATFORMS, platformKey) ? platformKey : 'tiktok';
            appendChatMessage('@ArenaSystem', platform,
                `⛔ ${command} es exclusivo de ${cfg?.title || requiredClassKey}. Elige esa clase en el lobby con ${cfg?.command || '!jugar'}.`, 'normal');
        }

        // MODULE BLOCK L: CHAT ROUTER + COMMANDS + ANTI-SPAM (future js/chat.js).

        function executeArenaChatAction(username,platformKey,clean,explicitFighter=null){
            const lower=canonicalizeChatCommandText(clean);
            // Once the final K.O. begins, the winner is locked; ignore gameplay commands until the next lobby.
            if (koSequenceActive || gameState === 'VICTORY') return false;

            // Joining remains available independently from class selection.
            if (lower === '!jugar') {
                const joined = explicitFighter && fighters.includes(explicitFighter)
                    ? addOrBoostFighter(explicitFighter.name,explicitFighter.platformKey,!!explicitFighter.isStreamer,explicitFighter.preferredArchetypeKey||explicitFighter.archetypeKey)
                    : addOrBoostFighter(username,platformKey,false);
                if(joined && joined.platformKey === 'tiktok' && !joined.isStreamer)joined.joinedByTikTok=true;
                return !!joined;
            }

            // A viewer who speaks for the first time enters automatically; !jugar remains
            // a supported explicit join/rejoin alias, not a prerequisite to participate.
            if (!lower.startsWith('!') && !/^@(?:arenasystem|sistemaarena)$/i.test(username)) {
                const identity = viewerIdentityKey(username, platformKey);
                const ownsFighter = fighters.some(f => viewerIdentityKey(f.name, f.platformKey) === identity);
                if (!ownsFighter) addOrBoostFighter(username, platformKey, false, null, true);
            }

            const requestedClassKey = CLASS_SELECTION_COMMANDS[lower];
            if (requestedClassKey) {
                selectFighterClass(username, platformKey, requestedClassKey, explicitFighter);
                return true;
            }

            // "P" fires the sender's own class power, so nobody has to learn five power names.
            if (lower === ARENA_POWER_REQUEST) {
                if(!arenaClassPowersAllowed()){appendChatMessage('@ArenaSystem',platformKey,arenaCombatRuleText('powersOff'),'normal');return false;}
                let actor = explicitFighter || fighters.find(f => f.platformKey === platformKey && f.name.toLocaleLowerCase() === username.toLocaleLowerCase() && !f.eliminated);
                if (!actor) actor = addOrBoostFighter(username, platformKey, false);
                if (!actor) return true;
                const own = arenaClassSkillCommand(actor);
                return own ? queueFighterSkillWindup(actor, own, 'chat') : false;
            }

            const matchedSkill = findSkillCommandInCanonicalText(lower);

            if (matchedSkill) {
                if(!arenaClassPowersAllowed()){appendChatMessage('@ArenaSystem',platformKey,arenaCombatRuleText('powersOff'),'normal');return false;}
                const requiredClassKey = SKILL_REQUIRED_CLASS[matchedSkill];
                let actor = explicitFighter || fighters.find(f => f.platformKey === platformKey && f.name.toLocaleLowerCase() === username.toLocaleLowerCase() && !f.eliminated);
                if (!actor) {
                    // A viewer's first power command auto-joins them with that power's class.
                    actor = addOrBoostFighter(username, platformKey, false, requiredClassKey);
                }
                if (!actor) return true;
                if (requiredClassKey && actor.archetypeKey !== requiredClassKey) {
                    announceWrongClassPower(platformKey, matchedSkill, requiredClassKey);
                    showArenaRejectionOnFighter(actor, 'unavailable', matchedSkill);
                    return true;
                }
                return actor?queueFighterSkillWindup(actor,matchedSkill,'chat'):false;
            }

            return true;
        }
        const arenaAudienceQueue=[];
        const ARENA_AUDIENCE_QUEUE_LIMIT=64,ARENA_AUDIENCE_QUEUE_TTL_MS=8000;
        let arenaNextQueueTick=0,arenaLastChatRejection=null;
        function drainArenaAudienceQueue(){
            if(isGamePaused||koSequenceActive||gameState==='VICTORY'||arenaSimulationTick<arenaNextQueueTick)return;
            const now=Date.now();
            while(arenaAudienceQueue.length){const event=arenaAudienceQueue.shift();
                if(event.round!==arenaRoundRevision||now-event.receivedAt>ARENA_AUDIENCE_QUEUE_TTL_MS)continue;
                const rejoin=canonicalizeChatCommandText(event.clean)==='!jugar';
                const actor=event.targetId?fighters.find(f=>f.id===event.targetId&&(rejoin||!f.eliminated))||null:null;
                if(event.targetId&&!actor)continue;
                executeArenaChatAction(event.username,event.platformKey,event.clean,actor);arenaNextQueueTick=arenaSimulationTick+15;break;
            }
        }
        function processChatCommand(username,platformKey,text,explicitFighter=null,bypassRateLimit=false){
            const clean=String(text??'').replace(/[\u0000-\u001F\u007F]/g,'').trim().slice(0,160);if(!clean)return false;
            username=normalizeChatUsername(username);platformKey=Object.hasOwn(PLATFORMS,platformKey)?platformKey:'tiktok';
            arenaLastChatRejection='rate';if(!bypassRateLimit&&!allowIncomingChatMessage(username,platformKey,clean))return false;arenaLastChatRejection=null;
            if(!explicitFighter?.isStreamer)noteArenaActivity(username,platformKey);
            const lower=canonicalizeChatCommandText(clean);
            appendChatMessage(explicitFighter?.isStreamer?getFighterDisplayName(explicitFighter):username,platformKey,clean.startsWith('!')?localizeVisibleCommands(lower,currentLanguage):clean,lower.startsWith('!')?'command':'normal');
            if(typeof arenaHostChat==='function'&&!explicitFighter?.isStreamer)arenaHostChat(username,platformKey,clean);
            if(koSequenceActive||gameState==='VICTORY')return false;
            const teamResult=handleArenaTeamCommand(username,platformKey,clean);
            if(teamResult!==null)return teamResult;
            const supportResult=handleArenaSupportCommand(username,platformKey,clean);
            if(supportResult!==null)return supportResult;
            if(gameState==='LOBBY'&&/^[12]$/.test(clean))registerArenaVote(viewerIdentityKey(username,platformKey),Number(clean)-1);
            if(!arenaClassPowersAllowed()&&isArenaPowerRequest(lower)){arenaLastChatRejection='unavailable';appendChatMessage('@ArenaSystem',platformKey,arenaCombatRuleText('powersOff'),'normal');return false;}
            const identity=viewerIdentityKey(username,platformKey),actionable=lower==='!jugar'||!!CLASS_SELECTION_COMMANDS[lower]||isArenaPowerRequest(lower)||(!lower.startsWith('!')&&!fighters.some(f=>viewerIdentityKey(f.name,f.platformKey)===identity));
            if(isGamePaused&&actionable){if(arenaRuntime.pausePolicy==='show'){arenaLastChatRejection='paused';return false;}
                const prior=arenaAudienceQueue.findIndex(e=>e.identity===identity);if(prior>=0)arenaAudienceQueue.splice(prior,1);
                if(arenaAudienceQueue.length>=ARENA_AUDIENCE_QUEUE_LIMIT)arenaAudienceQueue.shift();
                arenaAudienceQueue.push({identity,username,platformKey,clean,targetId:explicitFighter?.id||null,receivedAt:Date.now(),round:arenaRoundRevision});return true;
            }
            const accepted = executeArenaChatAction(username,platformKey,clean,explicitFighter);
            const owner=accepted!==false?fighters.find(f=>!f.eliminated&&viewerIdentityKey(f.name,f.platformKey)===identity):null;
            if(accepted!==false)bumpArenaReport('chats');
            if(owner)arenaSpotlight(owner,120);
            if(owner&&!lower.startsWith('!')&&document.getElementById('showSpeechBubbleToggle')?.checked)showFighterSpeechBubble(owner,clean);
            return accepted;
        }

        function showFighterSpeechBubble(fighter, message) {
            if (!fighter || fighter.eliminated || gameState === 'VICTORY') return;
            const text = String(message || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 90);
            if (!text || canonicalizeChatCommandText(text).startsWith('!')) return;

            // Only normal messages can appear over fighters, never chat commands.
            // Draw the same speech bubble in both outputs. The vertical version follows its smart camera.
            const bubbleTargets = [
                { host: document.getElementById('viewport16x9'), portrait: false },
                { host: document.getElementById('viewport9x16'), portrait: true }
            ];
            const expiresAt = performance.now() + Math.min(6800, Math.max(2200, 1500 + text.length * 58));
            const bubbleOwner = String(fighter.id ?? viewerIdentityKey(fighter.name, fighter.platformKey || 'tiktok'));

            bubbleTargets.forEach(({ host, portrait }) => {
                if (!host) return;
                host.querySelectorAll('.fighter-speech-bubble').forEach(node => {
                    if (node.dataset.bubbleOwner === bubbleOwner) node.remove();
                });
                const bubble = document.createElement('div');
                bubble.dataset.bubbleOwner = bubbleOwner;
                bubble.className = 'fighter-speech-bubble';
                bubble.textContent = text;
                if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
                host.appendChild(bubble);
                // v1.14.1 · Three voices at a time are enough (two in the narrow view): the oldest one makes room.
                const open = [...host.querySelectorAll('.fighter-speech-bubble')];
                while (open.length > (portrait ? 2 : 3)) open.shift().remove();
                // Its size comes from the text and never from the room left at the side, so near an edge it slides instead of squeezing.
                // Balanced lines leave air at the right: trim the box to the longest one (in em, so it grows with the screen).
                const words = document.createRange();words.selectNodeContents(bubble);
                const style = getComputedStyle(bubble), scale = bubble.offsetWidth / (bubble.getBoundingClientRect().width || 1);
                if (bubble.offsetWidth) bubble.style.width = `${((words.getBoundingClientRect().width * scale + 4) / parseFloat(style.fontSize) + 1.5).toFixed(2)}em`;
                let frame = 0, halfWidth = 0, height = 0;
                const measure = () => { halfWidth = bubble.offsetWidth / Math.max(1, host.clientWidth) * 50; height = bubble.offsetHeight / Math.max(1, host.clientHeight) * 100; };

                const updateBubblePosition = () => {
                    if (!bubble.isConnected) return;
                    if (performance.now() >= expiresAt || fighter.eliminated || gameState === 'VICTORY') {
                        bubble.remove();
                        return;
                    }
                    const view = portrait
                        ? { width: 540, height: 960, camX: camera9x16.x, camY: camera9x16.y, zoom: camera9x16.zoom }
                        : { width: 960, height: 540, camX: camera16x9.x, camY: camera16x9.y, zoom: camera16x9.zoom };
                    const screenX = arenaLastRenderShake.x+view.width * 0.5 + (fighter.x - view.camX) * view.zoom;
                    const screenY = arenaLastRenderShake.y+view.height * 0.56 + (fighter.y-(fighter.z||0)+(fighter.fallDrop||0) - view.camY) * view.zoom - Math.max(24, (fighter.radius || 20) * view.zoom + 14);
                    if (frame++ % 30 === 0) measure();
                    const side = Math.min(50, halfWidth + 1.2);
                    bubble.style.left = `${Math.max(side, Math.min(100 - side, screenX / view.width * 100))}%`;
                    bubble.style.top = `${Math.max(height + 1.5, 7, Math.min(91, screenY / view.height * 100))}%`;
                    bubble.style.transform = 'translate(-50%, -100%)';
                    requestAnimationFrame(updateBubblePosition);
                };
                requestAnimationFrame(updateBubblePosition);
            });
        }

        // The built-in chat tester is a *single viewer slot*. Editing its username or
        // platform updates the existing fighter, never creates a new fighter body.
        let manualSpectatorFighter = null;
        let manualSpectatorIdentity = null;
        function syncManualSpectatorIdentity({ announce = false } = {}) {
            const nameInput = document.getElementById('chatUsernameInput');
            const platformInput = document.getElementById('chatPlatformSelect');
            if (!nameInput || !platformInput) return null;
            const name = normalizeChatUsername(nameInput.value);
            const platformKey = Object.prototype.hasOwnProperty.call(PLATFORMS, platformInput.value) ? platformInput.value : 'tiktok';
            const newIdentity = viewerIdentityKey(name, platformKey);
            // Do not borrow or rename a real audience member, streamer or bot with that handle.
            const collision = fighters.find(f => f !== manualSpectatorFighter && viewerIdentityKey(f.name, f.platformKey) === newIdentity);
            if (collision && manualSpectatorFighter && collision !== manualSpectatorFighter) {
                const fallbackName = manualSpectatorFighter?.name || '@StreamerFan99';
                nameInput.value = fallbackName;
                return manualSpectatorFighter;
            }
            if (manualSpectatorFighter && fighters.includes(manualSpectatorFighter)) {
                if (manualSpectatorIdentity !== newIdentity) {
                    const previousIdentity = manualSpectatorIdentity;
                    const previousProfile = previousIdentity ? viewerProfiles.get(previousIdentity) : null;
                    if (previousIdentity) viewerProfiles.delete(previousIdentity);
                    manualSpectatorFighter.name = name;
                    manualSpectatorFighter.platformKey = platformKey;
                    manualSpectatorFighter.platform = PLATFORMS[platformKey];
                    manualSpectatorIdentity = newIdentity;
                    rememberViewerProfile(name, platformKey, previousProfile?.archetypeKey || manualSpectatorFighter.archetypeKey, true);
                    persistViewerProfiles();
                    updateTargetSelectDropdown();

                    if (announce) appendChatMessage('@ArenaSystem', platformKey, `✏️ Personaje renombrado: ${name}`, 'normal');
                }
                return manualSpectatorFighter;
            }
            // Reuse the existing matching fighter after lobby resets, without boosting it.
            const existing = fighters.find(f => !f.isStreamer && viewerIdentityKey(f.name, f.platformKey) === newIdentity);
            if (existing) {
                manualSpectatorFighter = existing;
                manualSpectatorIdentity = newIdentity;
                return existing;
            }
            // During victory the arena roster is locked, but the slot is created at the next lobby.
            if (gameState === 'VICTORY' || koSequenceActive) return null;
            // The operator's own test viewer is not an arrival: the narrator stays quiet.
            arenaNarrator.hush = true;
            let created = null;
            try { created = addOrBoostFighter(name, platformKey, false, null, true); } finally { arenaNarrator.hush = false; }
            if (created && !created.isStreamer) {
                manualSpectatorFighter = created;
                manualSpectatorIdentity = newIdentity;
            }
            return created;
        }
        function bindManualSpectatorIdentity() {
            const nameInput = document.getElementById('chatUsernameInput');
            const platformInput = document.getElementById('chatPlatformSelect');
            // change commits after typing; no new character is created for each keystroke.
            nameInput?.addEventListener('change', () => syncManualSpectatorIdentity({announce:true}));
            platformInput?.addEventListener('change', () => syncManualSpectatorIdentity({announce:true}));
        }

        function handleManualChatSubmit(e) {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            const platformSelect = document.getElementById('chatPlatformSelect');
            const usernameInput = document.getElementById('chatUsernameInput');
            const msgInput = document.getElementById('chatMessageInput');
            if (!platformSelect || !usernameInput || !msgInput) return false;
            const platformKey = platformSelect.value;
            let username = usernameInput.value
                .replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 24) || '@Espectador';
            if (!username.startsWith('@')) username = '@' + username;
            username = username.slice(0, 25);
            const text = msgInput.value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 160);
            if (!text) { msgInput.focus(); return false; }

            try {
                // Commit a pending name edit before routing the chat message.
                syncManualSpectatorIdentity();
                // Keep the simulator's identity synchronized before processing chat.
                const skillCommand = getMatchedSkillCommand(text);
                const selectedSkillTarget = skillCommand ? getSelectedTargetFighter(SKILL_REQUIRED_CLASS[skillCommand]) : null;

                // All local and LIVE comments use the same speech-bubble route
                // in processChatCommand, so a message is drawn only once.

                // Joining and lobby class selection belong to the sender's @. During play, a skill command
                // is applied to the selected supported fighter; this mirrors the quick-skill test buttons.
                const accepted = processChatCommand(username, platformKey, text, selectedSkillTarget);
                if(accepted===false&&arenaLastChatRejection==='rate'){
                    appendChatMessage('@ArenaSystem', platformKey, 'Comando limitado por anti-spam; espera un momento y vuelve a intentarlo.', 'normal');
                }
                msgInput.value = '';
                msgInput.focus();
                return true;
            } catch (err) {
                console.error('No se pudo enviar el comando de chat:', err);
                try { appendChatMessage('@ArenaSystem', platformKey, 'No se pudo procesar el mensaje. Revisa la consola del navegador.', 'gift'); } catch (_) {}
                return false;
            }
        }

        // Delegación explícita: funciona con el botón Enviar y con Enter en el campo de mensaje.
        const manualChatForm = document.getElementById('chatForm');
        if (manualChatForm) manualChatForm.addEventListener('submit', handleManualChatSubmit);

        function refreshLocalizedChatMessages() {
            const feed = document.getElementById('chatFeed');
            if (!feed) return;
            feed.querySelectorAll('[data-system-message]').forEach(node => {
                node.textContent = localizeText(node.dataset.systemMessage, currentLanguage);
            });
        }

        const arenaChatScrollFrames = new WeakSet();
        function followArenaChat(feed) {
            if (arenaChatScrollFrames.has(feed)) return;
            arenaChatScrollFrames.add(feed);
            requestAnimationFrame(() => {
                arenaChatScrollFrames.delete(feed);
                feed.scrollTop = feed.scrollHeight;
            });
        }

        let arenaChatTickBatchActive=false;
        let arenaChatTickFragment=null;
        function flushArenaTickChatBatch() {
            arenaChatTickBatchActive=false;
            const fragment=arenaChatTickFragment;
            arenaChatTickFragment=null;
            if(!fragment?.firstChild)return;
            const feed=document.getElementById('chatFeed');
            if(!feed)return;
            feed.appendChild(fragment);
            while(feed.children.length>chatRetention)feed.removeChild(feed.firstChild);
            followArenaChat(feed);
        }

        function appendChatMessage(username, platformKey, message, styleType = 'normal') {
            const feed = document.getElementById('chatFeed');
            if (!feed) return;
            // The operator chose automatic follow even when reading older messages.
            const plat = PLATFORMS[platformKey] || PLATFORMS.tiktok;

            const item = document.createElement('div');
            let bgClass = 'bg-slate-900/80 border-slate-800';
            if (styleType === 'command') bgClass = 'bg-cyan-950/40 border-cyan-500/40';
            if (styleType === 'social') bgClass = 'bg-pink-950/40 border-pink-500/40';
            if (styleType === 'gift') bgClass = 'bg-amber-950/60 border-amber-400/70';

            item.className = `px-2.5 py-1.5 rounded-xl border ${bgClass} text-xs flex items-start gap-2 transition-all`;
            // Never translate user handles, spectator speech or typed commands as prose.
            // System messages retain their Spanish source so locale switches are reversible.
            item.setAttribute('data-no-translate', '');
            item.dataset.chatKind = styleType;
            const isSystemMessage = /^@(?:arenasystem|sistemaarena)$/i.test(username);
            const displayedMessage = isSystemMessage ? localizeText(message, currentLanguage) : message;
            item.innerHTML = `
                <span class="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0" style="background:${plat.badgeBg}; color:${plat.color}">
                    ${plat.icon} ${plat.name}
                </span>
                <div class="leading-snug break-words">
                    <strong class="text-slate-100 mr-1">${escapeHTML(isSystemMessage ? '🏟️ Arena Live' : username)}:</strong>
                    <span class="${styleType === 'command' ? 'text-cyan-300 font-bold' : (styleType === 'gift' ? 'text-amber-300 font-bold' : 'text-slate-300')}">${escapeHTML(displayedMessage)}</span>
                </div>
            `;
            if (isSystemMessage) {
                const span = item.querySelector('.leading-snug > span');
                if (span) span.dataset.systemMessage = String(message);
            }
            if(arenaChatTickBatchActive) {
                if(!arenaChatTickFragment)arenaChatTickFragment=document.createDocumentFragment();
                arenaChatTickFragment.appendChild(item);
            } else {
                feed.appendChild(item);
                while(feed.children.length>chatRetention)feed.removeChild(feed.firstChild);
                followArenaChat(feed);
            }
            return item;
        }

        const FIGHTER_COMMAND_CHAT_COPY = Object.freeze({
            es: { game:'Juego', join:'Se unió', rejoin:'Reingresó', special:'Especial ejecutado' },
            en: { game:'Game', join:'Joined', rejoin:'Rejoined', special:'Special executed' },
            fr: { game:'Jeu', join:'A rejoint', rejoin:'De retour', special:'Spécial exécuté' },
            de: { game:'Spiel', join:'Beigetreten', rejoin:'Wieder dabei', special:'Spezial ausgeführt' },
            zh: { game:'游戏', join:'已加入', rejoin:'重新加入', special:'已释放技能' },
            ja: { game:'ゲーム', join:'参加', rejoin:'再参加', special:'必殺技発動' },
            pt: { game:'Jogo', join:'Entrou', rejoin:'Voltou', special:'Especial executado' },
            it: { game:'Gioco', join:'Entrato', rejoin:'Rientrato', special:'Speciale eseguito' }
        });

        function appendFighterCommand(fighter, command, event) {
            const copy = FIGHTER_COMMAND_CHAT_COPY[currentLanguage] || FIGHTER_COMMAND_CHAT_COPY.es;
            const icon = event === 'join' ? '👤' : (event === 'rejoin' ? '🔄' : '⚡');
            const item = appendChatMessage(getFighterDisplayName(fighter), fighter.platformKey,
                `${icon} ${localizedChatCommand(command)} · ${copy[event]} · ${localizedClassName(fighter.archetypeKey)}`, 'command');
            if (!item) return;
            item.dataset.chatEvent = event;
            item.dataset.command = command;
            item.dataset.fighterId = String(fighter.id);
            item.dataset.fighterName = fighter.name;
            item.dataset.platformKey = fighter.platformKey;
            // These are local game observations, never messages sent to TikTok.
            // Keep the actual platform as context without impersonating a received comment.
            const badge = item.firstElementChild;
            badge.textContent = `🎮 ${copy.game}`;
            badge.title = `${copy.game} · ${(PLATFORMS[fighter.platformKey] || PLATFORMS.tiktok).name}`;
            badge.style.background = '#164e63';
            badge.style.color = '#a5f3fc';
        }

        function localizeArenaNotice(source, language = currentLanguage) {
            // Structured ring-out notices use translated whole phrases; player handles remain verbatim.
            const match = String(source).match(/^💥 (.+?) cayó fuera de la (arena|plataforma) \(KO\)$/);
            if (match) {
                const kind = match[2] === 'arena' ? 'ringArena' : 'ringStage';
                return `💥 ${localizeKnownFighterNames(match[1])} ${arenaText(kind, language)} (K.O.)`;
            }
            return localizeText(localizeKnownFighterNames(source), language);
        }

        const koFeedBatch = new Map();
        function addKillFeed(text, category = 'system') {
            const ko = category === 'ko' || (category === 'system' && /(?:\bK\.?O\.?\b|eliminad|ca[yí]\s+fuera|fuera\s+de\s+la\s+(?:arena|plataforma))/i.test(String(text)));
            if (!ko) {
                // Mode changes are reflected by HUD labels alone (no central or chat duplicate).
                if (/(?:Arena cambia|Duelo Final 1 vs 1|Escalado automático|Modo Smash Plataformas)/i.test(String(text))) return;
                // Skills use appendFighterCommand at the actual release, never this K.O. feed.
                // Keep legacy skill notices from duplicating the structured command history.
                if (!/(?:lanzó !|con !rasen|con !esfera|invocó !|usó !|us[oó] !)/i.test(String(text))) {
                    appendChatMessage('@ArenaSystem', 'tiktok', String(text), 'normal');
                }
                return;
            }
            const source = String(text);
            const now = Date.now();
            let record = koFeedBatch.get(source);
            if (record && now - record.time <= 650) {
                record.time = now;
                record.count += 1;
                record.nodes.forEach(node => { if (node.isConnected) node.textContent = `${localizeArenaNotice(source)} ×${record.count}`; });
                return;
            }
            const nodes = [];
            ['16', '9'].forEach(sfx => {
                const container = document.getElementById(`killFeed${sfx}`);
                if (!container) return;
                const badge = document.createElement('div');
                badge.className = 'hud-glass px-2 py-1 rounded-lg border border-rose-400/70 text-[9px] font-bold text-rose-100 shadow-md max-w-full';
                badge.dataset.originalNotice = source;
                badge.textContent = localizeArenaNotice(source);
                container.appendChild(badge);
                nodes.push(badge);
                while (container.children.length > 3) container.removeChild(container.firstChild);
                setTimeout(() => badge.remove(), 2700);
            });
            record = {time:now,count:1,nodes};
            koFeedBatch.set(source, record);
            // Release detached badges after their display window. A repeated notice
            // may already own a newer record, which this timer must not remove.
            setTimeout(() => {
                if (koFeedBatch.get(source) === record) koFeedBatch.delete(source);
            }, 2700);
        }


        function toggleAutoChat(force = null) {
            autoChatEnabled = typeof force === 'boolean' ? force : !autoChatEnabled;
            const btn = document.getElementById('btnAutoChat');
            const dot = document.getElementById('autoChatDot');
            const label = document.getElementById('autoChatLabel');

            if (autoChatEnabled) {
                btn.className = 'px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 transition-all';
                dot.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-ping';
                label.textContent = localizeText('Chat simulado: activo', currentLanguage);
            } else {
                btn.className = 'px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 bg-slate-800 text-slate-400 border border-slate-700 transition-all';
                dot.className = 'w-2 h-2 rounded-full bg-slate-500';
                label.textContent = localizeText('Chat simulado: apagado', currentLanguage);
            }
            const settingsBtn = document.getElementById('btnAutoChatSettings');
            if (settingsBtn) {
                settingsBtn.textContent = '🤖 ' + localizeText(autoChatEnabled ? 'Chat simulado: activo' : 'Chat simulado: apagado', currentLanguage);
                settingsBtn.setAttribute('aria-pressed',String(autoChatEnabled));
                settingsBtn.className = autoChatEnabled
                    ? 'rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-3 py-2 text-[11px] font-bold text-emerald-300'
                    : 'rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-[11px] font-bold text-slate-300';
            }
        }

        /*************************************************************************
         * 9. TIMERS & INITIALIZATION
         *************************************************************************/
        // 1-Second State Timer Loop (Synchronized across 16:9 and 9:16 HUDs)
        let arenaRoundClockTicks=0;
        function advanceArenaRoundClock(){if(isGamePaused||koSequenceActive)return;if(++arenaRoundClockTicks<60)return;arenaRoundClockTicks=0;tickArenaRoundSecond();}
        // ==================== SHOW WITHOUT AUDIENCE (v1.14) ====================
        // Pablo: with no real viewers the LIVE cabin and the phone's spectator mode never sit still. Bots
        // drop in at random in the lobby; the fight goes Arena, Smash, then a wave of arrivals brings it back
        // to Arena, and from there only falls: Smash, Duel and one winner. A real viewer ends the act at once.
        const ARENA_SHOW=Object.freeze({open:4,size:[10,14],waveAlive:6,waveSeconds:16,waveSize:[10,12],waveLimit:16,quietMs:120000});
        const arenaShow={target:12,wave:'wait',waveTarget:10,joined:0,smashSeconds:0};
        function arenaIsAudience(f){return !!f&&!f.isStreamer&&!arenaFighterIsBot(f)&&!f.netCtl&&viewerIdentityKey(f.name,f.platformKey)!==manualSpectatorIdentity;}
        function arenaHasAudience(now=Date.now()){
            if(fighters.some(arenaIsAudience))return true;
            for(const [id,row] of arenaActivity)if(now-row.lastActiveAt<ARENA_SHOW.quietMs&&id!==manualSpectatorIdentity)return true;
            return false;
        }
        function arenaShowActive(){const mode=document.documentElement.dataset.mobileMode;return arenaEngage.botShow&&autoChatEnabled&&!arenaPlayGameActive()&&(!mode||mode==='director')&&!arenaHasAudience();}
        function arenaShowBetween([low,high]){return low+Math.floor(arenaRandom()*(high-low+1));}
        // Each lobby starts almost empty (you, the champion and a few more) and fills up in sight of everyone.
        function openArenaShow(){
            if(!arenaShowActive())return;
            arenaShow.target=Math.min(getArenaPlayerLimit(),Math.max(arenaShowBetween(ARENA_SHOW.size),arenaChosenFighters||0));
            const keep=new Set(fighters.filter(f=>!arenaFighterIsBot(f)||(arenaLobbyChampion&&f.name===arenaLobbyChampion.name&&f.platformKey===arenaLobbyChampion.platformKey))),bots=fighters.filter(f=>!keep.has(f));
            while(keep.size<ARENA_SHOW.open&&bots.length)keep.add(bots.splice(Math.floor(arenaRandom()*bots.length)%bots.length,1)[0]);
            fighters=fighters.filter(f=>keep.has(f));totalParticipants=fighters.reduce((sum,f)=>sum+(f.coopCount||1),0);
        }
        function startArenaShowRound(){arenaShow.wave='wait';arenaShow.joined=0;arenaShow.smashSeconds=0;arenaShow.waveTarget=arenaShowBetween(ARENA_SHOW.waveSize);}
        // Someone new, or a bot already out that comes back when the rules let it.
        function joinArenaShowBot(){
            const out=gameState==='COMBAT'?fighters.filter(f=>f.eliminated&&!f.permanentlyOut&&arenaFighterIsBot(f)&&(rejoinRuleMode!=='3_lives'||f.joinsUsed<MAX_OPPORTUNITIES)):[];
            const back=out.length&&(arenaRandom()<.4||fighters.length>=getArenaPlayerLimit())?out[Math.floor(arenaRandom()*out.length)%out.length]:null;
            if(back)return addOrBoostFighter(back.name,back.platformKey,false,back.archetypeKey,true);
            return fighters.length<getArenaPlayerLimit()?triggerQuickJoin():null;
        }
        // Once per second of the round.
        function tickArenaShow(){
            if(!arenaShowActive())return false;
            if(gameState==='LOBBY'){
                const missing=arenaShow.target-fighters.length,left=countdownsEnabled?Math.max(1,lobbyCountdown-1):8;
                if(missing>0&&(missing>=left||arenaRandom()<missing/left+.15))for(let i=Math.max(1,Math.ceil(missing/left));i>0;i--)joinArenaShowBot();
                return true;
            }
            if(gameState!=='COMBAT'||koSequenceActive||arenaEntryLocked())return true;
            const alive=fighters.reduce((n,f)=>n+(f.eliminated?0:1),0);
            if(arenaShow.wave==='wait'){
                if(activeMode!=='smash'){arenaShow.smashSeconds=0;return true;}
                arenaShow.smashSeconds++;
                if(arenaShow.smashSeconds>=3&&(alive<=ARENA_SHOW.waveAlive||arenaShow.smashSeconds>=ARENA_SHOW.waveSeconds))arenaShow.wave='join';
            }
            if(arenaShow.wave==='join'){
                if(alive>=arenaShow.waveTarget||arenaShow.joined>=ARENA_SHOW.waveLimit){arenaShow.wave='done';return true;}
                // The last places hurry a little, so the wave always beats the falls.
                for(let i=alive<=4?2:1;i>0;i--)if(arenaRandom()<.85&&joinArenaShowBot())arenaShow.joined++;
            }
            return true;
        }

        function tickArenaRoundSecond(){
            if(isGamePaused||koSequenceActive)return;
            if(gameState==='LOBBY'&&fighters.length>=2)bumpArenaReport('lobbySeconds');
            else if(gameState==='VICTORY')bumpArenaReport('victorySeconds');
            if (gameState === 'LOBBY') {
                if (countdownsEnabled && !lobbyTimerPaused && fighters.length >= 2) {
                    lobbyCountdown--;
                    if (lobbyCountdown <= 0) {
                        startCombatFromLobby();
                        return;
                    }
                    if (typeof arenaHostLobbySecond === 'function') arenaHostLobbySecond(lobbyCountdown);
                }
                const secStr = String(Math.max(0, lobbyCountdown)).padStart(2, '0');
                ['16', '9'].forEach(sfx => {
                    document.getElementById(`hudTimer${sfx}`).textContent = `00:${secStr}`;
                    document.getElementById(`lobbyCountdownText${sfx}`).textContent = countdownsEnabled ? `${lobbyCountdown}s` : '∞';
                });

                // Auto-Audience joins during Lobby
                if (typeof tickArenaShow === 'function' && tickArenaShow()) return;
                if (autoChatEnabled && fighters.length < 8 && arenaRandom() < 0.55) {
                    triggerQuickJoin();
                }

            } else if (gameState === 'COMBAT') {
                if (!koSequenceActive) {
                    if (typeof tickArenaShow === 'function') tickArenaShow();
                    if (rejoinRuleMode === 'timed') {
                        matchTimeSeconds = Math.max(0, matchTimeSeconds - 1);
                        updateCombatTimerDisplay();

                        if (matchTimeSeconds <= 0) {
                            const ranked=[...fighters].sort(ArenaCore.compareScore);
                            const winner=ranked.length&&(!ranked[1]||ArenaCore.compareScore(ranked[0],ranked[1])!==0)?ranked[0]:null;
                            triggerFinalKOSequence(winner,winner?'⏰ '+getFighterDisplayName(winner)+' · K.O. × 250 + HP':arenaResultText('help'),'⏰ '+arenaActionText('timeUp'),'timed');
                            return;
                        }
                    } else {
                        updateCombatTimerDisplay();
                    }
                }
            } else if (gameState === 'VICTORY') {
                if (countdownsEnabled) victoryCountdown--;
                const secStr = String(Math.max(0, victoryCountdown)).padStart(2, '0');
                ['16', '9'].forEach(sfx => {
                    document.getElementById(`hudTimer${sfx}`).textContent = countdownsEnabled ? `00:${secStr}` : '∞';
                });
                for(const sfx of ['16','9']) document.getElementById('victoryCountdownText'+sfx).textContent = countdownsEnabled ? `${victoryCountdown}s` : '∞';
                syncArenaGuidePhase();
                if (countdownsEnabled && victoryCountdown <= 0 && !(typeof arenaGameMode==='function'&&arenaGameMode())) {
                    openLobby(false);
                }
            }
        }
        function refreshArenaAudienceMetrics(){
            if(autoChatEnabled){simulatedViewers=Math.max(0,simulatedViewers+Math.floor((arenaVisualRandom()-.42)*18));simulatedTapsPerSec=Math.floor(18+arenaVisualRandom()*45);}
            else{simulatedViewers=0;simulatedTapsPerSec=0;}
            for(const sfx of ['16','9'])for(const [id,value] of [['hudViewerCount',simulatedViewers],['hudTapsPerSec',simulatedTapsPerSec]]){
                const n=document.getElementById(id+sfx);if(n){n.textContent=autoChatEnabled?value.toLocaleString():'—';n.dataset.metricSource=autoChatEnabled?'simulation':'unavailable';n.title=arenaActionText(autoChatEnabled?'simulation':'noData');}
            }
            const top=document.getElementById('topTapsPerSec');if(top){top.textContent=autoChatEnabled?String(simulatedTapsPerSec):'—';top.dataset.metricSource=autoChatEnabled?'simulation':'unavailable';top.title=arenaActionText(autoChatEnabled?'simulation':'noData');}
        }
        setInterval(refreshArenaAudienceMetrics,1000);

        // v1.13 · What the virtual spectators say. Each line belongs to a moment of the fight; {r} is the rival, {w} the winner.
        const ARENA_BOT_LINES = Object.freeze({
            lobby:{"es":["¿Ya empieza? Estoy listo","Voy a calentar un poco","¿Quién se anima contra mí?","Yo elegí bien a mi luchador, ¿y ustedes?","Falta gente, ¡entren!","Hoy me siento con suerte"],"en":["Is it starting? I’m ready","Who dares to face me?","More people, come in!","Feeling lucky today"],"fr":["Ça commence ? Je suis prêt","Qui ose m’affronter ?","Venez, il manque du monde !","Je me sens en veine"],"de":["Geht’s los? Ich bin bereit","Wer traut sich gegen mich?","Kommt rein, es fehlen noch Leute!","Heute habe ich Glück"],"zh":["要开始了吗？我准备好了","谁敢和我打？","再来几个人！","今天手气不错"],"ja":["もう始まる？準備OK","誰が相手だ？","みんな入って！","今日はいけそう"],"pt":["Já vai começar? Estou pronto","Quem encara?","Falta gente, entrem!","Hoje estou com sorte"],"it":["Si comincia? Sono pronto","Chi osa sfidarmi?","Entrate, manca gente!","Oggi mi sento fortunato"]},
            start:{"es":["¡Empezó! Con todo","¡A pelear se ha dicho!","Suerte a todos, la van a necesitar","¡Primer golpe es mío!","Ojos abiertos, esto se pone bueno","¡Dale, dale, dale!"],"en":["Here we go!","Good luck, you’ll need it","First hit is mine!"],"fr":["C’est parti !","Bonne chance, il t’en faudra","Le premier coup est pour moi !"],"de":["Los geht’s!","Viel Glück, ihr braucht es","Der erste Treffer gehört mir!"],"zh":["开打了！","祝你们好运，你们会需要的","第一击是我的！"],"ja":["始まった！","幸運を祈る、必要だぞ","最初の一発はもらった！"],"pt":["Começou! Com tudo","Boa sorte, vão precisar","O primeiro golpe é meu!"],"it":["Si parte!","Buona fortuna, vi servirà","Il primo colpo è mio!"]},
            crowd:{"es":["¡Cuánta gente! No sé a quién pegarle","Yo me quedo por el centro, gracias","Cuidado con el borde","¿Quién me empujó?","Uno por uno, no se amontonen","Esto parece hora pico"],"en":["So many people! Who do I hit?","Staying in the middle, thanks","Who pushed me?"],"fr":["Que de monde ! Je tape qui ?","Je reste au centre, merci","Qui m’a poussé ?"],"de":["So viele! Wen haue ich zuerst?","Ich bleibe in der Mitte, danke","Wer hat mich geschubst?"],"zh":["人真多！先打谁？","我待在中间就好","谁推我？"],"ja":["人多すぎ！誰を殴ればいい？","真ん中にいよう","誰が押した？"],"pt":["Quanta gente! Em quem eu bato?","Fico no meio, obrigado","Quem me empurrou?"],"it":["Quanta gente! Chi colpisco?","Resto al centro, grazie","Chi mi ha spinto?"]},
            few:{"es":["Quedamos pocos, ahora sí","Ya casi, no me distraigan","De aquí sale el campeón","¿Alianza? Era broma","Se siente la final","Ni un paso atrás"],"en":["Only a few left now","Almost there, don’t distract me","A truce? Just kidding"],"fr":["On n’est plus beaucoup","J’y suis presque, silence","Une alliance ? Je plaisante"],"de":["Nur noch wenige übrig","Fast geschafft, nicht ablenken","Bündnis? War ein Witz"],"zh":["只剩几个人了","快赢了，别让我分心","结盟？开玩笑的"],"ja":["残りわずかだ","あと少し、集中集中","同盟？冗談だよ"],"pt":["Restam poucos agora","Quase lá, não me distraiam","Aliança? Brincadeira"],"it":["Siamo rimasti in pochi","Ci siamo quasi, silenzio","Alleanza? Scherzavo"]},
            duel:{"es":["Tú y yo, {r}","Final contra {r}, no pestañeen","{r}, esto se decide ahora","Respeto, {r}. Pero gano yo","Aquí no hay a dónde correr, {r}","¡Todo o nada!","{r}, el que pierde paga los tacos","Uno de los dos se va a casa"],"en":["You and me, {r}","{r}, we settle this now","Respect, {r}. But I win"],"fr":["Toi et moi, {r}","{r}, ça se règle maintenant","Respect, {r}. Mais je gagne"],"de":["Du und ich, {r}","{r}, jetzt entscheidet es sich","Respekt, {r}. Aber ich gewinne"],"zh":["就你和我，{r}","{r}，现在一决胜负","敬你，{r}，但我会赢"],"ja":["{r}、一対一だ","{r}、ここで決着だ","敬意は払うが勝つのは俺だ、{r}"],"pt":["Você e eu, {r}","{r}, isso se decide agora","Respeito, {r}. Mas eu ganho"],"it":["Io e te, {r}","{r}, si decide adesso","Rispetto, {r}. Ma vinco io"]},
            ahead:{"es":["Voy ganando y ni me despeiné","¿Alguien más quiere probar?","Hoy estoy imparable","Sigan llegando, sobra para todos","¿Eso era todo?","Mírenme bien, así se hace"],"en":["Winning without breaking a sweat","Anyone else?","Is that all you’ve got?"],"fr":["Je gagne sans transpirer","Quelqu’un d’autre ?","C’est tout ?"],"de":["Ich gewinne, ganz ohne Schweiß","Noch jemand?","War das alles?"],"zh":["轻轻松松领先","还有谁？","就这？"],"ja":["余裕で勝ってる","次は誰？","それで全部？"],"pt":["Ganhando sem suar","Mais alguém?","Era só isso?"],"it":["Vinco senza sudare","Qualcun altro?","Tutto qui?"]},
            low:{"es":["Me queda poquita vida…","Un golpe más y no la cuento","¡Aguanta, aguanta!","No me rindo todavía","Alguien distráigalo, por favor","Peor estuve ayer","Con esto me alcanza para ganar"],"en":["Barely any life left…","One more hit and I’m gone","I’m not giving up yet"],"fr":["Presque plus de vie…","Encore un coup et c’est fini","Je n’abandonne pas"],"de":["Kaum noch Leben…","Noch ein Treffer und ich bin weg","Ich gebe noch nicht auf"],"zh":["快没血了……","再挨一下就完了","我还没放弃"],"ja":["体力がほとんどない…","あと一発で終わりだ","まだ諦めない"],"pt":["Quase sem vida…","Mais um golpe e já era","Ainda não desisti"],"it":["Quasi senza vita…","Un altro colpo e sono fuori","Non mi arrendo ancora"]},
            hurt:{"es":["¡Auch! Eso dolió, {r}","{r}, me las vas a pagar","¡Oye, {r}, en la cara no!","Ese golpe de {r} me despertó","¿Me puedo tomar un respiro?","Eso lo dejé pasar a propósito"],"en":["Ouch! That hurt, {r}","{r}, you’ll pay for that","Hey {r}, not the face!"],"fr":["Aïe ! Ça fait mal, {r}","{r}, tu vas me le payer","Hé {r}, pas le visage !"],"de":["Autsch! Das tat weh, {r}","{r}, das zahlst du mir heim","He {r}, nicht ins Gesicht!"],"zh":["哎哟！好痛，{r}","{r}，你给我等着","喂 {r}，别打脸！"],"ja":["痛っ！やったな {r}","{r}、覚えてろよ","おい {r}、顔はやめて！"],"pt":["Ai! Essa doeu, {r}","{r}, você vai me pagar","Ei {r}, no rosto não!"],"it":["Ahi! Fa male, {r}","{r}, me la pagherai","Ehi {r}, non in faccia!"]},
            fight:{"es":["Ven aquí, {r}","{r}, te estoy viendo","Hoy le toca a {r}","¡Vamos, que se puede!","No te me escapes, {r}","Concentrado, concentrado…","{r}, ¿eso es todo?","Voy por ti, {r}"],"en":["Come here, {r}","{r}, I see you","Don’t run, {r}"],"fr":["Viens là, {r}","{r}, je te vois","Ne fuis pas, {r}"],"de":["Komm her, {r}","{r}, ich sehe dich","Lauf nicht weg, {r}"],"zh":["过来，{r}","{r}，我盯上你了","别跑，{r}"],"ja":["こっちだ、{r}","{r}、見えてるぞ","逃げるな、{r}"],"pt":["Vem cá, {r}","{r}, estou te vendo","Não fuja, {r}"],"it":["Vieni qui, {r}","{r}, ti vedo","Non scappare, {r}"]},
            ko:{"es":["¡Afuera, {r}!","{r}, nos vemos en la próxima","Uno menos. Adiós, {r}","Perdón, {r}, no fue personal","¿Vieron volar a {r}?","{r} necesita una siesta"],"en":["Out you go, {r}!","See you next round, {r}","Sorry {r}, nothing personal"],"fr":["Dehors, {r} !","À la prochaine, {r}","Désolé {r}, rien de personnel"],"de":["Raus mit dir, {r}!","Bis zur nächsten Runde, {r}","Sorry {r}, nichts Persönliches"],"zh":["出局吧，{r}！","下局见，{r}","抱歉 {r}，不是针对你"],"ja":["退場だ、{r}！","また次の試合で、{r}","悪いな {r}、恨みはない"],"pt":["Fora, {r}!","Até a próxima, {r}","Desculpa, {r}, nada pessoal"],"it":["Fuori, {r}!","Alla prossima, {r}","Scusa {r}, niente di personale"]},
            koProta:{"es":["¡LE GANÉ AL STREAMER!","Capturen esto: saqué al streamer","Perdón, jefe, así es el juego","El streamer también cae, chat"],"en":["I BEAT THE STREAMER!","Clip it: I took out the streamer","Sorry boss, that’s the game"],"fr":["J’AI BATTU LE STREAMER !","Clip ça : j’ai sorti le streamer","Désolé chef, c’est le jeu"],"de":["ICH HABE DEN STREAMER BESIEGT!","Clip das: Streamer raus!","Sorry Chef, so ist das Spiel"],"zh":["我打败主播了！","快录下来：主播出局","抱歉老板，这就是比赛"],"ja":["配信者を倒した！","切り抜いて！配信者を撃破","すまんボス、これが勝負だ"],"pt":["GANHEI DO STREAMER!","Clipa: tirei o streamer","Desculpa, chefe, é o jogo"],"it":["HO BATTUTO LO STREAMER!","Clippatelo: streamer eliminato","Scusa capo, è il gioco"]},
            out:{"es":["Bien jugado, {r}","Nooo, {r}, estaba tan cerca","{r}, quiero la revancha","Me descuidé un segundo…","Eso fue lag, seguro","Ok, {r}, ese golpe fue bueno"],"en":["Well played, {r}","Nooo, I was so close","{r}, I want a rematch"],"fr":["Bien joué, {r}","Nooon, j’y étais presque","{r}, je veux ma revanche"],"de":["Gut gespielt, {r}","Neeein, so knapp","{r}, ich will Revanche"],"zh":["打得好，{r}","不——就差一点","{r}，我要复仇战"],"ja":["やるな、{r}","うわー、惜しかった","{r}、再戦だ"],"pt":["Bem jogado, {r}","Nãão, estava tão perto","{r}, quero revanche"],"it":["Ben giocato, {r}","Nooo, c’ero quasi","{r}, voglio la rivincita"]},
            outFall:{"es":["¡Aaaah, me voy de la pantalla!","{r} me mandó a otra galaxia","Aterrizo mañana, saludos","¿Quién puso el borde ahí?","Volé más que mi internet","Desde aquí arriba se ve lindo"],"en":["Aaaah, I’m off the screen!","{r} sent me to another galaxy","Who put that edge there?"],"fr":["Aaaah, je sors de l’écran !","{r} m’a envoyé dans une autre galaxie","Qui a mis ce bord là ?"],"de":["Aaaah, ich fliege aus dem Bild!","{r} hat mich in eine andere Galaxie geschickt","Wer hat den Rand da hingestellt?"],"zh":["啊啊啊，飞出屏幕了！","{r} 把我打到外太空了","谁把边缘放在那儿的？"],"ja":["うわあ、画面の外へ！","{r} に銀河の彼方へ飛ばされた","誰だよ、そこに端を作ったの"],"pt":["Aaaah, saí da tela!","{r} me mandou para outra galáxia","Quem colocou a borda ali?"],"it":["Aaaah, esco dallo schermo!","{r} mi ha spedito in un’altra galassia","Chi ha messo lì il bordo?"]},
            outProta:{"es":["Me sacó el streamer, qué honor","Streamer, eso fue trampa… bueno, no","¡El streamer me odia!","Jefe, la próxima te gano"],"en":["Knocked out by the streamer, what an honor","The streamer hates me!","Next time I win, boss"],"fr":["Sorti par le streamer, quel honneur","Le streamer me déteste !","La prochaine fois je gagne, chef"],"de":["Vom Streamer besiegt, welche Ehre","Der Streamer hasst mich!","Nächstes Mal gewinne ich, Chef"],"zh":["被主播打败，真荣幸","主播讨厌我！","老板，下次我赢"],"ja":["配信者にやられた、光栄だ","配信者に嫌われてる！","ボス、次は勝つ"],"pt":["Fui tirado pelo streamer, que honra","O streamer me odeia!","Na próxima eu ganho, chefe"],"it":["Eliminato dallo streamer, che onore","Lo streamer mi odia!","La prossima vinco io, capo"]},
            watch:{"es":["Voy con {r} desde aquí","¡Dale, {r}, véngame!","Qué buena pelea, me quedo a ver","Yo lo esquivaba, digo nomás","{r} se ve fuerte hoy","Ya quiero la siguiente ronda","Traigo palomitas","¡Uy, eso tuvo que doler!","{r}, cuidado con el borde","¿Quién va ganando? Me distraje","Le aposté todo a {r}","Desde la tribuna se ve más fácil"],"en":["I’m rooting for {r}","Avenge me, {r}!","Great fight, staying to watch"],"fr":["Je suis pour {r}","Venge-moi, {r} !","Quel combat, je reste"],"de":["Ich bin für {r}","Räche mich, {r}!","Toller Kampf, ich schaue weiter"],"zh":["我支持 {r}","{r}，替我报仇！","打得真精彩，我接着看"],"ja":["{r} を応援するよ","{r}、仇を取って！","いい勝負、最後まで見る"],"pt":["Estou torcendo por {r}","Me vingue, {r}!","Que luta boa, fico para ver"],"it":["Tifo per {r}","Vendicami, {r}!","Che lotta, resto a guardare"]},
            combo:{"es":["¡OCHO GOLPES! ¿Los contaron?","Combo completo, de nada","{r}, ¿seguías ahí?","¡Repetición, por favor!","Lo practiqué frente al espejo","Uno, dos… ocho. Listo, {r}"],"en":["EIGHT HITS! Did you count?","Full combo, you’re welcome","{r}, still there?"],"fr":["HUIT COUPS ! Vous avez compté ?","Combo complet, de rien","{r}, toujours là ?"],"de":["ACHT TREFFER! Mitgezählt?","Volle Combo, bitte schön","{r}, noch da?"],"zh":["八连击！数了吗？","完整连招，不客气","{r}，你还在吗？"],"ja":["8連続！数えた？","フルコンボ、どういたしまして","{r}、まだいる？"],"pt":["OITO GOLPES! Contaram?","Combo completo, de nada","{r}, ainda está aí?"],"it":["OTTO COLPI! Li avete contati?","Combo completa, prego","{r}, ci sei ancora?"]},
            block:{"es":["¡Bloqueado! Hoy no, {r}","Te leí, {r}","Reflejos de campeón","¿Combo? ¿Cuál combo?","Casi, {r}. Casi","¿Vieron ese bloqueo?"],"en":["Blocked! Not today, {r}","I read you, {r}","What combo?"],"fr":["Bloqué ! Pas aujourd’hui, {r}","Je t’ai lu, {r}","Quel combo ?"],"de":["Geblockt! Heute nicht, {r}","Durchschaut, {r}","Welche Combo?"],"zh":["挡住了！今天不行，{r}","我看穿你了，{r}","什么连招？"],"ja":["ガード！甘いな {r}","読めてたぞ、{r}","コンボ？何それ"],"pt":["Bloqueado! Hoje não, {r}","Te li, {r}","Que combo?"],"it":["Parato! Oggi no, {r}","Ti ho letto, {r}","Quale combo?"]},
            super:{"es":["¡SÚPER! Agárrense","Esto lo guardaba para ti, {r}","¡Energía al máximo!","{r}, corre"],"en":["SUPER! Hold on","Saved this for you, {r}","{r}, run"],"fr":["SUPER ! Accrochez-vous","Je gardais ça pour toi, {r}","{r}, cours"],"de":["SUPER! Festhalten","Den habe ich für dich aufgehoben, {r}","{r}, lauf"],"zh":["超必杀！抓稳了","这招留给你的，{r}","{r}，快跑"],"ja":["スーパー！つかまってろ","お前のために取っておいた、{r}","{r}、逃げろ"],"pt":["SUPER! Segurem-se","Guardei essa para você, {r}","{r}, corre"],"it":["SUPER! Tenetevi forte","La tenevo per te, {r}","{r}, scappa"]},
            win:{"es":["¡GANÉ! ¿Lo grabaron?","¡Campeón! Gracias, chat","Dedicado a los que no creían","¿Otra ronda? Defiendo el título","¡Sabía que hoy era el día!"],"en":["I WON! Did you record it?","Champion! Thanks, chat","Another round? I’ll defend the title"],"fr":["J’AI GAGNÉ ! C’est filmé ?","Champion ! Merci le chat","Une autre ? Je défends mon titre"],"de":["GEWONNEN! Habt ihr’s aufgenommen?","Champion! Danke, Chat","Noch eine Runde? Ich verteidige den Titel"],"zh":["我赢了！录下来了吗？","冠军！谢谢大家","再来一局？我来卫冕"],"ja":["勝った！録画した？","優勝！みんなありがとう","もう一戦？王座は守る"],"pt":["GANHEI! Gravaram?","Campeão! Obrigado, chat","Outra rodada? Defendo o título"],"it":["HO VINTO! L’avete registrato?","Campione! Grazie, chat","Un altro round? Difendo il titolo"]},
            lose:{"es":["Felicidades, {w}","{w} jugó mejor, lo admito","GG, {w}","¡Revancha ya!","La próxima es mía, {w}","{w} tuvo suerte, dije lo que dije"],"en":["Congrats, {w}","GG, {w}","Next one is mine, {w}"],"fr":["Bravo, {w}","GG, {w}","La prochaine est pour moi, {w}"],"de":["Glückwunsch, {w}","GG, {w}","Die nächste gehört mir, {w}"],"zh":["恭喜，{w}","GG，{w}","下一局是我的，{w}"],"ja":["おめでとう、{w}","GG、{w}","次は勝つぞ、{w}"],"pt":["Parabéns, {w}","GG, {w}","A próxima é minha, {w}"],"it":["Complimenti, {w}","GG, {w}","La prossima è mia, {w}"]},
        });
        // Outside Spanish each of the 20 characters has a line of its own: [en, fr, de, zh, ja, pt, it].
        const ARENA_BOT_VOICE = Object.freeze({"kame":[["I trained all week for this!","Je me suis entraîné toute la semaine !","Dafür habe ich die ganze Woche trainiert!","我为这一战练了一整周！","この日のために特訓した！","Treinei a semana toda para isso!","Mi sono allenato tutta la settimana!"],["My golden fist never misses","Mon poing d’or ne rate jamais","Meine goldene Faust trifft immer","黄金之拳从不落空","黄金の拳は外さない","Meu punho dourado não erra","Il mio pugno d’oro non sbaglia"],["Short, but I hit hard","Petit, mais je tape fort","Klein, aber mit Wumms","个子小，拳头重","小さいけど重い一発だ","Baixinho, mas bato forte","Basso, ma picchio forte"],["Awoooo!","Aouuuuh !","Auuuuuh!","嗷呜——！","アオーン！","Auuuuu!","Auuuuuu!"]],"ninja":[["If you can see me, it’s too late","Si tu me vois, c’est trop tard","Wenn du mich siehst, ist es zu spät","看见我时已经晚了","見えた時にはもう遅い","Se me vê, já é tarde","Se mi vedi, è già tardi"],["Two daggers, zero mercy","Deux dagues, zéro pitié","Zwei Dolche, null Gnade","双刃无情","二本の短剣、情けは無用","Duas adagas, zero piedade","Due pugnali, zero pietà"],["No master, no fear","Sans maître, sans peur","Kein Meister, keine Furcht","无主，亦无惧","主なく、恐れなし","Sem mestre, sem medo","Senza maestro, senza paura"],["Caw! I own the night","Croa ! La nuit est à moi","Krah! Die Nacht gehört mir","呱！黑夜属于我","カァ！夜は俺のものだ","Cróa! A noite é minha","Cra! La notte è mia"]],"titan":[["Warn the floor, I’m walking","Prévenez le sol, je marche","Warnt den Boden, ich laufe los","告诉地板我要走路了","床に伝えろ、今から歩く","Avisem o chão, vou andar","Avvisate il pavimento, cammino"],["Mountains don’t step back","Les montagnes ne reculent pas","Berge weichen nicht","高山从不后退","山は退かない","Montanhas não recuam","Le montagne non arretrano"],["Up north this is a hug","Au nord, c’est un câlin","Im Norden ist das eine Umarmung","在北方这叫拥抱","北ではこれが挨拶だ","No norte isso é um abraço","Al nord questo è un abbraccio"],["I am stone. You hit first","Je suis de pierre. À toi","Ich bin Stein. Schlag du zuerst","我是石头，你先来","俺は岩だ。先に打て","Sou pedra. Bate primeiro","Sono pietra. Colpisci tu"]],"trueno":[["Zap! Did you see that?","Zap ! Vous avez vu ?","Zapp! Gesehen?","滋啦！看见了吗？","ビリッ！見えた？","Zap! Viram essa?","Zap! Avete visto?"],["Careful, I burn","Attention, je brûle","Vorsicht, heiß","小心，烫手","気をつけろ、熱いぞ","Cuidado, eu queimo","Attenti, scotto"],["Stay cool. I am","Restez froids. Moi oui","Bleibt cool. Ich bin es","冷静点，我一直很冷","落ち着け。私は冷たい","Fiquem frios. Eu estou","State freddi. Io lo sono"],["Raaawr! Small, but a dragon","Raaawr ! Petit, mais dragon","Raaawr! Klein, aber Drache","嗷！小归小，也是龙","ガオー！小さくても竜だ","Raaawr! Pequeno, mas dragão","Raaawr! Piccolo, ma drago"]],"esmeralda":[["The forest is watching you","La forêt vous regarde","Der Wald sieht euch zu","森林在看着你们","森が見ているぞ","A floresta está olhando","Il bosco vi guarda"],["The champion is here","Le champion est là","Der Champion ist da","冠军驾到","王者の登場だ","O campeão chegou","Il campione è arrivato"],["Dance with my flame","Dansez avec ma flamme","Tanzt mit meiner Flamme","与我的火焰共舞","炎と踊れ","Dance com a minha chama","Danzate con la mia fiamma"],["My roots are older than you","Mes racines sont plus vieilles que toi","Meine Wurzeln sind älter als du","我的根比你还老","我が根はお前より古い","Minhas raízes são mais velhas que você","Le mie radici sono più vecchie di te"]]});
        const ARENA_BOT_TALK = Object.freeze({delay:450, spread:850, life:5200, gap:.32, minGap:650, queue:8, memory:28, crowd:16, crowdShare:.35, brag:.3, own:.3, startTicks:420, low:.3});
        const arenaBotQueue = [], arenaBotSaid = [];
        let arenaBotTalkAt = 0;
        function arenaBotProfile(f) { return f && !f.isStreamer && !f.netCtl ? BOT_PROFILE_BY_HANDLE.get(String(f.name ?? '').toLocaleLowerCase()) || null : null; }
        // How a bot calls someone: a fellow bot by its plain name, a viewer by the handle, you as Prota.
        function arenaBotCalls(f) { return !f ? '' : f.isStreamer ? protagonistShortLabel() : arenaFighterIsBot(f) ? arenaGameFighterName(f.name) : getFighterDisplayName(f); }
        function arenaBotLine(f, stage, vars = {}) {
            const profile = arenaBotProfile(f), lang = ARENA_BOT_LINES[stage]?.[currentLanguage] ? currentLanguage : 'es';
            let pool = ARENA_BOT_LINES[stage]?.[lang] || [];
            // Some moments are for its own catchphrase.
            if (profile && ['lobby', 'start', 'ahead', 'win'].includes(stage) && arenaVisualRandom() < ARENA_BOT_TALK.own) {
                const voices = ARENA_BOT_VOICE[profile.classKey]?.[profile.skin], own = lang === 'es' ? profile.line : voices?.[['en','fr','de','zh','ja','pt','it'].indexOf(lang)];
                if (own && !arenaBotSaid.includes(own)) pool = [own];
            }
            pool = pool.filter(line => (vars.r || !line.includes('{r}')) && (vars.w || !line.includes('{w}')));
            if (!pool.length) return '';
            // The chat does not repeat itself while there is something else to say.
            const fresh = pool.filter(line => !arenaBotSaid.includes(line));
            const line = fresh.length ? fresh[Math.floor(arenaVisualRandom() * fresh.length) % fresh.length] : pool.reduce((a, b) => arenaBotSaid.lastIndexOf(b) < arenaBotSaid.lastIndexOf(a) ? b : a);
            arenaBotSaid.push(line); if (arenaBotSaid.length > ARENA_BOT_TALK.memory) arenaBotSaid.shift();
            return line.replaceAll('{r}', () => vars.r || '').replaceAll('{w}', () => vars.w || '');
        }
        // Something just happened to this bot: it reacts a moment later, like someone typing.
        function arenaBotMoment(stage, f, rival = null) {
            if (!autoChatEnabled || !f || !arenaFighterIsBot(f) || rival === f) return false;
            const big = stage === 'koProta' || stage === 'outProta' || stage === 'win' || stage === 'duel';
            if (!big && fighters.length > ARENA_BOT_TALK.crowd && arenaVisualRandom() > ARENA_BOT_TALK.crowdShare) return false;
            // Chains and blocks happen all the time: only some of them are worth a comment.
            if ((stage === 'combo' || stage === 'block') && arenaVisualRandom() > ARENA_BOT_TALK.brag) return false;
            const now = Date.now(), at = now + (stage === 'win' ? 0 : ARENA_BOT_TALK.delay + arenaVisualRandom() * ARENA_BOT_TALK.spread);
            if (arenaBotQueue.length >= ARENA_BOT_TALK.queue) { if (!big) return false; arenaBotQueue.shift(); }
            arenaBotQueue.push({stage, f, rival, at, until:at + ARENA_BOT_TALK.life, round:arenaRoundRevision, phase:gameState});
            return true;
        }
        // What this bot is living right now, for the lines nobody triggers.
        function arenaBotSituation(f) {
            if (gameState === 'LOBBY') return ['lobby', null];
            if (gameState === 'VICTORY') return currentWinner && currentWinner.id !== f.id ? ['lose', null] : [currentWinner ? 'win' : 'lobby', null];
            const alive = fighters.filter(o => !o.eliminated), others = alive.filter(o => o !== f), pick = list => list[Math.floor(arenaVisualRandom() * list.length) % Math.max(1, list.length)] || null;
            // From the stands it backs anyone but whoever took it out.
            if (f.eliminated) return ['watch', pick(others.filter(o => o !== f.lastAttacker)) || pick(others)];
            const life = f.hp / Math.max(1, f.maxHp), lastRival = f.lastAttacker && !f.lastAttacker.eliminated && f.lastAttacker !== f ? f.lastAttacker : null;
            if (life <= ARENA_BOT_TALK.low) return ['low', lastRival];
            if (arenaSimulationTick - arenaBotRoundTick < ARENA_BOT_TALK.startTicks) return ['start', null];
            if (lastRival && f.lastHitTick != null && arenaSimulationTick - f.lastHitTick < 90 && arenaVisualRandom() < .6) return ['hurt', lastRival];
            const strong = life > .65 && f.kills > 0;
            if (strong && arenaVisualRandom() < .5) return ['ahead', null];
            if (alive.length === 2) return ['duel', others[0]];
            const near = findPreferredCombatTarget(f) || pick(others);
            if (arenaVisualRandom() < .5) return ['fight', near];
            return [activeMode === 'iso' ? 'crowd' : 'few', near];
        }
        function arenaBotSay(f, stage, rival = null) {
            const text = arenaBotLine(f, stage, {r:arenaBotCalls(rival), w:currentWinner ? arenaBotCalls(currentWinner) : ''});
            if (!text) return false;
            appendChatMessage(getFighterDisplayName(f), f.platformKey || 'tiktok', text, 'normal');
            if (gameState !== 'COMBAT') arenaHostChat(f.name, f.platformKey || 'tiktok', text, true);
            if (gameState === 'COMBAT' && !f.eliminated && document.getElementById('showSpeechBubbleToggle')?.checked !== false) showFighterSpeechBubble(f, text);
            return true;
        }
        let arenaBotRoundTick = 0;
        // One step of the simulated chat: first whoever has something to react to, then someone about the moment.
        function arenaBotTalkTick(now, intervalMs) {
            for (let i = arenaBotQueue.length - 1; i >= 0; i--) { const e = arenaBotQueue[i]; if (now > e.until || e.round !== arenaRoundRevision && e.phase !== 'VICTORY' || !fighters.some(o => o.id === e.f.id)) arenaBotQueue.splice(i, 1); }
            const gap = Math.max(ARENA_BOT_TALK.minGap, intervalMs * ARENA_BOT_TALK.gap);
            if (now - arenaBotTalkAt >= gap) {
                const index = arenaBotQueue.findIndex(e => now >= e.at);
                if (index >= 0) { const [e] = arenaBotQueue.splice(index, 1); if (arenaBotSay(e.f, e.stage, e.rival)) { arenaBotTalkAt = now; lastAutoAudienceAt = Math.max(lastAutoAudienceAt, now - intervalMs * .5); return true; } }
            }
            if (now - lastAutoAudienceAt < intervalMs) return false;
            lastAutoAudienceAt = now;
            const bots = fighters.filter(arenaFighterIsBot), living = bots.filter(f => !f.eliminated);
            if (!bots.length) return false;
            // Whoever is out keeps watching: about one line in four comes from the stands.
            const out = bots.filter(f => f.eliminated), list = gameState !== 'COMBAT' ? bots : out.length && (!living.length || arenaVisualRandom() < .25) ? out : living;
            const actor = list[Math.floor(arenaVisualRandom() * list.length) % list.length];
            if (gameState === 'COMBAT' && !actor.eliminated && arenaVisualRandom() < .34) {
                // v0.73: simulated chat types the same letter real viewers use (P = my power). Only when it can really cast it.
                const power = CLASS_COMMANDS[actor.archetypeKey]?.powers?.[0];
                if (power && actor.energy >= 45 && !(actor.staggerTimer > 0) && validateArenaSpecialAction(actor, power, 'simulation').allowed)
                    return processChatCommand(actor.name, actor.platformKey || 'tiktok', 'P', actor, true);
            }
            arenaBotTalkAt = now;
            return arenaBotSay(actor, ...arenaBotSituation(actor));
        }

        // Configurable auto-audience loop. A lightweight tick applies the selected event cadence immediately.
        // Simulation never grants taps, stars, gifts, subscriptions or other boosts.
        setInterval(() => {
            if (isGamePaused || !autoChatEnabled || koSequenceActive || !['LOBBY', 'COMBAT', 'VICTORY'].includes(gameState)) return;
            arenaBotTalkTick(Date.now(), 2400 / autoAudienceRate);
        }, 250);

        // Fixed-step 60 Hz simulation: gameplay stays consistent when rendering FPS varies.
        // Catch-up is capped to avoid a spiral of death after a tab switch or slow frame.
        // ==================== 6. MAIN LOOP & INITIALIZATION ====================
        const SIMULATION_STEP_MS = 1000 / 60;
        const MAX_FRAME_DELTA_MS = 100;
        const MAX_SIMULATION_STEPS_PER_FRAME = 6;
        let previousFrameTime = null;
        let simulationAccumulator = 0;

        let arenaDroppedTimeMs=0,arenaLastRenderTime=null;
        const arenaDiagnostics=ArenaRender.createDiagnostics();
        function gameLoop(timestamp){
            if(previousFrameTime===null)previousFrameTime=timestamp;
            const elapsed=Math.max(0,timestamp-previousFrameTime),frameDelta=Math.min(elapsed,MAX_FRAME_DELTA_MS);
            if(!isGamePaused)arenaDroppedTimeMs+=Math.max(0,elapsed-frameDelta);previousFrameTime=timestamp;
            const simulationStart=performance.now();
            if(isGamePaused)simulationAccumulator=0;
            else{simulationAccumulator=Math.min(simulationAccumulator+frameDelta,SIMULATION_STEP_MS*MAX_SIMULATION_STEPS_PER_FRAME);let steps=0;
                while(simulationAccumulator>=SIMULATION_STEP_MS&&steps<MAX_SIMULATION_STEPS_PER_FRAME){updatePhysicsAndAI();simulationAccumulator-=SIMULATION_STEP_MS;steps++;}}
            const simulationMs=performance.now()-simulationStart;
            if(typeof syncArenaMusic==='function')syncArenaMusic(gameState,activeMode);
            if(arenaLastRenderTime===null||timestamp-arenaLastRenderTime>=1000/arenaRuntime.renderFps-.5){
                const drawingStart=performance.now();renderBothScreensSimultaneously();
                arenaDiagnostics.record(arenaLastRenderTime===null?0:timestamp-arenaLastRenderTime,simulationMs,performance.now()-drawingStart);arenaLastRenderTime=timestamp;
            }
            requestAnimationFrame(gameLoop);
        }

        // MODULE BLOCK M: APP BOOTSTRAP (future js/boot.js). Keep last after extracted modules.
        // Idempotent startup avoids duplicate loops if a host embeds/re-evaluates this document.
        let arenaLiveInitialized = false;
        function initializeArenaLive() {
            if (arenaLiveInitialized) return;
            loadArenaRuntimeOptions();refreshArenaAudienceMetrics();
            arenaLiveInitialized = true;
            let preferredLanguage = 'es';
            try {
                const savedLanguage = localStorage.getItem('arenaLiveLanguage');
                if (savedLanguage && Object.prototype.hasOwnProperty.call(LANGUAGE_LABELS, savedLanguage)) preferredLanguage = savedLanguage;
            } catch (_e) { /* Continue with Spanish when storage is unavailable. */ }
            loadArenaCombatRules();
            setGamePace(gamePace);
            loadArenaCameraSettings();
            loadCombatDisplayOptions();
            setLanguage(preferredLanguage);
            setAutoAudienceRate(ARENA_START_DEFAULTS.autoAudienceRate);
            setSocialBoostMultiplier(ARENA_START_DEFAULTS.socialBoost);
            toggleAutoChat(ARENA_START_DEFAULTS.autoChat);
            installTouchControls();
            installArenaFullscreenControls();
            installArenaDualOperatorControls();
            loadArenaObsCalibration();
            installArenaPreparationSwitch();
            installArenaOperatorToolbar();
            installArenaCabin();
            installArenaEngagement();
            refreshStreamerControlLabels();
            updateRuleSpecificSettings();
            loadViewerProfiles();
            bindManualSpectatorIdentity();
            openLobby(true);
            let savedRejoinMode = 'free';
            try { savedRejoinMode=localStorage.getItem('arenaLiveRejoinModeV1')||'free'; } catch (_e) {}
            setRejoinRuleMode(savedRejoinMode); // Restore the operator's rule across updates.
            syncManualSpectatorIdentity(); // The manual viewer takes one spot without requiring !jugar.
            updateRuleLabels();
            updateStreamerJoinButton();
            updateDurationRuleText();
            setMonitorFocus(arenaPreparationDefaultFocus());
            appendChatMessage('@SistemaArena', 'tiktok', '¡Arena Live lista! Vistas 16:9 y 9:16 sincronizadas.', 'command');

            // Observe stage resize so Left (16:9) & Right (9:16) monitors always remain side-by-side at matched height
            fitDualMonitorsSideBySide();
            window.addEventListener('resize', fitDualMonitorsSideBySide);
            window.addEventListener('resize', updateTouchControlsVisibility);
            document.addEventListener('visibilitychange', updateTouchControlsVisibility);
            const stageEl = document.getElementById('broadcastStageSection');
            if (window.ResizeObserver && stageEl) {
                const ro = new ResizeObserver(() => fitDualMonitorsSideBySide());
                ro.observe(stageEl);
            }

            requestAnimationFrame(gameLoop);
        }



        // MODULE BLOCK: PREPARATION VIEW DEFAULT (desktop 16:9 / mobile 9:16).
        function arenaPreparationDefaultFocus() {
          if (window.matchMedia && window.matchMedia('(max-width:767px)').matches) return '9:16';
          return typeof arenaCabin !== 'undefined' && arenaCabin.installed && arenaCabinEligible() ? arenaCabin.view : '16:9';
        }
        function updateArenaPreparationSwitchLabel() {
          for(const [id,view] of [['arenaPrepSwitchBtn','16:9'],['arenaPrepPortraitBtn','9:16']]) {
            const btn=document.getElementById(id);
            if(!btn)continue;
            btn.setAttribute('aria-pressed',String(monitorFocus===view));
            btn.title=`${arenaOperatorText('view')} ${view}`;
          }
        }
        function setArenaPreparationView(nextFocus) {
          if(document.fullscreenElement===document.getElementById('broadcastStageSection'))return;
          setMonitorFocus(nextFocus==='9:16'?'9:16':'16:9');
          updateArenaPreparationSwitchLabel();
        }
        function installArenaPreparationSwitch() {
          document.getElementById('arenaPrepSwitchBtn')?.addEventListener('click',()=>setArenaPreparationView('16:9'));
          document.getElementById('arenaPrepPortraitBtn')?.addEventListener('click',()=>setArenaPreparationView('9:16'));
          window.matchMedia?.('(max-width:767px)').addEventListener?.('change',()=>{
            if(document.fullscreenElement!==document.getElementById('broadcastStageSection'))setArenaPreparationView(arenaPreparationDefaultFocus());
          });
          updateArenaPreparationSwitchLabel();
        }


        // MODULE BLOCK: FULLSCREEN VIEW CONTROLS — browser-native fullscreen for each broadcast canvas.
        const ARENA_FULLSCREEN_COPY = Object.freeze({
            es: {enter:'Pantalla completa',exit:'Salir de pantalla completa'},
            en: {enter:'Fullscreen',exit:'Exit fullscreen'},
            fr: {enter:'Plein écran',exit:'Quitter le plein écran'},
            de: {enter:'Vollbild',exit:'Vollbild verlassen'},
            zh: {enter:'全屏',exit:'退出全屏'},
            ja: {enter:'全画面',exit:'全画面を終了'},
            pt: {enter:'Tela cheia',exit:'Sair da tela cheia'},
            it: {enter:'Schermo intero',exit:'Esci da schermo intero'}
        });

        function refreshArenaFullscreenLabels() {
            const labels = ARENA_FULLSCREEN_COPY[currentLanguage] || ARENA_FULLSCREEN_COPY.es;
            [['16','16:9'],['9','9:16']].forEach(([suffix,ratio]) => {
                const launch = document.getElementById(`btnFullscreen${suffix}`);
                const exit = document.getElementById(`btnExitFullscreen${suffix}`);
                if (launch) {
                    launch.title = `${labels.enter} · ${ratio}`;
                    launch.setAttribute('aria-label', `${labels.enter} ${ratio}`);
                    const text = launch.querySelector('.arena-fullscreen-label');
                    if (text) text.textContent = labels.enter;
                }
                if (exit) {
                    exit.title = labels.exit;
                    exit.setAttribute('aria-label', `${labels.exit} ${ratio}`);
                }
            });
        }

        async function toggleArenaFullscreen(view) {
            const element = document.getElementById(view === '9:16' ? 'card-9x16' : 'card-16x9');
            if (!element || !document.fullscreenEnabled || typeof element.requestFullscreen !== 'function') return false;
            try {
                if (document.fullscreenElement === element) {
                    await document.exitFullscreen();
                } else {
                    if (document.fullscreenElement) await document.exitFullscreen();
                    await element.requestFullscreen();
                }
                return true;
            } catch (error) {
                console.warn('Arena Live fullscreen could not be activated:', error);
                return false;
            }
        }

        // Native fullscreen only displays descendants of the selected card.
        // Mount ORIGINAL operator panels there while a desktop 9:16/16:9 view
        // is fullscreen, and put them back when fullscreen ends. No clones.
        const arenaSingleFsState={bar:null,drawer:null,active:null,restore:null};
        function arenaSingleFsRestorePanel(){
            const state=arenaSingleFsState;
            if(state.active&&state.restore?.parentNode)state.restore.replaceWith(state.active);
            state.active=null;state.restore=null;
        }
        function arenaSingleFsShowPanel(id){
            const state=arenaSingleFsState;
            if(!state.drawer||!document.fullscreenElement)return;
            if(state.active?.id===id&&!state.drawer.hidden){
                arenaSingleFsRestorePanel();state.drawer.hidden=true;
                document.fullscreenElement.classList.remove('arena-single-fs-panel-open');
                return;
            }
            const panel=document.getElementById(id);
            if(!panel)return;
            arenaSingleFsRestorePanel();
            const marker=document.createComment('Return original fullscreen operator panel');
            panel.before(marker);
            const body=state.drawer.querySelector('.arena-single-fs-body');
            body.appendChild(panel);
            panel.hidden=false;panel.open=true;
            panel.style.removeProperty('height');
            state.active=panel;state.restore=marker;
            state.drawer.hidden=false;
            document.fullscreenElement.classList.add('arena-single-fs-panel-open');
            state.drawer.querySelector('select').value=id;
        }
        function syncArenaSingleFullscreenPanels(){
            const state=arenaSingleFsState;
            const fullscreen=document.fullscreenElement;
            const isSingle=fullscreen&&['card-9x16','card-16x9'].includes(fullscreen.id);
            if(!isSingle||document.documentElement.classList.contains('arena-mobile-offline')){
                arenaSingleFsRestorePanel();
                state.bar?.remove();state.drawer?.remove();
                state.bar=null;state.drawer=null;
                return;
            }
            if(state.bar?.parentElement===fullscreen)return;
            const bar=document.createElement('nav');
            bar.id='arenaSingleFullscreenTools';
            bar.setAttribute('aria-label','Herramientas de Arena Live en pantalla completa');
            bar.innerHTML='<button type="button" data-single-action="tests" aria-label="Pruebas" title="Pruebas">🧪</button><button type="button" data-single-action="chat" aria-label="Chat" title="Chat">💬</button><button type="button" data-single-action="settings" aria-label="Ajustes" title="Ajustes">⚙</button><button type="button" data-single-action="exit" aria-label="Salir de pantalla completa" title="Salir de pantalla completa">⤡</button>';
            const drawer=document.createElement('aside');
            drawer.id='arenaSingleFullscreenDrawer';
            drawer.hidden=true;
            drawer.setAttribute('aria-label','Panel de herramientas');
            drawer.innerHTML='<div class="arena-single-fs-head"><span>🧪 Pruebas</span><button type="button" aria-label="Cerrar herramientas" title="Cerrar herramientas">×</button></div><select aria-label="Seleccionar herramienta"><option value="arenaPanelPowers">Jugador, poderes y comandos</option><option value="arenaPanelPlayers">Participantes y K.O.</option><option value="arenaPanelScenarios">Escenarios</option><option value="arenaPanelSocial">Interacciones</option><option value="arenaPanelSimulation">Simulación</option><option value="arenaPanelBridge">TikTok LIVE</option><option value="arenaPanelChat">Chat</option></select><div class="arena-single-fs-body"></div>';
            bar.addEventListener('click',event=>{
                const action=event.target.closest('button')?.dataset.singleAction;
                if(action==='tests')arenaSingleFsShowPanel('arenaPanelPowers');
                else if(action==='chat')arenaSingleFsShowPanel('arenaPanelChat');
                else if(action==='settings')document.getElementById('arenaDualSettingsBtn')?.click();
                else if(action==='exit')void document.exitFullscreen();
            });
            drawer.querySelector('select').addEventListener('change',event=>arenaSingleFsShowPanel(event.target.value));
            drawer.querySelector('button').addEventListener('click',()=>{
                arenaSingleFsRestorePanel();drawer.hidden=true;
                fullscreen.classList.remove('arena-single-fs-panel-open');
            });
            fullscreen.append(bar,drawer);
            state.bar=bar;state.drawer=drawer;
        }
        function installArenaFullscreenControls() {
            [['16','16:9'],['9','9:16']].forEach(([suffix,ratio]) => {
                const launch = document.getElementById(`btnFullscreen${suffix}`);
                const exit = document.getElementById(`btnExitFullscreen${suffix}`);
                if (launch) {
                    launch.disabled = !document.fullscreenEnabled;
                    launch.addEventListener('click', () => { void toggleArenaFullscreen(ratio); });
                }
                if (exit) {
                    // Prevent a touch on the exit control from triggering jump or melee gestures.
                    ['pointerdown','pointerup','pointercancel'].forEach(type => {
                        exit.addEventListener(type, event => event.stopPropagation());
                    });
                    exit.addEventListener('click', event => {
                        event.stopPropagation();
                        void toggleArenaFullscreen(ratio);
                    });
                }
            });
            document.addEventListener('fullscreenchange', () => {
                syncArenaSingleFullscreenSettings();
                syncArenaSingleFullscreenPanels();
                requestAnimationFrame(fitDualMonitorsSideBySide);
                updateTouchControlsVisibility();
            });
            refreshArenaFullscreenLabels();
        }

        // MODULE BLOCK: DUAL FULLSCREEN OPERATOR STATION (game canvas stays separate from dock).
        const ARENA_DUAL_OPERATOR_COPY = Object.freeze({
            es: ['Modo OBS','Control del directo','Herramientas fuera de la imagen del juego','Salir','Pausa','Continuar','Prota','Lobby','Revancha','Chat TikTok · recibido','Herramientas de Prueba','Chat general y comandos manuales','¿Crear un nuevo lobby y reiniciar la ronda actual?'],
            en: ['OBS Mode','Live controls','Tools outside the game image','Exit','Pause','Resume','MC','Lobby','Rematch','TikTok chat · incoming','Test Tools','General chat and manual commands','Create a new lobby and reset this round?'],
            fr: ['Mode OBS','Contrôle du live','Outils hors de l’image du jeu','Quitter','Pause','Reprendre','MC','Lobby','Revanche','Chat TikTok · reçu','Outils de test','Chat général et commandes manuelles','Créer un nouveau lobby et réinitialiser la manche ?'],
            de: ['OBS-Modus','Live-Steuerung','Werkzeuge außerhalb des Spielfelds','Schließen','Pause','Fortsetzen','MC','Lobby','Revanche','TikTok-Chat · empfangen','Testwerkzeuge','Allgemeiner Chat und manuelle Befehle','Neue Lobby erstellen und Runde zurücksetzen?'],
            zh: ['OBS 模式','直播控制','工具位于游戏画面之外','退出','暂停','继续','主播','大厅','再战','TikTok 聊天 · 已接收','测试工具','通用聊天和手动命令','创建新大厅并重置本轮？'],
            ja: ['OBS モード','配信コントロール','ゲーム画面外のツール','終了','一時停止','再開','配信者','ロビー','再戦','TikTok チャット · 受信','テストツール','一般チャットと手動コマンド','新しいロビーを作成して今のラウンドをリセットしますか？'],
            pt: ['Modo OBS','Controles da live','Ferramentas fora da imagem do jogo','Sair','Pausar','Retomar','Prota','Lobby','Revanche','Chat TikTok · recebido','Ferramentas de Teste','Chat geral e comandos manuais','Criar um novo lobby e reiniciar a rodada?'],
            it: ['Modalità OBS','Controlli diretta','Strumenti fuori dall’immagine di gioco','Esci','Pausa','Riprendi','Prota','Lobby','Rivincita','Chat TikTok · ricevuta','Strumenti di prova','Chat generale e comandi manuali','Creare una nuova lobby e riavviare il round?']
        });
        let arenaDualWasFullscreen = false;
        let arenaDualOldMonitorFocus = 'dual';
        const arenaDualMovedNodes = [];
        const arenaDualMonitorMovedNodes = [];

        // MODULE BLOCK: VERSION 0.1 / OBS CALIBRATION (shared across main and TikTok).
        const ARENA_RELEASE_VERSION = '1.15';
        const ARENA_OBS_CALIBRATION_KEY = 'arenaLiveObsCalibrationV01';
        const ARENA_OBS_DEFAULTS = Object.freeze({offset:0, footer:76, format:'21'});
        let arenaObsCalibration = {...ARENA_OBS_DEFAULTS};
        const ARENA_OBS_COPY = Object.freeze({
          es:['Calibración para OBS','Restablecer','Ajústalo antes de salir en vivo. Se ve en Modo OBS.','Posición horizontal de Vertical','Espacio inferior de 16:9','Abre Modo OBS para ver los tamaños.','Pantallas','Preparación'],
          en:['OBS calibration','Reset','Set it before going live. Visible in OBS Mode.','Vertical horizontal position','16:9 bottom space','Open OBS Mode to see sizes.','Displays','Preparation'],
          fr:['Calibrage OBS','Réinitialiser','À régler avant le direct. Visible en mode OBS.','Position horizontale du vertical','Espace inférieur 16:9','Ouvrez le mode OBS pour voir les tailles.','Écrans','Préparation'],
          de:['OBS-Kalibrierung','Zurücksetzen','Vor dem Livegang einstellen. Sichtbar im OBS-Modus.','Vertikale Ansicht horizontal','Unterer Abstand 16:9','OBS-Modus öffnen, um Größen zu sehen.','Ansichten','Vorbereitung'],
          zh:['OBS 校准','重置','开播前调整，在 OBS 模式中可见。','竖屏水平位置','16:9 底部空间','打开 OBS 模式查看尺寸。','画面','准备'],
          ja:['OBS キャリブレーション','リセット','配信前に調整。OBS モードで確認。','縦画面の左右位置','16:9 下部スペース','OBS モードでサイズを確認。','画面','準備'],
          pt:['Calibração OBS','Redefinir','Ajuste antes da live. Veja no Modo OBS.','Posição horizontal do vertical','Espaço inferior de 16:9','Abra o Modo OBS para ver tamanhos.','Telas','Preparação'],
          it:['Calibrazione OBS','Ripristina','Regola prima della diretta. Visibile in modalità OBS.','Posizione orizzontale verticale','Spazio inferiore 16:9','Apri la modalità OBS per le misure.','Schermi','Preparazione']
        });        const ARENA_OBS_CONTROL_COPY = Object.freeze({
          es:['📱 Vertical','Centrar','Izquierda','Derecha','Precisión'],
          en:['📱 Vertical','Center','Left','Right','Exact'],
          fr:['📱 Vertical','Centrer','Gauche','Droite','Précision'],
          de:['📱 Vertikal','Zentrieren','Links','Rechts','Genau'],
          zh:['📱 竖屏','居中','左','右','精确'],
          ja:['📱 縦画面','中央','左','右','精密'],
          pt:['📱 Vertical','Centralizar','Esquerda','Direita','Precisão'],
          it:['📱 Verticale','Centra','Sinistra','Destra','Precisione']
        });

        function clampArenaObsCalibration(key, value) {
          if(key==='format')return ['21','20','19.5','16'].includes(String(value)) ? String(value) : ARENA_OBS_DEFAULTS.format;
          const parsed = Number(value);
          if (key === 'offset') return Math.max(-120,Math.min(120,Number.isFinite(parsed)?Math.round(parsed):0));
          if (key === 'footer') return Math.max(72,Math.min(148,4*Math.round((Number.isFinite(parsed)?parsed:76)/4)));
          return null;
        }
        function loadArenaObsCalibration() {
          try {
            const raw = localStorage.getItem(ARENA_OBS_CALIBRATION_KEY);
            const values = JSON.parse(raw || '{}');
            if (values && typeof values === 'object') {
              const legacy = !Object.hasOwn(values,'format');
              if (legacy && values.offset === 4 && values.footer === 108) {
                arenaObsCalibration = {...ARENA_OBS_DEFAULTS};
              } else {
                for(const key of ['offset','footer','format']) arenaObsCalibration[key] = clampArenaObsCalibration(key,values[key] ?? ARENA_OBS_DEFAULTS[key]);
                // Old offsets were positive-only (0…16), and anchored the
                // preview to the right edge. Center the new frame once
                // rather than preserving a misleading legacy displacement.
                if (legacy) arenaObsCalibration.offset = 0;
              }
            }
          } catch(_) { /* default calibration when storage is unavailable */ }
          applyArenaObsCalibration(false);
        }
        function setArenaObsCalibration(key, value) {
          if (!Object.hasOwn(ARENA_OBS_DEFAULTS,key)) return;
          arenaObsCalibration[key] = clampArenaObsCalibration(key,value);
          applyArenaObsCalibration(true);
        }
        function resetArenaObsCalibration() {
          arenaObsCalibration={...ARENA_OBS_DEFAULTS};
          applyArenaObsCalibration(true);
        }
        function centerArenaObsVertical() {
          setArenaObsCalibration('offset',0);
        }
        function applyArenaObsCalibration(remember) {
          const stage=document.getElementById('broadcastStageSection');
          if(stage){
            stage.style.setProperty('--arena-vertical-nudge', `${arenaObsCalibration.offset}px`);
            stage.style.setProperty('--arena-vertical-frame-height', arenaObsCalibration.format);
            stage.style.setProperty('--arena-operator-footer-height', `${arenaObsCalibration.footer}px`);
          }
          for(const [key,id,output] of [['offset','arenaObsVerticalOffset','arenaObsVerticalOffsetValue'],['footer','arenaObsFooterHeight','arenaObsFooterHeightValue']]) {
            const slider=document.getElementById(id); if(slider)slider.value=arenaObsCalibration[key];
            const label=document.getElementById(output);
            if(label)label.textContent=`${key==='offset'&&arenaObsCalibration[key]>0?'+':''}${arenaObsCalibration[key]} px`;
          }
          const exact=document.getElementById('arenaObsVerticalOffsetExact');
          if(exact)exact.value=arenaObsCalibration.offset;
          const format=document.getElementById('arenaObsVerticalFormat');
          if(format)format.value=arenaObsCalibration.format;
          if(remember)try{localStorage.setItem(ARENA_OBS_CALIBRATION_KEY,JSON.stringify(arenaObsCalibration));}catch(_){}
          if(document.fullscreenElement===stage){
            // Force grid-track resolution before measuring; explicit calibration may resize OBS captures.
            document.getElementById('arenaDualCenterStageMount')?.getBoundingClientRect();
            fitArenaDualOperatorMonitors();
            updateArenaObsGeometrySummary();
            requestAnimationFrame(()=>{fitArenaDualOperatorMonitors();updateArenaObsGeometrySummary();});
          } else updateArenaObsGeometrySummary();
        }
        function updateArenaObsGeometrySummary() {
          const el=document.getElementById('arenaObsGeometrySummary');if(!el)return;
          const copy=ARENA_OBS_COPY[currentLanguage]||ARENA_OBS_COPY.es;
          const stage=document.getElementById('broadcastStageSection');
          if(document.fullscreenElement!==stage){el.textContent=copy[5];return;}
          const dims=id=>{const r=document.getElementById(id)?.getBoundingClientRect();return r?`${Math.round(r.width)}×${Math.round(r.height)}`:'—';};
          el.textContent=`${copy[6]}: ${dims('viewport16x9')} (16:9) · Vertical 9:${arenaObsCalibration.format} ${dims('card-9x16')} → vídeo 9:16 ${dims('viewport9x16')} · ${arenaObsCalibration.offset>0?'+':''}${arenaObsCalibration.offset}px`;
        }
        function refreshArenaObsCalibrationLabels() {
          const c=ARENA_OBS_COPY[currentLanguage]||ARENA_OBS_COPY.es;
          const translated={arenaObsCalibrationTitle:`📐 ${c[0]}`,arenaObsResetCalibration:c[1],arenaObsCalibrationHint:c[2]};
          for(const [id,value] of Object.entries(translated)){const element=document.getElementById(id);if(element)element.textContent=value;}
          const n=document.getElementById('arenaObsVerticalOffsetLabel');
          if(n){n.firstChild.textContent=c[3]+': ';}
          const h=document.getElementById('arenaObsFooterHeightLabel');
          if(h){h.firstChild.textContent=c[4]+': ';}
          const control=ARENA_OBS_CONTROL_COPY[currentLanguage]||ARENA_OBS_CONTROL_COPY.es;
          for(const [id,value] of [
            ['arenaObsVerticalFormatLabel',control[0]],['arenaObsCenterVertical',control[1]],
            ['arenaObsOffsetLeft','← '+control[2]],['arenaObsOffsetRight',control[3]+' →'],
            ['arenaObsOffsetPrecision',control[4]]
          ]){const el=document.getElementById(id);if(el)el.textContent=value;}
          // Accessible names and the edge-to-edge option inside this untranslated panel.
          for(const [id,attr,source] of [
            ['arenaObsVerticalOffset','aria-label','Ajustar el marco vertical hacia la izquierda o derecha'],
            ['arenaObsVerticalOffsetExact','aria-label','Desplazamiento horizontal exacto en píxeles'],
            ['arenaObsVerticalFormat','title','Proporción del marco vertical en Modo Stream']
          ]){document.getElementById(id)?.setAttribute(attr,localizeText(source,currentLanguage));}
          const edgeOption=document.querySelector('#arenaObsVerticalFormat option[value="16"]');
          if(edgeOption)edgeOption.textContent=localizeText('9:16 (sin márgenes)',currentLanguage);
          updateArenaObsGeometrySummary();
        }
        function refreshArenaDualOperatorLabels() {
            refreshArenaObsCalibrationLabels();
            const c = ARENA_DUAL_OPERATOR_COPY[currentLanguage] || ARENA_DUAL_OPERATOR_COPY.es;
            const names = {
                arenaDualFullscreenEntryLabel:c[0], arenaDualDockTitle:c[1], arenaDualDockHint:c[2],
                arenaDualPauseBtn:`${isGamePaused ? '▶' : '⏸'} ${isGamePaused ? c[5] : c[4]}`,
                arenaDualJoinBtn:`+ ${c[6]}`, arenaDualLobbyBtn:`↻ ${c[7]}`,
                arenaDualRematchBtn:`⚔ ${c[8]}`, arenaDualTikTokChatTitle:`💬 ${c[9]}`,
                arenaDualToolsSummary:`🧪 ${c[10]}`, arenaDualGeneralSummary:`💬 ${c[11]}`
            };
            Object.entries(names).forEach(([id,value]) => {
                const element = document.getElementById(id);
                if (element && typeof arenaCabin !== 'undefined' && arenaCabin.toolbar && element.dataset.cabinHtml) return; // icon toolbar owns it
                if (element) element.textContent = value;
            });
            const extra = {
                arenaDualSettingsBtn: `⚙ ${arenaOperatorText('settings')}`,
                arenaDualTestsToggle: `🧪 ${c[10]}`,
                arenaDualChatToggleBtn: `💬 ${c[9]}`,
                arenaDualTikTokConnectBtn: `📡 ${arenaOperatorText('connect')}`,
                arenaDualDrawerSummary: `☷ ${arenaOperatorText('tools')} · ${arenaOperatorText('chat')} · ${presentationText('expand')}`,
                arenaDualChatSummary: `💬 ${c[9]}`
            };
            Object.entries(extra).forEach(([id,value])=>{const n=document.getElementById(id);if(n&&!(typeof arenaCabin!=='undefined'&&arenaCabin.toolbar&&n.dataset.cabinHtml))n.textContent=value;});
            const btn = document.getElementById('btnFullscreenDual');
            if (btn) {
                btn.title = c[0];
                btn.setAttribute('aria-label', c[0]);
            }
            refreshArenaOperatorToolbar();
        }

        function moveArenaDualNode(nodeId, targetId) {
            const node = document.getElementById(nodeId);
            const target = document.getElementById(targetId);
            if (!node || !target || !node.parentNode) return;
            const marker = document.createComment(`Arena Dual restore: ${nodeId}`);
            node.parentNode.insertBefore(marker, node);
            target.appendChild(node);
            arenaDualMovedNodes.push({node,marker});
        }
        function moveArenaDualMonitorNode(nodeId, targetId) {
            const node = document.getElementById(nodeId);
            const target = document.getElementById(targetId);
            if (!node || !target || !node.parentNode || node.parentNode === target) return;
            const marker = document.createComment(`Arena Dual monitor restore: ${nodeId}`);
            node.parentNode.insertBefore(marker, node);
            target.appendChild(node);
            arenaDualMonitorMovedNodes.push({node,marker});
        }
        function restoreArenaDualMonitorNodes() {
            // Remove the Stream-only 9:21 carrier; normal views remain native 9:16.
            const portraitFrame=document.getElementById('card-9x16');
            if(portraitFrame){
                portraitFrame.classList.remove('arena-stream-921');
                portraitFrame.style.width='';
                portraitFrame.style.height='';
            }
            for (let i = arenaDualMonitorMovedNodes.length - 1; i >= 0; i--) {
                const {node, marker} = arenaDualMonitorMovedNodes[i];
                if (marker.parentNode) marker.parentNode.insertBefore(node, marker);
                marker.remove();
            }
            arenaDualMonitorMovedNodes.length = 0;
        }
        function shouldUseArenaDualUltrawide() {
            const stage = document.getElementById('broadcastStageSection');
            return document.fullscreenElement === stage && window.innerWidth >= 1600 && window.innerHeight >= 680 && (window.innerWidth / Math.max(1, window.innerHeight)) >= 2.18;
        }
        function syncArenaDualUltrawideStructure() {
            const stage=document.getElementById('broadcastStageSection');
            if(document.fullscreenElement!==stage)return false;
            stage.classList.toggle('arena-dual-ultrawide',shouldUseArenaDualUltrawide());
            moveArenaDualMonitorNode('card-16x9', 'arenaDualCenterStageMount');
            moveArenaDualMonitorNode('card-9x16', 'arenaDualUltrawideVerticalStage');
            return true;
        }

        function mountArenaDualTools() {
            closeArenaOperatorPopover(false);saveArenaWorkspace();
            moveArenaDualNode('arenaHeaderActions','arenaStreamToolbarMount');
            moveArenaDualNode('arenaOperatorPopover','arenaStreamLeftColumn');
            moveArenaDualNode('settingsPauseModal','arenaStreamLeftColumn');
            // v0.73: Modo OBS opens with the chat in the operator column instead of an empty column.
            arenaDualWasFullscreen=true;arenaWorkspace.activeStream='chat';
            applyArenaWorkspaceLayout('stream');syncArenaDualUltrawideStructure();refreshArenaDualOperatorLabels();
        }

        function unmountArenaDualTools() {
            restoreArenaDualMonitorNodes();
            for (let i = arenaDualMovedNodes.length - 1; i >= 0; i--) {
                const {node,marker} = arenaDualMovedNodes[i];
                if (marker.parentNode) marker.parentNode.insertBefore(node,marker);
                marker.remove();
            }
            arenaDualMovedNodes.length = 0;
            {const center=document.getElementById('arenaTestCenter');if(center)center.hidden=false;}
            saveArenaWorkspace();
            arenaDualWasFullscreen = false;
            arenaWorkspace.activeStream=null;
            applyArenaWorkspaceLayout('preparation');
            const stage = document.getElementById('broadcastStageSection');
            if (stage) stage.classList.remove('arena-dual-ultrawide');
            closeArenaOperatorPopover(false);
            if (isSettingsOpen) toggleSettingsModal(false);
            refreshArenaOperatorToolbar();
            setMonitorFocus(arenaDualOldMonitorFocus);
            syncChatDisclosureState();
        }
        function fitArenaDualOperatorMonitors() {
            const stageGrid=document.getElementById('dualMonitorsGrid');
            const vp16=document.getElementById('viewport16x9');
            const vp9=document.getElementById('viewport9x16');
            if(!stageGrid||!vp16||!vp9)return;
            const stage = document.getElementById('broadcastStageSection');
            const usingUltrawide = syncArenaDualUltrawideStructure();
            if (usingUltrawide) {
                stageGrid.classList.remove('mobile-dual-stacked');
                const leftMount = document.getElementById('arenaDualCenterStageMount');
                const rightMount = document.getElementById('arenaDualUltrawideVerticalStage');
                const leftRect = leftMount ? leftMount.getBoundingClientRect() : null;
                const rightRect = rightMount ? rightMount.getBoundingClientRect() : null;
                if (!leftRect || !rightRect) return;
                const avail16W = Math.max(1, leftRect.width - 8);
                const avail16H = Math.max(1, leftRect.height - 8);
                const scale16 = Math.max(.5, Math.min(avail16W / 16, avail16H / 9));
                const width16 = scale16 * 16;
                const height16 = scale16 * 9;
                const avail9W = Math.max(1, rightRect.width - 20);
                const avail9H = Math.max(1, rightRect.height - 2);
                // The selected 9:16…9:21 carrier is fitted into the right dock.
                // Keep the 9:16 scene unscaled in aspect, precisely centered.
                const selectedHeight=Number(arenaObsCalibration.format);
                const scale9 = Math.max(.5, Math.min(avail9W / 9, avail9H / selectedHeight));
                const width9 = Math.floor(scale9 * 9);
                const height9 = Math.floor(scale9 * 16);
                const frameHeight9 = Math.floor(scale9 * selectedHeight);
                const frame9 = document.getElementById('card-9x16');
                if (frame9) {
                    frame9.classList.add('arena-stream-921');
                    Object.assign(frame9.style,{width:`${width9}px`,height:`${frameHeight9}px`});
                }
                Object.assign(vp16.style,{width:`${Math.floor(width16)}px`,height:`${Math.floor(height16)}px`});
                Object.assign(vp9.style,{width:`${width9}px`,height:`${height9}px`});
                return;
            }
            if (stage) stage.classList.remove('arena-dual-ultrawide');
            const rect=stageGrid.getBoundingClientRect();
            const availableW=Math.max(1,rect.width-4),availableH=Math.max(1,rect.height-4);
            const stacked=window.matchMedia('(max-width:900px), (orientation:portrait)').matches;
            stageGrid.classList.toggle('mobile-dual-stacked', stacked);
            // Both viewports must fit inside the free area without ever crossing into the control dock.
            const gap=stacked?8:Math.min(14,Math.max(6,window.innerWidth*.008));
            let width16,height16,width9,height9;
            if(stacked){
                height16=Math.max(1,Math.min(availableW*9/16,(availableH-gap)*.52));
                height9=Math.max(1,Math.min(availableW*16/9,availableH-height16-gap));
                width16=height16*16/9;
                width9=height9*9/16;
            }else{
                const combined=16/9+9/16;
                const height=Math.max(1,Math.min(availableH,(availableW-gap)/combined));
                height16=height9=height;
                width16=height*16/9;
                width9=height*9/16;
            }
            Object.assign(vp16.style,{width:`${Math.floor(width16)}px`,height:`${Math.floor(height16)}px`});
            Object.assign(vp9.style,{width:`${Math.floor(width9)}px`,height:`${Math.floor(height9)}px`});
        }
        async function toggleArenaDualFullscreen() {
            const stage=document.getElementById('broadcastStageSection');
            if(!stage||!document.fullscreenEnabled||typeof stage.requestFullscreen!=='function')return false;
            try{
                if(document.fullscreenElement===stage){await document.exitFullscreen();return true;}
                if(document.fullscreenElement)await document.exitFullscreen();
                arenaDualOldMonitorFocus=monitorFocus;
                setMonitorFocus('dual');
                await stage.requestFullscreen();
                return true;
            }catch(error){
                console.warn('Arena Live dual fullscreen unavailable:',error);
                if(!arenaDualWasFullscreen)setMonitorFocus(arenaDualOldMonitorFocus);
                return false;
            }
        }
        function installArenaDualOperatorControls() {
            const enter=document.getElementById('btnFullscreenDual');
            if(enter){
                enter.disabled=!document.fullscreenEnabled;
                enter.addEventListener('click',()=>{void toggleArenaDualFullscreen();});
            }
            const pause=document.getElementById('arenaDualPauseBtn');
            if(pause)pause.addEventListener('click',()=>{
                closeArenaOperatorPopover(false);
                isGamePaused=!isGamePaused;
                syncSettingsModalState();
                refreshArenaDualOperatorLabels();
            });
            document.getElementById('arenaDualSettingsBtn')?.addEventListener('click',()=>toggleSettingsModal(arenaWorkspace.mode==='stream'?true:null));
            document.getElementById('arenaDualRematchBtn')?.addEventListener('click',rematchSamePlayers);
            document.getElementById('arenaDualLobbyBtn')?.addEventListener('click',()=>{
                const c=ARENA_DUAL_OPERATOR_COPY[currentLanguage]||ARENA_DUAL_OPERATOR_COPY.es;
                if(document.documentElement.classList.contains('arena-mobile-offline')||window.confirm(c[12]))openLobby(true);
            });
            document.addEventListener('fullscreenchange',()=>{
                const stage=document.getElementById('broadcastStageSection');
                const now=document.fullscreenElement===stage;
                if(now&&!arenaDualWasFullscreen)mountArenaDualTools();
                if(!now&&arenaDualWasFullscreen)unmountArenaDualTools();
                requestAnimationFrame(()=>{
                    fitDualMonitorsSideBySide();
                    if(now) requestAnimationFrame(fitDualMonitorsSideBySide);
                });
                updateTouchControlsVisibility();
            });
            refreshArenaDualOperatorLabels();
            refreshArenaOperatorToolbar();
        }


        // MODULE BLOCK: v0.5 shared operator toolbar and persistent Stream panels.
        const ARENA_OPERATOR_COPY = Object.freeze({
            es:['Modo OBS','Salir de OBS','Vista','Una vista','Pruebas','Chat','Ajustes','Audio','Silenciado','Clase','Pausa y ajustes','Se aplica al momento. Cierra para seguir.','🎮 Partida','👑 Prota y combate','🖥 Pantallas y OBS','👥 Público y chat','🔊 Sonido e idioma','🌐 Idioma','Opacidad de la información del juego','100 % = se ve del todo.','Qué ves al preparar','Conectar TikTok','Desconectar TikTok','Puente local no disponible'],
            en:['OBS Mode','Exit OBS','View','One view','Tests','Chat','Settings','Audio','Muted','Class','Pause & settings','Applies instantly. Close to resume.','🎮 Match','👑 MC and combat','🖥 Screens & OBS','👥 Audience & chat','🔊 Sound & language','🌐 Language','Game information opacity','100% = fully visible.','Prep view','Connect TikTok','Disconnect TikTok','Local bridge unavailable'],
            fr:['Mode OBS','Quitter OBS','Vue','Une vue','Tests','Chat','Réglages','Audio','Muet','Classe','Pause et réglages','Effet immédiat. Fermez pour reprendre.','🎮 Partie','👑 MC et combat','🖥 Écrans et OBS','👥 Public et chat','🔊 Son et langue','🌐 Langue','Opacité des informations de jeu','100 % = totalement visible.','Vue de préparation','Connecter TikTok','Déconnecter TikTok','Pont local indisponible'],
            de:['OBS-Modus','OBS beenden','Ansicht','Eine Ansicht','Tests','Chat','Einstellungen','Audio','Stumm','Klasse','Pause & Optionen','Wirkt sofort. Schließen zum Weitermachen.','🎮 Spiel','👑 MC und Kampf','🖥 Bildschirme & OBS','👥 Publikum & Chat','🔊 Ton & Sprache','🌐 Sprache','Deckkraft der Spielinformationen','100 % = voll sichtbar.','Vorbereitungsansicht','TikTok verbinden','TikTok trennen','Lokale Brücke nicht verfügbar'],
            zh:['OBS 模式','退出 OBS','视图','单画面','测试','聊天','设置','声音','静音','职业','暂停与设置','立即生效。关闭后继续。','🎮 对局','👑 主角与战斗','🖥 屏幕与 OBS','👥 观众与聊天','🔊 声音与语言','🌐 语言','游戏信息不透明度','100% = 完全可见。','准备视图','连接 TikTok','断开 TikTok','本地桥接不可用'],
            ja:['OBS モード','OBS を終了','表示','単独表示','テスト','チャット','設定','音声','消音','クラス','一時停止と設定','すぐ反映。閉じて再開。','🎮 対戦','👑 主人公と戦闘','🖥 画面と OBS','👥 視聴者とチャット','🔊 音と言語','🌐 言語','ゲーム情報の不透明度','100% = 完全表示。','準備中の表示','TikTok に接続','TikTok を切断','ローカル接続が利用できません'],
            pt:['Modo OBS','Sair do OBS','Vista','Uma vista','Testes','Chat','Ajustes','Áudio','Silenciado','Classe','Pausa e ajustes','Vale na hora. Feche para seguir.','🎮 Partida','👑 Prota e combate','🖥 Telas e OBS','👥 Público e chat','🔊 Som e idioma','🌐 Idioma','Opacidade das informações do jogo','100% = totalmente visível.','Vista de preparo','Conectar TikTok','Desconectar TikTok','Ponte local indisponível'],
            it:['Modalità OBS','Esci da OBS','Vista','Una vista','Test','Chat','Impostazioni','Audio','Muto','Classe','Pausa e opzioni','Effetto immediato. Chiudi per riprendere.','🎮 Partita','👑 Prota e combattimento','🖥 Schermi e OBS','👥 Pubblico e chat','🔊 Audio e lingua','🌐 Lingua','Opacità delle informazioni di gioco','100% = del tutto visibile.','Vista di preparazione','Connetti TikTok','Disconnetti TikTok','Ponte locale non disponibile']
        });
        const ARENA_OPERATOR_KEYS = ['stream','exitStream','view','screen','tools','chat','settings','audio','muted','class','settingsTitle','pauseHint','match','pace','displays','audience','audioLanguage','language','opacity','opacityHelp','preparation','connect','disconnect','unavailable'];
        let arenaOperatorOpenMenu = null;
        let arenaOperatorReturnFocus = null;
        let arenaSingleSettingsMarker = null;
        let arenaOperatorBridgeState = {canConnect:false,canDisconnect:false,phase:'disconnected',message:''};
        function arenaOperatorText(key) {
            return (ARENA_OPERATOR_COPY[currentLanguage] || ARENA_OPERATOR_COPY.en)[ARENA_OPERATOR_KEYS.indexOf(key)] || key;
        }
        function syncArenaSingleFullscreenSettings() {
            const modal=document.getElementById('settingsPauseModal');
            const fullscreen=document.fullscreenElement;
            if(!modal)return;
            if(fullscreen && ['card-16x9','card-9x16'].includes(fullscreen.id)) {
                if(!arenaSingleSettingsMarker) {
                    arenaSingleSettingsMarker=document.createComment('Restore settings after individual fullscreen');
                    modal.before(arenaSingleSettingsMarker);
                }
                fullscreen.appendChild(modal);
            } else if(arenaSingleSettingsMarker) {
                arenaSingleSettingsMarker.replaceWith(modal);
                arenaSingleSettingsMarker=null;
                if(isSettingsOpen)toggleSettingsModal(false);
            }
        }
        function refreshArenaOperatorToolbar() {
            const dual = document.fullscreenElement === document.getElementById('broadcastStageSection');
            const c = ARENA_DUAL_OPERATOR_COPY[currentLanguage] || ARENA_DUAL_OPERATOR_COPY.es;
            const labels = {
                arenaDualFullscreenEntryLabel:`🎥 ${arenaOperatorText(dual ? 'exitStream' : 'stream')}`,
                arenaViewMenuBtn:`🖥 ${arenaOperatorText('view')}`,
                arenaScreenObsBtn:`🎥 ${arenaOperatorText(dual ? 'exitStream' : 'stream')} · 16:9 + 9:16`,
                arenaFullscreenMenuBtn:`⛶ ${arenaOperatorText('screen')}`,
                arenaDualPauseBtn:`${isGamePaused ? '▶' : '⏸'} ${isGamePaused ? c[5] : c[4]}`,
                arenaDualLobbyBtn:`🚪 ${c[7]}`,arenaDualRematchBtn:`🔄 ${c[8]}`,
                arenaQuickSoundLabel:arenaOperatorText(soundEnabled ? 'audio' : 'muted'),
                arenaDualTestsToggle:`🧰 ${arenaOperatorText('tools')}`,
                arenaDualChatToggleBtn:`💬 ${arenaOperatorText('chat')}`,
                arenaDualSettingsBtn:`⚙ ${arenaOperatorText('settings')}`,
                resumeGameLabel:`✕ ${runtimeCopy('finish')}`,
                arenaExitFullscreenBtn:`⤡ ${(ARENA_FULLSCREEN_COPY[currentLanguage] || ARENA_FULLSCREEN_COPY.es).exit}`
            };
            const cabin = typeof arenaCabin !== 'undefined' && arenaCabin.toolbar;
            for (const [id,text] of Object.entries(labels)) {
                const node = document.getElementById(id);
                if (cabin && node?.dataset.cabinHtml) continue; // Cabina draws icon + text itself.
                if (!cabin && node) delete node.dataset.cabinHtml;
                if (node && node.textContent !== text) node.textContent = text;
            }
            document.querySelectorAll('[data-operator-label]').forEach(node => {
                const text = arenaOperatorText(node.dataset.operatorLabel);
                node.setAttribute('data-no-translate','');
                if (node.textContent !== text) node.textContent = text;
            });
            const prota = document.getElementById('streamerJoinLabel');
            if (prota) prota.textContent = protagonistShortLabel();
            const desktopProta=document.getElementById('arenaDesktopProtaBtn');
            const desktopClass=document.getElementById('protagonistClassSelect');
            if(desktopProta&&desktopClass){
                const emoji=({kame:'⚔️',ninja:'🥷',trueno:'⚡',esmeralda:'🌿',titan:'🗿'})[desktopClass.value]||'🎭';
                if(!cabin&&desktopProta.textContent!==emoji)desktopProta.textContent=emoji;
                {const tip=arenaProtaClassTip();desktopProta.title=tip;desktopProta.setAttribute('aria-label',tip);}
            }
            const audio = document.getElementById('btnQuickSound');
            if (audio) audio.setAttribute('aria-pressed',String(soundEnabled));
            const icon = document.getElementById('quickSoundIcon');
            if (icon) icon.textContent = soundEnabled ? '🔊' : '🔇';
            document.getElementById('arenaDualPauseBtn')?.setAttribute('aria-pressed',String(isGamePaused));
            document.getElementById('btnFullscreenDual')?.setAttribute('aria-pressed',String(dual));
            if(typeof relabelArenaCabin==='function'&&arenaCabin.installed)relabelArenaCabin();
            document.getElementById('btnFullscreenDual')?.setAttribute('aria-label',arenaOperatorText(dual?'exitStream':'stream'));
            document.getElementById('arenaDualSettingsBtn')?.setAttribute('aria-expanded',String(isSettingsOpen));
            const streamSetting = document.querySelector('#btnViewDual [data-operator-label]');
            if(streamSetting)streamSetting.textContent=`🎥 ${arenaOperatorText(dual ? 'exitStream' : 'stream')}`;
            for(const id of ['btnView16x9','btnView9x16']) {
                const button=document.getElementById(id);
                if(button)button.disabled=dual;
            }
            const exitScreen=document.getElementById('arenaExitFullscreenBtn');
            if(exitScreen)exitScreen.disabled=!document.fullscreenElement;
            for (const button of document.querySelectorAll('#arenaHeaderActions button')) {
                if (button.id !== 'btnStreamerJoin' && button.id !== 'arenaDualTikTokConnectBtn' && !button.classList.contains('arena-desktop-quick')) button.title = localizeText(button.textContent.trim(), currentLanguage);
            }
            const hints={
                btnFullscreenDual:`${arenaOperatorText(dual ? 'exitStream' : 'stream')} · 16:9 + 9:16 · OBS`,
                arenaFullscreenMenuBtn:`${arenaOperatorText('screen')} · 16:9 / 9:16`,
                arenaDualLobbyBtn:c[12],
                btnQuickSound:arenaText(soundEnabled ? 'soundOn' : 'soundOff'),
                arenaDualTestsToggle:presentationText('testTools'),
                arenaDualChatToggleBtn:`${c[9]} · ${c[11]}`,
                arenaDualSettingsBtn:`${arenaOperatorText('settings')} · ${runtimeCopy('paused')}`
            };
            for(const [id,title] of Object.entries(hints)){const button=document.getElementById(id);if(button)button.title=title;}
            refreshArenaWorkspaceLabels();
            refreshArenaSettingsNavigation();
            const view = document.getElementById('arenaViewMenuBtn');
            if (view) {view.disabled=dual;view.title=dual ? `16:9 + 9:16 · ${arenaOperatorText('stream')}` : `${arenaOperatorText('view')} · ${monitorFocus}`;}
            const tiktok = document.getElementById('arenaDualTikTokConnectBtn');
            if (tiktok) {
                const state = arenaOperatorBridgeState;
                const disconnect = ['connected','connecting'].includes(state.phase);
                tiktok.disabled = disconnect ? !state.canDisconnect : !state.canConnect;
                if (typeof arenaCabin !== 'undefined' && arenaCabin.toolbar) setArenaCabinButton(tiktok, state.phase === 'connecting' ? 'rematch' : 'live', 'TikTok');
                else {delete tiktok.dataset.cabinHtml; tiktok.textContent = state.phase === 'connecting' ? '⏳ TikTok' : '📡 TikTok';}
                tiktok.setAttribute('aria-pressed',String(state.phase === 'connected'));
                tiktok.title = `${arenaOperatorText(disconnect ? 'disconnect' : 'connect')} · ${state.message ? localizeText(state.message, currentLanguage) : arenaOperatorText('unavailable')}`;
                tiktok.setAttribute('aria-label',tiktok.title);
            }
            // Accessible names inside untranslated toolbars and popovers keep a Spanish source.
            for (const [selector, source, attributes] of [
                ['#arenaStreamMenuRail', 'Opciones del operador', ['aria-label']],
                ['#arenaOperatorPopover button[onclick="resetArenaWorkspaceLayout()"]', 'Restablece solo la distribución del modo actual; conserva la partida y calibración OBS', ['title']]
            ]) {
                const element = document.querySelector(selector);
                if (element) for (const attribute of attributes) if (element.hasAttribute(attribute)) element.setAttribute(attribute, localizeText(source, currentLanguage));
            }
            window.arenaRelocalizeDesktopQuick?.();
            const moreButton = document.getElementById('arenaMobileMoreBtn');
            if (moreButton && moreButton.textContent.trim() !== '☰') moreButton.textContent = localizeText('☰ Menú', currentLanguage);
            const popoverReset = document.querySelector('#arenaOperatorPopover button[onclick="resetArenaWorkspaceLayout()"]');
            if (popoverReset) popoverReset.textContent = localizeText('↺ Ordenar paneles', currentLanguage);
            document.querySelectorAll('[data-forward-control]').forEach(button=>{const source=document.getElementById(button.dataset.forwardControl);if(source){button.textContent=source.textContent.trim();button.disabled=source.disabled;button.title=source.title;}});
        }
        window.addEventListener('arena-bridge-status', event => {
            arenaOperatorBridgeState = {...event.detail};
            refreshArenaOperatorToolbar();
        });
        function positionArenaOperatorPopover() {
            const popover=document.getElementById('arenaOperatorPopover');
            if(!popover || popover.hidden || arenaIsMobileWorkspace())return;
            if(arenaWorkspace.mode==='stream'){Object.assign(popover.style,{left:'0px',top:'34px',width:'100%',height:'auto'});return;}
            const rect=arenaOperatorReturnFocus?.getBoundingClientRect();if(!rect)return;
            Object.assign(popover.style,{left:`${Math.max(8,Math.min(innerWidth-288,rect.left))}px`,top:`${rect.bottom+6}px`,width:'280px',height:'auto'});
        }

        function closeArenaOperatorPopover(restoreFocus = true) {
            const popover=document.getElementById('arenaOperatorPopover');
            const wasOpen=!!popover&&!popover.hidden||!!arenaWorkspace.activeStream;
            if(popover)popover.hidden=true;
            arenaOperatorOpenMenu=null;
            if(arenaWorkspace.ready && arenaWorkspace.mode==='stream'){arenaWorkspace.activeStream=null;filterArenaStreamPanels();}
            document.querySelectorAll('[data-operator-menu]').forEach(button=>button.setAttribute('aria-expanded','false'));
            if(wasOpen && restoreFocus)arenaOperatorReturnFocus?.focus({preventScroll:true});
        }

        function toggleArenaOperatorPopover(name,trigger,force=false) {
            if((name==='tools'||name==='chat')&&(arenaWorkspace.mode==='stream'||arenaWorkspace.mobile||name==='chat')){
                if(!force&&arenaWorkspace.activeStream===name){if(arenaWorkspace.mode!=='stream')closeArenaOperatorPopover();return;}
                showArenaWorkspacePanels(name,trigger);return;
            }
            const popover=document.getElementById('arenaOperatorPopover');if(!popover)return;
            if(!force&&arenaOperatorOpenMenu===name){if(arenaWorkspace.mode!=='stream')closeArenaOperatorPopover();return;}
            if(isSettingsOpen)toggleSettingsModal(false);
            closeArenaOperatorPopover(false);arenaOperatorReturnFocus=trigger;arenaOperatorOpenMenu=name;
            popover.querySelectorAll('[data-operator-panel]').forEach(panel=>panel.hidden=panel.dataset.operatorPanel!==name);
            popover.hidden=false;trigger?.setAttribute('aria-expanded','true');positionArenaOperatorPopover();
            if(arenaWorkspace.mode==='stream')document.getElementById('arenaStreamLeftTitle').textContent=trigger?.textContent||localizeText('Operador',currentLanguage);
            popover.querySelector(`[data-operator-panel="${name}"] button:not(:disabled),[data-operator-panel="${name}"] select:not(:disabled)`)?.focus({preventScroll:true});
        }

        // MODULE BLOCK: operator workspace, docking and independent layout persistence.
        const ARENA_WORKSPACE_KEYS = Object.freeze({preparation:'arenaLiveWorkspaceV03:preparation',stream:'arenaLiveWorkspaceV03:stream'});
        const arenaWorkspace = {mode:'preparation',ready:false,restoring:false,mobile:false,layouts:{},panels:[],activeStream:null,saveTimer:0,fitFrame:0};
        function arenaIsMobileWorkspace() {return window.matchMedia('(max-width:767px)').matches;}
        function arenaDefaultWorkspace(mode) {
            return {version:3,leftWidth:mode==='stream'?260:260,rightWidth:300,chatTab:'tiktok',panels:Object.fromEntries(['Chat','Scenarios','Social','Players','Powers','Simulation','Bridge'].map((name,index)=>['arenaPanel'+name,{dock:name==='Chat'?'left':'right',order:index,open:name==='Social'||name==='Chat',x:40,y:40,width:300,height:0,bodyHeight:0}])),settings:{}};
        }
        function readArenaWorkspace(mode,provided=undefined) {
            const defaults=arenaDefaultWorkspace(mode);
            try {
                const saved=provided===undefined?JSON.parse(localStorage.getItem(ARENA_WORKSPACE_KEYS[mode])||'null'):provided;
                if(!saved || saved.version!==3)return defaults;
                for(const key of ['leftWidth','rightWidth'])if(Number.isFinite(saved[key]))defaults[key]=Math.max(200,Math.min(500,saved[key]));
                if(['tiktok','local'].includes(saved.chatTab))defaults.chatTab=saved.chatTab;
                for(const [id,entry] of Object.entries(defaults.panels)){
                    const legacy=id==='arenaPanelPowers'?saved.panels?.arenaPanelTarget:null;
                    const current=saved.panels?.[id];
                    const value=legacy&&typeof legacy==='object'?{...legacy,...current,open:legacy.open===true||current?.open===true}:current;if(!value || typeof value!=='object')continue;
                    if(['left','right','bottom','float'].includes(value.dock))entry.dock=value.dock;
                    if(typeof value.open==='boolean')entry.open=value.open;
                    for(const key of ['order','x','y','width','height','bodyHeight'])if(Number.isFinite(value[key]))entry[key]=Math.max(0,Math.min(4000,value[key]));
                }
                if(saved.settings&&typeof saved.settings==='object')for(const [key,value]of Object.entries(saved.settings))if(/^\d{1,2}$/.test(key)&&Number(key)<16&&typeof value==='boolean')defaults.settings[key]=value;
            }catch(_){}
            return defaults;
        }
        function saveArenaWorkspace() {
            if(!arenaWorkspace.ready || arenaWorkspace.restoring || arenaWorkspace.mobile)return;
            const layout=arenaWorkspace.layouts[arenaWorkspace.mode];
            for(const panel of arenaWorkspace.panels){
                const entry=layout.panels[panel.id];if(!entry)continue;
                entry.open=panel.open;
                if(arenaWorkspace.mode==='preparation'){
                    entry.dock=panel.dataset.dock||entry.dock;
                    entry.order=[...panel.parentElement.children].filter(node=>node.classList.contains('arena-work-panel')).indexOf(panel);
                    if(entry.dock==='float'){
                        for(const [key,prop] of [['x','left'],['y','top'],['width','width'],['height','height']])if(key!=='height'||panel.open)entry[key]=parseFloat(panel.style[prop])||entry[key];
                    }
                }
                const body=panel.querySelector('.arena-panel-body');
                if(body?.style.height)entry.bodyHeight=parseFloat(body.style.height)||0;
            }
            try{localStorage.setItem(ARENA_WORKSPACE_KEYS[arenaWorkspace.mode],JSON.stringify(layout));}catch(_){}
        }
        function scheduleArenaWorkspaceSave(){clearTimeout(arenaWorkspace.saveTimer);arenaWorkspace.saveTimer=setTimeout(saveArenaWorkspace,150);}
        function refitArenaWorkspace(){cancelAnimationFrame(arenaWorkspace.fitFrame);arenaWorkspace.fitFrame=requestAnimationFrame(()=>{fitDualMonitorsSideBySide();updateArenaObsGeometrySummary();});}
        function applyArenaWorkspaceLayout(mode=arenaWorkspace.mode) {
            arenaWorkspace.restoring=true;
            arenaWorkspace.mode=mode;
            arenaWorkspace.mobile=arenaIsMobileWorkspace();
            const layout=arenaWorkspace.layouts[mode];
            for(const [id,key] of [['arenaLeftResizer','leftWidth'],['arenaRightResizer','rightWidth'],['arenaStreamResizer','leftWidth']])document.getElementById(id)?.setAttribute('aria-valuenow',String(layout[key]));
            document.documentElement.style.setProperty('--arena-left-width',`${layout.leftWidth}px`);
            document.documentElement.style.setProperty('--arena-right-width',`${layout.rightWidth}px`);
            document.getElementById('broadcastStageSection').style.setProperty('--arena-stream-width',`${layout.leftWidth}px`);
            const ordered=[...arenaWorkspace.panels].sort((a,b)=>(layout.panels[a.id].order-layout.panels[b.id].order));
            for(const panel of ordered){
                const entry=layout.panels[panel.id];
                const dock=entry.dock;
                const target=mode==='stream'?document.getElementById('arenaStreamPanelHost'):(arenaWorkspace.mobile?document.getElementById('arenaMobilePanelHost'):document.getElementById('arenaDock'+dock[0].toUpperCase()+dock.slice(1)));
                target?.appendChild(panel);
                panel.dataset.dock=dock;
                panel.open=entry.open;
                panel.hidden=false;
                panel.style.cssText='';
                if(dock==='float' && mode==='preparation' && !arenaWorkspace.mobile){
                    const bounds=document.getElementById('arenaWorkspace').getBoundingClientRect();
                    const width=Math.min(Math.max(220,entry.width),Math.max(220,bounds.width-16));
                    const height=entry.open?Math.max(100,Math.min(entry.height||300,bounds.height-16)):35;
                    Object.assign(panel.style,{left:`${Math.max(0,Math.min(entry.x,bounds.width-width-8))}px`,top:`${Math.max(0,Math.min(entry.y,bounds.height-height-8))}px`,width:`${width}px`,height:`${height}px`});
                }
                const body=panel.querySelector('.arena-panel-body');
                if(body)body.style.height=entry.bodyHeight?`${Math.max(52,Math.min(entry.bodyHeight,innerHeight*.68))}px`:'';
                const select=panel.querySelector('.arena-panel-dock');if(select)select.value=dock;
            }
            selectArenaChatTab(layout.chatTab,false);
            document.querySelectorAll('.arena-settings-section').forEach((section,index)=>section.open=typeof layout.settings[index]==='boolean'?layout.settings[index]:index===0);
            if(mode==='stream')filterArenaStreamPanels();
            else if(arenaCabin.installed)applyArenaCabin();
            requestAnimationFrame(()=>{arenaWorkspace.restoring=false;refitArenaWorkspace();});
        }
        function resetArenaWorkspaceLayout() {
            arenaWorkspace.layouts[arenaWorkspace.mode]=arenaDefaultWorkspace(arenaWorkspace.mode);
            applyArenaWorkspaceLayout();
            try{localStorage.removeItem(ARENA_WORKSPACE_KEYS[arenaWorkspace.mode]);}catch(_){}
        }
        function selectArenaChatTab(name,remember=true) {
            if(!['tiktok','local'].includes(name))return;
            if(arenaWorkspace.layouts[arenaWorkspace.mode])arenaWorkspace.layouts[arenaWorkspace.mode].chatTab=name;
            for(const button of document.querySelectorAll('[data-chat-tab]')){
                const active=button.dataset.chatTab===name;
                button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
            }
            for(const panel of document.querySelectorAll('[data-chat-tabpanel]'))panel.hidden=panel.dataset.chatTabpanel!==name;
            const feed=document.getElementById(name==='local'?'chatFeed':'arenaTikTokChatFeed');
            if(feed)feed.scrollTop=feed.scrollHeight;
            if(remember)scheduleArenaWorkspaceSave();
        }
        function filterArenaStreamPanels() {
            const active=arenaWorkspace.activeStream;
            document.getElementById('arenaStreamPanelHost').hidden=!active;
            // v0.73: Pruebas in Modo OBS looks like the normal mode: the same tab row on top
            // and one test panel at a time, open.
            const host=document.getElementById('arenaStreamPanelHost'),center=document.getElementById('arenaTestCenter');
            if(active==='tools'&&center&&!arenaWorkspace.mobile){if(center.parentElement!==host){moveArenaDualNode('arenaTestCenter','arenaStreamPanelHost');}host.prepend(center);}
            if(center&&center.parentElement===host)center.hidden=active!=='tools';
            const test=arenaWorkspace.panels.some(panel=>panel.id===arenaWorkspace.streamTest)?arenaWorkspace.streamTest:'arenaPanelSocial';
            for(const panel of arenaWorkspace.panels){
                panel.hidden=active==='chat'?panel.id!=='arenaPanelChat':active==='tools'?panel.id!==test:true;
                if(active==='tools'&&panel.id===test)panel.open=true;
            }
            center?.querySelectorAll('[data-workspace-reveal]').forEach(button=>button.setAttribute('aria-pressed',String(active==='tools'&&button.dataset.workspaceReveal===test)));
            document.getElementById('arenaStreamLeftTitle').textContent=active==='chat'?'💬 Chats':active==='tools'?`🧪 ${arenaWorkspaceText('tests')}`:'Operador';
        }
        function showArenaWorkspacePanels(name,trigger) {
            closeArenaOperatorPopover(false);
            if(isSettingsOpen)toggleSettingsModal(false);
            arenaOperatorReturnFocus=trigger;
            if(arenaWorkspace.mode==='stream'){
                arenaWorkspace.activeStream=name;filterArenaStreamPanels();
                trigger?.setAttribute('aria-expanded','true');
            }else if(arenaWorkspace.mobile){
                arenaOperatorOpenMenu='tools';
                const popover=document.getElementById('arenaOperatorPopover');
                popover.querySelectorAll('[data-operator-panel]').forEach(panel=>panel.hidden=panel.dataset.operatorPanel!=='tools');
                for(const panel of arenaWorkspace.panels)panel.hidden=name==='chat'?panel.id!=='arenaPanelChat':panel.id==='arenaPanelChat';
                popover.hidden=false;positionArenaOperatorPopover();
            }else if(name==='chat'){
                const panel=document.getElementById('arenaPanelChat');panel.open=true;
                panel.scrollIntoView({block:'nearest'});panel.querySelector('[aria-selected="true"]')?.focus({preventScroll:true});
            }
        }
        function revealArenaWorkspacePanel(id) {
            const panel=document.getElementById(id);if(!panel)return;
            if(arenaWorkspace.mode==='preparation'&&!arenaWorkspace.mobile&&arenaCabinReveal(id)){panel.querySelector('summary')?.focus({preventScroll:true});refreshArenaTargetPanel();return;}
            // Navigating the test center keeps one relevant test panel open;
            // chat is independent and retains its own scroll/state.
            if(id!=='arenaPanelChat') for(const other of arenaWorkspace.panels)
                if(other!==panel&&other.id!=='arenaPanelChat')other.open=false;
            if(arenaWorkspace.mode==='stream'&&id!=='arenaPanelChat')arenaWorkspace.streamTest=id;
            if(arenaWorkspace.mode==='stream'||arenaWorkspace.mobile)showArenaWorkspacePanels(id==='arenaPanelChat'?'chat':'tools',document.getElementById(id==='arenaPanelChat'?'arenaDualChatToggleBtn':'arenaDualTestsToggle'));
            else closeArenaOperatorPopover(false);
            panel.open=true;panel.scrollIntoView({block:'nearest'});
            refreshArenaTargetPanel();
            panel.querySelector('summary')?.focus({preventScroll:true});scheduleArenaWorkspaceSave();refitArenaWorkspace();
        }
        function dockArenaWorkspacePanel(panel,dock,before=null,point=null) {
            if(arenaWorkspace.mode!=='preparation'||arenaWorkspace.mobile)return;
            saveArenaWorkspace();
            const entry=arenaWorkspace.layouts.preparation.panels[panel.id];
            entry.dock=dock;panel.dataset.dock=dock;
            const target=document.getElementById('arenaDock'+dock[0].toUpperCase()+dock.slice(1));
            if(before&&before!==panel&&before.parentElement===target)target.insertBefore(panel,before);else target.appendChild(panel);
            panel.style.cssText='';
            if(dock==='float'){
                const bounds=document.getElementById('arenaWorkspace').getBoundingClientRect();
                entry.x=Math.max(0,Math.min(point?.x??entry.x,bounds.width-240));entry.y=Math.max(0,Math.min(point?.y??entry.y,bounds.height-80));
                Object.assign(panel.style,{left:`${entry.x}px`,top:`${entry.y}px`,width:`${Math.max(240,entry.width)}px`,height:panel.open?`${entry.height||300}px`:'35px'});
            }
            panel.querySelector('.arena-panel-dock').value=dock;
            saveArenaWorkspace();refitArenaWorkspace();
        }
        function installArenaPanelDrag(panel) {
            const handle=panel.querySelector('.arena-panel-drag');
            handle.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();});
            handle.addEventListener('pointerdown',event=>{
                if(event.button!==0||arenaWorkspace.mode!=='preparation'||arenaWorkspace.mobile)return;
                event.preventDefault();event.stopPropagation();
                const origin={x:event.clientX,y:event.clientY};
                let ghost=null,drop=null,before=null;
                handle.setPointerCapture(event.pointerId);
                const move=e=>{
                    if(!ghost && Math.hypot(e.clientX-origin.x,e.clientY-origin.y)<6)return;
                    if(!ghost){document.body.classList.add('arena-panel-dragging');ghost=document.createElement('div');ghost.id='arenaPanelDragGhost';ghost.textContent=panel.querySelector('.arena-panel-title').textContent;document.body.appendChild(ghost);}
                    ghost.style.left=`${e.clientX+12}px`;ghost.style.top=`${e.clientY+12}px`;
                    document.querySelectorAll('.is-drop-target').forEach(node=>node.classList.remove('is-drop-target'));
                    const hit=document.elementFromPoint(e.clientX,e.clientY);
                    drop=hit?.closest('[data-dock-zone]');
                    before=hit?.closest('.arena-work-panel');
                    drop?.classList.add('is-drop-target');
                };
                const end=e=>{
                    handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',end);handle.removeEventListener('pointercancel',cancel);
                    if(ghost){
                        const bounds=document.getElementById('arenaWorkspace').getBoundingClientRect();
                        dockArenaWorkspacePanel(panel,drop?.dataset.dockZone||'float',before,{x:e.clientX-bounds.left-30,y:e.clientY-bounds.top-12});
                        ghost.remove();document.body.classList.remove('arena-panel-dragging');
                    }
                    document.querySelectorAll('.is-drop-target').forEach(node=>node.classList.remove('is-drop-target'));
                };
                const cancel=()=>{handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',end);handle.removeEventListener('pointercancel',cancel);ghost?.remove();document.body.classList.remove('arena-panel-dragging');document.querySelectorAll('.is-drop-target').forEach(node=>node.classList.remove('is-drop-target'));};
                handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',cancel);
            });
        }
        function installArenaDockResizer(id,key) {
            const handle=document.getElementById(id);
            const set=value=>{
                const max=Math.max(200,Math.min(500,innerWidth-(arenaWorkspace.mode==='stream'?700:650)));
                const width=Math.max(200,Math.min(max,value));
                arenaWorkspace.layouts[arenaWorkspace.mode][key]=width;
                document.documentElement.style.setProperty(key==='rightWidth'?'--arena-right-width':'--arena-left-width',`${width}px`);
                document.getElementById('broadcastStageSection').style.setProperty('--arena-stream-width',`${arenaWorkspace.layouts[arenaWorkspace.mode].leftWidth}px`);
                handle.setAttribute('aria-valuenow',String(Math.round(width)));refitArenaWorkspace();scheduleArenaWorkspaceSave();
            };
            handle.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight'].includes(event.key))return;event.preventDefault();event.stopPropagation();set(arenaWorkspace.layouts[arenaWorkspace.mode][key]+(event.key==='ArrowRight'?12:-12)*(key==='rightWidth'?-1:1));});
            handle.addEventListener('pointerdown',event=>{
                event.preventDefault();const x=event.clientX,width=arenaWorkspace.layouts[arenaWorkspace.mode][key];handle.setPointerCapture(event.pointerId);
                const move=e=>set(width+(e.clientX-x)*(key==='rightWidth'?-1:1));
                const end=()=>{handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',end);handle.removeEventListener('pointercancel',end);saveArenaWorkspace();};
                handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end);
            });
        }
        const ARENA_WORKSPACE_WORDS={
            es:['Pruebas','Chat de prueba','Arenas','Cargar','Jugador objetivo','Público','Jugadores','Poderes','Chat simulado','Mover panel','Acoplar panel','Izquierda','Derecha','Abajo','Flotante','Ordenar paneles','Menú','Saltar','Golpe','Poder','Aleatorio','Sin participantes',"Paneles","Se guarda solo.","Chats","Cada acción elige un jugador activo al azar."],
            en:['Tests','Test chat','Arenas','Load!','Target player','Audience','Players','Powers','Simulated chat','Move panel','Dock panel','Left','Right','Bottom','Floating','Reset panels','Menu','Jump','Hit','Power','Random','No participants',"Panels","Saved automatically.","Chats","Each action chooses a random active player."],
            fr:['Tests','Chat de test','Arènes','Charger !','Joueur ciblé','Public','Joueurs','Pouvoirs','Chat simulé','Déplacer le panneau','Ancrer le panneau','Gauche','Droite','Bas','Flottant','Réinitialiser panneaux','Menu','Sauter','Frappe','Pouvoir','Aléatoire','Aucun participant',"Panneaux","Enregistré automatiquement.","Chats","Chaque action choisit un joueur actif au hasard."],
            de:['Tests','Testchat','Arenen','Laden!','Zielspieler','Publikum','Spieler','Kräfte','Simulierter Chat','Panel bewegen','Panel andocken','Links','Rechts','Unten','Frei','Panels zurücksetzen','Menü','Sprung','Schlag','Kraft','Zufällig','Keine Teilnehmer',"Panels","Wird automatisch gespeichert.","Chats","Jede Aktion wählt einen zufälligen aktiven Spieler."],
            zh:['测试','测试聊天','场地','载入！','目标玩家','观众','玩家','技能','模拟聊天','移动面板','停靠面板','左侧','右侧','底部','浮动','重置面板','菜单','跳跃','攻击','技能','随机','暂无玩家',"面板","自动保存。","聊天","每次操作随机选择一名活跃玩家。"],
            ja:['テスト','テストチャット','ステージ','ロード！','対象プレイヤー','視聴者','プレイヤー','必殺技','模擬チャット','パネル移動','パネル配置','左','右','下','フロート','パネルを戻す','メニュー','ジャンプ','攻撃','能力','ランダム','参加者なし',"パネル","自動で保存。","チャット","操作ごとに参加中のプレイヤーをランダムに選びます。"],
            pt:['Testes','Chat de teste','Arenas','Carregar!','Jogador alvo','Público','Jogadores','Poderes','Chat simulado','Mover painel','Acoplar painel','Esquerda','Direita','Abaixo','Flutuante','Reorganizar painéis','Menu','Pular','Golpe','Poder','Aleatório','Sem participantes',"Painéis","Salvo automaticamente.","Chats","Cada ação escolhe um jogador ativo aleatório."],
            it:['Test','Chat di prova','Arene','Carica!','Giocatore bersaglio','Pubblico','Giocatori','Poteri','Chat simulato','Sposta pannello','Ancora pannello','Sinistra','Destra','Sotto','Libero','Riordina pannelli','Menu','Salto','Colpo','Potere','Casuale','Nessun partecipante',"Pannelli","Salvato in automatico.","Chat","Ogni azione sceglie un giocatore attivo casuale."]
        };
        const ARENA_WORKSPACE_WORD_KEYS=['tests','localChat','scenario','load','target','social','players','powers','simulation','move','dock','left','right','bottom','float','reset','menu','jump','hit','power','random','empty','panels','layoutHint','chats','randomHint'];
        function arenaWorkspaceText(key){return (ARENA_WORKSPACE_WORDS[currentLanguage]||ARENA_WORKSPACE_WORDS.es)[ARENA_WORKSPACE_WORD_KEYS.indexOf(key)]||key;}
        function refreshArenaWorkspaceLabels(){
            const cabinIcons={chat:'chat',chats:'chat',scenario:'arena',scenarios:'arena',social:'heart',players:'players',powers:'power',simulation:'bot',bridge:'live'};
            document.querySelectorAll('[data-workspace-copy]').forEach(node=>{
                const text=arenaWorkspaceText(node.dataset.workspaceCopy);
                if(typeof arenaCabin!=='undefined'&&arenaCabin.active&&node.classList.contains('arena-panel-title')){setArenaCabinButton(node,cabinIcons[node.dataset.workspaceCopy]||'tests',text);return;}
                delete node.dataset.cabinHtml;
                node.textContent=(node.dataset.emoji?node.dataset.emoji+' ':'')+text;
            });
            document.querySelectorAll('.arena-panel-drag').forEach(node=>{node.title=arenaWorkspaceText('move');node.setAttribute('aria-label',node.title);});
            document.querySelectorAll('.arena-panel-dock').forEach(node=>{node.title=arenaWorkspaceText('dock');node.setAttribute('aria-label',node.title);for(const option of node.options)option.textContent=arenaWorkspaceText(option.value);});
            const target=document.getElementById('arenaDualTestsToggle');if(target)target.textContent=`🧪 ${arenaWorkspaceText('tests')}`;
            refreshArenaTargetPanel();refreshArenaCombatRuleControls();
            if(document.getElementById('targetFighterSelect')?.value==='random')updateQuickSkillTargetStatus();
        }
        function refreshArenaTargetPanel(){
            const value=document.getElementById('targetFighterSelect')?.value||'random',target=peekArenaTestTarget();
            const prefix=value==='random'&&target?arenaTrainingText(9)+': ':'';
            writeArenaHudText(document.getElementById('arenaPowerTargetName'),target?prefix+getFighterDisplayName(target):(value==='random'?'':arenaWorkspaceText('empty')));
            writeArenaHudText(document.getElementById('arenaPowerTargetClass'),target?getFighterClassTitle(target):'');
            writeArenaHudText(document.getElementById('arenaPowerTargetState'),target?`${target.eliminated?'K.O.':'●'} · ${Math.max(0,Math.ceil(target.hp))}/${Math.ceil(target.maxHp)} HP · ${Math.floor(target.energy)} ⚡`:'');
            refreshArenaTrainingControls();
        }

        // v0.39: Reorganize existing Settings sections, never cloning inputs or
        // changing their inline handlers, IDs, saved values or rule semantics.
        const ARENA_SETTINGS_NAV_KEY = 'arenaLiveSettingsNavV1';
        const ARENA_SETTINGS_GROUPS = Object.freeze(['match','controls','broadcast','audio','audience','system','combat','classes','system']);
        const ARENA_SETTINGS_LABELS = Object.freeze({
            es:["🎮 Partida","⚔️ Combate","⚖️ Clases","📡 Público","🖥 Pantalla y OBS","🔊 Sonido e idioma","🎮 Controles","⚙ Sistema","Buscar: vida, nombres, daño, poderes, OBS…","Sin pausar la pelea."],
            en:["🎮 Match","⚔️ Combat","⚖️ Classes","📡 Audience","🖥 Screen & OBS","🔊 Sound & language","🎮 Controls","⚙ System","Find: health, names, damage, powers, OBS…","No pause needed."],
            fr:["🎮 Partie","⚔️ Combat","⚖️ Classes","📡 Public","🖥 Écran et OBS","🔊 Son et langue","🎮 Commandes","⚙ Système","Chercher : noms, dégâts, OBS…","Sans mettre en pause."],
            de:["🎮 Spiel","⚔️ Kampf","⚖️ Klassen","📡 Publikum","🖥 Bild & OBS","🔊 Ton & Sprache","🎮 Steuerung","⚙ System","Suche: Namen, Schaden, OBS…","Ohne Pause."],
            zh:["🎮 对局","⚔️ 战斗","⚖️ 职业","📡 观众","🖥 画面与 OBS","🔊 声音与语言","🎮 操作","⚙ 系统","搜索：姓名、伤害、OBS…","无需暂停。"],
            ja:["🎮 対戦","⚔️ 戦闘","⚖️ クラス","📡 視聴者","🖥 画面と OBS","🔊 音と言語","🎮 操作","⚙ システム","検索：名前、ダメージ、OBS…","一時停止不要。"],
            pt:["🎮 Partida","⚔️ Combate","⚖️ Classes","📡 Público","🖥 Tela e OBS","🔊 Som e idioma","🎮 Controles","⚙ Sistema","Buscar: nomes, dano, OBS…","Sem pausar a luta."],
            it:["🎮 Partita","⚔️ Combattimento","⚖️ Classi","📡 Pubblico","🖥 Schermo e OBS","🔊 Audio e lingua","🎮 Controlli","⚙ Sistema","Cerca: nomi, danni, OBS…","Senza pausa."]
        });
        const ARENA_HUD_SETTINGS_COPY=Object.freeze({
            es:['👁 Info en pantalla','Solo cambia lo que se ve.','Mostrar nombres y clases de jugadores','Mostrar números de daño y curación','Mostrar texto de los poderes','Mostrar íconos de los eventos','Mostrar íconos de estado sobre la cabeza'],
            en:['👁 On-screen info','Only changes what is shown.','Show player names and classes','Show damage and healing numbers','Show power names','Show event icons','Show status icons above heads'],
            fr:['👁 Infos à l\'écran','Change seulement l\'affichage.','Afficher les noms et classes','Afficher les chiffres de dégâts et de soins','Afficher le texte des pouvoirs','Afficher les icônes des événements','Afficher les icônes d\'état au-dessus des têtes'],
            de:['👁 Bildschirm-Infos','Ändert nur die Anzeige.','Namen und Klassen anzeigen','Schadens- und Heilungszahlen anzeigen','Fähigkeitstext anzeigen','Ereignis-Symbole anzeigen','Status-Symbole über den Köpfen anzeigen'],
            zh:['👁 画面信息','只改变显示内容。','显示玩家名称和职业','显示伤害和治疗数值','显示技能文字','显示事件图标','在头顶显示状态图标'],
            ja:['👁 画面の情報','表示だけ変わります。','プレイヤー名とクラスを表示','ダメージと回復数値を表示','必殺技名を表示','イベントのアイコンを表示','頭上に状態アイコンを表示'],
            pt:['👁 Info na tela','Só muda o que aparece.','Mostrar nomes e classes','Mostrar números de dano e cura','Mostrar nomes dos poderes','Mostrar ícones dos eventos','Mostrar ícones de estado sobre a cabeça'],
            it:['👁 Info a schermo','Cambia solo ciò che si vede.','Mostra nomi e classi','Mostra numeri di danni e cure','Mostra testo dei poteri','Mostra le icone degli eventi','Mostra le icone di stato sopra la testa']
        });
        function refreshArenaHudSettingsLabels(){
            const labels=ARENA_HUD_SETTINGS_COPY[currentLanguage]||ARENA_HUD_SETTINGS_COPY.es;
            const ids=['arenaHudInfoTitle','arenaHudInfoHelp','arenaHudNamesLabel'];
            ids.forEach((id,i)=>{const el=document.getElementById(id);if(el)el.textContent=labels[i];});
            for(const [id,index] of [['showCombatNumbersToggle',3],['showPowerTextToggle',4],['showEventIconsToggle',5],['showStatusIconsToggle',6]]){
                const label=document.getElementById(id)?.closest('label');
                const last=label?.lastChild;
                if(last?.nodeType===Node.TEXT_NODE)last.textContent=' '+labels[index];
            }
        }
        let arenaSettingsActiveTab = 'match';
        function refreshArenaSettingsNavigation() {
            const labels=ARENA_SETTINGS_LABELS[currentLanguage]||ARENA_SETTINGS_LABELS.es;
            const cabinIcons=['match','fight','players','heart','obs','sound','gamepad','settings'];
            document.querySelectorAll('[data-settings-tab]').forEach((button,index)=>{
                if(typeof arenaCabin!=='undefined'&&arenaCabin.active){setArenaCabinButton(button,cabinIcons[index]||'settings',labels[index]);return;}
                if(button.dataset.cabinHtml){delete button.dataset.cabinHtml;}
                if(button.textContent!==labels[index])button.textContent=labels[index];
            });
            const search=document.getElementById('arenaSettingsSearch');
            if(search)search.placeholder='🔎 '+labels[8];
            const note=document.getElementById('arenaSettingsNote');
            if(note&&note.textContent!==labels[9])note.textContent=labels[9];
            refreshArenaHudSettingsLabels();
        }
        function selectArenaSettingsTab(key, remember=true) {
            if(!ARENA_SETTINGS_GROUPS.includes(key))return;
            arenaSettingsActiveTab=key;
            const search=document.getElementById('arenaSettingsSearch');
            const searching=!!search?.value.trim();
            const query=search?.value.trim().toLocaleLowerCase()||'';
            document.querySelectorAll('#settingsGeneralPanel>.arena-settings-section').forEach(section=>{
                // When searching, show only whole sections that contain matching
                // controls; never destroy hidden control state or event handlers.
                const visible=searching ? section.textContent.toLocaleLowerCase().includes(query)
                    || [...section.querySelectorAll('input,select,button')].some(el=>
                        (el.title+' '+el.placeholder+' '+el.id).toLocaleLowerCase().includes(query))
                    : (arenaCabin.active || section.dataset.settingsCategory===key);
                section.hidden=(visible === false);
                if(searching&&visible)section.open=true;
                if(arenaCabin.active&&!searching)section.open=true; // Cabina: one page, everything open.
            });
            document.querySelectorAll('[data-settings-tab]').forEach(button=>{
                const active=button.dataset.settingsTab===key;
                button.setAttribute('aria-selected',String(active));
                button.tabIndex=active?0:-1;
            });
            if(remember)try{localStorage.setItem(ARENA_SETTINGS_NAV_KEY,key);}catch(_){}
            const scroll=document.getElementById('settingsPanelsScroll');
            if(arenaCabin.active&&!searching){
                // The tabs become an index: jump to the section instead of filtering.
                const target=[...document.querySelectorAll(`#settingsGeneralPanel>.arena-settings-section[data-settings-category="${key}"]`)].sort((a,b)=>a.offsetTop-b.offsetTop)[0];
                if(scroll&&target&&remember){arenaSettingsSpyLock=Date.now();scroll.scrollTo({top:target.offsetTop-8,behavior:'auto'});}
                else if(scroll&&!remember)scroll.scrollTop=0;
                return;
            }
            if(scroll)scroll.scrollTop=0;
        }
        let arenaSettingsSpyLock=0;
        // Scrolling the one-page settings highlights the section in view.
        function syncArenaSettingsIndex(){
            if(!arenaCabin.active||Date.now()-arenaSettingsSpyLock<300)return;
            const scroll=document.getElementById('settingsPanelsScroll');if(!scroll)return;
            let current='match',best=-Infinity;
            for(const section of document.querySelectorAll('#settingsGeneralPanel>.arena-settings-section:not([hidden])'))
                if(section.offsetTop-scroll.scrollTop<=40&&section.offsetTop>best){best=section.offsetTop;current=section.dataset.settingsCategory;}
            if(current===arenaSettingsActiveTab)return;
            arenaSettingsActiveTab=current;
            document.querySelectorAll('[data-settings-tab]').forEach(button=>button.setAttribute('aria-selected',String(button.dataset.settingsTab===current)));
        }
        function installArenaSettingsNavigator() {
            const sections=[...document.querySelectorAll('#settingsGeneralPanel>.arena-settings-section')];
            sections.forEach((section,index)=>{
                section.dataset.settingsCategory=ARENA_SETTINGS_GROUPS[index]||'system';
            });

            // One DOM control per option: reparent existing nodes, keep event handlers,
            // values and persisted keys shared by Stream and offline Mobile.
            const body=(key)=>sections.find(section=>section.dataset.settingsCategory===key)
                ?.querySelector('.arena-settings-content');
            const matchBody=body('match');
            const combatBody=body('combat');
            const displayBody=body('broadcast');
            const audioBody=body('audio');
            const audienceBody=body('audience');
            const controlBody=body('controls');
            const move=(id,destination,wrapper='label')=>{
                const el=document.getElementById(id),item=el?.closest(wrapper);
                if(item&&destination)destination.appendChild(item);
                return item||null;
            };
            move('arenaPaceSettingsGroup',matchBody,'#arenaPaceSettingsGroup');
            move('arenaMaxPlayers',matchBody);
            move('arenaPlayerCapacityHelp',matchBody,'#arenaPlayerCapacityHelp');
            move('arenaPlayerCapacityStatus',matchBody,'#arenaPlayerCapacityStatus');
            move('arenaClassRule',matchBody);
            for(const key of ['specialSource','specialPolicy'])move('arenaRuntime_'+key,combatBody);
            move('arenaSpecialPolicyHelp',combatBody,'#arenaSpecialPolicyHelp');
            move('arenaRuntime_pausePolicy',audienceBody);
            move('arenaRuntime_masterVolume',audioBody);
            move('arenaRuntime_musicVolume',audioBody);
            // Preserve the original Protagonist control card, now under Controls.
            if(controlBody)controlBody.setAttribute('aria-label','Control del protagonista');

            // Everything rendered over fighters belongs to Display & HUD, not Audience.
            if(displayBody){
                const hud=document.createElement('section');
                hud.id='arenaHudInformationSettings';
                hud.className='rounded-xl border border-cyan-800/50 bg-slate-950/70 p-3 flex flex-col gap-3';
                hud.setAttribute('aria-label','Información de combate');
                hud.innerHTML='<h4 id="arenaHudInfoTitle" class="font-semibold text-cyan-200 text-xs">👁 Información de combate</h4>'
                    +'<p id="arenaHudInfoHelp" class="text-[11px] text-slate-400">Solo cambia lo que se muestra en la pantalla; no modifica el daño, los golpes ni las reglas.</p>'
                    +'<div id="arenaHudDisplayToggles" class="flex flex-col gap-2 text-xs text-slate-200"></div>';
                displayBody.appendChild(hud);
                const toggles=hud.querySelector('#arenaHudDisplayToggles');
                const oldContainer=document.getElementById('showCombatNumbersToggle')?.parentElement?.parentElement;
                // Six short, independent controls grouped by label / HP / energy.
                // Existing damage and power-text toggles remain below the same group.
                const options=[
                    ['showFighterNamesToggle','names','Nombres y clases'],
                    ['showSimulatedFighterNamesToggle','simulatedNames','Incluir nombres de bots'],
                    ['showFighterHpBarsToggle','hpBars','Barras de vida sobre jugadores'],
                    ['showSimulatedFighterHpBarsToggle','simulatedHpBars','Incluir vida de bots'],
                    ['showFighterEnergyBarsToggle','energyBars','Barras de energía sobre jugadores'],
                    ['showSimulatedFighterEnergyBarsToggle','simulatedEnergyBars','Incluir energía de bots']
                ];
                const settingRows=document.createElement('div');
                settingRows.id='arenaFighterDisplayOptions';
                settingRows.className='grid grid-cols-1 sm:grid-cols-2 gap-2';
                for(const [id,key,title] of options){
                    const label=document.createElement('label');
                    label.className='arena-hud-display-item flex items-center gap-2';
                    const check=document.createElement('input');
                    check.id=id;check.type='checkbox';check.className='accent-cyan-400 shrink-0';
                    check.addEventListener('change',()=>setCombatDisplayOption(key,check.checked));
                    const span=document.createElement('span');span.textContent=title;
                    label.append(check,span);
                    settingRows.appendChild(label);
                }
                toggles.appendChild(settingRows);
                const help=document.createElement('p');
                help.id='arenaHudDisplayHelp';help.className='text-[11px] text-slate-400 leading-relaxed';
                help.textContent='Los controles de bots solo afectan los indicadores sobre los personajes. Las barras del duelo 1v1 siempre aparecen para ambos.';
                toggles.appendChild(help);
                move('showCombatNumbersToggle',toggles);
                move('showPowerTextToggle',toggles);
                move('showEventIconsToggle',toggles);
                move('showStatusIconsToggle',toggles);
                if(oldContainer&&!oldContainer.querySelector('input,select,button'))oldContainer.remove();
                move('hudOpacityRange',hud);
                move('arenaCameraSettings',hud,'#arenaCameraSettings');
                // loadCombatDisplayOptions executes before the settings navigator:
                // synchronize newly-created controls with the existing source of truth.
                setCombatDisplayOption('names',showFighterNames,false);
            }

            let stored='match';try{stored=localStorage.getItem(ARENA_SETTINGS_NAV_KEY)||'match';}catch(_){}
            const tabs=document.querySelectorAll('[data-settings-tab]');
            tabs.forEach((button,index)=>{
                button.addEventListener('click',()=>{
                    document.getElementById('arenaSettingsSearch').value='';
                    selectArenaSettingsTab(button.dataset.settingsTab);
                });
                button.addEventListener('keydown',event=>{
                    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
                    event.preventDefault();
                    const target=event.key==='Home'?0:event.key==='End'?tabs.length-1:
                        (index+(event.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length;
                    tabs[target].click();tabs[target].focus({preventScroll:true});
                });
            });
            document.getElementById('arenaSettingsSearch')?.addEventListener('input',
                ()=>selectArenaSettingsTab(arenaSettingsActiveTab,false));
            document.getElementById('settingsPanelsScroll')?.addEventListener('scroll',syncArenaSettingsIndex,{passive:true});
            selectArenaSettingsTab(ARENA_SETTINGS_GROUPS.includes(stored)?stored:'match',false);
            refreshArenaSettingsNavigation();
        }
        function installArenaWorkspace(){
            installArenaRuntimeSettings();
            installArenaTrainingControls();
            arenaWorkspace.layouts.preparation=readArenaWorkspace('preparation');arenaWorkspace.layouts.stream=readArenaWorkspace('stream');
            arenaWorkspace.panels=[...document.querySelectorAll('.arena-work-panel')];
            arenaWorkspace.panels.forEach(panel=>{
                installArenaPanelDrag(panel);
                panel.querySelector('.arena-panel-dock').addEventListener('click',e=>e.stopPropagation());
                panel.querySelector('.arena-panel-dock').addEventListener('change',e=>{e.stopPropagation();dockArenaWorkspacePanel(panel,e.target.value);});
                panel.addEventListener('toggle',()=>{if(panel.dataset.dock==='float' && arenaWorkspace.mode==='preparation'&&!arenaWorkspace.mobile)panel.style.height=panel.open?`${arenaWorkspace.layouts.preparation.panels[panel.id].height||300}px`:'35px';scheduleArenaWorkspaceSave();refitArenaWorkspace();});
                new ResizeObserver(scheduleArenaWorkspaceSave).observe(panel);
            });
            document.querySelectorAll('[data-chat-tab]').forEach(button=>{
                button.addEventListener('click',()=>selectArenaChatTab(button.dataset.chatTab));
                button.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();event.stopPropagation();const name=event.key==='Home'?'tiktok':event.key==='End'?'local':button.dataset.chatTab==='local'?'tiktok':'local';selectArenaChatTab(name);document.querySelector(`[data-chat-tab="${name}"]`).focus();}});
            });
            document.querySelectorAll('[data-workspace-reveal]').forEach(button=>button.addEventListener('click',()=>revealArenaWorkspacePanel(button.dataset.workspaceReveal)));
            document.getElementById('arenaLoadScenario').addEventListener('click',()=>applyPlayerCountPreset(Number(document.getElementById('arenaScenarioSelect').value)));
            const settings=document.getElementById('settingsGeneralPanel');
            [...settings.children].forEach((card,index)=>{
                const h=card.querySelector('h3');if(!h)return;
                const section=document.createElement('details');section.className='arena-settings-section';section.open=index===0;
                if(card.id)section.id=card.id;
                if(card.hasAttribute('data-no-translate'))section.setAttribute('data-no-translate','');
                const heading=card.firstElementChild;
                const summary=document.createElement('summary');summary.appendChild(h);
                const body=document.createElement('div');body.className='arena-settings-content';
                if(heading!==h && !heading.querySelector('input,select,button'))heading.remove();
                body.append(...card.childNodes);section.append(summary,body);card.replaceWith(section);
                section.addEventListener('toggle',()=>{if(section.contains(document.getElementById('arenaBalancePanel'))&&section.open)refreshArenaBalancePanel(true);if(arenaWorkspace.restoring)return;arenaWorkspace.layouts[arenaWorkspace.mode].settings[index]=section.open;scheduleArenaWorkspaceSave();});
            });
            installArenaSettingsNavigator();
            for(const args of [['arenaLeftResizer','leftWidth'],['arenaRightResizer','rightWidth'],['arenaStreamResizer','leftWidth']])installArenaDockResizer(...args);
            document.getElementById('arenaStreamClose').addEventListener('click',()=>{closeArenaOperatorPopover();if(isSettingsOpen)toggleSettingsModal(false);});
            const stage=document.getElementById('broadcastStageSection');
            new ResizeObserver(refitArenaWorkspace).observe(document.getElementById('arenaWorkspace'));
            new ResizeObserver(refitArenaWorkspace).observe(document.getElementById('arenaDockBottom'));
            window.addEventListener('resize',()=>{if(arenaWorkspace.mobile!==arenaIsMobileWorkspace()){saveArenaWorkspace();applyArenaWorkspaceLayout();}else {if(arenaWorkspace.mode==='preparation'&&!arenaWorkspace.mobile){const bounds=document.getElementById('arenaWorkspace').getBoundingClientRect();for(const panel of arenaWorkspace.panels.filter(p=>p.dataset.dock==='float')){const r=panel.getBoundingClientRect();panel.style.left=`${Math.max(0,Math.min(parseFloat(panel.style.left)||0,bounds.width-r.width))}px`;panel.style.top=`${Math.max(0,Math.min(parseFloat(panel.style.top)||0,bounds.height-r.height))}px`;}scheduleArenaWorkspaceSave();}refitArenaWorkspace();}});
            window.addEventListener('pagehide',saveArenaWorkspace);
            document.getElementById('targetFighterSelect').addEventListener('change',refreshArenaTargetPanel);
            setInterval(()=>{if(document.getElementById('arenaPanelPowers').open)refreshArenaTargetPanel();},300);
            const top=document.getElementById('arenaDualTopCluster');
            stage.addEventListener('pointermove',event=>top.classList.toggle('arena-toolbar-awake',event.clientY<50));
            stage.addEventListener('pointerleave',()=>top.classList.remove('arena-toolbar-awake'));
            arenaWorkspace.ready=true;applyArenaWorkspaceLayout();refreshArenaWorkspaceLabels();
        }
        // MODULE BLOCK: v0.47 Cabina — desktop preparation layout (rail + one panel + both previews).
        // Modo OBS (fullscreen stage) and the phone keep their own layouts; this only rearranges
        // existing controls and calls the same game functions, so no feature is lost.
        const ARENA_CABIN_KEY = 'arenaLiveCabinV1';
        const ARENA_CABIN_COPY = Object.freeze({
            es:{match:'Partida',playNow:'Jugar ahora',chat:'Chat',tests:'Pruebas',tiktok:'TikTok',both:'Ambas',full:'Pantalla completa',round:'Ronda',fight:'¡A pelear!',rematch:'Revancha',lobby:'Al lobby',newMatch:'Partida nueva',newMatchNote:'Partida nueva borra al campeón anterior.',rules:'Reglas',editRules:'Cambiar reglas',scale:'Modo según jugadores',lives:'Vidas',timed:'Tiempo',free:'Libre',pause:'Pausa',resume:'Seguir',settings:'Ajustes',sound:'Sonido',muted:'Sin sonido',prota:'Prota',protaOut:'Entrar',class:'Clase'},
            en:{match:'Match',playNow:'Play now',chat:'Chat',tests:'Tests',tiktok:'TikTok',both:'Both',full:'Fullscreen',round:'Round',fight:'FIGHT!',rematch:'Rematch',lobby:'To lobby',newMatch:'New match',newMatchNote:'New match clears the last champion.',rules:'Rules',editRules:'Change rules',scale:'Mode by players',lives:'Lives',timed:'Timed',free:'Free',pause:'Pause',resume:'Resume',settings:'Settings',sound:'Sound',muted:'Muted',prota:'MC',protaOut:'Join',class:'Class'},
            fr:{match:'Partie',playNow:'Jouer',chat:'Chat',tests:'Tests',tiktok:'TikTok',both:'Les deux',full:'Plein écran',round:'Manche',fight:'COMBAT !',rematch:'Revanche',lobby:'Au lobby',newMatch:'Nouvelle partie',newMatchNote:'Nouvelle partie efface le dernier champion.',rules:'Règles',editRules:'Changer les règles',scale:'Mode selon joueurs',lives:'Vies',timed:'Temps',free:'Libre',pause:'Pause',resume:'Reprendre',settings:'Réglages',sound:'Son',muted:'Muet',prota:'Héros',protaOut:'Entrer',class:'Classe'},
            de:{match:'Match',playNow:'Jetzt spielen',chat:'Chat',tests:'Tests',tiktok:'TikTok',both:'Beide',full:'Vollbild',round:'Runde',fight:'KAMPF!',rematch:'Revanche',lobby:'Zur Lobby',newMatch:'Neues Match',newMatchNote:'Neues Match löscht den letzten Champion.',rules:'Regeln',editRules:'Regeln ändern',scale:'Modus nach Spielern',lives:'Leben',timed:'Zeit',free:'Frei',pause:'Pause',resume:'Weiter',settings:'Optionen',sound:'Ton',muted:'Stumm',prota:'Held',protaOut:'Beitreten',class:'Klasse'},
            zh:{match:'比赛',playNow:'立即开玩',chat:'聊天',tests:'测试',tiktok:'TikTok',both:'双画面',full:'全屏',round:'回合',fight:'开战！',rematch:'再战',lobby:'回大厅',newMatch:'新比赛',newMatchNote:'新比赛会清除上届冠军。',rules:'规则',editRules:'修改规则',scale:'按人数切换模式',lives:'生命',timed:'计时',free:'自由',pause:'暂停',resume:'继续',settings:'设置',sound:'声音',muted:'静音',prota:'主角',protaOut:'加入',class:'职业'},
            ja:{match:'試合',playNow:'プレイ',chat:'チャット',tests:'テスト',tiktok:'TikTok',both:'両方',full:'全画面',round:'ラウンド',fight:'ファイト！',rematch:'再戦',lobby:'ロビーへ',newMatch:'新しい試合',newMatchNote:'新しい試合で前回の王者を消去。',rules:'ルール',editRules:'ルール変更',scale:'人数でモード切替',lives:'ライフ',timed:'時間',free:'自由',pause:'一時停止',resume:'再開',settings:'設定',sound:'サウンド',muted:'ミュート',prota:'主人公',protaOut:'参加',class:'クラス'},
            pt:{match:'Partida',playNow:'Jogar agora',chat:'Chat',tests:'Testes',tiktok:'TikTok',both:'Ambas',full:'Tela cheia',round:'Rodada',fight:'LUTAR!',rematch:'Revanche',lobby:'Ao lobby',newMatch:'Nova partida',newMatchNote:'Nova partida apaga o último campeão.',rules:'Regras',editRules:'Mudar regras',scale:'Modo por jogadores',lives:'Vidas',timed:'Tempo',free:'Livre',pause:'Pausa',resume:'Seguir',settings:'Ajustes',sound:'Som',muted:'Sem som',prota:'Prota',protaOut:'Entrar',class:'Classe'},
            it:{match:'Partita',playNow:'Gioca ora',chat:'Chat',tests:'Test',tiktok:'TikTok',both:'Entrambe',full:'Schermo intero',round:'Round',fight:'COMBATTI!',rematch:'Rivincita',lobby:'Alla lobby',newMatch:'Nuova partita',newMatchNote:'Nuova partita cancella l’ultimo campione.',rules:'Regole',editRules:'Cambia regole',scale:'Modalità per giocatori',lives:'Vite',timed:'Tempo',free:'Libero',pause:'Pausa',resume:'Riprendi',settings:'Opzioni',sound:'Audio',muted:'Muto',prota:'Eroe',protaOut:'Entra',class:'Classe'}
        });
        const arenaCabin = {installed:false,active:false,toolbar:false,rail:'chat',test:'arenaPanelSocial',collapsed:false,view:'dual'};
        function arenaCabinText(key){return (ARENA_CABIN_COPY[currentLanguage]||ARENA_CABIN_COPY.es)[key]||ARENA_CABIN_COPY.es[key]||key;}
        function arenaCabinIcon(name){return `<svg class="ai" aria-hidden="true"><use href="#ai-${name}"></use></svg>`;}
        function arenaCabinEligible(){
            return !document.querySelector('meta[name="arena-portable-version"]')&&window.matchMedia('(min-width:768px)').matches&&document.fullscreenElement!==document.getElementById('broadcastStageSection');
        }
        // The icon toolbar also serves Modo OBS; only the rail layout needs the window outside fullscreen.
        function arenaToolbarEligible(){return !document.querySelector('meta[name="arena-portable-version"]')&&window.matchMedia('(min-width:768px)').matches;}
        function saveArenaCabin(){try{localStorage.setItem(ARENA_CABIN_KEY,JSON.stringify({rail:arenaCabin.rail,test:arenaCabin.test,collapsed:arenaCabin.collapsed,view:arenaCabin.view}));}catch(_){}}
        // Icon + text for a toolbar button; the text keeps its translated wording, without its old emoji.
        function arenaProtaClassTip(){
            const select=document.getElementById('protagonistClassSelect');
            const name=(select?.selectedOptions[0]?.textContent||'').replace(/^[^\p{L}\p{N}]+/u,'').trim();
            return protagonistShortLabel()+' · '+(name||(typeof arenaCabinText==='function'?arenaCabinText('class'):'Clase'));
        }
        function setArenaCabinButton(node,icon,text){
            if(!node)return;
            const clean=String(text).replace(/^[^\p{L}\p{N}¡¿]+/u,'').trim()||String(text);
            const html=`${arenaCabinIcon(icon)}<span class="al">${escapeHTML(clean)}</span>`;
            // Compare with the DOM, not only the cache: Modo OBS and other refreshers rewrite these buttons.
            if(node.dataset.cabinHtml!==html||node.innerHTML!==html){node.innerHTML=html;node.dataset.cabinHtml=html;}
            if(node.tagName==='BUTTON'&&node.id!=='arenaDualTikTokConnectBtn'&&node.id!=='arenaDesktopProtaBtn'&&node.title!==clean&&!node.closest('#arenaSettingsTabs,#arenaTestCenterNav')){node.title=clean;}
        }
        function relabelArenaCabin(){
            document.querySelectorAll('[data-cabin-label]').forEach(node=>{const text=arenaCabinText(node.dataset.cabinLabel);if(node.textContent!==text)node.textContent=text;});
            if(!arenaCabin.toolbar)return;
            const inObs=document.fullscreenElement?.id==='broadcastStageSection';
            setArenaCabinButton(document.getElementById('arenaDualTestsToggle'),'tests',arenaCabinText('tests'));
            setArenaCabinButton(document.getElementById('arenaDualChatToggleBtn'),'chat',arenaCabinText('chat'));
            setArenaCabinButton(document.getElementById('arenaCabinTopFight'),'fight',arenaCabinText('fight'));
            setArenaCabinButton(document.getElementById('arenaDualFullscreenEntryLabel'),'obs',arenaOperatorText(inObs?'exitStream':'stream'));
            setArenaCabinButton(document.getElementById('arenaDualRematchBtn'),'rematch',arenaCabinText('rematch'));
            setArenaCabinButton(document.getElementById('arenaDualLobbyBtn'),'lobby',arenaCabinText('lobby'));
            setArenaCabinButton(document.getElementById('arenaDualPauseBtn'),isGamePaused?'play':'pause',arenaCabinText(isGamePaused?'resume':'pause'));
            setArenaCabinButton(document.getElementById('arenaDualSettingsBtn'),'settings',arenaCabinText('settings'));
            setArenaCabinButton(document.getElementById('btnQuickSound'),soundEnabled?'sound':'mute',arenaCabinText(soundEnabled?'sound':'muted'));
            const tiktok=document.getElementById('arenaDualTikTokConnectBtn');if(tiktok)setArenaCabinButton(tiktok,'live',tiktok.dataset.cabinText||'TikTok');
            const join=document.getElementById('btnStreamerJoin');
            if(join){const label=document.getElementById('streamerJoinLabel')?.textContent||arenaCabinText('prota');
                const html=`${arenaCabinIcon('crown')}<span id="streamerJoinLabel">${escapeHTML(label)}</span>`;
                if(join.dataset.cabinHtml!==html||join.innerHTML!==html){join.innerHTML=html;join.dataset.cabinHtml=html;}}
            const classBtn=document.getElementById('arenaDesktopProtaBtn'),classSelect=document.getElementById('protagonistClassSelect');
            if(classBtn&&classSelect){const name=(classSelect.selectedOptions[0]?.textContent||'').replace(/^[^\p{L}\p{N}]+/u,'').trim();setArenaCabinButton(classBtn,'gamepad',name||arenaCabinText('class'));
                // Two buttons say Prota: this one is the Prota's class, so its hover text and spoken label say both.
                const tip=arenaProtaClassTip();if(classBtn.title!==tip){classBtn.title=tip;classBtn.setAttribute('aria-label',tip);}}
        }
        function refreshArenaCabinRound(){
            if(!arenaCabin.toolbar)return;
            relabelArenaCabin();
            const lobby=gameState==='LOBBY';
            const top=document.getElementById('arenaCabinTopFight');if(top)top.hidden=!lobby;
            for(const id of ['arenaDualRematchBtn','arenaDualLobbyBtn']){const b=document.getElementById(id);if(b)b.hidden=lobby;}
            document.getElementById('arenaCabinRematch').disabled=lobby;document.getElementById('arenaCabinLobby').disabled=lobby;
            if(!arenaCabin.active){relabelArenaCabin();return;}
            document.getElementById('arenaCabinFight').disabled=!lobby;
            for(const [mode,key] of [['3_lives','lives'],['timed','timed'],['free','free']]){
                const b=document.querySelector(`#arenaCabinRules [data-rule="${mode}"]`);if(b)b.setAttribute('aria-pressed',String(rejoinRuleMode===mode));
            }
            const scale=document.getElementById('arenaCabinScale');
            if(scale){
                const items=[['iso','autoBadge-iso'],['smash','autoBadge-smash'],['1v1','autoBadge-1v1']].map(([mode,id])=>`<span data-active="${activeMode===mode}">${escapeHTML((document.getElementById(id)?.textContent||'').replace(/^[^\p{L}\p{N}]+/u,'').trim())}</span>`).join('');
                if(scale.dataset.html!==items){scale.innerHTML=items;scale.dataset.html=items;}
            }
        }
        function applyArenaCabin(){
            const active=arenaCabinEligible();
            arenaCabin.active=active;
            arenaCabin.toolbar=arenaToolbarEligible();
            document.documentElement.classList.toggle('arena-toolbar-v2',arenaCabin.toolbar);
            document.documentElement.classList.toggle('arena-cabin',active);
            document.documentElement.classList.toggle('arena-cabin-collapsed',active&&arenaCabin.collapsed);
            if(!active){ // Modo OBS keeps the icon toolbar; narrow windows get the original controls back.
                if(arenaCabin.lastActive===true){arenaCabin.lastActive=false;refreshArenaWorkspaceLabels();refreshArenaSettingsNavigation();}
                if(arenaCabin.toolbar){refreshArenaOperatorToolbar();refreshArenaCabinRound();return;}
                for(const id of ['arenaDualRematchBtn','arenaDualLobbyBtn'])document.getElementById(id)?.removeAttribute('hidden');
                const top=document.getElementById('arenaCabinTopFight');if(top)top.hidden=true;
                refreshArenaOperatorToolbar();
                return;
            }
            if(arenaWorkspace.mode!=='preparation')return;
            const host=document.getElementById('arenaDockLeft'),toolbar=document.getElementById('arenaHeaderActions');
            const center=document.getElementById('arenaTestCenter');if(center&&center.parentElement!==host)host.prepend(center);
            const match=document.getElementById('arenaCabinMatch');if(match.parentElement!==host)host.prepend(match);
            for(const id of ['arenaDualRematchBtn','arenaDualLobbyBtn']){const b=document.getElementById(id);if(b&&b.parentElement!==toolbar)toolbar.appendChild(b);}
            const testPanels=['arenaPanelPowers','arenaPanelSocial','arenaPanelPlayers','arenaPanelScenarios','arenaPanelSimulation'];
            if(!testPanels.includes(arenaCabin.test))arenaCabin.test='arenaPanelSocial';
            for(const panel of arenaWorkspace.panels){
                if(panel.parentElement!==host)host.appendChild(panel);
                const show=arenaCabin.rail==='chat'?panel.id==='arenaPanelChat':arenaCabin.rail==='tiktok'?panel.id==='arenaPanelBridge':arenaCabin.rail==='tests'?panel.id===arenaCabin.test:false;
                panel.hidden=!show;if(show)panel.open=true;
            }
            match.hidden=arenaCabin.rail!=='match';
            if(center)center.hidden=arenaCabin.rail!=='tests';
            document.querySelectorAll('#arenaRail [data-cabin]').forEach(b=>b.setAttribute('aria-pressed',String(!arenaCabin.collapsed&&b.dataset.cabin===arenaCabin.rail)));
            document.querySelectorAll('#arenaTestCenterNav [data-workspace-reveal]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.workspaceReveal===arenaCabin.test)));
            document.querySelectorAll('#arenaViewBar [data-cabin-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cabinView===monitorFocus)));
            if(arenaCabin.lastActive!==true){arenaCabin.lastActive=true;refreshArenaWorkspaceLabels();}
            relabelArenaCabin();refreshArenaCabinRound();refreshArenaSettingsNavigation();refitArenaWorkspace();
        }
        function selectArenaCabinRail(name){
            if(arenaCabin.rail===name&&!arenaCabin.collapsed)arenaCabin.collapsed=true;
            else {arenaCabin.rail=name;arenaCabin.collapsed=false;}
            if(isSettingsOpen)toggleSettingsModal(false);
            saveArenaCabin();applyArenaCabin();
        }
        function arenaCabinReveal(id){
            if(!arenaCabin.active)return false;
            if(id==='arenaPanelChat')arenaCabin.rail='chat';
            else if(id==='arenaPanelBridge')arenaCabin.rail='tiktok';
            else {arenaCabin.rail='tests';arenaCabin.test=id;}
            arenaCabin.collapsed=false;saveArenaCabin();applyArenaCabin();return true;
        }
        function installArenaCabin(){
            if(arenaCabin.installed||document.querySelector('meta[name="arena-portable-version"]'))return;
            arenaCabin.installed=true;
            try{const saved=JSON.parse(localStorage.getItem(ARENA_CABIN_KEY)||'null');if(saved){
                if(['match','chat','tests','tiktok'].includes(saved.rail))arenaCabin.rail=saved.rail;
                if(typeof saved.test==='string')arenaCabin.test=saved.test;
                arenaCabin.collapsed=saved.collapsed===true;
                if(['dual','16:9','9:16'].includes(saved.view))arenaCabin.view=saved.view;}}catch(_){}
            const toolbar=document.getElementById('arenaHeaderActions');
            const fight=document.createElement('button');fight.type='button';fight.id='arenaCabinTopFight';fight.className='arena-cabin-top';
            fight.addEventListener('click',()=>{if(gameState==='LOBBY')startCombatFromLobby();});toolbar.prepend(fight);
            document.querySelectorAll('#arenaRail [data-cabin]').forEach(b=>b.addEventListener('click',()=>selectArenaCabinRail(b.dataset.cabin)));
            // v0.69: Hacer stream links to Jugar ahora; only the published site has the game page next to /desktop/.
            {const play=document.getElementById('arenaCabinPlayLink');if(play)play.hidden=!(/^https?:$/.test(location.protocol)&&/\/desktop\/(index\.html)?$/.test(location.pathname));}
            document.querySelectorAll('#arenaViewBar [data-cabin-view]').forEach(b=>b.addEventListener('click',()=>{arenaCabin.view=b.dataset.cabinView;saveArenaCabin();setMonitorFocus(arenaCabin.view);applyArenaCabin();}));
            document.querySelectorAll('#arenaViewBar [data-cabin-full]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.cabinFull==='16'?'btnFullscreen16':'btnFullscreen9')?.click()));
            document.getElementById('arenaCabinFight').addEventListener('click',()=>{if(gameState==='LOBBY')startCombatFromLobby();});
            document.getElementById('arenaCabinRematch').addEventListener('click',()=>document.getElementById('arenaDualRematchBtn')?.click());
            document.getElementById('arenaCabinLobby').addEventListener('click',()=>document.getElementById('arenaDualLobbyBtn')?.click());
            document.getElementById('arenaCabinNew').addEventListener('click',()=>document.getElementById('arenaDesktopNewMatch')?.click());
            document.getElementById('arenaCabinEditRules').addEventListener('click',()=>{toggleSettingsModal(true);document.querySelector('[data-settings-tab="match"]')?.click();});
            const rules=document.getElementById('arenaCabinRules');
            rules.innerHTML=[['3_lives','heart','lives'],['timed','match','timed'],['free','players','free']].map(([mode,icon,key])=>`<button type="button" data-rule="${mode}" aria-pressed="false">${arenaCabinIcon(icon)}<span data-cabin-label="${key}">${arenaCabinText(key)}</span></button>`).join('');
            rules.querySelectorAll('[data-rule]').forEach(b=>b.addEventListener('click',()=>{setRejoinRuleMode(b.dataset.rule);refreshArenaCabinRound();}));
            // Test-center shortcuts get line icons instead of emoji.
            const testIcons={arenaPanelPowers:'power',arenaPanelSocial:'heart',arenaPanelPlayers:'players',arenaPanelScenarios:'arena',arenaPanelSimulation:'bot',arenaPanelBridge:'live'};
            document.querySelectorAll('#arenaTestCenterNav [data-workspace-reveal]').forEach(b=>{const text=b.textContent.replace(/^[^\p{L}\p{N}]+/u,'').trim();b.innerHTML=`${arenaCabinIcon(testIcons[b.dataset.workspaceReveal]||'tests')}<span>${escapeHTML(text)}</span>`;});
            const centerTitle=document.querySelector('#arenaTestCenter>strong');
            if(centerTitle){centerTitle.dataset.cabinLabel='tests';centerTitle.textContent=arenaCabinText('tests');}
            window.matchMedia('(min-width:768px)').addEventListener('change',applyArenaCabin);
            document.addEventListener('fullscreenchange',()=>requestAnimationFrame(applyArenaCabin));
            setInterval(refreshArenaCabinRound,500);
            if(arenaCabinEligible()&&document.fullscreenElement==null)setMonitorFocus(arenaCabin.view);
            applyArenaCabin();
        }
        // ==================== LIVE ENGAGEMENT (v0.49 · fase 1) ====================
        // Everything here renders inside the two captures: highlight whoever interacts,
        // gift tiers by value, an alert strip with names, and a phase-aware guide.
        const ARENA_ENGAGE_COPY=Object.freeze({
            es:{bubbles:'Globos de texto sobre los luchadores',botShow:'Función automática: sin público, los bots se van uniendo y cada ronda pasa por Arena, Smash, Arena, Smash y Duelo',tiers:['Chispa','Poder','Furia','Leyenda'],fx:['+golpe','especial al instante','vida, escudo y furia','¡meteoros!'],follow:'siguió el LIVE → +energía',share:'compartió el LIVE → +vida',subscribe:'se suscribió → +escudo',join:'entra a la arena',welcome:'llegó · ¡dale tap tap para pelear!',stay:'¡QUÉDATE!',newRound:'NUEVA RONDA',inSec:'EN {n} S',yourPower:'Tu poder:',title:'Público en pantalla',ticker:'Cinta de avisos (regalos, seguidores, compartidos)',spotlight:'Resaltar a quien interactúa',camera:'La cámara vertical enfoca regalos y compartidos',welcomeOpt:'Saludar a quien entra a la sala',lobbySec:'Lobby (segundos)',victorySec:'Pantalla de campeón (segundos)',help:'Todo aparece dentro de las dos capturas.',bot:'Bot'},
            en:{bubbles:'Speech bubbles over fighters',botShow:'Automatic show: with no viewers, bots keep joining and each round goes Arena, Smash, Arena, Smash and Duel',tiers:['Spark','Power','Fury','Legend'],fx:['+hit','instant special','health, shield and fury','meteors!'],follow:'followed the LIVE → +energy',share:'shared the LIVE → +health',subscribe:'subscribed → +shield',join:'enters the arena',welcome:'is here · tap tap to fight!',stay:'STAY!',newRound:'NEW ROUND',inSec:'IN {n} S',yourPower:'Your power:',title:'Audience on screen',ticker:'Alert strip (gifts, follows, shares)',spotlight:'Highlight whoever interacts',camera:'Vertical camera focuses on gifts and shares',welcomeOpt:'Greet people entering the room',lobbySec:'Lobby (seconds)',victorySec:'Champion screen (seconds)',help:'Everything appears inside both captures.',bot:'Bot'},
            fr:{bubbles:'Bulles de texte sur les combattants',botShow:'Spectacle automatique : sans public, les bots arrivent et chaque manche passe par Arène, Smash, Arène, Smash et Duel',tiers:['Étincelle','Pouvoir','Furie','Légende'],fx:['+coup','spécial immédiat','vie, bouclier et furie','météores !'],follow:'suit le LIVE → +énergie',share:'a partagé le LIVE → +vie',subscribe:"s'est abonné → +bouclier",join:"entre dans l'arène",welcome:'est arrivé · tape tape pour combattre !',stay:'RESTE !',newRound:'NOUVELLE MANCHE',inSec:'DANS {n} S',yourPower:'Ton pouvoir :',title:"Public à l'écran",ticker:"Bandeau d'alertes (cadeaux, abonnés, partages)",spotlight:'Mettre en avant qui interagit',camera:'La caméra verticale suit les cadeaux et partages',welcomeOpt:'Saluer qui entre dans le live',lobbySec:'Lobby (secondes)',victorySec:'Écran du champion (secondes)',help:'Tout apparaît dans les deux captures.',bot:'Bot'},
            de:{bubbles:'Sprechblasen über den Kämpfern',botShow:'Automatische Show: ohne Publikum kommen Bots dazu und jede Runde läuft über Arena, Smash, Arena, Smash und Duell',tiers:['Funke','Kraft','Wut','Legende'],fx:['+Schlag','Spezial sofort','Leben, Schild und Wut','Meteore!'],follow:'folgt dem LIVE → +Energie',share:'hat das LIVE geteilt → +Leben',subscribe:'hat abonniert → +Schild',join:'betritt die Arena',welcome:'ist da · tipp tipp zum Kämpfen!',stay:'BLEIB!',newRound:'NEUE RUNDE',inSec:'IN {n} S',yourPower:'Deine Kraft:',title:'Publikum im Bild',ticker:'Hinweisleiste (Geschenke, Follows, Shares)',spotlight:'Wer interagiert, wird hervorgehoben',camera:'Hochformat-Kamera folgt Geschenken und Shares',welcomeOpt:'Neue Zuschauer begrüßen',lobbySec:'Lobby (Sekunden)',victorySec:'Siegerbildschirm (Sekunden)',help:'Alles erscheint in beiden Aufnahmen.',bot:'Bot'},
            zh:{bubbles:'战士头上的对话气泡',botShow:'自动表演：没有观众时机器人陆续加入，每轮依次经过竞技场、乱斗、竞技场、乱斗和决斗',tiers:['火花','力量','狂怒','传奇'],fx:['+攻击','立即释放必杀','生命、护盾与狂怒','流星雨！'],follow:'关注了直播 → +能量',share:'分享了直播 → +生命',subscribe:'订阅了 → +护盾',join:'进入竞技场',welcome:'来了 · 点点屏幕来战斗！',stay:'别走！',newRound:'新一轮',inSec:'{n} 秒后',yourPower:'你的技能：',title:'画面中的观众',ticker:'提示条（礼物、关注、分享）',spotlight:'高亮正在互动的观众',camera:'竖屏镜头跟随礼物和分享',welcomeOpt:'欢迎进入直播间的观众',lobbySec:'大厅（秒）',victorySec:'冠军画面（秒）',help:'全部显示在两个画面内。',bot:'机器人'},
            ja:{bubbles:'ファイターの吹き出し',botShow:'自動ショー：視聴者がいない間はボットが次々参戦し、毎回アリーナ、スマッシュ、アリーナ、スマッシュ、デュエルと進みます',tiers:['スパーク','パワー','フューリー','レジェンド'],fx:['+攻撃','必殺技を即発動','体力・シールド・フューリー','流星群！'],follow:'がLIVEをフォロー → +エネルギー',share:'がLIVEをシェア → +体力',subscribe:'がサブスク → +シールド',join:'がアリーナに参戦',welcome:'が来た · タップタップで参戦！',stay:'残って！',newRound:'次のラウンド',inSec:'あと{n}秒',yourPower:'あなたの技：',title:'画面上の視聴者',ticker:'お知らせ帯（ギフト・フォロー・シェア）',spotlight:'操作した人を強調',camera:'縦カメラがギフトとシェアを追う',welcomeOpt:'入室した人にあいさつ',lobbySec:'ロビー（秒）',victorySec:'優勝画面（秒）',help:'すべて2つの画面内に表示されます。',bot:'ボット'},
            pt:{bubbles:'Balões de fala sobre os lutadores',botShow:'Show automático: sem público, os bots vão entrando e cada rodada passa por Arena, Smash, Arena, Smash e Duelo',tiers:['Faísca','Poder','Fúria','Lenda'],fx:['+golpe','especial na hora','vida, escudo e fúria','meteoros!'],follow:'seguiu a LIVE → +energia',share:'compartilhou a LIVE → +vida',subscribe:'assinou → +escudo',join:'entra na arena',welcome:'chegou · toque toque para lutar!',stay:'FIQUE!',newRound:'NOVA RODADA',inSec:'EM {n} S',yourPower:'Seu poder:',title:'Público na tela',ticker:'Faixa de avisos (presentes, seguidores, compartilhamentos)',spotlight:'Destacar quem interage',camera:'A câmera vertical segue presentes e compartilhamentos',welcomeOpt:'Saudar quem entra na sala',lobbySec:'Lobby (segundos)',victorySec:'Tela do campeão (segundos)',help:'Tudo aparece dentro das duas capturas.',bot:'Bot'},
            it:{bubbles:'Fumetti sopra i lottatori',botShow:'Spettacolo automatico: senza pubblico i bot continuano a entrare e ogni round passa per Arena, Smash, Arena, Smash e Duello',tiers:['Scintilla','Potere','Furia','Leggenda'],fx:['+colpo','speciale subito','vita, scudo e furia','meteore!'],follow:'segue la LIVE → +energia',share:'ha condiviso la LIVE → +vita',subscribe:'si è abbonato → +scudo',join:"entra nell'arena",welcome:'è arrivato · tap tap per combattere!',stay:'RESTA!',newRound:'NUOVO ROUND',inSec:'TRA {n} S',yourPower:'Il tuo potere:',title:'Pubblico sullo schermo',ticker:'Striscia avvisi (regali, follower, condivisioni)',spotlight:'Evidenzia chi interagisce',camera:'La telecamera verticale segue regali e condivisioni',welcomeOpt:'Saluta chi entra nella stanza',lobbySec:'Lobby (secondi)',victorySec:'Schermata campione (secondi)',help:'Tutto appare dentro le due catture.',bot:'Bot'}
        });
        function arenaEngageText(key){return (ARENA_ENGAGE_COPY[currentLanguage]||ARENA_ENGAGE_COPY.es)[key];}
        function saveArenaEngage(){try{localStorage.setItem(ARENA_ENGAGE_KEY,JSON.stringify(arenaEngageStored));}catch(_e){/* Private browsing may block storage. */}}
        // One choice, two places: the test chat's checkbox and Settings always say the same.
        function syncArenaBubbles(){
            const box=document.getElementById('showSpeechBubbleToggle');if(box)box.checked=arenaEngage.bubbles;
            if(!arenaEngage.bubbles)document.querySelectorAll('.fighter-speech-bubble').forEach(node=>node.remove());
        }
        function setArenaEngageOption(key,value){
            if(!Object.hasOwn(ARENA_ENGAGE_DEFAULTS,key))return false;
            if(typeof ARENA_ENGAGE_DEFAULTS[key]==='boolean')arenaEngage[key]=!!value;
            else{const n=Math.round(Number(value));if(!Number.isFinite(n))return false;const [lo,hi]=ARENA_ENGAGE_LIMITS[key];arenaEngage[key]=Math.max(lo,Math.min(hi,n));}
            if(key==='ticker'&&!arenaEngage.ticker)clearArenaTicker();
            if(key==='bubbles')syncArenaBubbles();
            if(key==='hypeGoal'){arenaHype.goal=arenaEngage.hypeGoal;arenaHype.value=Math.min(arenaHype.value,arenaHype.goal);}
            if(['hype','hypeGoal'].includes(key))renderArenaHypeBar();
            if(['vote','top','teams','season','seasonRounds','ranks'].includes(key))renderArenaLobbyExtras();
            if(['teams','season','seasonRounds'].includes(key))renderArenaCommunityHud();
            if(key==='lobbySeconds'&&gameState==='LOBBY')lobbyCountdown=Math.min(lobbyCountdown,arenaEngage.lobbySeconds);
            saveArenaEngage();refreshArenaEngageSettings();return true;
        }
        // Bots fill empty slots; they are labelled as bots, never as YouTube/Twitch viewers.
        function arenaFighterIsBot(f){return !!f&&!f.isStreamer&&(f.isNPC===true||isBuiltInSpectatorBot(f.name));}
        function arenaFighterBadge(f){
            if(arenaFighterIsBot(f))return '🤖';
            const progress=f.isStreamer?'':arenaProgressBadge(f);
            return progress?f.platform.icon+' '+progress:f.platform.icon;
        }
        function arenaClassSkillCommand(f){return Object.keys(SKILL_REQUIRED_CLASS).find(cmd=>SKILL_REQUIRED_CLASS[cmd]===f?.archetypeKey)||null;}
        // Gift value = coins per gift × streak. Unknown value keeps the classic full boost.
        function arenaGiftTier(detail){
            const coins=Number(detail?.diamonds),count=Math.max(1,Math.min(1000,Math.round(Number(detail?.repeatCount)||1)));
            if(!Number.isFinite(coins)||coins<=0)return 3;
            const total=coins*count;return total>=1000?4:total>=100?3:total>=10?2:1;
        }

        // --- "Este soy yo": ring + big name over whoever interacts ---
        function arenaSpotlight(f,frames=150){
            if(!f||f.eliminated||!arenaEngage.spotlight||gameState==='VICTORY')return false;
            f.spotlightUntil=Math.max(f.spotlightUntil||0,arenaSimulationTick+frames);return true;
        }
        const arenaCameraFocus={queue:[],current:null,until:0,nextAt:0};
        function arenaFocusCamera(f,frames=120){
            if(!f||f.eliminated||!arenaEngage.camera||gameState!=='COMBAT')return false;
            const c=arenaCameraFocus;if(c.current===f||c.queue.some(e=>e.f===f))return false;
            c.queue.push({f,frames});if(c.queue.length>3)c.queue.shift();return true;
        }
        function arenaCameraFocusTarget(){
            const c=arenaCameraFocus;
            if(gameState!=='COMBAT'||!arenaEngage.camera){c.current=null;c.queue.length=0;return null;}
            if(c.current&&(arenaSimulationTick>=c.until||c.current.eliminated||!fighters.includes(c.current)))c.current=null;
            while(!c.current&&c.queue.length&&arenaSimulationTick>=c.nextAt){
                const e=c.queue.shift();
                if(!e.f.eliminated&&fighters.includes(e.f)){c.current=e.f;c.until=arenaSimulationTick+e.frames;c.nextAt=c.until+30;}
            }
            return c.current;
        }
        function drawArenaSpotlights(targetCtx,bounds,camZoom,animationTime){
            if(!arenaEngage.spotlight||gameState==='VICTORY')return;
            const portrait=targetCtx===ctx9,fontPx=(portrait?18:13)/camZoom;let drawn=0;
            for(const f of fighters){
                const left=(f.spotlightUntil||0)-arenaSimulationTick;
                if(left<=0||f.eliminated)continue;
                const x=f.x,y=f.y-Math.max(0,f.z||0)+(f.fallDrop||0);
                if(!ArenaRender.intersects(bounds,x,y,240))continue;
                if(++drawn>8)break;
                const alpha=Math.min(1,left/24),pulse=.5+.5*Math.sin(animationTime/110);
                targetCtx.save();
                const step=Math.round(pulse*3)/3,unit=Math.max(2,3/camZoom);
                targetCtx.globalAlpha=alpha;
                // v0.66: gold corners frame the whole body and step in and out; nothing round covers the fighter.
                ArenaRender.pixelFocusFrame(targetCtx,x,y-f.radius*2.35,y+f.radius*1.15,f.radius*1.45,unit,step,'#f5b83d','#0b0a14');
                ArenaRender.pixelFloorMark(targetCtx,x,y+f.radius*.85,f.radius*(1.25+.2*step),f.radius*.4,unit,'#fff4d6');
                const name=getFighterDisplayName(f,true);
                targetCtx.globalAlpha=alpha;targetCtx.font=`400 ${fontPx*1.3}px "Jersey 15", Inter, sans-serif`;
                targetCtx.textAlign='center';targetCtx.textBaseline='alphabetic';
                const w=targetCtx.measureText(name).width+fontPx*.9,h=fontPx*1.35,top=y-f.radius-fontPx*3;
                const b=2/camZoom;targetCtx.fillStyle='#0b0a14';targetCtx.fillRect(x-w/2-b,top-b,w+b*2,h+b*3);
                targetCtx.fillStyle='#f5b83d';targetCtx.fillRect(x-w/2,top,w,h);targetCtx.fillStyle='#1d1a27';targetCtx.fillRect(x-w/2+b,top+b,w-b*2,h-b*2);
                targetCtx.fillStyle='#ffd98a';targetCtx.fillText(name,x,top+h*.76);
                targetCtx.restore();
            }
        }

        // --- Alert strip inside both captures (names + what their action did) ---
        const ARENA_TICKER_MAX_VISIBLE=3,ARENA_TICKER_MS=4200,ARENA_TICKER_QUEUE=8;
        // v1.09.2: the lobby and result cards own the screen, so there alerts take turns in one row below the card.
        function arenaTickerSlots(){return gameState==='COMBAT'?ARENA_TICKER_MAX_VISIBLE:1;}
        function syncArenaTickerPhase(){
            for(const sfx of ['16','9']){const host=document.getElementById('arenaLiveTicker'+sfx);if(host&&host.dataset.phase!==gameState)host.dataset.phase=gameState;const owl=document.getElementById('arenaNarrator'+sfx);if(owl)owl.dataset.phase=gameState;}
            while(arenaTicker.active.length>arenaTickerSlots())retireArenaTickerEntry([...arenaTicker.active].sort((a,b)=>a.priority-b.priority||a.serial-b.serial)[0]);
            pumpArenaTicker();
        }
        const arenaTicker={queue:[],active:[],lastWelcome:0,serial:0};
        function clearArenaTicker(){
            arenaTicker.queue.length=0;
            for(const entry of arenaTicker.active)clearTimeout(entry.timer);
            arenaTicker.active.length=0;
            document.querySelectorAll('.arena-live-ticker').forEach(host=>host.replaceChildren());
        }
        function retireArenaTickerEntry(entry){
            const index=arenaTicker.active.indexOf(entry);if(index<0)return;
            arenaTicker.active.splice(index,1);clearTimeout(entry.timer);
            entry.nodes.forEach(node=>node.remove());
        }
        function pushArenaTicker(item){
            if(!arenaEngage.ticker||!item)return false;
            const queue=arenaTicker.queue,priority=Number(item.priority)||0;
            // Low-priority lines (joins, greetings) never wait behind a busy strip.
            if(priority<=0&&(queue.length>=2||(gameState==='COMBAT'&&arenaTicker.active.length>=ARENA_TICKER_MAX_VISIBLE)))return false;
            // A gift or share never waits behind a join line: it takes the oldest lower line's place.
            if(arenaTicker.active.length>=arenaTickerSlots()){
                const lower=arenaTicker.active.filter(entry=>entry.priority<priority).sort((a,b)=>a.priority-b.priority||a.serial-b.serial)[0];
                if(lower)retireArenaTickerEntry(lower);
            }
            queue.push({...item,priority,serial:++arenaTicker.serial});
            queue.sort((a,b)=>b.priority-a.priority||a.serial-b.serial);
            while(queue.length>ARENA_TICKER_QUEUE)queue.pop();
            pumpArenaTicker();return true;
        }
        function pumpArenaTicker(){
            while(arenaTicker.active.length<arenaTickerSlots()&&arenaTicker.queue.length){
                const item=arenaTicker.queue.shift(),nodes=[];
                const entry={priority:item.priority,serial:item.serial,nodes,timer:0};arenaTicker.active.push(entry);
                for(const sfx of ['16','9']){
                    const host=document.getElementById('arenaLiveTicker'+sfx);if(!host)continue;
                    const row=document.createElement('div');row.className='arena-live-ticker-item arena-ticker-'+(item.tone||'social');
                    const icon=document.createElement('span');icon.className='arena-ticker-icon';icon.textContent=item.icon||'✨';
                    const name=document.createElement('b');name.textContent=item.name||'';
                    const text=document.createElement('span');text.className='arena-ticker-text';text.textContent=item.text||'';
                    row.append(icon,name,text);host.appendChild(row);nodes.push(row);
                }
                entry.timer=setTimeout(()=>{retireArenaTickerEntry(entry);pumpArenaTicker();},gameState==='COMBAT'?item.ms||ARENA_TICKER_MS:Math.min(item.ms||ARENA_TICKER_MS,2600));
            }
        }
        function announceArenaSocial(f,eventType,detail,giftTier){
            const name=getFighterDisplayName(f),copy=ARENA_ENGAGE_COPY[currentLanguage]||ARENA_ENGAGE_COPY.es;
            if(eventType==='gift'){
                const count=Math.max(1,Math.min(1000,Math.round(Number(detail?.repeatCount)||1)));
                const gift=String(detail?.giftName||'').trim().slice(0,32);
                const what=(gift?gift+(count>1?' ×'+count:'')+' → ':'')+copy.tiers[giftTier-1]+': '+copy.fx[giftTier-1];
                return pushArenaTicker({icon:giftTier>=4?'🌠':'💎',name,text:what,priority:giftTier+1,tone:'gift',ms:giftTier>=3?5200:ARENA_TICKER_MS});
            }
            const lines={follow:['➕',copy.follow,1],share:['🔁',copy.share,1],subscribe:['⭐',copy.subscribe,2]};
            const line=lines[eventType];
            if(line)return pushArenaTicker({icon:line[0],name,text:line[1],priority:line[2],tone:eventType});
            return false;
        }
        function announceArenaJoin(f){
            if(!f||f.isStreamer||arenaFighterIsBot(f))return false;
            arenaSpotlight(f,150);
            return pushArenaTicker({icon:'⚔',name:getFighterDisplayName(f),text:arenaEngageText('join'),priority:0,tone:'join',ms:3000});
        }
        function welcomeArenaViewer(username,platformKey='tiktok'){
            if(!arenaEngage.welcome||!arenaEngage.ticker||platformKey!=='tiktok'||typeof username!=='string'||!/^@[a-zA-Z0-9_.-]{1,24}$/.test(username))return false;
            const now=Date.now();if(now-arenaTicker.lastWelcome<6000)return false;
            const identity=viewerIdentityKey(username,platformKey);
            if(fighters.some(f=>!f.eliminated&&viewerIdentityKey(f.name,f.platformKey)===identity))return false;
            if(!pushArenaTicker({icon:'👋',name:username,text:arenaEngageText('welcome'),priority:0,tone:'welcome',ms:3600}))return false;
            arenaTicker.lastWelcome=now;return true;
        }

        // ==================== NARRATOR (v1.14) ====================
        // Pablo: a voice that reads aloud who joins and who falls, in the LIVE cabin and in the phone's
        // spectator mode. New viewers (welcomed by name) and the most active ones always go first; what is
        // left is read together or let go, so the voice never trails behind the fight.
        const ARENA_NARRATOR_KEY='arenaLiveNarratorV1',ARENA_NARRATOR_SECRET='arenaLiveNarratorKeyV1';
        const ARENA_NARRATOR_DEFAULTS=Object.freeze({on:true,joins:true,kos:true,bots:true,show:true,host:true,chat:true,volume:90,engine:'device',voice:'',model:'s3-pro-free'});
        const ARENA_NARRATOR_CHOICES=Object.freeze({engine:['device','fish'],model:['s3-pro-free','s3-pro']});
        // Milliseconds an event stays worth saying, and how many names one line reads.
        const ARENA_NARRATOR_LIFE=Object.freeze({fresh:45000,arrive:40000,join:25000,back:15000,ko:9000,chat:15000,bot:7000});
        const ARENA_NARRATOR_NAMES=3,ARENA_NARRATOR_QUEUE=60,ARENA_NARRATOR_BOT_GAP=4500;
        const ARENA_NARRATOR_BASE=Object.freeze({fresh:100,arrive:70,join:60,back:45,ko:55,chat:50});
        // {n} names, {w} who did it, {k} rank. The s lines are for several people at once.
        const ARENA_NARRATOR_LINES=Object.freeze({
            es:{and:' y ',more:'{c} más',someone:'un nuevo luchador',fresh:['¡Bienvenido a la arena, {n}!','¡Sangre nueva en la arena! ¡Bienvenido, {n}!','¡Un aplauso para {n}, que pelea por primera vez!'],freshs:['¡Bienvenidos a la arena, {n}!','¡Un aplauso para los nuevos: {n}!'],arrive:['¡Hola, {n}! Dale tap tap y entra a pelear.','¡Llegó {n}! Bienvenido, toca la pantalla para pelear.'],arrives:['¡Bienvenidos, {n}! Toquen la pantalla para pelear.'],join:['¡{n} entra a la arena!','¡Atención, llega {n}!'],joins:['¡Entran a la arena {n}!'],rank:['¡Abran paso a {n}, rango {k}!','¡Regresa {n}, rango {k}!'],back:['¡{n} vuelve a la pelea!','¡{n} no se rinde y regresa!'],backs:['¡Vuelven a la pelea {n}!'],ko:['¡{w} derriba a {n}!','¡{n} cae ante {w}!','¡Fuera {n}! ¡Gran golpe de {w}!'],fall:['¡{n} queda fuera!','¡Cayó {n}!'],falls:['¡Quedan fuera {n}!','¡Cayeron {n}!']},
            en:{and:' and ',more:'{c} more',someone:'a new fighter',fresh:['Welcome to the arena, {n}!','New blood in the arena! Welcome, {n}!','Give it up for {n}, fighting for the first time!'],freshs:['Welcome to the arena, {n}!'],arrive:['Hello, {n}! Tap the screen and join the fight.'],arrives:['Welcome, {n}! Tap the screen to fight.'],join:['{n} enters the arena!','Here comes {n}!'],joins:['Entering the arena: {n}!'],rank:['Make way for {n}, {k} rank!'],back:['{n} is back in the fight!'],backs:['Back in the fight: {n}!'],ko:['{w} takes down {n}!','{n} falls to {w}!'],fall:['{n} is out!','Down goes {n}!'],falls:['Out of the fight: {n}!']},
            fr:{and:' et ',more:'{c} autres',someone:'un nouveau combattant',fresh:["Bienvenue dans l'arène, {n} !",'Du sang neuf ! Bienvenue, {n} !'],freshs:["Bienvenue dans l'arène, {n} !"],arrive:["Salut, {n} ! Touche l'écran pour combattre."],arrives:["Bienvenue, {n} ! Touchez l'écran pour combattre."],join:["{n} entre dans l'arène !",'Voici {n} !'],joins:["Entrent dans l'arène : {n} !"],rank:['Place à {n}, rang {k} !'],back:['{n} revient au combat !'],backs:['De retour au combat : {n} !'],ko:['{w} met {n} à terre !','{n} tombe face à {w} !'],fall:['{n} est éliminé !','{n} tombe !'],falls:['Éliminés : {n} !']},
            de:{and:' und ',more:'{c} weitere',someone:'ein neuer Kämpfer',fresh:['Willkommen in der Arena, {n}!','Frisches Blut! Willkommen, {n}!'],freshs:['Willkommen in der Arena, {n}!'],arrive:['Hallo, {n}! Tippe auf den Bildschirm und kämpfe mit.'],arrives:['Willkommen, {n}! Tippt auf den Bildschirm und kämpft mit.'],join:['{n} betritt die Arena!','Hier kommt {n}!'],joins:['Neu in der Arena: {n}!'],rank:['Macht Platz für {n}, Rang {k}!'],back:['{n} ist zurück im Kampf!'],backs:['Zurück im Kampf: {n}!'],ko:['{w} schlägt {n} nieder!','{n} fällt gegen {w}!'],fall:['{n} ist raus!','{n} geht zu Boden!'],falls:['Ausgeschieden: {n}!']},
            zh:{and:'和',more:'另外{c}人',someone:'一位新战士',fresh:['欢迎来到竞技场，{n}！','新面孔！欢迎，{n}！'],freshs:['欢迎来到竞技场，{n}！'],arrive:['你好，{n}！点点屏幕来战斗。'],arrives:['欢迎，{n}！点点屏幕来战斗。'],join:['{n}进入竞技场！','{n}来了！'],joins:['{n}进入竞技场！'],rank:['让路！{k}段位的{n}来了！'],back:['{n}重返战场！'],backs:['{n}重返战场！'],ko:['{w}击倒了{n}！','{n}败给了{w}！'],fall:['{n}出局！','{n}倒下了！'],falls:['{n}出局！']},
            ja:{and:'と',more:'ほか{c}人',someone:'新しい戦士',fresh:['アリーナへようこそ、{n}！','新顔登場！ようこそ、{n}！'],freshs:['アリーナへようこそ、{n}！'],arrive:['こんにちは、{n}！画面をタップして参戦しよう。'],arrives:['ようこそ、{n}！画面をタップして参戦しよう。'],join:['{n}がアリーナに参戦！','{n}の登場だ！'],joins:['{n}がアリーナに参戦！'],rank:['道をあけろ！{k}ランクの{n}だ！'],back:['{n}が戦いに戻った！'],backs:['{n}が戦いに戻った！'],ko:['{w}が{n}を倒した！','{n}、{w}に敗れる！'],fall:['{n}、脱落！','{n}が倒れた！'],falls:['{n}、脱落！']},
            pt:{and:' e ',more:'mais {c}',someone:'um novo lutador',fresh:['Boas-vindas à arena, {n}!','Sangue novo na arena! Boas-vindas, {n}!'],freshs:['Boas-vindas à arena, {n}!'],arrive:['Olá, {n}! Toque na tela e entre na luta.'],arrives:['Boas-vindas, {n}! Toquem na tela para lutar.'],join:['{n} entra na arena!','Lá vem {n}!'],joins:['Entram na arena {n}!'],rank:['Abram caminho para {n}, nível {k}!'],back:['{n} volta para a luta!'],backs:['Voltam para a luta {n}!'],ko:['{w} derruba {n}!','{n} cai diante de {w}!'],fall:['{n} está fora!','Caiu {n}!'],falls:['Estão fora {n}!']},
            it:{and:' e ',more:'altri {c}',someone:'un nuovo lottatore',fresh:["Benvenuto nell'arena, {n}!",'Sangue nuovo! Benvenuto, {n}!'],freshs:["Benvenuti nell'arena, {n}!"],arrive:['Ciao, {n}! Tocca lo schermo ed entra in battaglia.'],arrives:['Benvenuti, {n}! Toccate lo schermo per combattere.'],join:["{n} entra nell'arena!",'Ecco {n}!'],joins:["Entrano nell'arena {n}!"],rank:['Fate largo a {n}, grado {k}!'],back:['{n} torna in battaglia!'],backs:['Tornano in battaglia {n}!'],ko:['{w} abbatte {n}!','{n} cade contro {w}!'],fall:['{n} è fuori!','Cade {n}!'],falls:['Sono fuori {n}!']}
        });
        const ARENA_NARRATOR_COPY=Object.freeze({
            es:{host:'Presentar el show: cuenta regresiva, duelo, campeón y comentarios',chat:'Leer mensajes del chat entre peleas',show:'Mostrar a Don Ulo en pantalla',title:'Narrador',on:'Leer en voz alta quién entra y quién cae',joins:'Entradas y bienvenidas',kos:'Caídas',bots:'También los bots, si no hay público esperando',volume:'Volumen del narrador',engine:'Voz',device:'La de este equipo (gratis)',fish:'Fish Audio',voice:'Enlace o código de la voz',key:'Tu clave de Fish Audio',model:'Modelo',free:'Gratis (de prueba)',pro:'De pago',test:'Probar voz',sample:'¡Bienvenidos a Arena Live! ¡Que empiece la pelea!',help:'Primero saluda a los nuevos y a los más activos.',privacy:'La clave se guarda solo en este navegador. Los nombres que se leen se envían a Fish Audio. Usa una voz tuya o con permiso de su dueño.',ok:'Funciona.',trying:'Probando…',missing:'Falta la voz o la clave: por ahora habla la voz de este equipo.',badKey:'Fish Audio no acepta esa clave.',noCredit:'Sin saldo en Fish Audio para ese modelo.',noVoice:'Fish Audio no encuentra esa voz.',busy:'Fish Audio pidió esperar un momento.',offline:'No se pudo conectar con Fish Audio.',silent:'Este equipo no tiene una voz disponible.'},
            en:{host:'Host the show: countdown, duel, champion and remarks',chat:'Read chat messages between fights',show:'Show Don Ulo on screen',title:'Narrator',on:'Read aloud who joins and who falls',joins:'Joins and welcomes',kos:'Knockouts',bots:'Bots too, when no viewer is waiting',volume:'Narrator volume',engine:'Voice',device:'This device (free)',fish:'Fish Audio',voice:'Voice link or code',key:'Your Fish Audio key',model:'Model',free:'Free (trial)',pro:'Paid',test:'Test voice',sample:'Welcome to Arena Live! Let the fight begin!',help:'New and most active viewers go first.',privacy:'The key stays in this browser only. The names read aloud are sent to Fish Audio. Use your own voice or one you have permission for.',ok:'It works.',trying:'Testing…',missing:'Voice or key missing: this device speaks for now.',badKey:'Fish Audio does not accept that key.',noCredit:'No Fish Audio credit for that model.',noVoice:'Fish Audio cannot find that voice.',busy:'Fish Audio asked to wait a moment.',offline:'Could not reach Fish Audio.',silent:'This device has no voice available.'},
            fr:{host:'Animer le spectacle : compte à rebours, duel, champion et commentaires',chat:'Lire les messages du chat entre les combats',show:"Montrer Don Ulo à l'écran",title:'Narrateur',on:'Lire à voix haute qui entre et qui tombe',joins:'Entrées et accueils',kos:'K.-O.',bots:"Les bots aussi, si aucun spectateur n'attend",volume:'Volume du narrateur',engine:'Voix',device:'Cet appareil (gratuit)',fish:'Fish Audio',voice:'Lien ou code de la voix',key:'Ta clé Fish Audio',model:'Modèle',free:'Gratuit (essai)',pro:'Payant',test:'Tester la voix',sample:'Bienvenue dans Arena Live ! Que le combat commence !',help:'Les nouveaux et les plus actifs passent en premier.',privacy:"La clé reste dans ce navigateur. Les noms lus sont envoyés à Fish Audio. Utilise ta voix ou une voix autorisée.",ok:'Ça marche.',trying:'Test…',missing:"Voix ou clé manquante : l'appareil parle pour l'instant.",badKey:"Fish Audio refuse cette clé.",noCredit:'Pas de crédit Fish Audio pour ce modèle.',noVoice:'Fish Audio ne trouve pas cette voix.',busy:"Fish Audio demande d'attendre un moment.",offline:'Connexion à Fish Audio impossible.',silent:"Cet appareil n'a pas de voix disponible."},
            de:{host:'Durch die Show führen: Countdown, Duell, Champion und Kommentare',chat:'Chatnachrichten zwischen den Kämpfen vorlesen',show:'Don Ulo im Bild zeigen',title:'Sprecher',on:'Vorlesen, wer beitritt und wer fällt',joins:'Beitritte und Begrüßungen',kos:'K.o.',bots:'Auch Bots, wenn kein Zuschauer wartet',volume:'Lautstärke des Sprechers',engine:'Stimme',device:'Dieses Gerät (gratis)',fish:'Fish Audio',voice:'Link oder Code der Stimme',key:'Dein Fish-Audio-Schlüssel',model:'Modell',free:'Gratis (Test)',pro:'Bezahlt',test:'Stimme testen',sample:'Willkommen bei Arena Live! Der Kampf beginnt!',help:'Neue und besonders aktive Zuschauer kommen zuerst.',privacy:'Der Schlüssel bleibt in diesem Browser. Vorgelesene Namen gehen an Fish Audio. Nutze deine eigene oder eine erlaubte Stimme.',ok:'Funktioniert.',trying:'Test läuft…',missing:'Stimme oder Schlüssel fehlt: vorerst spricht dieses Gerät.',badKey:'Fish Audio lehnt den Schlüssel ab.',noCredit:'Kein Fish-Audio-Guthaben für dieses Modell.',noVoice:'Fish Audio findet diese Stimme nicht.',busy:'Fish Audio bittet um einen Moment Geduld.',offline:'Fish Audio nicht erreichbar.',silent:'Dieses Gerät hat keine Stimme.'},
            zh:{host:'主持表演：倒计时、决斗、冠军和点评',chat:'在两场战斗之间朗读聊天消息',show:'在画面中显示 Don Ulo',title:'解说员',on:'朗读谁加入、谁倒下',joins:'加入与欢迎',kos:'击倒',bots:'没有观众等待时也读机器人',volume:'解说音量',engine:'声音',device:'本设备（免费）',fish:'Fish Audio',voice:'声音链接或代码',key:'你的 Fish Audio 密钥',model:'模型',free:'免费（试用）',pro:'付费',test:'试听',sample:'欢迎来到 Arena Live！战斗开始！',help:'优先欢迎新观众和最活跃的观众。',privacy:'密钥只保存在此浏览器。朗读的名字会发送给 Fish Audio。请使用自己的或已获授权的声音。',ok:'可以使用。',trying:'测试中…',missing:'缺少声音或密钥：暂用本设备的声音。',badKey:'Fish Audio 不接受该密钥。',noCredit:'该模型的 Fish Audio 余额不足。',noVoice:'Fish Audio 找不到该声音。',busy:'Fish Audio 要求稍等。',offline:'无法连接 Fish Audio。',silent:'本设备没有可用的声音。'},
            ja:{host:'司会：カウントダウン、決闘、優勝、コメント',chat:'試合の合間にチャットを読む',show:'画面に Don Ulo を表示',title:'ナレーター',on:'参戦と脱落を読み上げる',joins:'参戦とあいさつ',kos:'K.O.',bots:'待っている視聴者がいなければボットも',volume:'ナレーターの音量',engine:'声',device:'この端末（無料）',fish:'Fish Audio',voice:'声のリンクかコード',key:'Fish Audio のキー',model:'モデル',free:'無料（お試し）',pro:'有料',test:'声を試す',sample:'Arena Live へようこそ！バトル開始！',help:'新しい人と活発な人を優先します。',privacy:'キーはこのブラウザだけに保存。読み上げる名前は Fish Audio に送られます。自分の声か許可のある声を使ってください。',ok:'使えます。',trying:'テスト中…',missing:'声かキーがありません。今はこの端末の声で話します。',badKey:'Fish Audio がキーを受け付けません。',noCredit:'このモデルの残高がありません。',noVoice:'Fish Audio に声が見つかりません。',busy:'Fish Audio が少し待つよう求めています。',offline:'Fish Audio に接続できません。',silent:'この端末には使える声がありません。'},
            pt:{host:'Apresentar o show: contagem, duelo, campeão e comentários',chat:'Ler mensagens do chat entre as lutas',show:'Mostrar Don Ulo na tela',title:'Narrador',on:'Ler em voz alta quem entra e quem cai',joins:'Entradas e boas-vindas',kos:'Quedas',bots:'Os bots também, se não houver público esperando',volume:'Volume do narrador',engine:'Voz',device:'A deste aparelho (grátis)',fish:'Fish Audio',voice:'Link ou código da voz',key:'Sua chave da Fish Audio',model:'Modelo',free:'Grátis (teste)',pro:'Pago',test:'Testar voz',sample:'Boas-vindas ao Arena Live! Que comece a luta!',help:'Primeiro os novos e os mais ativos.',privacy:'A chave fica só neste navegador. Os nomes lidos são enviados à Fish Audio. Use uma voz sua ou com permissão do dono.',ok:'Funciona.',trying:'Testando…',missing:'Falta a voz ou a chave: por enquanto fala este aparelho.',badKey:'A Fish Audio não aceita essa chave.',noCredit:'Sem saldo na Fish Audio para esse modelo.',noVoice:'A Fish Audio não encontra essa voz.',busy:'A Fish Audio pediu para esperar um pouco.',offline:'Não foi possível conectar à Fish Audio.',silent:'Este aparelho não tem voz disponível.'},
            it:{host:'Condurre lo show: conto alla rovescia, duello, campione e commenti',chat:'Leggere i messaggi della chat tra le battaglie',show:'Mostra Don Ulo sullo schermo',title:'Narratore',on:'Leggi ad alta voce chi entra e chi cade',joins:'Ingressi e benvenuti',kos:'K.O.',bots:'Anche i bot, se nessuno spettatore aspetta',volume:'Volume del narratore',engine:'Voce',device:'Questo dispositivo (gratis)',fish:'Fish Audio',voice:'Link o codice della voce',key:'La tua chiave Fish Audio',model:'Modello',free:'Gratis (prova)',pro:'A pagamento',test:'Prova voce',sample:'Benvenuti ad Arena Live! Che la battaglia abbia inizio!',help:'Prima i nuovi e i più attivi.',privacy:'La chiave resta in questo browser. I nomi letti vengono inviati a Fish Audio. Usa la tua voce o una con permesso.',ok:'Funziona.',trying:'Prova in corso…',missing:'Manca la voce o la chiave: per ora parla questo dispositivo.',badKey:'Fish Audio non accetta la chiave.',noCredit:'Credito Fish Audio esaurito per questo modello.',noVoice:'Fish Audio non trova questa voce.',busy:'Fish Audio chiede di attendere un momento.',offline:'Impossibile collegarsi a Fish Audio.',silent:'Questo dispositivo non ha una voce disponibile.'}
        });
        const arenaNarratorSettings={...ARENA_NARRATOR_DEFAULTS};
        let arenaNarratorSecret='';
        const arenaNarrator={queue:[],met:new Set(),speaking:false,timer:0,lastBotAt:0,introduced:false,opening:false,testing:false,hush:false,serial:0,fishOff:false,fishWait:0,cache:new Map(),status:'',last:''};
        function arenaNarratorVoiceId(value){return String(value||'').match(/(?:^|[^0-9a-f])([0-9a-f]{32})(?![0-9a-f])/i)?.[1]?.toLowerCase()||'';}
        function normalizeArenaNarrator(value){
            const out={...ARENA_NARRATOR_DEFAULTS},v=value&&typeof value==='object'?value:{};
            for(const key of ['on','joins','kos','bots','show','host','chat'])if(typeof v[key]==='boolean')out[key]=v[key];
            for(const [key,list] of Object.entries(ARENA_NARRATOR_CHOICES))if(list.includes(v[key]))out[key]=v[key];
            if(v.volume!=null&&Number.isFinite(Number(v.volume)))out.volume=Math.max(0,Math.min(100,Math.round(Number(v.volume))));
            out.voice=arenaNarratorVoiceId(v.voice);return out;
        }
        try{Object.assign(arenaNarratorSettings,normalizeArenaNarrator(JSON.parse(localStorage.getItem(ARENA_NARRATOR_KEY)||'null')));arenaNarratorSecret=localStorage.getItem(ARENA_NARRATOR_SECRET)||'';}catch(_e){/* Corrupt or blocked storage keeps the defaults. */}
        function arenaNarratorText(key){return (ARENA_NARRATOR_COPY[currentLanguage]||ARENA_NARRATOR_COPY.es)[key];}
        function setArenaNarratorOption(key,value){
            if(!Object.hasOwn(ARENA_NARRATOR_DEFAULTS,key))return false;
            Object.assign(arenaNarratorSettings,normalizeArenaNarrator({...arenaNarratorSettings,[key]:value}));
            if(['engine','voice','model'].includes(key))resetArenaNarratorVoice();
            if(key==='on'&&!arenaNarratorSettings.on)clearArenaNarrator();
            if(key==='show'&&!arenaNarratorSettings.show)hideArenaNarratorFace();
            try{localStorage.setItem(ARENA_NARRATOR_KEY,JSON.stringify(arenaNarratorSettings));}catch(_e){/* Private browsing may block storage. */}
            refreshArenaNarratorSettings();return true;
        }
        // The key lives apart from every other setting, so no export, diagnostic or shared file can carry it.
        function setArenaNarratorKey(value){
            arenaNarratorSecret=String(value||'').trim().slice(0,200);resetArenaNarratorVoice();
            try{if(arenaNarratorSecret)localStorage.setItem(ARENA_NARRATOR_SECRET,arenaNarratorSecret);else localStorage.removeItem(ARENA_NARRATOR_SECRET);}catch(_e){/* Private browsing may block storage. */}
            refreshArenaNarratorSettings();
        }
        function resetArenaNarratorVoice(){arenaNarrator.fishOff=false;arenaNarrator.fishWait=0;arenaNarrator.cache.clear();arenaNarrator.status='';}
        function clearArenaNarrator(){arenaNarrator.queue.length=0;clearTimeout(arenaNarrator.timer);arenaNarrator.timer=0;arenaNarrator.turn=(arenaNarrator.turn||0)+1;arenaNarrator.speaking=false;arenaSpeechStop?.();hideArenaNarratorFace();}
        // The LIVE cabin and the phone's spectator mode; never the phone game you play yourself.
        function arenaNarratorActive(){const mode=document.documentElement.dataset.mobileMode;return arenaNarratorSettings.on&&soundEnabled&&arenaRuntime.masterVolume>0&&!arenaPlayGameActive()&&(!mode||mode==='director');}
        // Handles read like names: @Juan_Perez99 is "Juan Perez". Insults are never said on stream.
        const ARENA_NARRATOR_RUDE=/put[ao]|mierd|verga|pendej|cabron|marica|maric[oó]n|culiao|culer|chinga|zorra|pene(?!l)|porno|xxx|sexo|nazi|hitler|fuck|shit|bitch|nigg|fagg|whore|cunt|dick(?!en)|pussy|merda|caralho|buceta|putain|salope|fick|fotze|hure(?!n?ma)|cazzo|troia/i;
        function arenaNarratorName(raw){
            const plain=String(raw||'').replace(/^@/,'').normalize('NFKC'),flat=plain.replace(/[\W_]+/g,'').toLowerCase().replace(/[013457]/g,d=>({0:'o',1:'i',3:'e',4:'a',5:'s',7:'t'})[d]).replace(/computa|disputa|reputa|imputa|diputa/g,'');
            if(ARENA_NARRATOR_RUDE.test(flat))return '';
            let name=plain.replace(/[^\p{L}\p{N}]+/gu,' ').replace(/(\p{Ll})(\p{Lu})/gu,'$1 $2').replace(/\s+/g,' ').trim();
            const bare=name.replace(/[\s\d]+$/,'');if((bare.match(/\p{L}/gu)||[]).length>=3)name=bare;
            return name.slice(0,28).trim();
        }
        function arenaNarratorNameOf(f){return f.isStreamer?protagonistShortLabel():arenaNarratorName(f.name);}
        // How involved a viewer is tonight: rank, live streak and a place among the night's top three.
        function arenaNarratorActivity(f){
            if(!f||arenaFighterIsBot(f))return 0;if(f.isStreamer)return 40;
            const id=viewerIdentityKey(f.name,f.platformKey),row=arenaActivity.get(id),mine=arenaSession.players.get(id);
            return arenaRankIndex(viewerProfiles.get(id)?.minutes)*8+(arenaStreakIsLive(row)?Math.min(10,row.streak)*2:0)+(mine&&mine.points>0&&arenaSessionRanking().slice(0,3).includes(mine)?12:0);
        }
        function arenaNarratorAdd(event){
            const bot=!!event.bot,now=Date.now(),queue=arenaNarrator.queue;
            const item={...event,bot,score:bot?(event.kind==='ko'?12:10):ARENA_NARRATOR_BASE[event.kind]+(event.boost||0),at:now,until:now+(bot?ARENA_NARRATOR_LIFE.bot:ARENA_NARRATOR_LIFE[event.kind]),serial:++arenaNarrator.serial};
            // One pending line per person: joining replaces the greeting still waiting, falling replaces the join of a bot.
            for(let i=queue.length-1;i>=0;i--)if(queue[i].id===item.id&&(queue[i].kind===item.kind||queue[i].kind==='arrive'||item.bot))queue.splice(i,1);
            queue.push(item);
            if(queue.length>ARENA_NARRATOR_QUEUE){queue.sort((a,b)=>b.score-a.score||a.serial-b.serial);queue.length=ARENA_NARRATOR_QUEUE;}
            // A short breath gathers those who arrive or fall together.
            if(!arenaNarrator.timer)arenaNarrator.timer=setTimeout(pumpArenaNarrator,350);
            return true;
        }
        function arenaNarratorMeet(id){
            const first=!arenaNarrator.met.has(id);arenaNarrator.met.add(id);
            while(arenaNarrator.met.size>5000)arenaNarrator.met.delete(arenaNarrator.met.values().next().value);
            return first;
        }
        function arenaNarrateArrival(username,platformKey='tiktok'){
            if(!arenaNarratorActive()||!arenaNarratorSettings.joins||platformKey!=='tiktok'||typeof username!=='string'||!/^@[a-zA-Z0-9_.-]{1,24}$/.test(username))return false;
            const id=viewerIdentityKey(username,platformKey);
            if(isBuiltInSpectatorBot(username)||arenaNarrator.met.has(id)||fighters.some(f=>viewerIdentityKey(f.name,f.platformKey)===id)||arenaNarrator.queue.some(e=>e.id===id))return false;
            const minutes=viewerProfiles.get(id)?.minutes||0;
            return arenaNarratorAdd({kind:'arrive',id,name:arenaNarratorName(username),boost:arenaRankIndex(minutes)*8});
        }
        function arenaNarrateJoin(f,back=false){
            if(!f||f.isStreamer||arenaNarrator.hush||!(arenaNarrator.opening||arenaNarratorActive())||!arenaNarratorSettings.joins)return false;
            const bot=arenaFighterIsBot(f),id=viewerIdentityKey(f.name,f.platformKey);
            if(bot&&!arenaNarratorSettings.bots)return false;
            const minutes=viewerProfiles.get(id)?.minutes||0,first=!bot&&arenaNarratorMeet(id),kind=back?'back':first&&!(minutes>0)?'fresh':'join',rank=arenaRankIndex(minutes);
            return arenaNarratorAdd({kind,id,bot,name:arenaNarratorNameOf(f),boost:arenaNarratorActivity(f),rank:kind==='join'&&first&&rank>1?arenaRankName(rank):''});
        }
        function arenaNarrateKO(victim,killer){
            if(!victim||!arenaNarratorActive()||!arenaNarratorSettings.kos)return false;
            const by=killer&&killer!==victim?killer:null,bot=arenaFighterIsBot(victim)&&(!by||arenaFighterIsBot(by));
            if(bot&&!arenaNarratorSettings.bots)return false;
            return arenaNarratorAdd({kind:'ko',id:viewerIdentityKey(victim.name,victim.platformKey),bot,name:arenaNarratorNameOf(victim),by:by?arenaNarratorNameOf(by):'',boost:Math.round(arenaNarratorActivity(victim)+arenaNarratorActivity(by)/2)});
        }
        // A match of bots alone (the phone's spectator mode) opens with who is fighting.
        function arenaNarrateStart(){
            arenaNarrator.queue=arenaNarrator.queue.filter(e=>!e.bot&&e.kind!=='ko');
            const told=arenaNarrator.introduced;arenaNarrator.introduced=false;
            if(told||!arenaNarratorSettings.bots||!fighters.length||fighters.some(arenaIsAudience))return;
            // The phone chooses its mode right after the start, so whether to speak is decided when the line comes up.
            arenaNarrator.opening=true;try{for(const f of fighters)arenaNarrateJoin(f);}finally{arenaNarrator.opening=false;}
        }
        function arenaNarratorPick(now=Date.now()){
            const queue=arenaNarrator.queue=arenaNarrator.queue.filter(e=>now<e.until&&(e.kind!=='ko'||gameState==='COMBAT'||!e.bot)&&(e.kind!=='chat'||gameState!=='COMBAT'));
            const open=now-arenaNarrator.lastBotAt>=ARENA_NARRATOR_BOT_GAP?queue:queue.filter(e=>!e.bot);
            if(!open.length)return null;
            const best=[...open].sort((a,b)=>b.score-a.score||a.serial-b.serial)[0];
            // Someone with a rank gets a line of their own; the rest of the same news shares one.
            const same=best.rank||best.kind==='chat'?[best]:open.filter(e=>e.kind===best.kind&&e.bot===best.bot&&!e.rank).sort((a,b)=>b.score-a.score||a.serial-b.serial);
            // New viewers are always named, so only the ones read now leave the queue.
            const read=same.slice(0,ARENA_NARRATOR_NAMES),gone=best.kind==='fresh'?read:same;
            arenaNarrator.queue=queue.filter(e=>!gone.includes(e));if(best.bot){arenaNarrator.lastBotAt=now;if(best.kind==='join'&&gameState==='LOBBY')arenaNarrator.introduced=true;}
            return {kind:best.kind,bot:best.bot,rank:best.rank,by:best.by,id:best.id,message:best.message,names:read.map(e=>e.name),more:gone.length-read.length};
        }
        function arenaNarratorLine(group){
            if(group.kind==='chat')return arenaHostChatLine(group);
            const copy=ARENA_NARRATOR_LINES[currentLanguage]||ARENA_NARRATOR_LINES.es;
            const said=[...new Set(group.names.filter(Boolean))],list=said.length?said:[copy.someone];if(group.more>0)list.push(copy.more.replace('{c}',String(group.more)));
            const names=list.length>1?list.slice(0,-1).join(', ')+copy.and+list[list.length-1]:list[0],many=list.length>1;
            const pool=group.kind==='ko'?(many?copy.falls:group.by?copy.ko:copy.fall):group.rank?copy.rank:many?copy[group.kind+'s']:copy[group.kind];
            const fresh=pool.filter(line=>line!==arenaNarrator.last),line=(fresh.length?fresh:pool)[Math.floor(arenaVisualRandom()*(fresh.length||pool.length))%(fresh.length||pool.length)];
            arenaNarrator.last=line;
            const text=line.replace('{n}',()=>names).replace('{w}',()=>group.by||'').replace('{k}',()=>group.rank||'');
            return text.replace(/^([¡¿]?)(\p{Ll})/u,(_,mark,letter)=>mark+letter.toUpperCase());
        }
        function arenaNarratorFishReady(){return arenaNarratorSettings.engine==='fish'&&!!arenaNarratorSettings.voice&&!!arenaNarratorSecret&&!arenaNarrator.fishOff&&Date.now()>=arenaNarrator.fishWait;}
        async function arenaNarratorFetch(text){
            const cached=arenaNarrator.cache.get(text);if(cached){arenaNarrator.cache.delete(text);arenaNarrator.cache.set(text,cached);return cached;}
            const control=new AbortController(),timer=setTimeout(()=>control.abort(),9000);
            const fail=(status,off=false)=>{arenaNarrator.status=status;if(off)arenaNarrator.fishOff=true;return null;};
            try{
                const answer=await fetch('https://api.fish.audio/v1/tts',{method:'POST',signal:control.signal,credentials:'omit',referrerPolicy:'no-referrer',
                    headers:{Authorization:'Bearer '+arenaNarratorSecret,'Content-Type':'application/json',model:arenaNarratorSettings.model},
                    body:JSON.stringify({text,reference_id:arenaNarratorSettings.voice,format:'mp3',mp3_bitrate:64,latency:'balanced'})});
                if(!answer.ok){
                    if(answer.status===401||answer.status===403)return fail('badKey',true);
                    if(answer.status===402)return fail('noCredit',true);
                    if(answer.status===400||answer.status===404)return fail('noVoice',true);
                    arenaNarrator.fishWait=Date.now()+20000;return fail(answer.status===429?'busy':'offline');
                }
                initAudio();if(!audioCtx)return null;
                const buffer=await audioCtx.decodeAudioData(await answer.arrayBuffer());
                arenaNarrator.cache.set(text,buffer);while(arenaNarrator.cache.size>50)arenaNarrator.cache.delete(arenaNarrator.cache.keys().next().value);
                arenaNarrator.status='ok';return buffer;
            }catch(_e){arenaNarrator.fishWait=Date.now()+20000;return fail('offline');}
            finally{clearTimeout(timer);}
        }
        // --- The owl showman: it leans into the lower right corner of both captures only while it speaks ---
        const ARENA_NARRATOR_MOUTHS=[1,2,1,2,2,1,0,2,1,2,0,1];
        const arenaNarratorFace={timer:0,hide:0,step:0,mood:'calm'};
        function installArenaNarratorFace(){
            for(const [sfx,id] of [['16','viewport16x9'],['9','viewport9x16']]){
                const host=document.getElementById(id);if(!host||document.getElementById('arenaNarrator'+sfx))continue;
                const box=document.createElement('div');box.id='arenaNarrator'+sfx;box.className='arena-narrator';box.hidden=true;box.setAttribute('aria-hidden','true');box.setAttribute('data-no-translate','');
                const line=document.createElement('p'),frame=document.createElement('div'),canvas=document.createElement('canvas'),name=document.createElement('b');
                line.className='arena-narrator-line';frame.className='arena-narrator-frame';canvas.width=canvas.height=ArenaNarratorArt.SIZE;name.textContent='DON ULO';
                frame.append(canvas,name);box.append(line,frame);host.appendChild(box);
            }
        }
        function drawArenaNarratorFace(mouth,blink=false){
            const art=ArenaNarratorArt.draw(mouth,arenaNarratorFace.mood,blink);
            for(const sfx of ['16','9'])document.getElementById('arenaNarrator'+sfx)?.querySelector('canvas').getContext('2d').drawImage(art,0,0);
        }
        // On the phone the row of powers sits over the game: the owl stands on top of it.
        function liftArenaNarratorFace(box){
            const view=box.parentElement.getBoundingClientRect(),phone=document.documentElement.classList.contains('arena-mobile-offline');let over=0;
            if(phone)for(const node of document.querySelectorAll('#arenaMobileControlShelf,.arena-skill-buttons')){const row=node.getBoundingClientRect();if(row.height>20&&row.top>view.top+view.height*.4&&row.top<view.bottom&&row.left<view.right&&row.right>view.left)over=Math.max(over,view.bottom-row.top);}
            box.style.bottom=over>8?Math.round(Math.min(over,view.height*.5)+6)+'px':'';
        }
        function showArenaNarratorFace(text,mood='calm'){
            if(!arenaNarratorSettings.show)return;
            installArenaNarratorFace();clearInterval(arenaNarratorFace.timer);clearTimeout(arenaNarratorFace.hide);
            arenaNarratorFace.mood=ARENA_NARRATOR_FACES[mood]||mood;arenaNarratorFace.step=0;drawArenaNarratorFace(1);
            for(const sfx of ['16','9']){const box=document.getElementById('arenaNarrator'+sfx);if(!box)continue;box.firstChild.textContent=text;box.dataset.phase=gameState;box.classList.toggle('is-hype',['hype','three','two','one','go','win'].includes(mood));box.classList.toggle('is-count',['three','two','one','go'].includes(mood));box.hidden=false;liftArenaNarratorFace(box);box.parentElement.classList.add('arena-narrating');}
            arenaNarratorFace.timer=setInterval(()=>{if(!arenaNarrator.testing&&!arenaNarratorActive()){clearArenaNarrator();return;}const i=++arenaNarratorFace.step;drawArenaNarratorFace(ARENA_NARRATOR_MOUTHS[i%ARENA_NARRATOR_MOUTHS.length],i%23===0);},95);
        }
        function hideArenaNarratorFace(){
            clearInterval(arenaNarratorFace.timer);clearTimeout(arenaNarratorFace.hide);
            for(const sfx of ['16','9']){const box=document.getElementById('arenaNarrator'+sfx);if(box){box.hidden=true;box.parentElement.classList.remove('arena-narrating');}}
        }
        // The line is over: the beak closes and the owl waits a moment in case there is more to say.
        function restArenaNarratorFace(){clearInterval(arenaNarratorFace.timer);clearTimeout(arenaNarratorFace.hide);const box=document.getElementById('arenaNarrator16');if(!box||box.hidden)return;drawArenaNarratorFace(0);arenaNarratorFace.hide=setTimeout(hideArenaNarratorFace,1100);}
        // How each moment sounds: a cue for Fish Audio, and the face that goes with it.
        const ARENA_NARRATOR_CUES=Object.freeze({calm:'',joy:'[excited] ',shock:'[surprised] ',hype:'[excited] [shouting] ',three:'[excited] ',two:'[excited] ',one:'[excited] [shouting] ',go:'[excited] [shouting] ',win:'[ecstatic] [shouting] '});
        const ARENA_NARRATOR_FACES=Object.freeze({hype:'shock',three:'shock',two:'shock',one:'shock',go:'joy',win:'joy'});
        // Says one line: the chosen Fish Audio voice, or this device's when that one cannot answer.
        async function arenaNarratorSay(text,mood='calm',cached=false){
            const volume=arenaNarratorSettings.volume/100,turn=arenaNarrator.turn;
            const speak=async voice=>{
                const from=Date.now(),serial=arenaNarrator.spoken=(arenaNarrator.spoken||0)+1;showArenaNarratorFace(text,mood);const ok=volume?await voice():false;
                // Without a voice on this device the line can still be read on screen.
                if(!ok&&turn===arenaNarrator.turn&&arenaNarratorActive()&&arenaNarratorSettings.show&&Date.now()-from<1800)await new Promise(resolve=>setTimeout(resolve,1800-(Date.now()-from)));
                if(serial===arenaNarrator.spoken)restArenaNarratorFace();return ok;
            };
            if(arenaNarratorFishReady()){
                const line=(ARENA_NARRATOR_CUES[mood]||'')+text,ready=arenaNarrator.cache.get(line);
                const buffer=ready||(cached?null:await arenaNarratorFetch(line));if(!cached)refreshArenaNarratorSettings();
                if(!soundEnabled||arenaRuntime.masterVolume===0||turn!==arenaNarrator.turn)return false;
                if(buffer)return speak(()=>arenaPlaySpeech(buffer,volume));
                if(cached)return speak(()=>new Promise(resolve=>setTimeout(()=>resolve(true),800)));
            }
            return speak(()=>arenaSpeakDevice(text,currentLanguage,volume,mood));
        }
        // One voice, one turn: a big moment takes the turn from whatever was being said.
        async function arenaNarratorTurn(text,mood,cached=false){
            const turn=arenaNarrator.turn=(arenaNarrator.turn||0)+1;arenaNarrator.speaking=true;arenaSpeechStop?.();
            try{await arenaNarratorSay(text,mood,cached);}catch(_e){/* A voice that fails never stops the match. */}
            finally{if(turn===arenaNarrator.turn){arenaNarrator.speaking=false;if(arenaNarrator.queue.length&&!arenaNarrator.timer)arenaNarrator.timer=setTimeout(pumpArenaNarrator,300);}}
        }
        async function prefetchArenaNarrator(lines){if(!arenaNarratorFishReady())return;for(const [text,mood] of lines){if(!arenaNarratorFishReady())return;await arenaNarratorFetch((ARENA_NARRATOR_CUES[mood]||'')+text);}}
        async function pumpArenaNarrator(){
            clearTimeout(arenaNarrator.timer);arenaNarrator.timer=0;
            if(arenaNarrator.speaking)return;
            if(!arenaNarratorActive()){arenaNarrator.queue.length=0;return;}
            // Browsers only allow sound after the first tap or click on the page.
            // The last seconds of the lobby belong to the countdown.
            const counting=gameState==='LOBBY'&&countdownsEnabled&&arenaNarratorSettings.host&&lobbyCountdown<=ARENA_HOST.quiet;
            const ready=!counting&&!isGamePaused&&!document.hidden&&navigator.userActivation?.hasBeenActive!==false,group=ready?arenaNarratorPick():null;
            if(group){await arenaNarratorTurn(arenaNarratorLine(group),group.kind==='ko'?'shock':['fresh','arrive','chat'].includes(group.kind)||group.rank?'joy':'calm');return;}
            if(arenaNarrator.queue.length&&!arenaNarrator.timer)arenaNarrator.timer=setTimeout(pumpArenaNarrator,700);
        }
        async function testArenaNarrator(){
            const status=key=>{arenaNarrator.status=key;refreshArenaNarratorSettings();};
            initAudio();resetArenaNarratorVoice();arenaNarrator.turn=(arenaNarrator.turn||0)+1;arenaSpeechStop?.();status('trying');
            const fish=arenaNarratorSettings.engine==='fish',ready=arenaNarratorFishReady();arenaNarrator.testing=true;let spoke=false;
            try{spoke=await arenaNarratorSay(arenaNarratorText('sample'),'hype');}finally{arenaNarrator.testing=false;}
            const result=fish&&!ready?'missing':fish?arenaNarrator.status:spoke?'ok':'silent';status(result);return result;
        }
        // ==================== DON ULO HOSTS THE SHOW (v1.15) ====================
        // Pablo: more thrill when the fight is about to start (with a countdown) and when somebody wins, and some
        // life in the lobby: remarks, the vote, the champion, and messages read from the chat.
        // {n} name, {m} message, {a} {b} rivals or vote options, {k} knockouts.
        const ARENA_HOST_LINES=Object.freeze({
            es:{soon:['¡Prepárense, luchadores! ¡Esto está por empezar!','¡Silencio en la arena! ¡Ya viene la pelea!','¡Todos a sus puestos! ¡Se acerca el combate!'],count:['¡Uno!','¡Dos!','¡Tres!'],go:['¡A PELEAR!','¡QUE EMPIECE LA PELEA!','¡AHORA SÍ, A LUCHAR!'],duel:['¡Duelo final! ¡{a} contra {b}!','¡Solo quedan dos! ¡{a} y {b}, frente a frente!'],win:['¡TENEMOS CAMPEÓN! ¡{n} es el rey de la arena!','¡VICTORIA PARA {n}! ¡Qué final, señoras y señores!','¡INCREÍBLE! ¡{n} se lleva la gloria!'],winK:['¡TENEMOS CAMPEÓN! ¡{n}, con {k} rivales derribados!'],draw:['¡Increíble! ¡Nadie quedó en pie! ¡Es un empate!'],talk:['¿Quién se llevará esta ronda? ¡Escriban su favorito en el chat!','¡Huele a pelea grande esta noche!','¿Se animan? Una letra en el chat y tienen su propio luchador.','¡Den tap tap y entren a la arena, que hay lugar!'],champ:['¡{n} defiende su corona! ¿Quién se atreve a quitársela?','¡Todos contra {n}, el campeón!'],vote:['¡Ustedes deciden la ronda! Escriban uno para {a}, o dos para {b}.'],chat:['{n} dice: {m}','Desde el chat, {n}: {m}','Atención a {n}: {m}'],ask:['{n} pregunta: {m}']},
            en:{soon:['Get ready, fighters! It is about to begin!','Silence in the arena! Here comes the fight!'],count:['One!','Two!','Three!'],go:['FIGHT!','LET THE FIGHT BEGIN!'],duel:['Final duel! {a} against {b}!','Only two remain! {a} and {b}, face to face!'],win:['WE HAVE A CHAMPION! {n} rules the arena!','VICTORY FOR {n}! What an ending!'],winK:['WE HAVE A CHAMPION! {n}, with {k} rivals down!'],draw:['Unbelievable! Nobody is left standing! It is a draw!'],talk:['Who takes this round? Type your favourite in the chat!','I smell a big fight tonight!','One letter in the chat and you get your own fighter.'],champ:['{n} defends the crown! Who dares to take it?'],vote:['You choose the round! Type one for {a}, or two for {b}.'],chat:['{n} says: {m}','From the chat, {n}: {m}'],ask:['{n} asks: {m}']},
            fr:{soon:['Préparez-vous, combattants ! Ça va commencer !',"Silence dans l'arène ! Le combat arrive !"],count:['Un !','Deux !','Trois !'],go:['COMBATTEZ !','QUE LE COMBAT COMMENCE !'],duel:['Duel final ! {a} contre {b} !'],win:["NOUS AVONS UN CHAMPION ! {n} règne sur l'arène !",'VICTOIRE POUR {n} ! Quel final !'],winK:['NOUS AVONS UN CHAMPION ! {n}, avec {k} rivaux à terre !'],draw:['Incroyable ! Plus personne debout ! Égalité !'],talk:['Qui gagnera cette manche ? Écrivez votre favori dans le chat !','Une lettre dans le chat et vous avez votre combattant.'],champ:['{n} défend sa couronne ! Qui ose la prendre ?'],vote:['À vous de choisir ! Écrivez un pour {a}, ou deux pour {b}.'],chat:['{n} dit : {m}','Dans le chat, {n} : {m}'],ask:['{n} demande : {m}']},
            de:{soon:['Macht euch bereit, Kämpfer! Gleich geht es los!','Ruhe in der Arena! Der Kampf kommt!'],count:['Eins!','Zwei!','Drei!'],go:['KÄMPFT!','DER KAMPF BEGINNT!'],duel:['Finales Duell! {a} gegen {b}!'],win:['WIR HABEN EINEN CHAMPION! {n} beherrscht die Arena!','SIEG FÜR {n}! Was für ein Finale!'],winK:['WIR HABEN EINEN CHAMPION! {n}, mit {k} besiegten Gegnern!'],draw:['Unglaublich! Niemand steht mehr! Unentschieden!'],talk:['Wer holt diese Runde? Schreibt euren Favoriten in den Chat!','Ein Buchstabe im Chat und ihr habt euren eigenen Kämpfer.'],champ:['{n} verteidigt die Krone! Wer traut sich?'],vote:['Ihr entscheidet! Schreibt eins für {a}, oder zwei für {b}.'],chat:['{n} sagt: {m}','Aus dem Chat, {n}: {m}'],ask:['{n} fragt: {m}']},
            zh:{soon:['战士们，准备好！马上开始！','安静！战斗要来了！'],count:['一！','二！','三！'],go:['开战！','战斗开始！'],duel:['最终决斗！{a}对{b}！'],win:['冠军诞生！{n}称霸竞技场！','{n}获胜！太精彩了！'],winK:['冠军诞生！{n}，击倒{k}名对手！'],draw:['不可思议！无人站立！平局！'],talk:['这一轮谁会赢？在聊天里写下你的支持！','在聊天里发一个字母，就有自己的战士。'],champ:['{n}要卫冕！谁敢挑战？'],vote:['由你们决定！输入一选{a}，输入二选{b}。'],chat:['{n}说：{m}','聊天里的{n}：{m}'],ask:['{n}问：{m}']},
            ja:{soon:['ファイター、準備はいいか！まもなく開始だ！','静まれ！戦いが来るぞ！'],count:['いち！','に！','さん！'],go:['ファイト！','バトル開始！'],duel:['最終決闘！{a}対{b}！'],win:['チャンピオン誕生！アリーナの王者は{n}！','{n}の勝利！なんという結末だ！'],winK:['チャンピオン誕生！{k}人を倒した{n}！'],draw:['なんと！誰も立っていない！引き分けだ！'],talk:['このラウンドは誰が勝つ？チャットで応援しよう！','チャットに一文字で、自分のファイターが登場！'],champ:['{n}が王座を守る！挑むのは誰だ？'],vote:['決めるのは君たち！{a}なら一、{b}なら二と書いて。'],chat:['{n}さん「{m}」','チャットから、{n}：{m}'],ask:['{n}さんの質問：{m}']},
            pt:{soon:['Preparem-se, lutadores! Vai começar!','Silêncio na arena! A luta vem aí!'],count:['Um!','Dois!','Três!'],go:['LUTEM!','QUE COMECE A LUTA!'],duel:['Duelo final! {a} contra {b}!'],win:['TEMOS CAMPEÃO! {n} manda na arena!','VITÓRIA DE {n}! Que final!'],winK:['TEMOS CAMPEÃO! {n}, com {k} rivais derrubados!'],draw:['Inacreditável! Ninguém ficou de pé! É empate!'],talk:['Quem leva esta rodada? Escrevam o favorito no chat!','Uma letra no chat e você tem seu próprio lutador.'],champ:['{n} defende a coroa! Quem se atreve?'],vote:['Vocês decidem! Escrevam um para {a}, ou dois para {b}.'],chat:['{n} diz: {m}','Do chat, {n}: {m}'],ask:['{n} pergunta: {m}']},
            it:{soon:['Preparatevi, lottatori! Sta per cominciare!',"Silenzio nell'arena! Arriva la battaglia!"],count:['Uno!','Due!','Tre!'],go:['COMBATTETE!','CHE LA BATTAGLIA ABBIA INIZIO!'],duel:['Duello finale! {a} contro {b}!'],win:["ABBIAMO UN CAMPIONE! {n} domina l'arena!",'VITTORIA PER {n}! Che finale!'],winK:['ABBIAMO UN CAMPIONE! {n}, con {k} rivali abbattuti!'],draw:['Incredibile! Nessuno è rimasto in piedi! È un pareggio!'],talk:['Chi vince questo round? Scrivete il vostro favorito in chat!','Una lettera in chat e avrai il tuo lottatore.'],champ:['{n} difende la corona! Chi osa prenderla?'],vote:['Decidete voi! Scrivete uno per {a}, o due per {b}.'],chat:['{n} dice: {m}','Dalla chat, {n}: {m}'],ask:['{n} chiede: {m}']}
        });
        const ARENA_HOST=Object.freeze({soon:6,quiet:8,chatEvery:30000,chatMax:90});
        const arenaHost={last:{},go:'',readAt:new Map(),talkAt:0};
        function arenaHostActive(){return arenaNarratorActive()&&arenaNarratorSettings.host;}
        function arenaHostLine(kind,vars={}){
            const pool=(ARENA_HOST_LINES[currentLanguage]||ARENA_HOST_LINES.es)[kind],fresh=pool.filter(line=>line!==arenaHost.last[kind]),from=fresh.length?fresh:pool,line=from[Math.floor(arenaVisualRandom()*from.length)%from.length];
            arenaHost.last[kind]=line;return line.replace(/\{([nmabk])\}/g,(_,key)=>vars[key]??'');
        }
        // The big moments cut whatever was being said. cached: only if the voice is ready, because a late countdown is no countdown.
        function arenaHostNow(text,mood='hype',cached=false){
            if(!arenaHostActive()||isGamePaused||document.hidden||navigator.userActivation?.hasBeenActive===false)return false;
            clearTimeout(arenaNarrator.timer);arenaNarrator.timer=0;void arenaNarratorTurn(text,mood,cached);return true;
        }
        // Once per second of the lobby, with the seconds left.
        function arenaHostLobbySecond(left){
            if(!arenaHostActive()||!countdownsEnabled)return;
            const copy=ARENA_HOST_LINES[currentLanguage]||ARENA_HOST_LINES.es;
            if(left===Math.min(10,arenaEngage.lobbySeconds-1)){arenaHost.go=arenaHostLine('go');void prefetchArenaNarrator([[copy.count[2],'three'],[copy.count[1],'two'],[copy.count[0],'one'],[arenaHost.go,'go']]);}
            if(left===ARENA_HOST.soon){arenaHostNow(arenaHostLine('soon'),'hype');return;}
            if(left<=3&&left>=1){playSound('count',{n:left});arenaHostNow(copy.count[left-1],['one','two','three'][left-1],true);return;}
            if(left<=ARENA_HOST.quiet||arenaNarrator.speaking||arenaNarrator.queue.length||Date.now()-arenaHost.talkAt<5000)return;
            // Nothing to announce: a remark of his own.
            const options=['talk'],champion=arenaLobbyChampion&&!arenaLobbyChampion.isStreamer?arenaNarratorName(arenaLobbyChampion.name):arenaLobbyChampion?protagonistShortLabel():'';
            if(champion)options.push('champ');if(arenaEngage.vote)options.push('vote');
            const kind=options[Math.floor(arenaVisualRandom()*options.length)%options.length],mods=arenaStayText('mods');
            arenaHost.talkAt=Date.now();arenaHostNow(arenaHostLine(kind,{n:champion,a:mods[arenaVote.options[0]],b:mods[arenaVote.options[1]]}),'joy');
        }
        function arenaHostGo(){const line=arenaHost.go||arenaHostLine('go');arenaHost.go='';arenaHostNow(line,'go',true);}
        function arenaHostDuel(pair){
            if(!arenaHostActive()||pair.length!==2)return;const [a,b]=pair.map(f=>arenaNarratorNameOf(f)||(ARENA_NARRATOR_LINES[currentLanguage]||ARENA_NARRATOR_LINES.es).someone);
            arenaNarrator.queue=arenaNarrator.queue.filter(e=>e.kind!=='ko');arenaHostNow(arenaHostLine('duel',{a,b}),'hype');
        }
        function arenaHostWinner(winner){
            arenaNarrator.queue=arenaNarrator.queue.filter(e=>e.kind==='fresh'||e.kind==='arrive');if(!arenaHostActive())return;
            const name=winner?arenaNarratorNameOf(winner)||(ARENA_NARRATOR_LINES[currentLanguage]||ARENA_NARRATOR_LINES.es).someone:'';
            arenaHostNow(winner?arenaHostLine(winner.kills>=3&&arenaVisualRandom()<.5?'winK':'win',{n:name,k:winner.kills}):arenaHostLine('draw'),winner?'win':'shock');
        }
        // What may be read aloud from the chat: a real sentence, clean, with no links, numbers of phones or commands.
        const ARENA_HOST_RUDE=/\b(culos?|tetas?|hdp|ctm|joder|cono|hijue\w*|malparid\w*|gonorrea|conchetu\w*|mamahuev\w*|mamaguev\w*|follar|violar\w*|viola[dt]\w*|suicid\w*|matate|terroris\w*|pedofil\w*|nudes?|onlyfans|rape\w*|kill yourself|kys|porn\w*)\b/i;
        function arenaHostReadable(raw){
            let text=String(raw||'').normalize('NFKC').replace(/[\[\](){}<>*_~^|\\`]/g,' ').replace(/[\p{Extended_Pictographic}\u200d\ufe0f\u{1f1e6}-\u{1f1ff}]/gu,' ').replace(/(.)\1{3,}/gu,'$1$1$1').replace(/\s+/g,' ').trim();
            if((text.match(/\p{L}/gu)||[]).length<3||/^!|https?:|www\.|\.(com|net|org|me|gg|tv|ly)\b|@|\d[\d\s.-]{5,}\d/i.test(text))return '';
            const plain=text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),joined=plain.replace(/\b(\p{L})[\s.\-]+(?=\p{L}\b)/gu,'$1'),loose=joined.replace(/[@4]/g,'a').replace(/0/g,'o').replace(/[1!]/g,'i').replace(/3/g,'e').replace(/[5$]/g,'s').replace(/computa|disputa|reputa|imputa|diputa/g,'');
            if([plain,joined,loose].some(t=>ARENA_HOST_RUDE.test(t)||ARENA_NARRATOR_RUDE.test(t.replace(/computa|disputa|reputa|imputa|diputa/g,''))))return '';
            if(text.length>ARENA_HOST.chatMax){const cut=text.slice(0,ARENA_HOST.chatMax);text=cut.slice(0,Math.max(40,cut.lastIndexOf(' ')));}
            return text;
        }
        // Between fights he reads the chat: new and active viewers first; bots only when nobody real is around.
        function arenaHostChat(username,platformKey,message,bot=false){
            if(!arenaHostActive()||!arenaNarratorSettings.chat||!['LOBBY','VICTORY'].includes(gameState)||(bot&&(!arenaNarratorSettings.bots||arenaHasAudience())))return false;
            const lower=canonicalizeChatCommandText(message);if(lower.startsWith('!')||CLASS_SELECTION_COMMANDS[lower]||isArenaPowerRequest(lower))return false;
            const text=arenaHostReadable(message),name=arenaNarratorName(username),id=viewerIdentityKey(username,platformKey),now=Date.now();
            if(!text||!name||now-(arenaHost.readAt.get(id)||0)<ARENA_HOST.chatEvery)return false;
            return arenaNarratorAdd({kind:'chat',id,bot,name,message:text,boost:arenaNarratorActivity({name:username,platformKey})});
        }
        function arenaHostChatLine(group){
            const now=Date.now();arenaHost.readAt.set(group.id,now);while(arenaHost.readAt.size>500)arenaHost.readAt.delete(arenaHost.readAt.keys().next().value);
            return arenaHostLine(/[?？¿]/.test(group.message)?'ask':'chat',{n:group.names[0],m:group.message});
        }

        function refreshArenaNarratorSettings(){
            const host=document.getElementById('arenaNarratorSettings');if(!host)return;
            host.querySelectorAll('[data-narrator-text]').forEach(node=>{const text=arenaNarratorText(node.dataset.narratorText);if(node.textContent!==text)node.textContent=text;});
            host.querySelectorAll('[data-narrator-option]').forEach(input=>{
                const value=arenaNarratorSettings[input.dataset.narratorOption];
                if(input.type==='checkbox')input.checked=!!value;else if(document.activeElement!==input||input.tagName==='SELECT')input.value=String(value);
            });
            const key=document.getElementById('arenaNarratorKey');if(key&&document.activeElement!==key)key.value=arenaNarratorSecret;
            host.querySelectorAll('[data-narrator-fish]').forEach(node=>{node.hidden=arenaNarratorSettings.engine!=='fish';});
            const status=document.getElementById('arenaNarratorStatus'),missing=arenaNarratorSettings.engine==='fish'&&(!arenaNarratorSettings.voice||!arenaNarratorSecret);
            if(status)status.textContent=arenaNarrator.status?arenaNarratorText(arenaNarrator.status):missing?arenaNarratorText('missing'):'';
        }
        function installArenaNarratorSettings(){
            const body=document.querySelector('#settingsGeneralPanel>.arena-settings-section[data-settings-category="audio"] .arena-settings-content');
            if(!body||document.getElementById('arenaNarratorSettings'))return;
            const box=document.createElement('div');box.id='arenaNarratorSettings';box.className='arena-engage-settings arena-narrator-settings';box.setAttribute('data-no-translate','');
            const text=(tag,key,className='')=>{const node=document.createElement(tag);node.dataset.narratorText=key;if(className)node.className=className;return node;};
            box.appendChild(text('h4','title'));
            const row=(key,input,fish=false,option=key)=>{
                const check=input.type==='checkbox',label=document.createElement('label');label.className=check?'arena-engage-option':'arena-engage-number arena-narrator-row';
                if(option){input.dataset.narratorOption=option;input.id='arenaNarrator_'+option;input.addEventListener('change',()=>setArenaNarratorOption(option,check?input.checked:input.value));}
                if(fish)label.dataset.narratorFish='';label.append(...(check?[input,text('span',key)]:[text('span',key),input]));box.appendChild(label);return input;
            };
            const input=(type,extra={})=>Object.assign(document.createElement('input'),{type,...extra});
            const select=(...rows)=>{const node=document.createElement('select');for(const [value,key] of rows){const option=text('option',key);option.value=value;node.appendChild(option);}return node;};
            for(const key of ['on','show','host','chat','joins','kos','bots'])row(key,input('checkbox'));
            row('volume',input('range',{min:'0',max:'100',step:'5'}));
            row('engine',select(['device','device'],['fish','fish']));
            row('voice',input('text',{autocomplete:'off',spellcheck:false,placeholder:'fish.audio/m/…'}),true);
            const key=row('key',input('password',{id:'arenaNarratorKey',autocomplete:'off',spellcheck:false}),true,'');key.addEventListener('change',()=>setArenaNarratorKey(key.value));
            row('model',select(['s3-pro-free','free'],['s3-pro','pro']),true);
            const test=text('button','test','arena-engage-reset');test.type='button';test.id='arenaNarratorTest';test.addEventListener('click',()=>{void testArenaNarrator();});box.appendChild(test);
            const status=document.createElement('p');status.id='arenaNarratorStatus';status.className='arena-engage-help';status.setAttribute('role','status');box.appendChild(status);
            box.appendChild(text('p','help','arena-engage-help'));const privacy=text('p','privacy','arena-engage-help');privacy.dataset.narratorFish='';box.appendChild(privacy);
            body.appendChild(box);refreshArenaNarratorSettings();
        }
        // A rejected viewer command is answered over that viewer's own fighter.
        function showArenaRejectionOnFighter(f,reason,command=null){
            if(!f||f.eliminated)return;
            const own=arenaClassSkillCommand(f),wrongClass=command&&SKILL_REQUIRED_CLASS[command]&&SKILL_REQUIRED_CLASS[command]!==f.archetypeKey;
            const text=wrongClass&&own?arenaEngageText('yourPower')+' P':'⏳ '+arenaActionText(reason);
            spawnFloatingText(f.x,f.y-58,text,'#fda4af',15,'notice');
            arenaSpotlight(f,90);
        }

        // --- Guide strip by phase: full in the lobby, compact in combat, "stay" on the result ---
        function syncArenaGuidePhase(){
            syncArenaTickerPhase();
            const seconds=Math.max(0,victoryCountdown),copy=ARENA_ENGAGE_COPY[currentLanguage]||ARENA_ENGAGE_COPY.es;
            for(const sfx of ['16','9']){
                const guide=document.getElementById('arenaAudienceGuide'+sfx);if(!guide)continue;
                if(guide.dataset.phase!==gameState)guide.dataset.phase=gameState;
                const next=guide.querySelector('.arena-guide-next');if(!next)continue;
                const finalNext=typeof arenaNextRoundIsFinal==='function'&&arenaNextRoundIsFinal();
                const key=currentLanguage+'|'+(countdownsEnabled?seconds:'∞')+'|'+finalNext;
                if(next.dataset.key===key)continue;next.dataset.key=key;
                const stay=document.createElement('span');stay.textContent=copy.stay;
                const round=document.createElement('strong');round.textContent=finalNext?'⭐ '+arenaCommunityText('finalNext'):copy.newRound;
                const when=document.createElement('span');when.className='arena-guide-next-time';
                when.textContent=countdownsEnabled?copy.inSec.replace('{n}',String(seconds)):'';
                next.replaceChildren(stay,round,when);
            }
        }

        // --- Settings: one block in Settings › Audience ---
        function refreshArenaEngageSettings(){
            const host=document.getElementById('arenaEngageSettings');if(!host)return;
            const copy=ARENA_ENGAGE_COPY[currentLanguage]||ARENA_ENGAGE_COPY.es;
            const title=host.querySelector('[data-engage-title]');if(title&&title.textContent!==copy.title)title.textContent=copy.title;
            const help=host.querySelector('[data-engage-help]');if(help&&help.textContent!==copy.help)help.textContent=copy.help;
            host.querySelectorAll('[data-engage-option]').forEach(input=>{
                const key=input.dataset.engageOption,label=input.closest('label')?.querySelector('span');
                const text=copy[key==='welcome'?'welcomeOpt':key==='lobbySeconds'?'lobbySec':key==='victorySeconds'?'victorySec':key];
                if(label&&label.textContent!==text)label.textContent=text;
                if(input.type==='checkbox')input.checked=!!arenaEngage[key];
                else if(document.activeElement!==input)input.value=String(arenaEngage[key]);
            });
            refreshArenaStaySettings();refreshArenaNarratorSettings();
        }
        function installArenaEngageSettings(){
            if(document.getElementById('arenaEngageSettings'))return;
            const body=document.querySelector('#settingsGeneralPanel>.arena-settings-section[data-settings-category="audience"] .arena-settings-content');
            if(!body)return;
            const box=document.createElement('div');box.id='arenaEngageSettings';box.className='arena-engage-settings';
            const title=document.createElement('h4');title.dataset.engageTitle='';box.appendChild(title);
            for(const key of ['ticker','spotlight','camera','welcome','bubbles','botShow']){
                const label=document.createElement('label');label.className='arena-engage-option';
                const input=document.createElement('input');input.type='checkbox';input.dataset.engageOption=key;input.id='arenaEngage_'+key;
                input.addEventListener('change',()=>setArenaEngageOption(key,input.checked));
                label.append(input,document.createElement('span'));box.appendChild(label);
            }
            for(const key of ['lobbySeconds','victorySeconds']){
                const label=document.createElement('label');label.className='arena-engage-number';
                const input=document.createElement('input');input.type='number';input.min='5';input.max='60';input.step='1';
                input.dataset.engageOption=key;input.id='arenaEngage_'+key;
                input.addEventListener('change',()=>setArenaEngageOption(key,input.value));
                label.append(document.createElement('span'),input);box.appendChild(label);
            }
            const help=document.createElement('p');help.dataset.engageHelp='';help.className='arena-engage-help';box.appendChild(help);
            body.prepend(box);refreshArenaEngageSettings();
            syncArenaBubbles();document.getElementById('showSpeechBubbleToggle')?.addEventListener('change',event=>setArenaEngageOption('bubbles',event.target.checked));
        }
        // v1.09.2: a lobby or result card taller than its slot (small previews, long languages) shrinks to fit,
        // so it never covers the guide above or the alert row below. Transforms do not re-trigger the observer.
        function fitArenaPhaseCard(overlay){
            const card=overlay?.firstElementChild;if(!card||!overlay.clientHeight)return;
            const ratio=Math.min(1,overlay.clientHeight/card.offsetHeight),value=ratio<.995?'scale('+ratio.toFixed(3)+')':'';
            if(card.style.transform!==value)card.style.transform=value;
        }
        function installArenaPhaseCardFit(){
            if(typeof ResizeObserver!=='function')return;
            const observer=new ResizeObserver(entries=>{for(const overlay of new Set(entries.map(e=>e.target.closest('.arena-onboarding,.arena-victory-overlay'))))fitArenaPhaseCard(overlay);});
            for(const overlay of document.querySelectorAll('.arena-onboarding,.arena-victory-overlay')){observer.observe(overlay);if(overlay.firstElementChild)observer.observe(overlay.firstElementChild);}
        }
        function installArenaEngagement(){
            installArenaPhaseCardFit();
            loadArenaSession();arenaHype.goal=arenaEngage.hypeGoal;
            installArenaEngageSettings();installArenaNarratorSettings();installArenaStaySettings();installArenaCommunitySettings();syncArenaGuidePhase();
            prepareArenaVote();renderArenaHypeBar();renderArenaCommunityHud();
        }
        // ==================== LIVE ENGAGEMENT (v0.50 · fase 2) ====================
        // Reasons to stay: Top of the night, dethrone the champion, a shared tap bar,
        // a lobby vote for the next round and !apoyo for fallen viewers.
        const ARENA_STAY_COPY=Object.freeze({
            es:{top:'TOP DE LA NOCHE',pts:'pts',place:'Top de la noche: #{n} · {p} pts',dethrone:'¡destronó a {c}! +300',streak:'RACHA ×{n}',hype:'TAP TAP',hypeGoal:'→ LLUVIA DE PODERES',hypeEvent:'¡LLUVIA DE PODERES!',hypeFx:'¡energía llena!',vote:'VOTA EN EL CHAT: escribe 1 o 2',voteWon:'Ganó la votación: {m}',support:'apoya a {t} → +energía',fallen:'fuera · escribe + para ayudar',mods:{normal:'Ronda normal',powers:'Poderes a tope',push:'Empujones ×1.5',damage:'Golpes +60 %',speed:'Turbo'},title:'Razones para quedarse',hypeOpt:'Barra de taps colectiva',hypeGoalOpt:'Meta de taps',voteOpt:'Votación en el lobby',topOpt:'Top de la noche',crownOpt:'Corona y racha del campeón',resetTop:'Reiniciar Top de la noche'},
            en:{top:'TOP OF THE NIGHT',pts:'pts',place:'Top of the night: #{n} · {p} pts',dethrone:'dethroned {c}! +300',streak:'STREAK ×{n}',hype:'TAP TAP',hypeGoal:'→ POWER RAIN',hypeEvent:'POWER RAIN!',hypeFx:'full energy!',vote:'VOTE IN CHAT: type 1 or 2',voteWon:'Vote winner: {m}',support:'supports {t} → +energy',fallen:'out · type + to help',mods:{normal:'Normal round',powers:'Full power',push:'Knockback ×1.5',damage:'Hits +60%',speed:'Turbo'},title:'Reasons to stay',hypeOpt:'Shared tap bar',hypeGoalOpt:'Tap goal',voteOpt:'Lobby vote',topOpt:'Top of the night',crownOpt:'Champion crown and streak',resetTop:'Reset Top of the night'},
            fr:{top:'TOP DE LA SOIRÉE',pts:'pts',place:'Top de la soirée : #{n} · {p} pts',dethrone:'a détrôné {c} ! +300',streak:'SÉRIE ×{n}',hype:'TAPE TAPE',hypeGoal:'→ PLUIE DE POUVOIRS',hypeEvent:'PLUIE DE POUVOIRS !',hypeFx:'énergie pleine !',vote:'VOTE DANS LE CHAT : écris 1 ou 2',voteWon:'Vote gagnant : {m}',support:'soutient {t} → +énergie',fallen:'éliminé · écris + pour aider',mods:{normal:'Manche normale',powers:'Pouvoirs à fond',push:'Poussée ×1.5',damage:'Coups +60 %',speed:'Turbo'},title:'Raisons de rester',hypeOpt:'Barre de tapes commune',hypeGoalOpt:'Objectif de tapes',voteOpt:'Vote dans le lobby',topOpt:'Top de la soirée',crownOpt:'Couronne et série du champion',resetTop:'Réinitialiser le top de la soirée'},
            de:{top:'TOP DES ABENDS',pts:'Pkt.',place:'Top des Abends: #{n} · {p} Pkt.',dethrone:'hat {c} entthront! +300',streak:'SERIE ×{n}',hype:'TIPP TIPP',hypeGoal:'→ KRAFTREGEN',hypeEvent:'KRAFTREGEN!',hypeFx:'volle Energie!',vote:'IM CHAT ABSTIMMEN: schreib 1 oder 2',voteWon:'Abstimmung gewonnen: {m}',support:'unterstützt {t} → +Energie',fallen:'raus · schreib + zum Helfen',mods:{normal:'Normale Runde',powers:'Volle Kraft',push:'Rückstoß ×1.5',damage:'Treffer +60 %',speed:'Turbo'},title:'Gründe zu bleiben',hypeOpt:'Gemeinsame Tipp-Leiste',hypeGoalOpt:'Tipp-Ziel',voteOpt:'Abstimmung in der Lobby',topOpt:'Top des Abends',crownOpt:'Krone und Serie des Siegers',resetTop:'Top des Abends zurücksetzen'},
            zh:{top:'今晚排行',pts:'分',place:'今晚排行：第{n}名 · {p}分',dethrone:'推翻了{c}！+300',streak:'连胜 ×{n}',hype:'点点屏幕',hypeGoal:'→ 能量雨',hypeEvent:'能量雨！',hypeFx:'全员能量满！',vote:'在聊天中投票：输入 1 或 2',voteWon:'投票结果：{m}',support:'支援 {t} → +能量',fallen:'出局 · 发送 + 来支援',mods:{normal:'普通回合',powers:'能量全开',push:'击退 ×1.5',damage:'伤害 +60%',speed:'加速'},title:'留下来的理由',hypeOpt:'全员点赞条',hypeGoalOpt:'点赞目标',voteOpt:'大厅投票',topOpt:'今晚排行',crownOpt:'冠军王冠与连胜',resetTop:'重置今晚排行'},
            ja:{top:'今夜のトップ',pts:'pt',place:'今夜のトップ：{n}位 · {p}pt',dethrone:'が{c}を倒した！+300',streak:'連勝 ×{n}',hype:'タップタップ',hypeGoal:'→ パワーの雨',hypeEvent:'パワーの雨！',hypeFx:'エネルギー満タン！',vote:'チャットで投票：1 か 2',voteWon:'投票結果：{m}',support:'が{t}を応援 → +エネルギー',fallen:'脱落 · + で応援',mods:{normal:'通常ラウンド',powers:'パワー全開',push:'ふっとび ×1.5',damage:'ダメージ +60%',speed:'ターボ'},title:'残る理由',hypeOpt:'みんなのタップバー',hypeGoalOpt:'タップ目標',voteOpt:'ロビー投票',topOpt:'今夜のトップ',crownOpt:'王者の冠と連勝',resetTop:'今夜のトップをリセット'},
            pt:{top:'TOP DA NOITE',pts:'pts',place:'Top da noite: #{n} · {p} pts',dethrone:'destronou {c}! +300',streak:'SEQUÊNCIA ×{n}',hype:'TOQUE TOQUE',hypeGoal:'→ CHUVA DE PODERES',hypeEvent:'CHUVA DE PODERES!',hypeFx:'energia cheia!',vote:'VOTE NO CHAT: escreva 1 ou 2',voteWon:'Venceu a votação: {m}',support:'apoia {t} → +energia',fallen:'fora · escreva + para ajudar',mods:{normal:'Rodada normal',powers:'Poder total',push:'Empurrões ×1.5',damage:'Golpes +60%',speed:'Turbo'},title:'Motivos para ficar',hypeOpt:'Barra de toques coletiva',hypeGoalOpt:'Meta de toques',voteOpt:'Votação no lobby',topOpt:'Top da noite',crownOpt:'Coroa e sequência do campeão',resetTop:'Reiniciar Top da noite'},
            it:{top:'TOP DELLA SERATA',pts:'pt',place:'Top della serata: #{n} · {p} pt',dethrone:'ha detronizzato {c}! +300',streak:'SERIE ×{n}',hype:'TAP TAP',hypeGoal:'→ PIOGGIA DI POTERI',hypeEvent:'PIOGGIA DI POTERI!',hypeFx:'energia piena!',vote:'VOTA IN CHAT: scrivi 1 o 2',voteWon:'Ha vinto il voto: {m}',support:'sostiene {t} → +energia',fallen:'fuori · scrivi + per aiutare',mods:{normal:'Round normale',powers:'Poteri al massimo',push:'Spinte ×1.5',damage:'Colpi +60%',speed:'Turbo'},title:'Motivi per restare',hypeOpt:'Barra tap collettiva',hypeGoalOpt:'Obiettivo tap',voteOpt:'Voto nella lobby',topOpt:'Top della serata',crownOpt:'Corona e serie del campione',resetTop:'Azzera Top della serata'}
        });
        function arenaStayText(key,vars=null){
            let text=(ARENA_STAY_COPY[currentLanguage]||ARENA_STAY_COPY.es)[key];
            if(vars)for(const [k,v] of Object.entries(vars))text=text.replace('{'+k+'}',String(v));
            return text;
        }
        function arenaFormatPoints(n){return Math.round(n).toLocaleString(currentLanguage==='zh'?'zh-CN':currentLanguage);}

        // --- Round modifiers: chosen by lobby vote, applied for one round, never saved ---
        const ARENA_ROUND_MODS=Object.freeze({
            normal:{icon:'⚖',damage:1,knockback:1,energyRegen:1,movement:1,startEnergy:null},
            powers:{icon:'⚡',damage:1,knockback:1,energyRegen:2.2,movement:1,startEnergy:60},
            push:{icon:'🌪',damage:1,knockback:1.5,energyRegen:1,movement:1,startEnergy:null},
            damage:{icon:'💥',damage:1.6,knockback:1,energyRegen:1,movement:1,startEnergy:null},
            speed:{icon:'💨',damage:1,knockback:1,energyRegen:1,movement:1.35,startEnergy:null}
        });
        const ARENA_VOTE_PAIRS=Object.freeze([['powers','push'],['damage','speed'],['push','damage'],['speed','powers'],['powers','damage'],['push','speed']]);
        let arenaRoundModKey='normal';
        const arenaVote={options:['powers','push'],counts:[0,0],voters:new Map(),pairIndex:0};
        function prepareArenaVote(){
            arenaVote.pairIndex=(arenaVote.pairIndex+1)%ARENA_VOTE_PAIRS.length;
            arenaVote.options=[...ARENA_VOTE_PAIRS[arenaVote.pairIndex]];
            arenaVote.counts=[0,0];arenaVote.voters.clear();renderArenaLobbyExtras();
        }
        function registerArenaVote(identity,choice){
            if(!arenaEngage.vote||gameState!=='LOBBY'||(choice!==0&&choice!==1))return false;
            const previous=arenaVote.voters.get(identity);
            if(previous===choice)return true;
            if(previous!=null)arenaVote.counts[previous]--;else bumpArenaReport('votes');
            arenaVote.voters.set(identity,choice);arenaVote.counts[choice]++;
            renderArenaLobbyExtras();return true;
        }
        function applyArenaVoteResult(){
            const [a,b]=arenaVote.counts;
            arenaRoundModKey=!arenaEngage.vote||a+b===0?'normal':arenaVote.options[b>a?1:0];
            arenaRoundMod=ARENA_ROUND_MODS[arenaRoundModKey];
            if(arenaRoundModKey!=='normal'){
                if(arenaRoundMod.startEnergy!=null)for(const f of fighters)if(!f.eliminated)f.energy=Math.max(f.energy,arenaRoundMod.startEnergy);
                const name=arenaRoundMod.icon+' '+arenaStayText('mods')[arenaRoundModKey];
                pushArenaTicker({icon:'🗳',name:'',text:arenaStayText('voteWon',{m:name}),priority:3,tone:'vote',ms:4600});
            }
        }
        function resetArenaRoundMod(){arenaRoundMod=ARENA_ROUND_MODS.normal;arenaRoundModKey='normal';}

        // --- Top of the night (this LIVE session, real viewers only) ---
        const ARENA_SESSION_KEY='arenaLiveSessionTopV1',ARENA_SESSION_HOURS=12;
        const ARENA_REPORT_COUNTERS=['chats','taps','gifts','shares','follows','subs','supports','votes','rejoins','rounds','lobbySeconds','victorySeconds','activeMinutes','rankUps','surprises'];
        function newArenaReport(){return {counts:Object.fromEntries(ARENA_REPORT_COUNTERS.map(key=>[key,0])),members:new Set()};}
        const arenaSession={startedAt:Date.now(),players:new Map(),champion:null,teams:{red:0,blue:0},teamOf:new Map(),season:{number:1,round:0,champion:null},report:newArenaReport()};
        function loadArenaSession(){
            try{
                const saved=JSON.parse(localStorage.getItem(ARENA_SESSION_KEY)||'null');
                if(!saved||Date.now()-Number(saved.startedAt)>ARENA_SESSION_HOURS*3600e3)return;
                arenaSession.startedAt=Number(saved.startedAt);
                for(const row of Array.isArray(saved.players)?saved.players.slice(0,300):[]){
                    if(!row||typeof row.id!=='string'||typeof row.name!=='string')continue;
                    arenaSession.players.set(row.id,{name:row.name.slice(0,25),points:Math.max(0,Number(row.points)||0),kos:Math.max(0,Number(row.kos)||0),wins:Math.max(0,Number(row.wins)||0),rounds:Math.max(0,Number(row.rounds)||0),bestStreak:Math.max(0,Number(row.bestStreak)||0),season:Math.max(0,Number(row.season)||0)});
                }
                const num=v=>Math.max(0,Number(v)||0);
                if(saved.teams)arenaSession.teams={red:num(saved.teams.red),blue:num(saved.teams.blue)};
                for(const [id,team] of Array.isArray(saved.teamOf)?saved.teamOf.slice(0,2000):[])if(typeof id==='string'&&(team==='red'||team==='blue'))arenaSession.teamOf.set(id,team);
                if(saved.season)arenaSession.season={number:Math.max(1,num(saved.season.number)||1),round:num(saved.season.round),
                    champion:saved.season.champion&&typeof saved.season.champion.name==='string'?{name:saved.season.champion.name.slice(0,25),points:num(saved.season.champion.points),number:num(saved.season.champion.number)}:null};
                if(saved.report?.counts)for(const key of ARENA_REPORT_COUNTERS)arenaSession.report.counts[key]=num(saved.report.counts[key]);
                for(const id of Array.isArray(saved.report?.members)?saved.report.members.slice(0,5000):[])if(typeof id==='string')arenaSession.report.members.add(id);
                if(saved.champion&&typeof saved.champion.id==='string')arenaSession.champion={id:saved.champion.id,name:String(saved.champion.name||'').slice(0,25),streak:Math.max(1,Number(saved.champion.streak)||1)};
            }catch(_e){/* A broken record starts a fresh night. */}
        }
        function saveArenaSession(){
            try{localStorage.setItem(ARENA_SESSION_KEY,JSON.stringify({startedAt:arenaSession.startedAt,champion:arenaSession.champion,
                players:[...arenaSession.players].sort((a,b)=>b[1].points-a[1].points).slice(0,300).map(([id,row])=>({id,...row})),
                teams:arenaSession.teams,teamOf:[...arenaSession.teamOf].slice(-2000),season:arenaSession.season,
                report:{counts:arenaSession.report.counts,members:[...arenaSession.report.members].slice(0,5000)}}));}catch(_e){/* storage may be blocked */}
        }
        function resetArenaSession(){
            arenaSession.startedAt=Date.now();arenaSession.players.clear();arenaSession.champion=null;arenaActivity.clear();
            arenaSession.teams={red:0,blue:0};arenaSession.teamOf.clear();arenaSession.season={number:1,round:0,champion:null};arenaSession.report=newArenaReport();
            for(const f of fighters)delete f.team;
            arenaHype.value=0;arenaHype.goal=arenaEngage.hypeGoal;arenaHype.fired=0;
            saveArenaSession();renderArenaLobbyExtras();renderArenaHypeBar();renderArenaCommunityHud();
        }
        function arenaSessionRow(f){
            if(!f||arenaFighterIsBot(f))return null;
            const id=viewerIdentityKey(f.name,f.platformKey);let row=arenaSession.players.get(id);
            if(!row){row={name:getFighterDisplayName(f),points:0,kos:0,wins:0,rounds:0,bestStreak:0,season:0};arenaSession.players.set(id,row);}
            return row;
        }
        function addArenaSessionPoints(f,points,field=null){
            if(!arenaEngage.top)return;
            const row=arenaSessionRow(f);if(!row)return;
            const gained=Math.round(points*arenaSeasonMultiplier());
            row.points+=gained;row.season=(row.season||0)+gained;if(field)row[field]++;
        }
        function arenaSessionRanking(){return [...arenaSession.players.values()].filter(row=>row.points>0).sort((a,b)=>b.points-a.points||b.wins-a.wins||b.kos-a.kos);}
        function arenaIsChampion(f){return !!f&&!!arenaSession.champion&&viewerIdentityKey(f.name,f.platformKey)===arenaSession.champion.id;}

        // --- v0.53 · Every active minute pays: rank, 🔥 streak and a small surprise ---
        // A minute counts when the viewer comments, writes a letter or taps inside it.
        // Rewards come only from taking part, never from gifts, and stay smaller than any gift.
        const ARENA_ACTIVE_MINUTE_MS=60000,ARENA_STREAK_GAP_MS=125000,ARENA_ACTIVITY_LIMIT=5000;
        const ARENA_RANKS=Object.freeze([{min:0,icon:''},{min:2,icon:'🥉'},{min:5,icon:'🥈'},{min:10,icon:'🥇'},{min:20,icon:'👑'}]);
        const ARENA_SURPRISES=Object.freeze(['shield','power','heal','star']);
        const ARENA_SURPRISE_ICONS=Object.freeze({shield:'🛡️',power:'⚡',heal:'💚',star:'⭐'});
        const ARENA_PROGRESS_COPY=Object.freeze({
            es:{ranks:['Novato','Bronce','Plata','Oro','Leyenda'],rankUp:'sube a {r}',minute:'{n} min activo',surprise:{shield:'Escudo',power:'Poder +35%',heal:'Vida',star:'En el foco'},nextRound:'premio en la próxima ronda',lobbyHint:'🔥 Cada minuto activo: premio sorpresa y subes de rango',ranksOpt:'Rangos, racha y premio por minuto activo'},
            en:{ranks:['Rookie','Bronze','Silver','Gold','Legend'],rankUp:'reaches {r}',minute:'{n} active min',surprise:{shield:'Shield',power:'Power +35%',heal:'Health',star:'Spotlight'},nextRound:'reward next round',lobbyHint:'🔥 Every active minute: surprise reward and a higher rank',ranksOpt:'Ranks, streak and reward per active minute'},
            fr:{ranks:['Novice','Bronze','Argent','Or','Légende'],rankUp:'passe {r}',minute:'{n} min actif',surprise:{shield:'Bouclier',power:'Pouvoir +35%',heal:'Vie',star:'Projecteur'},nextRound:'bonus à la prochaine manche',lobbyHint:'🔥 Chaque minute active : bonus surprise et rang supérieur',ranksOpt:'Rangs, série et bonus par minute active'},
            de:{ranks:['Neuling','Bronze','Silber','Gold','Legende'],rankUp:'steigt auf: {r}',minute:'{n} aktive Min.',surprise:{shield:'Schild',power:'Kraft +35%',heal:'Leben',star:'Rampenlicht'},nextRound:'Bonus in der nächsten Runde',lobbyHint:'🔥 Jede aktive Minute: Überraschungsbonus und höherer Rang',ranksOpt:'Ränge, Serie und Bonus pro aktiver Minute'},
            zh:{ranks:['新手','青铜','白银','黄金','传奇'],rankUp:'晋升为{r}',minute:'活跃{n}分钟',surprise:{shield:'护盾',power:'能量+35%',heal:'生命',star:'聚光灯'},nextRound:'下一轮获得奖励',lobbyHint:'🔥 每活跃一分钟：惊喜奖励并提升段位',ranksOpt:'段位、连续活跃与每分钟奖励'},
            ja:{ranks:['ルーキー','ブロンズ','シルバー','ゴールド','レジェンド'],rankUp:'{r}に昇格',minute:'アクティブ{n}分',surprise:{shield:'シールド',power:'パワー+35%',heal:'回復',star:'スポットライト'},nextRound:'次のラウンドで報酬',lobbyHint:'🔥 アクティブ1分ごと：サプライズ報酬とランクアップ',ranksOpt:'ランク・連続記録・1分ごとの報酬'},
            pt:{ranks:['Novato','Bronze','Prata','Ouro','Lenda'],rankUp:'sobe para {r}',minute:'{n} min ativo',surprise:{shield:'Escudo',power:'Poder +35%',heal:'Vida',star:'Holofote'},nextRound:'prêmio na próxima rodada',lobbyHint:'🔥 Cada minuto ativo: prêmio surpresa e sobe de nível',ranksOpt:'Níveis, sequência e prêmio por minuto ativo'},
            it:{ranks:['Novizio','Bronzo','Argento','Oro','Leggenda'],rankUp:'sale a {r}',minute:'{n} min attivo',surprise:{shield:'Scudo',power:'Potere +35%',heal:'Vita',star:'Riflettori'},nextRound:'premio al prossimo round',lobbyHint:'🔥 Ogni minuto attivo: premio sorpresa e grado più alto',ranksOpt:'Gradi, serie e premio per minuto attivo'}
        });
        const arenaActivity=new Map();
        const arenaIdentityCache=new WeakMap();
        function arenaProgressText(key,vars=null){
            let text=(ARENA_PROGRESS_COPY[currentLanguage]||ARENA_PROGRESS_COPY.es)[key];
            if(vars&&typeof text==='string')for(const [k,v] of Object.entries(vars))text=text.replace('{'+k+'}',String(v));
            return text;
        }
        function arenaRankIndex(minutes){
            let index=0;const n=Math.max(0,Number(minutes)||0);
            for(let i=0;i<ARENA_RANKS.length;i++)if(n>=ARENA_RANKS[i].min)index=i;
            return index;
        }
        function arenaRankName(index){return (arenaProgressText('ranks')||[])[index]||'';}
        // v0.56 · Skins come with rank: Novato wears skin 1, Bronce unlocks 2, Plata 3,
        // Oro and Leyenda 4. The newest unlocked skin is worn automatically.
        const ARENA_SKIN_COUNT=4;
        function arenaSkinForRank(index){return Math.max(0,Math.min(ARENA_SKIN_COUNT-1,Math.floor(Number(index)||0)));}
        // v0.58: the phone game lets the player pick one of the 4 looks of their class.
        // Desktop never changes it, so Prota keeps the first look there.
        let arenaProtaSkin=0;
        function arenaFighterSkin(f){
            if(f&&f.isStreamer)return arenaProtaSkin;
            if(f&&f.netSkin!=null)return f.netSkin; // v1.00 · a friend's chosen colour in a shared fight
            const cast=arenaBotProfile(f);if(cast&&cast.classKey===f.archetypeKey)return cast.skin; // v1.13 · each bot is the fighter of its name
            if(!f||!arenaEngage.ranks)return 0;
            const profile=viewerProfiles.get(arenaFighterIdentity(f));
            return arenaSkinForRank(arenaRankIndex(profile?.minutes));
        }
        // v0.63 · Outfits: every fighter has its classic look (0) and 4 outfits (1-4).
        // In the LIVE a gift dresses the sender for the rest of the night: Chispa gives
        // outfit 1, Poder 2, Furia 3 and Leyenda 4. A bigger gift moves up, a smaller
        // one never takes an outfit away, and nothing is saved after the page closes.
        // On the phone the player picks the outfit for Prota.
        const ARENA_LOOK_COUNT=4,ARENA_NIGHT_LOOK_LIMIT=2000;
        const arenaNightLooks=new Map();
        let arenaProtaLook=0;
        function arenaFighterLook(f){
            if(!f)return 0;
            if(f.isStreamer)return arenaProtaLook;
            if(f.netLook!=null)return f.netLook;
            const night=arenaNightLooks.get(arenaFighterIdentity(f))||0;if(night)return night;
            const cast=arenaBotProfile(f);return cast&&cast.classKey===f.archetypeKey?cast.look:0;
        }
        function giveArenaNightLook(f,giftTier){
            const tier=Math.max(0,Math.min(ARENA_LOOK_COUNT,Math.floor(Number(giftTier)||0)));
            if(!f||f.isStreamer||!tier)return false;
            const id=arenaFighterIdentity(f),before=arenaNightLooks.get(id)||0;
            if(tier<=before)return false;
            arenaNightLooks.delete(id);arenaNightLooks.set(id,tier);
            while(arenaNightLooks.size>ARENA_NIGHT_LOOK_LIMIT){const oldest=arenaNightLooks.keys().next().value;if(oldest===undefined||oldest===id)break;arenaNightLooks.delete(oldest);}
            return true;
        }
        function arenaFighterIdentity(f){
            let id=arenaIdentityCache.get(f);
            if(!id){id=viewerIdentityKey(f.name,f.platformKey||'tiktok');arenaIdentityCache.set(f,id);}
            return id;
        }
        function arenaStreakIsLive(row,now=Date.now()){return !!row&&row.streak>0&&now-row.lastActiveAt<=ARENA_STREAK_GAP_MS;}
        function arenaActiveStreakCount(now=Date.now()){let n=0;for(const row of arenaActivity.values())if(arenaStreakIsLive(row,now))n++;return n;}
        function arenaProgressBadge(f){
            if(!arenaEngage.ranks||!f)return '';
            const id=arenaFighterIdentity(f);
            const icon=ARENA_RANKS[arenaRankIndex(viewerProfiles.get(id)?.minutes)].icon;
            const row=arenaActivity.get(id);
            const streak=arenaStreakIsLive(row)&&row.streak>=2?'🔥'+row.streak:'';
            return icon+streak;
        }
        function noteArenaActivity(username,platformKey='tiktok',now=Date.now()){
            if(!arenaEngage.ranks||typeof username!=='string')return null;
            const name=normalizeChatUsername(username);
            if(!name||isBuiltInSpectatorBot(name))return null;
            const platform=Object.hasOwn(PLATFORMS,platformKey)?platformKey:'tiktok';
            const id=viewerIdentityKey(name,platform);
            let row=arenaActivity.get(id);
            if(!row){
                // The first action starts this viewer's clock; the first reward comes one minute later.
                row={name,platformKey:platform,lastActiveAt:now,lastCreditAt:now,streak:0,pending:null};
                arenaActivity.set(id,row);
                while(arenaActivity.size>ARENA_ACTIVITY_LIMIT){const oldest=arenaActivity.keys().next().value;if(oldest===undefined||oldest===id)break;arenaActivity.delete(oldest);}
                return {credited:false,row};
            }
            if(now-row.lastActiveAt>ARENA_STREAK_GAP_MS){row.streak=0;row.lastCreditAt=now;}
            row.lastActiveAt=now;
            if(row.pending&&gameState==='COMBAT')applyArenaSurprise(fighters.find(other=>!other.eliminated&&arenaFighterIdentity(other)===id)||null,row);
            if(now-row.lastCreditAt<ARENA_ACTIVE_MINUTE_MS)return {credited:false,row};
            row.lastCreditAt=now;row.streak++;
            creditArenaActiveMinute(id,row);
            return {credited:true,row};
        }
        function creditArenaActiveMinute(id,row){
            const profile=viewerProfiles.get(id)||rememberViewerProfile(row.name,row.platformKey);
            if(!profile)return;
            const before=arenaRankIndex(profile.minutes);
            profile.minutes=Math.min(ARENA_MAX_ACTIVE_MINUTES,(Number(profile.minutes)||0)+1);
            persistViewerProfiles();
            bumpArenaReport('activeMinutes');
            const after=arenaRankIndex(profile.minutes);
            const f=fighters.find(other=>!other.eliminated&&arenaFighterIdentity(other)===id)||null;
            if(after>before){
                bumpArenaReport('rankUps');playSound('rankup');
                const rank=ARENA_RANKS[after];
                pushArenaTicker({icon:rank.icon||'⬆',name:f?getFighterDisplayName(f):row.name,text:arenaProgressText('rankUp',{r:arenaRankName(after)}),priority:3,tone:'gift',ms:4200});
                if(f){spawnFloatingText(f.x,f.y-70,rank.icon+' '+arenaRankName(after).toLocaleUpperCase(),'#ffd23f',17,'notice');arenaSpotlight(f,150);}
            }
            row.pending=ARENA_SURPRISES[Math.floor(arenaRandom()*ARENA_SURPRISES.length)];
            if(!applyArenaSurprise(f,row)&&f)spawnFloatingText(f.x,f.y-52,'🔥'+row.streak+' · 🎁 '+arenaProgressText('nextRound'),'#fdba74',13,'notice');
        }
        // Each surprise is smaller than the smallest gift, so gifts stay the strongest boost.
        function applyArenaSurprise(f,row){
            if(!row?.pending||!f||f.eliminated||gameState!=='COMBAT'||koSequenceActive)return false;
            const kind=row.pending;row.pending=null;
            if(kind==='shield'){f.shieldTimer=Math.max(f.shieldTimer,360);f.shieldHP=Math.min(180,(f.shieldHP||0)+25);}
            else if(kind==='power'){f.energy=Math.min(100,(Number(f.energy)||0)+35);}
            else if(kind==='heal'){f.hp=Math.min(f.maxHp,f.hp+Math.round(f.maxHp*0.1));}
            else if(kind==='star'){arenaFocusCamera(f,150);}
            bumpArenaReport('surprises');playSound('surprise');
            spawnFloatingText(f.x,f.y-52,'🔥'+row.streak+' · '+ARENA_SURPRISE_ICONS[kind]+' '+(arenaProgressText('surprise')||{})[kind],'#ffd23f',14,'notice');
            arenaSpotlight(f,kind==='star'?300:90);
            return true;
        }
        function applyArenaPendingSurprises(){
            if(!arenaEngage.ranks)return 0;
            let applied=0;
            for(const f of fighters){
                if(f.eliminated||f.isStreamer||arenaFighterIsBot(f))continue;
                const row=arenaActivity.get(arenaFighterIdentity(f));
                if(row?.pending&&applyArenaSurprise(f,row))applied++;
            }
            return applied;
        }

        // --- Shared tap bar: the whole room fills it; when full, everyone gets a power rain ---
        const arenaHype={value:0,goal:300,fired:0};
        function addArenaHype(amount){
            if(!arenaEngage.hype||!(amount>0)||!['LOBBY','COMBAT'].includes(gameState))return;
            arenaHype.value=Math.min(arenaHype.goal,arenaHype.value+amount);
            if(arenaHype.value>=arenaHype.goal&&gameState==='COMBAT'&&!koSequenceActive)fireArenaHype();
            renderArenaHypeBar();
        }
        function fireArenaHype(){
            arenaHype.fired++;arenaHype.value=0;
            arenaHype.goal=Math.min(5000,Math.round(arenaHype.goal*1.25/10)*10);
            for(const f of fighters)if(!f.eliminated){f.energy=100;if(f.joinedByTikTok)arenaSpotlight(f,120);}
            const alive=fighters.filter(f=>!f.eliminated);
            const leader=alive.find(arenaIsChampion)||alive.slice().sort((a,b)=>b.kills-a.kills||b.damageDealt-a.damageDealt)[0];
            if(leader&&alive.length>1){
                for(let i=0;i<3;i++)addActiveEffect({type:'lightning',x:leader.x+(i-1)*18,y:leader.y,timer:23+i*6,maxTimer:23+i*6});
                // The crowd hurts the leader but never decides a K.O.
                const hit=Math.min(Math.max(0,leader.hp-1),Math.round(leader.maxHp*.12));
                leader.hp-=hit;if(hit>0)spawnFloatingText(leader.x,leader.y-40,'-'+hit,'#ffd23f',16);
            }
            screenShake=Math.max(screenShake,14);playSound('hype');
            pushArenaTicker({icon:'🌩',name:arenaStayText('hypeEvent'),text:arenaStayText('hypeFx'),priority:5,tone:'hype',ms:5200});
            renderArenaHypeBar();
        }
        function renderArenaHypeBar(){
            const visible=arenaEngage.hype&&['LOBBY','COMBAT'].includes(gameState);
            const pct=Math.round(arenaHype.value/arenaHype.goal*100);
            const key=[visible,pct,arenaHype.value,arenaHype.goal,currentLanguage].join('|');
            for(const sfx of ['16','9']){
                const bar=document.getElementById('arenaHypeBar'+sfx);if(!bar)continue;
                if(bar.hidden===visible)bar.hidden=!visible;
                if(!visible||bar.dataset.key===key)continue;bar.dataset.key=key;
                let fill=bar.querySelector('.arena-hype-fill'),label=bar.querySelector('.arena-hype-label');
                if(!fill){fill=document.createElement('div');fill.className='arena-hype-fill';label=document.createElement('div');label.className='arena-hype-label';bar.append(fill,label);}
                fill.style.width=pct+'%';
                label.textContent='❤️ '+arenaStayText('hype')+' '+arenaHype.value+'/'+arenaHype.goal+' '+arenaStayText('hypeGoal');
            }
        }

        // --- Champion: crown + streak; KO'ing the champion pays a bonus ---
        function recordArenaWinner(winner){
            if(!winner)return;
            const id=viewerIdentityKey(winner.name,winner.platformKey);
            arenaSession.champion=arenaSession.champion?.id===id?{...arenaSession.champion,streak:arenaSession.champion.streak+1}:{id,name:getFighterDisplayName(winner),streak:1};
            const row=arenaSessionRow(winner);
            if(row&&arenaEngage.top){const gained=Math.round(500*arenaSeasonMultiplier());row.points+=gained;row.season=(row.season||0)+gained;row.wins++;row.bestStreak=Math.max(row.bestStreak,arenaSession.champion.streak);}
            const teamGain=addArenaTeamPoints(winner,500);
            if(teamGain){const team=ensureArenaTeam(winner);pushArenaTicker({icon:ARENA_TEAM_STYLE[team].icon,name:'',text:arenaCommunityText('teamWin',{p:arenaFormatPoints(teamGain),t:arenaCommunityText(team)}),priority:3,tone:'team-'+team,ms:4200});}
            closeArenaSeasonIfFinal();
            saveArenaSession();renderArenaCommunityHud();
        }
        function recordArenaKO(victim,killer){
            if(!killer||killer.id===victim.id)return;
            addArenaSessionPoints(killer,100,'kos');addArenaTeamPoints(killer,100);
            if(arenaEngage.crown&&arenaIsChampion(victim)){
                addArenaSessionPoints(killer,300);addArenaTeamPoints(killer,300);
                arenaSpotlight(killer,200);arenaFocusCamera(killer,150);
                pushArenaTicker({icon:'👑',name:getFighterDisplayName(killer),text:arenaStayText('dethrone',{c:getFighterDisplayName(victim)}),priority:4,tone:'gift',ms:5200});
            }
            renderArenaCommunityHud();
        }
        function drawArenaChampionCrown(targetCtx,bounds,camZoom){
            if(!arenaEngage.crown||!arenaSession.champion||gameState!=='COMBAT')return;
            const f=fighters.find(x=>!x.eliminated&&arenaIsChampion(x));
            if(!f)return;
            const x=f.x,y=f.y-Math.max(0,f.z||0)+(f.fallDrop||0);
            if(!ArenaRender.intersects(bounds,x,y,240))return;
            const portrait=targetCtx===ctx9,size=(portrait?22:16)/camZoom;
            // v0.63: sit the crown (and its streak) above the name plate, never on top of the name.
            const headTop=typeof ArenaRender?.pixelFighterHeadroom==='function'
                ?y+f.radius-ArenaRender.pixelFighterHeadroom(f.archetypeKey,f.radius,typeof arenaFighterSkin==='function'?arenaFighterSkin(f):0,typeof arenaFighterLook==='function'?arenaFighterLook(f):0)
                :y-f.radius;
            const plateTop=headTop-(portrait?24:22)-(portrait?12:9)-4;
            const streakShown=arenaSession.champion.streak>1;
            const top=Math.min(y-f.radius-size*(f.spotlightUntil>arenaSimulationTick?3.9:2.6),plateTop-3/camZoom-(streakShown?size*.6:0));
            targetCtx.save();targetCtx.textAlign='center';targetCtx.textBaseline='alphabetic';
            targetCtx.font=`${size}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
            targetCtx.fillText('👑',x,top);
            if(arenaSession.champion.streak>1){
                const label=arenaStayText('streak',{n:arenaSession.champion.streak});
                targetCtx.font=`900 ${size*.5}px Inter, sans-serif`;targetCtx.lineWidth=3/camZoom;targetCtx.strokeStyle='#1a0b2e';
                targetCtx.strokeText(label,x,top+size*.55);targetCtx.fillStyle='#ffd23f';targetCtx.fillText(label,x,top+size*.55);
            }
            targetCtx.restore();
        }

        // --- !apoyo @name: fallen viewers keep playing by backing a living fighter ---
        const ARENA_SUPPORT_PATTERN=/^!(?:apoyo|apoio|support|soutien|unterstuetzen|unterstützen|supporto|支援|応援)\s+@?([a-zA-Z0-9_.-]{1,24})\s*$/i;
        const arenaSupportCooldown=new Map();
        function handleArenaSupportCommand(username,platformKey,text){
            const raw=String(text).trim(),quick=raw==='+';
            const match=quick?null:raw.match(ARENA_SUPPORT_PATTERN);if(!quick&&!match)return null;
            if(gameState!=='COMBAT'||koSequenceActive)return false;
            const identity=viewerIdentityKey(username,platformKey);
            if(fighters.some(f=>!f.eliminated&&viewerIdentityKey(f.name,f.platformKey)===identity))return false;
            const wanted=quick?'':('@'+match[1]).toLocaleLowerCase();
            const target=quick?pickArenaQuickSupportTarget(identity):fighters.find(f=>!f.eliminated&&f.name.toLocaleLowerCase()===wanted);
            if(!target)return false;
            const now=Date.now();if(now-(arenaSupportCooldown.get(identity)||0)<8000)return false;
            arenaSupportCooldown.set(identity,now);
            if(arenaSupportCooldown.size>500)arenaSupportCooldown.delete(arenaSupportCooldown.keys().next().value);
            target.energy=Math.min(100,target.energy+15);target.hp=Math.min(target.maxHp,target.hp+Math.round(target.maxHp*.04));
            arenaSpotlight(target,90);spawnParticle(target.x,target.y,'#bef264',2.4,18,0.05);
            if(arenaEngage.top){const row=arenaSession.players.get(identity);if(row){row.points+=10;row.season=(row.season||0)+10;}}
            bumpArenaReport('supports');
            pushArenaTicker({icon:'💪',name:normalizeChatUsername(username),text:arenaStayText('support',{t:getFighterDisplayName(target)}),priority:1,tone:'follow',ms:3200});
            return true;
        }
        // "+" backs the living fighter with the lowest health: on the viewer's side when sides are on.
        function pickArenaQuickSupportTarget(identity){
            const alive=fighters.filter(f=>!f.eliminated&&f.hp>0);
            const side=arenaEngage.teams?arenaSession.teamOf.get(identity):null;
            const own=side?alive.filter(f=>ensureArenaTeam(f)===side):[];
            const pool=own.length?own:alive;
            let best=null;
            for(const f of pool){if(!best||f.hp/f.maxHp<best.hp/best.maxHp)best=f;}
            return best;
        }
        function announceArenaFallen(victim){
            if(!victim||arenaFighterIsBot(victim)||victim.isStreamer)return;
            pushArenaTicker({icon:'💀',name:getFighterDisplayName(victim),text:arenaStayText('fallen'),priority:0,tone:'welcome',ms:4200});
        }

        // --- Lobby card extras: vote + Top of the night; victory card: your place ---
        function renderArenaLobbyExtras(){
            const ranking=arenaEngage.top?arenaSessionRanking().slice(0,3):[];
            const mods=arenaStayText('mods'),pts=arenaStayText('pts');
            for(const sfx of ['16','9']){
                const card=document.querySelector('#lobbyOverlay'+sfx+' .arena-onboarding-card');if(!card)continue;
                let extras=card.querySelector('.arena-lobby-extras');
                if(!extras){
                    extras=document.createElement('div');extras.className='arena-lobby-extras';
                    const v=document.createElement('div');v.className='arena-lobby-vote';const t=document.createElement('div');t.className='arena-session-top';
                    extras.append(v,t);card.insertBefore(extras,card.querySelector('.arena-onboarding-tools'));
                }
                const vote=extras.querySelector('.arena-lobby-vote'),top=extras.querySelector('.arena-session-top');
                let community=extras.querySelector('.arena-lobby-community');
                if(!community){community=document.createElement('div');community.className='arena-lobby-community';extras.prepend(community);}
                const line=arenaLobbyCommunityLine();
                community.hidden=!line.bits.length&&!line.champ;
                community.replaceChildren(...[...line.bits,line.champ].filter(Boolean).map((text,i)=>{const p=document.createElement('p');p.textContent=text;if(i===0&&arenaEngage.season)p.className='arena-community-season';return p;}));
                vote.hidden=!arenaEngage.vote;
                if(arenaEngage.vote){
                    const total=Math.max(1,arenaVote.counts[0]+arenaVote.counts[1]);
                    const head=document.createElement('p');head.className='arena-vote-head';head.textContent='🗳 '+arenaStayText('vote');
                    const row=document.createElement('div');row.className='arena-vote-options';
                    arenaVote.options.forEach((key,i)=>{
                        const opt=document.createElement('div');opt.className='arena-vote-option';
                        const bar=document.createElement('i');bar.style.width=Math.round(arenaVote.counts[i]/total*100)+'%';
                        const label=document.createElement('span');label.textContent=(i+1)+' · '+ARENA_ROUND_MODS[key].icon+' '+mods[key];
                        const count=document.createElement('b');count.textContent=String(arenaVote.counts[i]);
                        opt.append(bar,label,count);row.appendChild(opt);
                    });
                    vote.replaceChildren(head,row);
                }
                top.hidden=!ranking.length;
                card.classList.toggle('arena-has-extras',arenaEngage.vote||!!ranking.length||!community.hidden);
                if(ranking.length){
                    const head=document.createElement('p');head.className='arena-top-head';head.textContent='🏆 '+arenaStayText('top');
                    const list=document.createElement('ol');
                    ranking.forEach(row=>{const li=document.createElement('li');const name=document.createElement('span');name.textContent=row.name;
                        const score=document.createElement('b');score.textContent=arenaFormatPoints(row.points)+' '+pts;li.append(name,score);list.appendChild(li);});
                    top.replaceChildren(head,list);
                }
            }
        }
        function renderArenaVictorySession(winner){
            const ranking=arenaSessionRanking(),id=winner&&!arenaFighterIsBot(winner)?viewerIdentityKey(winner.name,winner.platformKey):null;
            const index=id?ranking.findIndex(row=>row===arenaSession.players.get(id)):-1;
            for(const sfx of ['16','9']){
                const identity=document.getElementById('victoryWinnerPlatform'+sfx);if(!identity)continue;
                let line=identity.parentNode.querySelector('.arena-victory-session');
                if(!line){line=document.createElement('div');line.className='arena-victory-session';identity.after(line);}
                const streak=arenaEngage.crown&&arenaSession.champion?.streak>1?' · 👑 '+arenaStayText('streak',{n:arenaSession.champion.streak}):'';
                // The season winner is announced on the alert strip and in the next lobby.
                line.hidden=!(arenaEngage.top&&index>=0)&&!streak;
                line.textContent=((arenaEngage.top&&index>=0?'🏆 '+arenaStayText('place',{n:index+1,p:arenaFormatPoints(ranking[index].points)}):'')+streak).replace(/^ · /,'');
            }
        }

        // --- Settings (Settings › Audience, under the phase 1 block) ---
        function refreshArenaStaySettings(){
            const host=document.getElementById('arenaStaySettings');if(!host)return;
            const copy=ARENA_STAY_COPY[currentLanguage]||ARENA_STAY_COPY.es;
            host.querySelector('h4').textContent=copy.title;
            host.querySelectorAll('[data-engage-option]').forEach(input=>{
                const key=input.dataset.engageOption,label=input.closest('label')?.querySelector('span');
                const text=copy[{hype:'hypeOpt',hypeGoal:'hypeGoalOpt',vote:'voteOpt',top:'topOpt',crown:'crownOpt'}[key]];
                if(label&&label.textContent!==text)label.textContent=text;
                if(input.type==='checkbox')input.checked=!!arenaEngage[key];else if(document.activeElement!==input)input.value=String(arenaEngage[key]);
            });
            const reset=document.getElementById('arenaResetSessionTop');if(reset)reset.textContent='↺ '+copy.resetTop;
            refreshArenaCommunitySettings();
        }
        function installArenaStaySettings(){
            const phase1=document.getElementById('arenaEngageSettings');
            if(!phase1||document.getElementById('arenaStaySettings'))return;
            const box=document.createElement('div');box.id='arenaStaySettings';box.className='arena-engage-settings';
            box.appendChild(document.createElement('h4'));
            for(const key of ['top','crown','hype','vote']){
                const label=document.createElement('label');label.className='arena-engage-option';
                const input=document.createElement('input');input.type='checkbox';input.dataset.engageOption=key;input.id='arenaEngage_'+key;
                input.addEventListener('change',()=>setArenaEngageOption(key,input.checked));
                label.append(input,document.createElement('span'));box.appendChild(label);
            }
            const goal=document.createElement('label');goal.className='arena-engage-number';
            const input=document.createElement('input');input.type='number';input.min='50';input.max='5000';input.step='10';input.dataset.engageOption='hypeGoal';input.id='arenaEngage_hypeGoal';
            input.addEventListener('change',()=>setArenaEngageOption('hypeGoal',input.value));
            goal.append(document.createElement('span'),input);box.appendChild(goal);
            const reset=document.createElement('button');reset.type='button';reset.className='arena-engage-reset';reset.id='arenaResetSessionTop';
            reset.addEventListener('click',()=>resetArenaSession());box.appendChild(reset);
            phase1.after(box);refreshArenaStaySettings();
        }



        // ==================== LIVE ENGAGEMENT (v0.51 · fase 3) ====================
        // Community: two sides (Reds vs Blues) that score across rounds, a season of N
        // rounds with a double-points grand final, and a per-LIVE report to measure it.
        const ARENA_COMMUNITY_COPY=Object.freeze({
            es:{red:'Rojos',blue:'Azules',joinTeam:'se une a los {t}',teamWin:'+{p} para los {t}',round:'RONDA {r}/{n}',finalIn:'GRAN FINAL EN {n}',final:'GRAN FINAL · PUNTOS ×2',finalNext:'GRAN FINAL',season:'TEMPORADA {s}',seasonWin:'¡gana la temporada {s}! ({p} pts)',seasonChamp:'Campeón de temporada: {c}',teamsHint:'Bando: R rojo · A azul',title:'Comunidad y medición',teamsOpt:'Bandos: Rojos contra Azules',seasonOpt:'Temporada con gran final',seasonRounds:'Rondas por temporada',report:'Descargar informe del LIVE (CSV)',resetNight:'Reiniciar la noche (Top, temporada, bandos e informe)'},
            en:{red:'Reds',blue:'Blues',joinTeam:'joins the {t}',teamWin:'+{p} for the {t}',round:'ROUND {r}/{n}',finalIn:'GRAND FINAL IN {n}',final:'GRAND FINAL · POINTS ×2',finalNext:'GRAND FINAL',season:'SEASON {s}',seasonWin:'wins season {s}! ({p} pts)',seasonChamp:'Season champion: {c}',teamsHint:'Side: R red · A blue',title:'Community and measurement',teamsOpt:'Sides: Reds vs Blues',seasonOpt:'Season with a grand final',seasonRounds:'Rounds per season',report:'Download LIVE report (CSV)',resetNight:'Reset the night (Top, season, sides and report)'},
            fr:{red:'Rouges',blue:'Bleus',joinTeam:'rejoint les {t}',teamWin:'+{p} pour les {t}',round:'MANCHE {r}/{n}',finalIn:'GRANDE FINALE DANS {n}',final:'GRANDE FINALE · POINTS ×2',finalNext:'GRANDE FINALE',season:'SAISON {s}',seasonWin:'gagne la saison {s} ! ({p} pts)',seasonChamp:'Champion de la saison : {c}',teamsHint:'Camp : R rouge · A bleu',title:'Communauté et mesure',teamsOpt:'Camps : Rouges contre Bleus',seasonOpt:'Saison avec grande finale',seasonRounds:'Manches par saison',report:'Télécharger le rapport du LIVE (CSV)',resetNight:'Réinitialiser la soirée (top, saison, camps et rapport)'},
            de:{red:'Roten',blue:'Blauen',joinTeam:'tritt den {t} bei',teamWin:'+{p} für die {t}',round:'RUNDE {r}/{n}',finalIn:'GROSSES FINALE IN {n}',final:'GROSSES FINALE · PUNKTE ×2',finalNext:'GROSSES FINALE',season:'SAISON {s}',seasonWin:'gewinnt Saison {s}! ({p} Pkt.)',seasonChamp:'Saisonsieger: {c}',teamsHint:'Seite: R rot · A blau',title:'Community und Auswertung',teamsOpt:'Seiten: Rote gegen Blaue',seasonOpt:'Saison mit großem Finale',seasonRounds:'Runden pro Saison',report:'LIVE-Bericht herunterladen (CSV)',resetNight:'Abend zurücksetzen (Top, Saison, Seiten und Bericht)'},
            zh:{red:'红队',blue:'蓝队',joinTeam:'加入{t}',teamWin:'{t} +{p}',round:'第{r}/{n}轮',finalIn:'还有{n}轮决赛',final:'总决赛 · 积分×2',finalNext:'总决赛',season:'第{s}赛季',seasonWin:'赢得第{s}赛季！({p}分)',seasonChamp:'赛季冠军：{c}',teamsHint:'选边：R 红 · A 蓝',title:'社区与数据',teamsOpt:'阵营：红队对蓝队',seasonOpt:'带总决赛的赛季',seasonRounds:'每赛季轮数',report:'下载直播报告 (CSV)',resetNight:'重置今晚（排行、赛季、阵营和报告）'},
            ja:{red:'赤チーム',blue:'青チーム',joinTeam:'が{t}に参加',teamWin:'{t} +{p}',round:'ラウンド {r}/{n}',finalIn:'決勝まであと{n}',final:'グランドファイナル · ポイント×2',finalNext:'グランドファイナル',season:'シーズン{s}',seasonWin:'がシーズン{s}優勝！({p}pt)',seasonChamp:'シーズン王者：{c}',teamsHint:'チーム：R 赤 · A 青',title:'コミュニティと計測',teamsOpt:'チーム：赤 対 青',seasonOpt:'決勝つきシーズン',seasonRounds:'シーズンのラウンド数',report:'LIVEレポートをダウンロード (CSV)',resetNight:'今夜をリセット（トップ・シーズン・チーム・レポート）'},
            pt:{red:'Vermelhos',blue:'Azuis',joinTeam:'entra nos {t}',teamWin:'+{p} para os {t}',round:'RODADA {r}/{n}',finalIn:'GRANDE FINAL EM {n}',final:'GRANDE FINAL · PONTOS ×2',finalNext:'GRANDE FINAL',season:'TEMPORADA {s}',seasonWin:'vence a temporada {s}! ({p} pts)',seasonChamp:'Campeão da temporada: {c}',teamsHint:'Lado: R vermelho · A azul',title:'Comunidade e medição',teamsOpt:'Lados: Vermelhos contra Azuis',seasonOpt:'Temporada com grande final',seasonRounds:'Rodadas por temporada',report:'Baixar relatório da LIVE (CSV)',resetNight:'Reiniciar a noite (Top, temporada, lados e relatório)'},
            it:{red:'Rossi',blue:'Blu',joinTeam:'si unisce ai {t}',teamWin:'+{p} per i {t}',round:'ROUND {r}/{n}',finalIn:'GRANDE FINALE TRA {n}',final:'GRANDE FINALE · PUNTI ×2',finalNext:'GRANDE FINALE',season:'STAGIONE {s}',seasonWin:'vince la stagione {s}! ({p} pt)',seasonChamp:'Campione di stagione: {c}',teamsHint:'Lato: R rosso · A blu',title:'Comunità e misurazione',teamsOpt:'Lati: Rossi contro Blu',seasonOpt:'Stagione con grande finale',seasonRounds:'Round per stagione',report:'Scarica il report della LIVE (CSV)',resetNight:'Azzera la serata (Top, stagione, lati e report)'}
        });
        function arenaCommunityText(key,vars=null){
            let text=(ARENA_COMMUNITY_COPY[currentLanguage]||ARENA_COMMUNITY_COPY.es)[key];
            if(vars)for(const [k,v] of Object.entries(vars))text=text.replace('{'+k+'}',String(v));
            return text;
        }

        // --- Sides: scoring only (combat stays free-for-all). Real viewers keep their side all night. ---
        const ARENA_TEAM_STYLE=Object.freeze({red:{icon:'🔴',color:'#d9482b'},blue:{icon:'🔵',color:'#4f86c6'}});
        const ARENA_TEAM_PATTERN=/^(?:!(rojo|red|rouge|rot|vermelho|rosso|红|赤|azul|blue|bleu|blau|blu|蓝|青)|(r|a))\s*$/i;
        const ARENA_RED_WORDS=new Set(['rojo','red','rouge','rot','vermelho','rosso','红','赤','r']);
        function ensureArenaTeam(f){
            if(!arenaEngage.teams||!f)return null;
            if(f.team==='red'||f.team==='blue')return f.team;
            const chosen=arenaFighterIsBot(f)?null:arenaSession.teamOf.get(viewerIdentityKey(f.name,f.platformKey));
            if(chosen){f.team=chosen;return chosen;}
            let red=0,blue=0;for(const other of fighters)if(!other.eliminated){if(other.team==='red')red++;else if(other.team==='blue')blue++;}
            f.team=red<blue?'red':blue<red?'blue':(Number(f.id)||0)%2?'blue':'red';
            if(!arenaFighterIsBot(f))arenaSession.teamOf.set(viewerIdentityKey(f.name,f.platformKey),f.team);
            return f.team;
        }
        function handleArenaTeamCommand(username,platformKey,text){
            const match=String(text).trim().match(ARENA_TEAM_PATTERN);if(!match)return null;
            // With sides off, a bare "r" or "a" is an ordinary comment (it still joins the arena).
            if(!arenaEngage.teams)return match[2]?null:false;
            const team=ARENA_RED_WORDS.has((match[1]||match[2]).toLocaleLowerCase())?'red':'blue';
            const identity=viewerIdentityKey(username,platformKey);
            const changed=arenaSession.teamOf.get(identity)!==team;
            arenaSession.teamOf.set(identity,team);
            let fighter=fighters.find(f=>!f.eliminated&&viewerIdentityKey(f.name,f.platformKey)===identity);
            // Mid-fight switches wait for the next round so colours never flip during a brawl.
            if(fighter&&gameState!=='COMBAT')fighter.team=team;
            if(!fighter&&['LOBBY','COMBAT'].includes(gameState)){
                fighter=addOrBoostFighter(username,platformKey,false,null,true);
                if(fighter&&!fighter.eliminated){fighter.team=team;announceArenaJoin(fighter);}
            }
            if(changed){
                const style=ARENA_TEAM_STYLE[team];
                pushArenaTicker({icon:style.icon,name:normalizeChatUsername(username),text:arenaCommunityText('joinTeam',{t:arenaCommunityText(team)}),priority:0,tone:'team-'+team,ms:3200});
            }
            if(fighter)arenaSpotlight(fighter,90);
            renderArenaCommunityHud();return true;
        }
        function addArenaTeamPoints(f,points){
            if(!arenaEngage.teams||!f)return 0;
            const team=ensureArenaTeam(f);if(!team)return 0;
            const gained=Math.round(points*arenaSeasonMultiplier());
            arenaSession.teams[team]+=gained;return gained;
        }
        function drawArenaTeamRings(targetCtx,bounds,camZoom,visibleFighters){
            if(!arenaEngage.teams||gameState!=='COMBAT')return;
            // v0.66: the team colour marks the floor with four square corners, no dashed oval.
            targetCtx.save();targetCtx.globalAlpha=.9;const unit=Math.max(2,3/camZoom);
            for(const f of visibleFighters){
                if(f.eliminated)continue;
                const x=f.x,y=f.y+(f.fallDrop||0)+f.radius*.9;
                if(!ArenaRender.intersects(bounds,x,y,80))continue;
                ArenaRender.pixelFloorMark(targetCtx,x,y,f.radius*1.15,f.radius*.42,unit,ARENA_TEAM_STYLE[ensureArenaTeam(f)].color);
            }
            targetCtx.restore();
        }

        // --- Season: N rounds, the last one is a grand final worth double points ---
        function arenaSeasonIsFinal(){return arenaEngage.season&&arenaSession.season.round>=arenaEngage.seasonRounds;}
        function arenaSeasonMultiplier(){return arenaSeasonIsFinal()&&gameState!=='LOBBY'?2:1;}
        function arenaNextRoundIsFinal(){return arenaEngage.season&&arenaSession.season.round+1>=arenaEngage.seasonRounds;}
        function advanceArenaSeasonRound(){
            if(!arenaEngage.season)return;
            if(arenaSession.season.round>=arenaEngage.seasonRounds)arenaSession.season.round=0;
            arenaSession.season.round++;
            if(arenaSeasonIsFinal())pushArenaTicker({icon:'⭐',name:arenaCommunityText('finalNext'),text:arenaCommunityText('final').split('·').pop().trim(),priority:4,tone:'gift',ms:4600});
        }
        function closeArenaSeasonIfFinal(){
            if(!arenaEngage.season||!arenaSeasonIsFinal())return null;
            const rows=[...arenaSession.players.values()].filter(row=>row.season>0).sort((a,b)=>b.season-a.season||b.wins-a.wins);
            const number=arenaSession.season.number,best=rows[0]||null;
            if(best){
                arenaSession.season.champion={name:best.name,points:best.season,number};
                pushArenaTicker({icon:'🏆',name:best.name,text:arenaCommunityText('seasonWin',{s:number,p:arenaFormatPoints(best.season)}),priority:5,tone:'gift',ms:6000});
            }
            for(const row of arenaSession.players.values())row.season=0;
            arenaSession.season.number++;arenaSession.season.round=0;
            return best;
        }

        // --- Per-LIVE report: what happened in the arena (TikTok's own panel has real watch time) ---
        function bumpArenaReport(key,amount=1){
            const report=arenaSession.report;if(!Object.hasOwn(report.counts,key))return;
            report.counts[key]+=Math.max(0,Number(amount)||0);
        }
        function noteArenaReportViewer(kind,username,platformKey='tiktok'){
            if(typeof username!=='string'||!username)return;
            const set=arenaSession.report[kind];if(!(set instanceof Set))return;
            if(set.size<5000)set.add(viewerIdentityKey(username,platformKey));
        }
        function arenaReportRows(){
            const r=arenaSession.report,c=r.counts,minutes=Math.max(1/60,(Date.now()-arenaSession.startedAt)/60000);
            const players=[...arenaSession.players.values()];
            const rounds=Math.max(0,c.rounds),dead=c.lobbySeconds+c.victorySeconds;
            const avgRounds=players.length?players.reduce((sum,row)=>sum+row.rounds,0)/players.length:0;
            const per=n=>(n/minutes).toFixed(2);
            return [
                ['metric','value'],
                ['session_started',new Date(arenaSession.startedAt).toISOString()],
                ['report_generated',new Date().toISOString()],
                ['session_minutes',minutes.toFixed(1)],
                ['room_entries_seen',r.members.size],
                ['viewers_who_played',players.length],
                ['play_rate_of_room_entries',r.members.size?(players.length/r.members.size*100).toFixed(1)+'%':'n/a'],
                ['rounds_played',rounds],
                ['avg_rounds_per_viewer',avgRounds.toFixed(2)],
                ['rejoins_after_ko',c.rejoins],
                ['chat_messages_per_min',per(c.chats)],
                ['taps_per_min',per(c.taps)],
                ['gifts_per_min',per(c.gifts)],
                ['shares',c.shares],['follows',c.follows],['subscriptions',c.subs],
                ['support_commands',c.supports],['votes',c.votes],['tap_bar_events',arenaHype.fired],
                ['active_minutes_rewarded',c.activeMinutes],['rank_ups',c.rankUps],['surprise_rewards',c.surprises],
                ['viewers_with_streak_now',arenaActiveStreakCount()],
                ['avg_seconds_without_fight_per_round',rounds?(dead/rounds).toFixed(1):'n/a'],
                ['team_points_red',arenaSession.teams.red],['team_points_blue',arenaSession.teams.blue],
                ['season_number',arenaSession.season.number],['season_round',arenaSession.season.round],
                ['note','Arena counts only. Real watch time comes from the TikTok LIVE panel.']
            ];
        }
        function downloadArenaReport(){
            const csv=arenaReportRows().map(row=>row.map(cell=>{const text=String(cell);return /[",\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;}).join(',')).join('\n');
            const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
            const link=document.createElement('a');link.href=URL.createObjectURL(blob);
            link.download='arena-live-informe-'+new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')+'.csv';
            document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
            return csv;
        }

        // --- HUD line under the mode box, lobby line and settings ---
        function renderArenaCommunityHud(){
            const parts=[];
            if(arenaEngage.season){
                parts.push(arenaSeasonIsFinal()&&gameState!=='LOBBY'?'⭐ '+arenaCommunityText('finalNext')+' ×2':arenaCommunityText('round',{r:Math.max(1,arenaSession.season.round+(gameState==='LOBBY'?1:0)),n:arenaEngage.seasonRounds}));
            }
            if(arenaEngage.teams)parts.push('🔴 '+arenaFormatPoints(arenaSession.teams.red)+' · 🔵 '+arenaFormatPoints(arenaSession.teams.blue));
            const text=parts.join('  ');
            for(const sfx of ['16','9']){
                const title=document.getElementById('hudModeTitle'+sfx);if(!title)continue;
                let line=title.parentNode.querySelector('.arena-hud-community');
                if(!line){line=document.createElement('div');line.className='arena-hud-community';title.parentNode.appendChild(line);}
                if(line.hidden===!!text)line.hidden=!text;
                if(line.textContent!==text)line.textContent=text;
            }
        }
        function arenaLobbyCommunityLine(){
            const bits=[];
            if(arenaEngage.season){
                const next=arenaSession.season.round+1>arenaEngage.seasonRounds?1:arenaSession.season.round+1,left=arenaEngage.seasonRounds-next;
                bits.push(arenaCommunityText('season',{s:arenaSession.season.number})+' · '+(left<=0?'⭐ '+arenaCommunityText('final'):arenaCommunityText('round',{r:next,n:arenaEngage.seasonRounds})+' · '+arenaCommunityText('finalIn',{n:left})));
            }
            if(arenaEngage.teams)bits.push(arenaCommunityText('teamsHint')+'  🔴 '+arenaFormatPoints(arenaSession.teams.red)+' · 🔵 '+arenaFormatPoints(arenaSession.teams.blue));
            if(arenaEngage.ranks)bits.push(arenaProgressText('lobbyHint'));
            const champ=arenaEngage.season&&arenaSession.season.champion?'🏆 '+arenaCommunityText('seasonChamp',{c:arenaSession.season.champion.name}):'';
            return {bits,champ};
        }
        function refreshArenaCommunitySettings(){
            const host=document.getElementById('arenaCommunitySettings');if(!host)return;
            const copy=ARENA_COMMUNITY_COPY[currentLanguage]||ARENA_COMMUNITY_COPY.es;
            host.querySelector('h4').textContent=copy.title;
            host.querySelectorAll('[data-engage-option]').forEach(input=>{
                const key=input.dataset.engageOption,label=input.closest('label')?.querySelector('span');
                const text=key==='ranks'?arenaProgressText('ranksOpt'):copy[{teams:'teamsOpt',season:'seasonOpt',seasonRounds:'seasonRounds'}[key]];
                if(label&&label.textContent!==text)label.textContent=text;
                if(input.type==='checkbox')input.checked=!!arenaEngage[key];else if(document.activeElement!==input)input.value=String(arenaEngage[key]);
            });
            const report=host.querySelector('#arenaDownloadReport');if(report)report.textContent='⬇ '+copy.report;
            const reset=document.getElementById('arenaResetSessionTop');if(reset)reset.textContent='↺ '+copy.resetNight;
        }
        function installArenaCommunitySettings(){
            const anchor=document.getElementById('arenaStaySettings');
            if(!anchor||document.getElementById('arenaCommunitySettings'))return;
            const box=document.createElement('div');box.id='arenaCommunitySettings';box.className='arena-engage-settings';
            box.appendChild(document.createElement('h4'));
            for(const key of ['teams','season','ranks']){
                const label=document.createElement('label');label.className='arena-engage-option';
                const input=document.createElement('input');input.type='checkbox';input.dataset.engageOption=key;input.id='arenaEngage_'+key;
                input.addEventListener('change',()=>setArenaEngageOption(key,input.checked));
                label.append(input,document.createElement('span'));box.appendChild(label);
            }
            const rounds=document.createElement('label');rounds.className='arena-engage-number';
            const input=document.createElement('input');input.type='number';input.min='2';input.max='20';input.step='1';input.dataset.engageOption='seasonRounds';input.id='arenaEngage_seasonRounds';
            input.addEventListener('change',()=>setArenaEngageOption('seasonRounds',input.value));
            rounds.append(document.createElement('span'),input);box.appendChild(rounds);
            const report=document.createElement('button');report.type='button';report.className='arena-engage-reset';report.id='arenaDownloadReport';
            report.addEventListener('click',()=>downloadArenaReport());box.appendChild(report);
            // The night reset (Top, season, sides, report) moves to the end of this block.
            const reset=document.getElementById('arenaResetSessionTop');if(reset)box.appendChild(reset);
            anchor.after(box);refreshArenaCommunitySettings();
        }

        function installArenaOperatorToolbar() {
            installArenaWorkspace();
            /* ARENA_DESKTOP_QUICK_BEGIN */
            // Reuse original Lobby, Rematch and Prota DOM controls; mobile provides
            // its own operator rail and does not bundle this desktop-only view.
            if(!document.querySelector('meta[name="arena-portable-version"]')){
                const toolbar=document.getElementById('arenaHeaderActions');
                const lobby=document.getElementById('arenaDualLobbyBtn');
                const rematch=document.getElementById('arenaDualRematchBtn');
                const prota=document.getElementById('arenaProtaClassToolbar');
                const panel=document.createElement('section');
                panel.id='arenaDesktopQuickPanel';panel.hidden=true;panel.setAttribute('aria-label','Accesos rápidos de Partida y Prota');
                panel.innerHTML='<div id="arenaDesktopMatchActions" hidden></div><div id="arenaDesktopProtaActions" hidden></div>';
                document.body.appendChild(panel);
                const createShortcut=(id,emoji,label)=>{
                    const button=document.createElement('button');
                    button.type='button';button.id=id;button.className='arena-desktop-quick';
                    button.textContent=emoji;button.title=label;button.setAttribute('aria-label',label);
                    button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-expanded','false');
                    toolbar.appendChild(button);return button;
                };
                const matchShortcut=createShortcut('arenaDesktopMatchBtn','🎲','Partida');
                const protaShortcut=createShortcut('arenaDesktopProtaBtn','🎭','Prota');
                window.arenaRelocalizeDesktopQuick=()=>{
                    {const text=localizeText('Partida',currentLanguage);matchShortcut.title=text;matchShortcut.setAttribute('aria-label',text);}
                    {const tip=arenaProtaClassTip();protaShortcut.title=tip;protaShortcut.setAttribute('aria-label',tip);}
                };
                window.arenaRelocalizeDesktopQuick();
                const matchActions=panel.querySelector('#arenaDesktopMatchActions');
                const protaActions=panel.querySelector('#arenaDesktopProtaActions');
                const newMatch=document.createElement('button');
                newMatch.id='arenaDesktopNewMatch';newMatch.type='button';newMatch.textContent='＋ Nueva partida';
                newMatch.title='Iniciar una partida nueva sin conservar al campeón anterior';newMatch.onclick=()=>{currentWinner=arenaRoundResult=arenaLobbyChampion=null;openLobby(true);};
                matchActions.appendChild(newMatch);
                const close=()=>{
                    panel.hidden=true;matchActions.hidden=true;protaActions.hidden=true;
                    matchShortcut.setAttribute('aria-expanded','false');
                    protaShortcut.setAttribute('aria-expanded','false');
                };
                const format=window.matchMedia('(min-width:768px)');
                const arrange=()=>{
                    close();
                    if(format.matches){
                        if(lobby)matchActions.appendChild(lobby);
                        if(rematch)matchActions.appendChild(rematch);
                        if(prota)protaActions.appendChild(prota);
                    }else{
                        if(prota)toolbar.appendChild(prota);
                        if(rematch)toolbar.appendChild(rematch);
                        if(lobby)toolbar.appendChild(lobby);
                    }
                };
                const toggle=(name,button)=>{
                    if(!format.matches)return;
                    const repeated=!panel.hidden&&panel.dataset.active===name;
                    close();if(repeated)return;
                    if(isSettingsOpen)toggleSettingsModal(false);
                    closeArenaOperatorPopover(false);
                    const host=document.fullscreenElement||document.body;
                    if(panel.parentElement!==host)host.appendChild(panel);
                    panel.dataset.active=name;
                    matchActions.hidden=name!=='match';protaActions.hidden=name!=='prota';
                    panel.hidden=false;
                    button.setAttribute('aria-expanded','true');
                    const rect=button.getBoundingClientRect();
                    panel.style.left=Math.max(8,Math.min(window.innerWidth-288,rect.left))+'px';
                    panel.style.top=Math.min(window.innerHeight-70,rect.bottom+6)+'px';
                    panel.querySelector(name==='match'?'#arenaDesktopMatchActions button:not(:disabled)':'#arenaDesktopProtaActions select:not(:disabled)')?.focus({preventScroll:true});
                };
                matchShortcut.onclick=()=>toggle('match',matchShortcut);
                protaShortcut.onclick=()=>toggle('prota',protaShortcut);
                panel.addEventListener('click',event=>{if(event.target.closest('button'))close();});
                prota?.querySelector('select')?.addEventListener('change',close);
                document.addEventListener('pointerdown',event=>{
                    if(!panel.hidden&&!event.target.closest('#arenaDesktopQuickPanel,#arenaDesktopMatchBtn,#arenaDesktopProtaBtn'))close();
                },true);
                document.addEventListener('keydown',event=>{
                    if(event.key==='Escape'&&!panel.hidden){event.preventDefault();event.stopImmediatePropagation();close();}
                },true);
                window.addEventListener('resize',close);
                document.addEventListener('fullscreenchange',close);
                format.addEventListener('change',arrange);
                arrange();
            }
            // v0.73 · Nothing covers a fighter in either capture: a HUD box or the guide band
            // that a living fighter walks or jumps under fades until the fighter leaves it.
            if(!document.querySelector('meta[name="arena-portable-version"]')){
                const views=[['viewport16x9',960,540,false],['viewport9x16',540,960,true]];
                const yieldHud=()=>{
                    if(document.hidden)return;
                    for(const [id,w,h,portrait] of views){
                        const host=document.getElementById(id);if(!host||!host.offsetWidth)continue;
                        const items=[...host.querySelectorAll('.arena-audience-guide,.hud-glass')].filter(n=>n.offsetWidth&&!n.closest('.hidden'));
                        if(!items.length)continue;
                        const box=host.getBoundingClientRect();
                        const cam=portrait?{x:camera9x16.x,y:camera9x16.y,z:camera9x16.zoom}:{x:camera16x9.x,y:camera16x9.y,z:camera16x9.zoom};
                        const points=gameState==='VICTORY'?[]:fighters.filter(f=>!f.eliminated).map(f=>{
                            const r=Math.max(14,(f.radius||20)*cam.z);
                            const sx=w*.5+(f.x-cam.x)*cam.z,sy=h*.56+(f.y-(f.z||0)+(f.fallDrop||0)-cam.y)*cam.z;
                            return {x:box.left+sx/w*box.width,top:box.top+(sy-r*2.4)/h*box.height,bottom:box.top+sy/h*box.height,r:r/w*box.width};
                        });
                        for(const node of items){
                            const rect=node.getBoundingClientRect();
                            const covered=points.some(p=>p.x+p.r>rect.left&&p.x-p.r<rect.right&&p.bottom>rect.top&&p.top<rect.bottom);
                            if(node.classList.contains('arena-hud-yield')!==covered)node.classList.toggle('arena-hud-yield',covered);
                        }
                        // A viewer's speech bubble never sits on top of the VS card or a HUD box.
                        const boxes=items.filter(n=>n.classList.contains('hud-glass')).map(n=>n.getBoundingClientRect());
                        for(const bubble of host.querySelectorAll('.fighter-speech-bubble')){
                            const b=bubble.getBoundingClientRect();
                            const over=boxes.some(r=>b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top);
                            if(bubble.classList.contains('arena-hud-yield')!==over)bubble.classList.toggle('arena-hud-yield',over);
                        }
                    }
                };
                setInterval(yieldHud,180);
            }
            /* ARENA_DESKTOP_QUICK_END */
            document.querySelectorAll('[data-operator-menu]').forEach(button=>button.addEventListener('click',()=>toggleArenaOperatorPopover(button.dataset.operatorMenu,button)));
            document.getElementById('arenaExitFullscreenBtn')?.addEventListener('click',()=>{if(document.fullscreenElement)void document.exitFullscreen();});
            document.getElementById('arenaDualTikTokConnectBtn')?.addEventListener('click',()=>{
                const disconnect=['connected','connecting'].includes(arenaOperatorBridgeState.phase);
                document.getElementById(disconnect?'bridge-disconnect':'bridge-connect')?.click();
            });
            document.querySelectorAll('[data-forward-control]').forEach(button=>button.addEventListener('click',()=>{closeArenaOperatorPopover(false);document.getElementById(button.dataset.forwardControl)?.click();}));
            document.addEventListener('pointerdown',event=>{
                if(arenaWorkspace.mode!=='stream'){
                    if(!event.target.closest('#arenaOperatorPopover,#arenaStreamLeftColumn,[data-operator-menu]'))closeArenaOperatorPopover(false);
                    if(event.target.id==='settingsPauseModal')toggleSettingsModal(false);
                }
            });
            document.addEventListener('click',event=>{
                const button=event.target.closest('button');
                if(!button || button.disabled || button.closest('[data-operator-keep-open]') || button.matches('.arena-panel-drag,[data-chat-tab]'))return;
                if(arenaWorkspace.mode!=='stream'&&button.closest('#arenaOperatorPopover'))closeArenaOperatorPopover();
            });
            document.addEventListener('change',event=>{
                if(event.target.closest('[data-operator-keep-open]')||event.target.matches('.arena-panel-dock'))return;
                if(arenaWorkspace.mode!=='stream'&&event.target.closest('#arenaOperatorPopover'))closeArenaOperatorPopover();
            });
            document.addEventListener('submit',event=>{if(!event.target.closest('[data-operator-keep-open]')&&arenaWorkspace.mode!=='stream'&&event.target.closest('#arenaOperatorPopover'))closeArenaOperatorPopover();});
            document.addEventListener('keydown',event=>{
                const popover=document.getElementById('arenaOperatorPopover');
                const surface=isSettingsOpen?document.getElementById('settingsPauseModal'):!popover.hidden?popover:arenaWorkspace.activeStream?document.getElementById('arenaStreamPanelHost'):null;
                if(!surface)return;
                if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();if(isSettingsOpen)toggleSettingsModal(false);else closeArenaOperatorPopover();return;}
                if(event.key==='Tab' && arenaWorkspace.mode!=='stream' && (isSettingsOpen||!popover.hidden)){
                    const controls=[...surface.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary,[tabindex="0"]')].filter(node=>node.getClientRects().length);
                    const first=controls[0],last=controls.at(-1);
                    if(event.shiftKey && document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first?.focus();}
                }
            },true);
            window.addEventListener('resize',positionArenaOperatorPopover);
            window.addEventListener('scroll',positionArenaOperatorPopover,true);
            document.addEventListener('fullscreenchange',()=>{
                // v0.73: entering Modo OBS already closed any popover and opened the chat; keep it.
                if(!(arenaWorkspace.mode==='stream'&&document.fullscreenElement===document.getElementById('broadcastStageSection')))closeArenaOperatorPopover(false);
                refreshArenaOperatorToolbar();
            });
            refreshArenaOperatorToolbar();
        }

        // Use a named load listener instead of overwriting window.onload.
        if (document.readyState === 'complete') {
            initializeArenaLive();
        } else {
            window.addEventListener('load', initializeArenaLive, { once: true });
        }

        // Stable read-only/integration façade for future platform adapters and automated tests.
        // It deliberately exposes snapshots rather than mutable Fighter instances.
        const ARENA_SOCIAL_EVENT_TYPES = Object.freeze(['taps', 'likes', 'share', 'follow', 'subscribe', 'bits', 'donation', 'superchat', 'star', 'stars', 'gift']);
        window.ArenaLive = Object.freeze({
            version: '1.15.0',
            edition: 'tiktok',
            renderSpriteMode: arenaGpuSpritesEnabled ? 'hardware-candidate' : 'software-safe-vectors',
            setOption:setArenaRuntimeOption,exportConfiguration:exportArenaConfiguration,importConfiguration:importArenaConfiguration,getDiagnostics:getArenaDiagnostics,
            getBalanceRules() {
                return ARENA_CLASS_BALANCE;
            },
            getClassRivalries() {
                return ARENA_CLASS_RIVALRIES;
            },
            getCombatTargetRules() {
                return ARENA_COMBAT_TARGET_RULES;
            },
            getState() {
                const alive = fighters.filter(fighter => !fighter.eliminated);
                return Object.freeze({
                    phase: gameState,
                    mode: activeMode,
                    rejoinRule: rejoinRuleMode,
                    paused:isGamePaused,queuedActions:arenaAudienceQueue.length,runtime:{...arenaRuntime},simulationTick:arenaSimulationTick,droppedTimeMs:arenaDroppedTimeMs,combatRandomState:arenaCombatRandom.state(),result:arenaRoundResult,
                    settingsOpen: isSettingsOpen,
                    koSequenceActive,
                    activeFighters: alive.length,
                    fighterBodies: fighters.length,
                    maxFighters: getArenaPlayerLimit(),
                    hardMaxFighters: MAX_INDIVIDUAL_FIGHTERS,
                    combatRules: Object.freeze({...arenaCombatRules}),
                    cameraShake: arenaScreenShake,
                    botRosterSize: BOT_ROSTER.length,
                    totalParticipants,
                    autoAudienceEnabled: autoChatEnabled,
                    language: currentLanguage
                });
            },
            getBotRoster() {
                return BOT_ROSTER.map(entry => Object.freeze({name: entry.name, classKey: entry.classKey}));
            },
            getFighters() {
                return fighters.map(fighter => Object.freeze({
                    id: fighter.id,
                    name: getFighterDisplayName(fighter),
                    platform: fighter.platformKey,
                    isStreamer: !!fighter.isStreamer,
                    joinedByTikTok: !!fighter.joinedByTikTok,
                    classKey: fighter.archetypeKey,
                    hp: fighter.hp,
                    maxHp: fighter.maxHp,
                    energy: fighter.energy,
                    alive: !fighter.eliminated,
                    kills: fighter.kills,
                    coOpCount: fighter.coopCount || 0
                }));
            },
            setSeed(seed){return setArenaRandomSeed(seed);},
            // A real TikTok tap joins/rejoins throughout lobby and live combat.
            // Free mode has unlimited entries; timed closes at 00:00; lives
            // consumes only configured opportunities. Existing active fighters
            // never receive the separate repeated-!jugar healing through taps.
            joinOnTap({ username = '', platformKey = 'tiktok' } = {}) {
                if (platformKey === 'tiktok' && typeof username === 'string' && /^@[a-zA-Z0-9_.-]{1,24}$/.test(username)) noteArenaActivity(username, platformKey);
                if (!['LOBBY','COMBAT'].includes(gameState) || koSequenceActive || platformKey !== 'tiktok') return false;
                if (typeof username !== 'string' || !/^@[a-zA-Z0-9_.-]{1,24}$/.test(username)) return false;
                const identity = viewerIdentityKey(username, platformKey);
                const existing = fighters.find(f => viewerIdentityKey(f.name, f.platformKey) === identity);
                if (existing && !existing.eliminated) {
                    existing.joinedByTikTok = true; // A tap confirms even an already-active preset fighter.
                    return false;
                }
                const joined=addOrBoostFighter(username, platformKey, false, null, true);
                if(joined){joined.joinedByTikTok=true;announceArenaJoin(joined);}
                return !!joined;
            },
            joinOnShare({username='',platformKey='tiktok'}={}) {
                if(platformKey!=='tiktok'||!/^@[a-zA-Z0-9_.-]{1,24}$/.test(username)
                    ||gameState==='VICTORY'||koSequenceActive)return null;
                const existing=fighters.find(f=>viewerIdentityKey(f.name,f.platformKey)===viewerIdentityKey(username,platformKey));
                if(existing&&!existing.eliminated)return existing.id;
                const result=addOrBoostFighter(username,platformKey,false,null,true);
                if(result&&!result.eliminated)announceArenaJoin(result);
                return result&&!result.eliminated?result.id:null;
            },
            sendChat({ username = '@Espectador', platformKey = 'tiktok', message = '', targetId = null } = {}) {
                const skillCommand = getMatchedSkillCommand(message);
                const target = skillCommand && targetId != null
                    ? fighters.find(fighter => String(fighter.id) === String(targetId) && !fighter.eliminated) || null
                    : null;
                return processChatCommand(username, platformKey, message, target);
            },
            support({ eventType = 'taps', targetId = null, tapCount = null, giftName = '', diamonds = null, repeatCount = 1 } = {}) {
                if (!ARENA_SOCIAL_EVENT_TYPES.includes(eventType) || koSequenceActive || gameState === 'VICTORY') return false;
                const target = targetId == null
                    ? getSelectedTargetFighter()
                    : fighters.find(fighter => String(fighter.id) === String(targetId) && !fighter.eliminated) || null;
                if (!target) return false;
                const detail = eventType === 'gift' ? {giftName:String(giftName ?? '').slice(0, 56), diamonds, repeatCount} : null;
                return triggerSocialEvent(eventType, target, tapCount, detail)===true;
            },
            // Room entries are greeted on the alert strip (rate-limited); they never add a fighter.
            welcome({ username = '', platformKey = 'tiktok' } = {}) {
                noteArenaReportViewer('members', username, platformKey);
                arenaNarrateArrival(username, platformKey);
                return welcomeArenaViewer(username, platformKey);
            }
        });
    
