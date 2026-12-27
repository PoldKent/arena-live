// La voz: Qwen3-TTS 1.7B Base (Apache-2.0), ejecutada en esta PC por audio.cpp (motor.mjs).
// Copia la voz y el ánimo de la muestra que se le da. Nada sale de esta PC; solo se bajan 2,7 GB la primera vez.
import {access,mkdir,readFile,rm,statfs,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {complete,download} from './descarga.mjs';
import {createMotor} from './motor.mjs';

export const VOZ=Object.freeze({
  source:'https://huggingface.co/audio-cpp/audio.cpp-gguf/resolve/b0cc520b36ebcf0434a97184224a670677379895/Qwen3-TTS-12Hz-1.7B-Base-GGUF/',
  files:Object.freeze({'qwen3-tts-12hz-1.7b-base-q8_0_v2.gguf':[2695186240,'92641a8022d521efd79a5db45e952589b3f2b781680f9abfcf26f075d37b86c6']})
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
// PolKent: «K.O.» se dice «knock out», nunca «ka o». La voz lo pronuncia bien escrito así, y sin acento cuando va
// primero. Los nombres de los poderes se escriben como suenan en español.
const SUENA=Object.freeze({ryuhado:'riujado',hayate:'hhayate',ragnarok:'rágnarok',ymir:'ímir',golem:'gólem',kukulkan:'cuculcán',avalon:'ávalon',hanabi:'janábi',ryujin:'riu-yin',rashomon:'rashomón',excalibur:'excálibur',camelot:'cámelot',hana:'jana',kenji:'ken-yi'});
export const comoSuena=text=>String(text??'').replace(/(?<!\p{L})(?:k\s?\.?\s?o(?:\.(?!\p{L}))?|knock[\s-]?out|nocaut)(?!\p{L})/giu,(_,at,all)=>/\p{L}/u.test(all.slice(0,at))?'noc áut':'noc aut').replace(/\p{L}+/gu,word=>{const said=SUENA[word.toLowerCase()];return !said?word:/^\p{Lu}/u.test(word)?said.charAt(0).toUpperCase()+said.slice(1):said;});
// The model reads plain sentences: no opening marks or quotes, and always an ending.
export function textoParaVoz(text){
  // The model spells out words in capitals, so shouting is written in small letters.
  const plain=comoSuena(text).replace(/\p{Lu}{2,}/gu,word=>word.toLowerCase()).replace(/\d+/g,digits=>' '+spanishNumber(digits)+' ').replace(/["“”„«»()[\]¡¿*_~|<>]/g,' ').replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu,' ').replace(/([!?.])\1+/g,'$1').replace(/[‘’]/g,"'").replace(/[–—]/g,',').replace(/\s+/g,' ').replace(/ ([,.!?])/g,'$1').replace(/([!?]) *[.,]/g,'$1').replace(/([.!?…] )(\p{Ll})/gu,(_,end,letter)=>end+letter.toUpperCase()).trim();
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
// En qué segundo está la mitad de cada pausa de una frase con comas («Gorr, acaba de eliminar, a Ulf»). Una pausa de verdad dura
// bastante más que el corte de una «p» o una «t»: si no se distinguen, devuelve null y se hace otra toma. Con flojo, las mejores que haya.
export function pausas(wav,n,flojo=false){
  const {samples,rate}=samplesFrom(wav),step=Math.round(rate*.01),loud=[];
  for(let i=0;i+step<=samples.length;i+=step){let sum=0;for(let k=i;k<i+step;k++)sum+=samples[k]**2;loud.push(Math.sqrt(sum/step));}
  const floor=Math.max(...loud)*.03,first=loud.findIndex(v=>v>floor),last=loud.findLastIndex(v=>v>floor),gaps=[];
  for(let i=first;i<last;i++)if(loud[i]<=floor){let end=i;while(loud[end]<=floor)end++;gaps.push([i,end]);i=end;}
  gaps.sort((a,b)=>b[1]-b[0]-a[1]+a[0]);const size=k=>gaps[k]?(gaps[k][1]-gaps[k][0])/100:0;
  if(size(n-1)<(flojo?.05:.15)||(!flojo&&size(n)>size(n-1)*.75))return null;
  return gaps.slice(0,n).map(([from,to])=>+((from+to)/200).toFixed(3)).sort((a,b)=>a-b);
}
// Cada parte de una frase, separada en la mitad de sus pausas.
export function trozos(wav,cortes){const {samples,rate}=samplesFrom(wav),edges=[0,...cortes.map(at=>Math.round(at*rate)),samples.length];return edges.slice(1).map((end,i)=>wavFrom(samples.subarray(edges[i],end),rate));}
// El tono de la voz (Hz, mediana de los tramos con voz): al gritar, sube.
export function tono(wav){
  const {samples,rate}=samplesFrom(wav),step=Math.max(1,Math.round(rate/8000)),hz=rate/step,size=320,low=[],loud=[],found=[];let top=0;
  for(let i=0;i+step<=samples.length;i+=step){let sum=0;for(let k=0;k<step;k++)sum+=samples[i+k];low.push(sum/step);}
  for(let i=0;i+size*2<low.length;i+=160){let power=0;for(let k=0;k<size;k++)power+=low[i+k]**2;loud.push([i,power]);top=Math.max(top,power);}
  for(const [i,power] of loud){
    if(power<=top*.06)continue;let best=0,lag=0;
    for(let shift=Math.round(hz/420);shift<=hz/75;shift++){let match=0,other=0;for(let k=0;k<size;k++){match+=low[i+k]*low[i+k+shift];other+=low[i+k+shift]**2;}match/=Math.sqrt(power*other)||1;if(match>best+.02){best=match;lag=shift;}}
    if(best>.6)found.push(hz/lag);
  }
  return found.sort((a,b)=>a-b)[found.length>>1]||0;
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

// Una frase con la voz de la muestra. Con lo que se dice en ella (words) copia también la entonación; sin eso, solo la huella de la voz.
export async function decir(motor,{line,wav,words='',options={}}){
  const audio=await motor.speech({input:line,language:'es',voice_ref:{type:'base64',data:wav},...(words?{reference_text:words}:{}),...(words&&!Object.keys(options).length?{}:{options:{...options,...(words?{}:{x_vector_only_mode:true})}}),max_tokens:Math.min(400,60+line.length*3)});
  let sound=null;try{sound=samplesFrom(audio);}catch{/* No es un wav. */}if(!sound?.samples.length)throw Error('La voz no respondió.');
  return sound;
}
// Con un solo audio, el motor también improvisa menos: es lo que deja la voz más parecida de una frase a otra.
const PAREJA=Object.freeze({temperature:.6,subtalker_temperature:.6});
export function createVoz({dir,fetchImpl=fetch,motor=null}){
  const models=join(dir,'modelo-qwen'),sample=kind=>join(dir,'audio-'+kind+'.wav'),words=kind=>join(dir,'audio-'+kind+'.txt'),[model]=Object.keys(VOZ.files),KINDS=['unico','emocion','normal'];
  let samples=null;motor??=createMotor({dir,model:'modelo-qwen/'+model});
  const ready=()=>complete(models,VOZ.files);
  async function prepare(onPercent){
    // Las versiones anteriores usaban otra voz: su modelo ya no sirve.
    await rm(join(dir,'modelo-voz'),{recursive:true,force:true});await mkdir(models,{recursive:true});
    const disk=await statfs(models).catch(()=>null);if(disk&&disk.bavail*disk.bsize<3.5e9)throw Error('Hacen falta 3,5 GB libres en el disco.');
    await download({...VOZ,dir:models,fetchImpl,onPercent});
  }
  // Un solo audio para todas las frases. Hasta la 2.7.0 eran dos, uno casi gritando y otro alegre, y las frases parecían
  // de dos personas: esos narradores se pueden terminar igual que empezaron.
  async function setAudios(given){
    const wavs=given.unico?{unico:given.unico}:{emocion:given.emocion,normal:given.normal};
    for(const wav of Object.values(wavs)){let seconds=0;try{seconds=secondsOf(wav);}catch{/* No es un wav. */}if(!(seconds>=5))throw Error('El audio debe durar al menos 5 segundos.');}
    await clear();await mkdir(dir,{recursive:true});for(const [kind,wav] of Object.entries(wavs))await writeFile(sample(kind),mejorParte(wav,kind));
  }
  async function audios(){
    const unico=await readFile(sample('unico')).catch(()=>null);if(unico)return {unico};
    try{return {emocion:await readFile(sample('emocion')),normal:await readFile(sample('normal'))};}catch{return null;}
  }
  const palabras=async()=>Object.fromEntries(await Promise.all(KINDS.map(async kind=>[kind,await readFile(words(kind),'utf8').catch(()=>'')])));
  // Lo que se dice en cada audio: con eso la voz copia también la forma de hablar.
  async function learn(hear){
    for(const [kind,wav] of Object.entries(await audios()||{}))if(!await access(words(kind)).then(()=>true,()=>false)){await writeFile(words(kind),await hear(wav));samples=null;}
  }
  async function clear(){samples=null;await Promise.all(KINDS.flatMap(kind=>[rm(sample(kind),{force:true}),rm(words(kind),{force:true})]));}
  // Dos formas de copiar que se turnan entre tomas (con un solo audio, solo si tres seguidas no se entienden, porque cambian la voz): con la grabación entera (mejor entonación) o solo con la huella de
  // la voz (más segura en frases muy cortas, por eso con dos audios ahí va primero).
  async function say({text,mood='emocion',turn=0}){
    const line=textoParaVoz(text);if(!line)throw Error('Falta el texto.');
    if(!samples){
      const saved=await audios();if(!saved)throw Error('Falta tu audio.');
      samples={};for(const kind of Object.keys(saved))samples[kind]={wav:saved[kind].toString('base64'),words:await readFile(words(kind),'utf8').catch(()=>'')};
    }
    const one=!!samples.unico,{wav,words:said}=samples.unico||samples[mood],short=line.replace(/\P{L}/gu,'').length<=8,print=!said||(one?turn>2&&turn%2===1:(turn%2===0)===short);
    const sound=await decir(motor,{line,wav,words:print?'':said,options:one?PAREJA:{}});
    return wavFrom(sound.samples,sound.rate);
  }
  return {prepare,setAudios,audios,palabras,learn,clear,say,ready,close:()=>motor.close(),device:()=>motor.device(),useProcessor:()=>motor.useProcessor()};
}
