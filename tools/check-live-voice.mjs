import {createLiveVoice} from '../bridge/voice-live.mjs';
import {availableParallelism,cpus} from 'node:os';
const P=['¡Bienvenido a la arena, Kaito!','¡Atención, llega Juan Pérez!','¡Luna Roja derriba a Carlos Mendoza! ¡Qué golpe!','¡Abran paso a Valentina, rango leyenda!','¡Vuelven a la pelea Mateo, Sofía y tres más!','Pablito dice: hoy gano yo, nadie me para.','¡Prepárense, luchadores! ¡Esto está por empezar!','¡Tenemos campeón! ¡Victoria para Dragón Negro!'];
console.log('CPU',cpus()[0].model,availableParallelism());
let first=true;
for(const [name,ref,steps,temperature,threads] of [['h2','h',2,.7,2],['i2','i',2,.7,2],['j2','j',2,.7,2],['k2','k',2,.7,2],['n2','n',2,.7,2],['nc','n',2,.4,2],['o2','o',2,.7,2],['oc','o',2,.4,2]]){
  const v=createLiveVoice({dir:'voz-modelo',sample:'bridge/voices/'+ref+'.wav',threads});
  if(first){const t=Date.now();if(!await v.prepare())throw Error(v.state.error);console.log('descarga',Date.now()-t);first=false;}
  let t=Date.now();await v.open();console.log(name,'abrir',Date.now()-t);
  for(const [i,input] of P.entries()){t=Date.now();const a=await v.speech({input,steps,temperature}),ms=Date.now()-t;console.log(`FRASE ${name} ${i} ${ms}ms ${a.seconds.toFixed(2)}s x${(a.seconds*1000/ms).toFixed(1)}`);
    {const b=a.data.toString('base64');for(let k=0,n=0;k<b.length;k+=8000,n++)console.log(`@@${name}.${i}.${n}:${b.slice(k,k+8000)}`);}}
}
process.exit(0);
