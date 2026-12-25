import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdir,mkdtemp,readdir,readFile,writeFile,rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const require=createRequire(import.meta.url);
const updater=require('../desktop/updater.cjs'),delta=require('../desktop/delta.cjs');

test('portable update compares versions as numbers',()=>{
  assert.equal(updater.isNewer('1.08.0','1.07.0'),true);
  assert.equal(updater.isNewer('v1.10.0','1.09.3'),true);
  assert.equal(updater.isNewer('1.07.0','1.7.0'),false,'1.07.0 and 1.7.0 are the same version');
  assert.equal(updater.isNewer('1.06.9','1.07.0'),false);
  assert.equal(updater.isNewer('nada','1.07.0'),false);
});

test('portable update only takes the portable exe of a published release',()=>{
  const asset={name:'Arena-Live-v1.08.0-Windows-portable.exe',size:112_000_000,digest:'sha256:'+'a'.repeat(64),
    browser_download_url:'https://github.com/PoldKent/arena-live/releases/download/v1.08.0/Arena-Live-v1.08.0-Windows-portable.exe'};
  assert.deepEqual(updater.pickAsset({tag_name:'v1.08.0',assets:[asset]}),
    {name:asset.name,url:asset.browser_download_url,size:asset.size,sha256:'a'.repeat(64),partsUrl:''});
  const parts={name:asset.name+'.partes.json',size:200_000,browser_download_url:asset.browser_download_url+'.partes.json'};
  assert.equal(updater.pickAsset({assets:[asset,parts]}).partsUrl,parts.browser_download_url);
  assert.equal(updater.pickAsset({assets:[asset,{...parts,browser_download_url:'https://example.com/x'}]}).partsUrl,'');
  assert.equal(updater.pickAsset({draft:true,assets:[asset]}),null);
  assert.equal(updater.pickAsset({prerelease:true,assets:[asset]}),null);
  assert.equal(updater.pickAsset({assets:[{...asset,browser_download_url:'https://example.com/x.exe'}]}),null,'never from another site');
  assert.equal(updater.pickAsset({assets:[{...asset,name:'otra-cosa.exe'}]}),null);
});

async function serve(body){
  const server=createServer((_req,res)=>{res.writeHead(200,{'Content-Length':body.length});res.end(body);});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  return {server,url:`http://127.0.0.1:${server.address().port}/a.exe`};
}

test('portable update checks size and SHA-256 before keeping the file',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'arena-upd-'));
  const body=Buffer.alloc(1_200_000,7);
  const {server,url}=await serve(body);
  try{
    const sha256=createHash('sha256').update(body).digest('hex');
    const dest=join(dir,'nuevo.exe');
    await updater.download(fetch,{url,size:body.length,sha256},dest);
    assert.deepEqual(await readFile(dest),body);
    await rm(dest);
    await assert.rejects(updater.download(fetch,{url,size:body.length,sha256:'0'.repeat(64)},dest),/huella/);
    assert.equal(existsSync(dest),false);
    await assert.rejects(updater.download(fetch,{url,size:body.length+1,sha256},dest),/incompleta/);
    await assert.rejects(updater.download(fetch,{url,size:body.length-1,sha256},dest),/grande/);
    assert.equal(existsSync(dest+'.part'),false);
  }finally{server.close();await rm(dir,{recursive:true,force:true});}
});

// Un .exe de mentira: bytes que no se repiten, con un cambio y un trozo insertado en medio.
function pair(){
  const old=randomBytes(3_000_000),next=Buffer.concat([old.subarray(0,1_000_000),randomBytes(5_000),old.subarray(1_000_000)]);
  next.fill(9,2_000_000,2_000_100);
  return {old,next};
}
async function updateServer(next,manifest,{ranges=true}={}){
  const seen={bytes:0,full:0};
  const server=createServer((req,res)=>{
    if(req.url==='/partes'){res.end(JSON.stringify(manifest));return;}
    const range=ranges&&/^bytes=(\d+)-(\d+)$/.exec(req.headers.range||'');
    const body=range?next.subarray(Number(range[1]),Number(range[2])+1):next;
    seen.bytes+=body.length;if(!range&&!req.headers.range)seen.full++;
    res.writeHead(range?206:200,{'Content-Length':body.length,...(range?{'Content-Range':`bytes ${range[1]}-${range[2]}/${next.length}`}:{})});res.end(body);
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  return {server,seen,asset:{url:base+'/exe',partsUrl:base+'/partes',size:next.length,sha256:createHash('sha256').update(next).digest('hex')}};
}

test('portable update fetches only the changed parts and rebuilds the exact file',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'arena-delta-')),{old,next}=pair();
  const from=join(dir,'viejo.exe'),to=join(dir,'nuevo.exe');await writeFile(from,old);await writeFile(to,next);
  const manifest=await delta.buildManifest(to);await rm(to);
  const {server,seen,asset}=await updateServer(next,manifest);
  try{
    let told=0;await updater.fetchUpdate(fetch,asset,from,to,n=>{told=n;});
    assert.ok((await readFile(to)).equals(next));
    assert.equal(seen.bytes,told);assert.ok(told<400_000,`bajó ${told}`);assert.equal(seen.full,0);
    await updater.fetchUpdate(fetch,asset,from,to);assert.equal(seen.bytes,told,'a file already complete is not fetched again');
  }finally{server.close();await rm(dir,{recursive:true,force:true});}
});

test('portable update falls back to the whole file when parts do not work',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'arena-delta-')),{old,next}=pair();
  const from=join(dir,'viejo.exe'),to=join(dir,'nuevo.exe');await writeFile(from,old);await writeFile(to,next);
  const manifest=await delta.buildManifest(to);
  try{
    for(const [bad,options] of [[{...manifest,sha256:'0'.repeat(64)},{}],[{...manifest,format:2},{}],[manifest,{ranges:false}]]){
      await rm(to,{force:true});const {server,seen,asset}=await updateServer(next,bad,options);
      try{await updater.fetchUpdate(fetch,asset,from,to);assert.ok((await readFile(to)).equals(next));assert.equal(seen.full,1);}finally{server.close();}
    }
    assert.equal(existsSync(to+'.part'),false);
    await writeFile(from,randomBytes(1000));
    assert.equal((await delta.plan(manifest,from)).worthIt,false,'nothing in common: fetch it whole');
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('an update that never opened is offered again, at most twice, and only if it is intact',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'arena-pend-')),stateFile=join(dir,'datos','actualizacion.json'),file=join(dir,'nuevo.exe'),mine=join(dir,'viejo.exe');
  const body=Buffer.from('nuevo'),state={version:'1.29.0',file,size:body.length,sha256:createHash('sha256').update(body).digest('hex'),replaces:mine,tries:0};
  try{
    assert.equal(await updater.pendingUpdate(stateFile,'1.28.0',mine),null);
    await writeFile(file,body);updater.writeState(stateFile,state);
    assert.equal((await updater.pendingUpdate(stateFile,'1.28.0',mine)).file,file);
    assert.equal(await updater.pendingUpdate(stateFile,'1.29.0',mine),null);
    assert.equal(await updater.pendingUpdate(stateFile,'1.28.0',file),null,'the new one never hands over to itself');
    updater.writeState(stateFile,{...state,tries:2});assert.equal(await updater.pendingUpdate(stateFile,'1.28.0',mine),null);
    updater.writeState(stateFile,state);await writeFile(file,'roto!');assert.equal(await updater.pendingUpdate(stateFile,'1.28.0',mine),null);
    updater.writeState(stateFile,null);assert.equal(existsSync(stateFile),false);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('the folder keeps a single Arena Live.exe: versioned copies go, the rest is not touched',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'arena-limpia-')),exe=(v,extra='')=>`Arena-Live-v${v}-Windows-portable${extra}.exe`,home=join(dir,'Arena Live.exe');
  try{
    for(const name of [exe('1.27.0'),exe('1.27.0',' (1)'),exe('1.28.0'),'Arena-Live-actualizacion.exe',exe('1.29.0'),exe('1.30.0')+'.part','Arena Live.exe.12.nueva','Arena Live.exe','Creador-de-Narradores.exe','mi '+exe('1.2.0')])await writeFile(join(dir,name),'x');
    const {versions,leftovers}=updater.extraFiles(home,'1.28.0');
    assert.deepEqual(versions.sort(),[exe('1.27.0'),exe('1.27.0',' (1)'),exe('1.28.0'),'Arena-Live-actualizacion.exe'].map(n=>join(dir,n)).sort());
    assert.deepEqual(leftovers.sort(),[exe('1.30.0')+'.part','Arena Live.exe.12.nueva'].map(n=>join(dir,n)).sort());
    assert.ok(!updater.extraFiles(home,'1.28.0',[join(dir,exe('1.28.0'))]).versions.includes(join(dir,exe('1.28.0'))),'never the open one');
    for(const name of [exe('1.28.0'),exe('1.28.0',' (2)'),exe('1.28.0','-nueva'),'Arena-Live-actualizacion.exe'])assert.equal(updater.homeOf(join(dir,name)),home,name);
    for(const name of ['Arena Live.exe','Mi arena.exe'])assert.equal(updater.homeOf(join(dir,name)),join(dir,name),'a name of your own stays');
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('installing replaces the old exe in one step and leaves it whole if it cannot',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'arena-inst-')),source=join(dir,'nuevo.exe'),home=join(dir,'Arena Live.exe');
  try{
    await writeFile(source,'nuevo');await writeFile(home,'viejo');
    await updater.install(source,home);
    assert.equal(await readFile(home,'utf8'),'nuevo');assert.equal(await readFile(source,'utf8'),'nuevo');
    await rm(home);await mkdir(home);await writeFile(join(home,'x'),'');
    await assert.rejects(updater.install(source,home,{tries:2,wait:1}));
    assert.deepEqual((await readdir(dir)).sort(),['Arena Live.exe','nuevo.exe'],'no half copies left');
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('the note of older versions, with a single file to replace, is still understood',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'arena-nota-')),file=join(dir,'actualizacion.json');
  try{
    updater.writeState(file,{version:'1.30.0',file:'n.exe',replaces:'v.exe'});assert.deepEqual(updater.readState(file).replaces,['v.exe']);
    updater.writeState(file,{version:'1.30.0',file:'n.exe'});assert.deepEqual(updater.readState(file).replaces,[]);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('only temporary folders abandoned over a day ago are cleaned',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'arena-tmp-')),put=async name=>{await mkdir(join(dir,name,'app'),{recursive:true});await writeFile(join(dir,name,'app','Arena Live.exe'),'x');};
  try{
    await put('nsA1.tmp');await put('nsB2.tmp');await put('otra');await mkdir(join(dir,'nsC3.tmp'));
    const mine=join(dir,'nsB2.tmp','app','Arena Live.exe'),later=Date.now()+2*86_400_000;
    assert.deepEqual(updater.abandonedUnpacks(dir,mine),[]);
    assert.deepEqual(updater.abandonedUnpacks(dir,mine,later),[join(dir,'nsA1.tmp')]);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('shortcuts to the replaced exe open the new one; the rest stay as they were',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'arena-lnk-')),old=join(dir,'viejo.exe'),next=join(dir,'nuevo.exe'),written=[];
  try{
    for(const name of ['a.lnk','b.lnk','c.txt'])await writeFile(join(dir,name),'');
    const shell={readShortcutLink:file=>({target:file.endsWith('a.lnk')?old:join(dir,'otro.exe'),icon:old,iconIndex:0}),
      writeShortcutLink:(file,mode,link)=>{written.push([file,mode,link]);return true;}};
    assert.equal(updater.retargetShortcuts(shell,[{dir,deep:false},{dir:join(dir,'no-existe'),deep:true}],old,next),1);
    assert.deepEqual(written,[[join(dir,'a.lnk'),'update',{target:next,cwd:dir,icon:next,iconIndex:0}]]);
  }finally{await rm(dir,{recursive:true,force:true});}
});
