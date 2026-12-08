// Rendering helpers never consume combat RNG or mutate the simulation.
(function(root){
    'use strict';
    function intersects(bounds,x,y,margin=0){return !bounds||(x+margin>=bounds.left&&x-margin<=bounds.right&&y+margin>=bounds.top&&y-margin<=bounds.bottom);}
    // Conservative camera culling for transient power effects. Wide beams and
    // vertical pillars may cross the viewport from outside its bounds.
    function effectVisible(effect,bounds,x=effect.x,y=effect.y){
        if(!bounds)return true;
        switch(effect.type){
        case 'rasengan': return intersects(bounds,x,y,70);
        case 'titanQuake': return x+220>=bounds.left&&x-220<=bounds.right&&y+40>=bounds.top&&y-40<=bounds.bottom;
        case 'doubleJump': return intersects(bounds,x,y,55);
        case 'thornVine': return intersects(bounds,x,y,90);
        case 'kamehameha':
            if(effect.dirY)return x+75>=bounds.left && x-75<=bounds.right
                && (effect.dirY<0 ? y>=bounds.top-75 : y<=bounds.bottom+75);
            return y+75>=bounds.top && y-75<=bounds.bottom
                && (effect.dir===1 ? x<=bounds.right+75 : x>=bounds.left-75);
        case 'lightning':
            return x+32>=bounds.left && x-32<=bounds.right && y>=bounds.top-32;
        case 'ringOutPillar':
            return x+60>=bounds.left && x-60<=bounds.right && y>=bounds.top-30;
        default: return true; // Preserve unknown and future effect types.
        }
    }

    // Class-specific fighter art, drawn once into cached sprites (and into lobby portraits).
    // Coordinates are relative to the body centre; r is the body radius. Pure drawing, no RNG.
    function shade(hex,amount){
        const n=parseInt(String(hex).replace('#','').slice(0,6),16);if(!Number.isFinite(n))return hex;
        const c=[n>>16&255,n>>8&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(amount<0?v*(1+amount):v+(255-v)*amount))));
        return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
    }
    function drawFighterArt(ctx,{r=17.5,archetype='kame',color='#3de0ff',secondary,headband='#f43f5e',facing=1,hurt=false,streamer=false,lite=false}={}){
        const ink='#0a0f1f',dark=shade(color,-.55),deep=streamer||!secondary?shade(color,-.35):secondary,f=facing<0?-1:1;
        // lite skips gradients; lite:'crowd' also drops small face strokes so 100+ fighters stay cheap.
        // lite:'min' (very large crowds) keeps only body, headband and eyes, like the classic token.
        const crowd=lite==='crowd'||lite==='min',min=lite==='min';
        ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
        const outline=(w=2.4)=>{ctx.lineWidth=w;ctx.strokeStyle=streamer?'#ffffff':ink;ctx.stroke();};
        // Back layer: features that sit behind the head.
        if(min){}else if(archetype==='titan'){
            for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*r*.62,-r*.55);ctx.quadraticCurveTo(side*r*1.45,-r*.75,side*r*1.32,-r*1.42);ctx.quadraticCurveTo(side*r*1.05,-r*.95,side*r*.3,-r*.8);ctx.closePath();ctx.fillStyle=hurt?'#ffffff':'#f3e3c3';ctx.fill();outline(2);}
        }else if(archetype==='esmeralda'){
            for(const [dx,rot] of [[-.18,-.7],[.2,.55]]){ctx.save();ctx.translate(dx*r,-r*1.0);ctx.rotate(rot);ctx.beginPath();ctx.ellipse(0,-r*.32,r*.2,r*.42,0,0,Math.PI*2);ctx.fillStyle=hurt?'#ffffff':'#86efac';ctx.fill();outline(1.8);ctx.restore();}
            ctx.beginPath();ctx.moveTo(0,-r*.95);ctx.lineTo(0,-r*.62);ctx.lineWidth=2.2;ctx.strokeStyle='#14532d';ctx.stroke();
        }
        // Body: shaded sphere with rim light.
        let fill=hurt?'#ffffff':color;
        if(!lite){const g=ctx.createRadialGradient(-r*.38,-r*.45,r*.15,0,0,r*1.05);
            if(hurt){g.addColorStop(0,'#ffffff');g.addColorStop(1,'#e8eefc');}
            else{g.addColorStop(0,shade(color,.35));g.addColorStop(.55,color);g.addColorStop(1,deep);}fill=g;}
        ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();outline(streamer?3:2.6);
        if(!lite){ctx.beginPath();ctx.arc(0,0,r*.82,Math.PI*1.08,Math.PI*1.42);ctx.lineWidth=2.2;ctx.strokeStyle='rgba(255,255,255,.55)';ctx.stroke();}
        // Class face details.
        if(crowd){}else if(archetype==='ninja'){
            ctx.beginPath();ctx.arc(0,0,r*.97,Math.PI*.02,Math.PI*.98);ctx.closePath();ctx.fillStyle=hurt?'#f1f5ff':'#1c1036';ctx.fill();
            ctx.beginPath();ctx.moveTo(-r*.96,r*.02);ctx.lineTo(r*.96,r*.02);ctx.lineWidth=1.4;ctx.strokeStyle='#5b3f99';ctx.stroke();
        }else if(archetype==='titan'){
            ctx.beginPath();ctx.moveTo(-r*.7,-r*.42);ctx.quadraticCurveTo(0,-r*.62,r*.7,-r*.42);ctx.lineWidth=3;ctx.strokeStyle=hurt?'#cbd5e1':dark;ctx.stroke();
            ctx.beginPath();ctx.arc(0,r*.5,r*.5,Math.PI*.15,Math.PI*.85);ctx.lineWidth=2;ctx.strokeStyle=hurt?'#cbd5e1':dark;ctx.stroke();
        }else if(archetype==='trueno'){
            for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*r*.55,r*.28);ctx.lineTo(side*r*.75,r*.42);ctx.lineTo(side*r*.6,r*.48);ctx.lineTo(side*r*.82,r*.64);ctx.lineWidth=1.6;ctx.strokeStyle='#b45309';ctx.stroke();}
        }else if(archetype==='esmeralda'){
            for(const side of [-1,1]){ctx.beginPath();ctx.arc(side*r*.52+f*r*.2,r*.32,r*.12,0,Math.PI*2);ctx.fillStyle='rgba(255,170,190,.55)';ctx.fill();}
        }
        // Front hair and crests sit on the head, under the headband.
        if(min){}else if(archetype==='kame'){
            const pts=[[-1.02,-.62],[-.72,-.72],[-.82,-1.22],[-.38,-.92],[-.16,-1.52],[.16,-.98],[.52,-1.42],[.6,-.86],[1.04,-.98],[.98,-.3]];
            ctx.beginPath();ctx.moveTo(-r*.98,-r*.3);for(const [x,y] of pts)ctx.lineTo(x*r*f,y*r);ctx.closePath();
            ctx.fillStyle=hurt?'#e2e8f0':'#1b2a6b';ctx.fill();outline(2.2);
            if(!crowd){ctx.beginPath();ctx.moveTo(-r*.45*f,-r*.78);ctx.lineTo(-r*.2*f,-r*1.15);ctx.moveTo(r*.25*f,-r*.8);ctx.lineTo(r*.45*f,-r*1.12);ctx.lineWidth=1.6;ctx.strokeStyle='rgba(160,190,255,.6)';ctx.stroke();}
        }else if(archetype==='trueno'){
            ctx.beginPath();ctx.moveTo(-r*.42*f,-r*.42);ctx.lineTo(r*.05*f,-r*1.62);ctx.lineTo(-r*.02*f,-r*1.0);ctx.lineTo(r*.55*f,-r*1.32);ctx.lineTo(r*.22*f,-r*.42);ctx.closePath();
            ctx.fillStyle=hurt?'#ffffff':'#fffbe0';ctx.fill();outline(2.2);
            if(!crowd){ctx.beginPath();ctx.moveTo(-r*.12*f,-r*.6);ctx.lineTo(r*.04*f,-r*1.25);ctx.lineWidth=1.4;ctx.strokeStyle='#f59e0b';ctx.stroke();}
        }
        // Headband across the forehead.
        ctx.beginPath();ctx.moveTo(-r*.93,-r*.34);ctx.quadraticCurveTo(0,-r*.48,r*.93,-r*.34);ctx.lineWidth=r*.26;ctx.strokeStyle=headband;ctx.stroke();
        if(!crowd){ctx.beginPath();ctx.moveTo(-r*.93,-r*.34);ctx.quadraticCurveTo(0,-r*.48,r*.93,-r*.34);ctx.lineWidth=1;ctx.strokeStyle='rgba(255,255,255,.45)';ctx.stroke();}
        // Eyes: white sclera, pupils looking where the fighter faces, brows by class.
        const ex=f*r*.3,ey=-r*.02,eyeR=r*(archetype==='esmeralda'?.2:.17);
        for(const side of [-1,1]){
            const x=ex+side*r*.3;
            ctx.beginPath();ctx.ellipse(x,ey,eyeR*.95,eyeR*1.18,0,0,Math.PI*2);ctx.fillStyle='#ffffff';ctx.fill();if(!crowd){ctx.lineWidth=1.2;ctx.strokeStyle=ink;ctx.stroke();}
            ctx.beginPath();ctx.arc(x+f*eyeR*.32,ey+eyeR*.12,eyeR*.55,0,Math.PI*2);ctx.fillStyle=archetype==='trueno'?'#7c2d12':archetype==='esmeralda'?'#065f46':ink;ctx.fill();
            if(!lite){ctx.beginPath();ctx.arc(x+f*eyeR*.12,ey-eyeR*.18,eyeR*.2,0,Math.PI*2);ctx.fillStyle='#ffffff';ctx.fill();}
            if(!crowd&&archetype!=='esmeralda'){const tilt=archetype==='titan'?.42:.28;ctx.beginPath();ctx.moveTo(x-eyeR*1.05,ey-eyeR*1.55-side*f*eyeR*tilt);ctx.lineTo(x+eyeR*1.05,ey-eyeR*1.55+side*f*eyeR*tilt);ctx.lineWidth=archetype==='titan'?2.6:1.8;ctx.strokeStyle=ink;ctx.stroke();}
        }
        if(streamer){ // Crown marks the streamer's own fighter.
            ctx.beginPath();ctx.moveTo(-r*.42,-r*1.0);ctx.lineTo(-r*.42,-r*1.38);ctx.lineTo(-r*.2,-r*1.18);ctx.lineTo(0,-r*1.45);ctx.lineTo(r*.2,-r*1.18);ctx.lineTo(r*.42,-r*1.38);ctx.lineTo(r*.42,-r*1.0);ctx.closePath();
            ctx.fillStyle='#ffd34d';ctx.fill();ctx.lineWidth=1.6;ctx.strokeStyle='#7c4a03';ctx.stroke();
        }
        ctx.restore();
    }
    // Room a sprite needs around the body for hair, horns, leaves and the crown.
    const FIGHTER_ART_EXTENT=1.62;
    function drawSpecialEffects(targetCtx,effects,bounds,animationTime,actorIndex=null,actors=[]) {
    // Many simultaneous powers (big crowds) keep the silhouette and drop glow layers and sparks.
    const busy = effects.length > 8;
    effects.forEach(ef => {
        // Resolve mobile effects once and skip all Canvas2D state/path work
        // for effects strictly outside this camera. Beams/pillars are
        // handled separately by conservative effectVisible bounds.
        const host = ef.type === 'rasengan'
            ? (actorIndex?.get(ef.fighterId) || actors.find(f => f.id === ef.fighterId))
            : null;
        const fx = host ? host.x + host.facing * 20 : ef.x;
        const fy = host ? host.y - (host.z || 0) + (host.fallDrop || 0) : ef.y;
        if (!effectVisible(ef, bounds, fx, fy)) return;
        targetCtx.save();
        const progress = ef.timer / ef.maxTimer;

        if (ef.type === 'kamehameha') {
            const endX=ef.dirY?ef.x:(ef.dir===1?Math.max(ef.x,bounds.right+40):Math.min(ef.x,bounds.left - 40));
            const endY=ef.dirY?(ef.dirY<0?Math.min(ef.y,bounds.top - 40):Math.max(ef.y,bounds.bottom+40)):ef.y;
            const beamHeight = 36 * progress, pulse = 1 + Math.sin(animationTime * 0.045) * 0.08;
            targetCtx.lineCap = 'round';
            // Outer glow, energy body, white-hot core.
            for (const [width, style] of busy ? [[1.4, 'rgba(0, 243, 255, 0.7)']] : [[2.6, 'rgba(0, 200, 255, 0.18)'], [1.7, 'rgba(0, 243, 255, 0.45)'], [1.05, 'rgba(140, 250, 255, 0.75)']]) {
                targetCtx.strokeStyle = style;
                targetCtx.lineWidth = beamHeight * width * pulse;
                targetCtx.beginPath(); targetCtx.moveTo(ef.x, ef.y); targetCtx.lineTo(endX, endY); targetCtx.stroke();
            }
            targetCtx.strokeStyle = '#ffffff';
            targetCtx.lineWidth = beamHeight * 0.5;
            targetCtx.beginPath(); targetCtx.moveTo(ef.x, ef.y); targetCtx.lineTo(endX, endY); targetCtx.stroke();
            // Charged orb at the hands.
            if (!busy) {
            const orb = targetCtx.createRadialGradient(ef.x, ef.y, 0, ef.x, ef.y, beamHeight * 1.5 + 6);
            orb.addColorStop(0, 'rgba(255,255,255,0.95)'); orb.addColorStop(0.45, 'rgba(120,245,255,0.75)'); orb.addColorStop(1, 'rgba(0,200,255,0)');
            targetCtx.fillStyle = orb;
            targetCtx.beginPath(); targetCtx.arc(ef.x, ef.y, beamHeight * 1.5 + 6, 0, Math.PI * 2); targetCtx.fill();
            }

        } else if (ef.type === 'rasengan') {
            const rx = fx, ry = fy, rad = 38 * (1.2 - progress * 0.3), spin = animationTime * 0.02;
            const core = targetCtx.createRadialGradient(rx, ry, 0, rx, ry, rad);
            core.addColorStop(0, 'rgba(255,255,255,0.95)'); core.addColorStop(0.35, 'rgba(150,240,255,0.7)'); core.addColorStop(0.75, 'rgba(56,189,248,0.25)'); core.addColorStop(1, 'rgba(56,189,248,0)');
            targetCtx.fillStyle = core;
            targetCtx.beginPath(); targetCtx.arc(rx, ry, rad, 0, Math.PI * 2); targetCtx.fill();
            targetCtx.lineCap = 'round';
            for (let s = 0; s < (busy ? 2 : 4); s++) {
                targetCtx.strokeStyle = s % 2 ? '#e0fbff' : '#00f3ff';
                targetCtx.lineWidth = 3 - s * 0.4;
                targetCtx.beginPath();
                targetCtx.ellipse(rx, ry, rad * (0.35 + s * 0.2), rad * (0.22 + s * 0.14), spin * (s % 2 ? -1.3 : 1) + s, spin * 2 + s, spin * 2 + s + 3.6);
                targetCtx.stroke();
            }
            for (let p = 0; p < (busy ? 0 : 6); p++) { // orbiting sparks
                const angle = spin * 3 + p * Math.PI / 3, dist = rad * (0.85 + Math.sin(spin * 5 + p) * 0.1);
                targetCtx.fillStyle = '#ffffff';
                targetCtx.beginPath(); targetCtx.arc(rx + Math.cos(angle) * dist, ry + Math.sin(angle) * dist * 0.62, 2, 0, Math.PI * 2); targetCtx.fill();
            }

        } else if (ef.type === 'lightning') {
            const top = Math.floor(Math.min(ef.y, bounds.top) / 28) * 28 - 28;
            const bottom = Math.min(ef.y, bounds.bottom + 28);
            const phase = Math.floor((ef.maxTimer - ef.timer) / 3);
            // The same world-height noise is shared by both cameras. Rendering never
            // advances combat randomness, even when a taller crop needs more segments.
            const boltX = y => ef.x + Math.sin(y * 0.17 + ef.x * 0.13 + phase * 1.7) * 17;
            const trace = () => { targetCtx.beginPath(); targetCtx.moveTo(ef.x, top); for (let y = top + 28; y < bottom; y += 28) targetCtx.lineTo(boltX(y), y); targetCtx.lineTo(ef.x, bottom); };
            targetCtx.lineJoin = 'round'; targetCtx.lineCap = 'round';
            trace(); targetCtx.strokeStyle = busy ? '#facc15' : 'rgba(250, 204, 21, 0.35)'; targetCtx.lineWidth = (busy ? 5 : 14) * progress; targetCtx.stroke();
            // Two short forks near the strike point.
            for (const side of busy ? [] : [-1, 1]) {
                const y0 = bottom - 56 - side * 14, x0 = boltX(y0);
                targetCtx.beginPath(); targetCtx.moveTo(x0, y0); targetCtx.lineTo(x0 + side * 16, y0 + 14); targetCtx.lineTo(x0 + side * 12, y0 + 30);
                targetCtx.strokeStyle = '#fde68a'; targetCtx.lineWidth = 2.4 * progress; targetCtx.stroke();
            }
            if (!busy) { trace(); targetCtx.strokeStyle = '#facc15'; targetCtx.lineWidth = 5 * progress; targetCtx.stroke(); }
            trace(); targetCtx.strokeStyle = '#fffbe6'; targetCtx.lineWidth = 1.8 * progress; targetCtx.stroke();
            const flash = targetCtx.createRadialGradient(ef.x, bottom, 0, ef.x, bottom, 46);
            flash.addColorStop(0, `rgba(253, 224, 71, ${0.9 * progress})`); flash.addColorStop(1, 'rgba(250, 204, 21, 0)');
            targetCtx.fillStyle = flash; targetCtx.beginPath(); targetCtx.ellipse(ef.x, bottom, 46, 18, 0, 0, Math.PI * 2); targetCtx.fill();

        } else if (ef.type === 'titanQuake') {
            const scale = 1 - progress * 0.25, rx = 205 * scale, ry = 25 * scale, color = ef.color || '#fb7185';
            targetCtx.globalAlpha = progress;
            if (!busy) {
            const wave = targetCtx.createRadialGradient(ef.x, ef.y, 0, ef.x, ef.y, rx);
            wave.addColorStop(0, 'rgba(251, 113, 133, 0)'); wave.addColorStop(0.8, 'rgba(251, 113, 133, 0.18)'); wave.addColorStop(1, 'rgba(251, 113, 133, 0)');
            targetCtx.save(); targetCtx.translate(ef.x, ef.y); targetCtx.scale(1, ry / rx); targetCtx.translate(-ef.x, -ef.y);
            targetCtx.fillStyle = wave; targetCtx.beginPath(); targetCtx.arc(ef.x, ef.y, rx, 0, Math.PI * 2); targetCtx.fill();
            targetCtx.restore();
            }
            targetCtx.strokeStyle = color;
            targetCtx.lineWidth = 5 * progress + 1;
            targetCtx.beginPath(); targetCtx.ellipse(ef.x, ef.y, rx, ry, 0, 0, Math.PI * 2); targetCtx.stroke();
            targetCtx.strokeStyle = '#fde2e7'; targetCtx.lineWidth = 1.5;
            for (let c = 0; c < (busy ? 0 : 8); c++) { // ground cracks
                const a = c * Math.PI / 4 + 0.3, len = 0.45 + (c % 3) * 0.12;
                targetCtx.beginPath(); targetCtx.moveTo(ef.x + Math.cos(a) * rx * 0.12, ef.y + Math.sin(a) * ry * 0.12);
                targetCtx.lineTo(ef.x + Math.cos(a + 0.12) * rx * len * 0.6, ef.y + Math.sin(a + 0.12) * ry * len * 0.6);
                targetCtx.lineTo(ef.x + Math.cos(a) * rx * len, ef.y + Math.sin(a) * ry * len); targetCtx.stroke();
            }
            targetCtx.globalAlpha = 1;

        } else if (ef.type === 'thornVine') {
            // Vines burst from the ground and coil around the target.
            const grow = Math.min(1, (1 - progress) * 2.2 + 0.25), color = ef.color || '#4ade80';
            targetCtx.globalAlpha = Math.min(1, progress * 1.6);
            targetCtx.lineCap = 'round';
            for (let v = 0; v < 4; v++) {
                const side = v % 2 ? 1 : -1, spread = 14 + v * 5, h = (46 + v * 8) * grow;
                targetCtx.strokeStyle = v % 2 ? '#166534' : color;
                targetCtx.lineWidth = 4 - v * 0.5;
                targetCtx.beginPath(); targetCtx.moveTo(ef.x + side * spread, ef.y + 18);
                targetCtx.bezierCurveTo(ef.x + side * spread * 1.6, ef.y - h * 0.3, ef.x - side * spread, ef.y - h * 0.55, ef.x + side * 6, ef.y - h);
                targetCtx.stroke();
                targetCtx.fillStyle = '#86efac'; // leaf
                targetCtx.beginPath(); targetCtx.ellipse(ef.x - side * spread * 0.4, ef.y - h * 0.5, 4, 8, side * 0.8, 0, Math.PI * 2); targetCtx.fill();
            }
            targetCtx.globalAlpha = 1;

        } else if (ef.type === 'doubleJump') {
            const radiusX = 36 * (1.15 - progress * 0.65);
            const radiusY = 12 * (1.15 - progress * 0.65);
            targetCtx.strokeStyle = '#00f3ff';
            targetCtx.globalAlpha = progress;
            targetCtx.lineWidth = 3;
            targetCtx.beginPath();
            targetCtx.ellipse(ef.x, ef.y, radiusX, radiusY, 0, 0, Math.PI * 2);
            targetCtx.stroke();

            targetCtx.strokeStyle = '#ffffff';
            targetCtx.lineWidth = 1.5;
            targetCtx.beginPath();
            targetCtx.ellipse(ef.x, ef.y + 4, radiusX * 0.65, radiusY * 0.65, 0, 0, Math.PI * 2);
            targetCtx.stroke();
            targetCtx.globalAlpha = 1;

        } else if (ef.type === 'ringOutPillar') {
            const pillarW = 68 * progress;
            const top = Math.min(ef.y, bounds.top - 16);
            const grad = targetCtx.createLinearGradient(ef.x, ef.y, ef.x, top);
            grad.addColorStop(0, ef.color || '#f43f5e');
            grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
            targetCtx.fillStyle = grad;
            targetCtx.globalAlpha = progress * 0.85;
            targetCtx.fillRect(ef.x - pillarW / 2, top, pillarW, ef.y - top);
            targetCtx.globalAlpha = progress;
            targetCtx.fillStyle = 'rgba(255,255,255,0.7)';
            targetCtx.fillRect(ef.x - pillarW * 0.12, top, pillarW * 0.24, ef.y - top);
            targetCtx.globalAlpha = 1;
        }

        targetCtx.restore();
    });
    }
    function reserveParticleSlots(items,capacity,count){
        const overflow=items.length+count-capacity;
        if(overflow>0)items.splice(0,overflow);
    }
    const budgets=Object.freeze({high:1800,balanced:900,performance:350});
    function drawParticles(ctx,particles,bounds,quality='balanced'){
        const stride=Math.max(1,Math.ceil(particles.length/(budgets[quality]||budgets.balanced)));
        for(let i=0;i<particles.length;i+=stride){const p=particles[i];if(!intersects(bounds,p.x,p.y,p.size))continue;
            ctx.fillStyle=p.color;ctx.globalAlpha=Math.max(0,p.life/p.maxLife);ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();}
        ctx.globalAlpha=1;
    }
    // One opaque, native-resolution layer per live context. Callers supply a
    // scene key and paint only static scenery; actors and effects stay live.
    function paintCachedViewport(cache,targetCtx,viewW,viewH,sceneKey,paint){
        const key=`${targetCtx.canvas.width}:${targetCtx.canvas.height}:${viewW}:${viewH}:${sceneKey}`;
        let entry=cache.get(targetCtx);
        if(!entry||entry.key!==key){
            const layer=targetCtx.canvas.ownerDocument.createElement('canvas');
            layer.width=targetCtx.canvas.width;layer.height=targetCtx.canvas.height;
            const painter=layer.getContext('2d',{alpha:false,willReadFrequently:false});
            painter.setTransform(layer.width/viewW,0,0,layer.height/viewH,0,0);
            paint(painter);
            entry={key,layer};cache.set(targetCtx,entry);
        }
        targetCtx.drawImage(entry.layer,0,0,viewW,viewH);
        return entry;
    }
    function createDiagnostics(capacity=240){
        const samples=Array.from({length:capacity},()=>({interval:0,simulation:0,drawing:0}));let count=0,next=0;
        const percentile=(values,p)=>values.length?values[Math.min(values.length-1,Math.floor(values.length*p))]:0;
        return Object.freeze({record(interval,simulation,drawing){Object.assign(samples[next],{interval,simulation,drawing});next=(next+1)%capacity;count=Math.min(count+1,capacity);},
            snapshot(){const rows=samples.slice(0,count),intervals=rows.map(r=>r.interval).filter(v=>v>0).sort((a,b)=>a-b);
                const stats=key=>{const a=rows.map(r=>r[key]).sort((a,b)=>a-b);return {meanMs:a.reduce((s,v)=>s+v,0)/(a.length||1),p95Ms:percentile(a,.95)};};
                return {samples:count,fps:intervals.length?1000/(intervals.reduce((s,v)=>s+v,0)/intervals.length):0,
                    frame:{p50Ms:percentile(intervals,.5),p95Ms:percentile(intervals,.95),p99Ms:percentile(intervals,.99)},simulation:stats('simulation'),drawing:stats('drawing')};}});
    }
    root.ArenaRender=Object.freeze({intersects,effectVisible,drawSpecialEffects,drawFighterArt,FIGHTER_ART_EXTENT,reserveParticleSlots,drawParticles,paintCachedViewport,createDiagnostics,budgets});
})(globalThis);
