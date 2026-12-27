// Actualización de verdad en Windows, desde un GitHub simulado en esta PC. PolKent quiere que en su carpeta quede
// siempre un solo .exe con el mismo nombre, y todos los datos en una carpeta a su lado, nada en AppData: aquí se comprueba con el .exe recién armado y con el ya publicado.
// Uso (GitHub Actions): node test/windows-update-e2e.mjs <armado.exe> <más nuevo.exe> [publicado.exe]
// El más nuevo lleva al lado su <nombre>.partes.json.
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {copyFileSync,createReadStream,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {basename,join} from 'node:path';

const [OLD,NEW,PUBLISHED]=process.argv.slice(2);
const versionOf=file=>/v(\d+\.\d+\.\d+)-/.exec(basename(file))[1];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(what,check,seconds=120){
  for(const end=Date.now()+seconds*1000;Date.now()<end;){try{const value=await check();if(value)return value;}catch{/* todavía no */}await wait(500);}
  const open=ps("Get-Process | Where-Object {$_.Name -like 'Arena*'} | ForEach-Object {$_.Name+' '+$_.Path} | Out-String");
  throw Error(`No pasó a tiempo: ${what}. En la carpeta: ${dir?readdirSync(dir).join(', '):''}. Notas: ${notes().filter(existsSync).map(file=>file+' '+readFileSync(file,'utf8')).join(' | ')||'no hay'}. AppData: ${existsSync(LEGACY)?readdirSync(LEGACY).join(', '):'no hay'}. Abiertos: ${open}`);
}
const ps=command=>execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{encoding:'utf8'}).trim();
const quote=text=>`'${text.replace(/'/g,"''")}'`;

let sent=0,dir;
const manifest=JSON.parse(readFileSync(NEW+'.partes.json','utf8')),size=statSync(NEW).size;
const server=createServer((req,res)=>{
  const origin='http://127.0.0.1:'+server.address().port,name=basename(NEW),tag='v'+versionOf(NEW);
  const url=`${origin}/PoldKent/arena-live/releases/download/${tag}/${name}`;
  if(req.url.endsWith('/releases/latest')){
    res.end(JSON.stringify({tag_name:tag,draft:false,prerelease:false,assets:[
      {name,size,digest:'sha256:'+manifest.sha256,browser_download_url:url},
      {name:name+'.partes.json',size:statSync(NEW+'.partes.json').size,browser_download_url:url+'.partes.json'}]}));
    return;
  }
  if(req.url.endsWith('.partes.json')){createReadStream(NEW+'.partes.json').pipe(res);return;}
  const range=/^bytes=(\d+)-(\d+)$/.exec(req.headers.range||'');
  const start=range?Number(range[1]):0,end=range?Number(range[2]):size-1;
  sent+=end-start+1;
  res.writeHead(range?206:200,{'Content-Length':end-start+1,...(range?{'Content-Range':`bytes ${start}-${end}/${size}`}:{})});
  createReadStream(NEW,{start,end}).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));

// Habla con la ventana de la app como lo haría un clic.
async function page(expression,port=9333){
  const target=(await(await fetch(`http://127.0.0.1:${port}/json`,{signal:AbortSignal.timeout(5000)})).json()).find(t=>t.type==='page');
  const socket=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok,no)=>{socket.onopen=ok;socket.onerror=no;});
  try{
    return await new Promise((ok,no)=>{
      socket.onmessage=event=>{const m=JSON.parse(event.data);if(m.id===1)ok(m.result?.result?.value);};
      socket.onclose=()=>ok(undefined);setTimeout(()=>no(Error('la ventana no respondió')),10_000);
      socket.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression,returnByValue:true}}));
    });
  }finally{socket.close();}
}
const running=()=>Number(ps("@(Get-Process -Name 'Arena Live','Arena-Live-v*' -ErrorAction SilentlyContinue).Count"));
const status=async()=>(await(await fetch('http://127.0.0.1:4173/api/status',{signal:AbortSignal.timeout(5000)})).json()).version;
const HOME='Arena Live.exe',DATA='Arena Live - datos',LEGACY=join(process.env.APPDATA,'Arena Live');
// La nota del cambio: junto al .exe, o en AppData si la escribió una versión que aún guardaba ahí.
const note=()=>join(dir,DATA,'actualizacion.json'),notes=()=>dir?[note(),join(LEGACY,'actualizacion.json')]:[];
const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const only=(dir,file)=>{const names=readdirSync(dir).filter(name=>name!==DATA);return names.length===1&&names[0]===HOME&&sha(join(dir,HOME))===sha(file);};
async function closeAll(){
  ps("Stop-Process -Name 'Arena Live' -Force -ErrorAction SilentlyContinue; exit 0");
  await until('se cierra todo',()=>running()===0);
}
function folder(label,files){
  const dir=mkdtempSync(join(tmpdir(),`Arena ñ ${label} `));
  for(const [name,file] of Object.entries(files))copyFileSync(file,join(dir,name));
  return dir;
}
function open(exe,port=9333){
  sent=0;
  spawn(exe,['--remote-debugging-port='+port],{cwd:tmpdir(),detached:true,stdio:'ignore',env:{...process.env,ARENA_UPDATE_TEST_ORIGIN:'http://127.0.0.1:'+server.address().port}}).unref();
}
async function ready(label,version){
  await until(label+': abre la v'+version,async()=>await status()===version);
  await until(label+': la nueva queda lista',()=>page("!document.getElementById('update-now').hidden"));
  console.log(`${label}: bajó ${(sent/1e6).toFixed(1)} MB de ${(size/1e6).toFixed(1)} MB`);
  assert.ok(sent<size*0.2,'baja solo lo que cambió');
}
const updateNow=()=>page("document.querySelector('#update-now a').click()").catch(()=>{});
async function finished(label,dir){
  await until(label+': queda solo el .exe nuevo',()=>only(dir,NEW)&&!notes().some(existsSync));
}

try{
  // 1. La versión publicada, la que tiene la gente, con un .exe viejo al lado como encontró PolKent. Se abre ya con su
  // nombre: con otro se vuelve a abrir sola y la prueba pierde la ventana (ese paso lo cubre el caso 2).
  if(PUBLISHED){
    dir=folder('desde la publicada',{[HOME]:PUBLISHED,'Arena-Live-v1.27.0-Windows-portable.exe':PUBLISHED});
    // Lo que tiene quien ya la usaba: su cuenta, algo guardado por el juego y la carpeta de la voz.
    mkdirSync(join(LEGACY,'voz-en-vivo'),{recursive:true});
    writeFileSync(join(LEGACY,'ajustes.json'),JSON.stringify({tiktok:'cuenta.prueba'}));
    writeFileSync(join(LEGACY,'voz-en-vivo','mi-voz.json'),'{"name":"Prueba"}');
    open(join(dir,HOME));
    await ready('Desde la publicada',versionOf(PUBLISHED));
    await page("localStorage.setItem('prueba-traslado','sigue')");
    await updateNow();
    await until('se abre la nueva sola',async()=>await status()===versionOf(NEW));
    await finished('Desde la publicada',dir);
    console.log('Desde la publicada: queda solo «Arena Live.exe», ya nuevo y abierto.');
    await closeAll();
    // Todo lo que tenía sigue ahí, pero junto al .exe; en AppData no queda nada.
    open(join(dir,HOME));
    await until('abre con los datos traídos',async()=>await status()===versionOf(NEW));
    const data=join(dir,DATA);
    assert.equal(JSON.parse(readFileSync(join(data,'ajustes.json'),'utf8')).tiktok,'cuenta.prueba');
    assert.equal(readFileSync(join(data,'voz-en-vivo','mi-voz.json'),'utf8'),'{"name":"Prueba"}');
    await until('se conserva lo guardado por el juego',async()=>await page("localStorage.getItem('prueba-traslado')")==='sigue',30);
    await until('AppData queda limpio',()=>!existsSync(LEGACY)&&!existsSync(join(data,'traslado.json')),30);
    console.log('Desde la publicada: los datos pasaron junto al .exe y AppData quedó limpio.');
    await closeAll();
  }

  // 2. Recién bajada, con nombre de versión y un acceso directo: queda «Arena Live.exe». Si la PC se apaga con la
  // nueva ya lista, al abrir otra vez el mismo archivo se termina el cambio.
  dir=folder('recién bajada',{[basename(OLD)]:OLD,'Arena-Live-actualizacion.exe':OLD});
  const link=join(ps("[Environment]::GetFolderPath('Desktop')"),'Arena prueba.lnk');
  ps(`$l=(New-Object -ComObject WScript.Shell).CreateShortcut(${quote(link)});$l.TargetPath=${quote(join(dir,basename(OLD)))};$l.Save()`);
  open(join(dir,basename(OLD)));
  await until('abre la recién bajada',async()=>await status()===versionOf(OLD));
  await until('toma el nombre de siempre',()=>only(dir,OLD));
  const target=ps(`(New-Object -ComObject WScript.Shell).CreateShortcut(${quote(link)}).TargetPath`);
  assert.equal(basename(target),HOME,'el acceso directo abre el .exe que quedó: '+target);
  rmSync(link,{force:true});
  await until('la nueva queda lista',()=>JSON.parse(readFileSync(note(),'utf8')).version===versionOf(NEW));
  await closeAll();
  assert.ok(only(dir,OLD),'la vieja sigue entera');
  open(join(dir,HOME));
  await until('al volver a abrir, abre la nueva',async()=>await status()===versionOf(NEW));
  await finished('Recién bajada',dir);
  console.log('Recién bajada: toma el nombre de siempre y termina el cambio aunque se corte.');
  await closeAll();

  // 3. «Actualizar ahora».
  dir=folder('actualizar ahora',{[HOME]:OLD});
  open(join(dir,HOME));
  await ready('Actualizar ahora',versionOf(OLD));
  assert.ok(only(dir,OLD),'mientras baja no aparece otro .exe en la carpeta');
  await updateNow();
  await until('se abre la nueva sola',async()=>await status()===versionOf(NEW));
  await finished('Actualizar ahora',dir);
  console.log('Actualizar ahora: queda solo «Arena Live.exe», ya nuevo y abierto.');
  await closeAll();

  // 4. Cerrar la ventana sin más, y volver a abrir desde el mismo archivo.
  dir=folder('al cerrar',{[HOME]:OLD});
  open(join(dir,HOME));
  await ready('Al cerrar',versionOf(OLD));
  await page('window.close()').catch(()=>{});
  await finished('Al cerrar',dir);
  await until('no queda nada abierto',()=>running()===0);
  open(join(dir,HOME));
  await until('el mismo archivo abre la nueva',async()=>await status()===versionOf(NEW));
  await until('se borra la copia de trabajo',()=>readdirSync(join(dir,DATA,'actualizacion')).length===0);
  assert.ok(only(dir,NEW));
  assert.ok(!existsSync(LEGACY),'nada vuelve a escribir en AppData');
  console.log('Al cerrar: queda solo «Arena Live.exe», ya nuevo, y nada abierto.');
  await closeAll();

  // 5. «Borrar todos los datos», como con clics en Ajustes: se va lo de la app, también lo antiguo, y nada ajeno.
  const home=process.env.USERPROFILE,temp=process.env.TEMP,ghost=join(temp,'nsPrueba1.tmp'),other=join(dir,'Creador de Narradores - datos');
  const mine=[join(dir,DATA),LEGACY,join(home,'.arena-live'),join(home,'.arena-live-voz'),ghost,join(dir,'Arena-Live-actualizacion.exe.part')];
  // Windows no deja reusar enseguida el puerto de la app que se cierra: cada copia toma uno libre y lo anota en su carpeta.
  const portIn=folder=>Number(readFileSync(join(folder,'DevToolsActivePort'),'utf8').split('\n')[0]);
  const unpacked=()=>readdirSync(temp).filter(name=>/^ns\w+\.tmp$/i.test(name)).map(name=>join(temp,name,'app'));
  const app=expression=>page(expression,portIn(join(dir,DATA)));
  const eraser=expression=>page(expression,portIn(unpacked().map(folder=>join(folder,'sesion')).find(folder=>existsSync(join(folder,'DevToolsActivePort')))));
  open(join(dir,HOME),0);
  await until('abre para borrar',async()=>await status()===versionOf(NEW));
  for(const place of [LEGACY,join(home,'.arena-live','voz-en-vivo'),join(home,'.arena-live-voz','modelos'),join(ghost,'app','resources'),other])mkdirSync(place,{recursive:true});
  for(const file of [join(LEGACY,'ajustes.json'),join(home,'.arena-live','voz-en-vivo','x'),join(home,'.arena-live-voz','modelos','x'),join(ghost,'app',HOME),join(ghost,'app','resources','app.asar'),mine.at(-1),join(other,'x'),join(dir,'mi tarea.txt')])writeFileSync(file,'x');
  // El inicio puede estar todavía cargando, o recargarse al mirar si hay versión nueva: se insiste hasta entrar a la cabina.
  await until('Ajustes muestra el botón',()=>app("(()=>{const a=document.getElementById('stream');if(a&&a.href.startsWith('http'))a.click();return !!document.getElementById('arenaEraseButton');})()"));
  await app("document.getElementById('arenaEraseButton').click()");
  await wait(1000);assert.ok(existsSync(join(dir,DATA)),'un clic no borra nada');
  await app("document.getElementById('arenaEraseButton').click()").catch(()=>{});
  await until('avisa cómo quedó',async()=>['listo','quedan'].includes(await eraser("document.body.dataset.estado")),180);
  assert.equal(await eraser("document.body.dataset.estado"),'listo',await eraser('document.body.innerText'));
  assert.deepEqual(mine.filter(existsSync),[]);
  assert.deepEqual(readdirSync(dir).sort(),[HOME,'Creador de Narradores - datos','mi tarea.txt'].sort());assert.ok(existsSync(join(other,'x')));
  await eraser('window.close()').catch(()=>{});
  await until('la ventana del aviso se cierra',()=>running()===0);
  // Al cerrarla tampoco vuelve a crear nada, ni queda su copia temporal.
  await until('no queda copia temporal',()=>!readdirSync(temp).some(name=>/^ns\w+\.tmp$/i.test(name)&&existsSync(join(temp,name,'app',HOME))),60);
  assert.deepEqual(mine.filter(existsSync),[]);
  console.log('Borrar todos los datos: no queda nada de la app y lo ajeno sigue ahí.');
}finally{
  try{ps("Stop-Process -Name 'Arena Live' -Force -ErrorAction SilentlyContinue; exit 0");}catch{/* ya cerrada */}
  server.close();server.closeAllConnections();
}
