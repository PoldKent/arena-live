// Hace el narrador completo: dice cada frase del juego con la voz de tu audio, la escucha, repite las que no
// se entienden y junta todo en un archivo .arenavoz. Guarda cada frase al terminarla, así una pausa no pierde nada.
import {createHash} from 'node:crypto';
import {mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {Mp3Encoder} from '@breezystack/lamejs';
import {pausas,samplesFrom,tono,trozos} from './voz.mjs';

export const FRASES=JSON.parse(await readFile(new URL('./frases.json',import.meta.url),'utf8'));
const CALM=new Set(['join','back','talk']),GOOD=.85,TAKES=8;
// Lo que va gritado: se hacen tres tomas que se entiendan y queda la de más emoción, la de tono más alto sin pasar del de la muestra.
// Estas dicen nombres con una pausa en cada coma: Arena Live las separa ahí para combinarlas («Gorr» + «mandó a volar» + «a Kai»).
const CON_PAUSAS=['derriba','cae','quedan','gana','streak'],comas=line=>CON_PAUSAS.includes(line.moment)?line.text.split(', ').length-1:0;
// Los nombres no deben sonar gritados: si alguno sale mucho más agudo que lo que pasa en su frase, se hace otra toma.
const NOMBRE=/^(?:[ay] )?\p{Lu}\p{L}+$/u,TRAJE=/^(?:el|la) (?:del? (?:las? )?)?\p{Lu}/u;
function gritado(wav,cortes,text){
  const words=text.replace(/[¡!]/g,'').split(', '),hz=trozos(wav,cortes).map(tono),what=hz[words.findIndex(word=>!NOMBRE.test(word)&&!TRAJE.test(word))];
  return !!what&&words.some((word,i)=>NOMBRE.test(word)&&hz[i]>what*1.2);
}
// El oído suele escribir distinto los nombres («Gorr», «Gor») y los poderes, que además van solos: se aceptan con menos.
const goodOf=moment=>moment==='poder'?.6:CON_PAUSAS.includes(moment)?.75:GOOD;
const GRITA=new Set(['ko','ultra','rain']),GRITOS=3;
export const moodOf=moment=>CALM.has(moment)?'normal':'emocion';
// Si tres tomas no se entienden, las siguientes alternan con el otro audio: a veces una frase solo sale bien con uno.
const moodFor=(moment,turn)=>turn>2&&turn%2?(moodOf(moment)==='normal'?'emocion':'normal'):moodOf(moment);

// Con menos de 40 kbps, este codificador baja la voz de 24 a 22 kHz y al hacerlo la deja casi muda.
export const MP3_KBPS=48;
export function mp3From(wav){
  const {samples,rate}=samplesFrom(wav),encoder=new Mp3Encoder(1,rate,MP3_KBPS),pcm=Int16Array.from(samples,v=>Math.round(v*32767)),parts=[];
  for(let i=0;i<pcm.length;i+=1152)parts.push(Buffer.from(encoder.encodeBuffer(pcm.subarray(i,i+1152))));
  parts.push(Buffer.from(encoder.flush()));return Buffer.concat(parts);
}

export function createCreador({dir,voz,oido,frases=FRASES}){
  const lines=Object.entries(frases).flatMap(([moment,pool])=>pool.map(text=>({id:createHash('sha256').update(moment+'|'+text).digest('hex').slice(0,16),moment,text})));
  const state={busy:false,step:'',percent:null,error:'',current:'',cambio:null},folder=join(dir,'frases'),file=join(dir,'narrador.json');
  let project={name:'',clips:{},kbps:MP3_KBPS},job=null,stopping=false,redo=false,techo=0;
  // Los K.O. de antes de la 2.2.0 no se gritaban: son las únicas frases ya hechas que se repiten.
  const lista=line=>!!project.clips[line.id]&&(!comas(line)||!!project.clips[line.id].cortes)&&(!GRITA.has(line.moment)||!!project.clips[line.id].grito);
  const loaded=(async()=>{
    try{
      const saved=JSON.parse(await readFile(file,'utf8'));if(!saved?.clips)return;if(saved.kbps===MP3_KBPS){project=saved;return;}
      // Hasta la 2.0.0 las frases se guardaban casi mudas: se hacen otra vez, con los mismos audios.
      project.name=saved.name||'';redo=Object.keys(saved.clips).length>0;
    }catch{/* Todavía no hay narrador. */}
  })();
  // De a una: se puede marcar una frase mientras se guarda otra.
  let saving=Promise.resolve();
  const save=()=>saving=saving.catch(()=>{}).then(()=>writeFile(file,JSON.stringify(project)));

  function begin(work){
    if(state.busy)throw Error('Ya hay una tarea en marcha.');
    Object.assign(state,{busy:true,error:'',step:'',percent:null});stopping=false;
    job=(async()=>{
      try{await loaded;return await work();}catch(error){state.error=String(error?.message||error).slice(0,240);return false;}
      finally{Object.assign(state,{busy:false,step:'',percent:null,current:'',cambio:null});}
    })();
    return job;
  }
  async function prepare(){
    for(const [step,part] of [['voz',voz],['oido',oido]]){if(await part.ready())continue;state.step=step;state.percent=0;await part.prepare(value=>{state.percent=value;});}
    state.percent=null;
  }
  async function todas(){
    if(!await voz.audios())throw Error('Falta tu audio.');
    await prepare();state.step='frases';await voz.learn?.(oido.hear);
    for(const line of lines){if(stopping)return false;if(!lista(line))await make(line,TAKES,project.clips[line.id]);}
    return true;
  }
  async function make(line,takes,before=null){
    let best=null;const good=goodOf(line.moment),grita=GRITA.has(line.moment),gritos=[];state.current=line.text;
    const saved=await voz.audios(),unico=!!saved.unico;if(grita||unico)techo||=tono(saved.unico||saved.emocion)||300;
    // Con un solo audio, una toma mucho más grave o aguda que él parece de otra persona: se repite aunque se entienda.
    const misma=wav=>{const hz=unico?tono(wav):0;return !hz||(hz>techo*.7&&hz<techo*1.5);},nota=take=>take.score-(take.misma?0:.3)-(take.cortes?0:.5)-(take.gritado?.2:0);
    for(let turn=0;turn<takes&&!(stopping&&best);turn++){
      const wav=await voz.say({text:comas(line)?line.text.replace('!','.'):line.text,mood:grita?'emocion':moodFor(line.moment,turn),turn}),take={wav,misma:misma(wav),cortes:comas(line)?pausas(wav,comas(line)):[],...await oido.judge(line.text,wav)};take.gritado=!!take.cortes?.length&&gritado(wav,take.cortes,line.text);
      if(!best||nota(take)>nota(best))best=take;
      if(grita&&take.misma&&take.score>=GOOD)gritos.push({...take,tono:Math.min(techo,tono(wav))});
      if(grita?gritos.length>=GRITOS:best.misma&&best.cortes&&!best.gritado&&best.score>=good)break;
      // Una tarjeta gráfica que no se lleva bien con el motor da ruido: tras cuatro tomas sin nada, sigue el procesador.
      if(turn===3&&best.score<.4)voz.useProcessor?.();
    }
    best.cortes||=pausas(best.wav,comas(line),true);if(gritos.length)best=gritos.reduce((a,b)=>b.tono>a.tono?b:a);
    await mkdir(folder,{recursive:true});await writeFile(join(folder,line.id+'.mp3'),mp3From(best.wav));
    project.clips[line.id]={score:+best.score.toFixed(2),heard:best.heard,take:(before?.take||0)+1,...(comas(line)&&best.cortes?{cortes:best.cortes}:{}),...(grita?{grito:true}:{})};await save();
  }
  return {
    state,lines,wait:()=>job,
    setAudios({name,...wavs}){return begin(async()=>{
      await voz.setAudios(wavs);await rm(folder,{recursive:true,force:true});project={name,clips:{},kbps:MP3_KBPS};redo=false;techo=0;await save();return true;
    });},
    create(){return begin(todas);},
    // Un narrador entero nuevo con el mismo audio: no queda ninguna frase de antes.
    nuevo(){return begin(async()=>{
      if(!await voz.audios())throw Error('Falta tu audio.');
      await rm(folder,{recursive:true,force:true});project={name:project.name,clips:{},kbps:MP3_KBPS};redo=false;await save();return todas();
    });},
    again(id){return begin(async()=>{
      const line=lines.find(item=>item.id===id);if(!line)throw Error('Esa frase no existe.');
      if(project.clips[id]?.marca==='queda')throw Error('Esa frase está marcada para quedarse.');
      await prepare();state.step='frases';await make(line,TAKES,project.clips[id]);return true;
    });},
    // Lo que decide quien revisa: 'queda', 'cambiar' o '' (sin revisar). Una toma nueva vuelve a quedar sin revisar.
    async marcar(id,marca){
      await loaded;const line=lines.find(item=>item.id===id);
      if(!line||!lista(line))throw Error('Esa frase todavía no existe.');if(!['queda','cambiar',''].includes(marca))throw Error('Marca desconocida.');
      if(marca)project.clips[id].marca=marca;else delete project.clips[id].marca;await save();
    },
    // Otra toma de todas las marcadas para cambiar. Una pausa conserva la marca de las que faltan.
    cambiar(){return begin(async()=>{
      const porCambiar=()=>lines.filter(line=>project.clips[line.id]?.marca==='cambiar'),seen=new Set();if(!porCambiar().length)throw Error('No hay frases marcadas para cambiar.');
      await prepare();state.step='frases';
      for(let line;(line=porCambiar().find(item=>!seen.has(item.id)));){
        if(stopping)return false;state.cambio={van:seen.size+1,de:seen.size+porCambiar().filter(item=>!seen.has(item.id)).length};
        seen.add(line.id);await make(line,TAKES,project.clips[line.id]);
      }
      return true;
    });},
    stop(){stopping=true;},close(){stopping=true;voz.close?.();},
    async clip(id){await loaded;if(!project.clips[id])return null;return readFile(join(folder,id+'.mp3')).catch(()=>null);},
    async status(){
      await loaded;const saved=await voz.audios(),clips=lines.map(line=>({...line,...project.clips[line.id],ready:lista(line),good:goodOf(line.moment)}));
      return {...state,redo,device:voz.device?.()||'',name:project.name,audios:!!saved,dosAudios:!!saved?.emocion,done:clips.filter(c=>c.ready).length,total:lines.length,doubts:clips.filter(c=>c.ready&&!c.marca&&c.score<c.good).length,good:GOOD,clips};
    },
    // El archivo que se agrega a Arena Live. Con las muestras, la app de Windows también dice nombres y chat con esta voz.
    async pack({samples=true}={}){
      await loaded;const missing=lines.filter(line=>!lista(line)).length;if(missing)throw Error('Faltan '+missing+' frases.');
      const clips=[];for(const line of lines)clips.push({moment:line.moment,name:line.text,type:'audio/mpeg',data:(await readFile(join(folder,line.id+'.mp3'))).toString('base64'),...(comas(line)?{cortes:project.clips[line.id].cortes}:{})});
      // Arena Live espera dos muestras, una por ánimo: con un solo audio, las dos son el mismo.
      const saved=samples?await voz.audios():null,said=saved?await voz.palabras?.():undefined,both=(from,pick)=>Object.fromEntries(['emocion','normal'].map(kind=>[kind,pick(from[saved.unico?'unico':kind])]));
      return {format:'arena-live-voice',version:1,voice:project.name,clips,...(saved?{samples:both(saved,wav=>wav.toString('base64')),words:said&&both(said,text=>text)}:{})};
    }
  };
}
