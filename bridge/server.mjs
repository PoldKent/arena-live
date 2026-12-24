import {randomUUID} from 'node:crypto';
import {LiveSession} from './live-session.mjs';
import {createVoiceEngine} from './voice-engine.mjs';
import {createLiveVoice} from './voice-live.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { normalizeTikTokChat, normalizeCreatorHandle } from './chat-normalize.mjs';
import { normalizeTikTokLike, normalizeTikTokShare, normalizeTikTokSupport, normalizeTikTokRoomUser, normalizeTikTokMember } from './social-normalize.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const HOST = '127.0.0.1'; // Intentional: never expose game control endpoints to the LAN/Internet.
const PORT = Number(process.env.PORT || 4173);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error('Puerto inválido.');
const { version: VERSION } = JSON.parse(await readFile(resolve(ROOT, 'package.json'), 'utf8'));
// Se lee en cada uso: la app de Windows puede cambiar la cuenta sin reiniciar el servidor.
const tiktokUsername = () => normalizeCreatorHandle(process.env.TIKTOK_USERNAME || 'polkent.live');
tiktokUsername();
const ORIGIN = `http://${HOST}:${PORT}`;
const wss = new WebSocketServer({ noServer: true, maxPayload: 8192 });
const connectedSockets = new Set();
let controller = null;
const recentEventIds = new Map();
const recentLikeIds = new Map();
const recentShareIds = new Map();
const recentSupportIds = new Map();
let liveViewerCount=null;

function snapshot() {
  return {
    type: 'status', ...liveSession.status, account: `@${tiktokUsername()}`,
    viewers: connectedSockets.size, localWindows: connectedSockets.size, liveViewerCount,
    capabilities:{comments:true,socialEvents:true,taps:true,shares:true,follows:true,gifts:true,subscriptions:true,audience:true}, controllerConnected: controller?.readyState === WebSocket.OPEN,
    version: VERSION
  };
}
function push(ws, payload) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
}
function updateStatus() {
  const message = snapshot();
  for (const ws of connectedSockets) push(ws, { ...message, isController: ws === controller,clientId:ws.clientId,canClaimControl:!controller });
}
function sendToController(payload) {
  if (controller?.readyState !== WebSocket.OPEN) return false;
  // Preserve all chat routing / throttles in the game itself: do not call support().
  push(controller, payload);
  return true;
}
function publishChat(event) {
  const chat = normalizeTikTokChat(event);
  if (!chat) return;
  if (chat.eventId) {
    if (recentEventIds.has(chat.eventId)) return;
    recentEventIds.set(chat.eventId, Date.now());
    if (recentEventIds.size > 3000) {
      for (const [key, time] of recentEventIds) {
        if (Date.now() - time > 120_000 || recentEventIds.size > 2500) recentEventIds.delete(key);
        else break;
      }
    }
  }
  sendToController(chat);
}
function publishShare(event) {
  const share=normalizeTikTokShare(event);
  if(!share)return;
  if(share.eventId) {
    if(recentShareIds.has(share.eventId))return;
    recentShareIds.set(share.eventId,Date.now());
    if(recentShareIds.size>2000)for(const [key,time] of recentShareIds) {
      if(Date.now()-time>120000||recentShareIds.size>1500)recentShareIds.delete(key);
      else break;
    }
  }
  sendToController(share);
}
function publishTikTokSupport(kind,event){
  const social=normalizeTikTokSupport(kind,event);
  if(!social)return;
  // No repeat for the same event. Event IDs are scoped by type; guard memory.
  const key=social.eventId?kind+':'+social.eventId:'';
  if(key){
    if(recentSupportIds.has(key))return;
    recentSupportIds.set(key,Date.now());
    if(recentSupportIds.size>2000)for(const [id,time] of recentSupportIds){
      if(Date.now()-time>120000||recentSupportIds.size>1500)recentSupportIds.delete(id);
      else break;
    }
  }
  sendToController(social);
}
function publishRoomUser(event){
  const value=normalizeTikTokRoomUser(event);
  if(!value)return;
  liveViewerCount=value.count;
  sendToController(value);
}
function publishMember(event){
  const value=normalizeTikTokMember(event);
  if(value)sendToController(value); // Informational; joining still requires a tap.
}
function publishLike(event) {
  const like = normalizeTikTokLike(event);
  if (!like) return;
  if (like.eventId) {
    if (recentLikeIds.has(like.eventId)) return;
    recentLikeIds.set(like.eventId, Date.now());
    if (recentLikeIds.size > 2000) {
      for (const [key, timestamp] of recentLikeIds) {
        if (Date.now() - timestamp > 120000 || recentLikeIds.size > 1500) recentLikeIds.delete(key);
        else break;
      }
    }
  }
  sendToController(like);
}

const liveSession=new LiveSession({
  async createConnection(){
    const imported=await import('tiktok-live-connector');
    const C=imported.TikTokLiveConnection||imported.default?.TikTokLiveConnection;
    if(!C)throw new Error('TikTokLiveConnection no disponible.');
    // 2.5.0 requires an options object; skip historical chat during reconnections.
    return new C(tiktokUsername(),{processInitialData:false});
  },
  onChat:publishChat,onLike:publishLike,onShare:publishShare,
  onSupport:publishTikTokSupport,onRoomUser:publishRoomUser,onMember:publishMember,onStatus:updateStatus
});
const connectLive=()=>liveSession.connect();
const disconnectLive=()=>liveSession.disconnect();

function json(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': ORIGIN
  });
  res.end(JSON.stringify(body));
}
function isLocalOrigin(req) {
  const rawHost = req.headers.host || '';
  const origin = req.headers.origin;
  return rawHost === `${HOST}:${PORT}` && (!origin || origin === ORIGIN);
}
async function requestBody(req) {
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) throw new Error('Content-Type debe ser application/json');
  let text = '';
  for await (const part of req) {
    text += part;
    if (text.length > 4096) throw new Error('Mensaje demasiado largo.');
  }
  return JSON.parse(text || '{}');
}
// v1.16 · The narrator's own voice, made on this PC (bridge/voice-engine.mjs). Same local-only rule as every route here.
const voiceEngine=createVoiceEngine();
// v1.17 · The voice that says names and chat while the LIVE runs (bridge/voice-live.mjs).
const liveVoice=createLiveVoice();let liveSample=null;
async function rawBody(req,limit){const parts=[];let size=0;for await(const part of req){size+=part.length;if(size>limit)throw new Error('El audio pesa demasiado (máximo 25 MB).');parts.push(part);}return Buffer.concat(parts);}
const voiceText=(value,max)=>String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
const voiceHeader=(req,name,max)=>{try{return voiceText(decodeURIComponent(String(req.headers[name]||'')),max);}catch{return '';}};
async function liveVoiceRoute(req,res,route){
  if(req.method==='GET'&&route==='status')return json(res,200,await liveVoice.status());
  if(req.method!=='POST')return json(res,404,{error:'Ruta inexistente.'});
  if(route==='sample'){
    // The two recordings arrive one after the other; the voice changes only when both are here.
    const kind=voiceHeader(req,'x-voice-kind',10),name=voiceHeader(req,'x-voice-name',60);
    if(req.headers['x-voice-allowed']!=='yes')return json(res,400,{error:'Hace falta el permiso de quien habla.'});
    if(!name||!['emocion','normal'].includes(kind)||String(req.headers['content-type']).split(';')[0]!=='audio/wav')return json(res,400,{error:'Falta el nombre o la grabación.'});
    const data=await rawBody(req,5e6);if(kind==='emocion'){liveSample=data;return json(res,200,{saved:kind});}
    if(!liveSample)return json(res,400,{error:'Falta la grabación con emoción.'});
    try{await liveVoice.setVoice({name,emocion:liveSample,normal:data});}catch(error){return json(res,400,{error:error.message});}finally{liveSample=null;}
    return json(res,200,{saved:kind});
  }
  const body=await requestBody(req);
  if(route==='prepare'){void liveVoice.prepare().then(ok=>ok&&liveVoice.speech({input:'Hola.'})).catch(()=>{});return json(res,202,{started:true});}
  if(route==='reset'){await liveVoice.clearVoice();return json(res,200,{reset:true});}
  if(route==='speech'){
    const input=voiceText(body.input,220);if(!input)return json(res,400,{error:'Falta el texto.'});
    const audio=await liveVoice.speech({input,mood:body.mood==='normal'?'normal':'emocion'});res.writeHead(200,{...noCache,'Content-Type':audio.type});return res.end(audio.data);
  }
  return json(res,404,{error:'Ruta inexistente.'});
}
async function voiceRoute(req,res,route){
  if(route.startsWith('live/'))return liveVoiceRoute(req,res,route.slice(5));
  if(req.method==='GET'&&route==='status')return json(res,200,await voiceEngine.status());
  if(req.method!=='POST')return json(res,404,{error:'Ruta inexistente.'});
  if(route==='clone'){
    const type=String(req.headers['content-type']||'').split(';')[0],kinds={'audio/wav':'wav','audio/x-wav':'wav','audio/wave':'wav','audio/mpeg':'mp3','audio/mp3':'mp3','audio/ogg':'ogg','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/flac':'flac','audio/webm':'webm'};
    const name=voiceHeader(req,'x-voice-name',60),text=voiceHeader(req,'x-voice-text',900);
    if(!kinds[type])return json(res,400,{error:'Usa un audio wav, mp3, m4a, ogg o flac.'});
    if(!name||!text)return json(res,400,{error:'Falta el nombre de la voz o lo que dice la grabación.'});
    if(req.headers['x-voice-allowed']!=='yes')return json(res,400,{error:'Hace falta el permiso de quien habla.'});
    void voiceEngine.clone({name,text,audio:await rawBody(req,25e6),type,filename:'voz.'+kinds[type]});return json(res,202,{started:true});
  }
  const body=await requestBody(req);
  if(route==='prepare'){void voiceEngine.prepare();return json(res,202,{started:true});}
  if(route==='wake'){void voiceEngine.wake();return json(res,202,{started:true});}
  if(route==='stop'){await voiceEngine.stop();return json(res,200,{stopped:true});}
  if(route==='remove'){void voiceEngine.remove();return json(res,202,{started:true});}
  if(route==='design'){const name=voiceText(body.name,60),description=voiceText(body.description,900);if(!name||description.length<10)return json(res,400,{error:'Falta el nombre o la descripción de la voz.'});void voiceEngine.design({name,description});return json(res,202,{started:true});}
  if(route==='speech'){
    const voice=voiceText(body.voice,80),input=voiceText(body.input,300);if(!voice||!input)return json(res,400,{error:'Falta la voz o el texto.'});
    const audio=await voiceEngine.speech({voice,input});res.writeHead(200,{...noCache,'Content-Type':audio.type});return res.end(audio.data);
  }
  return json(res,404,{error:'Ruta inexistente.'});
}
const noCache = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const server = createServer(async (req, res) => {
  if (!isLocalOrigin(req)) return json(res, 403, { error: 'Acceso no permitido.' });
  const pathname = new URL(req.url || '/', ORIGIN).pathname;
  try {
    if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      const html = await readFile(resolve(ROOT, 'index.html'), 'utf8');
      const injected = html.replace(/<\/body>\s*<\/html>\s*$/i,
        '<script src="/bridge-client.js" defer></script>\n</body>\n</html>');
      res.writeHead(200, { ...noCache, 'Content-Type': 'text/html; charset=utf-8' });
      res.end(injected);
      return;
    }
    // PC preview of the *official generated mobile package*, built from the same full game.
    // Keep bridge routes separate: /mobile uses local simulation, / uses TikTok LIVE.
    if(req.method==='GET'&&(pathname==='/mobile'||pathname==='/mobile/')){
      try{
        const html=await readFile(resolve(ROOT,'dist',`Arena-Live-v${VERSION}-movil.html`),'utf8');
        res.writeHead(200,{...noCache,'Content-Type':'text/html; charset=utf-8'});
        res.end(html);
      }catch(error){
        if(error?.code!=='ENOENT')throw error;
        return json(res,404,{error:'Falta el paquete móvil. Ejecuta npm.cmd run build:mobile y vuelve a abrir /mobile.'});
      }
      return;
    }
    if(req.method==='GET'&&['/engine/arena-core.js','/engine/arena-render.js','/engine/arena-audio.js','/engine/arena-settings.js','/engine/arena-balance-evidence.js','/engine/arena-voice.js','/engine/arena-game.js'].includes(pathname)){res.writeHead(200,{...noCache,'Content-Type':'text/javascript; charset=utf-8'});res.end(await readFile(resolve(ROOT,pathname.slice(1))));return;}
    if (req.method === 'GET' && pathname === '/bridge-client.js') {
      const script = await readFile(resolve(__dirname, 'bridge-client.js'), 'utf8');
      res.writeHead(200, { ...noCache, 'Content-Type': 'text/javascript; charset=utf-8' });
      res.end(script);
      return;
    }
    if (req.method === 'GET' && pathname === '/styles/arena-ui.css') {
      const css = await readFile(resolve(ROOT, 'styles/arena-ui.css'));
      res.writeHead(200, { ...noCache, 'Content-Type': 'text/css; charset=utf-8' });
      res.end(css);
      return;
    }
    if(pathname.startsWith('/api/voice/'))return await voiceRoute(req,res,pathname.slice(11));
    if (req.method === 'GET' && pathname === '/api/status') return json(res, 200, snapshot());
    if (req.method === 'POST' && pathname === '/api/connect') {
      void connectLive();
      return json(res, 202, { status: 'connecting' });
    }
    if (req.method === 'POST' && pathname === '/api/disconnect') {
      void disconnectLive();
      return json(res, 200, { status: 'disconnected' });
    }
    if(req.method==='POST'&&pathname==='/api/claim-control'){
      const {clientId}=await requestBody(req);const client=[...connectedSockets].find(ws=>ws.clientId===clientId&&ws.readyState===WebSocket.OPEN);
      if(!client)return json(res,400,{error:'Ventana no disponible.'});
      if(controller&&controller!==client)return json(res,409,{error:'Otra ventana recibe el chat.'});
      controller=client;updateStatus();return json(res,200,{claimed:true});
    }
    if (req.method === 'POST' && pathname === '/api/test-chat') {
      if (process.env.NODE_ENV === 'production') return json(res, 403, { error: 'Prueba desactivada.' });
      const body = await requestBody(req);
      const chat = normalizeTikTokChat({ uniqueId: body.username || 'arena_prueba', comment: body.message || '!guerrero' });
      if (!chat) return json(res, 400, { error: 'Nombre o mensaje inválido.' });
      return json(res, 200, { sent: sendToController(chat), chat });
    }
    if(req.method==='POST'&&pathname==='/api/test-share'){
      if(process.env.NODE_ENV==='production')return json(res,403,{error:'Prueba desactivada.'});
      const body=await requestBody(req);
      const share=normalizeTikTokShare({user:{displayId:body.username||'arena_prueba'}});
      if(!share)return json(res,400,{error:'Usuario inválido.'});
      return json(res,200,{sent:sendToController({...share,source:'test'})});
    }
    if(req.method==='POST'&&pathname==='/api/test-social'){
      if(process.env.NODE_ENV==='production')return json(res,403,{error:'Prueba desactivada.'});
      const body=await requestBody(req);
      const type=String(body.eventType||'');
      if(!['follow','gift','subscribe'].includes(type))return json(res,400,{error:'Interacción no admitida.'});
      const social=normalizeTikTokSupport(type,{
        user:{displayId:body.username||'arena_prueba'},giftName:'Regalo de prueba',
        repeatCount:1,repeatEnd:true
      });
      if(!social)return json(res,400,{error:'Usuario inválido.'});
      return json(res,200,{sent:sendToController({...social,source:'test'})});
    }
    if (req.method === 'POST' && pathname === '/api/test-like') {
      if (process.env.NODE_ENV === 'production') return json(res, 403, { error: 'Prueba desactivada.' });
      const body = await requestBody(req);
      const like = normalizeTikTokLike({ user: { displayId: body.username || 'arena_prueba' }, count: body.count ?? 10 });
      if (!like) return json(res, 400, { error: 'Usuario o cantidad de taps inválida.' });
      return json(res, 200, { sent: sendToController({ ...like, source: 'test' }) });
    }
    json(res, 404, { error: 'Ruta inexistente.' });
  } catch (e) { json(res, 400, { error: String(e?.message || e).slice(0, 200) }); }
});

server.on('upgrade', (req, socket, head) => {
  if (!isLocalOrigin(req) || new URL(req.url || '/', ORIGIN).pathname !== '/ws') {
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
});
wss.on('connection', ws => {
  ws.clientId=randomUUID();ws.isAlive=true;ws.on('pong',()=>{ws.isAlive=true;});
  connectedSockets.add(ws);
  if (!controller || controller.readyState !== WebSocket.OPEN) controller = ws;
  updateStatus();
  ws.on('close', () => {
    connectedSockets.delete(ws);
    if (ws === controller) controller = null;
    updateStatus();
  });
  // Intentionally no inbound game-control messages: all operations use local JSON POST endpoints.
});

server.listen(PORT, HOST, () => {
  console.log(`Arena Live: ${ORIGIN}`);
  console.log(`Versión ${VERSION} · TikTok y equilibrio integrados`);
  console.log(`TikTok: @${tiktokUsername()} (desconectado hasta que pulses Conectar)`);
  console.log('El puente solo escucha en 127.0.0.1. No utiliza contraseña de TikTok.');
});

const heartbeat=setInterval(()=>{for(const ws of connectedSockets){if(!ws.isAlive){ws.terminate();continue;}ws.isAlive=false;ws.ping();}},30000);heartbeat.unref();
let stopping=false;
async function shutdown() {
  if(stopping)return;stopping=true;clearInterval(heartbeat);
  for(const ws of connectedSockets)ws.close(1001,'Servidor detenido');
  const deadline=setTimeout(()=>{server.closeAllConnections();for(const ws of connectedSockets)ws.terminate();},1000);deadline.unref();
  await Promise.allSettled([Promise.race([voiceEngine.stop(),new Promise(r=>setTimeout(r,700))]),disconnectLive(),new Promise(r=>wss.close(r)),new Promise(r=>server.close(r))]);
  clearTimeout(deadline);if(process.env.NODE_ENV==='test'&&process.connected)process.disconnect();
}
process.once('SIGTERM', () => { void shutdown(); });
process.once('SIGINT', () => { void shutdown(); });
if(process.env.NODE_ENV==='test'&&process.send)process.on('message',message=>{if(message==='arena-test-shutdown')void shutdown();});
