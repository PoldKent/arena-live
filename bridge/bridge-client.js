/* Arena Live: local TikTok chat bridge. Loaded only by bridge/server.mjs. */
(() => {
  'use strict';
  const state = { socket: null, connected: false, controller: false, statusReceived: false, phase: 'disconnected', account: '@polkent.live', received: 0,sharesReceived:0,shareBoosts:0,followsReceived:0,giftsReceived:0,subscriptionsReceived:0,supportBoosts:0,liveAudience:null,membersSeen:0,tapsReceived:0,testTapsReceived:0,tapBoosts:0,tapJoins:0,unassignedTaps:0,droppedTaps:0,clientId:null,canClaimControl:false };
  const panel = document.createElement('section');
  panel.id = 'arena-live-bridge-panel';
  panel.setAttribute('aria-label', 'TikTok LIVE — conexión local');
  panel.style.cssText = 'background:#0c1a2a;border:1px solid #2563eb;border-radius:12px;color:#e2e8f0;padding:12px;display:flex;flex-wrap:wrap;gap:9px;align-items:center;font:600 13px system-ui,sans-serif;margin-bottom:10px;';
  panel.innerHTML = `
    <span style="font-weight:800">TikTok LIVE</span>
    <span id="bridge-status" role="status" aria-live="polite">Conectando al puente local…</span>
    <button type="button" id="bridge-connect">Conectar LIVE</button>
    <button type="button" id="bridge-disconnect">Desconectar</button>
    <button type="button" id="bridge-claim" hidden>Usar esta partida</button>
    <small>LIVE: 💬 chat · ❤️ taps · 🔄 compartir · ➕ seguir · 💎 regalos · ⭐ suscripciones · 👥 audiencia</small>
    <input id="bridge-test" maxlength="160" value="!guerrero" aria-label="Mensaje de prueba" style="background:#121d2c;color:white;border:1px solid #64748b;border-radius:5px;padding:5px;min-width:105px" />
    <button type="button" id="bridge-send-test">Probar comando</button>
    <button type="button" id="bridge-test-like">Probar 10 taps</button>
    <button type="button" id="bridge-test-share">Probar compartir</button>
    <button type="button" id="bridge-test-follow">Probar seguir</button>
    <button type="button" id="bridge-test-gift">Probar regalo</button>
    <button type="button" id="bridge-test-subscribe">Probar suscripción</button>
    <small id="bridge-count" style="color:#a7b8c9">Mensajes recibidos: 0</small>
    <small id="bridge-taps-count" style="color:#fda4af">❤️ Taps LIVE: 0 · entradas/reingresos: 0 · pruebas: 0 · mejoras: 0</small>
    <small id="bridge-shares-count" style="color:#93c5fd" aria-live="polite">🔁 Compartidos recibidos: 0 · boosts: 0</small>
    <small id="bridge-support-count" style="color:#a7f3d0" aria-live="polite">➕ Seguir: 0 · 💎 Regalos: 0 · ⭐ Suscripciones: 0 · boosts: 0</small>
    <small id="bridge-live-audience" style="color:#a6bcd0" aria-live="polite">👥 Espectadores LIVE: — · entradas a sala: 0</small>
    <small id="bridge-taps-note" style="color:#94a3b8" aria-live="polite"></small>`;
  const place = document.getElementById('arenaBridgeMount') || document.getElementById('audienceSimulatorPanel') || document.querySelector('main') || document.body;
  document.getElementById('arenaBridgeUnavailable')?.remove();
  place.prepend(panel);
  panel.querySelectorAll('button').forEach(b => {
    b.style.cssText = 'background:#164e63;color:#effcff;padding:6px 9px;border:1px solid #0891b2;border-radius:6px;cursor:pointer;font:600 12px system-ui,sans-serif';
  });
  const indicator = panel.querySelector('#bridge-status');
  const count = panel.querySelector('#bridge-count');
  const buttonConnect = panel.querySelector('#bridge-connect');
  const buttonDisconnect = panel.querySelector('#bridge-disconnect');
  const buttonTest = panel.querySelector('#bridge-send-test');
  const buttonTestLike = panel.querySelector('#bridge-test-like');
  const buttonTestShare = panel.querySelector('#bridge-test-share');
  const sharesCount = panel.querySelector('#bridge-shares-count');
  const supportCount=panel.querySelector('#bridge-support-count');
  const audienceCount=panel.querySelector('#bridge-live-audience');
  const socialButtons=['follow','gift','subscribe'].map(name=>[name,panel.querySelector('#bridge-test-'+name)]);
  const tapsCount = panel.querySelector('#bridge-taps-count');
  const tapsNote = panel.querySelector('#bridge-taps-note');
  const inputTest = panel.querySelector('#bridge-test');
  const buttonClaim=panel.querySelector('#bridge-claim');

  // TikTok sends individual LIKE batches (count), not one event per physical tap.
  // Merge short bursts by viewer, and limit visual/game effects to 12 per flush.
  // A tap joins in lobby or mid-fight, or re-enters a fallen viewer when permitted
  // by the game's active free, timed or lives rule. Further taps boost an alive fighter.
  const tapBatches = new Map();
  const TAP_FLUSH_MS = 800;
  const MAX_TAP_VIEWERS = 256;
  const MAX_TAP_EFFECTS_PER_FLUSH = 12;
  let tapFlushTimer = null;
  function updateTaps() {
    tapsCount.textContent = `❤️ Taps LIVE: ${state.tapsReceived.toLocaleString()} · entradas/reingresos: ${state.tapJoins.toLocaleString()} · pruebas: ${state.testTapsReceived.toLocaleString()} · mejoras: ${state.tapBoosts.toLocaleString()}`;
    const details = [];
    if (state.unassignedTaps) details.push(`Sin personaje activo: ${state.unassignedTaps.toLocaleString()} taps`);
    if (state.droppedTaps) details.push(`Exceso de espectadores: ${state.droppedTaps.toLocaleString()} taps no procesados`);
    if (tapBatches.size) details.push(`Ráfagas pendientes: ${tapBatches.size}`);
    tapsNote.textContent = details.join(' · ');
  }
  function scheduleTapFlush() {
    if (tapFlushTimer !== null) return;
    tapFlushTimer = setTimeout(() => { tapFlushTimer = null; flushTapBatches(); }, TAP_FLUSH_MS);
  }
  function flushTapBatches() {
    if (!state.connected || !state.controller) { tapBatches.clear(); updateTaps(); return; }
    const game = window.ArenaLive;
    let fighters = typeof game?.getFighters === 'function' ? game.getFighters() : [];
    // Read the roster once per flush. Refresh only following a successful join.
    const indexed = new Map(fighters.filter(f => f.platform === 'tiktok')
      .map(f => [String(f.name).toLocaleLowerCase(), f]));
    let applied = 0;
    for (const [identity, batch] of tapBatches) {
      if (applied >= MAX_TAP_EFFECTS_PER_FLUSH) break;
      tapBatches.delete(identity);
      let fighter = indexed.get(identity);
      // Confirm taps even for already-active spectators, including preset bots.
      // Only a successful admission increments the entry counter.
      if (typeof game?.joinOnTap === 'function') {
        try {
          if (game.joinOnTap({ username: identity, platformKey: 'tiktok' })) {
            state.tapJoins++; // Includes legal re-entries; the game decides the rule.
            fighters = game.getFighters();
            fighter = fighters.find(f => f.platform === 'tiktok' && String(f.name).toLocaleLowerCase() === identity);
            if (fighter) indexed.set(identity, fighter);
          }
        } catch (error) {
          console.warn('Arena Live no pudo inscribir un espectador por tap:', error);
        }
      }
      if (!fighter?.alive || typeof game?.support !== 'function') {
        state.unassignedTaps += batch.received;
        continue;
      }
      try {
        if (game.support({ eventType: 'taps', targetId: fighter.id, tapCount: batch.count })) state.tapBoosts++;
      } catch (error) {
        console.warn('Arena Live no pudo aplicar taps:', error);
      }
      applied++;
    }
    if (tapBatches.size) scheduleTapFlush();
    updateTaps();
  }
  function recordTaps(data) {
    const amount = Number(data.count);
    if (typeof data.username !== 'string' || !Number.isSafeInteger(amount) || amount < 1 || amount > 10000) return;
    const identity = data.username.toLocaleLowerCase();
    if (!identity.startsWith('@')) return;
    if (data.source === 'test') state.testTapsReceived += amount;
    else state.tapsReceived += amount;
    const previous = tapBatches.get(identity);
    if (previous) {
      previous.count = Math.min(100, previous.count + amount);
      previous.received += amount;
    } else if (tapBatches.size < MAX_TAP_VIEWERS) {
      tapBatches.set(identity, { count: Math.min(100, amount), received: amount });
    } else {
      state.droppedTaps += amount;
    }
    updateTaps();
    if (tapBatches.size) scheduleTapFlush();
  }
  function clearTapBatches() {
    clearTimeout(tapFlushTimer);
    tapFlushTimer = null;
    tapBatches.clear();
  }

  // Dedicated, read-only TikTok LIVE mirror. Rate limits affect gameplay, not this inbox.
  // A 50,000-message memory guard protects long streams; export is available at any point.
  const incoming = ArenaCore.createHistory(50000);
  const MAX_INCOMING_HISTORY = 50000;
  const LIVE_WINDOW = 450;
  const HISTORY_PAGE = 250;
  let droppedHistory = 0;
  let followLive = true;
  let browseEnd = 0;
  const inbox = document.getElementById('arenaTikTokChatFeed');
  const countInbox = document.getElementById('arenaTikTokChatCount');
  const statusInbox = document.getElementById('arenaTikTokChatStatus');
  const buttonOlder = document.getElementById('arenaTikTokChatOlder');
  const buttonLatest = document.getElementById('arenaTikTokChatLatest');
  const buttonExport = document.getElementById('arenaTikTokChatExport');
  let inboxRefreshFrame = 0;
  function scheduleInboxRefresh() {
    if (inboxRefreshFrame) return;
    inboxRefreshFrame = requestAnimationFrame(() => {
      inboxRefreshFrame = 0;
      if (inbox && followLive) inbox.scrollTop = inbox.scrollHeight;
      updateInboxControls();
      count.textContent = `Mensajes recibidos: ${state.received}`;
    });
  }

  function chatRow(entry) {
    const line = document.createElement('div');
    line.className = 'arena-tiktok-chat-line' + (/^\s*!/.test(entry.message) ? ' is-command' : '');
    const when = document.createElement('time');
    when.textContent = entry.when;
    const name = document.createElement('strong');
    name.textContent = entry.username;
    const body = document.createElement('span');
    body.textContent = entry.message;
    line.append(when, name, body);
    return line;
  }
  function updateInboxControls() {
    if (!inbox) return;
    const visible = inbox.querySelectorAll('.arena-tiktok-chat-line').length;
    const total = incoming.length + droppedHistory;
    countInbox.textContent = `${total.toLocaleString()} recibidos · ${visible} visibles${droppedHistory ? ` · ${droppedHistory} fuera de memoria` : ''}`;
    buttonOlder.disabled = incoming.length === 0 || (followLive ? incoming.length <= LIVE_WINDOW : browseEnd <= HISTORY_PAGE);
    buttonLatest.disabled = followLive;
  }
  function renderInbox(endIndex, follow = false) {
    if (!inbox) return;
    followLive = follow;
    browseEnd = Math.max(0, Math.min(incoming.length, endIndex));
    const start = Math.max(0, browseEnd - LIVE_WINDOW);
    const fragment = document.createDocumentFragment();
    incoming.slice(start, browseEnd).forEach(entry => fragment.appendChild(chatRow(entry)));
    inbox.replaceChildren(fragment);
    if (followLive) inbox.scrollTop = inbox.scrollHeight;
    else inbox.scrollTop = 0;
    updateInboxControls();
  }
  function recordIncomingChat(data) {
    const entry = {
      when: new Date().toLocaleTimeString(),
      username: String(data.username).slice(0, 100),
      message: String(data.message).slice(0, 500)
    };
    if (incoming.length >= MAX_INCOMING_HISTORY) {
      droppedHistory += 1;
      if (!followLive) browseEnd = Math.max(0, browseEnd - 1);
    }
    incoming.push(entry);
    if (!inbox) return;
    // New arrivals always return to live, as selected in the workspace survey.
    if (!followLive) { renderInbox(incoming.length, true); return; }
    const placeholder = document.getElementById('arenaTikTokChatEmpty');
    if (placeholder) placeholder.remove();
    inbox.appendChild(chatRow(entry));
    while (inbox.children.length > LIVE_WINDOW) inbox.removeChild(inbox.firstChild);
    browseEnd = incoming.length;
    // Appends stay immediate; scroll/layout and counters run once per frame even
    // when many comments arrive together. Gameplay still receives every event.
    scheduleInboxRefresh();
  }
  buttonOlder?.addEventListener('click', () => {
    const end = followLive ? Math.max(1, incoming.length - LIVE_WINDOW) : Math.max(1, browseEnd - HISTORY_PAGE);
    renderInbox(end, false);
  });
  buttonLatest?.addEventListener('click', () => renderInbox(incoming.length, true));
  buttonExport?.addEventListener('click', () => {
    const header = `Arena Live · TikTok @${state.account.replace(/^@/, '')}\nMensajes recibidos en esta sesión: ${incoming.length + droppedHistory}\n` +
      (droppedHistory ? `Primeros ${droppedHistory} mensajes ya no están en memoria.\n` : '');
    const data = header + incoming.map(({when,username,message}) => `[${when}] ${username}: ${message.replace(/[\r\n]+/g, ' ')}`).join('\n');
    const url = URL.createObjectURL(new Blob([data], {type:'text/plain;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = `arena-live-tiktok-${new Date().toISOString().slice(0,19).replace(/:/g, '-')}.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });
  function updateLiveChatStatus() {
    if (!statusInbox) return;
    const states = {disconnected:'Desconectado',connecting:'Conectando…',reconnecting:'Reconectando…',connected:'LIVE conectado',error:'Error LIVE'};
    statusInbox.textContent = state.connected && state.controller ? states[state.phase] || states.disconnected : 'Sin recepción';
    statusInbox.style.color = state.phase === 'connected' && state.controller ? '#4ade80' : '#facc15';
  }
  updateInboxControls();
  updateLiveChatStatus();

  function refresh(message = '') {
    const titles = { disconnected: 'LIVE desconectado', connecting: 'Conectando con TikTok…', reconnecting:'Reconectando con TikTok…', connected: 'LIVE conectado', error: 'Error de conexión' };
    const duplicate = state.connected && state.statusReceived && !state.controller;
    buttonClaim.hidden=!(state.connected&&state.canClaimControl&&!state.controller);
    indicator.textContent = message || (state.connected&&state.canClaimControl&&!state.controller?'Elige Usar esta partida para recibir comentarios.':'') || (duplicate ? 'El juego está abierto en otra pestaña: esta no recibe el chat.' : (state.connected && !state.statusReceived ? 'Esperando estado del puente…' : titles[state.phase] || 'Puente desconectado'));
    buttonConnect.disabled = duplicate || !state.connected || !state.statusReceived || ['connected', 'connecting','reconnecting'].includes(state.phase);
    buttonDisconnect.disabled = duplicate || !state.connected || state.phase === 'disconnected';
    buttonTest.disabled = duplicate || !state.connected || !state.statusReceived;
    buttonTestLike.disabled = buttonTest.disabled;
    buttonTestShare.disabled = buttonTest.disabled;
    for(const [,button] of socialButtons)button.disabled=buttonTest.disabled;
    for (const b of [buttonConnect, buttonDisconnect, buttonTest, buttonTestLike, buttonTestShare,...socialButtons.map(([,button])=>button)]) b.style.opacity = b.disabled ? '.4' : '1';
    count.textContent = `Mensajes recibidos: ${state.received}`;
    updateLiveChatStatus();
    window.dispatchEvent(new CustomEvent('arena-bridge-status', {detail: {
      phase: state.phase, message: indicator.textContent,
      canConnect: !buttonConnect.disabled, canDisconnect: !buttonDisconnect.disabled
    }}));
  }
  async function post(path, data = {}) {
    const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Error HTTP ${response.status}`);
    return result;
  }
  buttonConnect.addEventListener('click', async () => {
    try { await post('/api/connect'); refresh(`Intentando conectar con ${state.account}…`); }
    catch (error) { refresh(String(error.message || error)); }
  });
  buttonDisconnect.addEventListener('click', async () => {
    try { await post('/api/disconnect'); } catch (error) { refresh(String(error.message || error)); }
  });
  buttonTest.addEventListener('click', async () => {
    try {
      const r = await post('/api/test-chat', { username: 'arena_prueba', message: inputTest.value });
      if (!r.sent) refresh('Abre esta página como la ventana principal del juego.');
    } catch (error) { refresh(String(error.message || error)); }
  });
  buttonTestLike.addEventListener('click', async () => {
    try {
      const r = await post('/api/test-like', { username: 'arena_prueba', count: 10 });
      if (!r.sent) refresh('Abre esta página como la ventana principal del juego.');
    } catch (error) { refresh(String(error.message || error)); }
  });
  buttonTestShare.addEventListener('click', async () => {
    try {
      const r=await post('/api/test-share',{username:'arena_prueba'});
      if(!r.sent)refresh('Abre esta página como la ventana principal del juego.');
    } catch(error){refresh(String(error.message||error));}
  });
  for(const [eventType,button] of socialButtons){
    button.addEventListener('click',async()=>{
      try {
        const response=await post('/api/test-social',{eventType,username:'arena_prueba'});
        if(!response.sent)refresh('Abre esta página como la ventana principal del juego.');
      }catch(error){refresh(String(error.message||error));}
    });
  }
  buttonClaim.addEventListener('click',async()=>{try{await post('/api/claim-control',{clientId:state.clientId});}catch(error){refresh(error.message);}});
  window.ArenaBridge={counts:()=>({messages:state.received,taps:state.tapsReceived+state.testTapsReceived,gifts:state.giftsReceived})};
  let reconnectTimer=null,reconnectAttempt=0,stopped=false;
  window.addEventListener('pagehide',()=>{stopped=true;clearTimeout(reconnectTimer);clearTapBatches();state.socket?.close();});
  function openSocket() {
    if(stopped)return;
    const socket = new WebSocket(`ws://${location.host}/ws`);
    state.socket = socket;
    socket.addEventListener('open', () => { if(state.socket!==socket||stopped)return;reconnectAttempt=0;state.connected = true; refresh(); });
    socket.addEventListener('message', e => {
      if(state.socket!==socket||stopped)return;
      let data;
      try { data = JSON.parse(e.data); } catch { return; }
      if (data.type === 'status') {
        state.phase = data.phase;
        state.statusReceived = true;
        state.account = typeof data.account === 'string' ? data.account : state.account;
        state.controller = Boolean(data.isController);state.clientId=data.clientId;state.canClaimControl=Boolean(data.canClaimControl);
        if (!state.controller) clearTapBatches();
        refresh(data.lastError ? `${data.phase}: ${data.lastError}` : '');
      } else if (data.type === 'chat' && state.controller && data.platformKey === 'tiktok') {
        if (typeof data.message !== 'string' || typeof data.username !== 'string') return;
        // Show EVERY event delivered by the bridge, even if gameplay later rate-limits it.
        recordIncomingChat(data);
        state.received += 1;
        if (window.ArenaLive?.sendChat) {
          window.ArenaLive.sendChat({ username: data.username, platformKey: 'tiktok', message: data.message });
        }
        // Connection state did not change. Rebuilding/distributing toolbar state
        // per comment used to flood the DOM/localization observer during bursts.
        scheduleInboxRefresh();
      } else if(data.type==='social'&&state.controller&&data.platformKey==='tiktok'&&data.eventType==='share') {
        // A real share heals and protects the sharing viewer's own fighter.
        // If they have not joined yet, normal admission/reentry rules apply.
        const username=String(data.username||'');
        const game=window.ArenaLive;
        state.sharesReceived++;
        const targetId=game?.joinOnShare?.({username,platformKey:'tiktok'});
        if(targetId!=null && game.support({eventType:'share',targetId}))state.shareBoosts++;
        sharesCount.textContent=`🔁 Compartidos recibidos: ${state.sharesReceived} · boosts: ${state.shareBoosts}`;
      } else if(data.type==='social'&&state.controller&&data.platformKey==='tiktok'&&data.eventType==='giftStreak') {
        window.ArenaLive?.giftStreak?.(data);
      } else if (data.type==='social' && state.controller && data.platformKey==='tiktok' &&
        ['follow','gift','subscribe'].includes(data.eventType)) {
        const kind=data.eventType;
        if(kind==='follow')state.followsReceived++;
        if(kind==='gift')state.giftsReceived++;
        if(kind==='subscribe')state.subscriptionsReceived++;
        const game=window.ArenaLive;
        if(kind==='gift'&&data.repeatCount>1)game?.giftStreak?.({...data,done:true});
        // A real contribution belongs to its sender, not the selected test target.
        // Re-entry is still constrained by lives/time/capacity and victory.
        const targetId=game?.joinOnShare?.({username:String(data.username||''),platformKey:'tiktok'});
        if(targetId!=null&&game.support?.({eventType:kind,targetId,giftName:data.giftName,diamonds:data.diamonds,repeatCount:data.repeatCount}))state.supportBoosts++;
        supportCount.textContent=`➕ Seguir: ${state.followsReceived} · 💎 Regalos: ${state.giftsReceived} · ⭐ Suscripciones: ${state.subscriptionsReceived} · boosts: ${state.supportBoosts}`;
      } else if(data.type==='audience'&&state.controller&&data.platformKey==='tiktok') {
        if(data.eventType==='roomUser'&&Number.isSafeInteger(data.count)&&data.count>=0)state.liveAudience=data.count;
        if(data.eventType==='member'&&typeof data.username==='string'){state.membersSeen++;window.ArenaLive?.welcome?.({username:data.username,platformKey:'tiktok'});}
        audienceCount.textContent=`👥 Espectadores LIVE: ${state.liveAudience===null?'—':state.liveAudience.toLocaleString()} · entradas a sala: ${state.membersSeen.toLocaleString()}`;
      } else if (data.type === 'social' && state.controller && data.platformKey === 'tiktok' && data.eventType === 'taps') {
        recordTaps(data);
      }
    });
    socket.addEventListener('close', () => {
      if (state.socket !== socket||stopped) return;
      state.connected = false; state.controller = false; state.statusReceived = false;
      clearTapBatches();
      refresh('Puente local desconectado. Reintentando…');
      reconnectTimer=setTimeout(openSocket,Math.min(30000,1000*2**Math.min(reconnectAttempt++,5)));
    });
    socket.addEventListener('error', () => { /* close event drives reconnection */ });
  }
  openSocket();
})();

/* v1.63 · «Borrar todos los datos», at the end of Settings › System. Only the Windows .exe shows it: the web and `npm start` have no folder of their own to erase. */
(() => {
  'use strict';
  const COPY={
    es:['Borrar todos los datos','Borra de esta PC todo lo que guardó Arena Live: ajustes, progreso, calibración de OBS, cuenta de TikTok, tu voz grabada y los modelos de voz descargados. También lo que versiones anteriores dejaron en AppData.','No se puede deshacer. No borra el programa ni los datos del Creador de Narradores.','Sí, borrar todo y cerrar','Pulsa otra vez para confirmar.','Cerrando para borrar todo…'],
    en:['Erase all data','Erases everything Arena Live saved on this PC: settings, progress, OBS calibration, TikTok account, your recorded voice and the downloaded voice models. Also what older versions left in AppData.','This cannot be undone. It does not erase the program or the data of Creador de Narradores.','Yes, erase everything and close','Press again to confirm.','Closing to erase everything…'],
    fr:['Effacer toutes les données','Efface tout ce qu’Arena Live a enregistré sur ce PC : réglages, progression, calibrage OBS, compte TikTok, votre voix enregistrée et les modèles de voix téléchargés. Aussi ce que les anciennes versions ont laissé dans AppData.','C’est irréversible. Le programme et les données de Creador de Narradores restent.','Oui, tout effacer et fermer','Appuyez encore pour confirmer.','Fermeture pour tout effacer…'],
    de:['Alle Daten löschen','Löscht alles, was Arena Live auf diesem PC gespeichert hat: Einstellungen, Fortschritt, OBS-Kalibrierung, TikTok-Konto, deine aufgenommene Stimme und die geladenen Stimmmodelle. Auch Reste älterer Versionen in AppData.','Das lässt sich nicht rückgängig machen. Das Programm und die Daten von Creador de Narradores bleiben.','Ja, alles löschen und schließen','Zum Bestätigen erneut drücken.','Wird geschlossen, um alles zu löschen…'],
    zh:['删除所有数据','删除 Arena Live 在这台电脑上保存的一切：设置、进度、OBS 校准、TikTok 账号、你录制的声音和已下载的语音模型，以及旧版本留在 AppData 中的内容。','此操作无法撤销。不会删除程序本身，也不会删除 Creador de Narradores 的数据。','是的，全部删除并关闭','再按一次确认。','正在关闭以删除所有数据…'],
    ja:['すべてのデータを削除','Arena Live がこの PC に保存したものをすべて削除します：設定、進行状況、OBS 調整、TikTok アカウント、録音した声、ダウンロードした音声モデル。以前のバージョンが AppData に残したものも含みます。','元に戻せません。プログラム本体と Creador de Narradores のデータは残ります。','はい、すべて削除して閉じる','もう一度押すと確定します。','すべて削除するために終了しています…'],
    pt:['Apagar todos os dados','Apaga deste PC tudo o que o Arena Live salvou: ajustes, progresso, calibração do OBS, conta do TikTok, sua voz gravada e os modelos de voz baixados. Também o que versões anteriores deixaram no AppData.','Não dá para desfazer. O programa e os dados do Creador de Narradores ficam.','Sim, apagar tudo e fechar','Pressione de novo para confirmar.','Fechando para apagar tudo…'],
    it:['Cancella tutti i dati','Cancella da questo PC tutto ciò che Arena Live ha salvato: impostazioni, progressi, calibrazione OBS, account TikTok, la tua voce registrata e i modelli vocali scaricati. Anche ciò che le versioni precedenti hanno lasciato in AppData.','Non si può annullare. Il programma e i dati di Creador de Narradores restano.','Sì, cancella tutto e chiudi','Premi di nuovo per confermare.','Chiusura per cancellare tutto…']
  };
  async function install(){
    const panel=document.getElementById('settingsGeneralPanel');if(!panel)return;
    const answer=await fetch('/api/app');if(!answer.ok||!(await answer.json()).canErase)return;
    // The game first arranges its own sections by position; this one goes after them, as the last of all.
    while(typeof arenaWorkspace==='undefined'||!arenaWorkspace.ready)await new Promise(done=>setTimeout(done,100));
    const section=document.createElement('details');section.id='arenaEraseData';section.className='arena-settings-section';section.dataset.settingsCategory='system';section.dataset.noTranslate='';section.open=true;
    section.innerHTML='<summary><h3></h3></summary><div class="arena-settings-content"><p class="text-xs text-slate-300"></p><p class="text-xs text-slate-300"></p><div><button type="button" id="arenaEraseButton" class="rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-xs text-slate-200"></button> <span role="status" class="text-xs text-slate-300"></span></div></div>';
    const title=section.querySelector('h3'),[what,limits]=section.querySelectorAll('p'),button=section.querySelector('button'),note=section.querySelector('span');
    const language=document.getElementById('languageSelect'),words=()=>COPY[language?.value]||COPY.es;
    // The second press confirms. A fast double click does not count, and the question goes away by itself.
    let asked=0,timer=0,closing=false;
    const draw=()=>{const w=words();title.textContent='🗑 '+w[0];what.textContent=w[1];limits.textContent=w[2];button.textContent=w[asked?3:0];note.textContent=closing?w[5]:asked?w[4]:'';button.disabled=closing;button.style.cssText=asked?'background:#8f1d1d!important;color:#fff!important':'';};
    button.addEventListener('click',()=>{
      if(!asked){asked=Date.now();timer=setTimeout(()=>{asked=0;draw();},8000);draw();return;}
      if(Date.now()-asked<600)return;
      clearTimeout(timer);closing=true;draw();location.href='/__app/borrar';
    });
    language?.addEventListener('change',draw);
    draw();panel.append(section);
    if(typeof selectArenaSettingsTab==='function')selectArenaSettingsTab(arenaSettingsActiveTab,false);
    // The saved language may be applied after this script.
    new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  }
  void install().catch(()=>{});
})();
