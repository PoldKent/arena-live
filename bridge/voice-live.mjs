// The live voice: says the names of the viewers and the chat with the voice of the recorded phrases.
// It is the engine of the Narrator Creator (Qwen3-TTS by audio.cpp, both Apache-2.0) with the narrator's own two recordings, on
// the graphics card of this PC. Nothing is sent anywhere. The model (2.7 GB, checked) is downloaded once, or taken from where the
// Narrator Creator already left it.
import {mkdir,readFile,rm,statfs,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {dirname,join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {complete,download} from '../creador-de-narradores/descarga.mjs';
import {createMotor} from '../creador-de-narradores/motor.mjs';
import {decir,samplesFrom,secondsOf,textoParaVoz,VOZ,VOZ_BYTES,wavFrom} from '../creador-de-narradores/voz.mjs';

const here=dirname(fileURLToPath(import.meta.url)),[MODEL]=Object.keys(VOZ.files);
// What the voice of versions 1.17 to 1.27 (Pocket TTS, 165 MB) left in the same folder.
const OLD_FILES=['lm_flow.int8.onnx','lm_main.int8.onnx','encoder.onnx','decoder.int8.onnx','text_conditioner.onnx','vocab.json','token_scores.json'];
// A name has to follow its phrase: a PC slower than this for a short line keeps names on screen.
export const LIVE_SLOW_MS=5000;
export function createLiveVoice({dir=process.env.ARENA_LIVE_VOICE_DIR||join(homedir(),'.arena-live','voz-en-vivo'),creator=process.env.ARENA_CREATOR_DIR||join(homedir(),'.creador-de-narradores'),samples=join(here,'voices'),motor=null,fetchImpl=fetch,files=VOZ.files,slowMs=LIVE_SLOW_MS}={}){
  const state={busy:false,percent:null,error:'',supported:true,running:false,slow:false,ms:null};let light=false,line=Promise.resolve(),voices={};
  const homes=[dir,creator].map(folder=>join(folder,'modelo-qwen'));
  const home=async()=>{for(const folder of homes)if(await complete(folder,files))return folder;return '';};
  // Relative, so accents in the Windows user name never reach the engine.
  // CREADOR_PROCESADOR is only set by the release check on GitHub, whose processor needs more than a minute for the first phrase.
  motor??=createMotor({dir,soloGrafica:true,descanso:12*3600e3,limite:process.env.CREADOR_PROCESADOR?180000:60000,model:async()=>relative(dir,join(await home(),MODEL)).replaceAll('\\','/')});
  async function prepare(){
    if(state.busy||state.running)return state.running;Object.assign(state,{busy:true,percent:null,error:'',supported:true});
    try{
      // First the graphics card: without one there is nothing to download.
      try{await motor.choose();}catch(error){state.supported=false;throw error;}
      if(!await home()){
        await mkdir(homes[0],{recursive:true});const disk=await statfs(homes[0]).catch(()=>null);if(disk&&disk.bavail*disk.bsize<3.5e9)throw Error('Hacen falta 3,5 GB libres en el disco.');
        state.percent=0;await download({source:VOZ.source,files,dir:homes[0],fetchImpl,onPercent:percent=>{state.percent=percent;}});
      }
      await Promise.all(OLD_FILES.map(name=>rm(join(dir,name),{force:true})));
      // The first phrases load the model and both recordings; the last one tells how fast this PC is.
      // Copying the whole recording sounds closest to the phrases; where that is slow, only the print of the voice is copied.
      state.percent=null;
      for(light of [false,true]){
        await speech({input:'¡Hola a todos!',mood:'normal'});await speech({input:'¡Hola a todos!'});
        const from=Date.now();await speech({input:'¡Con ustedes, Valentina!'});state.ms=Date.now()-from;if(!(state.slow=state.ms>slowMs))break;
      }
      return state.running=true;
    }catch(error){state.error=error.message;return false;}finally{state.busy=false;state.percent=null;}
  }
  // Two recordings of the same voice: one shouting with emotion and one cheerful. The model copies the mood of the recording.
  const own=kind=>join(dir,'mi-voz-'+kind+'.wav');
  const about=async file=>{try{return JSON.parse(await readFile(file,'utf8'));}catch{return {};}};
  const owner=async()=>(await about(join(dir,'mi-voz.json'))).name||'';
  // The recordings of an imported narrator, or those of the narrator of the game.
  async function sampleOf(mood,wanted){
    const mine=wanted&&!!await owner(),who=mine?'own':'game',{words}=await about(mine?join(dir,'mi-voz.json'):join(samples,'voz.json'));
    const load=async kind=>({wav:(await readFile(mine?own(kind):join(samples,kind+'.wav'))).toString('base64'),words:words?.[kind]||''});
    voices[who]||={emocion:await load('emocion'),normal:await load('normal')};return voices[who][mood==='normal'?'normal':'emocion'];
  }
  async function setVoice({name,emocion,normal,words={}}){
    for(const wav of [emocion,normal]){let seconds=0;try{seconds=secondsOf(wav);}catch{/* Not a wav. */}if(!(seconds>=4&&seconds<=20))throw Error('Cada grabación debe durar entre 5 y 15 segundos.');}
    await mkdir(dir,{recursive:true});await writeFile(own('emocion'),emocion);await writeFile(own('normal'),normal);await writeFile(join(dir,'mi-voz.json'),JSON.stringify({name,words}));voices={};
  }
  async function clearVoice(){await Promise.all(['mi-voz.json','mi-voz-emocion.wav','mi-voz-normal.wav'].map(name=>rm(join(dir,name),{force:true})));voices={};}
  // One phrase at a time: two at once would only make both late. What nobody waits for any more is not made (wanted).
  function speech({input,mood='emocion',own=true,wanted=()=>true}){
    const text=textoParaVoz(input);if(!text)return Promise.reject(Error('Falta el texto.'));
    const turn=line.then(async()=>{
      if(!wanted())throw Error('Ya no hace falta.');
      const {wav,words}=await sampleOf(mood,own),letters=text.replace(/\P{L}/gu,'').length;let sound=null;
      // A take far too short or too long for its text went wrong: it is said once more.
      for(let take=0;take<2;take++){sound=await decir(motor,{line:text,wav,words:light?'':words});const seconds=sound.samples.length/sound.rate;if(seconds>=letters*.035&&seconds<=letters*.14+2)break;}
      return {type:'audio/wav',data:wavFrom(sound.samples,sound.rate),seconds:sound.samples.length/sound.rate};
    });
    line=turn.catch(()=>{});return turn;
  }
  // Whose recordings come with the game: the page only mixes them with phrases of the same voice.
  return {state,prepare,speech,setVoice,clearVoice,close:()=>{state.running=false;motor.close();},async status(){return {...state,device:motor.device(),voice:(await about(join(samples,'voz.json'))).name||'',ready:!!await home(),own:await owner(),megabytes:Math.round(VOZ_BYTES/1e6)};}};
}
export {samplesFrom,wavFrom};
