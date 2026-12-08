// Rendering helpers never consume combat RNG or mutate the simulation.
(function(root){
    'use strict';
    const ARCADE_INK='#0b0a14';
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
    // Comic impact star used by beams and strikes.
    function starburst(ctx,x,y,outer,inner,points,rotation,fill,core,squash=1){
        ctx.beginPath();
        for(let i=0;i<points*2;i++){const a=rotation+i*Math.PI/points,rad=i%2?inner:outer;ctx.lineTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad*squash);}
        ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle=ARCADE_INK;ctx.stroke();
        ctx.beginPath();ctx.ellipse(x,y,inner*0.6,inner*0.6*squash,0,0,Math.PI*2);ctx.fillStyle=core;ctx.fill();
    }
    function drawSpecialEffects(targetCtx,effects,bounds,animationTime,actorIndex=null,actors=[]) {
    // Many simultaneous powers (big crowds) keep the silhouette and drop extra layers.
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
            // Arcade energy beam: ink outline, flat cyan body, white core and a starburst at the hands.
            const endX=ef.dirY?ef.x:(ef.dir===1?Math.max(ef.x,bounds.right+40):Math.min(ef.x,bounds.left - 40));
            const endY=ef.dirY?(ef.dirY<0?Math.min(ef.y,bounds.top - 40):Math.max(ef.y,bounds.bottom+40)):ef.y;
            const beamHeight = 44 * Math.max(progress, 0.35), pulse = 1 + Math.sin(animationTime * 0.05) * 0.06;
            targetCtx.lineCap = 'round';
            const layers = busy ? [[1.35, ARCADE_INK], [1.05, '#22d3ee'], [0.45, '#ffffff']]
                : [[1.45, ARCADE_INK], [1.2, '#0ea5e9'], [0.85, '#67e8f9'], [0.42, '#ffffff']];
            for (const [width, style] of layers) {
                targetCtx.strokeStyle = style; targetCtx.lineWidth = beamHeight * width * pulse;
                targetCtx.beginPath(); targetCtx.moveTo(ef.x, ef.y); targetCtx.lineTo(endX, endY); targetCtx.stroke();
            }
            if (!busy && beamHeight > 2) {
                // Speed streaks race along the beam.
                const len = Math.hypot(endX - ef.x, endY - ef.y) || 1, ux = (endX - ef.x) / len, uy = (endY - ef.y) / len;
                targetCtx.strokeStyle = 'rgba(255,255,255,0.85)'; targetCtx.lineWidth = 2;
                for (let k = 0; k < 6; k++) {
                    const d = (animationTime * 0.6 + k * 157) % Math.min(len, 900), off = ((k % 3) - 1) * beamHeight * 0.32;
                    targetCtx.beginPath(); targetCtx.moveTo(ef.x + ux * d - uy * off, ef.y + uy * d + ux * off); targetCtx.lineTo(ef.x + ux * (d + 46) - uy * off, ef.y + uy * (d + 46) + ux * off); targetCtx.stroke();
                }
                starburst(targetCtx, ef.x, ef.y, beamHeight * 1.7 + 8, beamHeight * 0.9 + 4, 12, animationTime * 0.004, '#ffffff', '#67e8f9');
            }

        } else if (ef.type === 'rasengan') {
            // Spinning energy sphere with ink outline and white swirl blades.
            const rx = fx, ry = fy, rad = 30 * (1.2 - progress * 0.3), spin = animationTime * 0.02;
            targetCtx.beginPath(); targetCtx.arc(rx, ry, rad, 0, Math.PI * 2);
            targetCtx.fillStyle = '#38bdf8'; targetCtx.fill();
            targetCtx.lineWidth = 3.5; targetCtx.strokeStyle = ARCADE_INK; targetCtx.stroke();
            targetCtx.beginPath(); targetCtx.arc(rx, ry, rad * 0.55, 0, Math.PI * 2);
            targetCtx.fillStyle = '#bae6fd'; targetCtx.fill();
            targetCtx.lineCap = 'round'; targetCtx.strokeStyle = '#ffffff';
            if (!busy) { // wind ring
                targetCtx.lineWidth = 2.5; targetCtx.strokeStyle = 'rgba(186,230,253,0.9)';
                for (let w = 0; w < 4; w++) { const a = -spin * 1.6 + w * Math.PI / 2; targetCtx.beginPath(); targetCtx.arc(rx, ry, rad * 1.35, a, a + 0.9); targetCtx.stroke(); }
                targetCtx.strokeStyle = '#ffffff';
            }
            for (let s = 0; s < (busy ? 2 : 3); s++) {
                targetCtx.lineWidth = 3 - s * 0.6;
                targetCtx.beginPath();
                targetCtx.arc(rx, ry, rad * (0.4 + s * 0.22), spin + s * 2.1, spin + s * 2.1 + 2.4);
                targetCtx.stroke();
            }

        } else if (ef.type === 'lightning') {
            const top = Math.floor(Math.min(ef.y, bounds.top) / 28) * 28 - 28;
            const bottom = Math.min(ef.y, bounds.bottom + 28);
            const phase = Math.floor((ef.maxTimer - ef.timer) / 3);
            // The same world-height noise is shared by both cameras. Rendering never
            // advances combat randomness, even when a taller crop needs more segments.
            const trace = () => {
                targetCtx.beginPath(); targetCtx.moveTo(ef.x, top);
                for (let y = top + 28; y < bottom; y += 28) targetCtx.lineTo(ef.x + Math.sin(y * 0.17 + ef.x * 0.13 + phase * 1.7) * 17, y);
                targetCtx.lineTo(ef.x, bottom);
            };
            targetCtx.lineJoin = 'miter'; targetCtx.lineCap = 'butt';
            const bolt = Math.max(progress, 0.55);
            if (!busy) { trace(); targetCtx.strokeStyle = ARCADE_INK; targetCtx.lineWidth = 22 * bolt; targetCtx.stroke(); }
            if (!busy && progress > 0.2) starburst(targetCtx, ef.x, bottom, 56 * bolt, 24 * bolt, 9, phase * 0.4, '#facc15', '#fde047', 0.62);
            trace(); targetCtx.strokeStyle = '#facc15'; targetCtx.lineWidth = 14 * bolt; targetCtx.stroke();
            if (!busy) { trace(); targetCtx.strokeStyle = '#fef9c3'; targetCtx.lineWidth = 5 * bolt; targetCtx.stroke(); }

        } else if (ef.type === 'titanQuake') {
            // Ground slam: inked shock ring plus rock chunks thrown out from the impact.
            const scale = 1 - progress * 0.25, rx = 205 * scale, ry = 25 * scale, color = ef.color || '#fb7185';
            targetCtx.globalAlpha = Math.min(1, progress * 2);
            for (const k of busy ? [1] : [1, 0.62, 0.3]) {
                targetCtx.beginPath(); targetCtx.ellipse(ef.x, ef.y, rx * k, ry * k, 0, 0, Math.PI * 2);
                targetCtx.lineWidth = (12 * progress + 4) * k; targetCtx.strokeStyle = ARCADE_INK; targetCtx.stroke();
                targetCtx.lineWidth = (7 * progress + 2) * k; targetCtx.strokeStyle = k === 1 ? color : '#fde68a'; targetCtx.stroke();
            }
            if (!busy) {
                const lift = Math.sin((1 - progress) * Math.PI);
                for (let c = 0; c < 6; c++) {
                    const side = c % 2 ? 1 : -1, dist = 40 + c * 26, x = ef.x + side * dist * (1.2 - progress * 0.4), y = ef.y - lift * (34 - c * 3);
                    const k = 1.6 - c * 0.08; targetCtx.beginPath(); targetCtx.moveTo(x - 7 * k, y + 4 * k); targetCtx.lineTo(x - 3 * k, y - 7 * k); targetCtx.lineTo(x + 7 * k, y - 4 * k); targetCtx.lineTo(x + 5 * k, y + 6 * k); targetCtx.closePath();
                    targetCtx.fillStyle = '#a16207'; targetCtx.fill(); targetCtx.lineWidth = 2; targetCtx.strokeStyle = ARCADE_INK; targetCtx.stroke();
                }
            }
            targetCtx.globalAlpha = 1;

        } else if (ef.type === 'thornVine') {
            // Espíritu's vines whip up from the ground around the target.
            const grow = Math.min(1, (1 - progress) * 2.4 + 0.3), color = ef.color || '#4ade80';
            targetCtx.globalAlpha = Math.min(1, progress * 1.8);
            targetCtx.lineCap = 'round';
            for (let v = 0; v < (busy ? 2 : 4); v++) {
                const side = v % 2 ? 1 : -1, spread = 12 + v * 5, h = (62 + v * 10) * grow;
                targetCtx.beginPath(); targetCtx.moveTo(ef.x + side * spread, ef.y + 16);
                targetCtx.bezierCurveTo(ef.x + side * spread * 1.7, ef.y - h * 0.3, ef.x - side * spread, ef.y - h * 0.6, ef.x + side * 5, ef.y - h);
                targetCtx.lineWidth = 11; targetCtx.strokeStyle = ARCADE_INK; targetCtx.stroke();
                targetCtx.lineWidth = 6.5; targetCtx.strokeStyle = v % 2 ? '#16a34a' : color; targetCtx.stroke();
                if (!busy) for (let t = 1; t < 4; t++) { // thorns
                    const tx = ef.x + side * spread * (1 - t * 0.45), ty = ef.y + 16 - h * t * 0.25;
                    targetCtx.beginPath(); targetCtx.moveTo(tx - 3, ty); targetCtx.lineTo(tx + side * 9, ty - 5); targetCtx.lineTo(tx + 3, ty - 4); targetCtx.closePath();
                    targetCtx.fillStyle = '#fef3c7'; targetCtx.fill(); targetCtx.lineWidth = 1.4; targetCtx.strokeStyle = ARCADE_INK; targetCtx.stroke();
                }
                if (!busy) {
                    targetCtx.beginPath(); targetCtx.ellipse(ef.x - side * spread * 0.35, ef.y - h * 0.5, 4, 8, side * 0.8, 0, Math.PI * 2);
                    targetCtx.fillStyle = '#86efac'; targetCtx.fill(); targetCtx.lineWidth = 1.6; targetCtx.strokeStyle = ARCADE_INK; targetCtx.stroke();
                }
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

    // Arcade fighter art: flat cel shading, heavy ink outline and fighting-game faces.
    // Pure drawing: no randomness, so both captures stay identical.
    function shade(hex,amount){
        const value=String(hex||'#888888').replace('#','');
        const n=parseInt(value.length===3?value.replace(/./g,c=>c+c):value.slice(0,6),16);
        if(!Number.isFinite(n))return hex;
        const mix=c=>Math.max(0,Math.min(255,Math.round(amount<0?c*(1+amount):c+(255-c)*amount)));
        return `rgb(${mix(n>>16&255)},${mix(n>>8&255)},${mix(n&255)})`;
    }
    const FIGHTER_ART_EXTENT=1.5; // half-size of the art box, in radii (horns and crests included)
    function drawFighterArt(ctx,{r=17.5,archetype='kame',color='#38bdf8',headband='#f43f5e',facing=1,hurt=false,streamer=false,lite=false}={}){
        const f=facing<0?-1:1,min=lite==='min',crowd=min||lite==='crowd';
        const body=hurt?'#ffffff':color,dark=hurt?'#cbd5e1':shade(color,-.42);
        const ink=ARCADE_INK,line=w=>{ctx.lineWidth=w;ctx.strokeStyle=ink;ctx.stroke();};
        ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
        // Behind the head: horns, crown glow, sprout stem.
        if(!min&&archetype==='titan'){
            for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*r*.5,-r*.72);ctx.quadraticCurveTo(side*r*1.05,-r*1.05,side*r*1.18,-r*1.3);ctx.quadraticCurveTo(side*r*.92,-r*.9,side*r*.82,-r*.42);ctx.closePath();ctx.fillStyle=hurt?'#fff':'#fef3c7';ctx.fill();line(2.2);}
        }
        // Body with a hard cel shadow on the side away from the light (upper left).
        ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle=dark;ctx.fill();
        if(!crowd){ctx.save();ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.clip();ctx.beginPath();ctx.arc(-r*.2,-r*.22,r*.98,0,Math.PI*2);ctx.fillStyle=body;ctx.fill();ctx.restore();}
        else{ctx.beginPath();ctx.arc(-r*.12,-r*.12,r*.86,0,Math.PI*2);ctx.fillStyle=body;ctx.fill();}
        ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);line(streamer?3.2:2.8);
        if(streamer){ctx.beginPath();ctx.arc(0,0,r+2.4,0,Math.PI*2);ctx.lineWidth=1.6;ctx.strokeStyle='#ffd23f';ctx.stroke();}
        if(!crowd){ctx.beginPath();ctx.ellipse(-r*.45,-r*.5,r*.2,r*.11,-.6,0,Math.PI*2);ctx.fillStyle='rgba(255,255,255,.85)';ctx.fill();}
        // Hair, crest and sprout on top of the head.
        if(!min){
            if(archetype==='kame'){
                const pts=[[-1.02,-.62],[-1.12,-1.0],[-.66,-.9],[-.52,-1.34],[-.12,-1.02],[.18,-1.4],[.4,-1.0],[.84,-1.26],[.82,-.86],[1.1,-.8],[.98,-.34]];
                ctx.beginPath();ctx.moveTo(-.98*r*f,-.3*r);for(const [x,y] of pts)ctx.lineTo(x*r*f,y*r);ctx.quadraticCurveTo(0,-r*.5,-.98*r*f,-.3*r);ctx.closePath();
                ctx.fillStyle=hurt?'#e2e8f0':'#141832';ctx.fill();line(2.2);
                if(!crowd){ctx.beginPath();ctx.moveTo(-.4*r*f,-.72*r);ctx.lineTo(-.28*r*f,-1.02*r);ctx.moveTo(.22*r*f,-.76*r);ctx.lineTo(.3*r*f,-1.08*r);ctx.lineWidth=1.4;ctx.strokeStyle='#4f5fa8';ctx.stroke();}
            }else if(archetype==='trueno'){
                ctx.beginPath();ctx.moveTo(-r*.5*f,-r*.6);ctx.lineTo(r*.02*f,-r*1.3);ctx.lineTo(-r*.05*f,-r*.92);ctx.lineTo(r*.6*f,-r*1.22);ctx.lineTo(r*.3*f,-r*.62);ctx.closePath();
                ctx.fillStyle=hurt?'#fff':'#fffbeb';ctx.fill();line(2.2);
            }else if(archetype==='esmeralda'){
                ctx.beginPath();ctx.moveTo(0,-r*.95);ctx.quadraticCurveTo(r*.05,-r*1.12,r*.02,-r*1.22);line(2.4);
                for(const side of [-1,1]){ctx.beginPath();ctx.ellipse(side*r*.22,-r*1.18,r*.24,r*.11,side*-.5,0,Math.PI*2);ctx.fillStyle=hurt?'#fff':'#86efac';ctx.fill();line(1.8);}
            }else if(archetype==='titan'){
                ctx.beginPath();ctx.moveTo(-r*.7,-r*.62);ctx.quadraticCurveTo(0,-r*1.05,r*.7,-r*.62);ctx.quadraticCurveTo(0,-r*.78,-r*.7,-r*.62);ctx.fillStyle=hurt?'#e2e8f0':'#3b0a14';ctx.fill();
            }
            if(streamer){ // crown
                ctx.beginPath();ctx.moveTo(-r*.5,-r*.9);ctx.lineTo(-r*.5,-r*1.25);ctx.lineTo(-r*.25,-r*1.06);ctx.lineTo(0,-r*1.3);ctx.lineTo(r*.25,-r*1.06);ctx.lineTo(r*.5,-r*1.25);ctx.lineTo(r*.5,-r*.9);ctx.closePath();
                ctx.fillStyle='#ffd23f';ctx.fill();line(1.8);
            }
        }
        // Headband (Shinobi wears a mask instead, plus a forehead plate).
        ctx.beginPath();ctx.moveTo(-r*.96,-r*.3);ctx.quadraticCurveTo(0,-r*.46,r*.96,-r*.3);ctx.lineWidth=r*.3;ctx.strokeStyle=ink;ctx.stroke();ctx.lineWidth=r*.2;ctx.strokeStyle=headband;ctx.stroke();
        if(archetype==='ninja'&&!min){ctx.beginPath();ctx.roundRect?ctx.roundRect(-r*.24,-r*.5,r*.48,r*.22,2):ctx.rect(-r*.24,-r*.5,r*.48,r*.22);ctx.fillStyle='#cbd5e1';ctx.fill();line(1.4);}
        // Eyes look where the fighter faces; brows give each class its attitude.
        const ex=f*r*.34,ey=-r*.02,round=archetype==='esmeralda',sx=r*.18,sy=round?r*.22:r*.17;
        for(const side of [-1,1]){
            const x=ex+side*r*.28;
            ctx.beginPath();ctx.ellipse(x,ey,sx,sy,0,0,Math.PI*2);ctx.fillStyle='#ffffff';ctx.fill();if(!min){ctx.lineWidth=1.3;ctx.strokeStyle=ink;ctx.stroke();}
            ctx.beginPath();ctx.arc(x+f*sx*.38,ey+sy*.12,sx*.52,0,Math.PI*2);ctx.fillStyle=ink;ctx.fill();
            if(!crowd&&!round){ // angry brow slanting down toward the nose, cutting into the eye
                const tilt=archetype==='titan'?.5:.32;
                ctx.beginPath();ctx.moveTo(x+side*(sx+r*.06),ey-sy-r*.1);ctx.lineTo(x-side*(sx+r*.04),ey-sy+sy*tilt*1.6);
                ctx.lineWidth=r*(archetype==='titan'?.17:.13);ctx.strokeStyle=ink;ctx.stroke();
            }
        }
        if(!crowd){
            if(round)for(const side of [-1,1]){const x=ex+side*r*.28;ctx.beginPath();ctx.arc(x,ey-sy-r*.12,r*.14,Math.PI*1.15,Math.PI*1.85);line(1.8);}
            if(archetype==='ninja'){ // lower-face mask
                ctx.beginPath();ctx.moveTo(-r*.92,r*.22);ctx.quadraticCurveTo(0,r*.12,r*.92,r*.22);ctx.arc(0,0,r,Math.atan2(.22,.92),Math.PI-Math.atan2(.22,.92));ctx.closePath();
                ctx.fillStyle=hurt?'#e2e8f0':'#1e1b3a';ctx.fill();line(1.6);
            }else if(archetype==='titan'){ // gritted teeth
                ctx.beginPath();ctx.rect(ex-r*.3,r*.42,r*.6,r*.18);ctx.fillStyle='#fff';ctx.fill();line(1.4);
            }else{ // grin
                ctx.beginPath();ctx.moveTo(ex-r*.22,r*.44);ctx.quadraticCurveTo(ex,r*(archetype==='esmeralda'?.66:.56),ex+r*.22,r*.44);line(1.8);
            }
            if(archetype==='trueno'){ctx.fillStyle='#f59e0b';for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(ex+side*r*.62,r*.18);ctx.lineTo(ex+side*r*.5,r*.36);ctx.lineTo(ex+side*r*.66,r*.34);ctx.lineTo(ex+side*r*.55,r*.52);ctx.lineWidth=1.6;ctx.strokeStyle='#f59e0b';ctx.stroke();}}
            if(archetype==='esmeralda'){ctx.fillStyle='rgba(244,114,182,.55)';for(const side of [-1,1]){ctx.beginPath();ctx.ellipse(ex+side*r*.55,r*.3,r*.13,r*.08,0,0,Math.PI*2);ctx.fill();}}
        }
        ctx.restore();
    }
    root.ArenaRender=Object.freeze({drawFighterArt,FIGHTER_ART_EXTENT,shade,intersects,effectVisible,drawSpecialEffects,reserveParticleSlots,drawParticles,paintCachedViewport,createDiagnostics,budgets});
})(globalThis);
