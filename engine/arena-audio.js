// v1.60 · Effects like the Mega Drive's sound chip, one by one as PolKent chose them in a panel: FM, PSG
// and 8-bit hits, written once as buffers and played dry. The music keeps its own instruments.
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
        let audioCtx = null, arenaMasterGain=null, arenaSfxGain=null, arenaSfxLevel=null, arenaMusicGain=null, arenaNoiseBuffer=null, arenaMusicDuck=null, arenaVoiceDuck=null, arenaMusicVerbSend=null, arenaWaves={};
        const arenaAudioVoices=new Set(),arenaAudioLast=new Map();
        // Old event names stay valid; ARENA_SOUND_PICK maps each to its sound.
        const ARENA_AUDIO_TYPES=new Set(['combo','hit','crit','clash','jump','doublejump','ko','charge','laser','spiral','thunder','vine','colossus','slash','slice','whirl','powerup','start','transition','victory','gift','hype','rankup','surprise','blocked','count','pickstep','picked']);
        // Busy sounds are spaced out so 128 fighters never turn into noise.
        const ARENA_AUDIO_SPACING={jump:.09,doublejump:.09,hit:.03,clash:.06,slice:.07};
        // Fixed pitch variation (no random calls): repeats never sound robotic and
        // the simulation's own random stream is never touched.
        const ARENA_AUDIO_VARIATION=[1,.96,1.05,.98,1.03,.94,1.06];
        let arenaAudioVariationStep=0;
        const ARENA_MUSIC_LEVEL=1.4;
        // v1.66 · The hits have their own volume. These three levels are the mix: with the factory volumes (music 60, effects 60,
        // narrator 50) nothing covers anything else. The sliders move each group from there.
        const ARENA_SFX_LEVEL=1.6667,ARENA_SPEECH_LEVEL=1.4;
        const arenaMidi=m=>440*2**((m-69)/12);
        function arenaAudioVary(){arenaAudioVariationStep=(arenaAudioVariationStep+1)%ARENA_AUDIO_VARIATION.length;return ARENA_AUDIO_VARIATION[arenaAudioVariationStep];}
        function arenaMusicVolume(){return Number.isFinite(Number(arenaRuntime.musicVolume))?Number(arenaRuntime.musicVolume):60;}
        function arenaSfxVolume(){return Number.isFinite(Number(arenaRuntime.sfxVolume))?Number(arenaRuntime.sfxVolume):60;}
        function refreshArenaAudioVolume(){
            if(arenaMasterGain)arenaMasterGain.gain.setValueAtTime(soundEnabled?arenaRuntime.masterVolume/100:0,audioCtx.currentTime);
            if(arenaSfxLevel)arenaSfxLevel.gain.setValueAtTime(ARENA_SFX_LEVEL*arenaSfxVolume()/100,audioCtx.currentTime);
            if(arenaMusicGain){arenaMusicGain.gain.cancelScheduledValues?.(audioCtx.currentTime);arenaMusicGain.gain.setValueAtTime(ARENA_MUSIC_LEVEL*arenaMusicVolume()/100,audioCtx.currentTime);}
        }

        function initAudio() {
            if (!audioCtx) {
                const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                if (AudioContextClass) {
                    audioCtx = new AudioContextClass();
                    let out=audioCtx.destination;
                    // A gentle compressor holds stacked hits together, and a true limiter behind it keeps every peak under full scale.
                    // Browsers raise what a compressor lets through; the gain after the limiter takes that back.
                    if(audioCtx.createDynamicsCompressor){const squeeze=(threshold,ratio,knee,attack,release)=>{const c=audioCtx.createDynamicsCompressor();for(const [key,value] of Object.entries({threshold,ratio,knee,attack,release}))if(c[key])c[key].value=value;return c;};
                        const trim=audioCtx.createGain(),wall=squeeze(-4,20,0,.001,.12),glue=squeeze(-14,4,30,.003,.25);trim.gain.value=.77;glue.connect(wall);wall.connect(trim);trim.connect(out);out=glue;}
                    arenaMasterGain=audioCtx.createGain();arenaMasterGain.connect(out);
                    // The chip's effects go straight to the volume: dry, as from the console.
                    arenaSfxGain=audioCtx.createGain();arenaSfxLevel=audioCtx.createGain();arenaSfxGain.connect(arenaSfxLevel);arenaSfxLevel.connect(arenaMasterGain);
                    arenaMusicGain=audioCtx.createGain();arenaMusicDuck=audioCtx.createGain();arenaVoiceDuck=audioCtx.createGain();arenaMusicGain.connect(arenaMusicDuck);arenaMusicDuck.connect(arenaVoiceDuck);arenaVoiceDuck.connect(arenaMasterGain);
                    arenaWaves=arenaMakeWaves();
                    // A darker generated hall (smoothed noise, no recordings): only the music goes through it.
                    if(audioCtx.createConvolver&&audioCtx.createBuffer){try{const len=Math.floor(audioCtx.sampleRate*1.3),ir=audioCtx.createBuffer(2,len,audioCtx.sampleRate);
                        for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);let seed=777+ch*31,lp=0;for(let i=0;i<len;i++){seed=(seed*1103515245+12345)&2147483647;lp+=((seed/1073741823-1)-lp)*.22;d[i]=lp*2.6*Math.pow(1-i/len,2.8);}}
                        const conv=audioCtx.createConvolver();conv.buffer=ir;conv.connect(arenaMasterGain);
                        arenaMusicVerbSend=audioCtx.createGain();arenaMusicVerbSend.gain.value=.2;arenaVoiceDuck.connect(arenaMusicVerbSend);arenaMusicVerbSend.connect(conv);}catch(e){arenaMusicVerbSend=null;}}
                    refreshArenaAudioVolume();
                    if(audioCtx.createConvolver&&audioCtx.sampleRate>0&&typeof setTimeout==='function')arenaHallReady(audioCtx.sampleRate,arenaSpeechRackOn);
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
        // Impacts in the last half second: past three, each new one is quieter. Hits that involve the player keep most of their weight.
        const ARENA_IMPACT_DUCK={hit:.78,crit:.55,slice:.4,clash:.65,blocked:.82};let arenaImpacts=[];
        // v1.60 · Effects in the style of the Mega Drive's sound chip, chosen one by one by PolKent. All
        // original and generated here: no recordings and no data from any game.
        //  fm  = a 4-operator FM channel (like the YM2612): algorithms, feedback and a 9-bit output
        //  sq  = the PSG's square tone, its volume in 2 dB steps;  nz = the PSG's noise register
        //  dac = an 8-bit, low-rate "recorded" hit, also generated here
        // Pitch and volume move 60 times a second, as on the console. Operator: [multiple, level, attack s,
        // decay (share of the length), sustain].
        const ARENA_CHIP_PATCH={
            punch:{al:4,fb:6,ops:[[1,.42,0,.35,0],[1,1,0,1,0],[3,.5,0,.14,0],[1,.8,0,.5,0]]},
            thud:{al:4,fb:3,ops:[[1,.16,0,.3,0],[1,1,0,1,0],[2,.2,0,.15,0],[2,.45,0,.35,0]]},
            blast:{al:1,fb:7,ops:[[15,1,0,.9,.4],[11,.9,0,.9,.3],[5,.8,0,1,.2],[1,1,0,1.1,0]]},
            clang:{al:4,fb:5,ops:[[2.41,.45,0,.8,.1],[1.52,1,0,1,0],[5.43,.3,0,.5,0],[3.86,.6,0,.6,0]]},
            blade:{al:4,fb:4,ops:[[1.41,.24,0,.9,.1],[4.2,.8,.004,1,0],[2.76,.16,0,.7,0],[6.3,.5,.004,.8,0]]},
            bell:{al:4,fb:0,ops:[[3.5,.13,0,.5,0],[1,1,0,1,0],[7,.06,0,.3,0],[2,.4,0,.7,0]]},
            epiano:{al:4,fb:2,ops:[[14,.06,0,.15,0],[1,1,0,1,0],[1,.14,0,.5,0],[1,.7,0,1,0]]},
            brass:{al:3,fb:5,ops:[[1,.13,.03,1.2,.6],[1,.08,.03,1.2,.5],[1,.1,.04,1.4,.6],[1,1,.015,1.7,.6]]},
            beam:{al:4,fb:7,ops:[[1,.26,.02,1.8,.6],[1,1,.02,1.8,.7],[1.01,.22,.02,1.8,.6],[2.02,.6,.02,1.8,.6]]},
            zap:{al:3,fb:7,ops:[[3,.6,0,.8,.2],[1,.4,0,.9,.2],[7,.35,0,.5,0],[1,1,0,1.2,.1]]},
            growl:{al:0,fb:7,ops:[[.5,.3,.02,1.5,.5],[1,.24,.02,1.5,.5],[.5,.22,.02,1.5,.5],[1,1,.02,1.6,.6]]},
            whirr:{al:5,fb:4,ops:[[2,.2,.02,1.6,.6],[1,1,.02,1.6,.6],[2,.5,.02,1.6,.5],[3,.3,.02,1.6,.4]]},
            wood:{al:4,fb:1,ops:[[2.3,.2,0,.2,0],[1,1,0,.6,0],[4.1,.12,0,.1,0],[1.5,.4,0,.3,0]]},
            choir:{al:4,fb:3,ops:[[1,.09,.06,2,.7],[1,1,.05,2,.7],[2,.06,.08,2,.7],[1.008,.8,.06,2,.7]]}
        };
        // Body f0 to f1, noise n through lp, body b, decay q.
        const ARENA_CHIP_DAC={
            kick:{f0:190,f1:48,n:.25,lp:.5,b:1,q:5},
            boom:{f0:120,f1:34,n:.5,lp:.16,b:1,q:4},
            smack:{f0:420,f1:110,n:1,lp:.55,b:.8,q:7},
            slap:{f0:700,f1:260,n:1,lp:.95,b:.35,q:8},
            rumble:{f0:70,f1:40,n:1,lp:.12,b:.5,q:3},
            crack:{f0:1200,f1:300,n:1,lp:1,b:.25,q:9},
            crowd:{crowd:1}
        };
        const ARENA_CHIP_RATE=44100;
        // Writes one sound sample by sample; it yields often so the work can be spread over many frames.
        function* arenaChipWrite({layers,tune=0,len=1,bright=1}){
            const FRAME=1/60,TAU=Math.PI*2,sr=ARENA_CHIP_RATE,st=x=>2**(x/12),key=st(tune),SLICE=2047;
            const list=layers.map(row=>{const last=row.at(-1),o=typeof last==='object'?last:{},k=row[0],[t,d,f,f1,v]=k==='fm'||k==='dac'?row.slice(2):row.slice(1);
                return{...o,kind:k,name:row[1],t:t*len,d:d*len,f,f1,v:k==='dac'?f:v,r:f1,sp:o.sp?o.sp*len:o.seq?4*len:0,a:o.a?o.a*len:0};});
            const out=new Float32Array(Math.ceil((Math.max(...list.map(L=>L.t+L.d))+.03)*sr));
            const pitch=(L,t)=>{const fr=Math.floor(t/FRAME)*FRAME,x=Math.min(1,fr/L.d);let f=L.f*Math.pow((L.f1||L.f)/L.f,x);
                if(L.seq){const i=Math.floor(fr/(L.sp*FRAME));f*=st(L.seq[Math.min(i,L.seq.length-1)]);}
                if(L.vib)f*=st(Math.sin(fr*TAU*L.vib[0])*L.vib[1]);return f*key;};
            const tail=(t,d)=>{const r=Math.min(.06,d*.2);return t>d-r?Math.max(0,(d-t)/r):1;};
            const step=x=>x<=.03?0:10**(-Math.round(-20*Math.log10(x)/2)*2/20);
            const psg=(L,t)=>{const fr=Math.floor(t/FRAME)*FRAME,x=fr/L.d,at=L.a?Math.min(1,(fr+FRAME)/L.a):1;return step(at*(L.hold?(x>.85?.4:1):Math.exp(-(L.q||3.5)*x)))*(L.trem&&Math.sin(fr*TAU*L.trem)<=0?.35:1);};
            for(const L of list){
                const n=Math.floor(L.d*sr),i0=Math.floor(L.t*sr);let next=0;
                if(L.kind==='fm'){
                    const P=ARENA_CHIP_PATCH[L.name],o=P.ops,ph=[0,0,0,0],inc=[0,0,0,0],e=[0,0,0,0],fb=P.fb?Math.PI*2**(P.fb-6):0,M=12.57*bright;let a=0,b=0;
                    const w=k=>ph[k]+=inc[k],s=(k,m)=>Math.sin(w(k)+m*M)*e[k];
                    for(let i=0;i<n&&i0+i<out.length;i++){const t=i/sr;if(!(i&SLICE))yield;
                        if(i>=next){next+=sr*FRAME;const f=pitch(L,t+1e-6);for(let k=0;k<4;k++)inc[k]=TAU*Math.min(f*o[k][0],sr*.45)/sr;}
                        if(!(i&15))for(let k=0;k<4;k++){const p=o[k];e[k]=p[1]*(p[2]&&t<p[2]?t/p[2]:p[4]+(1-p[4])*Math.exp(-6*(t-p[2])/(p[3]*L.d)));}
                        const s1=Math.sin(w(0)+(a+b)*.5*fb);b=a;a=s1*Math.min(1,e[0]*2);const o1=s1*e[0];let y;
                        switch(P.al){case 0:y=s(3,s(2,s(1,o1)));break;case 1:y=s(3,s(2,o1+s(1,0)));break;case 3:y=s(3,s(1,o1)+s(2,0));break;
                            case 5:y=(s(1,o1)+s(2,o1)+s(3,o1))*.6;break;default:y=(s(1,o1)+s(3,s(2,0)))*.6;}
                        y*=tail(t,L.d)*(L.trem?(Math.sin(t*TAU*L.trem)>0?1:.35):1)*(L.a&&t<L.a?t/L.a:1);out[i0+i]+=Math.round(y*255)/255*L.v;}
                }else if(L.kind==='dac'){
                    const K=ARENA_CHIP_DAC[L.name],rate=(L.r||9000)*key,count=Math.floor(L.d*rate),buf=new Float32Array(count+1),b=[0,0,0,0,0,0];let seed=4242,ph=0,lp=0;
                    const rnd=()=>{seed=(seed*1103515245+12345)&2147483647;return seed/1073741823-1;};
                    for(let i=0;i<count;i++){const x=i/count,t=i/rate;let y;if(!(i&SLICE))yield;
                        if(K.crowd){const h0=rnd();y=0;[[650,.6],[1150,.45],[2300,.3]].forEach(([fc,g],j)=>{const c=2*Math.sin(Math.PI*Math.min(.16,fc*(1+.1*Math.sin(t*TAU*(3+j*1.7)))/rate));b[j*2+1]+=c*b[j*2];b[j*2]+=c*(h0-b[j*2+1]-.5*b[j*2]);y+=b[j*2]*g;});y*=Math.min(1,x*5)*(1-x)**1.3*.8;}
                        else{ph+=TAU*(K.f0*(K.f1/K.f0)**Math.min(1,x*2.2))/rate;lp+=(rnd()-lp)*K.lp;y=Math.tanh((Math.sin(ph)*K.b+lp*K.n*Math.exp(-K.q*.6*x)*1.3)*Math.exp(-K.q*x)*1.3*1.3);}
                        buf[i]=Math.round(Math.max(-1,Math.min(1,y))*127)/127;}
                    for(let i=0;i<n&&i0+i<out.length;i++){if(!(i&SLICE))yield;out[i0+i]+=buf[Math.min(count-1,Math.floor(i/sr*rate))]*L.v*tail(i/sr,L.d);}
                }else{
                    let r=0x8000,ph=0,f=0,v=0;const noise=L.kind==='nz';
                    for(let i=0;i<n&&i0+i<out.length;i++){if(!(i&SLICE))yield;if(i>=next){next+=sr*FRAME;f=pitch(L,i/sr+1e-6);v=psg(L,i/sr+1e-6);}
                        const dt=f/sr;ph+=dt;let y;
                        if(noise){let sum=0,c=0;while(ph>=1){ph-=1;r=(r>>1)|(((r&1)^((r>>3)&1))<<15);sum+=r&1?1:-1;c++;}y=c>1?sum/c:(r&1?1:-1);}
                        else{if(ph>=1)ph-=1;const edge=x=>x<dt?(x/=dt,x+x-x*x-1):x>1-dt?(x=(x-1)/dt,x*x+x+x+1):0;y=(ph<.5?1:-1)+edge(ph)-edge((ph+.5)%1);}
                        out[i0+i]+=y*v*.5*L.v*tail(i/sr,L.d);}
                }
            }
            // The console's own soft output filter.
            const c=1-Math.exp(-TAU*Math.min(16000,5200*bright)/sr),h=Math.exp(-TAU*25/sr);let y=0,x0=0,z0=0;
            for(let i=0;i<out.length;i++){if(!(i&SLICE))yield;y+=c*(out[i]-y);const z=y-x0+h*z0;x0=y;z0=z;out[i]=Math.tanh(z*.8);}
            return out;
        }
        // Each sound with the tone (semitones), length and brightness PolKent set; v is its loudness: as in his panel until
        // v1.66, when he asked for a balanced game (the bell and the count came down; quiet powers and gifts came up).
        const ARENA_CHIP_SOUNDS={
            // Cursor del mini selector: un paso por cada cuadrito (v1.80: PolKent los pidió 9 tonos más graves y con la mitad de brillo)
            paso:{v:0.27,tune:-18,len:1,bright:0.25,layers:[['sq',0,0.045,880,840,0.7],['dac','slap',0,0.03,0.5,9000]]},
            // Se queda con su luchador
            elegido:{v:0.29,tune:-18,len:1,bright:0.25,layers:[['dac','kick',0,0.12,0.8,9000],['fm','brass',0,0.12,554.37,0,0.55],['fm','brass',0.1,0.5,830.61,0,0.6],['sq',0.1,0.4,1108.73,1108.73,0.25]]},
            // Golpe de chip
            golpe:{v:0.517,tune:-9,len:1,bright:0.5,layers:[['sq',0,0.09,520,90,0.9],['nz',0,0.07,6991,1748,0.8]]},
            // Golpe que sube
            racha:{v:1.076,tune:-9,len:1,bright:0.5,layers:[['fm','zap',0,0.12,150,420,0.7],['dac','slap',0,0.07,0.8,10000]]},
            // Caída de chip
            fuerte:{v:0.788,tune:-9,len:1,bright:0.5,layers:[['sq',0,0.32,480,45,0.7,{q:2}],['nz',0,0.26,6991,900,0.8],['fm','thud',0,0.25,150,40,0.6]]},
            // Golpe con eco
            critico:{v:1.059,tune:-9,len:1,bright:0.5,layers:[['fm','punch',0,0.2,190,50,0.9],['dac','smack',0,0.1,0.8,9000],['fm','punch',0.11,0.2,190,50,0.45],['dac','smack',0.11,0.1,0.36,9000],['fm','punch',0.22,0.2,190,50,0.225],['dac','smack',0.22,0.1,0.162,9000]]},
            // Aceros
            choque:{v:0.656,tune:-9,len:1,bright:0.5,layers:[['fm','clang',0,0.3,520,510,0.7],['fm','blade',0,0.35,470,460,0.4],['nz',0,0.03,6991,0,0.5]]},
            // Placa
            bloqueo:{v:0.947,tune:-9,len:1,bright:0.5,layers:[['fm','clang',0,0.12,300,280,0.7],['dac','smack',0,0.05,0.5,8000]]},
            // Impulso
            salto:{v:0.338,tune:-9,len:1,bright:0.5,layers:[['dac','kick',0,0.06,0.7,10000],['nz',0.02,0.13,3000,8000,0.5,{q:3}]]},
            // Aire agudo
            doble:{v:0.351,tune:-9,len:1,bright:0.5,layers:[['nz',0,0.15,5000,14000,0.7,{a:0.04,q:3}]]},
            // Energía que sube
            carga:{v:0.26,tune:-9,len:1,bright:0.5,layers:[['fm','beam',0,0.7,90,420,0.7,{a:0.1}],['fm','whirr',0.1,0.6,180,840,0.4,{trem:20}]]},
            // Rayo grueso
            guerrero:{v:0.617,tune:-9,len:1,bright:0.5,layers:[['dac','boom',0,0.3,0.9,8000],['fm','beam',0,1.1,110,82,0.8],['fm','growl',0,1.05,165,110,0.5],['nz',0,0.9,6991,2500,0.35,{q:1.6}]]},
            // Remolino de aire
            shinobi:{v:0.429,tune:-9,len:1,bright:0.5,layers:[['nz',0,0.6,1500,6500,0.8,{hold:1,vib:[9,9]}],['fm','thud',0.58,0.25,260,60,1],['dac','slap',0.58,0.08,0.7,9000]]},
            // Terremoto
            titan:{v:0.738,tune:-9,len:1,bright:1,layers:[['dac','boom',0,0.6,1,6000],['fm','punch',0,0.6,130,28,1],['fm','blast',0.03,0.95,50,30,0.5,{trem:13}],['dac','rumble',0.1,0.9,0.8,7000]]},
            // Relámpago
            rayo:{v:0.903,tune:-9,len:0.7,bright:0.5,layers:[['dac','crack',0,0.09,1,12000],['nz',0,0.35,13982,3000,0.8,{trem:26,q:2.5}],['fm','blast',0.04,0.9,140,35,0.7],['dac','rumble',0.08,1.1,0.9,8000]]},
            // Raíces
            espiritu:{v:0.798,tune:-9,len:1,bright:0.5,layers:[['fm','wood',0,0.12,150,110,0.8],['fm','wood',0.06,0.12,188,148,0.8],['fm','wood',0.11,0.12,226,186,0.8],['fm','wood',0.16,0.12,264,224,0.8],['fm','wood',0.2,0.12,302,262,0.8],['fm','wood',0.24,0.12,340,300,0.8],['fm','wood',0.29,0.12,378,338,0.8],['dac','rumble',0,0.4,0.6,8000]]},
            // Onda cortante
            bushido:{v:0.628,tune:-9,len:1.5,bright:0.5,layers:[['fm','zap',0,0.5,1100,220,0.6],['nz',0,0.5,9000,2200,0.6,{q:2}],['fm','blade',0,0.3,420,400,0.4]]},
            // Corte de chip
            corte:{v:0.748,tune:-9,len:1,bright:0.5,layers:[['nz',0,0.28,13982,1748,1,{q:3}],['sq',0.02,0.3,700,50,0.7,{q:2.5}]]},
            // Lluvia de tajos
            corteultra:{v:0.671,tune:-9,len:1,bright:0.5,layers:[['nz',0,0.06,13982,5000,0.7],['fm','blade',0,0.13,460,440,0.5],['nz',0.06,0.06,13982,5000,0.7],['fm','blade',0.06,0.13,530,510,0.5],['nz',0.12,0.06,13982,5000,0.7],['fm','blade',0.12,0.13,600,580,0.5],['nz',0.18,0.06,13982,5000,0.7],['fm','blade',0.18,0.13,670,650,0.5],['nz',0.24,0.06,13982,5000,0.7],['fm','blade',0.24,0.13,740,720,0.5],['dac','boom',0.33,0.6,1,6500],['fm','punch',0.33,0.55,160,30,1]]},
            // Vueltas de acero
            guardian:{v:0.499,tune:-9,len:1,bright:0.5,layers:[['nz',0,0.17,3000,12000,0.7,{a:0.09,q:1.8}],['fm','blade',0.06,0.2,330,350,0.45],['nz',0.19,0.17,3800,12000,0.7,{a:0.09,q:1.8}],['fm','blade',0.25,0.2,380,400,0.45],['nz',0.37,0.17,4600,12000,0.7,{a:0.09,q:1.8}],['fm','blade',0.43,0.2,430,450,0.45],['fm','punch',0.42,0.28,170,55,0.7]]},
            // Despertar
            ultra:{v:0.257,tune:-9,len:1,bright:0.5,layers:[['dac','boom',0,0.4,1,7000],['fm','beam',0.05,0.75,70,560,0.6,{a:0.3}],['nz',0.05,0.75,2000,12000,0.35,{hold:1,a:0.6}],['fm','brass',0.8,1,138.5913,0,0.4472],['fm','brass',0.8,1,207.6523,0,0.4472],['fm','brass',0.8,1,277.1826,0,0.4472],['fm','brass',0.8,1,329.6276,0,0.4472],['fm','brass',0.8,1,415.3047,0,0.4472],['dac','kick',0.8,0.25,1,7500]]},
            // Eco final
            ko:{v:1.012,tune:-9,len:1,bright:0.5,layers:[['fm','punch',0,0.35,170,40,1],['dac','smack',0,0.16,0.9,7500],['fm','punch',0.18,0.35,170,40,0.55],['dac','smack',0.18,0.16,0.45,7500],['fm','punch',0.36,0.35,170,40,0.3025],['dac','smack',0.36,0.16,0.225,7500],['fm','punch',0.54,0.35,170,40,0.1664],['dac','smack',0.54,0.16,0.1125,7500]]},
            // Cohete
            vuela:{v:0.486,tune:-9,len:1,bright:0.5,layers:[['fm','blast',0,0.3,200,60,0.8],['fm','growl',0.05,0.8,80,420,0.8],['nz',0.05,0.8,2000,12000,0.5,{hold:1}],['dac','boom',0.85,0.6,0.9,7000]]},
            // Final de chip
            noqueado:{v:0.937,tune:-8,len:1,bright:0.5,layers:[['sq',0,0.5,900,60,0.7,{q:1.5}],['nz',0,0.15,6991,2000,0.9],['nz',0.5,0.3,1748,600,1]]},
            // Pantalla rota
            ultrako:{v:0.534,tune:-9,len:1,bright:0.5,layers:[['dac','smack',0,0.15,1,7000],['fm','punch',0,0.55,190,30,1],['nz',0.6,0.4,13982,5000,0.6,{q:3}],['fm','bell',0.6,0.25,1500,0,0.35],['fm','bell',0.635,0.25,2177,0,0.35],['fm','bell',0.67,0.25,2854,0,0.35],['fm','bell',0.705,0.25,1631,0,0.35],['fm','bell',0.74,0.25,2308,0,0.35],['fm','bell',0.775,0.25,2985,0,0.35],['fm','bell',0.81,0.25,1762,0,0.35],['dac','boom',0.97,0.8,1,6000],['fm','blast',0.97,0.9,90,26,0.8],['fm','brass',0.98,1.5,138.5913,0,0.5],['fm','brass',0.98,1.5,207.6523,0,0.5],['fm','brass',0.98,1.5,277.1826,0,0.5],['fm','brass',0.98,1.5,415.3047,0,0.5],['dac','crowd',1.1,2.1,1,9000]]},
            // Reloj
            cuenta:{v:1.893,tune:-9,len:1,bright:0.5,layers:[['fm','wood',0,0.12,900,860,1],['nz',0,0.02,13982,0,0.5]]},
            // Campana de ring
            inicio:{v:0.577,tune:-9,len:1,bright:0.5,layers:[['fm','clang',0,0.35,620,0,0.8],['fm','clang',0.2,1.1,620,0,0.8],['dac','crowd',0.25,1.4,0.9,9000]]},
            // Barrido y golpe
            cambio:{v:0.565,tune:-9,len:1,bright:0.5,layers:[['nz',0,0.62,1200,13000,0.6,{hold:1,a:0.5}],['fm','beam',0,0.62,80,480,0.6,{a:0.4}],['dac','boom',0.62,0.6,1,6500],['fm','punch',0.62,0.5,140,30,1]]},
            // Leyenda
            victoria:{v:0.347,tune:-9,len:1,bright:0.5,layers:[['fm','choir',0,0.45,277.1826,0,0.6],['fm','brass',0,0.42,138.5913,0,0.5],['fm','choir',0.4,0.45,415.3047,0,0.6],['fm','brass',0.4,0.42,207.6523,0,0.5],['fm','choir',0.8,0.45,554.3653,0,0.6],['fm','brass',0.8,0.42,277.1826,0,0.5],['fm','choir',1.2,1.8,277.1826,0,0.5367],['fm','choir',1.2,1.8,415.3047,0,0.5367],['fm','choir',1.2,1.8,554.3653,0,0.5367],['fm','choir',1.2,1.8,698.4565,0,0.5367],['fm','choir',1.2,1.8,830.6094,0,0.5367],['dac','boom',1.2,0.6,0.8,7000]]},
            // Mejora
            entrada:{v:0.295,tune:-9,len:1,bright:0.5,layers:[['sq',0,0.35,440,0,0.6,{seq:[0,4,7,12,16,19,24],sp:3,q:1.5}],['fm','whirr',0,0.3,220,660,0.3]]},
            // Vida extra
            regalo:{v:0.299,tune:-9,len:1,bright:0.5,layers:[['sq',0,0.1,830.6094,0,0.5,{q:2}],['sq',0.08,0.1,987.7666,0,0.5,{q:2}],['sq',0.16,0.1,1244.5079,0,0.5,{q:2}],['sq',0.24,0.1,1108.7305,0,0.5,{q:2}],['sq',0.32,0.1,1661.2188,0,0.5,{q:2}],['fm','epiano',0,0.25,415.3047,0,0.7],['fm','epiano',0.08,0.25,493.8833,0,0.7],['fm','epiano',0.16,0.25,622.254,0,0.7],['fm','epiano',0.24,0.25,554.3653,0,0.7],['fm','epiano',0.32,0.25,830.6094,0,0.7]]},
            // Ascenso
            rango:{v:0.383,tune:-9,len:1,bright:0.5,layers:[['fm','whirr',0,0.35,260,1040,0.6],['fm','bell',0.32,0.6,1108.7305,0,0.6],['fm','bell',0.4,0.6,1661.2188,0,0.6]]},
            // Caja sorpresa
            sorpresa:{v:0.251,tune:-9,len:1,bright:1,layers:[['sq',0,0.17,500,1500,0.5,{hold:1,vib:[20,1]}],['dac','slap',0.17,0.06,0.8,10000],['fm','bell',0.2,0.45,1108.7305,0,0.6],['fm','bell',0.26,0.45,1396.9129,0,0.6],['fm','bell',0.32,0.45,1661.2188,0,0.6]]}
        };
        // The count sounds five semitones higher on "one".
        for(const [id,up] of [['cuenta1',0],['cuenta2',-5],['cuenta3',-5]])ARENA_CHIP_SOUNDS[id]={...ARENA_CHIP_SOUNDS.cuenta,tune:ARENA_CHIP_SOUNDS.cuenta.tune+up};
        delete ARENA_CHIP_SOUNDS.cuenta;
        // Which sound an event plays, and when it dips the music (seconds from its start).
        const ARENA_SOUND_PICK={hit:o=>o.heavy?'fuerte':(Number(o.combo)||0)>=3?'racha':'golpe',combo:()=>'fuerte',crit:()=>'critico',clash:()=>'choque',blocked:()=>'bloqueo',jump:()=>'salto',doublejump:()=>'doble',
            charge:()=>'carga',laser:()=>'guerrero',spiral:()=>'shinobi',colossus:()=>'titan',thunder:()=>'rayo',vine:()=>'espiritu',slash:()=>'bushido',slice:o=>o.heavy?'corteultra':'corte',whirl:()=>'guardian',hype:()=>'ultra',
            ko:o=>o.ultra?'ultrako':o.style==='smash'?'vuela':o.style==='ko'?'noqueado':'ko',count:o=>'cuenta'+Math.max(1,Math.min(3,Number(o.n)||1)),start:()=>'inicio',transition:()=>'cambio',victory:()=>'victoria',
            powerup:()=>'entrada',gift:()=>'regalo',rankup:()=>'rango',surprise:()=>'sorpresa',pickstep:()=>'paso',picked:()=>'elegido'};
        const ARENA_SOUND_DIP={laser:0,spiral:.58,thunder:0,slash:0,whirl:0,colossus:0,start:0,transition:.62,victory:0,hype:0};
        const arenaChipDone=new Map(),arenaChipBuffers=new Map();let arenaChipJob=null;
        function arenaChipData(id){
            let data=arenaChipDone.get(id);if(data)return data;
            // Asked for before its turn: finish it now, from where the background work left it.
            const job=arenaChipJob?.id===id?arenaChipJob.work:arenaChipWrite(ARENA_CHIP_SOUNDS[id]);if(arenaChipJob?.id===id)arenaChipJob=null;
            let r;do r=job.next();while(!r.done);arenaChipDone.set(id,r.value);return r.value;
        }
        function arenaChipBuffer(id){
            let buffer=arenaChipBuffers.get(id);if(buffer)return buffer;const data=arenaChipData(id);
            buffer=audioCtx.createBuffer(1,data.length,ARENA_CHIP_RATE);buffer.getChannelData(0).set(data);arenaChipBuffers.set(id,buffer);arenaChipDone.set(id,data);return buffer;
        }
        // Prepares every sound a few milliseconds at a time, so the first blow of a fight never waits.
        const ARENA_CHIP_ORDER=['inicio','golpe','racha','salto','bloqueo','carga'];
        function arenaChipPrepare(budget=4){
            const now=()=>typeof performance!=='undefined'?performance.now():Date.now(),end=now()+budget;
            while(now()<end){
                if(!arenaChipJob){const id=[...ARENA_CHIP_ORDER,...Object.keys(ARENA_CHIP_SOUNDS)].find(k=>!arenaChipDone.has(k));if(!id)return true;arenaChipJob={id,work:arenaChipWrite(ARENA_CHIP_SOUNDS[id])};}
                const r=arenaChipJob.work.next();if(r.done){arenaChipDone.set(arenaChipJob.id,r.value);arenaChipJob=null;}
            }
            return false;
        }
        // v1.62 · In a background thread when the browser has one: a phone spent a good part of its first fight on this.
        function arenaChipBackground(giveUp){
            if(typeof Worker!=='function'||typeof Blob!=='function'||typeof URL==='undefined'||!URL.createObjectURL)return false;
            try{
                const ids=[...new Set([...ARENA_CHIP_ORDER,...Object.keys(ARENA_CHIP_SOUNDS)])].filter(id=>!arenaChipDone.has(id));let left=ids.length;
                const code=`const ARENA_CHIP_PATCH=${JSON.stringify(ARENA_CHIP_PATCH)},ARENA_CHIP_DAC=${JSON.stringify(ARENA_CHIP_DAC)},ARENA_CHIP_RATE=${ARENA_CHIP_RATE};${arenaChipWrite.toString()}
onmessage=e=>{for(const [id,sound] of e.data){const work=arenaChipWrite(sound);let r;do r=work.next();while(!r.done);postMessage([id,r.value],[r.value.buffer]);}};`;
                const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'})),worker=new Worker(url);URL.revokeObjectURL(url);
                worker.onmessage=e=>{const [id,data]=e.data;if(!arenaChipDone.has(id))arenaChipDone.set(id,data);if(!--left)worker.terminate();};
                worker.onerror=()=>{worker.terminate();giveUp();};
                worker.postMessage(ids.map(id=>[id,ARENA_CHIP_SOUNDS[id]]));return true;
            }catch{return false;}
        }
        if(typeof window!=='undefined'&&typeof window.requestAnimationFrame==='function'&&typeof setTimeout==='function'){const turn=()=>{if(!arenaChipPrepare())setTimeout(turn,16);};setTimeout(()=>{if(!arenaChipBackground(turn))turn();},600);}
        // One sound is one buffer. Repeated blows move a hair in pitch so they never sound robotic, and a
        // streak sits a little lower with each hit.
        function arenaChipPlay(voice,type,t,o){
            if(!audioCtx.createBufferSource||!audioCtx.createBuffer)return;const id=ARENA_SOUND_PICK[type](o),src=audioCtx.createBufferSource(),gain=audioCtx.createGain();
            src.buffer=arenaChipBuffer(id);if(src.playbackRate)src.playbackRate.value=(type==='hit'||type==='clash'?arenaAudioVary()**.5:1)*(id==='racha'?1-.012*Math.min(4,o.combo-3):1);
            gain.gain.value=ARENA_CHIP_SOUNDS[id].v;src.connect(gain);const extra=[gain];arenaPan(voice,gain,Math.max(-1,Math.min(1,Number(o.pan)||0))*.5,extra);
            if(type in ARENA_SOUND_DIP)arenaDuckMusic(t+ARENA_SOUND_DIP[type]);src.start(t);arenaTrack(voice,src,...extra);
        }

        function playSound(type,options) {
            arenaLink.noted('playSound', arguments);
            if (!soundEnabled||!ARENA_AUDIO_TYPES.has(type)||arenaRuntime.masterVolume===0||arenaSfxVolume()===0) return;
            try {
                initAudio();
                if (!audioCtx) return;
                const now = audioCtx.currentTime;
                if(now-(arenaAudioLast.get(type)??-Infinity)<(ARENA_AUDIO_SPACING[type]??.03))return;
                if(arenaAudioVoices.size>=16){if(type!=='victory'&&type!=='transition'&&type!=='ko'&&type!=='slice')return;const oldest=[...arenaAudioVoices].find(v=>v.type!=='victory');if(!oldest)return;oldest.stop();}
                arenaAudioLast.set(type,now);
                let dest=arenaSfxGain,o=options||{};
                if(ARENA_IMPACT_DUCK[type]){arenaImpacts=arenaImpacts.filter(x=>now-x<.5);arenaImpacts.push(now);const n=arenaImpacts.length;let g=n>3?Math.max(.25,(n-2)**-.75):1;
                    if(o.focus)g=Math.max(g,.85);if(g<1){dest=audioCtx.createGain();dest.gain.value=g;dest.connect(arenaSfxGain);}
                    arenaDuckHit(now+.01,1-(1-ARENA_IMPACT_DUCK[type]*(o.heavy?.5:1))*g,o.heavy?.3:.08);}
                const voice=createArenaVoice(type,dest);if(dest!==arenaSfxGain)voice.nodes.push(dest);arenaAudioVoices.add(voice);
                arenaChipPlay(voice,type,now+.01,o);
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
        const ARENA_MUSIC_TRACKS=Object.freeze({lobby:{from:0,to:36,loop:0,soft:1},combat:{from:36,to:68,loop:36,soft:1.3},final:{from:36,to:68,loop:36,soft:1.3,add:'qf'}});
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
            const wanted=arenaLink.hush()?null:state==='LOBBY'?'lobby':state==='COMBAT'?(mode==='1v1'?'final':'combat'):null;
            if(wanted&&!audioCtx&&soundEnabled&&arenaRuntime.masterVolume>0&&arenaMusicVolume()>0)initAudio();
            setArenaMusic(wanted);
        }

        // Browsers start sound only after a click or key press; the first one wakes the music.
        for(const name of ['pointerdown','keydown'])window.addEventListener?.(name,()=>{if(audioCtx&&audioCtx.state==='suspended')Promise.resolve(audioCtx.resume()).catch(()=>{});},{passive:true});

        // v1.14 · The narrator's voice. It speaks through the game's own volume; meanwhile music and hits step back.
        let arenaSpeechStop=null;
        function arenaSpeechDuck(on){
            if(!audioCtx)return;const t=audioCtx.currentTime;
            for(const [node,level] of [[arenaVoiceDuck,.4],[arenaSfxGain,.4]]){const g=node?.gain;if(!g)continue;g.cancelScheduledValues?.(t);if(g.setTargetAtTime)g.setTargetAtTime(on?level:1,t,on?.05:.25);else g.value=on?level:1;}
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
        // v1.97 · The echo of the arena is a long sum: it is done in small pieces from the first touch, so the first phrase of the
        // narrator does not stop the fight. If he speaks before it is ready, the hall joins in as soon as it is.
        const arenaHall={rate:0,work:null,tail:null,waiting:[]};
        function* arenaHallWork(rate){
            const len=Math.floor(rate*2.6),tail=[new Float32Array(len),new Float32Array(len)];
            for(let ch=0;ch<2;ch++){const d=tail[ch],pre=Math.floor(rate*(.045+ch*.007));let seed=4242+ch*97,lp=0;
                for(let i=pre;i<len;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;lp+=(seed/2147483648-lp)*.3;d[i]=lp*Math.pow(1-(i-pre)/(len-pre),3.2);if(!(i&4095))yield;}}
            arenaHall.tail=tail;
        }
        function arenaHallAhead(rate){
            if(arenaHall.rate===rate)return;
            arenaHall.rate=rate;arenaHall.tail=null;const work=arenaHall.work=arenaHallWork(rate);
            const step=()=>{if(arenaHall.work!==work)return;if(work.next().done){for(const use of arenaHall.waiting.splice(0))use(arenaHall.tail);return;}setTimeout(step,12);};setTimeout(step,12);
        }
        function arenaHallReady(rate,use){arenaHallAhead(rate);if(arenaHall.tail)use(arenaHall.tail);else arenaHall.waiting.push(use);}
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
            const hall=ctx.createConvolver();chain(wet,hall,gain(.42),out);
            arenaHallReady(ctx.sampleRate,tail=>{for(let ch=0;ch<2;ch++)ir.getChannelData(ch).set(tail[ch]);hall.buffer=ir;});
            const ramp=(param,value,now)=>{if(now||!param.setTargetAtTime)param.value=value;else{param.cancelScheduledValues(ctx.currentTime);param.setTargetAtTime(value,ctx.currentTime,.03);}};
            return {input,level:out.gain,set(fx,now=false){ramp(clean.gain,fx.mega?0:1,now);ramp(horn.gain,fx.mega?1:0,now);ramp(send.gain,fx.echo?1:0,now);}};
        }
        const ARENA_SPEECH_HORN=.2;
        // Where a phrase goes in: the rack, or straight to the game's volume where the browser cannot build it. The narrator's
        // volume comes after the rack: a quiet narrator has the same megaphone as a loud one.
        // The browser stops for a moment when it takes in the echo, so that happens in the menu, not at his first phrase.
        function arenaSpeechRackOn(){
            if(!arenaSpeechFx&&audioCtx.createConvolver&&audioCtx.createWaveShaper&&audioCtx.createDelay)try{arenaSpeechFx=arenaSpeechRack(audioCtx,arenaMasterGain);arenaSpeechFx.set(ARENA_SPEECH_FX,true);}catch(_e){arenaSpeechFx=null;}
        }
        function arenaSpeechOut(gain,volume){
            arenaSpeechRackOn();
            volume*=ARENA_SPEECH_LEVEL;gain.gain.value=arenaSpeechFx?1:volume;if(arenaSpeechFx)arenaSpeechFx.level.value=volume;gain.connect(arenaSpeechFx?.input||arenaMasterGain);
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
                line.volume=Math.max(0,Math.min(1,volume*ARENA_SPEECH_LEVEL*arenaRuntime.masterVolume/100));[line.rate,line.pitch]=ARENA_SPEECH_MOODS[mood]||ARENA_SPEECH_MOODS.calm;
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
