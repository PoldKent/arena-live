// v1.16 · The free voice engine: a pinned, verified download, one task at a time, and only this PC may use it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {EventEmitter} from 'node:events';
import {mkdir,mkdtemp,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createVoiceEngine,pickEngineAsset,VOICE_ENGINE,wavSeconds} from '../bridge/voice-engine.mjs';

const bytes=Buffer.from('motor de prueba'),sha=createHash('sha256').update(bytes).digest('hex'),v=VOICE_ENGINE.version;
const asset={name:`Voicebox_${v}_x64_en-US.msi`,size:bytes.length,digest:'sha256:'+sha,browser_download_url:`https://github.com/${VOICE_ENGINE.repo}/releases/download/v${v}/Voicebox_${v}_x64_en-US.msi`};
const ok=(body,type='application/json')=>new Response(type==='application/json'?JSON.stringify(body):body,{headers:{'content-type':type}});
async function fake({digest=asset.digest,failVoice=false}={}){
    const dir=await mkdtemp(join(tmpdir(),'arena voz ')),calls=[],children=[],made={audio:null};let downloaded=false;
    const fetchImpl=async(url,options={})=>{
        const path=String(url).replace(/^http:\/\/127\.0\.0\.1:\d+/,'');calls.push((options.method||'GET')+' '+path);
        if(path.startsWith('https://api.github.com'))return ok({assets:[{...asset,digest}]});if(path.startsWith('https://github.com'))return new Response(bytes);
        if(path==='/health')return children.some(c=>c.exitCode===null)?ok({gpu_available:false,supports_rocm:false}):Promise.reject(Error('off'));
        if(path==='/shutdown'){for(const c of children)c.exitCode=0;return ok({});}
        if(path==='/models/status')return ok({models:[VOICE_ENGINE.cloneModel,VOICE_ENGINE.designModel].map(model_name=>({model_name,downloaded,downloading:false}))});
        if(path==='/models/download'){downloaded=true;return ok({});}if(path.startsWith('/models/progress'))return new Response('data: {"progress":50}\n\n');
        if(path==='/profiles')return ok(options.method==='POST'?{id:'voz1'}:[{id:'voz1',name:'Don Ulo',voice_type:'cloned'}]);
        if(path.endsWith('/samples'))return failVoice?new Response('{"detail":"Audio too short"}',{status:400}):ok({});
        if(path==='/v1/audio/speech'){calls.push(options.body);return ok(made.audio?.length?made.audio.shift():'RIFF','audio/wav');}return ok({});
    };
    const engine=createVoiceEngine({dir,platform:'win32',fetchImpl,
        run:async(file,args)=>{calls.push(file+' '+args.join(' '));const target=/TARGETDIR="(.*)"/.exec(args.join(' '))[1];await mkdir(join(target,'PFiles'),{recursive:true});await writeFile(join(target,'PFiles','voicebox-server.exe'),'x');await writeFile(join(target,'motor.msi'),'x');return '';},
        start:(exe,args)=>{calls.push('start '+args.join(' '));const child=Object.assign(new EventEmitter(),{exitCode:null,signalCode:null,kill(){this.exitCode=1;}});children.push(child);return child;}});
    return Object.assign(made,{engine,calls,dir,done:()=>rm(dir,{recursive:true,force:true})});
}
test('only the official file of the tested version, with its published SHA-256, is accepted',()=>{
    assert.equal(pickEngineAsset({assets:[asset]}).sha256,sha);
    for(const bad of [{...asset,digest:''},{...asset,browser_download_url:'https://example.com/x.msi'},{...asset,name:'Voicebox_9.9.9_x64_en-US.msi'}])assert.throws(()=>pickEngineAsset({assets:[bad]}));
});
test('one button unpacks the engine without installing it, starts it hidden on this PC only and brings the model',{timeout:60000},async()=>{
    const f=await fake();try{
        assert.equal(await f.engine.prepare(),true,f.engine.state.error);const text=f.calls.join('\n');
        assert.match(text,/msiexec \/a ".*motor\.msi" \/qn TARGETDIR=".*motor-nuevo"/,'paths with spaces stay quoted');assert.match(text,/start --host 127\.0\.0\.1 --port \d+ --data-dir .* --parent-pid \d+/);
        const status=await f.engine.status();assert.deepEqual([status.ready,status.installed,status.busy,status.voices[0].name],[true,true,false,'Don Ulo']);
        assert.equal((await readdir(f.dir)).some(name=>/\.msi/.test(name)),false,'the installer is not left behind');
        assert.equal(await f.engine.clone({name:'Don Ulo',text:'Hola a todos',audio:bytes}),'voz1',f.engine.state.error);
        const audio=await f.engine.speech({voice:'voz1',input:'¡Tres!'});assert.equal(audio.type,'audio/wav');assert.match(f.calls.at(-1),/"input":"¡Tres!"/);
        const before=f.calls.length;assert.equal(await f.engine.design({name:'Inventada',description:'Voz grave de presentador'}),'voz1',f.engine.state.error);
        const made=f.calls.slice(before).filter(c=>/speech|samples|DELETE/.test(c));assert.deepEqual(made.map(c=>c.replace(/voz1/,'x')),['POST /v1/audio/speech','POST /profiles/x/samples','DELETE /profiles/x'],'an invented voice speaks once and every phrase copies that sample');
        const wav=seconds=>{const b=Buffer.alloc(44+Math.round(seconds*48000));b.write('RIFF');b.writeUInt32LE(48000,28);return b;};
        f.audio=[wav(.2),wav(1.4),wav(1.4)];assert.equal(wavSeconds((await f.engine.speech({voice:'voz1',input:'¡Que empiece la pelea!'})).data),1.4,'a phrase cut short is said again');assert.equal(f.audio.length,1);
        f.audio=[wav(.2),wav(.3),wav(.1)];assert.equal(wavSeconds((await f.engine.speech({voice:'voz1',input:'¡Que empiece la pelea!'})).data),.3,'three takes at most, keeping the longest');f.audio=null;
        await f.engine.stop();assert.equal((await f.engine.status()).running,false);
        assert.equal(await f.engine.remove(),true);assert.equal((await f.engine.status()).installed,false);
    }finally{await f.done();}
});
test('a damaged download is refused and a voice that fails leaves nothing half made',{timeout:60000},async()=>{
    const bad=await fake({digest:'sha256:'+'0'.repeat(64)});try{assert.equal(await bad.engine.prepare(),null);assert.match(bad.engine.state.error,/dañada/);assert.equal(bad.calls.some(c=>c.startsWith('msiexec')),false);}finally{await bad.done();}
    const f=await fake({failVoice:true});try{await f.engine.prepare();assert.equal(await f.engine.clone({name:'x',text:'y',audio:bytes}),null);assert.match(f.engine.state.error,/too short/);assert.ok(f.calls.includes('DELETE /profiles/voz1'));}finally{await f.done();}
});
test('the local server keeps the voice routes for its own page and asks for the permission of the speaker',{timeout:20000},async()=>{
    const port=4187,base='http://127.0.0.1:'+port,dir=await mkdtemp(join(tmpdir(),'arena-voz-')),server=spawn(process.execPath,['bridge/server.mjs'],{cwd:fileURLToPath(new URL('../',import.meta.url)),env:{...process.env,PORT:String(port),ARENA_VOICE_DIR:dir},stdio:['ignore','pipe','inherit']});
    try{
        await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Server not ready')),8000);server.stdout.on('data',data=>{if(String(data).includes('Arena Live:')){clearTimeout(timer);resolve();}});});
        const status=await (await fetch(base+'/api/voice/status')).json();assert.equal(status.installed,false);assert.equal(status.supported,process.platform==='win32');
        assert.equal((await fetch(base+'/api/voice/status',{headers:{Origin:'https://example.com'}})).status,403);
        const clone=headers=>fetch(base+'/api/voice/clone',{method:'POST',headers:{'Content-Type':'audio/wav','X-Voice-Name':'Don%20Ulo','X-Voice-Text':'Hola',...headers},body:'RIFF'});
        const refused=await clone({});assert.equal(refused.status,400);assert.match((await refused.json()).error,/permiso/);assert.equal((await clone({'Content-Type':'text/plain','X-Voice-Allowed':'yes'})).status,400);
        assert.equal((await fetch(base+'/api/voice/speech',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,400);assert.equal((await fetch(base+'/api/voice/otra')).status,404);
    }finally{server.kill('SIGKILL');await rm(dir,{recursive:true,force:true});}
});
