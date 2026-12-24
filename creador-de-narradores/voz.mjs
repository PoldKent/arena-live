// La voz: Pocket TTS de Kyutai (CC BY 4.0) en su versión en español, ejecutada en el procesador con sherpa-onnx (Apache-2.0).
// Copia la voz y el ánimo de la muestra que se le da. Nada sale de esta PC; solo se bajan 165 MB la primera vez.
// Es la misma voz que usa Arena Live en su app de Windows (bridge/voice-live.mjs).
import {mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {complete,download} from './descarga.mjs';

export const VOZ=Object.freeze({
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
export const VOZ_BYTES=Object.values(VOZ.files).reduce((sum,[size])=>sum+size,0);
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
export function textoParaVoz(text){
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
export const secondsOf=wav=>{const {samples,rate}=samplesFrom(wav);return samples.length/rate;};

// La voz copia de 15 segundos como mucho. De un audio más largo se queda con el tramo de más habla (o, para el audio
// con emoción, de más fuerza), cortado siempre en una pausa para no partir palabras.
export const MUESTRA_SEGUNDOS=15;
export function mejorParte(wav,kind='normal'){
  const {samples,rate}=samplesFrom(wav),step=Math.round(rate*.05),most=Math.floor(MUESTRA_SEGUNDOS*rate/step);
  if(samples.length<=MUESTRA_SEGUNDOS*rate)return wav;
  const loud=[];for(let i=0;i+step<=samples.length;i+=step){let sum=0;for(let k=i;k<i+step;k++)sum+=samples[k]**2;loud.push(Math.sqrt(sum/step));}
  const level=[...loud].sort((a,b)=>a-b)[Math.floor(loud.length*.95)],voiced=loud.map(v=>v>level*.12),sums=[0];
  voiced.forEach((on,i)=>sums.push(sums[i]+(on?(kind==='emocion'?Math.min(loud[i]/level,1.2):1):0)));
  // Pausas: al menos 150 ms sin voz. Se corta en su mitad.
  const cuts=[0];for(let i=0,from=0;i<=voiced.length;i++)if(voiced[i]||i===voiced.length){if(i-from>=3)cuts.push((i+from)>>1);from=i+1;}cuts.push(loud.length);
  let best=null;const consider=(from,to)=>{const value=sums[to]-sums[from];if(!best||value>best.value)best={from,to,value};};
  for(const from of cuts){const ends=cuts.filter(to=>to-from>=100&&to-from<=most);if(ends.length)consider(from,ends.at(-1));}
  // Alguien que habla sin una sola pausa: el mejor tramo de 15 segundos, sin más.
  if(!best)for(let from=0;from+most<=loud.length;from+=10)consider(from,from+most);
  const part=samples.slice(best.from*step,best.to*step),out=Buffer.alloc(44+part.length*2);
  out.write('RIFF',0);out.writeUInt32LE(36+part.length*2,4);out.write('WAVEfmt ',8);out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(1,22);out.writeUInt32LE(rate,24);out.writeUInt32LE(rate*2,28);out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write('data',36);out.writeUInt32LE(part.length*2,40);
  for(let i=0;i<part.length;i++)out.writeInt16LE(Math.round(part[i]*32767),44+i*2);return out;
}

export function createVoz({dir,load=()=>import('sherpa-onnx-node'),fetchImpl=fetch,threads=4}){
  const models=join(dir,'modelo-voz'),sample=kind=>join(dir,'audio-'+kind+'.wav');let engine=null,samples=null;
  async function prepare(onPercent){await download({...VOZ,dir:models,fetchImpl,onPercent});}
  async function open(){
    if(engine)return engine;
    let sherpa=await load();sherpa=sherpa.default||sherpa;const at=name=>join(models,name);
    return engine={sherpa,tts:await sherpa.OfflineTts.createAsync({model:{pocket:{lmFlow:at('lm_flow.int8.onnx'),lmMain:at('lm_main.int8.onnx'),encoder:at('encoder.onnx'),decoder:at('decoder.int8.onnx'),textConditioner:at('text_conditioner.onnx'),vocabJson:at('vocab.json'),tokenScoresJson:at('token_scores.json'),voiceEmbeddingCacheCapacity:4},numThreads:threads,provider:'cpu',debug:false},maxNumSentences:1})};
  }
  // Dos audios de la misma persona: uno casi gritando y otro alegre. La voz copia el ánimo de cada uno.
  async function setAudios({emocion,normal}){
    for(const wav of [emocion,normal]){let seconds=0;try{seconds=secondsOf(wav);}catch{/* No es un wav. */}if(!(seconds>=5))throw Error('Cada audio debe durar al menos 5 segundos.');}
    await mkdir(dir,{recursive:true});await writeFile(sample('emocion'),mejorParte(emocion,'emocion'));await writeFile(sample('normal'),mejorParte(normal));samples=null;
  }
  async function audios(){try{return {emocion:await readFile(sample('emocion')),normal:await readFile(sample('normal'))};}catch{return null;}}
  async function clear(){samples=null;await Promise.all(['emocion','normal'].map(kind=>rm(sample(kind),{force:true})));}
  async function say({text,mood='emocion',temperature=.7}){
    const line=textoParaVoz(text);if(!line)throw Error('Falta el texto.');
    if(!samples){
      const saved=await audios();if(!saved)throw Error('Faltan los dos audios.');
      samples=Object.fromEntries(Object.entries(saved).map(([kind,wav])=>{const {samples:audio,rate}=samplesFrom(wav);return [kind,{referenceAudio:audio,referenceSampleRate:rate}];}));
    }
    const {sherpa,tts}=await open(),audio=await tts.generateAsync({text:line,enableExternalBuffer:false,generationConfig:new sherpa.GenerationConfig({...samples[mood],numSteps:2,speed:1,silenceScale:.2,extra:{temperature,max_reference_audio_len:MUESTRA_SEGUNDOS}})});
    if(!audio.samples?.length)throw Error('La voz no respondió.');
    return wavFrom(audio.samples,audio.sampleRate);
  }
  return {prepare,setAudios,audios,clear,say,ready:()=>complete(models,VOZ.files)};
}
