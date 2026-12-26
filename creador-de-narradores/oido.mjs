// El oído: transcribe cada frase (Whisper base, MIT, con sherpa-onnx) para repetir las que no se entienden.
import {join} from 'node:path';
import {complete,download} from './descarga.mjs';
import {comoSuena,samplesFrom,secondsOf} from './voz.mjs';

export const OIDO=Object.freeze({
  source:'https://huggingface.co/csukuangfj/sherpa-onnx-whisper-base/resolve/main/',
  files:Object.freeze({
    'base-encoder.int8.onnx':[29120534,'0b8fb1304b6109976038efff5ace81720e00386f3ff6b54ee8c75291ca0a1e11'],
    'base-decoder.int8.onnx':[130672026,'9759d217388a01b3a4c7c15533201067b48ae819c4daafc8624e64b9409dc02d'],
    'base-tokens.txt':[816730,'b34b360dbb493e781e479794586d661700670d65564001f23024971d1f2fa126']
  })
});
const NUMBERS={'1':'uno','2':'dos','3':'tres'};
const words=text=>(String(text).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().match(/[a-z0-9]+/g)||[]).map(w=>NUMBERS[w]||w);
// Las letras que suenan igual se comparan igual, y sin espacios: «a pelear» y «apelear» son la misma frase.
// «Knock out» lo escribe de muchas maneras: nock out, noc out, no cout, nocaud.
const sounds=text=>words(text).join(' ').replace(/\b(?:k?nock?t?|no) ?(?:c?out|c?au[td]|coud)\b/g,'noc aut').replace(/ /g,'').replace(/ch/g,'x').replace(/h/g,'').replace(/v/g,'b').replace(/ll/g,'y').replace(/z|c(?=[ei])/g,'s').replace(/qu(?=[ei])|c/g,'k').replace(/g(?=[ei])/g,'j');
function distance(a,b){
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const next=[i];for(let k=1;k<=b.length;k++)next[k]=Math.min(next[k-1]+1,row[k]+1,row[k-1]+(a[i-1]===b[k-1]?0:1));row=next;}
  return row[b.length];
}
// De 0 a 1: cuánto se parece lo que se oyó a la frase. Una duración rara también resta.
export function score(text,heard,seconds){
  const wanted=sounds(comoSuena(text)),got=sounds(comoSuena(heard)),letters=text.replace(/\P{L}/gu,'').length,odd=seconds<letters*.035||seconds>letters*.14+2;
  return Math.max(0,1-distance(wanted,got)/wanted.length-(odd?.5:0));
}
export function createOido({dir,load=()=>import('sherpa-onnx-node'),fetchImpl=fetch,threads=4}){
  const models=join(dir,'modelo-oido');let ear=null;
  async function open(){
    if(ear)return ear;let sherpa=await load();sherpa=sherpa.default||sherpa;const at=name=>join(models,name);
    return ear=new sherpa.OfflineRecognizer({featConfig:{sampleRate:16000,featureDim:80},modelConfig:{whisper:{encoder:at('base-encoder.int8.onnx'),decoder:at('base-decoder.int8.onnx'),language:'es',task:'transcribe',tailPaddings:-1},tokens:at('base-tokens.txt'),numThreads:threads,provider:'cpu',debug:0}});
  }
  async function hear(wav){
    const listener=await open(),{samples,rate}=samplesFrom(wav),stream=listener.createStream();
    // El silencio final le da tiempo de escribir las frases muy cortas.
    const calm=new Float32Array(samples.length+rate*2);calm.set(samples);stream.acceptWaveform({sampleRate:rate,samples:calm});const heard=((await listener.decodeAsync?.(stream))??(listener.decode(stream),listener.getResult(stream))).text?.trim()||'';
    return heard;
  }
  async function judge(text,wav){const heard=await hear(wav);return {heard,score:score(text,heard,secondsOf(wav))};}
  return {hear,judge,prepare:onPercent=>download({...OIDO,dir:models,fetchImpl,onPercent}),ready:()=>complete(models,OIDO.files)};
}
