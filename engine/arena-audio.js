// v0.56 · Arena sound, bigger: a small hall reverb, a deep thump under every
// hit, combos that climb in pitch, a crowd roar on KO and a riser before GO.
// v0.55 · Arena sound: original effects and background music, all synthesized
// here with Web Audio. No samples, no audio files and no borrowed melodies, so
// a LIVE has nothing a platform could mute for copyright. Public names kept:
// playSound(), toggleSound(), initAudio(), refreshArenaAudioVolume().
        let soundEnabled = true;
        let audioCtx = null, arenaMasterGain=null, arenaSfxGain=null, arenaMusicGain=null, arenaNoiseBuffer=null, arenaVerbSend=null;
        const arenaAudioVoices=new Set(),arenaAudioLast=new Map();
        // Old event names stay valid; each maps to one recipe below.
        const ARENA_AUDIO_TYPES=new Set(['combo','hit','crit','clash','jump','doublejump','ko','charge','laser','spiral','thunder','vine','colossus','powerup','start','transition','victory','gift','hype','rankup','surprise','blocked']);
        // Busy sounds are spaced out so 128 fighters never turn into noise.
        const ARENA_AUDIO_SPACING={jump:.09,doublejump:.09,hit:.03,clash:.06};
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
                    arenaSfxGain=audioCtx.createGain();arenaSfxGain.connect(arenaMasterGain);
                    arenaMusicGain=audioCtx.createGain();arenaMusicGain.connect(arenaMasterGain);
                    // A short generated hall (no recordings) gives every effect a room to ring in.
                    if(audioCtx.createConvolver&&audioCtx.createBuffer){try{const len=Math.floor(audioCtx.sampleRate*1.4),ir=audioCtx.createBuffer(2,len,audioCtx.sampleRate);
                        for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);let seed=777+ch*31;for(let i=0;i<len;i++){seed=(seed*1103515245+12345)&2147483647;d[i]=(seed/1073741823-1)*Math.pow(1-i/len,3.2);}}
                        const conv=audioCtx.createConvolver();conv.buffer=ir;arenaVerbSend=audioCtx.createGain();arenaVerbSend.gain.value=.22;
                        arenaSfxGain.connect(arenaVerbSend);arenaVerbSend.connect(conv);conv.connect(arenaMasterGain);}catch(e){arenaVerbSend=null;}}
                    refreshArenaAudioVolume();
                }
            }
            if (audioCtx && audioCtx.state === 'suspended') {
                Promise.resolve(audioCtx.resume()).catch(()=>{});
            }
        }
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
        function arenaTone(voice,{type='sine',f,f1,t,dur,peak,a=.005,detune=0,filt}){
            const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
            osc.type=type;osc.frequency.setValueAtTime(f,t);if(f1)osc.frequency.exponentialRampToValueAtTime(f1,t+a+dur);
            if(osc.detune)osc.detune.value=detune;
            let head=osc;const extra=[gain];
            if(filt&&audioCtx.createBiquadFilter){const lp=audioCtx.createBiquadFilter();lp.frequency.setValueAtTime(filt[0],t);if(filt[1])lp.frequency.exponentialRampToValueAtTime(filt[1],t+a+dur);osc.connect(lp);head=lp;extra.push(lp);}
            head.connect(gain);gain.connect(voice.dest);arenaEnvelope(gain,t,a,peak,dur);
            osc.start(t);osc.stop(t+a+dur+.05);arenaTrack(voice,osc,...extra);return osc;
        }
        function arenaHiss(voice,{t,dur,peak,type='lowpass',f,f1,q=1,a=.003}){
            const buffer=arenaNoise();if(!buffer||!audioCtx.createBufferSource||!audioCtx.createBiquadFilter)return null;
            const src=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),gain=audioCtx.createGain();
            src.buffer=buffer;src.loop=true;filter.type=type;filter.Q.value=q;filter.frequency.setValueAtTime(f,t);if(f1)filter.frequency.exponentialRampToValueAtTime(f1,t+a+dur);
            src.connect(filter);filter.connect(gain);gain.connect(voice.dest);arenaEnvelope(gain,t,a,peak,dur);
            src.start(t,(arenaAudioVariationStep*.21)%1.5);src.stop(t+a+dur+.05);arenaTrack(voice,src,filter,gain);return filter;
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

        const ARENA_SOUND_RECIPES={
            // Combo: the game passes the attacker's own streak; each hit climbs a semitone, up to an octave.
            hit(v,t,o){const c=Math.max(0,Math.floor(Number(o?.combo)||0)),k=arenaAudioVary()*2**(Math.min(c,12)/12);arenaHiss(v,{t,dur:.012,peak:.5,type:'highpass',f:4500});arenaHiss(v,{t,dur:.09,peak:.45,f:1800*k,f1:350});arenaThump(v,t,110,.75);arenaTone(v,{type:'triangle',f:900*k,t,dur:.03,peak:.14});
                if(c>=4)arenaTone(v,{type:'square',f:880*k,t:t+.02,dur:.05,peak:.04,filt:[3500]});if(c===5||c===10)ARENA_SOUND_RECIPES.combo(v,t+.05);},
            combo(v,t){[1047,1319,1568,2093].forEach((f,i)=>arenaTone(v,{type:'triangle',f,t:t+i*.035,dur:.12,peak:.07}));arenaHiss(v,{t,dur:.3,peak:.05,type:'highpass',f:6000});},
            crit(v,t){arenaDuckMusic(t,true);arenaHiss(v,{t,dur:.05,peak:.5,type:'highpass',f:3000});arenaThump(v,t,70,.9,.5);arenaTone(v,{f:130,f1:38,t,dur:.38,peak:.8});[3520,4186,5274].forEach((f,i)=>arenaTone(v,{type:'triangle',f,t:t+.01+i*.012,dur:.18,peak:.03}));arenaHiss(v,{t,dur:.42,peak:.22,type:'bandpass',f:700,f1:5200,q:2});arenaTone(v,{f:2093,t:t+.12,dur:.3,peak:.06});arenaTone(v,{f:3136,t:t+.16,dur:.25,peak:.04});},
            clash(v,t){const k=arenaAudioVary();[1180,1712,2630].forEach((f,i)=>arenaTone(v,{f:f*k,t,dur:.5-i*.1,peak:.12}));arenaHiss(v,{t,dur:.04,peak:.35,type:'highpass',f:2500});arenaTone(v,{f:140,f1:60,t,dur:.1,peak:.3});},
            jump(v,t){arenaTone(v,{f:120,f1:70,t,dur:.06,peak:.18});arenaHiss(v,{t,dur:.14,peak:.12,type:'bandpass',f:500,f1:2600,q:3});arenaTone(v,{f:330,f1:660,t,dur:.1,peak:.05});},
            doublejump(v,t){arenaHiss(v,{t,dur:.12,peak:.12,type:'bandpass',f:900,f1:3800,q:3});arenaTone(v,{type:'triangle',f:520,f1:1040,t,dur:.08,peak:.07});arenaTone(v,{type:'triangle',f:780,f1:1560,t:t+.07,dur:.08,peak:.06});},
            ko(v,t){ARENA_SOUND_RECIPES.crit(v,t);arenaThump(v,t+.02,55,1,.9);arenaCrowd(v,t+.25,1.7,.15);arenaTone(v,{f:1900,f1:260,t:t+.1,dur:.7,peak:.1});arenaBell(v,2637,t+.85,.06);arenaBell(v,3520,t+.93,.05);},
            charge(v,t){const o=arenaTone(v,{type:'sawtooth',f:110,f1:440,t,dur:.7,peak:.12,a:.05,filt:[400,3200]});arenaTone(v,{type:'sawtooth',f:111,f1:443,t,dur:.7,peak:.1,a:.05,filt:[400,3200]});arenaWobble(v,o.frequency,14,8,t,.8);arenaHiss(v,{t,dur:.5,peak:.1,a:.3,type:'bandpass',f:1500,f1:4000,q:4});},
            // Guerrero: a wide energy beam.
            laser(v,t){arenaDuckMusic(t);arenaThump(v,t,58,.7,.5);arenaHiss(v,{t,dur:.06,peak:.5,type:'highpass',f:2500});[82,82.6,164.5].forEach(f=>arenaTone(v,{type:'sawtooth',f,t,dur:1.1,peak:.16,a:.04,filt:[2600,500]}));arenaHiss(v,{t,dur:1.1,peak:.35,a:.04,f:3200,f1:700});arenaTone(v,{f:60,f1:40,t,dur:.6,peak:.5});},
            // Shinobi: a spinning sphere that whirrs, then pops.
            spiral(v,t){arenaDuckMusic(t+.6);const o=arenaTone(v,{f:420,t,dur:.6,peak:.14,a:.08});arenaWobble(v,o.frequency,30,140,t,.7);const band=arenaHiss(v,{t,dur:.6,peak:.25,a:.08,type:'bandpass',f:1600,q:5});arenaWobble(v,band?.frequency,18,900,t,.7);arenaTone(v,{f:900,f1:180,t:t+.6,dur:.1,peak:.35});arenaHiss(v,{t:t+.6,dur:.15,peak:.3,f:2500,f1:300});},
            thunder(v,t){arenaDuckMusic(t);arenaThump(v,t,60,.8,.7);arenaHiss(v,{t,dur:.08,peak:.7,type:'highpass',f:2000});arenaHiss(v,{t:t+.06,dur:.05,peak:.5,type:'highpass',f:3500});arenaHiss(v,{t:t+.02,dur:1.5,peak:.5,a:.05,f:400,f1:60});arenaTone(v,{type:'square',f:880,f1:110,t,dur:.12,peak:.06});arenaTone(v,{f:55,f1:35,t:t+.03,dur:.9,peak:.4});},
            // Espíritu: a vine whip with a wooden creak and leaves.
            vine(v,t){arenaHiss(v,{t,dur:.12,peak:.4,type:'bandpass',f:900,f1:7000,q:2});arenaHiss(v,{t:t+.11,dur:.03,peak:.6,type:'highpass',f:4000});const o=arenaTone(v,{type:'sawtooth',f:95,t:t+.05,dur:.28,peak:.07,filt:[700]});arenaWobble(v,o.frequency,28,12,t,.45);arenaHiss(v,{t:t+.1,dur:.35,peak:.06,type:'bandpass',f:4200,q:1.5});},
            colossus(v,t){arenaDuckMusic(t);arenaThump(v,t,48,1,.9);arenaTone(v,{f:72,f1:30,t,dur:.7,peak:.95});arenaHiss(v,{t,dur:1,peak:.55,f:600,f1:60});arenaHiss(v,{t,dur:.05,peak:.4,type:'highpass',f:1800});[.08,.17,.25,.36].forEach((d,i)=>arenaHiss(v,{t:t+d,dur:.05,peak:.12-i*.02,type:'bandpass',f:2400+i*700,q:3}));},
            powerup(v,t){[880,1175,1568].forEach((f,i)=>arenaTone(v,{type:'triangle',f,t:t+i*.06,dur:.18,peak:.1}));arenaHiss(v,{t,dur:.25,peak:.03,type:'highpass',f:6500});},
            start(v,t){[0,.45,.9].forEach((d,i)=>{arenaTone(v,{type:'square',f:660+i*60,t:t+d,dur:.09,peak:.07,filt:[2400]});arenaThump(v,t+d,90,.4,.1);});arenaRiser(v,t,1.3,.2);const g=t+1.35;arenaDuckMusic(g);arenaThump(v,g,60,1,.6);arenaCrowd(v,g+.05,1.4,.13);[261.6,329.6,392,523.3].forEach(f=>arenaBrass(v,f,g,.55));arenaTone(v,{f:95,f1:40,t:g,dur:.35,peak:.6});arenaHiss(v,{t:g,dur:.4,peak:.15,type:'highpass',f:3000,f1:8000});},
            transition(v,t){arenaHiss(v,{t,dur:.15,peak:.22,a:.5,type:'bandpass',f:300,f1:4500,q:2});arenaTone(v,{type:'sawtooth',f:110,f1:440,t,dur:.15,peak:.07,a:.5,filt:[1500]});const i=t+.62;arenaDuckMusic(i);arenaTone(v,{f:90,f1:34,t:i,dur:.5,peak:.8});arenaHiss(v,{t:i,dur:.5,peak:.35,f:1500,f1:150});},
            // An original short fanfare: rising arpeggio, then a held chord.
            victory(v,t){arenaDuckMusic(t);arenaCrowd(v,t+.9,2.2,.14);[[67,0,.12],[72,.13,.12],[76,.26,.12],[79,.39,.3],[76,.72,.12],[79,.85,.12]].forEach(([m,d,l])=>arenaBrass(v,arenaMidi(m),t+d,l,.08));[72,76,79,84].forEach(m=>arenaBrass(v,arenaMidi(m),t+1,1,.06));arenaTone(v,{f:98,f1:80,t:t+1,dur:.6,peak:.5});arenaHiss(v,{t:t+.98,dur:.5,peak:.12,f:900,f1:200});},
            gift(v,t){[1568,1976,2349,2794,3136].forEach((f,i)=>arenaBell(v,f,t+i*.05));arenaHiss(v,{t,dur:.4,peak:.03,type:'highpass',f:7000});},
            hype(v,t){arenaDuckMusic(t);arenaThump(v,t,70,.6,.3);[420,900,1700,2600].forEach((f,i)=>{const band=arenaHiss(v,{t,dur:1.6,peak:.12,a:.35,type:'bandpass',f,q:1.2});arenaWobble(v,band?.frequency,5+i*1.3,f*.15,t,2.1);});arenaTone(v,{f:80,f1:40,t,dur:.5,peak:.6});},
            rankup(v,t){[784,988,1175,1568].forEach((f,i)=>arenaBell(v,f,t+i*.09));arenaHiss(v,{t:t+.3,dur:.5,peak:.04,type:'highpass',f:7000});},
            surprise(v,t){arenaTone(v,{type:'triangle',f:600,f1:1500,t,dur:.15,peak:.12});arenaTone(v,{f:1200,f1:300,t:t+.15,dur:.06,peak:.25});arenaHiss(v,{t:t+.15,dur:.12,peak:.2,type:'bandpass',f:2500,q:2});arenaBell(v,2093,t+.22);arenaBell(v,2637,t+.28);},
            blocked(v,t){arenaTone(v,{type:'square',f:196,t,dur:.09,peak:.08,filt:[900]});arenaTone(v,{type:'square',f:156,t:t+.12,dur:.14,peak:.08,filt:[900]});}
        };

        function playSound(type,options) {
            if (!soundEnabled||!ARENA_AUDIO_TYPES.has(type)||arenaRuntime.masterVolume===0) return;
            try {
                initAudio();
                if (!audioCtx) return;
                const now = audioCtx.currentTime;
                if(now-(arenaAudioLast.get(type)??-Infinity)<(ARENA_AUDIO_SPACING[type]??.03))return;
                if(arenaAudioVoices.size>=16){if(type!=='victory'&&type!=='transition'&&type!=='ko')return;const oldest=[...arenaAudioVoices].find(v=>v.type!=='victory');if(!oldest)return;oldest.stop();}
                arenaAudioLast.set(type,now);
                const voice=createArenaVoice(type,arenaSfxGain);arenaAudioVoices.add(voice);
                ARENA_SOUND_RECIPES[type](voice,now+.01,options);
                if(!voice.pending)voice.cleanup();
            } catch (e) {
                // Ignore audio context restrictions before user interaction
            }
        }

        /* Background music: three original loops on a lookahead scheduler.
           Lobby 104 BPM in C major, combat 150 BPM in A minor, final 1 vs 1
           168 BPM in D minor. Eighth-note grid, 8 steps per bar. */
        const ARENA_MUSIC_TRACKS=Object.freeze({
            lobby:{bpm:104,roots:[48,45,41,43],chords:[[60,64,67,71],[57,60,64,67],[53,57,60,64],[55,59,62,67]],lead:[[76,0,0,74,72,0,0,0],0,[72,0,74,0,76,0,79,0],0],kick:[0],snare:[],arp:true},
            combat:{bpm:150,roots:[45,41,43,40],chords:[[57,60,64],[53,57,60],[55,59,62],[52,55,59]],lead:[[69,0,72,74,76,0,74,72],[72,0,69,0,65,67,69,0],[71,0,74,0,79,77,76,74],[76,0,0,74,71,0,67,0],[76,0,76,79,81,0,79,76],[77,0,76,0,72,74,76,0],[74,0,79,0,83,81,79,74],[76,0,0,0,69,0,0,0]],kick:[0,3,4],snare:[2,6],bounce:true},
            final:{bpm:168,roots:[38,34,36,33],chords:[[50,53,57],[46,50,53],[48,52,55],[45,49,52]],lead:[[74,74,77,74,81,0,79,77],[74,0,72,74,70,0,0,0],[72,72,76,72,79,0,77,76],[73,0,76,0,81,0,79,76]],kick:[0,2,4,6],snare:[2,6]}
        });
        const arenaMusic={track:null,step:0,next:0,timer:null};
        function arenaMusicStep(track,n,t,sd){
            const voice=createArenaVoice('music',arenaMusicGain);voice.music=true;
            const bar=Math.floor(n/8),s=n%8,i=bar%4,root=track.roots[i],chord=track.chords[i],lead=track.lead[bar%track.lead.length];
            if(track.arp){
                arenaTone(voice,{type:'triangle',f:arenaMidi(chord[[0,1,2,3,2,1,0,1][s]]+12),t,dur:sd*1.5,peak:.05});
                if(s===0||s===4)arenaTone(voice,{type:'sawtooth',f:arenaMidi(root-12),t,dur:sd*3,peak:.16,filt:[500,200]});
                if(s%2)arenaHiss(voice,{t,dur:.02,peak:.05,type:'highpass',f:8000});
            }else{
                arenaTone(voice,{type:'sawtooth',f:arenaMidi(track.bounce&&s%2?root+12:root),t,dur:sd*.9,peak:.2,filt:[900,200]});
                arenaHiss(voice,{t,dur:.03,peak:s%2?.08:.12,type:'highpass',f:7000});
                if(s===0)chord.forEach(m=>arenaTone(voice,{type:'triangle',f:arenaMidi(m),t,dur:sd*7,peak:.035,a:.06}));
            }
            if(track.kick.includes(s))arenaTone(voice,{f:150,f1:45,t,dur:.18,peak:.9});
            if(track.snare.includes(s)){arenaHiss(voice,{t,dur:.14,peak:.35,type:'highpass',f:1200});arenaTone(voice,{type:'triangle',f:200,f1:120,t,dur:.08,peak:.2});}
            if(lead&&lead[s]){const f=arenaMidi(lead[s]);arenaTone(voice,{type:'square',f,t,dur:sd*1.6,peak:.06,filt:[3000,1200]});arenaTone(voice,{type:'sawtooth',f,detune:7,t,dur:sd*1.6,peak:.045,filt:[3000,1200]});}
        }
        function scheduleArenaMusic(){
            const track=ARENA_MUSIC_TRACKS[arenaMusic.track];
            if(!track||!audioCtx||audioCtx.state!=='running'||!soundEnabled||arenaRuntime.masterVolume===0||arenaMusicVolume()===0)return;
            const sd=60/track.bpm/2,now=audioCtx.currentTime;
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

        function toggleSound() {
            soundEnabled = !soundEnabled;
            refreshArenaAudioVolume();
            const icon = document.getElementById('audioIcon');
            const label = document.getElementById('audioStatusLabel');
            if (icon) {
                icon.className = soundEnabled ? 'fa-solid fa-volume-high text-cyan-400' : 'fa-solid fa-volume-xmark text-slate-500';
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
