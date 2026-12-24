// El motor que ejecuta la voz: audio.cpp (Apache-2.0), un programa aparte que solo escucha en esta PC.
// Usa la tarjeta gráfica si tiene memoria suficiente; si no la hay o falla, usa el procesador.
import {execFile,spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {access,mkdir,writeFile} from 'node:fs/promises';
import {availableParallelism} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const HOST='127.0.0.1',PROGRAM='audiocpp_server'+(process.platform==='win32'?'.exe':'');
// La app lo trae dentro; con Node lo deja preparar-motor.mjs en la carpeta motor/.
async function find(){
  for(const dir of [process.env.CREADOR_MOTOR,process.resourcesPath&&join(process.resourcesPath,'motor'),fileURLToPath(new URL('./motor',import.meta.url))])if(dir&&await access(join(dir,PROGRAM)).then(()=>true,()=>false))return dir;
  throw Error('Falta el motor de voz. Vuelve a descargar el Creador de Narradores.');
}
// Una tarjeta gráfica propia con memoria libre para el modelo (unos 4 GB), la que más tenga.
export function pickDevice(text){
  let devices=[];try{devices=JSON.parse(text).devices||[];}catch{/* Sin lista: procesador. */}
  const gpu=devices.filter(d=>d.backend==='vulkan'&&d.type==='gpu'&&(d.memory?.free_bytes??0)>=4e9).sort((a,b)=>b.memory.free_bytes-a.memory.free_bytes)[0];
  return gpu?{backend:'vulkan',device:gpu.index,name:gpu.description||gpu.name||'tarjeta gráfica'}:{backend:'cpu',device:0,name:'procesador'};
}
const freePort=()=>new Promise((resolve,reject)=>{const s=createServer();s.once('error',reject);s.listen(0,HOST,()=>{const {port}=s.address();s.close(()=>resolve(port));});});

export function createMotor({dir,model,findImpl=find,spawnImpl=spawn,execImpl=execFile,fetchImpl=fetch,wait=ms=>new Promise(r=>setTimeout(r,ms))}){
  let running=null,starting=null,device=null;
  const list=home=>new Promise(resolve=>execImpl(join(home,PROGRAM),['--list-devices','--json'],{cwd:home,windowsHide:true,timeout:30000},(error,out)=>resolve(error?'':String(out))));
  async function start(){
    const home=await findImpl();device??=pickDevice(process.env.CREADOR_PROCESADOR?'':await list(home));
    const port=await freePort(),url=`http://${HOST}:${port}`;await mkdir(dir,{recursive:true});
    // Rutas relativas a este archivo: así no importan los acentos en el nombre de usuario de Windows.
    await writeFile(join(dir,'motor.json'),JSON.stringify({host:HOST,port,backend:device.backend,device:device.device,threads:Math.max(2,Math.min(12,availableParallelism()-1)),lazy_load:true,idle_unload_ms:600000,
      models:[{id:'voz',family:'qwen3_tts',path:model,task:'tts',mode:'offline'}]}));
    const child=spawnImpl(join(home,PROGRAM),['--config','motor.json','--no-ui','--log','--log-file','motor.log'],{cwd:dir,stdio:'ignore',windowsHide:true});
    let failed=null;child.once('error',error=>{failed=error;});const alive=()=>!failed&&child.exitCode===null&&!child.signalCode;
    const engine={url,alive,kill:()=>{if(alive())child.kill();}};
    for(let turn=0;turn<240;turn++){
      if(!alive())break;if(await fetchImpl(url+'/health').then(a=>a.ok,()=>false))return running=engine;await wait(250);
    }
    engine.kill();throw Error('El motor de voz no arrancó.');
  }
  async function ask(body){
    if(!running?.alive()){starting??=start().finally(()=>{starting=null;});await starting;}
    const answer=await fetchImpl(running.url+'/v1/audio/speech',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:'voz',...body}),signal:AbortSignal.timeout(900000)});
    if(!answer.ok)throw Error('El motor de voz respondió: '+(await answer.text()).slice(0,160));
    return Buffer.from(await answer.arrayBuffer());
  }
  const close=()=>{running?.kill();running=null;};
  // Pasa al procesador por el resto de la sesión. Devuelve false si ya estaba ahí.
  function useProcessor(){if(device?.backend==='cpu')return false;close();device={backend:'cpu',device:0,name:'procesador'};return true;}
  process.once('exit',close);
  return {close,useProcessor,device:()=>device?.name||'',async speech(body){
    try{return await ask(body);}catch(error){close();if(device&&useProcessor())return ask(body);throw error;}
  }};
}
