// v1.17 · The free live voice: what it reads, its two moods, one's own recordings and safe downloads.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,open,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLiveVoice,liveVoiceText,LIVE_VOICE,samplesFrom,spanishNumber,wavFrom} from '../bridge/voice-live.mjs';

const tone=seconds=>Float32Array.from({length:Math.round(seconds*24000)},(_,i)=>Math.sin(i/18)*.3);
async function voice({model=true}={}){
    const dir=await mkdtemp(join(tmpdir(),'voz viva ')),home=join(dir,'modelo'),asked=[];await mkdir(home);
    if(model)for(const [name,[size]] of Object.entries(LIVE_VOICE.files)){const f=await open(join(home,name),'w');await f.truncate(size);await f.close();}
    const sherpa={GenerationConfig:class{constructor(o){Object.assign(this,o);}},OfflineTts:{createAsync:async()=>({generateAsync:async o=>{asked.push(o);await new Promise(r=>setTimeout(r,5));return {samples:tone(1),sampleRate:24000};}})}};
    return {live:createLiveVoice({dir:join(dir,'datos'),bundled:home,load:async()=>sherpa,fetchImpl:async()=>new Response('otra cosa')}),asked,dir,done:()=>rm(dir,{recursive:true,force:true})};
}
test('it reads clean Spanish sentences: no capitals spelled out, numbers in words, no symbols',()=>{
    assert.equal(liveVoiceText('¡VICTORIA PARA Rayo7! ¡Qué final!!'),'Victoria para Rayo siete! Qué final!');assert.equal(liveVoiceText('ana dice: hola 😂 a todos'),'Ana dice: hola a todos.');assert.equal(liveVoiceText('¡¡¡ 😂'),'');
    for(const [n,text] of Object.entries({'0':'cero','21':'veintiuno','45':'cuarenta y cinco','100':'cien','128':'ciento veintiocho','1500':'mil quinientos','2026':'dos mil veintiséis','007':'cero cero siete'}))assert.equal(spanishNumber(n),text);
});
test('the sound is a valid file, as loud as the recorded phrases and never clipped',()=>{
    const wav=wavFrom(tone(1),24000),{samples,rate}=samplesFrom(wav);assert.equal(rate,24000);assert.equal(samples.length,24000);
    const level=Math.sqrt(samples.reduce((s,v)=>s+v*v,0)/samples.length);assert.ok(level>.09&&level<.13,String(level));assert.ok(Math.max(...samples)<=.96);
});
test('emotion and calm use different samples, and phrases are said one at a time',async()=>{
    const f=await voice();try{
        const said=await Promise.all([f.live.speech({input:'¡Qué golpe!',mood:'emocion'}),f.live.speech({input:'Hola a todos',mood:'normal'})]);assert.equal(said.length,2);assert.equal(said[0].type,'audio/wav');
        const [a,b]=f.asked.map(o=>o.generationConfig);assert.notEqual(a.referenceAudio.length,b.referenceAudio.length);assert.ok(a.referenceAudio.length/a.referenceSampleRate>5);await assert.rejects(f.live.speech({input:'¡!'}));
    }finally{await f.done();}
});
test("one's own two recordings replace the voice, and it can go back",async()=>{
    const f=await voice();try{
        await assert.rejects(f.live.setVoice({name:'Pablo',emocion:wavFrom(tone(2),24000),normal:wavFrom(tone(9),24000)}),/5 y 15/);await assert.rejects(f.live.setVoice({name:'Pablo',emocion:Buffer.from('nada'),normal:Buffer.from('nada')}));
        await f.live.setVoice({name:'Pablo',emocion:wavFrom(tone(9),24000),normal:wavFrom(tone(8),24000)});assert.equal((await f.live.status()).own,'Pablo');
        await f.live.speech({input:'Hola'});assert.equal(f.asked.at(-1).generationConfig.referenceAudio.length,9*24000);await f.live.speech({input:'Hola',own:false});assert.notEqual(f.asked.at(-1).generationConfig.referenceAudio.length,9*24000,'the narrator of the game keeps his own voice');await f.live.clearVoice();assert.equal((await f.live.status()).own,'');
    }finally{await f.done();}
});
test('a download that is not the expected file is thrown away',async()=>{
    const f=await voice({model:false});try{assert.equal(await f.live.prepare(),false);assert.match(f.live.state.error,/no coincide/);assert.equal((await f.live.status()).ready,false);assert.deepEqual(await readdir(join(f.dir,'datos')),[]);await assert.rejects(f.live.speech({input:'Hola'}));}finally{await f.done();}
});
