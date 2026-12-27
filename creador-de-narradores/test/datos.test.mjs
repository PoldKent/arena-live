import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import datos from '../datos.cjs';
import {serve} from '../servidor.mjs';

// Una PC con cosas de la versión anterior en AppData y el .exe en otra carpeta.
function pc({old=true,locked=0}={}){
  const root=mkdtempSync(join(tmpdir(),'datos ñ ')),legacy=join(root,'AppData','App'),dir=join(root,'Juegos'),paths={userData:legacy};let taken=false;
  mkdirSync(dir,{recursive:true});mkdirSync(legacy,{recursive:true});
  if(old){
    mkdirSync(join(legacy,'Local Storage','leveldb'),{recursive:true});writeFileSync(join(legacy,'Local Storage','leveldb','1.log'),'partidas');
    writeFileSync(join(legacy,'ajustes.json'),'{}');mkdirSync(join(legacy,'Cache'));writeFileSync(join(legacy,'Cache','x'),'x');
    mkdirSync(join(legacy,'voz'));writeFileSync(join(legacy,'voz','modelo.bin'),'gigas');
  }
  const app={getPath:key=>paths[key],setPath:(key,value)=>{paths[key]=value;},releaseSingleInstanceLock:()=>{taken=false;},
    requestSingleInstanceLock:()=>locked-->0?false:(taken=true)};
  const use=(extra={})=>datos.useFolder({app,dir,name:'App - datos',big:['voz'],...extra});
  return {root,legacy,dir,data:join(dir,'App - datos'),paths,use,taken:()=>taken,reset:()=>{paths.userData=legacy;},done:()=>rmSync(root,{recursive:true,force:true})};
}

test('lo que había en AppData pasa a la carpeta del .exe y AppData queda limpio',async()=>{
  const p=pc();try{
    const folder=p.use();
    assert.equal(folder.data,p.data);assert.equal(p.paths.userData,p.data);assert.equal(p.paths.sessionData,p.data);assert.equal(p.taken(),false);
    assert.equal(readFileSync(join(p.data,'Local Storage','leveldb','1.log'),'utf8'),'partidas');assert.ok(!existsSync(join(p.data,'Cache')));
    assert.ok(existsSync(join(p.legacy,'ajustes.json')),'el original sigue hasta que la copia está entera');
    assert.equal(datos.pathOf(folder,'voz'),join(p.legacy,'voz'),'antes de moverla se usa la de antes');
    await datos.finish(folder);
    assert.equal(datos.pathOf(folder,'voz'),join(p.data,'voz'));assert.equal(readFileSync(join(p.data,'voz','modelo.bin'),'utf8'),'gigas');
    assert.ok(!existsSync(p.legacy));assert.deepEqual(readdirSync(p.data).sort(),['Local Storage','ajustes.json','voz']);
  }finally{p.done();}
});

test('de un disco a otro copia y avisa; si falla, usa la carpeta de antes y lo intenta la próxima vez',async()=>{
  const p=pc();try{
    const folder=p.use(),fail=code=>async()=>{throw Object.assign(Error(code),{code});};let slow=0;
    await datos.finish(folder,{move:fail('EBUSY'),onSlow:()=>slow++});
    assert.equal(slow,0);assert.equal(datos.pathOf(folder,'voz'),join(p.legacy,'voz'));assert.ok(!existsSync(join(p.legacy,'ajustes.json')));
    p.reset();const again=p.use();await datos.finish(again,{move:fail('EXDEV'),onSlow:()=>slow++});
    assert.equal(slow,1);assert.equal(readFileSync(join(datos.pathOf(again,'voz'),'modelo.bin'),'utf8'),'gigas');assert.ok(!existsSync(p.legacy));assert.ok(!existsSync(join(p.data,'voz.parte')));
  }finally{p.done();}
});

test('no toca nada si la versión anterior sigue abierta, si no hay .exe o si la carpeta no se puede escribir',()=>{
  let p=pc({locked:9});try{const folder=p.use();assert.equal(folder.busy,true);assert.equal(p.paths.userData,p.legacy);assert.deepEqual(readdirSync(p.dir),[]);}finally{p.done();}
  p=pc({locked:1});try{assert.equal(p.use({waitSeconds:2}).data,p.data,'espera a que se cierre');}finally{p.done();}
  p=pc();try{assert.equal(p.use({dir:''}).data,p.legacy);assert.equal(p.use({dir:join(p.legacy,'ajustes.json')}).data,p.legacy);assert.ok(existsSync(join(p.legacy,'ajustes.json')));}finally{p.done();}
});

test('en una PC nueva empieza vacía, y no mezcla datos ajenos cuando ya tiene los suyos',async()=>{
  const p=pc({old:false});try{
    const folder=p.use({skip:['actualizacion']});assert.deepEqual(readdirSync(p.data),[]);await datos.finish(folder);assert.ok(!existsSync(p.legacy));
    mkdirSync(p.legacy,{recursive:true});writeFileSync(join(p.legacy,'ajustes.json'),'otra copia');p.reset();await datos.finish(p.use());
    assert.ok(existsSync(join(p.legacy,'ajustes.json')));assert.deepEqual(readdirSync(p.data),[]);
  }finally{p.done();}
});

test('el modelo del Creador se comparte sin ocupar el doble ni enlazar descargas a medias',()=>{
  const p=pc();try{
    const from=join(p.legacy,'voz'),to=join(p.dir,'voz');writeFileSync(join(from,'otro.part'),'a medias');
    assert.equal(datos.linkFolder(from,to),true);assert.deepEqual(readdirSync(to),['modelo.bin']);assert.equal(statSync(join(to,'modelo.bin')).ino,statSync(join(from,'modelo.bin')).ino);
    assert.equal(datos.linkFolder(from,to),false);
  }finally{p.done();}
});

test('borrar todo quita solo lo de la app, y dice qué no pudo',async()=>{
  const p=pc();try{
    mkdirSync(join(p.data,'narrador'),{recursive:true});writeFileSync(join(p.data,'narrador','1.mp3'),'x');writeFileSync(join(p.dir,'mi tarea.docx'),'ajeno');writeFileSync(join(p.dir,'App.exe'),'x');
    mkdirSync(join(p.dir,'Otra app - datos'));
    const exe=join(p.dir,'App.exe'),fast={tries:2,wait:1};
    assert.deepEqual(await datos.erase([p.data,p.data+'.nueva',p.legacy,join(p.root,'no existe')],{keep:exe,...fast}),[]);
    assert.ok(!existsSync(p.data)&&!existsSync(p.legacy));assert.deepEqual(readdirSync(p.dir).sort(),['App.exe','Otra app - datos','mi tarea.docx']);
    // Si alguien puso el .exe dentro de una de esas carpetas, esa carpeta no se borra: puede tener cosas suyas.
    assert.deepEqual(await datos.erase([p.dir],{keep:exe,...fast}),[p.dir]);assert.ok(existsSync(exe));
  }finally{p.done();}
});

test('de la carpeta temporal solo se van las copias descomprimidas de esta app',()=>{
  const root=mkdtempSync(join(tmpdir(),'temp ')),put=(...path)=>{mkdirSync(join(root,...path.slice(0,-1)),{recursive:true});writeFileSync(join(root,...path),'x');};
  try{
    put('nsA1.tmp','app','App.exe');put('nsB2.tmp.viejo','app','App.exe');put('2abcdefghijklmnopqrstuvwxyz','App.exe');
    put('nsMia.tmp','app','App.exe');put('nsC3.tmp','app','Otra.exe');put('Mis cosas','App.exe');
    datos.eraseUnpacked(root,'App.exe',join(root,'nsMia.tmp','app','App.exe'));
    assert.deepEqual(readdirSync(root).sort(),['Mis cosas','nsC3.tmp','nsMia.tmp']);
  }finally{rmSync(root,{recursive:true,force:true});}
});

test('la copia que borra se abre antes de cerrar la app, y si no abre se avisa',async()=>{
  let env;const child={once(name,run){if(name==='spawn')queueMicrotask(run);},unref(){}};
  await datos.launchErase((exe,args,options)=>{env=options.env;return child;},'/x/App.exe',{MODO:'borrar'});assert.equal(env.MODO,'borrar');assert.equal(env.BORRAR_ESPERA,String(process.pid));
  await assert.rejects(datos.launchErase(()=>({once(name,run){if(name==='error')queueMicrotask(()=>run(Error('bloqueado')));},unref(){}}),'/x/App.exe',{}),/bloqueado/);
});

test('el botón solo existe en la app de Windows y exige la página propia',async()=>{
  let erased=0;const creador={status:async()=>({total:1})};
  const post=(origin,from=origin)=>fetch(origin+'/api/borrar',{method:'POST',headers:{Origin:from}});
  const off=await serve({port:0,creador}),on=await serve({port:0,creador,borrar:async()=>{erased++;}});
  try{
    assert.equal((await(await fetch(off.origin+'/api/estado')).json()).borrable,false);assert.equal((await post(off.origin)).status,404);
    assert.equal((await(await fetch(on.origin+'/api/estado')).json()).borrable,true);assert.equal((await post(on.origin,'http://otra.com')).status,403);assert.equal(erased,0);
    assert.equal((await post(on.origin)).status,202);assert.equal(erased,1);
  }finally{for(const s of [off,on]){s.server.close();s.server.closeAllConnections();}}
});
