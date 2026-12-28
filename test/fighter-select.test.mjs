// v1.65 · Portraits of the fighter select screen: they belong to the cast as it is now and there is one for every outfit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readCast} from '../tools/build-faces.mjs';
const faces=new Function((await readFile(new URL('../portable/mobile-faces.js',import.meta.url),'utf8'))+'\nreturn ARENA_FACES;')(),cast=await readCast();
test('the portraits belong to the current fighters and outfits',()=>{
    assert.equal(faces.cast,cast.hash,'Fighters, outfits or colours changed: see tools/faces/LEEME.md');
    assert.deepEqual(faces.classes,cast.classes);assert.equal(cast.list.length,140);
});
test('the sheet is a lossless image with one square for each of them',()=>{
    const webp=Buffer.from(faces.src.split(',')[1],'base64');assert.equal(webp.toString('latin1',8,16),'WEBPVP8L');
    const bits=webp.readUInt32LE(21);assert.deepEqual([(bits&0x3fff)+1,(bits>>>14&0x3fff)+1],[faces.cols*faces.size,Math.ceil(cast.list.length/faces.cols)*faces.size]);
});
test('the menu shows every body at one zoom, and the largest of the cast fits in it',async()=>{
    await import('../engine/arena-render.js');const R=globalThis.ArenaRender,W=R.PIXEL_FIGHTER.width,most={w:0,h:0};
    for(const kind of faces.classes)for(let skin=0;skin<4;skin++)for(let look=0;look<5;look++){
        const px=R.buildPixelFighter(kind,'idle',0,1,false,skin,look);let x0=W,x1=0,y0=1e3,y1=0;
        for(let i=3;i<px.length;i+=4)if(px[i]){const p=i>>2,x=p%W,y=p/W|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
        most.w=Math.max(most.w,x1-x0+1);most.h=Math.max(most.h,y1-y0+1);
    }
    const [,w,h]=/ARENA_ROSTER_BODY=Object\.freeze\(\{w:(\d+),h:(\d+)\}\)/.exec(await readFile(new URL('../portable/mobile-roster.js',import.meta.url),'utf8'));
    assert.deepEqual({w:+w-2,h:+h-2},most); // every drawing keeps an empty pixel around it
});
