// v1.28 · The live voice: the engine of the Narrator Creator says names with the narrator's own recordings, on the graphics card.
import test from 'node:test';
import assert from 'node:assert/strict';
import {access,mkdir,mkdtemp,open,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createMotor} from '../creador-de-narradores/motor.mjs';
import {createLiveVoice,LIVE_SLOW_MS,wavFrom} from '../bridge/voice-live.mjs';

const tone=seconds=>wavFrom(Float32Array.from({length:Math.round(seconds*24000)},(_,i)=>Math.sin(i/18)*.3),24000);
const files={'qwen3-tts-12hz-1.7b-base-q8_0_v2.gguf':[2000,'0'.repeat(64)]},exists=file=>access(file).then(()=>true,()=>false);
async function voice({slowMs,model='creator',choose=async()=>{},answer=()=>tone(1.5),delay=0}={}){
    const root=await mkdtemp(join(tmpdir(),'voz viva ')),dir=join(root,'juego'),creator=join(root,'creador'),asked=[];let downloads=0;await mkdir(dir,{recursive:true});
    if(model){const home=join(model==='creator'?creator:dir,'modelo-qwen');await mkdir(home,{recursive:true});const f=await open(join(home,Object.keys(files)[0]),'w');await f.truncate(2000);await f.close();}
    const motor={choose,close(){},device:()=>'RTX',speech:async body=>{asked.push(body);if(delay)await new Promise(r=>setTimeout(r,delay));return answer(asked.length);}};
    return {live:createLiveVoice({dir,creator,motor,files,slowMs,fetchImpl:async()=>{downloads++;return new Response('otra cosa',{status:404});}}),asked,dir,get downloads(){return downloads;},done:()=>rm(root,{recursive:true,force:true})};
}
test('it uses the model the Narrator Creator already downloaded, warms up and erases the previous voice',async()=>{
    const f=await voice();try{
        await writeFile(join(f.dir,'lm_main.int8.onnx'),'x');await writeFile(join(f.dir,'mi-voz.json'),'{"name":""}');
        assert.equal(await f.live.prepare(),true,f.live.state.error);assert.equal(f.downloads,0);const status=await f.live.status();
        assert.deepEqual([status.ready,status.running,status.slow,status.supported,status.device],[true,true,false,true,'RTX']);assert.ok(status.ms<LIVE_SLOW_MS);
        assert.equal(await exists(join(f.dir,'lm_main.int8.onnx')),false);assert.equal(await exists(join(f.dir,'mi-voz.json')),true,'nothing of the user is touched');
        const before=f.asked.length;assert.equal(await f.live.prepare(),true);assert.equal(f.asked.length,before,'a page opened again does not warm it up twice');
    }finally{await f.done();}
});
test('without a graphics card nothing is downloaded, and names stay on screen',async()=>{
    const f=await voice({model:'',choose:async()=>{throw Error('Hace falta una tarjeta gráfica con memoria libre.');}});
    try{assert.equal(await f.live.prepare(),false);assert.equal(f.downloads,0);assert.equal(f.live.state.supported,false);assert.match(f.live.state.error,/tarjeta/);}finally{await f.done();}
    const motor=options=>createMotor({dir:tmpdir(),model:'m',findImpl:async()=>tmpdir(),execImpl:(file,args,o,done)=>done(null,'{"devices":[]}'),...options});
    await assert.rejects(motor({soloGrafica:true}).choose(),/tarjeta/);await motor({}).choose();
});
test('emotion and calm use different recordings, one phrase at a time, and what nobody waits for is not made',async()=>{
    const f=await voice({delay:5});try{
        // The narrator of the game may use one recording for both moods, so the two moods are told apart with one's own.
        await f.live.speech({input:'¡Con ustedes, Ana!',own:false});const {words}=JSON.parse(await readFile(new URL('../bridge/voices/voz.json',import.meta.url),'utf8'));assert.ok(words.emocion);assert.equal(f.asked[0].reference_text,words.emocion);
        f.asked.length=0;await f.live.setVoice({name:'Pablo',emocion:tone(9),normal:tone(8),words:{emocion:'¡Tenemos campeón!',normal:'Hola'}});
        const said=await Promise.all([f.live.speech({input:'¡Con ustedes, Ana!',mood:'emocion'}),f.live.speech({input:'Ana dice: hola a todos',mood:'normal'})]);assert.equal(said[0].type,'audio/wav');
        assert.notEqual(f.asked[0].voice_ref.data,f.asked[1].voice_ref.data);assert.equal(f.asked[0].language,'es');assert.match(f.asked[0].reference_text,/campeón/,'what the recording says copies its intonation too');
        await assert.rejects(f.live.speech({input:'¡Tarde!',wanted:()=>false}));assert.equal(f.asked.length,2);await assert.rejects(f.live.speech({input:'¡!'}));
    }finally{await f.done();}
});
test('a slower PC copies only the print of the voice, and says so if that is slow as well',async()=>{
    const f=await voice({slowMs:-1});try{assert.equal(await f.live.prepare(),true);assert.equal(f.live.state.slow,true);assert.ok(f.asked[0].reference_text);assert.equal(f.asked.at(-1).reference_text,undefined);}finally{await f.done();}
});
test('a take that went wrong is said once more',async()=>{
    const f=await voice({answer:n=>tone(n===1?9:1.5)});try{assert.equal((await f.live.speech({input:'¡Con ustedes, Ana!'})).seconds,1.5);assert.equal(f.asked.length,2);}finally{await f.done();}
});
test("one's own two recordings replace the voice, and it can go back",async()=>{
    const f=await voice();try{
        await assert.rejects(f.live.setVoice({name:'Pablo',emocion:tone(2),normal:tone(9)}),/5 y 15/);await assert.rejects(f.live.setVoice({name:'Pablo',emocion:Buffer.from('nada'),normal:Buffer.from('nada')}));
        const mine=tone(9);await f.live.setVoice({name:'Pablo',emocion:mine,normal:tone(8)});assert.equal((await f.live.status()).own,'Pablo');
        await f.live.speech({input:'Hola'});assert.equal(f.asked.at(-1).voice_ref.data,mine.toString('base64'));
        await f.live.speech({input:'Hola',own:false});assert.equal(f.asked.at(-1).voice_ref.data,(await readFile(new URL('../bridge/voices/emocion.wav',import.meta.url))).toString('base64'),'the narrator of the game keeps his own voice');
        await f.live.clearVoice();assert.equal((await f.live.status()).own,'');
    }finally{await f.done();}
});
test('a model that cannot be downloaded leaves the reason and no voice',async()=>{
    const f=await voice({model:''});try{assert.equal(await f.live.prepare(),false);assert.match(f.live.state.error,/404/);assert.deepEqual([(await f.live.status()).ready,f.live.state.running],[false,false]);}finally{await f.done();}
});
