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
  assert.equal(served.length,6);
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

test('Windows app has a multi-size icon and publishes only on request',()=>{
  assert.equal(icon.readUInt16LE(2),1,'icon.ico must be an icon file');
  assert.ok(icon.readUInt16LE(4)>=5,'icon.ico needs several sizes for Windows');
  const pkg=JSON.parse(desktopPkg);
  assert.equal(pkg.build.win.icon,'icon.ico');
  assert.equal(pkg.build.win.target[0].target,'portable');
  assert.match(workflow,/if: github\.event_name == 'workflow_dispatch' && inputs\.publicar/);
  const draft=workflow.slice(workflow.indexOf('\n  draft:'),workflow.indexOf('\n  release:'));
  assert.match(draft,/if: github\.event_name == 'push'/);
  assert.match(draft,/gh release create "\$TAG" "\$EXE" --draft /,'each new version waits as a draft');
  assert.doesNotMatch(draft,/--draft=false|--latest/,'a push never publishes the app');
});
