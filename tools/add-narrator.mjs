// Pone de fábrica el narrador que esté en la carpeta narrador/ (un archivo .arenavoz del Creador de Narradores).
// Uso: node tools/add-narrator.mjs [archivo.arenavoz]
// GitHub lo ejecuta antes de probar y publicar la web y la app, así que basta con subir el archivo.
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import vm from 'node:vm';

const root=fileURLToPath(new URL('../',import.meta.url));
const CON_PAUSAS=['derriba','cae','quedan','gana','streak'];
export const MAX_VOICE_BYTES=10000000;
export function gamePhrases(source){
  const from=source.indexOf('ARENA_PACK_LINES=Object.freeze(')+17;
  return vm.runInNewContext(source.slice(from,source.indexOf('});',from)+2)).es;
}
const base64=value=>typeof value==='string'&&value.length>0&&/^[A-Za-z0-9+/]+={0,2}$/.test(value);
// Comprueba el archivo entero antes de tocar nada; los mensajes dicen qué arreglar.
export function readNarrator(text,phrases,pieces){
  let pack;try{pack=JSON.parse(text);}catch{throw Error('El archivo del narrador está dañado o incompleto.');}
  if(pack?.format!=='arena-live-voice'||pack.version!==1||!Array.isArray(pack.clips))throw Error('Ese archivo no es un narrador del Creador de Narradores.');
  const voice=String(pack.voice||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,60);if(!voice)throw Error('El narrador no tiene nombre.');
  // Desde el Creador 3.1.0 las frases son otras, y las que llevan comas dicen en qué segundo está cada pausa (cortes).
  const made=new Map(pack.clips.map(clip=>[clip?.moment+'|'+clip?.name,clip])),nuevo=pack.clips.some(clip=>clip?.moment==='derriba');
  const wanted=Object.entries(nuevo?pieces:phrases).flatMap(([moment,pool])=>pool.map(line=>[moment,line]));
  const missing=wanted.filter(([moment,line])=>!made.has(moment+'|'+line)).map(([,line])=>line);
  if(missing.length)throw Error(`Al narrador le faltan ${missing.length} frases: ${missing.slice(0,3).join(' ')}`);
  const clips=wanted.map(([moment,line])=>{const {type,data,cortes,evitar}=made.get(moment+'|'+line),head=base64(data)?Buffer.from(data.slice(0,8),'base64'):Buffer.alloc(0);
    if(type!=='audio/mpeg'||!(head[0]===0xff||head.toString('latin1',0,3)==='ID3'))throw Error('Esta frase no es un mp3 válido: '+line);
    if(!nuevo||!CON_PAUSAS.includes(moment))return [moment,line,data];
    if(!Array.isArray(cortes)||cortes.length!==line.split(', ').length-1||!cortes.every((at,i)=>Number.isFinite(at)&&at>(cortes[i-1]??0)&&at<30))throw Error('A esta frase le faltan sus pausas: '+line);
    // Partes que no se entienden bien («Yana» en vez de «Jana»): el juego usa las otras tomas de ese nombre.
    return Array.isArray(evitar)&&evitar.every(Number.isInteger)?[moment,line,data,cortes,evitar]:[moment,line,data,cortes];});
  // El Creador 2.0.0 y los anteriores guardaban a 32 kbps y 22 kHz, casi sin sonido.
  const mute=clips.filter(([,,data])=>(Buffer.from(data.slice(0,8),'base64').readUIntBE(0,3)&0xfffffc)===0xfff340).length;
  if(mute)throw Error('Este narrador se guardó casi sin sonido con una versión antigua del Creador de Narradores. Vuelve a crearlo con la 2.0.1 o una más nueva.');
  let samples=null;const words=Object.fromEntries(['emocion','normal'].map(kind=>[kind,String(pack.words?.[kind]||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,600)]));
  if(pack.samples){
    samples=Object.fromEntries(['emocion','normal'].map(kind=>{const wav=base64(pack.samples[kind])?Buffer.from(pack.samples[kind],'base64'):Buffer.alloc(0);
      if(wav.toString('latin1',0,4)!=='RIFF'||wav.toString('latin1',8,12)!=='WAVE'||wav.length>1e6)throw Error('Los dos audios del narrador no son válidos.');return [kind,wav];}));
  }
  const script=`// The narrator's voice, included with the game. Written by tools/add-narrator.mjs: [moment, phrase, mp3 in base64].\nconst ARENA_BUILTIN_VOICE=Object.freeze({voice:${JSON.stringify(voice).replace(/</g,'\\u003c')},language:'es',type:'audio/mpeg',clips:[\n${clips.map(clip=>JSON.stringify(clip)).join(',\n')}\n]});\n`;
  if(Buffer.byteLength(script)>=MAX_VOICE_BYTES)throw Error('El narrador pesa demasiado para la versión del celular.');
  return {voice,script,samples,words,clips:clips.length};
}
export async function addNarrator(file){
  if(!file){
    const found=(await readdir(join(root,'narrador'))).filter(name=>/\.arenavoz$/i.test(name));if(!found.length)return null;
    if(found.length>1)throw Error('Deja un solo narrador en la carpeta narrador/. Ahora hay: '+found.join(', '));file=join(root,'narrador',found[0]);
  }
  const narrator=readNarrator(await readFile(file,'utf8'),gamePhrases(await readFile(join(root,'engine/arena-game.js'),'utf8')),JSON.parse(await readFile(join(root,'creador-de-narradores/frases.json'),'utf8')));
  await writeFile(join(root,'engine/arena-voice.js'),narrator.script);
  // Sin sus dos audios, la app de Windows deja nombres y chat en pantalla en vez de mezclar dos voces.
  if(narrator.samples){for(const [kind,wav] of Object.entries(narrator.samples))await writeFile(join(root,'bridge/voices',kind+'.wav'),wav);await writeFile(join(root,'bridge/voices/voz.json'),JSON.stringify({name:narrator.voice,words:narrator.words})+'\n');}
  // La descarga para el celular lleva la voz dentro.
  const {buildMobile}=await import('./build-mobile.mjs'),{version}=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
  await buildMobile(join(root,'mobile-builds',`Arena-Live-v${version}-movil.html`));
  return narrator;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{const done=await addNarrator(process.argv[2]);console.log(done?`Narrador de fábrica: ${done.voice}, ${done.clips} frases${done.samples?', con nombres y chat en la app':''}.`:'No hay un narrador en narrador/: sigue la voz actual.');}
  catch(error){console.error((process.env.GITHUB_ACTIONS?'::error title=Narrador::':'')+error.message);process.exit(1);}
}
