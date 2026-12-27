// Puts the 140 portraits of the fighter select screen (28 fighters × 5 outfits) inside the game: portable/mobile-faces.js.
// `npm run build:faces -- sheet.webp` takes the sheet that tools/faces/ paints: 20×7 portraits of 80 px, by class, fighter and outfit.
// test/fighter-select.test.mjs says when CHARS, LOOKS or MAT of engine/arena-render.js changed after the portraits were painted.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=new URL('../',import.meta.url),SIZE=80,COLS=20,LOOKS_EACH=5;
export async function readCast(){
    const source=(await readFile(new URL('engine/arena-render.js',root),'utf8')).replace(/\r\n?/g,'\n');
    const block=name=>{const from=source.indexOf('const '+name+'={'),to=source.indexOf('};',from);if(from<0||to<0)throw Error('Missing '+name);return source.slice(from,to+2);};
    const text=['MAT','CHARS','LOOKS'].map(block).join('\n'),{MAT,CHARS,LOOKS}=new Function(text+'\nreturn {MAT,CHARS,LOOKS};')();
    // Same order as the sheet: class, fighter, outfit.
    const list=Object.values(CHARS).flat().flatMap(c=>Array.from({length:LOOKS_EACH},(_,look)=>({id:c.id,look,c:{...c,...(look?LOOKS[c.id][look-1]:{})}})));
    return {MAT,list,classes:Object.keys(CHARS),hash:createHash('sha1').update(text).digest('hex').slice(0,12)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
    if(process.argv[2]==='--cast'){const {list,MAT}=await readCast();process.stdout.write(JSON.stringify({list,MAT}));}
    else{
        const image=await readFile(process.argv[2]),{classes,hash}=await readCast();
        if(image.toString('latin1',0,4)!=='RIFF'||image.toString('latin1',8,12)!=='WEBP')throw Error('The sheet must be a lossless WebP');
        await writeFile(new URL('portable/mobile-faces.js',root),`// Portraits of the fighter select screen, put here by tools/build-faces.mjs. Do not edit by hand.\nconst ARENA_FACES=Object.freeze({size:${SIZE},cols:${COLS},classes:${JSON.stringify(classes)},cast:'${hash}',src:'data:image/webp;base64,${image.toString('base64')}'});\n`);
        console.log(`${Math.round(image.length/1024)} KB → ${fileURLToPath(new URL('portable/mobile-faces.js',root))}`);
    }
}
