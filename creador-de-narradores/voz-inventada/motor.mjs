// v1.16 · A voice of your own, free and made on this PC.
// Pablo wants no paid service and nothing to install by hand: with one button the app brings the official
// open-source engine (Voicebox, github.com/jamiepine/voicebox, run as a separate hidden program) and the
// Qwen3-TTS model (Apache-2.0), turns the AMD card on when there is one, and speaks through 127.0.0.1 only.
// Every download is pinned to one tested version and checked against the SHA-256 GitHub publishes for it.
import {spawn,execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {mkdir,readdir,rename,rm,stat,statfs,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join,resolve as fullPath} from 'node:path';

export const VOICE_ENGINE=Object.freeze({repo:'jamiepine/voicebox',version:'0.7.1',port:17593,cloneModel:'qwen-tts-1.7B',designModel:'qwen-voice-design-1.7B'});
// What an invented voice says once; every phrase is then made from that one sample.
export const DESIGN_SAMPLE='¡Señoras y señores, bienvenidos a la gran arena! ¡Esta noche solo uno saldrá de aquí como campeón! ¡Que empiece la pelea!';
export const wavSeconds=data=>data.length>44&&data.toString('latin1',0,4)==='RIFF'&&data.readUInt32LE(28)>0?(data.length-44)/data.readUInt32LE(28):null;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const runFile=(file,args,options={})=>new Promise((resolve,reject)=>execFile(file,args,{windowsHide:true,maxBuffer:4e6,...options},(error,stdout)=>error?reject(error):resolve(String(stdout))));

export function pickEngineAsset(release,version=VOICE_ENGINE.version){
  const asset=(release?.assets||[]).find(item=>/^voicebox_[\d.]+_x64.*\.msi$/i.test(item?.name||'')&&item.name.includes(version)
    &&String(item.browser_download_url||'').startsWith(`https://github.com/${VOICE_ENGINE.repo}/releases/download/`));
  const digest=/^sha256:([a-f0-9]{64})$/i.exec(asset?.digest||'');
  if(!asset||!digest)throw Error('La versión oficial del motor de voz no trae un archivo verificable.');
  return {name:asset.name,url:asset.browser_download_url,size:Number(asset.size),sha256:digest[1].toLowerCase()};
}
async function findFile(dir,pattern,depth=6){
  for(const item of await readdir(dir,{withFileTypes:true}).catch(()=>[])){
    const path=join(dir,item.name);
    if(item.isFile()&&pattern.test(item.name))return path;
    if(item.isDirectory()&&depth>0){const found=await findFile(path,pattern,depth-1);if(found)return found;}
  }
  return null;
}

export function createVoiceEngine({dir=process.env.ARENA_VOICE_DIR||join(homedir(),'.arena-live-voz'),fetchImpl=(...args)=>fetch(...args),platform=process.platform,run=runFile,start=spawn,port=VOICE_ENGINE.port}={}){
  dir=fullPath(dir);
  const base=`http://127.0.0.1:${port}`,home=join(dir,'motor'),data=join(dir,'datos'),mark=join(dir,'listo.json');
  const state={step:'',percent:null,error:'',busy:false,gpu:'',ready:false};
  let child=null,job=null;
  const step=(name,percent=null)=>{state.step=name;state.percent=percent;};
  const exists=path=>stat(path).then(()=>true,()=>false);
  const cpuExe=()=>findFile(home,/^voicebox-server.*\.exe$/i);
  const gpuExe=async()=>{const path=join(data,'backends','rocm','voicebox-server-rocm.exe');return await exists(path)?path:null;};

  async function api(path,{method='GET',json,body,timeout=30000,raw=false}={}){
    const answer=await fetchImpl(base+path,{method,body:json?JSON.stringify(json):body,headers:json?{'Content-Type':'application/json'}:undefined,signal:AbortSignal.timeout(timeout)});
    if(!answer.ok){const text=await answer.text();let message=text;try{const v=JSON.parse(text);message=v.error?.message||(typeof v.detail==='string'?v.detail:text);}catch{/* Plain text. */}throw Error(String(message||answer.status).slice(0,240));}
    return raw?answer:answer.json();
  }
  async function download(asset,target){
    const answer=await fetchImpl(asset.url,{headers:{'User-Agent':'Creador-de-Narradores'}});if(!answer.ok||!answer.body)throw Error('La descarga respondió '+answer.status+'.');
    const hash=createHash('sha256'),part=target+'.part',out=createWriteStream(part);let bytes=0;
    try{
      for await(const chunk of answer.body){hash.update(chunk);bytes+=chunk.length;if(bytes>asset.size)throw Error('La descarga es más grande de lo esperado.');
        if(!out.write(chunk))await new Promise(resolve=>out.once('drain',resolve));step('engine',Math.floor(bytes/asset.size*100));}
      await new Promise((resolve,reject)=>out.end(error=>error?reject(error):resolve()));
      if(bytes!==asset.size||hash.digest('hex')!==asset.sha256)throw Error('La descarga llegó dañada. Prueba otra vez.');
      await rename(part,target);
    }catch(error){out.destroy();await rm(part,{force:true});throw error;}
  }
  async function install(){
    if(await cpuExe())return;
    await mkdir(dir,{recursive:true});step('engine',0);
    const disk=await statfs(dir).catch(()=>null);if(disk&&disk.bavail*disk.bsize<15e9)throw Error('Faltan 15 GB libres en el disco para el motor de voz.');
    const release=await fetchImpl(`https://api.github.com/repos/${VOICE_ENGINE.repo}/releases/tags/v${VOICE_ENGINE.version}`,{headers:{Accept:'application/vnd.github+json','User-Agent':'Creador-de-Narradores'}});
    if(!release.ok)throw Error('GitHub respondió '+release.status+'.');
    const asset=pickEngineAsset(await release.json()),file=join(dir,'motor.msi'),fresh=home+'-nuevo';
    await download(asset,file);step('extract');
    // An administrative extraction only unpacks the files here: no installer window, no admin rights, nothing in the system.
    await rm(fresh,{recursive:true,force:true});await mkdir(fresh,{recursive:true});
    await run('msiexec',['/a',`"${file}"`,'/qn',`TARGETDIR="${fresh}"`],{windowsVerbatimArguments:true}); // msiexec only takes quotes around the value.
    await rm(file,{force:true});
    if(!await findFile(fresh,/^voicebox-server.*\.exe$/i))throw Error('El motor de voz no se pudo desempacar.');
    // The administrative copy leaves a second, reduced .msi behind.
    for(let left=await findFile(fresh,/\.msi$/i,1);left;left=await findFile(fresh,/\.msi$/i,1))await rm(left,{force:true});
    await rm(home,{recursive:true,force:true});await rename(fresh,home);
  }
  async function stop(){
    const running=child;child=null;if(!running)return;
    await api('/shutdown',{method:'POST',timeout:3000}).catch(()=>{});
    for(let i=0;i<20&&running.exitCode===null&&running.signalCode===null;i++)await wait(200);
    if(running.exitCode===null&&running.signalCode===null)running.kill();
  }
  async function launch(exe,seconds){
    await mkdir(data,{recursive:true});let failed='';
    const env={...process.env,VOICEBOX_MODELS_DIR:join(dir,'modelos')};delete env.ELECTRON_RUN_AS_NODE;
    child=start(exe,['--host','127.0.0.1','--port',String(port),'--data-dir',data,'--parent-pid',String(process.pid)],{cwd:join(exe,'..'),env,windowsHide:true,stdio:'ignore'});
    const mine=child;mine.once?.('error',error=>{failed=error.message;});mine.once?.('exit',code=>{failed||='El motor se cerró ('+code+').';if(child===mine)child=null;});
    for(let i=0;i<seconds*2;i++){
      if(failed)throw Error(failed);
      const health=await api('/health',{timeout:2000}).catch(()=>null);
      if(health){state.gpu=health.gpu_available?String(health.gpu_type||'GPU'):'';return health;}
      await wait(500);
    }
    await stop();throw Error('El motor de voz no respondió a tiempo.');
  }
  async function ensureRunning(){
    if(child&&await api('/health',{timeout:3000}).catch(()=>null))return;
    if(platform!=='win32')throw Error('El motor de voz funciona en Windows.');
    step('start');const fast=await gpuExe();
    if(fast)try{const health=await launch(fast,240);if(health.gpu_available)return;await stop();}catch{await stop();}
    const exe=await cpuExe();if(!exe)throw Error('Falta preparar el motor de voz.');await launch(exe,240);
  }
  // The AMD package is a bonus: without it, or if it fails, the voice is made with the processor.
  async function accelerate(){
    if(await gpuExe()||!(await api('/health').catch(()=>null))?.supports_rocm)return;
    try{
      step('gpu');await api('/backend/download-rocm',{method:'POST'});
      for(let i=0,quiet=0;i<3600&&quiet<10;i++){
        await wait(2000);const status=await api('/backend/rocm-status').catch(()=>null);if(!status){quiet++;continue;}
        const progress=status.download_progress;if(progress?.status==='error')throw Error(progress.error||'gpu');
        if(progress?.progress!=null)step('gpu',Math.floor(progress.progress));
        const active=['downloading','extracting'].includes(progress?.status);if(status.available&&!active)break;
        quiet=active?0:quiet+1;
      }
      await stop();await ensureRunning();
    }catch{await ensureRunning();}
  }
  async function ensureModel(name){
    const find=async()=>(await api('/models/status',{timeout:60000})).models.find(m=>m.model_name===name);
    let model=await find();if(!model)throw Error('El motor no conoce el modelo '+name+'.');if(model.downloaded)return;
    step('model',0);await api('/models/download',{method:'POST',json:{model_name:name}});
    const watch=new AbortController();
    // The engine reports the download as events; a lost stream never stops the wait below.
    void (async()=>{try{const answer=await fetchImpl(base+'/models/progress/'+name,{signal:watch.signal});let text='';
      for await(const chunk of answer.body){text+=Buffer.from(chunk).toString('utf8');const lines=text.split('\n');text=lines.pop();
        for(const line of lines)if(line.startsWith('data:'))try{const v=JSON.parse(line.slice(5));if(v.progress!=null&&state.step==='model')step('model',Math.floor(v.progress));if(v.status==='error')state.modelError=String(v.error||'');}catch{/* Partial event. */}}}catch{/* Stream closed. */}})();
    state.modelError='';
    try{for(let i=0,idle=0;i<7200;i++){await wait(2000);model=await find().catch(()=>null);if(!model)continue;if(model.downloaded&&!model.downloading)return;
      if(state.modelError)throw Error(state.modelError);idle=model.downloading?0:idle+1;if(idle>8)throw Error('La descarga del modelo se detuvo. Prueba otra vez.');}
    }finally{watch.abort();}
    throw Error('La descarga del modelo tardó demasiado.');
  }
  // One long task at a time; the page asks for its progress.
  function begin(work){
    if(state.busy)throw Error('Ya hay una tarea en marcha.');
    state.busy=true;state.error='';step('start');
    job=(async()=>{try{return await work();}catch(error){state.error=String(error?.message||error).slice(0,240);return null;}finally{state.busy=false;step('');}})();
    return job;
  }
  async function voices(){return (await api('/profiles')).map(v=>({id:v.id,name:v.name,designed:v.voice_type==='designed'}));}
  async function take({voice,input,instructions='',speed=1,format='wav'}){
    const answer=await api('/v1/audio/speech',{method:'POST',json:{model:'tts-1',voice,input,speed,response_format:format,...(instructions?{instructions}:{})},timeout:900000,raw:true});
    return {type:answer.headers.get('content-type')||'audio/'+format,data:Buffer.from(await answer.arrayBuffer())};
  }
  // Now and then the model stops after a syllable: a phrase too short for its letters is said again.
  async function say(line){
    const least=line.input.replace(/\P{L}/gu,'').length*.035/(line.speed||1);let best=null,longest=-1;
    for(let turn=0;turn<3;turn++){const audio=await take(line),length=wavSeconds(audio.data);if(length==null||length>=least)return audio;if(length>longest){longest=length;best=audio;}}
    return best;
  }
  async function cloneVoice({name,text,audio,type,filename}){
    return saveVoice({name,voice_type:'cloned',default_engine:'qwen',default_model_size:'1.7B'},async id=>{const form=new FormData();form.append('file',new Blob([audio],{type}),filename);form.append('reference_text',text);await api(`/profiles/${id}/samples`,{method:'POST',body:form,timeout:180000});});
  }
  async function saveVoice(profile,fill){
    const made=await api('/profiles',{method:'POST',json:{language:'es',...profile}});
    try{if(fill)await fill(made.id);}catch(error){await api('/profiles/'+made.id,{method:'DELETE'}).catch(()=>{});throw error;}
    return made.id;
  }
  return {
    state,home,wait:()=>job,stop,
    async status(){
      const running=!!child,installed=platform==='win32'&&!!await cpuExe();state.ready=await exists(mark);
      return {supported:platform==='win32',installed,running,ready:installed&&state.ready,busy:state.busy,step:state.step,percent:state.percent,error:state.error,gpu:state.gpu,engine:'Voicebox '+VOICE_ENGINE.version,voices:running?await voices().catch(()=>[]):[]};
    },
    prepare(model=VOICE_ENGINE.cloneModel){return begin(async()=>{await install();await ensureRunning();await accelerate();await ensureModel(model);await writeFile(mark,JSON.stringify({version:VOICE_ENGINE.version,model}));return true;});},
    wake(){return begin(async()=>{await ensureRunning();return true;});},
    clone({name,text,audio,type='audio/wav',filename='voz.wav'}){return begin(async()=>{
      await ensureRunning();await ensureModel(VOICE_ENGINE.cloneModel);step('voice');
      return cloneVoice({name,text,audio,type,filename});
    });},
    // The design model imagines a new speaker on every call, so it speaks once and the phrases copy that invented sample.
    design({name,description,onSample}){return begin(async()=>{
      await ensureRunning();await ensureModel(VOICE_ENGINE.designModel);await ensureModel(VOICE_ENGINE.cloneModel);step('voice');
      const idea=await saveVoice({name:name+' (idea '+Date.now()%100000+')',voice_type:'designed',design_prompt:description,default_engine:'qwen_voice_design'});
      try{const sample=await say({voice:idea,input:DESIGN_SAMPLE});onSample?.(sample.data);return await cloneVoice({name,text:DESIGN_SAMPLE,audio:sample.data,type:'audio/wav',filename:'voz.wav'});}
      finally{await api('/profiles/'+idea,{method:'DELETE'}).catch(()=>{});}
    });},
    // Gives the disk space back. The phrases already made live in the game and stay.
    remove(){return begin(async()=>{await stop();await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:500});return true;});},
    // One spoken line. The processor can take minutes, so it waits; the first line also loads the model.
    async speech(line){await ensureRunning();if(!state.busy)step('');return say(line);}
  };
}
