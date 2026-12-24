// Baja una lista de archivos y solo acepta los que tienen el tamaño y la huella SHA-256 esperados.
import {createHash} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {mkdir,rename,rm,stat} from 'node:fs/promises';
import {dirname,join} from 'node:path';

const sizeOf=file=>stat(file).then(s=>s.size,()=>-1);
export async function complete(dir,files){
  for(const [name,[bytes]] of Object.entries(files))if(await sizeOf(join(dir,name))!==bytes)return false;
  return true;
}
export async function download({source,files,dir,fetchImpl=fetch,onPercent=()=>{}}){
  const total=Object.values(files).reduce((sum,[bytes])=>sum+bytes,0);let done=0;
  for(const [name,[bytes,sha]] of Object.entries(files)){
    const file=join(dir,name),part=file+'.part';
    if(await sizeOf(file)===bytes){done+=bytes;continue;}
    await mkdir(dirname(file),{recursive:true});
    const answer=await fetchImpl(source+name);if(!answer.ok)throw Error('La descarga respondió '+answer.status+'.');
    const hash=createHash('sha256'),out=createWriteStream(part);let got=0;
    try{
      for await(const chunk of answer.body){
        got+=chunk.length;if(got>bytes)break;
        hash.update(chunk);onPercent(Math.floor((done+got)/total*100));
        if(!out.write(chunk))await new Promise(resolve=>out.once('drain',resolve));
      }
    }catch(error){await new Promise(resolve=>out.end(resolve));await rm(part,{force:true});throw error;}
    await new Promise(resolve=>out.end(resolve));
    if(got!==bytes||hash.digest('hex')!==sha){await rm(part,{force:true});throw Error('El archivo '+name+' no coincide con el oficial. Prueba otra vez.');}
    await rename(part,file);done+=bytes;
  }
}
