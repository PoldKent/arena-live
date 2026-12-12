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
    // --- v0.54 · Pixel-art fighters -------------------------------------------------
    // Each class is drawn once per animation frame into a tiny 50×54 sprite with
    // volume lighting (light from the upper left, six hue-shifted tones per
    // material, contact shadows, a cool rim light and a selective outline).
    // Frames are cached, so a broadcast with 128 fighters only copies images.
    // Original designs: they evoke genres (energy fighter, ninja, armored giant,
    // electric creature, forest hero) without copying any existing character.
    const PX_W=50,PX_H=54,PX_CX=25,PX_FEET=51,PX_ART_HEIGHT=34;
    const PX_FRAMES=Object.freeze({idle:6,run:8,attack:8,hurt:1});
    const PX_BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
    const pxBay=(x,y)=>PX_BAYER[(y&3)*4+(x&3)];
    const PX_INK=[18,12,34];
    function pxHsl(h,s,l){h=((h%360)+360)%360/360;const f=n=>{const k=(n+h*12)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))));};return[f(0),f(8),f(4)];}
    function pxHueShift(h,target,amount){const d=((target-h+540)%360)-180;return h+d*amount;}
    function pxRamp(h,s,l){return[-.3,-.19,-.09,0,.09,.19].map((dl,i)=>{const t=(i-3)/3;return pxHsl(t<0?pxHueShift(h,250,-t*.25):pxHueShift(h,55,t*.16),Math.min(1,s*(t<0?1-t*.1:1-t*.3)),Math.max(.04,Math.min(.96,l+dl)));});}
    const pxMix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
    const PX_MATERIALS={skin:[24,.5,.62],hair:[230,.35,.2],hairL:[190,.85,.82],gi:[186,.78,.38],white:[220,.12,.9],red:[355,.72,.48],slate:[225,.25,.24],
        hood:[268,.5,.3],mask:[262,.35,.1],violet:[272,.55,.42],dpurp:[270,.35,.2],scarf:[198,.85,.55],steel:[218,.12,.66],grip:[220,.6,.32],
        armor:[215,.1,.68],crimson:[352,.65,.32],bone:[42,.45,.82],iron:[220,.08,.3],dred:[350,.5,.26],fur:[46,.75,.9],yel:[48,.95,.56],
        green:[140,.55,.32],cream:[40,.45,.84],brown:[25,.5,.3],gold:[42,.85,.55],wood:[28,.55,.38],leaf:[120,.55,.5],earth:[30,.14,.34],crown:[45,.95,.55],
        // v0.56 skins: extra materials, each one only re-colours a slot of a class.
        hairGold:[47,.95,.62],giOrange:[24,.9,.5],navy:[226,.45,.24],giPurple:[276,.45,.36],silver:[215,.12,.8],blue:[214,.75,.5],orange:[26,.92,.52],
        black:[240,.14,.12],charcoal:[228,.1,.24],stone:[32,.14,.47],stoneD:[28,.16,.27],goldArmor:[43,.72,.55],forest:[148,.45,.3],steelD:[215,.14,.4],
        ember:[12,.88,.52],fire:[20,.85,.72],ice:[190,.8,.58],frost:[205,.4,.9],magenta:[318,.82,.6],night:[262,.32,.3],
        blueTunic:[212,.6,.45],skyBlue:[203,.5,.8],maroon:[350,.55,.3],ash:[220,.06,.55]};
    const PX_RAMP={};for(const k in PX_MATERIALS)PX_RAMP[k]=pxRamp(...PX_MATERIALS[k]);
    const PX_SPEC={steel:.9,armor:.9,gold:.6,crown:.7,white:.2,iron:.6};
    // The class accent turns gold for the streamer, so the host stands out.
    const PX_ACCENT={kame:'gi',ninja:'scarf',titan:'crimson',trueno:'yel',esmeralda:'green'};
    // v0.56 · Four skins per class. A skin re-colours material slots and may add
    // one piece (armour, cape, cloak or mask). Skin 0 is the original look.
    const PX_SKINS=Object.freeze({
        kame:[{name:'Clásico'},{name:'Aura dorada',map:{hair:'hairGold',hairL:'hairGold',gi:'giOrange',red:'blue'}},
            {name:'Élite',map:{gi:'navy',slate:'navy'},armor:1},{name:'Rival',map:{gi:'giPurple',hair:'silver',hairL:'silver',red:'crimson'},cape:1}],
        ninja:[{name:'Clásico'},{name:'Zorro',map:{hood:'orange',violet:'orange',dpurp:'black',scarf:'blue'}},
            {name:'Sombra',map:{hood:'charcoal',violet:'charcoal',dpurp:'black',scarf:'red'},faceMask:1,redEyes:1},
            {name:'Renegado',map:{hood:'black',violet:'black',dpurp:'black',scarf:'red'},cloak:1,redEyes:1}],
        titan:[{name:'Clásico'},{name:'Roca',map:{armor:'stone',iron:'stoneD',bone:'stoneD',crimson:'ember',dred:'stoneD'}},
            {name:'Acorazado',map:{armor:'goldArmor',dred:'goldArmor',crimson:'white',gold:'crimson'}},
            {name:'Explorador',map:{crimson:'forest',armor:'steelD',dred:'brown',iron:'charcoal'}}],
        trueno:[{name:'Clásico'},{name:'Brasa',map:{yel:'ember',fur:'fire'}},{name:'Escarcha',map:{yel:'ice',fur:'frost'}},{name:'Noche',map:{yel:'magenta',fur:'night'}}],
        esmeralda:[{name:'Clásico'},{name:'Campeón',map:{green:'blueTunic',cream:'skyBlue'}},{name:'Fuego',map:{green:'ember',cream:'maroon'}},
            {name:'Sombra',map:{green:'black',cream:'charcoal',skin:'ash',brown:'black'},redEyes:1}]});
    const PX_SKIN_COUNT=4;
    function pxSkin(type,skin){const list=PX_SKINS[type]||PX_SKINS.kame,i=Number(skin)||0;return list[((Math.floor(i)%PX_SKIN_COUNT)+PX_SKIN_COUNT)%PX_SKIN_COUNT];}
    function pxSkinRamps(type,sk,streamer){const ramps=Object.assign({},PX_RAMP);for(const[slot,mat]of Object.entries(sk.map||{}))ramps[slot]=PX_RAMP[mat];if(streamer)ramps[PX_ACCENT[type]]=PX_RAMP.crown;return ramps;}
    function PxBuffer(lightX){const n=PX_W*PX_H;this.m=new Array(n).fill(null);this.v=new Float32Array(n);this.s=new Int16Array(n);this.o=new Array(n).fill(null);this.k=0;const L=[lightX,-.72,.6],l=Math.hypot(...L);this.L=L.map(v=>v/l);}
    PxBuffer.prototype.put=function(x,y,mt,nx,ny,nz){if(x<0||y<0||x>=PX_W||y>=PX_H)return;const i=y*PX_W+x,L=this.L,d=nx*L[0]+ny*L[1]+nz*L[2];let v=.16+.84*Math.max(0,d);const sp=PX_SPEC[mt];if(sp){const rr=2*d*nz-L[2];v+=Math.pow(Math.max(0,rr),10)*sp;}this.m[i]=mt;this.v[i]=v;this.s[i]=this.k;this.o[i]=null;};
    PxBuffer.prototype.ell=function(cx,cy,rx,ry,mt){this.k++;for(let y=Math.floor(cy-ry);y<=cy+ry;y++)for(let x=Math.floor(cx-rx);x<=cx+rx;x++){const dx=(x+.5-cx)/rx,dy=(y+.5-cy)/ry,d=dx*dx+dy*dy;if(d<=1)this.put(x,y,mt,dx,dy,Math.sqrt(1-d));}};
    PxBuffer.prototype.cap=function(x1,y1,x2,y2,r1,r2,mt){this.k++;const vx=x2-x1,vy=y2-y1,L2=vx*vx+vy*vy||1e-6,rm=Math.max(r1,r2);for(let y=Math.floor(Math.min(y1,y2)-rm);y<=Math.max(y1,y2)+rm;y++)for(let x=Math.floor(Math.min(x1,x2)-rm);x<=Math.max(x1,x2)+rm;x++){const px=x+.5,py=y+.5;let t=((px-x1)*vx+(py-y1)*vy)/L2;t=t<0?0:t>1?1:t;const rad=r1+(r2-r1)*t,dx=px-x1-vx*t,dy=py-y1-vy*t;if(dx*dx+dy*dy<=rad*rad){const nx=dx/rad,ny=dy/rad;this.put(x,y,mt,nx,ny,Math.sqrt(Math.max(0,1-nx*nx-ny*ny)));}}};
    PxBuffer.prototype.poly=function(points,mt,bulge=.75){this.k++;let cx=0,cy=0,x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const[a,b]of points){cx+=a/points.length;cy+=b/points.length;x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b);}
        let mr=0;for(const[a,b]of points)mr=Math.max(mr,Math.hypot(a-cx,b-cy));
        for(let y=Math.floor(y0);y<=y1;y++)for(let x=Math.floor(x0);x<=x1;x++){const px=x+.5,py=y+.5;let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const[xi,yi]=points[i],[xj,yj]=points[j];if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)inside=!inside;}
            if(inside){const nx=(px-cx)/mr*bulge,ny=(py-cy)/mr*bulge;this.put(x,y,mt,nx,ny,Math.sqrt(Math.max(.08,1-nx*nx-ny*ny)));}}};
    PxBuffer.prototype.px=function(x,y,c){x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=PX_W||y>=PX_H)return;const i=y*PX_W+x;this.o[i]=c;if(!this.m[i]){this.m[i]='ov';this.s[i]=this.k;}};
    PxBuffer.prototype.pixels=function(flip,ramps){const n=PX_W*PX_H,img=new Uint8ClampedArray(n*4),idx=new Int8Array(n),{m,v,s,o}=this,rim=this.L[0]<0?1:-1;
        const at=(x,y)=>x<0||y<0||x>=PX_W||y>=PX_H?-1:y*PX_W+x;
        for(let y=0;y<PX_H;y++)for(let x=0;x<PX_W;x++){const i=y*PX_W+x;if(!m[i]||m[i]==='ov')continue;let k=Math.floor(v[i]*5.2+(pxBay(x,y)-.5)*.7),occ=0;
            for(const[dx,dy]of[[0,-1],[-rim,0],[rim,0],[0,1]]){const j=at(x+dx,y+dy);if(j>=0&&m[j]&&m[j]!==m[i]&&s[j]>s[i]){occ=1;if(dy<0||dx===-rim)occ=2;}}
            idx[i]=Math.max(0,Math.min(5,k-occ));}
        const put=(x,y,c)=>{const p=(y*PX_W+(flip?PX_W-1-x:x))*4;img[p]=c[0];img[p+1]=c[1];img[p+2]=c[2];img[p+3]=255;};
        for(let y=0;y<PX_H;y++)for(let x=0;x<PX_W;x++){const i=y*PX_W+x;
            if(m[i]){let c=o[i]||ramps[m[i]][idx[i]];if(!o[i]){const j=at(x+rim,y),u=at(x,y-1);if(j<0||!m[j])c=pxMix(c,[150,215,255],.3);else if(u<0||!m[u])c=pxMix(c,[255,226,170],.25);}put(x,y,c);continue;}
            let nb=null;for(const[dx,dy]of[[0,-1],[-1,0],[1,0],[0,1]]){const j=at(x+dx,y+dy);if(j>=0&&m[j]){nb=m[j];break;}}
            if(nb)put(x,y,nb==='ov'?PX_INK:pxMix(ramps[nb][0],PX_INK,.55));}
        return img;};
    function pixelPose(state,p){const s=Math.sin(p*Math.PI*2);
        if(state==='run')return{bob:-Math.abs(Math.cos(p*Math.PI*2))*1.2,lean:.14,l1:s*.8,l2:-s*.8,a1:-s*.9,a2:s*.9,e:.9,atk:0,ch:0};
        if(state==='attack'){let k;if(p<.35)k=-.3-p/.35*.9;else if(p<.5)k=-1.2+(p-.35)/.15*2.7;else k=1.5-(p-.5)/.5*1.2;
            return{bob:0,lean:p<.35?-.12:p<.65?.2:.2*(1-(p-.65)/.35),l1:.5,l2:-.45,a1:k,a2:-.55,e:p>.38&&p<.7?0:.5,atk:p>.38&&p<.7?1:0,ch:p<.4?p/.4:0};}
        if(state==='hurt')return{bob:0,lean:-.35,l1:.35,l2:-.3,a1:-1.4,a2:-1.6,e:.4,atk:0,ch:0,hurt:1};
        return{bob:s*.6,lean:0,l1:.12,l2:-.12,a1:.25+s*.06,a2:-.2-s*.06,e:.7,atk:0,ch:0};}
    function paintCritter(b,q,state,p,tm,streamer,P){const hop=state==='run'?-Math.abs(Math.sin(p*Math.PI*2))*3:q.atk?-1:0,y0=PX_FEET+hop+q.bob*.6,x0=PX_CX-1,tw=Math.sin(tm*6)*.8;
        b.poly([[x0-6,y0-6],[x0-12,y0-9],[x0-10,y0-12+tw],[x0-15,y0-15+tw],[x0-11,y0-17+tw],[x0-13,y0-22+tw],[x0-7,y0-15],[x0-4,y0-9]],'yel',.6);
        for(const side of[-1,1])b.ell(x0+side*3.3+1,y0-1,2.6,1.6,'fur');
        b.ell(x0,y0-9,8.6,8.2,'fur');b.ell(x0+2.2,y0-5.6,5,3.8,'yel');
        b.poly([[x0+.5,y0-16.5],[x0-1.5,y0-21],[x0+1.4,y0-20],[x0+.6,y0-25.5],[x0+4.4,y0-19.5],[x0+2.4,y0-19.8],[x0+3.4,y0-16]],'yel',.5);
        b.ell(x0-5,y0-15.5,1.9,2.8,'fur');b.ell(x0+5.5,y0-15.2,1.9,2.8,'fur');
        const ey=y0-10;
        if(q.hurt){for(const ex of[x0+.5,x0+4.6]){b.px(ex,ey,PX_INK);b.px(ex+1,ey,PX_INK);}}
        else for(const[ex,big]of[[x0,0],[x0+4,1]]){b.px(ex,ey,PX_INK);b.px(ex,ey+1,[40,90,230]);b.px(ex+1,ey-1,PX_INK);b.px(ex+1,ey,[40,90,230]);b.px(ex+1,ey+1,[90,150,255]);b.px(ex,ey-1,[255,255,255]);if(big){b.px(ex+2,ey,PX_INK);b.px(ex+2,ey+1,[40,90,230]);}}
        b.px(x0+3,y0-7,P.fur[0]);b.px(x0+4,y0-6.6,P.fur[0]);
        if(streamer){b.cap(x0-4,y0-24,x0+1,y0-24.5,.9,.9,'crown');b.px(x0-4,y0-26,P.crown[5]);}}
    function paintHumanoid(b,type,q,state,tm,streamer,P,sk){
        const K=type==='titan'?1.16:1,hipY=-12.5,shY=-22.5;
        const W=(x,y)=>[PX_CX+x*K,PX_FEET+(y+q.bob)*K];
        const U=(x,y)=>{const yy=y-hipY,c=Math.cos(q.lean),s=Math.sin(q.lean);return W(x*c-yy*s,x*s+yy*c+hipY);};
        const C=(a,c,r1,r2,mt)=>b.cap(a[0],a[1],c[0],c[1],r1*K,r2*K,mt);
        const E=(a,rx,ry,mt)=>b.ell(a[0],a[1],rx*K,ry*K,mt);
        const PU=(pts,mt,bu)=>b.poly(pts.map(([x,y])=>U(x,y)),mt,bu);
        const D={kame:{pants:'slate',shoe:'white',top:'gi',glove:'slate',arm:'gi'},ninja:{pants:'dpurp',shoe:'mask',top:'violet',glove:'dpurp',arm:'violet'},
            titan:{pants:'iron',shoe:'armor',top:'dred',glove:'armor',arm:'iron'},esmeralda:{pants:'earth',shoe:'brown',top:'cream',glove:'brown',arm:'cream'}}[type];
        const w=Math.sin(tm*8)*1.2;
        const leg=(hx,a)=>{const h=W(hx,hipY),bend=state==='run'?Math.max(0,-a)*.9+.15:.08,k1=[h[0]+Math.sin(a)*6*K,h[1]+Math.cos(a)*6*K],a2=a-bend,ft=[k1[0]+Math.sin(a2)*5.8*K,k1[1]+Math.cos(a2)*5.8*K];
            C(h,k1,2.2,1.9,D.pants);C(k1,ft,1.8,1.5,type==='ninja'?'white':D.pants);if(type==='titan'||type==='esmeralda')C([k1[0]+.3,k1[1]+1.5],ft,1.9,1.7,D.shoe);b.ell(ft[0]+1.3*K,ft[1]-.4*K,2.4*K,1.4*K,D.shoe);};
        const arm=(sx,a,front)=>{const s=U(sx,shY+.8),el=[s[0]+Math.sin(a+q.lean)*5*K,s[1]+Math.cos(a+q.lean)*5*K],a2=a+q.lean+q.e*(front?1:.8),h=[el[0]+Math.sin(a2)*4.4*K,el[1]+Math.cos(a2)*4.4*K];
            C(s,el,1.75,1.5,type==='titan'?'armor':D.arm);C(el,h,1.5,1.3,type==='titan'?'armor':type==='kame'?'skin':D.arm);E(h,type==='titan'?2.1:1.6,type==='titan'?2.1:1.6,D.glove);return h;};
        // Behind the body: sash, scarf and sword, cape, hood.
        if(type==='kame'&&!sk.armor)for(const d of[0,1.6])C(U(-3,hipY-1+d*.4),U(-8.5,hipY+1.5+d+w),.9,.55,'red');
        if(sk.cape)PU([[-1.5,-24.5],[-9,-3+w],[-3.5,-2.5],[-.5,-14]],'white',.5);
        if(type==='ninja'){C(U(-1.5,shY-1.5),U(-9,shY-.5+w),1.2,.6,'scarf');C(U(-1.5,shY-.8),U(-8,shY+2.2+w*.7),1,.5,'scarf');C(U(-4.5,-15),U(3.5,-27),.8,.8,'steel');C(U(3.5,-27),U(5.5,-30),.95,.95,'grip');}
        if(type==='titan')PU([[-2,-24],[-9.5,-4+w],[-4,-3],[-.5,-14]],'crimson',.5);
        if(type==='esmeralda')PU([[-2.5,-25],[-8,-10+w],[-3,-11]],'green',.5);
        const back=arm(-1.6,q.a2,false);
        if(type==='titan')E(U(-1.8,shY+.2),3,2.6,'armor');
        if(type==='esmeralda'){b.ell(back[0]-.5,back[1],3.9,3.9,'gold');b.ell(back[0]-.5,back[1],3,3,'wood');b.px(back[0]-.5,back[1]-1,P.leaf[4]);b.px(back[0]-.5,back[1],P.leaf[3]);b.px(back[0],back[1]+1,P.leaf[2]);}
        leg(-1.7,q.l2);E(W(0,hipY),3.7,2.5,D.pants);leg(1.7,q.l1);
        C(U(0,hipY+.3),U(0,shY+1.6),3.5,4.3,D.top);
        if(type==='kame'&&sk.armor){E(U(.6,shY+3.2),4.5,3.4,'white');E(U(-2.2,shY+.4),2.4,1.7,'white');E(U(3.4,shY+.4),2.4,1.7,'white');C(U(-3.6,hipY-.6),U(3.6,hipY-.6),1,1,'gold');}
        else if(type==='kame'){PU([[.2,shY-.3],[3.8,shY-.3],[1.6,shY+3.8]],'white',.4);C(U(-3.6,hipY-.6),U(3.6,hipY-.6),1.05,1.05,'red');}
        if(type==='ninja'&&sk.cloak){PU([[-4.2,shY+1],[-5.6,-3.5+w*.4],[5.4,-3.5],[4.6,shY+1]],'violet',.35);C(U(-5.4,-4),U(5.2,-4),.7,.7,'red');C(U(-2.5,shY-1.2),U(3.2,shY-1.2),1.6,1.6,'scarf');}
        else if(type==='ninja'){C(U(-3.6,hipY-.8),U(3.6,hipY-.8),.9,.9,'mask');C(U(-2.5,shY-1.2),U(3.2,shY-1.2),1.6,1.6,'scarf');}
        if(type==='titan'){E(U(.6,shY+3),4.7,3.4,'armor');C(U(-3.6,hipY-.6),U(3.6,hipY-.6),1,1,'gold');}
        if(type==='esmeralda'){C(U(-3.5,hipY-.6),U(3.5,hipY-.6),.95,.95,'brown');C(U(-2.6,shY+.6),U(3,hipY-1.5),.6,.6,'brown');}
        const hc=U(1,-28.6),hx=hc[0],hy=hc[1];
        if(type==='titan'){
            C(U(-3,-31),U(-8.5,-32),1.4,1,'bone');C(U(-8.5,-32),U(-9.6,-36.5),1,.4,'bone');b.ell(hx,hy,6*K,6*K,'armor');C(U(-1.5,-35.5),U(3.5,-35.2),.9,.9,'crimson');
            for(let i=0;i<7;i++){b.px(hx+.2+i*.95,hy+.3,[8,6,16]);b.px(hx+.2+i*.95,hy-.7,[30,26,44]);}
            C(U(4.5,-31),U(10,-32.2),1.4,1,'bone');C(U(10,-32.2),U(11.2,-36.8),1,.4,'bone');
            for(let i=1;i<4;i++)b.px(hx+3.2,hy+.3+i,[8,6,16]);
            b.px(hx+1.3,hy+.3,[255,230,90]);b.px(hx+5,hy+.3,[255,230,90]);if(!q.hurt){b.px(hx+1.3,hy-.7,[255,250,200]);b.px(hx+5,hy-.7,[255,250,200]);}
        }else if(type==='ninja'){
            PU([[-3,-32],[-2,-38.5],[.5,-33]],'hood',.6);PU([[1.5,-33],[4.5,-38],[5,-31.5]],'hood',.6);b.ell(hx,hy,6.1,6.1,'hood');b.ell(hx+2.5,hy+1,3.4,3,sk.faceMask?'white':'mask');if(sk.faceMask){b.px(hx+2,hy+2.6,[200,40,50]);b.px(hx+4.6,hy+2.6,[200,40,50]);}
            const ey=hy+.6,glow=sk.redEyes?[[255,120,110],[230,40,50]]:[[190,245,255],[110,220,255]];if(q.hurt){b.px(hx+1.5,ey,P.scarf[5]);b.px(hx+4.4,ey,P.scarf[5]);}else for(const ex of[hx+1.2,hx+4.1]){b.px(ex,ey,glow[0]);b.px(ex+1,ey,glow[1]);}
        }else{
            if(type==='esmeralda')b.ell(hx-1.2,hy-.4,6.2,6.2,'green');
            b.ell(hx-.9,hy+.6,1.3,1.7,'skin');b.ell(hx,hy,5.6,5.6,'skin');
            const ey=hy+.4,iris=sk.redEyes?[220,40,50]:type==='kame'?[40,90,220]:[20,140,90];
            if(q.hurt){b.px(hx+1,ey,PX_INK);b.px(hx+4,ey-.5,PX_INK);b.px(hx+4,ey+.5,PX_INK);b.px(hx+3,hy+3.6,[120,30,40]);}
            else{b.px(hx+1,ey,PX_INK);b.px(hx+1,ey-1,iris);b.px(hx+3.7,ey,PX_INK);b.px(hx+4.7,ey,iris);b.px(hx+3.7,ey-1,[255,255,255]);b.px(hx+4.7,ey-1,iris);
                b.px(hx+2.5,hy+3.6,P.skin[1]);b.px(hx+3.5,hy+3.6,P.skin[1]);
                if(type==='kame'&&(q.ch>0||q.atk)){b.px(hx+3,hy+3.6,[110,25,35]);b.px(hx+3,hy+4.5,[110,25,35]);}
                const brow=type==='kame'?P.hair[1]:P.brown[1];b.px(hx+.5,ey-2.4,brow);b.px(hx+1.5,ey-2,brow);b.px(hx+3.5,ey-2,brow);b.px(hx+4.5,ey-2.4,brow);}
            if(type==='kame')PU([[6,-29.5],[5.5,-33],[3,-32],[4,-37],[0,-34],[-.5,-40],[-2.8,-34.2],[-7,-37.5],[-5.4,-31.5],[-9.5,-31],[-5.4,-28],[-7.5,-24.5],[-3.8,-26.5],[-2.4,-29.6],[1.5,-31],[4,-30]],q.ch>.5||q.atk?'hairL':'hair',.7);
            if(type==='esmeralda'){PU([[-5.2,-28.6],[-4.6,-33.4],[-.5,-34.8],[4,-34],[6.4,-31],[5.8,-29.2],[4.4,-30.4],[3.3,-28.6],[2,-30.6],[.4,-28.8],[-1.2,-31]],'green',.7);b.px(hx+2.4,hy-1.6,P.brown[3]);b.px(hx+4.6,hy-1.6,P.brown[2]);}
        }
        if(streamer){const top=type==='titan'?hy-7.5:type==='ninja'?hy-8:hy-8.5;b.cap(hx-3,top+1,hx+3,top+1,1,1,'crown');for(const dx of[-3,0,3])b.px(hx+dx,top-.6,P.crown[5]);}
        const hand=arm(1.9,q.a1,true);
        if(type==='esmeralda'){const ang=q.atk?.25:-1.25,dx=Math.cos(ang),dy=Math.sin(ang);
            const len=q.atk?8.5:11;b.cap(hand[0]+dx*1.5,hand[1]+dy*1.5,hand[0]+dx*len,hand[1]+dy*len,.85,.5,'steel');b.cap(hand[0]-dy*2.2+dx,hand[1]+dx*2.2+dy,hand[0]+dy*2.2+dx,hand[1]-dx*2.2+dy,.6,.6,'gold');}}
    function pixelFighterKind(archetype){return PX_ACCENT[archetype]?archetype:'kame';}
    // Pure: returns the RGBA pixels of one frame (50×54). Used by the cache and the tests.
    function buildPixelFighter(archetype,state='idle',frame=0,facing=1,streamer=false,skin=0){
        const type=pixelFighterKind(archetype),st=PX_FRAMES[state]?state:'idle',count=PX_FRAMES[st],fr=((Math.floor(frame)%count)+count)%count;
        const q=pixelPose(st,fr/count),b=new PxBuffer(facing<0?.62:-.62),tm=fr*.12,sk=pxSkin(type,skin),ramps=pxSkinRamps(type,sk,streamer);
        if(type==='trueno')paintCritter(b,q,st,fr/count,tm,streamer,ramps);else paintHumanoid(b,type,q,st,tm,streamer,ramps,sk);
        return b.pixels(facing<0,ramps);
    }
    function pixelFighterSkins(archetype){return(PX_SKINS[pixelFighterKind(archetype)]||PX_SKINS.kame).map(sk=>sk.name);}
    const pixelFighterCache=new Map(),MAX_PIXEL_FIGHTER_FRAMES=1600;
    function pixelFighterSprite(archetype,state='idle',frame=0,facing=1,streamer=false,skin=0){
        const type=pixelFighterKind(archetype),st=PX_FRAMES[state]?state:'idle',count=PX_FRAMES[st],fr=((Math.floor(frame)%count)+count)%count,f=facing<0?-1:1;
        const sk=((Math.floor(Number(skin)||0)%PX_SKIN_COUNT)+PX_SKIN_COUNT)%PX_SKIN_COUNT;
        const key=`${type}|${st}|${fr}|${f}|${streamer?1:0}|${sk}`;
        let sprite=pixelFighterCache.get(key);if(sprite)return sprite;
        if(typeof document==='undefined'||!document.createElement)return null;
        sprite=document.createElement('canvas');sprite.width=PX_W;sprite.height=PX_H;
        const g=sprite.getContext('2d');if(!g)return null;
        const data=g.createImageData(PX_W,PX_H);data.data.set(buildPixelFighter(type,st,fr,f,streamer,sk));g.putImageData(data,0,0);
        pixelFighterCache.set(key,sprite);
        if(pixelFighterCache.size>MAX_PIXEL_FIGHTER_FRAMES)pixelFighterCache.delete(pixelFighterCache.keys().next().value);
        return sprite;
    }
    // Feet stand on (x,y). The art keeps the height the old round fighters
    // used: 34 art pixels ≈ 3 radii, so r=17.5 gives 1.5 world units per pixel.
    function pixelFighterScale(r=17.5){return r*3/PX_ART_HEIGHT;}
    function drawPixelFighter(ctx,{x=0,y=0,r=17.5,archetype='kame',state='idle',frame=0,facing=1,streamer=false,skin=0}={}){
        const sprite=pixelFighterSprite(archetype,state,frame,facing,streamer,skin);if(!sprite)return false;
        const s=pixelFighterScale(r),smoothing=ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(sprite,x-PX_CX*s,y-PX_FEET*s,PX_W*s,PX_H*s);
        ctx.imageSmoothingEnabled=smoothing;
        return true;
    }
    // Highest painted row of each class over every frame and the streamer
    // crown (test/pixel-fighters.test.mjs re-measures it). Labels sit above
    // this line so a name never covers a head, and they do not bounce per frame.
    const PX_TOP_ROW=Object.freeze({kame:9,ninja:11,titan:4,trueno:21,esmeralda:11});
    function pixelFighterHeadroom(archetype,r=17.5){return (PX_FEET-PX_TOP_ROW[pixelFighterKind(archetype)])*pixelFighterScale(r);}
    const PIXEL_FIGHTER=Object.freeze({width:PX_W,height:PX_H,centerX:PX_CX,feetY:PX_FEET,artHeight:PX_ART_HEIGHT,frames:PX_FRAMES,topRow:PX_TOP_ROW});
    root.ArenaRender=Object.freeze({pixelFighterSkins,PIXEL_SKIN_COUNT:PX_SKIN_COUNT,drawPixelFighter,pixelFighterHeadroom,pixelFighterSprite,buildPixelFighter,pixelFighterScale,PIXEL_FIGHTER,drawFighterArt,FIGHTER_ART_EXTENT,shade,intersects,effectVisible,drawSpecialEffects,reserveParticleSlots,drawParticles,paintCachedViewport,createDiagnostics,budgets});
})(globalThis);
// v0.56 · Original icons (drawn for Arena Live, not taken from any icon pack) and
// drawn combat effects. Emoji stay in the game's text as plain markers; the
// canvas and the menus show these icons in their place, so the look no longer
// depends on each phone's emoji font. Visual only: no RNG, no clock, no state.
(function(root){
    'use strict';
    const ICON_PATHS=Object.freeze({"settings":"M8.8 12a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4 5.3 5.3M5.5 12a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0","sound":"M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11","mute":"M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5","music":"M9 18V6l10-2v12M4 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M14 16a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0","play":"M7 4.5v15l12-7.5z","pause":"M7.5 5v14M16.5 5v14","forward":"M3.5 6v12l8-6zM12.5 6v12l8-6z","trophy":"M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M8 20.5h8M9.5 17.5h5","crown":"M3.5 8l4 3.5L12 5l4.5 6.5 4-3.5-1.8 10H5.3zM5.5 20.5h13","medal1":"M8 2.5l2.5 6M16 2.5l-2.5 6M6 15a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M11 13l1.5-1v6","medal2":"M8 2.5l2.5 6M16 2.5l-2.5 6M6 15a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M10.2 13a1.9 1.9 0 0 1 3.6.6c0 1.4-3.6 2.4-3.6 4.4h3.8","medal3":"M8 2.5l2.5 6M16 2.5l-2.5 6M6 15a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M10.3 12.4h3.4l-1.8 2.2a1.8 1.8 0 1 1-1.7 2.6","fire":"M12 21.5c-4 0-6.5-2.7-6.5-6 0-4 3.5-5.5 3.5-9.5 2.5 1.5 3.5 3.5 3.5 5.5 1-1 1.5-2.2 1.5-3.5 2.5 2 4.5 4.6 4.5 7.5 0 3.3-2.5 6-6.5 6zM12 21.5c-1.6 0-2.7-1.1-2.7-2.6 0-1.7 1.5-2.4 2.2-4 1.6 1 3.2 2.2 3.2 4 0 1.5-1.1 2.6-2.7 2.6z","gift":"M4.5 8.5h15a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-15a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1zM5 12.5v8h14v-8M12 8.5v12M12 8.5C10 4 6.5 4.5 7 7c.3 1.3 2.5 1.5 5 1.5zM12 8.5c2-4.5 5.5-4 5-1.5-.3 1.3-2.5 1.5-5 1.5z","star":"M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z","heart":"M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20z","shield":"M12 3l7.5 3v5.5c0 4.7-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.8-7.5-9.5V6zM9 12l2.2 2.2L15.5 10","bolt":"M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z","sword":"M19.5 3.5l-1 4.5-9.5 9.5-3-3L15.5 5zM5 13.5l5.5 5.5M4 20l3-3","swords":"M4 4l12.5 12.5M20 4L7.5 16.5M13.5 18.5l5-5M5.5 13.5l5 5M17 19.5l2.5-2.5M7 19.5L4.5 17","users":"M5.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0M2.5 20c.5-3.6 3.2-5.5 6.5-5.5s6 1.9 6.5 5.5M15.5 4.8a3.3 3.3 0 0 1 0 6.4M17.5 14.8c2 .7 3.5 2.4 4 5.2","user":"M8 8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M4.5 21c.6-4 3.6-6.5 7.5-6.5s6.9 2.5 7.5 6.5","chat":"M4 5.5h16v10H10l-4.5 4v-4H4zM8 9.5h8M8 12.5h5","timer":"M4.5 13.5a7.5 7.5 0 1 0 15 0a7.5 7.5 0 1 0 -15 0M12 9.5v4l2.5 2M9.5 2.5h5M18.5 6.5l1.5-1.5","hourglass":"M6.5 3h11M6.5 21h11M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9M9.5 18.5h5","globe":"M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M3.5 12h17M12 3.5c2.5 2.6 3.5 5.5 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.5-3.5-8.5s1-5.9 3.5-8.5z","eye":"M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0","eyeOff":"M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM4 4l16 16","warning":"M12 3.5l9.5 16.5h-19zM12 10v4.5M12 17.2v.3","check":"M4.5 12.5l5 5 10-11","close":"M6 6l12 12M18 6L6 18","refresh":"M19.5 9A8 8 0 0 0 5 7.5M4.5 15A8 8 0 0 0 19 16.5M5 3.5v4h4M19 20.5v-4h-4","block":"M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M6 6l12 12","target":"M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M7.5 12a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0M12 2v4M12 18v4M2 12h4M18 12h4","spark":"M12 3c.8 4.5 2.5 6.2 7 7-4.5.8-6.2 2.5-7 7-.8-4.5-2.5-6.2-7-7 4.5-.8 6.2-2.5 7-7zM19 15.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z","wing":"M20.5 4.5C12 5 6 9 3.5 19.5 6.5 16 9.5 14.5 13 14c-1.5-.5-3-.5-4.5 0 2.5-2.5 5.5-3.5 8.5-3.5-1.5-.7-3-.8-4.5-.5 2.8-2.3 5.5-3.5 8-5.5z","coin":"M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M14.8 9a3 3 0 0 0-2.8-1.5c-1.7 0-2.8.9-2.8 2.1 0 2.9 5.8 1.5 5.8 4.4 0 1.3-1.2 2.2-3 2.2a3.2 3.2 0 0 1-3-1.7M12 6v1.5M12 16.2v1.8","burst":"M12 2.5l1.8 5 4.7-2.6-1.9 5 5 1.6-5 1.6 1.9 5-4.7-2.6-1.8 5-1.8-5-4.7 2.6 1.9-5-5-1.6 5-1.6-1.9-5 4.7 2.6z","gamepad":"M7 8h10a4.5 4.5 0 0 1 4.3 5.7l-.9 3.3a2.3 2.3 0 0 1-4 .8L14.5 16h-5l-1.9 1.8a2.3 2.3 0 0 1-4-.8l-.9-3.3A4.5 4.5 0 0 1 7 8zM7.5 10.5v3M6 12h3M15.5 11.5v.1M17.5 13v.1","flask":"M9.5 3h5M10.5 3v6L5 18.5A1.8 1.8 0 0 0 6.6 21h10.8a1.8 1.8 0 0 0 1.6-2.5L13.5 9V3M7.5 15h9","monitor":"M4 4h16a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1 -1.5 1.5h-16a1.5 1.5 0 0 1 -1.5 -1.5v-9.5a1.5 1.5 0 0 1 1.5 -1.5zM8.5 20.5h7M12 16.5v4","fullscreen":"M3.5 9V3.5H9M15 3.5h5.5V9M20.5 15v5.5H15M9 20.5H3.5V15","scale":"M12 3.5v17M7 20.5h10M4.5 7.5h15M4.5 7.5l-2.5 6a2.8 2.8 0 0 0 5 0zM19.5 7.5l-2.5 6a2.8 2.8 0 0 0 5 0z","plus":"M12 5v14M5 12h14","bot":"M7 8h10a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1 -2.5 2.5h-10a2.5 2.5 0 0 1 -2.5 -2.5v-6a2.5 2.5 0 0 1 2.5 -2.5zM12 8V4.5M11 3.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M9 13v.1M15 13v.1M9.5 16.2h5M2.5 12.5v3M21.5 12.5v3","gem":"M7 4h10l4 5.5-9 11-9-11zM3 9.5h18M9.5 4L8 9.5l4 11 4-11L14.5 4","handshake":"M2.5 11l4-4.5 4 1.5 3.5-1.5 7.5 4.5M2.5 11l7 7.5c1 1 2.2.6 2.5-.3M12 18.2c1 .8 2.3.3 2.5-.6 1 .6 2.2 0 2.2-1 1 .3 1.8-.4 1.8-1.3l-6-5.3-2.5 1.5c-1.2.7-2.7-.4-2-1.7L9.5 8","broadcast":"M10 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2","sliders":"M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M7 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M4 12h5M13 12h7M9 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0","door":"M5.5 21V3.5h11V21M3.5 21h17M13 12.5v.1M16.5 5.5l3 1.5V21","camera":"M4.5 7h9a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-9a2 2 0 0 1 -2 -2v-6a2 2 0 0 1 2 -2zM15.5 10.5l6-3v9l-6-3","dice":"M6.5 3.5h11a3 3 0 0 1 3 3v11a3 3 0 0 1 -3 3h-11a3 3 0 0 1 -3 -3v-11a3 3 0 0 1 3 -3zM8.5 8.5v.1M15.5 8.5v.1M12 12v.1M8.5 15.5v.1M15.5 15.5v.1","phone":"M8.5 2.5h7a2 2 0 0 1 2 2v15a2 2 0 0 1 -2 2h-7a2 2 0 0 1 -2 -2v-15a2 2 0 0 1 2 -2zM11 18.5h2","question":"M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M9.5 9.5a2.6 2.6 0 0 1 5 .8c0 1.7-2.5 2-2.5 3.7M12 16.8v.2","stadium":"M3 9a9 3.5 0 1 0 18 0a9 3.5 0 1 0 -18 0M3 9v6c0 1.9 4 3.5 9 3.5s9-1.6 9-3.5V9M7.5 12v5.5M16.5 12v5.5","glove":"M7 10V6.5A3.5 3.5 0 0 1 10.5 3h3A4.5 4.5 0 0 1 18 7.5V13a5 5 0 0 1-5 5H9.5A3.5 3.5 0 0 1 6 14.5V13a2 2 0 0 1 2-2h3M8 18v3h8v-3","masks":"M3 4.5c2.5 1 5.5 1 8 0v5.5a4 4 0 0 1-8 0zM5.5 8.5v.1M8.5 8.5v.1M5.5 11a1.6 1.6 0 0 0 3 0M13 9.5c2.5 1 5.5 1 8 0V15a4 4 0 0 1-8 0zM15.5 13.5v.1M18.5 13.5v.1M15.5 17a1.6 1.6 0 0 1 3 0","pointer":"M9.5 13V4.5a1.5 1.5 0 0 1 3 0V11l5 1.2a2 2 0 0 1 1.5 2.2l-.8 5.1a2 2 0 0 1-2 1.5H11a2 2 0 0 1-1.6-.8L5.8 15.7a1.4 1.4 0 0 1 2-2z","ruler":"M3.5 20.5V3.5l17 17zM3.5 9h2M3.5 13h3M3.5 17h2M7.5 16.5h4l-4-4z","puzzle":"M4 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4h-4a2 2 0 1 0-4 0H4v-4a2 2 0 1 0 0-4z","infinity":"M12 12c-2-2.5-3.5-4-5.5-4a4 4 0 0 0 0 8c2 0 3.5-1.5 5.5-4s3.5-4 5.5-4a4 4 0 0 1 0 8c-2 0-3.5-1.5-5.5-4z","slow":"M3 17.5h13.5a4 4 0 0 0 4-4v-1a2.5 2.5 0 0 0-5 0M4 13.5a5.5 4 0 1 0 11 0a5.5 4 0 1 0 -11 0M7 17.5l-1 2.5M12.5 17.5l1 2.5","search":"M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0M15.5 15.5L21 21","leaf":"M5 19C5 10 10 4.5 20 4c0 10-5.5 15-14 15zM5 19l9-9","pencil":"M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM14 7l3.5 3.5","mic":"M12 2.5h0a3 3 0 0 1 3 3v5.5a3 3 0 0 1 -3 3h0a3 3 0 0 1 -3 -3v-5.5a3 3 0 0 1 3 -3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v4M8.5 21.5h7","bulb":"M9 17.5h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1 1.4-1 3h-5c0-1.6-.2-2.4-1-3z","dot":"M5.5 12a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0","ko":"M5 11a7 7 0 0 1 14 0v4.5h-2.5v3.5h-9v-3.5H5zM8.5 9.5l2.5 2.5M11 9.5l-2.5 2.5M13 9.5l2.5 2.5M15.5 9.5L13 12M10.5 16v3M13.5 16v3","fist":"M6 10.5V8a2 2 0 0 1 4 0M10 8V6.5a2 2 0 0 1 4 0V8M14 8a2 2 0 0 1 4 0v5.5a7 7 0 0 1-7 7h-.5A5.5 5.5 0 0 1 5 15v-2.5a2 2 0 0 1 2-2h3a2 2 0 0 1 0 4H8","battery":"M4.5 7h13a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-13a2 2 0 0 1 -2 -2v-6a2 2 0 0 1 2 -2zM21.5 10.5v3M6 10v4M9.5 10v4M13 10v4","vote":"M4 13.5h16v7H4zM7.5 13.5V4.5h9v9M10 9l1.5 1.5 3-3","mask":"M4 9.5C4 6 7.6 3.5 12 3.5S20 6 20 9.5V13c0 4-3.6 7.5-8 7.5S4 17 4 13zM4 11h16M8 11l.8 2h3.2M16 11l-.8 2H12","helm":"M5 13a7 7 0 0 1 14 0v5H5zM5 13H2.5c0-3 1-6 3-8M19 13h2.5c0-3-1-6-3-8M9 13.5h6M12 13.5v4.5","comet":"M15 9M11 9a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M12 12L3 21M10 9.5L3.5 16M14.5 14L8 20.5","spiral":"M12 12.5a1.5 1.5 0 1 1 1.5-1.5 3 3 0 0 1-3 3 4.5 4.5 0 0 1-4.5-4.5A6 6 0 0 1 12 3.5a7.5 7.5 0 0 1 7.5 7.5 9 9 0 0 1-9 9","wind":"M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7","hand":"M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v7M14 10.5V5.5a1.5 1.5 0 0 1 3 0V13M17 12v-2a1.5 1.5 0 0 1 3 0v4a7 7 0 0 1-7 7h-1.5a6 6 0 0 1-4.7-2.3L3.5 15a1.5 1.5 0 0 1 2.4-1.8L8 15.5"});
    const ICON_COLORS=Object.freeze({"medal1":"#fbbf24","medal2":"#cbd5e1","medal3":"#d97706","crown":"#fbbf24","trophy":"#fbbf24","heart":"#f43f5e","fire":"#fb923c","bolt":"#facc15","shield":"#38bdf8","gem":"#22d3ee","star":"#facc15","spark":"#fde68a","leaf":"#4ade80","burst":"#fb923c","gift":"#f472b6","coin":"#facc15","block":"#f43f5e","warning":"#fbbf24","check":"#4ade80","comet":"#fb923c","spiral":"#67e8f9","wing":"M20.5 4.5C12 5 6 9 3.5 19.5 6.5 16 9.5 14.5 13 14c-1.5-.5-3-.5-4.5 0 2.5-2.5 5.5-3.5 8.5-3.5-1.5-.7-3-.8-4.5-.5 2.8-2.3 5.5-3.5 8-5.5z","ko":"#f43f5e","battery":"#4ade80"});
    const EMOJI_ICONS=Object.freeze({"⚡":"bolt","🎮":"gamepad","🕹":"gamepad","❤️":"heart","❤":"heart","♥":"heart","💬":"chat","👥":"users","⚔️":"swords","⚔":"swords","🔄":"refresh","🔁":"refresh","💥":"burst","🧪":"flask","🖥":"monitor","🖥️":"monitor","📺":"monitor","⛶":"fullscreen","⏱️":"timer","⏱":"timer","⏰":"timer","⏳":"hourglass","⌛":"hourglass","⚖️":"scale","⚖":"scale","🏆":"trophy","➕":"plus","🤖":"bot","⭐":"star","🌟":"star","🌠":"star","💎":"gem","🔹":["gem","#60a5fa"],"🔊":"sound","🔇":"mute","🎯":"target","👑":"crown","🤝":"handshake","📡":"broadcast","🎛":"sliders","🎛️":"sliders","🧰":"settings","🔥":"fire","🚪":"door","🎥":"camera","🎲":"dice","⏩":"forward","📱":"phone","🌐":"globe","❔":"question","👁":"eye","👁️":"eye","🙈":"eyeOff","⚙":"settings","⚙️":"settings","🏟️":"stadium","🏟":"stadium","🥊":"glove","🎭":"masks","⏸️":"pause","⏸":"pause","▶️":"play","👇":"pointer","👆":"pointer","👉":"pointer","📐":"ruler","🧩":"puzzle","🛡️":"shield","🛡":"shield","♾️":"infinity","♾":"infinity","🪽":"wing","💜":["heart","#a855f7"],"💚":["heart","#4ade80"],"✨":"spark","✦":"spark","🐢":"slow","🐌":"slow","💸":"coin","🪙":"coin","💰":"coin","🔎":"search","🔍":"search","🌿":"leaf","⚠️":"warning","⚠":"warning","✏️":"pencil","✏":"pencil","✅":"check","✔️":"check","🚫":"block","⛔":"block","🌀":"spiral","🌪":"spiral","🌪️":"spiral","🎙️":"mic","🎙":"mic","☄️":"comet","☄":"comet","🔴":["dot","#ef4444"],"🔵":["dot","#3b82f6"],"🟣":["dot","#a855f7"],"🟢":["dot","#22c55e"],"🥷":"mask","🗿":"helm","💡":"bulb","🎵":"music","🎶":"music","💀":"ko","🥉":"medal3","🥈":"medal2","🥇":"medal1","🏅":"medal1","👊":"fist","💪":"fist","🔋":"battery","🎁":"gift","🗳":"vote","🗳️":"vote","🗡":"sword","🗡️":"sword","👤":"user","👋":"hand","💨":"wind","🌩":"bolt","🌩️":"bolt","❌":"close","✖️":"close"});
    const keys=Object.keys(EMOJI_ICONS).sort((a,b)=>b.length-a.length);
    const EMOJI_RE=new RegExp('('+keys.map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\uFE0F?','gu');
    const QUICK=/[\u2190-\u2BFF\u2600-\u27BF\uD83C-\uD83E]/;
    function iconForEmoji(emoji){
        const v=EMOJI_ICONS[emoji]||EMOJI_ICONS[String(emoji).replace(/\uFE0F/g,'')];if(!v)return null;
        return Array.isArray(v)?{name:v[0],color:v[1]}:{name:v,color:ICON_COLORS[v]||null};
    }
    const splitCache=new Map();
    // Text -> null when it has no known emoji, else a list of strings and icons.
    function splitIconText(text){
        const s=String(text??'');if(!QUICK.test(s))return null;
        if(splitCache.has(s))return splitCache.get(s);
        const parts=[];let last=0,found=false,m;EMOJI_RE.lastIndex=0;
        while((m=EMOJI_RE.exec(s))){if(m.index>last)parts.push(s.slice(last,m.index));parts.push(iconForEmoji(m[1]));found=true;last=m.index+m[0].length;}
        if(last<s.length)parts.push(s.slice(last));
        const out=found?parts:null;
        if(splitCache.size>800)splitCache.delete(splitCache.keys().next().value);
        splitCache.set(s,out);return out;
    }
    const pathCache=new Map();
    function iconPath(name){
        if(typeof root.Path2D!=='function'||!ICON_PATHS[name])return null;
        let p=pathCache.get(name);if(!p){p=new root.Path2D(ICON_PATHS[name]);pathCache.set(name,p);}return p;
    }
    // Draws one icon with its top-left corner at x,y and the given size in px.
    function drawIcon(ctx,name,x,y,size,color,outlineColor=null,outlineWidth=0){
        const p=iconPath(name);if(!p||!ctx)return false;
        ctx.save();ctx.translate(x,y);ctx.scale(size/24,size/24);ctx.lineCap='round';ctx.lineJoin='round';
        if(outlineColor){ctx.strokeStyle=outlineColor;ctx.lineWidth=2.3+outlineWidth*24/size;ctx.stroke(p);if(name==='dot'){ctx.fillStyle=outlineColor;ctx.fill(p);}}
        else if(name==='dot'){ctx.fillStyle=color;ctx.fill(p);}
        else{ctx.strokeStyle=color;ctx.lineWidth=2.3;ctx.stroke(p);}
        ctx.restore();return true;
    }
    const fontSizes=new Map();
    function fontPx(font){let v=fontSizes.get(font);if(v===undefined){const m=/(\d+(?:\.\d+)?)px/.exec(font||'');v=m?Number(m[1]):10;fontSizes.set(font,v);}return v;}
    const TOP={alphabetic:.82,ideographic:.92,middle:.5,top:-.05,hanging:0,bottom:1};
    let nativeFill=null,nativeStroke=null,nativeMeasure=null;
    // Text widths beside icons are cached per font so an unchanged frame measures nothing.
    const widthCache=new Map();
    function textWidth(ctx,text){
        const key=ctx.font+'\u0000'+text;let w=widthCache.get(key);
        if(w===undefined){w=nativeMeasure.call(ctx,text).width;if(widthCache.size>1200)widthCache.clear();widthCache.set(key,w);}
        return w;
    }
    if(root.document?.fonts?.addEventListener)root.document.fonts.addEventListener('loadingdone',()=>widthCache.clear());
    function drawRun(ctx,parts,x,y,maxWidth,stroke){
        const size=fontPx(ctx.font),icon=size*1.12,widths=parts.map(p=>typeof p==='string'?textWidth(ctx,p):icon);
        const total=widths.reduce((a,b)=>a+b,0),align=ctx.textAlign,rtl=ctx.direction==='rtl';
        let left=align==='center'?x-total/2:(align==='right'||(align==='end'&&!rtl)||(align==='start'&&rtl))?x-total:x;
        const squeeze=Number.isFinite(maxWidth)&&maxWidth>0&&total>maxWidth?maxWidth/total:1;
        const top=y-size*(TOP[ctx.textBaseline]??.82)+size*.02;
        ctx.textAlign='left';
        if(squeeze!==1){ctx.save();ctx.translate(left,0);ctx.scale(squeeze,1);left=0;}
        let cx=left;
        for(let i=0;i<parts.length;i++){
            const p=parts[i];
            if(typeof p==='string'){if(stroke)nativeStroke.call(ctx,p,cx,y);else nativeFill.call(ctx,p,cx,y);}
            else if(stroke)drawIcon(ctx,p.name,cx+size*.06,top,size,null,ctx.strokeStyle,ctx.lineWidth);
            else drawIcon(ctx,p.name,cx+size*.06,top,size,p.color||ctx.fillStyle);
            cx+=widths[i];
        }
        if(squeeze!==1)ctx.restore();
        ctx.textAlign=align;
    }
    function installCanvasIcons(){
        const proto=root.CanvasRenderingContext2D?.prototype;
        if(!proto||proto.__arenaIcons||typeof root.Path2D!=='function')return false;
        nativeFill=proto.fillText;nativeStroke=proto.strokeText;nativeMeasure=proto.measureText;
        proto.fillText=function(text,x,y,maxWidth){const parts=splitIconText(text);if(!parts)return nativeFill.apply(this,arguments);drawRun(this,parts,x,y,maxWidth,false);};
        proto.strokeText=function(text,x,y,maxWidth){const parts=splitIconText(text);if(!parts)return nativeStroke.apply(this,arguments);drawRun(this,parts,x,y,maxWidth,true);};
        Object.defineProperty(proto,'__arenaIcons',{value:true});
        if(root.OffscreenCanvasRenderingContext2D?.prototype&&!root.OffscreenCanvasRenderingContext2D.prototype.__arenaIcons){
            const op=root.OffscreenCanvasRenderingContext2D.prototype,f=op.fillText,s=op.strokeText,m=op.measureText;
            const run=(ctx,text,x,y,mw,stroke)=>{const a=nativeFill,b=nativeStroke,c=nativeMeasure;nativeFill=f;nativeStroke=s;nativeMeasure=m;try{drawRun(ctx,splitIconText(text),x,y,mw,stroke);}finally{nativeFill=a;nativeStroke=b;nativeMeasure=c;}};
            op.fillText=function(text,x,y,mw){if(!splitIconText(text))return f.apply(this,arguments);run(this,text,x,y,mw,false);};
            op.strokeText=function(text,x,y,mw){if(!splitIconText(text))return s.apply(this,arguments);run(this,text,x,y,mw,true);};
            Object.defineProperty(op,'__arenaIcons',{value:true});
        }
        return true;
    }
    // Menus: each emoji becomes an icon; the emoji stays in a visually hidden
    // span so textContent and copied text read exactly as before.
    const SKIP=new Set(['SCRIPT','STYLE','TEXTAREA','OPTION','OPTGROUP','SELECT','TITLE','NOSCRIPT','CANVAS','INPUT']);
    function iconMarkup(doc,emoji,info){
        const wrap=doc.createElement('span');wrap.className='aic';wrap.dataset.ic=info.name;if(info.color)wrap.style.color=info.color;
        wrap.innerHTML=`<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#aic-${info.name}"></use></svg>`;
        const hidden=doc.createElement('span');hidden.className='aic-t';hidden.textContent=emoji;wrap.appendChild(hidden);return wrap;
    }
    function decorateText(node){
        const parent=node.parentNode;if(!parent||parent.nodeType!==1)return;
        if(SKIP.has(parent.nodeName)||parent.closest?.('.aic,svg,[contenteditable="true"],[data-no-icons],[data-cabin-html]'))return;
        const s=node.nodeValue;const parts=splitIconText(s);if(!parts)return;
        // One wrapper keeps the run a single item inside flex or grid parents, so the
        // layout and innerText read as one line, as the plain text did.
        const doc=node.ownerDocument,frag=doc.createElement('span');frag.className='aic-run';
        let last=0,m;EMOJI_RE.lastIndex=0;
        while((m=EMOJI_RE.exec(s))){if(m.index>last)frag.appendChild(doc.createTextNode(s.slice(last,m.index)));const info=iconForEmoji(m[1]);frag.appendChild(info?iconMarkup(doc,m[0],info):doc.createTextNode(m[0]));last=m.index+m[0].length;}
        if(last<s.length)frag.appendChild(doc.createTextNode(s.slice(last)));
        parent.replaceChild(frag,node);
    }
    function decorate(rootNode){
        if(!rootNode)return;
        if(rootNode.nodeType===3){decorateText(rootNode);return;}
        if(rootNode.nodeType!==1&&rootNode.nodeType!==11)return;
        if(rootNode.nodeType===1&&(SKIP.has(rootNode.nodeName)||rootNode.closest?.('.aic,svg')))return;
        const doc=rootNode.ownerDocument||rootNode,walker=doc.createTreeWalker(rootNode,4),found=[];
        while(walker.nextNode()){const t=walker.currentNode;if(QUICK.test(t.nodeValue))found.push(t);}
        for(const t of found)decorateText(t);
    }
    function installMenuIcons(doc){
        if(!doc?.body||doc.documentElement.dataset.arenaIcons==='1')return false;
        doc.documentElement.dataset.arenaIcons='1';
        const symbols=Object.entries(ICON_PATHS).map(([k,d])=>`<symbol id="aic-${k}" viewBox="0 0 24 24"><path d="${d}"/></symbol>`).join('');
        const holder=doc.createElement('div');holder.setAttribute('aria-hidden','true');holder.style.cssText='position:absolute;width:0;height:0;overflow:hidden';
        holder.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0">${symbols}</svg>`;doc.body.prepend(holder);
        const style=doc.createElement('style');
        style.textContent='.aic{display:inline-block;position:relative;width:1.12em;height:1.12em;vertical-align:-.2em;line-height:1}.aic svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;display:inline-block;vertical-align:top}.aic[data-ic="dot"] svg{fill:currentColor;stroke:none}.aic-t{font-size:0;color:transparent;user-select:text}';
        doc.head.appendChild(style);
        decorate(doc.body);
        if(typeof root.MutationObserver==='function'){
            let queue=[],scheduled=false;
            const flush=()=>{scheduled=false;const list=queue;queue=[];for(const n of list)if(n.isConnected)decorate(n);};
            new root.MutationObserver(records=>{
                for(const r of records){if(r.type==='characterData')queue.push(r.target);else for(const n of r.addedNodes)if(!(n.nodeType===1&&n.classList?.contains('aic')))queue.push(n);}
                if(queue.length&&!scheduled){scheduled=true;Promise.resolve().then(flush);}
            }).observe(doc.body,{childList:true,subtree:true,characterData:true});
        }
        return true;
    }
    if(root.document){
        installCanvasIcons();
        const start=()=>installMenuIcons(root.document);
        if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',start,{once:true});else start();
    }
    root.ArenaIcons=Object.freeze({ICON_PATHS,EMOJI_ICONS,iconForEmoji,splitIconText,drawIcon,installCanvasIcons,installMenuIcons,decorate});

    // Drawn combat effects: pixel particles in world space, stepped once per
    // simulation frame and drawn on every capture.
    const FX_COLORS=Object.freeze({white:'#ffffff',yel:'#ffd84a',org:'#ff8a2a',red:'#ff3b4e',cyan:'#5ee8ff',green:'#4ade80',lime:'#bef264',dust:'#cbd5e1'});
    const FX_MAX=420;let seed=97;
    function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647;}
    const FX={
        doublejump(x,y,P){for(let i=0;i<10;i++){const a=Math.PI+i/9*Math.PI;P.push({x,y:y+12,vx:Math.cos(a)*1.4,vy:Math.sin(a)*.25,life:22,c:'dust',s:2});}
            P.push({ring:1,x,y:y+12,r:3,vr:1.1,flat:.35,life:14,c:'white'});for(const d of[-1,1])P.push({wing:d,x:x+d*6,y:y+4,life:16,c:'cyan'});},
        hit(x,y,P){P.push({star:4,x,y,r:10,life:8,c:'white'});P.push({ring:1,x,y,r:2,vr:1.2,life:7,c:'yel'});for(let i=0;i<8;i++){const a=rnd()*6.28;P.push({x,y,vx:Math.cos(a)*1.8,vy:Math.sin(a)*1.8-.4,g:.12,life:14,c:i%2?'yel':'white',s:1});}},
        crit(x,y,P){P.push({flash:1,x,y,r:16,life:5,c:'white'});P.push({star:8,x,y,r:15,life:10,c:'yel'});P.push({ring:1,x,y,r:4,vr:2.2,life:11,c:'org'});
            for(let i=0;i<14;i++){const a=rnd()*6.28,v=1.5+rnd()*2;P.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-.6,g:.14,life:20,c:['yel','org','white'][i%3],s:2});}},
        shield(x,y,P){P.push({hex:1,x:x+9,y,life:16,c:'cyan'});for(let i=0;i<6;i++)P.push({x:x+10,y:y-8+i*3,vx:.9+rnd(),vy:rnd()-.5,life:12,c:'white',s:1});},
        heal(x,y,P){for(let i=0;i<6;i++)P.push({plus:1,x:x-10+rnd()*20,y:y+6-rnd()*8,vy:-.45-rnd()*.3,life:30+i*3,c:i%2?'green':'lime'});},
        power(x,y,P){P.push({bolt:1,x,y:y-34,life:12,c:'yel'});P.push({bolt:1,x:x+1,y:y-33,life:12,c:'white',thin:1});P.push({flash:1,x,y:y+4,r:9,life:4,c:'white'});for(let i=0;i<8;i++){const a=rnd()*6.28;P.push({x,y:y+4,vx:Math.cos(a)*1.6,vy:Math.sin(a)*1.2,life:12,c:'cyan',s:1});}},
        ko(x,y,P){P.push({flash:1,x,y,r:26,life:6,c:'white'});for(const[r,v,l]of[[4,3,16],[2,1.8,22]])P.push({ring:1,x,y,r,vr:v,life:l,c:'red'});
            for(let i=0;i<12;i++)P.push({ray:i/12*6.28,x,y,r:6,vr:3,life:12,c:i%2?'yel':'white'});},
        rejoin(x,y,P){P.push({pillar:1,x,y,life:24,c:'cyan'});for(let i=0;i<10;i++)P.push({x:x-6+rnd()*12,y:y+12,vx:0,vy:-.8-rnd()*1.2,life:22,c:i%2?'white':'cyan',s:2});},
        blocked(x,y,P){P.push({cross:1,x,y:y-18,life:24,c:'red'});},
        sparkle(x,y,P){for(let i=0;i<5;i++)P.push({twinkle:1,x:x-14+rnd()*28,y:y-14+rnd()*24,life:16+i*4,c:i%2?'yel':'white'});},
        streak(x,y,P){for(let i=0;i<26;i++)P.push({x:x-8+rnd()*16,y:y+14-rnd()*4,vx:(rnd()-.5)*.5,vy:-1-rnd()*1.3,life:14+rnd()*14,c:['yel','org','red'][i%3],s:3,shrink:1});}
    };
    // Which drawn effect replaces each on-stage emoji.
    const FX_FOR_ICON=Object.freeze({wing:'doublejump',burst:'hit',shield:'shield',heart:'heal',bolt:'power',comet:'power',spiral:'sparkle',leaf:'sparkle',refresh:'rejoin',block:'blocked',spark:'sparkle',star:'sparkle',fire:'streak',mask:'sparkle',helm:'sparkle',gift:'sparkle',gem:'sparkle'});
    function fxSpawn(list,kind,x,y){
        if(!Array.isArray(list)||!FX[kind]||!Number.isFinite(x)||!Number.isFinite(y))return false;
        FX[kind](x,y,list);if(list.length>FX_MAX)list.splice(0,list.length-FX_MAX);return true;
    }
    function fxStep(list){
        let n=0;
        for(const p of list){p.age=(p.age||0)+1;if(p.age>=p.life)continue;
            if(p.vx!==undefined||p.vy!==undefined){p.x+=p.vx||0;p.y+=p.vy||0;p.vy=(p.vy||0)+(p.g||0);}
            list[n++]=p;}
        list.length=n;
    }
    function fxDraw(g,list,bounds=null){
        if(!g||!list.length)return;
        const alpha=g.globalAlpha,lw=g.lineWidth;
        for(const p of list){
            if(bounds&&(p.x<bounds.left-60||p.x>bounds.right+60||p.y<bounds.top-80||p.y>bounds.bottom+60))continue;
            const age=p.age||0,k=age/p.life;g.fillStyle=g.strokeStyle=FX_COLORS[p.c];g.globalAlpha=alpha*Math.min(1,1.6*(1-k));
            const X=Math.round(p.x),Y=Math.round(p.y);
            if(p.ring){const r=p.r+p.vr*age;g.lineWidth=k<.5?2:1;g.beginPath();g.ellipse(X,Y,r,r*(p.flat||1),0,0,6.29);g.stroke();}
            else if(p.flash){g.globalAlpha=alpha*.8*(1-k);g.beginPath();g.arc(p.x,p.y,p.r*(.6+k*.6),0,6.29);g.fill();}
            else if(p.star){const r=p.r*(k<.3?k/.3:1-(k-.3)*.6);for(let j=0;j<p.star;j++){const a=j/p.star*6.28+.4,l=j%2?r*.55:r;for(let s=0;s<l;s+=1)g.fillRect(Math.round(p.x+Math.cos(a)*s),Math.round(p.y+Math.sin(a)*s),1,1);}g.fillRect(X-2,Y-2,4,4);}
            else if(p.ray){const r0=p.r+p.vr*age;for(let s=0;s<6;s++)g.fillRect(Math.round(p.x+Math.cos(p.ray)*(r0+s)),Math.round(p.y+Math.sin(p.ray)*(r0+s)),2,2);}
            else if(p.wing){const o=k*6;for(let j=0;j<5;j++)g.fillRect(Math.round(p.x+p.wing*(o+j*1.6)),Math.round(p.y-j*1.3+o*.4),2,2);for(let j=0;j<4;j++)g.fillRect(Math.round(p.x+p.wing*(o+j*1.4)),Math.round(p.y+2-j*.6+o*.4),2,1);}
            else if(p.hex){g.lineWidth=2;g.beginPath();for(let j=0;j<=4;j++){const a=-Math.PI/2+j/4*Math.PI;g.lineTo(Math.round(p.x+Math.cos(a)*6),Math.round(p.y+Math.sin(a)*13));}g.stroke();}
            else if(p.plus){g.fillRect(X-1,Y-3,2,6);g.fillRect(X-3,Y-1,6,2);}
            else if(p.bolt){const m=p.thin?.45:1,pts=[[0,0],[-7,14],[1,15],[-6,32],[6,12],[-2,11],[6,-1]];g.beginPath();pts.forEach(([a,b],j)=>j?g.lineTo(p.x+a*m,p.y+b):g.moveTo(p.x+a*m,p.y+b));g.closePath();g.fill();}
            else if(p.pillar){const w=Math.round(10*(1-k*.6));g.globalAlpha=alpha*.55*(1-k);g.fillRect(Math.round(p.x-w/2),p.y-40,w,52);g.globalAlpha=alpha*(1-k);g.fillRect(X-1,p.y-40,2,52);}
            else if(p.cross){const sh=age<8?(age%2?2:-2):0;g.lineWidth=3;g.beginPath();g.arc(X+sh,Y,7,0,6.29);g.stroke();g.beginPath();g.moveTo(X+sh-5,Y-5);g.lineTo(X+sh+5,Y+5);g.stroke();}
            else if(p.twinkle){const r=Math.round(4*Math.sin(k*Math.PI));g.fillRect(X-r,Y,2*r+1,1);g.fillRect(X,Y-r,1,2*r+1);}
            else{const s=p.shrink?Math.max(1,Math.round(p.s*(1-k))):p.s;g.fillRect(X,Y,s,s);}
        }
        g.globalAlpha=alpha;g.lineWidth=lw;
    }
    root.ArenaFx=Object.freeze({KINDS:Object.freeze(Object.keys(FX)),FX_FOR_ICON,spawn:fxSpawn,step:fxStep,draw:fxDraw,MAX:FX_MAX});
})(globalThis);
