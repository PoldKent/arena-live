// v1.19 · A narrator made elsewhere becomes the game's own voice only when it is whole and safe.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,mkdtemp,readdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {gamePhrases,readNarrator} from '../tools/add-narrator.mjs';
import {wavFrom} from '../bridge/voice-live.mjs';

const phrases=gamePhrases(await readFile(new URL('../engine/arena-game.js',import.meta.url),'utf8')),mp3=Buffer.concat([Buffer.from([0xff,0xf3,0x44,0xc4]),Buffer.alloc(2000)]).toString('base64');
const wav=wavFrom(new Float32Array(24000*8).fill(.1),24000).toString('base64');
const pack=(change={})=>({format:'arena-live-voice',version:1,voice:'Pol "Kent" </script>',clips:Object.entries(phrases).flatMap(([moment,pool])=>pool.map(name=>({moment,name,type:'audio/mpeg',data:mp3}))),samples:{emocion:wav,normal:wav},...change});
const pieces=JSON.parse(await readFile(new URL('../creador-de-narradores/frases.json',import.meta.url),'utf8')),read=value=>readNarrator(JSON.stringify(value),phrases,pieces);

test('a complete narrator becomes the script of the game, whatever its name',()=>{
    const {script,samples,clips}=read(pack()),voice=vm.runInNewContext(script+';ARENA_BUILTIN_VOICE');assert.equal(voice.voice,'Pol "Kent" </script>');assert.ok(!script.includes('</script'));
    assert.equal(voice.clips.length,clips);assert.equal(clips,Object.values(phrases).flat().length);assert.equal(samples.normal.toString('latin1',0,4),'RIFF');
    assert.equal(read(pack({samples:undefined})).samples,null);
});
test('a narrator of the Creator 3.1 is checked against its own list, with the pauses of its sentences',()=>{
    const cut=['derriba','cae','quedan','gana','streak'],made=()=>Object.entries(pieces).flatMap(([moment,pool])=>pool.map(name=>({moment,name,type:'audio/mpeg',data:mp3,...(cut.includes(moment)?{cortes:name.split(', ').slice(1).map((_,i)=>i+.5)}:{})})));
    const {script,clips}=read(pack({clips:[...made(),{moment:'otro',name:'</script>',type:'audio/mpeg',data:mp3}]})),voice=vm.runInNewContext(script+';ARENA_BUILTIN_VOICE');
    assert.equal(clips,made().length);assert.equal(voice.clips.length,made().length);assert.equal(JSON.stringify(voice.clips.find(clip=>clip[0]==='derriba')[3]),'[0.5,1.5,2.5,3.5]');assert.throws(()=>read(pack({clips:made().slice(3)})),/faltan 3 frases/);
    for(const cortes of [undefined,[1],[1,2,4,3],['x',2,3,4]]){const bad=made();bad.find(clip=>clip.moment==='derriba').cortes=cortes;assert.throws(()=>read(pack({clips:bad})),/faltan sus pausas/);}
    const old=pack();old.clips.push({moment:'name',name:'¡Kai!',type:'audio/mpeg',data:mp3});assert.equal(read(old).clips,Object.values(phrases).flat().length,'the bare names of an older one are left out');
});
test('a cut, foreign or incomplete file is refused with a reason',()=>{
    assert.throws(()=>readNarrator('{"format":',phrases),/dañado/);assert.throws(()=>read({...pack(),format:'otro'}),/no es un narrador/);assert.throws(()=>read(pack({voice:' '})),/nombre/);
    assert.throws(()=>read(pack({clips:pack().clips.slice(2)})),/faltan 2 frases/);
    for(const data of ['','no es base64!',Buffer.from('<script>').toString('base64')]){const bad=pack();bad.clips[0].data=data;assert.throws(()=>read(bad),/mp3/);}
    const mute=pack();mute.clips[5].data=Buffer.concat([Buffer.from([0xff,0xf3,0x42,0xc4]),Buffer.alloc(2000)]).toString('base64');assert.throws(()=>read(mute),/casi sin sonido/);
    assert.throws(()=>read(pack({samples:{emocion:wav,normal:mp3}})),/dos audios/);
    const heavy=pack();for(const clip of heavy.clips)clip.data=Buffer.concat([Buffer.from(mp3,'base64'),Buffer.alloc(52000)]).toString('base64');assert.throws(()=>read(heavy),/pesa demasiado/);
});
test('the web, the phone and the app are all built with the added narrator',async()=>{
    for(const name of ['checks','pages-preview','windows-app']){
        const flow=await readFile(new URL('../.github/workflows/'+name+'.yml',import.meta.url),'utf8');
        for(const job of flow.split(/^ {2}(?=[\w-]+:$)/m).filter(part=>/npm test|build:mobile|test:preview|build-desktop/.test(part)&&part.includes('steps:')))assert.match(job,/add-narrator\.mjs[\s\S]*(npm test|build:mobile|test:preview|build-desktop)/,name);
    }
});
test('the server no longer makes voices and can only erase what the old engine left',{timeout:20000},async()=>{
    const port=4187,base='http://127.0.0.1:'+port,dir=await mkdtemp(join(tmpdir(),'arena-voz-'));await mkdir(join(dir,'modelos'));await writeFile(join(dir,'modelos','x.bin'),'x');await writeFile(join(dir,'mio.txt'),'x');
    const server=spawn(process.execPath,['bridge/server.mjs'],{cwd:fileURLToPath(new URL('../',import.meta.url)),env:{...process.env,PORT:String(port),ARENA_VOICE_DIR:dir},stdio:['ignore','pipe','inherit']});
    try{
        await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Server not ready')),8000);server.stdout.on('data',data=>{if(String(data).includes('Arena Live:')){clearTimeout(timer);resolve();}});});
        const status=async()=>(await fetch(base+'/api/voice/status')).json(),post=(route,headers={})=>fetch(base+'/api/voice/'+route,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:'{}'});
        assert.deepEqual(await status(),{oldEngine:true});assert.equal((await post('remove',{Origin:'https://example.com'})).status,403);
        assert.equal((await post('remove')).status,200);assert.deepEqual(await status(),{oldEngine:false});assert.deepEqual(await readdir(dir),['mio.txt'],'only the engine is erased');
        for(const route of ['prepare','clone','design','speech'])assert.equal((await post(route)).status,404,route);
        assert.equal((await (await fetch(base+'/api/voice/live/status')).json()).voice,JSON.parse(await readFile(new URL('../bridge/voices/voz.json',import.meta.url),'utf8')).name);
    }finally{server.kill('SIGKILL');await rm(dir,{recursive:true,force:true});}
});
