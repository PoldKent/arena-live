// What the fight answers itself when no mode adds anything: the arenaLink of engine/arena-game.js, for the checks that run a piece of it.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../engine/arena-game.js',import.meta.url),'utf8'),from=source.indexOf('const arenaLink = {');
export const arenaLink=vm.runInNewContext('('+source.slice(from+'const arenaLink = '.length,source.indexOf('};',from)+1)+')');
