// Builds a public-facing PRE-RELEASE preview without exposing the Node bridge.
// Only files in this explicit allowlist are published; do not mirror the source repository.
import {readFile,writeFile,copyFile,mkdir,rm} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildMobile} from './build-mobile.mjs';
import {createHash} from 'node:crypto';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=resolve(root,'dist/arena-preview');
const version=JSON.parse(await readFile(resolve(root,'package.json'),'utf8')).version;
const desktopAssets=[
    'index.html','styles/arena-ui.css','styles/TAILWIND-LICENSE.txt','portable/mobile-faces.js',
    ...['core','render','audio','settings','balance-evidence','voice','game'].map(name=>'engine/arena-'+name+'.js')
];
// v1.101 · The cover that WhatsApp, Facebook, X or Discord show when a link is shared. They don't run scripts, so each page carries
// it, with a full address, and at the top: mobile.html weighs 10 MB and they only read its beginning. Without og:url, which would
// drop the ?sala= of an invitation. The hash makes them fetch a new cover instead of the one they kept.
const SITE='https://poldkent.github.io/arena-live/',COVER='portada/arena-live.jpg';
const coverHash=createHash('sha256').update(await readFile(resolve(root,'portable',COVER))).digest('hex').slice(0,10);
const shareTags=(()=>{
    const title='Arena Live: Camino del campeón',text='Elige tu luchador y pelea en el celular o en la PC, sin instalar nada.',image=`${SITE}${COVER}?v=${coverHash}`;
    return [['property','og:type','website'],['property','og:site_name','Arena Live'],['property','og:title',title],['property','og:description',text],
        ['property','og:image',image],['property','og:image:type','image/jpeg'],['property','og:image:width','1200'],['property','og:image:height','630'],
        ['property','og:image:alt','Portada de Arena Live: Camino del campeón'],['name','twitter:card','summary_large_image'],['name','twitter:image',image],['name','description',text]]
        .map(([k,n,v])=>`<meta ${k}="${n}" content="${v}">`).join('');
})();
const withCover=html=>{const out=html.replace(/<meta charset="utf-8">/i,m=>m+shareTags);if(out===html)throw Error('Page without charset: no place for the cover');return out;};
const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function routerHtml(){
    return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>Arena Live · Pre-release ${escapeHtml(version)}</title>
<style>
:root{color-scheme:dark;font-family:system-ui,Arial,sans-serif}*{box-sizing:border-box}
body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#16141e;color:#efe6d2;padding:22px}
main{width:min(100%,530px);padding:clamp(24px,5vw,44px);border:3px solid #0d0b12;background:#1d1a27;box-shadow:0 6px 0 #0d0b12;text-align:center}
.tag{display:inline-block;padding:5px 11px;border:2px solid #e8b04a;color:#e8b04a;font-size:12px;font-weight:800;letter-spacing:.08em}
h1{font-size:clamp(30px,7vw,46px);margin:18px 0 8px;color:#ffd98a;text-shadow:0 4px 0 #0d0b12}p{line-height:1.55;color:#b3a991}
nav{display:grid;gap:12px;margin-top:23px}
a{display:block;padding:14px 18px;border:3px solid #0d0b12;background:#2f2b3d;color:#efe6d2;text-decoration:none;font-weight:750;box-shadow:0 4px 0 #0d0b12}
a small{display:block;margin-top:4px;font-weight:500;color:#b3a991}
a.primary{background:#e2603a;color:#fff4d6}a.primary small{color:#fff4d6}
footer{display:block;margin-top:22px;font-size:13px;line-height:1.5;color:#b3a991}
</style></head><body><main><span class="tag">PRE-RELEASE · ${escapeHtml(version)}</span><h1>ARENA LIVE</h1>
<p id="routing">Detectando tu dispositivo para abrir la versión compatible…</p>
<nav><a class="primary" href="./mobile.html">📱 Jugar ahora<small>En el celular: un juego directo, sin LIVE.</small></a>
<a href="./desktop/">🖥️ Hacer stream<small>En la PC: la cabina para tu LIVE con capturas para OBS.</small></a></nav>
<footer>En la PC, jugar es hacer stream. TikTok LIVE y OBS necesitan el servidor local de escritorio.</footer>
</main><script>
(function(){
  const params=new URLSearchParams(location.search);
  const forced=(params.get('mode')||params.get('version')||'').toLowerCase();
  const ua=navigator.userAgent||'';
  const room=/^[A-Za-z0-9]{4,20}$/.test(params.get('sala')||'');
  const mobile=room||forced==='mobile'||(forced!=='desktop'&&(
      navigator.userAgentData?.mobile===true||
      /Android|iPhone|iPod|Windows Phone|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua)||
      (navigator.maxTouchPoints>1&&matchMedia('(pointer: coarse)').matches&&innerWidth<=820)
  ));
  const target=mobile?'./mobile.html':'./desktop/';
  document.getElementById('routing').textContent='Abriendo '+(mobile?'Jugar ahora':'la cabina para hacer stream')+'…';
  const next=new URL(target,location.href);
  if(room)next.search='?sala='+encodeURIComponent(params.get('sala').toUpperCase())+(params.get('clave')?'&clave='+encodeURIComponent(params.get('clave')):'');
  location.replace(next.href);
})();
</script></body></html>`;
}
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
const mobile=await buildMobile(join(out,'mobile.html'));
await writeFile(join(out,'mobile.html'),withCover(await readFile(join(out,'mobile.html'),'utf8')));
await mkdir(resolve(out,'portada'),{recursive:true});
await copyFile(resolve(root,'portable',COVER),resolve(out,COVER));
for(const asset of desktopAssets){
    if(asset==='index.html')continue;
    const target=resolve(out,'desktop',asset);
    await mkdir(dirname(target),{recursive:true});
    await copyFile(resolve(root,asset),target);
}
let desktop=await readFile(resolve(root,'index.html'),'utf8');
if(!desktop.includes('</head>')||!desktop.includes('</body>'))throw Error('Desktop entrypoint changed');
// GitHub Pages caches files for minutes; a content hash per asset guarantees the page
// never mixes a new index.html with an older engine or stylesheet.
for(const asset of desktopAssets){
    if(asset==='index.html')continue;
    const hash=createHash('sha256').update(await readFile(resolve(root,asset))).digest('hex').slice(0,10);
    desktop=desktop.split(`${asset}?v=${version.split('.').slice(0,2).join('.')}`).join(`${asset}?v=${hash}`);
}
desktop=desktop.replace('</head>',`<meta name="robots" content="noindex,nofollow,noarchive">
<meta name="arena-preview" content="pre-release">
<style id="arena-preview-banner-css">
#arena-preview-banner{position:fixed;bottom:6px;right:8px;z-index:10000;max-width:94vw;padding:7px 12px;border:2px solid #0d0b12;background:#1d1a27;color:#b3a991;font:600 11px/1.4 system-ui;box-shadow:0 3px 0 #0d0b12}
#arena-preview-banner a{color:#ffd98a;margin-left:10px}
</style></head>`);
desktop=desktop.replace('</body>',`<aside id="arena-preview-banner" role="note">PRE-RELEASE web · TikTok LIVE necesita el servidor local <a href="../?mode=mobile">Ver Jugar ahora del celular</a></aside></body>`);
await writeFile(resolve(out,'desktop/index.html'),withCover(desktop));
await writeFile(resolve(out,'index.html'),withCover(routerHtml()));
await writeFile(resolve(out,'.nojekyll'),'');
await writeFile(resolve(out,'robots.txt'),'User-agent: *\nDisallow: /\n');
await writeFile(resolve(out,'PREVIEW-NOTES.txt'),`Arena Live web preview ${version}\nPublic browser demo only; no Node bridge.\nDesktop: official client UI; TikTok LIVE/OBS workflows require the locally hosted server.\nMobile: generated standalone offline build.\nNo server files, internal docs or repository history are intentionally copied. Review bundled client code for sensitive data before publishing.\n`);
console.log(JSON.stringify({output:out,version,mobileBytes:mobile.bytes,desktopAssets:desktopAssets.length-1,routes:['/','/mobile.html','/desktop/']},null,2));
