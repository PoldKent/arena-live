// Arma la app portable de Windows (desktop/release/Arena-Live-v<versión>-Windows-portable.exe).
// Copia a desktop/app/game los mismos archivos que sirve `npm.cmd start`, instala solo
// las dependencias de producción con el lockfile del juego y empaqueta con electron-builder (tools/package-portable.mjs).
// Uso: node tools/build-desktop.mjs [--stage-only]
import {cp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const DESKTOP=join(ROOT,'desktop');
const APP=join(DESKTOP,'app');
const GAME=join(APP,'game');
const pkg=JSON.parse(await readFile(join(ROOT,'package.json'),'utf8'));
const stageOnly=process.argv.includes('--stage-only');
const npm=process.platform==='win32'?'npm.cmd':'npm';
const run=(cmd,args,cwd)=>execFileSync(cmd,args,{cwd,stdio:'inherit',shell:process.platform==='win32'});

// Windows necesita una versión numérica sin ceros a la izquierda (1.05.1 → 1.5.1).
const fileVersion=pkg.version.split('.').map(n=>String(Number(n))).join('.');
const mobile=`dist/Arena-Live-v${pkg.version}-movil.html`;

run(process.execPath,[join(ROOT,'tools','build-mobile.mjs')],ROOT);

await rm(APP,{recursive:true,force:true});
await mkdir(GAME,{recursive:true});
for(const path of ['index.html','package.json','npm-shrinkwrap.json','bridge','styles/arena-ui.css','portable/mobile-faces.js',mobile,
  ...['core','render','audio','settings','balance-evidence','voice','game'].map(name=>`engine/arena-${name}.js`)]){
  await cp(join(ROOT,path),join(GAME,path),{recursive:true});
}
// datos.cjs dice dónde guardan sus archivos las dos apps.
// La voz que dice los nombres es la del Creador de Narradores: voz.mjs, motor.mjs, descarga.mjs y su motor, que va al lado (desktop/package.json).
for(const file of ['voz.mjs','motor.mjs','descarga.mjs','datos.cjs'])await cp(join(ROOT,'creador-de-narradores',file),join(GAME,'creador-de-narradores',file));
if(!stageOnly)run(process.execPath,[join(ROOT,'creador-de-narradores','preparar-motor.mjs')],ROOT);
run(npm,['ci','--omit=dev','--ignore-scripts','--no-audit','--no-fund'],GAME);
await rm(join(GAME,'npm-shrinkwrap.json'));

await cp(join(DESKTOP,'main.cjs'),join(APP,'main.cjs'));
await cp(join(DESKTOP,'icon.png'),join(APP,'icon.png'));
for(const file of ['start.html','updater.cjs','delta.cjs'])await cp(join(DESKTOP,file),join(APP,file));
await writeFile(join(APP,'package.json'),JSON.stringify({
  name:'arena-live-desktop',
  productName:'Arena Live',
  version:fileVersion,
  description:'Arena Live para hacer stream en Windows: cabina, OBS y TikTok LIVE',
  author:'PoldKent',
  private:true,
  main:'main.cjs'
},null,2)+'\n');
console.log(`App lista en ${APP} (juego v${pkg.version}, archivo ${fileVersion}).`);

if(!stageOnly){
  run(process.execPath,[join(ROOT,'tools','package-portable.mjs'),`Arena-Live-v${pkg.version}-Windows-portable.exe`],DESKTOP);
}
