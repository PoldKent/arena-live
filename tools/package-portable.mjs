// Empaqueta el .exe portable para que dos versiones seguidas compartan casi todos sus bytes: así la app
// instalada baja solo lo que cambió (desktop/delta.cjs). electron-builder ya sabe empaquetar de esa forma, pero
// solo lo ofrece para el instalador; aquí se activa también para el portable. El resultado sigue siendo un
// único .exe que no se instala.
// Uso: node tools/package-portable.mjs <nombre-del-exe>
import {rm,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const DESKTOP=join(resolve(dirname(fileURLToPath(import.meta.url)),'..'),'desktop');
const require=createRequire(join(DESKTOP,'package.json'));
const {build,Platform,Arch}=require('electron-builder');
const {NsisTarget}=createRequire(require.resolve('electron-builder'))('app-builder-lib/out/targets/nsis/NsisTarget');

// isStoreAsar: el .asar va sin comprimir dentro del paquete, así un cambio de una línea no altera el resto.
for(const name of ['isBuildDifferentialAware','isStoreAsar']){
  if(!Object.getOwnPropertyDescriptor(NsisTarget.prototype,name)?.get)
    throw Error(`electron-builder cambió por dentro (${name}): revisa tools/package-portable.mjs.`);
  Object.defineProperty(NsisTarget.prototype,name,{configurable:true,get(){return this.isPortable;}});
}

const files=await build({
  projectDir:DESKTOP,publish:'never',
  targets:Platform.WINDOWS.createTarget('portable',Arch.x64),
  config:{portable:{artifactName:process.argv[2]}}
});
console.log(files.join('\n'));

// La lista de trozos que la app instalada compara con el .exe que ya tiene.
const {buildManifest}=require('./delta.cjs');
const exe=files.find(file=>file.endsWith('.exe'));
await writeFile(exe+'.partes.json',JSON.stringify(await buildManifest(exe)));
await rm(exe+'.blockmap',{force:true});
