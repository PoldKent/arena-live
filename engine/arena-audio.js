// v0.88 · Music that leaves room for the hits. The lobby plays a 60-second loop of the song whose
// last bar leads back to its first; fights play a calm bed with no drums under the hits (pad, bass
// pulse, piano and hats), and every impact dips it for a moment. With many fighters the hits get
// quieter and simpler; in the 1 vs 1 they come in three weights (light, medium, heavy).
// v0.84 · Warmer sound and a new song. Effects lose the tinny highs (no
// bell partials, no 4-5 kHz clicks, a darker room) and hit with body; combos
// climb the C# minor scale of the music. The music is one original song in
// C# minor at 150 BPM, 117 bars, voiced like a 32-bit console: piano, choir,
// flute, bass, synth lead, marching stomps, claps and drums, all generated here.
// v0.56 · Arena sound, bigger: a small hall reverb, a deep thump under every
// hit, combos that climb in pitch, a crowd roar on KO and a riser before GO.
// v0.55 · Arena sound: original effects and background music, all synthesized
// here with Web Audio. No samples, no audio files and no borrowed melodies, so
// a LIVE has nothing a platform could mute for copyright. Public names kept:
// playSound(), toggleSound(), initAudio(), refreshArenaAudioVolume().
        let soundEnabled = true;
        let audioCtx = null, arenaMasterGain=null, arenaSfxGain=null, arenaMusicGain=null, arenaNoiseBuffer=null, arenaMusicDuck=null, arenaVoiceDuck=null, arenaVerbSend=null, arenaMusicVerbSend=null, arenaWaves={};
        const arenaAudioVoices=new Set(),arenaAudioLast=new Map();
        // Old event names stay valid; each maps to one recipe below.
        const ARENA_AUDIO_TYPES=new Set(['combo','hit','crit','clash','jump','doublejump','ko','charge','laser','spiral','thunder','vine','colossus','slash','slice','whirl','powerup','start','transition','victory','gift','hype','rankup','surprise','blocked','count']);
        // Busy sounds are spaced out so 128 fighters never turn into noise.
        const ARENA_AUDIO_SPACING={jump:.09,doublejump:.09,hit:.03,clash:.06,slice:.07};
        // Fixed pitch variation (no random calls): repeats never sound robotic and
        // the simulation's own random stream is never touched.
        const ARENA_AUDIO_VARIATION=[1,.96,1.05,.98,1.03,.94,1.06];
        let arenaAudioVariationStep=0;
        const ARENA_MUSIC_LEVEL=.35;
        const arenaMidi=m=>440*2**((m-69)/12);
        function arenaAudioVary(){arenaAudioVariationStep=(arenaAudioVariationStep+1)%ARENA_AUDIO_VARIATION.length;return ARENA_AUDIO_VARIATION[arenaAudioVariationStep];}
        function arenaMusicVolume(){return Number.isFinite(Number(arenaRuntime.musicVolume))?Number(arenaRuntime.musicVolume):60;}
        function refreshArenaAudioVolume(){
            if(arenaMasterGain)arenaMasterGain.gain.setValueAtTime(soundEnabled?arenaRuntime.masterVolume/100:0,audioCtx.currentTime);
            if(arenaMusicGain){arenaMusicGain.gain.cancelScheduledValues?.(audioCtx.currentTime);arenaMusicGain.gain.setValueAtTime(ARENA_MUSIC_LEVEL*arenaMusicVolume()/100,audioCtx.currentTime);}
        }

        function initAudio() {
            if (!audioCtx) {
                const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                if (AudioContextClass) {
                    audioCtx = new AudioContextClass();
                    let out=audioCtx.destination;
                    // A gentle limiter keeps stacked hits from clipping on stream.
                    if(audioCtx.createDynamicsCompressor){const limiter=audioCtx.createDynamicsCompressor();limiter.threshold.value=-14;limiter.ratio.value=4;limiter.connect(out);out=limiter;}
                    arenaMasterGain=audioCtx.createGain();arenaMasterGain.connect(out);
                    // Effects pass a soft 7 kHz roll-off so no hit rings like tin on phone speakers.
                    arenaSfxGain=audioCtx.createGain();let sfxOut=arenaMasterGain;
                    if(audioCtx.createBiquadFilter){const warm=audioCtx.createBiquadFilter();warm.type='lowpass';warm.frequency.value=7000;warm.Q.value=.5;warm.connect(arenaMasterGain);sfxOut=warm;}
                    arenaSfxGain.connect(sfxOut);
                    arenaMusicGain=audioCtx.createGain();arenaMusicDuck=audioCtx.createGain();arenaVoiceDuck=audioCtx.createGain();arenaMusicGain.connect(arenaMusicDuck);arenaMusicDuck.connect(arenaVoiceDuck);arenaVoiceDuck.connect(arenaMasterGain);
                    arenaWaves=arenaMakeWaves();
                    // A darker generated hall (smoothed noise, no recordings): effects get a little, music a bit more.
                    if(audioCtx.createConvolver&&audioCtx.createBuffer){try{const len=Math.floor(audioCtx.sampleRate*1.3),ir=audioCtx.createBuffer(2,len,audioCtx.sampleRate);
                        for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);let seed=777+ch*31,lp=0;for(let i=0;i<len;i++){seed=(seed*1103515245+12345)&2147483647;lp+=((seed/1073741823-1)-lp)*.22;d[i]=lp*2.6*Math.pow(1-i/len,2.8);}}
                        const conv=audioCtx.createConvolver();conv.buffer=ir;conv.connect(arenaMasterGain);
                        arenaVerbSend=audioCtx.createGain();arenaVerbSend.gain.value=.12;arenaSfxGain.connect(arenaVerbSend);arenaVerbSend.connect(conv);
                        arenaMusicVerbSend=audioCtx.createGain();arenaMusicVerbSend.gain.value=.2;arenaMusicGain.connect(arenaMusicVerbSend);arenaMusicVerbSend.connect(conv);}catch(e){arenaVerbSend=arenaMusicVerbSend=null;}}
                    refreshArenaAudioVolume();
                }
            }
            if (audioCtx && audioCtx.state === 'suspended') {
                Promise.resolve(audioCtx.resume()).catch(()=>{});
            }
        }
        // Instrument tones built once from harmonics: a 32-bit console style piano, choir and flute.
        function arenaWave(imag){return audioCtx.createPeriodicWave(new Float32Array(imag.length),new Float32Array(imag));}
        function arenaMakeWaves(){if(!audioCtx.createPeriodicWave)return{};try{return{piano:arenaWave([0,1,.6,.32,.24,.12,.1,.05,.04,.02,.02]),choir:arenaWave([0,1,.9,.75,.6,.42,.25,.14,.09,.05,.03,.02]),flute:arenaWave([0,1,.18,.06,.03])};}catch(e){return{};}}
        function arenaPan(voice,node,pan,extra){if(pan&&audioCtx.createStereoPanner){const p=audioCtx.createStereoPanner();p.pan.value=pan;node.connect(p);p.connect(voice.dest);extra.push(p);}else node.connect(voice.dest);}
        function arenaNoise(){
            if(arenaNoiseBuffer||!audioCtx.createBuffer)return arenaNoiseBuffer;
            const length=Math.floor(audioCtx.sampleRate*2),buffer=audioCtx.createBuffer(1,length,audioCtx.sampleRate),data=buffer.getChannelData(0);
            let seed=12345;for(let i=0;i<length;i++){seed=(seed*1103515245+12345)&2147483647;data[i]=seed/1073741823-1;}
            return arenaNoiseBuffer=buffer;
        }

        // A voice is one sound: its sources stop by themselves and the voice
        // disconnects every node once the last source has ended.
        function createArenaVoice(type,dest){
            const voice={type,sources:[],nodes:[],pending:0,dest,music:false,done:false,
                stop(){for(const s of voice.sources){try{s.stop();}catch(e){}}voice.cleanup();},
                cleanup(){if(voice.done)return;voice.done=true;for(const n of voice.nodes){try{n.disconnect();}catch(e){}}arenaAudioVoices.delete(voice);}};
            return voice;
        }
        function arenaTrack(voice,source,...nodes){
            voice.sources.push(source);voice.nodes.push(source,...nodes);voice.pending++;
            source.onended=()=>{voice.pending--;if(voice.pending<=0)voice.cleanup();};
        }
        function arenaEnvelope(gain,t,attack,peak,decay){gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(peak,t+attack);gain.gain.exponentialRampToValueAtTime(.0001,t+attack+decay);}
        function arenaTone(voice,{type='sine',f,f1,t,dur,peak,a=.005,detune=0,filt,pan=0}){
            const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
            if(typeof type==='string')osc.type=type;else if(type&&osc.setPeriodicWave)osc.setPeriodicWave(type);else osc.type='triangle';osc.frequency.setValueAtTime(f,t);if(f1)osc.frequency.exponentialRampToValueAtTime(f1,t+a+dur);
            if(osc.detune)osc.detune.value=detune;
            let head=osc;const extra=[gain];
            if(filt&&audioCtx.createBiquadFilter){const lp=audioCtx.createBiquadFilter();lp.frequency.setValueAtTime(filt[0],t);if(filt[1])lp.frequency.exponentialRampToValueAtTime(filt[1],t+a+dur);osc.connect(lp);head=lp;extra.push(lp);}
            head.connect(gain);arenaPan(voice,gain,pan,extra);arenaEnvelope(gain,t,a,peak,dur);
            osc.start(t);osc.stop(t+a+dur+.05);arenaTrack(voice,osc,...extra);return osc;
        }
        function arenaHiss(voice,{t,dur,peak,type='lowpass',f,f1,q=1,a=.003,pan=0}){
            const buffer=arenaNoise();if(!buffer||!audioCtx.createBufferSource||!audioCtx.createBiquadFilter)return null;
            const src=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),gain=audioCtx.createGain();
            src.buffer=buffer;src.loop=true;filter.type=type;filter.Q.value=q;filter.frequency.setValueAtTime(f,t);if(f1)filter.frequency.exponentialRampToValueAtTime(f1,t+a+dur);
            src.connect(filter);filter.connect(gain);const extra=[filter,gain];arenaPan(voice,gain,pan,extra);arenaEnvelope(gain,t,a,peak,dur);
            src.start(t,(arenaAudioVariationStep*.21)%1.5);src.stop(t+a+dur+.05);arenaTrack(voice,src,...extra);return filter;
        }
        function arenaWobble(voice,param,rate,depth,t,dur){
            if(!param)return;const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
            osc.frequency.value=rate;gain.gain.value=depth;osc.connect(gain);gain.connect(param);osc.start(t);osc.stop(t+dur);arenaTrack(voice,osc,gain);
        }
        function arenaBell(voice,f,t,peak=.07){
            const carrier=audioCtx.createOscillator(),mod=audioCtx.createOscillator(),modGain=audioCtx.createGain(),gain=audioCtx.createGain();
            carrier.frequency.value=f;mod.frequency.value=f*3.5;modGain.gain.setValueAtTime(f*2,t);modGain.gain.exponentialRampToValueAtTime(1,t+.5);
            mod.connect(modGain);modGain.connect(carrier.frequency);carrier.connect(gain);gain.connect(voice.dest);arenaEnvelope(gain,t,.003,peak,.7);
            carrier.start(t);mod.start(t);carrier.stop(t+.8);mod.stop(t+.8);arenaTrack(voice,carrier,gain);arenaTrack(voice,mod,modGain);
        }
        function arenaBrass(voice,f,t,dur,peak=.07){
            arenaTone(voice,{type:'sawtooth',f,t,dur,peak,a:.02,filt:[2200,900]});
            arenaTone(voice,{type:'sawtooth',f,detune:9,t,dur,peak:peak*.8,a:.02,filt:[2200,900]});
        }
        // A sung or whispered syllable: a buzz (or breath) through two vowel formants.
        const ARENA_VOWELS=[[750,1200],[500,1750],[450,850],[330,2200]];
        function arenaVocal(voice,{f,t,dur,peak,vowel=0,a=.006,breath=false,pan=0}){
            if(!audioCtx.createBiquadFilter)return;
            let src;if(breath){const buffer=arenaNoise();if(!buffer||!audioCtx.createBufferSource)return;src=audioCtx.createBufferSource();src.buffer=buffer;src.loop=true;}
            else{src=audioCtx.createOscillator();src.type='sawtooth';src.frequency.setValueAtTime(f,t);src.frequency.exponentialRampToValueAtTime(f*.97,t+a+dur);}
            const gain=audioCtx.createGain(),extra=[gain];
            ARENA_VOWELS[vowel%4].forEach((fr,i)=>{const bp=audioCtx.createBiquadFilter(),bg=audioCtx.createGain();bp.type='bandpass';bp.frequency.value=fr;bp.Q.value=i?7:5;bg.gain.value=i?.6:1;src.connect(bp);bp.connect(bg);bg.connect(gain);extra.push(bp,bg);});
            arenaPan(voice,gain,pan,extra);arenaEnvelope(gain,t,a,peak,dur);
            if(breath)src.start(t,(vowel*.37)%1.5);else src.start(t);src.stop(t+a+dur+.05);arenaTrack(voice,src,...extra);
        }
        // A deep body thump: what makes a hit feel heavy on phone speakers too.
        function arenaThump(voice,t,f=95,peak=.7,dur=.16){arenaTone(voice,{f,f1:f*.36,t,dur,peak});arenaTone(voice,{type:'triangle',f:f*2,f1:f*.7,t,dur:dur*.5,peak:peak*.35});}
        // An original crowd roar built from filtered noise; it swells and fades.
        function arenaCrowd(voice,t,dur=1.6,peak=.16){[650,1150,2300].forEach((f,i)=>{const band=arenaHiss(voice,{t,dur,peak:peak*(1-i*.25),a:.18,type:'bandpass',f,q:1.4});arenaWobble(voice,band?.frequency,3.1+i*1.7,f*.12,t,dur+.2);});}
        function arenaRiser(voice,t,dur,peak=.16){arenaHiss(voice,{t,dur:.08,peak,a:dur,type:'bandpass',f:250,f1:6000,q:2.5});arenaTone(voice,{type:'sawtooth',f:90,f1:520,t,dur:.08,peak:peak*.35,a:dur,filt:[600,4000]});}
        // Big moments dip the music for a breath so the hit reads clearly.
        // v0.74: frequent hits (critical hits come about 19 times a minute) dip it at most once every
        // 1.5 s, so the music no longer pumps up and down; big moments always dip it.
        let arenaLastFrequentDuck=-Infinity;
        function arenaDuckMusic(t,frequent=false){
            if(!arenaMusicGain||!arenaMusic.track)return;
            if(frequent){if(t-arenaLastFrequentDuck<1.5)return;arenaLastFrequentDuck=t;}
            const level=ARENA_MUSIC_LEVEL*arenaMusicVolume()/100,g=arenaMusicGain.gain;
            g.cancelScheduledValues?.(t);g.setValueAtTime(level,t);g.linearRampToValueAtTime(level*.45,t+.04);g.linearRampToValueAtTime(level,t+.7);
        }

        // Every impact dips the music a little and lets it back within a quarter second (a sidechain),
        // so a punch never fights the song. Crowded fights dip less.
        function arenaDuckHit(t,depth,hold=.08){const g=arenaMusicDuck?.gain;if(!g||!arenaMusic.track)return;
            if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);else g.cancelScheduledValues?.(t);g.setTargetAtTime?.(depth,t,.01);g.setTargetAtTime?.(1,t+hold,.12);}
        // Impacts in the last half second: past three, each new one is quieter, and past four the
        // extra layers drop. Hits that involve the player keep most of their weight.
        const ARENA_IMPACT_DUCK={hit:.78,crit:.55,slice:.4,clash:.65,blocked:.82};let arenaImpacts=[];
                const ARENA_SOUND_RECIPES={
            // A punch in three weights (light, medium from the 4th hit of a streak, heavy for a finisher or a
            // charged blow). No notes climb: each hit of a streak sits a little lower, and the finisher lands
            // low, like the big ender of a fighting game: a deep boom with a sub drop, a dull rumble and a low
            // C# power chord, while the music holds back for a moment. In a crowd (lite) only the body and the
            // smack play. pan follows the target.
            hit(v,t,o){const c=Math.max(0,Math.floor(Number(o?.combo)||0)),k=arenaAudioVary(),w=o?.heavy?2:c>=3?1:0,p=Math.max(-1,Math.min(1,Number(o?.pan)||0));
                arenaTone(v,{f:(w>1?120:170-Math.min(c,7)*6)*k,f1:w>1?32:52,t,dur:[.09,.13,.3][w],peak:[.8,.9,1][w],pan:p*.4});arenaHiss(v,{t,dur:[.035,.05,.06][w],peak:[.38,.45,.5][w],f:[2600,2200,1100][w],f1:400,pan:p*.7});
                if(o?.lite)return;arenaTone(v,{type:'triangle',f:(240-Math.min(c,7)*8)*k,f1:110,t,dur:.04,peak:.2,pan:p*.7});
                if(w)arenaHiss(v,{t,dur:.09,peak:.2*w,type:'bandpass',f:480,f1:260,q:1.2,pan:p*.5});
                if(w>1)ARENA_SOUND_RECIPES.combo(v,t,p);},
            // The ender: boom, sub drop, rumble tail and a low C# power chord (C#2, G#2, C#3), all under 700 Hz.
            combo(v,t,p){p=typeof p==='number'?p:0;arenaThump(v,t,52,.7,.4);arenaTone(v,{f:95,f1:28,t:t+.01,dur:.7,peak:.5});arenaHiss(v,{t:t+.015,dur:.7,peak:.16,f:420,f1:60,pan:p*.4});
                [37,44,49].forEach(m=>arenaTone(v,{type:(arenaWaves.choir||'sawtooth'),f:arenaMidi(m),t:t+.02,dur:.55,peak:.045,a:.01,filt:[700,220]}));},
            crit(v,t){arenaTone(v,{f:150,f1:38,t,dur:.32,peak:.95});arenaTone(v,{type:'triangle',f:300,f1:90,t,dur:.08,peak:.35});arenaHiss(v,{t,dur:.12,peak:.6,f:3200,f1:350});arenaHiss(v,{t:t+.02,dur:.35,peak:.18,type:'bandpass',f:900,f1:250,q:1.2});[49,56,61].forEach(m=>arenaTone(v,{type:(arenaWaves.choir||'triangle'),f:arenaMidi(m),t:t+.03,dur:.35,peak:.035,a:.01}));},
            clash(v,t){const k=arenaAudioVary();arenaTone(v,{f:120,f1:70,t,dur:.15,peak:.6});arenaHiss(v,{t,dur:.08,peak:.4,f:3500,f1:600});[73,80].forEach(m=>arenaTone(v,{type:(arenaWaves.piano||'triangle'),f:arenaMidi(m)*k,t,dur:.4,peak:.07}));arenaHiss(v,{t:t+.02,dur:.22,peak:.15,type:'bandpass',f:1200,f1:400,q:1.4});},
            jump(v,t){arenaTone(v,{f:110,f1:70,t,dur:.05,peak:.18});arenaHiss(v,{t,dur:.12,peak:.14,type:'bandpass',f:400,f1:1600,q:1.5});},
            doublejump(v,t){arenaHiss(v,{t,dur:.14,peak:.13,type:'bandpass',f:700,f1:2400,q:1.5});arenaTone(v,{f:520,f1:780,t,dur:.07,peak:.04});},
            ko(v,t,o={}){ARENA_SOUND_RECIPES.crit(v,t);
                // v1.25 · ULTRA K.O.: the picture shatters, ULTRA lands and K.O. falls with all the weight.
                if(o.ultra){const s=t+.6;for(let i=0;i<7;i++)arenaTone(v,{type:'triangle',f:1500+(i*677%1900),t:s+i*.028,dur:.16,peak:.05});arenaHiss(v,{t:s,dur:.5,peak:.3,f:7000,f1:900});arenaThump(v,s+.13,90,.7,.2);
                    ARENA_SOUND_RECIPES.combo(v,s+.37,0);arenaThump(v,s+.37,42,1,1.1);[37,49,56,61,68].forEach(m=>arenaTone(v,{type:(arenaWaves.choir||'sawtooth'),f:arenaMidi(m),t:s+.38,dur:1.5,peak:.05,a:.01,filt:[1800,300]}));arenaCrowd(v,s+.5,2.2,.2);}
                // v1.04 · Volando: a rising rush of air and a low boom where the body leaves. Noqueado: the body thuds on the floor and bounces once.
                if(o.style==='smash'){arenaHiss(v,{t:t+.08,dur:.45,peak:.2,type:'bandpass',f:500,f1:2600,q:1.6});arenaThump(v,t+.5,48,.8,.35);arenaHiss(v,{t:t+.5,dur:.4,peak:.16,f:900,f1:120});}
                else if(o.style==='ko'){arenaHiss(v,{t:t+.06,dur:.3,peak:.1,type:'bandpass',f:1400,f1:400,q:1.4});arenaThump(v,t+.5,70,.75,.18);arenaThump(v,t+.68,85,.35,.12);}
                arenaThump(v,t+.02,55,1,.9);arenaCrowd(v,t+.25,1.7,.15);arenaHiss(v,{t:t+.05,dur:.6,peak:.2,f:1800,f1:150});[61,64,68,73].forEach((m,i)=>arenaTone(v,{type:(arenaWaves.choir||'triangle'),f:arenaMidi(m+12),t:t+.3+i*.02,dur:1.1,peak:.035,a:.15}));},
            charge(v,t){const o=arenaTone(v,{type:'sawtooth',f:110,f1:440,t,dur:.7,peak:.12,a:.05,filt:[400,3200]});arenaTone(v,{type:'sawtooth',f:111,f1:443,t,dur:.7,peak:.1,a:.05,filt:[400,3200]});arenaWobble(v,o.frequency,14,8,t,.8);arenaHiss(v,{t,dur:.5,peak:.1,a:.3,type:'bandpass',f:1500,f1:4000,q:4});},
            // Guerrero: a wide energy beam.
            laser(v,t){arenaDuckMusic(t);arenaThump(v,t,58,.7,.5);arenaHiss(v,{t,dur:.06,peak:.5,type:'highpass',f:2500});[82,82.6,164.5].forEach(f=>arenaTone(v,{type:'sawtooth',f,t,dur:1.1,peak:.16,a:.04,filt:[2600,500]}));arenaHiss(v,{t,dur:1.1,peak:.35,a:.04,f:3200,f1:700});arenaTone(v,{f:60,f1:40,t,dur:.6,peak:.5});},
            // Shinobi: a spinning sphere that whirrs, then pops.
            spiral(v,t){arenaDuckMusic(t+.6);const o=arenaTone(v,{f:420,t,dur:.6,peak:.14,a:.08});arenaWobble(v,o.frequency,30,140,t,.7);const band=arenaHiss(v,{t,dur:.6,peak:.25,a:.08,type:'bandpass',f:1600,q:5});arenaWobble(v,band?.frequency,18,900,t,.7);arenaTone(v,{f:900,f1:180,t:t+.6,dur:.1,peak:.35});arenaHiss(v,{t:t+.6,dur:.15,peak:.3,f:2500,f1:300});},
            thunder(v,t){arenaDuckMusic(t);arenaThump(v,t,60,.8,.7);arenaHiss(v,{t,dur:.08,peak:.7,type:'highpass',f:2000});arenaHiss(v,{t:t+.06,dur:.05,peak:.5,type:'highpass',f:3500});arenaHiss(v,{t:t+.02,dur:1.5,peak:.5,a:.05,f:400,f1:60});arenaTone(v,{type:'square',f:880,f1:110,t,dur:.12,peak:.06});arenaTone(v,{f:55,f1:35,t:t+.03,dur:.9,peak:.4});},
            // Espíritu: a vine whip with a wooden creak and leaves.
            vine(v,t){arenaHiss(v,{t,dur:.12,peak:.4,type:'bandpass',f:900,f1:7000,q:2});arenaHiss(v,{t:t+.11,dur:.03,peak:.6,type:'highpass',f:4000});const o=arenaTone(v,{type:'sawtooth',f:95,t:t+.05,dur:.28,peak:.07,filt:[700]});arenaWobble(v,o.frequency,28,12,t,.45);arenaHiss(v,{t:t+.1,dur:.35,peak:.06,type:'bandpass',f:4200,q:1.5});},
            // Bushido: the katana leaves its sheath, cuts the air and rings.
            slash(v,t){arenaDuckMusic(t);arenaHiss(v,{t,dur:.05,peak:.35,type:'highpass',f:5000});arenaHiss(v,{t:t+.04,dur:.28,peak:.5,type:'bandpass',f:6500,f1:700,q:1.6});arenaTone(v,{type:'triangle',f:2350,f1:2280,t:t+.04,dur:.7,peak:.09});arenaTone(v,{f:3520,t:t+.04,dur:.45,peak:.04});arenaThump(v,t+.06,80,.55,.22);},
            // The cut lands: a crack, steel biting, and right behind it a deep blow whose floor keeps shaking.
            // A super (heavy) adds a second, lower blow. In a crowd (lite) only the crack and the blow play.
            slice(v,t,o){const p=Math.max(-1,Math.min(1,Number(o?.pan)||0)),b=t+.025;
                arenaHiss(v,{t,dur:.07,peak:.85,type:'bandpass',f:3200,f1:900,q:.8,pan:p*.5});arenaTone(v,{type:'square',f:420,f1:70,t,dur:.09,peak:.3,filt:[2400,300],pan:p*.4});
                arenaThump(v,b,115,1,.34);arenaTone(v,{type:'triangle',f:210,f1:55,t:b,dur:.22,peak:.6});arenaTone(v,{f:62,f1:30,t:b,dur:.75,peak:.85});
                if(o?.lite)return;arenaHiss(v,{t:b,dur:.3,peak:.6,f:1500,f1:160,pan:p*.3});arenaHiss(v,{t:b+.05,dur:.9,peak:.32,f:420,f1:60});
                [640,985,1530].forEach((f,i)=>arenaTone(v,{type:'triangle',f,f1:f*.94,t:t+.01,dur:.5-i*.1,peak:.1-i*.025,pan:p*.6}));
                if(o?.heavy){arenaThump(v,b+.13,70,1,.6);arenaHiss(v,{t:b+.13,dur:.5,peak:.5,f:900,f1:90});[25,32,37].forEach(m=>arenaTone(v,{type:'sawtooth',f:arenaMidi(m),t:b+.13,dur:.8,peak:.09,a:.01,filt:[600,160]}));}},
            // Guardián: two laps of the sword around the body, each one a rising and falling gust.
            whirl(v,t){arenaDuckMusic(t);[0,.2,.38].forEach((d,i)=>{arenaHiss(v,{t:t+d,dur:.17,peak:.4-i*.06,a:.05,type:'bandpass',f:700+i*200,f1:3600,q:1.8,pan:i%2?.5:-.5});arenaTone(v,{type:'triangle',f:1500-i*120,t:t+d+.05,dur:.2,peak:.05});});arenaThump(v,t,70,.6,.25);arenaHiss(v,{t:t+.5,dur:.25,peak:.18,f:2500,f1:300});},
            colossus(v,t){arenaDuckMusic(t);arenaThump(v,t,48,1,.9);arenaTone(v,{f:72,f1:30,t,dur:.7,peak:.95});arenaHiss(v,{t,dur:1,peak:.55,f:600,f1:60});arenaHiss(v,{t,dur:.05,peak:.4,type:'highpass',f:1800});[.08,.17,.25,.36].forEach((d,i)=>arenaHiss(v,{t:t+d,dur:.05,peak:.12-i*.02,type:'bandpass',f:2400+i*700,q:3}));},
            powerup(v,t){[880,1175,1568].forEach((f,i)=>arenaTone(v,{type:'triangle',f,t:t+i*.06,dur:.18,peak:.1}));arenaHiss(v,{t,dur:.25,peak:.03,type:'highpass',f:6500});},
            start(v,t){[0,.45,.9].forEach((d,i)=>{arenaTone(v,{type:'square',f:660+i*60,t:t+d,dur:.09,peak:.07,filt:[2400]});arenaThump(v,t+d,90,.4,.1);});arenaRiser(v,t,1.3,.2);const g=t+1.35;arenaDuckMusic(g);arenaThump(v,g,60,1,.6);arenaCrowd(v,g+.05,1.4,.13);[61,64,68,73].forEach(m=>arenaBrass(v,arenaMidi(m),g,.55));arenaTone(v,{f:95,f1:40,t:g,dur:.35,peak:.6});arenaHiss(v,{t:g,dur:.4,peak:.15,type:'highpass',f:3000,f1:8000});},
            transition(v,t){arenaHiss(v,{t,dur:.15,peak:.22,a:.5,type:'bandpass',f:300,f1:4500,q:2});arenaTone(v,{type:'sawtooth',f:110,f1:440,t,dur:.15,peak:.07,a:.5,filt:[1500]});const i=t+.62;arenaDuckMusic(i);arenaTone(v,{f:90,f1:34,t:i,dur:.5,peak:.8});arenaHiss(v,{t:i,dur:.5,peak:.35,f:1500,f1:150});},
            // An original short fanfare: rising arpeggio, then a held chord.
            victory(v,t){arenaDuckMusic(t);arenaCrowd(v,t+.9,2.2,.14);[[68,0,.12],[73,.13,.12],[77,.26,.12],[80,.39,.3],[77,.72,.12],[80,.85,.12]].forEach(([m,d,l])=>arenaBrass(v,arenaMidi(m),t+d,l,.08));[73,77,80,85].forEach(m=>{arenaBrass(v,arenaMidi(m),t+1,1,.06);arenaTone(v,{type:(arenaWaves.choir||'triangle'),f:arenaMidi(m),t:t+1,dur:1.2,peak:.03,a:.1});});arenaTone(v,{f:98,f1:80,t:t+1,dur:.6,peak:.5});arenaHiss(v,{t:t+.98,dur:.5,peak:.12,f:900,f1:200});},
            gift(v,t){[1568,1976,2349,2794,3136].forEach((f,i)=>arenaBell(v,f,t+i*.05));arenaHiss(v,{t,dur:.4,peak:.03,type:'highpass',f:7000});},
            hype(v,t){arenaDuckMusic(t);arenaThump(v,t,70,.6,.3);[420,900,1700,2600].forEach((f,i)=>{const band=arenaHiss(v,{t,dur:1.6,peak:.12,a:.35,type:'bandpass',f,q:1.2});arenaWobble(v,band?.frequency,5+i*1.3,f*.15,t,2.1);});arenaTone(v,{f:80,f1:40,t,dur:.5,peak:.6});},
            rankup(v,t){[784,988,1175,1568].forEach((f,i)=>arenaBell(v,f,t+i*.09));arenaHiss(v,{t:t+.3,dur:.5,peak:.04,type:'highpass',f:7000});},
            surprise(v,t){arenaTone(v,{type:'triangle',f:600,f1:1500,t,dur:.15,peak:.12});arenaTone(v,{f:1200,f1:300,t:t+.15,dur:.06,peak:.25});arenaHiss(v,{t:t+.15,dur:.12,peak:.2,type:'bandpass',f:2500,q:2});arenaBell(v,2093,t+.22);arenaBell(v,2637,t+.28);},
            // The host's countdown: a drum and a note that climbs from three to one.
            count(v,t,o={}){const n=Math.max(1,Math.min(3,Number(o.n)||1)),f=[587,494,440][n-1];arenaThump(v,t,70,.8,.24);arenaTone(v,{type:'square',f,t,dur:.14,peak:.08,filt:[2400]});arenaTone(v,{type:'triangle',f:f/2,t,dur:.22,peak:.16});if(n===1)arenaRiser(v,t+.1,.75,.14);},
            blocked(v,t){arenaTone(v,{f:140,f1:80,t,dur:.09,peak:.45});arenaHiss(v,{t,dur:.07,peak:.25,f:1400,f1:300});arenaTone(v,{type:'triangle',f:arenaMidi(61),t,dur:.08,peak:.05});}
        };

        function playSound(type,options) {
            if (!soundEnabled||!ARENA_AUDIO_TYPES.has(type)||arenaRuntime.masterVolume===0) return;
            try {
                initAudio();
                if (!audioCtx) return;
                const now = audioCtx.currentTime;
                if(now-(arenaAudioLast.get(type)??-Infinity)<(ARENA_AUDIO_SPACING[type]??.03))return;
                if(arenaAudioVoices.size>=16){if(type!=='victory'&&type!=='transition'&&type!=='ko'&&type!=='slice')return;const oldest=[...arenaAudioVoices].find(v=>v.type!=='victory');if(!oldest)return;oldest.stop();}
                arenaAudioLast.set(type,now);
                let dest=arenaSfxGain,o=options||{};
                if(ARENA_IMPACT_DUCK[type]){arenaImpacts=arenaImpacts.filter(x=>now-x<.5);arenaImpacts.push(now);const n=arenaImpacts.length;let g=n>3?Math.max(.25,(n-2)**-.75):1;
                    if(o.focus)g=Math.max(g,.85);if(n>4&&!o.focus)o={...o,lite:true};if(g<1){dest=audioCtx.createGain();dest.gain.value=g;dest.connect(arenaSfxGain);}
                    arenaDuckHit(now+.01,1-(1-ARENA_IMPACT_DUCK[type]*(o.heavy?.5:1))*g,o.heavy?.3:.08);}
                const voice=createArenaVoice(type,dest);if(dest!==arenaSfxGain)voice.nodes.push(dest);arenaAudioVoices.add(voice);
                ARENA_SOUND_RECIPES[type](voice,now+.01,o);
                if(!voice.pending)voice.cleanup();
            } catch (e) {
                // Ignore audio context restrictions before user interaction
            }
        }

        /* Background music, all from one original song in C# minor at 150 BPM (4/4, sixteenth grid).
           Lobby: a 36-bar (57.6 s) cut that loops without a seam: whispered intro, marching stomps with the
           piano right hand in staccato, the choir chorus, a soft flute bridge and a turnaround whose V7
           leads back to the first bar. Fights: a 32-bar bed with no kick or snare, so the hits are the
           drums: a low choir pad, a bass pulse, piano and hats, with a dissonant climb (D major and B#
           diminished over C#). The 1 vs 1 adds the choir and the flute on top. */
        const ARENA_CHORDS={i:[37,[61,64,68]],VI:[33,[57,61,64]],III:[40,[59,64,68]],VII:[35,[59,63,66]],V:[32,[60,63,68]],iv:[42,[61,66,69]],
            N:[37,[62,66,69]],o7:[37,[60,63,66,69]],V7:[32,[60,63,66,68]],Vs:[32,[61,63,68]]};
        // name, chords, bars, layers, loudness at start and end. Layers: a arpeggio, p pulses (piano left
        // hand), r right hand, w whispers, m march, d full drums, b bass, q choir, l lead, f flute, k crash,
        // g pad, u bass pulse, h hats.
        const ARENA_SONG=[['intro','i VI III VII',4,'aw',.95,1],['marcha','i i VI VII',8,'abmr',.85,.9],['coro','i VI III V',16,'pbdlfkq',1,1],
            ['puente','VI III iv Vs',4,'awf',.9,.95],['vuelta','i VI VII V7',4,'abm',.85,.8],
            ['pelea','i VI III VII',8,'gauh',1.05,1.05],['pelea2','i VI iv V',8,'gauh',1.1,1.1],['subida','N i N i iv N o7 V7',8,'gauh',1.1,1.2],['pelea3','i VI III VII',8,'gauhq',1.15,1.15]];
        const ARENA_SONG_BARS=[];
        for(const [name,chords,bars,layers,d0,d1] of ARENA_SONG){const list=chords.split(' ');for(let b=0;b<bars;b++)ARENA_SONG_BARS.push({name,chord:list[b%list.length],layers,bar:b,left:bars-b,dyn:d0+(d1-d0)*b/Math.max(1,bars-1)});}
        // Melodies on an eighth-note grid: a note, 0 holds it, -1 rests.
        const ARENA_CHORUS=[[80,0,0,76,78,80,0,73],[81,0,80,78,76,0,73,0],[76,0,0,78,80,0,83,0],[84,0,0,0,80,0,72,0],[80,0,0,76,78,80,0,85],[85,0,83,81,80,0,76,0],[76,0,78,80,81,0,80,0],[80,0,0,0,75,0,72,-1]];
        const ARENA_BRIDGE=[[85,0,0,83,81,0,0,0],[80,0,0,0,76,0,0,0],[78,0,0,80,81,0,0,0],[80,0,0,0,0,0,-1,0],[85,0,0,88,85,0,83,0],[80,0,0,0,83,0,0,0],[81,0,80,78,81,0,0,0],[80,0,0,0,0,0,0,-1]];
        // The right hand answers like a rapper: short, repeated notes around C#.
        const ARENA_RIGHT=[[73,-1,73,73,-1,73,76,-1,73,-1,71,73,-1,-1,68,-1],[73,73,-1,73,76,-1,73,-1,78,-1,76,73,-1,71,-1,-1],[76,-1,76,76,-1,76,78,-1,76,-1,73,-1,71,-1,73,-1],[71,-1,71,-1,71,71,73,-1,71,-1,68,-1,66,-1,68,-1]];
        const ARENA_MUSIC_TRACKS=Object.freeze({lobby:{from:0,to:36,loop:0,soft:1},combat:{from:36,to:68,loop:36,soft:1},final:{from:36,to:68,loop:36,soft:1,add:'qf'}});
        const arenaMusic={track:null,step:0,next:0,timer:null};
        function arenaMelodyLength(line,i){let n=1;while(i+n<line.length&&line[i+n]===0)n++;return n;}
        function arenaSongBar(track,step){const len=(track.to-track.from)*16;let k=step;if(k>=len)k=(track.loop-track.from)*16+(k-len)%((track.to-track.loop)*16);return{bar:track.from+Math.floor(k/16),s:k%16};}
        const arenaKick=(v,t,p)=>{arenaTone(v,{f:160,f1:42,t,dur:.22,peak:p});arenaTone(v,{type:'triangle',f:900,f1:200,t,dur:.012,peak:p*.12});};
        const arenaSnare=(v,t,p)=>{arenaTone(v,{type:'triangle',f:210,f1:160,t,dur:.09,peak:p*.5});arenaHiss(v,{t,dur:.16,peak:p*.55,type:'bandpass',f:2400,f1:1600,q:.8});};
        const arenaClap=(v,t,p)=>{[0,.011,.022].forEach(d=>arenaHiss(v,{t:t+d,dur:.02,peak:p*.6,type:'bandpass',f:1300,q:1.6}));arenaHiss(v,{t:t+.03,dur:.16,peak:p*.4,type:'bandpass',f:1150,q:1.2,pan:.15});};
        const arenaStomp=(v,t,p)=>{arenaTone(v,{f:115,f1:48,t,dur:.18,peak:p});arenaHiss(v,{t,dur:.08,peak:p*.35,f:700,f1:180});};
        const arenaHat=(v,t,p,open)=>arenaHiss(v,{t,dur:open?.16:.03,peak:p,type:'highpass',f:7600,pan:open?.3:-.2});
        const arenaPianoNote=(v,m,t,dur,p,pan=0)=>arenaTone(v,{type:arenaWaves.piano||'triangle',f:arenaMidi(m),t,dur,peak:p,a:.003,filt:[Math.min(9000,arenaMidi(m)*8),Math.max(500,arenaMidi(m)*2)],pan});
        function arenaSongStep(barIndex,s,t,sd,soft,add=''){
            const B=ARENA_SONG_BARS[barIndex],L=B.layers+add,[bass,ch]=ARENA_CHORDS[B.chord],d=B.dyn*soft,has=c=>L.includes(c);
            const v=createArenaVoice('music',arenaMusicGain);v.music=true;
            const ts=t,bar=B.bar;
            if(has('k')&&bar===0&&s===0)arenaHiss(v,{t,dur:1.6,peak:.22*d,type:'highpass',f:5200,f1:3000});
            if(has('m')){if(s===0||s===8)arenaStomp(v,t,.6*d);if(s===4||s===12)arenaClap(v,t,.42*d);}
            if(has('d')){if([0,6,8,11].includes(s))arenaKick(v,t,.85*d);if(s===4||s===12){arenaSnare(v,t,.5*d);arenaClap(v,t,.3*d);}if(s===0||s===8)arenaStomp(v,t,.35*d);if(s%2===0)arenaHat(v,t,(s%4===2?.11:.065)*d,s%4===2);}
            if(has('b')){let m=null,len=sd*1.6;
                if(has('d')){if(s%2===0)m=s%4===2?bass+12:bass;}
                else if(s===0||s===8){m=bass;len=sd*7;}
                if(m!==null){arenaTone(v,{type:'sawtooth',f:arenaMidi(m),t:ts,dur:len,peak:.12*d,filt:[1100,200]});arenaTone(v,{f:arenaMidi(m),t:ts,dur:len,peak:.15*d});}}
            if(has('a')&&s%2===0){const arp=[bass+12,ch[0]-12,ch[1]-12,ch[2]-12,bass+24,ch[2]-12,ch[1]-12,ch[0]-12];arenaPianoNote(v,arp[s/2],t,sd*4,.17*d,s%4?.2:-.2);}
            if(has('p')&&s%4===0)ch.forEach(m=>arenaPianoNote(v,m-12,t,sd*1.3,.07*d));
            if(has('r')){if(has('d')){if(s%2===0&&s%8!==6)arenaPianoNote(v,ch[(s/2)%3]+12,t,sd*.8,.05*d,.25);}
                else{const m=ARENA_RIGHT[bar%4][s];if(m>0)arenaPianoNote(v,m,ts,sd*.7,.11*d,.2);}}
            if(has('w')&&bar%2===0&&s===4)arenaVocal(v,{t,dur:1.1,a:.35,peak:.16*d,vowel:bar%4,breath:true,pan:bar%4?.5:-.5});
            if(has('q')&&s===0){const notes=L.includes('r')?[...ch,ch[0]+12]:ch;notes.forEach((m,i)=>{const o=arenaTone(v,{type:arenaWaves.choir||'triangle',f:arenaMidi(m+12),t,dur:sd*15,peak:.04*d,a:.22,detune:-6,filt:[2600],pan:-.3});arenaTone(v,{type:arenaWaves.choir||'triangle',f:arenaMidi(m+12),t,dur:sd*15,peak:.036*d,a:.25,detune:7,filt:[2600],pan:.3});if(i===0)arenaWobble(v,o.detune,5,9,t,sd*16);});}
            if(has('l')&&s%2===0){const line=ARENA_CHORUS[bar%8],i=s/2,m=line[i];if(m>0){const len=sd*2*arenaMelodyLength(line,i)*.92;arenaTone(v,{type:'sawtooth',f:arenaMidi(m),t,dur:len,peak:.055*d,a:.01,filt:[3400,1500]});arenaTone(v,{type:'sawtooth',f:arenaMidi(m),detune:10,t,dur:len,peak:.045*d,a:.01,filt:[3200,1400]});arenaTone(v,{type:arenaWaves.choir||'triangle',f:arenaMidi(m),t,dur:len,peak:.05*d,a:.03});}}
            // The fight bed: a low choir pad, a bass pulse on eighths and hats, nothing in the
            // kick, snare or clap range where the hits live.
            if(has('g')&&s===0)ch.forEach((m,i)=>arenaTone(v,{type:arenaWaves.choir||'triangle',f:arenaMidi(m),t,dur:sd*15,peak:.045*d,a:.4,detune:i?5:-5,filt:[1200,900],pan:i-1}));
            if(has('u')&&s%2===0)arenaTone(v,{type:'sawtooth',f:arenaMidi(bass+12),t,dur:sd*1.4,peak:(s%8?.07:.1)*d,filt:[520,180]});
            if(has('u')&&s===0)arenaTone(v,{f:arenaMidi(bass),t,dur:sd*7,peak:.12*d,a:.02});
            if(has('h'))arenaHat(v,t,(s%4===2?.09:s%2?.03:.05)*d,s%8===6);
            if(has('f')){const flute=(m,len)=>{const o=arenaTone(v,{type:arenaWaves.flute||'sine',f:arenaMidi(m),t,dur:len,peak:.08*d,a:.04,pan:.35});arenaWobble(v,o.frequency,5.5,arenaMidi(m)*.006,t+.15,len);arenaHiss(v,{t,dur:len*.6,peak:.018*d,type:'bandpass',f:arenaMidi(m)*2,q:4,a:.03,pan:.35});};
                if(has('d')){if(s===0)flute(ch[2]+12,sd*7);if(s===8)flute(ch[0]+24,sd*7);}
                else if(s%2===0){const line=ARENA_BRIDGE[bar%8],m=line[s/2];if(m>0)flute(m,sd*2*arenaMelodyLength(line,s/2)*.95);}}
        }
        function arenaMusicStep(track,n,t,sd){const {bar,s}=arenaSongBar(track,n);arenaSongStep(bar,s,t,sd,track.soft,track.add);}
        function scheduleArenaMusic(){
            const track=ARENA_MUSIC_TRACKS[arenaMusic.track];
            if(!track||!audioCtx||audioCtx.state!=='running'||!soundEnabled||arenaRuntime.masterVolume===0||arenaMusicVolume()===0)return;
            const sd=60/150/4,now=audioCtx.currentTime;
            // After a hidden tab or a pause, skip the missed notes instead of bursting them.
            if(arenaMusic.next<now-.05)arenaMusic.next=now+.05;
            let guard=0;
            while(arenaMusic.next<now+.15&&guard++<8){try{arenaMusicStep(track,arenaMusic.step,arenaMusic.next,sd);}catch(e){}arenaMusic.next+=sd;arenaMusic.step++;}
        }
        function setArenaMusic(name){
            const wanted=ARENA_MUSIC_TRACKS[name]?name:null;
            if(arenaMusic.track===wanted)return;
            arenaMusic.track=wanted;arenaMusic.step=0;arenaMusic.next=0;
            if(!wanted){if(arenaMusic.timer!==null){clearInterval(arenaMusic.timer);arenaMusic.timer=null;}return;}
            if(arenaMusic.timer===null)arenaMusic.timer=setInterval(scheduleArenaMusic,25);
        }
        // The game loop calls this every frame; it only acts when the wanted track changes.
        function syncArenaMusic(state,mode){
            const wanted=state==='LOBBY'?'lobby':state==='COMBAT'?(mode==='1v1'?'final':'combat'):null;
            if(wanted&&!audioCtx&&soundEnabled&&arenaRuntime.masterVolume>0&&arenaMusicVolume()>0)initAudio();
            setArenaMusic(wanted);
        }

        // Browsers start sound only after a click or key press; the first one wakes the music.
        for(const name of ['pointerdown','keydown'])window.addEventListener?.(name,()=>{if(audioCtx&&audioCtx.state==='suspended')Promise.resolve(audioCtx.resume()).catch(()=>{});},{passive:true});

        // v1.14 · The narrator's voice. It speaks through the game's own volume; meanwhile music and hits step back.
        let arenaSpeechStop=null;
        function arenaSpeechDuck(on){
            if(!audioCtx)return;const t=audioCtx.currentTime;
            for(const [node,level] of [[arenaVoiceDuck,.3],[arenaSfxGain,.55]]){const g=node?.gain;if(!g)continue;g.cancelScheduledValues?.(t);if(g.setTargetAtTime)g.setTargetAtTime(on?level:1,t,on?.05:.25);else g.value=on?level:1;}
        }
        // One line at a time: every way of speaking ends through here, also when the browser never says it finished.
        function arenaSpeechRun(start,limitMs){
            arenaSpeechStop?.();
            return new Promise(resolve=>{
                let halt=null,timer=0,done=false;
                const finish=ok=>{if(done)return;done=true;clearTimeout(timer);if(arenaSpeechStop===cancel)arenaSpeechStop=null;try{halt?.();}catch(_e){/* Already stopped. */}arenaSpeechDuck(false);resolve(ok);};
                const cancel=()=>finish(false);
                arenaSpeechStop=cancel;timer=setTimeout(cancel,limitMs);arenaSpeechDuck(true);
                try{halt=start(finish);}catch(_e){finish(false);}
            });
        }
        // v1.22 · PolKent: he speaks into a megaphone in a giant arena. Two switches of the narrator, Eco and Megáfono, for any
        // voice that comes as audio (the included one, an imported one, the live one); the device's own voice never passes here.
        // The rack stays connected, so the echo of a phrase rings out after the phrase itself has ended.
        const ARENA_SPEECH_FX={echo:true,mega:true};let arenaSpeechFx=null;
        function arenaSpeechRack(ctx,destination){
            const gain=v=>{const g=ctx.createGain();g.gain.value=v;return g;},chain=(...nodes)=>{nodes.reduce((a,b)=>{a.connect(b);return b;});};
            const filter=(type,hz,q,db=0)=>{const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=q;if(db)f.gain.value=db;return f;};
            const input=gain(1),clean=gain(1),horn=gain(0),bus=gain(1),send=gain(0),out=gain(1);out.connect(destination);
            chain(input,clean,bus,out);
            // Megaphone: the horn has no bass and no treble, shouts in the middle and its small amplifier breaks up a little.
            const drive=ctx.createWaveShaper(),curve=new Float32Array(1025);for(let i=0;i<1025;i++){const x=i/512-1;curve[i]=Math.tanh(x*3.2+.25)-Math.tanh(.25);}drive.curve=curve;drive.oversample='2x';
            chain(input,horn,filter('highpass',480,.8),filter('peaking',1500,1.1,7),drive,filter('highpass',420,.7),filter('peaking',2300,1.6,4),filter('lowpass',3900,.8),filter('lowpass',4600,.7),gain(ARENA_SPEECH_HORN),bus);
            // Arena: the far stands answer once and again, darker each time, over the long tail of a big hall.
            const wet=filter('lowpass',2600,.5),far=ctx.createDelay(1),again=gain(.34),len=Math.floor(ctx.sampleRate*2.6),ir=ctx.createBuffer(2,len,ctx.sampleRate);
            far.delayTime.value=.27;chain(bus,send,filter('highpass',180,.6),wet,far,gain(.3),out);chain(far,again,far);
            for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch),pre=Math.floor(ctx.sampleRate*(.045+ch*.007));let seed=4242+ch*97,lp=0;
                for(let i=pre;i<len;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;lp+=(seed/2147483648-lp)*.3;d[i]=lp*Math.pow(1-(i-pre)/(len-pre),3.2);}}
            const hall=ctx.createConvolver();hall.buffer=ir;chain(wet,hall,gain(.42),out);
            const ramp=(param,value,now)=>{if(now||!param.setTargetAtTime)param.value=value;else{param.cancelScheduledValues(ctx.currentTime);param.setTargetAtTime(value,ctx.currentTime,.03);}};
            return {input,level:out.gain,set(fx,now=false){ramp(clean.gain,fx.mega?0:1,now);ramp(horn.gain,fx.mega?1:0,now);ramp(send.gain,fx.echo?1:0,now);}};
        }
        const ARENA_SPEECH_HORN=.2;
        // Where a phrase goes in: the rack, or straight to the game's volume where the browser cannot build it. The narrator's
        // volume comes after the rack: a quiet narrator has the same megaphone as a loud one.
        function arenaSpeechOut(gain,volume){
            if(!arenaSpeechFx&&audioCtx.createConvolver&&audioCtx.createWaveShaper&&audioCtx.createDelay)try{arenaSpeechFx=arenaSpeechRack(audioCtx,arenaMasterGain);arenaSpeechFx.set(ARENA_SPEECH_FX,true);}catch(_e){arenaSpeechFx=null;}
            gain.gain.value=arenaSpeechFx?1:volume;if(arenaSpeechFx)arenaSpeechFx.level.value=volume;gain.connect(arenaSpeechFx?.input||arenaMasterGain);
        }
        function setArenaSpeechFx(echo,mega){ARENA_SPEECH_FX.echo=!!echo;ARENA_SPEECH_FX.mega=!!mega;arenaSpeechFx?.set(ARENA_SPEECH_FX);}
        function arenaPlaySpeech(buffer,volume=1,rate=1){
            if(!audioCtx||!arenaMasterGain||!buffer)return Promise.resolve(false);
            return arenaSpeechRun(finish=>{
                const src=audioCtx.createBufferSource(),gain=audioCtx.createGain();src.buffer=buffer;src.playbackRate.value=rate;
                src.connect(gain);arenaSpeechOut(gain,volume);src.onended=()=>finish(true);src.start();
                return ()=>{src.onended=null;try{src.stop();}catch(_e){/* Not started. */}src.disconnect();gain.disconnect();};
            },buffer.duration*1000+1500);
        }
        const ARENA_SPEECH_LANGS={es:['es-MX','es-US','es-419','es'],en:['en-US','en'],fr:['fr-FR','fr'],de:['de-DE','de'],zh:['zh-CN','zh'],ja:['ja-JP','ja'],pt:['pt-BR','pt'],it:['it-IT','it']};
        function arenaDeviceVoice(language){
            const voices=window.speechSynthesis?.getVoices?.()||[];
            for(const lang of ARENA_SPEECH_LANGS[language]||[language]){const match=voices.filter(v=>String(v.lang).replace('_','-').toLowerCase().startsWith(lang.toLowerCase()));if(match.length)return match.find(v=>/male|hombre|jorge|diego|juan|carlos|raul|ra[uú]l|pablo|david|mark/i.test(v.name)&&!/female/i.test(v.name))||match[0];}
            return null;
        }
        // Speed and pitch per moment: the countdown climbs step by step and the start is a shout.
        const ARENA_SPEECH_MOODS={calm:[1.12,.95],joy:[1.16,1.12],shock:[1.2,1.15],hype:[1.18,1.28],three:[1.02,1],two:[1.02,1.18],one:[1,1.38],go:[.98,1.5],win:[1.08,1.4]};
        function arenaSpeakDevice(text,language,volume=1,mood='calm'){
            const synth=window.speechSynthesis;if(!synth||typeof SpeechSynthesisUtterance!=='function')return Promise.resolve(false);
            return arenaSpeechRun(finish=>{
                const line=new SpeechSynthesisUtterance(text),voice=arenaDeviceVoice(language);
                if(voice)line.voice=voice;line.lang=voice?.lang||(ARENA_SPEECH_LANGS[language]||[language])[0];
                line.volume=Math.max(0,Math.min(1,volume*arenaRuntime.masterVolume/100));[line.rate,line.pitch]=ARENA_SPEECH_MOODS[mood]||ARENA_SPEECH_MOODS.calm;
                line.onend=()=>finish(true);line.onerror=()=>finish(false);synth.cancel();synth.speak(line);
                return ()=>{line.onend=line.onerror=null;synth.cancel();};
            },2500+text.length*130);
        }

        function toggleSound() {
            soundEnabled = !soundEnabled;
            if (!soundEnabled) arenaSpeechStop?.();
            refreshArenaAudioVolume();
            const icon = document.getElementById('audioIcon');
            const label = document.getElementById('audioStatusLabel');
            if (icon) {
                icon.setAttribute('href',soundEnabled?'#ai-sound':'#ai-mute');
            }
            if (label) {
                label.textContent = arenaText(soundEnabled ? 'soundOn' : 'soundOff');
            }
            const quickBtn = document.getElementById('btnQuickSound');
            const quickIcon = document.getElementById('quickSoundIcon');
            if (quickBtn) quickBtn.className = soundEnabled
                ? 'px-2 py-1.5 rounded-lg bg-slate-800 border border-cyan-500/50 text-cyan-300 text-[10px] font-bold'
                : 'px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-500 text-[10px] font-bold';
            if (quickIcon) quickIcon.textContent = soundEnabled ? '🔊' : '🔇';
            refreshArenaOperatorToolbar();
        }
