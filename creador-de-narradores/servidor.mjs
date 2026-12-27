// La página del creador, solo para esta PC (127.0.0.1).
import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createCreador} from './creador.mjs';
import {createOido} from './oido.mjs';
import {createVoz} from './voz.mjs';

const HOST='127.0.0.1';
export const homeDir=()=>process.env.CREADOR_DIR||join(homedir(),'.creador-de-narradores');
export function createDefault(dir=homeDir(),frases){return createCreador({dir,voz:createVoz({dir}),oido:createOido({dir}),frases});}
async function body(req,limit){const parts=[];let size=0;for await(const part of req){size+=part.length;if(size>limit)throw Error('El audio pesa demasiado.');parts.push(part);}return Buffer.concat(parts);}
const header=(req,name)=>{try{return decodeURIComponent(String(req.headers[name]||'')).replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,60);}catch{return '';}};

export async function serve({port=4190,creador=createDefault(),borrar=null}={}){
  let origin='',emotion=null;const page=await readFile(new URL('./pagina/index.html',import.meta.url));
  const server=createServer(async(req,res)=>{
    const send=(status,data,type='application/json; charset=utf-8',extra={})=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra});res.end(type.startsWith('application/json')?JSON.stringify(data):data);};
    if('http://'+req.headers.host!==origin||(req.headers.origin&&req.headers.origin!==origin))return send(403,{error:'Acceso no permitido.'});
    const url=new URL(req.url,origin),route=req.method+' '+url.pathname;
    try{
      if(route==='GET /')return send(200,page,'text/html; charset=utf-8');
      if(route==='GET /api/estado')return send(200,{...await creador.status(),borrable:!!borrar});
      if(route==='GET /api/frase'){const clip=await creador.clip(url.searchParams.get('id'));return clip?send(200,clip,'audio/mpeg'):send(404,{error:'Esa frase todavía no existe.'});}
      if(route==='GET /api/narrador'){
        const pack=await creador.pack({samples:url.searchParams.get('muestras')!=='no'}),name=pack.voice.normalize('NFD').replace(/\p{M}/gu,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'')||'voz';
        return send(200,JSON.stringify(pack),'application/octet-stream',{'Content-Disposition':`attachment; filename="narrador-${name}.arenavoz"`});
      }
      // Toda orden que cambia algo exige el origen de esta página.
      if(req.method!=='POST'||req.headers.origin!==origin)return send(404,{error:'Ruta inexistente.'});
      if(route==='POST /api/audio'){
        const name=header(req,'x-nombre'),kind=header(req,'x-tipo');
        if(req.headers['x-permiso']!=='si')return send(400,{error:'Hace falta confirmar que es tu voz o que tienes permiso.'});
        if(!name||!['emocion','normal'].includes(kind))return send(400,{error:'Falta el nombre o el audio.'});
        const data=await body(req,2e8);if(kind==='emocion'){emotion=data;return send(200,{ok:true});}
        if(!emotion)return send(400,{error:'Falta el audio con emoción.'});
        const ok=await creador.setAudios({name,emocion:emotion,normal:data});emotion=null;return ok?send(200,{ok}):send(400,{error:creador.state.error});
      }
      if(route==='POST /api/crear'){void creador.create();return send(202,{ok:true});}
      if(route==='POST /api/otra'){void creador.again(url.searchParams.get('id'));return send(202,{ok:true});}
      if(route==='POST /api/marca'){await creador.marcar(url.searchParams.get('id'),url.searchParams.get('valor')||'');return send(200,{ok:true});}
      if(route==='POST /api/cambiar'){void creador.cambiar();return send(202,{ok:true});}
      // Solo en la app de Windows: borra todo lo que guardó y se cierra (app.cjs).
      if(route==='POST /api/borrar'&&borrar){await borrar();return send(202,{ok:true});}
      if(route==='POST /api/parar'){creador.stop();return send(200,{ok:true});}
      return send(404,{error:'Ruta inexistente.'});
    }catch(error){return send(400,{error:String(error?.message||error).slice(0,240)});}
  });
  for(let turn=0;;turn++){
    const failed=await new Promise(resolve=>{server.once('error',resolve);server.listen(port&&port+turn,HOST,()=>{server.removeListener('error',resolve);resolve(null);});});
    if(!failed)break;if(failed.code!=='EADDRINUSE'||turn>=20)throw failed;
  }
  origin=`http://${HOST}:${server.address().port}`;return {server,origin,creador};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {origin}=await serve();console.log('Creador de Narradores: '+origin+'\nDeja esta ventana abierta mientras lo usas.');
  if(process.argv.includes('--abrir')){const [file,...args]=process.platform==='win32'?['cmd','/c','start','',origin]:process.platform==='darwin'?['open',origin]:['xdg-open',origin];execFile(file,args,()=>{});}
}
