// Real check of the in-app voice engine on Windows: downloads the official engine, starts it hidden, brings the
// model, makes a voice from a recording and says two phrases with it. Used by .github/workflows/voice-engine.yml.
// The recording is Windows' own synthetic voice, so nobody's voice is copied.
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createVoiceEngine,VOICE_ENGINE} from '../bridge/voice-engine.mjs';
const out=process.argv[2]||'voice-check',dir=join(out,'Arena Live voz');mkdirSync(out,{recursive:true});
const engine=createVoiceEngine({dir}),report={},began=Date.now(),seconds=()=>Math.round((Date.now()-began)/1000);
let last='';const tick=setInterval(()=>{const line=engine.state.step+(engine.state.percent==null?'':' '+Math.floor(engine.state.percent/10)*10+' %');if(line!==last&&line.trim()){last=line;console.log(seconds()+'s',line);}},500);
// The engine listens to its own phrase, so the check knows the words can be understood.
const heard=async file=>{const base='http://127.0.0.1:'+VOICE_ENGINE.port;
  for(let i=0;i<60;i++){if(i%15===0)await fetch(base+'/models/download',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"model_name":"whisper-base"}'}).catch(()=>{});const form=new FormData();form.append('file',new Blob([readFileSync(file)],{type:'audio/wav'}),'frase.wav');form.append('language','es');form.append('model','base');
    const answer=await fetch(base+'/transcribe',{method:'POST',body:form}).catch(()=>null),text=answer?.status===200?(await answer.json()).text:'';if(text)return text.trim();await new Promise(r=>setTimeout(r,5000));}return '';};
const must=(ok,what)=>{if(!ok)throw Error(what+': '+(engine.state.error||'sin resultado'));};
try{
  must(await engine.prepare(),'prepare');report.prepared=seconds();report.gpu=engine.state.gpu||'procesador';console.log('Motor listo en',report.prepared,'s ·',report.gpu);
  const text='Welcome to the arena, ladies and gentlemen! Tonight the best fighters of the world will meet right here, and only one of them will be the champion!',wav=join(process.cwd(),out,'referencia.wav');
  execFileSync('powershell',['-NoProfile','-Command',`Add-Type -AssemblyName System.Speech;$s=New-Object System.Speech.Synthesis.SpeechSynthesizer;$s.Rate=1;$s.SetOutputToWaveFile('${wav}');$s.Speak('${text}');$s.Dispose()`]);
  const voice=await engine.clone({name:'Prueba',text,audio:readFileSync(wav)});must(voice,'clone');
  report.phrases=[];
  for(const input of ['¡Tenemos campeón!','¡Bienvenido a la arena!']){const t=Date.now(),audio=await engine.speech({voice,input});writeFileSync(join(out,'frase-'+(report.phrases.length+1)+'.wav'),audio.data);
    const length=(audio.data.length-44)/audio.data.readUInt32LE(28);report.phrases.push({input,type:audio.type,audioSeconds:+length.toFixed(2),took:Math.round((Date.now()-t)/1000)});console.log(JSON.stringify(report.phrases.at(-1)));if(!(length>.4&&length<15))throw Error('La frase salió con una duración rara.');}
  const designed=await engine.design({name:'Inventada',description:'Voz masculina madura, grave y potente, de presentador de torneo. Español latino, muy entusiasmado, casi gritando.'});must(designed,'design');
  const t=Date.now(),big=await engine.speech({voice:designed,input:'¡Prepárense, luchadores! ¡Esto está por empezar!'});writeFileSync(join(out,'frase-3.wav'),big.data);report.phrases.push({input:'¡Prepárense, luchadores! ¡Esto está por empezar!',designed:true,took:Math.round((Date.now()-t)/1000)});
  // The small listening model mishears a word now and then, so each phrase gets three takes.
  const plain=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),wanted=[/campeon/,/arena/,/empezar|luchador/];
  for(const [i,phrase] of report.phrases.entries()){const file=join(out,`frase-${i+1}.wav`);let clear=false;
    for(phrase.takes=1;;phrase.takes++){phrase.heard=await heard(file);console.log(phrase.input,'→',phrase.heard);clear=wanted[i].test(plain(phrase.heard));if(clear||phrase.takes===3)break;writeFileSync(file,(await engine.speech({voice:phrase.designed?designed:voice,input:phrase.input})).data);}
    if(!clear)throw Error('Una frase no se entiende: '+phrase.input);}
  const status=await engine.status();must(status.ready&&status.voices.some(v=>v.id===voice),'status');
}finally{clearInterval(tick);await engine.stop();writeFileSync(join(out,'resultado.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));}
process.exit(0);
