import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createCreador,FRASES,moodOf} from '../creador.mjs';
import {download} from '../descarga.mjs';
import {score} from '../oido.mjs';
import {serve} from '../servidor.mjs';
import {createVoz,mejorParte,samplesFrom,secondsOf,wavFrom} from '../voz.mjs';

const tone=seconds=>wavFrom(Float32Array.from({length:Math.round(seconds*24000)},(_,i)=>Math.sin(i/18)*.3),24000);
const frases={three:['¡Tres!'],join:['¡Entra otro luchador!'],win:['¡Tenemos campeón!','¡Victoria!']};
async function maker({hear=()=>1}={}){
  const dir=await mkdtemp(join(tmpdir(),'creador ')),said=[],voz=createVoz({dir});let turn=0;
  Object.assign(voz,{ready:async()=>true,say:async line=>{said.push(line);return tone(1);}});
  const open=()=>createCreador({dir,voz,frases,oido:{ready:async()=>true,judge:async text=>({heard:text,score:hear(text,turn++)})}});
  return {creador:open(),open,said,dir,done:()=>rm(dir,{recursive:true,force:true})};
}
const audios={name:'Pol Kent',emocion:tone(8),normal:tone(9)};

test('dos audios dan un narrador completo, con las muestras si se piden',async()=>{
  const f=await maker();try{
    await assert.rejects(f.creador.pack(),/Faltan 4/);assert.equal(await f.creador.create(),false);assert.match(f.creador.state.error,/dos audios/);
    assert.equal(await f.creador.setAudios(audios),true);assert.equal(await f.creador.create(),true,f.creador.state.error);
    const pack=await f.creador.pack();assert.deepEqual([pack.format,pack.version,pack.voice,pack.clips.length],['arena-live-voice',1,'Pol Kent',4]);
    for(const c of pack.clips){const mp3=Buffer.from(c.data,'base64');assert.equal(mp3[0],0xff,c.name);assert.ok(mp3.length>3500&&mp3.length<6000,'32 kbps: '+mp3.length);}
    assert.deepEqual(Buffer.from(pack.samples.emocion,'base64'),audios.emocion);assert.equal((await f.creador.pack({samples:false})).samples,undefined);
    assert.deepEqual(f.said.map(s=>s.mood),['emocion','normal','emocion','emocion']);
  }finally{await f.done();}
});
test('una frase que no se entiende se repite hasta ocho veces y queda marcada',async()=>{
  const f=await maker({hear:(text,turn)=>text==='¡Victoria!'?.3:text==='¡Tres!'&&turn===0?0:1});try{
    await f.creador.setAudios(audios);await f.creador.create();const count=text=>f.said.filter(s=>s.text===text).length;
    assert.deepEqual([count('¡Tres!'),count('¡Victoria!'),count('¡Tenemos campeón!')],[2,8,1]);assert.equal((await f.creador.status()).doubts,1);assert.deepEqual(f.said.filter(s=>s.text==='¡Victoria!').map(s=>s.mood[0]).join(''),'eeeneneN'.toLowerCase());
  }finally{await f.done();}
});
test('una pausa o un cierre no pierde frases, y otros audios empiezan de cero',async()=>{
  const f=await maker();try{
    await f.creador.setAudios(audios);const work=f.creador.create();while(f.said.length<2)await new Promise(r=>setTimeout(r,2));f.creador.stop();assert.equal(await work,false);
    const before=(await f.creador.status()).done;assert.ok(before>=1&&before<4);
    const again=f.open();assert.equal((await again.status()).done,before);assert.equal(await again.create(),true);assert.equal(f.said.length,4,'no repite lo hecho');
    const id=(await again.status()).clips[0].id;assert.equal(await again.again(id),true);assert.equal(f.said.length,5);assert.ok((await again.clip(id)).length);assert.equal(await again.clip('../narrador'),null);
    await again.setAudios({...audios,name:'Otro'});assert.equal((await again.status()).done,0);
  }finally{await f.done();}
});
test('de un audio largo se usa el mejor tramo, sin partir palabras',async()=>{
  // Un minuto: habla floja con pausas y, de 30 a 42 s, gritos.
  const long=wavFrom(Float32Array.from({length:60*24000},(_,i)=>{const t=i/24000,talk=t%3<2.4&&(t<10||t>20);return talk?Math.sin(i/18)*(t>=30&&t<42?.6:.1):0;}),24000);
  for(const kind of ['emocion','normal']){const part=mejorParte(long,kind),{samples}=samplesFrom(part),seconds=secondsOf(part);assert.ok(seconds>10&&seconds<=15,kind+' '+seconds);assert.ok(Math.abs(samples[0])<.02&&Math.abs(samples.at(-1))<.02,'corta en una pausa');}
  const peak=wav=>{const {samples}=samplesFrom(wav);let sum=0;for(const v of samples)sum+=v*v;return sum/samples.length;};assert.ok(peak(mejorParte(long,'emocion'))>peak(long)*2);
  assert.equal(secondsOf(mejorParte(tone(90))),15,'sin pausas también');assert.equal(mejorParte(audios.normal),audios.normal);
  const f=await maker();try{assert.equal(await f.creador.setAudios({...audios,emocion:long,normal:tone(200)}),true);const pack=(await f.creador.create(),await f.creador.pack());for(const kind of ['emocion','normal'])assert.ok(Buffer.from(pack.samples[kind],'base64').length<1e6,'Arena Live lo acepta');}finally{await f.done();}
});
test('los audios deben durar al menos 5 segundos',async()=>{
  const f=await maker();try{for(const bad of [tone(2),Buffer.from('nada')])assert.equal(await f.creador.setAudios({...audios,normal:bad}),false);assert.match(f.creador.state.error,/al menos 5/);}finally{await f.done();}
});
test('el oído compara sonidos, acepta números y castiga lo inventado y lo cortado',()=>{
  assert.equal(score('¡Tres!','3.',.6),1);assert.equal(score('¡A pelear!','Apelear',1),1);assert.ok(score('¡No lo vio venir!','No lo vi a venir',1)>=.85);assert.ok(score('¡A pelear!','de la pelea',1)<.85);assert.equal(score('¡Tenemos campeón! ¡Qué final!','tenemos campeon que final',2),1);
  assert.ok(score('¡Tenemos campeón!','tenemos campeón gracias por ver el video',2)<.85);assert.ok(score('¡Tenemos campeón!','tenemos campeón',.2)<.85);assert.ok(score('¡Uno!','uno',9)<.85);assert.equal(score('¡Uno!','',1),0);
});
test('una descarga que no es la esperada se tira',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'baja ')),good=Buffer.from('modelo'),sha=createHash('sha256').update(good).digest('hex'),files={'a.bin':[good.length,sha]};
  try{
    for(const body of ['otra cosa','modelO'])await assert.rejects(download({source:'https://x/',files,dir,fetchImpl:async()=>new Response(body)}),/no coincide/);assert.deepEqual(await readdir(dir),[]);
    await download({source:'https://x/',files,dir,fetchImpl:async()=>new Response(good)});assert.deepEqual(await readdir(dir),['a.bin']);
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('están todas las frases y cada momento tiene su ánimo',()=>{
  assert.equal(Object.values(FRASES).flat().length,90);assert.equal(Object.keys(FRASES).length,13);assert.equal(moodOf('ko'),'emocion');assert.equal(moodOf('talk'),'normal');
});
test('la página solo obedece a esta PC y pide el permiso de quien habla',async()=>{
  const f=await maker(),{server,origin}=await serve({port:0,creador:f.creador});
  try{
    assert.match(await (await fetch(origin)).text(),/Creador de Narradores/);assert.equal((await fetch(origin+'/api/estado',{headers:{Origin:'https://example.com'}})).status,403);assert.equal((await fetch(origin+'/api/crear',{method:'POST'})).status,404,'sin origen no hay órdenes');
    const send=(kind,headers={})=>fetch(origin+'/api/audio',{method:'POST',headers:{Origin:origin,'X-Nombre':'Pol%20Kent','X-Tipo':kind,'X-Permiso':'si',...headers},body:audios[kind]});
    assert.match((await (await send('emocion',{'X-Permiso':''})).json()).error,/permiso/);assert.equal((await send('normal')).status,400);
    assert.equal((await send('emocion')).status,200);assert.equal((await send('normal')).status,200);
    assert.equal((await fetch(origin+'/api/narrador')).status,400);await fetch(origin+'/api/crear',{method:'POST',headers:{Origin:origin}});await f.creador.wait();
    const file=await fetch(origin+'/api/narrador?muestras=no');assert.match(file.headers.get('content-disposition'),/narrador-Pol-Kent\.arenavoz/);assert.equal((await file.json()).clips.length,4);
  }finally{server.close();server.closeAllConnections();await f.done();}
});
