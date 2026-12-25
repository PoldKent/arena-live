// Don Ulo's live voice (v1.17): says names and chat at once, with the same invented voice as the recorded phrases.
// Pocket TTS by Kyutai (CC BY 4.0) in its Spanish ONNX export, run on the processor by sherpa-onnx (Apache-2.0).
// Nothing is sent anywhere: the model is a 165 MB download, checked file by file, or comes inside the Windows app.
import {createHash} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {mkdir,readFile,rename,rm,stat,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

export const LIVE_VOICE=Object.freeze({
  source:'https://huggingface.co/alejandrocordon/hushfox-pocket-tts-es/resolve/main/',
  files:Object.freeze({
    'lm_flow.int8.onnx':[9962530,'bb929fba3fdeec8dd7532229673273b5ea214c88581164e4587ea9ce38f96065'],
    'lm_main.int8.onnx':[76341079,'6ac12c7e93729bf63262c4c687cc8f475f7218ab41121575bb92a316f77e84c0'],
    'encoder.onnx':[39295448,'16b8f8c4e809a885188c4d9d6c654086460b19e17e00865ea27b92bec22d69ae'],
    'decoder.int8.onnx':[22693618,'952e3bb179dcfbcaa50f79a7b133cd94b7c06f50aea108eaa4e8d701197b72ff'],
    'text_conditioner.onnx':[16388343,'31279075102a6d4d046ce10da36c5916d7fe76a0fa5e69098ee4accdef8d505e'],
    'vocab.json':[71300,'fff363eaaccbd86d0bdfbddbc5cb37bf2d7a806db9f46b883ab8f17a7ca8f4b2'],
    'token_scores.json':[125131,'77ee74a998f592a9e2e36f9529c29d3f479e4f56999efb29b5200beb47c26877']
  })
});
export const LIVE_VOICE_BYTES=Object.values(LIVE_VOICE.files).reduce((sum,[size])=>sum+size,0);
// Numbers are read as words (names like «Rayo 7», «con 12 rivales»); long ones, digit by digit.
const ONES='cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' ');
const TENS=['','','','treinta','cuarenta','cincuenta','sesenta','setenta','ochenta','noventa'],HUNDREDS=['','ciento','doscientos','trescientos','cuatrocientos','quinientos','seiscientos','setecientos','ochocientos','novecientos'];
export function spanishNumber(digits){
  const n=Number(digits);if(digits.length>4||(digits.length>1&&digits[0]==='0'))return [...digits].map(d=>ONES[d]).join(' ');
  if(n<30)return ONES[n];if(n<100)return TENS[Math.floor(n/10)]+(n%10?' y '+ONES[n%10]:'');if(n===100)return 'cien';
  if(n<1000)return HUNDREDS[Math.floor(n/100)]+(n%100?' '+spanishNumber(String(n%100)):'');
  return (n<2000?'mil':ONES[Math.floor(n/1000)]+' mil')+(n%1000?' '+spanishNumber(String(n%1000)):'');
}
// The model reads plain sentences: no opening marks or quotes, and always an ending.
export function liveVoiceText(text){
  // The model spells out words in capitals, so shouting is written in small letters.
  const plain=String(text??'').replace(/\p{Lu}{2,}/gu,word=>word.toLowerCase()).replace(/\d+/g,digits=>' '+spanishNumber(digits)+' ').replace(/["“”„«»()[\]¡¿*_~|<>]/g,' ').replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu,' ').replace(/([!?.])\1+/g,'$1').replace(/[‘’]/g,"'").replace(/[–—]/g,',').replace(/\s+/g,' ').replace(/ ([,.!?])/g,'$1').replace(/([!?]) *[.,]/g,'$1').replace(/([.!?…] )(\p{Ll})/gu,(_,end,letter)=>end+letter.toUpperCase()).trim();
  if(!/[\p{L}\p{N}]/u.test(plain))return '';
  return plain.charAt(0).toUpperCase()+plain.slice(1)+(/[.!?…]$/.test(plain)?'':'.');
}
export function wavFrom(samples,rate){
  // Same loudness as the recorded phrases: the spoken part at -19 dB, without clipping.
  const loud=[];let peak=0;for(let i=0;i<samples.length;i+=480){let sum=0,n=0;for(let k=i;k<i+480&&k<samples.length;k++,n++){sum+=samples[k]**2;peak=Math.max(peak,Math.abs(samples[k]));}loud.push(Math.sqrt(sum/n));}
  const top=Math.max(...loud)*.12,voiced=loud.filter(v=>v>top),level=voiced.reduce((a,b)=>a+b,0)/(voiced.length||1),gain=level>.001?Math.min(.112/level,.95/peak,8):1,out=Buffer.alloc(44+samples.length*2);
  out.write('RIFF',0);out.writeUInt32LE(36+samples.length*2,4);out.write('WAVEfmt ',8);out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(1,22);out.writeUInt32LE(rate,24);out.writeUInt32LE(rate*2,28);out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write('data',36);out.writeUInt32LE(samples.length*2,40);
  for(let i=0;i<samples.length;i++)out.writeInt16LE(Math.round(samples[i]*gain*32767),44+i*2);return out;
}
export function samplesFrom(wav){
  let at=12;while(wav.toString('latin1',at,at+4)!=='data')at+=8+wav.readUInt32LE(at+4);
  const n=Math.floor(Math.min(wav.readUInt32LE(at+4),wav.length-at-8)/2),out=new Float32Array(n);for(let i=0;i<n;i++)out[i]=wav.readInt16LE(at+8+i*2)/32768;return {samples:out,rate:wav.readUInt32LE(24)};
}
const here=dirname(fileURLToPath(import.meta.url)),size=file=>stat(file).then(s=>s.size,()=>-1);
export function createLiveVoice({dir=process.env.ARENA_LIVE_VOICE_DIR||join(homedir(),'.arena-live','voz-en-vivo'),bundled=process.env.ARENA_LIVE_VOICE_BUNDLED||'',samples=join(here,'voices'),load=()=>import('sherpa-onnx-node'),fetchImpl=fetch,threads=2}={}){
  const state={busy:false,percent:null,error:'',supported:true};let engine=null,opening=null,line=Promise.resolve(),voices={};
  const whole=async folder=>{if(!folder)return false;for(const [name,[bytes]] of Object.entries(LIVE_VOICE.files))if(await size(join(folder,name))!==bytes)return false;return true;};
  const home=async()=>await whole(bundled)?bundled:await whole(dir)?dir:'';
  async function prepare(){
    if(state.busy)return false;Object.assign(state,{busy:true,percent:0,error:''});
    try{
      try{await load();}catch{state.supported=false;throw Error('Este equipo no puede usar la voz en vivo.');}
      if(await home())return true;await mkdir(dir,{recursive:true});let done=0;
      for(const [name,[bytes,sha]] of Object.entries(LIVE_VOICE.files)){
        const file=join(dir,name),part=file+'.part';if(await size(file)===bytes){done+=bytes;continue;}
        const answer=await fetchImpl(LIVE_VOICE.source+name);if(!answer.ok)throw Error('Descarga '+answer.status);
        const hash=createHash('sha256'),out=createWriteStream(part);let got=0;
        try{for await(const chunk of answer.body){got+=chunk.length;if(got>bytes)throw Error('Archivo inesperado');hash.update(chunk);state.percent=Math.floor((done+got)/LIVE_VOICE_BYTES*100);if(!out.write(chunk))await new Promise(r=>out.once('drain',r));}}
        finally{await new Promise(r=>out.end(r));}
        if(got!==bytes||hash.digest('hex')!==sha){await rm(part,{force:true});throw Error('El archivo '+name+' no coincide');}
        await rename(part,file);done+=bytes;
      }
      return true;
    }catch(error){state.error=error.message;return false;}finally{state.busy=false;state.percent=null;}
  }
  function open(){
    return opening||=(async()=>{
      const from=await home();if(!from)throw Error('Falta preparar la voz.');
      let sherpa;try{sherpa=await load();sherpa=sherpa.default||sherpa;}catch(error){state.supported=false;throw error;}
      const at=name=>join(from,name);
      engine={sherpa,tts:await sherpa.OfflineTts.createAsync({model:{pocket:{lmFlow:at('lm_flow.int8.onnx'),lmMain:at('lm_main.int8.onnx'),encoder:at('encoder.onnx'),decoder:at('decoder.int8.onnx'),textConditioner:at('text_conditioner.onnx'),vocabJson:at('vocab.json'),tokenScoresJson:at('token_scores.json'),voiceEmbeddingCacheCapacity:4},numThreads:threads,provider:'cpu',debug:false},maxNumSentences:1})};
      return engine;
    })().catch(error=>{opening=null;state.error=error.message;throw error;});
  }
  // Two samples of the same voice: one shouting with emotion and one cheerful. The model copies the mood of the sample.
  const own=kind=>join(dir,'mi-voz-'+kind+'.wav');
  async function owner(){try{return JSON.parse(await readFile(join(dir,'mi-voz.json'),'utf8')).name||'';}catch{return '';}}
  // The recordings of an imported narrator, or those of the narrator of the game.
  async function sampleOf(mood,wanted){
    const mine=wanted&&!!await owner(),who=mine?'own':'game';
    if(!voices[who]){const load=async kind=>{const {samples:audio,rate}=samplesFrom(await readFile(mine?own(kind):join(samples,kind+'.wav')));return {referenceAudio:audio,referenceSampleRate:rate};};voices[who]={emocion:await load('emocion'),normal:await load('normal')};}
    return voices[who][mood==='normal'?'normal':'emocion'];
  }
  async function setVoice({name,emocion,normal}){
    for(const wav of [emocion,normal]){let seconds=0;try{const {samples:audio,rate}=samplesFrom(wav);seconds=audio.length/rate;}catch{/* Not a wav. */}if(!(seconds>=4&&seconds<=20))throw Error('Cada grabación debe durar entre 5 y 15 segundos.');}
    await mkdir(dir,{recursive:true});await writeFile(own('emocion'),emocion);await writeFile(own('normal'),normal);await writeFile(join(dir,'mi-voz.json'),JSON.stringify({name}));voices={};
  }
  async function clearVoice(){await Promise.all(['mi-voz.json','mi-voz-emocion.wav','mi-voz-normal.wav'].map(name=>rm(join(dir,name),{force:true})));voices={};}
  // One phrase at a time: two at once would only make both late.
  function speech({input,mood='emocion',own=true,steps=2,temperature=.7,extra={}}){
    const text=liveVoiceText(input);if(!text)return Promise.reject(Error('Falta el texto.'));
    const turn=line.then(async()=>{
      const {sherpa,tts}=await open(),voice=await sampleOf(mood,own),audio=await tts.generateAsync({text,enableExternalBuffer:false,generationConfig:new sherpa.GenerationConfig({...voice,numSteps:steps,speed:1,silenceScale:.2,extra:{temperature,max_reference_audio_len:15,...extra}})});
      if(!audio.samples?.length)throw Error('La voz no respondió.');return {type:'audio/wav',data:wavFrom(audio.samples,audio.sampleRate),seconds:audio.samples.length/audio.sampleRate};
    });
    line=turn.catch(()=>{});return turn;
  }
  // Whose recordings come with the game: the page only mixes them with phrases of the same voice.
  const builtin=async()=>{try{return JSON.parse(await readFile(join(samples,'voz.json'),'utf8')).name||'';}catch{return '';}};
  return {state,prepare,open,speech,setVoice,clearVoice,async status(){return {...state,voice:await builtin(),ready:!!await home(),running:!!engine,own:await owner(),megabytes:Math.round(LIVE_VOICE_BYTES/1e6)};}};
}
