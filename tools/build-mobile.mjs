// Reproducible single-file export of the current game. No separate combat fork.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';


/* v0.86 · Lossless DEFLATE codec (RFC 1951), written here in plain JavaScript.
 * The encoder runs only while building and gives the same bytes on every
 * machine and Node version; the decoder below travels inside the offline HTML
 * and needs only atob and TextDecoder. It keeps the complete engine, menus,
 * classes and assets intact: no network, external scripts or separate combat
 * implementation. It replaced the older LZ dictionary codec, which produced a
 * file about 30 % larger. */
export function packMobile(input){
    const data=new TextEncoder().encode(input),chain=4096,nice=258;    const n=data.length,WIN=32768,MASK=WIN-1,HB=15,HSIZE=1<<HB;
    const head=new Int32Array(HSIZE).fill(-1),prev=new Int32Array(WIN);
    const hash=i=>((data[i]<<10)^(data[i+1]<<5)^data[i+2])&(HSIZE-1);
    const insert=i=>{if(i+2<n){const h=hash(i);prev[i&MASK]=head[h];head[h]=i;}};
    const find=i=>{let best=0,dist=0;if(i+2>=n)return [0,0];
        let p=head[hash(i)],c=chain;const max=Math.min(258,n-i);
        while(p>=0&&i-p<=WIN&&c-->0){
            if(data[p+best]===data[i+best]){let l=0;while(l<max&&data[p+l]===data[i+l])l++;
                if(l>best){best=l;dist=i-p;if(l>=nice||l===max)break;}}
            const q=prev[p&MASK];if(q>=p)break;p=q;}
        return best>=3?[best,dist]:[0,0];};
    // Tokens: lit (0-255) or length (3-258) with distance.
    const tl=[],td=[];
    let i=0;
    while(i<n){
        let [l,d]=find(i);
        if(l>=3&&l<nice&&i+1<n){insert(i);const [l2,d2]=find(i+1);
            if(l2>l){tl.push(data[i]);td.push(0);i++;l=l2;d=d2;for(let k=0;k<l;k++)insert(i+k);tl.push(l);td.push(d);i+=l;continue;}
            for(let k=1;k<l;k++)insert(i+k);tl.push(l);td.push(d);i+=l;continue;}
        if(l>=3){for(let k=0;k<l;k++)insert(i+k);tl.push(l);td.push(d);i+=l;}
        else{insert(i);tl.push(data[i]);td.push(0);i++;}
    }
    const LB=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],
        LE=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],
        DB=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],
        DE=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13],
        ORDER=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
    const lenCode=new Uint16Array(259),distCode=new Uint8Array(32769);
    for(let c=0;c<29;c++)for(let v=LB[c];v<(c<28?LB[c+1]:259);v++)lenCode[v]=c;
    lenCode[258]=28;
    for(let c=0;c<30;c++)for(let v=DB[c];v<(c<29?DB[c+1]:32769);v++)distCode[v]=c;
    // Length-limited Huffman lengths, deterministic: ties broken by symbol.
    const lengths=(freq,limit)=>{
        let f=freq.slice();
        for(;;){const nodes=[];for(let s=0;s<f.length;s++)if(f[s])nodes.push({w:f[s],s,id:s});
            const out=new Uint8Array(f.length);
            if(nodes.length===0)return out;
            if(nodes.length===1){out[nodes[0].s]=1;return out;}
            let id=f.length;const q=nodes.slice();
            const cmp=(a,b)=>a.w-b.w||a.id-b.id;
            q.sort(cmp);
            while(q.length>1){const a=q.shift(),b=q.shift(),node={w:a.w+b.w,id:id++,kids:[a,b]};
                let lo=0,hi=q.length;while(lo<hi){const m=(lo+hi)>>1;if(cmp(q[m],node)<0)lo=m+1;else hi=m;}q.splice(lo,0,node);}
            let max=0;const walk=(nd,d)=>{if(nd.kids){walk(nd.kids[0],d+1);walk(nd.kids[1],d+1);}else{out[nd.s]=d;if(d>max)max=d;}};
            walk(q[0],0);
            if(max<=limit)return out;
            f=f.map(v=>v?(v>>1)|1:0);
        }};
    const codes=len=>{const count=new Uint16Array(16),next=new Uint16Array(16),c=new Uint16Array(len.length);
        for(const l of len)count[l]++;count[0]=0;let code=0;
        for(let b=1;b<16;b++){code=(code+count[b-1])<<1;next[b]=code;}
        for(let s=0;s<len.length;s++){const l=len[s];if(l){let v=next[l]++,r=0;for(let k=0;k<l;k++){r=(r<<1)|(v&1);v>>=1;}c[s]=r;}}
        return c;};
    const out=[];let acc=0,cnt=0;
    const put=(v,b)=>{acc|=v<<cnt;cnt+=b;while(cnt>=8){out.push(acc&255);acc>>>=8;cnt-=8;}};
    const BLOCK=1<<15;
    for(let start=0;start<tl.length||start===0;start+=BLOCK){
        const end=Math.min(tl.length,start+BLOCK),last=end>=tl.length;
        const lf=new Array(286).fill(0),df=new Array(30).fill(0);
        for(let t=start;t<end;t++){if(td[t]){lf[257+lenCode[tl[t]]]++;df[distCode[td[t]]]++;}else lf[tl[t]]++;}
        lf[256]=1;if(!df.some(Boolean))df[0]=1;
        const ll=lengths(lf,15),dl=lengths(df,15),lc=codes(ll),dc=codes(dl);
        let hl=286;while(hl>257&&!ll[hl-1])hl--;let hd=30;while(hd>1&&!dl[hd-1])hd--;
        const all=[...ll.subarray(0,hl),...dl.subarray(0,hd)],rle=[];
        for(let k=0;k<all.length;){const v=all[k];let r=1;while(k+r<all.length&&all[k+r]===v)r++;
            if(v===0&&r>=3){const m=Math.min(r,138);rle.push(m>=11?[18,m-11]:[17,m-3]);k+=m;}
            else if(v!==0&&r>=4){rle.push([v]);let m=Math.min(r-1,6);rle.push([16,m-3]);k+=1+m;}
            else{rle.push([v]);k++;}}
        const cf=new Array(19).fill(0);for(const [s] of rle)cf[s]++;
        const cl=lengths(cf,7),cc=codes(cl);
        let hc=19;while(hc>4&&!cl[ORDER[hc-1]])hc--;
        put(last?1:0,1);put(2,2);put(hl-257,5);put(hd-1,5);put(hc-4,4);
        for(let k=0;k<hc;k++)put(cl[ORDER[k]],3);
        for(const [s,x] of rle){put(cc[s],cl[s]);if(s===16)put(x,2);else if(s===17)put(x,3);else if(s===18)put(x,7);}
        for(let t=start;t<end;t++){
            if(td[t]){const L=tl[t],c=lenCode[L];put(lc[257+c],ll[257+c]);if(LE[c])put(L-LB[c],LE[c]);
                const D=td[t],e=distCode[D];put(dc[e],dl[e]);if(DE[e])put(D-DB[e],DE[e]);}
            else put(lc[tl[t]],ll[tl[t]]);}
        put(lc[256],ll[256]);
        if(last)break;
    }
    if(cnt)out.push(acc&255);
    return Buffer.from(Uint8Array.from(out)).toString('base64');
}
export function unpackMobile(input){
    const src=Uint8Array.from(atob(input),c=>c.charCodeAt(0));
    let pos=0,bit=0,cnt=0,out=new Uint8Array(src.length*4),len=0;
    const need=n=>{while(cnt<n){bit|=src[pos++]<<cnt;cnt+=8;}const v=bit&((1<<n)-1);bit>>>=n;cnt-=n;return v;};
    const grow=n=>{if(len+n>out.length){const o=new Uint8Array(Math.max(out.length*2,len+n));o.set(out);out=o;}};
    const table=(lengths,n)=>{const count=new Uint16Array(16),offs=new Uint16Array(16),sym=new Uint16Array(n);
        for(let i=0;i<n;i++)count[lengths[i]]++;count[0]=0;
        for(let i=1;i<16;i++)offs[i]=offs[i-1]+count[i-1];
        for(let i=0;i<n;i++)if(lengths[i])sym[offs[lengths[i]]++]=i;return [count,sym];};
    const decode=([count,sym])=>{let code=0,first=0,index=0;
        for(let l=1;l<16;l++){code|=need(1);const c=count[l];if(code-c<first)return sym[index+(code-first)];index+=c;first+=c;first<<=1;code<<=1;}
        throw Error('Bad code');};
    const LB=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],
        LE=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],
        DB=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],
        DE=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13],
        ORDER=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
    let fixed;
    for(let last=0;!last;){
        last=need(1);const type=need(2);
        if(type===0){bit=0;cnt=0;const n=src[pos]|src[pos+1]<<8;pos+=4;grow(n);out.set(src.subarray(pos,pos+n),len);pos+=n;len+=n;continue;}
        let lit,dist;
        if(type===1){if(!fixed){const l=new Uint8Array(288);l.fill(8,0,144);l.fill(9,144,256);l.fill(7,256,280);l.fill(8,280);fixed=[table(l,288),table(new Uint8Array(30).fill(5),30)];}[lit,dist]=fixed;}
        else if(type===2){const nl=need(5)+257,nd=need(5)+1,nc=need(4)+4,cl=new Uint8Array(19);
            for(let i=0;i<nc;i++)cl[ORDER[i]]=need(3);
            const ct=table(cl,19),l=new Uint8Array(nl+nd);
            for(let i=0;i<nl+nd;){const s=decode(ct);
                if(s<16)l[i++]=s;else{const [v,r]=s===16?[l[i-1],3+need(2)]:s===17?[0,3+need(3)]:[0,11+need(7)];l.fill(v,i,i+r);i+=r;}}
            lit=table(l.subarray(0,nl),nl);dist=table(l.subarray(nl),nd);}
        else throw Error('Bad block');
        for(;;){const s=decode(lit);
            if(s<256){grow(1);out[len++]=s;}
            else if(s===256)break;
            else{const i=s-257,n=LB[i]+need(LE[i]),d=decode(dist),back=DB[d]+need(DE[d]);grow(n);
                for(let k=0;k<n;k++,len++)out[len]=out[len-back];}}
    }
    return new TextDecoder().decode(out.subarray(0,len));
}
export function wrapMobileHtml(unpacked,version){
    const packed=packMobile(unpacked);
    const loading='<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Arena Live v'+version+' · Móvil</title></head><body style="background:#16141e;color:#efe6d2;font:600 16px system-ui;text-align:center;padding:15vh 12px"><p id="arena-mobile-loading">Iniciando Arena Live v'+version+'…</p><script>';
    const boot='function startArena(){try{const content=('+unpackMobile.toString()+')('+JSON.stringify(packed)+');if(!content.includes("ARENA_PORTABLE_BUILD"))throw Error("Archivo incompleto");document.open();document.write(content);document.close();}catch(error){document.body.textContent="No se pudo abrir Arena Live: "+error.message;}}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startArena,{once:true});else startArena();';
    const html=loading+boot+'<\/script></body></html>';
    const voiceBytes=/<script data-bundled-source="engine\/arena-voice\.js">([\s\S]*?)<\/script>/.exec(unpacked)?.[1].length||0;
    const faceBytes=/ARENA_FACES=Object\.freeze\(.*?'data:image\/webp;base64,([^']*)'/.exec(unpacked)?.[1].length||0;
    const maxBytes=850000+voiceBytes+faceBytes; // Safety budget for the complete offline HTML; not a runtime restriction. Don Ulo's recorded voice and the portraits are counted apart.
    const actualBytes=Buffer.byteLength(html,'utf8');
    if(actualBytes>maxBytes)throw Error(`Mobile HTML exceeds the ${maxBytes}-byte limit (${actualBytes} bytes)`);
    return html;
}

// Lexer-aware removal of whole-line // comments from the bundled scripts and,
// with indent, of the spaces that start each code line. Strings, template
// literals, block comments and regex literals are skipped, so only comment
// text and indentation leave the offline copy; code and tokens stay identical.
export const compactScript=src=>stripLineComments(src,{indent:true});
export function stripLineComments(src,{indent=false}={}){
    const n=src.length,drop=[],regexPrev=/[(,=:[!&|?{};+\-*%<>~^]$/,
        keyword=/(?:^|[^\w$])(?:return|typeof|case|do|else|in|of|new|delete|void|throw|yield|await)$/;
    let i=0,lineStart=0,tail='',atStart=true;
    const quoted=(j,q)=>{j++;while(j<n&&src[j]!==q){if(src[j]==='\\')j++;j++;}return j+1;};
    const block=j=>{const e=src.indexOf('*/',j+2);return e<0?n:e+2;};
    function template(j){j++;while(j<n){const d=src[j];if(d==='\\'){j+=2;continue;}if(d==='`')return j+1;if(d==='$'&&src[j+1]==='{'){j=expression(j+2);continue;}j++;}return n;}
    function expression(j){let depth=0;while(j<n){const d=src[j];
        if(d==="'"||d==='"'){j=quoted(j,d);continue;}
        if(d==='`'){j=template(j);continue;}
        if(d==='/'&&src[j+1]==='*'){j=block(j);continue;}
        if(d==='{')depth++;else if(d==='}'){if(depth===0)return j+1;depth--;}j++;}return n;}
    while(i<n){
        const c=src[i];
        if(c==='\n'){if(indent&&atStart&&i>lineStart)drop.push([lineStart,i]);lineStart=++i;atStart=true;continue;}
        if(c===' '||c==='\t'||c==='\r'){i++;continue;}
        const first=atStart;atStart=false;
        if(c==='/'&&src[i+1]==='/'){
            const end=src.indexOf('\n',i);
            if(first)drop.push([lineStart,end<0?n:end+1]);
            i=end<0?n:end;continue;
        }
        if(indent&&first&&i>lineStart)drop.push([lineStart,i]);
        if(c==='/'&&src[i+1]==='*'){i=block(i);continue;}
        if(c==="'"||c==='"'){i=quoted(i,c);tail='a';continue;}
        if(c==='`'){i=template(i);tail='a';continue;}
        if(c==='/'&&(tail===''||regexPrev.test(tail)||keyword.test(tail))){
            i++;let cls=false;
            while(i<n&&src[i]!=='\n'){const d=src[i];if(d==='\\'){i+=2;continue;}if(d==='[')cls=true;else if(d===']')cls=false;else if(d==='/'&&!cls)break;i++;}
            i++;while(/[a-z]/i.test(src[i]||''))i++;tail='a';continue;
        }
        tail=(tail+c).slice(-12);i++;
    }
    let kept='',last=0;
    for(const [start,end] of drop){kept+=src.slice(last,start);last=end;}
    return kept+src.slice(last);
}
const root=fileURLToPath(new URL('../',import.meta.url));
export const MOBILE_ASSETS=Object.freeze(['index.html','styles/arena-ui.css','styles/TAILWIND-LICENSE.txt',
    ...['core','render','audio','settings','balance-evidence','voice'].map(name=>`engine/arena-${name}.js`),
    'engine/arena-game.js',
    'portable/mobile.css','portable/mobile-runtime.js','portable/mobile-touch.js',
    'portable/mobile-path.js','portable/mobile-play.js','portable/mobile-comic.js','portable/mobile-net.js','portable/mobile-local.js','portable/mobile-faces.js','portable/mobile-roster.js','portable/mobile-viewer.js','portable/mobile-options.js']);
const replaceOnce=(source,from,to)=>{
    if(source.split(from).length!==2)throw Error('Mobile export marker changed: '+from.slice(0,90));
    return source.replace(from,()=>to);
};
const inline=source=>source.replace(/<\/script/gi,'<\\/script');
const omitDesktopView=(source,begin,end)=>{
    const first=source.indexOf(begin),last=source.indexOf(end,first+begin.length);
    if(first<0||last<0||source.indexOf(begin,first+begin.length)>=0||source.indexOf(end,last+end.length)>=0)
        throw Error('Desktop-only packaging boundary changed: '+begin);
    return source.slice(0,first)+source.slice(last+end.length);
};

export async function buildMobile(output) {
    const files=new Map(await Promise.all(MOBILE_ASSETS.map(async path=>[path,(await readFile(resolve(root,path),'utf8')).replace(/\r\n?/g,'\n')])));
    const {version}=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
    // Content fingerprints identify the exact input without requiring a git executable.
    const inputs=Object.fromEntries([...files].map(([path,source])=>[path,createHash('sha256').update(source).digest('hex')]));
    // Match Git blob IDs used by published offline releases. This keeps the
    // embedded asset manifest reproducible from source, with no git executable.
    const sourceBlobs=Object.fromEntries([...files].map(([path,source])=>[
        path,createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex')
    ]));
    const build={version,edition:'mobile-offline',sourceBlobs};
    // Remove only non-license comments from the original inline CSS for distribution.
    // Keep all source CSS and the generated selectors unchanged.
    let html=omitDesktopView(files.get('index.html'),'/* ARENA_DESKTOP_QUICK_CSS_BEGIN */','/* ARENA_DESKTOP_QUICK_CSS_END */')
        .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
        (_,start,css,end)=>start+css.replace(/\/\*(?!\!)[\s\S]*?\*\//g,'')+end);
    html=replaceOnce(html,'width=device-width, initial-scale=1.0','width=device-width, initial-scale=1.0, viewport-fit=cover');
    html=replaceOnce(html,/<title>[^<]+<\/title>/.exec(html)[0],`<title>Arena Live v${version} · Móvil</title>`);
    html=replaceOnce(html,'<link rel="stylesheet" href="styles/arena-ui.css?v='+version.split('.').slice(0,2).join('.')+'">',
        '<style id="arena-bundled-ui">\n/*! Tailwind CSS — MIT License\n'+files.get('styles/TAILWIND-LICENSE.txt')+'*/\n'+files.get('styles/arena-ui.css')+'\n</style>');
    html=html.replace(/^[ \t]*<link[^>]+href="(?:https:\/\/|data:)[^>]+>\s*$/gm,'');
    for(const name of ['core','render','audio','settings','balance-evidence','voice']) {
        const path=`engine/arena-${name}.js`;
        html=replaceOnce(html,`<script ${name==='voice'?'defer ':''}src="${path}?v=${version.split('.').slice(0,2).join('.')}"></script>`,
            `<script data-bundled-source="${path}">\n${inline(files.get(path))}\n</script>`);
    }
    // The faces go once, with the rest of the portable scripts.
    html=replaceOnce(html,`<script defer src="portable/mobile-faces.js?v=${version.split('.').slice(0,2).join('.')}"></script>`,'');
    // Recreate the original classic-script order inside the self-contained
    // mobile HTML. The official PC page loads this source as a separate file.
    // Content remains identical; the portable-only adaptations are below.
    html=replaceOnce(html,`<script src="engine/arena-game.js?v=${version.split('.').slice(0,2).join('.')}"></script>`,
        `<script data-bundled-source="engine/arena-game.js">\n${inline(stripLineComments(omitDesktopView(files.get('engine/arena-game.js'),'/* ARENA_DESKTOP_QUICK_BEGIN */','/* ARENA_DESKTOP_QUICK_END */')))}\n</script>`);
    // The mobile profile is packaging and rendering only; world coordinates,
    // physics, damage, class rules and commands are copied byte for byte.
    html=html.replaceAll('(max-width:767px)','(max-width:1023px)');
    html=replaceOnce(html,"if (window.matchMedia && window.matchMedia('(max-width:1023px)').matches) return '9:16';",
        "if (window.matchMedia('(orientation:portrait)').matches) return '9:16';");
    html=replaceOnce(html,"arenaRuntime=ArenaCore.normalizeRuntime({...ARENA_RUNTIME_DEFAULTS,...saved});}",
        "arenaRuntime=ArenaCore.normalizeRuntime({...ARENA_RUNTIME_DEFAULTS,...saved});arenaMobileRuntimeDefaults(saved);}");
    html=replaceOnce(html,'        function gameLoop(timestamp){',
        '        function gameLoop(timestamp){\n            if(document.hidden||arenaPortableSuspended){previousFrameTime=timestamp;simulationAccumulator=0;arenaLastRenderTime=null;requestAnimationFrame(gameLoop);return;}');
    html=replaceOnce(html,'arenaDrawWait(1000/arenaRuntime.renderFps)','arenaDrawWait(1000/(isGamePaused?5:arenaRuntime.renderFps))');
    html=replaceOnce(html,"if (isGamePaused || !autoChatEnabled || koSequenceActive || !['LOBBY', 'COMBAT', 'VICTORY'].includes(gameState)) return;",
        "if (document.hidden || arenaPortableSuspended || isGamePaused || !autoChatEnabled || koSequenceActive || !['LOBBY', 'COMBAT', 'VICTORY'].includes(gameState)) return;");
    html=replaceOnce(html,'            const orderedFighters = arenaDrawOrder;',
        '            arenaMobileSyncCaptures(draw16,draw9);\n            const orderedFighters = arenaDrawOrder;');
    html=replaceOnce(html,'arenaLastRenderTime=timestamp;\n            }\n','arenaLastRenderTime=timestamp;\n            }\n            arenaMobileWatchPace(elapsed,performance.now()-simulationStart);\n');
    // v0.93 · Consola: the wide capture follows the phone's own shape (arenaMobileView16W, 960 outside Consola).
    html=replaceOnce(html,'renderWorldToViewport(ctx16, 960, 540,','renderWorldToViewport(ctx16, arenaMobileView16W, 540,');
    html=replaceOnce(html,'{ width: 960, height: 540, camX: camera16x9.x','{ width: arenaMobileView16W, height: 540, camX: camera16x9.x');
    // Avoid allocating full HD backing stores even briefly on a low-memory phone.
    html=replaceOnce(html,'id="canvas16x9" width="1920" height="1080"','id="canvas16x9" width="1" height="1"');
    html=replaceOnce(html,'id="canvas9x16" width="1080" height="1920"','id="canvas9x16" width="1" height="1"');
    html=replaceOnce(html,"edition: 'tiktok',","edition: 'mobile-offline',");
    html=replaceOnce(html,"document.title = `Arena Live v${ARENA_RELEASE_VERSION} · TikTok`;",
        'document.title = `Arena Live v${ARENA_RELEASE_VERSION} · Móvil`;');
    html=replaceOnce(html,'id="arenaBridgeUnavailable">Para TikTok LIVE, abre la app en tu PC (npm.cmd start).',
        'id="arenaBridgeUnavailable">Archivo autónomo sin conexión a redes: los comandos y apoyos son pruebas locales.');
    html=replaceOnce(html,'</head>',`<meta name="arena-portable-version" content="${version}">\n<style id="arena-mobile-profile">\n${files.get('portable/mobile.css').replace(/\/\*[\s\S]*?\*\//g,'')}\n</style>\n</head>`);
    html=replaceOnce(html,'</body>',`<script id="arena-mobile-build">const ARENA_PORTABLE_BUILD=Object.freeze(${JSON.stringify(build)});</script>\n<script id="arena-mobile-runtime">\n${inline(stripLineComments(files.get('portable/mobile-runtime.js')))}\n</script>\n<script id="arena-mobile-touch">\n${inline(stripLineComments(files.get('portable/mobile-touch.js')))}\n</script>\n<script id="arena-mobile-net">\n${inline(stripLineComments(files.get('portable/mobile-net.js')))}\n</script>\n<script id="arena-mobile-local">\n${inline(stripLineComments(files.get('portable/mobile-local.js')))}\n</script>\n<script id="arena-mobile-path">\n${inline(stripLineComments(files.get('portable/mobile-path.js')))}\n</script>\n<script id="arena-mobile-play">\n${inline(stripLineComments(files.get('portable/mobile-play.js')))}\n</script>\n<script id="arena-mobile-comic">\n${inline(stripLineComments(files.get('portable/mobile-comic.js')))}\n</script>\n<script id="arena-mobile-roster">\n${inline(stripLineComments(files.get('portable/mobile-faces.js')))}\n${inline(stripLineComments(files.get('portable/mobile-roster.js')))}\n</script>\n<script id="arena-mobile-viewer">\n${inline(stripLineComments(files.get('portable/mobile-viewer.js')))}\n${inline(stripLineComments(files.get('portable/mobile-options.js')))}\n</script>\n</body>`);
    if(/<(?:script|link)\b[^>]+(?:src|href)\s*=/i.test(html))throw Error('Mobile export still has an external runtime asset');
    // v0.86 · Every inline script loses whole-line comments and indentation
    // only after all the exact-text adaptations above have been applied.
    html=html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/g,(_,start,code,end)=>start+compactScript(code)+end);
    const target=resolve(output||resolve(root,'dist',`Arena-Live-v${version}-movil.html`));
    // Preserve the full HTML for regression tests and debugging, but publish
    // only the small, immediately executable, self-unpacking offline file.
    const compact=wrapMobileHtml(html,version);
    if(unpackMobile(packMobile(html))!==html)throw Error('Mobile export did not round-trip without loss');
    await mkdir(dirname(target),{recursive:true});await writeFile(target,compact);
    return {path:target,version,bytes:Buffer.byteLength(compact),unpackedBytes:Buffer.byteLength(html),sha256:createHash('sha256').update(compact).digest('hex'),inputs};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
    const flag=process.argv.indexOf('--output');
    if(flag>=0&&!process.argv[flag+1])throw Error('--output needs a file path');
    console.log(JSON.stringify(await buildMobile(flag>=0?process.argv[flag+1]:undefined),null,2));
}
