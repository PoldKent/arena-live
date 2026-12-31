import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {arenaLink} from './arena-link.mjs';
const script=await readFile(new URL('../engine/arena-audio.js',import.meta.url),'utf8');
// A small fake AudioContext: it records every source so the tests can count
// voices, end sounds on demand and check that every node is disconnected.
function fixture(runtime={masterVolume:70,musicVolume:60}){
  const sources=[],nodes=[],intervals=[];
  const param=()=>({value:0,setValueAtTime(v){this.value=v;},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}});
  const node=extra=>{const n={connected:0,disconnected:0,connect(){this.connected++;},disconnect(){this.disconnected++;},...extra};nodes.push(n);return n;};
  const source=extra=>{const s=node({started:0,start(){this.started++;},stop(t){if(t===undefined)this.onended?.();},...extra});sources.push(s);return s;};
  class Audio{constructor(){this.currentTime=0;this.state='running';this.sampleRate=8000;this.destination={};}
    createGain(){return node({gain:param()});}
    createOscillator(){return source({frequency:param(),detune:param(),type:'sine'});}
    createBufferSource(){return source({buffer:null,loop:false,playbackRate:param()});}
    createBiquadFilter(){return node({frequency:param(),Q:param(),type:'lowpass'});}
    createDynamicsCompressor(){return node({threshold:param(),ratio:param()});}
    createBuffer(channels,length){const data=new Float32Array(length);return{getChannelData:()=>data};}
    resume(){this.state='running';return Promise.resolve();}}
  const e=vm.createContext({arenaLink,window:{AudioContext:Audio},document:{getElementById(){return null;}},arenaRuntime:{...runtime},arenaText:x=>x,refreshArenaOperatorToolbar(){},
    setInterval(fn){intervals.push(fn);return intervals.length;},clearInterval(id){intervals[id-1]=null;},Promise});
  vm.runInContext(script,e);
  const run=s=>vm.runInContext(s,e);
  return{e,sources,nodes,intervals,run,endAll(){for(const s of [...sources])s.onended?.();},tick(){for(const fn of intervals)fn?.();}};
}
const EVERY=['hit','crit','clash','jump','doublejump','ko','charge','laser','spiral','thunder','vine','colossus','slash','slice','whirl','powerup','start','transition','victory','gift','hype','rankup','surprise','blocked'];

test('128 simultaneous charges share one voice; unknown sounds allocate nothing',()=>{const f=fixture();f.run("for(let i=0;i<128;i++)playSound('charge');");assert.equal(f.run('arenaAudioVoices.size'),1);const before=f.sources.length;f.run("audioCtx.currentTime=5;playSound('unknown');");assert.equal(f.sources.length,before);assert.equal(f.run('arenaAudioVoices.size'),1);});
test('voice count stays at 16 under a sustained burst, big moments get priority and every node disconnects on end',()=>{const f=fixture();f.run("initAudio();for(let i=0;i<40;i++){audioCtx.currentTime=i*.04;playSound('hit');}");assert.equal(f.run('arenaAudioVoices.size'),16);f.run("audioCtx.currentTime=2;playSound('victory');");assert.equal(f.run('arenaAudioVoices.size'),16);assert.ok(f.run("[...arenaAudioVoices].some(v=>v.type==='victory')"));f.run("audioCtx.currentTime=2.1;playSound('clash');");assert.ok(!f.run("[...arenaAudioVoices].some(v=>v.type==='clash')"));f.run("audioCtx.currentTime=2.2;playSound('ko');");assert.ok(f.run("[...arenaAudioVoices].some(v=>v.type==='ko')"));f.endAll();assert.equal(f.run('arenaAudioVoices.size'),0);});
test('every sound plays, and once it ends all of its nodes are released',()=>{const f=fixture();f.run('initAudio()');const shared=f.nodes.length;EVERY.forEach((type,i)=>{f.run(`audioCtx.currentTime=${i*3};playSound('${type}')`);assert.ok(f.run(`[...arenaAudioVoices].some(v=>v.type==='${type}')`),type);f.endAll();});f.endAll();assert.equal(f.run('arenaAudioVoices.size'),0);const leaked=f.nodes.slice(shared).filter(n=>n.connected&&!n.disconnected);assert.equal(leaked.length,0);});
test('master volume and mute immediately affect existing voices and prevent allocation at zero',()=>{const f=fixture();f.run("playSound('charge');");assert.equal(f.run('arenaMasterGain.gain.value'),.7);f.run('toggleSound()');assert.equal(f.run('arenaMasterGain.gain.value'),0);f.run('toggleSound();arenaRuntime.masterVolume=35;refreshArenaAudioVolume()');assert.equal(f.run('arenaMasterGain.gain.value'),.35);const before=f.sources.length;f.run("arenaRuntime.masterVolume=0;audioCtx.currentTime=2;playSound('victory')");assert.equal(f.sources.length,before);});
test('sound stays deterministic: no Math.random anywhere in the audio engine',()=>{assert.doesNotMatch(script,/Math\.random/);});
test('music follows the game state: lobby, combat, the 1 vs 1 final, and silence on the victory screen',()=>{const f=fixture();f.run("syncArenaMusic('LOBBY','iso')");assert.equal(f.run('arenaMusic.track'),'lobby');f.run("syncArenaMusic('COMBAT','smash')");assert.equal(f.run('arenaMusic.track'),'combat');f.run("syncArenaMusic('COMBAT','1v1')");assert.equal(f.run('arenaMusic.track'),'final');f.run("syncArenaMusic('VICTORY','1v1')");assert.equal(f.run('arenaMusic.track'),null);assert.equal(f.run('arenaMusic.timer'),null);});
test('music plays on its own volume, below the effects, and stops scheduling at zero',()=>{const f=fixture();f.run("syncArenaMusic('COMBAT','iso')");assert.ok(Math.abs(f.run('arenaMusicGain.gain.value')-.84)<1e-9);const before=f.sources.length;f.tick();assert.ok(f.sources.length>before,'combat music schedules notes');assert.equal(f.run('arenaAudioVoices.size'),0,'music never takes effect voices');f.run('arenaRuntime.musicVolume=0;refreshArenaAudioVolume();audioCtx.currentTime=10');const silent=f.sources.length;f.tick();assert.equal(f.sources.length,silent);assert.equal(f.run('arenaMusicGain.gain.value'),0);});
test('the effects have their own volume: it moves the hits alone, and at zero they start nothing and leave the music alone',()=>{const f=fixture({masterVolume:70,musicVolume:60,sfxVolume:60});f.run("syncArenaMusic('COMBAT','iso')");
  const level=()=>f.run('arenaSfxLevel.gain.value'),music=f.run('arenaMusicGain.gain.value'),start=level();
  f.run('arenaRuntime.sfxVolume=30;refreshArenaAudioVolume()');assert.ok(Math.abs(level()-start/2)<1e-9);assert.equal(f.run('arenaMusicGain.gain.value'),music);assert.equal(f.run('arenaMasterGain.gain.value'),.7);
  f.run('arenaRuntime.sfxVolume=0;refreshArenaAudioVolume()');assert.equal(level(),0);const before=f.sources.length;f.run("playSound('ko')");assert.equal(f.sources.length,before);
  f.tick();assert.ok(f.sources.length>before,'the music goes on');});
test('after a hidden tab the music skips missed notes instead of playing them all at once',()=>{const f=fixture();f.run("syncArenaMusic('LOBBY','iso')");f.tick();f.run('audioCtx.currentTime=600');const steps=f.run('arenaMusic.step');f.tick();assert.ok(f.run('arenaMusic.step')-steps<=8);assert.ok(f.run('arenaMusic.next')>600);});
test('the song: C# minor, 150 BPM; a 36-bar lobby that loops back to its start and a 32-bar fight bed',()=>{const f=fixture();
  assert.equal(f.run('ARENA_SONG_BARS.length'),68);
  assert.equal(f.run("ARENA_SONG_BARS.filter(b=>b.chord==='i').length>15"),true);
  assert.deepEqual(f.run("JSON.stringify([arenaSongBar(ARENA_MUSIC_TRACKS.combat,0),arenaSongBar(ARENA_MUSIC_TRACKS.combat,32*16),arenaSongBar(ARENA_MUSIC_TRACKS.final,20*16+3),arenaSongBar(ARENA_MUSIC_TRACKS.lobby,36*16)])"),JSON.stringify([{bar:36,s:0},{bar:36,s:0},{bar:56,s:3},{bar:0,s:0}]));
  assert.equal(f.run("ARENA_SONG_BARS[36].name"),'pelea');
  // the lobby's last bar is the dominant that leads back to the first chord, and 36 bars stay under 60 s
  assert.equal(f.run("ARENA_SONG_BARS[35].chord"),'V7');assert.ok(36*16*60/150/4<=60);
  // the fight bed has no kick, snare or clap layers under the hits
  assert.equal(f.run("ARENA_SONG_BARS.slice(36).some(b=>/[dmn]/.test(b.layers))"),false);
  assert.match(script,/60\/150\/4/);
  // every bar of the whole song schedules without an error
  f.run('initAudio()');const before=f.sources.length;f.run("for(let n=0;n<68*16;n++)arenaSongStep(Math.floor(n/16),n%16,n*.1,.1,1)");assert.ok(f.sources.length-before>2000);});
test('every event picks one of the chosen chip sounds, and each one renders clean, audible and the same every time',()=>{const f=fixture();
  const ids=JSON.parse(f.run("JSON.stringify(Object.keys(ARENA_CHIP_SOUNDS))"));assert.equal(ids.length,35);
  const picks=JSON.parse(f.run("JSON.stringify([...ARENA_AUDIO_TYPES].flatMap(t=>[{},{combo:4},{heavy:true},{ultra:true},{style:'smash'},{style:'ko'},{n:1},{n:2},{n:3}].map(o=>ARENA_SOUND_PICK[t](o))))"));
  assert.deepEqual([...new Set(picks)].sort(),[...ids].sort(),'no sound is missing and none is left over');
  for(const id of ids){const r=JSON.parse(f.run(`(()=>{const d=arenaChipData('${id}');let p=0,bad=0;for(const x of d){if(!Number.isFinite(x))bad++;p=Math.max(p,Math.abs(x));}return JSON.stringify({p,bad,s:d.length/ARENA_CHIP_RATE,v:ARENA_CHIP_SOUNDS['${id}'].v});})()`));
    assert.equal(r.bad,0,id);assert.ok(r.p>.1&&r.p<=1,id+' '+r.p);assert.ok(r.s<4,id);assert.ok(r.v>0&&r.v<=4,id);}
  const g=fixture();g.run('while(!arenaChipPrepare(50));');assert.equal(g.run('arenaChipDone.size'),35);
  for(const id of ['golpe','rayo','ultrako'])assert.ok(g.run(`arenaChipDone.get('${id}')`).every((x,i)=>x===f.run(`arenaChipDone.get('${id}')`)[i]),id);});
test('a sound asked for while it is being prepared is finished at once, complete',()=>{const f=fixture();f.run('arenaChipPrepare(0);arenaChipJob={id:"golpe",work:arenaChipWrite(ARENA_CHIP_SOUNDS.golpe)};arenaChipJob.work.next();');
  f.run("playSound('hit',{})");assert.equal(f.run('arenaChipJob'),null);const whole=fixture().run("arenaChipData('golpe')");assert.ok(whole.every((x,i)=>x===f.run("arenaChipDone.get('golpe')")[i]));});
test('a combo never climbs: the streak changes sound, each hit sits lower, and the finisher has its own',()=>{const f=fixture();f.run('initAudio();');
  const play=o=>f.run(`audioCtx.currentTime+=3;arenaAudioVariationStep=6;playSound('hit',${JSON.stringify(o)});({rate:[...arenaAudioVoices].at(-1).sources[0].playbackRate.value,buffer:[...arenaAudioVoices].at(-1).sources[0].buffer})`);
  const [light,third,later,ender]=[{combo:1},{combo:3},{combo:6},{combo:7,heavy:true}].map(play);
  assert.ok(later.rate<third.rate);assert.equal(third.buffer,later.buffer);assert.equal(new Set([light.buffer,third.buffer,ender.buffer]).size,3);});
test('impacts dip the music and a crowd of hits gets quieter; the streamer keeps the weight',()=>{const f=fixture();f.run("syncArenaMusic('COMBAT','iso')");
  assert.ok(f.run('!!arenaMusicDuck'));f.run('audioCtx.currentTime=1;arenaImpacts=[];');
  const gains=[];for(let i=0;i<8;i++)gains.push(f.run(`audioCtx.currentTime=1+${i}*.03;playSound('hit',{combo:0});[...arenaAudioVoices].at(-1).dest.gain.value`));
  assert.equal(gains[0],f.run('arenaSfxGain.gain.value'));assert.ok(gains[7]<gains[3]);
  f.run('arenaImpacts=[];for(let i=0;i<8;i++){audioCtx.currentTime=5+i*.03;playSound(\'hit\',{});}');
  assert.ok(f.run("audioCtx.currentTime=5.3;playSound('hit',{focus:true});[...arenaAudioVoices].at(-1).dest.gain.value")>=.85);});
test('the narrator goes through the megaphone and the echo, each with its switch, and plays plainly where they cannot be built',async()=>{const f=fixture();Object.assign(f.e,{setTimeout:()=>1,clearTimeout(){}});f.run('initAudio()');
  // Without a convolver the phrase goes straight to the game's volume.
  f.run("arenaPlaySpeech({duration:1},.5)");assert.equal(f.run('arenaSpeechFx'),null);assert.ok(Math.abs(f.nodes.at(-1).gain.value-.7)<1e-9);f.run('arenaSpeechStop()');
  const param=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(v){this.value=v;}}),made=[];
  const node=extra=>{const n={to:[],connect(b){this.to.push(b);},disconnect(){this.to=[];},...extra};made.push(n);return n;};
  Object.assign(f.run('audioCtx'),{createGain:()=>node({gain:param()}),createConvolver:()=>node({hall:true}),createWaveShaper:()=>node({horn:true}),createDelay:()=>node({far:true,delayTime:param()}),
    createBiquadFilter:()=>node({frequency:param(),Q:param(),gain:param()}),createBuffer:(c,length)=>{const d=[new Float32Array(length),new Float32Array(length)];return{d,getChannelData:i=>d[i]};}});
  // What a phrase meets on its way out, following only the paths that are open.
  const heard=()=>{const seen=new Set(),walk=n=>{if(!n||seen.has(n)||n.gain&&!n.frequency&&n.gain.value===0)return;seen.add(n);for(const b of n.to||[])walk(b);};walk(f.run('arenaSpeechFx').input);return [...seen].reduce((o,n)=>({horn:o.horn||!!n.horn,hall:o.hall||!!n.hall,out:o.out||n===f.run('arenaMasterGain')}),{horn:false,hall:false,out:false});};
  const line=f.run("arenaPlaySpeech({duration:1},.5)");assert.ok(Math.abs(f.run('arenaSpeechFx.level.value')-.7)<1e-9);assert.deepEqual(heard(),{horn:true,hall:true,out:true});
  for(const [echo,mega] of [[false,true],[true,false],[false,false],[true,true]]){f.run(`setArenaSpeechFx(${echo},${mega})`);assert.deepEqual(heard(),{horn:mega,hall:echo,out:true});}
  // One rack for every phrase, and the end of a phrase leaves it connected so the echo rings out.
  const racks=made.filter(n=>n.hall).length;f.endAll();assert.equal(await line,true);assert.deepEqual(heard(),{horn:true,hall:true,out:true});f.run("arenaPlaySpeech({duration:1})");assert.equal(made.filter(n=>n.hall).length,racks);f.run('arenaSpeechStop()');});
test('hits carry no tinny highs: hit, clash, crit and block keep most of their energy under 2.4 kHz',()=>{const f=fixture();
  for(const id of ['golpe','racha','fuerte','critico','choque','bloqueo']){const d=f.run(`arenaChipData('${id}')`),c=1-Math.exp(-2*Math.PI*2400/44100);let l=0,low=0,all=0;for(const x of d){l+=c*(x-l);low+=l*l;all+=x*x;}assert.ok(low/all>.5,id+' '+(low/all).toFixed(2));}});
