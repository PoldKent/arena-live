import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {buildMobile,unpackMobile,compactScript} from '../tools/build-mobile.mjs';
import {readEngineSource} from './read-engine-source.mjs';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
const pkg=JSON.parse(await read('package.json'));
const index=await read('index.html');
const game=await read('engine/arena-game.js');
const server=await read('bridge/server.mjs');
const exportDir=await mkdtemp(join(tmpdir(),'arena-release-'));
after(()=>rm(exportDir,{recursive:true,force:true}));
const compressed=await readFile((await buildMobile(join(exportDir,'mobile.html'))).path,'utf8');
const encoded=compressed.split('"').find(text=>text.length>=10000&&!/[^A-Za-z0-9+/=]/.test(text));
if(!encoded)throw Error('Official mobile compressed payload missing');
const offline=unpackMobile(encoded);

test('official lightweight HTML keeps the original classic engine and LIVE/OBS connections',()=>{
    const short=pkg.version.split('.').slice(0,2).join('.');
    assert.ok(Buffer.byteLength(index,'utf8')<=500000,'official HTML must stay below 500 KB');
    assert.match(index,new RegExp('<title>Arena Live v'+short));
    assert.ok(index.includes('engine/arena-game.js?v='+short));
    assert.match(server,/\/engine\/arena-game\.js/);
    assert.match(server,/pathname === '\/bridge-client\.js'/);
    assert.match(server,/pathname===[ ]*'\/mobile'/);
    assert.ok(game.includes("const ARENA_RELEASE_VERSION = '"+short+"';"));
    assert.ok(game.includes("version: '"+pkg.version+"',"));
    assert.equal(pkg.scripts.prestart,'node tools/build-mobile.mjs');
    assert.equal(pkg.scripts.predev,'node tools/build-mobile.mjs');
});
test('the mobile download is the same every time it is built, and the repository keeps no copy of it',async()=>{
    const again=await buildMobile(join(exportDir,'again.html'));
    assert.equal(await readFile(again.path,'utf8'),compressed,'Two exports of the same sources must be identical');
    for(const folder of ['dist/','mobile-builds/'])assert.ok((await read('.gitignore')).split(/\r?\n/).includes(folder),folder+' is generated: 10 MB for each version');
});
test('official engine is identical when virtually reconstructed for regression tests',async()=>{
    const reconstructed=await readEngineSource();
    assert.ok(reconstructed.includes('<script>'+game+'</script>'));
    assert.match(reconstructed,/function syncArenaSingleFullscreenPanels\(\)/);
    assert.match(reconstructed,/function updateArenaObsGeometrySummary\(\)/);
    assert.match(reconstructed,/window\.ArenaLive\s*=\s*Object\.freeze/);
});
test('offline mobile remains complete, self-contained, under 850 KB plus the recorded voice and sourced from official files',async()=>{
    assert.ok(Buffer.byteLength(compressed,'utf8')<=850000+(await readFile(new URL('../engine/arena-voice.js',import.meta.url))).length+(await readFile(new URL('../portable/mobile-faces.js',import.meta.url))).length,'compressed official mobile export exceeds 850 KB plus the voice and the portraits');
    assert.doesNotMatch(compressed,/<(?:script|link)\b[^>]+(?:src|href)\s*=/i);
    assert.match(offline,new RegExp('<meta name="arena-portable-version" content="'+pkg.version.replaceAll('.','\\.')+'">'));
    const raw=offline.match(/<script id="arena-mobile-build">const ARENA_PORTABLE_BUILD=Object\.freeze\((\{[^;]+\})\);<\/script>/)?.[1];
    assert.ok(raw,'The official mobile manifest is missing');
    const manifest=JSON.parse(raw);
    assert.equal(manifest.version,pkg.version);
    assert.equal(manifest.edition,'mobile-offline');
    const paths=['index.html','styles/arena-ui.css',
        ...['core','render','audio','settings','balance-evidence','voice','game'].map(name=>'engine/arena-'+name+'.js'),
        'portable/mobile.css','portable/mobile-runtime.js','portable/mobile-touch.js','portable/mobile-path.js','portable/mobile-play.js','portable/mobile-comic.js','portable/mobile-net.js','portable/mobile-local.js','portable/mobile-faces.js','portable/mobile-roster.js','portable/mobile-viewer.js','portable/mobile-options.js'];
    for(const path of paths){
        const source=(await read(path)).replace(/\r\n?/g,'\n');
        const fingerprint=createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex');
        assert.equal(manifest.sourceBlobs[path],fingerprint,'Stale official mobile source: '+path);
        if(path.startsWith('engine/')&&!path.includes('arena-game.js'))
            assert.ok(offline.includes(compactScript(source.replace(/<\/script/gi,'<\\/script'))),'Missing original engine: '+path);
    }
    assert.match(offline,/arenaMobileControlShelf/);
    assert.match(offline,/arenaMobileTestsShortcut/);
    assert.match(offline,/triggerProtagonistSpecialAttack/);
});
