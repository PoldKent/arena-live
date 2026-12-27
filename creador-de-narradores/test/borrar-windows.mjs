// «Borrar todos los datos» de verdad en Windows, con el .exe portable recién armado (GitHub Actions).
// Uso: node test/borrar-windows.mjs <carpeta temporal>
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,writeFileSync,renameSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const release=fileURLToPath(new URL('../release/',import.meta.url)),built=readdirSync(release).find(name=>/^Creador-de-Narradores-v.*\.exe$/.test(name));
const dir=mkdtempSync(join(process.argv[2],'Borrar ñ ')),exe=join(dir,built),data=join(dir,'Creador de Narradores - datos');
const home=join(process.env.USERPROFILE,'.creador-de-narradores'),saved=home+'-guardado',legacy=join(process.env.APPDATA,'Creador de Narradores'),other=join(dir,'Arena Live - datos');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(what,check,seconds=120){for(const end=Date.now()+seconds*1000;Date.now()<end;){try{if(await check())return;}catch{/* todavía no */}await wait(500);}throw Error('No pasó a tiempo: '+what+'. En la carpeta: '+readdirSync(dir).join(', '));}
// Windows no deja reusar enseguida el puerto de la app que se cierra: cada copia toma uno libre y lo anota en su carpeta.
const portIn=folder=>Number(readFileSync(join(folder,'DevToolsActivePort'),'utf8').split('\n')[0]),temp=process.env.TEMP;
const app=expression=>page(expression,portIn(data));
const eraser=expression=>page(expression,portIn(readdirSync(temp).filter(name=>/^ns\w+\.tmp$/i.test(name)).map(name=>join(temp,name,'app','sesion')).find(folder=>existsSync(join(folder,'DevToolsActivePort')))));
async function page(expression,port){
  const target=(await(await fetch(`http://127.0.0.1:${port}/json`,{signal:AbortSignal.timeout(5000)})).json()).find(t=>t.type==='page'),socket=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok,no)=>{socket.onopen=ok;socket.onerror=no;});
  try{return await new Promise((ok,no)=>{socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.id===1)ok(m.result?.result?.value);};socket.onclose=()=>ok(undefined);setTimeout(()=>no(Error('la ventana no respondió')),10000);socket.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression,returnByValue:true}}));});}
  finally{socket.close();}
}
const running=()=>Number(execFileSync('powershell.exe',['-NoProfile','-Command',"@(Get-Process -Name 'Creador*' -ErrorAction SilentlyContinue).Count"],{encoding:'utf8'}));

await until('no queda otro Creador abierto',()=>running()===0);
// El modelo descargado por los pasos anteriores se aparta y se devuelve: aquí basta un archivo de muestra.
if(existsSync(home))renameSync(home,saved);
try{
  copyFileSync(join(release,built),exe);
  const env={...process.env};delete env.CREADOR_DIR;delete env.CREADOR_PRUEBA;
  spawn(exe,['--remote-debugging-port=0'],{cwd:dir,detached:true,stdio:'ignore',env}).unref();
  await until('abre y muestra el botón',()=>app("!document.getElementById('zonaBorrar').hidden"));
  for(const place of [home,legacy,other,join(data,'narrador')])mkdirSync(place,{recursive:true});
  for(const file of [join(home,'x'),join(legacy,'x'),join(other,'x'),join(data,'narrador','frase.mp3'),join(dir,'narrador-Mio.arenavoz')])writeFileSync(file,'x');
  await app("document.getElementById('borrar').click()");await wait(1000);
  assert.ok(existsSync(join(data,'narrador','frase.mp3')),'un clic no borra nada');
  await app("document.getElementById('borrar').click()").catch(()=>{});
  await until('avisa cómo quedó',async()=>['listo','quedan'].includes(await eraser('document.body.dataset.estado')),180);
  assert.equal(await eraser('document.body.dataset.estado'),'listo',await eraser('document.body.innerText'));
  await eraser('window.close()').catch(()=>{});await until('se cierra',()=>running()===0);
  assert.deepEqual([data,home,legacy].filter(existsSync),[]);
  assert.deepEqual(readdirSync(dir).sort(),['Arena Live - datos',built,'narrador-Mio.arenavoz'].sort());
  console.log('Borrar todos los datos: no queda nada del Creador y lo ajeno sigue ahí.');
}finally{
  try{execFileSync('powershell.exe',['-NoProfile','-Command',"Stop-Process -Name 'Creador*' -Force -ErrorAction SilentlyContinue; exit 0"]);}catch{/* ya cerrado */}
  if(existsSync(saved)&&!existsSync(home))renameSync(saved,home);
}
