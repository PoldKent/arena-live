// Crea el narrador sin abrir la página:
//   node linea.mjs "<nombre>" <emocion.wav> <normal.wav> <salida.arenavoz> --tengo-permiso [--sin-muestras]
// Con --ensayo hace solo seis frases, para comprobar rápido que el motor habla; ese archivo no sirve de narrador.
import {readFile,writeFile} from 'node:fs/promises';
import {createDefault} from './servidor.mjs';
import {FRASES} from './creador.mjs';
const [name,emotion,normal,out]=process.argv.slice(2).filter(a=>!a.startsWith('--')),has=flag=>process.argv.includes(flag);
if(!out||!has('--tengo-permiso')){console.error('Uso: node linea.mjs "<nombre>" <emocion.wav> <normal.wav> <salida.arenavoz> --tengo-permiso [--sin-muestras]\n--tengo-permiso confirma que la voz es tuya o que su dueño te autorizó.');process.exit(1);}
const ensayo=has('--ensayo')?Object.fromEntries(['soon','two','join','ko','win','talk'].map(moment=>[moment,FRASES[moment].slice(0,1)])):undefined;
const creador=createDefault(undefined,ensayo),must=ok=>{if(!ok)throw Error(creador.state.error||'No se pudo.');};
let last='';const tick=setInterval(()=>{const {step,percent,current}=creador.state,line=step==='frases'?current:step+' '+Math.floor((percent??0)/10)*10+' %';if(line!==last){last=line;console.log(new Date().toISOString().slice(11,19),line);}},500);
try{
  must(await creador.setAudios({name,emocion:await readFile(emotion),normal:await readFile(normal)}));must(await creador.create());
  const text=JSON.stringify(await creador.pack({samples:!has('--sin-muestras')})),status=await creador.status();await writeFile(out,text);
  for(const c of status.clips)if(c.score<status.good)console.log('DUDOSA',c.score,c.text,'→',c.heard);
  console.log(`Listo: ${status.done} frases, ${status.doubts} dudosas, ${(text.length/1e6).toFixed(1)} MB en ${out}`,status.device);
  if(ensayo&&status.doubts>status.done/2)throw Error('El motor no habla bien: más de la mitad de las frases no se entienden.');
}finally{clearInterval(tick);}
process.exit(0);
