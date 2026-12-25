// Actualización de verdad en Windows: abre el .exe portable recién armado, le ofrece otro más nuevo desde un
// GitHub simulado en esta PC y comprueba que baja solo lo que cambió, abre el nuevo, borra el viejo y corrige el
// acceso directo. Uso (GitHub Actions): node test/windows-update-e2e.mjs <viejo.exe> <nuevo.exe>
// Cada .exe lleva al lado su <nombre>.partes.json.
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {copyFileSync,createReadStream,existsSync,mkdtempSync,readFileSync,readdirSync,rmSync,statSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {basename,join} from 'node:path';

const [OLD,NEW]=process.argv.slice(2);
const versionOf=file=>/v(\d+\.\d+\.\d+)-/.exec(basename(file))[1];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(what,check,seconds=120){
  for(let i=0;i<seconds*2;i++){try{const value=await check();if(value)return value;}catch{/* todavía no */}await wait(500);}
  throw Error('No pasó a tiempo: '+what);
}
const ps=command=>execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{encoding:'utf8'}).trim();
const quote=text=>`'${text.replace(/'/g,"''")}'`;

let sent=0;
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
async function page(expression){
  const target=(await(await fetch('http://127.0.0.1:9333/json')).json()).find(t=>t.type==='page');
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
const status=async()=>(await(await fetch('http://127.0.0.1:4173/api/status')).json()).version;
const exes=dir=>readdirSync(dir).filter(name=>!name.endsWith('.json')).sort();

async function openOld(label){
  const dir=mkdtempSync(join(tmpdir(),`Arena ñ ${label} `)),exe=join(dir,basename(OLD));
  copyFileSync(OLD,exe);sent=0;
  spawn(exe,['--remote-debugging-port=9333'],{cwd:dir,detached:true,stdio:'ignore',env:{...process.env,ARENA_UPDATE_TEST_ORIGIN:'http://127.0.0.1:'+server.address().port}}).unref();
  await until(label+': abre la versión vieja',async()=>await status()===versionOf(OLD));
  await until(label+': la nueva queda lista',()=>page("!document.getElementById('update-now').hidden"));
  console.log(`${label}: bajó ${(sent/1e6).toFixed(1)} MB de ${(size/1e6).toFixed(1)} MB`);
  assert.ok(sent<size*0.2,'baja solo lo que cambió');
  return {dir,exe};
}

try{
  // 1. «Actualizar ahora»: se cierra la vieja, se abre la nueva y la vieja desaparece.
  const link=join(ps("[Environment]::GetFolderPath('Desktop')"),'Arena prueba.lnk');
  const now=await openOld('Actualizar ahora');
  ps(`$l=(New-Object -ComObject WScript.Shell).CreateShortcut(${quote(link)});$l.TargetPath=${quote(now.exe)};$l.Save()`);
  await page("document.querySelector('#update-now a').click()").catch(()=>{});
  await until('se abre la versión nueva sola',async()=>await status()===versionOf(NEW));
  await until('se borra la versión vieja',()=>!existsSync(now.exe));
  assert.deepEqual(exes(now.dir),[basename(NEW)],'queda un solo .exe');
  const target=ps(`(New-Object -ComObject WScript.Shell).CreateShortcut(${quote(link)}).TargetPath`);
  assert.equal(basename(target),basename(NEW),'el acceso directo abre la nueva: '+target);
  rmSync(link,{force:true});
  console.log('Actualizar ahora: abre la nueva, borra la vieja y corrige el acceso directo.');
  ps("Stop-Process -Name 'Arena Live' -Force -ErrorAction SilentlyContinue; exit 0");
  await until('se cierra todo',()=>running()===0);

  // 2. Cerrar la ventana sin más: la vieja se cambia por la nueva y no queda nada abierto.
  const later=await openOld('Al cerrar');
  await page('window.close()').catch(()=>{});
  await until('al cerrar se borra la vieja',()=>!existsSync(later.exe));
  await until('no queda nada abierto',()=>running()===0);
  assert.deepEqual(exes(later.dir),[basename(NEW)]);
  console.log('Al cerrar: queda solo la versión nueva y nada abierto.');
}finally{
  try{ps("Stop-Process -Name 'Arena Live' -Force -ErrorAction SilentlyContinue; exit 0");}catch{/* ya cerrada */}
  server.close();server.closeAllConnections();
}
