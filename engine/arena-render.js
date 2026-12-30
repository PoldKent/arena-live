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
        case 'spinOrb': return intersects(bounds,x,y,effect.big?90:70);
        case 'titanQuake': return x+220>=bounds.left&&x-220<=bounds.right&&y+40>=bounds.top&&y-110<=bounds.bottom;
        case 'doubleJump': return intersects(bounds,x,y,55);
        case 'thornVine': return intersects(bounds,x,y,110);
        case 'bladeSpin': return intersects(bounds,x,y,(effect.reach||120)+(effect.big?70:30));
        case 'katanaWave': return intersects(bounds,x,y,95);
        case 'energyWave':
            if(effect.tilt)return true;
            if(effect.dirY)return x+75>=bounds.left && x-75<=bounds.right
                && (effect.dirY<0 ? y>=bounds.top-75 : y<=bounds.bottom+75);
            return y+75>=bounds.top && y-75<=bounds.bottom
                && (effect.dir===1 ? x<=bounds.right+75 : x>=bounds.left-75);
        case 'lightning':
            return x+72>=bounds.left && x-72<=bounds.right && y>=bounds.top-50;
        case 'ringOutPillar':
            return x+60>=bounds.left && x-60<=bounds.right && y>=bounds.top-30;
        default: return true; // Preserve unknown and future effect types.
        }
    }
    // v0.59: powers share the stone, gold and ember palette of the pixel scenery.
    const FX_PAL=Object.freeze({gold:'#f5b83d',goldD:'#b8791f',ember:'#d9482b',flame:'#f08a2a',pale:'#fff4d6',stone:'#8a7660',stoneD:'#5c4d3f',teal:'#5fd8c4',leaf:'#86c06a',leafD:'#4e8a4a'});
    // A filled circle made of square rows, so round powers keep a pixel edge.
    function pixelDisc(ctx,cx,cy,radius,unit,color){
        const n=Math.max(1,Math.round(radius/unit));ctx.fillStyle=color;
        for(let j=-n;j<n;j++){const w=Math.round(Math.sqrt(Math.max(0,n*n-(j+.5)*(j+.5))));ctx.fillRect(Math.round(cx-w*unit),Math.round(cy+j*unit),w*2*unit,unit);}
    }
    // v0.60: arcs and rings built from square blocks on a pixel grid, with an
    // optional ink edge, so swings, shields and shock rings never draw a smooth curve.
    // gap>0 leaves every other block out for a dashed ring.
    function pixelArc(ctx,cx,cy,rx,ry,start,end,unit,color,ink=null,gap=0){
        const u=Math.max(1,Math.round(unit)),span=end-start,n=Math.max(2,Math.ceil(Math.abs(span)*Math.max(rx,ry)/u));
        const pts=[];let lx=NaN,ly=NaN;
        for(let i=0;i<=n;i++){const a=start+span*i/n,x=Math.round((cx+Math.cos(a)*rx)/u)*u,y=Math.round((cy+Math.sin(a)*ry)/u)*u;
            if(x===lx&&y===ly)continue;lx=x;ly=y;pts.push(x,y);}
        const h=u/2,step=gap?4:2;
        if(ink){ctx.fillStyle=ink;for(let i=0;i<pts.length;i+=step)ctx.fillRect(pts[i]-h-1,pts[i+1]-h-1,u+2,u+2);}
        ctx.fillStyle=color;for(let i=0;i<pts.length;i+=step)ctx.fillRect(pts[i]-h,pts[i+1]-h,u,u);
        return pts.length/2;
    }
    // v0.66: floor shadows, team marks, the focus frame, shield plates and status
    // effects are made of square blocks with flat colours and square corners, so
    // no round ring or soft oval sits under or over a pixel fighter.
    const MARK_INK='#0b0a14',MARK_STATUS=Object.freeze({heart:'#e8576a',heartL:'#f7a1ab',violet:'#a77fd8',energy:'#5fd8c4',life:'#86c06a',lifeL:'#c6e27a'});
    function markBlock(ctx,x,y,w,h,color,ink){if(ink){ctx.fillStyle=ink;ctx.fillRect(x-1,y-1,w+2,h+2);}ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
    // A flat stepped shadow: rows of blocks, a darker middle, no smooth oval.
    function pixelShadow(ctx,cx,cy,rx,ry,unit,color='#05060c',alpha=.45){
        const u=Math.max(2,Math.round(unit)),rows=Math.max(1,Math.round(ry/u)),a=ctx.globalAlpha,X=Math.round(cx/u)*u,Y=Math.round(cy/u)*u-rows*u;
        ctx.fillStyle=color;
        for(let j=0;j<rows*2;j++){const t=(j+.5-rows)/rows,w=Math.round(rx*Math.sqrt(Math.max(0,1-t*t))/u)*u;if(w<=0)continue;
            ctx.globalAlpha=a*alpha;ctx.fillRect(X-w,Y+j*u,w*2,u);
            const core=Math.round(w*.55/u)*u;if(core>0){ctx.globalAlpha=a*alpha*.5;ctx.fillRect(X-core,Y+j*u,core*2,u);}}
        ctx.globalAlpha=a;
    }
    // Square L-shaped corners. which: 1 top-left, 2 top-right, 4 bottom-left, 8 bottom-right.
    function pixelCorners(ctx,left,top,right,bottom,len,unit,color,ink=null,which=15){
        const u=Math.max(2,Math.round(unit)),L=Math.max(u*2,Math.round(len/u)*u),l=Math.round(left/u)*u,t=Math.round(top/u)*u,r=Math.round(right/u)*u-u,b=Math.round(bottom/u)*u-u;
        const parts=[];
        if(which&1)parts.push([l,t,L,u],[l,t,u,L]);
        if(which&2)parts.push([r-L+u,t,L,u],[r,t,u,L]);
        if(which&4)parts.push([l,b,L,u],[l,b-L+u,u,L]);
        if(which&8)parts.push([r-L+u,b,L,u],[r,b-L+u,u,L]);
        if(ink){ctx.fillStyle=ink;for(const[x,y,w,h]of parts)ctx.fillRect(x-1,y-1,w+2,h+2);}
        ctx.fillStyle=color;for(const[x,y,w,h]of parts)ctx.fillRect(x,y,w,h);
    }
    // Team mark: a flat floor tile shown only by its four square corners.
    function pixelFloorMark(ctx,cx,cy,rx,ry,unit,color,ink=null){
        pixelCorners(ctx,cx-rx,cy-ry,cx+rx,cy+ry,Math.max(unit*2,rx*.45),unit,color,ink);
    }
    // Lobby: a low stone step under each fighter with a strip of the fighter's colour.
    function pixelPedestal(ctx,cx,cy,halfW,unit,color,ink=MARK_INK){
        const u=Math.max(2,Math.round(unit)),w=Math.round(halfW/u)*u,X=Math.round(cx/u)*u,Y=Math.round(cy/u)*u;
        if(ink){ctx.fillStyle=ink;ctx.fillRect(X-w-1,Y-1,w*2+2,u*3+2);}
        ctx.fillStyle=color;ctx.fillRect(X-w,Y,w*2,u);
        ctx.fillStyle=FX_PAL.stone;ctx.fillRect(X-w,Y+u,w*2,u);
        ctx.fillStyle=FX_PAL.stoneD;ctx.fillRect(X-w,Y+u*2,w*2,u);
        ctx.fillStyle=FX_PAL.pale;ctx.fillRect(X-w,Y,u,u);
    }
    // Focus on a fighter: four gold corners around the whole body that step in and
    // out, plus gold corners on the floor. The frame never covers the fighter.
    function pixelFocusFrame(ctx,cx,top,feet,halfW,unit,step=0,color=FX_PAL.gold,ink=MARK_INK){
        const u=Math.max(2,Math.round(unit)),o=Math.round(step)*u;
        pixelCorners(ctx,cx-halfW-o,top-o,cx+halfW+o,feet+o,u*4,u,color,ink);
    }
    const SHIELD_PLATE=['11111','11111','11111','01110','00100'];
    // Shield: four small gold shield plates that turn around the body in 45° steps.
    function pixelShieldPlates(ctx,cx,cy,radius,turn,unit,color=FX_PAL.gold,ink=MARK_INK){
        const u=Math.max(2,Math.round(unit)),R=Math.round(radius);
        for(let k=0;k<4;k++){const a=turn+k*Math.PI/2+Math.PI/4,px=Math.round((cx+Math.cos(a)*R)/u)*u-u*2,py=Math.round((cy+Math.sin(a)*R*.85)/u)*u-u*2;
            if(ink){ctx.fillStyle=ink;SHIELD_PLATE.forEach((row,y)=>{for(let x=0;x<5;x++)if(row[x]==='1')ctx.fillRect(px+x*u-1,py+y*u-1,u+2,u+2);});}
            ctx.fillStyle=color;SHIELD_PLATE.forEach((row,y)=>{for(let x=0;x<5;x++)if(row[x]==='1')ctx.fillRect(px+x*u,py+y*u,u,u);});
            ctx.fillStyle=FX_PAL.pale;ctx.fillRect(px+u,py+u,u,u);}
    }
    function pixelTwinkle(ctx,x,y,size,unit,color){const u=Math.max(2,Math.round(unit)),s=Math.round(size/u)*u,X=Math.round(x/u)*u,Y=Math.round(y/u)*u;ctx.fillStyle=color;ctx.fillRect(X-s,Y,s*2+u,u);ctx.fillRect(X,Y-s,u,s*2+u);}
    // Immunity: teal sparks that blink in turn at the four corners of the body.
    function pixelImmunity(ctx,cx,top,feet,halfW,unit,time){
        const spots=[[-1,0],[1,.35],[1,0],[-1,.35],[-1,.75],[1,.75]],on=Math.floor(time/120)%spots.length;
        spots.forEach(([sx,sy],i)=>{const d=(i-on+spots.length)%spots.length;if(d>2)return;pixelTwinkle(ctx,cx+sx*halfW,top+(feet-top)*sy,(3-d)*unit,unit,d?FX_PAL.pale:FX_PAL.teal);});
    }
    const MARK_HEART=['11011','11111','01110','00100'];
    function markHeart(ctx,x,y,u,color,light){
        const X=Math.round(x/u)*u-u*2,Y=Math.round(y/u)*u;ctx.fillStyle=MARK_INK;
        MARK_HEART.forEach((row,j)=>{for(let i=0;i<5;i++)if(row[i]==='1')ctx.fillRect(X+i*u-1,Y+j*u-1,u+2,u+2);});
        ctx.fillStyle=color;MARK_HEART.forEach((row,j)=>{for(let i=0;i<5;i++)if(row[i]==='1')ctx.fillRect(X+i*u,Y+j*u,u,u);});
        ctx.fillStyle=light;ctx.fillRect(X,Y,u,u);
    }
    // Status boosts drawn as small looping effects around the body instead of icons.
    // bits: 1 push, 2 like boost, 4 stronger special, 8 critical, 16 energy, 32 health.
    function pixelStatusFx(ctx,{x,top,feet,r,mask,time,seed=0,facing=1,unit=2}){
        if(!mask)return 0;
        const u=Math.max(2,Math.round(unit)),a=ctx.globalAlpha,mid=(top+feet)/2,halfW=r*1.1,ph=(n,o=0)=>(((time/n)+seed*.37+o)%1+1)%1,fade=p=>Math.max(.25,Math.ceil((1-p)*4)/4);
        let drawn=0;
        if(mask&1){const f=Math.floor(time/80)%3;ctx.fillStyle=FX_PAL.pale;
            for(let i=0;i<3;i++){if(i===f)continue;const y=Math.round((mid-u*3+i*u*3)/u)*u,len=u*(3+((i+f)%2)*2),x0=Math.round((x-facing*(halfW+u*2))/u)*u-(facing>0?len:0);ctx.fillRect(x0,y,len,u);}drawn++;}
        if(mask&2){for(const o of[0,.5]){const p=ph(900,o),side=o?1:-1;ctx.globalAlpha=a*fade(p);markHeart(ctx,x+side*r*.75,top-u*2-p*u*8,u,MARK_STATUS.heart,MARK_STATUS.heartL);}ctx.globalAlpha=a;drawn++;}
        if(mask&4){const s=Math.floor(time/110)%8;for(const k of[0,4]){const ang=(s+k)*Math.PI/4;markBlock(ctx,Math.round((x+Math.cos(ang)*halfW*1.2)/u)*u-u,Math.round((mid+Math.sin(ang)*r*.5)/u)*u-u,u*2,u*2,MARK_STATUS.violet,MARK_INK);}drawn++;}
        if(mask&8){const blink=Math.floor(time/150)%4;if(blink!==3){const side=blink%2?1:-1;pixelTwinkle(ctx,x+side*r*.9,top+u*2,u*(blink===1?3:2),u,FX_PAL.gold);}drawn++;}
        if(mask&16){for(let i=0;i<2;i++){const p=ph(650,i*.5),side=i?1:-1;ctx.globalAlpha=a*fade(p);markBlock(ctx,Math.round((x+side*(halfW+u))/u)*u,Math.round((mid-p*r*1.2)/u)*u,u,u*2,MARK_STATUS.energy,MARK_INK);}ctx.globalAlpha=a;drawn++;}
        if(mask&32){const p=ph(800,.25),X=Math.round((x-r*.85)/u)*u,Y=Math.round((top+u*2-p*u*7)/u)*u;ctx.globalAlpha=a*fade(p);
            ctx.fillStyle=MARK_INK;ctx.fillRect(X-1,Y-u-1,u+2,u*3+2);ctx.fillRect(X-u-1,Y-1,u*3+2,u+2);ctx.fillStyle=MARK_STATUS.life;ctx.fillRect(X,Y-u,u,u*3);ctx.fillRect(X-u,Y,u*3,u);ctx.globalAlpha=a;drawn++;}
        return drawn;
    }
    function drawSpecialEffects(targetCtx,effects,bounds,animationTime,actorIndex=null,actors=[],layer='front') {
    effects.forEach(ef => {
        // 'back' passes behind the caster and whoever dodged, and over whoever the power hits (v1.41): the far half
        // of the Guardián's ring, almost all of an ultra, and a wave.
        const wave = ef.type === 'energyWave' && !ef.big;
        if (layer === 'back' ? !wave && ef.type !== 'bladeSpin' && !ef.big : wave) return;
        // Resolve mobile effects once and skip all Canvas2D state/path work
        // for effects strictly outside this camera. Beams/pillars are
        // handled separately by conservative effectVisible bounds.
        const host = ef.type === 'spinOrb' || ef.type === 'bladeSpin'
            ? (actorIndex?.get(ef.fighterId) || actors.find(f => f.id === ef.fighterId))
            : null;
        const spin = ef.type === 'bladeSpin', flown = ef.type === 'katanaWave' ? (ef.maxTimer - ef.timer) * ef.speed : 0;
        const fx = host ? host.x + (spin ? 0 : host.facing * 20) : ef.x + (ef.dirY ? 0 : (ef.dir || 0) * flown);
        const fy = host ? host.y - (host.z || 0) + (host.fallDrop || 0) : ef.y + (ef.dirY || 0) * flown;
        // v1.104 · A diagonal wave: the straight one, turned around the place it leaves from, until it reaches the edge that way.
        // The Bushido's ultra is painted upright on its rival, whatever the way.
        const turn = ef.tilt && !(ef.big && ef.type === 'katanaWave') ? ef.tilt * (ef.dir < 0 ? -1 : 1) * Math.PI / 4 : 0;
        if (!ef.big && !effectVisible(ef, bounds, turn ? ef.x + (fx - ef.x) * Math.SQRT1_2 : fx, turn ? ef.y + ef.tilt * flown * Math.SQRT1_2 : fy)) return;
        const victim = ef.victimId != null ? actorIndex?.get(ef.victimId) || actors.find(f => f.id === ef.victimId) : null;
        targetCtx.save();
        if (turn) {
            targetCtx.translate(ef.x, ef.y); targetCtx.rotate(turn); targetCtx.translate(-ef.x, -ef.y);
            const far = Math.max(80, Math.min(ef.dir < 0 ? ef.x - bounds.left : bounds.right - ef.x, ef.tilt < 0 ? ef.y - bounds.top : bounds.bottom - ef.y)) * Math.SQRT2;
            // An ultra is wider than the picture's edge: it is painted past the corners, at the size it has when straight.
            const reach = ef.big ? Math.hypot(bounds.right - bounds.left, bounds.bottom - bounds.top) : far, art = [bounds.right - bounds.left, bounds.bottom - bounds.top];
            bounds = {...bounds, art, left:ef.x - reach, right:ef.x + reach, top:ef.y - reach, bottom:ef.y + reach};
        }
        const progress = ef.timer / ef.maxTimer;

        if (ef.big && ef.who) PowerFx.drawUltraEffect(targetCtx, layer, ef, bounds, fx, fy, animationTime, host);
        else if (spin) PowerFx.drawSpin(targetCtx, ef, fx, fy, host, layer === 'back');
        else if (ef.type === 'energyWave' || ef.type === 'spinOrb' || ef.type === 'lightning' || ef.type === 'titanQuake' || ef.type === 'thornVine' || ef.type === 'katanaWave') {
            PowerFx.draw(targetCtx, ef, bounds, fx, fy, animationTime, host, victim);

        } else if (ef.type === 'doubleJump') {
            // Stone dust puff under the feet and a ring of gold dots, fading in steps.
            const spread = 1.15 - Math.ceil(progress * 4) / 4 * 0.65, radiusX = 36 * spread, radiusY = 12 * spread;
            targetCtx.globalAlpha = Math.ceil(progress * 4) / 4;
            for (let d = 0; d < 8; d++) {
                const a = d * Math.PI / 4, x = Math.round(ef.x + Math.cos(a) * radiusX), y = Math.round(ef.y + Math.sin(a) * radiusY);
                targetCtx.fillStyle = FX_PAL.gold; targetCtx.fillRect(x - 2, y - 2, 4, 4);
            }
            for (let d = 0; d < 6; d++) {
                const x = Math.round(ef.x + (d - 2.5) * radiusX * 0.42), y = Math.round(ef.y + 4 - (d % 2) * 4), size = d % 3 ? 6 : 8;
                targetCtx.fillStyle = ARCADE_INK; targetCtx.fillRect(x - size / 2 - 1, y - size / 2 - 1, size + 2, size + 2);
                targetCtx.fillStyle = d % 2 ? FX_PAL.stone : FX_PAL.stoneD; targetCtx.fillRect(x - size / 2, y - size / 2, size, size);
            }
            targetCtx.globalAlpha = 1;

        } else if (ef.type === 'ringOutPillar') {
            // Stepped column: ink outline, then bands that narrow toward the sky (no soft gradient).
            const pillarW = Math.max(8, Math.round(68 * progress / 4) * 4);
            const top = Math.min(ef.y, bounds.top - 16), height = ef.y - top;
            targetCtx.globalAlpha = Math.ceil(progress * 4) / 4;
            targetCtx.fillStyle = ARCADE_INK; targetCtx.fillRect(ef.x - pillarW / 2 - 3, top, pillarW + 6, height);
            const bands = [FX_PAL.ember, FX_PAL.flame, FX_PAL.gold, FX_PAL.pale]; // v0.60: palette only, no fighter neon
            for (let b = 0; b < bands.length; b++) {
                const w = pillarW * (1 - b * 0.22), y0 = ef.y - height * (b + 1) / bands.length;
                targetCtx.fillStyle = bands[b]; targetCtx.fillRect(Math.round(ef.x - w / 2), Math.round(y0), Math.round(w), Math.ceil(height / bands.length));
            }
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
            // v0.59: square pixels that fade in quarter steps, like the scenery.
            const side=Math.max(2,Math.round(p.size*1.6));ctx.fillStyle=p.color;ctx.globalAlpha=Math.max(0,Math.ceil(p.life/p.maxLife*4)/4);ctx.fillRect(Math.round(p.x-side/2),Math.round(p.y-side/2),side,side);}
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

    // --- v0.57 · Pixel-art fighters -------------------------------------------------
    // v1.20 · Twenty-eight original fighters, four per class, drawn from a posed
    // skeleton with long legs and small heads (the "Alto" shape), each with its
    // own build. The fourth fighter of every class is a creature or a legend
    // (wolf, crow, stone giant, storm pup, forest spirit, oni, lion knight).
    // Every frame is painted once into a 160×148 sprite with flat tones, a cool
    // rim light, a dark outline and motion smears, and then cached, so a
    // broadcast with 128 fighters only copies images. Original designs: they
    // evoke genres without copying any existing character.
    // Self-contained: a copy of this function also runs in a background thread (see pixelPainter).
    function pixelArt(){

// v1.20 · New figure for the whole cast: a tall, long-legged body ("Alto") posed as a real 3D skeleton
// (x forward, y up, z to the fighter's right) and painted in pixels with a depth buffer, so a body can
// turn, spin and lunge instead of only stretching. Five flat tones per material and one ink outline.
const W=160,H=148,CX=74,FEET=136,PI=Math.PI,TAU=PI*2;
const FRAMES={idle:12,run:12,attack:12,hurt:9,guard:4,dash:4,dizzy:8,hit2:12,hit3:12,hitUp:12,hitDown:12,jump:6,fall:4,land:3,crouch:3,turn:3,launched:6,down:3,getup:5,
 k0:12,k1:12,k2:12,k3:12,k4:12,k5:12,k6:12,k7:12,k8:12,k9:12,k10:12,k11:12,k12:12,k13:12,
 hitUpF:12,hitDownF:12,airF:12,airN:12,airUp:12,airDown:12,airUpF:12,airDownF:12,airBack:12,airUpB:12,airDownB:12,hang:4,climb:6,power:24,act:36,blow:36};
// v1.75 · On the round floor a strike also goes north, south and to the corners: the same drawing with the body turned on its feet.
// `k0@n` is the first blow of the chain thrown north; s is south, and ne and se are the corners on the side it looks at.
// v1.77 · The states of moving around hold their turn the whole time: they are loops, or go on into the next one.
const HELD=/^(run|dash|jump|fall|land)$/;
const TURNS=Object.freeze({n:-1.72,s:.8,ne:-1.2,se:.42});
for(const st of Object.keys(FRAMES))if(/^(k\d+|attack|hit\d|hitUp|airDown|run|dash|jump|fall|land)$/.test(st))for(const w in TURNS)FRAMES[st+'@'+w]=FRAMES[st];
Object.freeze(FRAMES);
// The blows that rise to the sky have no place there: they give way to a level one.
const LEVEL=(cls,st)=>st==='k4'?'k0':cls==='guardian'&&st==='k3'?'k1':cls==='guardian'&&st==='k11'?'k9':st;
// v1.61 · `FRAMES` counts the key drawings of a move; FINE says how many in-between ones each key drawing has, so that every
// move shows at least 30 different drawings per second. A frame can then be a fraction: 3.5 is half way from 3 to 4.
const FINE=Object.freeze({idle:3,run:3,hurt:4,guard:2,dash:3,dizzy:4,jump:8,fall:4,land:2,crouch:8,turn:2,launched:3,down:2,getup:3,hang:7,climb:3,power:4,act:3,blow:3});
const fineFrame=(st,frame)=>{const n=FRAMES[st],k=FINE[st]||3,i=Math.floor(frame*k+1e-6),m=n*k;return((i%m)+m)%m/k;};
// The value of a list at a drawing that may fall between two of them.
const at=(list,fr)=>{const i=Math.max(0,Math.min(list.length-1,Math.floor(fr))),j=Math.min(list.length-1,i+1);return list[i]+(list[j]-list[i])*Math.max(0,fr-i<1?fr-i:0);};
// The class power has its own drawing: up to this frame it charges, from here on it is released.
const POWER_RELEASE=Object.freeze({kame:10,ninja:10,titan:9,trueno:11,esmeralda:7,bushido:11,guardian:6});
const INK=[18,13,30];
// ---- Colour -------------------------------------------------------------
function hsl(h,s,l){h=((h%360)+360)%360;const f=n=>{const k=(n+h/30)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))));};return[f(0),f(8),f(4)];}
const turn=(h,t,a)=>h+(((t-h+540)%360)-180)*a;
// Five flat tones: outline, shadow, base, light and shine. Shadows turn violet and lights turn yellow.
const ramp=(h,s,l)=>[hsl(turn(h,255,.35),Math.min(1,s*.9+.08),Math.max(.05,l*.3)),hsl(turn(h,255,.2),Math.min(1,s*.95+.04),l*.62),hsl(h,s,l),hsl(turn(h,55,.12),Math.min(1,s*1.02),Math.min(.95,l+(1-l)*.3)),hsl(turn(h,55,.2),s*.8,Math.min(.98,l+(1-l)*.68))];
const MAT={skinA:[26,.62,.74],skinB:[24,.52,.6],skinC:[20,.46,.42],skinD:[18,.42,.31],
 black:[245,.2,.17],char:[230,.14,.27],white:[225,.22,.92],cream:[40,.5,.84],red:[354,.76,.5],crim:[348,.68,.36],teal:[184,.72,.42],navy:[226,.52,.3],blue:[214,.72,.5],sky:[200,.6,.72],
 violet:[270,.55,.48],dpurp:[266,.42,.27],cyan:[188,.85,.58],orange:[24,.9,.55],gold:[43,.86,.55],steel:[214,.2,.7],steelD:[218,.2,.42],iron:[228,.14,.3],brown:[24,.5,.33],brownD:[20,.46,.22],tan:[34,.48,.6],
 fur:[32,.4,.56],stone:[34,.12,.52],stoneD:[28,.14,.33],moss:[92,.45,.42],green:[142,.55,.38],forest:[156,.46,.25],jade:[160,.55,.42],yel:[49,.95,.58],ember:[10,.88,.53],fire:[30,1,.62],ice:[194,.78,.72],
 pink:[338,.7,.68],magenta:[322,.75,.55],night:[250,.42,.28],wolf:[216,.14,.6],wolfL:[36,.25,.88],crow:[252,.28,.22],beak:[40,.9,.56],liz:[204,.62,.48],lizL:[48,.65,.82],bark:[26,.38,.34],bone:[42,.45,.86],
 oni:[4,.68,.47],lion:[36,.72,.6],mane:[18,.72,.38],paper:[44,.45,.9],hBlack:[236,.3,.2],hBrown:[22,.5,.3],hAub:[14,.68,.42],hBlond:[45,.85,.62],hWhite:[214,.25,.92],hRed:[6,.78,.46],hGray:[220,.1,.6],glow:[190,.95,.75],rope:[40,.45,.62],
 hSilver:[215,.1,.78],slate:[222,.22,.3],fox:[20,.75,.45],frost:[205,.35,.88],earth:[30,.18,.36],wood:[28,.5,.36],maroon:[350,.5,.3],ash:[220,.05,.42],crown:[45,.95,.55],denim:[218,.35,.36],lime:[88,.6,.5],olive:[68,.32,.36],mint:[158,.42,.62],rust:[16,.6,.4],sand:[40,.38,.7],bronze:[28,.6,.44],rockMoss:[80,.16,.4],basalt:[12,.1,.24],birch:[40,.12,.8]};
const RAMP={};for(const k in MAT)RAMP[k]=ramp(...MAT[k]);
for(const k of['skinA','skinB','skinC','skinD']){const[h,x,l]=MAT[k];RAMP[k][1]=hsl(h-10,x*.95,l*.8);RAMP[k][0]=hsl(h-18,x*.8,l*.42);}
const METAL={steel:1,steelD:1,iron:1,gold:1,bronze:1,crown:1};
// ---- Vectors ------------------------------------------------------------
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l];};
const PITCH=.17,CP=Math.cos(PITCH),SP=Math.sin(PITCH);
// ---- Canvas with depth --------------------------------------------------
// Paint layers named fx/fx2 are light (trails, sparks): they carry no outline of their own.
// v1.62 · Every drawing is painted on the same buffers, with a number per material and only over the part it touches: the same
// pixels as before in a fraction of the time. Only one drawing is painted at a time, so sharing them is safe.
const MAT_ID=new Map(),MAT_NAMES=[null],MAT_METAL=[0];
const matId=m=>{if(!m)return 0;let id=MAT_ID.get(m);if(!id){id=MAT_NAMES.length;MAT_ID.set(m,id);MAT_NAMES.push(m);MAT_METAL.push(METAL[m]?1:0);}return id;};
for(const m of['fx','fx2','fx3'])matId(m);// 1, 2 and 3 are light; 0 is nothing.
const BZ=new Float32Array(W*H),BM=new Uint8Array(W*H),BT=new Uint8Array(W*H),BG=new Int16Array(W*H),BO=new Uint32Array(W*H),BYTES=new Uint8ClampedArray(4),WORD=new Uint32Array(BYTES.buffer);
const ink=c=>{if(!c)return 0;BYTES[0]=c[0];BYTES[1]=c[1];BYTES[2]=c[2];BYTES[3]=255;return WORD[0];};
class Buf{constructor(lx){BZ.fill(-1e9);BM.fill(0);BO.fill(0);this.grp=0;this.bb=[1e9,-1e9,1e9,-1e9];this.L=norm([lx,.78,.55]);this.tx=this.ty=0;this.x0=W;this.x1=-1;this.y0=H;this.y1=-1;}
 // One pixel of the material `id`: kept when nothing closer to the eye is there. Light stays off the border and out of the box.
 dot(x,y,z,id,nx,ny,nz,flat){x+=this.tx;y+=this.ty;if(id>0&&id<4){if(x<2||y<2||x>W-3||y>H-3)return;}else{const B=this.bb;if(x<B[0])B[0]=x;if(x>B[1])B[1]=x;if(y<B[2])B[2]=y;if(y>B[3])B[3]=y;if(x<0||y<0||x>=W||y>=H)return;}const i=y*W+x;if(z<=BZ[i])return;BZ[i]=z;BM[i]=id;BG[i]=this.grp;BO[i]=0;
  if(x<this.x0)this.x0=x;if(x>this.x1)this.x1=x;if(y<this.y0)this.y0=y;if(y>this.y1)this.y1=y;
  if(flat!=null){BT[i]=flat;return;}const L=this.L,d=nx*L[0]+ny*L[1]+nz*L[2];if(MAT_METAL[id]){const r=2*d*nz-L[2];BT[i]=r>.86?4:d>.6?3:d>.18?2:1;}else BT[i]=d>.72?3:d>.12?2:1;}
 // Capsule between two projected points [x,y,z] in pixels (y goes down).
 cap(a,b,r1,r2,mt){if(this.aim){a=this.laid(a);b=this.laid(b);}r1=Math.max(.55,r1);r2=Math.max(.55,r2);const id=matId(mt),ax=a[0],ay=a[1],az=a[2],bz=b[2]-az,vx=b[0]-ax,vy=b[1]-ay,L2=vx*vx+vy*vy||1e-6,R=Math.max(r1,r2),dr=r2-r1,ye=Math.max(ay,b[1])+R,xs=Math.floor(Math.min(ax,b[0])-R),xe=Math.max(ax,b[0])+R;
  for(let y=Math.floor(Math.min(ay,b[1])-R);y<=ye;y++){const py=y+.5,ey=(py-ay)*vy;for(let x=xs;x<=xe;x++){const px=x+.5;let t=((px-ax)*vx+ey)/L2;t=t<0?0:t>1?1:t;const r=r1+dr*t,dx=px-ax-vx*t,dy=py-ay-vy*t,d2=dx*dx+dy*dy,r2=r*r;
   if(d2<=r2){const nz=Math.sqrt(Math.max(0,1-d2/r2));this.dot(x,y,az+bz*t+nz*r,id,dx/r,-dy/r,nz);}}}}
 // Where a point of the light goes in a strike thrown north or south.
 laid(p){const{x,k,d,whole}=this.aim,e=p[0]-x;return whole?[p[0]+12*(k-1),p[1]+12*d,p[2]]:[x+e*k,p[1]+e*d,p[2]];}
 ell(c,rx,ry,mt,rz){if(this.aim)c=this.laid(c);rz=rz||(rx+ry)/2;const id=matId(mt);for(let y=Math.floor(c[1]-ry);y<=c[1]+ry;y++)for(let x=Math.floor(c[0]-rx);x<=c[0]+rx;x++){const dx=(x+.5-c[0])/rx,dy=(y+.5-c[1])/ry,d=dx*dx+dy*dy;if(d<=1){const nz=Math.sqrt(1-d);this.dot(x,y,c[2]+nz*rz,id,dx,-dy,nz);}}}
 tri(a,b,c,mt,flat){if(this.aim){a=this.laid(a);b=this.laid(b);c=this.laid(c);}const id=matId(mt),ax=a[0],ay=a[1],az=a[2],u0=b[0]-ax,u1=b[1]-ay,u2=b[2]-az,v0=c[0]-ax,v1=c[1]-ay,v2=c[2]-az,D=u0*v1-u1*v0;if(Math.abs(D)<.01)return;let n=norm([u1*v2-u2*v1,u2*v0-u0*v2,D]);if(n[2]<0)n=[-n[0],-n[1],-n[2]];
  const x0=Math.floor(Math.min(ax,b[0],c[0])),x1=Math.ceil(Math.max(ax,b[0],c[0])),y0=Math.floor(Math.min(ay,b[1],c[1])),y1=Math.ceil(Math.max(ay,b[1],c[1]));
  for(let y=y0;y<=y1;y++){const py=y+.5-ay;for(let x=x0;x<=x1;x++){const px=x+.5-ax,s=(px*v1-py*v0)/D,t=(u0*py-u1*px)/D;if(s>=-.02&&t>=-.02&&s+t<=1.02)this.dot(x,y,az+u2*s+v2*t,id,n[0],-n[1],n[2],flat);}}}
 px(x,y,c,g){x=Math.round(x)+this.tx;y=Math.round(y)+this.ty;if(x<0||y<0||x>=W||y>=H)return;const i=y*W+x;if(g!=null&&BG[i]!==g||!BM[i])return;BO[i]=ink(c);}
 out(flip,ramps){const img=new Uint8ClampedArray(W*H*4),to=new Uint32Array(img.buffer),tones=new Uint32Array(MAT_NAMES.length*5);
  for(let m=1;m<MAT_NAMES.length;m++){const R=ramps[MAT_NAMES[m]]||RAMP[MAT_NAMES[m]];if(R)for(let k=0;k<5;k++)tones[m*5+k]=ink(R[k]);}
  // The ink outline goes one pixel past the figure.
  const x0=Math.max(0,this.x0-1),x1=Math.min(W-1,this.x1+1),y0=Math.max(0,this.y0-1),y1=Math.min(H-1,this.y1+1);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*W+x,m=BM[i],l=x>0?i-1:i,r=x<W-1?i+1:i,u=y>0?i-W:i,d=y<H-1?i+W:i;let c=0;
   if(m>3){c=BO[i];if(!c){const g=BG[i],z=BZ[i];
     // Inner line where one part passes in front of another.
     c=tones[m*5+(BM[l]>3&&BG[l]!==g&&BZ[l]-z>2.2||BM[r]>3&&BG[r]!==g&&BZ[r]-z>2.2||BM[u]>3&&BG[u]!==g&&BZ[u]-z>2.2||BM[d]>3&&BG[d]!==g&&BZ[d]-z>2.2?0:BT[i])];}}
   else if(m){c=BO[i];if(!c){const z=BZ[i],j=BM[l]>3&&BZ[l]>z?l:BM[r]>3&&BZ[r]>z?r:BM[u]>3&&BZ[u]>z?u:BM[d]>3&&BZ[d]>z?d:-1;c=j<0?tones[m*5+BT[i]]:tones[BM[j]*5];}}
   else{const j=BM[u]>3?u:BM[l]>3?l:BM[r]>3?r:BM[d]>3?d:-1;if(j>=0)c=tones[BM[j]*5];}
   if(c)to[y*W+(flip?W-1-x:x)]=c;}
  return img;}}
// ---- Body: long legs, small head ----------------------------------------
const FORM={torso:1.85,leg:3.2,arm:2.6,limb:.98,hand:1.02,foot:1.05,sh:1.12,head:1.02,exag:1.06};
// ---- Characters ---------------------------------------------------------
// h: height in px (feet to crown). w: width. limb/legs: limb thickness and leg length. Clothes and extras go by name.
const CHARS={
 kame:[
  {id:'kai',name:'Kai',h:78,w:1.08,skin:'skinB',hair:['spiky','hBlack'],eye:[40,90,200],top:'teal',under:'white',sleeve:'cap',pants:'teal',flare:1.25,boot:'black',belt:'red',tails:'red',band:'red',wrist:'red'},
  {id:'mara',name:'Mara',h:75,w:.92,fem:1,skin:'skinA',hair:['braid','hAub'],eye:[120,80,30],top:'white',trim:'gold',sleeve:'long',pants:'white',flare:1.2,boot:'gold',belt:'gold',tails:'gold',glove:'gold'},
  {id:'bruno',name:'Bruno',h:68,w:1.4,limb:1.3,legs:.86,skin:'skinC',hair:['bald','hGray'],beard:'hGray',eye:[60,40,30],top:'navy',sleeve:'none',pants:'navy',flare:1.15,boot:'brown',belt:'white',tails:'white',wrist:'paper'},
  {id:'lobo',name:'Lobo',h:82,w:1.18,limb:1.1,skin:'wolf',head:'wolf',belly:'wolfL',eye:[255,200,60],sleeve:'none',pants:'crim',flare:1.3,boot:'wolf',belt:'gold',tails:'gold',wrist:'gold',tail:'wolf',claws:1}],
 ninja:[
  {id:'rin',name:'Rin',h:74,w:.94,skin:'skinB',hair:['hood','violet'],mask:'dpurp',eye:[90,220,255],top:'violet',sleeve:'long',pants:'dpurp',flare:1.05,boot:'black',belt:'black',scarf:'cyan',glove:'black',wrist:'steelD',weapon:'kunai'},
  {id:'kitsu',name:'Kitsu',h:70,w:.86,fem:1,skin:'skinA',hair:['ponytail','hWhite'],fox:1,eye:[220,50,40],top:'orange',trim:'white',sleeve:'long',pants:'white',flare:1.1,boot:'black',belt:'red',scarf:'red',glove:'black',weapon:'kunai',dual:1},
  {id:'seki',name:'Seki',h:80,w:.94,skin:'skinB',hair:['long','hBlack'],hat:'straw',eye:[60,50,40],top:'char',sleeve:'long',pants:'black',flare:1.2,boot:'brown',belt:'brown',cape:'char',wrist:'paper',weapon:'kunai'},
  {id:'cuervo',name:'Cuervo',h:75,w:.96,skin:'crow',head:'crow',eye:[255,210,60],top:'crow',sleeve:'long',pants:'black',flare:1.05,boot:'beak',belt:'crim',scarf:'crim',cape:'crow',claws:1,weapon:'kunai'}],
 titan:[
  {id:'gorr',name:'Gorr',h:92,w:1.45,limb:1.38,skin:'skinB',helm:'horned',eye:[255,220,90],top:'steel',plate:'steel',sleeve:'long',arm:'iron',pants:'iron',boot:'steel',belt:'gold',cape:'crim',gaunt:'steel',pauld:'steel',knee:'steel'},
  {id:'petra',name:'Petra',h:86,w:1.26,limb:1.24,fem:1,skin:'skinC',hair:['braid','hBlack'],eye:[90,60,30],top:'stoneD',sleeve:'none',pants:'brown',boot:'stone',belt:'brownD',gaunt:'stone',pauld:'stone',knee:'stone'},
  {id:'ulf',name:'Ulf',h:88,w:1.55,limb:1.42,legs:.88,skin:'skinA',hair:['long','hRed'],beard:'hRed',eye:[60,120,180],sleeve:'none',pants:'brown',boot:'fur',belt:'brownD',furC:'fur',straps:'brownD',wrist:'brownD'},
  {id:'roca',name:'Roca',h:92,w:1.7,limb:1.6,legs:.78,skin:'stone',head:'golem',eye:[255,150,50],sleeve:'none',pants:'stone',boot:'stoneD',gaunt:'stoneD',pauld:'stone',mossy:'moss',cracks:1}],
 trueno:[
  {id:'volta',name:'Volta',h:69,w:.86,fem:1,skin:'skinA',hair:['spikyS','hBlond'],goggles:'cyan',eye:[50,130,230],top:'yel',jacket:'char',sleeve:'long',arm:'char',pants:'char',flare:1.1,boot:'yel',belt:'black',glove:'yel',spark:'yel'},
  {id:'brasa',name:'Brasa',h:79,w:1.12,limb:1.06,skin:'skinC',hair:['spiky','hRed'],eye:[255,150,40],top:'ember',sleeve:'cap',pants:'black',flare:1.2,boot:'char',belt:'orange',glove:'black',spark:'fire'},
  {id:'escarcha',name:'Escarcha',h:80,w:.88,fem:1,skin:'skinA',hair:['long','hWhite'],eye:[90,190,255],top:'white',jacket:'ice',sleeve:'long',arm:'ice',pants:'navy',boot:'white',belt:'sky',coat:'ice',glove:'white',spark:'ice'},
  {id:'zumbo',name:'Zumbo',creature:'pup',h:48,w:1,skin:'liz',belly:'wolfL',cloud:'white',crest:'yel',eye:[255,240,120],spark:'yel'}],
 esmeralda:[
  {id:'silva',name:'Silva',h:78,w:.98,skin:'skinB',hair:['hood','forest'],eye:[40,150,80],top:'green',robe:'green',trim:'gold',sleeve:'wide',belt:'brown',boot:'brown',book:'brown',fxc:'green',cape:'forest'},
  {id:'selene',name:'Selene',h:80,w:.88,fem:1,skin:'skinA',hair:['long','hWhite'],hat:'wizard',hatM:'night',eye:[110,90,230],top:'night',robe:'night',trim:'gold',sleeve:'wide',belt:'gold',boot:'dpurp',book:'violet',fxc:'violet'},
  {id:'ceniza',name:'Ceniza',h:73,w:.9,fem:1,skin:'skinC',hair:['ponytail','hRed'],eye:[240,140,40],top:'crim',robe:'crim',trim:'orange',sleeve:'wide',belt:'gold',boot:'brownD',book:'ember',fxc:'fire'},
  {id:'raiz',name:'Raíz',h:84,w:.92,skin:'bark',head:'deer',eye:[120,255,150],top:'bark',robe:'forest',trim:'moss',sleeve:'wide',belt:'moss',boot:'bark',book:'moss',fxc:'jade',mossy:'moss'}],
 bushido:[
  {id:'kenji',name:'Kenji',h:79,w:1.04,skin:'skinB',hair:['topknot','hBlack'],eye:[50,50,70],scar:1,top:'white',trim:'navy',sleeve:'wide',hakama:'navy',boot:'tan',belt:'red',weapon:'katana',aura:'cyan'},
  {id:'hana',name:'Hana',h:76,w:.88,fem:1,skin:'skinA',hair:['ponytail','hBlack'],eye:[180,50,90],top:'pink',trim:'white',sleeve:'wide',hakama:'crim',boot:'white',belt:'white',weapon:'katana',aura:'pink'},
  {id:'daigo',name:'Daigo',h:86,w:1.24,limb:1.15,skin:'skinB',helm:'kabuto',eye:[255,210,90],top:'green',plate:'green',trim:'gold',sleeve:'long',arm:'black',hakama:'black',boot:'black',belt:'gold',sode:'green',tasset:'green',gaunt:'black',weapon:'katana',aura:'green'},
  {id:'oni',name:'Onimaru',h:85,w:1.28,limb:1.24,skin:'oni',head:'oni',eye:[255,235,90],sleeve:'none',hakama:'black',boot:'oni',belt:'rope',tails:'rope',wrist:'gold',claws:1,weapon:'katana',aura:'ember'}],
 guardian:[
  {id:'aurelio',name:'Aurelio',h:80,w:1.06,skin:'skinA',hair:['short','hBlond'],eye:[40,110,220],circlet:'gold',top:'steel',plate:'steel',sleeve:'long',arm:'blue',pants:'white',boot:'steel',belt:'gold',tabard:'blue',pauld:'steel',gaunt:'steel',shield:['blue','gold'],weapon:'sword',aura:'sky'},
  {id:'elena',name:'Elena',h:77,w:.92,fem:1,skin:'skinB',hair:['braid','hBrown'],eye:[60,140,90],top:'white',plate:'white',trim:'gold',sleeve:'long',arm:'crim',pants:'crim',boot:'white',belt:'gold',cape:'crim',pauld:'white',gaunt:'gold',shield:['white','crim'],weapon:'sword',aura:'gold'},
  {id:'bastion',name:'Bastión',h:84,w:1.14,limb:1.08,skin:'skinB',helm:'knight',plume:'green',eye:[150,255,120],top:'iron',plate:'iron',sleeve:'long',arm:'forest',pants:'forest',boot:'iron',belt:'gold',cape:'green',pauld:'iron',gaunt:'iron',knee:'iron',shield:['green','gold'],weapon:'sword',aura:'green'},
  {id:'leo',name:'Leo',h:83,w:1.16,limb:1.08,skin:'lion',head:'lion',eye:[60,200,120],top:'gold',plate:'gold',sleeve:'none',pants:'navy',flare:1.15,boot:'lion',belt:'brown',pauld:'gold',gaunt:'gold',shield:['navy','gold'],weapon:'sword',tail:'lion',claws:1,aura:'yel'}]};
// v0.63 · Four outfits per fighter: clothes, accessories and colours over the same body, face and moves.
const LOOKS={
 kai:[{n:'Callejero',top:'white',sleeve:'long',jacket:'red',pants:'denim',boot:'white',belt:null,tails:null,band:null,wrist:null,shades:1,pendant:'gold'},
  {n:'Monje',top:'rust',sleeve:'none',mantle:'orange',pants:'orange',boot:'brownD',belt:'rope',tails:null,band:null,wrist:'paper',pendant:'wood'},
  {n:'Viajero',top:'cream',sleeve:'long',coat:'brown',scarf:'teal',pants:'earth',boot:'brownD',belt:'brownD',tails:null,band:null,wrist:null,pouch:'brown',beanie:'olive'},
  {n:'Campeón',top:'black',sleeve:'none',pauld:'gold',pants:'crim',boot:'black',belt:'gold',tails:'gold',band:'gold',wrist:'gold',knee:'gold'}],
 mara:[{n:'Danza',top:'magenta',sleeve:'cap',trim:null,pants:'night',kilt:'magenta',boot:'black',belt:'gold',wrist:'gold',earring:'gold',hair:['ponytail','hAub']},
  {n:'Pradera',top:'mint',trim:'cream',pants:'cream',boot:'brown',belt:'brown',wrist:null,scarf:'cream',pendant:'jade',aura:null},
  {n:'Escolta',top:'navy',trim:'steel',vest:'steelD',pants:'navy',boot:'steelD',belt:'steel',wrist:'steel',knee:'steel',band:'steel',aura:null},
  {n:'Reina',top:'black',sleeve:'none',trim:null,mantle:'crim',pants:'black',boot:'gold',belt:'gold',wrist:'gold',circlet:'gold',earring:'gold'}],
 bruno:[{n:'Ermitaño',top:'earth',sleeve:'long',hat:'straw',pants:'earth',belt:'rope',wrist:'paper',beard:'hWhite',pouch:'brown'},
  {n:'Barrio',top:'white',sleeve:'cap',vest:'brown',pants:'denim',boot:'black',belt:'brown',wrist:null,beanie:'red',shades:1},
  {n:'Maestro del té',top:'jade',sleeve:'long',pants:'olive',belt:'gold',pendant:'wood',wrist:null,hair:['topknot','hGray']},
  {n:'Gran maestro',top:'crim',sleeve:'none',mantle:'gold',pants:'black',belt:'gold',wrist:'gold',beard:'hWhite',boot:'black'}],
 lobo:[{n:'Lobo de nieve',skin:'hWhite',belly:'frost',tail:'hWhite',boot:'hWhite',pants:'navy',belt:'steel',tails:null,wrist:'steel',scarf:'ice',eye:[120,210,255]},
  {n:'Lobo rojo',skin:'rust',belly:'cream',tail:'rust',boot:'rust',pants:'black',belt:'brown',tails:'crim',wrist:null,band:'crim'},
  {n:'Lobo negro',skin:'char',belly:'ash',tail:'char',boot:'char',pants:'dpurp',belt:'gold',tails:null,collar:'gold',knee:'iron',eye:[200,120,255]},
  {n:'Lobo dorado',skin:'sand',belly:'cream',tail:'sand',boot:'sand',pants:'white',mantle:'crim',belt:'gold',wrist:'gold',tails:'gold'}],
 rin:[{n:'Sombra roja',hair:['hood','crim'],mask:'black',top:'black',vest:'crim',pants:'black',belt:'gold',scarf:'gold',glove:'crim',knee:'gold',pouch:'crim'},
  {n:'Bosque',hair:['hood','olive'],mask:'forest',top:'olive',pants:'forest',scarf:null,mantle:'moss',glove:'brown',belt:'brown',pouch:'brown'},
  {n:'Sin capucha',hair:['topknot','hBlack'],mask:'char',top:'char',vest:'navy',pants:'navy',scarf:'white',glove:'navy',knee:'iron'},
  {n:'Luna',hair:['hood','white'],mask:'white',top:'white',cape:'navy',pants:'sky',scarf:null,belt:'cyan',glove:'white',pendant:'cyan'}],
 kitsu:[{n:'Zorra roja',top:'red',vest:'black',pants:'black',belt:'gold',scarf:'gold',knee:'red',glove:'red',hair:['ponytail','hRed']},
  {n:'Festival',top:'pink',kilt:'red',pants:'white',belt:'red',scarf:null,earring:'gold',hair:['topknot','hWhite']},
  {n:'Noche',top:'night',under:'magenta',cape:'dpurp',pants:'night',belt:'magenta',scarf:null,glove:'magenta',earring:'magenta',hair:['ponytail','hBlack']},
  {n:'Sin máscara',fox:null,mask:'red',top:'cream',vest:'fox',pants:'earth',belt:'brown',scarf:'fox',earring:'gold'}],
 seki:[{n:'Samurái',hat:null,hair:['topknot','hBlack'],cape:null,top:'navy',mantle:'slate',pants:'navy',kilt:'char',belt:'white'},
  {n:'Ronin rojo',cape:'maroon',top:'black',pants:'maroon',hat:'straw',scarf:'crim',belt:'crim'},
  {n:'Nómada',hat:null,hair:['hood','sand'],cape:'sand',top:'tan',pants:'earth',scarf:'cream',pouch:'brown',mask:'sand'},
  {n:'Señor de la guerra',hat:null,hair:['long','hSilver'],cape:'black',top:'crim',pauld:'gold',pants:'black',belt:'gold',circlet:'gold'}],
 cuervo:[{n:'Cuervo blanco',skin:'white',cape:'white',top:'white',pants:'sky',kilt:'sky',belt:'gold',scarf:null,pendant:'gold',circlet:'gold',eye:[230,50,60]},
  {n:'Cuervo pirata',band:'red',scarf:'red',pants:'denim',vest:'brown',belt:'brown',pouch:'brown',earring:'gold'},
  {n:'Cuervo de tormenta',skin:'slate',cape:'navy',top:'navy',pants:'black',scarf:'cyan',belt:'cyan',knee:'steel',eye:[120,230,255]},
  {n:'Cuervo real',skin:'dpurp',cape:'dpurp',top:'dpurp',mantle:'gold',pants:'black',belt:'gold',scarf:null,collar:'gold'}],
 gorr:[{n:'Gladiador',helm:'knight',plate:'bronze',top:'bronze',arm:'skinB',pants:'skinB',kilt:'brown',boot:'brown',gaunt:'bronze',cape:'crim',belt:'brown'},
  {n:'Hierro negro',plate:'iron',top:'iron',arm:'black',pants:'black',boot:'iron',gaunt:'iron',cape:'black',furC:'brownD',belt:'crim',eye:[255,80,60]},
  {n:'Bárbaro',helm:null,hair:['mohawk','hBlack'],beard:'hBlack',eye:[80,60,40],plate:null,top:null,arm:null,sleeve:'none',pauld:'steel',straps:'brownD',furC:'fur',pants:'brownD',boot:'brownD',belt:'iron',cape:null},
  {n:'Paladín',plate:'white',top:'white',arm:'steelD',boot:'white',gaunt:'gold',pants:'steelD',cape:'blue',mantle:'blue',kilt:'blue',belt:'gold'}],
 petra:[{n:'Herrera',top:'char',tabard:'brown',pauld:null,gaunt:'brownD',pants:'brownD',boot:'iron',belt:'iron',band:'red'},
  {n:'Cantera',top:'sand',sleeve:'cap',pauld:null,vest:'brown',gaunt:'stone',pants:'olive',knee:'stone',band:'cream',pouch:'brown'},
  {n:'Escudera',top:'navy',sleeve:'cap',pauld:'steel',gaunt:'steel',pants:'navy',boot:'steel',belt:'steel',cape:'crim'},
  {n:'Reina de jade',top:'jade',pauld:'gold',gaunt:'jade',pants:'black',boot:'gold',belt:'gold',circlet:'gold',earring:'gold',hair:['ponytail','hBlack']}],
 ulf:[{n:'Invierno',top:'navy',sleeve:'long',furC:'wolfL',pants:'brownD',boot:'brownD',belt:'brown',straps:null,beanie:'navy'},
  {n:'Rubio',hair:['braid','hBlond'],beard:'hBlond',furC:'brownD',pants:'navy',belt:'gold',straps:'brown',wrist:'gold'},
  {n:'Leñador',top:'red',sleeve:'long',furC:null,vest:'brownD',pants:'denim',boot:'brownD',straps:'brownD',belt:'brownD',hair:['short','hRed']},
  {n:'Jefe del clan',furC:'wolf',pauld:'iron',pants:'black',belt:'gold',straps:'gold',wrist:'gold',horns:'bone'}],
 roca:[{n:'Musgo',skin:'rockMoss',pants:'rockMoss',boot:'rockMoss',gaunt:'rockMoss',mossy:'green',kilt:'moss',crackMat:'lime',eye:[150,255,140]},
  {n:'Lava',skin:'basalt',pants:'basalt',boot:'basalt',gaunt:'basalt',mossy:null,horns:'basalt',crackMat:'fire',eye:[255,100,30]},
  {n:'Cristal',skin:'ice',pants:'ice',boot:'ice',gaunt:'ice',mossy:'frost',crackMat:'cyan',eye:[120,230,255]},
  {n:'Guardián',skin:'sand',pants:'sand',boot:'sand',gaunt:'gold',mossy:null,crackMat:'gold',belt:'gold',collar:'gold',mantle:'crim',circlet:'gold',eye:[120,200,255]}],
 volta:[{n:'Mecánica',top:'white',jacket:null,vest:'orange',pants:'denim',boot:'brownD',glove:'brown',belt:'brown',pouch:'brown',goggles:'cyan'},
  {n:'Neón',top:'black',jacket:'magenta',pants:'black',boot:'magenta',glove:'magenta',goggles:null,shades:1,spark:'magenta',hair:['mohawk','cyan']},
  {n:'Piloto',top:'olive',jacket:'brown',pants:'olive',boot:'black',glove:'brown',scarf:'white',goggles:'sky'},
  {n:'Tormenta',top:'navy',jacket:null,coat:'white',pants:'navy',boot:'white',glove:'white',goggles:'yel',earring:'yel',scarf:'yel',spark:'cyan'}],
 brasa:[{n:'Motero',top:'black',sleeve:'long',jacket:'brownD',pants:'denim',boot:'black',glove:'black',shades:1,belt:'steel'},
  {n:'Fragua',top:null,sleeve:'none',tabard:'brown',pants:'char',glove:'brownD',band:'ember',belt:'brown'},
  {n:'Volcán',top:'crim',mantle:'black',pants:'crim',boot:'black',belt:'gold',horns:'black',spark:'ember'},
  {n:'Llama azul',top:'navy',sleeve:'long',coat:'black',pants:'black',hair:['spiky','blue'],glove:'cyan',spark:'cyan',belt:'cyan',pendant:'cyan',eye:[120,200,255]}],
 escarcha:[{n:'Aurora',top:'mint',coat:'violet',pants:'night',boot:'violet',glove:'mint',belt:'mint',spark:'mint',circlet:'cyan'},
  {n:'Nieve',coat:null,top:'white',mantle:'wolfL',beanie:'sky',pants:'sky',boot:'white',glove:'sky',scarf:'sky'},
  {n:'Glaciar',coat:null,top:'ice',vest:'navy',kilt:'ice',pants:'navy',boot:'navy',glove:'navy',hair:['ponytail','hWhite'],earring:'ice',pendant:'ice'},
  {n:'Reina helada',coat:'white',top:'navy',pants:'white',cape:'ice',circlet:'frost',glove:'white'}],
 zumbo:[{n:'Desierto',skin:'sand',belly:'white',cloud:'cream',crest:'rust',spark:'orange',saddle:'red'},
  {n:'Selva',skin:'green',belly:'lime',crest:'yel',collar:'red'},
  {n:'Noche',skin:'night',belly:'frost',cloud:'violet',cheek:'magenta',crest:'cyan',spark:'cyan',horn:'bone'},
  {n:'Dorado',skin:'bronze',belly:'cream',cloud:'hBlond',crest:'crim',spark:'fire',collar:'gold',horn:'gold',saddle:'crim'}],
 silva:[{n:'Cazador',cape:'brown',top:'olive',robe:'olive',trim:'brown',vest:'brown',hair:['ponytail','hBrown'],band:'green',pouch:'brown',book:'forest'},
  {n:'Otoño',cape:'rust',top:'orange',robe:'orange',trim:'cream',hair:['hood','rust'],scarf:'cream',book:'rust',fxc:'fire'},
  {n:'Druida',cape:'moss',top:'cream',robe:'cream',trim:'moss',hair:['long','hBrown'],beard:'hBrown',pendant:'wood',book:'bark'},
  {n:'Rey del bosque',top:'jade',robe:'jade',trim:'gold',hair:['long','hBrown'],circlet:'gold',belt:'gold',mantle:'gold',book:'jade'}],
 selene:[{n:'Eclipse',top:'black',robe:'black',trim:'crim',hatM:'black',hair:['long','hBlack'],belt:'crim',book:'crim',fxc:'red',eye:[230,60,60]},
  {n:'Alba',top:'cream',robe:'cream',trim:'gold',hatM:'orange',hair:['long','hBlond'],belt:'gold',book:'orange',fxc:'gold'},
  {n:'Marea',top:'teal',robe:'teal',trim:'white',hatM:'navy',hair:['ponytail','hWhite'],belt:'white',mantle:'navy',book:'navy',fxc:'cyan'},
  {n:'Reina lunar',hat:null,top:'white',robe:'white',trim:'violet',circlet:'gold',belt:'gold',cape:'violet',book:'gold',earring:'gold'}],
 ceniza:[{n:'Errante',cape:'sand',hair:['hood','sand'],top:'cream',robe:'earth',trim:'rust',scarf:'rust',pouch:'brown',belt:'brown',book:'brown'},
  {n:'Bailarina',top:'crim',robe:'orange',trim:'gold',sleeve:'cap',earring:'gold',pendant:'gold',band:'gold',scarf:'orange',wrist:'gold'},
  {n:'Cenizas',cape:'char',top:'ash',robe:'char',trim:'iron',hair:['ponytail','hSilver'],belt:'iron',mask:'char',book:'iron',fxc:'white'},
  {n:'Fénix',cape:'gold',top:'crim',robe:'crim',trim:'gold',mantle:'orange',circlet:'gold',hair:['long','hRed'],book:'gold'}],
 raiz:[{n:'Abedul',skin:'birch',top:'birch',robe:'sky',trim:'white',boot:'birch',mossy:'frost',hoodM:'sky',antler:'white',book:'sky',fxc:'ice',eye:[140,220,255]},
  {n:'Otoño',mossy:'orange',robe:'rust',trim:'orange',hoodM:'rust',belt:'gold',book:'orange',fxc:'fire',eye:[255,180,60]},
  {n:'Floración',mossy:'pink',robe:'mint',trim:'pink',hoodM:'mint',belt:'pink',scarf:'pink',book:'pink',fxc:'pink',eye:[255,160,220]},
  {n:'Anciano',skin:'stoneD',top:'stoneD',robe:'black',trim:'gold',boot:'stoneD',hoodM:'black',mantle:'moss',antler:'gold',collar:'gold',book:'gold',fxc:'gold',eye:[255,230,120]}],
 kenji:[{n:'Ronin',top:'slate',trim:'char',hakama:'char',belt:'brown',hat:'straw',scarf:'crim',aura:'red'},
  {n:'Maestro',top:'black',trim:'gold',hakama:'black',belt:'gold',beard:'hBlack',mantle:'crim',aura:'gold'},
  {n:'Bambú',top:'jade',trim:'cream',hakama:'forest',belt:'cream',band:'green',aura:'green'},
  {n:'Shogun',top:'white',trim:'gold',hakama:'violet',belt:'gold',pauld:'gold',cape:'violet',circlet:'gold',aura:'violet'}],
 hana:[{n:'Glicina',top:'violet',trim:'white',hakama:'dpurp',belt:'pink',aura:'violet'},
  {n:'Kunoichi',top:'black',trim:'crim',hakama:'black',mask:'crim',belt:'crim',glove:'crim',aura:'red'},
  {n:'Grulla',top:'white',trim:'red',hakama:'white',belt:'red',hair:['topknot','hBlack'],earring:'red',aura:'ice'},
  {n:'Emperatriz',top:'gold',trim:'crim',hakama:'crim',belt:'gold',circlet:'gold',mantle:'crim',hair:['long','hBlack'],aura:'gold'}],
 daigo:[{n:'Armadura roja',top:'red',plate:'red',sode:'red',tasset:'red',aura:'ember'},
  {n:'Armadura azul',top:'blue',plate:'blue',sode:'blue',tasset:'blue',hakama:'navy',aura:'cyan'},
  {n:'Sin casco',helm:null,hair:['topknot','hBlack'],beard:'hBlack',eye:[60,45,35],scar:1,cape:'forest'},
  {n:'Dragón dorado',top:'gold',plate:'gold',sode:'crim',tasset:'crim',hakama:'crim',cape:'crim',belt:'black',aura:'gold'}],
 oni:[{n:'Oni azul',skin:'blue',boot:'blue',hakama:'navy',aura:'cyan',eye:[255,250,160]},
  {n:'Oni de jade',skin:'jade',boot:'jade',hakama:'forest',mantle:'fur',aura:'green'},
  {n:'Oni de sombra',skin:'char',boot:'char',hakama:'dpurp',wrist:'violet',collar:'violet',aura:'violet',eye:[210,120,255]},
  {n:'Rey oni',hakama:'crim',belt:'gold',tails:'gold',mantle:'black',collar:'gold',pauld:'gold',aura:'fire'}],
 aurelio:[{n:'Cruzado',top:'crim',plate:null,arm:'steelD',tabard:'white',shield:['crim','white'],circlet:null,hair:['hood','steel'],aura:'red'},
  {n:'Duelista',plate:null,tabard:null,top:'white',arm:'white',vest:'maroon',pants:'black',boot:'black',pauld:null,gaunt:null,glove:'brown',belt:'brown',circlet:null,shield:['brown','steel'],earring:'gold',hair:['long','hBlond']},
  {n:'Caballero negro',helm:'knight',plume:'crim',plate:'iron',top:'black',arm:'black',tabard:null,shield:['black','crim'],pants:'char',boot:'iron',gaunt:'iron',pauld:'iron',circlet:null,cape:'maroon',eye:[255,80,60],aura:'red'},
  {n:'Emperador',top:'white',plate:'white',arm:'white',trim:'gold',tabard:'crim',shield:['gold','crim'],cape:'crim',furC:'wolfL',pauld:'gold',gaunt:'gold',aura:'gold'}],
 elena:[{n:'Exploradora',plate:null,top:'cream',arm:'cream',vest:'brown',pants:'earth',boot:'brown',gaunt:'brown',pauld:null,cape:'rust',belt:'brown',shield:['brown','cream']},
  {n:'Rosa',arm:'pink',pants:'pink',cape:'pink',shield:['pink','white'],aura:'pink',hair:['ponytail','hBrown']},
  {n:'Valquiria',plate:'steel',top:'steel',arm:'navy',pants:'navy',boot:'steel',pauld:'steel',gaunt:'steel',cape:'white',shield:['steel','navy'],circlet:'steel',horns:'bone',hair:['braid','hBlond'],aura:'ice'},
  {n:'Reina guardiana',plate:'gold',top:'gold',arm:'white',pants:'white',boot:'gold',pauld:'gold',cape:'violet',shield:['violet','gold'],circlet:'gold',aura:'violet'}],
 bastion:[{n:'Guardia real',plate:'steel',top:'steel',arm:'blue',pants:'navy',boot:'steel',pauld:'steel',gaunt:'steel',knee:'steel',cape:'blue',plume:'blue',shield:['blue','gold'],eye:[150,220,255],aura:'sky'},
  {n:'Carmesí',arm:'black',pants:'black',cape:'crim',plume:'crim',belt:'crim',shield:['iron','crim'],eye:[255,80,60],aura:'red'},
  {n:'Escarcha',plate:'ice',top:'ice',arm:'white',pants:'sky',boot:'ice',pauld:'ice',gaunt:'ice',knee:'ice',cape:'white',plume:'white',shield:['ice','white'],eye:[255,255,255],aura:'ice'},
  {n:'Dorado',plate:'gold',top:'gold',arm:'forest',boot:'gold',pauld:'gold',gaunt:'gold',knee:'gold',furC:'wolfL',eye:[255,250,190],aura:'gold'}],
 leo:[{n:'León blanco',skin:'hWhite',manM:'hSilver',boot:'hWhite',tail:'hWhite',plate:'steel',top:'steel',pauld:'steel',gaunt:'steel',pants:'blue',shield:['blue','steel'],eye:[80,170,255],aura:'ice'},
  {n:'Gladiador',plate:null,top:null,straps:'brownD',kilt:'brown',pants:'lion',pauld:'bronze',gaunt:'bronze',shield:['bronze','crim'],aura:'ember'},
  {n:'León negro',skin:'char',manM:'black',boot:'char',tail:'char',plate:'iron',top:'iron',pauld:'iron',gaunt:'iron',pants:'dpurp',shield:['dpurp','iron'],eye:[255,190,60],aura:'violet'},
  {n:'Rey león',cape:'crim',circlet:'gold',furC:'wolfL',pants:'crim',shield:['crim','gold'],mantle:'crim',aura:'gold'}]};
// ---- Poses --------------------------------------------------------------
// Angles: 0 hangs down, positive goes forward. R is the near arm, a opens it to the side.
// wd/wz: weapon direction (0 down, 1.57 forward, 3.14 up) and its side opening.
const BASE={x:0,air:0,bob:0,lean:.06,roll:0,tw:0,yaw:0,hd:0,sR:.3,aR:.22,eR:.6,bR:0,sL:.3,aL:.22,eL:.6,bL:0,tR:-.2,kR:.2,oR:.08,tL:.25,kL:.25,oL:.08,wd:1.9,wz:0,wd2:1.9,flow:0,open:0,squ:0};
// Guerrero's ray, charged at the back hip and let go with both palms. Both feet stay on the floor all the way: HORSE is
// the stance, HSINK the same one lower, FIRM the lunge of the shot.
const HIPCUP={tw:-1.25,sR:-.82,eR:1.93,aR:.38,bR:-.38,sL:.16,eL:2,aL:-.06,bL:-1.3,open:1},HORSE={tL:.95,kL:1.05,tR:-.62,kR:.3,oL:.12,oR:.12},HSINK={tL:1.12,kL:1.3,tR:-.72,kR:.32},FIRM={tL:1.1,kL:1.15,tR:-.95,kR:.12},THRUST={sR:1.62,eR:.05,aR:-.08,bR:-.12,sL:1.42,eL:.05,aL:-.08,bL:-.12,open:1};
const ST={
 kame:{lean:.14,tw:.15,tL:.62,kL:.75,tR:-.52,kR:.62,oR:.12,sL:1.15,eL:1.15,aL:.1,sR:.45,eR:2.2,aR:.3,bR:-.1},
 ninja:{lean:.72,tL:1.35,kL:1.75,oL:.2,tR:-.62,kR:1.15,oR:.25,sL:.75,eL:.5,aL:.15,sR:-.9,eR:.35,aR:.45,wd:-1.2,wz:.2,wd2:1.2,hd:-.5},
 titan:{lean:.3,tw:0,tL:.42,kL:.62,oL:.3,tR:-.32,kR:.55,oR:.42,sL:.55,eL:.95,aL:.6,sR:.3,eR:.95,aR:.72,hd:-.12},
 trueno:{lean:-.12,roll:.05,tw:.35,tL:.5,kL:.35,tR:-.35,kR:.75,oR:.1,sL:1.35,eL:.55,aL:.05,sR:-.15,eR:1.6,aR:.45,hd:.08,open:1},
 esmeralda:{lean:.02,air:.42,tL:.24,kL:.42,tR:-.08,kR:.34,sL:.75,eL:1.0,aL:.25,sR:.15,eR:2.35,aR:.75,bR:.3,hd:.08,open:1},
 bushido:{lean:.04,tL:.62,kL:.72,oL:.16,tR:-.5,kR:.45,oR:.2,sR:.62,eR:.85,aR:.12,bR:-.35,sL:.72,eL:.85,aL:.05,bL:-.28,wd:2.62,wz:.1},
 guardian:{lean:.16,tw:.25,tL:.6,kL:.85,tR:-.5,kR:.75,oR:.12,sL:.72,eL:.5,aL:.1,sR:-1.75,eR:-1.15,aR:.35,wd:2.05,wz:.12}};
// v1.73 · In a somersault the head goes all the way round with the body; it used to end up inside the chest.
const headRoll=l=>{const a=Math.abs(l),z=TAU-1.6,w=a>z?a-TAU:1.6-(a-1.6)/(z-1.6)*3.2;return Math.sign(l)*(a-.45*w);};
const HEATER=[[0,.88],[.34,.8],[.66,.84],[.68,.3],[.58,-.25],[.34,-.72],[0,-1.05],[-.34,-.72],[-.58,-.25],[-.68,.3],[-.66,.84],[-.34,.8]];
const S=Math.sin,C=Math.cos;
const run=(p,k)=>{const a=p*TAU,s=S(a);const c=C(a);return{tL:s*k+.14,kL:.28+1.5*Math.max(0,c),tR:-s*k+.14,kR:.28+1.5*Math.max(0,-c),bob:.16*Math.abs(s)-.06,oL:.04,oR:.04};};
const LOOP={
 idle:{
  kame:p=>{const b=Math.abs(S(p*TAU));return{bob:.16-b*.2,sL:1.15+S(p*TAU*2)*.08,eR:2.2-b*.12,lean:.14+b*.03};},
  ninja:p=>({bob:S(p*TAU)*.05,sR:-.9+S(p*TAU-.6)*.12,lean:.72+S(p*TAU)*.03,flow:.25}),
  titan:p=>{const s=S(p*TAU);return{lean:.3+s*.05,bob:.05-s*.05,aR:.72+s*.07,aL:.6+s*.07,eR:.95-s*.1,eL:.95-s*.1,squ:s*.04};},
  trueno:p=>{const k=.05*Math.max(0,S(p*TAU*2))**3;return{bob:Math.abs(S(p*TAU*2))*.08,sL:1.35+k*2,roll:.05+S(p*TAU)*.05,tw:.35+S(p*TAU)*.08};},
  esmeralda:p=>({air:.42+S(p*TAU)*.12,sR:.15+S(p*TAU-.8)*.15,eR:2.35+C(p*TAU)*.12,sL:.75-S(p*TAU)*.06,flow:.12,kR:.34+S(p*TAU-.6)*.08}),
  bushido:p=>({bob:S(p*TAU)*.025,wd:2.62+S(p*TAU)*.03,lean:.04+S(p*TAU)*.01}),
  guardian:p=>{const b=Math.abs(S(p*TAU));return{bob:.12-b*.16,sL:.72+S(p*TAU*2)*.04,eR:-1.15+S(p*TAU)*.05,wd:2.05+S(p*TAU)*.08};}},
 run:{
  kame:p=>({...run(p,1),lean:.42,sL:-S(p*TAU)*1.1+.2,eL:1.7,sR:S(p*TAU)*1.1+.2,eR:1.7,tw:S(p*TAU)*.3,flow:.7}),
  ninja:p=>({...run(p,1.15),bob:.42+.06*S(p*TAU*2),lean:1.05,hd:-.85,sL:-1.15,eL:.1,aL:.3,sR:-1.3,eR:.1,aR:.38,wd:-1.5,wd2:-1.5,flow:1}),
  titan:p=>{const s=S(p*TAU);return{...run(p,.72),bob:.22*Math.abs(C(p*TAU))-.02,lean:.48,sL:-s*.8+.4,eL:1.1,sR:s*.8+.4,eR:1.1,aL:.55,aR:.6,oL:.24,oR:.3,roll:s*.09,squ:-.06*Math.abs(C(p*TAU)),flow:.45};},
  // v1.61 · It only had two drawings, one per leg: now it is a sprint with its whole stride, the arms against the legs.
  trueno:p=>{const s=S(p*TAU);return{...run(p,1.12),lean:.6,hd:-.25,sL:-s*1.25+.1,eL:1.15,sR:s*1.25+.1,eR:1.15,tw:s*.38,roll:s*.07,flow:.9};},
  esmeralda:p=>({air:.5+S(p*TAU)*.06,lean:.55,tL:-.35+S(p*TAU)*.08,kL:.5,tR:-.7-S(p*TAU)*.08,kR:.45,sR:-.4+S(p*TAU)*.1,eR:.5,sL:1.15,eL:.5,hd:-.4,flow:1}),
  bushido:p=>({...run(p,.72),lean:.34,sR:.2,eR:.9,sL:.55,eL:.9,wd:-1.15,wz:.12,bL:-.5,bR:-.1,flow:.6,hd:-.2}),
  guardian:p=>({...run(p,1.05),lean:.4,sL:.98-S(p*TAU*2+.6)*.07,eL:.55+S(p*TAU*2)*.06,sR:-.5+S(p*TAU)*.3,eR:.6,wd:-1.0,wz:.25,flow:.8})}};
// Class signature moves: [time, pose].
const KEY={
 hit:{
  kame:[[0,{}],[.24,{tw:-.75,sR:-.35,eR:2.3,aR:.35,sL:1.3,eL:.8,lean:-.02,bob:.12}],[.36,{x:.75,tw:.85,sR:1.62,eR:.02,aR:.02,sL:-.2,eL:2,lean:.4,tL:.95,kL:.85,tR:-.85,kR:.1,bob:.3,fx:1}],[.58,{x:.8,tw:.8,sR:1.6,eR:.05,aR:.02,sL:-.2,eL:2,lean:.38,tL:.95,kL:.85,tR:-.85,kR:.12,bob:.32}],[1,{}]],
  ninja:[[0,{}],[.2,{lean:.95,bob:.3,sR:-1.4,x:-.2,yaw:-.2}],[.32,{x:1.1,lean:.8,sR:1.5,eR:.05,aR:-.1,wd:1.7,wz:-.3,tL:1.3,kL:1.2,tR:-1,kR:.1,bob:.2,tw:.7,sL:-1,fx:1,flow:1}],[.5,{x:1.2,lean:.75,sR:2.3,eR:.1,aR:.1,wd:2.6,wz:-.2,tL:1.3,kL:1.2,tR:-1,kR:.1,bob:.25,tw:.5,sL:-1.1,fx:1,flow:.9}],[1,{}]],
  titan:[[0,{}],[.36,{sR:3,eR:.5,aR:.35,sL:2.9,eL:.5,aL:.35,lean:-.28,bob:-.05,hd:-.3,squ:.09}],[.48,{x:.4,sR:1.05,eR:.05,aR:.05,sL:1.05,eL:.05,aL:.05,lean:.85,bob:.55,tL:1,kL:1.25,hd:-.4,squ:-.12,fx:1}],[.7,{x:.4,sR:.95,eR:.05,aR:.05,sL:.95,eL:.05,aL:.05,lean:.82,bob:.58,tL:1,kL:1.25,hd:-.4,squ:-.05}],[1,{}]],
  trueno:[[0,{}],[.18,{x:-.3,tL:1.5,kL:2.2,lean:-.15,sL:.7,eL:1.7,bob:0}],[.3,{x:.5,tL:1.75,kL:.05,tR:-.2,kR:.2,oR:.05,lean:-.5,sL:-.6,eL:.6,sR:1,eR:1.4,bob:0,hd:.3,fx:1}],[.5,{x:.55,tL:1.85,kL:.02,tR:-.2,kR:.2,oR:.05,lean:-.55,sL:-.7,eL:.6,sR:1,eR:1.4,bob:0,hd:.3}],[1,{}]],
  esmeralda:[[0,{}],[.28,{sR:-.7,eR:1.3,aR:.8,lean:-.15,tw:-.5,air:.6}],[.4,{x:.25,sR:1.6,eR:.02,aR:.1,bR:0,lean:.22,tw:.5,air:.5,tL:.1,tR:-.5,fx:1,flow:.7}],[.62,{x:.25,sR:1.6,eR:.05,aR:.1,bR:0,lean:.2,tw:.45,air:.52,tL:.1,tR:-.5,flow:.5}],[1,{}]],
  bushido:[[0,{}],[.3,{sR:2.5,eR:.95,sL:2.5,eL:.95,wd:4.1,lean:-.1,bob:.05,tL:.75,kL:1.2}],[.38,{x:.8,sR:1.15,eR:.12,sL:1.2,eL:.12,wd:1.25,lean:.42,bob:.32,tL:1.05,kL:1.05,tR:-.9,kR:.1,fx:1,flow:.9}],[.68,{x:.85,sR:1.02,eR:.12,sL:1.08,eL:.12,wd:1.0,lean:.42,bob:.34,tL:1.05,kL:1.05,tR:-.9,kR:.1,flow:.2}],[1,{}]],
  guardian:[[0,{}],[.2,{tw:-.7,sR:-.8,eR:1.6,aR:.6,wd:-1.2,wz:.5,sL:1.4,eL:.7,bob:.15}],[.32,{x:.75,tw:.95,sR:1.6,eR:.04,aR:-.05,wd:1.62,wz:-.15,sL:-.1,eL:1.5,aL:.5,lean:.36,tL:1,kL:.95,tR:-.9,kR:.1,bob:.28,fx:1,flow:.7}],[.52,{x:.8,tw:.9,sR:1.58,eR:.05,aR:-.05,wd:1.62,wz:-.15,sL:-.1,eL:1.5,aL:.5,lean:.36,tL:1,kL:.95,tR:-.9,kR:.12,bob:.3}],[1,{}]]},
 power:{
  kame:[[0,{}],[.13,{tw:0,sR:-.35,eR:.5,aR:1.1,sL:1.3,eL:.35,aL:1.0,lean:-.08,hd:-.15,open:1,...HORSE}],[.26,{...HIPCUP,...HORSE,lean:.12}],[.39,{...HIPCUP,...HORSE,...HSINK,x:-.3,lean:.24,flow:.5}],[.46,{x:.5,...THRUST,...FIRM,tw:.1,lean:.42,flow:1,hd:-.2}],[.84,{x:-1.5,...THRUST,...FIRM,tw:.1,lean:.36,flow:1,hd:-.2}],[1,{}]],
  ninja:[[0,{}],[.2,{sR:.6,eR:1.7,aR:.4,sL:.9,eL:1.2,lean:.4,bob:.35,open:1,wd:-2}],[.4,{sR:-.1,eR:.7,aR:.5,sL:.9,eL:1.2,lean:.7,bob:.75,open:1,wd:-2,tL:1.3,kL:1.8,tR:-.8,kR:1.1,flow:.6,hd:-.5}],[.46,{x:.9,sR:-.55,eR:.15,aR:.5,sL:.9,eL:1.3,lean:1.05,bob:.75,tL:1.5,kL:1.7,tR:-1.1,kR:.3,open:1,flow:1,hd:-.8,wd:-2}],[.53,{x:1.5,sR:1.5,eR:.02,aR:0,sL:-1.2,eL:.2,lean:.85,tL:1.35,kL:1.25,tR:-1.15,kR:.08,bob:.5,open:1,flow:1,hd:-.6,wd:-2}],[.82,{x:1.6,sR:1.5,eR:.02,aR:0,sL:-1.2,eL:.2,lean:.8,tL:1.35,kL:1.25,tR:-1.15,kR:.08,bob:.52,open:1,flow:.7,hd:-.55,wd:-2}],[1,{}]],
  titan:[[0,{}],[.1,{lean:.5,bob:.8,tL:1.3,kL:2,tR:-.4,kR:1.6,sR:-.6,eR:.5,sL:-.5,eL:.5,squ:-.12}],[.22,{air:1.5,sR:3,eR:.3,sL:3,eL:.3,lean:-.3,tL:1.2,kL:1.8,tR:.2,kR:1.5,squ:.1,hd:-.2}],[.35,{air:1.75,sR:3.1,eR:.2,sL:3.1,eL:.2,lean:-.35,tL:1.3,kL:1.9,tR:.3,kR:1.6,squ:.1,hd:-.2}],[.41,{air:0,sR:.75,eR:.05,aR:.12,sL:.75,eL:.05,aL:.12,lean:1.0,bob:.85,tL:1.35,kL:1.75,tR:-.6,kR:1.1,squ:-.16,hd:-.6}],[.8,{sR:.75,eR:.05,aR:.12,sL:.75,eL:.05,aL:.12,lean:.98,bob:.85,tL:1.35,kL:1.75,tR:-.6,kR:1.1,squ:-.04,hd:-.6}],[1,{}]],
  trueno:[[0,{}],[.3,{sR:2.9,eR:.15,aR:.2,sL:-.4,eL:.7,lean:-.2,hd:-.35,tw:-.2,bob:-.03,tL:.3,kL:.2}],[.46,{sR:3.05,eR:.05,aR:.15,sL:-.5,eL:.7,lean:-.25,hd:-.4,tw:-.2,bob:-.05,tL:.3,kL:.2}],[.54,{x:.3,sR:1.35,eR:.02,aR:0,sL:-.9,eL:.5,lean:.5,tw:.6,tL:1.05,kL:1.1,tR:-.8,kR:.2,bob:.35,flow:.8}],[.82,{x:.3,sR:1.3,eR:.02,aR:0,sL:-.9,eL:.5,lean:.48,tw:.6,tL:1.05,kL:1.1,tR:-.8,kR:.2,bob:.36,flow:.5}],[1,{}]],
  esmeralda:[[0,{}],[.3,{air:.85,sR:2.4,eR:.4,aR:.95,sL:1.2,eL:.6,aL:.3,lean:-.12,hd:-.2,tL:.1,kL:.5,tR:-.2,kR:.6}],[.8,{air:.95,sR:2.7,eR:.2,aR:1.0,sL:1.3,eL:.45,aL:.3,lean:-.18,hd:-.25,tL:.1,kL:.5,tR:-.2,kR:.6,flow:.35}],[1,{}]],
  bushido:null, // written next to its combo, below
  guardian:null},
 jump:{_:[[0,{bob:.5,tL:1.1,kL:1.6,tR:-.2,kR:1.3,lean:.35,squ:-.13}],[.14,{air:.7,tL:.3,kL:.15,tR:-.4,kR:.1,lean:.08,sL:2,sR:1.7,eL:.5,eR:.5,squ:.13,bob:0}],[.42,{air:2.0,tL:1.25,kL:2,tR:.35,kR:1.7,lean:.15,bob:0,squ:0}],[.6,{air:1.9,tL:1.0,kL:1.5,tR:0,kR:1.2,lean:.08,bob:0}],[.8,{air:.1,tL:.45,kL:.4,tR:-.25,kR:.4,bob:0,squ:.09}],[.88,{air:0,bob:.55,tL:1.05,kL:1.6,tR:-.35,kR:1.3,lean:.4,squ:-.14}],[1,{}]],
  esmeralda:[[0,{air:.2}],[.4,{air:2,yaw:PI,tL:0,tR:-.3,flow:.4}],[.8,{air:.6,yaw:TAU,tL:.2,flow:-.3}],[1,{yaw:TAU}]],
  ninja:[[0,{bob:.5,squ:-.12}],[.12,{air:.8,squ:.14,lean:.3}],[.24,{air:1.7,lean:1.2,tL:1.9,kL:2.4,tR:1.7,kR:2.4,sL:1.2,sR:1.1,eL:1.6,eR:1.6,hd:.3}],[.68,{air:1.8,lean:1.2+TAU,tL:1.9,kL:2.4,tR:1.7,kR:2.4,sL:1.2,sR:1.1,eL:1.6,eR:1.6,hd:.3}],[.84,{air:0,lean:.72+TAU,bob:.35,squ:-.1}],[1,{lean:.72+TAU}]]},
 hurt:{_:[[0,{}],[.1,{x:-.5,lean:-.55,hd:-.55,sR:-.5,eR:.5,aR:.5,sL:.9,eL:.6,aL:.4,tL:.75,kL:.3,tR:-.15,kR:.7,tw:-.4,bob:.12,hurt:1,squ:-.05}],[.4,{x:-.75,lean:-.45,hd:-.4,sR:-.35,eR:.6,aR:.5,sL:.7,eL:.8,aL:.35,tL:.7,kL:.35,tR:-.2,kR:.7,tw:-.35,bob:.14,hurt:1}],[1,{}]]}};
// ---- Strike library -----------------------------------------------------
// v1.12 key poses (wind-up and hit) in two styles; `fromKey` hands them to the new skeleton.
const BRAWL={
 attack:{wind:{bob:.16,lean:.04,tF:.45,kF:.6,tB:-.5,kB:.45,sF:.85,eF:2.15,sB:.35,eB:2.3,head:.08,wpn:-.15},
  hit:{bob:.18,lean:.24,tF:.62,kF:.6,tB:-.56,kB:.35,sF:1.62,eF:.05,sB:.42,eB:2.3,head:.12,wpn:0,sm:'hand'}},
 hit2:{wind:{bob:.16,lean:0,tF:.5,kF:.6,tB:-.5,kB:.45,sF:.9,eF:2,sB:.2,eB:2.3,head:.06,wpn:-.15},
  hit:{bob:.22,lean:.5,tF:.75,kF:.7,tB:-.66,kB:.2,sF:.1,eF:2.45,sB:1.15,eB:.05,head:.18,wpn:-.3,sm:'handB'}},
 hit3:{wind:{bob:.1,lean:-.14,tF:1.65,kF:2.35,tB:-.3,kB:.25,sF:.45,eF:1.9,sB:.9,eB:1.8,head:0,wpn:-.3},
  hit:{bob:.06,lean:-.4,tF:2.05,kF:.06,tB:-.25,kB:.12,sF:.2,eF:1.6,sB:-.6,eB:1.3,head:-.06,wpn:-.4,sm:'foot'}},
 hitUp:{wind:{bob:.38,lean:.12,tF:.78,kF:1.15,tB:-.56,kB:.85,sF:.3,eF:1.9,sB:.4,eB:2.3,head:.12,wpn:-.2},
  hit:{bob:-.04,lean:-.12,tF:.42,kF:.2,tB:-.45,kB:.2,sF:2.6,eF:.5,sB:.42,eB:2.2,head:-.25,wpn:.2,sm:'hand'}},
 hitDown:{wind:{bob:.42,lean:.16,tF:.9,kF:1.6,tB:-.42,kB:1.2,sF:.6,eF:1.9,sB:.3,eB:2.2,head:.15,wpn:-.3},
  hit:{bob:.58,lean:.26,tF:1.28,kF:.05,tB:-.12,kB:1.65,sF:.3,eF:1.4,sB:-.4,eB:1.4,head:.2,wpn:-.4,sm:'foot'}},
 hitUpF:{wind:{bob:.3,lean:.1,tF:.7,kF:1,tB:-.55,kB:.7,sF:.5,eF:1.9,sB:.4,eB:2.3,head:.1,wpn:-.2},
  hit:{bob:.02,lean:0,tF:.5,kF:.25,tB:-.5,kB:.2,sF:2.15,eF:.35,sB:.4,eB:2.2,head:-.12,wpn:.1,sm:'hand'}},
 hitDownF:{wind:{bob:.25,lean:.05,tF:1.3,kF:2,tB:-.4,kB:.5,sF:.6,eF:1.9,sB:.4,eB:2.1,head:.08,wpn:-.3},
  hit:{bob:.3,lean:.12,tF:1.05,kF:.08,tB:-.42,kB:.45,sF:.35,eF:1.6,sB:-.35,eB:1.4,head:.15,wpn:-.4,sm:'foot'}},
 airF:{wind:{bob:-.3,lean:.05,tF:1.4,kF:2.2,tB:.35,kB:1.8,sF:1,eF:1.6,sB:.4,eB:1.8,head:0,wpn:-.3},
  hit:{bob:-.25,lean:-.22,tF:1.6,kF:.05,tB:.55,kB:1.95,sF:.9,eF:1.6,sB:-.5,eB:1.4,head:-.05,wpn:-.3,sm:'foot'}},
 airUp:{wind:{bob:-.3,lean:.1,tF:1.3,kF:2.2,tB:.4,kB:1.8,sF:.6,eF:1.6,sB:.3,eB:1.6,head:0,wpn:-.3},
  hit:{bob:-.3,lean:-.45,tF:2.4,kF:.2,tB:.3,kB:1.6,sF:.3,eF:1.5,sB:-.4,eB:1.3,head:-.2,wpn:-.3,sm:'foot'}},
 airDown:{wind:{bob:-.35,lean:0,tF:1.4,kF:2.3,tB:.6,kB:2.1,sF:1.4,eF:1.2,sB:1,eB:1.4,head:0,wpn:-.3},
  hit:{bob:-.1,lean:.1,tF:.15,kF:0,tB:.45,kB:1.5,sF:1.6,eF:.8,sB:1.2,eB:1.1,head:.15,wpn:-.3,sm:'foot'}}};
const FENCE={
 attack:{wind:{bob:.22,lean:-.12,tF:.38,kF:.5,tB:-.38,kB:.55,sF:1.05,eF:1.45,sB:-.9,eB:1.6,head:.02,wpn:-.1},
  hit:{bob:.55,lean:.16,tF:1.2,kF:1.15,tB:-1,kB:.05,sF:1.58,eF:.02,sB:-1.3,eB:1.3,head:.08,wpn:0,sm:'tip'}},
 hit2:{wind:{bob:.16,lean:-.16,tF:.45,kF:.55,tB:-.45,kB:.45,sF:2.75,eF:.4,sB:-.7,eB:1.4,head:-.04,wpn:.3},
  hit:{bob:.32,lean:.26,tF:.82,kF:.9,tB:-.62,kB:.28,sF:1,eF:.1,sB:-.9,eB:1.4,head:.12,wpn:.2,sm:'tip'}},
 hit3:{wind:{bob:.1,lean:-.1,tF:1.65,kF:2.35,tB:-.3,kB:.25,sF:.2,eF:1.2,sB:.5,eB:1.8,head:0,wpn:-.6},
  hit:{bob:.06,lean:-.34,tF:1.88,kF:.05,tB:-.28,kB:.12,sF:0,eF:1,sB:.3,eB:1.6,head:-.06,wpn:-.8,sm:'foot'}},
 hitUp:{wind:{bob:.36,lean:.12,tF:.78,kF:1.12,tB:-.56,kB:.82,sF:.2,eF:.5,sB:-.6,eB:1.4,head:.12,wpn:.4},
  hit:{bob:0,lean:-.1,tF:.45,kF:.25,tB:-.45,kB:.2,sF:2.9,eF:.1,sB:-.4,eB:1.3,head:-.25,wpn:.2,sm:'tip'}},
 hitDown:{wind:{bob:.22,lean:-.12,tF:.38,kF:.5,tB:-.38,kB:.55,sF:1,eF:1.4,sB:-.9,eB:1.6,head:.02,wpn:-.1},
  hit:{bob:.75,lean:.35,tF:1.3,kF:1.5,tB:-1.1,kB:.15,sF:1.15,eF:.05,sB:-1.2,eB:1.4,head:.2,wpn:0,sm:'tip'}},
 hitUpF:{wind:{bob:.22,lean:-.1,tF:.4,kF:.5,tB:-.4,kB:.55,sF:.9,eF:1.3,sB:-.9,eB:1.6,head:0,wpn:0},
  hit:{bob:.4,lean:.05,tF:1.1,kF:1,tB:-.9,kB:.1,sF:2.15,eF:.05,sB:-1.2,eB:1.3,head:-.12,wpn:0,sm:'tip'}},
 hitDownF:{wind:{bob:.25,lean:.05,tF:1.3,kF:2,tB:-.4,kB:.5,sF:.4,eF:1.1,sB:.3,eB:1.8,head:.08,wpn:-.6},
  hit:{bob:.3,lean:.12,tF:1.05,kF:.08,tB:-.42,kB:.45,sF:.1,eF:1,sB:.2,eB:1.6,head:.15,wpn:-.8,sm:'foot'}},
 airF:{wind:{bob:-.3,lean:-.05,tF:1.3,kF:2.1,tB:.3,kB:1.7,sF:1,eF:1.4,sB:-.8,eB:1.5,head:0,wpn:-.1},
  hit:{bob:-.25,lean:.1,tF:1.2,kF:1.8,tB:.2,kB:1.6,sF:1.58,eF:.02,sB:-1.2,eB:1.3,head:.05,wpn:0,sm:'tip'}},
 airUp:{wind:{bob:-.3,lean:.1,tF:.8,kF:1.5,tB:.2,kB:1.6,sF:.3,eF:.5,sB:-.6,eB:1.4,head:.05,wpn:.4},
  hit:{bob:-.3,lean:-.1,tF:.6,kF:1.3,tB:.1,kB:1.5,sF:3,eF:.1,sB:-.4,eB:1.3,head:-.25,wpn:.2,sm:'tip'}},
 airDown:{wind:{bob:-.35,lean:-.05,tF:1.2,kF:2,tB:.4,kB:1.8,sF:2.4,eF:.6,sB:-.6,eB:1.4,head:-.05,wpn:.2},
  hit:{bob:-.15,lean:.12,tF:.9,kF:1.6,tB:.2,kB:1.5,sF:.35,eF:.05,sB:-.6,eB:1.3,head:.2,wpn:0,sm:'tip'}}};
// v1.12 · Pablo: each of the 8 directions must read at a glance. The strike and the whole body point the same way:
// straight, 45° up, straight up, 45° down, low, and in the air also down, back, back-up and back-down.
const AIR_WIND={bob:-.3,lean:.05,tF:1.3,kF:2.2,tB:.4,kB:1.9,sF:.8,eF:1.7,sB:.4,eB:1.8,head:0,wpn:-.3};
const BACK_DIAG={
 airUpB:{wind:{...AIR_WIND,lean:.25,tB:.3,kB:2.2},hit:{bob:-.2,lean:.75,tF:.7,kF:1.5,tB:-2.6,kB:.04,sF:.2,eF:1.4,sB:.6,eB:1.2,head:.12,wpn:-.6,sm:'footB'}},
 airDownB:{wind:{...AIR_WIND,lean:-.1,tB:.5,kB:2.3},hit:{bob:-.25,lean:.12,tF:1.2,kF:2.1,tB:-.85,kB:.05,sF:1.3,eF:1.2,sB:.6,eB:1.2,head:-.25,wpn:-.6,sm:'footB'}}};
Object.assign(BRAWL,{
 hitUp:{wind:{bob:.5,lean:.2,tF:.9,kF:1.4,tB:-.6,kB:1.1,sF:.1,eF:1.6,sB:.4,eB:2.3,head:.15,wpn:-.2},
  hit:{bob:-.1,lean:-.14,tF:.22,kF:.05,tB:-.3,kB:.55,sF:3.1,eF:.08,sB:-.25,eB:1.5,head:-.4,wpn:.1,sm:'hand'}},
 hitUpF:{wind:{bob:.12,lean:-.15,tF:1.7,kF:2.3,tB:-.3,kB:.3,sF:.6,eF:1.9,sB:.8,eB:1.9,head:0,wpn:-.3},
  hit:{bob:.02,lean:-.62,tF:2.42,kF:.04,tB:-.22,kB:.08,sF:.35,eF:1.5,sB:-.7,eB:1.1,head:.1,wpn:-.4,sm:'foot'}},
 hitDownF:{wind:{bob:.12,lean:-.12,tF:.5,kF:.6,tB:-.5,kB:.4,sF:2.7,eF:.6,sB:.4,eB:2.2,head:-.05,wpn:-.2},
  hit:{bob:.55,lean:.55,tF:1,kF:1.45,tB:-.85,kB:.35,sF:.32,eF:.04,sB:-.7,eB:1.2,head:.2,wpn:0,sm:'hand'}},
 airUp:{wind:{...AIR_WIND,lean:.15},hit:{bob:-.3,lean:-.95,tF:3,kF:.05,tB:1.1,kB:2.1,sF:.2,eF:1,sB:-.7,eB:.9,head:.35,wpn:-.3,sm:'foot'}},
 airUpF:{wind:{...AIR_WIND},hit:{bob:-.28,lean:-.6,tF:2.35,kF:.04,tB:.55,kB:1.95,sF:.4,eF:1.4,sB:-.7,eB:1,head:.1,wpn:-.3,sm:'foot'}},
 airDownF:{wind:{...AIR_WIND,lean:-.1},hit:{bob:-.2,lean:-.3,tF:.82,kF:.03,tB:1.15,kB:2.3,sF:-.3,eF:1.2,sB:-.9,eB:.9,head:.2,wpn:-.3,sm:'foot'}},
 ...BACK_DIAG});
Object.assign(FENCE,{
 hitDown:{wind:{bob:.4,lean:.05,tF:.8,kF:1.4,tB:-.5,kB:1.1,sF:1.9,eF:.9,sB:-.8,eB:1.5,head:.1,wpn:.2},
  hit:{bob:.95,lean:.42,tF:1.45,kF:1.85,tB:-1.15,kB:.25,sF:.78,eF:.03,sB:-1.2,eB:1.3,head:.05,wpn:.12,sm:'tip'}},
 hitDownF:{wind:{bob:.12,lean:-.15,tF:.45,kF:.55,tB:-.45,kB:.45,sF:2.9,eF:.3,sB:-.7,eB:1.4,head:-.05,wpn:.2},
  hit:{bob:.42,lean:.32,tF:.95,kF:1.15,tB:-.8,kB:.2,sF:.5,eF:.03,sB:-1.2,eB:1.2,head:.15,wpn:0,sm:'tip'}},
 airUpF:{wind:{...AIR_WIND,sF:.6,eF:.8,wpn:.2},hit:{bob:-.28,lean:-.05,tF:1,kF:1.7,tB:-.1,kB:1.3,sF:2.35,eF:.03,sB:-.9,eB:1.2,head:-.15,wpn:0,sm:'tip'}},
 airDownF:{wind:{...AIR_WIND,sF:2.6,eF:.4,wpn:.2},hit:{bob:-.2,lean:.2,tF:1.2,kF:2,tB:.3,kB:1.8,sF:.62,eF:.03,sB:-1.1,eB:1.2,head:.12,wpn:0,sm:'tip'}},
 airDown:{wind:{...AIR_WIND,sF:2.7,eF:.5,wpn:.2},hit:{bob:-.25,lean:.06,tF:1.1,kF:2.1,tB:-.35,kB:1.7,sF:.02,eF:.02,sB:-1.5,eB:.7,head:.2,wpn:-.05,sm:'tip'}},
 ...BACK_DIAG,
 // The blade stays close to the body, so the raised leg has room.
 airUpB:{wind:BACK_DIAG.airUpB.wind,hit:{...BACK_DIAG.airUpB.hit,sF:-.55,eF:.35,sB:.1,eB:1.5,wpn:-.1}}});
// v1.07 · Combo library: 14 strikes per style. The auto combo (3 or 8 hits) draws a different one on every
// hit, in an order of its own for each fighter, and the next combo starts somewhere else in it.
const W_GUARD={bob:.16,lean:.04,tF:.45,kF:.6,tB:-.5,kB:.45,sF:.85,eF:2.1,sB:.35,eB:2.3,head:.06,wpn:-.15};
const BRAWL_LIB={k0:BRAWL.attack,k1:BRAWL.hit2,
 k2:{wind:{...W_GUARD,lean:-.05,sF:.9,eF:1.9,wpn:-.2},hit:{bob:.22,lean:.45,tF:.68,kF:.7,tB:-.6,kB:.3,sF:1.15,eF:.75,sB:.3,eB:2.3,head:.16,wpn:0,sm:'hand'}},
 k3:BRAWL.hitUp,
 k4:{wind:{bob:.3,lean:.1,tF:.7,kF:1,tB:-.55,kB:.7,sF:.8,eF:2,sB:.3,eB:2.3,head:.12,wpn:-.2},hit:{bob:.42,lean:.45,tF:.85,kF:1.15,tB:-.7,kB:.5,sF:.75,eF:.1,sB:.25,eB:2.3,head:.25,wpn:0,sm:'hand'}},
 k5:{wind:{...W_GUARD,lean:-.1,sF:.5,eF:2.5,sB:.4},hit:{bob:.3,lean:.5,tF:.9,kF:.9,tB:-.66,kB:.25,sF:1.55,eF:2.65,sB:.3,eB:2.3,head:.18,wpn:-.3,sm:'hand'}},
 k6:{wind:{bob:.12,lean:-.05,tF:.9,kF:1.4,tB:-.4,kB:.3,sF:1.4,eF:1.8,sB:1.2,eB:1.9,head:.05,wpn:-.3},hit:{bob:0,lean:.15,tF:1.95,kF:2.5,tB:-.25,kB:.1,sF:1,eF:2.2,sB:.9,eB:2.3,head:.12,wpn:-.3,sm:'foot'}},
 k7:{wind:{bob:.12,lean:-.1,tF:1.5,kF:2.25,tB:-.3,kB:.25,sF:.6,eF:1.9,sB:.8,eB:1.9,head:0,wpn:-.3},hit:{bob:.08,lean:-.25,tF:1.55,kF:.05,tB:-.3,kB:.12,sF:.5,eF:1.8,sB:.7,eB:1.9,head:-.04,wpn:-.3,sm:'foot'}},
 k8:BRAWL.hit3,k9:BRAWL.hitDownF,
 k10:{wind:{bob:.12,lean:-.3,tF:1.5,kF:2.4,tB:-.3,kB:.2,sF:.6,eF:1.9,sB:1,eB:1.8,head:-.05,wpn:-.3},hit:{bob:.1,lean:-.6,tF:1.75,kF:.03,tB:-.35,kB:.1,sF:.4,eF:1.6,sB:.9,eB:1.5,head:-.1,wpn:-.3,sm:'foot'}},
 k11:{wind:{bob:.05,lean:-.35,tF:2.7,kF:.1,tB:-.2,kB:.1,sF:.4,eF:1.6,sB:-.5,eB:1.3,head:-.1,wpn:-.3},hit:{bob:.25,lean:.15,tF:1.25,kF:.05,tB:-.4,kB:.3,sF:.6,eF:1.7,sB:-.3,eB:1.4,head:.15,wpn:-.3,sm:'foot'}},
 k12:{wind:{bob:.2,lean:-.15,tF:.45,kF:.55,tB:-.5,kB:.45,sF:.6,eF:2.3,sB:.5,eB:2.3,head:.02,wpn:-.3},hit:{bob:.25,lean:.35,tF:.7,kF:.65,tB:-.62,kB:.25,sF:1.25,eF:.05,sB:1.2,eB:.05,head:.15,wpn:-.3,both:1,sm:'hand'}},
 k13:{wind:{bob:.1,lean:-.22,tF:.45,kF:.5,tB:-.45,kB:.4,sF:2.8,eF:.3,sB:2.7,eB:.3,head:-.1,wpn:-.4},hit:{bob:.4,lean:.45,tF:.85,kF:.95,tB:-.62,kB:.5,sF:.75,eF:.15,sB:.65,eB:.15,head:.2,wpn:-1.2,both:1,sm:'hand'}}};
const SWORD_BACK={sF:.2,eF:1.2,wpn:-.6};
const FENCE_LIB={k0:FENCE.attack,k1:FENCE.hit2,k2:FENCE.hitUp,
 k3:{wind:{bob:.18,lean:-.2,tF:.4,kF:.5,tB:-.45,kB:.45,sF:.4,eF:1.6,sB:-.6,eB:1.4,head:0,wpn:-1.3},hit:{bob:.28,lean:.3,tF:.8,kF:.85,tB:-.6,kB:.3,sF:1.4,eF:.1,sB:-.9,eB:1.3,head:.12,wpn:.1,sm:'tip'}},
 k4:{wind:{bob:.1,lean:-.2,tF:.4,kF:.5,tB:-.45,kB:.4,sF:3,eF:.3,sB:2.6,eB:.5,head:-.1,wpn:.2},hit:{bob:.35,lean:.3,tF:.85,kF:.95,tB:-.6,kB:.3,sF:1,eF:.05,sB:.9,eB:.4,head:.15,wpn:0,sm:'tip'}},
 k5:FENCE.hitDown,
 k6:{wind:FENCE.attack.wind,hit:{bob:.45,lean:.1,tF:1.1,kF:1.05,tB:-.95,kB:.05,sF:1.85,eF:.02,sB:-1.3,eB:1.3,head:-.05,wpn:0,sm:'tip'}},
 k7:{wind:{bob:.18,lean:.1,tF:.5,kF:.6,tB:-.5,kB:.4,sF:2.2,eF:2.2,sB:-.6,eB:1.4,head:.05,wpn:-.5},hit:{bob:.25,lean:.2,tF:.75,kF:.8,tB:-.55,kB:.3,sF:1.6,eF:.1,sB:-.8,eB:1.4,head:.1,wpn:-.3,sm:'tip'}},
 k8:{wind:{bob:.16,lean:-.1,tF:.45,kF:.55,tB:-.5,kB:.45,sF:.8,eF:2,sB:-.6,eB:1.4,head:.04,wpn:-2.4},hit:{bob:.22,lean:.4,tF:.7,kF:.7,tB:-.6,kB:.25,sF:1.3,eF:1.6,sB:-.8,eB:1.4,head:.15,wpn:-2.8,sm:'hand'}},
 k9:FENCE.hit3,
 k10:{wind:{...BRAWL_LIB.k10.wind,...SWORD_BACK},hit:{...BRAWL_LIB.k10.hit,sF:0,eF:1,wpn:-.8}},
 k11:{wind:{...BRAWL_LIB.k6.wind,...SWORD_BACK},hit:{...BRAWL_LIB.k6.hit,sF:.3,eF:1.2,wpn:-.6}},
 k12:{wind:{bob:.05,lean:-.3,tF:.6,kF:.9,tB:-.2,kB:.3,sF:3.1,eF:.1,sB:-.6,eB:1.4,head:-.15,wpn:.3},hit:{bob:.75,lean:.45,tF:1.3,kF:1.5,tB:-1.1,kB:.15,sF:1.1,eF:.05,sB:-1.3,eB:1.4,head:.25,wpn:0,sm:'tip'}},
 k13:{wind:{...BRAWL.hitDown.wind,...SWORD_BACK},hit:{...BRAWL.hitDown.hit,sF:.2,eF:1.2,wpn:-.6}}};
const REST={bob:.14,lean:.12,tF:.5,kF:.55,tB:-.48,kB:.42,sF:.72,eF:1.95,sB:.32,eB:2.4,head:.06,wpn:-.15};
const JUMP_KEYS=[{bob:-.05,lean:.05,tF:.35,kF:.15,tB:-.4,kB:.25,sF:2.1,eF:.5,sB:1.5,eB:.7,head:-.12,wpn:-.3},
 {bob:-.3,lean:.12,tF:1.35,kF:2.2,tB:.55,kB:1.95,sF:1.05,eF:1.6,sB:.55,eB:1.9,head:-.05,wpn:-.2},
 {bob:-.2,lean:.06,tF:1.05,kF:1.6,tB:.2,kB:1.5,sF:1.4,eF:1.1,sB:.2,eB:1.6,head:0,wpn:-.1},
 {bob:-.05,lean:-.04,tF:.42,kF:.55,tB:-.22,kB:.75,sF:1.55,eF:.6,sB:-.95,eB:.7,head:-.08,wpn:-.3},
 {bob:0,lean:0,tF:.25,kF:.2,tB:-.3,kB:.3,sF:1.3,eF:.4,sB:-.6,eB:.5,head:-.02,wpn:-.3}];
// v1.31 · Crouching: down on both heels, the back bent and the fists before the face.
const CROUCH_POSE={bob:.72,lean:.86,tF:1.7,kF:2.35,tB:.45,kB:2.2,sF:.2,eF:1.45,sB:-.1,eB:1.6,head:-.75,wpn:-.55};
const LAND_KEYS=[{bob:.5,lean:.28,tF:.85,kF:1.55,tB:-.6,kB:1.3,sF:.4,eF:.8,sB:-.5,eB:.7,head:.15,wpn:-.4},
 {bob:.3,lean:.18,tF:.65,kF:1,tB:-.52,kB:.8,sF:.6,eF:1.5,sB:0,eB:1.8,head:.1,wpn:-.25},REST];
const TURN_KEYS=[{bob:.2,lean:-.08,tF:.2,kF:.45,tB:-.2,kB:.45,sF:.35,eF:2.2,sB:.55,eB:2.2,head:-.04,wpn:-.4},
 {bob:.17,lean:.03,tF:.38,kF:.5,tB:-.36,kB:.44,sF:.55,eF:2.05,sB:.42,eB:2.3,head:.02,wpn:-.25},REST];
const HURT_PEAK=[{bob:.05,lean:-.25,tF:.45,kF:.5,tB:-.15,kB:.3,sF:-.45,eF:1.1,sB:-.7,eB:.9,head:-.35,wpn:0},
 {bob:.1,lean:-.42,tF:.5,kF:.35,tB:-.05,kB:.45,sF:-.3,eF:1,sB:-.5,eB:.9,head:-.6,wpn:-.4},
 {bob:.05,lean:.5,tF:.22,kF:.65,tB:-.3,kB:.6,sF:.15,eF:1.9,sB:.05,eB:2,head:.3,wpn:-.9}];
const DOWN_POSE={bob:0,hx:.9,hy:2.55,lean:-1.5,tF:2.35,kF:1.9,tB:1.95,kB:1.2,sF:2.95,eF:.6,sB:3.15,eB:.35,head:-.1,wpn:-.3};
const DOWN_KEYS=[{...DOWN_POSE,hy:2.2,lean:-1.35,tF:2.7,kF:1.2,tB:2.3,kB:.8,sF:2.6,eF:.9,sB:2.8,eB:.7,head:-.3},
 {...DOWN_POSE,hy:2.62,lean:-1.55,tF:2.2,kF:2,tB:1.85,kB:1.3,head:0},DOWN_POSE];
const GETUP_KEYS=[{...DOWN_POSE,lean:-1.3,sF:2.2,eF:.5,head:.05},
 {bob:0,hx:.25,hy:1.6,lean:-.35,tF:1.8,kF:1.85,tB:1.5,kB:.9,sF:-.5,eF:.45,sB:-.7,eB:.5,head:.1,wpn:-.4},
 {bob:.4,hx:0,hy:1.1,lean:.25,tF:1.3,kF:1.9,tB:-.2,kB:2.4,sF:.4,eF:1.2,sB:-.4,eB:.4,head:.05,wpn:.2},
 {bob:.3,hx:0,hy:.3,lean:.2,tF:.8,kF:1.2,tB:-.4,kB:1.1,sF:.6,eF:1.7,sB:.1,eB:2,head:.06,wpn:0},{...REST,hx:0,hy:0}];
const CLIMB_KEYS=[{bob:.1,lean:.3,tF:1.5,kF:2.1,tB:.2,kB:.6,sF:2.15,eF:1.5,sB:2,eB:1.6,head:-.05,wpn:-2.2},
 {bob:.5,lean:.3,tF:1.4,kF:2.1,tB:-.3,kB:2.2,sF:.8,eF:1.1,sB:.3,eB:1,head:.05,wpn:-2.3},
 {bob:.25,lean:.2,tF:.6,kF:.9,tB:-.4,kB:.7,sF:.72,eF:1.95,sB:.32,eB:2.4,head:.06,wpn:-.15},REST];
const GUARD_POSE={bob:.22,lean:-.06,tF:.5,kF:.8,tB:-.45,kB:.65,sF:1.95,eF:1.95,sB:1.7,eB:2.1,head:.12,wpn:-.9};
const DASH_KEYS=[{bob:.24,lean:.32,tF:.95,kF:.7,tB:-.3,kB:.35,sF:-.45,eF:.9,sB:-.6,eB:.9,head:.1,wpn:-.5},
 {bob:.18,lean:.5,tF:.8,kF:.35,tB:-.55,kB:.45,sF:-.85,eF:.4,sB:-1.05,eB:.5,head:.16,wpn:-.65},
 {bob:.16,lean:.52,tF:.7,kF:.45,tB:-.5,kB:.55,sF:-.95,eF:.5,sB:-1.1,eB:.45,head:.16,wpn:-.65},
 {bob:.2,lean:.3,tF:.6,kF:.6,tB:-.45,kB:.5,sF:-.2,eF:1.2,sB:-.3,eB:1.3,head:.1,wpn:-.4}];
const AIR_STATES=['airF','airN','airUp','airDown','airUpF','airDownF','airBack','airUpB','airDownB'];
const COMBO_STATES=Array.from({length:14},(_,i)=>'k'+i);
const STRIKES=new Set(['attack','hit2','hit3','hitUp','hitDown','hitUpF','hitDownF',...COMBO_STATES,...AIR_STATES]);
for(const lib of[BRAWL,FENCE]){
 lib.airN={wind:{...AIR_WIND},hit:{bob:-.2,lean:-.3,tF:1.55,kF:.1,tB:-.35,kB:1.3,sF:.9,eF:1.4,sB:-.5,eB:1.2,head:0,wpn:-.4,sm:'foot'}};
 lib.airBack={wind:{...AIR_WIND,tB:.4,kB:2.2},hit:{bob:-.2,lean:.38,tF:.7,kF:1.5,tB:-1.65,kB:.1,sF:-.3,eF:1.4,sB:.4,eB:1.4,head:.1,wpn:-.6,sm:'footB'}};}
// Espíritu fights as a mage: the free hand throws the spell and the book stays open in the other one.
const magic=(wind,hit,sm='hand')=>({wind:{eR:.4,...wind},hit:{eR:.04,fx:1,...hit,sm},raw:1});
const MAGE={
 attack:magic({sR:-.6,eR:1.9,tw:-.5,lean:-.1},{x:.3,sR:1.6,aR:.05,tw:.5,lean:.24,flow:.6}),
 hit2:magic({sR:1.4,aR:1.1,tw:-.6},{x:.2,sR:1.35,aR:-.3,tw:.7,lean:.15,flow:.5}),
 hit3:magic({sR:-.2,eR:1.8,sL:.2,eL:1.6,lean:-.2},{x:.45,sR:1.55,aR:.05,sL:1.5,eL:.05,aL:.05,lean:.35,flow:.9}),
 hitUp:magic({sR:.1,eR:.5,lean:.15,air:.15},{sR:3,aR:.1,lean:-.12,hd:-.35,air:.6}),
 hitDown:magic({sR:2.2,eR:.8,air:.6},{x:.2,sR:.55,aR:.05,lean:.4,air:.12,tL:1,kL:1.8,tR:-.2,kR:1.5}),
 hitUpF:magic({sR:.2,eR:.6,tw:-.4},{x:.25,sR:2.3,aR:.05,tw:.4,lean:-.05,hd:-.2}),
 hitDownF:magic({sR:2.6,eR:.5,lean:-.1},{x:.35,sR:.95,aR:.05,tw:.4,lean:.4}),
 airF:magic({sR:-.4,eR:1.8},{sR:1.6,tw:.5,lean:.3,tL:-.1,kL:.9,tR:-.5,kR:.8,flow:.8}),
 airN:magic({sR:.6,eR:1.8,sL:.8,eL:1.4},{sR:1.5,aR:1.15,sL:1.3,eL:.3,aL:.9,tL:.5,kL:1.3,tR:.2,kR:1.6}),
 airUp:magic({sR:.3,eR:.8},{sR:3.1,aR:.05,lean:-.2,hd:-.4,tL:.1,tR:-.3}),
 airDown:magic({sR:2.6,eR:.6},{sR:.1,aR:.05,lean:.15,hd:.35,tL:1,kL:1.9,tR:.4,kR:1.9}),
 airUpF:magic({sR:.2,eR:.9},{sR:2.35,tw:.4,lean:-.1,hd:-.2,tL:-.1,tR:-.4}),
 airDownF:magic({sR:2.7,eR:.5},{sR:.8,tw:.4,lean:.4,hd:.2,tL:.6,kL:1.6}),
 airBack:magic({sR:.8,eR:1.6},{sR:-1.5,aR:.2,tw:-.7,lean:.25,hy:.9}),
 airUpB:magic({sR:.6,eR:1.4},{sR:-2.35,aR:.2,tw:-.6,lean:.1,hd:-.3,hy:.9}),
 airDownB:magic({sR:.9,eR:1.4},{sR:-.75,aR:.2,tw:-.6,lean:.35,hd:.2,hy:.9})};
Object.assign(MAGE,{k0:MAGE.attack,k1:MAGE.hit2,k2:MAGE.hitUpF,k3:MAGE.hitUp,k5:MAGE.hitDown,k9:MAGE.hitDownF,k12:MAGE.hit3,
 k4:magic({sL:2.5,eL:.8,aL:.1,tw:.5,lean:-.15},{x:.5,sL:1.15,eL:.08,aL:0,tw:-.5,lean:.45,sR:-.6,eR:1,flow:.6},'handB'),
 k6:magic({sR:-.9,aR:.6,yaw:-.7},{x:.3,sR:1.75,aR:.5,yaw:.45,tw:.4,lean:.1,flow:-.6}),
 k7:magic({sR:2.4,eR:2,lean:-.2},{x:.15,sR:1.95,eR:.25,lean:-.1,tw:.3,hd:-.1}),
 k8:magic({sR:3,eR:.4,sL:2.6,eL:.4,lean:-.3,air:.9},{x:.4,sR:1,aR:.1,sL:.95,eL:.1,lean:.6,air:.1,flow:.9}),
 k10:magic({sR:3.1,eR:.9,lean:-.35,air:.8},{x:.5,sR:1.3,aR:.05,lean:.55,air:.2,tw:.5,flow:1}),
 k11:magic({sR:.2,eR:1.9,lean:.3,air:0},{sR:1.8,aR:1.2,sL:1.5,eL:.3,aL:1,lean:-.2,hd:-.25,air:1}),
 k13:magic({sR:2.3,eR:1.2,air:.9,tL:1.1,kL:1.8},{sR:.35,aR:.25,sL:.6,eL:.7,lean:.3,air:.7,tL:.9,kL:2,tR:.5,kR:2,flow:-.3})});
// v1.44 · Bushido and Guardián have a combo written for them, always in the same order: seven cuts that lead into each
// other and a finisher of each fighter's own. No kicks. `out` is where the cut ends, and `arc` how round its streak is.
const act=(wind,hit,out={},sm='tip')=>({wind:{bob:.2,...wind},hit:{fx:1,arc:8,...hit,sm},out:{...hit,fx:0,...out},raw:1});
// Hand on the hilt and katana in its scabbard.
const SHEATH={sh:1,sR:.55,eR:1.25,aR:-.25,bR:-.75,sL:.1,eL:1.05,aL:.1,bL:-.1,wd:1.6,tw:-.35,lean:.42,bob:.5,tL:1.1,kL:1.35,tR:-.65,kR:.6,hd:-.3};
const TWO=(s,e,wd)=>({sR:s,eR:e,aR:.08,bR:-.3,sL:s+.08,eL:e,aL:.04,bL:-.28,wd});
const KATANA={
 k0:act({...SHEATH,x:-.2},{x:.9,sR:1.55,eR:.05,aR:.35,wd:1.7,wz:.35,tw:.8,lean:.34,bob:.45,tL:1.15,kL:1.15,tR:-1,kR:.1,sL:-.4,eL:1,flow:.9,arc:12,thick:1.3},{sR:1.9,aR:.6,wd:2.1,wz:.7}),
 k1:act({...TWO(2.7,.7,4),lean:-.12,tw:-.2,tL:.8,kL:1.2,tR:-.4,kR:.4},{x:.8,...TWO(1.0,.1,1.05),lean:.42,bob:.35,tL:1.1,kL:1.1,tR:-.9,kR:.1,flow:.7,thick:1.2},{...TWO(.75,.12,.7),lean:.46}),
 k2:act({...TWO(.15,.35,-.35),lean:.4,tw:-.5,bob:.55,tL:1.1,kL:1.5,tR:-.6,kR:.9},{x:.9,...TWO(1.95,.05,2.2),lean:.05,tw:.35,bob:.15,tL:.8,kL:.5,tR:-.7,kR:.1,flow:-.5,thick:1.2},{...TWO(2.35,.2,2.9),lean:-.08}),
 k3:act({yaw:-.9,sR:1.2,eR:.8,aR:.7,wd:1.57,wz:1.1,tw:-.6,lean:.1,bob:.3,sL:.8,eL:1.2},{x:.7,yaw:TAU-1.15,sR:1.5,eR:.04,aR:.9,wd:1.57,wz:1.0,tw:.2,lean:.12,bob:.35,tL:.7,kL:.9,tR:-.6,kR:.5,sL:-.8,eL:.4,aL:.9,flow:1,arc:30,thick:1.4},{yaw:TAU-.7}),
 hitUp:act({...TWO(.1,.4,-.5),lean:.45,tw:-.5,bob:.7,tL:1.2,kL:1.8,tR:-.5,kR:1.2},{x:.5,air:.5,yaw:TAU-.1,sR:2.9,eR:.05,aR:.15,wd:3.0,sL:2.5,eL:.5,lean:-.12,hd:-.35,bob:0,tL:.35,kL:.7,tR:-.2,kR:.3,flow:-.6,arc:24,thick:1.4},{air:.15,yaw:TAU}),
 k5:act({x:-.3,yaw:-1.5,lean:.5,bob:.6,tL:1.1,kL:1.35,tR:-.65,kR:.6,sR:1.3,eR:.5,aR:-.3,bR:-.6,wd:1.6,wz:-1.1,tw:-.3,flow:.9},{x:.3,yaw:-.5,sR:1.5,eR:.03,aR:.7,wd:1.6,wz:.8,tw:.5,lean:.5,bob:.6,tL:1.25,kL:1.4,tR:-1.05,kR:.1,sL:-.9,eL:.5,aL:.4,flow:1,arc:12,thick:1.4},{sR:1.8,wd:1.95}),
 k6:act({x:-.2,sR:1.4,eR:1.4,aR:-.1,bR:-.4,wd:3.6,tw:.7,lean:.45,bob:.55,tL:1.1,kL:1.4,flow:.9},{x:.6,sR:1.15,eR:.05,aR:.15,wd:1.25,wz:.1,tw:.4,lean:.45,bob:.6,tL:1.25,kL:1.45,tR:-1.0,kR:.1,flow:1,arc:14,thick:1.5},{...SHEATH,x:.2}),
 // Finishers. Every one of them ends with the katana back in its scabbard.
 k8:act({...TWO(3.05,.55,4.1),lean:-.24,hd:-.15,bob:0,tL:.7,kL:.9,tR:-.2,kR:.2},{x:1.1,...TWO(.95,.04,.95),lean:.6,bob:.8,tL:1.35,kL:1.6,tR:-1.1,kR:.15,flow:1,arc:16,thick:2},{...SHEATH,x:.4}),
 k9:act({yaw:-.8,sR:1.3,eR:.5,aR:1,wd:1.57,wz:1.2,sL:1.3,eL:.4,aL:.9,air:.4,lean:0,tw:-.6,tL:.7,kL:1.6,tR:.2,kR:1.2},{x:.9,air:.15,yaw:TAU*2-1.15,sR:1.35,eR:.03,aR:.95,wd:1.4,wz:1.0,sL:-.7,eL:.3,aL:1,tw:.3,lean:.25,bob:.5,tL:1.1,kL:1.2,tR:-.8,kR:.3,flow:1,arc:46,thick:1.8},{...SHEATH,yaw:TAU*2,air:0,x:.4}),
 k10:act({...TWO(3.0,.7,4.3),air:1.2,lean:-.3,hd:-.2,tL:1.3,kL:2,tR:.3,kR:1.7},{x:1.1,air:0,...TWO(.8,.04,.7),lean:.85,hd:-.4,bob:.95,tL:1.4,kL:1.85,tR:-1.0,kR:.5,squ:-.1,flow:-.9,arc:16,thick:2.3},{...SHEATH,x:.4,squ:0}),
 k11:act({yaw:-2.2,sR:1.2,eR:.5,aR:.6,wd:1.5,wz:.8,sL:1.2,eL:.5,tw:.2,lean:.25,bob:.5,tL:.9,kL:1.3,tR:-.7,kR:.7},{x:1.1,yaw:-.7,sR:1.5,eR:.03,aR:.8,wd:1.6,wz:.8,sL:-1.1,eL:.4,aL:.7,tw:.5,lean:.42,bob:.55,tL:1.25,kL:1.3,tR:-1.1,kR:.1,flow:1,arc:20,thick:2.5},{...SHEATH,x:.4})};
const SH_REST={sL:.72,eL:.5,aL:.1};
// v1.73 · The shield aims before a cut, swings back as a counterweight and is the first thing to return to the front.
const SH_AIM={sL:1.35,eL:.25,aL:.05},SH_OPEN={sL:-.95,eL:-.35,aL:.6};
const SHIELD={
 k0:act({sR:2.6,eR:1.0,aR:.5,wd:3.9,wz:.3,tw:-.6,lean:-.1,...SH_AIM},{x:.8,sR:1.0,eR:.05,aR:.1,wd:1.0,tw:.7,lean:.4,bob:.35,tL:1.05,kL:1.05,tR:-.9,kR:.1,...SH_OPEN,flow:.7,thick:1.2},{sR:.7,wd:.6,...SH_REST}),
 k1:act({sL:.2,eL:2.1,aL:.2,tw:.8,lean:.1,bob:.4,sR:-.4,eR:.6,aR:.5,wd:-.9,tL:.7,kL:1.1},{x:1.1,sL:1.6,eL:.12,aL:0,tw:-.75,lean:.46,bob:.4,tL:1.2,kL:1.15,tR:-1,kR:.1,sR:-.9,eR:.5,aR:.6,wd:-1.4,flow:.6,thick:2.2},{},'handB'),
 k2:act({yaw:-.6,sR:.9,eR:.7,aR:.8,wd:1.57,wz:1,tw:-.5,bob:.35,lean:.12,...SH_REST},{x:.8,yaw:TAU-1.2,sR:1.45,eR:.04,aR:1,wd:1.57,wz:1.05,tw:.3,lean:.14,bob:.4,tL:.85,kL:1,tR:-.7,kR:.4,...SH_OPEN,flow:1,arc:30,thick:1.4},{yaw:TAU,...SH_REST}),
 k3:act({sL:.1,eL:1.2,aL:.1,tw:.5,lean:.42,bob:.75,tL:1.1,kL:1.7,tR:-.5,kR:1.1,sR:-.5,eR:.7,wd:-1},{x:.9,sL:2.35,eL:.35,aL:0,tw:-.5,lean:.02,hd:-.2,bob:.1,tL:.8,kL:.5,tR:-.6,kR:.1,sR:-.8,eR:.5,aR:.5,wd:-1.3,flow:-.6,thick:2.2},{},'handB'),
 hitUp:act({sR:-.3,eR:.3,aR:.2,wd:-.6,tw:-.5,lean:.42,bob:.75,tL:1.15,kL:1.8,tR:-.5,kR:1.2,...SH_AIM},{x:.6,air:.8,sR:3,eR:.04,aR:.12,wd:3.1,tw:.5,lean:-.15,hd:-.35,bob:0,tL:1.1,kL:1.8,tR:-.1,kR:.3,...SH_OPEN,flow:-.8,arc:14,thick:1.6},{air:.2,sR:2.6,...SH_REST}),
 // The shield flies, hits, bounces up, and comes back to the arm two blows later.
 k5:act({sL:-.7,eL:1.4,aL:.5,tw:.9,lean:.05,bob:.4,tL:.7,kL:1,sR:.2,eR:.8,wd:-.7},{x:.6,sL:1.6,eL:.03,aL:.1,shd:4.5,shh:3.3,tw:-.8,lean:.4,bob:.4,tL:1.15,kL:1.1,tR:-1,kR:.1,sR:-.9,eR:.4,aR:.6,wd:-1.5,flow:.8,thick:1.4},{shd:3.2,shh:5.2},'shield'),
 k6:act({air:1.5,hip:0,lean:3.6,shd:2.6,shh:5,tL:1.9,kL:2.3,tR:1.6,kR:2.3,sR:1.4,eR:1.3,wd:2.6,sL:1.2,eL:1.6},{air:.9,lean:TAU+.35,shd:2.3,shh:4.3,sR:.5,eR:.05,aR:.05,sL:.6,eL:.3,aL:.1,wd:.35,tL:1.1,kL:2.1,tR:.2,kR:1.9,hd:.2,flow:-1,thick:1.6},{air:0,lean:TAU+.5,bob:.8,shd:1.8,shh:2.9,tL:1.2,kL:1.8,tR:-.6,kR:1.1}),
 k8:act({sL:1.5,eL:.5,aL:0,tw:-.7,yaw:-.3,sR:1,eR:.6,aR:1,wd:1.5,wz:1.1,lean:.35,bob:.6,x:.5,tL:1.2,kL:1.3,tR:-.8,kR:.4,flow:.8},{x:1.1,yaw:TAU-.1,sR:1.6,eR:.03,aR:.7,wd:1.7,wz:.6,tw:1,lean:.4,bob:.5,tL:1.25,kL:1.25,tR:-1.1,kR:.1,...SH_OPEN,flow:1,arc:32,thick:2.1},{yaw:TAU,sR:2,wd:2.3,...SH_REST}),
 k9:act({sL:1.4,eL:.6,aL:0,air:1.6,lean:-.1,sR:2.9,eR:.6,aR:.2,wd:3.9,tL:1.3,kL:2,tR:.4,kR:1.8,flow:-.6},{x:1.1,air:.1,sR:1.15,eR:.03,aR:.05,wd:1.2,...SH_OPEN,lean:.62,bob:.8,tw:.6,tL:1.35,kL:1.6,tR:-1.1,kR:.2,flow:-1,arc:16,thick:2},{air:0,wd:1.05,...SH_REST}),
 k10:act({...TWO(2.95,.6,4.2),sL:1.5,eL:.6,bL:0,lean:-.3,x:.3,hd:-.2,bob:0,tL:.8,kL:1.1},{x:.9,sR:1.15,eR:.04,aR:.05,bR:-.15,wd:1.25,sL:.75,eL:.6,lean:.82,hd:-.4,bob:.9,tL:1.4,kL:1.8,tR:-1,kR:.5,squ:-.1,arc:16,thick:2.5},{squ:0}),
 k11:act({sL:1.4,eL:.7,tw:-.9,sR:-.4,eR:.3,aR:.5,wd:-1,lean:.5,bob:.85,tL:1.3,kL:1.9,tR:-.6,kR:1.2},{x:1.1,air:.7,yaw:TAU,sR:2.6,eR:.03,aR:.3,wd:2.8,wz:.2,sL:-.7,eL:.6,aL:.7,tw:.8,lean:-.15,hd:-.3,bob:0,tL:1.3,kL:1.7,tR:-.5,kR:.2,flow:-1,arc:30,thick:2.2},{air:.1,yaw:TAU,...SH_REST})};
// v1.44 · The súper of both. The katana is drawn in silence and is back in its scabbard when the cut leaves (drawing 11);
// the shield bearer plants a foot, turns twice and brings the sword down.
const HOLD={sR:1.5,eR:.04,aR:.9,wd:1.57,wz:1.05,sL:-.6,eL:.5,aL:.9,lean:.12,bob:.4,tL:.8,kL:1,tR:-.65,kR:.6};
KEY.power.bushido=[[0,{}],[.13,{...SHEATH,hd:-.2}],[.29,{...SHEATH,lean:.6,bob:.66,tL:1.2,kL:1.6,hd:-.45}],[.345,{x:.8,sR:1.6,eR:.02,aR:.7,wd:1.7,wz:.6,tw:.9,lean:.3,bob:.42,tL:1.15,kL:1.15,tR:-1,kR:.1,sL:-.6,eL:.7,aL:.5,flow:1,fx:1}],[.41,{x:.8,sR:2.1,eR:.1,aR:.9,wd:2.5,wz:.7,tw:.7,lean:.2,bob:.36,tL:1.05,kL:1.0,tR:-.9,kR:.1,sL:-.3,eL:1,flow:.6}],[.475,{...SHEATH,x:.5,lean:.3,bob:.36,flow:.5}],[.72,{...SHEATH,x:.5,lean:.16,bob:.24,flow:.35,hd:.2}],[.9,{...SHEATH,x:.3,lean:.08,bob:.18,hd:.12}],[1,{}]];
KEY.power.guardian=[[0,{}],[.09,{tR:.9,kR:1.5,tL:-.1,kL:.4,lean:-.05,...SH_REST,yaw:-.3,sR:.6,eR:.8,aR:.8,wd:1.57,wz:.8}],[.17,{yaw:-.7,tw:-.6,sR:.9,eR:.4,aR:1,wd:1.57,wz:1,sL:.9,eL:1.4,bob:.55,lean:.16,tL:.85,kL:1.35,tR:-.65,kR:1.15}],[.25,{yaw:-.72,tw:-.65,sR:.9,eR:.3,aR:1.05,wd:1.57,wz:1,sL:.9,eL:1.4,bob:.6,lean:.18,tL:.9,kL:1.4,tR:-.65,kR:1.2}],[.68,{...HOLD,yaw:TAU*2-1.1,fx:1,flow:1}],[.77,{yaw:TAU*2,sR:2.95,eR:.1,aR:.15,wd:3.1,sL:2.2,eL:1.2,lean:-.16,hd:-.3,bob:0,flow:-.4}],[.84,{yaw:TAU*2,x:.5,sR:1.0,eR:.1,aR:.05,wd:1.02,sL:.7,eL:1,lean:.55,bob:.85,tL:1.3,kL:1.75,tR:-.8,kR:1.1,hd:-.2,flow:-.8,fx:1}],[.94,{yaw:TAU*2,x:.5,sR:1.0,eR:.1,aR:.05,wd:1.02,sL:.7,eL:1,lean:.5,bob:.8,tL:1.3,kL:1.7,tR:-.8,kR:1.05,hd:-.1}],[1,{yaw:TAU*2}]];
// v1.44 · The ultra of both, in two acts of 36 drawings: `act` is played in the scene that stops the fight, `blow` on the stage.
// Guardián, as PolKent wrote it: guard, shield aside and to the back, sword up; the blade goes out and is lit again as a
// column of light in both hands; he lowers it, holds it at his side, opens his legs and turns twice.
const FRONT=.95,LOW={bob:.62,lean:.2,tL:1.0,kL:1.5,oL:.3,tR:-.75,kR:1.25,oR:.3},UP2={sR:3.0,eR:.25,aR:.05,bR:-.12,sL:2.95,eL:.3,aL:.05,bL:-.12,wd:3.14},SIDE={sR:-.35,eR:.55,aR:.35,bR:-.1,sL:.1,eL:.75,aL:-.25,bL:-.5,wd:-1.4,wz:.3,tw:-.7};
const SEAL=(e,o={})=>({bare:1,sR:.75,eR:1.5+e,aR:.05,bR:-.3,sL:.95,eL:1.35-e,aL:.05,bL:-.3,wd:-2,wd2:-2,lean:.12,hd:-.05,bob:.35,tL:.75,kL:1,tR:-.6,kR:.7,...o});
const SPHERE={bare:1,sR:.1,eR:.5,aR:.5,sL:.9,eL:1.2,open:1,wd:-2};
const READ={sL:.85,eL:1.1,aL:.2,sR:.5,eR:1.5,aR:.15,open:1},WIDE={sR:.75,eR:.2,aR:1.15,sL:.8,eL:.3,aL:1.1,open:1};
const TSTAND={lean:.32,bob:.3,tL:.75,kL:1.15,tR:-.6,kR:.75,sL:.5,eL:.9,aL:.6,sR:.35,eR:.9,aR:.7,hd:.1},TUP={lean:-.22,bob:.12,tL:.75,kL:.9,tR:-.65,kR:.5,sR:2.9,eR:.25,aR:.4,sL:2.85,eL:.25,aL:.4,hd:-.4};
const VSTAND={sR:.2,eR:.35,aR:.25,sL:.25,eL:.4,aL:.25,tL:.35,kL:.3,tR:-.35,kR:.25,open:1},SKYARM={sR:2.95,eR:.05,aR:.35,sL:-.35,eL:.6,aL:.35,open:1};
const ULTRA_KEYS={
 // Rayo: he walks in the dark, calls the storm with one hand and it falls on him. On the stage he becomes the last bolt.
// Titán: he pushes the ground, and lifts the colossus with his own arms. On the stage they hold their fists up together,
 // and bring them down together.
 titan:{act:[[0,{...TSTAND,hd:.35}],[.12,{...TSTAND,hd:.35}],[.17,{...TSTAND,hd:-.1,lean:.2}],[.24,{lean:.7,bob:.7,tL:1.1,kL:1.7,tR:-.8,kR:1.2,sR:.5,eR:.4,aR:.5,sL:.5,eL:.4,aL:.5,hd:-.1}],[.36,{lean:.5,bob:.6,tL:1.05,kL:1.6,tR:-.8,kR:1.1,sR:1,eR:1.1,aR:.6,sL:1,eL:1.1,aL:.6,hd:-.1}],[.5,{lean:.15,bob:.4,tL:.9,kL:1.3,tR:-.75,kR:.8,sR:1.9,eR:1.3,aR:.6,sL:1.9,eL:1.3,aL:.6,hd:-.25}],[.64,{...TUP,eR:.7,eL:.7}],[.8,TUP],[.92,{...TUP,lean:-.3,hd:-.5}],[1,{...TUP,lean:-.35,hd:-.5}]],
  blow:[[0,TUP],[.3,{...TUP,lean:-.28}],[.6,{...TUP,lean:-.36,hd:-.5}],[.655,{x:.4,sR:.75,eR:.05,aR:.12,sL:.75,eL:.05,aL:.12,lean:1,bob:.85,tL:1.35,kL:1.75,tR:-.6,kR:1.1,squ:-.14,hd:-.6,fx:1}],[.9,{x:.4,sR:.75,eR:.05,aR:.12,sL:.75,eL:.05,aL:.12,lean:.96,bob:.85,tL:1.35,kL:1.75,tR:-.6,kR:1.1,squ:-.04,hd:-.6}],[1,{}]]},
 // Espíritu: he reads, everything stops, the pages build the seal and the ground wakes up. On the stage his hand leads: it
 // lifts the tree, shuts the flower and brings the seal down.
 esmeralda:{act:[[0,{...READ,hd:.35,lean:.1,air:.3}],[.1,{...READ,hd:.35,lean:.1,air:.35}],[.15,{...READ,sL:1.2,eL:.7,hd:-.05,lean:-.05,air:.5,flow:.3}],[.24,{...READ,sL:1.3,eL:.6,sR:1.5,eR:.5,aR:.1,hd:-.1,lean:-.08,air:.6,flow:.5}],[.32,{sL:1.3,eL:.6,aL:.3,sR:2.7,eR:.2,aR:.3,open:1,hd:-.35,lean:-.12,air:.7,flow:.6}],[.4,{sL:1.3,eL:.6,aL:.3,sR:1.7,eR:.15,aR:1,open:1,hd:-.2,lean:-.05,air:.75,flow:-.4}],[.48,{sL:1.4,eL:.5,aL:.4,sR:2.9,eR:.1,aR:.2,open:1,hd:-.4,lean:-.15,air:.8,flow:.6}],[.54,{...WIDE,hd:.2,lean:.12,air:.5,flow:-.6}],[.66,{...WIDE,hd:.1,lean:.08,air:.6,flow:-.5}],[.76,{...WIDE,sR:2,sL:2,aR:.9,aL:.9,hd:-.35,lean:-.15,air:1.1,flow:.7}],[.92,{...WIDE,sR:2.2,sL:2.2,aR:.8,aL:.8,hd:-.4,lean:-.18,air:1.2,flow:.8}],[1,{sL:1.4,eL:.4,aL:.4,sR:1.6,eR:.02,aR:.05,tw:.6,open:1,lean:.25,hd:-.1,air:.9,flow:1}]],
  blow:[[0,{sL:1.4,eL:.4,aL:.4,sR:1.6,eR:.05,aR:.05,tw:.5,open:1,lean:.2,air:.8,flow:.6}],[.15,{sL:1.2,eL:.7,aL:.3,sR:.6,eR:.3,aR:.3,open:1,lean:.18,hd:.2,air:.5}],[.42,{sL:1.2,eL:.7,aL:.3,sR:.4,eR:.4,aR:.3,open:1,lean:.22,hd:.25,air:.4,flow:-.3}],[.56,{sL:1.3,eL:.6,aL:.3,sR:2.7,eR:.1,aR:.15,open:1,lean:-.15,hd:-.35,air:1,flow:.8}],[.64,{sL:1.3,eL:.6,aL:.3,sR:1.9,eR:.05,aR:.1,open:1,lean:.05,hd:-.15,air:1,flow:.3}],[.67,{sL:1.3,eL:.6,aL:.3,sR:1.6,eR:.5,aR:.1,lean:.1,hd:0,air:.9}],[.755,{sL:1.3,eL:.6,aL:.3,sR:1.6,eR:.55,aR:.1,lean:.1,hd:.1,air:.9}],[.775,{sL:2.6,eL:.3,aL:.3,sR:3,eR:.15,aR:.2,open:1,lean:-.25,hd:-.45,air:1.2,flow:.8}],[.8,{sL:.6,eL:.7,aL:.3,sR:.7,eR:.02,aR:.05,open:1,lean:.55,hd:0,air:.25,tL:.8,kL:1.5,tR:-.4,kR:1.1,flow:-1}],[.92,{sL:.7,eL:.8,aL:.3,sR:.8,eR:.05,aR:.05,open:1,lean:.45,hd:.05,air:.3,tL:.7,kL:1.4,tR:-.3,kR:1,flow:-.4}],[1,{}]]},
 // Rayo: he walks in the dark, calls the storm with one hand and it falls on him. On the stage he becomes the last bolt.
 trueno:{act:[[0,{...VSTAND,hd:.3,bob:.05}],[.3,{...VSTAND,hd:.25,lean:.12,bob:.1}],[.36,{...VSTAND,sR:1.2,eR:.9,hd:-.1}],[.42,{...SKYARM,lean:-.12,hd:-.35}],[.455,{...SKYARM,lean:-.16,hd:-.45}],[.47,{sR:2.3,eR:.5,aR:.9,sL:2.1,eL:.5,aL:.9,open:1,yell:1,lean:-.3,hd:-.6,bob:.3,tL:.7,kL:.8,tR:-.55,kR:.6,flow:-1}],[.58,{sR:1.9,eR:.7,aR:1,sL:1.8,eL:.7,aL:1,open:1,yell:1,lean:-.2,hd:-.45,bob:.35,tL:.75,kL:.9,tR:-.6,kR:.7,flow:-1}],[.68,{sR:.35,eR:.5,aR:.7,sL:.45,eL:.5,aL:.7,open:1,lean:.08,bob:.4,tL:.85,kL:1.05,tR:-.65,kR:.75,flow:-.8}],[.86,{sR:.25,eR:.6,aR:.8,sL:.35,eL:.6,aL:.8,open:1,lean:.12,bob:.45,tL:.9,kL:1.1,tR:-.7,kR:.8,flow:-.9}],[.92,{...SKYARM,lean:-.15,hd:-.35,bob:.15,flow:-1}],[1,{...SKYARM,lean:-.2,hd:-.45,bob:.1,flow:-1}]],
  blow:[[0,{...SKYARM,lean:-.12,hd:-.35,bob:.15}],[.14,{...SKYARM,lean:-.12,hd:-.35,bob:.15,flow:-.4}],[.2,{sR:1.5,eR:.05,aR:.05,sL:-.8,eL:.4,aL:.4,open:1,lean:.25,bob:.35,tL:.95,kL:.9,tR:-.8,kR:.2,flow:.8}],[.34,{sR:1.5,eR:.05,aR:.05,sL:-.8,eL:.4,aL:.4,open:1,lean:.25,bob:.35,tL:.95,kL:.9,tR:-.8,kR:.2,flow:.4}],[.39,{bob:.95,lean:.5,sR:-.7,eR:.4,sL:-.6,eL:.4,tL:1.2,kL:1.9,tR:-.4,kR:1.3}],[.43,{air:1,...SKYARM,sL:2.9,eL:.1,lean:0,hd:-.4,tL:.1,kL:.1,tR:-.15,kR:.2,flow:-1}],[.7,{air:1,...SKYARM,sL:2.9,eL:.1,lean:0,hd:-.4,tL:.1,kL:.1,tR:-.15,kR:.2,flow:1}],[.72,{lean:.85,bob:1,hd:-.3,sR:.75,eR:.05,aR:.1,sL:-1.1,eL:.3,aL:.6,tL:1.4,kL:1.95,tR:-.6,kR:1.5,flow:1,squ:-.12}],[.88,{lean:.75,bob:.95,hd:-.2,sR:.75,eR:.05,aR:.1,sL:-1,eL:.3,aL:.6,tL:1.4,kL:1.9,tR:-.6,kR:1.45,flow:.3}],[.95,{...VSTAND,lean:.05}],[1,{}]]},
 // Guerrero: the light of the whole picture goes into his hands, he closes them on it and shouts. On the stage only a thread
 // comes out first; then the ray, a pause, and the ball itself with the whole body behind it.
 kame:{act:[[0,{sR:-.3,eR:.5,aR:1.1,sL:1.3,eL:.35,aL:1,open:1,lean:-.05,hd:-.1,bob:.2,...HORSE}],[.14,{...HIPCUP,...HORSE,lean:.1}],[.34,{...HIPCUP,...HORSE,...HSINK,lean:.2,hd:.05,flow:.4}],[.46,{...HIPCUP,...HORSE,...HSINK,lean:.26,hd:.1,flow:.6}],[.475,{...HIPCUP,...HORSE,yell:1,lean:.02,hd:-.35,flow:-1}],[.6,{...HIPCUP,...HORSE,yell:1,lean:.04,hd:-.3,flow:-1}],[.9,{...HIPCUP,...HORSE,...HSINK,lean:.12,hd:-.12,flow:-1}],[1,{...HIPCUP,...HORSE,...HSINK,x:-.3,lean:.28,flow:-.5}]],
  blow:[[0,{...HIPCUP,...HORSE,...HSINK,x:-.3,lean:.28}],[.1,{x:.2,...THRUST,...FIRM,lean:.2}],[.4,{x:.2,...THRUST,...FIRM,lean:.24}],[.47,{x:-.1,...HIPCUP,...HORSE,...HSINK,lean:.2,flow:.5}],[.51,{x:.4,...THRUST,...FIRM,lean:.42,hd:-.2,flow:1}],[.7,{x:-1.1,...THRUST,...FIRM,lean:.34,hd:-.15,flow:1}],[.735,{x:-1.2,...HIPCUP,...HORSE,...HSINK,lean:.2,flow:.4}],[.76,{x:.2,...THRUST,...FIRM,lean:.5,hd:-.25,flow:1}],[.93,{x:-1.8,...THRUST,...FIRM,lean:.4,hd:-.2,flow:1}],[1,{x:-1,lean:.1}]]},
 // Shinobi: four seals, one shadow for each, a jump in front of the moon. On the stage the shadows go first and he closes.
 ninja:{act:[[0,{bare:1,sR:.3,eR:.6,sL:.3,eL:.6,wd:-2,lean:.1,hd:.1,bob:.15,tL:.5,kL:.6,tR:-.45,kR:.5}],[.27,{bare:1,sR:.3,eR:.6,sL:.3,eL:.6,wd:-2,lean:.14,hd:.05,bob:.2,tL:.5,kL:.6,tR:-.45,kR:.5}],[.3,SEAL(0)],[.335,SEAL(.35,{lean:.05})],[.36,SEAL(-.25,{aR:.25,aL:.25})],[.4,SEAL(-.25,{aR:.25,aL:.25,hd:.1})],[.43,SEAL(.5,{sR:.95,sL:1.15})],[.47,SEAL(.5,{sR:.95,sL:1.15,hd:-.1})],[.5,SEAL(.1,{sR:1.2,sL:1.35,eR:1.4,eL:1.2})],[.555,SEAL(.1,{sR:1.2,sL:1.35,eR:1.4,eL:1.2,bob:.4})],[.575,{bare:1,bob:.9,lean:.5,sR:-.9,eR:.3,sL:-.7,eL:.3,wd:-2,tL:1.2,kL:1.9,tR:-.4,kR:1.3}],[.62,{bare:1,air:1,lean:-.1,sR:2.2,eR:.4,aR:.7,sL:-1.1,eL:.4,aL:.8,wd:-2,tL:1.3,kL:2.2,tR:-.5,kR:1,flow:-1}],[.76,{bare:1,air:1,lean:.15,sR:2.4,eR:.2,aR:.7,sL:-1.2,eL:.3,aL:.8,wd:-2,tL:1.4,kL:2.3,tR:-.6,kR:1.1,flow:-.8}],[.82,{...SPHERE,lean:.75,hd:-.5,bob:.9,tL:1.35,kL:1.9,tR:-.9,kR:1,flow:-.6}],[1,{...SPHERE,sR:-.2,lean:.85,hd:-.6,bob:.95,tL:1.4,kL:1.95,tR:-1,kR:.9,flow:.8}]],
  blow:[[0,{...SEAL(.2)}],[.32,{...SEAL(.2,{bob:.42})}],[.4,{...SPHERE,sR:-.3,lean:.85,hd:-.6,bob:.9,tL:1.4,kL:1.9,tR:-1,kR:.9,flow:.6}],[.5,{...SPHERE,sR:-.55,eR:.15,lean:1.05,hd:-.8,bob:.8,tL:1.5,kL:1.7,tR:-1.1,kR:.3,flow:1}],[.53,{bare:1,x:1.6,sR:1.5,eR:.02,aR:0,sL:-1.2,eL:.2,lean:.85,hd:-.6,bob:.5,tL:1.35,kL:1.25,tR:-1.15,kR:.08,open:1,flow:1,wd:-2}],[.64,{bare:1,x:1.6,sR:1.5,eR:.02,aR:0,sL:-1.2,eL:.2,lean:.8,hd:-.55,bob:.52,tL:1.35,kL:1.25,tR:-1.15,kR:.08,open:1,flow:.8,wd:-2}],[.72,{bare:1,x:.6,sR:2.9,eR:.1,aR:.2,sL:.4,eL:1.2,lean:-.1,hd:-.4,bob:.3,tL:.9,kL:1,tR:-.7,kR:.5,open:1,flow:-1,wd:-2}],[.87,{bare:1,x:.6,sR:2.95,eR:.1,aR:.2,sL:.4,eL:1.2,lean:-.12,hd:-.42,bob:.32,tL:.9,kL:1,tR:-.7,kR:.5,open:1,flow:-1,wd:-2}],[.91,{x:.4,...SEAL(.1)}],[1,{}]]},
 guardian:{act:[[0,{yaw:FRONT,sL:1.4,eL:.9,aL:-.15,sR:-.4,eR:1.3,wd:-2.2,bob:.3}],[.08,{yaw:FRONT,sL:1.4,eL:.9,aL:-.15,sR:-.4,eR:1.3,wd:-2.2,bob:.34}],[.16,{yaw:FRONT,sL:.9,eL:.5,aL:1.25,sR:.2,eR:1.2,wd:2.4,bob:.2}],[.21,{yaw:FRONT,sL:-.8,eL:1.2,aL:.7,sR:1.2,eR:1,wd:2.9,bob:.15}],[.215,{yaw:FRONT,shb:1,sL:-.8,eL:1.2,aL:.7,sR:1.2,eR:1,wd:2.9,bob:.15}],[.28,{yaw:FRONT,shb:1,sL:.2,eL:.4,aL:.3,sR:2.95,eR:.12,aR:.2,wd:3.14,bob:.05,hd:-.1}],
   [.285,{yaw:FRONT,shb:1,hilt:1,sL:.2,eL:.4,aL:.3,sR:2.95,eR:.12,aR:.2,wd:3.14,bob:.05,hd:-.1}],[.37,{yaw:FRONT,shb:1,hilt:1,sL:.4,eL:.6,aL:.3,sR:2.95,eR:.12,aR:.2,wd:3.14,bob:.05,hd:-.2}],[.42,{yaw:.1,shb:1,hilt:1,...UP2,bob:.05,hd:-.25,lean:-.08}],[.43,{yaw:.1,noSh:1,hilt:1,...UP2,bob:.05,hd:-.25,lean:-.08}],[.52,{yaw:.1,noSh:1,hilt:1,...UP2,bob:.08,hd:-.3,lean:-.12,flow:.5}],
   [.72,{noSh:1,hilt:1,...SIDE,lean:.1,bob:.2,flow:.35}],[.88,{noSh:1,hilt:1,...SIDE,lean:.14,bob:.24,flow:.4}],[.95,{noSh:1,hilt:1,...SIDE,...LOW,flow:.7}],[1,{noSh:1,hilt:1,...SIDE,...LOW,yaw:-.5,flow:.9}]],
  blow:[[0,{noSh:1,hilt:1,...SIDE,...LOW}],[.02,{noSh:1,hilt:1,...HOLD,...LOW,bob:.5,yaw:-.7,flow:1}],[.54,{noSh:1,hilt:1,...HOLD,...LOW,bob:.5,yaw:-.7+TAU*2,flow:1}],[.63,{noSh:1,hilt:1,...SIDE,...LOW,bob:.95,lean:.55,hd:-.2,yaw:TAU*2,flow:-.4}],[.76,{noSh:1,hilt:1,...SIDE,...LOW,bob:.92,lean:.5,hd:-.2,yaw:TAU*2}],[.86,{noSh:1,hilt:1,yaw:TAU*2,sR:.3,eR:.7,aR:.4,wd:2,lean:.02,bob:.08,sL:.7,eL:.9,aL:.4}],[.87,{yaw:TAU*2,sR:.3,eR:.7,aR:.4,wd:2,lean:.02,bob:.08,sL:.7,eL:.9,aL:.4}],[1,{yaw:TAU*2}]]},
 // Bushido: everything waits for the thumb on the scabbard. On the stage he is gone, cuts eight times from the other side of
 // the rival, comes back, and the damage lands with the click.
 bushido:{act:[[0,{...SHEATH,lean:.12,bob:.15,tL:.6,kL:.6,tR:-.45,kR:.4,hd:.1}],[.45,{...SHEATH,lean:.16,bob:.2,tL:.65,kL:.7,tR:-.45,kR:.45,hd:.05,flow:.5}],[.8,{...SHEATH,bob:.6,flow:.8}],[.88,{...SHEATH,lean:.6,bob:.7,tL:1.25,kL:1.65,flow:1}],[.92,{x:.9,sR:1.6,eR:.02,aR:.7,wd:1.7,wz:.6,tw:.9,lean:.34,bob:.5,tL:1.2,kL:1.25,tR:-1.05,kR:.1,sL:-.6,eL:.7,aL:.5,flow:1,fx:1}],[1,{x:.9,sR:1.8,eR:.02,aR:.9,wd:2,wz:.7,tw:.9,lean:.3,bob:.48,tL:1.2,kL:1.25,tR:-1.05,kR:.1,sL:-.6,eL:.7,aL:.5,flow:.8}]],
  blow:[[0,{...SHEATH}],[.1,{...SHEATH,lean:.65,bob:.72,tL:1.25,kL:1.7}],[.14,{sR:2.9,eR:.5,aR:.3,wd:3.9,lean:-.1,flow:.8}],[.18,{x:.7,sR:1,eR:.05,aR:.2,wd:1,lean:.45,bob:.5,tL:1.15,kL:1.3,tR:-.9,kR:.2,flow:1,fx:1}],[.22,{x:.5,sR:2.5,eR:.05,aR:.3,wd:2.7,lean:-.05,bob:.2,flow:-.6,fx:1}],[.26,{x:.6,yaw:-1,sR:1.5,eR:.05,aR:.9,wd:1.57,wz:1,lean:.2,bob:.45,flow:1,fx:1}],[.31,{x:.7,sR:1.1,eR:.05,aR:.2,wd:1.1,lean:.5,bob:.6,tL:1.2,kL:1.4,tR:-.95,kR:.2,flow:1,fx:1}],[.36,{sR:1.5,eR:1.3,aR:.2,bR:-.5,wd:3.3,wz:-.5,sL:.3,eL:1.2,lean:.15,bob:.35,tL:.9,kL:1.1}],[.46,{...SHEATH,sh:.4,sR:.9,eR:1.4,wd:2.4,wz:-.6,lean:.2,bob:.35}],[.5,{...SHEATH,lean:.25,bob:.4}],[.8,{...SHEATH,lean:.1,bob:.2,hd:.15,flow:.3}],[.93,{...SHEATH,lean:.06,bob:.15,hd:.1}],[1,{}]]}};
function ultraPose(cls,st,p){const K=ULTRA_KEYS[cls]?.[st];if(!K)return powerPose(cls,st==='act'?p*.45:.5+p*.5);const base=REST_OF[cls];let i=0;while(i<K.length-2&&p>=K[i+1][0])i++;const[a,A]=K[i],[b,B]=K[i+1],t=clamp1((p-a)/(b-a)),turn=B.yaw>6&&A.yaw<0,q=mixPose({...base,...A},{...base,...B},turn?t*(1.35-.35*t):ease(t));
 for(const k of['hilt','noSh','shb','sh','fx','bare','yell'])q[k]=t<1?A[k]||0:B[k]||0;q.plant=1;return q;}
const clamp1=x=>Math.max(0,Math.min(1,x));
// Which drawing goes with each moment of the ultra. Bushido leaves its place while it gathers (0-1), see comboStep.
const ultraFrame=(cls,phase,k)=>!ULTRA_KEYS[cls]?null:phase==='gather'?cls==='guardian'?{state:'act',frame:31+Math.min(3.9,k*4)}:{state:'blow',frame:Math.min(17.9,k*18)}:{state:'blow',frame:cls==='guardian'?Math.min(35,k*36):Math.min(35,18+k*18)};
// v1.49 · The Rayo leaves upwards at the end of his gather, is not on the stage while the storm falls, and lands on the rival.
const ultraStep=(cls,k,q=null)=>q!=null?cls==='trueno'?q<.5?{to:0,up:460*(1-clamp1((q-.46)/.04)),on:q>.4,flip:false}:q<.84?{to:0,up:0,on:1,flip:false}:q<.9?{to:0,up:26*Math.sin((q-.84)/.06*PI),on:1-(q-.84)/.06,flip:false}:null:null:cls==='trueno'?k<.82?null:{to:0,up:460*((k-.82)/.18)**2,flip:false}:cls==='bushido'&&k>=.24&&k<.66?{to:1,up:0,flip:true,ghost:k<.31,from:0}:cls==='bushido'&&k>=.66&&k<.74?{to:0,up:0,flip:false,ghost:true,from:1}:null;
// v1.47 · Whoever an ultra reaches stays inside it until it breaks: `k` is how much of the drawing is held at the place of
// the blow, moved by dx and dy (units of the world), and what remains goes back to where the simulation has the body.
const HOLDS={kame:1,ninja:1,trueno:1,esmeralda:1,titan:1};
function ultraHold(cls,q){if(!(q>=0&&q<1)||!HOLDS[cls])return null;const out=clamp1((q-.8)/.17),k=1-out*out*(3-2*out),beat=Math.floor(q*66);
 if(cls==='titan')return q<.27?{k,over:true,dx:beat%2*2.4-1.2,dy:0,state:'hurt',frame:beat%4<2?0:1}:{k,dx:q<.46?beat%2*2-1:0,dy:0,state:'down',frame:2};
 if(cls==='esmeralda')return{k,dx:q<.2?beat%2*2-1:0,dy:q<.58?-76*ease(clamp1(q/.22)):-76*(1-clamp1((q-.58)/.04)),state:q<.58?'launched':'down',frame:q<.58?3:2};
 if(cls==='trueno')return q<.5?{k,dx:beat%2*2.4-1.2,dy:-10*ease(clamp1(q/.2)),state:'hurt',frame:beat%4<2?0:1}:{k,dx:beat%2*3-1.5,dy:-10-46*Math.sin(clamp1((q-.5)/.3)*PI*.5),state:'launched',frame:Math.floor(beat/3)%3};
 if(cls==='kame')return{k,dx:q<.8?(q<.44||q>.72?beat%2*3-1.5:0):0,dy:q>.44&&q<.76?-6*Math.sin((q-.44)/.32*PI):0,state:'hurt',frame:beat%6<3?3:4};
 const up=ease(clamp1((q-.1)/.25));return{k,over:up>.1,dx:Math.sin(q*26)*15*up,dy:-up*62+Math.sin(q*18)*6*up,state:up>.1?'launched':'hurt',frame:up>.1?Math.floor(beat/3)%6:3};}
// v1.47 · Guerrero: kung-fu that lights his hands a little more with every blow, a turning kick, a jump with the rival in
// the air, and a last palm that lets all that light go at close range. Every fighter lets it go in his own way.
const FOOT={tL:1.05,kL:1.05,tR:-.9,kR:.1},HIPS={sR:-.45,eR:1.5,aR:.2,sL:-.35,eL:1.6,aL:.1};
const PALM={
 k0:act({tw:-.6,sR:.2,eR:2.2,sL:1.35,eL:1.1,lean:.02,bob:.3,tL:.7,kL:1,tR:-.5,kR:.6},{x:.7,...FOOT,sR:1.58,eR:.03,aR:.02,tw:.85,lean:.32,bob:.34,sL:.2,eL:2.2,flow:.6},{},'hand'),
 k1:act({x:.4,tw:.6,sL:.2,eL:2.2,sR:1.3,eR:1.2,lean:.1,bob:.34,tL:.8,kL:1.1,tR:-.6,kR:.5},{x:.95,...FOOT,sL:1.56,eL:.03,aL:.02,tw:-.85,lean:.36,bob:.38,sR:.2,eR:2.2,flow:.6},{},'handB'),
 k2:act({x:.4,tw:-.8,sR:-.7,eR:1.7,sL:1.2,eL:1.3,lean:.15,bob:.65,tL:1.05,kL:1.6,tR:-.6,kR:1},{x:1.1,...FOOT,tL:1.25,kL:1.35,sR:1.15,eR:.05,open:1,tw:.9,lean:.5,bob:.65,sL:.1,eL:2.3,flow:.8},{},'hand'),
 k3:act({yaw:-.9,tw:-.5,bob:.35,lean:.05,sR:.9,eR:1.6,sL:.9,eL:1.6,up:1,tL:1.6,kL:2.2,tR:-.12,kR:.3},{x:.6,yaw:TAU-.25,tL:1.72,kL:.03,tR:-.2,kR:.12,oR:.05,lean:-.5,bob:0,sR:.2,eR:1.3,aR:.5,sL:-.8,eL:.5,aL:.6,hd:.2,flow:1,arc:26},{yaw:TAU,tL:1.5,kL:.9},'foot'),
 hitUp:act({bob:.8,lean:.48,tw:-.6,sR:-.35,eR:1.4,sL:1,eL:1.6,tL:1.15,kL:1.85,tR:-.5,kR:1.2},{x:.6,air:.8,sR:3.02,eR:.06,aR:.08,tw:.7,lean:-.16,hd:-.4,bob:0,tL:1.55,kL:2.3,tR:-.15,kR:.25,sL:.1,eL:2,flow:-.8,arc:12},{air:.2,sR:2.7},'hand'),
 k5:act({air:1,hip:0,lean:.1,tL:1.5,kL:2.4,tR:.6,kR:2.1,sR:1,eR:1.6,sL:.8,eL:1.7},{air:1,x:.7,tL:1.66,kL:.02,tR:.7,kR:2.3,lean:-.5,sR:.3,eR:1.2,aR:.5,sL:-.8,eL:.5,aL:.5,hd:.25,flow:.9,arc:10},{air:.6,tL:1.4,kL:1},'foot'),
 k6:act({air:1.3,lean:-.35,hd:-.1,sR:3,eR:.5,aR:.1,bR:-.25,sL:2.95,eL:.5,aL:.1,bL:-.25,tL:1.3,kL:2.1,tR:.4,kR:1.9},{x:.6,air:.8,lean:.85,hd:-.3,sR:.85,eR:.04,aR:.03,bR:-.1,sL:.85,eL:.04,aL:.03,bL:-.1,tL:.7,kL:1.7,tR:-.5,kR:.9,flow:-1,arc:14},{air:0,bob:.8,lean:.6,tL:1.2,kL:1.75,tR:-.6,kR:1.1},'hand'),
 k8:act({...HIPS,tw:-.85,lean:.2,bob:.6,tL:1.05,kL:1.5,tR:-.6,kR:.9},{x:1,sR:1.56,eR:.03,aR:.03,sL:1.56,eL:.03,aL:.03,open:1,tw:.05,lean:.45,bob:.55,tL:1.3,kL:1.3,tR:-1.05,kR:.08,flow:1},{sR:1.5,sL:1.5,lean:.38},'hand'),
 k9:act({yaw:-1,tw:-.6,bob:.45,lean:.1,sR:.6,eR:2,sL:1.2,eL:1.3,tL:.9,kL:1.4,tR:-.5,kR:.8},{x:1,yaw:TAU-.05,sR:1.6,eR:.02,aR:.05,open:1,tw:.95,lean:.22,bob:.5,sL:-1.25,eL:.1,aL:.4,tL:1.25,kL:1.2,tR:-1.05,kR:.05,flow:1,arc:24},{yaw:TAU},'hand'),
 k10:act({tw:-.9,lean:-.1,bob:.5,sR:-1,eR:.9,aR:.3,sL:1.5,eL:.5,open:1,tL:1.5,kL:2,tR:-.2,kR:.8},{x:1.15,sR:1.35,eR:.04,open:1,tw:1,lean:.62,bob:.98,sL:-.9,eL:.6,aL:.4,tL:1.45,kL:1.75,tR:-1.1,kR:.35,squ:-.1,flow:.8,arc:12},{squ:0,lean:.5},'hand'),
 k11:act({air:1.1,lean:-.3,hd:-.3,sR:2.9,eR:.7,aR:.5,sL:2.7,eL:.7,aL:.5,open:1,tL:1.3,kL:2,tR:.2,kR:1.7},{x:1.1,air:0,lean:.75,hd:-.5,sR:1.3,eR:.05,aR:.1,sL:.95,eL:.1,aL:.1,open:1,bob:.75,tL:1.35,kL:1.65,tR:-1.05,kR:.3,flow:-1,arc:14},{lean:.6},'hand')};
// v1.47 · Shinobi: two blades, always from another side. He goes in smoke, comes out behind the rival, turns, sweeps, climbs
// with a somersault and cuts on the way down.
const TW2={two:1,sR:.6,eR:1.2,aR:.4,wd:2.4,sL:.5,eL:1.4,aL:.4,wd2:2.2},RUNLOW={tL:1.3,kL:1.3,tR:-1.05,kR:.1};
// v1.61 · Hit five, the somersault kick: he crouches, the lead leg goes up in front of the rival, the whole body goes round
// backwards after it, and he lands on both feet. `r` is how far round he is; legs, arms, blades and head turn with him.
const flip=(r,o)=>({two:1,...o,lean:(o.lean||0)-r,hd:(o.hd||0)-r*.45,tL:o.tL+r,tR:o.tR+r,sL:o.sL+r,sR:o.sR+r,wd:o.wd+r,wd2:o.wd2+r});
const FLIPKICK={raw:1,hit:{sm:'foot',arc:10},keys:[[0,{}],
 [.166,flip(0,{bob:.95,lean:.55,hd:-.3,tL:1.15,kL:2,tR:-.35,kR:1.5,sR:-.7,eR:.4,aR:.4,wd:-.5,sL:-.6,eL:.4,aL:.4,wd2:-.4})],
 [.25,flip(.35,{hip:.95,air:.1,lean:.1,tL:.9,kL:1.3,tR:-.45,kR:.35,sR:.9,eR:.5,aR:.5,wd:1.4,sL:.8,eL:.5,aL:.5,wd2:1.3})],
 [.333,flip(.95,{hip:1,air:.5,x:.35,tL:1.3,kL:.04,tR:-.45,kR:.5,sR:-.5,eR:.3,aR:.8,wd:-.2,sL:-.4,eL:.3,aL:.8,wd2:-.1,flow:1})],
 [.417,flip(1.75,{hip:1.05,air:.85,x:.3,tL:1.1,kL:.05,tR:-.25,kR:.7,sR:-.7,eR:.3,aR:.8,wd:-.4,sL:-.6,eL:.3,aL:.8,wd2:-.3,flow:.8})],
 [.5,flip(2.75,{hip:1.15,air:1.1,x:.15,tL:.75,kL:.15,tR:.1,kR:.8,sR:-.5,eR:.5,aR:.7,wd:0,sL:-.4,eL:.5,aL:.7,wd2:.1,flow:.6})],
 [.583,flip(3.7,{hip:1.15,air:1.05,x:-.05,tL:1,kL:1.5,tR:.7,kR:1.6,sR:.3,eR:.8,aR:.5,wd:1.1,sL:.4,eL:.8,aL:.5,wd2:1.2,flow:.4})],
 [.667,flip(4.65,{hip:1.05,air:.8,x:-.15,lean:.2,tL:1.35,kL:2.1,tR:1,kR:2.1,sR:.5,eR:.9,aR:.45,wd:1.3,sL:.6,eL:.9,aL:.45,wd2:1.4})],
 [.75,flip(5.5,{hip:1,air:.45,x:-.2,lean:.3,tL:.9,kL:1.3,tR:.2,kR:1.1,sR:.2,eR:.7,aR:.6,wd:.9,sL:.1,eL:.7,aL:.6,wd2:.8,flow:-.5})],
 [.833,flip(TAU,{air:0,x:-.2,bob:.4,lean:.45,tL:.75,kL:1,tR:-.45,kR:.7,sR:-.5,eR:.4,aR:.6,wd:-.2,sL:.6,eL:.6,aL:.4,wd2:1.1,flow:-.7})],
 [.917,flip(TAU,{air:0,x:-.1,bob:.85,lean:.75,hd:-.35,tL:1.2,kL:1.8,tR:-.6,kR:1.2,sR:-.8,eR:.35,aR:.5,wd:-1,sL:.7,eL:.5,aL:.2,wd2:1.2})],
 [1,flip(TAU,{air:0,bob:.5,lean:.72,tL:1.35,kL:1.75,tR:-.62,kR:1.15,sR:-.9,eR:.35,aR:.45,wd:-1.2,sL:.75,eL:.5,aL:.15,wd2:1.2})]]};
// v1.61 · Shinobi in the air: a push off one leg, a tucked somersault forwards that turns legs and all around the middle of the
// body, and he opens in time to come down with one knee up and the other leg looking for the floor. The long fall starts from
// that same drawing, and he lands low with one hand on the ground.
const TUCK={hip:.85,lean:.95,hd:.25,tL:1.95,kL:2.45,tR:1.75,kR:2.4,sL:.75,eL:1.15,aL:.25,sR:.6,eR:1.2,aR:.25,wd:-1.2,wd2:-1.1,flow:.5};
const DROP={hip:.96,lean:.3,hd:-.3,tL:1.3,kL:1.75,oL:.12,tR:-.1,kR:.5,oR:.12,sL:1.15,eL:.75,aL:.45,wd2:2.2,sR:-1.25,eR:.45,aR:.5,wd:-1.7,flow:-.6};
const tumble=(r,o)=>{const x=.5,y=.22,c=C(r),s=S(r);return{...flip(-r,o),x:x-(x*c+y*s),hip:(o.hip||0)+(y-(y*c-x*s))*.8};};
const LEAP=[[0,{hip:.98,lean:.3,hd:-.25,tL:1.25,kL:1.6,tR:-.4,kR:.12,sL:1.7,eL:.6,aL:.3,wd2:2,sR:-1.1,eR:.4,aR:.4,wd:-1.4,flow:.4}],[.9,tumble(.7,TUCK)],[4,tumble(5.3,TUCK)],[4.6,tumble(TAU-.2,{...mixPose(TUCK,DROP,.65),hip:.99})],[5.2,tumble(TAU,DROP)],[6,tumble(TAU,DROP)]];
const TOUCH={bob:1.02,lean:.95,hd:-.6,tL:1.45,kL:2.1,tR:-.5,kR:1.7,sL:.55,eL:.1,aL:.2,wd2:1.4,sR:-1.35,eR:.2,aR:.45,wd:-1.7,flow:-.5};
function ninjaAir(rest,st,p,fr){
 if(st==='land')return{...mixPose(rest,TOUCH,at([1,.72,.3,0],fr)),plant:1,squ:at([-.1,-.03,.02,0],fr)};
 if(st==='fall'){const s=S(p*TAU),c=1-C(p*TAU);return{...rest,...DROP,two:1,tL:DROP.tL-c*.07,kL:DROP.kL-c*.08,tR:DROP.tR-s*.07,kR:DROP.kR+c*.1,sL:DROP.sL+s*.12,sR:DROP.sR-s*.12,lean:DROP.lean+s*.03,flow:DROP.flow+s*.12};}
 let i=0;while(i<LEAP.length-2&&fr>=LEAP[i+1][0])i++;const[a,A]=LEAP[i],[z,Z]=LEAP[i+1],q=mixPose({...rest,...A},{...rest,...Z},clamp1((fr-a)/(z-a)));q.two=1;
 // Between two keys of the turn the middle of the body stays in its place, not on the straight line between both.
 if(i===1){const o=tumble(.7+(fr-a)/(z-a)*4.6,TUCK);q.x=o.x;q.hip=o.hip;}return q;}
const TWIN={
 k0:act({...TW2,x:-.2,tw:-.7,sR:1.3,eR:1,aR:1,wd:1.7,wz:1.3,lean:.5,bob:.5,tL:1,kL:1.4,tR:-.6,kR:.7},{two:1,x:1.1,...RUNLOW,sR:1.45,eR:.05,aR:-.05,wd:1.55,wz:-.6,tw:.85,lean:.62,hd:-.35,bob:.5,sL:-1,eL:.3,aL:.4,wd2:-1.2,flow:1,arc:12,thick:1.2}),
 k1:act({...TW2,x:.2,tw:.7,sL:.1,eL:.4,aL:.1,wd2:.1,lean:.5,bob:.65,flow:1},{two:1,x:.9,...RUNLOW,sL:2.2,eL:.05,aL:.05,wd2:2.3,tw:-.85,lean:.55,hd:-.3,bob:.5,sR:-1,eR:.3,aR:.4,wd:-1.2,flow:1,arc:12,thick:1.3},{},'tipB'),
 k2:act({...TW2,yaw:-1,tw:-.4,sR:1.4,sL:1.4,eR:.6,eL:.6,aR:.9,aL:.9,wd:1.57,wd2:1.57,wz:1,bob:.4,lean:.2},{two:1,x:.8,air:.25,yaw:TAU-.3,sR:1.5,eR:.04,aR:1,wd:1.57,wz:1.05,sL:-1.45,eL:.04,aL:.5,wd2:-1.57,lean:.12,bob:.2,tL:.7,kL:1.2,tR:-.3,kR:.8,flow:1,arc:28,thick:1.2},{yaw:TAU,air:0}),
 k3:act({...TW2,yaw:-1.1,bob:.95,lean:.55,tL:1.1,kL:2.1,tR:.4,kR:2.1},{two:1,x:.5,yaw:TAU-.2,bob:1.05,lean:.35,tL:1.42,kL:.03,tR:.45,kR:2.25,sR:-.6,eR:.3,aR:.7,wd:-.8,sL:-.4,eL:.3,aL:.8,wd2:-.6,flow:1,arc:28},{yaw:TAU},'foot'),
 hitUp:FLIPKICK,
 k5:act({...TW2,air:1,lean:-.2,sR:2.9,eR:.5,wd:3.8,sL:.2,wd2:-.5,tL:1.3,kL:2.1,tR:.4,kR:1.9},{two:1,x:.8,air:.9,sR:1.1,eR:.04,aR:.05,wd:1.0,tw:.8,lean:.6,sL:-1.1,eL:.2,aL:.5,wd2:-1.3,tL:1,kL:1.9,tR:-.5,kR:.8,flow:1,arc:14,thick:1.5},{air:.5}),
 k6:act({...TW2,air:1.5,lean:-.4,hd:-.2,tL:1.6,kL:2.4,tR:1.0,kR:2.3,sR:3,eR:.3,wd:3.3,sL:2.8,eL:.3,wd2:3.1},{two:1,x:.6,air:.7,lean:.7,hd:-.3,sR:.95,eR:.04,aR:.2,wd:.9,sL:.75,eL:.04,aL:.3,wd2:.7,tL:.9,kL:2,tR:.1,kR:1.9,flow:-1,arc:16,thick:1.4},{air:0,bob:.8,tL:1.2,kL:1.8,tR:-.6,kR:1.1},'both'),
 // Finishers: a cross with both blades, a corkscrew, one long pass and the dive of the crow.
 k8:act({...TW2,x:-.2,sR:1.6,eR:1.2,aR:-.5,bR:-.5,wd:3.4,sL:1.6,eL:1.2,aL:-.5,bL:-.5,wd2:3.4,lean:.35,bob:.65,tL:1.05,kL:1.5,tR:-.7,kR:.8,flow:.8},{two:1,x:1.3,...RUNLOW,sR:1.1,eR:.03,aR:.35,wd:.9,wz:.4,sL:2.1,eL:.03,aL:.35,wd2:2.3,lean:.5,hd:-.3,bob:.6,flow:1,arc:14,thick:1.9},{},'both'),
 k9:act({...TW2,yaw:-.9,air:.6,sR:1.4,sL:1.4,eR:.4,eL:.4,aR:.9,aL:.9,wd:1.57,wd2:1.57,wz:1,tL:1,kL:2,tR:.4,kR:1.8},{two:1,x:1.1,air:.5,yaw:TAU*2-.3,sR:1.35,eR:.03,aR:1,wd:1.35,wz:1.05,sL:-1.7,eL:.03,aL:.5,wd2:-1.8,lean:.25,tL:.9,kL:1.7,tR:-.4,kR:1.1,flow:1,arc:44,thick:1.6},{yaw:TAU*2,air:0}),
 k10:act({...TW2,x:-.4,yaw:-1.2,lean:.75,hd:-.4,bob:.8,sR:1.2,eR:1,aR:.9,wd:1.6,wz:1.4,tL:1.2,kL:1.8,tR:-.8,kR:.6,flow:1},{two:1,x:1.5,yaw:-.3,sR:1.55,eR:.02,aR:.5,wd:1.6,wz:.4,tw:.9,lean:.7,hd:-.45,bob:.75,tL:1.45,kL:1.5,tR:-1.2,kR:.06,sL:-1.2,eL:.2,aL:.5,wd2:-1.5,flow:1,arc:18,thick:2.2},{}),
 k11:act({...TW2,air:1.5,lean:-.35,hd:-.2,sR:2.6,eR:.2,aR:1,wd:2.8,sL:2.6,eL:.2,aL:1,wd2:2.8,tL:1.2,kL:2.1,tR:.4,kR:1.9,flow:-1},{two:1,x:1.1,air:.05,sR:.95,eR:.03,aR:.15,wd:.85,sL:.8,eL:.03,aL:.2,wd2:.7,lean:.85,hd:-.4,bob:.8,tL:1.35,kL:1.75,tR:-1,kR:.5,flow:-1,arc:16,thick:2.1},{air:0},'both')};
// v1.49 · Rayo: he goes from side to side like a spark, more kicks than fists, two slow blows that let a discharge go, and a
// last one that sets off all the electricity the rival has been keeping.
const LUNGE={tL:1.62,kL:.03,tR:-.4,kR:.12};
const VOLT={
 k0:act({x:-.3,lean:.12,bob:.45,up:1,tL:1.65,kL:2.3,tR:-.12,kR:.3,sR:.6,eR:1.8,sL:.9,eL:1.5,flow:.5},{x:1.2,...LUNGE,lean:-.42,bob:0,sR:-.6,eR:.5,aR:.5,sL:.5,eL:1.6,hd:.2,flow:1,arc:12},{},'foot'),
 k1:act({x:.2,yaw:-1,tw:-.4,bob:.4,lean:.15,sR:.8,eR:1.5,sL:.9,eL:1.4,up:1,tL:1.6,kL:2.3,tR:-.12,kR:.3,flow:1},{x:.7,yaw:TAU-.3,tL:1.95,kL:.05,tR:-.12,kR:.12,oR:.05,lean:-.62,bob:0,sR:.1,eR:1.2,aR:.7,sL:-.9,eL:.4,aL:.7,hd:.3,flow:1,arc:24},{yaw:TAU,tL:1.5,kL:1.2},'foot'),
 k2:act({x:-.2,lean:.4,bob:.6,tL:1.4,kL:2.3,tR:-.3,kR:1,sR:.8,eR:1.8,sL:1,eL:1.6,flow:1},{x:1.1,air:.35,tL:1.35,kL:2.35,tR:-.75,kR:.35,lean:-.12,hd:-.1,sR:2.3,eR:1.5,aR:.2,sL:2.2,eL:1.6,aL:.2,flow:.8,arc:10},{air:0,tL:.9,kL:1.3},'foot'),
 k3:act({x:-.2,tw:-1,lean:-.12,bob:.5,sR:-1.3,eR:.7,aR:.4,sL:1.4,eL:.3,open:0,tL:1.1,kL:1.5,tR:-.45,kR:.8,flow:-.4},{x:1.1,...FOOT,tL:1.3,kL:1.35,sR:1.5,eR:.02,aR:0,tw:1.05,lean:.5,bob:.6,sL:-.9,eL:.9,aL:.3,flow:1,arc:14},{},'hand'),
 hitUp:act({bob:.95,lean:.55,tw:.5,tL:1.2,kL:2,tR:-.4,kR:1.5,sR:-.5,eR:.8,sL:-.3,eL:1},{x:.5,air:1,tL:2.85,kL:.05,tR:-.05,kR:.25,lean:-.7,hd:.15,bob:0,sR:-.6,eR:.3,aR:.7,sL:-.4,eL:.3,aL:.7,flow:-1,arc:16},{air:.25,tL:1.6,kL:1.4},'foot'),
 k5:act({air:1,hip:0,yaw:-.8,lean:.1,tL:1.5,kL:2.4,tR:.8,kR:2.2,sR:1,eR:1.6,sL:.9,eL:1.6},{air:1,x:.7,yaw:TAU-.2,tL:1.72,kL:.02,tR:-.7,kR:.15,lean:-.3,sR:.2,eR:.3,aR:1,sL:-.6,eL:.3,aL:1,flow:1,arc:22},{air:.6,yaw:TAU,tL:1.3,kL:1.4},'foot'),
 k6:act({air:1.6,lean:-.2,hd:.1,tL:2.7,kL:.1,tR:-.2,kR:.8,sR:1.5,eR:.7,aR:.6,sL:1.4,eL:.7,aL:.6,flow:-1},{x:.8,air:.55,tL:.85,kL:.02,tR:-.6,kR:1.5,lean:.25,hd:-.1,sR:-.8,eR:.4,aR:.6,sL:-.6,eL:.4,aL:.6,flow:-1,arc:18},{air:0,bob:.85,lean:.5,tL:1.2,kL:1.85,tR:-.6,kR:1.2},'foot'),
 // Finishers: Volta claps, Brasa turns twice, Escarcha only points. Zumbo has his own (PUP_HIT.storm).
 k8:act({x:-.1,sR:1.4,eR:.3,aR:1.35,sL:1.4,eL:.3,aL:1.35,open:1,lean:-.2,hd:-.2,bob:.5,tL:1,kL:1.35,tR:-.65,kR:.8,flow:-.8},{x:1.1,sR:1.5,eR:.12,aR:-.08,sL:1.5,eL:.12,aL:-.08,open:1,lean:.5,bob:.62,tL:1.3,kL:1.35,tR:-1.05,kR:.08,flow:1,arc:14},{},'hand'),
 k9:act({yaw:-1.2,tw:-.5,bob:.75,lean:.3,sR:.8,eR:1.6,sL:.9,eL:1.6,tL:1.1,kL:2,tR:-.1,kR:1.4},{x:1.1,yaw:TAU*2-.25,air:.5,tL:1.7,kL:.02,tR:-.35,kR:1.1,lean:-.5,sR:-.3,eR:.4,aR:.9,sL:-.8,eL:.3,aL:.9,hd:.2,flow:1,arc:44,thick:1.4},{yaw:TAU*2,air:0,tL:1.3,kL:1.2},'foot'),
 k10:act({tw:-.6,lean:-.15,bob:.2,sR:2.9,eR:.3,aR:.2,sL:.3,eL:1.2,open:1,tL:.5,kL:.5,tR:-.4,kR:.4,flow:-.5},{x:.7,sR:1.56,eR:.02,aR:0,sL:-1.5,eL:.05,aL:.5,open:1,tw:.6,lean:.5,hd:-.35,bob:0,tL:.12,kL:.12,tR:-1.35,kR:.25,flow:1,arc:12},{tR:-1.2},'hand')};
VOLT.k11=VOLT.k8;
// v1.49 · Titán: few blows and all of them heavy. He slaps, butts, stamps, grabs the rival, throws him up, meets him in the
// air with a shoulder and brings him down; the last one breaks the ground.
const PLANT={tL:.95,kL:1.2,tR:-.85,kR:.35};
const MOLE={
 k0:act({tw:-1,lean:-.1,sR:-1,eR:.5,aR:1.1,sL:.9,eL:.9,aL:.4,bob:.3,...PLANT},{x:.7,tw:1,lean:.4,sR:1.75,eR:.12,aR:-.15,open:1,sL:-.7,eL:.8,aL:.6,bob:.4,...PLANT,flow:.6,arc:18,thick:1.5},{},'hand'),
 k1:act({x:.4,tw:1,lean:.25,sL:.4,eL:1.8,aL:-.3,sR:-.5,eR:.9,aR:.6,bob:.4,...PLANT},{x:.9,tw:-1,lean:.2,sL:1.75,eL:.1,aL:1,sR:.6,eR:1.3,aR:.7,bob:.35,...PLANT,flow:-.6,arc:18,thick:1.5},{},'handB'),
 k2:act({x:.4,lean:-.55,hd:-.55,sR:1.3,eR:.5,aR:.5,sL:1.3,eL:.5,aL:.5,bob:.2,...PLANT},{x:1.2,lean:.85,hd:.5,sR:.6,eR:1.2,aR:.7,sL:.6,eL:1.2,aL:.7,bob:.45,tL:1.15,kL:1.2,tR:-1,kR:.2,flow:1,squ:-.06},{lean:.6}),
 k3:act({lean:-.3,bob:0,sR:.9,eR:1.1,aR:1,sL:.9,eL:1.1,aL:1,tL:1.9,kL:1.6,tR:-.15,kR:.1,hd:.1},{x:.5,lean:.45,bob:.6,sR:.3,eR:.5,aR:1,sL:.3,eL:.5,aL:1,tL:1.05,kL:1.35,tR:-.7,kR:.9,squ:-.12,hd:.2,flow:-.6},{}),
 hitUp:act({x:.5,lean:.75,bob:.75,sR:1.1,eR:.35,aR:.05,sL:1.1,eL:.35,aL:.05,open:1,tL:1.2,kL:1.8,tR:-.6,kR:1.2,hd:-.2},{x:.4,lean:-.35,bob:0,sR:2.95,eR:.05,aR:.12,sL:2.95,eL:.05,aL:.12,open:1,tL:.6,kL:.4,tR:-.5,kR:.2,hd:-.5,flow:-1,squ:.08,arc:14,thick:1.6},{},'both'),
 k5:act({lean:.5,bob:.7,sR:-.4,eR:1.8,aR:.3,sL:.5,eL:1.6,aL:.2,tL:1.3,kL:2,tR:-.5,kR:1.4},{x:.7,air:.4,tw:-.9,lean:.75,hd:-.3,sL:.7,eL:2,aL:.1,sR:-.9,eR:.6,aR:.5,tL:.5,kL:1.1,tR:-1,kR:.5,flow:1,squ:.05},{air:.3}),
 k6:act({air:.6,lean:-.4,hd:-.3,sR:3.05,eR:.35,aR:.1,sL:3,eL:.35,aL:.1,tL:1.1,kL:1.9,tR:.2,kR:1.6},{x:.8,air:0,lean:1,bob:.8,sR:.75,eR:.05,aR:.1,sL:.75,eL:.05,aL:.1,tL:1.3,kL:1.7,tR:-.6,kR:1.1,hd:-.5,squ:-.13,flow:-1,arc:18,thick:1.8},{},'both'),
 // Finishers: Gorr's hammer, Petra's rock, Ulf with his whole body, and the fist of stone of Roca.
 k8:act({lean:-.45,hd:-.4,bob:.1,sR:3.2,eR:.7,aR:.08,bR:-.2,sL:3.15,eL:.7,aL:.08,bL:-.2,tL:.9,kL:1,tR:-.8,kR:.6,squ:.08},{x:1.1,lean:.95,bob:.75,sR:.95,eR:.03,aR:.03,bR:-.15,sL:.95,eL:.03,aL:.03,bL:-.15,tL:1.35,kL:1.6,tR:-.8,kR:.9,hd:-.5,squ:-.15,flow:-1,arc:24,thick:2.2},{},'hand'),
 k9:act({lean:-.3,hd:-.35,bob:.05,sR:2.95,eR:.35,aR:.3,sL:2.95,eL:.35,aL:.3,open:1,tL:.8,kL:.8,tR:-.7,kR:.5},{x:1,lean:.7,bob:.5,sR:1.35,eR:.05,aR:.15,sL:1.35,eL:.05,aL:.15,open:1,tL:1.15,kL:1.25,tR:-1,kR:.3,hd:-.35,squ:-.08,flow:-1,arc:16},{},'hand'),
 k10:act({x:-.4,lean:.75,bob:.8,sR:-.6,eR:.8,aR:.8,sL:-.4,eL:.8,aL:.8,tL:1.4,kL:2.1,tR:-.6,kR:1.5,hd:-.4},{x:1.5,air:.45,lean:1.25,hd:-.7,sR:1.5,eR:.1,aR:.7,sL:1.5,eL:.1,aL:.7,open:1,tL:-.3,kL:.5,tR:-.7,kR:.3,flow:1},{air:0,lean:.8,bob:.6}),
 k11:act({x:-.2,tw:-1.2,lean:-.2,sR:-1.1,eR:1.5,aR:.5,sL:1.2,eL:.4,aL:.2,bob:.55,tL:1,kL:1.5,tR:-.9,kR:.9},{x:1.2,tw:1.1,lean:.6,sR:1.6,eR:.02,aR:.02,sL:-.8,eL:1.2,aL:.5,bob:.5,tL:1.25,kL:1.2,tR:-1.15,kR:.05,hd:-.2,flow:.8,arc:16,thick:2},{},'hand')};
// v1.49 · Espíritu: the book fights. The pages cut, every blow makes something grow, and he dances afloat from side to side
// drawing a seal around the rival; the eighth lights it.
const AFLOAT={tL:.25,kL:.7,tR:-.35,kR:.85};
const BOOK={
 k0:act({air:.5,tw:-.8,sR:-.6,eR:1.2,aR:.8,sL:1.1,eL:1,lean:-.1,...AFLOAT},{x:.6,air:.45,tw:.9,sR:1.6,eR:.03,aR:-.1,open:1,sL:.9,eL:1.1,lean:.28,tL:.6,kL:.9,tR:-.7,kR:.5,flow:.8,arc:14},{},'hand'),
 k1:act({air:.8,lean:-.15,sR:2.6,eR:.6,aR:.4,sL:1.2,eL:1,...AFLOAT},{x:.4,air:.12,lean:.45,hd:.15,sR:.85,eR:.02,aR:.1,open:1,sL:1.2,eL:.8,aL:.6,tL:1.2,kL:1.9,tR:-.4,kR:1.3,flow:-.8,arc:12},{},'hand'),
 k2:act({air:.5,yaw:-1,tw:-.4,sR:.9,eR:.8,aR:.9,sL:.9,eL:.9,aL:.7,...AFLOAT},{x:.6,air:.85,yaw:TAU-.3,sR:1.35,eR:.02,aR:1.15,open:1,sL:1.3,eL:.2,aL:1.1,lean:.05,tL:.15,kL:.25,tR:-.5,kR:1.3,flow:1,arc:26},{yaw:TAU,air:.5},'hand'),
 k3:act({air:.5,tw:.9,sL:2.4,eL:.9,aL:.5,sR:.4,eR:1.2,lean:-.2,...AFLOAT},{x:.9,air:.25,tw:-1,sL:1.35,eL:.03,aL:-.1,sR:-.9,eR:.5,aR:.5,open:1,lean:.5,tL:.95,kL:.9,tR:-.8,kR:.4,flow:1,arc:14},{},'handB'),
 hitUp:act({air:.05,bob:.4,lean:.45,sR:.1,eR:.4,aR:.4,sL:.3,eL:.8,tL:1,kL:1.8,tR:-.3,kR:1.3},{x:.3,air:1.2,lean:-.22,hd:-.45,sR:2.5,eR:.03,aR:.1,open:1,sL:2.1,eL:.3,aL:.5,tL:-.05,kL:.2,tR:-.35,kR:.6,flow:-1,arc:14},{air:.7},'hand'),
 k5:act({air:1,yaw:-.9,lean:.1,sR:.9,eR:1,aR:.6,sL:1.1,eL:.8,aL:.6,...AFLOAT},{air:1.1,x:.4,yaw:TAU-.2,sR:1.55,eR:.02,aR:.05,open:1,sL:-1,eL:.2,aL:.8,lean:.35,tL:.05,kL:.15,tR:-1.2,kR:.25,flow:1,arc:22},{yaw:TAU,air:.9},'hand'),
 k6:act({air:1.6,lean:-.3,hd:-.3,sR:2.9,eR:.2,aR:.7,sL:2.8,eL:.3,aL:.7,open:1,...AFLOAT},{x:.4,air:.75,lean:.6,hd:-.1,sR:.7,eR:.03,aR:.2,open:1,sL:.75,eL:.1,aL:.3,tL:.7,kL:1.6,tR:-.2,kR:1.4,flow:-1,arc:16},{air:.4},'hand'),
 // Finishers: Silva slams the book shut, Selene brings the moon down, Ceniza blows a flower of fire, Raíz shuts his fist.
 k8:act({air:.6,lean:-.25,hd:-.2,sR:1.4,eR:.2,aR:1.3,sL:1.4,eL:.2,aL:1.3,open:1,...AFLOAT},{x:.9,air:.2,sR:1.45,eR:.15,aR:-.1,sL:1.45,eL:.15,aL:-.1,lean:.5,hd:-.1,tL:1,kL:1.1,tR:-.9,kR:.4,flow:1,arc:14},{},'hand'),
 k9:act({air:1.3,lean:-.3,hd:-.5,sR:3.05,eR:.03,aR:.2,sL:.6,eL:.8,aL:.9,open:1,tL:0,kL:.1,tR:-.3,kR:1.2,flow:.5},{x:.6,air:.5,lean:.4,hd:.1,sR:.9,eR:.02,aR:.05,tw:.6,open:1,sL:-.9,eL:.2,aL:.8,tL:.5,kL:1,tR:-.8,kR:.8,flow:-1,arc:18},{},'hand'),
 k10:act({air:.4,yaw:-1.1,tw:-.6,sR:.4,eR:2,aR:.4,sL:1,eL:1.1,lean:.1,...AFLOAT},{x:1,air:.35,yaw:TAU-.05,sR:1.57,eR:.02,aR:.03,open:1,tw:.9,sL:-.7,eL:.5,aL:1,lean:.32,tL:.9,kL:.8,tR:-1.05,kR:.2,flow:1,arc:26},{yaw:TAU},'hand'),
 k11:act({air:.5,lean:-.1,sR:.5,eR:.3,aR:1,sL:.8,eL:.6,aL:.9,open:1,tL:.4,kL:.9,tR:-.3,kR:.8},{x:.5,air:.1,lean:.25,hd:.1,sR:1.9,eR:1.2,aR:.05,sL:1.1,eL:.7,aL:.6,tL:.7,kL:1.1,tR:-.6,kR:.7,flow:-.6,arc:10},{},'hand')};
// Hit 5 is always the launcher, and the short chain of three is made of the same strikes.
for(const lib of[KATANA,SHIELD,PALM,TWIN,VOLT,BOOK,MOLE])Object.assign(lib,{k4:lib.hitUp,attack:lib.k0,hit2:lib.k1,hit3:lib.k8});
const AUTHORED={bushido:1,guardian:1,kame:1,ninja:1,trueno:1,esmeralda:1,titan:1};
// Strikes that leave their place: how much of the way to the other side of the rival (1) and how high, per drawing.
const STEPS={
 titan:{k5:{to:[0,.05,.1,.2,.3,.34,.34,.3,.25,.18,.1,.05],up:[0,4,12,24,34,36,32,26,18,10,4,0]},k6:{to:[.1,.15,.2,.25,.2,.1,.05,0,0,0,0,0],up:[8,24,38,42,18,2,0,0,0,0,0,0]}},
 esmeralda:{k2:{to:[0,.05,.15,.3,.46,.5,.5,.45,.35,.2,.1,0],up:[2,8,18,30,42,46,42,32,20,10,4,0]},k5:{to:[0,.1,.25,.5,.8,1,1,1,1,1,1,1],up:[8,18,30,42,40,34,32,30,26,20,14,8],flip:1},
  k6:{to:[1,.9,.75,.55,.3,.15,.05,0,0,0,0,0],up:[12,26,42,50,38,20,8,2,0,0,0,0]}},
 trueno:{k1:{to:[0,0,0,0,1,1,1,1,1,1,1,1],up:[0,2,8,14,6,0,0,0,0,0,0,0],flip:1,ghost:[4,5]},k2:{to:[1,1,1,1,0,0,0,0,0,0,0,0],flip:1,ghost:[4,5]},
  k5:{to:[0,0,0,0,1,1,1,1,1,1,1,1],up:[0,6,14,24,34,34,32,28,24,20,14,8],flip:1,ghost:[4,5]},k6:{to:[1,1,1,1,.3,.2,.1,0,0,0,0,0],up:[16,34,54,64,38,14,2,0,0,0,0,0],flip:1,ghost:[4,5]}},
 kame:{k5:{to:[0,0,.1,.2,.25,.25,.25,.2,.2,.15,.1,.05],up:[4,14,24,30,32,32,30,26,22,18,14,10]},k6:{to:[.1,.15,.2,.25,.25,.25,.2,.15,.1,0,0,0],up:[14,26,36,40,34,22,10,2,0,0,0,0]}},
 ninja:{k4:{to:[0,0,0,0,0,0,0,0,0,0,0,0],up:[0,0,0,3,9,16,22,24,20,11,2,0]},k1:{to:[0,0,0,0,1,1,1,1,1,1,1,1],flip:1,ghost:[4,5]},k2:{to:[1,1,1,1,0,0,0,0,0,0,0,0],flip:1,ghost:[4,5]},
  k5:{to:[0,0,0,0,1,1,1,1,1,1,1,1],up:[0,0,0,0,30,32,30,26,20,14,8,4],flip:1,ghost:[4,5]},k6:{to:[1,1,1,1,0,0,0,0,0,0,0,0],up:[10,22,34,40,34,22,10,2,0,0,0,0],flip:1,ghost:[4,5]}},
 bushido:{k5:{to:[0,0,0,0,1,1,1,1,1,1,1,1],flip:1,ghost:[4,5]},k6:{to:[1,1,1,1,0,0,0,0,0,0,0,0],flip:1,ghost:[4,5]}},
 guardian:{k6:{to:[0,0,.2,.4,.46,.4,.3,.2,.1,0,0,0],up:[0,0,26,38,22,8,0,0,0,0,0,0]}}};
// v1.64 · Zumbo runs, rolls and jumps from side to side on his own legs: nothing of it is a flash.
STEPS.zumbo={k0:{to:[0,0,0,0,.04,.06,.05,.02,0,0,0,0]},k1:{to:[0,0,0,.06,.4,.75,1,1.08,1.08,1.04,1,1],flip:[8,12],ghost:[4,5,6]},
 k2:{to:[1,1,1,1,1,1,.8,.5,.2,0,0,0],up:[0,0,0,0,2,10,30,40,28,10,0,0],flip:[0,7]},k3:{to:[0,0,.03,.06,.1,.12,.1,.06,.03,0,0,0]},
 k4:{to:[0,0,.05,.12,.2,.24,.22,.16,.08,.02,0,0],up:[0,0,0,2,10,20,26,26,20,10,2,0]},k5:{to:[0,0,.05,.15,.4,.7,.95,1,1,1,1,1],up:[0,0,6,16,28,36,40,38,32,24,16,8],flip:[9,12],ghost:[4,5,6]},
 k6:{to:[1,.95,.85,.75,.6,.5,.4,.25,.1,0,0,0],up:[10,26,46,56,34,12,8,14,8,0,0,0],flip:[0,7]},k11:{to:[0,-.04,-.08,-.1,.18,.24,.24,.18,.1,.04,0,0],up:[0,0,0,0,2,4,8,16,14,4,0,0],ghost:[4,5]}};
const comboStep=(cls,st,frame,skin=0)=>{const fr=Math.floor(frame);const s=STEPS[character(cls,skin).creature?'zumbo':cls]?.[st];const glide=l=>l?Math.abs((l[fr+1]??0)-l[fr])<(l===s.to?.5:99)?at(l,frame):l[fr]:0;return s?{to:glide(s.to),up:glide(s.up),flip:s.flip?.length?frame>=s.flip[0]&&frame<s.flip[1]:!!s.flip&&s.to[fr]>.5,ghost:!!s.ghost?.includes(fr),cross:!!s.ghost&&fr>3&&fr<10,from:s.to[3]}:null;};
const SHEATHES={bushido:1,guardian:1};
const comboTail=(cls,state,st=String(state).split('@')[0])=>AUTHORED[cls]&&SHEATHES[cls]?st==='k6'?150:/^k(8|9|1[01])$/.test(st)?380:0:0;
const FISTS={...BRAWL,...BRAWL_LIB},SWORDS={...FENCE,...FENCE_LIB};
const STYLE={kame:{...FISTS,...PALM},trueno:{...FISTS,...VOLT},titan:{...FISTS,...MOLE,hit3:BRAWL_LIB.k13},ninja:{...SWORDS,...TWIN},esmeralda:{...MAGE,...BOOK},
 bushido:{...SWORDS,hitDownF:FENCE_LIB.k12,...KATANA},guardian:{...SWORDS,hitDownF:FENCE_LIB.k12,...SHIELD}};
// The drawing for hit `step` (1-based) of a combo of `last` hits; `run` counts the fighter's combos.
function comboMove(cls,skin=0,step=1,last=3,run=0){
 return'k'+(step>=last?8+(((Math.floor(Number(skin)||0)%4)+4)%4):Math.max(0,Math.min(6,Math.floor(step)-1)));}
const ease=x=>x*x*(3-2*x);
function mixPose(a,z,t){const o={};for(const k in{...a,...z}){const v=k in a?a[k]:typeof z[k]==='number'?(k in BASE?BASE[k]:0):z[k],w=k in z?z[k]:typeof v==='number'?(k in BASE?BASE[k]:0):v;o[k]=typeof v==='number'&&typeof w==='number'?v+(w-v)*t:t<.5?v:w;}return o;}
function keyPose(K,p,n){const t=Math.min(1,p*n/Math.max(1,n-1))*(K.length-1),i=Math.min(K.length-2,Math.floor(t));return mixPose(K[i],K[i+1],ease(t-i));}
// The lead leg is the far one, so a cross or a cut from the near arm is thrown with the whole body.
function fromKey(cls,o,free){const l=o.lean||0,up=Math.abs(l)>.9,q={...BASE,x:(o.hx||0)*.8,lean:l,hd:up?l*.45:(o.head||0)*.7-l*.3,bob:o.bob||0,tL:o.tF,kL:o.kF,tR:o.tB,kR:o.kB,sR:o.sF+l,eR:o.eF,sL:o.sB+l,eL:o.eB,aR:.12,aL:.16,oR:.1,oL:.1,tw:Math.max(-.6,Math.min(.7,(o.sF-o.sB)*.3)),wd:o.sF+l+o.eF+(o.wpn||0),wz:0,low:up?.1:.3};
 if(o.sm)q.sm=o.sm;if(o.hurt)q.hurt=1;const kick=o.sm==='foot'||o.sm==='footB';
 if(!free){
  if(cls==='bushido'){if(kick)Object.assign(q,{sR:.7,eR:1,sL:.8,eL:1,bL:-.28,bR:-.35,wd:2.5});else Object.assign(q,{sL:q.sR+.08,eL:q.eR,aR:.1,aL:.05,bR:-.3,bL:-.28,tw:q.tw*.5});}
  if(cls==='guardian')Object.assign(q,{sL:.72,eL:.5,aL:.15});
  if(cls==='esmeralda')Object.assign(q,{sL:.75,eL:1,aL:.25});
  if(cls==='ninja')q.wd2=q.sL+q.eL;}
 return q;}
const poseCache=new Map();
function cachedPose(cls,o,free){const id=cls+(free?1:0);let m=poseCache.get(id);if(!m)poseCache.set(id,m=new Map());let q=m.get(o);if(!q)m.set(o,q=fromKey(cls,o,free));return q;}
const CLASSES=Object.keys(CHARS),REST_OF={};for(const k of CLASSES)REST_OF[k]={...BASE,...ST[k]};
const GUARD_OF={guardian:{lean:.22,tw:-.25,tL:.75,kL:1.15,tR:-.5,kR:.9,sL:1.05,eL:1.35,aL:-.22,shf:1,sR:-1.55,eR:-1.2,aR:.35,wd:2.0,wz:.12,hd:-.05},
 bushido:{lean:-.04,tL:.6,kL:.9,tR:-.5,kR:.6,sR:1.7,eR:1.1,aR:.35,bR:-.2,sL:1.65,eL:1.15,aL:.1,bL:-.25,wd:2.2,wz:-.9},
 esmeralda:{lean:-.1,air:.3,sR:1.55,eR:.25,aR:.1,sL:1.15,eL:.9,aL:.15,open:1,fx:1}};
const AIR_HIP=.96;
// v1.61 · A strike written drawing by drawing, [time, pose], for the moves that go all the way round.
function keyedStrike(rest,mv,p){const K=mv.keys;let i=0;while(i<K.length-2&&p>=K[i+1][0])i++;const[a,A]=K[i],[z,Z]=K[i+1],q=mixPose({...rest,...A},{...rest,...Z},clamp1((p-a)/(z-a)));
 q.hip=A.hip&&Z.hip?q.hip:(p-a)/(z-a)<.5?A.hip||0:Z.hip||0;q.fx=p>=.32&&p<.6?1:0;q.sm=mv.hit.sm;q.arc=mv.hit.arc;q.from={...rest,...K[Math.max(0,i-1)][1]};q.two=1;if(!(q.air>0)&&!q.hip)q.plant=1;return q;}
function strikePose(cls,st,p){
 const mv=(STYLE[cls]||FISTS)[st]||FISTS.attack,air=AIR_STATES.includes(st),rest=REST_OF[cls],get=o=>mv.raw?{...rest,...o,sm:o.sm}:cachedPose(cls,o);
 if(mv.keys)return keyedStrike(rest,mv,p);
 // His sword waits above his shoulder: blade and arm go round over the top, never through his face.
 const own=cls==='guardian',over=(o,k)=>own&&o.wd<k?{...o,wd:o.wd+TAU}:o,high=(z,o)=>own&&o.sR>1.9?{...z,sR:z.sR+TAU}:z,start=air?{...rest,...(mv.raw?{}:{tL:1.1,kL:1.9,tR:.4,kR:1.7}),lean:.08,air:0}:rest,wind=get(mv.wind),hit=get(mv.hit);let q;
 if(p<.32){q=mixPose(high(start,wind),over(wind,.5),ease(p/.32));
  // v1.61 · A turning strike shows its back right before it lands: it used to go from the wind-up to the end of the turn.
  if(hit.yaw>3&&wind.yaw<0)q.yaw+=(2.9-q.yaw)*clamp1((p-.17)/.08);}
 else if(p<.62){const h=(p-.32)/.3,a=Math.min(1,.85+h*1.5);q=mixPose(wind,hit,a*(1+.05*Math.sin(h*PI)));q.fx=1;for(const k of['yaw','lean'])if(hit[k]>3)q[k]=Math.min(q[k],hit[k]);else if(hit[k]<-2)q[k]=Math.max(q[k],hit[k]);}
 else if(mv.out){const out={...rest,...mv.out},spin=q=>({...q,yaw:q.yaw-Math.round(q.yaw/TAU)*TAU,lean:q.lean>3?q.lean-TAU:q.lean<-3?q.lean+TAU:q.lean});q=p<.8?mixPose(hit,out,ease((p-.62)/.18)):mixPose(spin(over(out,1.9)),high(start,out),ease((p-.8)/.2));q.fx=0;}
 else{const r=(p-.62)/.38;q=mixPose(over(hit,1.9),high(start,hit),1-Math.pow(1-r,3));q.fx=0;}
 q.sm=hit.sm;q.from=wind;if(cls==='trueno'||cls==='esmeralda')q.open=p>=.32&&p<.7?1:0;
 if(mv.out)for(const k of['sh','arc','thick','two'])q[k]=p<.32?wind[k]:p<.7?hit[k]:mv.out[k];
 if(air)q.hip=AIR_HIP;else if(!mv.raw||mv.out&&!(q.air>.05))q.plant=1;return q;}
function powerPose(cls,p){const K=KEY.power[cls],base=REST_OF[cls];let i=0;while(i<K.length-2&&p>=K[i+1][0])i++;const[a,A]=K[i],[b,B]=K[i+1];let t=Math.max(0,Math.min(1,(p-a)/(b-a)));
 const spin=B.yaw>6&&A.yaw<0;if(spin&&cls==='guardian'){const q=mixPose({...base,...A},{...base,...B},Math.min(1,t*5));q.yaw=A.yaw+(B.yaw-A.yaw)*t;q.fx=1;q.plant=1;return q;}t=spin?t*(1.5-.5*t):B.fx?t*t:ease(t);const q=mixPose({...base,...A},{...base,...B},t);q.fx=(B.fx&&t>.3)||(A.fx&&B.fx)||(A.fx&&t<.2)?1:0;q.plant=1;return q;}
function pose(cls,st,p,fr,n){const rest=REST_OF[cls],free=o=>fromKey(cls,o,1);
 if(st==='idle'||st==='run')return{...rest,...LOOP[st][cls](p),plant:st==='idle'};
 if(STRIKES.has(st))return strikePose(cls,st,p);
 if(st==='power')return powerPose(cls,fr/(n-1));
 if(st==='act'||st==='blow')return ultraPose(cls,st,fr/(n-1));
 // Each hit reaction: the snap (a bit past the pose), the pose, then halfway back to the guard.
 if(st==='hurt'){const R=cachedPose(cls,HURT_PEAK[Math.min(2,Math.floor(fr/3))],cls!=='esmeralda'&&cls!=='guardian'),k=fr%3;return{...mixPose(rest,cls==='guardian'?{...R,sL:1.2,eL:1,shf:.6}:R,at([1.2,1,.55,.1],k)),hurt:1,plant:1,sm:0};}
 if(cls==='ninja'&&(st==='jump'||st==='fall'||st==='land'))return ninjaAir(rest,st,p,fr);
 if(st==='jump'||st==='fall'){let q;if(st==='jump')q=mixPose(rest,keyPose(JUMP_KEYS.map(o=>cachedPose(cls,o)),p,n),1);else{const s=S(p*TAU),c=C(p*TAU);q=fromKey(cls,{bob:0,lean:-.04+s*.03,tF:.42-c*.1,kF:.55+c*.14,tB:-.22+c*.1,kB:.75-c*.14,sF:1.55+s*.2,eF:.6+c*.14,sB:-.95-s*.2,eB:.7-c*.1,head:-.08,wpn:-.3});}
  q.hip=AIR_HIP;q.flow=st==='fall'?-.35:.35-p*.7;return q;}
 if(st==='crouch')return{...mixPose(rest,cachedPose(cls,CROUCH_POSE),at([.55,1,.97],fr)),...(cls==='esmeralda'?{bob:.3}:{}),plant:1,squ:at([-.06,-.12,-.1],fr)};
 if(st==='land')return{...mixPose(rest,cachedPose(cls,LAND_KEYS[0]),at([1,.62,.24,0],fr)),plant:1,squ:at([-.13,-.05,.03,0],fr)};
 if(st==='turn')return{...mixPose(rest,cachedPose(cls,TURN_KEYS[0]),at([.9,.55,.2,0],fr)),yaw:at([2.1,1.2,.45,0],fr),plant:0};
 // Launched: the body tips back, limbs flail; frames 0-2 going up, 3-5 coming down.
 if(st==='launched'){const r=fr<3?-.85:-1.25,w=S((fr%3)/3*TAU);return{...free({bob:0,lean:r+w*.06,tF:(fr<3?.95:1.75)+w*.14,kF:.55-w*.2,tB:(fr<3?.5:1.3)-w*.14,kB:.8+w*.2,sF:2.1+w*.3,eF:.35+w*.15,sB:1.7-w*.3,eB:.6-w*.15,head:0,wpn:-.5}),hip:.8,x:.5,hurt:1,flow:.6};}
 if(st==='down')return{...keyPose(DOWN_KEYS.map(free),p,n),hurt:1,x:.9,low:.06};
 if(st==='getup')return{...keyPose([...GETUP_KEYS.slice(0,4).map(free),rest],p,n),low:.1,x:at([.8,.4,.15,.05,0],fr),plant:fr>2};
 if(st==='hang'){const s=S(p*TAU),c=C(p*TAU);return{...free({bob:0,lean:-.08+s*.04,tF:.36+s*.08,kF:.42+c*.1,tB:-.1-s*.07,kB:.5-c*.08,sF:2.85,eF:.12,sB:2.98,eB:.08,head:-.18,wpn:-2.6}),hip:AIR_HIP};}
 if(st==='climb')return{...keyPose([...CLIMB_KEYS.slice(0,3).map(free),rest],p,n),plant:fr>3};
 // Guard: arms come up over two drawings, hold, and the last one takes the blow.
 if(st==='guard'){const G=GUARD_OF[cls]?{...rest,...GUARD_OF[cls]}:cachedPose(cls,GUARD_POSE,1);const q=fr<2?mixPose(rest,G,(fr+1)/3):fr<3?{...G}:{...G,x:-.25,lean:(G.lean||0)-.14,hd:(G.hd||0)+.1};q.plant=1;return q;}
 if(st==='dash'){if(cls==='esmeralda')return{...rest,...LOOP.run[cls](p),lean:.75,x:at([0,.2,.25,.1],fr)};const d=i=>cachedPose(cls,DASH_KEYS[Math.min(3,i)],cls!=='guardian'),i=Math.floor(fr);return{...mixPose(d(i),d(i+1),fr-i),flow:1,plant:0};}
 if(st==='dizzy'){const s=S(p*TAU),c=C(p*TAU);return{...free({bob:.08,lean:s*.16,tF:.25+c*.04,kF:.3,tB:-.25+c*.04,kB:.3,sF:.25+s*.35,eF:.45,sB:-.2-s*.35,eB:.45,head:S(p*TAU-.6)*.3,wpn:.2}),roll:c*.1,hurt:1,plant:1};}
 return rest;}
// ---- Painter ------------------------------------------------------------
function figure(b,c,cls,q,st,p,streamer){
 const F=FORM,power=st==='power',time=p*TAU;
 const lk=(c.legs||1),HS=F.head,total=F.torso+F.leg*lk+1*HS+.32,u=c.h/total,lim=(c.limb||1)*F.limb*(c.fem?.9:1),sw=c.w*F.sh;
 const leg=F.leg*lk,arm=F.arm*(c.limb>1.3?1.08:1),V=.62;
 const turn=q.turn||0,yaw=V+turn+q.yaw,sqx=1-q.squ*.8,sqy=1+q.squ;
 // Hip and chest frames
 const fw=(a)=>[C(a),0,S(a)],rt=(a)=>[-S(a),0,C(a)];
 const mix3=(f,r,x,y,z)=>[f[0]*x+r[0]*z,y,f[2]*x+r[2]*z];
 const HF=fw(yaw),HR=rt(yaw),CF=fw(yaw+q.tw*-.55),CR=rt(yaw+q.tw*-.55);
 const dir=(f,r,a,ab,side)=>mix3(f,r,S(a)*C(ab),-C(a)*C(ab),side*S(ab));
 const th=leg*.5,shn=leg*.5;
 // Hip height: the lowest foot touches the floor, or a fixed height in the air.
 const reach=(t,k,o)=>(C(t)*th+C(t-k)*shn)*C(o);
 // A back foot that would hang behind the body comes down to the floor: its knee opens until both feet are level. Kicks,
 // jumps and the legs thrown right back stay as they are drawn.
 const lying0=q.low<.2;
 if((q.plant||c.robe&&!q.hip&&!lying0)&&!(q.air>(c.robe?.9:.25)))for(const[s,z]of[['R','L'],['L','R']]){const t=q['t'+s],o=q['o'+s],to=reach(q['t'+z],q['k'+z],q['o'+z]);if(t>.3||t<-1.2||q['t'+z]>1.5||reach(t,q['k'+s],o)>=to-.02)continue;
  let k0=Math.max(0,t+.1),k1=q['k'+s];if(k1<=k0)continue;for(let i=0;i<12;i++){const m=(k0+k1)/2;if(reach(t,m,o)<to)k1=m;else k0=m;}q['k'+s]=k1;}
 if(q.plant&&!c.robe&&!(q.up>.5)){const a=reach(q.tR,q.kR,q.oR),z=reach(q.tL,q.kL,q.oL),lo=Math.min(a,z);if(Math.abs(a-z)<leg*.42){const s=a>z?'R':'L';let u0=0,u1=1.6;for(let i=0;i<12;i++){const m=(u0+u1)/2;if(reach(q['t'+s]+m*.42,q['k'+s]+m,q['o'+s])>lo)u0=m;else u1=m;}q['t'+s]+=u0*.42;q['k'+s]+=u0;}}
 const hipY=q.hip?leg*q.hip+.17*F.foot-q.bob*.4:Math.max(reach(q.tR,q.kR,q.oR),reach(q.tL,q.kL,q.oL),leg*(q.low||.3),q.plant?Math.max(C(q.tR)*C(q.oR),C(q.tL)*C(q.oL))*th+.06:0)+.17*F.foot;
 const pel=[q.x*F.exag*C(turn),hipY+q.air,q.x*F.exag*S(turn)];
 const cl=C(q.lean),sl=S(q.lean),spine=[HF[0]*sl,cl,HF[2]*sl];spine[2]+=q.roll;
 const chest=add(pel,spine,F.torso*.98),mid=add(pel,spine,F.torso*.42);
 // Lying down, cloth and blades rest on the floor instead of hanging through it.
 const lying=q.low<.2&&q.lean<-.9,P=v=>{const h=lying?Math.max(.08,v[1]):v[1];return[CX+v[0]*u*sqx,FEET-(h*CP-v[2]*SP)*u*sqy,(v[2]*CP+h*SP)*u];};
 const cap=(a,z,r1,r2,m)=>b.cap(P(a),P(z),r1*u,r2*u,m),ball=(a,r,m,ry)=>b.ell(P(a),r*u,(ry||r)*u,m),tri=(a,d,e,m,f)=>b.tri(P(a),P(d),P(e),m,f),quad=(a,d,e,f,m,k)=>{tri(a,d,e,m,k);tri(a,e,f,m,k);};
 const G=(k)=>{b.grp=k;};
 // Cloth: a straight-cut tube (hakama, wide sleeves) whose flat panels draw the folds.
 const tube=(a,z,r1,r2,m,m2)=>{const d=norm(sub(z,a)),x=norm(cross(d,Math.abs(d[2])>.9?[1,0,0]:[0,0,1])),y=cross(d,x),N=9,pt=(o,r,i)=>add(add(o,x,C(i/N*TAU)*r),y,S(i/N*TAU)*r);for(let i=0;i<N;i++){const A=pt(a,r1,i),B=pt(a,r1,i+1),D=pt(z,r2,i+1),E=pt(z,r2,i);quad(A,B,D,E,m);if(m2)quad(lerp(A,E,.84),lerp(B,D,.84),D,E,m2);}};
 const TF=[CF[0]*cl,-sl,CF[2]*cl],T=(x,y,z)=>add(add(add(pel,spine,y*F.torso),TF,x),CR,z);
 const back=[-HF[0],0,-HF[2]],wind=(k)=>q.flow*k;
 const shW=.5*sw,hipW=.23*c.w*(c.fem?1.1:1)*Math.min(1.1,F.sh);
 const R={};
 // Legs
 const pants=c.hakama||c.pants||c.robe||c.skin;
 for(const[s,t,k,o,g]of[[1,q.tR,q.kR,q.oR,2],[-1,q.tL,q.kL,q.oL,3]]){
  const h=add(add(pel,HR,s*hipW),[0,-.02,0]),d1=dir(HF,HR,t,o,s),kn=add(h,d1,th),d2=dir(HF,HR,t-k,o,s),an=add(kn,d2,shn);G(g);
  const fl=c.flare||1;
  if(c.hakama){cap(h,kn,.3*lim,.33*lim,pants);ball(kn,.33*lim,pants);tube(kn,add(kn,d2,shn*.8),.33*lim,.47*lim,pants);}
  else{cap(h,kn,.29*lim,.225*lim*fl,pants);cap(kn,add(kn,d2,shn*.62),.22*lim*fl,.2*lim*(fl>1?fl*1.1:1),pants);}
  G(g+10);const bt=c.boot,b0=add(kn,d2,shn*(c.hakama?.82:.5));cap(b0,an,.2*lim,.19*lim,bt);
  const pt=Math.max(-.5,Math.min(1.3,q.air>.25&&!c.robe?.7:c.robe?.9:0)),ff=mix3(HF,HR,C(pt),-S(pt),s*.12);
  cap(add(an,HF,-.06),add(an,ff,.3*F.foot),.17*F.foot*Math.sqrt(lim),.13*F.foot*Math.sqrt(lim),bt);
  if(c.knee){G(g+20);ball(add(kn,HF,.08),.22*lim,c.knee);}
  R[s>0?'kR':'kL']=kn;R[s>0?'fR':'fL']=an;}
 // Torso
 G(1);const top=c.top||c.skin,cm=c.plate||top;
 cap(T(0,.8,-shW*.55),T(0,.8,shW*.55),.34*Math.sqrt(c.w)*(c.fem?.92:1),.34*Math.sqrt(c.w)*(c.fem?.92:1),cm);
 cap(T(.02,.66,0),T(0,.2,0),.4*Math.sqrt(c.w)*c.w**.3,(c.fem?.25:.31)*c.w,cm);
 if(!c.top){cap(T(.17,.74,-.2*c.w),T(.17,.74,.2*c.w),.22*c.w,.22*c.w,c.skin);if(c.belly)cap(T(.2,.7,0),T(.14,.15,0),.2*c.w,.17*c.w,c.belly);}
 else if(c.fem)cap(T(.17,.68,-.14),T(.17,.68,.14),.21,.21,cm);
 G(4);cap(T(0,.04,-hipW*.9),T(0,.04,hipW*.9),.27*c.w**.5,.27*c.w**.5,c.robe||pants);
 // Chest details: they only paint over the torso
 const dec=(a,z,m,w=1,tone=2)=>{const A=P(a),Z=P(z),k=Math.ceil(Math.hypot(Z[0]-A[0],Z[1]-A[1]))+1;for(let i=0;i<=k;i++)for(let j=0;j<w;j++)b.px(A[0]+(Z[0]-A[0])*i/k+j,A[1]+(Z[1]-A[1])*i/k,RAMP[m][tone],1);};
 const front=C(yaw+q.tw*-.55-PI/2)>-.35;
 if(front){
  if(c.under){for(let i=-2;i<=2;i++)dec(T(.4,.98,i*.045),T(.42,.62,0),c.under,1,i<-1?1:2);dec(T(.4,.98,-.14),T(.42,.58,0),top,1,0);dec(T(.4,.98,.14),T(.42,.58,0),top,1,0);}
  if(c.trim&&!c.plate){dec(T(.4,1,-.17),T(.42,.3,.1),c.trim,2);dec(T(.4,1,.17),T(.42,.62,.0),c.trim,2);}
  if(c.jacket){for(const s of[-1,1])for(let i=0;i<5;i++)dec(T(.36,.98,s*(.2+i*.09)*c.w),T(.36,.14,s*(.15+i*.08)*c.w),c.jacket,2,s<0?2:i>3?1:2);}
  if(c.straps){dec(T(.42,.98,-.34),T(.4,.2,.24),c.straps,3);dec(T(.42,.98,.34),T(.4,.2,-.24),c.straps,3);}
  if(c.plate){dec(T(.4,.96,0),T(.42,.22,0),cm,1,3);dec(T(.36,.44,-.36),T(.42,.36,0),cm,1,0);dec(T(.42,.36,0),T(.36,.44,.36),cm,1,0);if(c.trim)dec(T(.38,.93,-.3),T(.38,.93,.3),c.trim,1,3);if(c.sode)for(let i=0;i<4;i++)dec(T(.4,.78-i*.15,-.34),T(.4,.78-i*.15,.34),i%2?'gold':'black',1);}
  if(c.cracks)for(const[x,y,z,w]of[[-.2,.9,-.05,.65],[-.05,.65,-.22,.45],[-.05,.65,.18,.5],[.18,.5,.05,.25]])dec(T(.45,y,x),T(.45,w,z),c.crackMat||'fire',1,3);}
  if(c.vest)for(const s of[-1,1])for(let i=0;i<5;i++)dec(T(.36,.98,s*(.16+i*.1)*c.w),T(.36,.1,s*(.13+i*.09)*c.w),c.vest,2,s<0?2:i>3?1:2);
 if(front&&c.pendant){dec(T(.4,1,-.2),T(.46,.6,0),c.pendant,1,3);dec(T(.4,1,.2),T(.46,.6,0),c.pendant,1,3);const e=P(T(.46,.56,0));for(const[x,y]of[[0,0],[1,0],[0,1],[1,1]])b.px(e[0]+x,e[1]+y,RAMP[c.pendant][3],1);}
 if(c.mossy){G(5);ball(T(.05,1.06,-shW*.8),.2,c.mossy,.13);ball(T(-.05,1.05,shW*.7),.24,c.mossy,.15);}
 if(c.furC){G(6);for(let i=0;i<7;i++){const a=i/6*PI-PI/2;ball(T(.12*C(a)-.02,.95,S(a)*shW*1.02),.21,c.furC);}}
 // Skirts, robes, tabards and capes
 const ring=(y,rx,rz,sh)=>{const o=[];for(let i=0;i<12;i++){const a=i/12*TAU;o.push(add(add(add(pel,[0,y,0]),HF,C(a)*rx+sh),HR,S(a)*rz));}return o;};
 const skirt=(r0,r1,m,tr)=>{for(let i=0;i<12;i++){const j=(i+1)%12;quad(r0[i],r0[j],r1[j],r1[i],m);if(tr){const k=.86;quad(lerp(r0[i],r1[i],k),lerp(r0[j],r1[j],k),r1[j],r1[i],tr);}}};
 const wv=S(time)*.06;
 if(c.kilt){G(7);const L=leg*.42,l=Math.max(0,S(q.tL),S(q.tR))*.25;skirt(ring(.1,.28*c.w,.32*c.w,0),ring(-L,.46*c.w+l,.46*c.w,-wind(.3)+wv),c.kilt);}
 if(c.mantle){G(6);const n=10,rg=(y,a,z)=>Array.from({length:n},(_,i)=>{const t=i/n*TAU;return T(C(t)*a,y,S(t)*z);}),r0=rg(1.04,.24,.26*c.w),r1=rg(.9,.44,shW+.16),r2=rg(.56,.52+wv,shW+.34);for(let i=0;i<n;i++){const j=(i+1)%n;quad(r0[i],r0[j],r1[j],r1[i],c.mantle);quad(r1[i],r1[j],r2[j],r2[i],c.mantle);}}
 if(c.pouch){G(16);const o=add(add(pel,HR,hipW+.16),[0,-.12,0]);ball(o,.19,c.pouch,.17);}
 if(c.robe){G(7);const L=leg*.96,fl=wind(.75);
  // The robe goes where the legs go: its middle hangs from the knees and its hem from the ankles.
  const kL=th*S(q.tL),kR=th*S(q.tR),fL=kL+shn*S(q.tL-q.kL),fR=kR+shn*S(q.tR-q.kR),yk=th*(C(q.tL)+C(q.tR))/2,yf=yk+shn*(C(q.tL-q.kL)+C(q.tR-q.kR))/2,
   r0=ring(.12,.27*c.w,.3*c.w,0),r1=ring(-Math.max(.3,yk),.36+Math.abs(kL-kR)*.42,.42,(kL+kR)/2-fl*.2+wv*.5),r2=ring(-Math.max(.5,yf*.98),.42+Math.min(1,Math.abs(fL-fR)*.4),.5,(fL+fR)/2-fl*.45+wv);skirt(r0,r1,c.robe);skirt(r1,r2,c.robe,c.trim);}
 if(c.coat){G(7);for(const s of[-1,1])quad(add(add(pel,HR,s*.3),back,.05),add(add(pel,HR,s*.05),back,.24),add(add(pel,HR,s*.1),add([0,-leg*.62,0],back,.45+wind(.8)+wv)),add(add(pel,HR,s*.42),add([0,-leg*.6,0],back,.3+wind(.8)+wv)),c.coat);}
 if(c.tabard){G(8);const f0=add(pel,HF,.3),lift=Math.max(S(q.tL),S(q.tR))*th*.5;for(const[sg,m]of[[1,c.tabard]]){quad(add(f0,HR,-.17),add(f0,HR,.17),add(add(f0,HR,.21),add([0,-leg*.42,0],HF,lift*.7-wind(.1))),add(add(f0,HR,-.21),add([0,-leg*.42,0],HF,lift*.7-wind(.1))),m);const b0=add(pel,back,.27);quad(add(b0,HR,-.2),add(b0,HR,.2),add(add(b0,HR,.26),add([0,-leg*.45,0],back,.2+wind(.7)+wv)),add(add(b0,HR,-.26),add([0,-leg*.45,0],back,.2+wind(.7)+wv)),m);}
  if(front){const e=P(T(.42,.62,0));for(const[x,y]of[[0,-2],[0,-1],[0,0],[0,1],[0,2],[-1,-1],[1,-1]])b.px(e[0]+x,e[1]+y,RAMP.gold[3],1);}}
 if(c.tasset){G(9);for(const s of[-1,0,1]){const o=add(add(pel,HF,s?.12:.3),HR,s*.34);const r=s?HF:HR;quad(add(o,r,-.17),add(o,r,.17),add(add(o,r,.21),[HF[0]*.08+HR[0]*s*.12,-.5,HF[2]*.08+HR[2]*s*.12]),add(add(o,r,-.21),[HF[0]*.08+HR[0]*s*.12,-.5,HF[2]*.08+HR[2]*s*.12]),c.tasset);}}
 if(c.cape){G(9);const N=5,Lc=F.torso+leg*.62;let pr=null;for(let i=0;i<=N;i++){const t=i/N,w=shW*(.95+t*.6),o=add(add(T(-.3,.98,0),[0,-Lc*t*(1-Math.abs(q.flow)*.45*t),0]),back,t*t*(.35+wind(1.5))+t*.42+S(time-t*3)*.09*t),row=[add(o,CR,-w),add(o,CR,w)].map(v=>[v[0],Math.max(.06,v[1]),v[2]]);if(pr)quad(pr[0],pr[1],row[1],row[0],c.cape);pr=row;}}
 if(c.belt){G(14);cap(T(.03,.1,-hipW*.95),T(.03,.1,hipW*.95),.285*c.w**.5,.285*c.w**.5,c.belt);}
 if(c.tails){G(15);const o=T(.05,.08,-hipW-.12);const dn=(k,l)=>add(add(o,[0,-l*(1-q.flow*.5),0]),back,.12+k+wind(l*.9)+wv);cap(o,dn(0,.55),.08,.07,c.tails);cap(o,dn(.16,.42),.08,.07,c.tails);}
 if(c.tail){G(16);let a=add(pel,back,.22);for(let i=0;i<5;i++){const z=add(add(a,back,.24),[0,-.1+i*.1+S(time-i*.6)*.07,0]);cap(a,z,.12,.12,i>3&&c.head==='lion'?c.manM||'mane':c.tail);a=z;}if(c.head==='wolf')ball(a,.2,c.belly||'wolfL');if(c.head==='lion')ball(a,.17,c.manM||'mane');}
 if(c.scarf){G(17);let a=T(-.15,1.04,0);cap(T(.12,1.02,-.16),T(.12,1.02,.16),.18,.18,c.scarf);for(const o of[0,.16]){let z=a;for(let i=0;i<5;i++){const w=add(add(z,back,.25),[0,-.1+q.flow*.08-o*.35+S(time-i*.9+o*9)*.09,0]);cap(z,w,.12-i*.012,.11-i*.012,c.scarf);z=w;}}}
 // Head
 const hy=V*1.3+turn+q.yaw-(q.hy||0),pitch=(cls==='guardian'&&Math.abs(q.lean)>1.6?headRoll(q.lean):q.lean*.55)+q.hd,Hf0=fw(hy),Hr=rt(hy),cp=C(pitch),sp=S(pitch),Hf=[Hf0[0]*cp,-sp,Hf0[2]*cp],Hu=[Hf0[0]*sp,cp,Hf0[2]*sp];
 const neck=add(chest,spine,.1);G(18);cap(chest,neck,.17*c.w,.16*c.w,c.skin);
 if(c.collar){G(19);cap(T(.1,1.02,-.17*c.w),T(.1,1.02,.17*c.w),.17,.17,c.collar);}
 const hc=add(add(neck,Hu,.43*HS),Hf,.06),hp=(f,y,r)=>add(add(add(hc,Hf,f*HS),Hu,y*HS),Hr,r*HS),HB=(f,y,r,rd,m,ry)=>ball(hp(f,y,r),rd*HS,m,ry&&ry*HS),HC=(a,z,r1,r2,m)=>cap(hp(...a),hp(...z),r1*HS,r2*HS,m);
 const hpx=(f,y,r,cols,w=1,h=1,g=20)=>{const v=hp(f,y,r),d=(v[2]-hc[2]);if(d<.06*HS)return;const s=P(v);for(let i=0;i<w;i++)for(let j=0;j<h;j++)b.px(s[0]+i-(w-1)/2,s[1]+j-(h-1)/2,cols,g);};
 head();if(c.head||c.helm)deco();if(streamer)crown();
 if(q.yell>.5){const o=c.head?.62:.42,y=c.head?-.3:-.26;hpx(o,y,0,[84,12,28],4,4,60);hpx(o,y+.1,.02,[250,248,245],3,1,60);}
 R.lips=hp(.5,-.24,0);R.eye=hp(.44,.02,-.16);
 function eyes(y=.0,f=.43,r=.17,big){const wh=[250,248,245],e=c.eye,d=[e[0]*.55|0,e[1]*.55|0,e[2]*.55|0];const ps=[-r,r].map(z=>{const v=hp(f,y,z);return[P(v),v[2]-hc[2]];});
  ps.forEach(([s,z],i)=>{if(z<.05*HS)return;const x=Math.round(s[0]),Y=Math.round(s[1]);if(q.hurt){for(const[a,o]of[[-1,-1],[0,0],[1,1],[1,-1],[-1,1]])b.px(x+a,Y+o,INK,20);return;}
   const H2=u*HS>12.5?3:2;for(let j=0;j<H2;j++){b.px(x-1,Y-1+j,wh,20);b.px(x,Y-1+j,big?e:d,20);if(u*HS>12.5)b.px(x+1,Y-1+j,j?d:INK,20);}
   b.px(x,Y-1,INK,20);for(let k=-1;k<=1;k++)b.px(x+k,Y-2+(i===0?(k>0?1:0):(k<0?1:0))*0,INK,20);});}
 function crown(){const top=c.hat==='wizard'?1.32:c.helm==='kabuto'?.78:c.head==='deer'?.62:c.head==='wolf'?.5:c.hair&&/spiky|mohawk|topknot/.test(c.hair[0])?.78:.56;G(48);for(let i=0;i<8;i++){const a=i/8*TAU,z=(i+1)/8*TAU;HC([C(a)*.3,top,S(a)*.3],[C(z)*.3,top,S(z)*.3],.07,.07,'crown');if(i%2===0)HC([C(a)*.3,top,S(a)*.3],[C(a)*.34,top+.26,S(a)*.34],.075,.03,'crown');}}
 function deco(){if(c.horns&&!/oni/.test(c.head||'')){G(25);for(const s of[-1,1]){HC([.05,.32,s*.26],[.1,.62,s*.5],.12,.08,c.horns);HC([.1,.62,s*.5],[.16,.94,s*.46],.08,.03,c.horns);}}
  if(c.earring){const g=c.head||c.helm?24:21;G(29);for(const s of[-1,1])HB(.02,-.2,s*.45,.07,c.earring);}
  if((c.head||c.helm)&&c.band){G(27);for(let i=-4;i<=4;i++){const a=i*.42;HB(C(a)*.44,.24,S(a)*.44,.07,c.band);}}
  if((c.head||c.helm)&&c.circlet){G(27);for(let i=-4;i<=4;i++){const a=i*.4;HB(C(a)*.46,.3,S(a)*.46,.07,c.circlet);}for(const s of[-.2,0,.2])HC([.45,.32,s],[.48,.5,s],.06,.03,c.circlet);}
  if(c.beanie){G(28);HB(-.06,.2,0,.49,c.beanie,.42);G(29);for(let i=0;i<12;i++){const a=i/12*TAU;HB(C(a)*.44-.05,.16,S(a)*.44,.1,c.beanie);}}
  if(c.shades&&!q.hurt){G(29);HC([.45,.03,-.22],[.45,.03,.22],.1,.1,'black');for(const s of[-1,1])hpx(.5,.06,s*.18,[190,225,255],1,1,29);HC([.4,.05,.26],[-.02,.03,.42],.045,.04,'black');}}
 function head(){G(20);const sk=c.skin,open=q.fx||power&&p>.45&&p<.85;
  if(c.helm){helm();return;}
  if(c.head){beast();return;}
  HB(0,.04,0,.42,sk,.44);HC([.1,-.2,-.1],[.1,-.2,.1],.27,.27,sk);
  eyes();
  if(open)hpx(.4,-.25,0,[120,28,44],3,2);else hpx(.42,-.24,0,RAMP[sk][0],2,1);
  hpx(.47,-.1,0,RAMP[sk][1]);
  if(c.fem&&!c.mask){hpx(.38,-.13,-.27,RAMP.pink[2],1,1);hpx(.38,-.13,.27,RAMP.pink[2],1,1);}
  if(c.scar){hpx(.42,.16,.17,[190,70,70]);hpx(.42,-.12,.18,[190,70,70],1,2);}
  G(21);for(const s of[-1,1])if(!c.hair||c.hair[0]!=='hood')HB(-.02,-.02,s*.42,.09,sk,.12);
  if(c.mask){G(22);HC([.16,-.2,-.1],[.16,-.2,.1],.29,.29,c.mask);}
  if(c.beard){G(22);HC([.18,-.3,-.12],[.18,-.3,.12],.24,.24,c.beard);HC([.2,-.36,0],[.18,-.68,0],.22,.07,c.beard);HC([.36,-.17,-.12],[.36,-.17,.12],.07,.07,c.beard);}
  hair();
  if(c.fox){G(26);const f=[[.36,.2,-.3],[.36,.2,.3],[.62,-.14,0]];HC([.24,.02,-.13],[.24,.02,.13],.24,.24,'white');HC([.36,-.06,0],[.62,-.16,0],.15,.06,'white');hpx(.7,-.14,0,INK,1,1,26);hpx(.46,.06,-.17,[214,40,50],2,1,26);hpx(.46,.06,.17,[214,40,50],2,1,26);for(const s of[-1,1])HC([.16,.3,s*.24],[.1,.66,s*.32],.12,.03,'white');}
  if(c.band){G(27);for(let i=-4;i<=4;i++){const a=i*.42;HB(C(a)*.44,.2,S(a)*.44,.065,c.band);}const o=hp(-.42,.18,0);for(const k of[0,.14])cap(o,add(add(o,back,.5),[0,-.2-k+S(time+k*8)*.08+q.flow*.2,0]),.07,.05,c.band);}
  if(c.circlet){G(27);for(let i=-4;i<=4;i++){const a=i*.4;HB(C(a)*.45,.22,S(a)*.45,.05,c.circlet);}hpx(.5,.22,0,RAMP.sky[3],1,2,27);}
  if(c.goggles){G(27);for(let i=-4;i<=4;i++){const a=i*.4;HB(C(a)*.47,.26,S(a)*.47,.06,'black');}for(const s of[-1,1]){HB(.4,.28,s*.17,.15,'char');HB(.47,.28,s*.17,.1,c.goggles);}}
  deco();
  if(c.hat==='straw'){G(28);cone(.26,.72,.86,'rope');}
  if(c.hat==='wizard'){G(28);cone(.26,.12,.8,c.hatM);let a=[0,.28,0],r=.42;for(let i=1;i<6;i++){const z=[-.05*i*i*.5,.28+i*.2,0];HC(a,z,r,r-.075,c.hatM);a=z;r-=.075;}G(29);for(let i=0;i<12;i++){const a=i/12*TAU;HB(C(a)*.42,.36,S(a)*.42,.06,'gold');}hpx(.45,.6,.06,RAMP.gold[4],2,2,28);}}
 function cone(y,hh,r,m){const tip=hp(-.02,y+hh*.62,0),pt=i=>hp(C(i/12*TAU)*r,y-.02,S(i/12*TAU)*r);for(let i=0;i<12;i++){tri(tip,pt(i),pt(i+1),m);}}
 function hair(){if(!c.hair)return;const[k,m]=c.hair;G(24);const cp0=()=>{HB(-.09,.13,0,.44,m,.42);HB(-.14,-.02,0,.4,m,.42);};
  const spike=(a,z,r=.15)=>HC(a,z,r,.025,m);
  if(k==='bald'){return;}
  if(k==='hood'){HB(-.1,.08,0,.5,m,.52);HB(-.12,-.16,0,.46,m,.4);for(let i=-5;i<=5;i++){const a=i*.3;HB(.2,.06+C(a)*.44,S(a)*.44,.1,m);}HC([-.2,.42,0],[-.5,.5,0],.2,.08,m);return;}
  if(k==='mohawk'){G(24);}else cp0();
  if(k==='spiky'||k==='spikyS'){const e=k==='spiky'?1:.72;for(const[a,z]of[[[-.05,.35,0],[.12,.98*e,0]],[[-.2,.32,-.16],[-.3,.94*e,-.3]],[[-.2,.32,.16],[-.3,.94*e,.32]],[[.12,.36,-.16],[.38,.8*e,-.26]],[[.12,.36,.18],[.4,.78*e,.3]],[[-.3,.12,0],[-.86*e,.5,0]],[[-.3,-.02,-.18],[-.8*e,.14,-.34]],[[-.3,-.02,.2],[-.8*e,.16,.36]],[[-.1,.2,.32],[-.2,.52,.7*e]],[[-.1,.2,-.32],[-.2,.52,-.7*e]]])spike(a,z,.2);for(const r of[-.24,-.06,.14,.3])spike([.3,.32,r],[.5,.08,r*1.15],.11);}
  if(k==='mohawk'){for(let i=0;i<6;i++){const a=.5-i*.42;HC([S(a)*.34,.1+C(a)*.34,0],[S(a)*.78,.1+C(a)*.8,0],.14,.04,m);}return;}
  if(k==='short'){for(const r of[-.28,-.12,.06,.24])spike([.18,.38,r],[.46,.2,r+.08],.14);}
  if(k==='topknot'){for(const s of[-1,1])HC([.1,.3,s*.26],[-.2,.3,s*.2],.15,.15,m);G(25);HC([-.12,.5,0],[-.16,.62,0],.09,.09,'red');HC([-.16,.62,0],[-.3,.84,0],.13,.07,m);for(const s of[-1,1])spike([.12,.2,s*.36],[.16,-.3,s*.4],.06);}
  if(k==='long'||k==='ponytail'||k==='braid'){for(const r of[-.3,-.14,.05,.24])spike([.2,.38,r],[.45,.1,r*1.2],.13);for(const s of[-1,1])spike([.12,.2,s*.36],[.2,-.32,s*.42],.1);}
  const bk=(i,l)=>add(add(hp(-.34,.0,0),[0,-l*i*(1-q.flow*.55),0]),back,.1*i+wind(l*i*.95)+S(time-i*.7)*.05*i);
  if(k==='long'){G(23);for(let i=0;i<4;i++)for(const s of[-.2,0,.2])cap(add(bk(i,.26),Hr,s),add(bk(i+1,.26),Hr,s*1.1),.21-i*.03,.18-i*.035,m);}
  if(k==='ponytail'){G(25);const o=hp(-.4,.34,0);HB(-.4,.34,0,.12,'red');let a=o;for(let i=1;i<6;i++){const z=add(add(o,[0,.08*i-.055*i*i*(1-q.flow*.7),0]),back,.2*i**.8+wind(.12*i)+S(time-i*.7)*.03*i);cap(a,z,.17-(i-1)*.022,.17-i*.026,m);a=z;}}
  if(k==='braid'){G(25);for(let i=0;i<6;i++)ball(add(bk(i*.9,.22),Hr,.1),.15-i*.012,m);ball(add(bk(5.4,.22),Hr,.1),.09,'gold');}}
 function helm(){if(c.helm==='kabuto'){HB(0,.02,0,.42,'black',.44);HC([.12,-.2,-.1],[.12,-.2,.1],.29,.29,'black');for(const s of[-1,1])hpx(.44,.02,s*.17,c.eye,2,2);hpx(.46,-.2,-.06,RAMP.white[2],1,1);hpx(.46,-.2,.08,RAMP.white[2],1,1);hpx(.46,-.28,.01,RAMP.red[2],4,1);
   G(24);HB(-.04,.2,0,.5,c.plate,.42);G(25);for(let i=-4;i<=4;i++){const a=i*.36;HB(C(a)*.5,.2,S(a)*.5,.085,'gold');}
   for(let j=0;j<3;j++){G(26+j);for(let i=2;i<10;i++){const a=i/12*TAU,z=(i+1)/12*TAU,r=.47+j*.1,k=.6+j*.1,y=.2-j*.16;quad(hp(C(a)*r-.04,y,S(a)*r),hp(C(z)*r-.04,y,S(z)*r),hp(C(z)*k-.04,y-.18,S(z)*k),hp(C(a)*k-.04,y-.18,S(a)*k),j%2?'black':c.plate);}}
   G(30);for(const s of[-1,1]){let a=[.5,.34,s*.05];for(let i=1;i<6;i++){const z=[.5-i*.02,.34+i*.13,s*(.05+.34*S(i/5*2.2))];HC(a,z,.085-i*.008,.08-i*.012,'gold');a=z;}}return;}
  const m=c.plate;HB(0,.06,0,.46,m,.5);HC([.14,-.22,-.08],[.14,-.22,.08],.32,.32,m);
  for(let i=-3;i<=3;i++)hpx(.45,.02,i*.07,[14,10,20],2,2);for(const s of[-1,1])hpx(.47,.02,s*.16,c.eye,2,1);for(let i=0;i<3;i++)hpx(.46,-.18-i*.08,.05,RAMP[m][0],3,1);
  G(24);if(c.helm==='horned'){for(const s of[-1,1]){HC([0,.22,s*.4],[.05,.34,s*.82],.16,.12,'bone');HC([.05,.34,s*.82],[.12,.86,s*.98],.12,.03,'bone');}HC([.3,.42,0],[-.3,.46,0],.08,.08,'gold');}
  if(c.helm==='knight'){HC([.4,.44,0],[-.3,.52,0],.07,.07,m);G(25);let a=hp(-.05,.52,0);for(let i=0;i<6;i++){const z=add(add(a,back,.17+q.flow*.05),[0,.12-i*.075+S(time-i*.7)*.03,0]);cap(a,z,.15,.15-i*.01,c.plume||'crim');a=z;}}}
 function beast(){const sk=c.skin,k=c.head,op=q.fx||power&&p>.45;
  if(k==='wolf'){HB(0,.04,0,.43,sk,.42);HC([.25,-.12,0],[.72,-.18,0],.25,.14,sk);HC([.25,-.27,0],[.6,-.3,0],.15,.1,'wolfL');hpx(.84,-.12,0,INK,3,2);if(op)hpx(.6,-.27,.1,[120,28,44],4,2);eyes(.08,.4,.2,1);G(24);for(const s of[-1,1])HC([-.05,.28,s*.26],[-.08,.84,s*.36],.17,.03,sk);G(25);for(let i=0;i<5;i++){const a=(i-2)*.6;HC([-.1,-.12,S(a)*.36],[-.42,-.42,S(a)*.62],.2,.03,'wolfL');}return;}
  if(k==='crow'){HB(0,.05,0,.44,sk,.44);eyes(.1,.4,.2,1);G(21);HC([.3,-.04,0],[.95,-.22,0],.19,.03,'beak');G(24);for(const[y,z,l]of[[.4,0,.8],[.28,-.2,.72],[.28,.2,.72],[.1,-.3,.6],[.1,.3,.6]])HC([-.15,y*.8,z],[-l,y+.34,z*1.7],.17,.03,sk);return;}
  if(k==='golem'){HB(0,-.04,0,.42,sk,.36);HC([.16,-.2,-.14],[.16,-.2,.14],.25,.25,sk);G(21);HC([.24,.18,-.24],[.24,.18,.24],.15,.15,sk);G(20);for(const s of[-1,1])hpx(.42,-.02,s*.18,c.eye,3,2);G(24);if(c.mossy)HB(-.1,.28,.05,.24,c.mossy,.14);return;}
  if(k==='deer'){HB(-.04,.04,0,.42,c.hoodM||'forest',.44);HC([.14,.06,0],[.42,-.26,0],.33,.17,'bone');for(const s of[-1,1])hpx(.42,.06,s*.17,INK,3,3);for(const s of[-1,1])hpx(.44,.05,s*.17,c.eye,2,2);hpx(.58,-.24,-.05,INK);hpx(.58,-.24,.05,INK);G(24);for(const s of[-1,1]){HC([-.02,.36,s*.2],[-.08,.78,s*.46],.075,.06,c.antler||'tan');HC([-.08,.78,s*.46],[.02,1.22,s*.42],.06,.03,c.antler||'tan');HC([-.08,.78,s*.46],[-.2,1.1,s*.74],.055,.03,c.antler||'tan');HC([-.05,.56,s*.32],[.2,.82,s*.4],.05,.03,c.antler||'tan');HC([-.05,.12,s*.36],[-.12,.16,s*.66],.11,.04,sk);}return;}
  if(k==='oni'){HB(0,.04,0,.44,sk,.44);HC([.12,-.22,-.13],[.12,-.22,.13],.29,.29,sk);hpx(.42,-.25,0,[90,16,30],5,2);for(const s of[-1,1])hpx(.44,-.22,s*.14,[250,246,235],1,3);eyes(.04,.43,.18,1);G(24);HB(-.16,.1,0,.46,'hWhite',.46);for(let i=0;i<7;i++){const a=(i-3)*.5;HC([-.2,.12,S(a)*.34],[-.72-wind(.2),-.34+C(a)*.34,S(a)*.72],.2,.04,'hWhite');}G(25);for(const s of[-1,1]){HC([.22,.32,s*.2],[.34,.62,s*.3],.1,.07,'bone');HC([.34,.62,s*.3],[.26,.92,s*.3],.07,.02,'bone');}return;}
  if(k==='lion'){HB(.06,.04,0,.4,sk,.4);HC([.24,-.14,-.06],[.46,-.16,-.05],.19,.15,'wolfL');HC([.24,-.14,.06],[.46,-.16,.05],.19,.15,'wolfL');hpx(.6,-.04,0,[90,40,40],3,2);if(op)hpx(.54,-.28,0,[120,28,44],4,2);eyes(.1,.42,.19,1);G(24);for(let j=0;j<2;j++)for(let i=0;i<11;i++){const a=i/11*TAU,r=.4+j*.0;HC([-.08-j*.16,.02+C(a)*r*.85,S(a)*r*.85],[-.22-j*.3,-.02+C(a)*(.74-j*.06),S(a)*(.7-j*.06)],.17,.06,c.manM||'mane');}for(const s of[-1,1])HB(.02,.38,s*.32,.11,sk);}}
 // Arms
 const aL=arm*.5;
 for(const[s,sa,ab,e,bb,g]of[[-1,q.sL,q.aL,q.eL,q.bL,30],[1,q.sR,q.aR,q.eR,q.bR,34]]){
  const sh=T(0,.84,s*(shW+.02)),ln=q.lean*(s>0?.6:.6),d1=dir(CF,CR,sa+ln*.0,ab,s),el=add(sh,d1,aL*.98),d2=dir(CF,CR,sa+e,ab*.35+bb,s),wr=add(el,d2,aL*.8),hn=add(wr,d2,.17*F.hand);
  const up=c.sleeve==='none'?c.skin:c.sleeve==='cap'?c.skin:c.arm||top,lo=c.sleeve==='long'?(c.arm||top):c.sleeve==='wide'?c.skin:c.skin;G(g);
  const mr=c.sleeve==='none'?1.1:1;ball(sh,.25*lim*mr*(c.fem?.92:1),up);cap(sh,el,.22*lim*mr,.175*lim,up);cap(el,wr,.185*lim*mr,.135*lim,lo);
  if(c.sleeve==='cap'){G(g+40);ball(sh,.27*lim,top);cap(sh,add(sh,d1,aL*.42),.27*lim,.25*lim,top);}
  if(c.sleeve==='wide'){G(g+40);cap(sh,el,.25*lim,.25*lim,top);const e2=add(el,d2,aL*.62);ball(el,.25*lim,top);tube(el,add(el,d2,aL*.72),.24*lim,.36*lim,top,c.trim);cap(e2,add(add(e2,[0,-.26,0]),back,.06+wind(.25)),.22,.12,top);}
  if(c.wrist){G(g+1);cap(add(wr,d2,-.24),wr,.165*lim,.165*lim,c.wrist);}
  if(c.gaunt){G(g+1);cap(add(wr,d2,-.34),wr,.19*lim,.23*lim,c.gaunt);}
  if(c.pauld){G(g+2);ball(add(add(sh,CR,s*.05),[0,.07,0]),.31*lim,c.pauld,.25*lim);}
  if(c.sode){G(g+2);const o=add(add(sh,CR,s*.3),[0,.16,0]);for(let i=0;i<4;i++){const y=-.17*i,k=.27+i*.02;quad(add(add(o,CF,-k),add([0,y,0],CR,s*.03*i)),add(add(o,CF,k),add([0,y,0],CR,s*.03*i)),add(add(o,CF,k),add([0,y-.15,0],CR,s*.03*(i+1))),add(add(o,CF,-k),add([0,y-.15,0],CR,s*.03*(i+1))),i%2?'gold':c.sode);}}
  G(g+3);const hm=c.gaunt||c.glove||c.skin,hr=.165*F.hand*Math.sqrt(lim)*(c.gaunt?1.15:1);ball(hn,hr,hm);
  if(q.open>.5){for(const k of[-.09,0,.09])cap(hn,add(add(hn,d2,.2*F.hand),CR,k*1.6),.06,.045,hm);}else cap(add(hn,d2,.04),add(add(hn,d2,.05),CF,.05),hr*.8,hr*.7,hm);
  if(c.claws)for(const k of[-.08,.0,.08]){const o=add(add(hn,d2,hr*.9),CR,k);cap(o,add(o,d2,.13),.045,.02,'bone');}
  R[s>0?'hR':'hL']=hn;R[s>0?'dR':'dL']=d2;R[s>0?'eR':'eL']=el;}
 // Weapons
 const WD=(a,z)=>mix3(CF,CR,S(a)*C(z),-C(a)*C(z),S(z));
 const wp=c.weapon;
 function blade(h,d,len,kind){G(50);const up=norm(cross(d,cross([0,1,0],d)));
  if(kind==='katana'){cap(add(h,d,-.36),add(h,d,.12),.075,.075,'black');G(51);ball(add(h,d,.17),.14,'gold');G(52);let a=add(h,d,.24);for(let i=1;i<=6;i++){const t=i/6,z=add(add(h,d,.24+len*t),up,.16*t*t*len/2);cap(a,z,.085,i===6?.03:.08,'steel');a=z;}return a;}
  if(kind==='sword'){cap(add(h,d,-.22),add(h,d,.12),.075,.075,'brown');ball(add(h,d,-.26),.09,'gold');G(51);const x=norm(cross(d,[0,0,1]));cap(add(add(h,d,.18),x,-.24),add(add(h,d,.18),x,.24),.07,.07,'gold');if(q.hilt>.5)return add(h,d,.22+len);G(52);const e=add(h,d,.22+len);cap(add(h,d,.24),add(h,d,len),.12,.1,'steel');cap(add(h,d,len),e,.1,.02,'steel');return e;}
  cap(add(h,d,-.16),add(h,d,.08),.06,.06,'black');G(52);const e=add(h,d,len);cap(add(h,d,.12),add(h,d,len*.45),.05,.12,'steel');cap(add(h,d,len*.45),e,.12,.02,'steel');return e;}
 const LEN={katana:F.arm*1.18,sword:F.arm*.95,kunai:.72};
 let tip=null;
 // The scabbard hangs from the left hip; with `sh` the blade is inside and only the hilt shows.
 if(wp==='katana'){const o=add(add(add(pel,HR,-hipW-.16),HF,.2),[0,.14,0]),d=norm([HF[0]*-.9,-.42,HF[2]*-.9]),m=c.hakama==='black'?'crim':'black';G(49);cap(o,add(o,d,LEN.katana),.1,.075,m);cap(o,add(o,d,.12),.12,.12,'gold');
  if(q.sh>.5){const h=[-d[0],-d[1],-d[2]];ball(add(o,h,.06),.14,'gold');cap(add(o,h,.12),add(o,h,.62),.08,.075,'black');tip=add(o,h,.62);}}
 if(wp&&!(q.sh>.5||q.bare>.5)){tip=blade(R.hR,WD(q.wd,q.wz),LEN[wp],wp);if(c.dual||q.two>.5){const e=blade(R.hL,WD(q.wd2||0,0),LEN[wp],wp);if(q.two>.5)R.tipB=e;}}
 if(c.shield&&!(q.noSh>.5)){const fly=q.shd>.3,[m1,m2]=c.shield,bk=q.shb>.5,o=bk?T(-.62,.62,0):fly?[pel[0]+HF[0]*q.shd,q.shh+1.2,pel[2]+HF[2]*q.shd*.6]:add(add(R.hL,R.dL,-.12),add([0,0,0],CF,.12)),nr=bk?norm([-CF[0],.1,-CF[2]]):fly?norm([C(q.shd*2.2)*.8,.25,.62+S(q.shd*2.2)*.3]):norm(add(add([0,.1,0],CF,.72+(q.shf||0)*.12),CR,.7-(q.shf||0)*.12)),ax=norm(cross([0,1,0],nr)),ay=cross(nr,ax);
  // A knight's shield: flat on top with a low peak, straight sides and a point below.
  const pt=(x,y,h)=>add(add(add(o,ax,x*1.14),ay,y*1.14-.1),nr,h),facing2=nr[2]>-.1,n=HEATER.length,K=.8;
  for(let i=0;i<n;i++){const[x,y]=HEATER[i],[z,w]=HEATER[(i+1)%n];G(54);quad(pt(x*K,y*K,.12),pt(z*K,w*K,.12),pt(z,w,0),pt(x,y,0),m2);G(55);tri(pt(0,.1,.24),pt(x*K,y*K,.12),pt(z*K,w*K,.12),facing2?m1:'brown');}
  if(facing2){G(56);cap(pt(0,.58,.3),pt(0,-.66,.26),.075,.06,m2);cap(pt(-.42,.2,.27),pt(.42,.2,.27),.07,.07,m2);}R.shield=o;}
 if(c.book){// Open book floating over the palm, its pages turning
  const o=add(add(R.hL,[0,.26+S(time)*.03,0]),CF,.12),side=norm(add(HF,HR,-.25)),r1=norm(add(HR,[0,-1.5,0],1).map((v,i)=>i===1?1.5:-v*.55)),wB=.52,hB=wB*.78;G(58);
  for(const s of[-1,1]){const e=add(add(o,side,s*wB),[0,.14,0]);quad(add(o,r1,-hB),add(o,r1,hB),add(e,r1,hB),add(e,r1,-hB),c.book);const o2=add(o,[0,.05,0]),e2=add(add(o2,side,s*wB*.9),[0,.15,0]);G(59);quad(add(o2,r1,-hB*.88),add(o2,r1,hB*.88),add(e2,r1,hB*.88),add(e2,r1,-hB*.88),'paper',s<0?2:3);G(58);}
  G(60);const pa=(p*(power?4:1)%1)*PI,pe=add(add(o,side,C(pa)*wB*.85),[0,.08+S(pa)*wB*.8,0]);quad(add(o,r1,-hB*.85),add(o,r1,hB*.85),add(pe,r1,hB*.85),add(pe,r1,-hB*.85),'paper',4);R.book=o;}
 const J={};for(const k in R)if(R[k]&&k[0]!=='d')J[k]=P(R[k]);if(tip)J.tip=P(tip);J.u=u;return J;}
// v1.64 · Zumbo, the storm pup of the Rayo class: a small round dragon with a big head, soft gills and a tail that ends in a
// little thundercloud. He never stands up to box: he gallops, rolls and somersaults, and strikes with his head, his tail and a
// kick of his hind legs. An original design with its own skeleton and moves.
// x forward and y up from where he stands (in units of `c.h/3.05` pixels); pit, yw and roll turn the whole body; arc bends the
// back and len stretches it; nk, hy and ex move the head; tup, tc, tail and tl raise, curl, swing and stretch the tail; fA, fL,
// hA, hL are the angle and reach of the fore and hind legs, fs and hs what sets left and right apart, and g keeps the feet down.
const PUP={x:0,y:0,pit:0,yw:0,roll:0,arc:0,len:1,nk:0,hy:.42,ex:0,jaw:0,ear:0,tail:0,tup:.35,tc:1.75,tl:1,fA:.1,fL:.52,hA:-.02,hL:.52,fs:0,hs:0,g:1,mad:0,zap:0,charge:0};
const CURL={arc:1.25,len:.72,nk:-1,ex:-.35,fA:.5,fL:.3,hA:.75,hL:.3,g:0,tup:-.9,tc:-2.6,ear:1,hy:.2,mad:1},// Rolled up in a ball.
 DASH={len:1.3,arc:-.35,g:0,fA:-1.25,fL:.5,hA:-1.45,hL:.66,ear:1,tup:.05,tc:.2,hy:.12,mad:1},// Stretched out, head first.
 GATHER={y:-.24,arc:.7,len:.84,nk:-.2,fA:.35,hA:.45,tup:.8,tc:1.2,ear:.6,mad:1};// Gathered to jump.
// Every strike, drawing by drawing: [time, pose]. The blow lands at .36 and the rest of the time he is already leaving.
const HALF=PI-1;// Half a turn that ends just where the mirrored figure starts.
const PUP_HIT={
 // The dash: gathers, shoots out with the head and bounces back off the rival.
 butt:{sm:'head',keys:[[0,{}],[.24,{...GATHER,x:-.55,y:-.3}],[.36,{...DASH,x:1.15,y:.12,nk:-.5,ex:.35}],[.46,{...DASH,x:1.25,y:.16,nk:-.42,ex:.25}],[.62,{x:.5,y:.55,pit:.5,g:0,fA:.5,hA:.4,fL:.4,hL:.36,ear:-.3,tup:-.2,tc:1.2,mad:1}],[.8,{x:.05,y:-.2,arc:.5,nk:-.2,ear:.6}],[1,{}]]},
 // The quick attack: flat along the floor, through the rival, and a skid to face him again. From the drawing where the figure is
 // mirrored (STEPS.zumbo) the turn starts again from zero, so it looks like one single turn.
 zip:{sm:'head',cut:.56,keys:[[0,{}],[.22,{...GATHER,x:-.5,y:-.32}],[.34,{...DASH,x:.2,y:-.12,nk:-.4,ex:.2,len:1.42}],[.5,{...DASH,x:.2,y:-.06,nk:-.35,ex:.15,len:1.36}],[.59,{y:-.12,yw:.7,arc:.5,g:0,fA:.7,hA:.8,ear:.8,tup:.3,tc:.4,tail:-.5,mad:1}],[.655,{y:-.26,yw:HALF,arc:.4,fA:-.4,hA:-.5,ear:.2,tup:.5,tc:.6,tail:-1,hy:0,mad:1}],[.656,{y:-.26,yw:0,arc:.4,fA:.5,hA:.5,ear:.2,tup:.5,tc:.6,tail:1,mad:1}],[.8,{y:-.2,arc:.3,tail:-.4,ear:-.3,tup:.8}],[1,{}]]},
 // Turns his back, kicks with both hind legs and lets the kick throw him over the rival.
 kick:{sm:'hind',cut:.5,keys:[[0,{}],[.22,{yw:2.2,y:-.22,arc:.9,len:.85,fA:.1,hA:.9,hL:.32,nk:-.3,hy:-.3,tup:1.5,tc:.8,mad:1}],[.36,{yw:2.6,x:.5,y:.36,pit:-.55,arc:-.5,len:1.2,fA:.5,fL:.62,hA:-1.62,hL:.92,nk:.35,hy:-.65,g:0,tup:1.7,tc:.7,ear:.8,mad:1}],[.47,{yw:2.6,x:.55,y:.42,pit:-.62,arc:-.45,len:1.18,fA:.5,fL:.6,hA:-1.6,hL:.88,nk:.35,hy:-.65,g:0,tup:1.7,tc:.7,ear:.8,mad:1}],[.575,{...CURL,yw:HALF,y:.4,pit:-2.2}],[.576,{...CURL,yw:0,y:.4,pit:-2.2}],[.76,{y:.2,pit:-TAU,arc:-.1,g:0,fA:.6,hA:-.2,ear:-.6,tup:1.2}],[.88,{pit:-TAU,y:-.24,arc:.4,ear:.5}],[1,{pit:-TAU}]]},
 // Flat on the floor, he turns all the way round and the tail sweeps the feet.
 sweep:{sm:'tail',keys:[[0,{}],[.24,{y:-.3,yw:1.2,arc:.4,tail:1,tup:-.05,tc:.2,nk:-.1,ear:.4,mad:1}],[.36,{y:-.32,yw:-2.7,x:.25,tail:-.7,tup:-.12,tc:.1,tl:1.4,len:1.05,nk:0,ear:.7,mad:1}],[.5,{y:-.3,yw:-4.3,x:.25,tail:-.9,tup:-.05,tc:.15,tl:1.3,nk:0,ear:.7,mad:1}],[.72,{y:-.1,yw:-TAU-.25,tail:-.8,tup:.2,tc:1,ear:.2}],[1,{yw:-TAU}]]},
 // Standing whip: one turn with the tail at the height of the chest.
 whip:{sm:'tail',keys:[[0,{}],[.24,{y:-.16,yw:1.1,arc:.5,tail:1.1,tup:.5,tc:.6,ear:.4,mad:1}],[.36,{y:.34,yw:-2.75,x:.35,tail:-.5,tup:.42,tc:.15,tl:1.4,g:0,fA:.3,hA:-.4,arc:-.2,ear:.7,mad:1}],[.52,{y:.36,yw:-4.6,x:.3,tail:-1,tup:.45,tc:.3,tl:1.3,g:0,fA:.4,hA:-.3,ear:.7,mad:1}],[.74,{y:-.2,yw:-TAU-.2,arc:.4,tail:-.7,tup:.6,ear:-.3}],[1,{yw:-TAU}]]},
 // Backward somersault: the tail comes up from the floor and takes the rival with it.
 moon:{sm:'tail',keys:[[0,{}],[.24,{...GATHER,x:-.05,y:-.3,tup:-.35,tc:-.2,nk:.2}],[.34,{y:.5,x:.1,pit:1.7,arc:-.5,len:1.12,g:0,fA:.9,hA:-.6,tup:-.3,tc:-.5,tl:1.35,ear:.8,mad:1}],[.44,{y:1.1,x:.1,pit:3.5,arc:-.3,g:0,fA:.6,hA:-.2,tup:-.1,tc:-.3,tl:1.4,ear:.8,mad:1}],[.6,{y:1.05,pit:5.2,arc:.8,len:.85,g:0,fA:.6,fL:.4,hA:.6,hL:.36,tup:.4,tc:.8,ear:.4,mad:1}],[.78,{y:.1,pit:TAU+.1,g:.3,fA:.4,hA:.1,ear:-.7,tup:1.1}],[.87,{pit:TAU,y:-.26,arc:.4,nk:-.1,ear:.5}],[1,{pit:TAU}]]},
 // Turning on himself like a drill, head first.
 drill:{sm:'head',cut:.6,keys:[[0,{}],[.24,{...GATHER,x:-.3}],[.34,{...DASH,pit:.62,y:.4,roll:1.2,nk:-.3,ex:.3}],[.64,{...DASH,pit:.45,y:.55,roll:TAU-.4,nk:-.3,ex:.3}],[.74,{y:.35,yw:HALF,roll:TAU,g:0,fA:.6,hA:.3,ear:-.3,tup:1,hy:0}],[.741,{y:.35,yw:0,roll:TAU,g:0,fA:.6,hA:.3,ear:-.3,tup:1}],[1,{roll:TAU}]]},
 // Forward somersault: the tail comes over his head and falls like a hammer.
 hammer:{sm:'tail',cut:.57,keys:[[0,{}],[.2,{y:.7,arc:.5,g:0,pit:.4,fA:.5,hA:.4,tup:.6,tc:-.4,ear:-.5,mad:1}],[.3,{...CURL,y:1,pit:-1.7,tup:.4,tc:.2}],[.4,{y:.35,x:.1,pit:-3.95,arc:-.2,len:1.1,g:0,fA:.5,hA:-.2,tup:.35,tc:.35,tl:1.5,ear:.8,mad:1}],[.52,{y:.3,x:.1,pit:-4.35,arc:-.1,len:1.05,g:0,fA:.5,hA:-.2,tup:.3,tc:.3,tl:1.4,ear:.6,mad:1}],[.575,{...CURL,yw:HALF,y:.45,pit:-4.9}],[.576,{...CURL,yw:0,y:.45,pit:-4.9}],[.7,{...CURL,y:.4,pit:-5.8}],[.84,{pit:-TAU,y:-.26,arc:.3,len:1.05,fA:.3,ear:.6,tup:.9}],[1,{pit:-TAU}]]},
 // The storm tackle: paws the floor, wraps himself in lightning and goes in with everything.
 storm:{sm:'head',aura:1,keys:[[0,{}],[.16,{...GATHER,x:-.8,y:-.32,nk:-.35,charge:.7}],[.3,{...GATHER,x:-1,y:-.34,nk:-.45,len:.78,arc:.9,charge:1}],[.36,{...DASH,x:1.2,y:.16,nk:-.55,ex:.45,len:1.45,zap:1}],[.53,{...DASH,x:1.4,y:.24,nk:-.5,ex:.4,len:1.38,zap:1}],[.72,{x:.6,y:.95,pit:PI,arc:.8,len:.8,g:0,fA:.6,fL:.36,hA:.6,hL:.36,tup:.6,ear:.5,mad:1}],[.86,{x:.1,pit:TAU,y:-.28,arc:.4,ear:.6}],[1,{pit:TAU}]]},
 // Jumping headbutt, from below.
 hop:{sm:'head',keys:[[0,{}],[.24,{...GATHER,y:-.36,nk:-.5}],[.36,{...DASH,x:.45,y:.8,pit:.95,nk:-.45,ex:.35}],[.5,{...DASH,x:.55,y:.95,pit:.75,nk:-.35,ex:.25}],[.7,{y:.5,x:.3,pit:0,g:0,fA:.7,hA:.2,ear:-.7,tup:1.2}],[.85,{y:-.24,arc:.4,ear:.5}],[1,{}]]},
 // In the air.
 airButt:{air:1,sm:'head',keys:[[0,{g:0}],[.24,{...CURL,pit:.5}],[.36,{...DASH,x:.7,nk:-.45,ex:.35}],[.56,{...DASH,x:.75,nk:-.4,ex:.3}],[1,{g:0,ear:-.4,fA:.5}]]},
 airBall:{air:1,sm:'tail',aura:1,keys:[[0,{g:0}],[.2,{...CURL}],[.32,{...CURL,pit:-1.2,tl:1.25,tup:.2,tc:-.4,zap:1}],[.7,{...CURL,pit:-TAU+.5,tl:1.25,tup:.2,tc:-.4,zap:1}],[1,{g:0,pit:-TAU,ear:-.4,fA:.5}]]},
 airMoon:{air:1,sm:'tail',keys:[[0,{g:0}],[.24,{...CURL,pit:-.4}],[.36,{pit:2.2,y:.15,arc:-.4,g:0,fA:.8,hA:-.4,tup:-.2,tc:-.4,tl:1.4,ear:.8,mad:1}],[.5,{pit:3.9,y:.2,arc:-.2,g:0,fA:.6,hA:-.2,tup:0,tc:-.2,tl:1.35,ear:.8,mad:1}],[.75,{pit:TAU,g:0,fA:.5,hA:.3}],[1,{pit:TAU,g:0,ear:-.4}]]},
 airHammer:{air:1,sm:'tail',keys:[[0,{g:0}],[.24,{...CURL,pit:-1.2}],[.36,{pit:-3.5,arc:-.2,len:1.08,g:0,fA:.5,hA:-.2,tup:.35,tc:.35,tl:1.45,ear:.8,mad:1}],[.52,{pit:-4.4,arc:-.1,g:0,fA:.5,hA:-.2,tup:.3,tc:.3,tl:1.4,ear:.8,mad:1}],[.76,{...CURL,pit:-5.8}],[1,{pit:-TAU,g:0,ear:-.4}]]},
 airDive:{air:1,sm:'head',keys:[[0,{g:0}],[.24,{...CURL,pit:.3}],[.36,{...DASH,pit:-1.45,y:.2,roll:1.5,ex:.3,nk:-.1}],[.66,{...DASH,pit:-1.45,y:.2,roll:TAU-.5,ex:.3,nk:-.1}],[1,{g:0,roll:TAU,pit:-.2,ear:-.5}]]},
 airKick:{air:1,sm:'hind',keys:[[0,{g:0}],[.24,{...CURL,tup:.6,tc:.6}],[.36,{x:-.2,pit:-.22,arc:-.5,len:1.2,g:0,fA:.5,hA:-1.62,hL:.88,tup:.75,tc:.5,ear:.6,nk:.2,mad:1}],[.58,{x:-.2,pit:-.26,arc:-.45,len:1.18,g:0,fA:.5,hA:-1.6,hL:.85,tup:.75,tc:.5,ear:.6,nk:.2,mad:1}],[1,{g:0,ear:-.4}]]},
};
// The aimed blows of the air are the same ones, turned towards where they go.
const PUP_OF={attack:'butt',hit2:'whip',hit3:'storm',hitUp:'moon',hitDown:'sweep',hitUpF:'hop',hitDownF:'hammer',k0:'butt',k1:'zip',k2:'kick',k3:'sweep',k4:'moon',k5:'drill',k6:'hammer',k7:'whip',k8:'storm',k9:'storm',k10:'storm',k11:'storm',k12:'hop',k13:'hammer',
 airF:'airButt',airN:'airBall',airUp:'airMoon',airDown:'airDive',airUpF:'airButt',airDownF:'airHammer',airBack:'airKick',airUpB:'airKick',airDownB:'airKick'};
const PUP_AIM={airUpF:.6,airUpB:-.6,airDownB:.6};
const pupKeys=(K,p)=>{let i=0;while(i<K.length-2&&p>=K[i+1][0])i++;const[a,A]=K[i],[z,Z]=K[i+1];return mixPose({...PUP,...A},{...PUP,...Z},ease(clamp1((p-a)/(z-a))));};
const PUP_ACT=[[0,{}],[.1,{y:-.12,nk:-.2,arc:.3,ear:.5}],[.2,{y:.1,g:0,roll:.12,ear:-.6,tup:1}],[.3,{nk:.35,hy:.5,ear:-.3,tup:1.1,tc:.6}],[.4,{...GATHER,y:-.32,nk:.1}],[.455,{y:.5,g:0,pit:.3,fA:-.4,hA:-.5,fL:.6,hL:.7,nk:.35,ear:-.8,tup:1.35,tc:.1,tl:1.5}],
 [.47,{y:.62,g:0,pit:.12,arc:-.5,fA:.9,hA:-.9,fL:.6,hL:.7,nk:.5,ear:-1,tup:1.45,tc:.1,tl:1.6,jaw:1,charge:1}],[.6,{y:.6,g:0,pit:.12,arc:-.5,fA:.9,hA:-.9,fL:.6,hL:.7,nk:.45,ear:-1,tup:1.45,tc:.1,tl:1.6,jaw:1,charge:1}],[.7,{...GATHER,y:-.3,charge:.8}],[.75,{...GATHER,y:-.32,charge:1}],[.88,{y:-.1,yw:-TAU,tail:-1,tup:.6,tc:.4,arc:.3,charge:1,mad:1,ear:.6}],[1,{y:-.28,yw:-TAU,nk:.2,arc:.4,tup:1.4,tc:.4,tl:1.3,jaw:.8,charge:1,mad:1}]];
const PUP_BLOW=[[0,{y:-.28,nk:.2,arc:.4,tup:1.4,tc:.4,tl:1.3,jaw:.8,charge:1,mad:1}],[.18,{y:-.12,yw:-TAU,tail:-1,tup:.6,tc:.4,charge:1,mad:1,ear:.6}],[.34,{...GATHER,yw:-TAU,y:-.4,charge:1}],[.42,{...DASH,yw:-TAU,pit:1.35,y:.5,nk:-.3,charge:1}],[.52,{...CURL,yw:-TAU,y:.3,pit:0,charge:1}],[.7,{...CURL,yw:-TAU,y:.2,pit:-TAU*2-2.4,charge:1}],[.735,{yw:-TAU,x:.2,y:-.05,pit:-TAU*2-3.9,arc:-.2,len:1.1,g:0,tup:.35,tc:.35,tl:1.5,ear:.8,mad:1,charge:1}],[.84,{yw:-TAU,x:.2,y:0,pit:-TAU*2-4.2,arc:-.2,len:1.1,g:0,tup:.35,tc:.35,tl:1.5,ear:.8,mad:1}],[.92,{...CURL,yw:-TAU,y:.3,pit:-TAU*3+.9}],[1,{yw:-TAU,pit:-TAU*3}]];
// A list of values followed as one curve, with no corner at any drawing: a somersault keeps its speed from one to the next.
const flow=(l,fr)=>{const n=l.length-1,i=Math.max(0,Math.min(n-1,Math.floor(fr))),t=Math.max(0,Math.min(1,fr-i)),a=l[Math.max(0,i-1)],b=l[i],c=l[i+1],d=l[Math.min(n,i+2)];return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));};
function pupPose(st,p,fr,n){const B=PUP,s=S(p*TAU),c=C(p*TAU);
 // On his toes: he bounces twice per breath, the tail follows late and he blinks at the end.
 if(st==='idle'){const h=S(p*TAU*2-.6);return{...B,y:c*.035-.02,arc:.12-c*.1,nk:S(p*TAU-.7)*.07,tail:S(p*TAU-1.1)*.5,tup:.35+h*.07,tc:1.75+S(p*TAU-1.6)*.25,ear:S(p*TAU-1)*.14,blink:fr>=10&&fr<11?1:0};}
 // A bounding gallop, two strides per cycle: gathered under the belly, pushed by the hind legs, stretched in the air.
 if(st==='run'){const a=p*TAU*2,k=C(a),e=S(a);return{...B,y:.02+.2*Math.max(0,-k)+.07*Math.max(0,k),pit:e*.2-.03,arc:.25+k*.85,len:1.06-k*.2,fA:.12-k*1.02,hA:-.18+k*1.05,fL:.5+.1*Math.max(0,-k)-.06*Math.max(0,k),hL:.52+.12*Math.max(0,-k)-.08*Math.max(0,k),fs:.16,hs:.14,g:0,nk:-.04-e*.14,hy:.26,ear:.72+S(a-1)*.22,tup:.3+S(a-1.2)*.32,tc:.75+S(a-2)*.5,tail:s*.42};}
 if(STRIKES.has(st)){const mv=PUP_HIT[PUP_OF[st]],q=pupKeys(mv.keys,p);if(PUP_AIM[st])q.pit+=PUP_AIM[st]*(p<.36?ease(p/.36):p<.6?1:1-ease((p-.6)/.4));q.fx=p>=.32&&p<.66?1:0;q.sm=mv.sm;q.aura=mv.aura&&q.zap>.5;q.air=mv.air||0;if(mv.air)q.y+=.3;return q;}
 // The super: rump up, the tail charges over his back and cracks forward above his head.
 if(st==='power'){const t=fr/(n-1),go=11/(n-1),shake=t<go?S(fr*5)*.03*(fr/11):0,q=pupKeys([[0,{}],[.16,{y:.16,g:0,ear:-.5,tup:1,nk:.1}],[.27,{y:-.3,pit:-.16,arc:.2,nk:.12,tup:1.1,tc:.4,tl:1.1,ear:.5,mad:1,charge:.5}],[.45,{x:-.15,y:-.34,pit:-.2,arc:.35,nk:.1,tup:.85,tc:.5,tl:1.15,ear:.7,mad:1,charge:1}],[.49,{x:.2,y:.12,pit:-.42,len:1.12,nk:.35,hy:.3,tup:1.72,tc:.95,tl:1.45,ear:.3,jaw:1,mad:1,charge:.8}],[.8,{x:.2,y:.06,pit:-.4,len:1.1,nk:.36,hy:.3,tup:1.7,tc:1,tl:1.42,ear:.2,jaw:1,mad:1,charge:.6}],[1,{}]],t);q.x+=shake;q.fx=t>=go?1:0;return q;}
 // The ultra: he calls the lightning with his tail, it hits him, he chases his tail to load it and takes off; he comes down as a ball.
 if(st==='act'||st==='blow'){const t=fr/(n-1),q=pupKeys(st==='act'?PUP_ACT:PUP_BLOW,t);if(q.charge>.7)q.x+=S(fr*7)*.025;return q;}
 if(st==='hurt'){const R=[{x:-.4,y:.12,pit:.35,nk:.5,arc:-.4,fA:.9,hA:.4,ear:-.8,tup:-.2,g:0},{x:-.5,y:.3,pit:.7,nk:.6,roll:.35,fA:1,hA:.7,ear:-1,g:0,tup:0},{x:-.2,y:-.32,nk:-.6,arc:.8,ear:.9,tup:.2,tc:.4}][Math.min(2,Math.floor(fr/3))],k=fr%3;return{...mixPose(B,{...B,...R,jaw:.8},at([1.15,1,.5,.1],k)),hurt:1};}
 // Behind his own tail, flat on the floor.
 if(st==='guard')return{...mixPose(B,{...B,y:-.3,arc:.6,len:.84,nk:-.35,ear:1,tup:1.75,tc:1.3,tl:1.12,mad:1},at([.45,.8,1,1],fr)),x:fr>=3?-.25:0,hurt:fr>=3?1:0};
 if(st==='dash'){const k=S(fr*TAU/2);return{...B,...DASH,y:.05+k*.03,x:at([0,.25,.3,.1,0],fr),fA:at([.3,1.15,1.2,.6,.3],fr),fL:.58,hA:at([-.6,-1.35,-1.3,-.3,-.1],fr),len:at([1.1,1.32,1.28,1.05,1],fr),nk:-.12,tail:k*.2,ear:1,hy:.24};}
 if(st==='dizzy')return{...B,y:-.18,arc:.4,nk:-.05+s*.22,roll:c*.16,hy:.42+c*.3,tail:s*.7,tup:.1,tc:.9,ear:.5+s*.3,hurt:1};
 // One quick somersault on the way up, and all fours open to land.
 if(st==='jump')return{...B,g:0,pit:flow([.75,.35,-1,-3,-5,-6.2,-TAU-.12],fr),y:.1,arc:flow([-.4,.5,1.1,1.2,.8,.2,-.15],fr),len:flow([1.2,.95,.78,.74,.85,1,1.06],fr),nk:flow([.1,-.35,-.8,-.9,-.5,0,.1],fr),ex:flow([0,-.1,-.27,-.3,-.12,0,0],fr),fA:flow([-.6,.1,.5,.6,.6,.75,.85],fr),fL:flow([.5,.42,.34,.32,.4,.52,.55],fr),hA:flow([-.7,0,.6,.7,.5,-.1,-.35],fr),hL:flow([.72,.5,.35,.32,.4,.5,.52],fr),ear:flow([1,.85,.9,.8,.2,-.5,-.7],fr),tup:flow([-.5,-.4,-.6,-.6,-.1,.6,.85],fr),tc:flow([.2,-.6,-1.7,-1.9,-.6,.6,1],fr)};
 if(st==='fall')return{...B,g:0,pit:-.12+s*.05,y:.1,arc:-.15,len:1.06,nk:.1+c*.04,fA:.85+s*.16,fL:.55,hA:-.35-s*.16,hL:.52,fs:c*.14,hs:s*.14,ear:-.7+c*.25,tup:.85+c*.2,tc:1+s*.4,tail:s*.5};
 if(st==='crouch')return{...B,y:at([-.18,-.34,-.3],fr),arc:at([.2,.3,.24],fr),len:1.05,nk:at([-.1,-.2,-.16],fr),fA:.45,ear:at([.4,.8,.7],fr),tup:at([.5,.75,.68],fr),tail:at([.2,.6,-.6],fr),mad:1};
 if(st==='land')return{...B,y:at([-.36,-.26,-.06,0],fr),arc:at([.7,.5,.2,0.12],fr),len:at([.95,.98,1,1],fr),nk:at([-.35,-.15,.05,0.02],fr),fA:.3,ear:at([1,.2,-.4,0],fr),tup:at([-.1,.4,.7,0.5],fr),tc:at([.6,1.6,2,1.85],fr)};
 if(st==='turn')return{...B,yw:at([2.3,1.2,.4,0],fr),y:at([.12,.2,.05,0],fr),g:0,arc:.5,len:.9,fA:.3,hA:.3,tail:at([-.9,-.8,-.5,-0.2],fr),ear:.5};
 if(st==='launched')return{...B,g:0,air:1,y:.75,pit:(fr<3?.85:-.35)+S(fr/3*TAU)*.38,roll:(fr<3?.35:-.35)+C(fr/3*TAU)*.4,arc:-.3,fA:.9,hA:-.6,nk:.4,jaw:.8,ear:-.8,tup:.2,tc:.6,tail:S(fr/3*TAU-1)*.7,hurt:1};
 if(st==='down')return{...B,g:0,air:1,roll:PI*at([.75,.92,1,1.02],fr),y:at([-.1,-.28,-.26,-0.27],fr),arc:-.1,fA:.3,hA:-.2,fL:.4,hL:.4,fs:.2,hs:.25,nk:-.1,jaw:.5,ear:.3,tup:0,tc:.3,hurt:1};
 if(st==='getup')return{...B,g:at([0,0,.3,.8,1,1],fr),roll:PI*at([.95,.7,.35,.1,0,0],fr),y:at([-.26,-.1,.05,-.15,-.05,0],fr),arc:.4,ear:at([.3,.6,.8,-.4,.2,0],fr),tail:at([0,.4,.7,-.7,-.3,0],fr)};
 if(st==='hang')return{...B,g:0,air:1,pit:1.35+s*.06,y:.62,fA:1.42,fL:.8,hA:-.1+s*.3,hs:.3,nk:-.75,hy:.5,ear:.2+c*.2,tail:s*.6,tup:-.1,tc:.7,arc:-.2,len:1.1};
 if(st==='climb')return{...B,g:at([0,0,.2,.6,1,1,1],fr),pit:at([1.2,.95,.55,.2,.05,0,0],fr),y:at([.6,.6,.5,.2,-.15,0,0],fr),fA:at([1.4,1.3,1,.5,.2,.1,0.1],fr),fL:at([.7,.6,.55,.5,.5,.5,0.52],fr),hA:at([-.2,.6,.9,.5,.1,0,-0.02],fr),nk:at([-.6,-.4,-.2,0,0,0,0],fr),ear:at([.3,.7,.7,.2,-.3,0,0],fr),tup:at([-.1,.1,.4,.7,.9,.6,0.35],fr)};
 return B;}
function pup(b,c,q,st,p,streamer){const u=c.h/3.05,turn=q.turn||0,V=.5+turn+q.yw,cy=C(V),sy=S(V),cp=C(q.pit),sp=S(q.pit),cr=C(q.roll),sr=S(q.roll),HT=.74+q.y+(q.g<.5?.04:0);
 // Body space (x along the back, y up, z to the right) to the world, then to the sprite.
 const w3=(x,y,z)=>{const Y=y*cr-z*sr,Z=y*sr+z*cr,X=x*cp-Y*sp,T=x*sp+Y*cp;return[X*cy-Z*sy+q.x*C(turn),Math.max(q.air?-.3:.1,T+HT),X*sy+Z*cy+q.x*S(turn)];};
 const P=v=>[CX+v[0]*u-1,FEET-(v[1]*CP-v[2]*SP)*u,(v[2]*CP+v[1]*SP)*u],G=k=>{b.grp=k;};
 const cap=(a,z,r1,r2,m)=>b.cap(P(a),P(z),r1*u,r2*u,m),B=(a,z,r1,r2,m)=>cap(w3(...a),w3(...z),r1,r2,m),ball=(v,r,m,ry)=>b.ell(P(v),r*u,(ry||r)*u,m);
 const sk=c.skin,J={u},hip=[-.4*q.len,-.02-q.arc*.1,0],chest=[.34*q.len,-q.arc*.09,0],mid=[0,.03+q.arc*.17,0],fat=1/Math.sqrt(q.len);
 // Tail: ten links that thin out and a thundercloud at the end, his hammer.
 G(1);let a=[hip[0]-.2,hip[1]+.1,0],th=q.tup,ph=0;const L=.165*q.tl;for(let i=0;i<10;i++){const k=i/9,z=[a[0]-C(th)*C(ph)*L,a[1]+S(th)*L,a[2]+S(ph)*L];B(a,z,.21-k*.1,.2-k*.1,sk);a=z;th+=q.tc*.115;ph+=q.tail*.13;}
 const tip=w3(...a);J.tail=P(tip);G(2);ball(tip,.27,c.cloud);for(let i=0;i<6;i++){const d=th+i/6*TAU+.4;ball(w3(a[0]-C(d)*.2,a[1]+S(d)*.2,a[2]+(i%2?.1:-.06)),i%2?.17:.2,c.cloud);}
 B([a[0]+C(q.tup+q.tc)*.3,a[1]-S(q.tup+q.tc)*.3,a[2]],[a[0]+C(q.tup+q.tc)*.2,a[1]-S(q.tup+q.tc)*.2,a[2]],.16,.16,c.crest);
 // Legs: short, with round paws. On the floor the feet stay down; in the air they follow the body.
 let g=4;for(const[o,fore]of[[chest,1],[hip,0]])for(const s of[1,-1]){const an=(fore?q.fA:q.hA)+s*(fore?q.fs:q.hs),l=fore?q.fL:q.hL,h=[o[0]+(fore?.06:-.02),o[1]-.1,s*(fore?.22:.25)],H=w3(...h);let f=w3(h[0]+S(an)*l,h[1]-C(an)*l,h[2]+s*.05);
  if(q.g>0)f=lerp(f,[H[0]+S(an)*.42*cy,.12,H[2]+S(an)*.42*sy],q.g);if(!fore){G(g);ball(w3(h[0],h[1]+.03,s*.2),.25,sk);}G(g);cap(H,f,fore?.15:.17,.13,sk);const d=q.g>.5?[cy,0,sy]:norm(sub(w3(h[0]+S(an)*l+C(an)*.2,h[1]-C(an)*l+S(an)*.2,h[2]+s*.05),f));cap(f,add(f,d,.1),.145,.13,sk);
  if(s>0){b.grp=g;const t=P(add(f,d,.2));b.px(t[0]-1,t[1],RAMP[sk][0],g);}if(fore&&s>0)J.paw=P(f);if(!fore&&s>0)J.hind=P(f);g++;}
 // Round trunk with a light belly and a zigzag on the side.
 G(9);B(hip,mid,.36*fat,.36*fat,sk);B(mid,chest,.36*fat,.33*fat,sk);G(10);B([hip[0]+.1,hip[1]-.16,0],[chest[0]+.02,chest[1]-.13,0],.24*fat,.25*fat,c.belly);
 G(11);let o=null;for(let i=0;i<5;i++){const x=-.42+i*.17,z=w3(x*q.len,(i%2?.24:.08)+q.arc*.12*(1-Math.abs(x)*2),.3*fat);if(o)cap(o,z,.05,.05,c.crest);o=z;}
 if(c.saddle){G(12);B([mid[0]-.16,mid[1]+.12,0],[mid[0]+.12,mid[1]+.12,0],.3,.3,c.saddle);B([mid[0]-.02,mid[1]+.05,.36],[mid[0]-.02,mid[1]-.2,.36],.05,.05,'gold');}
 G(13);for(const[x,l]of[[-.32,.2],[-.08,.24]]){const y=x<-.2?hip[1]+.3:mid[1]+.3;B([x*q.len,y,0],[x*q.len-.14,y+l,0],.11,.03,c.crest);}
 // Head: as big as the body, turned a little to the viewer so his face is always seen.
 const cn=C(q.nk),sn=S(q.nk),ch=C(q.hy),sh=S(q.hy),R=.56,n0=[chest[0]+.3+q.ex,chest[1]+.42-Math.max(0,-q.nk)*.16,0],hd=(x,y,z)=>{const X=x*ch-z*sh,Z=x*sh+z*ch;return w3(n0[0]+X*cn-y*sn,n0[1]+X*sn+y*cn,Z);},HC=(a,z,r1,r2,m)=>cap(hd(...a),hd(...z),r1,r2,m);
 G(14);cap(w3(...chest),hd(-.1,-.2,0),.29,.27,sk);if(c.collar){G(15);const k=lerp(w3(...chest),hd(-.1,-.2,0),.62);cap(add(k,[-sy,0,cy],-.12),add(k,[-sy,0,cy],.12),.27,.27,c.collar);const bell=add(k,[cy,-.5,sy],.3);G(24);ball(bell,.1,'gold');}
 // Soft gills: they stand up when he falls and lie back when he runs.
 for(const s of[-1,1])for(let i=0;i<3;i++){G(18+i+(s>0?3:0));const e=q.ear,y=[.3,.08,-.14][i],l=[.54,.46,.34][i],up=[.62,.14,-.3][i]-e*[.62,.32,.04][i],root=[-.12-i*.04,y,s*.4],m=[-.12-l*(.42+e*.14),y+l*up*.7,s*(.62-e*.06)],t=[-.14-l*(.98+e*.3),y+l*up*1.15+l*.1,s*(.8-e*.14)];HC(root,m,.12,.135,sk);HC(m,t,.135,.05,c.crest);}
 G(17);const hc=hd(0,0,0);ball(hc,R,sk,R*.92);HC([.16,-.16,-.1],[.16,-.16,.1],.42,.42,sk);
 G(25);HC([.35,-.16,-.09],[.35,-.16,.09],.26,.26,c.belly);
 G(26);for(const[x,y,z,l]of[[.2,.45,.02,.15],[.04,.56,.06,.19],[-.16,.52,-.04,.17],[-.3,.42,0,.13]])b.ell(P(hd(x,y,z)),l*u,l*u,c.cloud);
 for(const s of[-1,1]){G(29+(s>0?1:0));HC([-.02,.36,s*.36],[-.1,.68,s*.5],.095,.035,c.hornM||'gold');}
 if(c.horn){G(27);HC([.4,.3,0],[.62,.56,0],.1,.03,c.horn);}
 // The face, dot by dot: big eyes with two lights, pink cheeks, a small nose and one fang.
 const zc=P(hc)[2],face=(x,y,z)=>{const v=P(hd(x,y,z));return v[2]>zc+u*.1?[Math.round(v[0]),Math.round(v[1])]:null;},up=sub(P(hd(0,1,0)),P(hc)),lie=Math.abs(up[0])>Math.abs(up[1])*1.2?up[0]>0?1:3:up[1]>0?2:0,dot=(v,i,j,m)=>{const x=[i,-j,-i,j][lie],y=[j,i,-j,-i][lie];for(const k of[17,25])b.px(v[0]+x,v[1]+y,m,k);},iris=c.eye,WH=[255,255,255];
 for(const s of[-1,1]){const e=face(.47,.06,s*.28);if(e){
   if(q.hurt)for(const[i,j]of s>0?[[1,-2],[0,-1],[-1,0],[0,1],[1,2]]:[[-1,-2],[0,-1],[1,0],[0,1],[-1,2]])dot(e,i,j,INK);
   else if(q.blink)for(const i of[-1,0,1])dot(e,i,1,INK);
   else{for(let j=-2;j<=2;j++)for(let i=-1;i<=1;i++)if(!(i&&j===-2&&q.mad))dot(e,i,j,INK);dot(e,-2,0,INK);dot(e,-2,-1,INK);dot(e,-2,1,INK);dot(e,-1,-1,WH);dot(e,0,-1,WH);dot(e,-1,-2,WH);dot(e,0,2,iris);dot(e,-1,1,iris);dot(e,1,1,WH);if(q.mad){for(const[i,j]of[[2*s,-2],[s,-2],[0,-3],[-s,-3]])dot(e,i,j,INK);}}}
  const k=face(.4,-.17,s*.42);if(k)for(const[i,j]of[[0,0],[1,0],[-1,0],[0,1],[1,1]])dot(k,i,j,RAMP[c.cheek||'pink'][2]);}
 const no=face(.6,-.12,0),mo=face(.56,-.28,0);if(no){dot(no,0,0,INK);dot(no,1,0,INK);}if(mo){if(q.jaw>.3){for(let j=0;j<(q.jaw>.7?3:2);j++)for(let i=-1;i<2;i++)dot(mo,i,j,j>1?RAMP.pink[2]:RAMP.crim[1]);dot(mo,1,0,WH);}else{dot(mo,-1,0,INK);dot(mo,0,1,INK);dot(mo,1,0,INK);dot(mo,2,0,INK);if(q.mad)dot(mo,1,1,WH);}}
 if(streamer){G(28);for(let i=0;i<8;i++){const t=i/8*TAU,z=(i+1)/8*TAU;HC([C(t)*.26,.52,S(t)*.26],[C(z)*.26,.52,S(z)*.26],.06,.06,'crown');if(i%2===0)HC([C(t)*.26,.52,S(t)*.26],[C(t)*.3,.76,S(t)*.3],.07,.025,'crown');}}
 J.mouth=P(hd(.72,-.2,0));J.head=P(hd(.3,.3,0));J.eye=P(hd(.47,.06,.28));J.pel=P(w3(...mid));J.hR=J.tail;return J;}
// v1.64 · The way the head, the tail or the hind legs came by is drawn behind him: it is measured from the poses just before.
function pupTrail(b,c,st,p,turn){const mv=PUP_HIT[PUP_OF[st]];if(!mv||p<.33||p>(mv.cut||(mv.sm==='tail'?.7:.52)))return;const N=14,back=.13,pts=[],J=['tail','head','hind'].includes(mv.sm)?mv.sm:'head';
 for(let i=0;i<=N;i++){const t=Math.max(.27,p-back*(1-i/N)),q={...pupPose(st,t,0,12),turn};pts.push(pup(new Dry(),c,q,st,t,false)[J]);}
 const w=J==='tail'?4.4:J==='head'?5.5:3.6,fade=clamp1((.72-p)/.16);for(let i=1;i<=N;i++){const k=i/N,a=pts[i-1],z=pts[i];if(Math.hypot(a[0]-z[0],a[1]-z[1])<.6)continue;b.cap([a[0],a[1],-900],[z[0],z[1],-900],Math.max(.6,(k-1/N)*w*fade),Math.max(.6,k*w*fade),'fx');if(k>.45)b.cap([a[0],a[1],-880],[z[0],z[1],-880],(k-.4)*w*.7*fade,(k-.35)*w*.7*fade,'fx3');}}
function pupLight(b,q,st,p,fr,J){const beat=fr*.9;
 if(q.aura){const[x,y]=J.pel;for(let i=0;i<7;i++){const a=i/7*TAU+fr*.8;zig(b,[x+C(a)*13+6,y+S(a)*10,J.pel[2]],a+.5,2,fr*3+i,.7);}if(q.sm==='head')for(let i=-3;i<=3;i++){const a=i/3*1.15,z=(i+1)/3*1.15,h=J.head;if(i<3)b.cap([h[0]+C(a)*13-2,h[1]+3+S(a)*14,h[2]+40],[h[0]+C(z)*13-2,h[1]+3+S(z)*14,h[2]+40],2.1-Math.abs(i+.5)*.4,2.1-Math.abs(i+.5)*.4,i%2?'fx2':'fx3');}}
 else if(q.fx&&q.sm==='head'&&p<.52){const h=J.head,A=J.pel,d=Math.atan2(h[1]+4-A[1],h[0]-A[0]),k=(p-.32)/.2;for(let i=-3;i<3;i++){const a=d+i/3*.9,z=d+(i+1)/3*.9,l=12+k*4,w=(1.9-Math.abs(i+.5)*.45)*(1.2-k*.6);b.cap([h[0]+C(a)*l,h[1]+4+S(a)*l,h[2]+40],[h[0]+C(z)*l,h[1]+4+S(z)*l,h[2]+40],w,w,i===0||i===-1?'fx3':'fx2');}}
 else if(q.fx&&q.sm&&p<.5)spark(b,J[q.sm]||J.head,1.6+(p-.32)*14,beat,6);
 if(q.charge>.05)spark(b,J.tail,1.2+q.charge*2.8+(fr%2)*.6,beat,6);else if(st==='idle'||st==='run')spark(b,J.tail,.9+(fr%3)*.3,beat,3);}
// The light of a turned strike leaves the hand the way the strike goes: what was drawn to the side is laid along that way.
const V0=.62;
// Waves, bolts and pages are laid along it; what has a shape of its own (rocks, stars, plants) only moves over.
function towards(cls,st,o,a){const k=Math.max(.45,C(a)),d=cls==='titan'?0:S(a)*.42;return{x:o[0],k,d,whole:cls==='titan'||cls==='esmeralda'&&/^k(1|2|5|6|9|11)$/.test(st)||st==='hit2'&&cls==='esmeralda'};}
// ---- Light: trails, orbs and sparks -------------------------------------
const SMEAR={kame:'cyan',ninja:'violet',titan:'ember',trueno:'yel',esmeralda:'jade',bushido:'white',guardian:'sky'};
const MARK={hand:'hR',handB:'hL',foot:'fL',footB:'fR',tip:'tip',tipB:'tipB',shield:'shield'};
class Dry{constructor(){this.grp=0;}cap(){}ell(){}tri(){}px(){}set(){}}
// v0.91 · On the impact frames the weapon, fist or foot leaves a streak in the class colour, behind the body.
function smear(b,c,cls,q,st,p){if(!q.fx||!q.from||q.sm===undefined)return;if(q.sm==='both'){for(const sm of cls==='titan'?['hand','handB']:['tip','tipB'])smear(b,c,cls,{...q,sm},st,p);return;}const mark=MARK[q.sm]||'hR',pts=[],N=q.arc||6,W2=q.thick||1,full=W2>1&&(mark==='tip'||mark==='tipB'),grip=mark==='tipB'?'hL':'hR';
 for(let i=0;i<=N;i++){const j=figure(new Dry(),c,cls,mixPose({...q.from,plant:q.plant,hip:q.hip,turn:q.turn},q,i/N),st,p,false),t=j[mark],h=full&&lerp(j[grip],t,1-(cls==='ninja'?.75:.3)*W2*(i/N)**1.5);if(t)pts.push([t[0],t[1],-900,h&&h[0],h&&h[1]]);}
 const from=p<.45?1:Math.floor(pts.length*.5);for(let i=from;i<pts.length;i++){const k=i/(pts.length-1),a=pts[i-1],z=pts[i];b.cap(a,z,.5+(k-1/N)*2.6,.5+k*2.6,'fx');
  // v1.44 · A written cut leaves a blade of light: wide where the edge is now, thin where it started, with a white border.
  if(full){const A=[a[3],a[4],-905],Z=[z[3],z[4],-905];b.tri(a,z,Z,'fx',k>.6?3:2);b.tri(a,Z,A,'fx',k>.6?3:2);if(k>.35)b.cap([a[0],a[1],-880],[z[0],z[1],-880],(k-.35)*1.7*W2,(k-.35)*1.7*W2,'fx3');}}}
function spark(b,pt,r,turn,n=5){b.ell([pt[0],pt[1],pt[2]+30],r,r,'fx2',2);for(let i=0;i<n;i++){const a=i/n*TAU+turn,x=pt[0]+C(a)*(r+3),y=pt[1]+S(a)*(r+3);b.cap([x,y,pt[2]+30],[x+C(a)*2,y+S(a)*2,pt[2]+30],.8,.6,'fx2');}}
function bolt(b,pt,len,seed){let[x,y]=pt;const z=pt[2]+30;for(let i=0;i<len;i++){const nx=x+3.2,ny=y+(i%2?-1:1)*(1.5+((i*3+seed)%4));b.cap([x,y,z],[nx,ny,z],1.1,1.1,'fx2');x=nx;y=ny;}}
function zig(b,pt,a,len,seed,w){let[x,y]=pt;const z=pt[2]+32;for(let i=0;i<len;i++){const o=(i%2?-1:1)*(1.4+Math.abs(i*3+seed)%3),nx=x+C(a)*4-S(a)*o,ny=y+S(a)*4+C(a)*o;b.cap([x,y,z],[nx,ny,z],w*1.5,w*1.4,'fx2');b.cap([x,y,z+4],[nx,ny,z+4],w*.6,w*.6,'fx3');x=nx;y=ny;}}
function light(b,c,cls,q,st,p,fr,J){const beat=fr*.9;
 if(c.creature){pupLight(b,q,st,p,fr,J);return;}
 if(st==='power'){const go=fr>=POWER_RELEASE[cls],mid=J.hR&&J.hL?lerp(J.hR,J.hL,.5):J.hR;
  if(cls==='kame')spark(b,go?[mid[0]+5,mid[1],mid[2]]:mid,go?Math.max(1.5,8-(fr-10)*.5):1.5+fr*.5,beat,6);
  if(cls==='ninja'&&!go)spark(b,J.hR,1.5+fr*.45,beat*1.6,6);
  if(cls==='trueno')spark(b,J.hR,go?4:1.5+fr*.35,beat,7);
  if(cls==='esmeralda'){spark(b,J.hR,go?5:2+fr*.3,beat,6);const o=J.book||J.hL;for(let i=0;i<3;i++){const a=beat*.4+i/3*TAU;b.ell([o[0]+C(a)*9,o[1]-4+S(a)*5,o[2]+30],1.3,1.3,'fx2',1);}}
  if(cls==='bushido'&&!go&&fr>7&&J.tip)spark(b,J.tip,1+(fr%3),beat,4);
  if(cls==='guardian'&&go&&fr<20&&J.tip)spark(b,J.tip,1.4,beat,4);return;}
 if(!STRIKES.has(st))return;
 // v1.49 · What the blows of the Titán do to the ground, and the rock he tears out of it.
 if(cls==='titan'){const k=clamp1((p-.32)/.42),go=p>=.32&&p<.76,last=/^k(8|9|1[01])$/.test(st),quake=st==='k3'||st==='k6'||last,h=J[MARK[q.sm]||'hR']||J.hR,z=h[2]+40;
  const rock=(x,y,r)=>{b.ell([x,y,z],r,r*.86,'stone');b.ell([x-r*.3,y-r*.25,z+3],r*.62,r*.5,'stone',3);b.ell([x+r*.4,y+r*.3,z+3],r*.45,r*.36,'stone',1);};
  if(st==='k9'&&p<.36&&p>.12){const m=lerp(J.hR,J.hL,.5);rock(m[0]+1,m[1]-8,13);for(let i=0;i<4;i++)rock(m[0]-14+i*9,m[1]+14+((fr*7+i*11)%26),1.6);}
  if(go){const x=(st==='k3'?J.fL[0]:h[0])+(last?6:2),n=last?9:6,near=!!b.aim,R=last?near?17:24:15;
   if(quake){for(let i=0;i<n;i++){const d=(i-(n-1)/2)/((n-1)/2),X=x+d*R*(.5+k*1.5),u=S(Math.min(1,k*1.2)*PI)*(last?22:13)*(1-Math.abs(d)*.5);rock(X,FEET-u-2,(last?3.4:2.5)*(1-k*.5));}
    for(const d of[-1,1]){let X=x,Y=FEET;for(let i=0;i<(last&&!near?5:3);i++){const a=X+d*(5+i),c2=FEET+(i%2?1:-2);b.cap([X,Y,z],[a,c2,z],1.3*(1-k*.6),1*(1-k*.6),i%2?'fire':'ember',i%2?4:3);X=a;Y=c2;}}}
   if(st==='k9')for(let i=0;i<9;i++){const a=i/9*TAU+1,d=6+k*26;rock(h[0]+8+C(a)*d,h[1]+S(a)*d*.8+k*k*14,5.5*(1-k*.7));}
   const star=(x,y,r)=>{for(let i=0;i<8;i++){const a=i/8*TAU+.2,l=r*(i%2?1:1.7);b.cap([x+C(a)*r*.5,y+S(a)*r*.5,z],[x+C(a)*l,y+S(a)*l,z],r*.2,.5,'gold',4);}b.ell([x,y,z+2],r*.5,r*.5,'fx3');};
   if(st==='k2'||st==='k5'){const e=J.lips||J.eye||h;if(q.fx)star(e[0]+(st==='k2'?9:12),e[1]+(st==='k2'?-7:9),6+k*8);}
   if(st==='k11'&&k<.8){const r=15*(1-k*.4);rock(h[0]+5,h[1],r);for(let i=-1;i<3;i++)b.cap([h[0]+5+r*.55,h[1]+i*r*.38-r*.1,z+16],[h[0]+5+r*.8,h[1]+i*r*.38-r*.1,z+16],r*.2,r*.2,'stone',2);b.cap([h[0]-r*.4,h[1]-r*.5,z+16],[h[0]+r*.3,h[1]-r*.1,z+16],.9,.7,'fire',4);}
   else if(q.fx&&st!=='k2'&&st!=='k5'&&(!quake||st==='k8'))star(h[0]+3,h[1],5+k*7);}
  return;}
 if(cls==='guardian'&&q.fx&&(q.sm==='handB'||q.sm==='shield')&&J.shield)spark(b,[J.shield[0]+7,J.shield[1],J.shield[2]],1.6+(fr%3)*.6,beat,8);
 // v1.49 · What the book of the Espíritu lets out with every blow: pages, a root, leaves, thorns, a vine and the last flower.
 if(cls==='esmeralda'&&p>=.3&&p<.75){const go=q.fx,k=clamp1((p-.32)/.4),h=J[MARK[q.sm]||'hR'],z=h[2]+34,W0=(x,y,a,r,m,t)=>{b.cap([x-C(a)*r,y-S(a)*r,z],[x,y,z],.4,r*.42,m,t);b.cap([x,y,z],[x+C(a)*r,y+S(a)*r,z],r*.42,.4,m,t);};
  if(go&&!/^k(8|9|1[01])$/.test(st))spark(b,h,2.6+(fr%2),beat,5);
  if(st==='k0'||st==='k3'||st==='attack')for(let i=0;i<7;i++){const x=h[0]+4+k*(16+i*3)+i%3*4,y=h[1]-10+i*3.4+S(i*2+fr)*3,a=i*.9+fr*.8;b.tri([x,y,z],[x+C(a)*6,y+S(a)*6,z],[x+C(a+1)*6,y+S(a+1)*6,z],'paper',4);b.cap([x,y,z+2],[x+C(a)*6,y+S(a)*6,z+2],.5,.5,'fx2');}
  if(st==='k1'||st==='hit2'){const x=h[0]+12,g=Math.min(1,k*3);for(const[o,l,t]of[[0,42,0],[9,26,.3],[-8,20,-.3]])for(let i=0;i<8;i++){const u=i/8,w=(1-u)*3.6+.5,X=x+o+S(u*4+o)*3+t*u*14;if(u<=g)b.cap([X,FEET-u*l*g,z],[x+o+S((u+.12)*4+o)*3+t*(u+.12)*14,FEET-(u+.12)*l*g,z],w,w*.8,i%3?c.mossy||'forest':'fx');}}
  if(st==='k2'||st==='k5')for(let i=0;i<11;i++){const a=i/11*TAU+fr*.7,r=20+k*16+i%3*5;W0((J.kR[0]+J.kL[0])/2+C(a)*r,(J.kR[1]+J.kL[1])/2-30+S(a)*r*.55,a+1.4,3.6,i%2?'fx':'fx2');}
  if(st==='k4'||st==='hitUp')for(let i=0;i<14;i++){const u=i/14,x=J.hL[0]+12+S(u*9+fr*.6)*7*(1-u*.4),y=FEET-u*(FEET-h[1]+8)*Math.min(1,k*3+.2);b.cap([x,y,z],[J.hL[0]+12+S((u+.07)*9+fr*.6)*7*(1-u*.4),y-(FEET-h[1]+8)/14*Math.min(1,k*3+.2),z],3-u*2,2.8-u*2,i%4?'forest':'fx');if(i%3===1)W0(x+(i%2?5:-5),y,i%2?-.4:3.5,3,'fx2');}
  if(st==='k6')for(let i=0;i<9;i++){const x=h[0]-12+i*5,y=FEET-(4+(i%3)*5)*Math.min(1,k*3);b.cap([x,FEET,z],[x+2,y,z],1.6,.4,i%2?'fx':'forest');}
  if(/^k(8|9|1[01])$/.test(st)&&go){const x=h[0]+10,y=h[1],R=7+k*9;if(st==='k9'){for(let i=0;i<14;i++){const a=-1.9+i/13*3.8,w=S(i/13*PI)*5.5;b.ell([x+4+C(a)*R*1.3,y+S(a)*R*1.5,z],w+.5,w+.5,'fx2',3);b.ell([x+3+C(a)*R*1.3,y+S(a)*R*1.5,z+2],w*.5+.3,w*.5+.3,'fx3');}}
   else if(st==='k11'){for(let i=0;i<5;i++){const a=-2.5+i*.55,X=x+16+C(a)*22,Y=FEET-4;for(let j=0;j<6;j++){const u=j/6,v=(j+1)/6;b.cap([X+(x+16-X)*u*u*.9,Y-u*46,z],[X+(x+16-X)*v*v*.9,Y-v*46,z],3.6-u*2.2,3.2-u*2.2,'bark',i%2?2:3);if(j%2)b.ell([X+(x+16-X)*u*u*.9+(i<3?-2:2),Y-u*46,z+2],2,1.6,'jade',3);}}}
   else{for(let i=0;i<7;i++){const a=i/7*TAU+fr*.15,X=x+6+C(a)*R,Y=y+S(a)*R;b.ell([X,Y,z],R*.42,R*.42,i%2?'fx':'fx2',3);b.ell([X-C(a)*R*.2,Y-S(a)*R*.2,z+2],R*.2,R*.2,'fx3');}b.ell([x+6,y,z+4],R*.4,R*.4,'gold',4);if(st==='k8')for(const d of[-1,1])b.tri([x-8,y,z+6],[x+2,y-11*d,z+6],[x+4,y-2*d,z+6],c.book,2);}}}
 // v1.49 · The slow blows of the Rayo and his last one let a discharge go; the quick ones only leave a spark.
 if(cls==='trueno'&&q.fx){const h=J[MARK[q.sm]||'hR'],n=GLOW[st]||1,heavy=st==='k3'||st==='k6';spark(b,h,2+n*.25,beat,5);if(n>7)for(const[a,l,w]of[[-.42,7,1.1],[0,10,1.7],[.42,7,1.1]])zig(b,h,a,l,fr*3+a*7,w);else if(heavy)for(const a of st==='k6'?[.5,1.1]:[-.28,.22])zig(b,h,a,7,fr*3+a*9,1.4);else bolt(b,h,3,fr*3);}
 if(cls==='ninja'&&q.fx&&st==='k8'){const h=J.hR,x=h[0]+4,y=(J.hR[1]+J.hL[1])/2;for(const d of[-1,1]){b.cap([x-9,y-15*d,h[2]+40],[x+3,y,h[2]+40],.5,2.2,'fx');b.cap([x+3,y,h[2]+40],[x+15,y+15*d,h[2]+40],2.2,.5,'fx');b.cap([x-7,y-12*d,h[2]+44],[x+13,y+12*d,h[2]+44],.6,.6,'fx3');}}
 // v1.47 · The hands of the Guerrero light up more with each blow, and the last one lets the light go in a wave.
 if(cls==='kame'){const n=GLOW[st]||0,go=q.fx,last=n>7;if(!n){if(q.fx&&st==='k12')spark(b,J.hR,5,beat,6);return;}
  if(!last)for(const h of[J.hR,J.hL])spark(b,h,.7+n*.32+(fr%2)*.3,beat,n>3?5:3);
  else if(!go&&p<.5)for(const h of[J.hR,J.hL])spark(b,h,3.6+(fr%2),beat,6);
  else if(go){const h=st==='k9'||st==='k10'?J.hR:lerp(J.hR,J.hL,.5),k=(p-.32)/.3;spark(b,[h[0]+4,h[1],h[2]],7-k*2,beat,8);for(let i=0;i<3;i++){const x=h[0]+7+i*5+k*7,r=7+i*4+k*3;for(let j=-4;j<4;j++){const a=j/4*1.05,e=(j+1)/4*1.05,w=1.7-Math.abs(j+.5)*.3;b.cap([x+C(a)*r*.5,h[1]+S(a)*r,h[2]+30],[x+C(e)*r*.5,h[1]+S(e)*r,h[2]+30],w,w,i===1?'fx3':'fx2');}}}}}
const GLOW={k0:1,k1:2,k2:3,k3:4,k4:5,k5:6,k6:7,k8:8,k9:8,k10:8,k11:8};
function character(cls,skin,look=0){const list=CHARS[cls]||CHARS.kame,base=list[((Math.floor(Number(skin)||0)%4)+4)%4],k=Math.floor(Number(look)||0),v=k>0&&LOOKS[base.id]?LOOKS[base.id][(k-1)%LOOKS[base.id].length]:null;return v?Object.assign({},base,v):base;}
function build(cls,skin=0,state='idle',frame=0,facing=1,streamer=false,look=0){
 const c=character(cls,skin,look),known=FRAMES[state]?state:'idle',[own,way]=known.split('@'),st=way?LEVEL(cls,own):own,n=FRAMES[st],fr=fineFrame(st,frame),p=fr/n,ramps={};
 ramps.fx=RAMP[c.aura||c.fxc||c.spark||SMEAR[cls]]||RAMP.glow;ramps.fx2=RAMP[c.spark||c.fxc||c.aura||'glow']||RAMP.glow;ramps.fx3=RAMP.white;
 if(streamer){const acc=c.belt||c.top;if(acc)ramps[acc]=RAMP.crown;}
 const q0=c.creature?pupPose(st,p,fr,n):pose(cls,st,p,fr,n),rest=c.creature?PUP:REST_OF[cls];
 // It comes back toward the side it looks at while the arm returns.
 if(way)q0.turn=TURNS[way]*(p>.8&&!HELD.test(own)?1-ease(clamp1((p-.8)/.2))*.6:1);
 // A tall fighter or a long weapon that pokes out of the box is moved, and then pulled in a little.
 let tx=0,ty=0,b=draw(0);
 for(let k=0;k<14;k++){const[x0,x1,y0,y1]=b.bb;if(x0>=2&&x1<=W-3&&y0>=2&&y1<=H-3)break;
  const loose=!!q0.hip||st==='down'||st==='launched'||!!c.creature;tx+=x0<2?2-x0:x1>W-3?W-3-x1:0;tx=Math.max(-14,Math.min(14,tx));if(loose)ty=Math.max(0,Math.min(12,ty+(y0<2?2-y0:0)));b=draw(k);}
 const img=b.out(facing<0,ramps);if(st==='power'||st==='act'||st==='blow')img.joints=anchors(b.J,b.tx,b.ty,q0.yaw||0);return img;
 function draw(k){const g=1-.07*k;let q=k&&!c.creature?mixPose(rest,q0,g):{...q0};if(k&&c.creature){q.x*=g;q.y*=g;q.tl=1+(q.tl-1)*g;}else if(k)for(const f of['hip','plant','low','fx','hurt','sm','yaw','turn','open','from','roll','run','air','sh','arc','thick','shd','shh','noSh','hilt','shb',...(q0.lean>3?['lean']:[])])if(f in q0)q[f]=f==='air'?q0.air*g*g:q0[f];
  const b=new Buf(.34);b.tx=tx;b.ty=ty;if(c.creature)pupTrail(b,c,st,p,q0.turn);else smear(b,c,cls,q,st,p);const J=c.creature?pup(b,c,q,st,p,streamer):figure(b,c,cls,q,st,p,streamer);b.aim=way?towards(cls,st,J[MARK[q.sm]]||J.hR||J.pel,V0+TURNS[way]):null;light(b,c,cls,q,st,p,Math.floor(fr),J);b.aim=null;b.J=J;return b;}}
// Where the hands, blade tip, book, hips and mouth ended up, measured from the feet: powers are born there.
function anchors(J,tx,ty,yaw){const o={yaw};for(const k of['hR','hL','tip','book','pel','mouth','tail','shield','lips','eye'])if(J[k])o[k]=[J[k][0]+tx-CX,J[k][1]+ty-FEET];return o;}
const rgb=(m,k)=>(RAMP[m]||RAMP.glow)[k],TONE_CSS=new Map();
function tone(m,k){const key=m+k;let v=TONE_CSS.get(key);if(!v){v=`rgb(${rgb(m,k).join(',')})`;TONE_CSS.set(key,v);}return v;}

    // The part of a drawing that has something on it, with one empty pixel around: a fifth of the memory of the whole box.
    function trim(img){let x0=W,x1=-1,y0=H,y1=-1;for(let y=0,i=3;y<H;y++)for(let x=0;x<W;x++,i+=4)if(img[i]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;y1=y;}
        if(x1<0)return{x:0,y:0,w:1,h:1,data:new Uint8ClampedArray(4),joints:img.joints};x0=Math.max(0,x0-1);y0=Math.max(0,y0-1);const w=Math.min(W-1,x1+1)-x0+1,h=Math.min(H-1,y1+1)-y0+1,data=new Uint8ClampedArray(w*h*4);
        for(let y=0;y<h;y++){const from=((y0+y)*W+x0)*4;data.set(img.subarray(from,from+w*4),y*w*4);}return{x:x0,y:y0,w,h,data,joints:img.joints};}
    return{W,H,CX,FEET,FRAMES,FINE,CHARS,LOOKS,POWER_RELEASE,character,build,trim,fineFrame,comboMove,comboStep,comboTail,ultraFrame,ultraStep,ultraHold,rgb,tone};
    }
    const PxArt=pixelArt();
    const PX_W=PxArt.W,PX_H=PxArt.H,PX_CX=PxArt.CX,PX_FEET=PxArt.FEET,PX_ART_HEIGHT=74;
    const PX_FRAMES=PxArt.FRAMES,PX_CLASSES=Object.freeze(['kame','ninja','titan','trueno','esmeralda','bushido','guardian']),PX_SKIN_COUNT=4;
    function pixelFighterKind(archetype){return PX_CLASSES.includes(archetype)?archetype:'kame';}
    function pxSkinIndex(skin){return((Math.floor(Number(skin)||0)%PX_SKIN_COUNT)+PX_SKIN_COUNT)%PX_SKIN_COUNT;}
    // v0.63 · Each fighter has 4 outfits (looks 1-4) besides its classic one (look 0).
    const PX_LOOK_COUNT=4;
    function pxLookIndex(look){const n=Math.floor(Number(look)||0);return n>=1&&n<=PX_LOOK_COUNT?n:0;}
    // Pure: returns the RGBA pixels of one frame (160×148). Used by the cache and the tests.
    function buildPixelFighter(archetype,state='idle',frame=0,facing=1,streamer=false,skin=0,look=0){
        return PxArt.build(pixelFighterKind(archetype),pxSkinIndex(skin),state,frame,facing<0?-1:1,!!streamer,pxLookIndex(look));
    }
    // v1.07 · Which strike a fighter draws on hit `step` of a combo of `last` hits.
    function pixelFighterCombo(archetype,skin=0,step=1,last=3,run=0){return PxArt.comboMove(pixelFighterKind(archetype),pxSkinIndex(skin),step,last,run);}
    // v1.44 · A strike that crosses to the other side of the rival, or jumps over it; null when it stays in place.
    function pixelFighterStep(archetype,state,frame=0,skin=0){return PxArt.comboStep(pixelFighterKind(archetype),state,frame,pxSkinIndex(skin));}
    // v1.64 · How many drawings per key one a strike shows. Zumbo turns his whole body in every blow, so he uses twice as many.
    function pixelFighterPace(archetype,skin=0){return PxArt.character(pixelFighterKind(archetype),pxSkinIndex(skin)).creature?3:1.5;}
    // How long (ms) a strike keeps its last drawings on screen: the sheathing of the pause and of the finisher.
    function pixelFighterTail(archetype,state){return PxArt.comboTail(pixelFighterKind(archetype),state);}
    // The drawing of an ultra while it gathers ('gather') or lands ('blow'), k 0-1; null for the classes without one of their own.
    function pixelUltraFrame(archetype,phase,k=0){return PxArt.ultraFrame(pixelFighterKind(archetype),phase,k);}
    function pixelUltraHold(archetype,q=0){return PxArt.ultraHold(pixelFighterKind(archetype),q);}
    function pixelUltraStep(archetype,k=0,q=null){return PxArt.ultraStep(pixelFighterKind(archetype),k,q);}
    function pixelFighterSkins(archetype){return PxArt.CHARS[pixelFighterKind(archetype)].map(c=>c.name);}
    // Outfit names of one fighter: index 0 is the classic look, 1-4 the outfits.
    function pixelFighterLooks(archetype,skin=0){const c=PxArt.CHARS[pixelFighterKind(archetype)][pxSkinIndex(skin)];return [c.name,...(PxArt.LOOKS[c.id]||[]).map(v=>v.n)];}
    const pixelFighterCache=new Map(),MAX_PIXEL_FIGHTER_FRAMES=1600;
    // v1.62 · The drawings a fighter is about to need are painted ahead in a background thread, so a new strike never stops the
    // fight. Nothing waits for it: where it cannot run, each drawing is painted when it is first shown, as before.
    const pixelReady=new Map(),pixelAsked=new Set(),MAX_PIXEL_READY=2400;let pixelWorker;
    function pixelPainter(){
        if(pixelWorker!==undefined)return pixelWorker;pixelWorker=null;
        if(typeof document==='undefined'||typeof Worker!=='function'||typeof Blob!=='function'||typeof URL==='undefined'||!URL.createObjectURL)return null;
        // The latest orders go first: they belong to what is on screen right now. `later` ones fill the free time.
        const job=(art,scene)=>{const now=[],later=[],A=art();let S=null;const next=()=>{const o=now.pop()||later.shift();if(!o)return;
            if(o.scene){S=S||scene();const {w,h,d,offsetX,offsetY,scale}=S[o.scene](...o.args);postMessage({key:o.key,img:{w,h,d,offsetX,offsetY,scale}},[d.buffer]);setTimeout(next,0);return;}const d=A.trim(A.build(...o.args));postMessage({key:o.key,d},[d.data.buffer]);setTimeout(next,0);};
            onmessage=e=>{const idle=!now.length&&!later.length;if(e.data.later)later.push(...e.data.list);else now.push(...e.data.list.reverse());if(idle)setTimeout(next,0);};};
        try{const url=URL.createObjectURL(new Blob(['('+job.toString()+')('+pixelArt.toString()+','+pixelScene.toString()+')'],{type:'text/javascript'}));
            const worker=new Worker(url);URL.revokeObjectURL(url);
            worker.onmessage=e=>{const {key,d,img}=e.data;if(img){if(!pxSceneCache.has(key))pxSceneReady.set(key,img);return;}pixelAsked.delete(key);if(pixelFighterCache.has(key))return;pixelReady.set(key,d);if(pixelReady.size>MAX_PIXEL_READY)pixelReady.delete(pixelReady.keys().next().value);};
            worker.onerror=()=>{pixelWorker=null;pixelAsked.clear();};pixelWorker=worker;
        }catch{pixelWorker=null;}
        return pixelWorker;
    }
    const pixelKey=(type,st,fr,f,streamer,sk,lk)=>`${type}|${st}|${fr}|${f}|${streamer?1:0}|${sk}|${lk}`;
    // Asks for a whole move, from the drawing on screen onwards. `fine` adds the in-between drawings.
    function pixelFighterAhead({archetype,state,frame=0,streamer=false,skin=0,look=0,fine=true,later=false}){
        const worker=PX_FRAMES[state]&&pixelPainter();if(!worker)return 0;
        const type=pixelFighterKind(archetype),sk=pxSkinIndex(skin),lk=pxLookIndex(look),k=fine?PxArt.FINE[state]||3:1,n=PX_FRAMES[state]*k,from=Math.floor(PxArt.fineFrame(state,frame)*k+1e-6),list=[];
        for(let i=0;i<n;i++){const fr=(from+i)%n/k,key=pixelKey(type,state,fr,1,streamer,sk,lk);
            if(pixelFighterCache.has(key)||pixelReady.has(key)||later&&pixelAsked.has(key))continue;pixelAsked.add(key);list.push({key,args:[type,sk,state,fr,1,!!streamer,lk]});}
        if(list.length)worker.postMessage({list,later});return list.length;
    }
    // Sprites are kept trimmed: `ox`,`oy` say where they go inside the 160×148 box, whose feet stand on (74,136).
    function blitPixels(ctx,sprite,x,y,z=1){ctx.drawImage(sprite,x+sprite.ox*z,y+sprite.oy*z,sprite.width*z,sprite.height*z);}
    function pixelFighterSprite(archetype,state='idle',frame=0,facing=1,streamer=false,skin=0,look=0){
        const type=pixelFighterKind(archetype),st=PX_FRAMES[state]?state:'idle',fr=PxArt.fineFrame(st,frame),f=facing<0?-1:1;
        const sk=pxSkinIndex(skin),lk=pxLookIndex(look),key=pixelKey(type,st,fr,f,streamer,sk,lk);
        // v1.07 · A sprite in use moves to the back of the line, so the cache drops the ones nobody draws any more.
        let sprite=pixelFighterCache.get(key);if(sprite){pixelFighterCache.delete(key);pixelFighterCache.set(key,sprite);return sprite;}
        if(typeof document==='undefined'||!document.createElement)return null;
        // v1.13 · The same drawing facing the other way is mirrored, not painted again: many looks at once stay cheap.
        const twin=pixelFighterCache.get(pixelKey(type,st,fr,-f,streamer,sk,lk));let d=twin?null:pixelReady.get(key);
        if(!twin&&!d){const from=typeof performance==='undefined'?0:performance.now();d=PxArt.trim(buildPixelFighter(type,st,fr,f,streamer,sk,lk));if(from)pixelInk+=performance.now()-from;}
        sprite=document.createElement('canvas');sprite.width=twin?twin.width:d.w;sprite.height=twin?twin.height:d.h;
        const g=sprite.getContext('2d');if(!g)return null;
        if(twin){sprite.ox=PX_W-twin.ox-twin.width;sprite.oy=twin.oy;sprite.joints=twin.joints;g.translate(twin.width,0);g.scale(-1,1);g.drawImage(twin,0,0);g.setTransform(1,0,0,1,0,0);}
        else{const data=g.createImageData(d.w,d.h);data.data.set(d.data);g.putImageData(data,0,0);sprite.ox=d.x;sprite.oy=d.y;sprite.joints=d.joints;pixelReady.delete(key);}
        pixelFighterCache.set(key,sprite);
        if(pixelFighterCache.size>MAX_PIXEL_FIGHTER_FRAMES)pixelFighterCache.delete(pixelFighterCache.keys().next().value);
        return sprite;
    }
    // Feet stand on (x,y). A fighter of average build is 74 art pixels tall and
    // keeps the height the old round fighters used: 3 radii, so r=17.5 gives
    // about 0.71 world units per pixel. Taller or shorter builds keep their size.
    function pixelFighterScale(r=17.5){return r*3/PX_ART_HEIGHT;}
    // v1.61 · Painting a drawing for the first time costs some milliseconds. In-between ones may take up to a quarter of the time;
    // past that, a slow phone or a full arena shows the key drawing before it, and nothing stops to wait.
    const PIXEL_INK={share:.25,most:6};let pixelInk=0,pixelInkAt=0;
    function pixelFighterFrame(kind,state,frame,streamer,skin,look){
        const st=PX_FRAMES[state]?state:'idle',fr=PxArt.fineFrame(st,frame),base=Math.floor(fr);if(fr===base||typeof performance==='undefined')return fr;
        const now=performance.now();pixelInk=Math.max(0,pixelInk-(now-pixelInkAt)*PIXEL_INK.share);pixelInkAt=now;
        const type=pixelFighterKind(kind),sk=pxSkinIndex(skin),lk=pxLookIndex(look),has=at=>{const key=pixelKey(type,st,at,1,streamer,sk,lk);return pixelFighterCache.has(key)||pixelReady.has(key);};
        if(has(fr))return fr;
        // On its way from the background: the closest drawing before it, if there is one, stands in for an instant.
        if(pixelAsked.has(pixelKey(type,st,fr,1,streamer,sk,lk))){const k=PxArt.FINE[st]||3;for(let i=Math.round(fr*k)-1;i>=base*k;i--)if(has(i/k))return i/k;}
        return pixelInk<PIXEL_INK.most?fr:base;
    }
    function drawPixelFighter(ctx,{x=0,y=0,r=17.5,archetype='kame',state='idle',frame=0,facing=1,streamer=false,skin=0,look=0}={}){
        // v1.61 · One sprite serves both sides: facing left it is mirrored around the feet. Before, the left one stood 11 art pixels
        // off its place, so the body jumped every time it turned around.
        const sprite=pixelFighterSprite(archetype,state,pixelFighterFrame(archetype,state,frame,streamer,skin,look),1,streamer,skin,look);if(!sprite)return false;
        const s=pixelFighterScale(r),smoothing=ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled=false;
        if(facing<0){ctx.save();ctx.translate(x,0);ctx.scale(-1,1);blitPixels(ctx,sprite,-PX_CX*s,y-PX_FEET*s,s);ctx.restore();}
        else blitPixels(ctx,sprite,x-PX_CX*s,y-PX_FEET*s,s);
        ctx.imageSmoothingEnabled=smoothing;
        return true;
    }
    // --- v1.23 · Powers ------------------------------------------------------
    // Every super and ultra is painted in the same pixels as the fighters and in the colour of whoever
    // throws it. Drawings are kept as small stamps, so a crowd of powers costs a few image copies.
    // `big` is the ultra of a 1v1: the same power, larger and with its own extra pieces.
    const PowerFx=(function(){
        const TAU=Math.PI*2,STAMPS=new Map(),MAX_STAMPS=700;
        const TONES=Object.freeze({kame:'cyan',ninja:'orange',titan:'stone',trueno:'yel',esmeralda:'green',bushido:'cyan',guardian:'sky'});
        const EFFECT_CLASS=Object.freeze({energyWave:'kame',spinOrb:'ninja',titanQuake:'titan',lightning:'trueno',thornVine:'esmeralda',katanaWave:'bushido',bladeSpin:'guardian'});
        const rnd=n=>{const v=Math.sin(n*127.1+31.7)*43758.5453;return v-Math.floor(v);};
        const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),col=(m,k)=>PxArt.tone(m,k);
        function tone(archetype,skin=0,look=0){
            const kind=pixelFighterKind(archetype),c=PxArt.character(kind,pxSkinIndex(skin),pxLookIndex(look));
            if(kind==='titan')return c.crackMat||'stone';
            if(kind==='ninja')return TONES.ninja;
            return c.aura||c.fxc||c.spark||TONES[kind];
        }
        const effectTone=ef=>ef.who?tone(ef.who.k,ef.who.s,ef.who.l):TONES[EFFECT_CLASS[ef.type]];
        // Joints of a power drawing in art pixels from the feet, facing right: hands, blade tip, book, hips.
        function joints(archetype,skin,look,frame){return pixelFighterSprite(archetype,'power',frame,1,false,skin,look)?.joints||null;}
        // A brush that paints whole pixels, and a stamp: a painted box that is kept and copied.
        const brush=(ctx,ox=0,oy=0)=>(c,x,y,w,h)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x)+ox,Math.round(y)+oy,Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));};
        // v1.97 · A stamp is filled in memory and handed over in one go, instead of hundreds of small orders to the canvas. Same pixels.
        const INKS=new Map(),inkOf=c=>{
            let v=INKS.get(c);if(v!==undefined)return v;
            const text=String(c),hex=/^#(?:([\da-f])([\da-f])([\da-f])|([\da-f]{2})([\da-f]{2})([\da-f]{2}))$/i.exec(text),rgb=/^rgb\((\d+), ?(\d+), ?(\d+)\)$/.exec(text);
            const n=rgb?[+rgb[1],+rgb[2],+rgb[3]].map(x=>Math.min(255,x)):hex&&(hex[4]?[hex[4],hex[5],hex[6]]:[hex[1]+hex[1],hex[2]+hex[2],hex[3]+hex[3]]).map(x=>parseInt(x,16));
            v=n?(0xff000000|n[2]<<16|n[1]<<8|n[0])>>>0:0;if(INKS.size>4000)INKS.clear();INKS.set(c,v);return v;};
        function paintStamp(g,W,H,ox,oy,paint){
            const slow=brush(g,ox,oy),image=g.createImageData&&g.putImageData?g.createImageData(W,H):null;if(!image?.data?.buffer)return paint(slow);
            const dots=new Uint32Array(image.data.buffer);let plain=true;
            paint((c,x,y,w,h)=>{
                if(plain){const ink=inkOf(c);if(ink){
                    const l=Math.round(x)+ox,t=Math.round(y)+oy,a=Math.max(0,l),z=Math.min(W,l+Math.max(1,Math.round(w))),end=Math.min(H,t+Math.max(1,Math.round(h)));
                    if(z>a)for(let row=Math.max(0,t);row<end;row++)dots.fill(ink,row*W+a,row*W+z);return;}
                    // A see-through colour needs the canvas itself: what is done so far goes in and the rest follows there.
                    plain=false;g.putImageData(image,0,0);}
                slow(c,x,y,w,h);});
            if(plain)g.putImageData(image,0,0);
        }
        // dir mirrors the stamp; dirY (-1 up, 1 down) turns it so that its "forward" points that way.
        function stamp(ctx,key,[x0,y0,x1,y1],paint,x,y,s,dir=1,dirY=0){
            let sprite=STAMPS.get(key);
            if(!sprite&&typeof document!=='undefined'&&document.createElement){
                sprite=document.createElement('canvas');sprite.width=x1-x0;sprite.height=y1-y0;
                const g=sprite.getContext('2d');if(g)paintStamp(g,x1-x0,y1-y0,-x0,-y0,paint);else sprite=null;
                if(sprite){STAMPS.set(key,sprite);if(STAMPS.size>MAX_STAMPS)STAMPS.delete(STAMPS.keys().next().value);}
            }
            const ax=dirY?0:dir<0?-1:1,ay=dirY,bx=dirY?1:0,by=dirY?0:1;
            if(sprite){
                const smoothing=ctx.imageSmoothingEnabled;ctx.save();ctx.imageSmoothingEnabled=false;
                ctx.transform(ax*s,ay*s,bx*s,by*s,x,y);ctx.drawImage(sprite,x0,y0);ctx.restore();ctx.imageSmoothingEnabled=smoothing;return;
            }
            // Without a document (tests, workers) the same pixels go straight to the context.
            paint((c,px,py,w,h)=>{
                px=Math.round(px);py=Math.round(py);w=Math.max(1,Math.round(w));h=Math.max(1,Math.round(h));
                const X=[x+(ax*px+bx*py)*s,x+(ax*(px+w)+bx*(py+h))*s],Y=[y+(ay*px+by*py)*s,y+(ay*(px+w)+by*(py+h))*s];
                ctx.fillStyle=c;ctx.fillRect(Math.min(...X),Math.min(...Y),Math.abs(X[1]-X[0]),Math.abs(Y[1]-Y[0]));
            });
        }
        // ---- Pieces -----------------------------------------------------------
        function disc(g,c,x,y,r){r=Math.max(1,r);for(let j=-Math.floor(r);j<=r;j++){const w=Math.sqrt(Math.max(0,r*r-j*j));g(c,x-w,y+j,w*2+1,1);}}
        function line(g,c,x0,y0,x1,y1,w=1){const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));for(let i=0;i<=n;i++)g(c,x0+(x1-x0)*i/n-(w-1)/2,y0+(y1-y0)*i/n-(w-1)/2,w,w);}
        function gleam(g,x,y,l,c='#fff'){g(c,x-l,y,l*2+1,1);g(c,x,y-l,1,l*2+1);if(l>5){g(c,x-l*.4,y-1,l*.8+1,3);g(c,x-1,y-l*.4,3,l*.8+1);}}
        function energyBall(g,m,x,y,r,seed,sparks=6){
            disc(g,col(m,2),x,y,r+2);disc(g,col(m,3),x,y,r);disc(g,'#fff',x,y,r*.55);
            for(let i=0;i<sparks;i++){const a=rnd(i+seed)*TAU,d=(r+18)*(1-rnd(i*2+seed)*.8);g(col(m,4),x+Math.cos(a)*d,y+Math.sin(a)*d,2,2);}
        }
        function spiralOrb(g,m,x,y,r,turn,arms=3){
            disc(g,col(m,2),x,y,r+1);disc(g,col(m,3),x,y,r-1);disc(g,col('gold',4),x,y,r*.45);
            const n=Math.round(22+r);
            for(let q=0;q<arms;q++)for(let i=0;i<n;i++){const z=turn+q*TAU/arms+i*2/n,d=r*(i/n)*1.35,w=r>18?2:1;g(i>n*.75?col(m,3):'#fff',x+Math.cos(z)*d,y+Math.sin(z)*d,w,w);}
        }
        // Four long blades of wind around the ultra orb.
        function windBlades(g,m,x,y,r,turn){
            for(let q=0;q<4;q++)for(let i=0;i<30;i++){const u=i/30,z=turn+q*TAU/4+u*.75,d=r*(.95+u*1.15),w=(1-u)*r*.34+1;g(i%30>22?col(m,3):'#fff',x+Math.cos(z)*d-w/2,y+Math.sin(z)*d-w/2,w,w);}
            for(let i=0;i<64;i++){const z=i/64*TAU;if((i+Math.round(turn*4))%8<5)g(col(m,4),x+Math.cos(z)*r*1.75,y+Math.sin(z)*r*.5,2,2);}
        }
        function spike(g,m,edge,x,y,h,w,sd){for(let j=0;j<h;j++){const k=(1-j/h)*w+1,o=j*.12*sd;g(col(m,j>h*.6?3:2),x-k+o,y-j,k*2,1);g(col(m,1),x+o,y-j,k,1);if(edge&&j%3)g(col(edge,3),x-k+o+(sd>0?0:k*2-2),y-j,2,1);}}
        function vine(g,m,x,y,h,q,sway,thick=5){
            for(let j=0;j<h;j++){const w=thick*(1-j/h*.75),o=Math.sin(j*.16+q*2+sway)*5;
                g(col(m,1),x+o-w/2-1,y-j,w+2,1);g(col(m,j%9<5?3:2),x+o-w/2,y-j,w,1);
                if(j%11===4)g(col(m,4),x+o+(j%22<11?w/2:-w/2-4),y-j-1,4,2);}
        }
        function flower(g,m,x,y,r){for(let i=0;i<5;i++){const a=i/5*TAU-Math.PI/2;disc(g,col(m,i%2?4:3),x+Math.cos(a)*r,y+Math.sin(a)*r,r*.7);}disc(g,col('gold',4),x,y,r*.55);}
        function pages(g,m,x,y,time,count,wide,tall){for(let i=0;i<count;i++){const t=(time+i/count)%1,a=t*4+i*2.4,d=6+t*wide,px=x+Math.cos(a)*d*.8,py=y-t*tall;g(col(m,4),px,py,3,1);g(col(m,3),px+1,py-1,1,4);}}
        function runeRing(g,m,x,y,rx,ry,turn,part=0){const n=Math.round(rx*2.1);for(let i=0;i<n;i++){const a=i/n*TAU,s=Math.sin(a);if(part&&(s<0)!==(part<0))continue;g(col(m,(i+turn)%6<3?3:2),x+Math.cos(a)*rx,y+s*ry,2,1);}}
        // A crescent of light seen from the side: wide in the middle, sharp at both ends.
        // Two crescents that lean to opposite sides and cross in the middle.
        function crossCut(g,m,x,y,H,thick,k=0,core=true){for(const lean of[-.62,.62])for(let j=-H;j<=H;j++){const u=1-(j/H)**2,o=x+u*24*H/34+j*lean,w=u*thick*(1-k*.35);if(w<.5)continue;
            g(col(m,1),o-w-6*u,y+j,w+6*u,1);g(col(m,2),o-w,y+j,w,1);g(col(m,3),o-w*.7,y+j,w*.7,1);if(core)g('#fff',o-w*.32,y+j,Math.max(1,w*.32),1);}}
        // The trail of a blade that turns around the body: a flat ring, fading behind its head.
        function bladeTrail(g,m,x,y,rx,ry,head,length,thick,back,tilt=0){
            const n=Math.round(length*rx*.8);
            for(let i=0;i<n;i++){const z=head-length*i/n,s=Math.sin(z);if((s<0)!==back)continue;const w=1-i/n,c=Math.cos(z);
                for(let q=0;q<thick*w;q++)g(q<thick*.12&&w>.7?'#fff':col(m,q<thick*.3?4:q<thick*.62?3:2),x+c*(rx-q),y+s*(ry-q*.35)+q*.25+c*tilt,2,1);}
        }
        // Flames of energy around the whole body; only the ultra has them.
        function aura(g,m,seed,strength=1){
            for(const[k,scale]of[[1,1],[2,.8],[3,.55]])for(let x=-34;x<=34;x+=2){
                const u=1-(x/36)**2,h=(4+100*u*u)*scale*strength*(.72+.28*Math.sin(x*.55+seed*1.57+k)+.22*rnd(x+seed*7+k));
                g(col(m,k),x*scale,-h,2,h+2);}
            for(let i=0;i<14;i++)g(col(m,4),(rnd(i+seed)-.5)*92,-((rnd(i*3)+seed/4)%1)*118,2,3);
        }
        // Zigzag from (x,y) to the sky; each bolt has a dark sleeve, a body and a white thread.
        function boltPath(x,seed,length,step=16,wide=24){const p=[x];for(let i=1;i<length/step;i++)p.push(x+(rnd(i+seed)-.5)*wide);p.push(x);return p;}
        function boltLines(g,m,path,y,step,w){for(const[c,k]of[[col(m,2),w+4],[col(m,4),w],['#fff',Math.max(1,w*.4)]])for(let i=1;i<path.length;i++)line(g,c,path[i-1],y+(i-1)*step,path[i],y+i*step,k);}
        // ---- v1.47 · Shapes with a name ------------------------------------------
        // Heads and masks in flat facets, seen from the side and looking right, in a box of 100 around (0,0). `c` gives the
        // colours (the same head is painted in light inside a ray), `dir` mirrors it.
        function poly(g,color,x,y,s,dir,p){let y0=1e9,y1=-1e9;for(let i=1;i<p.length;i+=2){y0=Math.min(y0,p[i]);y1=Math.max(y1,p[i]);}
            for(let j=Math.floor(y0*s);j<=y1*s;j++){const v=(j+.5)/s,X=[];for(let i=0;i<p.length;i+=2){const a=p[i],b=p[i+1],e=p[(i+2)%p.length],f=p[(i+3)%p.length];if((b<=v)!==(f<=v))X.push(a+(v-b)/(f-b)*(e-a));}X.sort((a,b)=>a-b);
                for(let i=0;i+1<X.length;i+=2){const l=X[i]*s,w=(X[i+1]-X[i])*s;g(color,dir>0?x+l:x-l-w,y+j,w+.6,1);}}}
        const HEADS={
            dragon:[['mane',1,[-14,-30,-62,-42,-40,-20,-70,-8,-40,4,-64,26,-34,20,-42,48,-6,28]],['mane',2,[-14,-24,-48,-32,-32,-14,-52,-4,-30,6,-46,20,-24,18,-28,34,-4,22]],['horn',2,[4,-28,-6,-52,-34,-72,-16,-48,-10,-26]],['horn',3,[-8,-26,-24,-46,-54,-56,-32,-40,-20,-20]],
                ['skin',0,[-32,-20,-8,-36,14,-32,26,-22,46,-28,62,-18,64,-4,46,4,16,8,-8,24,-32,18]],['skin',0,[-12,16,12,10,30,24,56,24,52,37,20,42,-10,34]],['mouth',0,[8,8,46,2,50,26,28,26]],
                ['skin',2,[-30,-18,-8,-33,13,-29,25,-19,46,-25,60,-16,61,-6,45,1,15,5,-9,20,-30,15]],['skin',3,[-8,-33,13,-29,25,-19,46,-25,58,-17,40,-14,20,-9,-4,-18]],['skin',2,[-9,18,12,13,29,27,53,27,49,34,20,38,-8,31]],
                ['white',4,[56,-4,54,12,49,-1]],['white',4,[42,1,38,12,35,2]],['white',4,[28,3,26,11,22,4]],['white',4,[50,27,47,16,43,27]],['white',4,[36,26,34,18,30,25]],['eye',4,[4,-20,22,-13,6,-9]],['white',4,[10,-17,16,-14,11,-12]],['horn',3,[-2,34,-8,62,8,40,14,54,20,38]]],
            wolf:[['mane',1,[-14,-32,-50,-30,-42,-14,-66,4,-46,12,-60,34,-36,30,-42,54,-14,40,4,48,8,20]],['mane',2,[-10,-26,-38,-22,-32,-6,-50,8,-34,14,-42,30,-22,26,-24,42,2,30]],['skin',1,[-26,-24,-26,-62,-2,-32]],
                ['skin',0,[-36,-14,-18,-32,8,-34,24,-22,52,-14,62,-5,60,6,30,8,14,12,-10,20,-36,14]],['mouth',0,[10,9,36,5,46,28,26,24]],['skin',2,[-34,-12,-16,-30,8,-32,24,-20,52,-12,60,-4,58,3,30,5,14,9,-10,17,-34,12]],
                ['skin',3,[-10,-28,2,-66,18,-26]],['skin',1,[-3,-32,3,-54,11,-28]],['skin',3,[-10,-29,8,-31,24,-19,50,-11,30,-8,8,-14]],['skin',2,[-9,18,14,14,26,25,48,31,42,38,16,37,-6,30]],['skin',4,[-26,2,-8,4,20,3,0,14,-20,12]],
                ['white',4,[56,3,52,17,47,4]],['white',4,[41,5,38,13,34,5]],['white',4,[27,6,25,13,21,8]],['white',4,[44,31,43,18,38,30]],['white',4,[31,27,30,19,26,25]],['eye',4,[8,-18,25,-11,10,-8]],['mouth',0,[52,-13,62,-5,54,-3]]],
            fox:[['mane',2,[-28,-16,-58,4,-38,8,-52,30,-26,24,-30,42,-6,30,6,14]],['mane',3,[-24,-12,-44,4,-30,8,-38,24,-18,20,-18,32,0,24,4,10]],['skin',1,[-28,-18,-38,-70,-4,-28]],['mark',2,[-24,-24,-33,-58,-12,-28]],
                ['skin',1,[-32,-10,-16,-28,8,-28,28,-11,64,2,62,9,28,13,2,22,-28,16]],['skin',4,[-30,-9,-15,-26,8,-26,27,-9,61,3,59,7,27,11,1,19,-27,14]],['skin',4,[-8,-24,2,-72,20,-18]],['mark',2,[-2,-28,4,-58,13,-22]],['skin',3,[-24,6,2,8,27,8,1,19,-27,14]],
                ['skin',3,[6,20,26,15,48,17,40,25,12,29]],['mark',3,[6,-13,28,-4,8,-3]],['eye',4,[9,-11,22,-6,10,-5]],['mark',2,[-10,-24,0,-25,2,-10]],['mark',2,[-24,0,-4,4,-24,6]],['mark',2,[-20,8,0,9,-20,13]],['mouth',0,[55,0,64,3,57,6]]],
            falcon:[['skin',1,[-8,-6,-26,-48,-62,-80,-52,-52,-74,-50,-54,-32,-68,-20,-30,2]],['skin',2,[-46,10,-84,22,-68,27,-78,38,-40,22]],['skin',2,[-52,16,-20,-9,14,-15,36,-17,44,-4,20,13,-20,18]],['skin',4,[-20,16,-8,2,20,2,36,-2,20,13]],
                ['skin',3,[4,-4,10,-58,-10,-98,-18,-64,-36,-66,-28,-38,-44,-24,-14,8]],['skin',4,[2,-8,4,-54,-9,-84,-12,-56,-24,-54,-18,-32,-28,-20]],['skin',1,[14,-15,26,-18,30,-8,20,-6]],['horn',3,[38,-15,56,-5,48,5,39,-3]],['eye',4,[28,-13,37,-10,29,-7]],['horn',2,[0,14,12,28,22,26,10,12]],['horn',2,[-12,16,0,32,10,31,0,14]]],
            tengu:[['mane',0,[-20,-34,4,-54,30,-36,26,-18,-20,20,-30,40,-52,28,-46,-6]],['mane',2,[-16,-34,2,-48,18,-38,-8,-24,-30,14,-44,20,-40,-4]],['skin',0,[-28,-31,11,-38,25,-14,20,22,0,41,-24,30,-36,0]],['skin',2,[-26,-29,10,-36,22,-14,18,20,0,38,-22,28,-34,0]],['skin',3,[-10,-32,10,-36,22,-14,6,-6,-16,-10]],
                ['skin',0,[12,-15,78,-11,82,-1,74,7,12,9]],['skin',3,[13,-12,76,-8,79,-3,13,-2]],['skin',2,[13,-2,79,-3,73,4,13,6]],['mane',0,[-6,-28,26,-19,22,-13,-8,-19]],['eye',4,[2,-16,19,-11,4,-6]],['mouth',0,[10,-13,14,-11,10,-9]],['white',4,[-6,9,26,11,36,26,12,19,-10,22]],['mouth',0,[2,19,18,20,14,27,2,26]],['white',3,[-14,24,0,27,16,25,8,62,-4,42,-16,54]],['mane',0,[-4,-50,16,-54,14,-38,-4,-37]],['mark',3,[-6,-39,16,-42,16,-38,-6,-35]]],
            fist:[['skin',0,[-78,-20,-26,-26,-26,-31,20,-36,36,-30,40,28,26,36,-22,32,-26,26,-78,22]],['skin',2,[-76,-17,-24,-23,-24,-28,20,-33,33,-27,37,26,25,33,-21,29,-24,23,-76,19]],['skin',3,[-76,-17,-24,-23,-24,-28,20,-33,33,-27,34,-14,-24,-10,-76,-7]],['skin',0,[2,-17,35,-17,35,-14,2,-14]],['skin',0,[2,0,36,0,36,3,2,3]],['skin',0,[4,16,37,16,37,19,4,19]],['skin',0,[-20,2,14,-3,26,8,22,23,-18,24]],['skin',4,[-17,5,13,0,22,9,19,19,-16,20]],['mark',2,[-46,-22,-36,-23,-36,24,-46,23]]]
        };
        // What every material is made of, by fighter. In `light` the head keeps its drawing and takes the tone of the aura.
        const HEAD_MATS={dragon:{mane:'gold',horn:'gold',skin:'cyan',eye:'gold'},wolf:{mane:'steelD',skin:'wolf',eye:'gold'},fox:{mane:'white',skin:'white',mark:'crim',eye:'gold'},falcon:{skin:'steel',horn:'gold',eye:'gold'},tengu:{mane:'black',skin:'crim',mark:'gold',eye:'gold'},fist:{skin:'stone',mark:'gold'}};
        function head(g,c,name,x,y,s,dir=1,light=null){for(const[mat,k,p]of HEADS[name]){
            const color=mat==='mouth'?light?c(light,1):'#1a0710':mat==='white'?'#fff':light?(mat==='eye'||k===4?'#fff':c(light,Math.min(4,k+(mat==='mane'?1:0)+(k?1:1)))):c(HEAD_MATS[name][mat]||'white',k);
            poly(g,color,x,y,s,dir,p);}}
        function star(g,m,x,y,r,turn=0,core=1){for(const[n,l,o,k]of[[4,1.5,0,3],[4,1.05,Math.PI/4,2],[4,1.25,0,4]])for(let i=0;i<n;i++){const a=i/n*TAU+o+turn;for(let d=0;d<r*l;d+=1.5){const w=(1-d/(r*l))*r*(k===4?.2:.42)+1;g(k===4?'#fff':col(m,k),x+Math.cos(a)*d-w/2,y+Math.sin(a)*d-w/2,w,w);}}
            disc(g,col(m,4),x,y,r*.5*core);disc(g,'#fff',x,y,r*.34*core);}
        // What goes at the head of the Guerrero's ray: Kai a dragon, Mara a star, Bruno a fist, Lobo a wolf.
        const RAY_HEAD=['dragon','star','fist','wolf'],ORB_SPIRIT=['storm','fox','falcon','tengu'];
        function rayHead(g,m,skin,x,y,r,dir=1,turn=0){const k=RAY_HEAD[skin];if(k==='star')star(g,m,x,y,r*.86,turn);else head(g,col,k,x,y,r/52,dir,m);}
        function shockRing(g,m,x,y,r,w){const n=Math.ceil(r*2.4);for(let i=0;i<n;i++){const a=i/n*TAU;g(i%5?col(m,3):'#fff',x+Math.cos(a)*r-w/2,y+Math.sin(a)*r-w/2,w,w);}}
        // An explosion that opens (k 0-1) as a ball, breaks into pieces and leaves a ring.
        function blast(g,m,x,y,R,k,seed=0){const r=R*Math.sin(clamp(k*1.25)*Math.PI*.5),hole=clamp((k-.45)/.55);
            if(hole<1)for(let i=0;i<13;i++){const a=i/13*TAU+rnd(i+seed),d=r*(.35+rnd(i+3)*.4)*(1+hole*.6),q=r*(.42+rnd(i+9)*.16)*(1-hole);disc(g,col(m,1),x+Math.cos(a)*d,y+Math.sin(a)*d,q+2);disc(g,col(m,2),x+Math.cos(a)*d,y+Math.sin(a)*d,q);disc(g,col(m,i%2?3:4),x+Math.cos(a)*d*.86,y+Math.sin(a)*d*.86,q*.66);}
            if(hole<.7)disc(g,'#fff',x,y,r*.5*(1-hole*1.3));
            shockRing(g,m,x,y,R*(.35+k*.95),Math.max(1,R*.06*(1-k)));for(let i=0;i<22;i++){const a=rnd(i+seed)*TAU,d=R*(.2+k*(.7+rnd(i+5)*.8)),z=Math.max(1,R*.09*(1-k)*(1+rnd(i)));g(i%3?col(m,4):'#fff',x+Math.cos(a)*d,y+Math.sin(a)*d,z,z);}}
        // ---- Charging and releasing, tied to the hands, blade or book -----------
        // `fr` is the power drawing (0-23) and `beat` a small counter that makes sparks move.
        function body(g,cls,J,m,fr,beat,big,back){
            const p=fr/24,go=fr>=PxArt.POWER_RELEASE[cls],hand=J.hR||J.mouth||[14,-40],left=J.hL||hand,grow=big?1.6:1;
            if(back){
                if(big)aura(g,m,beat%8,go?clamp((24-fr)/8,.3):clamp(.45+p*1.5,.45,1));
                if(cls==='esmeralda'&&p>.08&&p<.92){const k=clamp((p-.08)/.15);runeRing(g,m,0,-1,34*k*grow,6*k*grow,beat);if(big)runeRing(g,m,0,-1,42*k,9*k,-beat+600);}
                if(cls==='guardian'&&go&&fr<16&&J.pel)turnTrail(g,m,J,hand,fr,true);
                return;
            }
            // v1.47 · Two lights, one in each hand, that he presses into a single one in front of his chest.
            if(cls==='kame'&&!go){const mx=(hand[0]+left[0])/2,my=(hand[1]+left[1])/2,near=Math.hypot(hand[0]-left[0],hand[1]-left[1])<17;
                if(!near)for(const h of[hand,left]){energyBall(g,m,h[0],h[1],(3+fr*.7+beat%2)*grow,beat,5);line(g,col(m,4),h[0],h[1],mx+(rnd(beat+h[0])-.5)*6,my+(rnd(beat+3)-.5)*8,1);}
                else{const q=clamp((fr-5)/4),r=(13-q*4+beat%2)*grow;for(let i=0;i<16;i++){const a=rnd(i+3)*TAU,d=(1-((beat/8+rnd(i))%1))*34*grow+r;g(col(m,i%2?3:4),mx+Math.cos(a)*d,my+Math.sin(a)*d,3,2);}energyBall(g,m,mx,my,r,beat,10);disc(g,'#fff',mx,my,r*(.55+q*.3));}}
            // A shadow of his own holds the sphere with him while it grows.
            if(cls==='ninja'&&!go&&p>.08){const r=(2+p*22)*grow;for(let i=0;i<10;i++){const a=beat*.8+i*.63,d=r*1.5+rnd(i+beat)*7;g(col('violet',i%2?2:3),hand[0]+4+Math.cos(a)*d,hand[1]-2+Math.sin(a)*d*.7,3,2);}spiralOrb(g,m,hand[0]+4,hand[1]-2,r,beat*1.1);}
            if(cls==='titan'&&!go)for(let i=0;i<(big?18:9);i++){const t=(rnd(i)+beat/8)%1,x=(rnd(i+4)-.5)*(big?110:70),s=2+Math.round(rnd(i+8)*3);g(col('stone',1),x-1,-t*46-1,s+2,s+2);g(col('stone',i%3?2:3),x,-t*46,s,s);}
            if(cls==='trueno'&&!go){
                for(let i=0;i<(big?9:5);i++){const a=rnd(i+beat*3)*TAU,d=13*grow;line(g,col(m,4),hand[0],hand[1],hand[0]+Math.cos(a)*d,hand[1]+Math.sin(a)*d);}
                disc(g,col(m,3),hand[0],hand[1],(1+p*9)*grow);disc(g,'#fff',hand[0],hand[1],(p*6)*grow);
                if(fr>7&&!big)boltLines(g,m,boltPath(hand[0],beat*3+fr,180,16,fr===8?10:22).slice(),hand[1]-192,16,fr===8?1:fr===9?7:5);else if(p>.2){let a=hand[0],b=hand[1];for(let i=0;i<9;i++){const a2=a+(rnd(i+beat)-.5)*18,b2=b-14;line(g,col(m,3),a,b,a2,b2,big?4:2);if(big)line(g,'#fff',a,b,a2,b2,1);a=a2;b=b2;}}
            }
            if(cls==='esmeralda'&&p>.05&&p<.95){const k=clamp((p-.05)/.2)*(p>.8?(.95-p)/.15:1),o=J.book||left;pages(g,m,o[0],o[1],beat/16,big?20:10,24*grow,46*grow);disc(g,col(m,2),hand[0],hand[1]-6,6*k*grow);disc(g,col(m,4),hand[0],hand[1]-6,3.4*k*grow);}
            // Silence, one flash as long as the stage, and the click of the scabbard.
            if(cls==='bushido'&&J.tip&&!go){
                if(fr===7)gleam(g,J.tip[0],J.tip[1],5*grow);
                if(fr===8||fr===9){const w=(fr===8?5:2)*grow,y=J.tip[1]+3;g(col(m,3),-96*grow,y-w,200*grow,w*2);g('#fff',-108*grow,y-w*.5,224*grow,w);gleam(g,J.tip[0],J.tip[1],(fr===8?26:12)*grow);}
            }
            if(cls==='guardian'){
                if(!go&&J.tip)gleam(g,J.tip[0],J.tip[1],(2+fr)*grow,fr>2?'#fff':col(m,4));
                if(go&&fr<16&&J.pel)turnTrail(g,m,J,hand,fr,false);
            }
        }
        // The sword of the súper opens a wider circle with every turn.
        function turnTrail(g,m,J,hand,fr,back){const t=J.tip||hand,k=clamp((fr-6)/9),cy=t[1]+(J.pel[1]-26-t[1])*.75;bladeTrail(g,m,J.pel[0],cy,44+k*32,9+k*7,(J.yaw||0)+1.15,Math.min(4.4,(fr-5)*1.2),6+k*6,back);}
        // The fighter as a shadow: only the outline of his drawing, in dark violet, with two points of light for eyes.
        const SHADES=new Map();
        function shadeOf(who,state,at){const frame=PxArt.fineFrame(state,at),key=`${who.k}|${who.s}|${who.l||0}|${state}|${frame}`;let cv=SHADES.get(key);if(cv)return cv;if(typeof document==='undefined')return null;const sp=pixelFighterSprite(who.k,state,frame,1,false,who.s,who.l||0);if(!sp)return null;
            cv=document.createElement('canvas');cv.width=PX_W;cv.height=PX_H;const x=cv.getContext('2d');blitPixels(x,sp,0,0);x.globalCompositeOperation='source-atop';x.globalAlpha=.86;x.fillStyle='#2a1150';x.fillRect(0,0,PX_W,PX_H);x.globalAlpha=1;x.globalCompositeOperation='destination-over';x.fillStyle='#a77fd8';
            const ed=document.createElement('canvas');ed.width=PX_W;ed.height=PX_H;const y=ed.getContext('2d');for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]])blitPixels(y,sp,a,b);y.globalCompositeOperation='source-in';y.fillStyle='#8d5fd0';y.fillRect(0,0,PX_W,PX_H);x.drawImage(ed,0,0);
            SHADES.set(key,cv);if(SHADES.size>160)SHADES.delete(SHADES.keys().next().value);return cv;}
        function shadowBody(ctx,who,x,y,s,dir,state,frame,alpha=1){const cv=shadeOf(who,state,frame);if(!cv)return;const a=ctx.globalAlpha,sm=ctx.imageSmoothingEnabled;ctx.save();ctx.globalAlpha=a*alpha;ctx.imageSmoothingEnabled=false;ctx.translate(x,y);ctx.scale(dir<0?-s:s,s);ctx.drawImage(cv,-PX_CX,-PX_FEET);ctx.restore();ctx.imageSmoothingEnabled=sm;}
        // v1.47 · A shadow of the Shinobi repeats each of his strikes an instant later, half a step behind him.
        // v1.49 · What a combo leaves on whoever receives it, painted over his body. `n` is the hit (1-8) and `age` its ticks.
        // Rayo: more electricity with each hit, and the eighth sets it off. Espíritu: a seal that is drawn piece by piece and lit.
        function drawMark(ctx,{x,y,r=17.5,archetype,skin=0,look=0,n=1,last=8,age=0}){
            const k=pixelFighterKind(archetype);if(k!=='trueno'&&k!=='esmeralda'||n<1||age>26)return false;
            const m=tone(archetype,skin,look),s=pixelFighterScale(r),beat=age>>1,end=n>=last,fade=age>18?1:0,cy=y-32*s;
            if(k==='esmeralda'){stamp(ctx,`ms|${m}|${Math.min(8,n)}|${beat}|${end?1:0}`,[-96,-96,96,96],g=>{
                const q=age/26,R=end?40+q*34:40,full=TAU*Math.min(1,n/last),N=Math.round(R*5);
                for(const[r,w,t]of[[1,2,3],[.84,1.4,2]])for(let i=0;i<N;i++){const a=i/N*TAU;if(a>full||fade&&i%3)continue;if(end&&(i+beat)%7>5)continue;g(end&&t===3?'#fff':col(m,i%9<6?t+1:t),Math.cos(a-1.57)*R*r-w/2,Math.sin(a-1.57)*R*r-w/2,w+1,w+1);}
                for(let i=0;i<Math.min(n,8);i++){const a=i/8*TAU-1.2,x=Math.cos(a)*R*.92,y=Math.sin(a)*R*.92;disc(g,col(m,1),x,y,4);disc(g,i===n-1||end?'#fff':col(m,4),x,y,2.6);}
                for(let i=0;i<8;i++)if(i+2<n||end){const a=i/8*TAU-1.2,b=a+TAU*3/8;line(g,col(m,2),Math.cos(a)*R*.84,Math.sin(a)*R*.84,Math.cos(b)*R*.84,Math.sin(b)*R*.84,1);}
                if(end){const f=1-q;for(let i=0;i<9;i++){const a=i/9*TAU+q*.8,d=12+q*44;disc(g,col(m,2),Math.cos(a)*d,Math.sin(a)*d,11*f+1);disc(g,col(m,i%2?3:4),Math.cos(a)*d*.94,Math.sin(a)*d*.94,8.5*f+.5);}if(q<.4){disc(g,col('gold',4),0,0,20*(1-q*2));disc(g,'#fff',0,0,13*(1-q*2));}for(let i=0;i<18;i++){const a=rnd(i)*TAU,d=20+q*70*(.5+rnd(i+3)*.5);g(i%3?col(m,4):'#fff',Math.cos(a)*d,Math.sin(a)*d,4*f+1,2.4*f+1);}}},x,cy,s);return true;}
            stamp(ctx,`mk|${m}|${Math.min(8,n)}|${beat}|${end?1:0}`,[-100,-90,100,70],g=>{
                if(end){const q=age/26;if(q<.8)for(let i=0;i<15;i++){const a=i/15*TAU+rnd(i),d=18+q*78*(.6+rnd(i+4)*.6);let px=Math.cos(a)*d*.3,py=Math.sin(a)*d*.3;for(let j=1;j<6;j++){const e=d*(.3+j*.14),o=(j%2?1:-1)*6,X=Math.cos(a)*e-Math.sin(a)*o,Y=Math.sin(a)*e+Math.cos(a)*o;line(g,col(m,2),px,py,X,Y,5*(1-q)+1);line(g,i%2?'#fff':col(m,4),px,py,X,Y,2.4*(1-q)+.6);px=X;py=Y;}}if(q<.3){disc(g,col(m,4),0,0,32*(1-q*2));disc(g,'#fff',0,0,24*(1-q*2));}shockRing(g,m,0,0,20+q*70,Math.max(1,4*(1-q)));return;}
                for(let i=0;i<n+1;i++){const v=i*7+(beat>>1)*3;if(fade&&i%2)continue;let px=(rnd(v)-.5)*30,py=(rnd(v+2)-.5)*62;const d=px<0?-1:1;for(let j=0;j<4;j++){const X=px+(rnd(v+j+5)-.35)*11*d,Y=py+(rnd(v+j+9)-.5)*15;line(g,col(m,2),px,py,X,Y,3);line(g,j%2?'#fff':col(m,4),px,py,X,Y,1.4);px=X;py=Y;}}},x,cy,s);
            return true;}
        function drawEcho(ctx,{x,y,r=17.5,archetype,skin=0,look=0,state,frame:at=0,facing=1,way=null}){
            const frame=Math.floor(at);
            if(pixelFighterKind(archetype)==='trueno'&&way!=null&&frame>3&&frame<10){
                // The Rayo leaves the zigzag of his way and a spark where he was.
                const s=pixelFighterScale(r),k=(frame-4)/6,m=tone(archetype,skin,look),n=Math.max(4,Math.round(Math.abs(way)/s/11));for(const[c,w]of[[col(m,2),4],[col(m,3),2.6],['#fff',1.2]]){ctx.fillStyle=c;let px=0,py=0;for(let i=0;i<=n;i++){const X=way/s*i/n,Y=(i===0||i===n?0:(i%2?-1:1)*(8+rnd(i+frame)*9)*(1-k*.4))-34,z=w*(1-k*.75);if(i){const t=Math.ceil(Math.max(Math.abs(X-px),Math.abs(Y-py)));for(let j=0;j<t;j++)ctx.fillRect(x+(px+(X-px)*j/t)*s-z*s/2,y+(py+(Y-py)*j/t)*s-z*s/2,z*s,z*s);}px=X;py=Y;}}
                stamp(ctx,`te|${m}|${frame}`,[-30,-40,30,30],g=>{const R=9-k*5;disc(g,col(m,2),0,0,R*.6);disc(g,'#fff',0,0,R*.35);for(let i=0;i<7;i++){const a=i/7*TAU+frame,d=R+rnd(i+frame)*14;line(g,col(m,i%2?3:4),Math.cos(a)*R*.5,Math.sin(a)*R*.5,Math.cos(a+.2)*d,Math.sin(a+.2)*d,1);}},x+way,y-34*s,s);return true;}
            if(pixelFighterKind(archetype)!=='ninja'||frame<5||!/^(k\d|hit|air|attack)/.test(state))return false;
            shadowBody(ctx,{k:archetype,s:skin,l:look},x-facing*r*.7,y,pixelFighterScale(r),facing,state,frame-3,Math.min(.8,(12-frame)*.2));return true;}
        const BODY_BOX=[-110,-190,110,16];
        // Called twice by the fighter painter: behind the body (layer 'back') and over it ('front').
        function drawBody(ctx,layer,{x,y,r=17.5,archetype,skin=0,look=0,frame=0,facing=1,big=false,time=0}){
            const cls=pixelFighterKind(archetype),fr=clamp(Math.floor(frame),0,23),back=layer==='back';
            if(back&&cls==='ninja'&&fr>1&&fr<PxArt.POWER_RELEASE.ninja){const d=facing<0?-1:1,k=clamp((fr-1)/3);shadowBody(ctx,{k:archetype,s:skin,l:look},x+d*(62-k*14)*pixelFighterScale(r),y,pixelFighterScale(r),-d,'power',Math.min(7,fr),k*.8);return;}
            if(back&&!big&&cls!=='esmeralda'&&cls!=='guardian')return;
            const go=fr>=PxArt.POWER_RELEASE[cls];
            if(!back&&go&&cls!=='esmeralda'&&cls!=='guardian')return;
            const J=joints(archetype,skin,look,Math.min(23.5,frame));if(!J)return;
            // A crowd shares its charge drawings: same tone and same hands, same stamp. Only the ultra keeps all 16 beats.
            const beat=Math.floor(time/50),m=tone(archetype,skin,look),still=big?beat%16:cls==='guardian'&&go?0:cls==='esmeralda'?beat%8*2:beat%4*2;
            const pose=[J.hR,J.hL,J.tip,J.book,J.mouth,J.pel].map(q=>q?Math.round(q[0])+','+Math.round(q[1]):'').join(';')+(J.yaw?J.yaw.toFixed(2):'');
            stamp(ctx,`b|${cls}|${m}|${pose}|${layer}|${fr}|${still}|${big?1:0}`,BODY_BOX,g=>body(g,cls,J,m,fr,still,big,back),x,y,pixelFighterScale(r),facing<0?-1:1);
        }
        // ---- What leaves the body --------------------------------------------
        function draw(ctx,ef,bounds,fx,fy,time,host,prey=null){
            if(ef.big)return; // drawUltraWorld paints it
            const m=effectTone(ef),big=!!ef.big,s=pixelFighterScale(17.5),progress=clamp(ef.timer/ef.maxTimer),age=Math.max(0,Math.floor(ef.maxTimer-ef.timer)),beat=Math.floor(time/50)%8,B=big?1:0;
            if(ef.type==='energyWave'){
                // v1.47 · A thread of light at first; then the ray opens all at once, with a head that has a shape, and it ends
                // in an explosion at the far side.
                const dir=ef.dir===-1?-1:1,dirY=ef.dirY||0,wide=clamp((age-4)/4),end0=clamp((36-age)/5),fade=Math.ceil(end0*4)/4,A=age<4?3+age%2:(8+34*wide)*fade,L=128,W=64; // a tile holds two waves
                const pos=dirY?ef.y:ef.x,sign=dirY||dir,low=dirY?bounds.top:bounds.left,high=dirY?bounds.bottom:bounds.right,step=L*s,skin=pxSkinIndex(ef.who?.s||0);
                const edge=Math.max(0,(sign>0?high-pos:pos-low)-14*s),far=age<4||age>=12?edge+40*s:Math.min(edge,edge*clamp((age-3)/9)+30*s),at=(d,k=0)=>dirY?[ef.x+k,ef.y+d*sign]:[ef.x+d*sign,ef.y-6+k];
                // Tiles that start before the camera are skipped, and the last one stops at the head.
                const skip=Math.max(0,Math.floor(((sign>0?low-pos:pos-high)-step)/step)),lift=dirY?0:-6,qa=Math.round(A);
                const paint=(g,n=L,first=false)=>{for(let a=0;a<n;a+=2){
                    const w=A*(first?clamp(a/26+.55):1)+Math.sin(a/W*TAU-beat/8*TAU)*A*.16,q=Math.sin(a/W*TAU*.5-beat/8*TAU)*A*.8;
                    if(A<6){g(col(m,2),a,-w-1,2,w*2+2);g('#fff',a,-w*.5,2,w);continue;}
                    g(col(m,1),a,-w-5,2,w*2+10);g(col(m,2),a,-w-3,2,w*2+6);g(col(m,3),a,-w*.86,2,w*1.72);g(col(m,4),a,-w*.66,2,w*1.32);g('#fff',a,-w*.42,2,w*.84);
                    if((a+beat*4)%16<6)g('#fff',a,(a%4?q:-q),2,2);}};
                if(A>1)for(let i=skip;i*step<far;i++){const n=Math.min(8,Math.max(1,Math.ceil((far-i*step)/step*8))),[tx,ty]=at(i*step);stamp(ctx,`k|${m}|${beat}|${qa}|${n}|${i?1:0}`,[0,-60,L,60],g=>paint(g,n*L/8,!i),tx,dirY?ty:ef.y+lift,s,dir,dirY);}
                if(skip<2&&A>1)stamp(ctx,`kb|${m}|${beat}|${qa}`,[-80,-80,80,80],g=>{const r=Math.max(5,A*.95);disc(g,col(m,1),4,0,r+4);energyBall(g,m,4,0,r,beat*5,8);},ef.x,ef.y+lift,s,dir,dirY);
                if(age>=4&&far<edge&&fade>0){const[hx,hy]=at(far+18*s);stamp(ctx,`kh|${m}|${skin}|${beat>>1}`,[-90,-90,90,90],g=>rayHead(g,m,skin,-6,beat%2,60,1,beat*.12),hx,hy,s,dir,dirY);}
                if(age>=12){const k=clamp((age-12)/23),f=Math.floor(k*10),[hx,hy]=at(edge);stamp(ctx,`kx|${m}|${f}`,[-110,-110,110,110],g=>blast(g,m,0,0,72,f/10),hx,hy,s*1.15,dir,dirY);}
            }else if(ef.type==='spinOrb'){
                // v1.47 · He runs low with the sphere scraping the floor, leaves it turning on the rival, a shadow of his own comes
                // back through it, and it bursts.
                const dir=host&&host.facing<0?-1:1,hold=prey&&age>=4,X=hold?prey.x:fx,Y=hold?prey.y-(prey.z||0)+(prey.fallDrop||0)-6:fy+(age<3?14*s:0),pop=clamp((age-22)/10),turn=age%12,r=Math.round(15+Math.min(10,Math.max(0,age-3)));
                const floorY=(host?host.y-(host.z||0)+(host.fallDrop||0):ef.y)+16,run=fx-ef.x;
                if(age<12&&Math.abs(run)>6){const f=age>>1,n=Math.min(12,Math.ceil(Math.abs(run)/9));for(let i=0;i<n;i++){const k=i/n,h=(rnd(i+f*7)*16+3)*(1-f/7);stamp(ctx,`ns|${m}|${i%4}|${f}`,[-14,-30,14,6],g=>{for(let j=0;j<7;j++){const a=-Math.PI*(.15+rnd(j+i%4*9)*.7),d=(4+f*3)*(.5+rnd(j+3+i%4)),z=f>3?1:2;g(j%3?col(m,j%2?3:4):'#fff',Math.cos(a)*d-dir*f,Math.sin(a)*d+f*f*.4,z,z);}g('#fff',-6,0,12-f,1);g(col(m,3),-8,1,15-f,1);},ef.x+run*k,floorY-h*.15,s,dir);}}
                if(pop<=0)stamp(ctx,`n|${m}|${r}|${turn}`,[-80,-80,80,80],g=>{disc(g,col(m,1),0,0,r+3);spiralOrb(g,m,0,0,r,turn/12*TAU,4);windBlades(g,m,0,0,r*.8,turn/12*TAU);},X,Y,s,dir);
                else{const f=Math.min(9,Math.floor(pop*10));stamp(ctx,`nb|${m}|${f}`,[-110,-110,110,110],g=>{blast(g,m,0,0,50,f/10,4);for(let q=0;q<5;q++)for(let i=0;i<26;i++){const u=i/26,a=q/5*TAU+u*1.4+f*.25,d=(20+f*6)*(.5+u),w=(1-u)*6*(1-f/10)+1;g(i%6?'#fff':col(m,4),Math.cos(a)*d,Math.sin(a)*d,w,w);}},X,Y,s,dir);}
                if(hold&&ef.who&&age>=11&&age<21){const k=(age-11)/9,x0=X+dir*(78-156*k)*s;for(const[o,al]of[[22,.25],[11,.45],[0,.85]])shadowBody(ctx,ef.who,x0+dir*o*s,Math.min(floorY+1.5,Y+26),s,-dir,'dash',1+(age>>1)%2,al);
                    if(age>13&&age<19)stamp(ctx,`nc|${m}|${age-13}`,[-70,-20,70,20],g=>{const w=1-(age-14)/5;for(let i=-64;i<=64;i++){const z=(1-Math.abs(i)/64)*7*w;g(col(m,3),i,-z+i*.12,1,z*2);g('#fff',i,-z*.4+i*.12,1,Math.max(1,z*.8));}},X,Y,s,dir);}
            }else if(ef.type==='lightning'){
                // v1.49 · The current runs along the floor from his feet to the rival and climbs; then a thread marks the place and
                // three bolts fall, each bigger, after whoever has been hit.
                const T=256,step=T*s,X=prey&&age>=4?prey.x:ef.x,floorY=ef.y+16,from=ef.who&&ef.cx!=null?ef.cx:null,first=Math.max(0,Math.floor((ef.y-bounds.bottom)/step)),last=Math.ceil((floorY-bounds.top)/step),third=ef.maxTimer-15;
                if(from!=null&&age<9&&Math.abs(ef.x-from)>30){const run=(ef.x-from)*clamp((age+2)/4),sg=Math.sign(run),n=Math.ceil(Math.abs(run)/(32*s));for(let i=0;i<n;i++)stamp(ctx,`lf|${m}|${(i+age)%6}|${age>5?1:0}`,[-2,-20,36,6],g=>{let px=0,py=0;for(let j=1;j<=4;j++){const nx=j*8,ny=j===4?0:-rnd(j+(i+age)%6*5)*13;line(g,col(m,2),px,py,nx,ny,age>5?2:5);line(g,j%2?'#fff':col(m,4),px,py,nx,ny,age>5?1:2);px=nx;py=ny;}},from+sg*i*32*s,floorY,s,sg);}
                for(const[i,at,life,w,o]of[[0,2,5,2,-13],[1,third-6,6,5,11],[2,third,12,12,0]]){const q=age-at;if(q<-3||q>=life)continue;const x=X+o*s;
                    for(let t=first;t<last;t++){const v=(t*5+(q>>1)*3+i)%8,z=q<0?0:q<life*.4?w:Math.max(1,Math.round(w*(1-(q-life*.4)/(life*.6))));stamp(ctx,`l|${m}|${v}|${z}`,[-30,-T,30,1],g=>z?boltLines(g,m,boltPath(0,v*13+1,T,16,z>8?34:24),-T,16,z):line(g,'#fff',0,-T,0,0,1),x,floorY-t*step,s);}
                    if(q>=0&&first===0){const f=q>>1;stamp(ctx,`lb|${m}|${i}|${f}`,[-110,-90,110,30],g=>{const k=q/life,R=[12,20,44][i];if(i===2){disc(g,col(m,2),0,-4,R*(1-k)+3);disc(g,col(m,3),0,-4,R*(1-k)*.8);disc(g,'#fff',0,-4,R*(1-k)*.55);for(let j=0;j<26;j++){const a=-Math.PI*rnd(j),d=R*(.4+k*1.7)*(.5+rnd(j+3)*.7),z=Math.max(1,4*(1-k));g(j%3?col(m,4):'#fff',Math.cos(a)*d,Math.sin(a)*d*.9,z,z);}ringEye(g,col(m,3),0,2,R*(.6+k*1.4),R*(.12+k*.25),3);}
                        for(let j=0;j<4+i*3;j++){const a=(rnd(j+f)-.5)*R*3.2,h=rnd(j*5+f)*R*.8;line(g,col(m,2),0,0,a*.5,-h,3);line(g,col(m,4),a*.5,-h,a,-h*.2,2);}if(i<2)disc(g,'#fff',0,-2,R*.4*(1-k)+1);},x,floorY,s);}}
            }else if(ef.type==='titanQuake'){
                // v1.49 · A crater with burning cracks where he falls, spikes in a row towards the rival, each one higher, and the hands
                // of the colossus, that come out of the ground and close on him. In the arena it goes to both sides.
                const step=Math.floor(age/2),k=step*2/ef.maxTimer,kin=ef.who?KIN[pxSkinIndex(ef.who.s)]:null,hot=kin?kin.hot:m!=='stone'?m:null,rock=kin?kin.m==='stoneD'?'stone':kin.m:'stone',tx=prey&&age>=4?prey.x:ef.tx,aim=kin&&tx!=null&&Math.abs((ef.tx??tx)-ef.x)<190?Math.sign((ef.tx??tx)-ef.x)||1:0,L=aim?Math.max(6,Math.round(Math.abs(ef.tx-ef.x)/s/10)):0;
                stamp(ctx,`t|${rock}|${hot}|${step}|${L}`,[-240,-150,240,18],g=>{
                    const fade=clamp((k-.72)/.28),open=clamp(k*4);
                    if(kin){for(const[z,c,t]of[[1,'stoneD',0],[.8,'black',1]])for(let j=-9;j<=9;j++){const w=Math.sqrt(Math.max(0,1-(j/9)**2))*46*open*z;g(col(c,t),-w,3+j*z,w*2,1);}
                        for(let i=0;i<9;i++){let a=(i/9)*TAU+.3,x=0,y=3;for(let j=0;j<5;j++){const l=(6+j*3)*open,nx=x+Math.cos(a+(rnd(i*5+j)-.5)*.9)*l*1.7,ny=y+Math.sin(a+(rnd(i*5+j)-.5)*.9)*l*.42;line(g,col(hot,k<.6?3:2),x,y,nx,ny,(1-fade)*3-j*.3+.5);if(k<.5)line(g,col(hot,4),x,y,nx,ny,1);x=nx;y=ny;}}}
                    const row=(sd,n,gap,h0,h1)=>{for(let i=0;i<n;i++){const t=k*3.4-i*(2/n);if(t<=0||t>1.7)continue;const up=Math.min(1,t*4),h=(h0+(h1-h0)*i/(n-1))*up*(1-clamp((t-1.1)/.6)**2),x=sd*(26+i*gap);if(h<2)continue;for(const[o,z]of[[-7,.55],[7,.62],[0,1]])spike(g,rock,hot,x+o*sd,5+(i%2)*2,h*z,(3+h*.1)*Math.max(.6,z),sd);}};
                    if(aim){const gap=(L*10-20)/6;row(1,8,gap,16,big?112:74);row(-1,3,14,16,9);}
                    else for(const sd of[1,-1])row(sd,11,15,20,40);
                    for(let i=0;i<30;i++){const t=k*(.8+rnd(i+30)*.6),y=4-t*150*rnd(i+9)+t*t*105,sz=1+Math.round(rnd(i+2)*4);if(y>10)continue;const x=(rnd(i)-.5)*(aim?170:360)*(.45+t*.7);g(col(rock,1),x-1,y-1,sz+2,sz+2);g(col(i%4||!hot?rock:hot,3),x,y,sz,sz);}
                    if(k<.14)for(let i=0;i<14;i++){const a=-Math.PI*i/13;line(g,'#fff',Math.cos(a)*18,2+Math.sin(a)*10,Math.cos(a)*(40+k*260),2+Math.sin(a)*(26+k*160),2);}
                },ef.x,ef.y,s,aim||1);
                if(aim&&tx!=null&&k>.16){const f=step,L2=prey&&age>=4?Math.round(Math.max(0,ef.y-17.5-(prey.y-(prey.z||0)))/s/6)*6:0;stamp(ctx,`th|${rock}|${hot}|${f}|${L2}`,[-90,-230,90,18],g=>{const t=clamp((k-.16)/.2),shut=clamp((k-.34)/.1)**2,down=clamp((k-.74)/.26),H=(1-(1-t)**2)*(1-down*down)*(88+L2)-20;
                    const G=(c,x,y,w,h)=>{if(y<6)g(c,x,y,w,Math.min(h,6-y));};
                    for(const sd of[-1,1]){const x=sd*(64-shut*40),y=-H+34;for(let j=y+16;j<8;j+=17)boulder(G,rock,x+sd*(4+(j-y)*.06),j,12.5,13,Math.round(j-y)+sd);boulder(G,rock,x,y,15,19,7+sd);
                        for(let i=0;i<4;i++){const fx=x-sd*(2+shut*12)+sd*(i-1)*1.5,fy=y-20+i*3-shut*2;boulder(G,rock,fx-sd*shut*3,fy-(1-shut)*8,6,9-shut*2,i*3+sd);}boulder(G,rock,x-sd*13,y+8,6,8,11+sd);line(G,col(hot,3),x-6,y+4,x+5,y+12,2);line(G,col(hot,4),x+5,y+12,x+1,y+24,1.5);}
                    if(shut>.6&&k<.62){const q=(k-.42)/.2;for(let i=0;i<16;i++){const a=i/16*TAU,d=20+q*54;line(g,i%2?'#fff':col(hot,4),Math.cos(a)*d,-40-L2+Math.sin(a)*d,Math.cos(a)*(d+12*(1-q)),-40-L2+Math.sin(a)*(d+12*(1-q)),2);}}
                },tx,ef.y,s);}
            }else if(ef.type==='thornVine'){
                // v1.49 · A vine leaves the book along the floor, climbs in a spiral around the rival, squeezes, and lets go all at once
                // with what belongs to each of them.
                const X=prey&&age>=4?prey.x:ef.x,floorY=ef.y+17.5,from=ef.who&&ef.cx!=null?ef.cx:null,life=ef.maxTimer,skin=pxSkinIndex(ef.who?.s||0),out=clamp((age-life*.62)/(life*.38)),lift=prey&&age>=4?Math.max(0,floorY-17.5-(prey.y-(prey.z||0))):0;
                if(from!=null&&Math.abs(ef.x-from)>30&&out<.7){const run=(ef.x-from)*clamp((age+2)/5),sg=Math.sign(run),n=Math.ceil(Math.abs(run)/(32*s));for(let i=0;i<n;i++)stamp(ctx,`vf|${m}|${(i+(age>>2))%3}|${out>.3?1:0}`,[-3,-22,37,8],g=>{const v=(i+(age>>2))%3,w=out>.3?2:4.5;for(let j=0;j<=34;j++){const y=-3-Math.sin(j/32*Math.PI*2+v)*3;g(col(m,1),j-1,y-w/2-1,3,w+2);}for(let j=0;j<=34;j++){const y=-3-Math.sin(j/32*Math.PI*2+v)*3;g(col(m,j%8<5?3:2),j,y-w/2,1,w);if(j%11===5){line(g,col(m,2),j,y,j+3,y-8,2);line(g,col(m,4),j,y,j+3,y-8,1);}}},from+sg*i*32*s,floorY,s,sg);}
                const f=Math.min(13,age>>1);
                stamp(ctx,`v|${m}|${skin}|${f}|${life}|${Math.round(lift/6)}`,[-100,-150,100,24],g=>{
                    const t=f*2/life,up=clamp((t-.04)/.2),squeeze=clamp((t-.36)/.22),o=clamp((t-.62)/.38),L=Math.round(lift/6)*6/s*.7,H=(66+L)*up,R=(21-squeeze*8)*(1+o*2.4)+Math.sin(f*2.4)*squeeze*(1-o)*1.5;
                    runeRing(g,m,0,2,44*clamp(t*6+.3),9*clamp(t*6+.3),f*2);
                    if(o<.55)for(let y=0;y<H;y+=1){const u=Math.min(1,y/(70+L)),a=y*.21+t*5,sn=Math.sin(a),c=Math.cos(a),w=(7-u*2.4)*(1-o);if(sn<0&&Math.abs(c)<.8)continue;const x=c*R*(1-u*.12);g(col(m,1),x-w/2-1,-y,w+2,2);g(col(m,sn<0?1:y%8<4?3:2),x-w/2,-y,w,1);if(y%13===4&&sn>=0){line(g,col(m,2),x,-y,x+(c>0?8:-8),-y-6,2);g(col(m,4),x+(c>0?6:-8),-y-6,3,2);}}
                    // Bramble, moon, flower of fire or ceiba.
                    const k=clamp((t-.3)/.16)*(1-clamp((t-.86)/.14)),cy=-86-L*.6;
                    if(k>0){if(skin===0)for(let i=0;i<9;i++){const a=i/9*TAU+t,d=24*k*(1+o);line(g,col(m,1),Math.cos(a)*d*.5,cy+Math.sin(a)*d*.5,Math.cos(a+.5)*d*1.3,cy+Math.sin(a+.5)*d*1.3,5);line(g,col(m,3),Math.cos(a)*d*.5,cy+Math.sin(a)*d*.5,Math.cos(a+.5)*d*1.3,cy+Math.sin(a+.5)*d*1.3,2.6);ringEye(g,col(m,2),0,cy,d*.72,d*.72,3);}
                        else if(skin===1){const r=22*k;disc(g,col(m,1),0,cy,r+2);disc(g,col('gold',4),0,cy,r);disc(g,'#0b0714',r*.42*(1-o),cy-r*.18,r*.86);for(let i=0;i<8;i++){const a=i/8*TAU;gleam(g,Math.cos(a)*r*1.6,cy+Math.sin(a)*r*1.4,2+i%3);}}
                        else if(skin===2){for(const[n,d,q,l]of[[8,1,.5,'crim'],[8,.72,.44,'ember'],[6,.4,.36,'gold']])for(let i=0;i<n;i++){const a=i/n*TAU+d*2+t,r=24*k*(1+o*.4);disc(g,col(l,3),Math.cos(a)*r*d,cy+Math.sin(a)*r*d,r*q);}disc(g,'#fff',0,cy,6*k);}
                        else{for(let y=0;y<30*k;y++)g(col('bark',y%5<3?2:1),-4-(30-y)*.1,cy+26-y,8+(30-y)*.2,1);for(let i=0;i<11;i++){const a=i/11*TAU;disc(g,col('moss',1),Math.cos(a)*19*k,cy-6+Math.sin(a)*10*k,9*k+1);disc(g,col(m,i%2?2:3),Math.cos(a)*18*k,cy-8+Math.sin(a)*10*k,8*k);}disc(g,col(m,3),0,cy-8,13*k);}}
                    if(o>0){for(let i=0;i<10;i++){const a=i/10*TAU+o,d=10+o*52;disc(g,col(m,1),Math.cos(a)*d,-32-L*.5+Math.sin(a)*d*.8,10*(1-o)+1.5);disc(g,col(m,i%2?3:4),Math.cos(a)*d,-32-L*.5+Math.sin(a)*d*.8,8.5*(1-o)+.5);}if(o<.45)disc(g,'#fff',0,-32-L*.5,22*(1-o*2));shockRing(g,m,0,-32-L*.5,14+o*58,4*(1-o)+1);for(let i=0;i<22;i++){const a=rnd(i)*TAU,d=o*84*(.4+rnd(i+4)*.6);g(i%3?col(m,4):'#fff',Math.cos(a)*d,-32-L*.5+Math.sin(a)*d*.8+o*o*16,i%2?4:3,2);}}
                },X,floorY,s);
            }else if(ef.type==='katanaWave'){
                // v1.44 · Two cuts crossed in an X. Behind them the air keeps a line of light that takes its time to close.
                const dir=ef.dir===-1?-1:1,dirY=ef.dirY||0,k=Math.floor((1-progress)*6)/6,flown=age*ef.speed/s,H=78,alpha=Math.ceil(clamp(progress*3.5)*4)/4,scar=Math.ceil(clamp(progress*1.6)*4);
                ctx.globalAlpha=1;
                stamp(ctx,`cl|${m}|${scar}|${Math.min(26,Math.round(flown/16))}`,[-420,-24,20,24],g=>{const L=Math.min(410,flown);for(let i=0;i<L;i+=2){const u=i/L,w=scar*(1-u)**.6*1.5;if(w<.5)continue;for(const z of[-.05,.05]){g(col(m,3),-i,i*z-w,3,w*2);g('#fff',-i,i*z-w*.4,3,w*.8);}}},fx,fy,s,dir,dirY);
                ctx.globalAlpha=alpha;
                stamp(ctx,`c|${m}|${k}|${beat>>1}`,[-150,-100,82,101],g=>{
                    crossCut(g,m,-30,0,H*.8,14,k,false);crossCut(g,m,0,0,H,30,k,true);
                    for(let i=0;i<12;i++)g(i%3?col(m,3):'#fff',-34-rnd(i+beat)*80,-H*.7+i*H*1.4/12,10+rnd(i*3+beat)*30,i%4?1:2);
                },fx,fy,s,dir,dirY);
                if(age<9)stamp(ctx,`cg|${age>>1}`,[-60,-60,61,61],g=>gleam(g,0,0,40*(1-age/11)),ef.x+(dirY?0:dir*22),ef.y+dirY*22,s);
                ctx.globalAlpha=1;
            }
        }
        // The Guardián's ring has a half behind the body and a half in front of it.
        function drawSpin(ctx,ef,fx,fy,host,back){
            if(ef.big)return;
            // v1.44 · Two turns that open wider and wider; then the sword comes down and light runs along the floor.
            const m=effectTone(ef),s=pixelFighterScale(17.5),step=Math.floor(Math.max(0,ef.maxTimer-ef.timer)),t=step/ef.maxTimer,open=clamp(t/.56),R0=(ef.reach||120)/s,R=R0*(.62+.38*open),dir=host&&host.facing<0?-1:1;
            const turned=open*(2-.5*open)*Math.PI*2.66,H=Math.round(R0*.44)+40,fade=t<.5?1:clamp((.74-t)/.24);
            if(fade>0){ctx.globalAlpha=Math.ceil(fade*4)/4;
            stamp(ctx,`g|${m}|${step}|${back?1:0}|${Math.round(R0)}`,[-Math.ceil(R0)-6,-H,Math.ceil(R0)+6,H],g=>{
                const tail=Math.min(turned+.5,4.6),ry=R*.33,wide=16+open*26;
                bladeTrail(g,m,0,0,R,ry,turned+.9,tail,wide,back);if(open>.45)bladeTrail(g,m,0,-3,R*.68,ry*.68,turned+.4,tail*.8,wide*.42,back);
                if(!back)for(let i=0;i<10;i++){const a=turned-i*.3,d=1.02+rnd(i+step)*.05;g(i%2?'#fff':col(m,4),Math.cos(a)*(R*d-8),Math.sin(a)*ry-rnd(i*3+step)*18,2,2);}
            },fx,fy-7,s,dir);}
            if(t>.7){const k=Math.round(clamp((t-.7)/.3)*8)/8;ctx.globalAlpha=1;stamp(ctx,`gd|${m}|${k}|${back?1:0}`,[-130,-110,130,26],g=>{
                const r=24+k*92,n=Math.round(r*2);for(let i=0;i<n;i++){const a=i/n*TAU,sn=Math.sin(a);if((sn<0)===back)g(col(m,i%5<3?4:3),Math.cos(a)*r+16,sn*r*.17+4,3,k<.7?3:2);}
                if(!back){const w=9*(1-k);if(w>0){g(col(m,3),30-w,-92*(1-k*.5),w*2,96*(1-k*.5));g('#fff',30-w*.4,-96*(1-k*.5),w*.8,100*(1-k*.5));}
                    for(let i=0;i<14;i++){const a=-Math.PI*rnd(i+3),d=k*(26+rnd(i)*50);g(i%3?col(m,4):'#fff',30+Math.cos(a)*d,2+Math.sin(a)*d,3,2);}}
            },fx,fy+17.5,s,dir);}
            ctx.globalAlpha=1;
        }
        // ---- Big pieces, only for the ultra ------------------------------------
        // A block of living stone: broken outline, light from the upper left.
        function boulder(g,m,x,y,rx,ry,seed=0){
            for(let j=-Math.floor(ry);j<=ry;j++){const v=j/ry,w=rx*Math.sqrt(Math.max(0,1-Math.abs(v)**2.6))*(1+(rnd(Math.floor(j/4)+seed)-.5)*.13);if(w<1)continue;
                g(col(m,0),x-w-1,y+j,w*2+3,1);if(Math.abs(j)>ry-1.5)continue;g(col(m,1),x-w,y+j,w*2,1);
                if(v<.62)g(col(m,2),x-w,y+j,w*(1.62-Math.max(0,v)*1.1),1);if(v>-.82&&v<.08)g(col(m,3),x-w*.82,y+j,w*(.8-Math.abs(v+.4)*.9),1);
                if(v>-.72&&v<-.45)g(col(m,4),x-w*.62,y+j,w*.3,1);}
        }
        function limb(g,m,x0,y0,x1,y1,r0,r1,seed){const n=3;for(let i=0;i<=n;i++){const k=i/n;boulder(g,m,x0+(x1-x0)*k,y0+(y1-y0)*k,r0+(r1-r0)*k,(r0+r1)/2*.95,seed+i);}}
        // The mountain that answers the Titan. `u` is a hundredth of its height; arms go from low (0) to
        // raised (1) and then to the ground with `slam`. Its cracks burn in the Titan's own colour.
        // v1.49 · Each Titán lifts his own: Ragnarok with his horns, Pachamama with the sun behind her, Ymir of ice and Golem.
        const KIN=[{m:'stoneD',hot:'fire'},{m:'bark',hot:'gold'},{m:'ice',hot:'cyan'},{m:'stone',hot:'jade'}];
        function colossus(g,m,hot,x,y,u,rise,arms,slam,tick,kin=0){
            const top=y,G=(c,px,py,w,h)=>{if(py<top)g(c,px,py,w,Math.min(h,top-py));},Y=y+(1-rise)*112*u+slam*7*u,mixn=(a,b,k)=>a+(b-a)*k;
            const pulse=Math.sin(tick*.4)>0?3:4,lean=slam*9*u;
            if(kin===1){const X=x+lean*.15,H=Y-86*u+lean;for(let i=0;i<16;i++){const a=i/16*TAU+tick*.01;for(let d=26;d<(i%2?37:44);d+=1.5)G(col('gold',i%2?2:3),X+Math.cos(a)*d*u-1.6*u,H+Math.sin(a)*d*u-1.6*u,3.2*u,3.2*u);}disc(G,col('gold',2),X,H,28*u);disc(G,col('gold',4),X,H,24*u);}
            boulder(G,m,x,Y-24*u,33*u,31*u,1);boulder(G,m,x,Y-50*u+lean*.4,40*u,25*u,5);
            // Chest: two plates and a burning core with cracks.
            const cy=Y-50*u+lean*.4;boulder(G,m,x-17*u,cy-3*u,16*u,13*u,8);boulder(G,m,x+17*u,cy-3*u,16*u,13*u,12);
            for(const[a,b,c,d]of[[0,0,-14,12],[-14,12,-9,25],[0,0,15,10],[15,10,11,27],[0,0,2,-16],[-14,12,-27,15],[15,10,28,8]])line(G,col(hot,pulse-1),x+a*u,cy+b*u,x+c*u,cy+d*u,Math.max(1,1.7*u));
            disc(G,col(hot,2),x,cy,7*u);disc(G,col(hot,pulse),x,cy,5*u);disc(G,'#fff',x,cy,2.4*u);
            // Head: a helm of rock with horns, a deep brow and two burning eyes.
            const hx=x+lean*.15,hy=Y-83*u+lean;
            if(kin===1)for(const sd of[-1,1])for(let k=0;k<13;k++)boulder(G,'hBlack',hx+sd*(12+Math.sin(k*.4)*3)*u,hy+(k*5-2)*u,(5-k*.16)*u,3.6*u,k);
            if(kin===2)for(let i=-3;i<=3;i++)spike(G,m,'cyan',hx+i*4*u,hy-8*u,(22-Math.abs(i)*4)*u,2.6*u,Math.sign(i)||1);
            if(!kin)for(const sd of[-1,1])for(let k=0;k<22;k++){const t=k/22,w=(1-t)*5.4*u+1,px=hx+sd*(10+t*17-t*t*4)*u,py=hy-(3+t*t*25)*u;G(col('bone',0),px-w/2-1,py-1,w+2,2.4*u+2);G(col('bone',t>.6?3:2),px-w/2,py,w,2.4*u);}
            boulder(G,m,hx,hy,13*u,15*u,21);G(col(m,1),hx-12*u,hy-3*u,24*u,4*u);G(col(m,3),hx-12*u,hy-5*u,24*u,2*u);G(col(m,0),hx-10*u,hy-1*u,20*u,5*u);
            if(kin===2)for(let i=-3;i<=3;i++)for(let j=0;j<(26-Math.abs(i)*5)*u;j++){const w=(3.2-j/(26*u)*2.6)*u;G(col('white',j%5<3?3:2),hx+i*3.6*u-w/2,hy+8*u+j,w+1,1);}
            if(kin===3){G(col(m,1),hx-15*u,hy-15*u,30*u,24*u);G(col(m,2),hx-14*u,hy-14*u,28*u,21*u);G(col(m,3),hx-14*u,hy-14*u,28*u,4*u);G(col(m,0),hx-11*u,hy-3*u,22*u,8*u);for(let i=0;i<7;i++)disc(G,col('moss',i%2?2:3),hx+(i*5-15)*u,hy-15*u+Math.abs(i-3)*u,3.6*u);}
            if(kin===1){G(col('gold',3),hx-13*u,hy-9*u,26*u,3*u);for(let i=0;i<5;i++)disc(G,col(['red','green','gold','green','red'][i],3),hx+(i-2)*5.6*u,hy-12*u,2.8*u);}
            for(const sd of[-1,1]){G(col(hot,2),hx+sd*5.5*u-3.4*u,hy-.2*u,6.8*u,3.6*u);G(col(hot,4),hx+sd*5.5*u-2.2*u,hy+.5*u,4.4*u,2.2*u);}
            G(col(m,0),hx-6*u,hy+8*u,12*u,1.6*u);
            for(const sd of[-1,1]){
                const sx=x+sd*39*u,sy=Y-66*u+lean*.6;
                const ex=x+sd*mixn(mixn(58,60,arms),56,slam)*u,ey=Y-mixn(mixn(42,92,arms),40,slam)*u,fx=x+sd*mixn(mixn(60,38,arms),17,slam)*u,fy=mixn(Y-mixn(14,122,arms)*u,top-11*u,slam);
                limb(G,m,sx,sy,ex,ey,14*u,11*u,30+sd);limb(G,m,ex,ey,fx,fy,11*u,13*u,40+sd);boulder(G,m,sx,sy,17*u,15*u,50+sd);
                line(G,col(hot,pulse-1),sx-6*u,sy-3*u,sx+5*u,sy+6*u,Math.max(1,1.5*u));
                if(kin===3||kin===1)for(let i=0;i<6;i++)disc(G,col(kin===3?'moss':i%3?'green':'pink',i%2?2:3),sx+(i*5-13)*u,sy-13*u+Math.abs(i-2.5)*2*u,3.6*u);if(kin===2)for(let i=0;i<4;i++)spike(G,m,null,sx+(i*7-10)*u,sy-9*u,(14+i%2*8)*u,3*u,sd);
                boulder(G,m,fx,fy,17*u,14*u,60+sd);for(let k=-1;k<3;k++)G(col(m,0),fx+(k*8-5)*u,fy+1*u,1.4*u,9*u);G(col(hot,pulse-1),fx-13*u,fy-3*u,26*u,1.6*u);
            }
        }
        // The Guardián's heroic blow: one long blade of light that opens a single, flat, gigantic circle around him.
        // `turn` is where the blade is, `swept` how much it has turned, `k` how open the circle is and `fade` how much of its light is left.
        function circleSlash(g,m,x,y,S,turn,swept,side,k,fade,back,blade=true){
            const R=S*.66*(.45+.55*k),cy=y-S*.17,flat=.3,T=S*.27*fade,span=Math.min(TAU*.9,swept+.5),n=Math.ceil(span*R/2.6);
            for(let i=n;i>=0;i--){
                const u=i/n,z=turn-side*span*u,sn=Math.sin(z);if((sn<0)!==back)continue;
                const c=Math.cos(z),t=T*(1-u)**.75*(back?.75:1);if(t<1)continue;
                for(let q=0;q<t;q+=2){const e=q/t,d=R-q;g(e<.08?col(m,4):e<.26?'#fff':col(m,e<.42?4:e<.68?3:e<.9?2:1),x+c*d-2,cy+sn*d*flat-1,4,3);}
                if(i%9===0)g(i%2?'#fff':col(m,4),x+c*(R+4+rnd(i)*S*.06),cy+sn*R*flat-rnd(i+3)*S*.05,3,3);
            }
            const c=Math.cos(turn),sn=Math.sin(turn);if(!blade||(sn<0)!==back)return;
            // The blade itself, broad at the guard and sharp at the edge of the circle.
            for(let d=S*.05;d<R+S*.04;d+=2){const w=S*.036*Math.min(1,(R+S*.04-d)/(S*.16))+1,px=x+c*d,py=cy+sn*d*flat;g(col(m,2),px-2,py-w/2-2,4,w+4);g(col(m,4),px-2,py-w/2-1,4,w+2);g('#fff',px-2,py-w/2,4,w);}
            gleam(g,x+c*R,cy+sn*R*flat,S*.075*fade);
        }
        // The circle keeps growing along the floor after the blade has passed.
        function floorRing(g,m,x,y,R,back,w=3){const n=Math.round(R*1.6);for(let i=0;i<n;i++){const a=i/n*TAU,sn=Math.sin(a);if((sn<0)!==back)continue;g(i%6<4?'#fff':col(m,4),x+Math.cos(a)*R,y+sn*R*.17,w+1,w-1);}}
        // The blow of the ultra on the real stage. It fills most of the picture, but almost all of it is painted
        // in the 'back' layer, behind the caster and over the rival it hits; 'front' only adds thin light over both.
        // Sizes follow the camera (S), not the reach of the hit, which stays where the simulation has it.
        const ULTRA={
            // v1.47 · While he gathers there is only a thread of light, and silence. Then the ray with its head inside, a breath,
            // and the ball itself, slow, that opens on the other side.
            kame(g,v,back){const{S,q,beat,dir,m,skin}=v,D=v.dirY,long=(D?v.H:v.W)*1.5,at=(c,a,b,w,h)=>D?g(c,v.x+b,v.y0+(D<0?-a-w:a),h,w):g(c,dir>0?v.x+a:v.x-a-w,v.y0+b,w,h),spot=a=>D?[v.x,v.y0+D*a]:[v.x+dir*a,v.y0],reach=D?S*.5:Math.max(S*.2,Math.abs(v.tx-v.x));
                if(v.gather!=null){const w=v.gather,l=reach*clamp(w/.22)+(w>.22?S*.02:0),[hx,hy]=spot(S*.05),[ex,ey]=spot(l);
                    if(back){if(w>.1)for(let a=S*.05;a<l;a+=2)at(col(m,3),a,-1.5,2,3);for(let i=0;i<10;i++){const a=rnd(i)*TAU,d=S*.42*(1-((beat/20+rnd(i+4))%1));g(col(m,i%2?2:3),hx+Math.cos(a)*d,hy+Math.sin(a)*d,3,2);}}
                    else{for(let a=S*.05;a<l;a+=2)at('#fff',a,-.5,2,1);disc(g,col(m,3),hx,hy,S*.016);disc(g,'#fff',hx,hy,S*.01);if(w>.22)gleam(g,ex,ey,S*(.03+.03*Math.abs(Math.sin(w*16))));if(w>.85){const k=(w-.85)/.15;disc(g,col(m,4),hx,hy,S*.05*k);disc(g,'#fff',hx,hy,S*.035*k);}}
                    return;}
                const first=q<.44,A=first?S*.17*clamp(q*16+.3)*clamp((.44-q)/.05+.06):q<.52?S*.012:S*.3*clamp((q-.52)/.05)*clamp((1-q)/.1),front=first?S*.16+long*clamp((q-.02)/.36)**1.4:S*.12+(reach+S*.1)*clamp((q-.52)/.24);
                const beam=(l,w0)=>{for(let a=0;a<l;a+=3){const grow=clamp(a/(S*.2)+.4),w=(w0+Math.sin(a*.09-beat*.9)*w0*.1)*grow;if(w<1.6){at('#fff',a,-1,3,2);continue;}at(col(m,1),a,-w*1.3,3,w*2.6);at(col(m,2),a,-w*1.13,3,w*2.26);at(col(m,3),a,-w*.92,3,w*1.84);at(col(m,4),a,-w*.66,3,w*1.32);at('#fff',a,-w*.4,3,w*.8);}};
                if(back){
                    if(first){beam(front,A);const[cx,cy]=spot(front);if(front<long*.95&&!D)rayHead(g,m,skin,cx,cy,S*.3,dir,beat*.1);
                        for(let r=S*.17;r>2;r-=S*.05){const[a,b]=spot(S*.05);disc(g,r>S*.13?col(m,3):r>S*.08?col(m,4):'#fff',a,b,r*clamp((.46-q)/.1));}}
                    else if(q<.78){beam(front,q<.52?S*.012:A*.55);const r=S*.27*clamp((q-.5)/.05),[cx,cy]=spot(front);if(r>2){for(let i=0;i<12;i++){const a=i/12*TAU+beat*.12;for(let d=r;d<r*1.35;d+=2)g(col(m,i%2?3:4),cx+Math.cos(a)*d,cy+Math.sin(a)*d,3,3);}disc(g,col(m,1),cx,cy,r*1.12);disc(g,col(m,2),cx,cy,r*1.04);disc(g,col(m,3),cx,cy,r*.94);disc(g,col(m,4),cx,cy,r*.74);disc(g,'#fff',cx,cy,r*.54);if(!D)rayHead(g,m,skin,cx,cy,r*.62,dir,-beat*.12);}}
                    else{const k=clamp((q-.78)/.22),[cx,cy]=spot(reach);beam(reach,A*.4);blast(g,m,cx,cy,S*.52,k,3);}
                }else{const z0=first?A:q<.78?S*.02:0;if(z0>S*.02)for(let a=20;a<Math.min(long,front);a+=3)for(const o of[0,2.1,4.2]){const z=a*.055-beat*.7+o;if(Math.cos(z)>0)at(o?col(m,4):'#fff',a,Math.sin(z)*z0*1.25-1,3,3);}
                    // His feet plough the floor while the ray pushes him back.
                    if(q>.02&&q<.95)for(let i=0;i<16;i++){const t=(beat/9+rnd(i))%1;g(col('stone',i%3?2:3),v.x-dir*(S*.03+t*S*.16+rnd(i+3)*S*.06),v.y-Math.sin(t*Math.PI)*S*.06*rnd(i+6)-2,3,3);}
                    if(q>.78)for(let i=0;i<40;i++){const k=(q-.78)/.22,a=rnd(i)*TAU,d=S*(.15+k*(.4+rnd(i+2)*.5)),[cx,cy]=spot(reach);g(i%3?col(m,4):'#fff',cx+Math.cos(a)*d,cy+Math.sin(a)*d*.8,5*(1-k)+1,5*(1-k)+1);}}},
            // v1.47 · One shadow from each side while he holds the seal, the cuts cross the whole picture, and he closes with the
            // sphere and his spirit. The sphere opens into a whirlwind around the rival.
            ninja(g,v,back){const{S,q,beat,dir,m,skin}=v,X=v.gather!=null&&!v.tx?v.x:v.tx,y=v.y+2,cy=y-S*.17;
                const slash=(a,k,L,w0,cx=X,c0=cy)=>{const e=clamp(k*2.2),f=1-clamp((k-.45)/.55);if(f<=0)return;for(let d=-L;d<L*(2*e-1);d+=1.5){const w=(1-Math.abs(d/L))**.5*w0*f;if(w<.4)continue;const px=cx+Math.cos(a)*d,py=c0+Math.sin(a)*d;g(col(m,3),px-w,py-w,w*2,w*2);g('#fff',px-w*.5,py-w*.5,Math.max(1,w),Math.max(1,w));}};
                if(v.gather!=null){const w=v.gather;
                    const FROM=[[-1,0,'k0'],[1,0,'k2'],[-.7,-.75,'k5'],[.75,-.7,'k11']];
                    for(let i=0;i<4;i++){const k=(w-i*.17)/.24;if(k<=0||k>=1)continue;const[ox,oy,st]=FROM[i],side=-Math.sign(ox),move=k<.4?1-k/.4:k<.6?0:-(k-.6)/.4,px=X+(ox*S*.62*move-side*S*.1*(move>=0?1:-1)*(k<.6?1:.6)),py=y+oy*S*.6*Math.max(0,move);
                        if(back)for(const[o,al]of[[.16,.25],[.08,.45]])v.shade('dash',1,px+ox*S*o*Math.sign(move||1),py+oy*S*o*(move>0?1:0),side,al*clamp((1-k)*4));
                        else{v.shade(k<.36?'dash':st,k<.36?2:Math.min(9,3+Math.floor((k-.36)*12)),px,py,side,clamp((1-k)*4)*clamp(k*6));if(k>.36)slash([-.25,.3,.95,-.95][i],(k-.36)/.64,S*.34,S*.014);if(k<.2)smoke(g,X+ox*S*.62,y+oy*S*.6-S*.12,S*.1,k*5,i);}}
                    if(!back&&w>.68)for(let i=0;i<7;i++){const k=(w-.68-i*.035)/.12;if(k<=0)continue;const a=[-.42,.38,-.95,.12,1.05,-.16,.7][i],L=v.W+v.H,e=clamp(k),oy=(rnd(i+2)-.5)*S*.3;for(let d=-L*.6;d<L*(1.2*e-.6);d+=2){const px=X+Math.cos(a)*d,py=cy+oy+Math.sin(a)*d;if(px<v.left||px>v.left+v.W||py<v.top||py>v.top+v.H)continue;const w2=i%3?1:2;g(col(m,3),px-w2,py-w2,w2*2+1,w2*2+1);g('#fff',px,py,w2,w2);}}
                    if(back){const r=S*.03+S*.05*clamp((w-.75)/.25),h=v.J.hR||[v.x,v.y0];if(w>.72){disc(g,col(m,1),h[0]+dir*2,h[1],r+2);spiralOrb(g,m,h[0]+dir*2,h[1],r,beat*.9,4);}ringEye(g,col('violet',3),v.x,y,S*(.1+w*.06),S*.02,2);}
                    return;}
                const go=clamp(q/.12),grow=clamp((q-.1)/.16),end=clamp((q-.8)/.2),h=v.J.hR||[v.x+dir*22,v.y0],ox=h[0]+(X-h[0])*clamp((q-.05)/.07),oy=h[1]+(cy-h[1])*clamp((q-.05)/.07);
                // The spirit runs with him and goes through the rival.
                if(back&&q<.42){const k=clamp(q/.2),sx=v.x-dir*S*.3+(X+dir*S*.34-v.x+dir*S*.3)*k*k*(3-2*k),f=clamp((.42-q)/.14),kind=ORB_SPIRIT[skin],sy=y-S*.32,s0=S*.0052*(.8+.3*k);if(f>.35){if(kind==='storm'){for(let a=0;a<3;a++)for(let i=0;i<30;i++){const u=i/30,z=a/3*TAU+u*3-beat*.3;disc(g,col('dpurp',i%3?1:2),sx+Math.cos(z)*u*S*.26,sy+Math.sin(z)*u*S*.2,S*(.02+u*.035));}for(const o of[-1,1])poly(g,col('cyan',4),sx+o*S*.05,sy,S*.0062,o,[-6,1,9,-7,7,4,-1,6]);}else head(g,col,kind,sx,sy,s0,dir);}
                    for(let i=0;i<16;i++)g(i%3?col('violet',3):'#fff',dir>0?v.x-S*.5+rnd(i)*S*.3:v.x+S*.2+rnd(i)*S*.3,sy+(rnd(i+7)-.5)*S*.42,S*(.2+rnd(i+3)*.3)*f,2);}
                // The whirlwind: rings that open upwards, the far half behind the rival and the near half over it.
                if(grow>0&&end<1){const Ht=S*.78*grow,n=Math.round(Ht/3.2);for(let i=0;i<n;i++){const u=i/n,R=S*(.05+u*u*.26+u*.07)*(1+Math.sin(beat*.7+i*.5)*.07)*(1-end*.6),cx=X+Math.sin(u*5+beat*.35)*S*.022,Y=y-u*Ht;for(let j=0;j<Math.round(R*1.5);j++){const a=j/(R*1.5)*TAU,sn=Math.sin(a);if((sn<0)!==back)continue;const z=Math.sin(a*2+i*.55-beat*1.1);if(!back&&z<.25)continue;g(z>.75?'#fff':col(z>.2?m:'violet',z>.45?4:back?2:3),cx+Math.cos(a)*R,Y+sn*R*.24,3,back?4:2);}}
                    if(!back)for(let i=0;i<26;i++){const t=(rnd(i)+beat/22)%1,a=t*9+i,R=S*(.08+t*.3);g(col(i%2?'stone':m,3),X+Math.cos(a)*R,y-t*Ht+Math.sin(a)*R*.24,3,3);}}
                const r=S*(.09+.05*grow)*(1-end);if(back&&end<=0){disc(g,col(m,1),ox,oy,r+3);spiralOrb(g,m,ox,oy,r,beat*.9,5);windBlades(g,m,ox,oy,r*(q<.3?1.2:.8),beat*.5);}
                if(!back&&q<.3)slash(-.3,q/.3,S*.62,S*.02,X,cy);
                if(end>0){if(back)blast(g,m,X,cy-S*.06,S*.46,end,7);else for(let i=0;i<40;i++){const a=rnd(i)*TAU,d=S*(.1+end*(.5+rnd(i+3)*.5));g(i%3?col(m,4):'#fff',X+Math.cos(a)*d,cy+Math.sin(a)*d*.8,4*(1-end)+1,4*(1-end)+1);}}},
// v1.49 · The colossus stands behind the rival with his fists up. A short pause. The fists fall and fill the picture, and
            // then he falls to pieces on the rival.
            titan(g,v,back){const{S,q,beat,skin}=v,kin=KIN[skin],hot=kin.hot,rock=kin.m,u=S*.0071,X=v.tx||v.x,y=v.y+2,w=v.gather,jolt=(rnd(beat)-.5)*S*.012;
                const fists=(cy,r)=>{for(const sd of[-1,1]){limb(g,rock,X+sd*r*.95,cy-r*2.6,X+sd*r*.55,cy-r*.6,r*.42,r*.5,sd+20);boulder(g,rock,X+sd*r*.52,cy,r*.62,r*.56,sd+31);for(let i=0;i<4;i++)boulder(g,rock,X+sd*(r*.1+i*r*.27),cy+r*.38,r*.17,r*.24,i+sd*7);boulder(g,rock,X+sd*r*.2,cy-r*.12,r*.2,r*.28,sd+50);
                        for(const[a,b,c,d]of[[.3,-.4,.6,-.1],[.6,-.1,.5,.2],[.6,-.1,.95,.02]]){line(g,col(hot,3),X+sd*r*a,cy+r*b,X+sd*r*c,cy+r*d,r*.05+1);line(g,col(hot,4),X+sd*r*a,cy+r*b,X+sd*r*c,cy+r*d,r*.02+1);}}};
                if(w!=null){const k=clamp(w*1.25);if(back)colossus(g,rock,hot,X+jolt*(1-k),y,u,k*k*(3-2*k),clamp(w*2.2-1),0,beat,skin);else dust(g,{...v,x:X},.25+w*.1);return;}
                const slam=clamp((q-.2)/.08)**2,fall=clamp((q-.2)/.08)**2,crack=clamp((q-.28)/.12),ruin=clamp((q-.5)/.34),end=clamp((q-.88)/.12);
                if(back){
                    if(ruin<=0){for(let i=0;i<9&&q<.22;i++){const z=S*(.05+q*.5);ringEye(g,col(hot,3),X,y,z*2.2,z*.4,2);break;}colossus(g,rock,hot,X+(q<.2?jolt*.6:0),y-(q<.2?0:0),u,1,1-slam,slam,beat,skin);}
                    else{ // the pieces, from where they were in his body
                        const B=[[0,24,33],[0,50,36],[-17,54,16],[17,54,16],[0,84,15],[-39,66,17],[39,66,17],[-56,42,14],[56,42,14],[-34,20,14],[34,20,14],[-17,10,16],[17,10,16],[-28,36,15],[28,36,15]];
                        B.forEach(([a,h,r],i)=>{const t=Math.max(0,ruin*1.7-.1-(84-h)/84*.35-rnd(i)*.12),floor=r*.55*u,yy=Math.min(y-floor,y-h*u-Math.sin(Math.min(1,t*3)*Math.PI)*S*.03+t*t*S*2.3),x=X+(a*(1+t*.35)+(rnd(i+7)-.5)*14*t)*u;boulder(g,rock,x,yy+end*r*u*1.4,r*u*(1-t*.22),r*u*.9*(1-t*.22),i);if(i<5)line(g,col(hot,ruin<.5?3:2),x-r*.4*u,yy,x+r*.3*u,yy+r*.3*u,2);});
                    }
                    if(crack>0){for(let i=0;i<13;i++){let x=X,Y=y+S*.012,a=i/13*TAU+.2;for(let j=0;j<6;j++){const l=S*.075*crack*(1-end),nx=x+Math.cos(a+(rnd(i*7+j)-.5))*l*1.6,ny=Y+Math.sin(a+(rnd(i*7+j)-.5))*l*.22;line(g,col(hot,3),x,Y,nx,ny,4-j*.5);line(g,col(hot,4),x,Y,nx,ny,1.5);x=nx;Y=ny;}}}
                }else{
                    if(q>.17&&q<.56){const r=S*(.2+.3*clamp((q-.17)/.1)),cy=v.top-r+(y-r*.55-v.top+r)*fall,gone=clamp((q-.44)/.12);if(gone<=0)fists(cy+(q>.28?jolt*1.5:0),r);
                        else for(let i=0;i<16;i++){const sx=X+((i%5)-2)*r*.45,sy=y-r*(.3+Math.floor(i/5)*.42),z=r*.24*(1-gone*.5);boulder(g,rock,sx+(rnd(i)-.5)*gone*S*.5,sy-Math.sin(gone*Math.PI)*S*.12*rnd(i+4)+gone*gone*S*.25,z,z*.9,i);}}
                    if(q>.275&&q<.36){const f=1-(q-.275)/.085;for(let x=-S;x<S;x+=3){const z=S*.045*f*(1-Math.abs(x)/S);g('#fff',X+x,y-z,3,z*2+1);}for(let i=0;i<18;i++){const a=-Math.PI*i/17,d=S*(.35+(1-f)*.5);line(g,i%2?'#fff':col(hot,4),X+Math.cos(a)*d,y+Math.sin(a)*d*.8,X+Math.cos(a)*(d+S*.16*f),y+Math.sin(a)*(d+S*.16*f)*.8,3);}}
                    if(crack>0){const k=crack*(1-end);for(const sd of[-1,1])for(let i=0;i<8;i++){const h=clamp(k*2-i*.13)*(14+(i%3)*8+i*2)*S/215;if(h>2)spike(g,rock,hot,X+sd*(S*.3+i*S*.075),y+2,h*1.2,6,sd);}dust(g,{...v,x:X},clamp((q-.28)*1.6));}
                    if(ruin>0)for(let i=0;i<20;i++){const t=clamp(ruin*1.5-rnd(i)*.5);if(t<=0||t>=1)continue;const z=S*(.012+rnd(i+3)*.03);boulder(g,rock,X+(rnd(i+5)-.5)*S*.8,v.top+S*.15+t*t*(y-v.top-S*.15),z,z*.9,i);}
                    if(ruin>.45){const k=clamp((ruin-.45)/.4);for(let i=0;i<16;i++){const a=i/15*Math.PI,d=S*(.15+k*.4);disc(g,col('stone',i%2?3:2),X-Math.cos(a)*d*1.3,y-Math.sin(a)*d*.25,S*.05*(1-k)+1);}}
                }},
            // v1.49 · The storm falls from the edges to the centre until its bolts shut the rival in; a silence; and what he became,
            // the last bolt, comes down inside the shape that belongs to each of them.
            trueno(g,v,back){const{S,q,beat,m,dir}=v,t=beat>>1,X=v.tx||v.x,y=v.y+2,top=v.top,w=v.gather,cage=S*.17,H=y-top;
                const clouds=(cx,spin)=>{for(let i=0;i<Math.ceil(v.W/11)+2;i++){const r=S*(.05+rnd(i)*.07);disc(g,col('char',i%3?0:1),v.left+i*11+Math.sin(t*.2+i)*4,top+rnd(i+9)*S*.06,r);}
                    if(spin>0)for(let a=0;a<4;a++)for(let i=0;i<22;i++){const u=i/22,z=a/4*TAU+u*3.2-beat*.12;disc(g,col(i%4?'char':'dpurp',i%3?1:2),cx+Math.cos(z)*u*S*.5*spin,top+S*.05+Math.sin(z)*u*S*.13*spin,S*(.018+u*.035));}
                    if(spin>0){disc(g,col(m,3),cx,top+S*.04,S*.05*spin);disc(g,'#fff',cx,top+S*.04,S*.03*spin);}};
                const shape=(cx,base,k,cut)=>FIGURES.trueno[v.skin]((c,a,b,ww,h)=>{if(b<y)g(c,dir>0?a:2*cx-a-ww,b,ww,Math.min(h,y-b));},(mm,k2)=>col(mm,k2),cx,base,S*.0062,k,cut,beat);
                const bar=(x,k,thin=1)=>{const n=9,h=H*k;let px=x,py=y;for(let i=1;i<=n;i++){const ny=y-h*i/n,nx=x+(rnd(i*3+t+Math.round(x))-.5)*S*.035;line(g,col(m,2),px,py,nx,ny,5*thin);line(g,col(m,4),px,py,nx,ny,3*thin);line(g,'#fff',px,py,nx,ny,1.2*thin);px=nx;py=ny;}};
                if(w!=null){
                    const h=v.J.hR||v.J.mouth||[v.x,y-S*.3];
                    if(back){clouds(v.x,clamp(w*2.5));if(w<.8)for(const o of[-.85,-.55,.6,.9])if(rnd(t+o*9)>.45)bolt(g,m,v.x+o*S,top,y-S*(.2+rnd(t+o)*.3),t+o*31,2);
                        if(w>.78){const k=clamp((w-.78)/.06)*clamp((1-w)/.05);bolt(g,m,v.x,top,y,t*3,S*.09*k+1,S*.08);for(let r=S*.12*k;r>2;r-=S*.03)disc(g,r>S*.08?col(m,3):'#fff',v.x,y-S*.06,r);}}
                    else if(w<.8){for(let i=0;i<8;i++){const a=rnd(i+t)*TAU,d=S*(.03+rnd(i+t*2)*.07);line(g,i%2?'#fff':col(m,4),h[0],h[1],h[0]+Math.cos(a)*d,h[1]+Math.sin(a)*d,1);}disc(g,col(m,3),h[0],h[1],S*(.012+w*.02));disc(g,'#fff',h[0],h[1],S*(.008+w*.012));
                        // His finger marks the place with a thread of light.
                        if(w>.34){const k=clamp((w-.34)/.14);for(let d=0;d<k;d+=.012)g('#fff',h[0]+(X-h[0])*d,h[1]+(y-S*.02-h[1])*d+Math.sin(d*30+beat)*1.5,2,1);if(k>=1)ringEye(g,col(m,4),X,y,S*(.1+.02*Math.sin(beat)),S*.02,2);}}
                    return;}
                const boom=clamp((q-.72)/.28),bars=clamp((q-.14)/.24);
                if(back){clouds(X,q<.72?1:1-boom);
                    if(q<.44)[-1.05,1.05,-.82,.82,-.6,.6,-.4,.4,-.24,.24].forEach((o,i)=>{const k=q-i*.036;if(k>=0&&k<.09){const f=1-k/.09;bolt(g,m,X+o*S,top,y,t+i*37,(5+i*.8)*f*S/215+1,S*.12);disc(g,col(m,3),X+o*S,y,S*.05*f+1);disc(g,'#fff',X+o*S,y,S*.03*f+1);}});
                    if(boom<=0)for(let i=0;i<Math.floor(bars*3.99);i++)bar(X+[-.62,.62,0][i]*cage,1,.7);
                    if(q>=.5&&boom<1){const k=clamp((q-.5)/.03)*clamp((.76-q)/.06);if(k>0){bolt(g,m,X,top,y,t*5,S*.15*k,S*.12);bolt(g,m,X-S*.07,top,y,t*7+2,S*.03*k,S*.14);bolt(g,m,X+S*.07,top,y,t*7+5,S*.03*k,S*.14);for(let r=S*.24*k;r>2;r-=S*.045)disc(g,r>S*.17?col(m,2):r>S*.1?col(m,3):'#fff',X,y-S*.05,r);}}
                    if(q>.38&&q<.8){const fall=clamp((q-.38)/.1)**1.6,gone=clamp((.8-q)/.08);shape(X-dir*S*.02,y-(1-fall)*S*1.25,gone,clamp((q-.47)/.06));}
                    if(boom>0)blast(g,m,X,y-S*.16,S*.5,boom,5);
                }else{
                    if(boom<=0){for(let i=0;i<Math.floor(bars*3.99);i++)bar(X+[-1,1,.3][i]*cage,1,1);
                        if(bars>.5)for(let j=0;j<4;j++){const yy=y-S*(.06+j*.13);for(let a=0;a<Math.PI;a+=.09)g(rnd(Math.round(a*9)+t+j)>.4?'#fff':col(m,4),X+Math.cos(a)*cage,yy+Math.sin(a)*S*.035+(rnd(Math.round(a*20)+t)-.5)*S*.012,3,2);}
                        if(q>.42&&q<.5)for(let yy=top;yy<y;yy+=2)g('#fff',X,yy,1,2);}
                    if(q>=.5&&q<.56){const f=1-(q-.5)/.06;for(let yy=top;yy<y;yy+=3){const z=S*.035*f*(.7+rnd(yy+t)*.6);g('#fff',X-z,yy,z*2,3);}}
                    if(q>.5&&q<.9)for(let i=0;i<14;i++){const sd=i%2?1:-1,l=S*(.2+rnd(i+t)*.6)*clamp((q-.5)*8)*clamp((.9-q)*5);let px=X,py=y;for(let j=1;j<5;j++){const nx=X+sd*l*j/4,ny=y-rnd(i*5+j+t)*S*.07;line(g,col(m,3),px,py,nx,ny,2);line(g,'#fff',px,py,nx,ny,1);px=nx;py=ny;}}
                    // The pieces of the cage fly out.
                    if(boom>0)for(let i=0;i<24;i++){const a=rnd(i)*TAU,d=S*(.12+boom*(.5+rnd(i+3)*.6)),px=X+Math.cos(a)*d,py=y-S*.2+Math.sin(a)*d*.75+boom*boom*S*.12,l=S*.05*(1-boom);line(g,col(m,3),px-l,py-l*.6,px,py+l*.5,3);line(g,'#fff',px-l,py-l*.6,px,py+l*.5,1);line(g,'#fff',px,py+l*.5,px+l,py-l*.3,1);}
                }},
// v1.49 · The ground turns into a forest and a tree lifts the rival into a flower that shuts. Silence. Then the seal of the
            // sky comes down like a stamp, with what it showed, and the flower bursts in petals of light.
            esmeralda(g,v,back){const{S,q,beat,m,dir,skin}=v,X=v.tx||v.x,y=v.y+2,w=v.gather,top=v.top,wood=m==='violet'?'dpurp':'bark',leaf=m==='fire'?'crim':m==='violet'?'violet':'forest',by=y-76*v.u-S*.09;
                const seal=(cx,cy,R,flat,turn,al=1)=>{for(const[z,d,t]of[[1,1,3],[.87,-1,2],[.52,1,3]]){const n=Math.round(R*z*3.4);for(let i=0;i<n;i++){const a=i/n*TAU;if((i+Math.round(d*turn*20)+9999)%12<9)g(col(m,al>1?4:t),cx+Math.cos(a)*R*z,cy+Math.sin(a)*R*z*flat,z===1?3:2,z===1?3:2);}}
                    for(let i=0;i<6;i++){const a=i/6*TAU+turn*.3,b=a+TAU/3;line(g,col(m,al>1?4:2),cx+Math.cos(a)*R*.87,cy+Math.sin(a)*R*.87*flat,cx+Math.cos(b)*R*.87,cy+Math.sin(b)*R*.87*flat,al>1?2:1);}for(let i=0;i<12;i++){const a=i/12*TAU-turn*.2;g('#fff',cx+Math.cos(a)*R*.935-1,cy+Math.sin(a)*R*.935*flat-1,3,3);}};
                const show=(k,cy)=>FIGURES.esmeralda[skin]((c,a,b,ww,h)=>g(c,dir>0?a:2*X-a-ww,b,ww,h),(mm,t)=>col(mm,t),X,cy,S*.0054,k,1,beat);
                const forest=k=>{for(let i=0;i<17;i++){const o=(i-8)*S*.125,h=S*(.12+rnd(i)*.2)*clamp(k*1.9-Math.abs(i-8)*.09);if(h<2||Math.abs(o)<S*.07)continue;vine(g,i%3?leaf:m,X+o,y,h,i,beat*.1,S*.03);if(h>S*.12&&i%2)flower(g,i%4===1?'pink':m,X+o+Math.sin(h*.16+i*2+beat*.1)*5,y-h,S*.018);}};
                if(w!=null){const k=clamp(w*1.4);if(back){seal(X,top+S*.2,S*.4*k,.34,beat*.03);forest(k*.6);for(let i=0;i<5;i++){const u=(beat/30+i/5)%1;g(col(m,3),X+(rnd(i)-.5)*S*.5,top+S*.25+u*S*.5,2,S*.05);}}
                    else{const o=v.J.book||[v.x,y-S*.2];for(let i=0;i<26;i++){const u=(beat/34+rnd(i))%1,x=o[0]+(X-o[0])*u+Math.sin(u*7+i)*S*.05,yy=o[1]+(top+S*.2-o[1])*u;g(col('paper',4),x,yy,S*.016+1,S*.011+1);g(col(m,3),x,yy+S*.011,S*.016+1,1);}ringEye(g,col(m,4),X,y,S*.12*k,S*.022*k,2);}return;}
                const lift=clamp(q/.22),L=lift*lift*(3-2*lift),shut=clamp((q-.26)/.08),slam=clamp((q-.52)/.06)**2,boom=clamp((q-.58)/.42),tree=boom>0?clamp(1-(boom-.1)*2.4):1;
                if(back){
                    if(slam<1)seal(X,top+S*.2+(by-top-S*.2)*slam,S*(.42+.1*slam),.34+slam*.1,beat*.03,q>.44?2:1);
                    forest(1-clamp((boom-.5)*2));
                    // The tree: a trunk that twists out of the ground, with roots.
                    const H=76*v.u*L*tree;if(H>2){for(let i=0;i<H;i+=1){const u=i/(76*v.u),r=S*(.045+.05*(1-u)**3+.012*Math.sin(u*9)),x=X+Math.sin(u*4+1)*S*.02;g(col(wood,0),x-r-2,y-i,r*2+4,1);g(col(wood,2),x-r,y-i,r*2,1);g(col(wood,3),x-r,y-i,r*.7,1);g(col(wood,1),x+r*.35,y-i,r*.65,1);if(i%9<2)g(col(wood,1),x-r*.6+Math.sin(i)*r*.4,y-i,r*.5,1);if(i%14===5)g(col(m,3),x-r+i%3,y-i,r*.4,2);}
                        for(let i=0;i<7;i++){const d=i%2?1:-1,l=S*(.08+rnd(i)*.14)*L;for(let j=0;j<l;j+=1){const u=j/l;g(col(wood,u<.5?2:1),X+d*(S*.05+j),y-(1-u)**2*S*.07*(1+i*.1)-2,2,S*.02*(1-u)+2);}}}
                    // The flower opens under him and shuts over him.
                    const R=S*.17*clamp((q-.08)/.14);if(R>1&&boom<=0){const beat2=q>.36&&q<.5?1+.05*Math.sin(q*140):1,r=R*beat2,cy=by+S*.05;for(let i=0;i<7;i++){const a=-Math.PI/2+(i-3)*(.42*(1-shut)+.1),l=r*1.55;for(let d=0;d<l;d+=2){const u=d/l,z=Math.sin(u*Math.PI*.92)*r*.46*(1+shut*.25)+1,e=a+(i-3)*.1*shut*u*-2.2;disc(g,col(m,1),X+Math.cos(e)*d,cy+Math.sin(e)*d,z+2);}for(let d=0;d<l;d+=2){const u=d/l,z=Math.sin(u*Math.PI*.92)*r*.46*(1+shut*.25),e=a+(i-3)*.1*shut*u*-2.2;disc(g,col(m,i%2?2:3),X+Math.cos(e)*d,cy+Math.sin(e)*d,z);}}
                        if(shut<1){disc(g,col('gold',2),X,cy,r*.34);disc(g,col('gold',4),X,cy-2,r*.24);}else for(let i=0;i<5;i++)for(let d=0;d<r*1.3;d+=2)g(col(m,4),X+Math.sin((i-2)*.32)*Math.sin(d/(r*1.3)*Math.PI)*r*.9,cy-d-r*.1,1,2);
                        for(const d of[-1,1])for(let j=0;j<r*.9;j++){const u=j/(r*.9);g(col('forest',2),X+d*j-1,cy+r*.1+Math.sin(u*3)*r*.16,3,r*.22*(1-u)+1);}}
                    if(q>.44&&boom<.55){const k=clamp((q-.44)/.06)*clamp((.24-boom)/.1);show(k,top+S*.62+(y-top-S*.62)*slam);}
                    if(boom>0){const cy=y-S*.16;for(let ring=0;ring<3;ring++)for(let i=0;i<11;i++){const a=i/11*TAU+ring*.3+boom*.7,d=S*(.05+boom**.6*(.52-ring*.13)),z=S*.075*(1-boom)*(1-ring*.15)+1,co=Math.cos(a),si=Math.sin(a);for(const[e,t]of[[1.35,1],[1,ring===1?4:3-ring%2]])for(let j=-4;j<=4;j++){const w=z*.62*Math.cos(j/4.6*1.57)*e;disc(g,col(m,t),X+co*(d+j*z*.42),cy+si*(d+j*z*.42)*.8,w);}}if(boom<.4)disc(g,'#fff',X,cy,S*.2*(1-boom*2.4));shockRing(g,m,X,cy,S*(.12+boom*.55),S*.02*(1-boom)+1);seal(X,y,S*(.3+boom*.5),.16,beat*.05,2);}
                }else{
                    if(q>.34&&q<.52)for(let i=0;i<18;i++){const a=i*2.4,u=1-((beat/26+rnd(i))%1);g(i%2?col(m,4):'#fff',X+Math.cos(a)*S*.34*u,by+Math.sin(a)*S*.3*u,2,2);}
                    if(boom<=0)for(let i=0;i<14;i++){const u=(beat/40+rnd(i))%1;g(col(i%3?m:'pink',4),X+(rnd(i+3)-.5)*S*1.3+Math.sin(u*8+i)*6,y-u*S*.7,3,2);}
                    if(boom>0&&boom<.25){const f=1-boom/.25;for(let x=-S*.8;x<S*.8;x+=3){const z=S*.03*f*(1-Math.abs(x)/(S*.8));g('#fff',X+x,y-z,3,z*2+1);}}
                    if(boom>0)for(let i=0;i<54;i++){const a=rnd(i)*TAU,d=S*(.08+boom**.7*(.35+rnd(i+3)*.6)),z=(1-boom)*5+1;g(i%4===0?'#fff':col(i%4===1?'pink':m,i%2?4:3),X+Math.cos(a)*d+Math.sin(boom*9+i)*4,y-S*.2+Math.sin(a)*d*.75+boom*boom*S*.16,z*1.5,z);}
                }},
            // The sun comes down on the rival while the Bushido cuts from the other side; with the click it opens in two.
            bushido(g,v,back){const{S,q,beat,dir}=v,X=v.gather!=null&&!v.tx?v.x:v.tx,y=v.y+2,w=v.gather,skin=v.skin,r=S*.3;
                // In the vertical picture the spirit comes closer, so it is never cut by the edge.
                const room=dir>0?v.x-v.left:v.left+v.W-v.x,spiritX=v.x-Math.min(S*.2,room-S*.26);
                const half=(cx,cy,up,k)=>{for(let j=-Math.floor(r);j<=r;j++){const e=Math.sqrt(r*r-j*j),split=-j/.32;let a=-e,b=e;if(up===true)b=Math.min(b,split);else if(up===false)a=Math.max(a,split);if(b<=a)continue;g(col('crim',1),cx+a-1,cy+j,b-a+2,1);g(col('red',2),cx+a,cy+j,b-a,1);const f2=(r*.84)**2-(j+r*.06)**2;if(f2>0){const f=Math.sqrt(f2),l=Math.max(a,-f-r*.06),z=Math.min(b,f-r*.06);if(z>l)g(col('red',3),cx+l,cy+j,z-l,1);}}
                    if(k>0)for(let i=-r;i<r;i+=1.5){const yy=-i*.32;if(i*i+yy*yy<r*r)g('#fff',cx+i,cy+yy-1,2,2);}};
                const cuts=(n,k,wide)=>{for(let i=0;i<n;i++){const a=[-.5,.45,-1.1,.12,1.05,-.2,.8,-.8][i],L=S*(.3+rnd(i)*.16),cx=X+(rnd(i+3)-.5)*S*.1,cy=y-S*.17+(rnd(i+6)-.5)*S*.12;for(let d=-L;d<=L;d+=1.5){const z=(1-Math.abs(d)/L)**.6*wide;if(z<.4)continue;const px=cx+Math.cos(a)*d,py=cy+Math.sin(a)*d;if(wide>2)g(col(v.m,3),px-z,py-z,z*2,z*2);g('#fff',px-z*.5,py-z*.5,Math.max(1,z),Math.max(1,z));}}};
                if(w!=null){
                    const fall=clamp(w*1.7),cy=y-S*(.72-.42*fall*fall);
                    if(back){half(X,cy,null,0);FIGURES.bushido[skin]((c,a,b,ww,h)=>{if(b<y)g(c,dir>0?a:2*v.x-a-ww,b,ww,Math.min(h,y-b));},col,spiritX,y,S*.0062,clamp(w*2),clamp((w-.72)/.2),beat);}
                    else{const n=Math.floor(clamp((w-.26)/.36)*8.99);cuts(n,1,1.6);for(let i=0;i<20;i++){const a=rnd(i)*TAU,d=S*.5*(1-((beat/18+rnd(i+4))%1));g(i%3?'#d9d9dc':'#fff',X+Math.cos(a)*d,y-S*.2+Math.sin(a)*d*.7,3,2);}}
                    return;}
                const open=clamp((q-.04)/.7),slide=open*open*S*.34,fade=clamp((1-q)/.25);
                if(back){if(fade>0){half(X+slide*.95,y-S*.3-slide*.3+open*open*S*.1,false,1);half(X-slide*.95,y-S*.3+slide*.3+open*open*S*.18,true,1);}
                    if(q<.4)FIGURES.bushido[skin]((c,a,b,ww,h)=>{if(b<y)g(c,dir>0?a:2*v.x-a-ww,b,ww,Math.min(h,y-b));},col,spiritX,y,S*.0062,clamp((.4-q)/.3),1,beat);
                    if(q<.5)crossCut(g,v.m,X-S*.24+q*S*.5*dir,y-S*.2,S*.34,S*.07,q,true);}
                else{const k=clamp((q-.02)/.08)*clamp((.5-q)/.4);cuts(8,k,Math.max(0,k*S*.011));if(q<.12)gleam(g,v.x+dir*S*.05,y-S*.13,S*.2*(1-q/.12));
                    for(let i=0;i<30;i++){const a=rnd(i)*TAU,d=q*S*(.3+rnd(i+2)*.7);if(q<.7)g(i%3?col('red',3):'#fff',X+Math.cos(a)*d,y-S*.2+Math.sin(a)*d*.7+q*q*S*.2,(1-q)*5+1,(1-q)*4+1);}}},
            // As PolKent wrote it: legs open, two turns with the sword held out, he ends low with the sword behind him and its
            // trail going out; he stands up, and sword and shield come back inside rings of light.
            guardian(g,v,back){const{S,q,beat,dir,J}=v,y=v.y+2,tip=J.tip||[v.x,y-S*.2],hand=J.hR||tip,a=Math.atan2(tip[1]-hand[1],tip[0]-hand[0]),low=v.gather!=null;
                const figure=k=>{if(k>0)FIGURES.guardian[v.skin]((c,px,b,ww,h)=>{if(b<y)g(c,dir>0?px:2*v.x-px-ww,b,ww,Math.min(h,y-b));},col,v.x-S*.02,y-S*.02,S*.0058,k,0,beat);};
                if(low){if(back){figure(1);ringEye(g,col('sky',3),v.x,y,S*.2,S*.035,2);}
                    // The sword is on his far side, so its light goes behind him.
                    if(back)lightBlade(g,hand[0],hand[1],a,S*.34,S*.026,beat,1.3);
                    else for(let i=0;i<14;i++)g(i%3?col('sky',4):'#fff',v.x+(rnd(i)-.5)*S*.5,y-((rnd(i+6)+beat/40)%1)*S*.35,2,4);return;}
                const spin=clamp((q-.02)/.52),dim=q<.55?1:clamp((.76-q)/.21),turn=(J.yaw||0)+1.55,swept=spin*TAU*2;
                if(back)figure(clamp((.5-q)/.2));
                if(q<.6){if(dim>0)circleSlash(g,'sky',v.x,y,S*(.86+spin*.24),dir<0?Math.PI-turn:turn,swept,dir,clamp(.35+spin*.75),dim,back);}
                else{if(dim>0){circleSlash(g,'sky',v.x,y,S*1.1,dir<0?Math.PI-turn:turn,4.4*dim,dir,1,dim*.8,back,false);}
                    if(back&&q<.8)lightBlade(g,hand[0],hand[1],a,S*.3*clamp((.8-q)/.14),S*.02,beat,.6);}
                for(const o of[.1,.32])if(q>o&&q<.85)floorRing(g,'sky',v.x,y,S*(.22+(q-o)*1.15),back,q>.6?2:4);
                if(q>.76){const k=clamp((q-.76)/.2),f=1-k;for(const[p,o]of[[J.hR,0],[J.shield||J.hL,.12]])if(p){const z=clamp((k-o)*1.3);if(z>0&&z<1){ringEye(g,'#fff',p[0],p[1],S*(.03+z*.1),S*(.012+z*.035),2,back?-1:1);ringEye(g,col('sky',3),p[0],p[1]-S*.04+z*S*.08,S*(.05+z*.06),S*(.018+z*.02),2,back?-1:1);if(!back)flare(g,p[0],p[1],S*.16*Math.sin(z*Math.PI),'#fff',1);}}
                    if(!back)for(let i=0;i<16;i++)g(i%2?'#fff':col('sky',4),v.x+(rnd(i)-.5)*S*.4,y-S*.05-((rnd(i+4)+k)%1)*S*.3,2*f+1,3*f+1);}}
        };
        function bolt(g,m,x,y0,y1,seed,w,wide=26){const n=Math.max(2,Math.round((y1-y0)/(w>8?30:17))),step=(y1-y0)/n,p=[];for(let i=0;i<=n;i++)p.push(i===n?x:x+(rnd(i+seed)-.5)*wide);boltLines(g,m,p,y0,step,Math.max(1,w));}
        function dust(g,v,q){for(let i=0;i<34;i++){const t=q*(.8+rnd(i+30)*.5),up=t*v.S*1.15*rnd(i+9)-t*t*v.S*.55;if(up<0)continue;const z=2+Math.round(rnd(i+2)*5),x=v.x+(rnd(i)-.5)*v.S*(1+t*.9);g(col('stone',0),x-1,v.y-up-1,z+2,z+2);g(col('stone',i%3?2:3),x,v.y-up,z,z);}}
        function smoke(g,x,y,r,k,seed=0){for(let i=0;i<9;i++){const a=i/9*TAU+seed,d=r*(.3+k*.9),q=r*(.42-k*.36)*(1+rnd(i+seed)*.4);if(q<1)continue;disc(g,col('violet',i%3?1:2),x+Math.cos(a)*d,y+Math.sin(a)*d*.8,q+1);disc(g,col('violet',i%2?3:2),x+Math.cos(a)*d-1,y+Math.sin(a)*d*.8-1,q*.7);}}
        const layers=new Map();
        // o: archetype, skin, look, x, y (feet), y0 (height of the blow), tx, dir, dirY, and gather 0-1 or q 0-1.
        function drawUltraWorld(ctx,layer,bounds,o,time=0){
            if(typeof document==='undefined')return false;
            const s=pixelFighterScale(17.5),[artW,artH]=bounds.art||[bounds.right-bounds.left,bounds.bottom-bounds.top],art=Math.min(artH/s,artW/s*1.15),cell=s*Math.max(1,Math.round(art/260)),left=Math.floor(bounds.left/cell)-1,top=Math.floor(bounds.top/cell)-1;
            const W=Math.ceil((bounds.right-bounds.left)/cell)+3,H=Math.ceil((bounds.bottom-bounds.top)/cell)+3,key=layer+(W>H?'w':'t');
            let cv=layers.get(key);if(!cv){cv=document.createElement('canvas');layers.set(key,cv);}
            if(cv.width<W||cv.height<H||cv.width>W*2){cv.width=W+24;cv.height=H+24;}
            const x2=cv.getContext('2d');x2.clearRect(0,0,cv.width,cv.height);
            const v={S:art*s/cell,W,H,left,top,m:tone(o.archetype,o.skin,o.look),x:o.x/cell,y:o.y/cell,y0:o.y0/cell,tx:(o.tx??o.x)/cell,dir:o.dir<0?-1:1,dirY:o.dirY||0,gather:o.gather??null,q:clamp(o.q||0),fly:(o.fly||0)/cell,turn:o.turn||0,swept:o.swept||0,u:1/cell,beat:Math.floor(time/45)%4096,skin:pxSkinIndex(o.skin),J:{}};
            const kind=pixelFighterKind(o.archetype),art2=PxArt.ultraFrame(kind,o.gather!=null?'gather':'blow',o.gather??v.q),j=art2&&pixelFighterSprite(kind,art2.state,art2.frame,1,false,o.skin,o.look)?.joints;
            if(j)for(const k in j)v.J[k]=Array.isArray(j[k])?[v.x+v.dir*j[k][0]*s/cell,v.y+j[k][1]*s/cell]:j[k];
            v.shade=(st,fr,px,py,dir,al)=>shadowBody(x2,{k:kind,s:o.skin,l:o.look},Math.round(px)-left,Math.round(py)-top,s/cell,dir,st,fr,al);
            ULTRA[kind](brush(x2,-left,-top),v,layer==='back');
            const smoothing=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=false;ctx.drawImage(cv,0,0,W,H,left*cell,top*cell,W*cell,H*cell);ctx.imageSmoothingEnabled=smoothing;return true;
        }
        // From an effect in play to its painting. The Guardián and the Shinobi carry theirs with them.
        function drawUltraEffect(ctx,layer,ef,bounds,fx,fy,time,host){
            const w=ef.who,age=ef.maxTimer-ef.timer,moving=ef.type==='spinOrb'||ef.type==='bladeSpin',R=17.5;
            const x=moving&&host?host.x:ef.type==='energyWave'?ef.x:ef.cx??ef.x,floor=ef.type==='titanQuake'?ef.y:(moving&&host?fy:ef.type==='katanaWave'?ef.y+6:ef.y)+R;
            // The blade of light prolongs the real sword, so it follows the turn of the drawing.
            let turn=0;if(ef.type==='bladeSpin'){const from=PxArt.POWER_RELEASE.guardian,at=clamp(age/30)*(24-from),fr=Math.min(22,from+Math.floor(at)),a=joints(w.k,w.s,w.l,fr)?.yaw||0,b=joints(w.k,w.s,w.l,fr+1)?.yaw??a;turn=a+(b-a)*clamp(at+from-fr)+.1;}
            return drawUltraWorld(ctx,layer,bounds,{archetype:w.k,skin:w.s,look:w.l,x,y:floor,y0:floor-R*1.45,tx:ef.tx??ef.x,dir:moving&&host?host.facing:ef.dir??((ef.tx??ef.x)<x?-1:1),dirY:ef.dirY||0,q:age/ef.maxTimer,fly:age*(ef.speed||0),turn,swept:age/ef.maxTimer*760/180*Math.PI},time);
        }
        // ---- The ultra --------------------------------------------------------
        // v1.44 · The Bushido's cut opens the whole picture: both halves slide along the blade and close again (q 0-1).
        let splitCanvas=null;
        function drawUltraSplit(ctx,viewW,viewH,q,dir=1){
            const k=clamp((q-.03)/.07)*clamp((.44-q)/.2);if(k<=0||typeof document==='undefined')return false;
            const src=ctx.canvas,cv=splitCanvas||(splitCanvas=document.createElement('canvas'));if(cv.width!==src.width||cv.height!==src.height){cv.width=src.width;cv.height=src.height;}
            const c2=cv.getContext('2d');c2.clearRect(0,0,cv.width,cv.height);c2.drawImage(src,0,0);
            const u=Math.min(viewW,viewH),side=dir<0?-1:1,a=-.3*side,cx=Math.cos(a),sy=Math.sin(a),slide=u*.045*k,gap=u*.011*k,R=viewW+viewH,mx=viewW/2,my=viewH*.52;
            ctx.save();ctx.fillStyle='#0b0610';ctx.fillRect(0,0,viewW,viewH);
            for(const h of[-1,1]){const ox=(h*slide)*cx-h*gap*sy,oy=(h*slide)*sy+h*gap*cx;ctx.save();ctx.beginPath();
                ctx.moveTo(mx-cx*R+ox,my-sy*R+oy);ctx.lineTo(mx+cx*R+ox,my+sy*R+oy);ctx.lineTo(mx+cx*R-h*sy*R*2,my+sy*R+h*cx*R*2);ctx.lineTo(mx-cx*R-h*sy*R*2,my-sy*R+h*cx*R*2);ctx.closePath();ctx.clip();
                ctx.drawImage(cv,ox,oy,viewW,viewH);ctx.restore();
                ctx.strokeStyle=h<0?'#fff':col('red',3);ctx.lineWidth=u*.006;ctx.beginPath();ctx.moveTo(mx-cx*R+ox,my-sy*R+oy);ctx.lineTo(mx+cx*R+ox,my+sy*R+oy);ctx.stroke();}
            ctx.restore();return true;
        }
        // The stage behind the fighters goes dark while an ultra is in play.
        function drawUltraShade(ctx,bounds,m,strength,time){
            const a=ctx.globalAlpha,w=bounds.right-bounds.left,h=bounds.bottom-bounds.top,k=Math.ceil(clamp(strength)*5)/5;if(k<=0)return;
            ctx.globalAlpha=a*.74*k;ctx.fillStyle='#0b0714';ctx.fillRect(bounds.left-4,bounds.top-4,w+8,h+8);
            ctx.globalAlpha=a*.5*k;const beat=Math.floor(time/60);
            for(let i=0;i<22;i++){ctx.fillStyle=col(m,i%3?2:3);const x=bounds.left+((rnd(i)*w+beat*(6+i%5*3))%w),y=bounds.top+((rnd(i+50)*h-beat*(4+i%4*3))%h+h)%h,z=i%4?3:5;ctx.fillRect(Math.round(x),Math.round(y),z,z*(2+i%3));}
            ctx.globalAlpha=a;
        }
        function sky(g,W,H,m){const n=9;for(let i=0;i<n;i++)g(i<2?'#0d0818':i<4?'#160d26':i<6?col(m,0):mixTone(m,i-5),0,i*H/n,W,H/n+1);}
        const mixTone=(m,i)=>{const a=PxArt.rgb(m,0),b=PxArt.rgb(m,1),t=i/4;return`rgb(${a.map((v,j)=>Math.round(v+(b[j]-v)*t)).join(',')})`;};
        function rays(g,m,x,y,W,H,turn,n=18){const R=Math.hypot(W,H);for(let i=0;i<n;i++){const a=(i+turn)/n*TAU,c=Math.cos(a),s=Math.sin(a);for(let d=26;d<R;d+=2){const px=x+c*d,py=y+s*d;if(px<-8||py<-8||px>W+8||py>H+8)break;const w=1+d*.045;g(col(m,i%2?1:2),px-w/2,py-w/2,w,w);}}}
        function rocks(g,W,H,tick,n){for(let i=0;i<n;i++){const t=(rnd(i)+tick/(60+i%5*14))%1,z=2+Math.round(rnd(i+3)*6),x=rnd(i+11)*W,y=H*(1-t);g(col('stone',0),x-1,y-1,z+2,z+2);g(col('stone',i%3?1:2),x,y,z,z);g(col('stone',3),x,y,z*.6,1);}}
        function floor(g,W,H,y,m){g(col(m,1),0,y,W,H-y);g(col(m,3),0,y,W,1);g(col(m,2),0,y+1,W,2);for(let i=0;i<W/9;i++)g(col(m,0),(i*23)%W,y+5+(i*7)%Math.max(1,H-y-5),5+i%4*2,1);}
        // ---- v1.44 · Figures of the ultras ------------------------------------
        // Every fighter has one of its own, named by the ultra. `u` is a hundredth of its height, `k` how much of it has
        // appeared, `cut` how far its blow has gone and `c` gives the colours, so the same figure is also painted in greys.
        const grey=(m,k)=>{const[r,a,b]=PxArt.rgb(m,k),v=Math.round(r*.3+a*.59+b*.11);return`rgb(${v},${v},${v})`;};
        function halo(g,color,x,y,r,w=2){const n=Math.ceil(r*TAU/w);for(let i=0;i<n;i++){const a=i/n*TAU;g(color,x+Math.cos(a)*r-w/2,y+Math.sin(a)*r-w/2,w+1,w+1);}}
        function ringEye(g,color,x,y,rx,ry,w=2,part=0){const n=Math.ceil(Math.max(rx,ry)*TAU/w);for(let i=0;i<n;i++){const a=i/n*TAU,s=Math.sin(a);if(part&&(s<0)!==(part<0))continue;g(color,x+Math.cos(a)*rx-w/2,y+s*ry-w/2,w,w);}}
        // A long robe with wide sleeves; both arms hold the blade, which goes from raised to the ground with `cut`.
        function robed(g,c,x,y,u,cloth,inner,hair,cut,tick){
            for(let j=0;j<64*u;j++){const k=j/(64*u),w=(7+k*k*24+Math.sin(k*9+tick*.12)*k*2)*u;g(c(cloth,1),x-w-1,y-64*u+j,w*2+2,1);g(c(cloth,2),x-w,y-64*u+j,w*1.75,1);g(c(cloth,3),x-w,y-64*u+j,w*.8,1);g(c(inner,2),x-w*.12+k*4*u,y-64*u+j,w*.34,1);}
            g(c('gold',3),x-9*u,y-52*u,18*u,6*u);
            for(let j=0;j<56*u;j++){const k=j/(56*u);g(c(hair,1),x-(11+k*5)*u-Math.sin(k*5+tick*.1)*3*u*k,y-84*u+j,7*u,1);}
            disc(g,c(hair,1),x-1*u,y-78*u,9.5*u);disc(g,c('skinA',3),x+1.5*u,y-76*u,7*u);g(c(hair,0),x-6*u,y-85*u,14*u,4*u);g(c(hair,0),x+1*u,y-77*u,2.2*u,2*u);g(c(hair,0),x+5.5*u,y-77*u,2.2*u,2*u);
            const a=-1.1+cut*1.8,hx=x+Math.cos(a)*24*u,hy=y-58*u+Math.sin(a)*24*u;
            for(const z of[1,0])for(let i=0;i<=16;i++){const k=i/16,px=x+(hx-x)*k,py=y-58*u+(hy-y+58*u)*k,r=(4+k*4)*u;disc(g,c(cloth,z?1:3),px,py+(k*4+z)*u,r+z);}
            return[hx,hy,a];
        }
        function bigBlade(g,c,x,y,a,len,w){for(const z of[1,0])for(let d=0;d<len;d+=1.5){const k=d/len,r=w*(k>.86?(1-k)/.14:1),b=a+k*k*.12;if(z)g(c('steel',1),x+Math.cos(b)*d-r-1,y+Math.sin(b)*d-r-1,r*2+2,r*2+2);else g(k>.1?'#fff':c('gold',3),x+Math.cos(b)*d-r,y+Math.sin(b)*d-r,r*2,r*2);}}
        // The four signs of the Shinobi: wind, fire, shadow and moon, drawn with a brush.
        const SIGNS=[[[-.5,-.6,.5,-.7],[-.5,-.6,-.6,.7],[.5,-.7,.7,.7],[-.2,-.3,.3,-.35],[0,-.3,0,.5],[-.25,.05,.25,.05],[-.3,.5,.35,.45]],[[0,-.8,0,-.1],[0,-.1,-.6,.7],[0,-.1,.6,.7],[-.55,-.35,-.35,.05],[.55,-.4,.3,.05]],[[-.5,-.7,.1,-.7],[-.5,-.7,-.5,-.15],[.1,-.7,.1,-.15],[-.5,-.42,.1,-.42],[-.6,-.1,.2,-.1],[-.2,.1,-.2,.75],[-.5,.3,-.55,.6],[.1,.3,.2,.6],[.65,-.7,.35,-.35],[.7,-.25,.35,.15],[.75,.2,.3,.75]],[[-.35,-.75,-.35,.3],[-.35,.3,-.6,.75],[-.35,-.75,.45,-.75],[.45,-.75,.45,.7],[.45,.7,.2,.6],[-.35,-.35,.45,-.35],[-.35,.05,.45,.05]]];
        function signOf(g,n,x,y,r,c){for(const[a,b,d,e]of SIGNS[n])for(let i=0;i<=30;i++){const q=i/30,w=r*(.1+.05*Math.sin(q*Math.PI))*(1.15-q*.4);g(c,x+(a+(d-a)*q)*r-w/2,y+(b+(e-b)*q)*r-w/2,w,w);}}
        const FIGURES={
            kame:[
                // Kai · the dragon: it climbs in coils out of the light and looks where he looks.
                (g,c,x,y,u,k,cut,tick)=>{const N=60,at=i=>{const q=i/N;return[x-10*u+Math.sin(q*8.6+tick*.03)*46*u*(1-q*.55),y+8*u-q*98*u*k];};
                    for(let i=0;i<N;i++){const[a,b]=at(i),r=(7+Math.sin(i/N*3)*8)*u;if(i%6===0)for(let z=i;z<i+9&&z<N;z++){const[e,f]=at(z);disc(g,c('cyan',0),e,f,(7+Math.sin(z/N*3)*8)*u+1);}disc(g,c('cyan',i%4<2?2:1),a,b,r);disc(g,c('gold',i%2?3:2),a+r*.35,b+r*.35,r*.45);if(i%3===0)poly(g,c('gold',2),a-r*.7,b,u,1,[0,-5,-12,-9,-3,5]);}
                    const[hx,hy]=at(N);for(const o of[-1,1])for(let i=0;i<34;i++)g(c('gold',3),hx+(28+i*.9)*u,hy+(o>0?4:-8)*u+Math.sin(i*.28+tick*.09)*6*u+o*i*.6*u,1.8*u,1.8*u);head(g,c,'dragon',hx+6*u,hy,u*.62*clamp(k*1.6));},
                // Mara · the supernova: a star that swallows its planets.
                (g,c,x,y,u,k,cut,tick)=>{const cy=y-66*u,R=(30+Math.sin(tick*.08)*2)*u*k;for(let i=0;i<28;i++){const a=i/28*TAU+tick*.006,l=R*(1.9+rnd(i)*1.4);for(let d=R;d<l;d+=2){const w=(1-(d-R)/(l-R))*4*u+1;g(c('gold',i%3?2:1),x+Math.cos(a)*d-w/2,cy+Math.sin(a)*d-w/2,w,w);}}
                    for(const[q,t,b]of[[1.5,1,-1],[1.95,2,-1]])ringEye(g,c('orange',t+1),x,cy,R*q,R*q*.3,2.4*u,b);for(const[q,m,t]of[[1.12,'orange',2],[1,'gold',3],[.8,'gold',4]])disc(g,c(m,t),x,cy,R*q);disc(g,'#fff',x,cy,R*.6);for(let i=0;i<9;i++)disc(g,c('gold',4),x+Math.cos(i*2.1+tick*.03)*R*.72,cy+Math.sin(i*1.7)*R*.6,R*.12);
                    for(const[q,t]of[[1.5,1],[1.95,2]])ringEye(g,c('orange',t+1),x,cy,R*q,R*q*.3,2.4*u,1);for(let i=0;i<3;i++){const a=tick*.03+i*2.1,q=[1.5,1.95,1.95][i];if(Math.sin(a)>-.3)disc(g,c(['blue','pink','teal'][i],3),x+Math.cos(a)*R*q,cy+Math.sin(a)*R*q*.3,5*u);}},
                // Bruno · the mountain: it rises with two fists of stone.
                (g,c,x,y,u,k,cut,tick)=>{const Y=y+(1-k)*112*u;poly(g,c('stoneD',0),x,Y,u,1,[-92,8,-62,-40,-48,-34,-14,-104,4,-110,24,-78,38,-66,56,-44,70,-34,94,8]);poly(g,c('stoneD',2),x,Y,u,1,[-88,8,-60,-37,-47,-31,-13,-101,4,-107,0,-60,-18,-30,-8,8]);poly(g,c('stoneD',1),x,Y,u,1,[4,-107,23,-76,37,-64,55,-42,69,-32,90,8,-8,8,-18,-30,0,-60]);
                    poly(g,c('ice',4),x,Y,u,1,[-32,-66,-13,-101,4,-107,23,-76,30,-70,18,-62,10,-70,2,-54,-8,-68,-18,-56,-24,-66]);poly(g,'#fff',x,Y,u,1,[-28,-70,-13,-101,4,-107,2,-76,-8,-74,-18,-64]);for(let i=0;i<5;i++)for(let j=0;j<26;j++)g(c('gold',j%5?3:4),x+(-50+i*26+Math.sin(j*.7+i*2)*5+j*.4)*u,Y+(6-j*1.6)*u,2.2*u,2*u);
                    for(const d of[-1,1]){const fx=x+d*62*u,fy=y-(46*k+Math.sin(tick*.05+d)*2-8)*u;head(g,c,'fist',fx,fy,u*.62,d);}},
                // Lobo · Fenrir: the wolf that broke its chain.
                (g,c,x,y,u,k,cut,tick)=>{const Y=y-(62*k-10)*u;poly(g,c('steelD',0),x,y,u,1,[-86,6,-70,-34*k,-84,-40*k,-58,-54*k,-64,-70*k,-30,-74*k,10,-60*k,34,-20*k,44,6]);poly(g,c('steelD',1),x,y,u,1,[-76,6,-60,-30*k,-70,-38*k,-46,-48*k,-20,-60*k,8,-50*k,26,-16*k,34,6]);
                    for(let i=0;i<9;i++)poly(g,c('steelD',2),x+(-58+i*10)*u,y-(8+i%3*12)*u*k,u,1,[0,-14,8,0,0,10,-3,0]);head(g,c,'wolf',x-4*u,Y,u*.92);
                    for(let i=0;i<11;i++){const a=-2.6+i*.3,px=x+Math.cos(a)*-54*u+i*3*u,py=y-(10+Math.sin(a+tick*.04)*7+(i>6?(i-6)*9:0))*u;ringEye(g,c('gold',i%2?2:3),px,py,6*u,3.6*u,2.4*u);}}],
            ninja:[
                // Rin · Arashi: the storm has eyes.
                (g,c,x,y,u,k,cut,tick)=>{const cy=y-74*u;for(let q=0;q<5;q++)for(let i=0;i<44;i++){const z=i/44,a=q/5*TAU+z*3.6-tick*.03,d=(12+z*66)*u*k,r=(5+z*12)*u;disc(g,c('dpurp',(i+q)%4?2:1),x+Math.cos(a)*d,cy+Math.sin(a)*d*.62,r);if(i%3===0)disc(g,c('violet',3),x+Math.cos(a)*d-2*u,cy+Math.sin(a)*d*.62-3*u,r*.6);if(i%5===0)disc(g,c('violet',4),x+Math.cos(a)*d-3*u,cy+Math.sin(a)*d*.62-5*u,r*.3);}
                    disc(g,c('dpurp',0),x,cy,19*u*k);for(const o of[-1,1])poly(g,c('cyan',4),x+o*9*u,cy,u*k,o,[-6,1,9,-7,7,4,-1,6]);poly(g,c('cyan',3),x,cy+11*u,u*k,1,[-13,-2,-7,3,-3,-1,2,4,6,-1,13,-3,6,8,-6,8]);
                    for(let i=0;i<4;i++)if(rnd(i+(tick>>3))>.35){let a=x+(-60+i*40)*u,b=cy+26*u;for(let j=0;j<6;j++){const e=a+(rnd(i*7+j+(tick>>3))-.5)*22*u,f=b+9*u;line(g,c('cyan',2),a,b,e,f,3);line(g,'#fff',a,b,e,f,1);a=e;b=f;}}},
                // Kitsu · Inari: the white fox and its nine tails.
                (g,c,x,y,u,k,cut,tick)=>{for(const z of[1,0])for(let i=0;i<9;i++){const a=-Math.PI*(.06+i/8*.88)+Math.sin(tick*.03+i)*.05;for(let d=0;d<92*k;d+=2){const q=d/92,b=a+Math.sin(q*3+i+tick*.03)*.1,r=(3+Math.sin(q*Math.PI*.86)*9)*u*(1-q*.25)+z;disc(g,z?c('steel',1):q>.8?c('orange',q>.9?4:3):c('steel',i%2?3:2),x-6*u+Math.cos(b)*d*u,y-20*u+Math.sin(b)*d*u*1.06,r);}}
                    poly(g,c('steel',1),x,y,u,1,[-34,8,-28,-30,0,-52,26,-34,30,8]);poly(g,c('white',4),x,y,u,1,[-31,8,-26,-29,0,-49,23,-32,27,8]);poly(g,c('white',2),x,y,u,1,[-31,8,-26,-29,-14,-20,-10,8]);head(g,c,'fox',x+6*u,y-52*u*k,u*.74);for(let i=0;i<5;i++){const a=i/5*TAU+tick*.02,fx=x+Math.cos(a)*72*u,fy=y-58*u+Math.sin(a)*42*u;disc(g,c('ember',3),fx,fy,5*u);disc(g,c('gold',3),fx,fy+u,3.4*u);poly(g,c('ember',3),fx,fy,u,1,[-5,-1,1,-14,5,-1]);disc(g,'#fff',fx,fy+2*u,1.6*u);}},
                // Seki · Hayate: the falcon that comes down with the wind.
                (g,c,x,y,u,k,cut,tick)=>{for(let i=0;i<20;i++){const q=(rnd(i)+tick/80)%1;g(c('steel',i%3?2:4),x+(-100+q*200)*u,y-(8+rnd(i+5)*120)*u,(16+rnd(i+2)*40)*u,1.6*u);}head(g,c,'falcon',x+4*u,y-(44+Math.sin(tick*.06)*3)*u,u*.92*clamp(k*1.3));},
                // Cuervo · Tengu: the red mask between two black wings.
                (g,c,x,y,u,k,cut,tick)=>{const f=Math.sin(tick*.05)*5;for(const d of[-1,1])for(const[l,o]of[[0,0],[2,5]])poly(g,c('crow',l),x-8*u,y-58*u,u*k,d,[8,14-o*.5,30,-40-f+o,62,-62-f*2+o,96-o*1.5,-58-f*2+o,84-o,-40-f+o,98-o*2,-34-f+o,82-o,-20+o*.5,92-o*2,-8,70-o,2,76-o*2,18-o,50,18-o,40,34-o,20,26-o]);
                    for(let i=0;i<14;i++){const q=(rnd(i)+tick/160)%1;poly(g,c('crow',1),x+(rnd(i+4)-.5)*180*u,y-(110-q*115)*u,u*.6,i%2?1:-1,[-6,0,4,-4,9,0,3,3]);}head(g,c,'tengu',x-6*u,y-60*u*clamp(k*1.2),u*.8);}],
            esmeralda:[
                // Silva · Avalon: the island in the mist, with its tower and the apple tree.
                (g,c,x,y,u,k,cut,tick)=>{const Y=y-(58+Math.sin(tick*.05)*2)*u+(1-k)*40*u,w=k;for(let j=0;j<46*k;j++){const z=(62-j*1.25)*(1-(j%7<2?.08:0));if(z<2)break;g(c('stone',0),x-z*u*w-1,Y+j*u,z*2*u*w+2,u+1);g(c('stone',j%9<4?2:1),x-z*u*w,Y+j*u,z*1.3*u*w,u+1);g(c('stone',3),x-z*u*w,Y+j*u,z*.4*u*w,u+1);}
                    poly(g,c('forest',1),x,Y,u*k,1,[-68,4,-54,-8,-20,-15,20,-13,52,-8,68,4,40,9,-44,9]);poly(g,c('green',3),x,Y,u*k,1,[-63,1,-50,-8,-20,-14,18,-12,48,-7,60,1,30,3,-40,3]);
                    for(const[o,W,H]of[[14,16,52],[30,11,34],[3,10,30]]){g(c('stone',1),x+o*u*k-1,Y-(H+8)*u*k,W*u*k+2,H*u*k);g(c('white',3),x+o*u*k,Y-(H+8)*u*k,W*u*k,H*u*k);g(c('white',4),x+o*u*k,Y-(H+8)*u*k,W*.4*u*k,H*u*k);poly(g,c('blue',2),x+(o+W/2)*u*k,Y-(H+8)*u*k,u*k,1,[-W*.7,0,0,-W*1.5,W*.7,0]);g(c('gold',4),x+(o+W*.35)*u*k,Y-(H*.72+8)*u*k,W*.25*u*k,5*u*k);}
                    for(let j=0;j<26*k;j++)g(c('bark',2),x-32*u*k-(2+j*.03)*u,Y-(8+j)*u,5*u,u+1);for(let i=0;i<9;i++){const a=i/9*TAU;disc(g,c('forest',i%2?1:2),x-(30-Math.cos(a)*15)*u*k,Y-(44-Math.sin(a)*10)*u*k,9*u*k);}disc(g,c('green',3),x-33*u*k,Y-47*u*k,12*u*k);for(let i=0;i<7;i++)disc(g,c('red',3),x-(30+Math.cos(i*2.1)*15)*u*k,Y-(44+Math.sin(i*1.7)*10)*u*k,2.4*u);
                    for(let i=0;i<9;i++){const q=(tick/260+i/9)%1;g(c('white',i%2?3:4),x+(-110+q*200)*u,Y+(8+i%4*9)*u,(34+i%3*16)*u,3.4*u);}},
                // Selene · Eclipse: the black sun with its crown and a ring.
                (g,c,x,y,u,k,cut,tick)=>{const cy=y-66*u,R=38*u*k;for(let i=0;i<30;i++){const a=i/30*TAU+tick*.006,l=R*(1.5+rnd(i)*.9+Math.sin(tick*.1+i)*.08);for(let d=R;d<l;d+=1.5){const w=(1-(d-R)/(l-R))*5*u+1;g(c(i%2?'violet':'pink',i%3?3:2),x+Math.cos(a)*d-w/2,cy+Math.sin(a)*d-w/2,w,w);}}
                    ringEye(g,c('violet',4),x,cy,R*1.95,R*.42,3*u,-1);disc(g,c('violet',3),x,cy,R*1.14);disc(g,'#fff',x,cy,R*1.06);disc(g,'#07040f',x,cy,R);disc(g,c('dpurp',0),x-R*.12,cy-R*.1,R*.8);disc(g,'#07040f',x-R*.02,cy,R*.78);
                    gleam(g,x+R*.72,cy-R*.72,R*.5);disc(g,'#fff',x+R*.72,cy-R*.72,R*.16);ringEye(g,c('violet',4),x,cy,R*1.95,R*.42,3*u,1);ringEye(g,'#fff',x,cy,R*1.86,R*.38,1.2*u,1);for(let i=0;i<14;i++)g('#fff',x+Math.cos(i*2.4)*R*(1.6+i%4*.3),cy+Math.sin(i*2.4)*R*(1.3+i%3*.3),2*u,2*u);},
                // Ceniza · Phoenix: the bird that comes back from the ashes.
                (g,c,x,y,u,k,cut,tick)=>{const f=Math.sin(tick*.09)*6+cut*10,cy=y-58*u;for(const d of[-1,1])for(const[m,l,q]of[['crim',2,1],['ember',3,.86],['gold',3,.62]])poly(g,c(m,l),x,cy,u*k*q,d,[4,10,16,-16-f*.4,44,-46-f,70,-58-f*1.4,64,-44-f,84,-46-f*1.3,72,-30-f*.8,88,-26-f,72,-14-f*.5,82,-6-f*.6,60,2,66,12,40,12,20,24]);
                    for(let i=0;i<5;i++){const a=1.57+(i-2)*.24;for(let d=14;d<62;d+=1.5){const e=Math.sin((d-14)/48*Math.PI)*4+1.4;const px=x+(Math.cos(a)*d+Math.sin(d*.1+tick*.1+i)*3)*u*k,py=cy+Math.sin(a)*d*u*k;g(c(d>50?'gold':i%2?'ember':'crim',d>50?4:3),px-e*u/2,py-e*u/2,e*u,e*u);}}
                    poly(g,c('crim',2),x,cy,u*k,1,[-13,26,-15,0,-7,-18,-4,-38,8,-46,18,-38,16,-26,12,-14,15,4,12,26,0,36]);poly(g,c('ember',3),x,cy,u*k,1,[-9,24,-11,0,-4,-18,-1,-36,8,-43,15,-37,13,-26,8,-12,10,6,8,24,0,32]);poly(g,c('gold',4),x,cy,u*k,1,[-3,22,-5,4,2,-12,6,6,4,22,0,26]);poly(g,c('gold',2),x,cy,u*k,1,[16,-39,30,-33,17,-31]);
                    for(let i=0;i<4;i++)poly(g,c('gold',i%2?3:4),x,cy,u*k,1,[2+i*2,-43,-10+i*2-f*.3,-62-i*4,6+i*2,-46]);g('#fff',x+9*u*k,cy-39*u*k,3.6*u,3*u);g('#2a0508',x+10.5*u*k,cy-38.6*u*k,1.6*u,2*u);for(let i=0;i<22;i++){const q=(rnd(i)+tick/80)%1;g(c(i%2?'gold':'orange',4),x+(rnd(i+4)-.5)*170*u,y-q*130*u,2.6*u*(1-q)+1,2.6*u*(1-q)+1);}},
                // Raíz · Gaia: the first tree, and it is looking.
                (g,c,x,y,u,k,cut,tick)=>{const H=70*k;for(let j=0;j<H;j++){const q=j/70,w=(15+(1-q)**4*30+q**5*16)*u;g(c('bark',0),x-w-1,y+6*u-j*u,w*2+2,u+1);g(c('bark',2),x-w,y+6*u-j*u,w*2,u+1);g(c('bark',3),x-w,y+6*u-j*u,w*.6,u+1);g(c('bark',1),x+w*.4,y+6*u-j*u,w*.6,u+1);if(j%6<2)g(c('bark',1),x-w*.5+Math.sin(j)*w*.4,y+6*u-j*u,w*.4,u+1);}
                    for(const d of[-1,1])for(let j=0;j<34*k;j++){const q=j/34;g(c('bark',2),x+d*(10+j*1.3)*u,y-(56+j*.9)*u,4*u,(9-q*5)*u);}
                    for(const[a,b,r]of[[-58,78,17],[58,78,17],[-34,90,21],[36,90,21],[0,84,20],[-62,98,15],[62,99,15],[-42,112,18],[42,113,18],[0,106,24],[-18,126,17],[20,127,17]]){const X=x+a*u*k,Y=y-(60+(b-60)*k)*u;disc(g,c('forest',0),X,Y,(r+2)*u*k);disc(g,c('forest',2),X,Y,r*u*k);disc(g,c('jade',2),X-r*.18*u,Y-r*.2*u,r*.74*u*k);disc(g,c('jade',3),X-r*.3*u,Y-r*.36*u,r*.42*u*k);for(let i=0;i<4;i++)g(c('jade',4),X+Math.cos(i*2.3+a)*r*.6*u,Y+Math.sin(i*2.3+a)*r*.6*u,3*u,2*u);}
                    for(const o of[-1,1])poly(g,c('jade',4),x+o*8*u,y-42*u,u*k,o,[-5,1,7,-6,6,4,-1,5]);poly(g,c('bark',0),x,y-26*u,u*k,1,[-10,-2,0,2,10,-2,6,5+cut*6,-6,5+cut*6]);for(let i=0;i<16;i++){const q=(rnd(i)+tick/150)%1;g(c('jade',4),x+(rnd(i+3)-.5)*150*u+Math.sin(q*9+i)*6*u,y-(100-q*100)*u,3*u,2*u);}}],
            trueno:[
                // Volta · Tesla: the coil. Rings of copper, a crown of steel, and the current looks for a place to go.
                (g,c,x,y,u,k,cut,tick)=>{const Y=y+(1-k)*120*u,t=tick>>2;poly(g,c('steelD',0),x,Y,u,1,[-42,8,-34,-14,34,-14,42,8]);poly(g,c('steelD',2),x,Y,u,1,[-39,8,-32,-12,8,-12,10,8]);for(let i=0;i<17;i++){const h=-14-i*4.6,w=20-i*.62;g(c('bronze',0),x-(w+1)*u,Y+(h-4.6)*u,(w*2+2)*u,4.8*u);g(c('bronze',i%2?2:3),x-w*u,Y+(h-3.6)*u,w*2*u,2.8*u);g(c('bronze',4),x-w*.7*u,Y+(h-3.6)*u,w*.5*u,1.6*u);}
                    const top=Y-100*u;for(const[z,m,l]of[[1,'steelD',0],[0,'steel',2]])for(let a=-1;a<=1;a+=.05)disc(g,c(m,l),x+a*30*u,top+Math.abs(a)**3*2*u,(10-Math.abs(a)*2.4)*u+z*1.5);for(let a=-.8;a<.4;a+=.05)disc(g,c('steel',4),x+a*30*u,top-4*u,2.4*u);
                    // Two eyes and a mouth in the crown: the machine is awake.
                    for(const o of[-1,1])poly(g,c('cyan',4),x+o*13*u,top+1*u,u,o,[-7,0,8,-6,6,4,-2,5]);
                    const N=cut>0?7:5;for(let i=0;i<N;i++){const o=(i/(N-1)-.5)*2;let a=x+o*34*u,b=top;const tx=x+o*(cut>0?70-cut*46:96)*u,ty=cut>0?y-20*u*(1-cut):top+(rnd(i+t)*70-20)*u;for(let j=1;j<=6;j++){const q=j/6,e=x+o*34*u+(tx-x-o*34*u)*q+(j<6?(rnd(i*9+j+t)-.5)*20*u:0),f=top+(ty-top)*q+(j<6?(rnd(i*7+j+t)-.5)*18*u:0);line(g,c('yel',2),a,b,e,f,4*u);line(g,c('yel',4),a,b,e,f,2*u);line(g,'#fff',a,b,e,f,1);a=e;b=f;}}},
                // Brasa · Inferno: a face of fire with horns that opens its mouth.
                (g,c,x,y,u,k,cut,tick)=>{const cy=y-56*u*k,f=i=>Math.sin(tick*.16+i*1.9)*5;for(const[m,l,q]of[['crim',1,1],['ember',2,.84],['orange',2,.66]])for(let i=-9;i<=9;i++){const e=1-(i/10)**2,h=(30+70*e+f(i))*q*u*k;poly(g,c(m,l),x+i*7.4*u*q,y+4*u,1,1,[-8*u*q,0,-6*u*q,-h*.55,f(i+3)*.8*u,-h*1.15,7*u*q,-h*.5,8*u*q,0]);}
                    for(const d of[-1,1])poly(g,c('black',1),x+d*20*u,cy-22*u,u*k,d,[-6,6,4,-14,22,-26,30,-50,34,-24,24,-6,10,8]);
                    poly(g,c('crim',0),x,cy,u*k,1,[-32,-22,-14,-14,0,-20,14,-14,32,-22,34,6,22,30,0,40,-22,30,-34,6]);poly(g,c('ember',3),x,cy,u*k,1,[-29,-18,-13,-10,0,-16,13,-10,29,-18,30,5,20,27,0,36,-20,27,-30,5]);
                    for(const o of[-1,1])poly(g,'#fff6c8',x+o*13*u,cy-3*u,u*k,o,[-7,1,11,-9,8,4,-1,6]);const j=6+cut*20;poly(g,'#2a0508',x,cy+13*u,u*k,1,[-19,-2,0,3,19,-2,14,j,0,j+5,-14,j]);for(let i=0;i<5;i++)for(const v of[0,1])poly(g,c('gold',4),x+(i-2)*7*u,cy+(13+(v?j*.95:0))*u,u*k,1,v?[-3,2,0,-6,3,2]:[-3,-1,0,7,3,-1]);
                    for(let i=0;i<20;i++){const q=(rnd(i)+tick/70)%1;g(c(i%2?'gold':'orange',4),x+(rnd(i+4)-.5)*150*u+Math.sin(q*8+i)*5*u,y-q*130*u,2.4*u*(1-q)+1,3.4*u*(1-q)+1);}},
                // Escarcha · Aurora: a queen of ice in front of the northern lights.
                (g,c,x,y,u,k,cut,tick)=>{for(let q=0;q<3;q++)for(let i=0;i<70;i++){const a=(i/70-.5)*200,o=Math.sin(i*.12+tick*.035+q*2)*12,h=(44+Math.sin(i*.31+q+tick*.05)*18)*k,b=-(66+q*17)+o;const m=['jade','cyan','violet'][q];for(let j=0;j<4;j++)g(c(m,[3,2,1,0][j]),x+a*u,y+(b-h*(j+1)/4)*u,2.9*u+1,h/4*u+1);if(k>.3)g('#fff',x+a*u,y+b*u,2.9*u+1,1.2*u);}
                    const Y=y+(1-k)*110*u;poly(g,c('blue',1),x,Y,u,1,[-52,8,-30,-22,-13,-40,13,-40,30,-22,52,8]);poly(g,c('ice',2),x,Y,u,1,[-46,8,-26,-20,-11,-37,2,-37,-4,8]);poly(g,c('ice',4),x,Y,u,1,[-8,8,-11,-37,0,-30,10,-37,6,8]);
                    for(const[a,h]of[[-24,30],[-13,42],[0,54],[13,42],[24,30]]){poly(g,c('blue',2),x+a*.8*u,Y-78*u,u,1,[-6,6,a*.35,-h*.9,6,6]);poly(g,c('ice',4),x+a*.8*u,Y-78*u,u,1,[-4,5,a*.35,-h*.84,0,5]);}
                    poly(g,c('blue',1),x,Y,u,1,[-22,-82,0,-90,22,-82,26,-50,18,-34,-18,-34,-26,-50]);poly(g,c('ice',3),x,Y,u,1,[-17,-79,0,-85,17,-79,17,-56,0,-39,-17,-56]);poly(g,c('ice',4),x,Y,u,1,[-15,-77,0,-83,3,-60,0,-42,-15,-57]);for(const o of[-1,1]){poly(g,c('blue',1),x+o*8*u,Y-63*u,u,o,[-5,0,6,-6,5,3,-2,4]);poly(g,'#fff',x+o*8*u,Y-63*u,u,o,[-3,0,5,-4,4,2,-1,3]);}g(c('blue',2),x-4*u,Y-49*u,8*u,2*u);
                    // With the blow her hands come down as spears of ice.
                    for(const d of[-1,1])for(let i=0;i<4;i++){const z=cut*(26+i*9);poly(g,c('ice',i%2?3:4),x+d*(62-i*9-cut*24)*u,Y-(54-i*7)*u,u,d,[-5,0,-2,24+z,5,-2,0,-8]);}},
                // Zumbo · Kukulkán: the feathered serpent comes down from the sky.
                (g,c,x,y,u,k,cut,tick)=>{const N=58,at=i=>{const q=i/N;return[x-(4+q*20)*u+Math.sin(q*8+tick*.04)*48*u*(1-q*.5)+cut*q*q*26*u,y+6*u-q*92*u*k+cut*q*q*40*u];},FE=['crim','gold','teal'];
                    for(let i=0;i<N;i++){const[a,b]=at(i),r=(6+Math.sin(i/N*3)*8)*u;if(i%2===0)for(const d of[-1,1])poly(g,c(FE[(i>>1)%3],d>0?2:3),a+d*r*.7,b,u,d,[0,-4,15,-13,19,-5,8,5,0,4]);disc(g,c('green',0),a,b,r+1);}
                    for(let i=0;i<N;i++){const[a,b]=at(i),r=(6+Math.sin(i/N*3)*8)*u;disc(g,c('green',i%4<2?3:2),a,b,r*.92);if(i%4===0)disc(g,c('gold',3),a,b,r*.4);}
                    const[hx,hy]=at(N);for(let i=0;i<9;i++){const a=-2.95+i*.24+Math.sin(tick*.07+i)*.04,l=40+Math.sin(i*1.1)*8;for(const[w,m,t]of[[7,'black',1],[5.4,FE[i%3],2],[2.6,FE[i%3],4]])for(let d=8;d<l;d+=1.6){const e=Math.sin(d/l*Math.PI*.9)*w+1;g(c(m,t),hx+Math.cos(a)*d*u-e*u/2,hy+Math.sin(a)*d*u-e*u/2,e*u,e*u);}}
                    poly(g,c('green',0),hx,hy,u,1,[-22,-18,0,-26,26,-18,48,-8,50,4,30,6,-8,16,-22,10]);poly(g,c('green',3),hx,hy,u,1,[-19,-15,0,-23,25,-15,46,-6,47,2,28,3,-8,12,-19,8]);poly(g,c('green',4),hx,hy,u,1,[-16,-14,0,-21,25,-14,44,-6,24,-9,2,-15]);poly(g,c('green',1),hx,hy,u,1,[-18,4,4,-2,20,1,28,3,-8,11,-18,8]);const j=5+cut*16;poly(g,c('green',0),hx,hy,u,1,[-12,8,10,6,42,j,38,j+8,4,j+10,-12,18]);poly(g,c('green',2),hx,hy,u,1,[-9,10,10,8,39,j+2,36,j+6,4,j+7,-9,16]);poly(g,'#4a0a12',hx,hy,u,1,[4,5,46,3,40,j+1,10,8]);
                    for(const o of[40,31,22])poly(g,'#fff',hx,hy,u,1,[o,2,o+5,2,o+1,11]);poly(g,c('crim',4),hx,hy,u,1,[8,-15,21,-9,9,-5]);poly(g,c('gold',4),hx,hy,u,1,[11,-13,19,-9,11,-7]);g(c('gold',3),hx+38*u,hy-9*u,5*u,4*u);for(let i=0;i<14;i++)g(c('crim',3),hx+(44+i*1.6)*u,hy+(6+Math.sin(i*.6+tick*.3)*2+(i>9?(i%2?3:-3):0))*u,2*u,2*u);}],
            bushido:[
                // Kenji · Amaterasu: the sun is her crown.
                (g,c,x,y,u,k,cut,tick)=>{const hy=y-78*u;for(let i=0;i<16;i++){const a=i/16*TAU+tick*.012;for(let d=25*u;d<(i%2?46:38)*u*k;d+=1.5){const w=(1-d/(47*u))*5*u+1;g(c('gold',i%2?3:2),x+Math.cos(a)*d-w/2,hy+Math.sin(a)*d-w/2,w,w);}}
                    for(const[r,t]of[[25,2],[23,3],[19,4]])halo(g,c('gold',t),x,hy,r*u*k,2);const[hx,ay,a]=robed(g,c,x,y,u,'white','crim','black',cut,tick);for(const o of[-6,-1,4])g(c('gold',4),x+o*u,y-(o===-1?96:92)*u,2.4*u,9*u);bigBlade(g,c,hx,ay,a+.2,66*u,1.8*u);},
                // Hana · Hanabi: a dancer who opens flowers of fire.
                (g,c,x,y,u,k,cut,tick)=>{for(const[ox,oy,r,m,o]of[[-46,-84,34,'pink',0],[44,-96,40,'gold',5],[2,-122,30,'magenta',9],[62,-46,24,'cyan',13]]){const z=((tick*.02+o*.13)%1),R=r*u*Math.min(1,z*2.2)*k;for(let i=0;i<22;i++){const a=i/22*TAU;for(let q=.3;q<=1;q+=.14)if(q>z-.35)g(c(m,q>.8?4:q>.5?3:2),x+ox*u+Math.cos(a)*R*q,y+oy*u+Math.sin(a)*R*q+z*z*8*u,1+q*1.6*u,1+q*1.6*u);}}
                    const[hx,ay,a]=robed(g,c,x,y,u,'pink','white','black',cut,tick);for(let i=-6;i<=6;i++)for(let d=4;d<24*u;d+=1.5){const b=-2.4+i*.13;g(c(i%2?'crim':'pink',i%2?2:4),x-14*u+Math.cos(b)*d,y-56*u+Math.sin(b)*d,1.6*u+1,1.6*u+1);}bigBlade(g,c,hx,ay,a+.2,62*u,1.5*u);},
                // Daigo · Ryujin: the dragon coils up from the ground and bites.
                (g,c,x,y,u,k,cut,tick)=>{const N=54,at=i=>{const q=i/N;return[x-40*u+Math.sin(q*9+tick*.05)*36*u*(1-q*.5)+q*q*(58+cut*70)*u,y+6*u-q*88*u*k+cut*q*q*40*u];};
                    for(let i=0;i<N;i++){const[a,b]=at(i),r=(6+Math.sin(i/N*3)*8)*u;disc(g,c('green',0),a,b,r+1);disc(g,c('green',i%3?2:1),a,b,r);disc(g,c('gold',i%2?3:2),a+r*.4,b+r*.25,r*.45);if(i%3===0)for(let j=0;j<4;j++)g(c('crim',3),a-r-j*u,b-j*u,3*u,3*u);}
                    const[hx,hy]=at(N);disc(g,c('green',0),hx,hy,17*u);disc(g,c('green',2),hx,hy,16*u);for(let i=0;i<20;i++){const z=i/20,o=z*30*u,h=(11-z*5)*u;g(c('green',z>.8?1:3),hx+o,hy-h-3*u+z*3*u,2*u+1,h);g(c('crim',1),hx+o,hy,2*u+1,(4+cut*10)*(1-z)*u+1);g(c('green',2),hx+o*.85,hy+(4+cut*10)*(1-z*.2)*u,2*u+1,5*u);if(i%4===1)g('#fff',hx+o,hy-1*u,2*u,4*u);}
                    disc(g,c('gold',4),hx+8*u,hy-9*u,3.4*u);g('#0b0714',hx+8*u,hy-11*u,1.6*u,5*u);for(const o of[0,5])for(let i=0;i<20;i++)g(c('gold',i>12?4:2),hx-(4+i*1.4)*u-o*u,hy-(13+i*1.1+o)*u,3*u,3*u);
                    for(const o of[-1,1])for(let i=0;i<26;i++)g(c('gold',3),hx+(26-i*1.7)*u,hy+(o>0?6:-6)*u+Math.sin(i*.4+tick*.2)*5*u+o*i*.7*u,1.6*u,1.6*u);},
                // Onimaru · Rashomon: the gate opens and the hand of the demon comes out.
                (g,c,x,y,u,k,cut,tick)=>{const h=90*u*k,t=y-h;g(c('black',0),x-36*u,t+20*u,72*u,h-20*u);for(const o of[-44,32]){g(c('crim',1),x+o*u,t+16*u,12*u,h-16*u);g(c('red',2),x+(o+1)*u,t+16*u,8*u,h-16*u);g(c('black',2),x+(o-1)*u,y-8*u,14*u,8*u);}
                    for(const[oy,w,z]of[[4,66,12],[-16,48,10]])for(let i=-w;i<=w;i++){const q=Math.abs(i)/w,e=q**3*12*u;g(c('black',1),x+i*u,t+oy*u-e,u+1,z*u);g(c('gold',2),x+i*u,t+(oy+z)*u-e,u+1,2*u);if(i%6===0)g(c('black',3),x+i*u,t+oy*u-e,u,z*u);}
                    g(c('red',2),x-44*u,t+24*u,88*u,6*u);g(c('gold',3),x-9*u,t+22*u,18*u,12*u);for(const o of[-1,1])for(let i=0;i<9;i++)g(c('ember',4),x+o*(6+i*1.5)*u-1.5*u,t+(46-i*.8)*u,3*u,(5-Math.abs(i-4)*.6)*u);
                    const ax=x+(6+cut*78)*u,ay=y-(46-cut*22)*u;for(let i=0;i<=20;i++){const q=i/20;disc(g,c('red',1),x+(ax-x)*q,y-34*u+(ay-y+34*u)*q,(8+q*6)*u);}disc(g,c('red',2),ax,ay,14*u);for(let i=0;i<4;i++){const b=-.8+i*.45;for(let d=10;d<30;d++)g(c(d>21?'bone':'red',d>21?3:2),ax+Math.cos(b)*d*u,ay+Math.sin(b)*d*u,(d>21?(31-d)*.45:5)*u+1,(d>21?(31-d)*.45:5)*u+1);}}],
            guardian:[
                // Aurelio · Excalibur: the sword in the stone.
                (g,c,x,y,u,k)=>{for(let j=0;j<106*u*k;j++){const q=j/(106*u),w=(q<.1?q*70:7)*u;g(c('sky',1),x-w-1,y-116*u*k+j,w*2+2,1);g(c('ice',3),x-w,y-116*u*k+j,w,1);g(c('sky',3),x,y-116*u*k+j,w,1);}const t=y-(116*k-84)*u;g(c('gold',2),x-24*u,t,48*u,7*u);g(c('gold',4),x-24*u,t,48*u,2*u);boulder(g,'stone',x,y+6*u,38*u,26*u,3);},
                // Elena · Camelot: the castle on the hill.
                (g,c,x,y,u,k)=>{for(const[o,w,h]of[[-52,20,46],[-28,18,64],[-9,20,86],[14,18,68],[34,20,50]]){const H=h*u*k;g(c('stone',0),x+o*u-1,y-H,w*u+2,H);g(c('stone',2),x+o*u,y-H,w*u,H);g(c('stone',3),x+o*u,y-H,w*.35*u,H);for(let i=0;i<w*1.1;i++)g(c('crim',i%5?2:3),x+(o+w/2)*u-(w*.62-i*.56)*u,y-H-i*u,(w*.62-i*.56)*2*u,u+1);g(c('gold',4),x+(o+w*.4)*u,y-H*.7,w*.2*u,8*u);g(c('gold',3),x+(o+w/2)*u,y-H-w*1.1*u-9*u,1.5*u,10*u);}g(c('stone',1),x-54*u,y-30*u*k,110*u,30*u*k);for(let i=0;i<11;i++)g(c('stone',2),x+(-54+i*10)*u,y-36*u*k,6*u,7*u);g(c('black',1),x-8*u,y-22*u*k,18*u,22*u);},
                // Bastión · Invictus: a colossus in full armour.
                (g,c,x,y,u,k)=>{const Y=y+(1-k)*110*u;boulder(g,'iron',x,Y-22*u,46*u,30*u,2);for(const o of[-1,1])boulder(g,'iron',x+o*40*u,Y-40*u,18*u,17*u,7+o);for(let j=0;j<46*u;j++){const q=j/(46*u),w=(q<.3?12+q*30:21-(q-.3)*5)*u;g(c('iron',0),x-w-1,Y-98*u+j,w*2+2,1);g(c('iron',2),x-w,Y-98*u+j,w*2,1);g(c('iron',3),x-w,Y-98*u+j,w*.7,1);}g('#0b0714',x-16*u,Y-78*u,32*u,6*u);g(c('green',4),x-10*u,Y-77*u,6*u,3.5*u);g(c('green',4),x+5*u,Y-77*u,6*u,3.5*u);for(let i=0;i<4;i++)g(c('iron',0),x+(-9+i*6)*u,Y-66*u,2*u,9*u);for(let i=0;i<16;i++)disc(g,c('green',i%2?2:3),x+(8-i*3)*u,Y-(100+Math.sin(i*.32)*12)*u,(6-i*.2)*u);g(c('gold',3),x-24*u,Y-52*u,48*u,3*u);},
                // Leo · Nemea: the lion whose skin no blade could cut.
                (g,c,x,y,u,k,cut,tick)=>{const Y=y-52*u*k;for(let r=0;r<3;r++)for(let i=0;i<18;i++){const a=i/18*TAU+r*.17,d=(44-r*9+Math.sin(tick*.1+i)*1.5)*u*k;disc(g,c('mane',3-r>1?1:2),x+Math.cos(a)*d,Y+Math.sin(a)*d,(11-r)*u);}disc(g,c('lion',2),x,Y,29*u*k);for(const o of[-1,1]){disc(g,c('lion',1),x+o*24*u,Y-26*u,8*u);disc(g,c('lion',3),x+o*9*u,Y+10*u,11*u);for(let i=0;i<9;i++)g(c('gold',4),x+o*(7+i)*u,Y-(4+i*.5)*u,u+1,5*u);g('#0b0714',x+o*12*u,Y-6*u,2.4*u,6*u);}
                    g(c('brown',1),x-6*u,Y+1*u,12*u,6*u);g('#2a0a10',x-12*u,Y+15*u,24*u,16*u);for(const o of[-9,6])for(let i=0;i<9;i++)g('#fff',x+(o+i*.18)*u,Y+(15+i)*u,(3.4-i*.36)*u,u+1);}]
        };
        // ---- Light sword -------------------------------------------------------
        // A column of light from (x,y) along `a`; `heat` puts blue flames on it.
        function lightBlade(g,x,y,a,len,w,tick,heat=0){
            const cx=Math.cos(a),sy=Math.sin(a);
            if(heat>0)for(let d=0;d<len;d+=2){const k=d/len,h=(6+rnd(Math.floor(d/3)+tick*7)*16)*heat*(1.1-k*.5);for(let i=0;i<h;i+=2)g(col('sky',i<h*.35?3:i<h*.7?2:1),x+cx*d-(i*.35)+Math.sin(i*.4+tick*.8+d)*1.5,y+sy*d-i,3-i/h*1.5,2);}
            for(const[c2,o]of[[col('blue',2),3],[col('sky',2),2],[col('sky',4),1],['#fff',0]])for(let d=0;d<len;d+=1.5){const end=clamp((len-d)/(w*3+4)),r=(w*.55+o*(.6+w*.14)+Math.sin(d*.35-tick*.9)*.4)*end;if(r<.4)continue;g(c2,x+cx*d-r,y+sy*d-r,r*2,r*2);}
        }
        function flare(g,x,y,w,c='#fff',h=1){for(let i=0;i<w;i+=2){const k=1-i/w,t=Math.max(1,k*k*4*h);g(c,x-i,y-t/2,2,t);g(c,x+i,y-t/2,2,t);}}
        // Rays that leave the edge of the picture and end in the blade, with beads of light running along them.
        function drainRays(g,x,y,a,len,W,H,tick,k){for(let i=0;i<18;i++){const b=i/18*TAU+rnd(i)*.3,R=Math.hypot(W,H)*.62,sx=x+Math.cos(b)*R,sy=y+Math.sin(b)*R,d=len*(.15+rnd(i+4)*.8),ex=x+Math.cos(a)*d,ey=y+Math.sin(a)*d,on=clamp(k*3-rnd(i+9)*1.4);if(on<=0)continue;
                let px=sx,py=sy;for(let j=1;j<=9*on;j++){const q=j/9,z=(rnd(i*9+j+(tick>>2)*3)-.5)*12*(1-q),nx=sx+(ex-sx)*q+z,ny=sy+(ey-sy)*q-z;line(g,col('sky',2),px,py,nx,ny,2);line(g,q>.6?'#fff':col('sky',4),px,py,nx,ny,1);px=nx;py=ny;}
                for(let j=0;j<3;j++){const q=(tick/22+j/3+rnd(i))%1;if(q<on)g('#fff',sx+(ex-sx)*q-1,sy+(ey-sy)*q-1,3,3);}}}
        // ---- Scenes with a script ------------------------------------------------
        // c.act paints the fighter: (state, frame, x, y, zoom) and gives back where its joints are.
        // Four fingers and a thumb, curved over a ball. `sd` -1 is the hand on the left, u a hundredth of the height.
        function bigHand(g,mat,x,y,u,sd,close){const F=[[-30,-34,24,-40],[-34,-14,34,-17],[-34,8,33,8],[-30,28,24,32]],lx=x+sd*(58-close*4)*u;
            for(const z of[1,0]){const c=z?col(mat,0):null;for(let i=0;i<=14;i++){const q=i/14;disc(g,c||col(mat,2),lx+sd*(8+q*90)*u,y+(6+q*26)*u,(25-q*2)*u+z*2);}disc(g,c||col(mat,2),lx,y,33*u+z*2);if(!z)disc(g,col(mat,3),lx-sd*3*u,y-6*u,23*u);
                for(let f=0;f<4;f++){const[a,b,e,h]=F[f],k=.94-close*.06;for(let i=0;i<=12;i++){const q=i/12,px=lx-sd*(12+q*(46+e*.25))*u*k,py=y+(b+(h-b)*q+Math.sin(q*Math.PI)*(h<0?-9:9))*u,r=(9.5-q*2.6)*u;disc(g,c||col(mat,q>.85?4:q<.12?2:3),px,py,r+z*2);}}}}
        // The floor breaks in lines from his feet, with light under them.
        function cracks(g,m,x,y,W,H,k,tick){for(let i=0;i<9;i++){const d=i<4?-1:1,n=i%4,l=W*(.14+n*.13)*k;let px=x+d*6,py=y+3;for(let j=0;j<12;j++){const q=j/12;if(q>k*1.2)break;const nx=x+d*(6+l*(j+1)/12),ny=y+3+(n*4+1)*(j/12)*(H-y)/18+(rnd(i*13+j)-.5)*4;line(g,'#0b0714',px,py-1,nx,ny-1,4*(1-q)+2);line(g,col(m,(j+(tick>>3))%4?3:4),px,py,nx,ny,2*(1-q)+1);px=nx;py=ny;}}}
        const CUTS={
            kame(g,W,H,m,c){
                const{t,tick,tall}=c,X=Math.round(tall?W*.42:W*.38),floorY=tall?Math.round(H*.76):H-14,frame=Math.min(35,t*36),mid=J=>J.hR&&J.hL?[(J.hR[0]+J.hL[0])/2-2,(J.hR[1]+J.hL[1])/2]:[X-8,floorY-34];
                const black=(a,y=0,h=H)=>g(`rgba(6,4,14,${a.toFixed(2)})`,0,y,W,h);
                if(t<.34){
                    // The light of the picture runs into his hands until only that is left.
                    const k=clamp(t/.3),dark=ease3(clamp((t-.04)/.24)),J=c.look2('act',frame,X,floorY,1),[bx,by]=mid(J),r=2+k*15+(tick%4<2?1:0);
                    sky(g,W,H,m);for(let i=0;i<40;i++)g(i%3?col(m,3):'#fff',rnd(i)*W,rnd(i+60)*floorY*.8,2,2);floor(g,W,H,floorY,'stone');black(dark*.96);c.act('act',frame,X,floorY,1);black(dark*.62);
                    for(let i=0;i<46;i++){const q=(tick/70+rnd(i))%1,a=rnd(i+9)*TAU,R=Math.max(W,H)*.75*(1-q)**1.6+r,px=bx+Math.cos(a+q*1.4)*R,py=by+Math.sin(a+q*1.4)*R,e=Math.max(R-14*(1-q)-4,r);line(g,col(m,i%3?3:4),px,py,bx+Math.cos(a+q*1.4+.04)*e,by+Math.sin(a+q*1.4+.04)*e,i%4?1:2);}
                    for(let i=0;i<3;i++){const R=(1-((tick/60+i/3)%1))*60*k+r;halo(g,col(m,2),bx,by,R,1);}
                    energyBall(g,m,bx,by,r,tick>>2,9);if(k>.5)for(const j of[J.hR,J.hL])if(j)g(col(m,4),j[0]-1,j[1]-1,3,2);return;
                }
                if(t<.47){
                    // Close: two hands shut on the light.
                    const k=(t-.34)/.13,close=ease3(clamp(k*1.25))*.85,u=Math.min(W,H)/112,x=W/2+Math.sin(tick*1.7)*close*1.5,y=H*.5,r=(44-close*20)*u;for(let i=0;i<9;i++)g(i%2?'#0b0716':'#08050f',0,i*H/9,W,H/9+1);rays(g,m,x,y,W,H,tick*.02,16);
                    for(let i=0;i<3;i++){const R=((tick/40+i/3)%1)*W*.6;halo(g,col(m,2),x,y,r+R,2);}
                    disc(g,col(m,1),x,y,r+7*u);disc(g,col(m,3),x,y,r+3*u);disc(g,'#fff',x,y,r);const mat=c.who.glove||c.who.skin||'skinB';for(const sd of[-1,1])bigHand(g,mat,x+sd*(1-close)*W*.16,y+sd*2*u,u,sd,close);
                    for(let i=0;i<24;i++){const a=i/24*TAU+rnd(i),l=(20+rnd(i+(tick>>2))*60)*u*close;line(g,i%2?'#fff':col(m,4),x+Math.cos(a)*r*.7,y+Math.sin(a)*r*.7,x+Math.cos(a)*(r+l),y+Math.sin(a)*(r+l),i%3?1:2);}return;
                }
                if(t<.58){
                    // The shout.
                    const k=(t-.47)/.11,z=tall?2:2.4,shake=tick%4<2?1:-1,px=W*(tall?.36:.4)+shake,py=(tall?H*1.02:H*1.6)-k*4,J=c.look2('act',frame,px,py,z),hx=J.lips?.[0]??px+14,hy=J.lips?.[1]??py-64*z;sky(g,W,H,m);rays(g,m,hx,hy,W,H,tick*.06,22);
                    for(let i=0;i<4;i++){const R=((k*1.6+i/4)%1)*W*.75;for(let a=-60;a<60;a++){const b=a/60*2.2;g(i%2?col(m,4):'#fff',hx+Math.cos(b)*R,hy+Math.sin(b)*R,3,3);}}
                    c.act('act',frame,px,py,z);const[bx,by]=mid(J);energyBall(g,m,bx-6,by,13+k*4,tick>>2,14);
                    for(let i=0;i<26;i++){const q=(rnd(i)+tick/36)%1;g(i%3?col(m,3):'#fff',rnd(i+5)*W,H-q*H*1.1,2,8+rnd(i)*14);}return;
                }
                // The ground gives way, the aura reaches the ceiling and takes the shape of what he carries inside.
                const k=clamp((t-.58)/.12),shake=t<.7||t>.9?(tick%4<2?1:0):0,Y=floorY+shake,J=c.look2('act',frame,X,Y,1),[bx,by]=mid(J),wide=tall?.2:.13;
                sky(g,W,H,m);rays(g,m,X,Y-60,W,H,tick*.025);
                c.figure(g,tall?W*.56:W*.63,Y+4,tall?W*.0092:H*.0074,clamp((t-.6)/.2),clamp((t-.9)/.08));
                for(const[q,l]of[[1,1],[.74,2],[.5,3],[.28,4]])for(let y=0;y<Y;y+=2){const e=1-y/Y,w=W*wide*q*k*(.62+.38*Math.abs(Math.sin(y*.045+tick*.12+q*3)))*(1.25-e*.5);if((l<4||(y+tick)%9<6)&&(l>1||(y>>1)%2))for(const d of[-1,1])g(col(m,l),X+d*w-(d<0?0:3+l),y,3+l,2);}
                rocks(g,W,H,tick*1.4,26);floor(g,W,H,Y,'stone');cracks(g,m,X,Y,W,H,k,tick);
                for(const d of[-1,1])for(let i=0;i<4;i++){const h=(6+i*3)*k,x=X+d*(20+i*W*.075);poly(g,col('stone',0),x,Y+4,1,d,[-7,4,-3,-h-1,9,-h*.6-1,10,4]);poly(g,col('stone',i%2?2:3),x,Y+4,1,d,[-6,4,-2,-h,8,-h*.6,9,4]);}
                c.act('act',frame,X,Y,1);energyBall(g,m,bx,by,5+k*2+(tick%6<3?1:0),tick>>2,16);
                for(let i=0;i<34;i++){const q=(rnd(i)+tick/44)%1;g(i%3?col(m,3):'#fff',X+(rnd(i+5)-.5)*W*wide*2.2,Y-q*Y,2,5+rnd(i)*9);}
                if(t>.9){const f=clamp((t-.9)/.08);disc(g,col(m,4),bx,by,f*f*W*.75);disc(g,'#fff',bx,by,f*f*W*.6);}
            },
            // Titán: the eyes light up in the mountain, and only then it gets up, slowly, while everything shakes.
            titan(g,W,H,m,c){
                const{t,tick,tall}=c,skin=c.skin,kin=KIN[skin],hot=kin.hot,X=Math.round(tall?W*.3:W*.3),floorY=tall?Math.round(H*.78):H-13,frame=Math.min(35,t*36),gx=tall?W*.56:W*.6,gu=tall?W/165:H/118,sk=skin===2?'navy':skin===3?'forest':skin===1?'crim':'ember';
                const rise=ease3(clamp((t-.2)/.42)),shake=t>.13&&t<.64||t>.82?(rnd(tick>>1)-.5)*(2+rise*3):0,sy=t>.13&&t<.64?(tick>>1)%2:0,back=()=>{sky(g,W,H,sk);const lit=clamp((t-.2)/.3);if(lit>0)for(let i=0;i<14;i++){const a=(i+tick*.012)/14*TAU;for(let d=20;d<W+H*.4;d+=4)g(col(sk,lit>.6?1:0),gx+Math.cos(a)*d-d*.03,floorY-70+Math.sin(a)*d-d*.03,2+d*.06,2+d*.06);}
                    for(let x=0;x<W;x++){const h=16+Math.abs(((x*1.7+12)%64)-32)*.6+rnd(Math.floor(x/3))*4;g(col('stoneD',0),x,floorY-h,1,h);}};
                const mountain=k=>{for(let j=0;j<96*gu;j++){const v=j/(96*gu),w=(74*(1-v)**.8+9+Math.sin(j*.35)*2.6)*gu,yy=floorY-j+k*100*gu;if(yy>floorY)continue;g(col('stoneD',0),gx-w-2,yy,w*2+4,1);g('#17131a',gx-w,yy,w*2,1);const z=.22+.2*Math.abs(Math.sin(j*.21))+rnd(j>>2)*.1;g(col('stoneD',1),gx-w,yy,w*z,1);g(col('stoneD',2),gx-w,yy,w*z*.28,1);if((j*7)%23<9)g(col('stoneD',1),gx+w*(.05+Math.sin(j*.17)*.3),yy,w*.16,1);}};
                if(t>=.66&&t<.84){
                    // Face to face with it.
                    const k=(t-.66)/.18,u=(tall?W/62:H/52)*(1+k*.1),j2=(rnd(tick>>1)-.5)*3;sky(g,W,H,sk);for(let i=0;i<18;i++){const a=(i+tick*.02)/18*TAU;for(let d=20;d<W+H*.5;d+=5)g(col(sk,1),W*.5+Math.cos(a)*d-d*.03,H*.46+Math.sin(a)*d-d*.03,3+d*.05,3+d*.05);}
                    const hy=H*(tall?.42:.5);colossus(g,kin.m,hot,W*.5+j2,hy+83*u,u,1,.2,0,tick>>1,skin);const e=clamp((k-.12)/.2);if(e>0)for(const sd of[-1,1]){const x=W*.5+j2+sd*5.5*u,yy=hy+1.6*u;disc(g,col(hot,4),x,yy,2.6*u*e);disc(g,'#fff',x,yy,1.5*u*e);const f=e*(1-clamp((k-.35)/.2)*.8);flare(g,x,yy,W*.4*f,col(hot,4),2*f);flare(g,x,yy,W*.3*f,'#fff',f);}
                    rocks(g,W,H,tick,14);if(k<.1)g('#fff',0,0,W,H);return;
                }
                back();const up=t>.84?1:0;
                if(t<.2||rise<1)mountain(rise);
                if(t>=.2)colossus(g,kin.m,hot,gx+shake,floorY+2,gu,rise,t<.84?clamp((t-.5)/.14)*.5:.5+.5*ease3(clamp((t-.84)/.08)),0,tick>>1,skin);
                if(t>.1&&t<.3){const e=clamp((t-.1)/.03)*(1-clamp((t-.24)/.05)),yy=floorY-62*gu,bl=t>.12&&t<.128?0:1;for(const sd of[-1,1]){const x=gx+shake+sd*9*gu;g(col(hot,2),x-6*gu*e,yy-2*gu*bl,12*gu*e,5*gu*bl);g(col(hot,4),x-4.4*gu*e,yy-1*gu*bl,8.8*gu*e,3*gu*bl);g('#fff',x-2*gu*e,yy,4*gu*e,1.4*gu*bl);if(bl)flare(g,x,yy,W*.13*e*(1-clamp((t-.15)/.08)*.5),col(hot,4),.7);}}
                if(t>.2)rocks(g,W,H,tick,Math.round(8+rise*18));if(t>.14&&t<.62)for(let i=0;i<20;i++){const q=(rnd(i)+tick/50)%1,x=gx+(rnd(i+3)-.5)*150*gu;disc(g,col('stone',i%2?1:2),x,floorY-q*22*gu,(1-q)*7*gu+1);}
                floor(g,W,H,floorY+sy,'stoneD');if(t>.13)for(let x=0;x<W;x+=2)if(Math.abs(x-X)<clamp((t-.13)/.3)*W)g(col(hot,x%4?3:4),x,floorY+4+Math.sin(x*.5)*2+sy,2,2);
                c.act('act',frame,X+shake*.5,floorY+sy,1);
                for(let i=0;i<6;i++)if(t>.2)g(col('stone',i%2?1:2),((i*37+tick)%(W+20))-10,H-6-rnd(i)*8,9+i%3*5,9);
                if(up){const f=clamp((t-.95)/.05);if(f>0){const cy=floorY-122*gu;for(let r=W*f;r>3;r-=W*.12)halo(g,r>W*.5?col(hot,4):'#fff',gx,cy,r,3);}}
            },
            esmeralda(g,W,H,m,c){
                const{t,tick,tall}=c,X=Math.round(tall?W*.4:W*.33),floorY=tall?Math.round(H*.76):H-14,frame=Math.min(35,t*36),night=m==='violet'?'night':m==='fire'?'crim':'forest',leaf=m==='fire'?'crim':m==='violet'?'dpurp':'forest';
                const cx=tall?W*.56:W*.62,cy=tall?H*.36:H*.45,R=Math.min(W,H)*(tall?.42:.42);
                const eyes=(J,l)=>{const e=J.eye;if(e){g('#fff',e[0]-1,e[1]-1,3,2);flare(g,e[0],e[1],l,'#fff',.9);flare(g,e[0],e[1],l*.7,col(m,4),1.6);}};
                // The seal, in pieces: every piece is a page of the book until it reaches its place.
                const P=[];for(let i=0;i<44;i++){const a=i/44*TAU;P.push([Math.cos(a),Math.sin(a),a,0]);}for(let i=0;i<30;i++){const a=i/30*TAU;P.push([Math.cos(a)*.8,Math.sin(a)*.8,a,1]);}for(let i=0;i<6;i++){const a=i/6*TAU,b=a+TAU/3;for(let j=1;j<7;j++)P.push([(Math.cos(a)+(Math.cos(b)-Math.cos(a))*j/7)*.8,(Math.sin(a)+(Math.sin(b)-Math.sin(a))*j/7)*.8,b,2]);}
                const seal=(k,from,spin)=>{const N=P.length;for(let i=0;i<N;i++){const[a,b,z,kind]=P[i],at=(i*37%N)/N*.72,q=clamp((k-at)/.28),e=q*q*(3-2*q);if(q<=0)continue;const co=Math.cos(spin*(kind===1?-1:1)),si=Math.sin(spin*(kind===1?-1:1)),px=cx+(a*co-b*si)*R,py=cy+(a*si+b*co)*R,s0=1-e,x=from[0]+(px-from[0])*e+Math.sin(q*Math.PI)*Math.cos(i*2.4)*W*.24,y=from[1]+(py-from[1])*e+Math.sin(q*Math.PI)*Math.sin(i*1.7)*H*.3,l=3+s0*6,r=z+q*9+spin;
                        if(q<1){for(let j=-2;j<=2;j++)g(col('paper',j<0?4:3),x+Math.cos(r)*j*l*.3-l/2,y+Math.sin(r)*j*l*.3-l*.35,l,l*.7);}else{g(col(m,kind?2:3),x-2,y-2,kind===2?3:5,kind===2?3:5);g(i%4?col(m,4):'#fff',x-1,y-1,2.6,2.6);}}};
                const star=(spin,k)=>{for(let i=0;i<6;i++){const a=i/6*TAU+spin,b=a+TAU/3;line(g,col(m,4),cx+Math.cos(a)*R*.8,cy+Math.sin(a)*R*.8,cx+(Math.cos(a)+(Math.cos(b)-Math.cos(a))*k)*R*.8,cy+(Math.sin(a)+(Math.sin(b)-Math.sin(a))*k)*R*.8,2);}ringEye(g,col(m,3),cx,cy,R*.4,R*.4,2);ringEye(g,col(m,4),cx,cy,R*.8,R*.8,1.5);};
                const trees=(k)=>{const n=Math.round(W/9);for(let i=0;i<n;i++){const x=(i+.5)*W/n,d=Math.abs(x-X)/W,h=clamp(k*1.7-d*1.1)*(16+rnd(i+3)*(tall?44:34))*(Math.abs(x-X)<20?.3:1);if(h<2)continue;vine(g,i%3?leaf:m,x,floorY+4,h,i,tick*.05,5);if(h>20&&i%2)flower(g,i%4===1?'pink':m,x+Math.sin(h*.16+i*2+tick*.05)*5,floorY+4-h,3.4);}};
                if(t<.28){
                    // He reads. The eyes and the book light up, and the leaves stay where they were.
                    const stop=t>=.13,T=stop?Math.floor(.13*180):tick,k=clamp((t-.13)/.05),z=tall?1.7:1.9,px=W*(tall?.42:.4),py=tall?H*.92:H*1.45,J=c.look2('act',frame,px,py,z);sky(g,W,H,stop?m:night);disc(g,col(m,1),W*.74,H*.26,14);disc(g,col(stop?m:'gold',stop?3:4),W*.74,H*.26,12);
                    for(let i=0;i<8;i++){const x=W*(i/7),h=H*(.5+rnd(i)*.3);g(stop?'#0a0912':col(night,0),x-3,H-h,6,h);for(let j=0;j<5;j++)disc(g,stop?'#0a0912':col(night,j%2?0:1),x+(rnd(i*5+j)-.5)*26,H-h+(rnd(i+j*3)-.5)*18,11);}
                    if(stop){for(let i=0;i<14;i++){const a=i/14*TAU+.1;const b=J.book||[px+20,py-60];for(let d=10;d<W*k;d+=4)g(col(m,i%2?1:2),b[0]+Math.cos(a)*d,b[1]+Math.sin(a)*d,2+d*.03,2+d*.03);}}
                    c.act('act',frame,px,py,z);
                    for(let i=0;i<34;i++){const q=(rnd(i)+T/150)%1,x=((rnd(i+7)*1.2+q*.3)%1.1)*W,y=q*H,a=T*.1+i;poly(g,col(i%3?leaf:m,stop?4:3),x,y,1,1,[-4*Math.cos(a),-2,0,-2-Math.sin(a)*2,4*Math.cos(a),1,0,3]);}
                    if(stop){const b=J.book||[px+20,py-60],r=10+k*12+Math.sin(tick*.2)*2;for(let i=0;i<10;i++){const a=-1.57+(i-4.5)*.12;for(let d=0;d<H*k;d+=2)g(i%2?col(m,4):'#fff',b[0]+Math.cos(a)*d,b[1]+Math.sin(a)*d,2,2);}disc(g,col(m,3),b[0],b[1]-2,r*.7);disc(g,'#fff',b[0],b[1]-2,r*.45);eyes(J,W*.3*clamp((t-.14)/.04)*(1-clamp((t-.2)/.08)*.6)+6);}
                    return;
                }
                if(t<.56){
                    // The pages leave the book, fill the picture and build the seal.
                    const k=clamp((t-.28)/.22),J=c.look2('act',frame,X,floorY,1),b=J.book||[X+16,floorY-50],lit=clamp((t-.51)/.03);sky(g,W,H,m);if(lit>0){disc(g,col(m,1),cx,cy,R*.96);disc(g,col(m,2),cx,cy,R*.8*lit);}
                    floor(g,W,H,floorY,night==='crim'?'stoneD':night);if(lit>0)star((t-.28)*1.4,lit);seal(k,b,(t-.28)*1.4);c.act('act',frame,X,floorY,1);disc(g,col(m,3),b[0],b[1]-2,5+tick%3);disc(g,'#fff',b[0],b[1]-2,3);
                    // Pages that pass in front of the camera.
                    if(k<.85)for(let i=0;i<17;i++){const q=(tick/52+rnd(i))%1,a=rnd(i+5)*TAU,d=q*q*Math.max(W,H)*.9,x=b[0]+Math.cos(a+q)*d,y=b[1]+Math.sin(a+q)*d*.8,z=.25+q*q*1.5,r=q*8+i,c0=Math.cos(r)*13*z;poly(g,col('paper',0),x,y,1,1,[-c0-1,-10*z,c0+1,-8*z-1,c0+1,9*z+1,-c0-1,8*z+1].map(e=>e));poly(g,col('paper',Math.cos(r)>0?4:3),x,y,1,1,[-c0,-9*z,c0,-7*z,c0,8*z,-c0,7*z]);for(let j=0;j<4;j++)g(col(m,2),x-Math.abs(c0)*.6,y+(-5+j*3.4)*z,Math.abs(c0)*1.1,Math.max(1,z*.8));}
                    if(lit>0){const f=1-Math.abs(t-.535)/.025;if(f>0){flare(g,cx,cy,W*f,'#fff',4);halo(g,'#fff',cx,cy,R*(1+.25*(1-f)),3);}}eyes(J,6);return;
                }
                // The ground becomes a forest from his feet to the edges, and the seal shows what is on the other side.
                const k=clamp((t-.56)/.16),J=c.look2('act',frame,X,floorY,1),b=J.book||[X+16,floorY-50],open=ease3(clamp((t-.68)/.12)),R2=R*(1+open*.12);sky(g,W,H,m);rays(g,m,cx,cy,W,H,tick*.015,20);
                disc(g,col(m,1),cx,cy,R2*1.06);disc(g,open>.5?col(m,0):col(m,2),cx,cy,R2*.8);if(open>0){disc(g,col(m,3),cx,cy,R2*.8*open);disc(g,m==='fire'?'#3a0a10':m==='violet'?'#1a0f38':'#123c34',cx,cy,R2*.76*open);}
                star((t-.28)*1.4,1);seal(2,b,(t-.28)*1.4);if(open>0)c.figure(g,cx,cy+R2*.66,R2*.0118,open,clamp((t-.93)/.06));
                floor(g,W,H,floorY,night==='crim'?'stoneD':night);trees(k);c.act('act',frame,X,floorY,1);disc(g,col(m,3),b[0],b[1]-2,6+tick%3);disc(g,'#fff',b[0],b[1]-2,3.6);eyes(J,8);
                for(let i=0;i<30;i++){const q=(rnd(i)+tick/110)%1;g(i%3?col(m,4):i%2?'#fff':col('pink',4),((rnd(i+7)+q*.2)%1)*W+Math.sin(q*9+i)*5,floorY-q*floorY,3,2);}
                if(t>.93){const f=clamp((t-.93)/.07);halo(g,'#fff',cx,cy,R2*(1+f*.4),3+f*3);disc(g,'#fff',cx,cy,f*f*W*.8);}
            },
            trueno(g,W,H,m,c){
                const{t,tick,tall}=c,X=Math.round(tall?W*.44:W*.4),floorY=tall?Math.round(H*.76):H-14,frame=Math.min(35,t*36),dark=()=>{for(let i=0;i<9;i++)g(i<4?'#05050d':i<7?'#0a0916':'#110e20',0,i*H/9,W,H/9+1);};
                const strike=(x,y,w,seed,wide=18)=>{const n=Math.max(3,Math.round(y/12)),p=[];for(let i=0;i<=n;i++)p.push(i===n?x:x+(rnd(i+seed)-.5)*wide);boltLines(g,m,p,0,y/n,w);};
                const clouds=(k=1)=>{for(let i=0;i<34;i++){const r=(9+rnd(i)*13)*k;disc(g,col('char',i%3?0:1),(i*W/28+Math.sin(tick*.03+i)*5)-8,rnd(i+9)*H*.1,r);}};
                if(t<.3){
                    // Nothing can be seen. Each flash finds him closer.
                    dark();const F=[.05,.115,.18,.24],i=F.findIndex((f,j)=>t>=f&&(j===3||t<F[j+1]));if(i<0)return;const k=(t-F[i])/.045,Z=(tall?[.55,.95,1.7,2.9]:[.6,1.1,2.1,3.6])[i],px=W*[.68,.36,.6,.5][i],E0=i>1?c.look2('act',frame,0,0,Z):null,Y=i<2?floorY-[10,4][i]:Math.round(H*.45-((E0.eye||E0.mouth)?.[1]??-60*Z)),on=k<.55||k>.8&&k<1;
                    if(on){const c2=k<.3?'#fff':col(m,4);for(let j=0;j<9;j++)g(k<.3?j<6?'#fff':col(m,4):col(m,j<5?3:2),0,j*H/9,W,H/9+1);for(let j=0;j<3;j++){const x=W*(.12+j*.36)+rnd(i*5+j)*20;if(Math.abs(x-px)>16*Z)strike(x,H,k<.3?1:2,i*31+j*7);}clouds();g('#0b0714',0,Y<H?Y:H,W,H);c.sil('act',frame,px,Y,Z,'#07060f');}
                    else{c.sil('act',frame,px,Y,Z,'#0c0b18');const J=c.look2('act',frame,px,Y,Z),e=J.eye||J.mouth;if(e&&k<4)g(col(m,4),e[0]-Z,e[1]-Z*.6,Z*1.8,Z*1.2);}
                    return;
                }
                if(t<.46){
                    // The clouds turn and open an eye over him. A thread of light falls into his hand.
                    const k=(t-.3)/.16,ex=X+2,ey=H*(tall?.16:.13),J=c.look2('act',frame,X,floorY,1),h=J.hR||J.mouth||[X,floorY-70];sky(g,W,H,'dpurp');
                    for(let a=0;a<5;a++)for(let i=0;i<46;i++){const u=i/46,z=a/5*TAU+u*4-tick*.06,d=6+u*W*.62;disc(g,col(i%5?'char':'dpurp',i%3?1:2),ex+Math.cos(z)*d,ey+Math.sin(z)*d*.3,3+u*13);if(i%7===0)disc(g,col('char',3),ex+Math.cos(z)*d-2,ey+Math.sin(z)*d*.3-3-u*5,1.5+u*4);}
                    const r=4+k*15;disc(g,col(m,2),ex,ey,r*1.25);disc(g,col(m,3),ex,ey,r);disc(g,'#fff',ex,ey,r*.7);for(let i=0;i<3;i++)if((tick+i*17)%26<7)strike(W*[.1,.74,.92][i],floorY-10,2,tick>>2,24);
                    floor(g,W,H,floorY,'char');for(let yy=Math.ceil(ey+r*1.2);yy<floorY;yy+=1){const w=(yy-ey)*.2*k+r*.6;g(`rgba(255,250,220,${(.05+.09*k).toFixed(2)})`,ex-w,yy,w*2,1);g(`rgba(255,250,220,${(.05+.08*k).toFixed(2)})`,ex-w*.5,yy,w,1);}c.act('act',frame,X,floorY,1);
                    if(k>.35)for(let yy=ey;yy<h[1];yy+=1)g('#fff',ex+(h[0]-ex)*(yy-ey)/(h[1]-ey)+Math.sin(yy*.3+tick)*1.2,yy,1,1);if(k>.6)gleam(g,h[0],h[1],4+k*10);return;
                }
                if(t<.6){
                    // It falls on him.
                    const k=(t-.46)/.14,z=tall?1.9:2.3,px=W*(tall?.44:.42)+(tick%4<2?1:-1),py=tall?H*.98:H*1.5,J=c.look2('act',frame,px,py,z),e=J.eye||J.mouth||[px,py-60*z],neg=k<.12||k>.2&&k<.3;
                    if(neg){for(let i=0;i<9;i++)g('#fff',0,i*H/9,W,H/9+1);strike(px,H,16,tick>>1,40);c.sil('act',frame,px,py,z,'#0b0714');return;}
                    sky(g,W,H,m);rays(g,m,px,py-46*z,W,H,tick*.05,20);for(const[o,w]of[[-W*.3,3],[W*.34,4]])if((tick>>2)%3)strike(px+o,H,w,(tick>>2)*5+o,26);
                    strike(px+2,py-40*z,20-k*5,tick>>1,34);const r=(32+Math.sin(tick)*3)*z*.5;for(let i=0;i<16;i++){const a=rnd(i+(tick>>2))*TAU,d=r*(1.1+rnd(i+3)*1.4);line(g,col(m,3),px,py-44*z,px+Math.cos(a)*d,py-44*z+Math.sin(a)*d,3);}
                    for(const[o,cc]of[[4,col(m,3)],[2.4,'#fff']])for(const[a,b]of[[o,0],[-o,0],[0,o],[0,-o]])c.sil('act',frame,px+a,py+b,z,cc);c.act('act',frame,px,py,z);c.sil('act',frame,px,py,z,'#fff',.55*(1-k));
                    disc(g,'#fff',e[0],e[1],2.4*z*.6);flare(g,e[0],e[1],W*.22*(1-k*.4),'#fff',1.4);return;
                }
                // The storm takes the shape of what he is.
                const k=clamp((t-.6)/.2),Y=floorY,J=c.look2('act',frame,X,Y,1),e=J.eye||J.mouth,h=J.hR||J.mouth||[X,Y-60],fl=tick%22<3;sky(g,W,H,fl?m:'dpurp');for(let i=0;i<2;i++)if(rnd((tick>>3)+i*5)>.35)strike(W*(.1+rnd((tick>>3)+i)*.85),Y-14,2,(tick>>3)*3+i,26);clouds(1.15);
                c.figure(g,tall?W*.56:W*.64,Y+3,tall?W*.0094:H*.0073,ease3(k),clamp((t-.93)/.06)*.7);
                floor(g,W,H,Y,'char');cracks(g,m,X,Y,W,H,clamp((t-.6)/.1),tick);
                for(let i=0;i<9;i++){const v0=i+(tick>>2),a=rnd(v0)*TAU,d=18+rnd(v0+4)*34;let px=X+Math.cos(a)*8,py=Y-38+Math.sin(a)*14;for(let j=1;j<5;j++){const e=8+d*j/4,o=(j%2?1:-1)*(2+rnd(v0+j)*5),nx=X+Math.cos(a)*e-Math.sin(a)*o,ny=Y-38+Math.sin(a)*e+Math.cos(a)*o;line(g,col(m,2),px,py,nx,ny,3);line(g,'#fff',px,py,nx,ny,1);px=nx;py=ny;}}
                for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]])c.sil('act',frame,X+a,Y+b,1,fl?'#fff':col(m,4));c.act('act',frame,X,Y,1);if(e){g('#fff',e[0]-1,e[1]-1,3,2);flare(g,e[0],e[1],9,'#fff',.6);}
                if(t>.9){const f=clamp((t-.9)/.03);strike(h[0],h[1],2+f*9,tick>>1,20);disc(g,col(m,3),h[0],h[1],5+f*5);disc(g,'#fff',h[0],h[1],3+f*4);if(t>.96){const f2=(t-.96)/.04;disc(g,'#fff',h[0],h[1],f2*f2*W);}}
            },
            ninja(g,W,H,m,c){
                const{t,tick,tall}=c,X=Math.round(tall?W*.44:W*.42),floorY=tall?Math.round(H*.76):H-14,frame=Math.min(35,t*36),night=()=>{for(let i=0;i<9;i++)g(i<4?'#07040f':i<7?'#0d0719':'#130a24',0,i*H/9,W,H/9+1);};
                const SIDE4=[-1,1,-1,1],seals=clamp((t-.28)/.28)*4;
                if(t<.28){
                    // Nothing but eyes. One pair, then many; and somebody standing in the middle.
                    night();const k=t/.28;for(let i=0;i<26;i++){const on=clamp((k-.06-i*.026)/.09),blink=(tick+i*53)%170<7?0:1;if(on<=0)continue;const x=(rnd(i*3+1)*.94+.03)*W,y=H*.1+rnd(i*5+2)*(floorY-H*.16),s=(.32+rnd(i+8)*.5)*(tall?.75:1),hue=i%4===0?['gold',3]:i%3===0?['red',3]:['violet',4];if(Math.abs(x-X)<20&&y>floorY-90)continue;for(const d of[-1,1])poly(g,col(...hue),x+d*7*s,y,s,d,[-5,1,9,-6*on*blink,7,3*on*blink,-1,5*on*blink]);}
                    g('#1a0f30',0,floorY,W,1);for(let i=0;i<4;i++){const q=clamp((k-.55-i*.08)/.25);if(q>0)c.shade('idle',3+i,X+SIDE4[i]*(34+(i>>1)*26)*(tall?.72:1)-SIDE4[i]*(1-q)*26,floorY+(i>1?-3:1),-SIDE4[i],q*.8);}
                    c.shade('act',frame,X,floorY+2,1,1);const J=c.look2('act',frame,X,floorY+2,1),f=clamp((k-.12)/.08);if(f>0&&J.eye)gleam(g,J.eye[0],J.eye[1],k<.3?9*(1-Math.abs(k-.22)/.08):2);return;
                }
                if(t<.565){
                    // Four seals. With each one a sign lights up and a shadow steps out.
                    const n=Math.min(3,Math.floor(seals)),q=seals-n,z=tall?1.7:2,px=W*(tall?.36:.33)-4*z,py=tall?H*.94:H*1.3,hit=clamp(1-q*3.4),mats=['violet',m,'crim','blue'];for(let i=0;i<9;i++)g(col(mats[n],i%2||hit>.5?0:0),0,i*H/9,W,H/9+1);g(`rgba(6,3,14,${(.72-hit*.5).toFixed(2)})`,0,0,W,H);
                    const cx=W*(tall?.6:.64),cy=H*(tall?.34:.44),R=Math.min(W,H)*((tall?.32:.36)+.05*(1-hit));for(let i=0;i<4;i++)if(i<n||i===n&&q>.08){const e=i<n?1:clamp(q*5),d=SIDE4[i],o=(i>>1?.4:.24)*W*(tall?1.05:1);c.shade('act',Math.min(20,11+i*2),cx+d*o+d*(1-e)*30,(tall?H*.8:H*1.12)-(i>>1)*5,-d,e*.95,tall?1.15:1.5);}
                    ringEye(g,col(mats[n],3),cx,cy,R,R,3);ringEye(g,col(mats[n],2),cx,cy,R*.86,R*.86,1.5);for(let i=0;i<12;i++){const a=i/12*TAU+tick*.012*(n%2?-1:1),x=cx+Math.cos(a)*R*.93,y=cy+Math.sin(a)*R*.93;g(col(mats[n],4),x-2,y-2,i%3?3:5,i%3?3:5);}
                    signOf(g,n,cx,cy,R*.6,hit>.1?'#fff':col(mats[n],4));c.act('act',frame,px,py,z);
                    if(hit>0){const J=c.look2('act',frame,px,py,z),h=J.hR||[cx,cy];flare(g,h[0],h[1],W*.7*hit,'#fff',2);gleam(g,h[0],h[1],34*hit);}
                    for(let i=0;i<4;i++)g(i<=n?'#fff':col('violet',1),cx-15+i*9,H*(tall?.86:.93),5,3);return;
                }
                if(t<.8){
                    // In front of the moon he is one, and then he is five.
                    const k=(t-.565)/.235,R=Math.min(W,H)*(tall?.5:.45),mx=W*.5,my=H*(tall?.42:.46);night();for(let i=0;i<34;i++)g('#cfc4ee',rnd(i)*W,rnd(i+30)*H,1,1);
                    halo(g,col('violet',2),mx,my,R+5,2);disc(g,col('gold',4),mx,my,R);disc(g,'#fff6dc',mx-R*.05,my-R*.05,R*.93);for(const[a,b,r]of[[-.4,-.3,.16],[.3,-.45,.1],[.42,.2,.2],[-.2,.42,.13],[-.55,.15,.08]])disc(g,'#ecdcae',mx+a*R,my+b*R,r*R);
                    for(let i=0;i<7;i++){const q=(tick/500+i/7)%1;for(let j=0;j<4;j++)g('#1b1030',(q*1.3-.15)*W+j*7,H*(.2+rnd(i)*.6)+j%2*3,16+rnd(i+j)*14,3);}
                    const rise=Math.sin(clamp(k*1.05)*Math.PI*.62)*H*(tall?.34:.62),px=W*.47,py=H*(tall?.88:1.3)-rise,open=ease3(clamp((k-.34)/.3));for(let i=0;i<9;i++)g('#0a0614',W*i/9,H-6-rnd(i)*(tall?18:9),W/9+1,30);
                    for(const[i,ox,oy]of[[0,-.17,.05],[1,.17,.05],[2,-.34,.16],[3,.34,.16]])if(open>0){const a=(tall?1.15:1);c.shade('act',frame,px+ox*W*open*a,py+oy*H*open*(tall?.5:1),i%2?-1:1,clamp(open*2)*.96);}
                    if(open>0&&open<1)smoke(g,px+4,py-52,34*(1-open)+10,open,2);c.shade('act',frame,px,py,1,k<.34?1:0);if(k>=.34)c.act('act',frame,px,py,1);if(k>.34&&k<.44)flare(g,px+6,py-56,W*.8*(1-(k-.34)/.1),'#fff',2.4);return;
                }
                // He lands with the four around him; behind them stands the spirit they answer to.
                const k=(t-.8)/.2,J=c.look2('act',frame,X,floorY,1),h=J.hR||[X+12,floorY-14],r=5+k*13;sky(g,W,H,'violet');for(let q=0;q<4;q++)for(let i=0;i<120;i++){const a=q/4*TAU+i*.05+tick*.05,d=12+i*1.1;g(col(i%9<5?m:'violet',1),W*.62+Math.cos(a)*d,floorY-60+Math.sin(a)*d*.8,2+i*.03,2+i*.03);}
                c.figure(g,tall?W*.54:W*.6,floorY+3,tall?W*.0092:H*.0072,ease3(clamp(k*2.6)),k);floor(g,W,H,floorY,'dpurp');
                for(let i=0;i<4;i++){const o=SIDE4[i]*(i>>1?66:36)*(tall?.68:1),q=clamp(k*6-i*.3);if(k<.16)smoke(g,X+o,floorY-20,18,clamp(k*6),i);c.shade('act',frame,X+o,floorY-(i>>1?6:3),1,q);}
                c.act('act',frame,X,floorY,1);if(k<.14)smoke(g,X,floorY-8,24,k*7,5);
                for(let i=0;i<26;i++){const a=-Math.PI*(.55+rnd(i+(tick>>2))*.5),d=r+rnd(i+5+(tick>>2))*26;g(i%3?col(m,4):'#fff',h[0]+Math.cos(a)*d,h[1]+6+Math.sin(a)*d*.6,2,1);}
                disc(g,col(m,1),h[0]+3,h[1],r+3);spiralOrb(g,m,h[0]+3,h[1],r,tick*.12,4);windBlades(g,m,h[0]+3,h[1],r*.9,tick*.09);
                if(t>.95){const f=(t-.95)/.05;for(let i=0;i<5;i++){const y=H*(.14+i*.18),a=(i%2?1:-1)*.25;for(let x=0;x<W*clamp(f*1.6);x+=2)g('#fff',x,y+(x-W/2)*a,2,2+f*3);}}
            },
            guardian(g,W,H,m,c){
                const{t,tick,tall}=c,X=Math.round(tall?W*(.46-clamp((t-.5)/.15)*.02):W*(.36+clamp((t-.5)/.15)*.06)),floorY=tall?Math.round(H*.76):H-14,frame=Math.min(35,t*36),lit=clamp((t-.42)/.08);
                const back=(cy,power)=>{for(let i=0;i<10;i++)g(i<3?'#070a18':i<6?'#0b1228':i<8?col('navy',0):col('navy',1),0,i*H/10,W,H/10+1);if(power>0)for(let i=0;i<14;i++){const a=(i+tick*.02)/14*TAU;for(let d=20;d<W*1.1;d+=3){const w=(1+d*.05)*power;g(col('sky',0),X+Math.cos(a)*d-w/2,cy+Math.sin(a)*d-w/2,w,w);}}};
                if(t<.40){
                    // Close, from the front: guard, shield aside, sword up, the blade goes out.
                    const up=clamp((t-.2)/.07),z=2,Y=Math.round((tall?H*1.12:H*1.62)+up*(tall?H*.1:H*.36)),J=c.look2('act',frame,X,Y,z);back(Y-150,0);
                    for(let i=0;i<30;i++){const q=(rnd(i)+tick/140)%1;g(col('navy',i%3?1:2),rnd(i+8)*W,H-q*H,2,3+i%4);}
                    c.act('act',frame,X,Y,z);
                    const b=clamp((t-.09)/.13);if(b>0&&b<1&&J.shield)for(let i=0;i<46;i++){const a=rnd(i)*TAU,d=(8+b*(60+rnd(i+5)*70))*(tall?.7:1),k=3.6*(1-b)+1;g(i%2?'#fff':col('sky',i%4?3:4),J.shield[0]+Math.cos(a)*d,J.shield[1]+Math.sin(a)*d*.8+b*b*18,k,k);}
                    if(t>=.28){const k=clamp((t-.28)/.1),hx=J.hR[0]+3,hy=J.hR[1]-10;for(const o of[0,.28]){const q=clamp((k-o)*1.5);if(q>0&&q<1){ringEye(g,o?col('sky',3):'#fff',hx,hy,12+q*46,(12+q*46)*.34,3*(1-q)+1);}}
                        const f=Math.sin(clamp(k*1.25)*Math.PI);flare(g,hx,hy,W*f,col('sky',3),2.2);flare(g,hx,hy,W*.8*f,'#fff',1.1);disc(g,'#fff',hx,hy,7*f);for(let i=0;i<16;i++){const q=clamp(k*1.6-rnd(i)*.5);if(q>0&&q<1)g(col('steel',4),hx+(rnd(i+3)-.5)*26,hy-8-rnd(i)*48-q*26,2,3*(1-q)+1);}}
                    return;
                }
                const Y=floorY+(t<.52?clamp((.56-t)/.06)*(tall?6:16):0),J=c.look2('act',frame,X,Y,1),hold=clamp((t-.72)/.05),low=clamp((t-.52)/.2),drop=t>.9?clamp((t-.9)/.1):0;
                back(Y-60,lit*(1-hold*.4));
                // His figure answers behind him while he holds his breath.
                if(t>.56)c.figure(g,tall?W*.6:W*.68,floorY+2,tall?W*.0108:H*.0074,clamp((t-.56)/.18),0);
                floor(g,W,H,floorY,'slate');
                const a=J.tip&&J.hR?Math.atan2(J.tip[1]-J.hR[1],J.tip[0]-J.hR[0]):-Math.PI/2,hx=J.hR?.[0]??X,hy=J.hR?.[1]??Y-60,len=lit*(t<.54?H*1.2:H*1.2+(58-H*1.2)*ease3(clamp((t-.53)/.08))),w=t<.5?5+Math.sin(tick)*1:9-low*5.5;
                if(t<.47){const f=1-Math.abs(t-.435)/.035;if(f>0){flare(g,hx,hy,W*f,'#fff',3);}}
                const behind=a>.3||Math.abs(a)>1.7;const sword=()=>{lightBlade(g,hx,hy,a,len,w,tick>>1,hold*1.1);};
                if(behind)sword();c.act('act',frame,X,Y,1);if(!behind)sword();
                if(t>.5&&t<.76)drainRays(g,hx,hy,a,Math.min(len,70),W,H,tick,clamp((t-.5)/.1)*clamp((.76-t)/.05));
                if(lit>0&&lit<1||t<.52&&lit>0)for(let i=0;i<40;i++){const q=(rnd(i)+tick/26)%1;g(i%3?col('sky',4):'#fff',hx+(rnd(i+3)-.5)*(20+q*70),hy+6+q*q*(Y-hy)-q*20,2,4);}
                if(hold>0){const r=34+Math.sin(tick*.12)*2;ringEye(g,col('sky',3),X,floorY+3,r,6,2);for(let i=0;i<10;i++)g(col('sky',4),X+(rnd(i)-.5)*90,floorY-((rnd(i+6)+tick/90)%1)*46,2,3);}
                if(drop>0){for(let i=0;i<30;i++)g(i%3?col('sky',3):'#fff',X-60-rnd(i+tick)*W*.3+drop*40,Y-64+i*2,30+rnd(i+tick*3)*70*drop,1);if(drop>.55){const k=(drop-.55)/.45;for(let i=0;i<H;i+=2){const l=W*k*(1.2-Math.abs(i/H-.5));g('#fff',hx-l,i,l*2,2);}}}
            },
            bushido(g,W,H,m,c){
                const{t,tick,tall}=c,X=Math.round(tall?W*.36:W*.34),floorY=tall?Math.round(H*.76):H-14,frame=Math.min(35,t*36),ink=['#050506','#0d0d0f','#17171a','#242428'];
                const wind=(n,k)=>{for(let i=0;i<n;i++){const q=(rnd(i)+tick/(46+i%5*13))%1;g(i%4?'#d9d9dc':'#8a8a90',W*1.1-q*W*1.3,rnd(i+7)*H*.95+Math.sin(q*9+i)*7*k,i%3?4:3,2);}for(let i=0;i<9;i++){const q=(rnd(i+40)+tick/24)%1;g('#5c5c62',W-q*W*1.4,rnd(i+50)*H,18+rnd(i)*40,1);}};
                const sun=(x,y,r)=>{disc(g,col('crim',1),x,y,r+2);disc(g,col('red',2),x,y,r);disc(g,col('red',3),x-r*.08,y-r*.08,r*.86);};
                if(t>=.20&&t<.33){
                    // The thumb frees the blade: a hand, the guard and one finger of steel.
                    const k=clamp((t-.24)/.02),q=clamp((t-.2)/.13),u=Math.min(W,H)/108,x=W*.5,y=H*.54;for(let i=0;i<8;i++)g(ink[i<4?1:2],0,i*H/8,W,H/8+1);
                    const at=(o,h,w2,c2,r=0)=>{for(let i=0;i<w2;i++)g(c2,x+(o+i)*u,y-h*u/2-(o+i)*u*.22+r*u,u+1,h*u);};
                    const o=k*9;at(-120,21,112-0,'#2c2c31');at(-120,8,112,'#45454c',-4);at(-10,24,6,col('gold',2));at(-10,9,6,col('gold',4),-5);
                    if(o>0){at(-4,15,o,col('steel',3));at(-4,5,o,'#fff',-4);at(-4,3,o,col('sky',3),4);}
                    at(-4+o,42,6,col('gold',2));at(-4+o,42,2,col('gold',4));at(2+o,17,120,'#3a3a41');for(let i=0;i<14;i++)at(5+o+i*9,17,3,i%2?'#e6e6ea':'#c4c4ca');
                    // Left hand on the scabbard; its thumb pushes the guard.
                    for(let i=0;i<4;i++){disc(g,'#57575e',x-(52-i*10)*u,y+(17-i*2)*u,9*u);disc(g,'#b9b9bf',x-(53-i*10)*u,y+(15-i*2)*u,7.6*u);}for(let i=0;i<=10;i++){const p2=i/10,px=x+(-44+p2*(34+o))*u,py=y+(-11-p2*9)*u;disc(g,'#57575e',px,py+1,(7-p2)*u);disc(g,'#cfcfd4',px-1,py-1,(5.8-p2)*u);}
                    if(k>0){const f=Math.sin(clamp((t-.24)/.09)*Math.PI);flare(g,x+(o*.5)*u,y-3*u,W*.8*f,'#fff',1.6);gleam(g,x+o*.5*u,y-3*u,30*f*u);}
                    g(ink[0],0,0,W,H*.1);g(ink[0],0,H*.9,W,H*.1+1);return;
                }
                if(t>=.33&&t<.47){
                    // Eyes, and the blade that reflects them.
                    const q=(t-.33)/.14,u=tall?W/112:Math.min(W/150,H/76),x=W*.5+(1-ease3(clamp(q*3)))*W*.4,y=H*(tall?.4:.36),skin=c.who.head==='oni'?['#3b3b40','#77777e']:c.who.helm?['#0c0c0e','#1c1c20']:['#7c7c82','#d6d6da'];for(let i=0;i<10;i++)g(ink[1],0,i*H/10,W,H/10+1);
                    g(skin[1],0,y-24*u,W,46*u);g(skin[0],0,y-24*u,W,9*u);g(skin[0],0,y+14*u,W,8*u);g(ink[0],0,y-34*u,W,15*u);for(let i=0;i<13;i++){const hx=W*(i+.5)/13;for(let j=0;j<18*u;j++)g(ink[0],hx-(9-j*.45/u)*u,y-20*u+j,Math.max(1,(18-j*.9/u)*u),1);}
                    for(const s2 of[-1,1]){const ex=x+s2*30*u;for(let i=-15;i<=15;i++){const z=1-(i/16)**2,sl=-s2*i*.22;g(ink[0],ex+i*u,y+(sl-9*z)*u,u+1,4*u);g(c.who.helm?'#e8b54a':'#fff',ex+i*u,y+(sl-6*z)*u,u+1,11*z*u);g(ink[0],ex+i*u,y+(sl+5*z)*u,u+1,1.6*u);}disc(g,ink[0],ex+2*u,y,5.6*u);disc(g,'#6a6a72',ex+2*u,y,4*u);disc(g,ink[0],ex+2*u,y,2.2*u);g('#fff',ex,y-3*u,2.4*u,2.4*u);for(let i=-17;i<=17;i++)g(ink[0],ex+i*u,y+(-15-s2*i*.42)*u,u+1,5*u);}
                    const by=H*(tall?.66:.8);for(let i=0;i<W;i++){const o=(i-W/2)*-.06;g(col('steel',2),i,by-11*u+o,1,22*u);g(col('steel',4),i,by-11*u+o,1,7*u);g('#fff',i,by+8*u+o,1,3*u);}const gx=W*(q*1.5-.2);for(let j=-11;j<11;j++)g('#fff',gx+j*-1*u,by+j*u-(gx-W/2)*.06,16*u,u+1);sun(W*.5,by-2*u,5*u);
                    return;
                }
                // Full view, before and after: the sun rises out of the ground, and the spirit after it.
                const late=t>=.47,rise=late?1:ease3(clamp(t/.2))*.62,r=Math.min(W,H)*(late?tall?.56:.46:.3),sx=tall?W*.55:W*.56,sy=floorY+r*.7-rise*(late?r*1.35:r*1.5),burst=clamp((t-.915)/.03)*clamp((.99-t)/.04);
                for(let i=0;i<8;i++)g(ink[i<3?0:i<6?1:2],0,i*H/8,W,H/8+1);sun(sx,sy,r);
                if(late){const k=clamp((t-.49)/.2);c.figure(g,tall?W*.6:W*.64,floorY+3,tall?W*.0112:H*.0078,k,clamp((t-.9)/.07),grey);}
                g(ink[0],0,floorY,W,H-floorY);g('#e6e6ea',0,floorY,W,1);for(let x=0;x<W;x+=2){const h=3+rnd(x)*8;g(ink[0],x+Math.sin(tick*.2+x*.3)*2.5,floorY-h,1.5,h+1);}
                const dash=t>.9?clamp((t-.9)/.05)*W*.1:0,J=c.act('act',frame,X+dash,floorY,1,true);
                if(J.tip&&J.hR&&frame>31){line(g,col('steel',3),J.hR[0],J.hR[1],J.tip[0],J.tip[1],2);line(g,'#fff',J.hR[0],J.hR[1]-1,J.tip[0],J.tip[1]-1,1);}else if(J.tip&&t>.8)gleam(g,J.tip[0],J.tip[1],4+(t-.8)*70);
                wind(late?46:34,late?1.4:1);
                if(burst>0){const y=J.tip?.[1]??floorY-46;g(col('red',3),0,y-7*burst,W,14*burst);g('#fff',0,y-4*burst,W,8*burst);}
            }
        };
        const ease3=x=>x*x*(3-2*x);
        let ultraCanvas=null,inkCanvas=null;
        // The same drawing without its colours.
        function inInk(sp){const cv=inkCanvas||(inkCanvas=document.createElement('canvas'));cv.width=sp.width;cv.height=sp.height;cv.ox=sp.ox;cv.oy=sp.oy;const x=cv.getContext('2d');x.drawImage(sp,0,0);x.globalCompositeOperation='saturation';x.fillStyle='#808080';x.fillRect(0,0,cv.width,cv.height);x.globalCompositeOperation='destination-in';x.drawImage(sp,0,0);return cv;}
        // Full screen cut of the ultra: `t` goes 0-1 while the fight stands still. Both captures paint the
        // same scene, each on its own grid of big square pixels (108 on the short side).
        function drawUltraCut(ctx,viewW,viewH,{archetype,skin=0,look=0,facing=1,t=0,title='',name='',streamer=false}){
            if(typeof document==='undefined')return false;
            const cls=pixelFighterKind(archetype),m=tone(archetype,skin,look),cell=Math.min(viewW,viewH)/108,W=Math.ceil(viewW/cell),H=Math.ceil(viewH/cell),tall=H>W;
            const cv=ultraCanvas||(ultraCanvas=document.createElement('canvas'));if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
            const x2=cv.getContext('2d'),g=brush(x2),script=CUTS[cls];
            x2.save();x2.clearRect(0,0,W,H);
            // v1.44 · Every class follows a script, shot by shot.
            {
                x2.imageSmoothingEnabled=false;const place=(state,fr,px,py,z=1)=>{const j=pixelFighterSprite(archetype,state,fr,1,streamer,skin,look)?.joints||{},o={};for(const k in j)if(Array.isArray(j[k]))o[k]=[px+j[k][0]*z,py+j[k][1]*z];return o;};
                script(g,W,H,m,{t,skin:pxSkinIndex(skin),tick:Math.floor(t*180),tall,who:PxArt.character(cls,pxSkinIndex(skin),pxLookIndex(look)),look2:place,
                    act(state,fr,px,py,z=1,gray=false){const sp=pixelFighterSprite(archetype,state,fr,1,streamer,skin,look);if(sp)blitPixels(x2,gray?inInk(sp):sp,px-PX_CX*z,py-PX_FEET*z,z);return place(state,fr,px,py,z);},
                    shade(state,fr,px,py,dir=1,al=1,z=1){if(al>0)shadowBody(x2,{k:archetype,s:skin,l:look},px,py,z,dir,state,fr,al);},
                    sil(state,fr,px,py,z,color,al=1){const sp=al>0&&pixelFighterSprite(archetype,state,fr,1,false,skin,look);if(sp){x2.globalAlpha=al;blitPixels(x2,shadowOf(sp,color),px-PX_CX*z,py-PX_FEET*z,z);x2.globalAlpha=1;}},
                    figure(g2,px,py,u,k,done,c=col){if(k>0)FIGURES[cls][pxSkinIndex(skin)](g2,c,px,py,u,k,done,Math.floor(t*180));}});
            }
            x2.restore();
            // The scene is a slanted panel over most of the picture: the fight is still there around it.
            const edge=(x,y,w,h)=>{for(const[k,c2]of[[2,'#0b0714'],[1,'#fff'],[0,col(m,3)]]){x2.fillStyle=c2;tall?x2.fillRect(x,y-(h<0?-k*2+1:k*2+1),w,2):x2.fillRect(x-(w<0?-k*2+1:k*2+1),y,2,h);}};
            if(tall){for(let i=0;i<W;i++){const a=Math.round(H*.1+(W-i)*.2),b=Math.round(H*.98-i*.2);x2.clearRect(i,0,1,a);x2.clearRect(i,b,1,H);edge(i,a+5,1,1);edge(i,b-5,1,-1);}}
            else for(let i=0;i<H;i++){const a=Math.round(4+(H-i)*.3),b=Math.round(W-4-i*.3);x2.clearRect(0,i,a,1);x2.clearRect(b,i,W,1);edge(a+5,i,1,1);edge(b-5,i,-1,1);}
            // Opens as a slanted wipe; the Bushido's leaves the same way, cut in two.
            const smoothing=ctx.imageSmoothingEnabled;ctx.save();ctx.imageSmoothingEnabled=false;
            const cut=cls==='bushido'?clamp((t-.88)/.12):0,open=clamp(t/.06),leave=cls==='bushido'?0:clamp((t-.93)/.07);
            if(facing<0){ctx.translate(viewW,0);ctx.scale(-1,1);}
            if(open<1){for(let i=0;i<H;i+=3){const w=Math.round((W+H*.5)*open-(H-i)*.5);if(w>0)ctx.drawImage(cv,0,i,Math.min(W,w),3,0,i*cell,Math.min(W,w)*cell,3*cell);}}
            else if(cut>0){
                const slide=Math.round(cut*cut*W*.7),slope=.32;
                for(let i=0;i<W;i+=2){const mid=Math.round(H*.5+(W/2-i)*slope),gap=Math.round(cut*cut*H*.6);
                    ctx.drawImage(cv,i,0,2,mid,(i+slide)*cell,-gap*cell,2*cell,mid*cell);ctx.drawImage(cv,i,mid,2,H-mid,(i-slide)*cell,(mid+gap)*cell,2*cell,(H-mid)*cell);
                    if(cut<.7){ctx.fillStyle='#fff';ctx.fillRect(i*cell,(mid-1)*cell,2*cell,(cut<.3?3:1)*cell);}}
            }else if(leave>0){for(let i=0;i<H;i+=3){const w=Math.round((W+H*.5)*leave-(H-i)*.5);if(w<W){const x=Math.max(0,w);ctx.drawImage(cv,x,i,W-x,3,x*cell,i*cell,(W-x)*cell,3*cell);}}}
            else ctx.drawImage(cv,0,0,W*cell,H*cell);
            ctx.restore();ctx.imageSmoothingEnabled=smoothing;
            // Title and name slide in on the free side.
            const show=cls==='guardian'?[.44,.7]:[.5,.86],into=clamp((t-show[0])/.07),out=clamp((t-show[1])/.05);
            if(into>0&&out<1&&title){
                const side=facing<0?-1:1,u=Math.min(viewW,viewH)/540,cx=tall?viewW/2:viewW/2+side*viewW*.2,cy=tall?viewH*.84:viewH*.7,dx=side*(1-into)*viewW*.5+side*out*viewW*.7;
                ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='miter';ctx.miterLimit=2;
                const word=(text,y,size,fill,max)=>{
                    const font=z=>`400 ${Math.round(z)}px "Jersey 15", "Inter", sans-serif`;
                    ctx.font=font(size);const w=ctx.measureText(text).width,z=w>max?size*max/w:size;ctx.font=font(z);
                    ctx.strokeStyle='#0b0714';ctx.lineWidth=z*.16;ctx.strokeText(text,cx+dx,y);ctx.fillStyle=fill;ctx.fillText(text,cx+dx,y);
                };
                const max=tall?viewW*.86:viewW*.46;word(title,cy-10*u,84*u,'#fff',max);word(name,cy+76*u,96*u,col(m,3),max);ctx.restore();
            }
            return true;
        }
        // ---- ULTRA K.O. --------------------------------------------------------
        // Three beats, in ticks: both fighters stop as shadows against the light of the blow, that picture
        // shatters, and the letters slam down over the stage, which is moving again behind them.
        const ULTRA_KO=Object.freeze({hold:74,total:244});
        const KO_HIT=Object.freeze({kame:['k8',5],ninja:['k6',5],titan:['k8',5],trueno:['k8',5],esmeralda:['k8',5],bushido:['k8',5],guardian:['k8',5]}),KO_POSE=Object.freeze({kame:['act',20],ninja:['act',14],titan:['act',30],trueno:['act',30],esmeralda:['act',28],bushido:['idle',2],guardian:['guard',2]});
        // The line that opens in the silence, drawn by each class: a ring of light, a whirl, a web in the rock, a bolt, a stem
        // with leaves, one straight cut and a cross.
        function koCrack(g,cls,m,x,y,W,H,k){
            if(k<=0)return;const L=Math.hypot(W,H),seg=(x0,y0,x1,y1,w=2)=>{line(g,col(m,3),x0,y0,x1,y1,w+2);line(g,'#fff',x0,y0,x1,y1,w);};
            if(cls==='kame'){const r=6+k*Math.min(W,H)*.24;for(let i=0;i<14;i++){const a=i/14*TAU;line(g,col(m,3),x+Math.cos(a)*r,y+Math.sin(a)*r,x+Math.cos(a)*r*(1.3+k),y+Math.sin(a)*r*(1.3+k),2);}disc(g,col(m,3),x,y,r+3);disc(g,'#fff',x,y,r);}
            else if(cls==='ninja'){for(let j=0;j<3;j++){let px=x,py=y;for(let i=1;i<=26*k;i++){const a=j/3*TAU+i*.17,d=i/26*L*.55,nx=x+Math.cos(a)*d,ny=y+Math.sin(a)*d;seg(px,py,nx,ny,1.4);px=nx;py=ny;}}}
            else if(cls==='titan'){for(let j=0;j<9;j++){let px=x,py=y;const a=j/9*TAU+.2;for(let i=1;i<=7*k+.01;i++){const d=i/7*L*.55,b=a+(rnd(j*9+i)-.5)*.5,nx=x+Math.cos(b)*d,ny=y+Math.sin(b)*d;seg(px,py,nx,ny,i<3?3:1.5);if(i%2&&i<6){const e=a+TAU/9;line(g,'#fff',nx,ny,x+Math.cos(e)*d,y+Math.sin(e)*d,1);}px=nx;py=ny;}}}
            else if(cls==='trueno'){let px=x+zigX(0)*W,py=0;for(let i=1;i<=9*k+.01;i++){const nx=x+zigX(i)*W,ny=H*i/9;seg(px,py,nx,ny,3);if(i%2)line(g,col(m,4),nx,ny,nx+(rnd(i)-.5)*W*.5,ny+H*.1,1);px=nx;py=ny;}}
            else if(cls==='esmeralda'){for(let j=0;j<5;j++){const a=j/5*TAU-1.2;let px=x,py=y;for(let i=1;i<=18*k;i++){const d=i/18*L*.5,b=a+Math.sin(i*.4+j)*.22,nx=x+Math.cos(b)*d,ny=y+Math.sin(b)*d;seg(px,py,nx,ny,1.2);if(i%3===0)poly(g,col(m,i%2?3:4),nx,ny,1,i%2?1:-1,[0,0,5,-7,12,-6,7,1]);px=nx;py=ny;}}flower(g,m,x,y,5+k*9);}
            else if(cls==='bushido'){const e=L*k;seg(x-W+(1-k)*0,y+W*.34,x-W+e*1.5,y+W*.34-e*1.5*.34,1.4);}
            else{const e=k<.5?k*2:1,f=clamp(k*2-1);seg(x,0,x,H*e,3);if(f>0)seg(0,y,W*f,y,3);}
        }
        const zigX=i=>(i%2?1:-1)*(.05+rnd(i*3)*.07);
        // How the picture leaves: `t` ticks after the break. Every piece is a polygon with its own way out.
        function koBreak(ctx,cv,cls,m,t,hx,hy,w,h,cell){
            const P=[],L=Math.hypot(w,h),W=cv.width*cell,H=cv.height*cell,e=t*t;
            if(cls==='bushido'){const s=.34,y0=hy+hx*s,y1=hy-(w-hx)*s,d=clamp((t-3)/20)**2;P.push({p:[[0,-h],[w,-h],[w,y1],[0,y0]],x:d*w*1.05,y:-d*w*.36-h*0},{p:[[0,y0],[w,y1],[w,h*2],[0,h*2]],x:-d*w*1.05,y:d*w*.36});}
            else if(cls==='guardian'){for(const[a,b]of[[0,0],[1,0],[0,1],[1,1]]){const d=clamp((t-2-(a^b)*2)/20)**2;P.push({p:[[a?hx:0,b?hy:0],[a?w:hx,b?hy:0],[a?w:hx,b?h:hy],[a?hx:0,b?h:hy]],x:(a?1:-1)*d*w*.8,y:(b?1:-1)*d*h*.8,r:(a?1:-1)*(b?-1:1)*d*.35});}}
            else if(cls==='trueno'){const Z=[];for(let i=0;i<=9;i++)Z.push([hx+zigX(i)*w,h*i/9]);const d=clamp((t-2)/18)**2,j=(Math.floor(t)%2?1:-1)*cell*(t<6?1.5:0);P.push({p:[[0,0],...Z,[0,h]],x:-d*w*.9+j,r:-d*.18},{p:[...Z,[w,h],[w,0]],x:d*w*.9-j,r:d*.18});}
            else if(cls==='kame'||cls==='ninja'){const n=14,hole=cls==='kame'?clamp(t/18)*L:0;for(let i=0;i<n;i++)for(let q=0;q<3;q++){const a=i/n*TAU,b=(i+1)/n*TAU,r0=[0,.18,.46][q]*L,r1=[.18,.46,1.1][q]*L,c=(a+b)/2,pt=(z,r)=>[hx+Math.cos(z)*r,hy+Math.sin(z)*r],k=Math.max(0,t-q*2-rnd(i+q*20)*3);
                    if(cls==='kame'){if(hole>r1)continue;P.push({p:[pt(a,r0),pt(a,r1),pt(b,r1),pt(b,r0)],x:Math.cos(c)*k*k*.16*cell,y:Math.sin(c)*k*k*.16*cell,r:(rnd(i)-.5)*k*.05,z:clamp(1-k/30)});}
                    else P.push({p:[pt(a,r0),pt(a,r1),pt(b,r1),pt(b,r0)],turn:k*k*.0052,out:1+k*k*.0022,z:clamp(1-k/26)});}}
            else{const tall=h>w,nx=tall?4:7,ny=tall?7:4,px=(i,j)=>[w*(i+(i>0&&i<nx?(rnd(i*7+j*3)-.5)*.6:0))/nx,h*(j+(j>0&&j<ny?(rnd(i*5+j*11)-.5)*.6:0))/ny];
                for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(const p of[[px(i,j),px(i+1,j),px(i,j+1)],[px(i+1,j),px(i+1,j+1),px(i,j+1)]]){const cx=(p[0][0]+p[1][0]+p[2][0])/3,cy=(p[0][1]+p[1][1]+p[2][1])/3,k=rnd(cx+cy),d=Math.max(0,t-k*5),a=Math.atan2(cy-hy,cx-hx);
                    P.push(cls==='titan'?{p,x:Math.cos(a)*d*1.3*cell+(t<5?(Math.floor(t)%2?1:-1)*cell:0),y:d*d*.34*cell,r:(k-.5)*d*.07,z:1}:{p,x:Math.cos(a)*d*2.4*cell+Math.sin(d*.3+k*9)*7*cell,y:-d*d*.1*cell-d*cell,r:(k-.5)*d*.3,z:clamp(1-d/26),leaf:1});}}
            for(const o of P){if(o.z===0)continue;let cx=0,cy=0;for(const q of o.p){cx+=q[0]/o.p.length;cy+=q[1]/o.p.length;}
                ctx.save();if(o.turn){ctx.translate(hx,hy);ctx.rotate(o.turn);ctx.scale(o.out,o.out);ctx.translate(-hx,-hy);}
                ctx.translate(cx+(o.x||0),cy+(o.y||0));if(o.r)ctx.rotate(o.r);const z=o.z??1;ctx.scale(z,z);ctx.translate(-cx,-cy);
                ctx.beginPath();if(o.leaf&&t>7){const r=Math.min(w,h)*.1;ctx.moveTo(cx-r,cy);ctx.quadraticCurveTo(cx,cy-r,cx+r,cy);ctx.quadraticCurveTo(cx,cy+r,cx-r,cy);}else o.p.forEach((q,n)=>n?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();
                ctx.save();ctx.clip();ctx.fillStyle='#07050d';if(cls==='bushido')ctx.fillRect(-w,-h,w*3,h*4);ctx.drawImage(cv,0,0,W,H);ctx.restore();ctx.strokeStyle=P.length>6?col(m,4):'#fff';ctx.lineWidth=cell*(P.length>6?.8:1.6);ctx.stroke();ctx.restore();}
            if(t<9){ctx.globalAlpha=Math.ceil((1-t/9)*4)/4;ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h*(t<2?1:0));ctx.globalAlpha=1;}
        }
        // The letters are made of what the winner fights with: light, wind, rock, lightning, wood, steel or gold.
        const KO_MAT=Object.freeze({kame:['white','cyan','blue'],ninja:['white','orange','violet'],titan:['stone','stone','stoneD'],trueno:['white','yel','yel'],esmeralda:['jade','green','forest'],bushido:['white','steel','steelD'],guardian:['crown','gold','gold']}),koWords=new Map();
        function koWord(text,z,font,cls,m){
            const key=`${text}|${Math.round(z)}|${cls}|${m}|${document.fonts?.check?.(font)}`;let cv=koWords.get(key);if(cv)return cv;
            cv=document.createElement('canvas');const x=cv.getContext('2d');x.font=font;const w=Math.ceil(x.measureText(text).width),W=w+Math.ceil(z*.2),H=Math.ceil(z*1.1);cv.width=W;cv.height=H;x.font=font;x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';x.fillText(text,W/2,H/2);x.globalCompositeOperation='source-atop';
            const M=KO_MAT[cls],own=cls==='kame'||cls==='trueno'||cls==='esmeralda',A=M[0],B=own?m:M[1],C=cls==='ninja'?'violet':own?m:M[2],u=Math.max(1,z/46),g=(c,a,b,ww,h)=>{x.fillStyle=c;x.fillRect(a,b,Math.max(1,ww),Math.max(1,h));},top=H*.2,hh=H*.6;
            for(const[k,c]of[[0,col(A,4)],[.18,col(B,4)],[.42,col(B,3)],[.68,col(C,2)],[.9,col(C,1)]])g(c,0,top+hh*k,W,H);
            if(cls==='titan'){for(let i=0;i<w/z*16;i++){const r=(4+rnd(i)*5)*u;g(col('stone',i%2?1:3),rnd(i+3)*W,top+rnd(i+7)*hh,r*1.7,r);}for(let i=0;i<w/z*4;i++){let px=rnd(i+20)*W,py=top;for(let j=0;j<7;j++){const nx=px+(rnd(i*9+j)-.5)*13*u,ny=py+hh/6;for(const[c,q]of[['ember',2.4],['gold',1]]){x.strokeStyle=col(c,c==='gold'?4:3);x.lineWidth=q*u;x.beginPath();x.moveTo(px,py);x.lineTo(nx,ny);x.stroke();}px=nx;py=ny;}}}
            else if(cls==='trueno'){for(let i=0;i<w/z*5;i++){x.strokeStyle=i%2?'#fff':col(m,4);x.lineWidth=1.6*u;x.beginPath();let px=rnd(i)*W;x.moveTo(px,top);for(let j=1;j<8;j++)x.lineTo(px+=(j%2?6:-4)*u*(1+rnd(i+j)),top+hh*j/7);x.stroke();}}
            else if(cls==='esmeralda'){for(let i=0;i<w/z*3;i++){x.strokeStyle=col('forest',2);x.lineWidth=1.5*u;x.beginPath();for(let j=0;j<=14;j++)x.lineTo((i+.5)*z/3+Math.sin(j*.8+i)*6*u,top+hh*j/14);x.stroke();for(let j=1;j<6;j+=2)g(col('pink',4),(i+.5)*z/3+Math.sin(j*2.2+i)*7*u,top+hh*j/6,5*u,3*u);}}
            else if(cls==='bushido'){x.fillStyle='#fff';for(let i=0;i<W;i+=u)g(i/u%2?'#fff':col('steel',4),i,top+hh*.5+Math.sin(i/u*.22)*3*u,u,2.4*u);g(col('red',2),0,top+hh*.84,W,3*u);}
            else if(cls==='guardian'){g(col('gold',4),0,top+hh*.12,W,2*u);g(col('gold',1),0,top+hh*.5,W,2.4*u);for(let i=0;i<w/z*9;i++){g(col('gold',1),i*z/9+2*u,top+hh*.8,4*u,4*u);g(col('gold',4),i*z/9+2*u,top+hh*.8,2*u,2*u);}}
            else if(cls==='ninja'){for(let i=0;i<w/z*14;i++)g(i%3?'#fff':col('orange',4),rnd(i)*W,top+rnd(i+5)*hh,(10+rnd(i+2)*22)*u,1.4*u);}
            else for(let i=0;i<W;i+=u)g('#fff',i,top+hh*.46+Math.sin(i/u*.16)*4*u,u,(3+Math.sin(i/u*.4)*1.4)*u);
            koWords.set(key,cv);if(koWords.size>24)koWords.delete(koWords.keys().next().value);return cv;
        }
        const koScenes={};let koShadow=null; // one picture for each capture
        function shadowOf(sprite,color){
            if(!koShadow)koShadow=document.createElement('canvas');koShadow.width=sprite.width;koShadow.height=sprite.height;
            const g=koShadow.getContext('2d');g.drawImage(sprite,0,0);g.globalCompositeOperation='source-in';g.fillStyle=color;g.fillRect(0,0,koShadow.width,koShadow.height);return koShadow;
        }
        // who and rival: {k,s,l}; dir is where the blow goes and `at` the tick of the animation.
        function drawUltraKO(ctx,viewW,viewH,{who,rival,dir=1,at=0,name=''}){
            if(typeof document==='undefined'||!who||!rival||at>=ULTRA_KO.total)return false;
            const m=tone(who.k,who.s,who.l),cls=pixelFighterKind(who.k),cell=Math.min(viewW,viewH)/108,W=Math.ceil(viewW/cell),H=Math.ceil(viewH/cell),tall=H>W,smoothing=ctx.imageSmoothingEnabled,HOLD=ULTRA_KO.hold;
            ctx.save();ctx.imageSmoothingEnabled=false;
            // v1.49 · Four beats: the face of the rival, both of them, a silence in black and white while the crack of the blow
            // opens, and the picture breaks the way that class hits.
            const FACE=22,STILL=48,BREAK=HOLD-2;
            if(at<HOLD+30){
                const cv=koScenes[tall]||(koScenes[tall]=document.createElement('canvas'));if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;cv.key='';}
                const hx=Math.round(W*(tall?.55:.56)),hy=Math.round(H*(tall?.47:.44));
                if(at<=BREAK||cv.key!==name+m){
                    cv.key=name+m;
                    const x2=cv.getContext('2d'),g=brush(x2),tick=Math.min(BREAK,Math.floor(at)),R=Math.hypot(W,H);x2.imageSmoothingEnabled=false;
                    const put=(o,state,frame,x,y,facing,ink,z=1,real=false)=>{const sp=pixelFighterSprite(o.k,state,frame,facing,false,o.s,o.l);if(sp)blitPixels(x2,real?sp:shadowOf(sp,ink),Math.round(x-PX_CX*z),Math.round(y-PX_FEET*z),z);};
                    const burst=(back,odd,even,n=22)=>{x2.fillStyle=back;x2.fillRect(0,0,W,H);for(let i=0;i<n;i++){const a=(i+rnd(i)*.5+tick*.012)/n*TAU,w=.035+rnd(i+9)*.06;x2.fillStyle=i%3?odd:even;x2.beginPath();x2.moveTo(hx,hy);x2.lineTo(hx+Math.cos(a-w)*R,hy+Math.sin(a-w)*R);x2.lineTo(hx+Math.cos(a+w)*R,hy+Math.sin(a+w)*R);x2.fill();}};
                    if(tick<FACE){
                        // Close: the face of the rival, and the light of the blow on it.
                        const k=tick/FACE,flash=tick<3,z=(tall?3.1:3.3)*(1+k*.12),row=PX_FEET-PxArt.character(rival.k,rival.s,rival.l).h*(PxArt.character(rival.k,rival.s,rival.l).creature?.62:.86),px=W*(tall?.52:.57)-17*z+k*5+(tick<12?(tick%2?1.5:-1.5):0),py=H*(tall?.45:.5);
                        burst(flash?'#fff':col(m,1),flash?col(m,4):col(m,2),flash?'#fff':col(m,3));for(let i=0;i<16;i++){const y=rnd(i+3)*H,l=W*(.2+rnd(i)*.5);g(i%3?col(m,3):'#fff',((rnd(i+8)*W*1.6+tick*14)%(W*1.6))-l,y,l,i%4?1:2);}
                        put(rival,'hurt',tick<8?0:1,px+4,py+(PX_FEET-row)*z+2,-1,col(m,4),z);put(rival,'hurt',tick<8?0:1,px,py+(PX_FEET-row)*z,-1,'#0b0714',z,!flash);
                        if(tick>3)for(let i=0;i<9;i++){const a=2.4+i*.22,d=(tick-3)*2.6*(1+rnd(i));g(i%2?'#fff':col(m,4),px+z*12+Math.cos(a)*d,py+Math.sin(a)*d*.8,3,3);}
                        const bar=Math.round(H*(tall?.16:.1)*clamp(k*5));g('#0b0714',0,0,W,bar);g('#0b0714',0,H-bar,W,bar);
                    }else{
                        const still=tick>=STILL,t2=Math.min(STILL,tick)-FACE,far=t2/(STILL-FACE),flash=t2<3||tick>=STILL&&tick<STILL+2,feet=tall?Math.round(H*.7):H-10,ink=still?'#f2efff':flash?col(m,1):'#0b0714';
                        if(still){x2.fillStyle=tick<STILL+2?'#fff':'#07050d';x2.fillRect(0,0,W,H);}
                        else{burst(flash?'#fff':col(m,2),flash?col(m,4):col(m,3),'#fff');const r=Math.min(W,H)*(.13+.16*far);disc(g,col(m,4),hx,hy,r*1.25);disc(g,'#fff',hx,hy,r);}
                        const shake=t2<10?(t2%2?2:-2):0,c2=still&&tick<STILL+2?'#07050d':ink;g(still?'#1a1626':ink,0,feet,W,H);if(!still)for(let i=0;i<W;i+=3)g(ink,i,feet-rnd(i)*4,3,5);else g('#6d6788',0,feet,W,1);
                        const hit=KO_HIT[cls];put(who,hit[0],hit[1],tall?W*.27:W*.36,feet+1,1,c2);
                        put(rival,t2<6?'hurt':'launched',t2<6?7:1,(tall?W*.72:W*.69)+shake+far*6,feet-(tall?22:3)-far*(tall?14:7),-1,still?col(m,3):c2);
                        const cut=clamp((t2-7)/5);if(cut>0&&!still)for(let i=0;i<W*cut;i++){const y=hy+(i-hx)*(tall?-.5:-.2),t=Math.max(1,(1-Math.abs(i-hx)/W*1.5)*4*(1-far*.6));g('#fff',i,y-t/2,1,t);}
                        // The silence: only the crack moves.
                        if(still){const k=clamp((tick-STILL-3)/(BREAK-STILL-6));koCrack(g,cls,m,hx,hy,W,H,k);}
                    }
                }
                if(dir<0){ctx.translate(viewW,0);ctx.scale(-1,1);}
                if(at<=BREAK)ctx.drawImage(cv,0,0,W*cell,H*cell);
                else koBreak(ctx,cv,cls,m,at-BREAK,hx*cell,hy*cell,viewW,viewH,cell);
                ctx.setTransform(ctx.canvas.width/viewW,0,0,ctx.canvas.height/viewH,0,0);
            }
            // The letters: ULTRA comes in from the side of the winner, K.O. falls on top.
            const u=Math.min(viewW,viewH)/540,t=at-BREAK,leave=clamp((at-(ULTRA_KO.total-16))/16);
            if(t>0){
                const hitA=8,hitB=22,shakeB=t>=hitB&&t<hitB+9?(Math.floor(t)%2?1:-1)*(hitB+9-t)*1.1*u:0,mid=viewH*(tall?.34:.32),side=dir<0?1:-1,on=clamp(t/7)*(1-leave);
                ctx.translate(shakeB,-shakeB*.6);
                // A slanted band keeps the letters readable over any stage.
                const h=(tall?150:118)*u*on,sl=viewW*.06;if(h>1){for(const[c,e]of[[col(m,3),7*u],['#0b0714',0]]){ctx.globalAlpha=c==='#0b0714'?.86:1;ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(-20,mid-h+sl-e);ctx.lineTo(viewW+20,mid-h-sl-e);ctx.lineTo(viewW+20,mid+h-sl+e);ctx.lineTo(-20,mid+h+sl+e);ctx.fill();}ctx.globalAlpha=1;
                    for(let i=0;i<26;i++){const l=(60+rnd(i)*170)*u,x=((rnd(i+3)*viewW*1.4-side*at*(9+rnd(i+6)*12)*u)%(viewW*1.4)+viewW*1.4)%(viewW*1.4)-viewW*.2,y=mid+(rnd(i+20)-.5)*h*1.86-(x/viewW-.5)*sl*2;ctx.globalAlpha=.5;ctx.fillStyle=col(m,i%3?2:4);ctx.fillRect(x,y,l,2.5*u);}ctx.globalAlpha=1;}
                const word=(text,x,y,size,max,scale=1,hot=true)=>{
                    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='miter';ctx.miterLimit=2;const font=z=>`400 ${Math.round(z)}px "Jersey 15", "Inter", sans-serif`;
                    ctx.font=font(size);const w=ctx.measureText(text).width,z=w>max?size*max/w:size;ctx.font=font(z);ctx.translate(x,y);ctx.scale(scale,scale);
                    if(hot){ctx.strokeStyle='#0b0714';ctx.lineWidth=z*.17;ctx.strokeText(text,z*.045,z*.055);ctx.fillStyle=col(m,2);for(let i=4;i>0;i--)ctx.fillText(text,z*.012*i,z*.015*i);}
                    ctx.strokeStyle='#0b0714';ctx.lineWidth=z*(hot?.07:.16);ctx.strokeText(text,0,0);
                    if(hot){const cv=koWord(text,Math.round(z),font(z),cls,m);ctx.drawImage(cv,-cv.width/2,-cv.height/2);}else{ctx.fillStyle=col(m,4);ctx.fillText(text,0,0);}ctx.restore();};
                ctx.save();ctx.translate(viewW/2,mid);ctx.rotate(-Math.atan2(sl*2,viewW)*.9);if(leave>0){ctx.globalAlpha=Math.ceil((1-leave)*4)/4;ctx.scale(1+leave*1.2,1-leave*.7);}
                const a=clamp(t/hitA),b=clamp((t-hitB+7)/7),yA=(tall?-112:-88)*u,yB=(tall?52:42)*u;
                if(t>=hitB){ // the shock of the K.O.
                    const d=t-hitB;if(d<18){ctx.globalAlpha*=1-d/18;ctx.fillStyle='#fff';for(let i=0;i<20;i++){const z=i/20*TAU,r0=(120+d*26)*u,l=(70-d*3)*u;ctx.save();ctx.translate(0,yB);ctx.rotate(z);ctx.fillRect(r0,-3*u,l,6*u);ctx.restore();}ctx.globalAlpha=1-leave;}
                }
                word('ULTRA',side*(1-a)*(1-a)*viewW,yA,(tall?160:142)*u,viewW*.86);
                if(b>0)word('K.O.',0,yB,(tall?300:240)*u,viewW*.9,1+(1-b)*(1-b)*3.2+(t>hitB&&t<hitB+6?.05:0));
                if(t>hitB+10&&name)word(name.toUpperCase(),0,(tall?178:148)*u,54*u,viewW*.7,1,false);
                ctx.restore();
                // The winner steps in front of the letters.
                const into=clamp((t-hitB-14)/12);if(into>0){const z=Math.max(1,Math.round(Math.min(viewW,viewH)*(tall?.0078:.0085)*2)/2),e=1-(1-into)**3,wx=viewW/2+side*viewW*(tall?.2:.3)+side*(1-e)*viewW*.6,wy=tall?mid+viewH*.31:viewH*.985,pose=KO_POSE[cls],fr=pose[0]==='idle'?at/5.1:pose[1],sp=pixelFighterSprite(who.k,pose[0],fr,side<0?1:-1,false,who.s,who.l);
                    if(sp){ctx.imageSmoothingEnabled=false;ctx.globalAlpha=1-leave;const X=Math.round(wx-PX_CX*z),Y=Math.round(wy-PX_FEET*z+leave*viewH*.2),sh=shadowOf(sp,col(m,4));for(const[a,b]of[[-1,0],[1,0],[0,-1],[0,1]])blitPixels(ctx,sh,X+a*z*1.4,Y+b*z*1.4,z);blitPixels(ctx,sp,X,Y,z);ctx.globalAlpha=1;}}
            }
            ctx.restore();ctx.imageSmoothingEnabled=smoothing;return true;
        }
        return{tone,color:col,joints,drawBody,drawEcho,drawMark,draw,drawSpin,drawUltraWorld,drawUltraEffect,drawUltraSplit,drawUltraShade,drawUltraCut,drawUltraKO,ULTRA_KO,stamps:STAMPS};
    })();
    // Highest painted row of each fighter (class and skin) while standing and
    // running, with the streamer crown (test/pixel-fighters.test.mjs re-measures
    // it). Labels sit above this line so a name never covers a head, and they do
    // not jump when a weapon swings up during an attack.
    const PX_TOP_ROW=Object.freeze({"kame":[56,61,68,55],"ninja":[72,76,67,71],"titan":[45,52,49,45],"trueno":[64,54,56,87],"esmeralda":[50,38,55,38],"bushido":[54,59,47,50],"guardian":[49,52,44,45]});
    // Same line for each outfit (looks 1-4) of each fighter.
    const PX_LOOK_TOP_ROW=Object.freeze({"kame":[[56,56,56,56],[61,61,61,61],[68,68,66,68],[55,55,55,55]],"ninja":[[72,72,70,72],[76,73,76,76],[64,67,67,67],[71,71,71,71]],"titan":[[46,45,43,45],[52,52,52,52],[49,49,49,48],[45,44,45,45]],"trueno":[[64,64,64,64],[54,54,54,54],[56,56,56,56],[87,87,87,87]],"esmeralda":[[50,50,50,50],[38,38,38,47],[55,55,55,55],[38,38,38,38]],"bushido":[[54,54,54,54],[59,59,57,59],[47,47,47,47],[50,50,50,50]],"guardian":[[49,49,49,49],[52,52,52,52],[44,44,44,44],[45,45,45,45]]});
    function pixelFighterHeadroom(archetype,r=17.5,skin=0,look=0){const lk=pxLookIndex(look),k=pixelFighterKind(archetype),sk=pxSkinIndex(skin);return (PX_FEET-(lk?PX_LOOK_TOP_ROW[k][sk][lk-1]:PX_TOP_ROW[k][sk]))*pixelFighterScale(r);}
    const PIXEL_FIGHTER=Object.freeze({width:PX_W,height:PX_H,centerX:PX_CX,feetY:PX_FEET,artHeight:PX_ART_HEIGHT,frames:PX_FRAMES,fine:PxArt.FINE,topRow:PX_TOP_ROW,lookTopRow:PX_LOOK_TOP_ROW,lookCount:PX_LOOK_COUNT,powerRelease:PxArt.POWER_RELEASE});
    // --- v0.57 · Pixel scenery: backdrops, floating stone stage, ledges, round floor ---
    function pixelScene(){
const hex=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)];
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const bay=(x,y)=>BAYER[((y&3)<<2)|(x&3)];
function hash(x,y){let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296;}
function noise1(x,seed){const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return hash(i,seed)*(1-u)+hash(i+1,seed)*u;}
function fbm(x,seed,oct=4){let a=.5,s=0,fq=1,n=0;for(let o=0;o<oct;o++){s+=a*noise1(x*fq,seed+o*131);n+=a;a*=.5;fq*=2;}return s/n;}
function Img(w,h){
    const d=new Uint8ClampedArray(w*h*4);
    const o={w,h,d,
        set(x,y,c,a=1){x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=w||y>=h)return;const i=(y*w+x)*4;
            if(a>=1){d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;return;}
            if(d[i+3]===0){d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=Math.round(a*255);return;}
            d[i]+=(c[0]-d[i])*a;d[i+1]+=(c[1]-d[i+1])*a;d[i+2]+=(c[2]-d[i+2])*a;d[i+3]=Math.max(d[i+3],Math.round(a*255));},
        get(x,y){x=Math.max(0,Math.min(w-1,x|0));y=Math.max(0,Math.min(h-1,y|0));const i=(y*w+x)*4;return[d[i],d[i+1],d[i+2],d[i+3]];},
        rect(x,y,rw,rh,c){for(let j=0;j<rh;j++)for(let i=0;i<rw;i++)o.set(x+i,y+j,c);},
        // Dithered pick between two colours: pixel-art shading without smooth gradients.
        dith(x,y,c1,c2,t){o.set(x,y,t>bay(x,y)?c2:c1);}
    };
    return o;
}
// ---- Palettes ----
const col=v=>typeof v==='string'&&v[0]==='#'?hex(v):v;
const T=(o)=>{const r={};for(const k in o)r[k]=Array.isArray(o[k])?o[k].map(col):col(o[k]);return r;};
const THEMES={
    arena:T({sky:['#0e1226','#18213f','#26335c','#41466f','#6e5378','#b06f78'],stars:1,orb:'#f4e8c8',orbDark:'#a99c86',orbX:.74,orbY:.2,orbR:.075,
        cloud:'#3b3f68',cloudLit:'#8a6f8c',far:'#38406b',farLit:'#6a5f86',mid:'#232845',midLit:'#4f4a6e',near:'#12152a',water:'#1b2140',abyss:'#06070e',
        accent:'#f2b35a',feature:'ruins',seed:11}),
    duel:T({sky:['#12070c','#240b14','#43131c','#712224','#b2442c','#e9803c'],stars:0,orb:'#ffe08a',orbDark:'#f08a3a',orbX:.5,orbY:.47,orbR:.15,
        cloud:'#4a1820',cloudLit:'#c2552f',far:'#5c2230',farLit:'#a8412f',mid:'#34131c',midLit:'#7a2a24',near:'#1a0a0f',water:'#2a0e14',abyss:'#080305',
        accent:'#ff8a33',feature:'crags',seed:23}),
    LOBBY:T({sky:['#070a17','#0c1129','#141c3f','#1d2853','#2a3668','#3c4a80'],stars:1,orb:'#e9efff',orbDark:'#8f9bc0',orbX:.22,orbY:.18,orbR:.06,
        cloud:'#1e2850',cloudLit:'#5a6aa0',far:'#1d2650',farLit:'#3d4b80',mid:'#121834',midLit:'#2f3a68',near:'#0a0d1e',water:'#121936',abyss:'#04050c',
        accent:'#f6c86a',feature:'castle',seed:37}),
    VICTORY:T({sky:['#2a1838','#4a2346','#7e3a4c','#b45a4c','#e08d52','#f7cf7a'],stars:0,orb:'#fff3c8',orbDark:'#f6b85a',orbX:.5,orbY:.5,orbR:.12,
        cloud:'#c06a5a',cloudLit:'#ffd99a',far:'#9a5a52',farLit:'#e0966a',mid:'#683546',midLit:'#b8645a',near:'#3a1d2e',water:'#5a2c40',abyss:'#170a12',
        accent:'#ffd84a',feature:'banners',seed:51})
};
const RUNE={arena:'#5fd8c4',duel:'#ff7d3a',VICTORY:'#ffd24a',LOBBY:'#8fb6ff'};

function skyColor(P,y,hy,x){const n=P.sky.length,t=Math.max(0,Math.min(1,y/(hy-1))),f=t*(n-1),i=Math.min(n-2,Math.floor(f));return f-i>bay(x,y)?P.sky[i+1]:P.sky[i];}

// ---- Backdrop ----
function backdrop(theme,w,h){
    const P=THEMES[theme]||THEMES.arena,img=Img(w,h),hy=Math.round(h*.56),U=Math.min(w,h),seed=P.seed;
    for(let y=0;y<hy;y++)for(let x=0;x<w;x++)img.set(x,y,skyColor(P,y,hy,x));
    // Stars, a few with a plus-shaped glint.
    if(P.stars)for(let y=0;y<hy*.62;y++)for(let x=0;x<w;x++){const r=hash(x+seed*7,y*3+1);if(r<.0055){const b=.45+hash(x,y+9)*.55;img.set(x,y,mix(P.sky[1],[255,250,235],b*(1-y/hy*.8)));
        if(r<.0006){for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]])img.set(x+dx,y+dy,mix(img.get(x+dx,y+dy),[230,236,255],.55));}}}
    // Moon or sun: shaded disc with a dithered halo.
    const ox=Math.round(P.orbX*w),oy=Math.round(P.orbY*h),orr=Math.max(4,Math.round(P.orbR*U));
    for(let y=oy-orr*3;y<=oy+orr*3;y++)for(let x=ox-orr*3;x<=ox+orr*3;x++){
        if(y>=hy)continue;const dx=x-ox,dy=y-oy,d=Math.hypot(dx,dy);
        if(d<=orr){let lit=P.stars?.55+.45*(-dx*.6-dy*.5)/orr:.75+.25*(1-d/orr);lit=Math.max(0,Math.min(1,lit));
            let c=mix(P.orbDark,P.orb,lit);if(P.stars&&hash(x*3+1,y*5+2)<.09&&d<orr-1)c=mix(c,P.orbDark,.35);
            if(!P.stars&&theme==='duel'&&((y-oy+orr)%5===0)&&y>oy)c=skyColor(P,y,hy,x);
            img.set(x,y,c);}
        else{const t=1-(d-orr)/(orr*2);if(t>0&&t*t*.7>bay(x,y))img.set(x,y,mix(img.get(x,y),P.orb,.18+.22*t));}
    }
    // Long thin clouds lit from the orb side.
    for(let k=0;k<7;k++){const cy=Math.round(hy*(.18+hash(k,seed)*.6)),cx=hash(k+20,seed)*w,len=Math.round(w*(.12+hash(k+40,seed)*.18)),th=2+Math.round(hash(k,seed+3)*3);
        for(let j=0;j<th;j++){const inset=Math.round(len*.12*Math.abs(j-th*.4));for(let i=inset;i<len-inset;i++){const x=Math.round(cx+i)%w;const lit=j<th/2;img.set(x,cy+j,lit?P.cloudLit:P.cloud,j===th-1?.7:1);}}}
    // Far mountains with misty bases.
    const ridge=new Array(w);
    for(let x=0;x<w;x++)ridge[x]=Math.round(hy-U*.12-(fbm(x/w*3.2,seed,5)-.35)*U*.24);
    for(let x=0;x<w;x++)for(let y=Math.max(0,ridge[x]);y<hy;y++){const t=(y-ridge[x])/(hy-ridge[x]+1);
        let c=P.far;if(y===ridge[x]||(x>0&&ridge[x]<ridge[x-1]&&y<ridge[x]+2))c=P.farLit;img.dith(x,y,c,mix(P.far,P.sky[P.sky.length-1],.5),t*.9);}
    FEATURES[P.feature](img,P,w,h,hy,U,seed);
    // Near treeline along the horizon.
    let x=0,k=0;while(x<w){const th=Math.round(U*(.035+hash(k,seed+5)*.05)),tw=Math.max(3,Math.round(th*.55));
        for(let j=0;j<th;j++){const half=Math.round(tw*(j/th)*.5+.5*(j%3===0?0:1));for(let i=-half;i<=half;i++)img.set(x+i,hy-th+j,P.near);}
        img.set(x,hy-th-1,P.near);x+=Math.max(2,Math.round(tw*(.5+hash(k,seed+9)*.7)));k++;}
    img.rect(0,hy-2,w,2,P.near);
    // Below the horizon: a still lake mirroring the sky, then the dark abyss.
    for(let y=hy;y<h;y++){const t=(y-hy)/(h-hy);for(let x=0;x<w;x++){
        if(t<.42){const sy=Math.max(0,Math.min(hy-3,Math.round(hy-3-(y-hy)*1.7))),rip=(y%3===0)?Math.round((hash(x>>3,y)-.5)*4):0;
            let c=mix(img.get(x+rip,sy),P.water,.45+t*.9);if(y%4===1&&hash(x>>2,y)<.12)c=mix(c,P.orb,.25);img.set(x,y,c);}
        else img.dith(x,y,P.water,P.abyss,Math.min(1,(t-.42)/.4));}}
    return img;
}
const FEATURES={
    ruins(img,P,w,h,hy,U,seed){
        const base=new Array(w);for(let x=0;x<w;x++)base[x]=Math.round(hy-U*.04-(fbm(x/w*5,seed+2,3))*U*.07);
        for(let x=0;x<w;x++)for(let y=base[x];y<hy;y++)img.set(x,y,y===base[x]?P.midLit:P.mid);
        // Colonnades: columns, some broken, under a lintel.
        for(let g=0;g<4;g++){const gx=Math.round(w*(.08+g*.24+hash(g,seed)*.08)),n=4+Math.round(hash(g,seed+1)*3),ch=Math.round(U*(.07+hash(g,seed+2)*.05)),gap=Math.max(3,Math.round(U*.018));
            const gy=base[Math.min(w-1,gx)];const lint=hash(g,seed+4)<.6;
            for(let c=0;c<n;c++){const cx=gx+c*gap,broken=hash(g*9+c,seed)<.3,hgt=broken?Math.round(ch*(.35+hash(c,g)*.4)):ch;
                for(let y=gy-hgt;y<gy;y++){img.set(cx,y,P.mid);img.set(cx+1,y,P.midLit);}
                img.rect(cx-1,gy-hgt-1,3,1,P.midLit);}
            if(lint){const ly=gy-ch-2;for(let i=-1;i<(n-1)*gap+3;i++){if(hash(i,g)<.08)continue;img.set(gx+i,ly,P.midLit);img.set(gx+i,ly-1,P.mid);}}}
        // A tall broken tower with one lit window.
        const tx=Math.round(w*.86),tb=base[Math.min(w-1,tx)],tH=Math.round(U*.2),tw=Math.max(4,Math.round(U*.03));
        for(let y=tb-tH;y<tb;y++)for(let i=0;i<tw;i++){const top=tb-tH+Math.round(hash(i,seed+8)*U*.03);if(y>=top)img.set(tx+i,y,i===0?P.midLit:P.mid);}
        img.rect(tx+Math.floor(tw/2)-1,tb-Math.round(tH*.6),2,2,P.accent);
    },
    crags(img,P,w,h,hy,U,seed){
        const top=new Array(w);
        for(let x=0;x<w;x++){const n=Math.abs(fbm(x/w*6,seed+2,4)-.5)*2;top[x]=Math.round(hy-U*.03-(1-n)*U*.18-(hash(x>>2,seed)<.06?U*.03:0));}
        for(let x=0;x<w;x++)for(let y=top[x];y<hy;y++){const lit=x>0&&top[x]<top[x-1]&&y<top[x]+3;img.set(x,y,y===top[x]||lit?P.midLit:P.mid);}
        // Glowing lava seams and rising embers.
        for(let k=0;k<5;k++){let x=Math.round(hash(k,seed+6)*w),y=hy-1;const len=Math.round(U*(.04+hash(k,seed+7)*.1));
            for(let j=0;j<len;j++){img.set(x,y,mix(P.accent,[255,230,150],j<2?.6:0));img.set(x,y+1,mix(P.mid,P.accent,.5),.8);y--;x+=Math.round((hash(j,k)-.5)*2.2);if(y<=top[Math.max(0,Math.min(w-1,x))])break;}}
        for(let k=0;k<40;k++){const x=Math.round(hash(k,seed+11)*w),y=Math.round(hy*(.3+hash(k,seed+12)*.65));img.set(x,y,P.accent,.55+hash(k,3)*.45);}
    },
    castle(img,P,w,h,hy,U,seed){
        const base=new Array(w);for(let x=0;x<w;x++)base[x]=Math.round(hy-U*.03-fbm(x/w*4,seed+2,3)*U*.05);
        for(let x=0;x<w;x++)for(let y=base[x];y<hy;y++)img.set(x,y,P.mid);
        const cx=Math.round(w*.62),by=Math.round(hy-U*.05),wallH=Math.round(U*.07),wallW=Math.round(U*.42);
        const tower=(x0,tw,th,roof)=>{for(let y=by-th;y<by;y++)for(let i=0;i<tw;i++)img.set(x0+i,y,i===0?P.midLit:P.mid);
            if(roof){const rh=Math.round(tw*1.1);for(let j=0;j<rh;j++){const half=Math.round((j/rh)*tw/2+.5);for(let i=-half;i<=half;i++)img.set(x0+Math.floor(tw/2)+i,by-th-rh+j,i<0?P.midLit:P.mid);}
                img.set(x0+Math.floor(tw/2),by-th-rh-1,P.midLit);img.rect(x0+Math.floor(tw/2)+1,by-th-rh-2,3,2,P.accent);}
            else for(let i=0;i<tw;i+=2)img.set(x0+i,by-th-1,P.mid);
            for(let wy=by-th+3;wy<by-3;wy+=Math.max(4,Math.round(th/4)))if(hash(x0,wy)<.65)img.rect(x0+Math.floor(tw/2)-1,wy,2,2,P.accent);};
        for(let y=by-wallH;y<by;y++)for(let i=0;i<wallW;i++)img.set(cx-wallW/2+i,y,P.mid);
        for(let i=0;i<wallW;i+=3)img.set(cx-wallW/2+i,by-wallH-1,P.mid);
        for(let i=6;i<wallW-6;i+=7)if(hash(i,seed)<.5)img.rect(cx-wallW/2+i,by-wallH+3,1,2,P.accent);
        const tw=Math.max(5,Math.round(U*.045));
        tower(Math.round(cx-wallW/2-tw/2),tw,Math.round(U*.15),1);tower(Math.round(cx+wallW/2-tw/2),tw,Math.round(U*.15),1);
        tower(Math.round(cx-tw*.9),Math.round(tw*1.8),Math.round(U*.22),1);tower(Math.round(cx-wallW*.28),tw,Math.round(U*.11),0);tower(Math.round(cx+wallW*.22),tw,Math.round(U*.12),0);
    },
    banners(img,P,w,h,hy,U,seed){
        // Warm light rays from the low sun.
        const ox=P.orbX*w,oy=P.orbY*h;
        for(let y=0;y<hy;y++)for(let x=0;x<w;x++){const a=Math.atan2(y-oy,x-ox),band=Math.sin(a*14)>.55;if(band&&y<oy+2){const d=Math.hypot(x-ox,y-oy)/U;if(d<.9&&(1-d)*.35>bay(x,y))img.set(x,y,mix(img.get(x,y),P.orb,.22));}}
        const base=new Array(w);for(let x=0;x<w;x++)base[x]=Math.round(hy-U*.03-fbm(x/w*3,seed+2,3)*U*.09);
        for(let x=0;x<w;x++)for(let y=base[x];y<hy;y++)img.set(x,y,y===base[x]?P.midLit:P.mid);
        const flags=['#d8343a','#ffd24a','#4fb5a8','#f0e6d0'].map(hex);
        for(let k=0;k<6;k++){const px=Math.round(w*(.06+k*.17+hash(k,seed)*.05)),py=base[Math.min(w-1,px)],ph=Math.round(U*(.08+hash(k,seed+1)*.06)),fc=flags[k%4];
            for(let y=py-ph;y<py;y++)img.set(px,y,P.near);img.set(px,py-ph-1,P.accent);
            const fw=Math.round(U*.05),fh=Math.round(U*.025);for(let j=0;j<fh;j++)for(let i=0;i<fw-Math.round(j*.3);i++){const wave=Math.round(Math.sin(i*.6+k)*.8);img.set(px+1+i,py-ph+j+wave,j===0?mix(fc,[255,255,255],.3):fc);}}
    }
};

// ---- Floating stone stage (half world resolution) ----
function deck(variant,w,h){
    const img=Img(w,h),seed=variant.length*13+w,rune=hex(RUNE[variant]||RUNE.arena),top=3;
    const grass=hex(variant==='duel'?'#6b5a2a':variant==='VICTORY'?'#7fa04a':'#4e8a4a'),grassLit=hex(variant==='duel'?'#a08a3c':variant==='VICTORY'?'#b8d070':'#86c06a');
    const stone=hex('#8a8494'),stoneLit=hex('#b8b2c0'),stoneDark=hex('#55505f'),rock=hex('#3a3542'),rockDark=hex('#1d1a24'),ink=hex('#0d0b12');
    const half=w/2,body=h-top-8;
    // Island body: tapers to a ragged point, banded strata, darker toward the tip.
    for(let y=top+8;y<h;y++){const t=(y-top-8)/body,hw=half*(1-Math.pow(t,1.35))*(.97+.06*noise1(y*.35,seed))-1;
        for(let x=0;x<w;x++){const dx=Math.abs(x-half+.5);if(dx>hw)continue;const edge=hw-dx<1.5;
            // Irregular stone blocks: offset courses, each block its own tone, dark mortar.
            const by=y-top-8,course=Math.floor(by/6),bx=x+(course%2)*7+Math.round(hash(course,seed)*5),blk=Math.floor(bx/13);
            const mortar=by%6===0||bx%13===0;const tone=hash(blk,course+seed);
            let c=mix(mix(rock,stone,.18+tone*.22),rockDark,Math.min(1,t*1.15+(x>half?.12:0)));
            if(mortar)c=mix(c,rockDark,.7);else if((by%6===1))c=mix(c,stone,.18);
            if(x<half&&hw-dx<3)c=mix(c,stoneDark,.5);img.set(x,y,edge?ink:c);}}
    // A few glowing crystals set into the rock.
    for(let k=0;k<Math.round(w/22);k++){const cy=top+12+Math.round(hash(k,seed+4)*body*.6),t=(cy-top-8)/body,hw=half*(1-Math.pow(t,1.35))-5,cx=Math.round(half+(hash(k,seed+5)-.5)*2*Math.max(0,hw));
        img.set(cx,cy,mix(rune,[255,255,255],.5));img.set(cx+1,cy,rune);img.set(cx,cy+1,rune);img.set(cx-1,cy,mix(rune,rock,.5));img.set(cx,cy-1,mix(rune,rock,.5));}
    // Paved slab under the grass: brick courses with highlights.
    for(let y=top+3;y<top+9;y++)for(let x=0;x<w;x++){const row=y-top-3,off=row>=3?4:0,seam=((x+off)%9===0)||row===2||row===5;
        let c=row===0?stoneLit:seam?stoneDark:stone;if(!seam&&hash(x,y)<.08)c=stoneDark;if(x===0||x===w-1||y===top+8)c=ink;img.set(x,y,c);}
    // Grass lip with blades; rune-lit corners mark the ledges.
    for(let x=0;x<w;x++){for(let y=top;y<top+3;y++)img.set(x,y,y===top?grassLit:grass);
        if(hash(x,seed)<.35)img.set(x,top-1,grass);if(hash(x,seed+1)<.12)img.set(x,top-2,grassLit);
        if(hash(x,seed+2)<.18){const len=2+Math.round(hash(x,seed+3)*7);for(let j=0;j<len;j++)img.set(x,top+9+j,j<len-1?grass:grassLit);}}
    for(const ex of[0,w-6])for(let i=0;i<6;i++){img.set(ex+i,top,rune);img.set(ex+i,top+1,mix(rune,grass,.5));}
    return img;
}
function ledge(w){
    const lh=12,img=Img(w,lh),grass=hex('#4e8a4a'),grassLit=hex('#86c06a'),stone=hex('#7d7788'),lit=hex('#aaa4b6'),dark=hex('#4b4656'),ink=hex('#0d0b12');
    for(let y=1;y<lh;y++){const t=(y-5)/(lh-5);const hw=y<5?w/2:w/2*(1-t*.7)-(hash(y,w)<.5?1:0);
        for(let x=0;x<w;x++){const dx=Math.abs(x-w/2+.5);if(dx>hw)continue;const edge=hw-dx<1||y===lh-1;let c=y<3?(y===1?grassLit:grass):y===3?lit:((x%7===0)?dark:stone);if(y>5)c=mix(stone,dark,t);img.set(x,y,edge&&y>2?ink:c);}}
    for(let x=0;x<w;x++)if(hash(x,w)<.3)img.set(x,0,grass);
    return img;
}
// ---- Round arena floor for the big modes (half world resolution) ----
function isoFloor(rx,ry){
    const s=2,ax=rx/s,ay=ry/s,D=34,w=Math.ceil(ax*2)+12,h=Math.ceil(ay*2)+22+D,cx=w/2,cy=ay+6,img=Img(w,h);
    const sand=hex('#a88c62'),sandDark=hex('#8a6e48'),sandLit=hex('#c4a876'),stone=hex('#8a8494'),stoneLit=hex('#bab4c4'),stoneDark=hex('#4f4a5a'),ink=hex('#0d0b12'),gold=hex('#e8b04a'),rune=hex('#5fd8c4'),shadow=hex('#05060c');
    // Rocky underside tapering into the abyss, so the ring reads as floating over a drop.
    for(let x=0;x<w;x++){const nx=(x+.5-cx)/ax;if(Math.abs(nx)>=1)continue;const base=Math.round(cy+7+ay*Math.sqrt(1-nx*nx));
        const depth=D*Math.pow(1-nx*nx,.9)*(.55+.45*fbm(x*.09,71));
        for(let d=0;d<depth;d++){const t=d/Math.max(1,depth),y=base+d;let c=((x+d)%6===0||hash(x,y)<.08)?stoneDark:mix(stoneDark,stone,.35*(1-t));
            if(d>depth-2)c=ink;img.set(x,y,t>.55&&bay(x,y)<(t-.55)*2.2?shadow:c);}}
    // Drop shadow and the front wall of the ring.
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const nx=(x+.5-cx)/ax,ny=(y+.5-cy-9)/ay,e=nx*nx+ny*ny;if(e<1.06)img.set(x,y,shadow,.85);}
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const nx=(x+.5-cx)/ax,nyTop=(y+.5-cy)/ay,eTop=nx*nx+nyTop*nyTop;
        if(eTop>=1&&y>cy){const nyBot=(y+.5-cy-7)/ay;if(nx*nx+nyBot*nyBot<1){const row=y-Math.round(cy+ay*Math.sqrt(Math.max(0,1-nx*nx)));
            img.set(x,y,((x+(row>3?3:0))%7===0||row===3)?stoneDark:row===0?stoneLit:stone);}}}
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const nx=(x+.5-cx)/ax,ny=(y+.5-cy)/ay,e=nx*nx+ny*ny;if(e>=1)continue;
        let c;
        if(e>.8){const ang=Math.atan2(ny,nx),seg=(ang/(Math.PI*2)+1)*56,fr=seg-Math.floor(seg);c=fr<.12||Math.abs(e-.9)<.012?stoneDark:(ny<0?stoneLit:stone);if(e>.975)c=ink;if(e<.815)c=stoneDark;}
        else{c=sand;const n=hash(x,y);if(n<.1)c=sandDark;else if(n>.94)c=sandLit;
            if(Math.abs(e-.42)<.012&&((Math.atan2(ny,nx)*24/Math.PI)|0)%2===0)c=gold;
            if(Math.abs(e-.62)<.008)c=sandDark;
            if(e<.035)c=Math.abs(e-.02)<.006?gold:mix(rune,sand,e/.035*.6);}
        img.set(x,y,c);}
    return{...img,offsetX:-cx*s,offsetY:-cy*s,scale:s};
}
return{backdrop,deck,ledge,isoFloor};
    }
    const PxScene=pixelScene();
    const pxSceneCache=new Map(),pxSceneReady=new Map(),pxSceneAsked=new Set();
    // v1.97 · The other sceneries of this screen (the duel, the victory, the platforms) are painted in the background too, so the
    // fight does not stop when the stage changes. Whatever has not arrived is painted when it is first shown, as before.
    function pixelScenesAhead({viewW,viewH,themes=[],decks=[],ledges=[],floor=null}){
        const worker=pixelPainter();if(!worker)return 0;
        const w=Math.max(8,Math.ceil(viewW/3)),h=Math.max(8,Math.ceil(viewH/3)),list=[],ask=(key,scene,args)=>{if(pxSceneCache.has(key)||pxSceneAsked.has(key))return;pxSceneAsked.add(key);list.push({key,scene,args});};
        for(const theme of themes)ask(`sky|${theme}|${w}|${h}`,'backdrop',[theme,w,h]);
        for(const [variant,width] of decks){const n=Math.round(width/2)+2;ask(`deck|${variant}|${n}`,'deck',[variant,n,120]);}
        for(const width of ledges){const n=Math.max(8,Math.round(width/2));ask(`ledge|${n}`,'ledge',[n]);}
        if(floor)ask(`floor|${Math.round(floor[0])}|${Math.round(floor[1])}`,'isoFloor',floor);
        if(list.length)worker.postMessage({list,later:true});return list.length;
    }
    function pxSceneCanvas(doc,key,make){
        let canvas=pxSceneCache.get(key);if(canvas)return canvas;
        const img=pxSceneReady.get(key)||make();pxSceneReady.delete(key);canvas=doc.createElement('canvas');canvas.width=img.w;canvas.height=img.h;
        const g=canvas.getContext('2d');const data=g.createImageData(img.w,img.h);data.data.set(img.d);g.putImageData(data,0,0);
        if(pxSceneCache.size>=32)pxSceneCache.clear();
        pxSceneCache.set(key,canvas);canvas.arenaSceneOffset=[img.offsetX||0,img.offsetY||0,img.scale||1];return canvas;
    }
    function sceneDoc(ctx){return ctx&&ctx.canvas&&ctx.canvas.ownerDocument||root.document||null;}
    function blitCrisp(ctx,canvas,x,y,w,h){const smooth=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=false;ctx.drawImage(canvas,x,y,w,h);ctx.imageSmoothingEnabled=smooth;}
    // Screen-space landscape, three screen pixels per art pixel.
    function paintPixelBackdrop(ctx,viewW,viewH,theme){
        const doc=sceneDoc(ctx);if(!doc)return false;
        const w=Math.max(8,Math.ceil(viewW/3)),h=Math.max(8,Math.ceil(viewH/3));
        blitCrisp(ctx,pxSceneCanvas(doc,`sky|${theme}|${w}|${h}`,()=>PxScene.backdrop(theme,w,h)),0,0,viewW,viewH);return true;
    }
    // World-space floating stage; two world units per art pixel. Top of the grass is groundY.
    function paintPixelStage(ctx,left,groundY,width,variant){
        const doc=sceneDoc(ctx);if(!doc)return false;
        const w=Math.round(width/2)+2;const canvas=pxSceneCanvas(doc,`deck|${variant}|${w}`,()=>PxScene.deck(variant,w,120));
        blitCrisp(ctx,canvas,left-2,groundY-6,canvas.width*2,canvas.height*2);return true;
    }
    function paintPixelLedge(ctx,x,y,width){
        const doc=sceneDoc(ctx);if(!doc)return false;
        const w=Math.max(8,Math.round(width/2));const canvas=pxSceneCanvas(doc,`ledge|${w}`,()=>PxScene.ledge(w));
        blitCrisp(ctx,canvas,x,y-2,canvas.width*2,canvas.height*2);return true;
    }
    function paintPixelArenaFloor(ctx,cx,cy,rx,ry){
        const doc=sceneDoc(ctx);if(!doc)return false;
        const canvas=pxSceneCanvas(doc,`floor|${Math.round(rx)}|${Math.round(ry)}`,()=>PxScene.isoFloor(rx,ry));
        const[ox,oy,s]=canvas.arenaSceneOffset;blitCrisp(ctx,canvas,cx+ox,cy+oy,canvas.width*s,canvas.height*s);return true;
    }
    const PIXEL_SCENERY=Object.freeze({backdrop:PxScene.backdrop,deck:PxScene.deck,ledge:PxScene.ledge,isoFloor:PxScene.isoFloor});

    root.ArenaRender=Object.freeze({pixelScenesAhead,paintPixelBackdrop,paintPixelStage,paintPixelLedge,paintPixelArenaFloor,PIXEL_SCENERY,pixelFighterSkins,pixelFighterLooks,pixelFighterCombo,pixelFighterStep,pixelFighterPace,pixelFighterTail,pixelUltraFrame,pixelUltraStep,pixelUltraHold,PIXEL_SKIN_COUNT:PX_SKIN_COUNT,PIXEL_LOOK_COUNT:PX_LOOK_COUNT,drawPixelFighter,pixelFighterAhead,pixelFighterHeadroom,pixelFighterSprite,buildPixelFighter,pixelFighterScale,PIXEL_FIGHTER,intersects,effectVisible,drawSpecialEffects,PowerFx,pixelArc,pixelDisc,pixelShadow,pixelCorners,pixelFloorMark,pixelPedestal,pixelFocusFrame,pixelShieldPlates,pixelImmunity,pixelStatusFx,FX_PAL,reserveParticleSlots,drawParticles,paintCachedViewport,createDiagnostics,budgets});
})(globalThis);
// v0.56 · Original icons (drawn for Arena Live, not taken from any icon pack) and
// drawn combat effects. Emoji stay in the game's text as plain markers; the
// canvas and the menus show these icons in their place, so the look no longer
// depends on each phone's emoji font. Visual only: no RNG, no clock, no state.
(function(root){
    'use strict';
    const ICON_PATHS=Object.freeze({"share":"M15 5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M3 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M15 19a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M8.6 10.5l6.8-4M8.6 13.5l6.8 4","settings":"M8.8 12a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4 5.3 5.3M5.5 12a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0","sound":"M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11","mute":"M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5","music":"M9 18V6l10-2v12M4 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M14 16a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0","play":"M7 4.5v15l12-7.5z","pause":"M7.5 5v14M16.5 5v14","forward":"M3.5 6v12l8-6zM12.5 6v12l8-6z","trophy":"M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M8 20.5h8M9.5 17.5h5","crown":"M3.5 8l4 3.5L12 5l4.5 6.5 4-3.5-1.8 10H5.3zM5.5 20.5h13","medal1":"M8 2.5l2.5 6M16 2.5l-2.5 6M6 15a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M11 13l1.5-1v6","medal2":"M8 2.5l2.5 6M16 2.5l-2.5 6M6 15a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M10.2 13a1.9 1.9 0 0 1 3.6.6c0 1.4-3.6 2.4-3.6 4.4h3.8","medal3":"M8 2.5l2.5 6M16 2.5l-2.5 6M6 15a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M10.3 12.4h3.4l-1.8 2.2a1.8 1.8 0 1 1-1.7 2.6","fire":"M12 21.5c-4 0-6.5-2.7-6.5-6 0-4 3.5-5.5 3.5-9.5 2.5 1.5 3.5 3.5 3.5 5.5 1-1 1.5-2.2 1.5-3.5 2.5 2 4.5 4.6 4.5 7.5 0 3.3-2.5 6-6.5 6zM12 21.5c-1.6 0-2.7-1.1-2.7-2.6 0-1.7 1.5-2.4 2.2-4 1.6 1 3.2 2.2 3.2 4 0 1.5-1.1 2.6-2.7 2.6z","gift":"M4.5 8.5h15a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-15a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1zM5 12.5v8h14v-8M12 8.5v12M12 8.5C10 4 6.5 4.5 7 7c.3 1.3 2.5 1.5 5 1.5zM12 8.5c2-4.5 5.5-4 5-1.5-.3 1.3-2.5 1.5-5 1.5z","star":"M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z","heart":"M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20z","shield":"M12 3l7.5 3v5.5c0 4.7-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.8-7.5-9.5V6zM9 12l2.2 2.2L15.5 10","bolt":"M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z","sword":"M19.5 3.5l-1 4.5-9.5 9.5-3-3L15.5 5zM5 13.5l5.5 5.5M4 20l3-3","swords":"M4 4l12.5 12.5M20 4L7.5 16.5M13.5 18.5l5-5M5.5 13.5l5 5M17 19.5l2.5-2.5M7 19.5L4.5 17","users":"M5.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0M2.5 20c.5-3.6 3.2-5.5 6.5-5.5s6 1.9 6.5 5.5M15.5 4.8a3.3 3.3 0 0 1 0 6.4M17.5 14.8c2 .7 3.5 2.4 4 5.2","user":"M8 8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M4.5 21c.6-4 3.6-6.5 7.5-6.5s6.9 2.5 7.5 6.5","chat":"M4 5.5h16v10H10l-4.5 4v-4H4zM8 9.5h8M8 12.5h5","timer":"M4.5 13.5a7.5 7.5 0 1 0 15 0a7.5 7.5 0 1 0 -15 0M12 9.5v4l2.5 2M9.5 2.5h5M18.5 6.5l1.5-1.5","hourglass":"M6.5 3h11M6.5 21h11M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9M9.5 18.5h5","globe":"M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M3.5 12h17M12 3.5c2.5 2.6 3.5 5.5 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.5-3.5-8.5s1-5.9 3.5-8.5z","eye":"M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0","eyeOff":"M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM4 4l16 16","warning":"M12 3.5l9.5 16.5h-19zM12 10v4.5M12 17.2v.3","check":"M4.5 12.5l5 5 10-11","close":"M6 6l12 12M18 6L6 18","refresh":"M19.5 9A8 8 0 0 0 5 7.5M4.5 15A8 8 0 0 0 19 16.5M5 3.5v4h4M19 20.5v-4h-4","block":"M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M6 6l12 12","target":"M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M7.5 12a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0M12 2v4M12 18v4M2 12h4M18 12h4","spark":"M12 3c.8 4.5 2.5 6.2 7 7-4.5.8-6.2 2.5-7 7-.8-4.5-2.5-6.2-7-7 4.5-.8 6.2-2.5 7-7zM19 15.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z","wing":"M20.5 4.5C12 5 6 9 3.5 19.5 6.5 16 9.5 14.5 13 14c-1.5-.5-3-.5-4.5 0 2.5-2.5 5.5-3.5 8.5-3.5-1.5-.7-3-.8-4.5-.5 2.8-2.3 5.5-3.5 8-5.5z","coin":"M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M14.8 9a3 3 0 0 0-2.8-1.5c-1.7 0-2.8.9-2.8 2.1 0 2.9 5.8 1.5 5.8 4.4 0 1.3-1.2 2.2-3 2.2a3.2 3.2 0 0 1-3-1.7M12 6v1.5M12 16.2v1.8","burst":"M12 2.5l1.8 5 4.7-2.6-1.9 5 5 1.6-5 1.6 1.9 5-4.7-2.6-1.8 5-1.8-5-4.7 2.6 1.9-5-5-1.6 5-1.6-1.9-5 4.7 2.6z","gamepad":"M7 8h10a4.5 4.5 0 0 1 4.3 5.7l-.9 3.3a2.3 2.3 0 0 1-4 .8L14.5 16h-5l-1.9 1.8a2.3 2.3 0 0 1-4-.8l-.9-3.3A4.5 4.5 0 0 1 7 8zM7.5 10.5v3M6 12h3M15.5 11.5v.1M17.5 13v.1","flask":"M9.5 3h5M10.5 3v6L5 18.5A1.8 1.8 0 0 0 6.6 21h10.8a1.8 1.8 0 0 0 1.6-2.5L13.5 9V3M7.5 15h9","monitor":"M4 4h16a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1 -1.5 1.5h-16a1.5 1.5 0 0 1 -1.5 -1.5v-9.5a1.5 1.5 0 0 1 1.5 -1.5zM8.5 20.5h7M12 16.5v4","fullscreen":"M3.5 9V3.5H9M15 3.5h5.5V9M20.5 15v5.5H15M9 20.5H3.5V15","scale":"M12 3.5v17M7 20.5h10M4.5 7.5h15M4.5 7.5l-2.5 6a2.8 2.8 0 0 0 5 0zM19.5 7.5l-2.5 6a2.8 2.8 0 0 0 5 0z","plus":"M12 5v14M5 12h14","bot":"M7 8h10a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1 -2.5 2.5h-10a2.5 2.5 0 0 1 -2.5 -2.5v-6a2.5 2.5 0 0 1 2.5 -2.5zM12 8V4.5M11 3.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M9 13v.1M15 13v.1M9.5 16.2h5M2.5 12.5v3M21.5 12.5v3","gem":"M7 4h10l4 5.5-9 11-9-11zM3 9.5h18M9.5 4L8 9.5l4 11 4-11L14.5 4","handshake":"M2.5 11l4-4.5 4 1.5 3.5-1.5 7.5 4.5M2.5 11l7 7.5c1 1 2.2.6 2.5-.3M12 18.2c1 .8 2.3.3 2.5-.6 1 .6 2.2 0 2.2-1 1 .3 1.8-.4 1.8-1.3l-6-5.3-2.5 1.5c-1.2.7-2.7-.4-2-1.7L9.5 8","broadcast":"M10 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2","sliders":"M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M7 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M4 12h5M13 12h7M9 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0","door":"M5.5 21V3.5h11V21M3.5 21h17M13 12.5v.1M16.5 5.5l3 1.5V21","camera":"M4.5 7h9a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-9a2 2 0 0 1 -2 -2v-6a2 2 0 0 1 2 -2zM15.5 10.5l6-3v9l-6-3","dice":"M6.5 3.5h11a3 3 0 0 1 3 3v11a3 3 0 0 1 -3 3h-11a3 3 0 0 1 -3 -3v-11a3 3 0 0 1 3 -3zM8.5 8.5v.1M15.5 8.5v.1M12 12v.1M8.5 15.5v.1M15.5 15.5v.1","phone":"M8.5 2.5h7a2 2 0 0 1 2 2v15a2 2 0 0 1 -2 2h-7a2 2 0 0 1 -2 -2v-15a2 2 0 0 1 2 -2zM11 18.5h2","question":"M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M9.5 9.5a2.6 2.6 0 0 1 5 .8c0 1.7-2.5 2-2.5 3.7M12 16.8v.2","stadium":"M3 9a9 3.5 0 1 0 18 0a9 3.5 0 1 0 -18 0M3 9v6c0 1.9 4 3.5 9 3.5s9-1.6 9-3.5V9M7.5 12v5.5M16.5 12v5.5","glove":"M7 10V6.5A3.5 3.5 0 0 1 10.5 3h3A4.5 4.5 0 0 1 18 7.5V13a5 5 0 0 1-5 5H9.5A3.5 3.5 0 0 1 6 14.5V13a2 2 0 0 1 2-2h3M8 18v3h8v-3","masks":"M3 4.5c2.5 1 5.5 1 8 0v5.5a4 4 0 0 1-8 0zM5.5 8.5v.1M8.5 8.5v.1M5.5 11a1.6 1.6 0 0 0 3 0M13 9.5c2.5 1 5.5 1 8 0V15a4 4 0 0 1-8 0zM15.5 13.5v.1M18.5 13.5v.1M15.5 17a1.6 1.6 0 0 1 3 0","pointer":"M9.5 13V4.5a1.5 1.5 0 0 1 3 0V11l5 1.2a2 2 0 0 1 1.5 2.2l-.8 5.1a2 2 0 0 1-2 1.5H11a2 2 0 0 1-1.6-.8L5.8 15.7a1.4 1.4 0 0 1 2-2z","ruler":"M3.5 20.5V3.5l17 17zM3.5 9h2M3.5 13h3M3.5 17h2M7.5 16.5h4l-4-4z","puzzle":"M4 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4h-4a2 2 0 1 0-4 0H4v-4a2 2 0 1 0 0-4z","infinity":"M12 12c-2-2.5-3.5-4-5.5-4a4 4 0 0 0 0 8c2 0 3.5-1.5 5.5-4s3.5-4 5.5-4a4 4 0 0 1 0 8c-2 0-3.5-1.5-5.5-4z","slow":"M3 17.5h13.5a4 4 0 0 0 4-4v-1a2.5 2.5 0 0 0-5 0M4 13.5a5.5 4 0 1 0 11 0a5.5 4 0 1 0 -11 0M7 17.5l-1 2.5M12.5 17.5l1 2.5","search":"M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0M15.5 15.5L21 21","leaf":"M5 19C5 10 10 4.5 20 4c0 10-5.5 15-14 15zM5 19l9-9","pencil":"M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM14 7l3.5 3.5","mic":"M12 2.5h0a3 3 0 0 1 3 3v5.5a3 3 0 0 1 -3 3h0a3 3 0 0 1 -3 -3v-5.5a3 3 0 0 1 3 -3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v4M8.5 21.5h7","bulb":"M9 17.5h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1 1.4-1 3h-5c0-1.6-.2-2.4-1-3z","dot":"M5.5 12a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0","ko":"M5 11a7 7 0 0 1 14 0v4.5h-2.5v3.5h-9v-3.5H5zM8.5 9.5l2.5 2.5M11 9.5l-2.5 2.5M13 9.5l2.5 2.5M15.5 9.5L13 12M10.5 16v3M13.5 16v3","fist":"M6 10.5V8a2 2 0 0 1 4 0M10 8V6.5a2 2 0 0 1 4 0V8M14 8a2 2 0 0 1 4 0v5.5a7 7 0 0 1-7 7h-.5A5.5 5.5 0 0 1 5 15v-2.5a2 2 0 0 1 2-2h3a2 2 0 0 1 0 4H8","battery":"M4.5 7h13a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-13a2 2 0 0 1 -2 -2v-6a2 2 0 0 1 2 -2zM21.5 10.5v3M6 10v4M9.5 10v4M13 10v4","vote":"M4 13.5h16v7H4zM7.5 13.5V4.5h9v9M10 9l1.5 1.5 3-3","mask":"M4 9.5C4 6 7.6 3.5 12 3.5S20 6 20 9.5V13c0 4-3.6 7.5-8 7.5S4 17 4 13zM4 11h16M8 11l.8 2h3.2M16 11l-.8 2H12","helm":"M5 13a7 7 0 0 1 14 0v5H5zM5 13H2.5c0-3 1-6 3-8M19 13h2.5c0-3-1-6-3-8M9 13.5h6M12 13.5v4.5","comet":"M15 9M11 9a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M12 12L3 21M10 9.5L3.5 16M14.5 14L8 20.5","spiral":"M12 12.5a1.5 1.5 0 1 1 1.5-1.5 3 3 0 0 1-3 3 4.5 4.5 0 0 1-4.5-4.5A6 6 0 0 1 12 3.5a7.5 7.5 0 0 1 7.5 7.5 9 9 0 0 1-9 9","wind":"M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7","hand":"M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v7M14 10.5V5.5a1.5 1.5 0 0 1 3 0V13M17 12v-2a1.5 1.5 0 0 1 3 0v4a7 7 0 0 1-7 7h-1.5a6 6 0 0 1-4.7-2.3L3.5 15a1.5 1.5 0 0 1 2.4-1.8L8 15.5"});
    const ICON_COLORS=Object.freeze({"medal1":"#fbbf24","medal2":"#cbd5e1","medal3":"#d97706","crown":"#fbbf24","trophy":"#fbbf24","heart":"#f43f5e","fire":"#fb923c","bolt":"#facc15","shield":"#38bdf8","gem":"#22d3ee","star":"#facc15","spark":"#fde68a","leaf":"#4ade80","burst":"#fb923c","gift":"#f472b6","coin":"#facc15","block":"#f43f5e","warning":"#fbbf24","check":"#4ade80","comet":"#fb923c","spiral":"#67e8f9","wing":"M20.5 4.5C12 5 6 9 3.5 19.5 6.5 16 9.5 14.5 13 14c-1.5-.5-3-.5-4.5 0 2.5-2.5 5.5-3.5 8.5-3.5-1.5-.7-3-.8-4.5-.5 2.8-2.3 5.5-3.5 8-5.5z","ko":"#f43f5e","battery":"#4ade80"});
    const EMOJI_ICONS=Object.freeze({"🔗":"share","⚡":"bolt","🎮":"gamepad","🕹":"gamepad","❤️":"heart","❤":"heart","♥":"heart","💬":"chat","👥":"users","⚔️":"swords","⚔":"swords","🔄":"refresh","🔁":"refresh","💥":"burst","🧪":"flask","🖥":"monitor","🖥️":"monitor","📺":"monitor","⛶":"fullscreen","⏱️":"timer","⏱":"timer","⏰":"timer","⏳":"hourglass","⌛":"hourglass","⚖️":"scale","⚖":"scale","🏆":"trophy","➕":"plus","🤖":"bot","⭐":"star","🌟":"star","🌠":"star","💎":"gem","🔹":["gem","#60a5fa"],"🔊":"sound","🔇":"mute","🎯":"target","👑":"crown","🤝":"handshake","📡":"broadcast","🎛":"sliders","🎛️":"sliders","🧰":"settings","🔥":"fire","🚪":"door","🎥":"camera","🎲":"dice","⏩":"forward","📱":"phone","🌐":"globe","❔":"question","👁":"eye","👁️":"eye","🙈":"eyeOff","⚙":"settings","⚙️":"settings","🏟️":"stadium","🏟":"stadium","🥊":"glove","🎭":"masks","⏸️":"pause","⏸":"pause","▶️":"play","👇":"pointer","👆":"pointer","👉":"pointer","📐":"ruler","🧩":"puzzle","🛡️":"shield","🛡":"shield","♾️":"infinity","♾":"infinity","🪽":"wing","💜":["heart","#a855f7"],"💚":["heart","#4ade80"],"✨":"spark","✦":"spark","🐢":"slow","🐌":"slow","💸":"coin","🪙":"coin","💰":"coin","🔎":"search","🔍":"search","🌿":"leaf","⚠️":"warning","⚠":"warning","✏️":"pencil","✏":"pencil","✅":"check","✔️":"check","🚫":"block","⛔":"block","🌀":"spiral","🌪":"spiral","🌪️":"spiral","🎙️":"mic","🎙":"mic","☄️":"comet","☄":"comet","🔴":["dot","#ef4444"],"🔵":["dot","#3b82f6"],"🟣":["dot","#a855f7"],"🟢":["dot","#22c55e"],"🥷":"mask","🗿":"helm","💡":"bulb","🎵":"music","🎶":"music","💀":"ko","🥉":"medal3","🥈":"medal2","🥇":"medal1","🏅":"medal1","👊":"fist","💪":"fist","🔋":"battery","🎁":"gift","🗳":"vote","🗳️":"vote","🗡":"sword","🗡️":"sword","👤":"user","👋":"hand","💨":"wind","🌩":"bolt","🌩️":"bolt","❌":"close","✖️":"close"});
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
        root.arenaKeepRunSource?.(frag,node); // the whole label, for a later change of language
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
    const RENDER=root.ArenaRender,FX_PAL=RENDER.FX_PAL,pixelArc=RENDER.pixelArc,pixelDisc=RENDER.pixelDisc,ARCADE_INK='#0b0a14';
    // v0.60: the same stone, gold and ember palette as the powers (no neon), square
    // blocks only, and a fade in four steps.
    const FX_COLORS=Object.freeze({white:FX_PAL.pale,yel:FX_PAL.gold,org:FX_PAL.flame,red:FX_PAL.ember,cyan:FX_PAL.teal,green:FX_PAL.leaf,lime:'#c6e27a',dust:'#a8977d'});
    // A small blocky lightning bolt, as [x,y,w,h] rects on a 2px grid.
    const FX_BOLT=Object.freeze([[2,0,6,4],[0,4,6,4],[-2,8,6,4],[-4,12,12,4],[0,16,6,4],[-2,20,6,4],[-4,24,6,4],[-6,28,6,4]]);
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
        // v0.66: events that used to leave an icon on the stage.
        clash(x,y,P){P.push({flash:1,x,y,r:10,life:4,c:'white'});for(const d of[-1,1])P.push({blade:d,x,y,life:16,c:'white'});P.push({star:8,x,y,r:9,life:9,c:'yel'});
            for(let i=0;i<10;i++){const a=rnd()*6.28;P.push({x,y,vx:Math.cos(a)*2,vy:Math.sin(a)*1.6-.5,g:.12,life:14,c:i%2?'org':'yel',s:2});}},
        fall(x,y,P){for(let i=0;i<2;i++)P.push({chev:'down',x,y:y-14+i*8,vy:.5,life:20+i*3,c:i?'org':'red'});for(let i=0;i<6;i++)P.push({x:x-8+rnd()*16,y:y+10,vx:(rnd()-.5)*.8,vy:-.3-rnd()*.4,life:16,c:'dust',s:2});},
        time(x,y,P){for(let i=0;i<3;i++)P.push({chev:'right',x:x-14+i*9,y,vx:.8,life:22+i*3,c:i%2?'white':'cyan'});},
        swap(x,y,P){P.push({flash:1,x,y,r:8,life:4,c:'white'});for(const[dx,dy]of[[-1,-1],[1,-1],[-1,1],[1,1]])P.push({x:x+dx*16,y:y+dy*14,vx:-dx*1.6,vy:-dy*1.4,life:10,c:'yel',s:3});
            for(let i=0;i<4;i++)P.push({twinkle:1,x:x-12+rnd()*24,y:y-12+rnd()*20,life:14+i*3,c:i%2?'yel':'white'});},
        streak(x,y,P){for(let i=0;i<26;i++)P.push({x:x-8+rnd()*16,y:y+14-rnd()*4,vx:(rnd()-.5)*.5,vy:-1-rnd()*1.3,life:14+rnd()*14,c:['yel','org','red'][i%3],s:3,shrink:1});}
    };
    // Which drawn effect replaces each on-stage emoji.
    const FX_FOR_ICON=Object.freeze({swords:'swap',sword:'swap',forward:'time',timer:'time',hourglass:'time',infinity:'fall',fist:'hit',glove:'hit',ko:'ko',battery:'power',wind:'doublejump',trophy:'sparkle',crown:'sparkle',medal1:'sparkle',medal2:'sparkle',medal3:'sparkle',coin:'sparkle',handshake:'sparkle',wing:'doublejump',burst:'hit',shield:'shield',heart:'heal',bolt:'power',comet:'power',spiral:'sparkle',leaf:'sparkle',refresh:'rejoin',block:'blocked',spark:'sparkle',star:'sparkle',fire:'streak',mask:'sparkle',helm:'sparkle',gift:'sparkle',gem:'sparkle'});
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
            const age=p.age||0,k=age/p.life,color=FX_COLORS[p.c];g.fillStyle=color;g.globalAlpha=alpha*Math.max(0,Math.ceil((1-k)*4)/4);
            const X=Math.round(p.x),Y=Math.round(p.y);
            if(p.ring){const r=p.r+p.vr*age;pixelArc(g,X,Y,r,r*(p.flat||1),0,Math.PI*2,k<.5?3:2,color);}
            else if(p.flash){pixelDisc(g,X,Y,p.r*(.6+k*.6),3,color);}
            else if(p.star){const r=p.r*(k<.3?k/.3:1-(k-.3)*.6);for(let j=0;j<p.star;j++){const a=Math.round((j/p.star*6.28+.4)/(Math.PI/4))*(Math.PI/4),l=j%2?r*.55:r;for(let s=0;s<l;s+=2)g.fillRect(Math.round(p.x+Math.cos(a)*s)-1,Math.round(p.y+Math.sin(a)*s)-1,2,2);}g.fillRect(X-2,Y-2,4,4);}
            else if(p.ray){const r0=p.r+p.vr*age;for(let s=0;s<6;s+=2)g.fillRect(Math.round(p.x+Math.cos(p.ray)*(r0+s)),Math.round(p.y+Math.sin(p.ray)*(r0+s)),2,2);}
            else if(p.wing){const o=k*6;for(let j=0;j<5;j++)g.fillRect(Math.round(p.x+p.wing*(o+j*1.6)),Math.round(p.y-j*1.3+o*.4),2,2);for(let j=0;j<4;j++)g.fillRect(Math.round(p.x+p.wing*(o+j*1.4)),Math.round(p.y+2-j*.6+o*.4),2,2);}
            else if(p.hex){pixelArc(g,X,Y,6,13,-Math.PI/2,Math.PI/2,2,color,ARCADE_INK);}
            else if(p.plus){g.fillRect(X-1,Y-3,2,6);g.fillRect(X-3,Y-1,6,2);}
            else if(p.bolt){const thin=p.thin?1:0;for(const[a,b,w,h]of FX_BOLT){if(!thin){g.fillStyle=ARCADE_INK;g.fillRect(X+a-1,p.y+b-1,w+2,h+2);g.fillStyle=color;}g.fillRect(X+a+thin*2,Math.round(p.y+b),Math.max(2,w-thin*4),h);}}
            else if(p.pillar){const w=Math.max(2,Math.round(10*(1-k*.6)/2)*2);g.fillRect(X-w/2,Y-40,w,52);g.fillStyle=FX_PAL.pale;g.fillRect(X-1,Y-40,2,52);}
            else if(p.cross){const sh=age<8?(age%2?2:-2):0;pixelArc(g,X+sh,Y,7,7,0,Math.PI*2,2,color,ARCADE_INK);for(let s=-4;s<=4;s+=2)g.fillRect(X+sh+s-1,Y+s-1,2,2);}
            else if(p.blade){const L=Math.min(14,6+age*3);g.fillStyle=ARCADE_INK;for(let s=-L;s<=L;s+=2)g.fillRect(X+s-2,Y+s*p.blade-2,4,4);g.fillStyle=color;for(let s=-L;s<=L;s+=2)g.fillRect(X+s-1,Y+s*p.blade-1,2,2);g.fillStyle=FX_COLORS.yel;g.fillRect(X-L*.9-2,Y-L*.9*p.blade-2,4,4);}
            else if(p.chev){const down=p.chev==='down',pts=[];for(let i=-3;i<=3;i++){const o=3-Math.abs(i);pts.push(down?X+i*2:X+o*2,down?Y+o*2:Y+i*2);}g.fillStyle=ARCADE_INK;for(let i=0;i<pts.length;i+=2)g.fillRect(pts[i]-2,pts[i+1]-2,4,4);g.fillStyle=color;for(let i=0;i<pts.length;i+=2)g.fillRect(pts[i]-1,pts[i+1]-1,2,2);}
            else if(p.twinkle){const r=Math.round(4*Math.sin(k*Math.PI)/2)*2;g.fillRect(X-r,Y,2*r+2,2);g.fillRect(X,Y-r,2,2*r+2);}
            else{const s=p.shrink?Math.max(2,Math.round(p.s*(1-k))):Math.max(2,p.s);g.fillRect(X,Y,s,s);}
        }
        g.globalAlpha=alpha;g.lineWidth=lw;
    }
    // v1.14 · The narrator: an original owl showman in close-up, 72 x 72 pixels with the game's own ink, gold and
    // night palette. Mouth 0-2, mood calm / joy / shock, and a blink. Each drawing is made once.
    const NARRATOR_SIZE=72,narratorDrawings=new Map(),NARRATOR_BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
    function narratorPortrait(mouth=0,mood='calm',blink=false){
        const id=mouth+mood+(blink?1:0);if(narratorDrawings.has(id))return narratorDrawings.get(id);
        const S=NARRATOR_SIZE,canvas=document.createElement('canvas');canvas.width=canvas.height=S;
        const g=canvas.getContext('2d'),INK='#0d0b12',cells=new Array(S*S).fill(null);
        const put=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<S&&y<S)cells[y*S+x]=c;};
        const shade=(ramp,v,x,y)=>{const f=Math.max(0,Math.min(.999,v))*(ramp.length-1),i=Math.floor(f);return ramp[f-i>(NARRATOR_BAYER[(y&3)*4+(x&3)]+.5)/16?i+1:i];};
        // A lit shape: inside(x,y) says where, light(x,y) from 0 to 1, with an ink outline around it.
        const shape=(inside,ramp,light,line=INK)=>{
            // v1.97 · Only the box around the shape is looked at: the whole face used to stop the fight for several pictures.
            const [l,t,r,b]=inside.box||[0,0,S-1,S-1],x0=Math.max(0,l-1),y0=Math.max(0,t-1),x1=Math.min(S-1,r+1),y1=Math.min(S-1,b+1);
            const hit=new Uint8Array(S*S);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(inside(x,y))hit[y*S+x]=1;
            const at=(x,y)=>x>=0&&y>=0&&x<S&&y<S&&hit[y*S+x];
            for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){if(at(x,y))put(x,y,shade(ramp,light(x,y),x,y));else if(line&&(at(x-1,y)||at(x+1,y)||at(x,y-1)||at(x,y+1)))put(x,y,line);}
        };
        const boxed=(inside,l,t,r,b)=>{inside.box=[Math.floor(l),Math.floor(t),Math.ceil(r),Math.ceil(b)];return inside;};
        const oval=(cx,cy,rx,ry)=>boxed((x,y)=>((x-cx)/rx)**2+((y-cy)/ry)**2<=1,cx-rx,cy-ry,cx+rx,cy+ry);
        const ball=(cx,cy,rx,ry,k=1)=>(x,y)=>.62-k*(((x-cx)/rx)*.34+((y-cy)/ry)*.42);
        const poly=points=>boxed((x,y)=>{let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [a,b]=points[i],[c,d]=points[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;}return inside;},Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1])));
        const NIGHT=['#141126','#1d1938','#2a2350','#3d3170'],FEATHER=['#3b2417','#5c3920','#82532b','#a9743c','#cf9d58'],FACE=['#b88a56','#dcb67e','#f3dcae','#fff3d6'],
            VELVET=['#3d0a18','#6e1226','#a31f35','#d6454f'],HAT=['#1c1030','#34205a','#55358a','#7d57b8'],STEEL=['#39404f','#6f7a8c','#aeb9c6','#eef4f7'],GOLD=['#7a4a12','#b97a1f','#f0b43c','#ffe08a','#fff6cf'],TEAL=['#0f3b3f','#1b6a66','#2fa08f','#63d8bd'],BEAK=['#8a4310','#cf7a1c','#ffb63d','#ffe08a'];
        // Night behind, with a warm glow and a few stars.
        for(let y=0;y<S;y++)for(let x=0;x<S;x++)put(x,y,shade(NIGHT,1.02-Math.hypot(x-38,y-30)/46,x,y));
        for(const [x,y] of [[6,8],[13,22],[64,10],[67,27],[4,38],[58,5]]){put(x,y,'#ffe9b8');put(x+1,y,'#6f63a8');put(x-1,y,'#6f63a8');put(x,y+1,'#6f63a8');put(x,y-1,'#6f63a8');}
        const lift=mood==='shock'?-1:0;
        // Velvet jacket with gold lapels, a pleated shirt front and a big bow tie.
        shape(poly([[4,73],[9,58],[20,50],[52,50],[63,58],[69,73]]),VELVET,(x,y)=>.92-(y-48)/34-Math.abs(x-28)/80+((x*2+y)%9<1?-.18:0));
        shape(poly([[25,50],[47,50],[41,73],[31,73]]),['#8b86a8','#c9c4dc','#f3eefa','#ffffff'],(x,y)=>.95-Math.abs(x-34)/18-(x%4===0?.25:0));
        for(const s of [-1,1])shape(poly([[36+s*9,49],[36+s*20,52],[36+s*17,58],[36+s*21,60],[36+s*6,74],[36+s*4,74]]),GOLD,(x,y)=>.86-(y-49)/36-(s>0?.16:0));
        for(const s of [-1,1])shape(poly([[36,56],[36+s*11,51],[36+s*11,62]]),TEAL,(x,y)=>.9-(y-51)/15-(s>0?.15:0));
        shape(oval(36,56.5,2.6,3.2),TEAL,()=>.95);
        // Head: tufts, round skull and the pale face with its two discs.
        shape(poly([[13,29+lift],[7,8+lift],[27,17+lift]]),FEATHER,(x,y)=>.75-(x-8)/40);shape(poly([[59,29+lift],[65,8+lift],[45,17+lift]]),FEATHER,(x,y)=>.5-(x-50)/50);
        shape(oval(36,33+lift,25,21),FEATHER,(x,y)=>.7-((x-36)/25)*.3-((y-33)/21)*.35+((x*3+y*5)%11<2?-.16:0));
        const discL=oval(25,34+lift,12.5,13.5),discR=oval(47,34+lift,12.5,13.5),discB=oval(36,43+lift,9,8),discs=boxed((x,y)=>discL(x,y)||discR(x,y)||discB(x,y),12,20+lift,60,52+lift);
        shape(discs,FACE,(x,y)=>.92-Math.min(Math.hypot(x-25,y-34-lift),Math.hypot(x-47,y-34-lift))/19-(x-36)/150,'#7a4a2a');
        for(const cx of [25,47])for(let a=0;a<18;a++){const t=a/18*Math.PI*2,r=11.2;put(cx+Math.cos(t)*r,34+lift+Math.sin(t)*r*1.06,'#c89a63');}
        // Eyes.
        const ey=33+lift;
        for(const [cx,s] of [[26,-1],[46,1]]){
            if(blink&&mood!=='joy'){for(let i=-7;i<=7;i++){const y=ey+2+Math.round(1.6-i*i/22);put(cx+i,y,INK);put(cx+i,y+1,'#82532b');}continue;}
            if(mood==='joy'){for(let i=-7;i<=7;i++){const y=ey-3+Math.round(i*i/9);for(let k=0;k<3;k++)put(cx+i,y+k,INK);if(Math.abs(i)<5)put(cx+i,y+3,'#f3a07e');}continue;}
            shape(oval(cx,ey,8,8),['#c8651a','#f09a24','#ffc842','#ffe98f'],(x,y)=>.35+(y-ey)/13+Math.hypot(x-cx,y-ey)/22);
            const p=mood==='shock'?2.6:4.6;for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++)if(x*x+y*y<=p*p)put(cx+x-s*.6,ey+y,INK);
            for(const [x,y] of [[-3,-4],[-2,-4],[-3,-3],[-2,-3],[-4,-3]])put(cx+x,ey+y,'#ffffff');put(cx+2,ey+3,'#ffffff');
        }
        // Brows give the voice its force.
        for(const s of [-1,1])for(let i=0;i<13;i++){const x=36+s*(5+i),y=(mood==='shock'?23:mood==='joy'?21:23)+lift-(mood==='shock'?Math.round(Math.sin(i/12*Math.PI)*3):Math.round(i*(mood==='joy'?.25:.24)));for(let k=0;k<3;k++)put(x,y+k,k===2?'#3b2417':'#fff3d6');put(x,y-1,INK);}
        // Beak: the lower half drops as it speaks.
        const open=[0,4,8][mouth]||0,by=41+lift;
        if(open){shape(oval(36,by+4+open*.55,5.4,2+open*.72),['#3a0d1c','#6b1830'],()=>.3);shape(oval(36,by+4.5+open,3.6,1.8),['#d94f6a','#ff8fa3'],()=>.6,null);
            shape(poly([[31,by+4+open],[41.4,by+4+open],[36.4,by+9+open]]),BEAK,(x,y)=>.35-(x-36)/24);}
        shape(poly([[29.6,by-1],[36,by-6],[42.6,by-1],[36.4,by+8]]),BEAK,(x,y)=>.86-(x-31)/15-(y-by)/40);put(34,by,'#7a3a0c');put(39,by,'#7a3a0c');
        // A tilted top hat with a gold band and a jewel, and a monocle on its chain.
        shape(poly([[25,1+lift],[50,-3+lift],[51,14+lift],[24,16+lift]]),HAT,(x,y)=>.95-(x-25)/30);
        shape(poly([[24,10+lift],[51,8+lift],[51,14+lift],[24,16+lift]]),GOLD,(x,y)=>.85-(x-24)/44);
        shape(poly([[15,16+lift],[59,12+lift],[60,16+lift],[16,20+lift]]),HAT,(x,y)=>.88-(x-15)/60);
        shape(poly([[33,12+lift],[37,8+lift],[41,11.5+lift],[37,16+lift]]),['#6e1226','#d94f6a','#ff8fa3','#ffffff'],(x,y)=>.95-(x-33)/12-(y-8-lift)/16);
        for(let i=0;i<64;i++){const t=i/64*Math.PI*2;for(const [q,c] of [[10.6,INK],[9.6,GOLD[2]],[9,GOLD[1]]])put(46+Math.cos(t)*q,33+lift+Math.sin(t)*q,t>3.3&&t<5&&c===GOLD[2]?GOLD[4]:c);}
        for(let i=0;i<=16;i++)if(i%2===0)put(55.5+Math.sin(i/16*Math.PI)*5,39+lift+i*1.1,GOLD[3]);
        // A vintage ribbed microphone, held by a wing.
        const shake=mouth===2?-1:0,hy=55+shake;
        shape(boxed((x,y)=>x>=55&&x<=59&&y>=hy+8,55,hy+8,59,S),STEEL,(x,y)=>.8-(x-55)/6);
        const micTop=oval(57,hy-4,7.2,7.5),micLow=oval(57,hy+4,7.2,5.5);shape(boxed((x,y)=>micTop(x,y)||(Math.abs(x-57)<=7.2&&y>=hy-4&&y<=hy+4)||micLow(x,y),49,hy-12,65,hy+10),STEEL,(x,y)=>.98-(x-50)/15-((y-hy+20)%3<1?.42:0));
        shape(boxed((x,y)=>Math.abs(x-57)<=7.6&&y>=hy-2&&y<=hy,49,hy-2,65,hy),GOLD,(x,y)=>.95-(x-50)/18);
        shape(poly([[36,74],[39,67],[47,63],[59,63],[64,67],[60,71],[60,74]]),FEATHER,(x,y)=>.82-(y-59)/18-(x-36)/60);
        for(const [x,y] of [[48,66],[53,66],[58,66],[46,70],[51,70],[56,70]]){put(x,y,'#3b2417');put(x,y+1,'#3b2417');}
        if(mouth===2)for(const [x,y,l] of [[66,hy-10,4],[67,hy,4],[66,hy+9,4]])for(let i=0;i<l;i++)put(x+i,y+(y<hy?-i*.6:y>hy?i*.6:0),'#ffe98f');
        const image=g.createImageData(S,S),ink=new Map();for(let i=0;i<S*S;i++){const c=cells[i];if(!c)continue;let v=ink.get(c);if(!v)ink.set(c,v=[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)]);image.data[i*4]=v[0];image.data[i*4+1]=v[1];image.data[i*4+2]=v[2];image.data[i*4+3]=255;}
        g.putImageData(image,0,0);
        narratorDrawings.set(id,canvas);return canvas;
    }
    root.ArenaNarratorArt=Object.freeze({SIZE:NARRATOR_SIZE,draw:narratorPortrait});
    root.ArenaFx=Object.freeze({KINDS:Object.freeze(Object.keys(FX)),FX_FOR_ICON,spawn:fxSpawn,step:fxStep,draw:fxDraw,MAX:FX_MAX});
})(globalThis);
