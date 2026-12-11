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
        green:[140,.55,.32],cream:[40,.45,.84],brown:[25,.5,.3],gold:[42,.85,.55],wood:[28,.55,.38],leaf:[120,.55,.5],earth:[30,.14,.34],crown:[45,.95,.55]};
    const PX_RAMP={};for(const k in PX_MATERIALS)PX_RAMP[k]=pxRamp(...PX_MATERIALS[k]);
    const PX_SPEC={steel:.9,armor:.9,gold:.6,crown:.7,white:.2,iron:.6};
    // The class accent turns gold for the streamer, so the host stands out.
    const PX_ACCENT={kame:'gi',ninja:'scarf',titan:'crimson',trueno:'yel',esmeralda:'green'};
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
    function paintCritter(b,q,state,p,tm,streamer){const hop=state==='run'?-Math.abs(Math.sin(p*Math.PI*2))*3:q.atk?-1:0,y0=PX_FEET+hop+q.bob*.6,x0=PX_CX-1,tw=Math.sin(tm*6)*.8;
        b.poly([[x0-6,y0-6],[x0-12,y0-9],[x0-10,y0-12+tw],[x0-15,y0-15+tw],[x0-11,y0-17+tw],[x0-13,y0-22+tw],[x0-7,y0-15],[x0-4,y0-9]],'yel',.6);
        for(const side of[-1,1])b.ell(x0+side*3.3+1,y0-1,2.6,1.6,'fur');
        b.ell(x0,y0-9,8.6,8.2,'fur');b.ell(x0+2.2,y0-5.6,5,3.8,'yel');
        b.poly([[x0+.5,y0-16.5],[x0-1.5,y0-21],[x0+1.4,y0-20],[x0+.6,y0-25.5],[x0+4.4,y0-19.5],[x0+2.4,y0-19.8],[x0+3.4,y0-16]],'yel',.5);
        b.ell(x0-5,y0-15.5,1.9,2.8,'fur');b.ell(x0+5.5,y0-15.2,1.9,2.8,'fur');
        const ey=y0-10;
        if(q.hurt){for(const ex of[x0+.5,x0+4.6]){b.px(ex,ey,PX_INK);b.px(ex+1,ey,PX_INK);}}
        else for(const[ex,big]of[[x0,0],[x0+4,1]]){b.px(ex,ey,PX_INK);b.px(ex,ey+1,[40,90,230]);b.px(ex+1,ey-1,PX_INK);b.px(ex+1,ey,[40,90,230]);b.px(ex+1,ey+1,[90,150,255]);b.px(ex,ey-1,[255,255,255]);if(big){b.px(ex+2,ey,PX_INK);b.px(ex+2,ey+1,[40,90,230]);}}
        b.px(x0+3,y0-7,PX_RAMP.fur[0]);b.px(x0+4,y0-6.6,PX_RAMP.fur[0]);
        if(streamer){b.cap(x0-4,y0-24,x0+1,y0-24.5,.9,.9,'crown');b.px(x0-4,y0-26,PX_RAMP.crown[5]);}}
    function paintHumanoid(b,type,q,state,tm,streamer){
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
        if(type==='kame')for(const d of[0,1.6])C(U(-3,hipY-1+d*.4),U(-8.5,hipY+1.5+d+w),.9,.55,'red');
        if(type==='ninja'){C(U(-1.5,shY-1.5),U(-9,shY-.5+w),1.2,.6,'scarf');C(U(-1.5,shY-.8),U(-8,shY+2.2+w*.7),1,.5,'scarf');C(U(-4.5,-15),U(3.5,-27),.8,.8,'steel');C(U(3.5,-27),U(5.5,-30),.95,.95,'grip');}
        if(type==='titan')PU([[-2,-24],[-9.5,-4+w],[-4,-3],[-.5,-14]],'crimson',.5);
        if(type==='esmeralda')PU([[-2.5,-25],[-8,-10+w],[-3,-11]],'green',.5);
        const back=arm(-1.6,q.a2,false);
        if(type==='titan')E(U(-1.8,shY+.2),3,2.6,'armor');
        if(type==='esmeralda'){b.ell(back[0]-.5,back[1],3.9,3.9,'gold');b.ell(back[0]-.5,back[1],3,3,'wood');b.px(back[0]-.5,back[1]-1,PX_RAMP.leaf[4]);b.px(back[0]-.5,back[1],PX_RAMP.leaf[3]);b.px(back[0],back[1]+1,PX_RAMP.leaf[2]);}
        leg(-1.7,q.l2);E(W(0,hipY),3.7,2.5,D.pants);leg(1.7,q.l1);
        C(U(0,hipY+.3),U(0,shY+1.6),3.5,4.3,D.top);
        if(type==='kame'){PU([[.2,shY-.3],[3.8,shY-.3],[1.6,shY+3.8]],'white',.4);C(U(-3.6,hipY-.6),U(3.6,hipY-.6),1.05,1.05,'red');}
        if(type==='ninja'){C(U(-3.6,hipY-.8),U(3.6,hipY-.8),.9,.9,'mask');C(U(-2.5,shY-1.2),U(3.2,shY-1.2),1.6,1.6,'scarf');}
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
            PU([[-3,-32],[-2,-38.5],[.5,-33]],'hood',.6);PU([[1.5,-33],[4.5,-38],[5,-31.5]],'hood',.6);b.ell(hx,hy,6.1,6.1,'hood');b.ell(hx+2.5,hy+1,3.4,3,'mask');
            const ey=hy+.6;if(q.hurt){b.px(hx+1.5,ey,PX_RAMP.scarf[5]);b.px(hx+4.4,ey,PX_RAMP.scarf[5]);}else for(const ex of[hx+1.2,hx+4.1]){b.px(ex,ey,[190,245,255]);b.px(ex+1,ey,[110,220,255]);}
        }else{
            if(type==='esmeralda')b.ell(hx-1.2,hy-.4,6.2,6.2,'green');
            b.ell(hx-.9,hy+.6,1.3,1.7,'skin');b.ell(hx,hy,5.6,5.6,'skin');
            const ey=hy+.4,iris=type==='kame'?[40,90,220]:[20,140,90];
            if(q.hurt){b.px(hx+1,ey,PX_INK);b.px(hx+4,ey-.5,PX_INK);b.px(hx+4,ey+.5,PX_INK);b.px(hx+3,hy+3.6,[120,30,40]);}
            else{b.px(hx+1,ey,PX_INK);b.px(hx+1,ey-1,iris);b.px(hx+3.7,ey,PX_INK);b.px(hx+4.7,ey,iris);b.px(hx+3.7,ey-1,[255,255,255]);b.px(hx+4.7,ey-1,iris);
                b.px(hx+2.5,hy+3.6,PX_RAMP.skin[1]);b.px(hx+3.5,hy+3.6,PX_RAMP.skin[1]);
                if(type==='kame'&&(q.ch>0||q.atk)){b.px(hx+3,hy+3.6,[110,25,35]);b.px(hx+3,hy+4.5,[110,25,35]);}
                const brow=type==='kame'?PX_RAMP.hair[1]:PX_RAMP.brown[1];b.px(hx+.5,ey-2.4,brow);b.px(hx+1.5,ey-2,brow);b.px(hx+3.5,ey-2,brow);b.px(hx+4.5,ey-2.4,brow);}
            if(type==='kame')PU([[6,-29.5],[5.5,-33],[3,-32],[4,-37],[0,-34],[-.5,-40],[-2.8,-34.2],[-7,-37.5],[-5.4,-31.5],[-9.5,-31],[-5.4,-28],[-7.5,-24.5],[-3.8,-26.5],[-2.4,-29.6],[1.5,-31],[4,-30]],q.ch>.5||q.atk?'hairL':'hair',.7);
            if(type==='esmeralda'){PU([[-5.2,-28.6],[-4.6,-33.4],[-.5,-34.8],[4,-34],[6.4,-31],[5.8,-29.2],[4.4,-30.4],[3.3,-28.6],[2,-30.6],[.4,-28.8],[-1.2,-31]],'green',.7);b.px(hx+2.4,hy-1.6,PX_RAMP.brown[3]);b.px(hx+4.6,hy-1.6,PX_RAMP.brown[2]);}
        }
        if(streamer){const top=type==='titan'?hy-7.5:type==='ninja'?hy-8:hy-8.5;b.cap(hx-3,top+1,hx+3,top+1,1,1,'crown');for(const dx of[-3,0,3])b.px(hx+dx,top-.6,PX_RAMP.crown[5]);}
        const hand=arm(1.9,q.a1,true);
        if(type==='esmeralda'){const ang=q.atk?.25:-1.25,dx=Math.cos(ang),dy=Math.sin(ang);
            const len=q.atk?8.5:11;b.cap(hand[0]+dx*1.5,hand[1]+dy*1.5,hand[0]+dx*len,hand[1]+dy*len,.85,.5,'steel');b.cap(hand[0]-dy*2.2+dx,hand[1]+dx*2.2+dy,hand[0]+dy*2.2+dx,hand[1]-dx*2.2+dy,.6,.6,'gold');}}
    function pixelFighterKind(archetype){return PX_ACCENT[archetype]?archetype:'kame';}
    // Pure: returns the RGBA pixels of one frame (50×54). Used by the cache and the tests.
    function buildPixelFighter(archetype,state='idle',frame=0,facing=1,streamer=false){
        const type=pixelFighterKind(archetype),st=PX_FRAMES[state]?state:'idle',count=PX_FRAMES[st],fr=((Math.floor(frame)%count)+count)%count;
        const q=pixelPose(st,fr/count),b=new PxBuffer(facing<0?.62:-.62),tm=fr*.12;
        if(type==='trueno')paintCritter(b,q,st,fr/count,tm,streamer);else paintHumanoid(b,type,q,st,tm,streamer);
        let ramps=PX_RAMP;if(streamer){ramps=Object.assign({},PX_RAMP,{[PX_ACCENT[type]]:PX_RAMP.crown});}
        return b.pixels(facing<0,ramps);
    }
    const pixelFighterCache=new Map(),MAX_PIXEL_FIGHTER_FRAMES=720;
    function pixelFighterSprite(archetype,state='idle',frame=0,facing=1,streamer=false){
        const type=pixelFighterKind(archetype),st=PX_FRAMES[state]?state:'idle',count=PX_FRAMES[st],fr=((Math.floor(frame)%count)+count)%count,f=facing<0?-1:1;
        const key=`${type}|${st}|${fr}|${f}|${streamer?1:0}`;
        let sprite=pixelFighterCache.get(key);if(sprite)return sprite;
        if(typeof document==='undefined'||!document.createElement)return null;
        sprite=document.createElement('canvas');sprite.width=PX_W;sprite.height=PX_H;
        const g=sprite.getContext('2d');if(!g)return null;
        const data=g.createImageData(PX_W,PX_H);data.data.set(buildPixelFighter(type,st,fr,f,streamer));g.putImageData(data,0,0);
        pixelFighterCache.set(key,sprite);
        if(pixelFighterCache.size>MAX_PIXEL_FIGHTER_FRAMES)pixelFighterCache.delete(pixelFighterCache.keys().next().value);
        return sprite;
    }
    // Feet stand on (x,y). The art keeps the height the old round fighters
    // used: 34 art pixels ≈ 3 radii, so r=17.5 gives 1.5 world units per pixel.
    function pixelFighterScale(r=17.5){return r*3/PX_ART_HEIGHT;}
    function drawPixelFighter(ctx,{x=0,y=0,r=17.5,archetype='kame',state='idle',frame=0,facing=1,streamer=false}={}){
        const sprite=pixelFighterSprite(archetype,state,frame,facing,streamer);if(!sprite)return false;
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
    root.ArenaRender=Object.freeze({drawPixelFighter,pixelFighterHeadroom,pixelFighterSprite,buildPixelFighter,pixelFighterScale,PIXEL_FIGHTER,drawFighterArt,FIGHTER_ART_EXTENT,shade,intersects,effectVisible,drawSpecialEffects,reserveParticleSlots,drawParticles,paintCachedViewport,createDiagnostics,budgets});
})(globalThis);
