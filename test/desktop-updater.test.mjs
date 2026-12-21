import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {execFileSync,spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const require=createRequire(import.meta.url);
const updater=require('../desktop/updater.cjs');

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
    {name:asset.name,url:asset.browser_download_url,size:asset.size,sha256:'a'.repeat(64)});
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
    const dest=join(dir,updater.UPDATE_FILE);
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

test('portable update script replaces the same exe and quotes paths',()=>{
  const script=updater.swapScript({waitPid:42,target:"C:\\Users\\Peña\\it's\\Arena.exe",source:'C:\\t\\new.exe',relaunch:true});
  assert.match(script,/\$target = 'C:\\Users\\Peña\\it''s\\Arena\.exe'/);
  assert.match(script,/Wait-Process -Id 42/);
  assert.match(script,/Move-Item -LiteralPath \$source -Destination \$target -Force/);
  assert.match(script,/Start-Process -FilePath \$target/);
  assert.doesNotMatch(updater.swapScript({target:'a',source:'b',relaunch:false}),/Start-Process/);
});

test('portable update script swaps a locked exe once it is free (Windows)',{skip:process.platform!=='win32'},async()=>{
  const dir=await mkdtemp(join(tmpdir(),'arena upd ñ '));
  const target=join(dir,'Arena-Live-v1.07.0-Windows-portable.exe'),source=join(dir,updater.UPDATE_FILE);
  await writeFile(target,'viejo');await writeFile(source,'nuevo');
  // Un proceso que mantiene abierto el .exe viejo unos segundos, como el lanzador portable.
  const holder=spawn('powershell.exe',['-NoProfile','-Command',`$f=[IO.File]::Open('${target.replace(/'/g,"''")}','Open','Read','None');Start-Sleep -Seconds 3;$f.Close()`]);
  await new Promise(r=>setTimeout(r,1500));
  const file=updater.writeSwapScript(dir,{waitPid:holder.pid,target,source,relaunch:false});
  execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',file],{timeout:90_000});
  assert.equal(await readFile(target,'utf8'),'nuevo');
  assert.equal(existsSync(source),false);
  assert.equal(existsSync(file),false,'the script deletes itself');
  await rm(dir,{recursive:true,force:true});
});
