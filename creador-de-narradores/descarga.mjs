// Baja una lista de archivos y solo acepta los que tienen el tamaño y la huella SHA-256 esperados.
import {createHash} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {mkdir,rename,rm,stat} from 'node:fs/promises';
import {dirname,join} from 'node:path';

const sizeOf=file=>stat(file).then(s=>s.size,()=>-1);
export async function complete(dir,files){
  for(const [name,[bytes]] of Object.entries(files))if(await sizeOf(join(dir,name))!==bytes)return false;
  return true;
}
// Un corte de internet no pierde lo bajado: sigue donde iba, en el momento o la próxima vez que se abra.
export async function download({source,files,dir,fetchImpl=fetch,onPercent=()=>{},wait=ms=>new Promise(r=>setTimeout(r,ms))}){
  const total=Object.values(files).reduce((sum,spec)=>sum+(spec?.[0]||0),0);let done=0;
  for(const [name,spec] of Object.entries(files)){
    const [bytes,sha]=spec,file=join(dir,name),part=file+'.part';
    if(await sizeOf(file)===bytes){done+=bytes;continue;}
    await mkdir(dirname(file),{recursive:true});
    for(let tries=0;;){
      const before=await sizeOf(part);
      try{await fetchPart({url:source+name,part,bytes,fetchImpl,onBytes:got=>onPercent(Math.floor((done+got)/total*100))});break;}
      catch(error){
        // Mientras avance, insiste; cinco intentos seguidos sin avanzar y se detiene.
        tries=await sizeOf(part)>before?1:tries+1;if(error.final||tries>=5)throw error;await wait(1000*tries);
      }
    }
    const hash=createHash('sha256');for await(const chunk of createReadStream(part))hash.update(chunk);
    if(await sizeOf(part)!==bytes||hash.digest('hex')!==sha){await rm(part,{force:true});throw Error('El archivo '+name+' no coincide con el oficial. Prueba otra vez.');}
    await rename(part,file);done+=bytes;
  }
}
async function fetchPart({url,part,bytes,fetchImpl,onBytes}){
  let got=Math.max(0,await sizeOf(part));if(got===bytes)return;if(got>bytes){await rm(part,{force:true});got=0;}
  const answer=await fetchImpl(url,got?{headers:{Range:'bytes='+got+'-'}}:{});
  if(!answer.ok)throw Object.assign(Error('La descarga respondió '+answer.status+'.'),{final:answer.status<500&&answer.status!==429});
  if(got&&answer.status!==206)got=0;
  const out=createWriteStream(part,{flags:got?'a':'w'});let broken=null;out.on('error',error=>{broken=error;});
  try{
    for await(const chunk of answer.body){
      if(broken)throw broken;got+=chunk.length;if(got>bytes)break;onBytes(got);
      if(!out.write(chunk))await new Promise(resolve=>{const go=()=>{out.off('drain',go);out.off('error',go);resolve();};out.once('drain',go);out.once('error',go);});
    }
  }finally{await new Promise(resolve=>{if(broken)resolve();else out.end(resolve);});}
  if(got<bytes)throw Error('Se cortó la descarga. Pulsa seguir para continuarla.');
}
