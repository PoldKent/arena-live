import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=(path,enc='utf8')=>readFile(new URL('../'+path,import.meta.url),enc);
const [server,builder,main,workflow,desktopPkg,icon]=await Promise.all([
  read('bridge/server.mjs'),read('tools/build-desktop.mjs'),read('desktop/main.cjs'),
  read('.github/workflows/windows-app.yml'),read('desktop/package.json'),read('desktop/icon.ico',null)
]);

test('Windows app packs every file the local server serves',()=>{
  const served=[...server.matchAll(/'\/(engine\/arena-[a-z-]+\.js)'/g)].map(m=>m[1]);
  assert.equal(served.length,7);assert.match(builder,/cp\(join\(ROOT,path\),join\(GAME,path\),\{recursive:true\}\)/);assert.match(main,/ARENA_LIVE_VOICE_DIR/);
  for(const file of served)assert.match(builder,new RegExp(file.replace('engine/arena-','').replace('.js','')));
  for(const file of ['index.html','package.json','npm-shrinkwrap.json','bridge','styles/arena-ui.css'])assert.ok(builder.includes(`'${file}'`),file);
  assert.match(builder,/dist\/Arena-Live-v\$\{pkg\.version\}-movil\.html/);
  assert.match(builder,/'--omit=dev'/);
});

test('Windows app runs the same bridge server and keeps the game running behind OBS',()=>{
  assert.match(main,/join\(GAME_DIR, 'bridge', 'server\.mjs'\)/);
  assert.match(main,/backgroundThrottling: false/);
  assert.match(main,/requestSingleInstanceLock/);
  assert.match(main,/PREFERRED_PORT = 4173/);
  assert.match(main,/nodeIntegration: false/);
});

test('Windows app opens on a start screen with Jugar ahora, Hacer stream and TikTok',async()=>{
  const start=await read('desktop/start.html');
  assert.match(start,/id="play"/);assert.match(start,/origin\+'\/mobile'/);
  assert.match(start,/id="stream"/);assert.match(start,/id="account-form"/);
  assert.match(main,/showStart\(mainWindow/);assert.match(main,/'F2'/);
  assert.match(main,/process\.env\.TIKTOK_USERNAME = settings\.tiktok/);
  assert.match(server,/const tiktokUsername = \(\) =>/,'the bridge reads the account on every connection');
  for(const file of ['start.html','updater.cjs','delta.cjs']){assert.match(builder,new RegExp(file.replace('.','\\.')));assert.ok(JSON.parse(desktopPkg).build.files.includes(file),file);}
  assert.match(workflow,/\$smoke\.play\.mobile/);assert.match(workflow,/\$smoke\.status\.tiktokPanel/);
});

test('Windows app updates itself only from published releases of this repo',()=>{
  assert.match(main,/PORTABLE_EXECUTABLE_FILE/);assert.ok(builder.includes("'datos.cjs'"));
  assert.match(main,/applyUpdateOnQuit\(\)/);
  assert.match(workflow,/windows-update-e2e\.mjs/,'a real update is tried on Windows before publishing');
});

test('Windows app has a multi-size icon and publishes only what passed every check',()=>{
  assert.equal(icon.readUInt16LE(2),1,'icon.ico must be an icon file');
  assert.ok(icon.readUInt16LE(4)>=5,'icon.ico needs several sizes for Windows');
  const pkg=JSON.parse(desktopPkg);
  assert.equal(pkg.build.win.icon,'icon.ico');
  assert.equal(pkg.build.portable.unpackDirName,true,'two copies that overlap during an update must not share their temporary folder');
  assert.equal(pkg.build.win.target[0].target,'portable');
  const release=workflow.slice(workflow.indexOf('\n  release:'));
  assert.match(release,/needs: \[validate, build, arranque, actualizacion\]/,'only a version that passed every check is published');
  assert.match(release,/github\.ref == 'refs\/heads\/main' && \(github\.event_name == 'push' \|\| inputs\.publicar\)/);
  assert.match(release,/publicar-release\.sh app /);assert.match(release,/\[borrador\]/);
  assert.doesNotMatch(workflow.slice(0,workflow.indexOf('\n  release:')),/contents: write/);
});
