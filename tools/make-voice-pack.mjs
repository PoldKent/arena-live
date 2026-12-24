// Makes Don Ulo's phrases in an invented voice (nobody's voice is copied) and packs them for «Importar audios».
// Uso en Windows: node tools/make-voice-pack.mjs <carpeta> <nombre> "<descripción>" [--print] [--sample=<wav> "--said=<lo que dice>"]
// With --sample (Don Ulo's own invented sample) only the phrases missing in engine/arena-voice.js are made.
// Each phrase is transcribed; one that is not understood is made again.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import vm from 'node:vm';
import {createVoiceEngine,VOICE_ENGINE} from '../bridge/voice-engine.mjs';
const [out,name,description]=process.argv.slice(2),print=process.argv.includes('--print'),option=key=>process.argv.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)||'';mkdirSync(out,{recursive:true});
const source=readFileSync(new URL('../engine/arena-game.js',import.meta.url),'utf8'),from=source.indexOf('ARENA_PACK_LINES=Object.freeze(')+17;
const lines=Object.entries(option('lines')?JSON.parse(readFileSync(option('lines'),'utf8')):vm.runInNewContext(source.slice(from,source.indexOf('});',from)+2)).es).flatMap(([moment,pool])=>pool.map(text=>[moment,text])).filter(([,text])=>!option('sample')||!readFileSync(new URL('../engine/arena-voice.js',import.meta.url),'utf8').includes(JSON.stringify(text)+', '));
const engine=createVoiceEngine({dir:join(out,'motor')}),base='http://127.0.0.1:'+VOICE_ENGINE.port,wait=ms=>new Promise(r=>setTimeout(r,ms));
const words=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().match(/[a-z0-9]+/g)||[];
async function hear(data,type){
  for(let i=0;i<40;i++){const form=new FormData();form.append('file',new Blob([data],{type}),type.includes('mpeg')||type.includes('mp3')?'f.mp3':'f.wav');form.append('language','es');form.append('model','base');
    const answer=await fetch(base+'/transcribe',{method:'POST',body:form}).catch(()=>null);if(answer?.status===200)return (await answer.json()).text||'';await wait(4000);}return '';
}
const likeness=(wanted,got)=>{const a=words(wanted),b=words(got);return a.filter(w=>b.includes(w)).length/a.length-Math.max(0,b.length-a.length)*.1;};
const numbers={'¡Tres!':/tres|3/,'¡Dos!':/dos|2/,'¡Uno!':/uno|1/};
try{
  if(!await engine.prepare())throw Error(engine.state.error);
  await fetch(base+'/models/download',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"model_name":"whisper-base"}'});
  let sample=option('sample')?readFileSync(option('sample')):null;const voice=sample?await engine.clone({name,text:option('said'),audio:sample,type:'audio/wav',filename:'voz.wav'}):await engine.design({name,description,onSample:data=>{sample=data;}});if(!voice)throw Error(engine.state.error);
  writeFileSync(join(out,'muestra.wav'),sample);console.log('Muestra →',await hear(sample,'audio/wav'));
  const clips=[];let weak=0;
  for(const [moment,text] of lines){
    let best=null;
    for(let turn=0;turn<4;turn++){
      const audio=await engine.speech({voice,input:text,format:'mp3'}),heard=await hear(audio.data,audio.type),score=numbers[text]?(numbers[text].test(words(heard).join(' '))?1:0):likeness(text,heard);
      if(!best||score>best.score)best={...audio,heard,score};if(score>=.75)break;
    }
    if(best.score<.75)weak++;clips.push({moment,name:text,type:'audio/mpeg',data:best.data.toString('base64')});console.log(best.score.toFixed(2),text,'→',best.heard.trim());
  }
  const pack=JSON.stringify({format:'arena-live-voice',version:1,voice:name,clips});writeFileSync(join(out,name.replace(/\W+/g,'-')+'.arenavoz'),pack);
  console.log('PAQUETE',clips.length,'frases,',weak,'dudosas,',pack.length,'bytes, sha256',createHash('sha256').update(pack).digest('hex'));
  if(print){const all=Buffer.from(pack).toString('base64');for(let i=0,n=0;i<all.length;i+=6000,n++)console.log('@@'+String(n).padStart(5,'0')+':'+all.slice(i,i+6000));}
}finally{await engine.stop();}
process.exit(0);
