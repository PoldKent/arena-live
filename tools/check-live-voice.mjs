// Prueba real de la voz que dice nombres y chat, con el motor y el modelo del Creador de Narradores.
// Uso: node tools/check-live-voice.mjs [--modelo]   (--modelo solo deja descargado el modelo)
import {homedir} from 'node:os';
import {join} from 'node:path';
import {download} from '../creador-de-narradores/descarga.mjs';
import {VOZ} from '../creador-de-narradores/voz.mjs';
import {createLiveVoice} from '../bridge/voice-live.mjs';

const creator=process.env.ARENA_CREATOR_DIR||join(homedir(),'.creador-de-narradores');
await download({...VOZ,dir:join(creator,'modelo-qwen')});
if(!process.argv.includes('--modelo')){
  const live=createLiveVoice({creator});if(!await live.prepare())throw Error(live.state.error);
  const {device,ms,slow}=await live.status();console.log(`Voz lista en ${device}: ${ms} ms por nombre${slow?' (lenta: los nombres saldrían en pantalla)':''}`);
  for(const input of ['¡Con ustedes, Kaito!','¡Abran paso a Valentina, rango Leyenda!','Pablito dice: hoy gano yo, nadie me para.']){
    const from=Date.now(),{seconds}=await live.speech({input});console.log(`${input} ${seconds.toFixed(1)} s de voz en ${Date.now()-from} ms`);
  }
  live.close();process.exit(0);
}
