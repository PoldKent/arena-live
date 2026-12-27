import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createCreador,FRASES,moodOf,mp3From} from '../creador.mjs';
import {download} from '../descarga.mjs';
import {score} from '../oido.mjs';
import {serve} from '../servidor.mjs';
import {createMotor,pickDevice} from '../motor.mjs';
import {EventEmitter} from 'node:events';
import {comoSuena,createVoz,mejorParte,pausas,samplesFrom,secondsOf,textoParaVoz,tono,wavFrom} from '../voz.mjs';

const tone=seconds=>wavFrom(Float32Array.from({length:Math.round(seconds*24000)},(_,i)=>Math.sin(i/18)*.3),24000);
const frases={three:['¡Tres!'],join:['¡Entra otro luchador!'],win:['¡Tenemos campeón!','¡Victoria!']};
async function maker({hear=()=>1}={}){
  const dir=await mkdtemp(join(tmpdir(),'creador ')),said=[],voz=createVoz({dir});let turn=0;
  Object.assign(voz,{ready:async()=>true,learn:async()=>{},say:async line=>{said.push(line);return tone(1);}});
  const open=()=>createCreador({dir,voz,frases,oido:{ready:async()=>true,judge:async text=>({heard:text,score:hear(text,turn++)})}});
  return {creador:open(),open,said,dir,done:()=>rm(dir,{recursive:true,force:true})};
}
const audios={name:'Pol Kent',emocion:tone(8),normal:tone(9)};

test('un narrador de dos audios de antes se termina igual, con sus muestras',async()=>{
  const f=await maker();try{
    await assert.rejects(f.creador.pack(),/Faltan 4/);assert.equal(await f.creador.create(),false);assert.match(f.creador.state.error,/Falta tu audio/);
    assert.equal(await f.creador.setAudios(audios),true);assert.equal(await f.creador.create(),true,f.creador.state.error);
    const pack=await f.creador.pack();assert.deepEqual([pack.format,pack.version,pack.voice,pack.clips.length],['arena-live-voice',1,'Pol Kent',4]);
    for(const c of pack.clips){const mp3=Buffer.from(c.data,'base64');assert.equal(mp3[0],0xff,c.name);assert.ok(mp3.length>5500&&mp3.length<8000,'48 kbps: '+mp3.length);}
    assert.deepEqual(Buffer.from(pack.samples.emocion,'base64'),audios.emocion);assert.equal((await f.creador.pack({samples:false})).samples,undefined);
    assert.deepEqual(f.said.map(s=>s.mood),['emocion','normal','emocion','emocion']);
  }finally{await f.done();}
});
// Parte de los trozos del mp3 que llevan sonido («big_values» en su cabecera). A 24 kHz y 48 kbps cada uno mide 144 bytes.
function voiced(mp3){
  let full=0;const frames=Math.floor(mp3.length/144);
  for(let at=0;at<frames*144;at+=144){assert.equal(mp3.readUInt32BE(at)>>>8,0xfff364,'24 kHz y 48 kbps');if(mp3.readUInt32BE(at+4)>>>2&511)full++;}
  return full/frames;
}
test('el mp3 de cada frase conserva la voz, no sale mudo',async()=>{
  for(const kind of ['normal','emocion'])assert.ok(voiced(mp3From(await readFile(new URL('./voz-de-prueba/'+kind+'.wav',import.meta.url))))>.7,kind);
});
test('las frases mudas de la versión anterior se hacen otra vez, con los mismos audios',async()=>{
  const f=await maker();try{
    await f.creador.setAudios(audios);await f.creador.create();const file=join(f.dir,'narrador.json'),old=JSON.parse(await readFile(file,'utf8'));delete old.kbps;await writeFile(file,JSON.stringify(old));
    const next=f.open(),status=await next.status();assert.deepEqual([status.done,status.redo,status.audios,status.name],[0,true,true,'Pol Kent']);
    assert.equal(await next.create(),true);assert.equal(f.said.length,8);assert.equal((await f.open().status()).redo,false);
  }finally{await f.done();}
});
test('una frase que no se entiende se repite hasta ocho veces y queda marcada',async()=>{
  const f=await maker({hear:(text,turn)=>text==='¡Victoria!'?.3:text==='¡Tres!'&&turn===0?0:1});try{
    await f.creador.setAudios(audios);await f.creador.create();const count=text=>f.said.filter(s=>s.text===text).length;
    assert.deepEqual([count('¡Tres!'),count('¡Victoria!'),count('¡Tenemos campeón!')],[2,8,1]);assert.equal((await f.creador.status()).doubts,1);assert.deepEqual(f.said.filter(s=>s.text==='¡Victoria!').map(s=>s.mood[0]).join(''),'eeeneneN'.toLowerCase());
  }finally{await f.done();}
});
test('los K.O. se gritan: queda la toma más aguda que se entienda, y los de antes se repiten una vez',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'creador ')),at=hz=>wavFrom(Float32Array.from({length:24000},(_,i)=>Math.sin(i*2*Math.PI*hz/24000)*.3),24000);
  assert.ok(Math.abs(tono(at(200))-200)<8);assert.ok(Math.abs(tono(at(320))-320)<12);
  // Tomas a 180, 390 (no se entiende), 300 y 240 Hz: gana la de 300.
  const hz=[180,390,300,240],voz=createVoz({dir}),said=[];Object.assign(voz,{ready:async()=>true,learn:async()=>{},say:async line=>{said.push(line);return at(hz[(said.length-1)%4]);}});
  const open=()=>createCreador({dir,voz,frases:{ko:['¡K.O.!'],go:['¡A pelear!']},oido:{ready:async()=>true,judge:async(text,wav)=>({heard:text,score:text==='¡K.O.!'&&tono(wav)>350?.2:1})}});
  try{
    const c=open();const sample=wavFrom(Float32Array.from({length:8*24000},(_,i)=>Math.sin(i*2*Math.PI*310/24000)*.3),24000);await c.setAudios({name:'Yo',emocion:sample,normal:tone(8)});assert.equal(await c.create(),true,c.state.error);
    const ko=(await c.status()).clips[0];assert.equal(said.filter(s=>s.text==='¡K.O.!').length,4);assert.ok(said.slice(0,4).every(s=>s.mood==='emocion'));
    assert.deepEqual(await c.clip(ko.id),mp3From(at(300)));
    // Un narrador de la 2.1.0: su K.O. no lleva la marca, así que se hace otra vez; lo demás no se toca.
    const file=join(dir,'narrador.json'),old=JSON.parse(await readFile(file,'utf8'));delete old.clips[ko.id].grito;await writeFile(file,JSON.stringify(old));
    const next=open();assert.equal((await next.status()).done,1);await assert.rejects(next.pack(),/Faltan 1/);const before=said.length;assert.equal(await next.create(),true);
    assert.ok(said.slice(before).every(s=>s.text==='¡K.O.!'));assert.equal((await next.pack()).clips.length,2);
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('«K.O.» y los poderes se dicen como suenan',()=>{
  assert.equal(textoParaVoz('¡Ultra K.O.! ¡Ragnarok!'),'Ultra noc áut! Rágnarok!');assert.equal(textoParaVoz('¡K.O.!'),'Noc aut!');assert.equal(comoSuena('Kokoro y Hayate'),'Kokoro y Hhayate');
  assert.ok(score('¡Ultra K.O.! ¡El Ryuhado lo barrió!','Ultra knock out, el Riujado lo barrió',3)>.95);
  assert.equal(textoParaVoz('¡Knock out! ¡Qué golpazo!'),'Noc aut! Qué golpazo!');assert.equal(textoParaVoz('¡Ultra knock out!'),'Ultra noc áut!');
  for(const heard of ['No cout, qué golpazo','Nock out, qué golpazo','Knockout! Qué golpazo'])assert.equal(score('¡Knock out! ¡Qué golpazo!',heard,2.5),1,heard);
  assert.ok(score('¡Hana!','Jana.',.6)>=.85&&score('¡Kai!','Cay',.5)>=.6&&score('¡Kai!','Hola',.5)<.6,'un nombre suelto');
  assert.ok(score('¡Knock out! ¡Qué golpazo!','Cao, qué golpazo',2.5)<.85,'«ka o» ya no vale');assert.ok(Object.values(FRASES).flat().every(t=>!/K\.O/.test(t)));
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
test('un solo audio da un narrador completo y vale como las dos muestras que espera Arena Live',async()=>{
  const f=await maker();try{
    const unico=tone(9);assert.equal(await f.creador.setAudios({name:'Yo',unico}),true,f.creador.state.error);assert.equal(await f.creador.create(),true,f.creador.state.error);
    const pack=await f.creador.pack();assert.equal(pack.clips.length,4);assert.deepEqual(Object.keys(pack.samples),['emocion','normal']);for(const kind of ['emocion','normal'])assert.deepEqual(Buffer.from(pack.samples[kind],'base64'),unico);assert.deepEqual(Object.keys(pack.words),['emocion','normal']);
    assert.equal((await f.creador.status()).dosAudios,false);await f.creador.setAudios(audios);assert.equal((await f.creador.status()).dosAudios,true,'los de antes no se mezclan con el único');
    await f.creador.setAudios({name:'Yo',unico});const status=await f.creador.status();assert.deepEqual([status.dosAudios,status.done],[false,0]);
  }finally{await f.done();}
});
test('con un solo audio cada frase copia siempre de la misma forma, y solo cambia si no se entiende',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'voz ')),asked=[],voz=createVoz({dir,motor:{speech:async body=>{asked.push(body);return tone(1);},close(){},device:()=>'procesador',useProcessor:()=>false}});
  try{
    await voz.setAudios({unico:tone(9)});await voz.learn(async()=>'lo que digo');
    const form=async text=>{asked.length=0;for(let turn=0;turn<5;turn++)await voz.say({text,turn,mood:turn%2?'normal':'emocion'});return asked.map(b=>b.reference_text?'e':'h').join('');};
    assert.equal(await form('¡Que empiece la pelea!'),'eeehe');assert.equal(new Set(asked.map(b=>b.voice_ref.data)).size,1);assert.ok(asked.every(b=>b.options.temperature===.6));assert.equal(await form('¡Kai!'),'eeehe');
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('con un solo audio se repite la toma que sale mucho más grave o aguda que él',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'creador ')),at=(hz,seconds=1)=>wavFrom(Float32Array.from({length:seconds*24000},(_,i)=>Math.sin(i*2*Math.PI*hz/24000)*.3),24000);
  const hz=[100,340,210],voz=createVoz({dir});let n=0;Object.assign(voz,{ready:async()=>true,learn:async()=>{},say:async()=>at(hz[n++])});
  const c=createCreador({dir,voz,frases:{go:['¡A pelear!']},oido:{ready:async()=>true,judge:async text=>({heard:text,score:1})}});
  try{await c.setAudios({name:'Yo',unico:at(200,8)});assert.equal(await c.create(),true,c.state.error);assert.equal(n,3);assert.deepEqual(await c.clip((await c.status()).clips[0].id),mp3From(at(210)));}
  finally{await rm(dir,{recursive:true,force:true});}
});
test('se marca lo que se queda y lo que cambia, y solo se rehace lo marcado',async()=>{
  const f=await maker();try{
    await f.creador.setAudios(audios);await f.creador.create();const ids=(await f.creador.status()).clips.map(c=>c.id),marks=async c=>(await c.status()).clips.map(x=>x.marca||'');
    // Varias marcas a la vez, como al hacer clic rápido: ninguna se pierde ni rompe el archivo.
    await Promise.all([f.creador.marcar(ids[0],'queda'),f.creador.marcar(ids[1],'cambiar'),f.creador.marcar(ids[2],'cambiar'),f.creador.marcar(ids[3],'queda')]);
    const next=f.open();assert.deepEqual(await marks(next),['queda','cambiar','cambiar','queda'],'siguen al abrir otra vez');
    await next.marcar(ids[3],'');await assert.rejects(next.marcar('nada','queda'),/no existe/);await assert.rejects(next.marcar(ids[0],'otra'),/desconocida/);
    assert.equal(await next.again(ids[0]),false);assert.match(next.state.error,/quedarse/);
    // Una pausa deja marcadas las que faltan; al seguir, se hacen solo esas.
    const before=f.said.length,work=next.cambiar();while(f.said.length===before)await new Promise(r=>setTimeout(r,1));next.stop();assert.equal(await work,false);
    assert.deepEqual(await marks(next),['queda','','cambiar','']);assert.equal(await next.cambiar(),true);assert.deepEqual(await marks(next),['queda','','','']);
    assert.deepEqual(f.said.slice(before).map(s=>s.text),['¡Entra otro luchador!','¡Tenemos campeón!']);assert.deepEqual((await next.status()).clips.map(c=>c.take),[1,2,2,1]);
    assert.equal(await next.cambiar(),false);assert.match(next.state.error,/No hay frases/);assert.equal((await next.pack()).clips.length,4);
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
test('una descarga cortada sigue donde iba',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'corte ')),good=Buffer.from('un modelo muy grande'),files={'a.bin':[good.length,createHash('sha256').update(good).digest('hex')]},asked=[],wait=async()=>{};
  const cut=async(url,{headers={}}={})=>{asked.push(headers.Range||'todo');const from=Number(headers.Range?.match(/\d+/)?.[0]||0);return new Response(good.subarray(from,from+7),{status:from?206:200});};
  try{
    await download({source:'https://x/',files,dir,fetchImpl:cut,wait});assert.deepEqual(asked,['todo','bytes=7-','bytes=14-']);assert.deepEqual(await readFile(join(dir,'a.bin')),good);
    let calls=0;await assert.rejects(download({source:'https://x/',files:{'b.bin':files['a.bin']},dir,wait,fetchImpl:async()=>{calls++;throw Error('sin internet');}}),/sin internet/);assert.equal(calls,5);
    await assert.rejects(download({source:'https://x/',files:{'c.bin':files['a.bin']},dir,wait,fetchImpl:async()=>new Response('',{status:404})}),/404/);
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('la voz turna sus dos formas de copiar y manda lo que se dice en la muestra',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'voz ')),asked=[],voz=createVoz({dir,motor:{speech:async body=>{asked.push(body);return tone(1);},close(){},device:()=>'procesador',useProcessor:()=>false}});
  try{
    await voz.setAudios(audios);await voz.say({text:'¡Que empiece la pelea!'});assert.equal(asked[0].options.x_vector_only_mode,true,'sin transcripción, solo la huella');
    let heard=0;await voz.learn(async()=>'texto '+heard++);await voz.learn(async()=>'otra vez '+heard++);assert.equal(heard,2,'cada audio se escucha una vez');
    asked.length=0;for(const [text,turn] of [['¡Que empiece la pelea!',0],['¡Que empiece la pelea!',1],['¡Tres!',0],['¡Tres!',1]])await voz.say({text,turn,mood:'normal'});
    assert.deepEqual(asked.map(b=>b.reference_text||'huella'),['texto 1','huella','huella','texto 1']);assert.ok(asked.every(b=>b.language==='es'&&b.voice_ref.type==='base64'&&!(b.reference_text&&b.options)));
    await voz.setAudios(audios);await voz.say({text:'¡Que empiece la pelea!'});assert.equal(asked.at(-1).reference_text,undefined,'otros audios, otra transcripción');
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('el motor usa la tarjeta gráfica con memoria y pasa al procesador si falla',async()=>{
  const gpu=(free,type='gpu')=>({backend:'vulkan',index:1,type,description:'RTX',memory:{free_bytes:free}}),listed=JSON.stringify({devices:[{backend:'cpu',index:0,type:'cpu'},gpu(8e9)]});
  assert.equal(pickDevice(listed).device,1);assert.equal(pickDevice(JSON.stringify({devices:[gpu(2e9),gpu(9e9,'igpu')]})).backend,'cpu');assert.equal(pickDevice('basura').backend,'cpu');
  const dir=await mkdtemp(join(tmpdir(),'motor ')),children=[],configs=[];
  const motor=createMotor({dir,model:'m/a.gguf',findImpl:async()=>dir,wait:async()=>{},execImpl:(file,args,options,done)=>done(null,listed),
    spawnImpl:()=>{const child=Object.assign(new EventEmitter(),{exitCode:null,signalCode:null,kill(){this.exitCode=0;}});children.push(child);return child;},
    fetchImpl:async(url,options)=>{if(url.endsWith('/health'))return new Response('{}');const config=JSON.parse(await readFile(join(dir,'motor.json'),'utf8'));configs.push(config.backend);assert.equal(config.host,'127.0.0.1');assert.equal(JSON.parse(options.body).model,'voz');return config.backend==='vulkan'?new Response('sin memoria',{status:500}):new Response('audio');}});
  try{
    assert.equal(String(await motor.speech({input:'hola'})),'audio');assert.deepEqual(configs,['vulkan','cpu']);assert.equal(motor.device(),'procesador');assert.equal(children.length,2);assert.equal(children[0].exitCode,0,'el primero se cierra');
    await motor.speech({input:'otra'});assert.equal(children.length,2,'sigue el mismo');assert.equal(motor.useProcessor(),false);children[1].exitCode=1;await motor.speech({input:'revive'});assert.equal(children.length,3);motor.close();assert.equal(children[2].exitCode,0);
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('un narrador nuevo con el mismo audio no conserva ninguna frase de antes',async()=>{
  const f=await maker();try{
    assert.equal(await f.creador.nuevo(),false);assert.match(f.creador.state.error,/Falta tu audio/);
    await f.creador.setAudios({name:'Pol Kent',unico:tone(9)});await f.creador.create();const [first]=(await f.creador.status()).clips;await f.creador.marcar(first.id,'queda');
    assert.equal(await f.creador.nuevo(),true,f.creador.state.error);assert.equal(f.said.length>=8,true);const now=await f.creador.status();
    assert.deepEqual([now.done,now.name,now.clips[0].take,now.clips[0].marca],[4,'Pol Kent',1,undefined]);
  }finally{await f.done();}
});
test('una frase con comas guarda dónde está cada pausa, y sin pausas claras se hace otra toma',async()=>{
  const habla=(...tramos)=>wavFrom(Float32Array.from(tramos.flatMap((seconds,i)=>Array.from({length:Math.round(seconds*24000)},(_,k)=>i%2?0:Math.sin(k/18)*.3))),24000);
  const buena=habla(.4,.25,.8,.3,.5),pegada=habla(.4,.25,.8,.08,.5);
  assert.deepEqual(pausas(buena,2).map(at=>+at.toFixed(1)),[.5,1.6]);assert.equal(pausas(pegada,2),null,'el corte de una «p» no es una pausa');assert.equal(pausas(pegada,2,true).length,2);assert.equal(pausas(habla(1),1,true),null);
  const f=await maker();try{
    const tomas=[pegada,buena],voz={ready:async()=>true,audios:async()=>({unico:tone(9)}),learn:async()=>{},say:async()=>tomas.shift()||buena},frases={derriba:['¡Gorr, mandó a volar, a Kai!'],go:['¡A pelear!']};
    const c=createCreador({dir:f.dir,voz,frases,oido:{ready:async()=>true,judge:async text=>({heard:text,score:1})}});assert.equal(await c.create(),true,c.state.error);assert.equal(tomas.length,0,'la primera toma no servía');
    const [clip,otro]=(await c.pack({samples:false})).clips;assert.equal(clip.cortes.length,2);assert.equal(otro.cortes,undefined);
  }finally{await f.done();}
});
test('PolKent: si un nombre sale mucho más agudo que el resto de su frase, se hace otra toma y se pide sin exclamación',async()=>{
  const frase=(...hz)=>wavFrom(Float32Array.from(hz.flatMap((tone,i)=>[...Array.from({length:i?6000:0},()=>0),...Array.from({length:14400},(_,k)=>Math.sin(k*2*Math.PI*tone/24000)*.3)])),24000);
  const f=await maker();try{
    const tomas=[frase(340,220,230),frase(235,220,230)],pedidas=[],voz={ready:async()=>true,audios:async()=>({unico:tone(9)}),learn:async()=>{},say:async({text})=>{pedidas.push(text);return tomas.shift();}};
    const c=createCreador({dir:f.dir,voz,frases:{derriba:['¡Gorr, mandó a volar, a Kai!']},oido:{ready:async()=>true,judge:async text=>({heard:text,score:1})}});assert.equal(await c.create(),true,c.state.error);
    assert.equal(tomas.length,0);assert.ok(pedidas.every(text=>text.endsWith('Kai.')));
  }finally{await f.done();}
});
test('están todas las frases y cada momento tiene su ánimo',()=>{
  assert.equal(Object.values(FRASES).flat().length,290);assert.equal(moodOf('ko'),'emocion');assert.equal(moodOf('talk'),'normal');
  // El ensayo de linea.mjs, que GitHub corre antes de publicar, usa momentos que existen y uno con pausas.
  const ensayo=[...readFileSync(new URL('../linea.mjs',import.meta.url),'utf8').match(/fromEntries\(\[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map(m=>m[1]);assert.equal(ensayo.length,6);for(const moment of ensayo)assert.ok(FRASES[moment]?.length,moment);assert.ok(ensayo.includes('derriba'));
});
test('la página solo obedece a esta PC y pide el permiso de quien habla',async()=>{
  const f=await maker(),{server,origin}=await serve({port:0,creador:f.creador});
  try{
    assert.match(await (await fetch(origin)).text(),/Creador de Narradores/);assert.equal((await fetch(origin+'/api/estado',{headers:{Origin:'https://example.com'}})).status,403);assert.equal((await fetch(origin+'/api/crear',{method:'POST'})).status,404,'sin origen no hay órdenes');
    const send=(headers={})=>fetch(origin+'/api/audio',{method:'POST',headers:{Origin:origin,'X-Nombre':'Pol%20Kent','X-Permiso':'si',...headers},body:audios.normal});
    assert.match((await (await send({'X-Permiso':''})).json()).error,/permiso/);assert.equal((await send({'X-Nombre':''})).status,400);assert.equal((await send()).status,200);
    assert.equal((await fetch(origin+'/api/narrador')).status,400);await fetch(origin+'/api/crear',{method:'POST',headers:{Origin:origin}});await f.creador.wait();
    const [clip]=(await f.creador.status()).clips,mark=(id,headers={Origin:origin})=>fetch(origin+'/api/marca?valor=cambiar&id='+id,{method:'POST',headers});
    assert.equal((await mark(clip.id,{})).status,404);assert.equal((await mark('nada')).status,400);assert.equal((await mark(clip.id)).status,200);
    assert.equal((await fetch(origin+'/api/cambiar',{method:'POST',headers:{Origin:origin}})).status,202);await f.creador.wait();assert.deepEqual([(await f.creador.status()).clips[0].take,(await f.creador.status()).clips[0].marca],[2,undefined]);
    const file=await fetch(origin+'/api/narrador?muestras=no');assert.match(file.headers.get('content-disposition'),/narrador-Pol-Kent\.arenavoz/);assert.equal((await file.json()).clips.length,4);
  }finally{server.close();server.closeAllConnections();await f.done();}
});
