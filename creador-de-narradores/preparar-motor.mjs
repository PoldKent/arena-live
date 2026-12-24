// Deja el motor de voz para Windows (audio.cpp, Apache-2.0) en la carpeta motor/. Lo usan «npm run exe» y «Abrir Creador.cmd».
import {execFileSync} from 'node:child_process';
import {access,mkdir,rename,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {download} from './descarga.mjs';
export const MOTOR=Object.freeze({version:'v0.9.9',source:'https://github.com/0xShug0/audio.cpp/releases/download/v0.9.9/',files:Object.freeze({'audio-v0.9.9-bin-windows-x64-vulkan-portable.zip':null})});
const here=path=>fileURLToPath(new URL(path,import.meta.url));
if(process.argv[1]===fileURLToPath(import.meta.url)){
  if(process.platform!=='win32'){console.error('El motor preparado es solo para Windows. En otro sistema, compila audio.cpp y usa CREADOR_MOTOR con su carpeta.');process.exit(1);}
  if(await access(here('./motor/audiocpp_server.exe')).then(()=>true,()=>false))process.exit(0);
  const [name]=Object.keys(MOTOR.files),part=here('./motor-nuevo');await rm(part,{recursive:true,force:true});await mkdir(part,{recursive:true});let shown=-1;
  // TODO fijar: huella publicada por GitHub.
  const list=await (await fetch('https://api.github.com/repos/0xShug0/audio.cpp/releases/tags/'+MOTOR.version)).json(),asset=list.assets?.find(a=>a.name===name);if(!asset){console.error(list.assets?.map(a=>a.name).join('\n')||list);process.exit(1);}
  const files={[name]:[asset.size,asset.digest.replace('sha256:','')]};console.log('FIJAR',JSON.stringify(files));
  await download({...MOTOR,files,dir:part,onPercent:p=>{if(p>=shown+20){shown=p;console.log('Motor de voz: '+p+' %');}}});
  execFileSync(process.env.SystemRoot+'\\System32\\tar.exe',['-xf',name],{cwd:part,stdio:'inherit'});await rm(here('./motor-nuevo/'+name));await rename(part,here('./motor'));
}
