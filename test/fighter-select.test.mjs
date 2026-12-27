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
