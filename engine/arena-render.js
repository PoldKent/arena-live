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
        case 'spinOrb': return intersects(bounds,x,y,70);
        case 'titanQuake': return x+220>=bounds.left&&x-220<=bounds.right&&y+40>=bounds.top&&y-40<=bounds.bottom;
        case 'doubleJump': return intersects(bounds,x,y,55);
        case 'thornVine': return intersects(bounds,x,y,90);
        case 'energyWave':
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
    // A blocky impact star: four long arms and four short diagonals, inked, with a square core.
    function pixelBurst(ctx,x,y,radius,fill,core,turn=0){
        const u=Math.max(3,Math.round(radius/9)),R=Math.max(u*2,Math.round(radius/u)*u),X=Math.round(x),Y=Math.round(y);
        const long=turn%2?[[1,1],[1,-1],[-1,1],[-1,-1]]:[[1,0],[-1,0],[0,1],[0,-1]],short=turn%2?[[1,0],[-1,0],[0,1],[0,-1]]:[[1,1],[1,-1],[-1,1],[-1,-1]];
        const blocks=[];
        for(const[dx,dy]of long)for(let s=u;s<=R;s+=u)blocks.push(X+dx*s,Y+dy*s);
        for(const[dx,dy]of short)for(let s=u;s<=R*.5;s+=u)blocks.push(X+dx*s,Y+dy*s);
        const h=u/2;ctx.fillStyle=ARCADE_INK;for(let i=0;i<blocks.length;i+=2)ctx.fillRect(blocks[i]-h-2,blocks[i+1]-h-2,u+4,u+4);
        ctx.fillRect(X-u*1.5-2,Y-u*1.5-2,u*3+4,u*3+4);
        ctx.fillStyle=fill;for(let i=0;i<blocks.length;i+=2)ctx.fillRect(blocks[i]-h,blocks[i+1]-h,u,u);
        ctx.fillRect(X-u*1.5,Y-u*1.5,u*3,u*3);ctx.fillStyle=core;ctx.fillRect(X-h,Y-h,u,u);
    }
    function drawSpecialEffects(targetCtx,effects,bounds,animationTime,actorIndex=null,actors=[]) {
    // Many simultaneous powers (big crowds) keep the silhouette and drop extra layers.
    const busy = effects.length > 8;
    effects.forEach(ef => {
        // Resolve mobile effects once and skip all Canvas2D state/path work
        // for effects strictly outside this camera. Beams/pillars are
        // handled separately by conservative effectVisible bounds.
        const host = ef.type === 'spinOrb'
            ? (actorIndex?.get(ef.fighterId) || actors.find(f => f.id === ef.fighterId))
            : null;
        const fx = host ? host.x + host.facing * 20 : ef.x;
        const fy = host ? host.y - (host.z || 0) + (host.fallDrop || 0) : ef.y;
        if (!effectVisible(ef, bounds, fx, fy)) return;
        targetCtx.save();
        const progress = ef.timer / ef.maxTimer;

        if (ef.type === 'energyWave') {
            // Energy wave: ink outline, square ends, ember and gold body, pale core and a blocky burst at the hands.
            const endX=ef.dirY?ef.x:(ef.dir===1?Math.max(ef.x,bounds.right+40):Math.min(ef.x,bounds.left - 40));
            const endY=ef.dirY?(ef.dirY<0?Math.min(ef.y,bounds.top - 40):Math.max(ef.y,bounds.bottom+40)):ef.y;
            const beamHeight = 44 * Math.max(progress, 0.35), pulse = 1 + (Math.floor(animationTime / 90) % 2) * 0.08;
            targetCtx.lineCap = 'butt';
            const layers = busy ? [[1.35, ARCADE_INK], [1.05, FX_PAL.gold], [0.45, FX_PAL.pale]]
                : [[1.45, ARCADE_INK], [1.2, FX_PAL.ember], [0.85, FX_PAL.gold], [0.42, FX_PAL.pale]];
            for (const [width, style] of layers) {
                targetCtx.strokeStyle = style; targetCtx.lineWidth = beamHeight * width * pulse;
                targetCtx.beginPath(); targetCtx.moveTo(ef.x, ef.y); targetCtx.lineTo(endX, endY); targetCtx.stroke();
            }
            if (!busy && beamHeight > 2) {
                // Speed streaks race along the beam.
                const len = Math.hypot(endX - ef.x, endY - ef.y) || 1, ux = (endX - ef.x) / len, uy = (endY - ef.y) / len;
                // Stone chips race along the edges of the wave.
                for (let k = 0; k < 6; k++) {
                    const d = Math.floor(((animationTime * 0.6 + k * 157) % Math.min(len, 900)) / 8) * 8, off = (k % 2 ? 1 : -1) * beamHeight * 0.62;
                    const cx = Math.round(ef.x + ux * d - uy * off), cy = Math.round(ef.y + uy * d + ux * off);
                    targetCtx.fillStyle = ARCADE_INK; targetCtx.fillRect(cx - 4, cy - 4, 8, 8);
                    targetCtx.fillStyle = k % 3 ? FX_PAL.stone : FX_PAL.pale; targetCtx.fillRect(cx - 3, cy - 3, 6, 6);
                }
                pixelBurst(targetCtx, ef.x, ef.y, beamHeight * 1.1 + 6, FX_PAL.pale, FX_PAL.gold, Math.floor(animationTime / 120));
            }

        } else if (ef.type === 'spinOrb') {
            // Spinning sphere: a pixel fire orb in ink, ember, flame and gold, with blocks that orbit in steps.
            const rx = fx, ry = fy, rad = 30 * (1.2 - progress * 0.3), u = 4;
            pixelDisc(targetCtx, rx, ry, rad + u, u, ARCADE_INK);
            pixelDisc(targetCtx, rx, ry, rad, u, FX_PAL.ember);
            pixelDisc(targetCtx, rx, ry, rad * 0.7, u, FX_PAL.flame);
            if (!busy) pixelDisc(targetCtx, rx, ry, rad * 0.42, u, FX_PAL.gold);
            targetCtx.fillStyle = FX_PAL.pale; targetCtx.fillRect(Math.round(rx - u), Math.round(ry - u), u * 2, u * 2);
            const step = Math.floor(animationTime / 70) % 8;
            for (let w = 0; w < (busy ? 2 : 4); w++) {
                const a = (step + w * 2) * Math.PI / 4, bx = Math.round(rx + Math.cos(a) * rad * 1.4), by = Math.round(ry + Math.sin(a) * rad * 1.4);
                targetCtx.fillStyle = ARCADE_INK; targetCtx.fillRect(bx - 5, by - 5, 10, 10);
                targetCtx.fillStyle = w % 2 ? FX_PAL.flame : FX_PAL.gold; targetCtx.fillRect(bx - 4, by - 4, 8, 8);
            }

        } else if (ef.type === 'lightning') {
            // v0.60: a gold pixel bolt with an ink edge and a pale core, snapped to a 4px grid,
            // and a blocky burst where it lands. No neon yellow or comic star.
            const top = Math.floor(Math.min(ef.y, bounds.top) / 28) * 28 - 28;
            const bottom = Math.min(ef.y, bounds.bottom + 28);
            const phase = Math.floor((ef.maxTimer - ef.timer) / 3);
            // The same world-height noise is shared by both cameras. Rendering never
            // advances combat randomness, even when a taller crop needs more segments.
            const trace = (end = bottom) => {
                targetCtx.beginPath(); targetCtx.moveTo(ef.x, top);
                for (let y = top + 28; y < end; y += 28) targetCtx.lineTo(ef.x + Math.round(Math.sin(y * 0.17 + ef.x * 0.13 + phase * 1.7) * 17 / 4) * 4, y);
                targetCtx.lineTo(ef.x, end);
            };
            targetCtx.lineJoin = 'miter'; targetCtx.lineCap = 'butt';
            const bolt = Math.ceil(Math.max(progress, 0.55) * 4) / 4;
            if (!busy && progress > 0.2) {
                pixelBurst(targetCtx, ef.x, bottom, 44 * bolt, FX_PAL.gold, FX_PAL.pale, phase);
                for (let k = 0; k < 4; k++) {
                    const sx = Math.round(ef.x + (k - 1.5) * 22 + ((phase + k) % 2) * 6), sy = Math.round(bottom - 10 - ((phase * 5 + k * 9) % 26));
                    targetCtx.fillStyle = ARCADE_INK; targetCtx.fillRect(sx - 4, sy - 4, 8, 8);
                    targetCtx.fillStyle = k % 2 ? FX_PAL.flame : FX_PAL.pale; targetCtx.fillRect(sx - 3, sy - 3, 6, 6);
                }
            }
            if (!busy) { trace(); targetCtx.strokeStyle = ARCADE_INK; targetCtx.lineWidth = Math.round(22 * bolt); targetCtx.stroke(); }
            trace(); targetCtx.strokeStyle = FX_PAL.gold; targetCtx.lineWidth = Math.round(14 * bolt); targetCtx.stroke();
            if (!busy) { trace(bottom - 14); targetCtx.strokeStyle = FX_PAL.pale; targetCtx.lineWidth = Math.max(4, Math.round(5 * bolt)); targetCtx.stroke(); }
            // The gold tip lands exactly on the target, so the hit point reads as the bolt's body.
            targetCtx.beginPath(); targetCtx.moveTo(ef.x, bottom - 14); targetCtx.lineTo(ef.x, bottom);
            targetCtx.strokeStyle = FX_PAL.gold; targetCtx.lineWidth = Math.round(14 * bolt); targetCtx.stroke();

        } else if (ef.type === 'titanQuake') {
            // v0.60 ground slam: flat shock rings made of square blocks in ember and gold,
            // stone chunks thrown out from the impact, fading in four steps.
            const scale = 1 - progress * 0.25, rx = 205 * scale, ry = 25 * scale;
            targetCtx.globalAlpha = Math.ceil(Math.min(1, progress * 2) * 4) / 4;
            const rings = busy ? [[1, FX_PAL.ember]] : [[1, FX_PAL.ember], [0.62, FX_PAL.flame], [0.3, FX_PAL.gold]];
            for (const [k, color] of rings) {
                const u = progress > 0.5 && k === 1 ? 6 : 4;
                pixelArc(targetCtx, ef.x, ef.y, rx * k, ry * k, 0, Math.PI * 2, u, color, ARCADE_INK);
            }
            if (!busy) {
                const lift = Math.sin((1 - progress) * Math.PI);
                for (let c = 0; c < 6; c++) {
                    const side = c % 2 ? 1 : -1, dist = 40 + c * 26;
                    const x = Math.round(ef.x + side * dist * (1.2 - progress * 0.4)), y = Math.round(ef.y - lift * (34 - c * 3));
                    const size = Math.round((1.6 - c * 0.08) * 6 / 2) * 2;
                    targetCtx.fillStyle = ARCADE_INK; targetCtx.fillRect(x - size / 2 - 2, y - size / 2 - 2, size + 4, size + 4);
                    targetCtx.fillStyle = c % 3 ? FX_PAL.stone : FX_PAL.stoneD; targetCtx.fillRect(x - size / 2, y - size / 2, size, size);
                    targetCtx.fillStyle = FX_PAL.pale; targetCtx.fillRect(x - size / 2, y - size / 2, 2, 2);
                }
            }
            targetCtx.globalAlpha = 1;

        } else if (ef.type === 'thornVine') {
            // v0.60: Espíritu's vines rise from the ground as stepped columns of green blocks
            // with an ink edge, pale square thorns and leaf blocks. No smooth curves.
            const grow = Math.min(1, (1 - progress) * 2.4 + 0.3), u = 4;
            targetCtx.globalAlpha = Math.ceil(Math.min(1, progress * 1.8) * 4) / 4;
            for (let v = 0; v < (busy ? 2 : 4); v++) {
                const side = v % 2 ? 1 : -1, spread = 12 + v * 5, h = Math.round((62 + v * 10) * grow / u) * u;
                const base = Math.round((ef.y + 16) / u) * u, rows = Math.max(1, h / u), blocks = [];
                for (let j = 0; j < rows; j++) {
                    const t = j / rows, sway = Math.sin(t * Math.PI * 1.3) * spread * 0.9 * (1 - t);
                    const x = Math.round((ef.x + side * (spread * (1 - t) + 5 * t) + side * sway * 0.4) / u) * u;
                    blocks.push(x, base - j * u);
                }
                const w = j => (blocks.length / 2 - j / 2 < 3 ? u : u * 2);
                targetCtx.fillStyle = ARCADE_INK;
                for (let j = 0; j < blocks.length; j += 2) targetCtx.fillRect(blocks[j] - w(j) / 2 - 2, blocks[j + 1] - 2, w(j) + 4, u + 4);
                targetCtx.fillStyle = v % 2 ? FX_PAL.leafD : FX_PAL.leaf;
                for (let j = 0; j < blocks.length; j += 2) targetCtx.fillRect(blocks[j] - w(j) / 2, blocks[j + 1], w(j), u);
                if (!busy) {
                    for (let t = 1; t < 4; t++) { // thorns
                        const j = Math.min(blocks.length - 2, Math.floor(rows * t * 0.25) * 2), tx = blocks[j] + side * u * 1.5, ty = blocks[j + 1];
                        targetCtx.fillStyle = ARCADE_INK; targetCtx.fillRect(tx - 1, ty - 1, u + 2, u + 2);
                        targetCtx.fillStyle = FX_PAL.pale; targetCtx.fillRect(tx, ty, u, u);
                    }
                    const j = Math.min(blocks.length - 2, Math.floor(rows * 0.5) * 2), lx = blocks[j] - side * u * 2, ly = blocks[j + 1];
                    targetCtx.fillStyle = ARCADE_INK; targetCtx.fillRect(lx - u - 2, ly - 2, u * 2 + 4, u + 4);
                    targetCtx.fillStyle = FX_PAL.leaf; targetCtx.fillRect(lx - u, ly, u * 2, u);
                    targetCtx.fillStyle = FX_PAL.pale; targetCtx.fillRect(lx - u, ly, 2, 2);
                }
            }
            targetCtx.globalAlpha = 1;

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
    // --- v0.57 · Pixel-art fighters -------------------------------------------------
    // Twenty original fighters, four per class, drawn from a posed skeleton at
    // realistic proportions (about 7.5 heads), each with its own build (short,
    // tall, broad, slim, huge). The fourth fighter of every class is a creature
    // (wolf, crow, stone giant, storm lizard, forest spirit), the Leyenda reward.
    // Every frame is painted once into a 112×128 sprite with volume lighting
    // (light from the upper left, six hue-shifted tones per material, contact
    // shadows, a cool rim light and a selective outline) and then cached, so a
    // broadcast with 128 fighters only copies images. Original designs: they
    // evoke genres without copying any existing character.
    const PxArt=(function(){

const W=112,H=128,CX=46,FEET=123;
// v1.07 · More drawings per move (Nidhogg-style smoothness): 12 for standing, running and
// every hit, a 6-step jump with its own landing and turn, and 3 steps per hit reaction.
const FRAMES=Object.freeze({idle:12,run:12,attack:12,hurt:9,guard:4,dash:4,dizzy:8,hit2:12,hit3:12,hitUp:12,hitDown:12,jump:6,fall:4,land:3,turn:3,launched:6,down:3,getup:5,
 k0:12,k1:12,k2:12,k3:12,k4:12,k5:12,k6:12,k7:12,k8:12,k9:12,k10:12,k11:12,k12:12,k13:12,
 hitUpF:12,hitDownF:12,airF:12,airN:12,airUp:12,airDown:12,airUpF:12,airDownF:12,airBack:12,airUpB:12,airDownB:12,hang:4,climb:6});
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const bay=(x,y)=>BAYER[(y&3)*4+(x&3)];
const INK=[16,12,28];
function hsl(h,s,l){h=((h%360)+360)%360/360;const f=n=>{const k=(n+h*12)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))));};return[f(0),f(8),f(4)];}
function hueShift(h,t,a){const d=((t-h+540)%360)-180;return h+d*a;}
function ramp(h,s,l){return[-.3,-.19,-.09,0,.09,.19].map((dl,i)=>{const t=(i-3)/3;return hsl(t<0?hueShift(h,250,-t*.25):hueShift(h,55,t*.16),Math.min(1,s*(t<0?1-t*.1:1-t*.3)),Math.max(.04,Math.min(.96,l+dl)));});}
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
// Materials: [hue, saturation, lightness]. Characters name them by key.
const MAT={
 skinA:[28,.55,.7],skinB:[24,.5,.58],skinC:[22,.45,.44],skinD:[20,.4,.32],skinAsh:[220,.08,.6],
 hairBlack:[230,.3,.14],hairBrown:[25,.45,.26],hairAuburn:[14,.6,.36],hairBlond:[45,.8,.62],hairSilver:[215,.1,.78],hairWhite:[200,.2,.9],hairRed:[6,.7,.42],hairGray:[220,.06,.5],
 teal:[186,.7,.38],white:[220,.12,.9],cream:[40,.4,.82],red:[355,.72,.46],crimson:[352,.62,.32],navy:[226,.45,.24],slate:[222,.22,.26],charcoal:[228,.1,.2],black:[240,.14,.11],
 violet:[272,.5,.38],dpurp:[270,.35,.2],cyan:[194,.8,.52],orange:[24,.88,.52],fox:[20,.75,.45],gold:[43,.82,.55],goldD:[38,.7,.38],steel:[214,.1,.66],steelD:[215,.14,.4],iron:[220,.08,.3],
 bone:[42,.45,.82],stone:[32,.12,.47],stoneD:[28,.14,.28],leather:[26,.5,.3],leatherD:[22,.45,.2],fur:[34,.35,.55],furD:[30,.3,.32],rope:[40,.35,.6],
 yel:[50,.95,.56],ember:[12,.85,.5],fire:[28,.95,.62],ice:[192,.75,.62],frost:[205,.35,.88],magenta:[318,.75,.56],night:[262,.3,.26],
 green:[140,.5,.32],moss:[95,.35,.36],forest:[150,.4,.22],earth:[30,.18,.34],wood:[28,.5,.36],blue:[214,.6,.46],sky:[203,.45,.78],maroon:[350,.5,.28],ash:[220,.05,.38],
 wolf:[215,.12,.56],wolfL:[40,.15,.86],crowF:[250,.2,.16],beak:[42,.85,.55],rock:[30,.1,.45],lizard:[205,.55,.42],lizardD:[210,.5,.28],lizBelly:[48,.6,.8],bark:[25,.35,.3],antler:[36,.3,.72],mossG:[100,.45,.4],
 crown:[45,.95,.55],paper:[45,.25,.88],denim:[218,.35,.32],glow:[50,1,.7],
 pink:[332,.62,.62],lime:[88,.6,.5],olive:[68,.32,.34],tan:[34,.4,.55],mint:[158,.42,.62],rust:[16,.6,.4],sand:[40,.38,.7],bronze:[28,.6,.44],jade:[156,.5,.36],plum:[300,.32,.3],
 wolfW:[210,.1,.84],rockMoss:[80,.14,.4],basalt:[12,.08,.2],birch:[40,.12,.8]};
const RAMP={};for(const k in MAT)RAMP[k]=ramp(...MAT[k]);
const SPEC={bronze:.6,steel:.9,steelD:.7,iron:.6,gold:.7,goldD:.5,crown:.7,white:.15};
// ---- Pixel buffer with per-pixel normals --------------------------------
function Buf(lightX){const n=W*H;this.m=new Array(n).fill(null);this.v=new Float32Array(n);this.s=new Int16Array(n);this.o=new Array(n).fill(null);this.k=0;this.tx=0;this.ty=0;this.bb=[1e9,-1e9,1e9,-1e9];const L=[lightX,-.72,.62],l=Math.hypot(...L);this.L=L.map(v=>v/l);}
Buf.prototype.put=function(x,y,mt,nx,ny,nz){x+=this.tx;y+=this.ty;const B=this.bb;if(x<B[0])B[0]=x;if(x>B[1])B[1]=x;if(y<B[2])B[2]=y;if(y>B[3])B[3]=y;if(x<0||y<0||x>=W||y>=H)return;const i=y*W+x,L=this.L,d=nx*L[0]+ny*L[1]+nz*L[2];let v=.14+.86*Math.max(0,d);const sp=SPEC[mt];if(sp){const rr=2*d*nz-L[2];v+=Math.pow(Math.max(0,rr),12)*sp;}this.m[i]=mt;this.v[i]=v;this.s[i]=this.k;this.o[i]=null;};
Buf.prototype.ell=function(cx,cy,rx,ry,mt){this.k++;for(let y=Math.floor(cy-ry);y<=cy+ry;y++)for(let x=Math.floor(cx-rx);x<=cx+rx;x++){const dx=(x+.5-cx)/rx,dy=(y+.5-cy)/ry,d=dx*dx+dy*dy;if(d<=1)this.put(x,y,mt,dx*.9,dy*.9,Math.sqrt(Math.max(.05,1-d*.81)));}};
Buf.prototype.cap=function(x1,y1,x2,y2,r1,r2,mt){this.k++;const vx=x2-x1,vy=y2-y1,L2=vx*vx+vy*vy||1e-6,rm=Math.max(r1,r2);
 for(let y=Math.floor(Math.min(y1,y2)-rm);y<=Math.max(y1,y2)+rm;y++)for(let x=Math.floor(Math.min(x1,x2)-rm);x<=Math.max(x1,x2)+rm;x++){const px=x+.5,py=y+.5;let t=((px-x1)*vx+(py-y1)*vy)/L2;t=t<0?0:t>1?1:t;const rad=r1+(r2-r1)*t,dx=px-x1-vx*t,dy=py-y1-vy*t,d2=dx*dx+dy*dy;
  if(d2<=rad*rad){const q=Math.sqrt(d2)/(rad||1),nx=dx/(Math.sqrt(d2)||1)*q,ny=dy/(Math.sqrt(d2)||1)*q;this.put(x,y,mt,nx,ny,Math.sqrt(Math.max(.05,1-q*q)));}}};
Buf.prototype.poly=function(pts,mt,bulge=.7){this.k++;let cx=0,cy=0,x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const[a,b]of pts){cx+=a/pts.length;cy+=b/pts.length;x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b);}
 let mr=0;for(const[a,b]of pts)mr=Math.max(mr,Math.hypot(a-cx,b-cy));
 for(let y=Math.floor(y0);y<=y1;y++)for(let x=Math.floor(x0);x<=x1;x++){const px=x+.5,py=y+.5;let ins=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const[xi,yi]=pts[i],[xj,yj]=pts[j];if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)ins=!ins;}
  if(ins){const nx=(px-cx)/mr*bulge,ny=(py-cy)/mr*bulge;this.put(x,y,mt,nx,ny,Math.sqrt(Math.max(.08,1-nx*nx-ny*ny)));}}};
Buf.prototype.px=function(x,y,c){x=Math.round(x)+this.tx;y=Math.round(y)+this.ty;const B=this.bb;if(x<B[0])B[0]=x;if(x>B[1])B[1]=x;if(y<B[2])B[2]=y;if(y>B[3])B[3]=y;if(x<0||y<0||x>=W||y>=H)return;const i=y*W+x;this.o[i]=c;if(!this.m[i]){this.m[i]='ov';this.s[i]=this.k;}};
// Paints a material line (seams, straps, trims) as part of the shape below it.
Buf.prototype.line=function(x1,y1,x2,y2,mt,tone){const n=Math.max(1,Math.ceil(Math.hypot(x2-x1,y2-y1)));for(let i=0;i<=n;i++){const x=Math.round(x1+(x2-x1)*i/n)+this.tx,y=Math.round(y1+(y2-y1)*i/n)+this.ty;if(x<0||y<0||x>=W||y>=H)continue;const j=y*W+x;if(!this.m[j])continue;this.o[j]=tone==null?null:RAMP[mt][tone];if(tone==null){this.m[j]=mt;}}};
Buf.prototype.pixels=function(flip,ramps){const n=W*H,img=new Uint8ClampedArray(n*4),idx=new Int8Array(n),{m,v,s,o}=this,rim=this.L[0]<0?1:-1;
 const at=(x,y)=>x<0||y<0||x>=W||y>=H?-1:y*W+x;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(!m[i]||m[i]==='ov')continue;let k=Math.floor(v[i]*5.3+(bay(x,y)-.5)*.45),occ=0;
  for(const[dx,dy]of[[0,-1],[-rim,0],[rim,0],[0,1]]){const j=at(x+dx,y+dy);if(j>=0&&m[j]&&m[j]!=='ov'&&s[j]>s[i]+0&&m[j]!==m[i]){occ=1;if(dy<0||dx===-rim)occ=2;}}
  idx[i]=Math.max(0,Math.min(5,k-occ));}
 const put=(x,y,c)=>{const p=(y*W+(flip?W-1-x:x))*4;img[p]=c[0];img[p+1]=c[1];img[p+2]=c[2];img[p+3]=255;};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;
  if(m[i]){let c=o[i]||(ramps[m[i]]||RAMP[m[i]])[idx[i]];if(!o[i]){const j=at(x+rim,y),u=at(x,y-1);if(j<0||!m[j])c=mix(c,[150,215,255],.28);else if(u<0||!m[u])c=mix(c,[255,228,175],.2);}put(x,y,c);continue;}
  let nb=null;for(const[dx,dy]of[[0,-1],[-1,0],[1,0],[0,1]]){const j=at(x+dx,y+dy);if(j>=0&&m[j]){nb=m[j];break;}}
  if(nb)put(x,y,nb==='ov'?INK:mix((ramps[nb]||RAMP[nb])[0],INK,.6));}
 return img;};
// ---- Characters ---------------------------------------------------------
// h: height in px (feet to crown). sh/wa/hi: shoulder, waist and hip width.
// limb: limb thickness. arms/legs: what covers them. Extras are drawn by name.
const CHARS={
 kame:[
  {id:'kai',name:'Kai',title:'El aprendiz',h:74,sh:1.08,wa:.92,hi:.95,limb:1.05,skin:'skinB',hair:{style:'spiky',mat:'hairBlack'},eyes:[40,90,200],
   top:'teal',sleeves:'short',under:'white',pants:'teal',boots:'black',bootH:.28,belt:'red',sash:'red',band:'red',wrist:'red',attack:'blast'},
  {id:'mara',name:'Mara',title:'Puño dorado',h:72,legK:1.06,sh:.92,wa:.78,hi:1,limb:.9,fem:1,skin:'skinA',hair:{style:'braid',mat:'hairAuburn'},eyes:[150,95,30],
   top:'white',sleeves:'long',trim:'gold',pants:'white',boots:'goldD',bootH:.3,belt:'gold',wrist:'gold',attack:'blast',aura:'gold'},
  {id:'bruno',name:'Bruno',title:'El maestro bajito',h:62,legK:.8,headK:1.08,sh:1.5,wa:1.2,hi:1.1,limb:1.35,muscle:1,skin:'skinC',hair:{style:'bald',mat:'hairGray'},beard:'hairGray',eyes:[60,40,30],
   top:'navy',sleeves:'none',pants:'navy',boots:'leatherD',bootH:.24,belt:'white',wraps:'paper',attack:'blast'},
  {id:'lobo',name:'Lobo',title:'Bestia de energía',creatureTag:1,h:78,legK:1.02,sh:1.15,wa:.85,hi:.9,limb:1.05,muscle:1,skin:'wolf',belly:'wolfL',head:'wolf',tail:'wolf',claws:1,eyes:[255,200,60],
   top:null,sleeves:'none',bareChest:1,pants:'crimson',boots:'wolf',bootH:.12,belt:'gold',sash:'gold',wrist:'gold',attack:'blast'}],
 ninja:[
  {id:'rin',name:'Rin',title:'Sombra violeta',h:73,legK:1.04,sh:1,wa:.84,hi:.9,limb:.95,skin:'skinB',hair:{style:'hood',mat:'violet'},mask:'dpurp',eyes:[120,230,255],
   top:'violet',sleeves:'long',pants:'dpurp',boots:'black',bootH:.45,wrapsLeg:'white',belt:'dpurp',scarf:'cyan',gloves:'dpurp',weapon:'katana',sheath:1,attack:'slash'},
  {id:'kitsu',name:'Kitsu',title:'La zorra blanca',h:66,headK:1.12,sh:.88,wa:.76,hi:.96,limb:.85,fem:1,skin:'skinA',hair:{style:'ponytail',mat:'hairWhite'},foxMask:1,eyes:[230,120,40],
   top:'fox',sleeves:'long',under:'white',pants:'white',boots:'black',bootH:.4,belt:'red',scarf:'red',gloves:'black',weapon:'dagger',dual:1,attack:'slash'},
  {id:'seki',name:'Seki',title:'El renegado alto',h:80,legK:1.1,sh:.96,wa:.82,hi:.86,limb:.88,skin:'skinB',hair:{style:'long',mat:'hairBlack'},hat:'rope',scar:1,eyes:[60,50,40],
   top:'slate',sleeves:'long',cloak:'ash',pants:'charcoal',boots:'leatherD',bootH:.3,wrapsLeg:'paper',belt:'leather',wraps:'paper',weapon:'katana',attack:'slash'},
  {id:'cuervo',name:'Cuervo',title:'Ave de la noche',creatureTag:1,h:72,legK:.96,sh:1,wa:.8,hi:.85,limb:.9,skin:'crowF',head:'crow',beak:'beak',wings:'crowF',eyes:[255,210,60],claws:1,
   top:'crowF',sleeves:'long',pants:'charcoal',boots:'beak',bootH:.15,belt:'crimson',scarf:'crimson',weapon:'katana',attack:'slash'}],
 titan:[
  {id:'gorr',name:'Gorr',title:'El coloso',h:88,sh:1.32,wa:1.15,hi:1.1,limb:1.35,skin:'skinB',helm:'horned',eyes:[255,220,90],
   top:'steel',armor:'steel',sleeves:'long',arm:'iron',pants:'iron',boots:'steel',bootH:.45,belt:'gold',cape:'crimson',gauntlet:'steel',attack:'slam'},
  {id:'petra',name:'Petra',title:'La montaña',h:82,legK:1.04,sh:1.2,wa:.95,hi:1.12,limb:1.2,fem:1,muscle:1,skin:'skinC',hair:{style:'braid',mat:'hairBlack'},eyes:[80,60,40],
   top:'stoneD',sleeves:'none',pauldron:'stone',pants:'earth',boots:'stone',bootH:.42,belt:'leather',gauntlet:'stone',attack:'slam'},
  {id:'ulf',name:'Ulf',title:'El oso del norte',h:80,legK:.86,headK:1.05,sh:1.42,wa:1.35,hi:1.15,limb:1.45,muscle:1,skin:'skinA',hair:{style:'long',mat:'hairRed'},beard:'hairRed',eyes:[60,120,180],
   top:null,bareChest:1,sleeves:'none',fur:'fur',pants:'leather',boots:'furD',bootH:.4,belt:'leatherD',straps:'leatherD',weapon:'axe',attack:'slam'},
  {id:'roca',name:'Roca',title:'Gigante de piedra',creatureTag:1,h:86,legK:.82,headK:.82,sh:1.7,wa:1.3,hi:1.15,limb:1.7,muscle:1,skin:'rock',head:'golem',moss:'mossG',cracks:1,eyes:[255,150,50],
   top:null,bareChest:1,sleeves:'none',pants:'rock',boots:'rock',bootH:.3,gauntlet:'rock',attack:'slam'}],
 trueno:[
  {id:'volta',name:'Volta',title:'Chispa',h:64,headK:1.15,legK:.96,sh:.86,wa:.76,hi:.94,limb:.85,fem:1,skin:'skinA',hair:{style:'spikyShort',mat:'hairBlond'},goggles:'yel',eyes:[60,140,230],
   top:'yel',sleeves:'long',jacket:'charcoal',pants:'charcoal',boots:'yel',bootH:.35,belt:'black',gloves:'yel',attack:'cast',spark:'yel'},
  {id:'brasa',name:'Brasa',title:'Tormenta de fuego',h:76,sh:1.1,wa:.9,hi:.92,limb:1.05,muscle:1,skin:'skinC',hair:{style:'spiky',mat:'hairRed'},eyes:[255,150,40],
   top:'ember',sleeves:'short',pants:'black',boots:'charcoal',bootH:.35,belt:'orange',gloves:'black',attack:'cast',spark:'fire'},
  {id:'escarcha',name:'Escarcha',title:'Rayo de hielo',h:80,legK:1.1,sh:.92,wa:.76,hi:.92,limb:.84,fem:1,skin:'skinA',hair:{style:'long',mat:'hairWhite'},eyes:[110,200,255],
   top:'frost',sleeves:'long',coat:'ice',pants:'navy',boots:'frost',bootH:.45,belt:'ice',gloves:'frost',attack:'cast',spark:'ice'},
  {id:'chispa',name:'Zumbo',title:'Lagarto de tormenta',creatureTag:1,creature:'lizard',h:40,skin:'lizard',dark:'lizardD',belly:'lizBelly',stripe:'yel',spark:'yel',attack:'cast'}],
 esmeralda:[
  {id:'silva',name:'Silva',title:'Guardián del bosque',h:74,sh:1.02,wa:.86,hi:.92,limb:1,skin:'skinB',hair:{style:'long',mat:'hairBrown'},eyes:[40,140,80],
   top:'green',sleeves:'long',hoodCloak:'forest',pants:'earth',boots:'leather',bootH:.45,belt:'leather',gloves:'leather',weapon:'sword',shield:'wood',attack:'swing'},
  {id:'aurelio',name:'Aurelio',title:'El campeón',h:80,legK:1.03,sh:1.2,wa:.95,hi:.95,limb:1.12,skin:'skinA',hair:{style:'short',mat:'hairBlond'},circlet:'gold',eyes:[50,110,200],
   top:'blue',sleeves:'long',mail:'steel',tabard:'sky',pants:'white',boots:'goldD',bootH:.45,belt:'gold',gloves:'leather',weapon:'sword',shield:'blue',attack:'swing'},
  {id:'ceniza',name:'Ceniza',title:'Llama errante',h:68,headK:1.06,sh:.9,wa:.78,hi:.98,limb:.88,fem:1,skin:'skinC',hair:{style:'ponytail',mat:'hairRed'},eyes:[240,140,40],
   top:'maroon',sleeves:'short',cloak:'ember',pants:'leatherD',boots:'leather',bootH:.42,belt:'gold',wrist:'gold',weapon:'flame',attack:'swing'},
  {id:'raiz',name:'Raíz',title:'Espíritu del bosque',creatureTag:1,h:86,legK:1.16,headK:.92,sh:.95,wa:.7,hi:.8,limb:.82,skin:'bark',head:'spirit',antler:'antler',moss:'mossG',eyes:[140,255,160],claws:1,
   top:'bark',sleeves:'long',hoodCloak:null,cloak:'forest',pants:'bark',boots:'bark',bootH:.2,belt:'mossG',weapon:'sword',attack:'swing'}]};
// v0.63 · Four outfits per fighter. Each one changes clothes, accessories and
// colours on top of the fighter's own body, face and animations. n is the name.
const LOOKS={
 kai:[
  {n:'Callejero',top:'white',sleeves:'long',jacket:'red',pants:'denim',boots:'white',bootH:.22,belt:null,sash:null,band:null,wrist:null,shades:1,pendant:'gold'},
  {n:'Monje',top:'rust',sleeves:'none',mantle:'orange',pants:'orange',boots:'leatherD',belt:'rope',sash:null,band:null,wrist:null,wraps:'paper',pendant:'wood'},
  {n:'Viajero',top:'cream',sleeves:'long',coat:'leather',scarf:'teal',pants:'earth',boots:'leatherD',bootH:.45,belt:'leatherD',sash:null,band:null,wrist:null,pouch:'leather',beanie:'olive'},
  {n:'Campeón',top:'black',sleeves:'none',pauldron:'gold',pants:'crimson',boots:'black',belt:'gold',sash:'gold',band:'gold',wrist:'gold',knee:'goldD'}],
 mara:[
  {n:'Danza',top:'magenta',sleeves:'short',trim:null,pants:'night',kilt:'magenta',boots:'black',belt:'gold',wrist:'gold',earring:'gold',hair:{style:'ponytail',mat:'hairAuburn'}},
  {n:'Pradera',top:'mint',trim:'cream',pants:'cream',boots:'leather',belt:'leather',wrist:null,scarf:'cream',pendant:'jade',aura:null},
  {n:'Escolta',top:'navy',trim:'steel',vest:'steelD',pants:'navy',boots:'steelD',belt:'steel',wrist:'steel',knee:'steel',band:'steel',aura:null},
  {n:'Reina',top:'black',sleeves:'none',trim:null,mantle:'crimson',pants:'black',boots:'goldD',belt:'gold',wrist:'gold',circlet:'gold',earring:'gold'}],
 bruno:[
  {n:'Ermitaño',top:'earth',sleeves:'long',hat:'rope',pants:'earth',belt:'rope',wraps:'paper',beard:'hairWhite',pouch:'leather'},
  {n:'Barrio',top:'white',sleeves:'short',vest:'leather',pants:'denim',boots:'black',belt:'leather',wraps:null,beanie:'red',shades:1},
  {n:'Maestro del té',top:'jade',sleeves:'long',pants:'olive',belt:'goldD',pendant:'wood',wraps:null,hair:{style:'topknot',mat:'hairGray'}},
  {n:'Gran maestro',top:'crimson',sleeves:'none',mantle:'gold',pants:'black',belt:'gold',wraps:'gold',beard:'hairWhite',boots:'black'}],
 lobo:[
  {n:'Lobo de nieve',skin:'wolfW',belly:'frost',tail:'wolfW',boots:'wolfW',pants:'navy',belt:'steel',sash:null,wrist:'steel',scarf:'ice',eyes:[120,210,255]},
  {n:'Lobo rojo',skin:'rust',belly:'cream',tail:'rust',boots:'rust',pants:'black',belt:'leather',sash:'crimson',wrist:null,band:'crimson'},
  {n:'Lobo negro',skin:'charcoal',belly:'ash',tail:'charcoal',boots:'charcoal',pants:'dpurp',belt:'gold',sash:null,collar:'gold',knee:'iron',eyes:[200,120,255]},
  {n:'Lobo dorado',skin:'sand',belly:'cream',tail:'sand',boots:'sand',pants:'white',mantle:'crimson',belt:'gold',wrist:'gold',sash:'gold'}],
 rin:[
  {n:'Sombra roja',hair:{style:'hood',mat:'crimson'},mask:'black',top:'black',vest:'crimson',pants:'black',belt:'gold',scarf:'gold',gloves:'crimson',wrapsLeg:'gold',knee:'goldD',pouch:'crimson'},
  {n:'Bosque',hair:{style:'hood',mat:'olive'},mask:'forest',top:'olive',pants:'forest',scarf:null,mantle:'moss',wrapsLeg:'leather',gloves:'leather',belt:'leather',pouch:'leather'},
  {n:'Sin capucha',hair:{style:'topknot',mat:'hairBlack'},mask:'charcoal',top:'charcoal',vest:'navy',pants:'navy',scarf:'white',gloves:'navy',wrapsLeg:'white',knee:'iron'},
  {n:'Luna',hair:{style:'hood',mat:'white'},mask:'white',top:'white',cloak:'navy',pants:'sky',scarf:null,belt:'cyan',gloves:'white',wrapsLeg:'cyan',pendant:'cyan'}],
 kitsu:[
  {n:'Zorra roja',top:'red',vest:'black',pants:'black',belt:'gold',scarf:'gold',knee:'red',gloves:'red',hair:{style:'ponytail',mat:'hairRed'}},
  {n:'Festival',top:'pink',kilt:'red',pants:'white',belt:'red',scarf:null,earring:'gold',hair:{style:'topknot',mat:'hairWhite'}},
  {n:'Noche',top:'night',under:'magenta',cloak:'dpurp',pants:'night',belt:'magenta',scarf:null,gloves:'magenta',earring:'magenta',hair:{style:'ponytail',mat:'hairBlack'}},
  {n:'Sin máscara',foxMask:null,mask:'red',top:'cream',vest:'fox',pants:'earth',belt:'leather',scarf:'fox',earring:'gold'}],
 seki:[
  {n:'Samurái',hat:null,hair:{style:'topknot',mat:'hairBlack'},cloak:null,top:'navy',mantle:'slate',pants:'navy',kilt:'charcoal',belt:'white'},
  {n:'Ronin rojo',cloak:'maroon',top:'black',pants:'maroon',hat:'wood',wrapsLeg:'white',scarf:'crimson',belt:'crimson'},
  {n:'Nómada',hat:null,hood:'sand',cloak:'sand',top:'tan',pants:'earth',scarf:'cream',pouch:'leather',wrapsLeg:'leather',mask:'sand'},
  {n:'Señor de la guerra',hat:null,hair:{style:'long',mat:'hairSilver'},cloak:'black',top:'crimson',pauldron:'goldD',pants:'black',belt:'gold',circlet:'goldD'}],
 cuervo:[
  {n:'Cuervo blanco',skin:'white',wings:'white',top:'white',pants:'sky',kilt:'sky',belt:'gold',scarf:null,pendant:'gold',circlet:'gold',eyes:[230,50,60]},
  {n:'Cuervo pirata',band:'red',scarf:'red',pants:'denim',vest:'leather',belt:'leather',pouch:'leather',earring:'gold'},
  {n:'Cuervo de tormenta',skin:'slate',wings:'navy',top:'navy',pants:'black',scarf:'cyan',belt:'cyan',knee:'steel',eyes:[120,230,255]},
  {n:'Cuervo real',skin:'dpurp',wings:'dpurp',top:'dpurp',mantle:'gold',pants:'black',belt:'gold',scarf:null,collar:'gold'}],
 gorr:[
  {n:'Gladiador',helm:'tower',armor:'bronze',top:'bronze',arm:'skinB',pants:'skinB',kilt:'leather',boots:'leather',bootH:.3,gauntlet:'bronze',cape:'crimson',belt:'leather'},
  {n:'Hierro negro',armor:'iron',top:'iron',arm:'black',pants:'black',boots:'iron',gauntlet:'iron',cape:'black',fur:'furD',belt:'crimson',eyes:[255,80,60]},
  {n:'Bárbaro',helm:null,hair:{style:'mohawk',mat:'hairBlack'},beard:'hairBlack',eyes:[80,60,40],armor:null,top:null,arm:null,bareChest:1,sleeves:'none',pauldron:'steel',straps:'leatherD',fur:'fur',pants:'furD',boots:'leatherD',belt:'iron',cape:null},
  {n:'Paladín',armor:'white',top:'white',arm:'steelD',boots:'white',gauntlet:'gold',pants:'steelD',cape:'blue',mantle:'blue',kilt:'blue',belt:'gold'}],
 petra:[
  {n:'Herrera',top:'charcoal',tabard:'leather',pauldron:null,gauntlet:'leatherD',pants:'leatherD',boots:'iron',belt:'iron',band:'red'},
  {n:'Cantera',top:'sand',sleeves:'short',pauldron:null,vest:'leather',gauntlet:'rock',pants:'olive',knee:'rock',band:'cream',pouch:'leather'},
  {n:'Escudera',top:'navy',sleeves:'short',pauldron:'steel',gauntlet:'steel',pants:'navy',boots:'steel',belt:'steel',cape:'crimson'},
  {n:'Reina de jade',top:'jade',pauldron:'gold',gauntlet:'jade',pants:'black',boots:'goldD',belt:'gold',circlet:'gold',earring:'gold',hair:{style:'ponytail',mat:'hairBlack'}}],
 ulf:[
  {n:'Invierno',bareChest:null,top:'navy',sleeves:'long',fur:'wolfL',pants:'leatherD',boots:'furD',belt:'leather',straps:null,beanie:'navy'},
  {n:'Rubio',hair:{style:'braid',mat:'hairBlond'},beard:'hairBlond',fur:'furD',pants:'navy',belt:'gold',straps:'leather',wrist:'gold'},
  {n:'Leñador',bareChest:null,top:'red',sleeves:'long',fur:null,vest:'furD',pants:'denim',boots:'leatherD',straps:'leatherD',belt:'leatherD',hair:{style:'short',mat:'hairRed'}},
  {n:'Jefe del clan',fur:'wolf',pauldron:'iron',pants:'black',belt:'gold',straps:'gold',wrist:'gold',horns:'bone'}],
 roca:[
  {n:'Musgo',skin:'rockMoss',pants:'rockMoss',boots:'rockMoss',gauntlet:'rockMoss',moss:'green',kilt:'mossG',crackMat:'lime',eyes:[150,255,140]},
  {n:'Lava',skin:'basalt',pants:'basalt',boots:'basalt',gauntlet:'basalt',moss:null,horns:'basalt',crackMat:'fire',eyes:[255,100,30]},
  {n:'Cristal',skin:'ice',pants:'ice',boots:'ice',gauntlet:'ice',moss:'frost',crackMat:'cyan',eyes:[120,230,255]},
  {n:'Guardián',skin:'sand',pants:'sand',boots:'sand',gauntlet:'gold',moss:null,crackMat:'gold',belt:'gold',collar:'gold',mantle:'crimson',circlet:'gold',eyes:[120,200,255]}],
 volta:[
  {n:'Mecánica',top:'white',jacket:null,vest:'orange',pants:'denim',boots:'leatherD',gloves:'leather',belt:'leather',pouch:'leather',goggles:'cyan'},
  {n:'Neón',top:'black',jacket:'magenta',pants:'black',boots:'magenta',gloves:'magenta',goggles:null,shades:1,spark:'magenta',hair:{style:'mohawk',mat:'cyan'}},
  {n:'Piloto',top:'olive',jacket:'leather',pants:'olive',boots:'black',gloves:'leather',scarf:'white',goggles:'sky'},
  {n:'Tormenta',top:'navy',jacket:null,coat:'white',pants:'navy',boots:'white',gloves:'white',goggles:'yel',earring:'yel',scarf:'yel',spark:'cyan'}],
 brasa:[
  {n:'Motero',top:'black',sleeves:'long',jacket:'leatherD',studs:1,pants:'denim',boots:'black',gloves:'black',shades:1,belt:'steel'},
  {n:'Fragua',top:null,bareChest:1,sleeves:'none',tabard:'leather',pants:'charcoal',gloves:'leatherD',band:'ember',belt:'leather'},
  {n:'Volcán',top:'crimson',mantle:'black',pants:'crimson',boots:'black',belt:'gold',horns:'black',spark:'ember'},
  {n:'Llama azul',top:'navy',sleeves:'long',coat:'black',pants:'black',hair:{style:'spiky',mat:'blue'},gloves:'cyan',spark:'cyan',belt:'cyan',pendant:'cyan',eyes:[120,200,255]}],
 escarcha:[
  {n:'Aurora',top:'mint',coat:'violet',pants:'night',boots:'violet',gloves:'mint',belt:'mint',spark:'mint',circlet:'cyan'},
  {n:'Nieve',coat:null,top:'white',mantle:'wolfL',beanie:'sky',pants:'sky',boots:'white',gloves:'sky',scarf:'sky'},
  {n:'Glaciar',coat:null,top:'ice',vest:'navy',kilt:'ice',pants:'navy',boots:'navy',gloves:'navy',hair:{style:'ponytail',mat:'hairWhite'},earring:'ice',pendant:'ice'},
  {n:'Reina helada',coat:'white',top:'navy',pants:'white',cape:'ice',circlet:'frost',gloves:'white'}],
 chispa:[
  {n:'Desierto',skin:'sand',dark:'tan',belly:'cream',stripe:'rust',spark:'orange',saddle:'red'},
  {n:'Selva',skin:'green',dark:'forest',belly:'lime',stripe:'yel',collar:'red'},
  {n:'Noche',skin:'night',dark:'dpurp',belly:'magenta',stripe:'cyan',spark:'cyan',horn:'bone'},
  {n:'Dorado',skin:'bronze',dark:'leatherD',belly:'cream',stripe:'crimson',spark:'fire',collar:'gold',horn:'gold',saddle:'crimson'}],
 silva:[
  {n:'Cazador',hoodCloak:null,cloak:'leather',top:'olive',vest:'leather',pants:'olive',hair:{style:'ponytail',mat:'hairBrown'},band:'green',pouch:'leather',shield:'leather'},
  {n:'Otoño',hoodCloak:'rust',top:'orange',pants:'leatherD',shield:'rust',scarf:'cream'},
  {n:'Druida',hoodCloak:'moss',top:'cream',kilt:'moss',pants:'earth',pendant:'wood',beard:'hairBrown',shield:'bark'},
  {n:'Rey del bosque',hoodCloak:null,cape:'forest',top:'jade',pants:'forest',circlet:'gold',shield:'jade',belt:'gold',mantle:'goldD'}],
 aurelio:[
  {n:'Cruzado',top:'crimson',tabard:'white',shield:'crimson',circlet:null,hood:'steel',cape:null},
  {n:'Duelista',mail:null,tabard:null,top:'white',vest:'maroon',pants:'black',boots:'black',belt:'leather',circlet:null,shield:null,earring:'gold',hair:{style:'long',mat:'hairBlond'}},
  {n:'Caballero negro',helm:'tower',armor:'iron',top:'black',mail:null,tabard:null,shield:'black',pants:'charcoal',boots:'iron',gauntlet:'iron',circlet:null,cape:'maroon',eyes:[255,80,60]},
  {n:'Emperador',top:'white',mail:'gold',tabard:'crimson',shield:'gold',cape:'crimson',fur:'wolfL',pants:'white',circlet:'gold'}],
 ceniza:[
  {n:'Errante',cloak:'sand',hood:'sand',top:'cream',pants:'earth',scarf:'rust',pouch:'leather',wrist:'leather',belt:'leather'},
  {n:'Bailarina',cloak:null,top:'crimson',kilt:'orange',pants:'black',earring:'gold',pendant:'gold',band:'gold',scarf:'orange'},
  {n:'Cenizas',cloak:'charcoal',top:'ash',pants:'charcoal',hair:{style:'ponytail',mat:'hairSilver'},belt:'iron',wrist:'iron',mask:'charcoal'},
  {n:'Fénix',cloak:'gold',top:'crimson',mantle:'orange',pants:'crimson',circlet:'gold',belt:'gold',wrist:'gold',hair:{style:'long',mat:'hairRed'}}],
 raiz:[
  {n:'Abedul',skin:'birch',top:'birch',pants:'birch',boots:'birch',moss:'frost',cloak:'sky',antler:'white',eyes:[140,220,255]},
  {n:'Otoño',moss:'orange',cloak:'rust',kilt:'orange',belt:'gold',eyes:[255,180,60]},
  {n:'Floración',moss:'pink',cloak:'mint',belt:'pink',circlet:'pink',scarf:'mint',eyes:[255,160,220]},
  {n:'Anciano',skin:'stoneD',top:'stoneD',pants:'stoneD',boots:'stoneD',cloak:'black',mantle:'mossG',antler:'gold',moss:'mossG',collar:'gold',eyes:[255,230,120]}]};

// ---- Poses --------------------------------------------------------------
// v0.77 · Each hit of the chain has its own drawing: hit 1 (attack), hit 2,
// finisher (hit3), up and down. A move keeps the class swing's wind-up and
// timing and reaches its own key pose at the impact frames. Blast and slam
// keep their old big swing as the finisher and get a lighter first hit.
// v0.91 · Diagonal ground hits and the air moves (forward, neutral kick, up,
// down, both diagonals and the back kick) have their own drawings too.
const AIR_STATES=['airF','airN','airUp','airDown','airUpF','airDownF','airBack','airUpB','airDownB'];
const COMBO_STATES=Array.from({length:14},(_,i)=>'k'+i);
const MOVE_STATES=['hit2','hit3','hitUp','hitDown','hitUpF','hitDownF',...COMBO_STATES,...AIR_STATES],FIT_STATES=['hurt','jump','fall','land','launched','down','getup',...AIR_STATES];
const AIR_TUCK={tF:1.3,kF:2,tB:.5,kB:1.8,bob:-.3};
function diagMove(t,up){const o={...t};if(up){o.sF=(o.sF==null?2.9:o.sF)-.62;o.head=-.12;o.lean=(o.lean||0)+.12;}else{o.sF=Math.max(o.sF==null?.3:o.sF,.7)+.15;o.lean=.3;}if(o.both)o.sB=o.sF-.1;return o;}
const MOVE_EXTRA={
 hitUpF:M=>diagMove(M.hitUp,1),
 hitDownF:M=>({...diagMove(M.hitDown,0),tF:.8,kF:1.1,tB:-.6,kB:.35,bob:.3,lean:.2}),
 airF:M=>({...(M.attack||{}),...AIR_TUCK}),
 airN:()=>({tF:1.55,kF:.1,tB:-.35,kB:1.3,lean:-.3,sF:.9,eF:1.4,sB:-.5,eB:1.2,wpn:-.4,palm:0,both:0,sm:'foot'}),
 airUp:M=>({...M.hitUp,tF:.55,kF:1.3,tB:.1,kB:1.5}),
 airDown:M=>({...M.hitDown,tF:.75,kF:1.25,tB:-.05,kB:1.5,bob:-.2}),
 airUpF:M=>({...diagMove(M.hitUp,1),...AIR_TUCK}),
 airDownF:M=>({...diagMove(M.hitDown,0),...AIR_TUCK,lean:.2}),
 airBack:()=>({tB:-1.65,kB:.1,tF:.7,kF:1.5,lean:.38,sF:-.3,eF:1.4,sB:.4,eB:1.4,head:.1,wpn:-.6,palm:0,both:0,sm:'footB'})};
const MOVES={
 blast:{attack:{sF:1.6,eF:0,sB:.45,eB:1.8,lean:.2,palm:0},
  hit2:{tF:1.5,kF:.05,tB:-.2,kB:.2,lean:-.22,sF:.9,eF:1.7,sB:.5,eB:1.8,palm:0,bob:-.05},
  hitUp:{sF:2.9,eF:.1,sB:.5,eB:1.8,lean:-.15,head:-.25,tF:.35,kF:.5,palm:1},
  hitDown:{tF:.1,kF:0,tB:-1.1,kB:2.1,sF:1.3,eF:1.5,sB:.9,eB:1.6,lean:.05,palm:0}},
 slash:{hit2:{sF:1.85,eF:.15,wpn:1.3,lean:.25,sB:-.4,eB:1.3},
  hit3:{sF:1.57,eF:0,wpn:-.1,lean:.15,tF:.5,kF:.15,tB:-.8,kB:.25,bob:.25,sB:-.6,eB:1.2},
  hitUp:{sF:2.95,eF:0,wpn:.2,lean:-.1,head:-.25,sB:.2,eB:1.3},
  hitDown:{sF:.35,eF:0,wpn:.3,tF:.6,kF:1.5,tB:-.2,kB:1.6,sB:1.4,eB:1,lean:.1}},
 slam:{attack:{sF:1.3,eF:.05,sB:.4,eB:1.6,lean:.25,both:0,wpn:-.6},
  hit2:{sF:1.55,eF:1.35,sB:.2,eB:1.6,lean:.4,head:.1,both:0,wpn:-.6},
  hitUp:{sF:3,eF:.1,sB:2.85,eB:.15,both:1,lean:-.15,head:-.2,wpn:0},
  hitDown:{sF:.25,eF:0,sB:.15,eB:0,both:1,tF:.9,kF:1.6,tB:-.1,kB:1.5,lean:.15,wpn:-1.8}},
 cast:{hit2:{tF:1.85,kF:.1,tB:.05,kB:.1,lean:-.38,sF:.3,eF:1.2,sB:-.6,eB:1,palm:0},
  hit3:{sF:1.7,eF:0,sB:1.5,eB:.1,palm:1,lean:.25},
  hitUp:{sF:2.9,eF:0,palm:1,lean:-.1,head:-.25,sB:.3,eB:1.2},
  hitDown:{sF:.25,eF:0,palm:1,tF:.7,kF:1.5,tB:-.2,kB:1.6,sB:1.6,eB:.8}},
 swing:{hit2:{sB:1.35,eB:0,sF:.2,eF:1.4,wpn:.7,lean:.35,tF:.7,kF:.2,tB:-.6,kB:.2},
  hit3:{sF:2.5,eF:0,wpn:1.9,lean:-.12,tF:.6,kF:.2,tB:-.6,kB:.2},
  hitUp:{sF:3,eF:0,wpn:1.6,lean:-.1,head:-.25,sB:.6,eB:1.2},
  hitDown:{sF:.3,eF:0,wpn:1.6,tF:.6,kF:1.5,tB:-.2,kB:1.6,sB:1,eB:.6}}};
// v1.07 · Fighting styles. Guerrero, Titán and Rayo fight with fists and kicks; Shinobi and Espíritu
// fence (en garde, lunge, cut) and finish with a kick. Each move has a wind-up and a hit pose; the
// drawing goes rest → wind-up → hit (with a little follow-through) → back to the guard.
const GROUND_FIX=['attack','hit2','hit3','hitUp','hitDown','hitUpF','hitDownF',...COMBO_STATES,'hurt','guard','land','turn','dash','dizzy'];
function groundShift(q,legK,ds){const f=(t,k)=>legK*(1.95*Math.cos(t)+1.9*Math.cos(t-k)),low=(o)=>-4.02-ds+(o.bob||0)*.4+Math.max(f(o.tF||0,o.kF||0),f(o.tB||0,o.kB||0));return low(REST)-low(q);}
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
// Class touches: Titán finishes with a two-fist hammer; Rayo strikes with open, sparking palms.
const STYLE={blast:{...BRAWL,...BRAWL_LIB},cast:{...BRAWL,...BRAWL_LIB},slam:{...BRAWL,...BRAWL_LIB,hit3:BRAWL_LIB.k13},
 slash:{...FENCE,...FENCE_LIB},swing:{...FENCE,...FENCE_LIB}};
// Light strikes for hits 1-7 and finishers for the last hit, per style.
const COMBO_POOL={brawl:{light:[0,1,2,3,4,5,6,7,9],finish:[8,10,11,12,13]},fence:{light:[0,1,2,3,5,6,7,8,11],finish:[12,9,10,4,13]}};
function comboSeed(id){let h=2166136261;for(const ch of String(id))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;}
// The drawing for hit `step` (1-based) of a combo of `last` hits; `run` counts the fighter's combos.
function comboMove(cls,skin=0,step=1,last=3,run=0){
 const c=character(cls,skin),pool=COMBO_POOL[c.attack==='slash'||c.attack==='swing'?'fence':'brawl'];let h=comboSeed(c.id+'|combo');
 const light=pool.light.slice();for(let i=light.length-1;i>0;i--){h=Math.imul(h^(h>>>15),2246822507)>>>0;const j=h%(i+1);[light[i],light[j]]=[light[j],light[i]];}
 const fin=pool.finish.slice(),r=Math.max(0,Math.floor(run)||0);
 if(c.attack==='slam')fin.unshift(13);
 if(step>=last)return'k'+fin[(comboSeed(c.id)+r)%fin.length];
 const i=Math.max(0,Math.min(light.length-1,step-1));return'k'+light[(i+r*2)%light.length];}
const STYLE_PALM={cast:['attack','hitUp','hitUpF','k0','k1','k2','k3','k4','k12'],blast:['k12']};
function stylePose(kind,state,p){
 const mv=(STYLE[kind]||{})[state];if(!mv)return null;
 const air=AIR_STATES.includes(state),start=air?{...REST,...AIR_TUCK}:REST,e=x=>x*x*(3-2*x),{wind,hit}=mv;
 if(p<.32)return mixPose(start,wind,e(p/.32));
 if(p<.62){const hp=(p-.32)/.3,a=Math.min(1,.85+hp*1.5),o=mixPose(wind,hit,a*(1+.06*Math.sin(hp*Math.PI)));
  return{...o,sm:hit.sm,atk:1,both:hit.both||0,palm:(STYLE_PALM[kind]||[]).includes(state)?1:0};}
 const r=(p-.62)/.38;return{...mixPose(hit,start,1-Math.pow(1-r,3)),sm:hit.sm};}
function movePose(kind,state,p){
 const sp=stylePose(kind,state,p);if(sp)return sp;
 let base=pose(kind,'swing',p);if(AIR_STATES.includes(state))base={...base,...AIR_TUCK};
 const M=MOVES[kind]||MOVES.blast,key=state==='hit3'&&!(MOVES[kind]||{}).hit3?'':state,tgt=MOVE_EXTRA[key]?MOVE_EXTRA[key](M):key&&M[key];
 if(!tgt||p<.32)return base;
 const hit=p<.62,r=hit?0:(p-.62)/.38,k=hit?1+.06*Math.sin((p-.32)/.3*Math.PI):1-r*r*(3-2*r),out={...base};
 for(const f in tgt){const v=tgt[f],b=base[f]||0;if(f==='sm')out.sm=v;else out[f]=f==='palm'||f==='both'?(hit?v:0):b+(v-b)*k;}
 return out;}
// Angles in radians: 0 points down, positive turns toward the facing side.
// v1.07 · Key poses blended with ease in and out, so the in-between drawings follow a curve.
function keyLerp(K,p,n){const t=Math.min(1,p*n/Math.max(1,n-1))*(K.length-1),i=Math.min(K.length-2,Math.floor(t)),f=t-i,e=f*f*(3-2*f),a=K[i],z=K[i+1],o={};
 for(const k in a)o[k]=a[k]+((k in z?z[k]:a[k])-a[k])*e;for(const k in z)if(!(k in a))o[k]=e<.5?0:z[k];return o;}
function mixPose(a,z,t){const o={};for(const k in z){const v=k in a?a[k]:0;o[k]=typeof z[k]==='number'?v+(z[k]-v)*t:z[k];}return o;}
const REST={bob:.14,lean:.12,tF:.5,kF:.55,tB:-.48,kB:.42,sF:.72,eF:1.95,sB:.32,eB:2.4,head:.06,wpn:-.15};
const JUMP_KEYS=[{bob:-.05,lean:.05,tF:.35,kF:.15,tB:-.4,kB:.25,sF:2.1,eF:.5,sB:1.5,eB:.7,head:-.12,wpn:-.3},
 {bob:-.3,lean:.12,tF:1.35,kF:2.2,tB:.55,kB:1.95,sF:1.05,eF:1.6,sB:.55,eB:1.9,head:-.05,wpn:-.2},
 {bob:-.2,lean:.06,tF:1.05,kF:1.6,tB:.2,kB:1.5,sF:1.4,eF:1.1,sB:.2,eB:1.6,head:0,wpn:-.1},
 {bob:-.05,lean:-.04,tF:.42,kF:.55,tB:-.22,kB:.75,sF:1.55,eF:.6,sB:-.95,eB:.7,head:-.08,wpn:-.3},
 {bob:0,lean:0,tF:.25,kF:.2,tB:-.3,kB:.3,sF:1.3,eF:.4,sB:-.6,eB:.5,head:-.02,wpn:-.3}];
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
function pose(kind,state,p){
 const n=FRAMES[state]||1,fr=Math.round(p*n),A=p*Math.PI*2,S=Math.sin(A),C=Math.cos(A);
 // Standing guard that breathes: knees and arms follow the chest a moment later.
 if(state==='idle'){const S2=Math.sin(A-.7),S3=Math.sin(A-.35);return{bob:.14+S*.045,lean:.12+S*.015,tF:.5-S*.02,kF:.55+S*.04,tB:-.48,kB:.42+S*.035,sF:.72+S2*.06,eF:1.95-S2*.05,sB:.32-S2*.05,eB:2.4+S2*.04,head:.06+S3*.035,wpn:-.15+S2*.04};}
 // Running: the planted knee gives under the weight and the forward arm bends.
 if(state==='run')return{bob:-Math.abs(C)*.25+.1,lean:.2+Math.abs(S)*.04,tF:S*.75+.1,kF:S<0?1.5*-S+.2:.25+S*.15,tB:-S*.75+.1,kB:S>0?1.5*S+.2:.25-S*.15,sF:-S*.85+.2,eF:1.35+Math.max(0,-S)*.45,sB:S*.85+.2,eB:1.35+Math.max(0,S)*.45,head:-.05+Math.abs(C)*.04,wpn:.9-S*.5};
 // Each hit reaction: the snap (a bit past the pose), the pose, then halfway back to the guard.
 if(state==='hurt'){const R=HURT_PEAK[Math.min(2,Math.floor(fr/3))],k=fr%3;return{...(k===0?mixPose(REST,R,1.25):k===1?R:mixPose(REST,R,.55)),hurt:1};}
 if(state==='jump')return keyLerp(JUMP_KEYS,p,n);
 if(state==='land')return keyLerp(LAND_KEYS,p,n);
 if(state==='turn')return keyLerp(TURN_KEYS,p,n);
 // A long fall: arms paddle and the legs reach for the floor.
 if(state==='fall')return{bob:-.05+S*.02,lean:-.04+S*.03,tF:.42-C*.08,kF:.55+C*.1,tB:-.22+C*.08,kB:.75-C*.1,sF:1.55+S*.18,eF:.6+C*.12,sB:-.95-S*.18,eB:.7-C*.1,head:-.08+S*.03,wpn:-.3};
 // Launched: the body tips back, limbs flail; frames 0-2 going up, 3-5 coming down.
 if(state==='launched'){const r=fr<3?-.85:-1.25,w=Math.sin((fr%3)/3*Math.PI*2);return{bob:0,hx:1.2,hy:-.6,lean:r+w*.06,tF:r+1.25+w*.12,kF:.6-w*.2,tB:r+.7-w*.12,kB:1+w*.2,sF:2.1+w*.25,eF:.35+w*.15,sB:1.7-w*.25,eB:.6-w*.15,head:-.35+w*.08,hurt:1,wpn:-.5};}
 if(state==='down')return{...keyLerp(DOWN_KEYS,p,n),hurt:1};
 if(state==='getup')return keyLerp(GETUP_KEYS,p,n);
 if(state==='hang')return{bob:0,lean:-.08+S*.04,tF:.36+S*.06,kF:.42+C*.08,tB:-.1-S*.05,kB:.5-C*.06,sF:2.85,eF:.12,sB:2.98,eB:.08,head:-.18+S*.03,wpn:-2.6};
 if(state==='climb')return keyLerp(CLIMB_KEYS,p,n);
 // Guard: arms come up over two drawings, hold, and the last one takes the blow.
 if(state==='guard'){if(fr<2)return mixPose(REST,GUARD_POSE,(fr+1)/3);if(fr===2)return GUARD_POSE;return{...GUARD_POSE,bob:.28,lean:-.2,head:.22,tF:.42,kF:.95,kB:.8};}
 if(state==='dash')return keyLerp(DASH_KEYS,p,n);
 if(state==='dizzy')return{bob:.08+Math.abs(S)*.03,lean:S*.16,tF:.25+C*.04,kF:.3,tB:-.25+C*.04,kB:.3,sF:.25+S*.35,eF:.45,sB:-.2-S*.35,eB:.45,head:-.22+Math.sin(A-.6)*.22,hurt:1,wpn:.2};
 return poseV1(kind,state,p);}
function poseV1(kind,state,p){
 if(state==='attack'||MOVE_STATES.includes(state))return movePose(kind,state,p);
 if(state==='swing'){const wind=p<.32?p/.32:0,hit=p>=.32&&p<.62?1:0,rec=p>=.62?(p-.62)/.38:0,e=x=>x*x*(3-2*x);
  const step={tF:.35+hit*.25-rec*.1,kF:.35,tB:-.35-hit*.15,kB:.35,bob:hit*.15};
  if(kind==='slash'){const sF=p<.32?.5+e(wind)*2.4:hit?2.9-(p-.32)/.3*2.3:.6+rec*.0;return{...step,lean:p<.32?-.15*e(wind):hit?.22:.22*(1-rec),sF,eF:p<.32?.5:hit?.2:.6,sB:p<.32?-.4:.25,eB:1.3,head:0,wpn:p<.32?-.4:hit?.1:-.2,atk:hit};}
  if(kind==='slam'){const up=p<.32?e(wind)*2.7:hit?2.7-(p-.32)/.3*1.9:.9-rec*.4;return{...step,tF:.4,tB:-.4,kF:.4+hit*.4,kB:.4+hit*.4,bob:hit*.35,lean:p<.32?-.18*e(wind):hit?.18:.18*(1-rec),sF:up,eF:p<.32?.25:.15,sB:up-.15,eB:.3,head:p<.32?-.1:.05,wpn:p<.32?0:-1.8,atk:hit,both:1};}
  if(kind==='swing'){const sF=p<.32?.7+e(wind)*1.3:hit?2-(p-.32)/.3*1.9:.1+rec*.4;return{...step,lean:p<.32?-.1:hit?.18:.18*(1-rec),sF,eF:p<.32?.9:hit?.15:.5,sB:.8,eB:1.4,head:0,wpn:p<.32?.6:hit?1.4:.9,atk:hit};}
  if(kind==='cast'){return{...step,lean:p<.32?-.15*e(wind):hit?.2:.2*(1-rec),sF:p<.32?.3-e(wind)*1.1:hit?1.6:1.6-rec*1.1,eF:p<.32?1.6:hit?.05:.7,sB:p<.32?.2:-.5,eB:1.2,head:0,wpn:0,atk:hit,palm:hit};}
  // blast: energy punch, both palms forward
  return{...step,lean:p<.32?-.2*e(wind):hit?.25:.25*(1-rec),sF:p<.32?-.5*e(wind)+.2:hit?1.62:1.62-rec*1.1,eF:p<.32?2:hit?0:.9,sB:p<.32?-.6:hit?1.45:1-rec*.6,eB:p<.32?2:hit?.2:1.4,head:.05,wpn:0,atk:hit,palm:hit,charge:p<.32?wind:0};}
 return{...REST};}
// ---- Painter ------------------------------------------------------------
function paint(b,c,kind,q,state,tm,streamer,P){
 const legK=c.legK||1,hk=c.headK||1,ds=(legK-1)*3.85,u=c.h/(7.5+ds+(hk-1)*1.05),lim=c.limb,fem=c.fem?1:0;
 const hip=[0,-4.02-ds+q.bob*.4];
 // v0.80 · hx/hy move the whole drawing, for poses lying on the floor or flying.
 // v1.07 · Ground moves keep the lower foot on the floor, so no strike floats or sinks.
 const ox=q.hx||0,oy=(q.hy||0)+(q.gnd?groundShift(q,legK,ds):0),toPx=([x,y])=>[CX+(x+ox)*u,FEET+(y+oy)*u];
 const U=(x,y)=>{y-=ds;const dx=x-hip[0],dy=y-hip[1],cs=Math.cos(q.lean),sn=Math.sin(q.lean);return toPx([hip[0]+dx*cs-dy*sn,hip[1]+dx*sn+dy*cs]);};
 const L=(x,y)=>toPx([x,y]);
 const cap=(a,z,r1,r2,mt)=>b.cap(a[0],a[1],z[0],z[1],r1*u,r2*u,mt);
 const ell=(a,rx,ry,mt)=>b.ell(a[0],a[1],rx*u,ry*u,mt);
 const polyU=(pts,mt,bu)=>b.poly(pts.map(([x,y])=>U(x,y)),mt,bu);
 const dir=a=>[Math.sin(a),Math.cos(a)];
 const wave=Math.sin(tm*7)*.18;
 const arm=c.sleeves==='none'?c.skin:(c.arm||c.coat||c.jacket||c.top||c.skin);
 const fore=c.sleeves==='long'?(c.arm||c.coat||c.jacket||c.top):c.skin;
 const pants=c.pants,boot=c.boots;
 // Legs -------------------------------------------------------------
 function leg(side,t,k){const h=L(hip[0]+side*.3*c.hi,hip[1]+.05),d1=dir(t),kn=[h[0]+d1[0]*1.95*u*legK,h[1]+d1[1]*1.95*u*legK],d2=dir(t-k),an=[kn[0]+d2[0]*1.9*u*legK,kn[1]+d2[1]*1.9*u*legK];
  cap(h,kn,.43*lim*(fem?1.04:1),.31*lim,pants);
  cap(kn,an,.31*lim,.19*lim,pants);
  if(c.wrapsLeg){for(let i=0;i<4;i++){const tt=.45+i*.13;b.line(kn[0]+d2[0]*1.9*u*legK*tt-3,kn[1]+d2[1]*1.9*u*legK*tt-1,kn[0]+d2[0]*1.9*u*legK*tt+3,kn[1]+d2[1]*1.9*u*legK*tt+1,c.wrapsLeg,i%2?3:4);}}
  const bt=1-c.bootH;const bs=[kn[0]+d2[0]*1.9*u*legK*bt,kn[1]+d2[1]*1.9*u*legK*bt];
  cap(bs,an,.28*lim,.23*lim,boot);
  const toe=[an[0]+.78*u,an[1]+.1*u];cap([an[0]-.12*u,an[1]+.05*u],toe,.27*lim,.19*lim,boot);
  if(c.armor||c.boots==='steel'||c.boots==='steelD')ell(kn,.27*lim,.24*lim,c.boots);
  if(c.knee)ell([kn[0]+.06*u,kn[1]],.25*lim,.22*lim,c.knee);
  return{kn,an};}
 // Arms -------------------------------------------------------------
 function armDraw(side,sA,eA,front){const sh=U(side*(front?.5:.78)*c.sh,-6.18),d1=dir(sA+q.lean),el=[sh[0]+d1[0]*1.42*u,sh[1]+d1[1]*1.42*u],d2=dir(sA+q.lean+eA),wr=[el[0]+d2[0]*1.22*u,el[1]+d2[1]*1.22*u],hand=[wr[0]+d2[0]*.32*u,wr[1]+d2[1]*.32*u];
  const big=c.muscle?1.18:1;
  cap(sh,el,.3*lim*big,.24*lim*big,arm);
  if(c.sleeves==='none'||c.muscle){if(arm===c.skin){ell([sh[0]+d1[0]*.35*u,sh[1]+d1[1]*.35*u],.33*lim*big,.3*lim*big,c.skin);ell([sh[0]+d1[0]*.9*u+d1[1]*.08*u,sh[1]+d1[1]*.9*u],.24*lim*big,.27*lim*big,c.skin);}}
  if(c.sleeves==='short'){const m=[sh[0]+d1[0]*.65*u,sh[1]+d1[1]*.65*u];cap(sh,m,.33*lim,.3*lim,c.jacket||c.top);}
  if(c.pauldron||c.armor){ell([sh[0],sh[1]+.05*u],.42*lim,.33*lim,c.pauldron||c.armor);if(c.armor)b.line(sh[0]-.3*u,sh[1]+.15*u,sh[0]+.3*u,sh[1]+.15*u,c.armor,1);}
  cap(el,wr,.24*lim*big,.18*lim*big,fore);
  if(c.trim&&c.sleeves==='long')cap([wr[0]-d2[0]*.2*u,wr[1]-d2[1]*.2*u],wr,.22*lim,.2*lim,c.trim);
  if(c.wrist)cap([wr[0]-d2[0]*.3*u,wr[1]-d2[1]*.3*u],wr,.21*lim,.2*lim,c.wrist);
  if(c.wraps)cap([wr[0]-d2[0]*.45*u,wr[1]-d2[1]*.45*u],wr,.2*lim,.19*lim,c.wraps);
  if(c.gauntlet)cap([wr[0]-d2[0]*.55*u,wr[1]-d2[1]*.55*u],wr,.27*lim,.27*lim,c.gauntlet);
  const gl=c.gauntlet||c.gloves||(c.wraps?c.wraps:c.skin);
  ell(hand,.25*lim*(c.gauntlet?1.3:1),.25*lim*(c.gauntlet?1.3:1),gl);
  if(c.claws){for(let i=-1;i<=1;i++)b.px(hand[0]+d2[0]*.32*u+d2[1]*i*1.3,hand[1]+d2[1]*.32*u-d2[0]*i*1.3,[240,235,220]);}
  return{sh,el,wr,hand,ang:sA+q.lean+eA};}
 // Weapons ----------------------------------------------------------
 function weapon(hand,ang,type){const a=ang+(q.wpn||0)+(type==='axe'?0:Math.PI),d=[Math.sin(a),Math.cos(a)];
  // Blade runs from the fist outward; ang is the forearm direction.
   const bd=dir(ang+Math.PI*0+(q.wpn||0));const tip=len=>[hand[0]+bd[0]*len*u,hand[1]+bd[1]*len*u];
   if(b.mk)b.mk.tip=tip(type==='katana'?2.55:type==='dagger'?1.6:type==='axe'?1.8:2.45);
  const pom=[hand[0]-bd[0]*.55*u,hand[1]-bd[1]*.55*u];
  if(type==='katana'){cap(pom,hand,.1,.1,'black');const g=tip(.28);b.cap(g[0]-bd[1]*1.6,g[1]+bd[0]*1.6,g[0]+bd[1]*1.6,g[1]-bd[0]*1.6,.8,.8,'gold');cap(tip(.3),tip(2.55),.13,.06,'steel');}
  else if(type==='dagger'){const g=tip(.25);b.cap(g[0]-bd[1]*1.2,g[1]+bd[0]*1.2,g[0]+bd[1]*1.2,g[1]-bd[0]*1.2,.6,.6,'steelD');cap(tip(.3),tip(1.6),.15,.05,'steel');}
  else if(type==='sword'||type==='darkSword'||type==='flame'){const g=tip(.3),bl=type==='darkSword'?'black':type==='flame'?'fire':'steel';cap(pom,hand,.12,.12,'leatherD');b.cap(g[0]-bd[1]*2.4,g[1]+bd[0]*2.4,g[0]+bd[1]*2.4,g[1]-bd[0]*2.4,.85,.85,type==='darkSword'?'crimson':'gold');cap(tip(.35),tip(2.45),.2,.07,bl);
   if(type==='flame'){for(let i=0;i<5;i++){const t=tip(.8+i*.45+((tm*3+i)%1)*.2);b.px(t[0]+bd[1]*2*((i%2)?1:-1),t[1]-bd[0]*2,[255,220,120]);}}
   if(type==='darkSword'){const t=tip(1.5);b.px(t[0],t[1],[255,60,60]);}}
  else if(type==='axe'){const top=tip(1.8);cap(tip(-.5),top,.11,.11,"wood");const hd=tip(1.45);b.poly([[hd[0]-bd[1]*.15*u,hd[1]+bd[0]*.15*u],[hd[0]+bd[1]*.85*u+bd[0]*.5*u,hd[1]-bd[0]*.85*u+bd[1]*.5*u],[hd[0]+bd[1]*.95*u-bd[0]*.4*u,hd[1]-bd[0]*.95*u-bd[1]*.4*u],[hd[0]-bd[0]*.3*u,hd[1]-bd[1]*.3*u]],'steel',.5);}}
 // ---- Behind the body --------------------------------------------
 const neck=U(.08,-6.45),hc=U(.16,-6.45-.53*hk);
 if(c.cape){polyU([[-.6,-6.35],[-1.7+wave*.5,-1.2],[-.2,-1.0],[.2,-5.8]],c.cape,.45);}
 if(c.cloak||c.hoodCloak){const m=c.cloak||c.hoodCloak;polyU([[-.55,-6.4],[-1.45+wave*.6,-2.2],[-.6,-1.7+wave*.3],[.4,-2.4],[.45,-6.1]],m,.45);for(let i=0;i<3;i++){const p=U(-1.2+i*.35+wave*.4,-2.05+i*.12);b.px(p[0],p[1],RAMP[m][0]);}}
 if(c.coat){polyU([[-.5,-5.3],[-.95+wave*.3,-2.1],[.75,-2.1],[.55,-5.3]],c.coat,.4);}
 if(c.fur){polyU([[-.75,-6.4],[-1.25+wave*.3,-3.6],[.2,-4],[.5,-6.2]],c.fur,.6);}
 if(c.tail){const t0=U(-.35,-3.9),t1=U(-1.1,-3.2+wave*.6),t2=U(-1.55,-3.7+wave);cap(t0,t1,.2,.18,c.tail);cap(t1,t2,.18,.12,c.tail);b.px(t2[0]-1,t2[1],RAMP[c.tail][5]);}
 if(c.wings){for(let i=0;i<4;i++)polyU([[-.4,-6.1+i*.15],[-1.4-i*.15+wave*.4,-5.2+i*.55],[-.5,-4.6+i*.35]],c.wings,.5);}
 if(c.scarf){cap(U(-.2,-6.55),U(-1.6,-6.2+wave),.16,.08,c.scarf);cap(U(-.2,-6.4),U(-1.4,-5.6+wave*.8),.14,.07,c.scarf);}
 if(c.hair&&(c.hair.style==='long')){polyU([[-.4,-7.3],[-.7,-5.6+wave*.15],[-.1,-5.7],[.15,-6.9]],c.hair.mat,.5);}
 if(c.hair&&c.hair.style==='braid'){for(let i=0;i<5;i++)cap(U(-.38-i*.04,-6.9+i*.32),U(-.42-i*.04+wave*.1*i,-6.6+i*.32),.13-i*.012,.12-i*.012,c.hair.mat);}
 if(c.sheath&&c.weapon==='katana'&&!q.atk&&state!=='attack'){cap(U(-.7,-4.6),U(.55,-7.5),.08,.08,'black');cap(U(.55,-7.5),U(.75,-7.95),.1,.1,'gold');}
 // Back arm (with shield or second blade)
 const back=armDraw(-1,q.sB,q.eB,false);if(b.mk)b.mk.handB=back.hand;
 
 if(c.dual)weapon(back.hand,back.ang,'dagger');
 // Legs and pelvis
 const legB=leg(-1,q.tB,q.kB);if(b.mk)b.mk.footB=legB.an;
 // Torso
 const T=(pts,mt,bu)=>polyU(pts,mt,bu);
 const sh=c.sh,wa=c.wa,hi=c.hi;
 const torso=[[-.32,-6.5],[-.92*sh,-6.28],[-.82*sh,-5.55],[-.58*wa,-4.9],[-.62*hi,-4.1],[0,-3.86],[.56*hi,-4.1],[.52*wa,-4.9],[.74*sh+(fem?.06:0),-5.5],[.72*sh,-6.25],[.3,-6.5]];
 T(torso,c.bareChest?c.skin:(c.top||c.skin),.8);
 if(c.bareChest||c.sleeves==='none'&&c.top===null){}
 if(c.bareChest){const pc=U(.22,-5.75),pc2=U(-.3,-5.75);ell(pc,.36*sh,.26,c.skin);ell(pc2,.3*sh,.25,c.skin);for(let i=0;i<3;i++){const a=U(.05,-5.25+i*.28);b.px(a[0],a[1],RAMP[c.skin][1]);const a2=U(.3,-5.25+i*.28);b.px(a2[0],a2[1],RAMP[c.skin][1]);}}
 if(c.under){T([[.02,-6.48],[.34,-6.48],[.12,-5.6]],c.under,.4);}
 if(c.top==='teal'||c.top==='white'||c.top==='navy'||c.id==='mara'){const a=U(.3,-6.45),z=U(.05,-5.2);b.line(a[0],a[1],z[0],z[1],c.top,0);}
 if(c.mail)T([[-.62*wa,-5],[-.64*hi,-3.75],[.6*hi,-3.75],[.55*wa,-5]],c.mail,.6);
 if(c.tabard){T([[-.25,-6.3],[-.32,-3.4],[.36,-3.4],[.3,-6.3]],c.tabard,.35);const e=U(.05,-5.2);b.ell(e[0],e[1],1.5,1.8,'gold');}
 if(c.armor){T([[-.8*sh,-6.3],[-.72*sh,-5.3],[-.5*wa,-4.75],[.5*wa,-4.75],[.72*sh,-5.3],[.7*sh,-6.3]],c.armor,.75);const a=U(0,-6.1),z=U(.05,-4.9);b.line(a[0],a[1],z[0],z[1],c.armor,1);for(let i=0;i<2;i++){const l1=U(-.5*wa,-4.6+i*.22),l2=U(.5*wa,-4.6+i*.22);cap(l1,l2,.11,.11,c.armor);}}
 if(c.jacket){T([[-.92*sh,-6.3],[-.8*sh,-5.5],[-.6*wa,-4.5],[-.1,-4.5],[-.05,-6.3]],c.jacket,.6);T([[.3,-6.45],[.74*sh,-6.2],[.74*sh,-5.4],[.52*wa,-4.5],[.3,-4.5],[.16,-5.6]],c.jacket,.6);if(c.studs){for(let i=0;i<3;i++){const s=U(-.7*sh+i*.12,-6.25);b.px(s[0],s[1],[220,220,230]);}}}
 if(c.coat){T([[-.92*sh,-6.3],[-.8*sh,-5.5],[-.62*wa,-4.6],[-.15,-4.6],[-.02,-6.35]],c.coat,.6);T([[.3,-6.45],[.74*sh,-6.2],[.74*sh,-5.4],[.55*wa,-4.6],[.3,-4.6],[.18,-5.8]],c.coat,.6);}
 if(c.hood&&!c.hair){}
 if(c.straps){const a=U(-.7*sh,-6.2),z=U(.5*wa,-4.6);cap(a,z,.1,.1,c.straps);const a2=U(.6*sh,-6.2),z2=U(-.45*wa,-4.7);cap(a2,z2,.08,.08,c.straps);}
 if(c.fur){cap(U(-.8*sh,-6.3),U(.6*sh,-6.35),.32,.26,c.fur);}
 if(c.vest){T([[-.9*sh,-6.3],[-.78*sh,-5.5],[-.6*wa,-4.45],[-.12,-4.45],[-.06,-6.3]],c.vest,.6);T([[.3,-6.45],[.72*sh,-6.2],[.72*sh,-5.4],[.52*wa,-4.45],[.28,-4.45],[.15,-5.6]],c.vest,.6);}
 if(c.pendant){const a=U(-.25,-6.42),m=U(.12,-5.55),z=U(.38,-6.42);b.line(a[0],a[1],m[0],m[1],c.pendant,4);b.line(m[0],m[1],z[0],z[1],c.pendant,4);b.ell(m[0],m[1]+1,1.2,1.4,c.pendant);}
 if(c.mantle){T([[-1*sh,-6.45],[-1.02*sh+wave*.15,-5.55],[-.3,-5.25],[.35,-5.35],[.82*sh,-5.6],[.8*sh,-6.4],[.2,-6.6]],c.mantle,.55);const e=U(.05,-6.35);b.px(e[0],e[1],RAMP.gold[5]);}
 if(c.collar){cap(U(-.3,-6.38),U(.42,-6.4),.16,.16,c.collar);}
 // Belt and sash
 if(c.belt){cap(U(-.6*wa,-4.32),U(.56*wa,-4.32),.17,.17,c.belt);if(c.sash){cap(U(-.5*wa,-4.3),U(-.9+wave*.3,-3.6),.14,.07,c.sash);cap(U(-.45*wa,-4.25),U(-.75+wave*.4,-3.4),.12,.06,c.sash);}const bk=U(.15,-4.32);if(c.belt==='leather'||c.belt==='iron'||c.belt==='gold')b.px(bk[0],bk[1],RAMP.gold[5]);}
 if(c.pouch){const p=U(-.5*wa,-4.0);ell(p,.24,.2,c.pouch);b.px(p[0],p[1]-.1*u,RAMP.gold[4]);}
 if(c.cracks){for(const[x1,y1,x2,y2]of[[.1,-6.1,-.1,-5.5],[-.1,-5.5,.2,-5],[-.5,-5.8,-.3,-5.2],[.4,-5.3,.3,-4.7],[-.4,-4.8,-.2,-4.3],[.35,-6,.55,-5.7]]){const a=U(x1,y1),z=U(x2,y2);b.line(a[0],a[1],z[0],z[1],c.crackMat||'ember',5);}}
 if(c.moss){for(const[mx,my,r]of[[-.7*sh,-6.25,.3],[-.35*sh,-6.4,.22],[.55*sh,-6.25,.26]]){const p=U(mx,my);ell(p,r,r*.7,c.moss);b.px(p[0],p[1]+r*u*.7+1,RAMP[c.moss][2]);}}
 // Pelvis / pants top
 T([[-.62*hi,-4.2],[-.55*hi,-3.7],[0,-3.55],[.55*hi,-3.7],[.58*hi,-4.2]],pants,.6);
 if(c.mail)T([[-.62*hi,-4.1],[-.66*hi,-3.55],[.62*hi,-3.55],[.58*hi,-4.1]],c.mail,.6);
 if(c.tabard)T([[-.22,-4.2],[-.28,-3.05+wave*.1],[.34,-3.05],[.3,-4.2]],c.tabard,.35);
 if(c.armor&&kind==='titan')for(const s of[-1,1])T([[s*.05,-4.15],[s*.62*hi,-4.1],[s*.66*hi,-3.45],[s*.12,-3.5]],c.armor,.6);
 if(c.coat)T([[.3,-4.6],[.55*wa,-4.6],[.7+wave*.1,-2.2],[.35,-2.3]],c.coat,.4);
 const legF=leg(1,q.tF,q.kF);if(b.mk)b.mk.foot=legF.an;
 if(c.kilt){T([[-.64*hi,-4.25],[-.9*hi+wave*.12,-2.85],[-.1,-2.75],[.88*hi,-2.85],[.62*hi,-4.25]],c.kilt,.5);for(const x of[-.45,-.1,.25,.55]){const a=U(x*hi,-4),z=U(x*1.3*hi,-2.95);b.line(a[0],a[1],z[0],z[1],c.kilt,1);}}
 if(c.shield){const sc=back.hand,r=c.id==='bastion'?1.1:.72;ell([sc[0]+.45*u,sc[1]-.2*u],r*.72,r,c.shield);ell([sc[0]+.45*u,sc[1]-.2*u],r*.28,r*.32,c.id==='silva'?'goldD':'gold');}
 // Neck and head ------------------------------------------------------
 cap(U(.04,-6.25),neck,.2*(c.muscle?1.3:1),.19,c.skin);
 const hu=u*hk,[hx,hy]=hc,hr=hu*.45,hry=hu*.55;
 if(c.head){paintCreatureHead(b,c,hx,hy,hu,q,tm,wave);
  if(c.band){cap([hx-.42*hu,hy-.25*hu],[hx+.36*hu,hy-.3*hu],.09,.09,c.band);cap([hx-.42*hu,hy-.22*hu],[hx-.95*hu,hy-.05*hu+wave*hu*.4],.07,.04,c.band);}
  if(c.earring)b.px(hx-.3*hu,hy+.32*hu,RAMP[c.earring][5]);
  if(c.circlet){const y=hy-(c.head==='spirit'?.42:.36)*hu;cap([hx-.4*hu,y],[hx+.36*hu,y-.04*hu],.08,.08,c.circlet);for(const dx of[-.28,.02,.3])b.px(hx+dx*hu,y-1,RAMP[c.circlet][5]);}
  if(c.horns){b.cap(hx-.2*hu,hy-.4*hu,hx-.42*hu,hy-.88*hu,.12*hu,.04*hu,c.horns);b.cap(hx+.2*hu,hy-.42*hu,hx+.42*hu,hy-.88*hu,.12*hu,.04*hu,c.horns);}}
 else if(c.helm){paintHelm(b,c,hx,hy,hu,q,P);}
 else{
  b.ell(hx-.12*hu,hy+.08*hu,hr*1.02,hry,c.skin);
  // jaw toward the facing side
  b.poly([[hx-.2*hu,hy+.15*hu],[hx+.42*hu,hy+.12*hu],[hx+.38*hu,hy+.36*hu],[hx+.12*hu,hy+.52*hu],[hx-.2*hu,hy+.45*hu]],c.skin,.5);
  const ear=[hx-.2*hu,hy+.12*hu];b.ell(ear[0],ear[1],.11*hu,.16*hu,c.skin);
  // Face details
  const ey=Math.round(hy+.02*hu),e1=Math.round(hx+.1*hu),e2=Math.round(hx+.33*hu);
  const eye=c.eyes||[40,40,40],dark=mix(eye,INK,.45);
  if(q.hurt){b.px(e1,ey,INK);b.px(e2,ey,INK);b.px(e2,ey-1,INK);b.px(hx+.28*hu,hy+.33*hu,[110,30,40]);}
  else if(!c.foxMask){
   if(c.glowEyes){b.px(e1,ey,eye);b.px(e2,ey,eye);b.px(e2+1,ey,mix(eye,[255,255,255],.4));}
   else{b.px(e1,ey,dark);b.px(e1-1,ey,[235,235,240]);b.px(e2,ey,dark);b.px(e2-1,ey,[240,240,245]);b.px(e2,ey-1,mix(eye,[0,0,0],.15));}
   const brow=c.hair?RAMP[c.hair.mat][1]:INK;b.px(e1-1,ey-2,brow);b.px(e1,ey-2,brow);b.px(e2-1,ey-2,brow);b.px(e2,ey-2,brow);b.px(e2+1,ey-2,brow);
   b.px(hx+.44*hu,hy+.17*hu,RAMP[c.skin][2]);b.px(hx+.4*hu,hy+.22*hu,RAMP[c.skin][1]);
   const mouthOpen=q.atk||q.charge>.4;b.px(hx+.25*hu,hy+.34*hu,mouthOpen?[110,30,40]:RAMP[c.skin][1]);b.px(hx+.33*hu,hy+.34*hu,mouthOpen?[90,20,30]:RAMP[c.skin][1]);}
  if(c.scar){b.px(e2,ey-1,[170,70,70]);b.px(e2,ey+1,[170,70,70]);b.px(e2+1,ey+2,[170,70,70]);}
  if(c.shades&&!q.hurt){for(let x=e1-2;x<=e2+1;x++){b.px(x,ey,[14,12,24]);if(x!==e1+1)b.px(x,ey-1,[14,12,24]);}b.px(e2,ey-1,[190,225,255]);b.px(e1-1,ey-1,[150,190,230]);}
  if(c.earring){b.px(hx-.2*hu,hy+.3*hu,RAMP[c.earring][5]);b.px(hx-.2*hu,hy+.3*hu+1,RAMP[c.earring][3]);}
  if(c.beard){b.poly([[hx-.18*hu,hy+.12*hu],[hx+.42*hu,hy+.26*hu],[hx+.36*hu,hy+.6*hu],[hx+.1*hu,hy+.72*hu],[hx-.22*hu,hy+.5*hu]],c.beard,.5);b.px(hx+.27*hu,hy+.32*hu,[90,40,40]);}
  if(c.mask){b.poly([[hx-.1*hu,hy+.12*hu],[hx+.47*hu,hy+.12*hu],[hx+.42*hu,hy+.4*hu],[hx+.12*hu,hy+.56*hu],[hx-.18*hu,hy+.45*hu]],c.mask,.5);}
  if(c.foxMask){b.poly([[hx-.05*hu,hy-.18*hu],[hx+.5*hu,hy-.1*hu],[hx+.62*hu,hy+.2*hu],[hx+.3*hu,hy+.42*hu],[hx-.05*hu,hy+.32*hu]],'white',.5);b.px(e1,ey,[200,40,40]);b.px(e2,ey,[200,40,40]);b.px(e2+1,ey+1,[200,40,40]);b.px(hx+.58*hu,hy+.2*hu,INK);b.poly([[hx-.05*hu,hy-.25*hu],[hx+.05*hu,hy-.75*hu],[hx+.22*hu,hy-.3*hu]],'white',.6);}
  if(c.goggles){cap([hx-.3*hu,hy-.32*hu],[hx+.45*hu,hy-.32*hu],.13,.13,'black');b.ell(hx+.2*hu,hy-.33*hu,.16*hu,.13*hu,c.goggles);b.ell(hx-.05*hu,hy-.33*hu,.14*hu,.13*hu,c.goggles);}
  paintHair(b,c,hx,hy,hu,q,wave,P);
  if(c.beanie){b.poly([[hx-.64*hu,hy-.1*hu],[hx-.6*hu,hy-.55*hu],[hx-.2*hu,hy-.8*hu],[hx+.3*hu,hy-.72*hu],[hx+.55*hu,hy-.35*hu],[hx+.56*hu,hy-.18*hu]],c.beanie,.6);b.cap(hx-.66*hu,hy-.16*hu,hx+.56*hu,hy-.24*hu,.12*hu,.12*hu,c.beanie);for(let i=0;i<4;i++){const x=hx-.45*hu+i*.28*hu;b.line(x,hy-.3*hu,x+.05*hu,hy-.62*hu,c.beanie,1);}}
  if(c.horns){b.cap(hx-.22*hu,hy-.42*hu,hx-.42*hu,hy-.92*hu,.11*hu,.04*hu,c.horns);b.cap(hx+.22*hu,hy-.45*hu,hx+.45*hu,hy-.9*hu,.11*hu,.04*hu,c.horns);}
  if(c.band){cap([hx-.42*hu,hy-.2*hu],[hx+.4*hu,hy-.26*hu],.09,.09,c.band);cap([hx-.42*hu,hy-.18*hu],[hx-.95*hu,hy-.0*hu+wave*hu*.4],.07,.04,c.band);}
  if(c.circlet){cap([hx-.42*hu,hy-.25*hu],[hx+.4*hu,hy-.3*hu],.07,.07,c.circlet);b.px(hx+.3*hu,hy-.32*hu,[120,220,255]);}
  if(c.hat){b.poly([[hx-1.05*hu,hy-.18*hu],[hx+.1*hu,hy-.95*hu],[hx+1.15*hu,hy-.25*hu],[hx+.1*hu,hy-.4*hu]],c.hat,.55);}
  if(c.hoodCloak){b.poly([[hx-.62*hu,hy+.45*hu],[hx-.6*hu,hy-.4*hu],[hx-.1*hu,hy-.72*hu],[hx+.42*hu,hy-.55*hu],[hx+.52*hu,hy-.15*hu],[hx+.3*hu,hy-.32*hu],[hx-.2*hu,hy-.25*hu],[hx-.3*hu,hy+.5*hu]],c.hoodCloak,.55);}
  if(c.hood||(c.hair&&c.hair.style==='hood')){const hm=c.hood||c.hair.mat;b.poly([[hx-.62*hu,hy+.45*hu],[hx-.6*hu,hy-.4*hu],[hx-.1*hu,hy-.72*hu],[hx+.4*hu,hy-.6*hu],[hx+.5*hu,hy-.25*hu],[hx+.15*hu,hy-.38*hu],[hx-.25*hu,hy-.2*hu],[hx-.32*hu,hy+.5*hu]],hm,.55);}
 }
 if(streamer){const tY=hy-(c.head==='spirit'?1.25:c.head?.85:c.helm?1.05:c.hair&&/spiky|mohawk/.test(c.hair.style)?1.15:.85)*hu;b.cap(hx-.35*hu,tY,hx+.35*hu,tY,1,1,'crown');for(const dx of[-.35,0,.35])b.px(hx+dx*hu,tY-1.5,RAMP.crown[5]);}
 // Front arm and weapon ------------------------------------------------
 const front=armDraw(1,q.sF,q.eF,true);if(b.mk){b.mk.hand=front.hand;delete b.mk.tip;}
 if(c.weapon&&!c.dual&&!(c.weapon==='katana'&&c.sheath&&state!=='attack'))weapon(front.hand,front.ang,c.weapon);
 if(c.dual)weapon(front.hand,front.ang,'dagger');
 if(c.weapon==='katana'&&c.sheath&&state==='attack')weapon(front.hand,front.ang,'katana');
 // Energy -------------------------------------------------------------
 if(q.charge>0&&c.attack==='blast'){const g=U(.1,-4.9),col=c.aura==='gold'?[255,220,90]:[140,230,255];for(let i=0;i<6;i++){const a=i/6*Math.PI*2+tm*4;b.px(g[0]+Math.cos(a)*q.charge*.7*u,g[1]+Math.sin(a)*q.charge*.7*u,col);}}
 if(q.palm&&c.attack==='blast'){const h=front.hand,col=c.aura==='gold'?[[255,240,170],[255,200,60]]:[[220,250,255],[110,210,255]];b.ell(h[0]+.45*u,h[1],.38*u,.38*u,'glow');for(let i=0;i<5;i++)b.px(h[0]+.45*u+Math.cos(i*1.3)*.5*u,h[1]+Math.sin(i*1.3)*.5*u,col[i%2]);}
 if(c.attack==='cast'){const h=front.hand,sp=RAMP[c.spark];
  if(q.palm){let x=h[0]+2,y=h[1];b.ell(h[0]+.2*u,h[1],.32*u,.32*u,'glow');for(let i=0;i<6;i++){const nx=x+2+((i*7+Math.floor(tm*10))%2),ny=y+(((i*5+Math.floor(tm*13))%5)-2)*.9;b.cap(x,y,nx,ny,.7,.7,'glow');b.px(nx,ny+1,sp[3]);x=nx;y=ny;}}
  else{const n=state==='idle'?3:0;for(let i=0;i<n;i++){const a=((Math.floor(tm*20)+i*3)%7)/7*Math.PI*2;b.px(h[0]+Math.cos(a)*.45*u,h[1]+Math.sin(a)*.45*u,sp[5]);}}}
 if(c.aura==='gold'&&state==='attack'){for(let i=0;i<8;i++){const p=U(-.9+((i*.37+tm)%1)*1.9,-7.4+((i*.53)%1)*6.8);b.px(p[0],p[1],[255,225,110]);}}
}
function paintHair(b,c,hx,hy,u,q,wave){if(!c.hair)return;const h=c.hair,m=h.mat;
 const cap=(x1,y1,x2,y2,r1,r2)=>b.cap(x1,y1,x2,y2,r1*u,r2*u,m);
 if(h.style==='bald'){b.px(hx+.05*u,hy-.4*u,RAMP[c.skin][5]);return;}
 if(h.style==='hood')return;
 if(h.style==='spiky'||h.style==='spikyShort'){const k=h.style==='spiky'?1:.65;
  b.poly([[hx-.55*u,hy+.25*u],[hx-.62*u,hy-.25*u],[hx-1.15*u*k,hy-.55*u],[hx-.55*u,hy-.62*u],[hx-.75*u*k,hy-1.05*u*k],[hx-.2*u,hy-.75*u],[hx-.1*u,hy-1.2*u*k],[hx+.15*u,hy-.72*u],[hx+.55*u,hy-1.02*u*k],[hx+.45*u,hy-.5*u],[hx+.72*u,hy-.42*u],[hx+.4*u,hy-.25*u],[hx+.42*u,hy-.08*u],[hx+.18*u,hy-.25*u],[hx-.05*u,hy-.12*u],[hx-.3*u,hy-.18*u],[hx-.32*u,hy+.28*u]],m,.65);
  if(c.id==='volta'){b.line(hx-.2*u,hy-.7*u,hx+.1*u,hy-.95*u,'cyan',4);}return;}
 if(h.style==='slick'){b.poly([[hx-.55*u,hy+.3*u],[hx-.62*u,hy-.3*u],[hx-.25*u,hy-.6*u],[hx+.25*u,hy-.62*u],[hx+.52*u,hy-.38*u],[hx+.15*u,hy-.38*u],[hx-.3*u,hy-.15*u],[hx-.35*u,hy+.32*u],[hx-.75*u,hy+.1*u]],m,.6);return;}
 if(h.style==='mohawk'){b.poly([[hx-.75*u,hy-.1*u],[hx-.5*u,hy-.75*u],[hx-.1*u,hy-1.15*u],[hx+.25*u,hy-.95*u],[hx+.55*u,hy-.95*u],[hx+.35*u,hy-.55*u],[hx-.2*u,hy-.48*u],[hx-.5*u,hy-.2*u]],m,.6);for(let i=0;i<3;i++)b.px(hx-.2*u+i*.15*u,hy-.38*u+i,RAMP[c.skin][1]);return;}
 if(h.style==='topknot'){b.poly([[hx-.52*u,hy+.25*u],[hx-.6*u,hy-.25*u],[hx-.22*u,hy-.55*u],[hx+.3*u,hy-.52*u],[hx+.5*u,hy-.28*u],[hx+.1*u,hy-.32*u],[hx-.28*u,hy-.12*u],[hx-.3*u,hy+.25*u]],m,.6);b.ell(hx-.12*u,hy-.72*u,.2*u,.17*u,m);b.cap(hx-.12*u,hy-.58*u,hx-.12*u,hy-.56*u,.08*u,.08*u,'red');return;}
 if(h.style==='short'){b.poly([[hx-.5*u,hy+.2*u],[hx-.58*u,hy-.25*u],[hx-.2*u,hy-.58*u],[hx+.3*u,hy-.55*u],[hx+.5*u,hy-.3*u],[hx+.38*u,hy-.2*u],[hx+.1*u,hy-.3*u],[hx-.25*u,hy-.12*u],[hx-.3*u,hy+.22*u]],m,.6);return;}
 // long, braid, ponytail share a full cap of hair with a fringe
 b.poly([[hx-.52*u,hy+.5*u],[hx-.62*u,hy-.2*u],[hx-.35*u,hy-.55*u],[hx+.15*u,hy-.62*u],[hx+.5*u,hy-.4*u],[hx+.52*u,hy-.05*u],[hx+.35*u,hy-.25*u],[hx+.22*u,hy-.08*u],[hx+.05*u,hy-.28*u],[hx-.2*u,hy-.18*u],[hx-.3*u,hy+.55*u]],m,.6);
 if(h.style==='ponytail'){cap(hx-.45*u,hy-.4*u,hx-1.05*u,hy+.1*u+wave*u*.3,.17,.12);cap(hx-1.05*u,hy+.1*u+wave*u*.3,hx-1.15*u,hy+.65*u+wave*u*.4,.12,.06);b.ell(hx-.48*u,hy-.38*u,.12*u,.1*u,'red');}
}
function paintHelm(b,c,hx,hy,u,q,P){const m=c.armor||'steel';
 if(c.helm==='horned'){b.cap(hx-.3*u,hy-.35*u,hx-.95*u,hy-.55*u,.14*u,.1*u,'bone');b.cap(hx-.95*u,hy-.55*u,hx-1.05*u,hy-1.05*u,.1*u,.04*u,'bone');}
 b.ell(hx,hy,.5*u,.58*u,m);
 b.poly([[hx-.1*u,hy-.05*u],[hx+.55*u,hy-.05*u],[hx+.52*u,hy+.55*u],[hx-.1*u,hy+.6*u]],m,.55);
 const vy=Math.round(hy+.08*u);for(let x=Math.round(hx-.05*u);x<=hx+.5*u;x++){b.px(x,vy,[10,8,16]);}
 if(!q.hurt){b.px(hx+.12*u,vy,c.eyes);b.px(hx+.38*u,vy,c.eyes);}
 for(let i=1;i<4;i++)b.px(hx+.3*u,vy+i+1,[20,18,30]);
 if(c.helm==='horned'){b.cap(hx+.25*u,hy-.4*u,hx+.85*u,hy-.62*u,.14*u,.1*u,'bone');b.cap(hx+.85*u,hy-.62*u,hx+.95*u,hy-1.1*u,.1*u,.04*u,'bone');b.cap(hx-.3*u,hy-.62*u,hx+.3*u,hy-.62*u,.08*u,.08*u,'crimson');}
 if(c.helm==='tower'){b.cap(hx-.5*u,hy-.55*u,hx+.5*u,hy-.55*u,.1*u,.1*u,'gold');b.cap(hx,hy-.6*u,hx-.1*u,hy-1*u,.1*u,.06*u,'crimson');b.cap(hx-.1*u,hy-1*u,hx-.5*u,hy-.85*u,.06*u,.03*u,'crimson');}
}

function paintCreatureHead(b,c,hx,hy,u,q,tm,wave){const sk=c.skin,eye=c.eyes,hurt=q.hurt;
 if(c.head==='wolf'){b.ell(hx-.1*u,hy,.46*u,.5*u,sk);b.cap(hx+.15*u,hy+.12*u,hx+.78*u,hy+.26*u,.24*u,.15*u,sk);b.cap(hx+.2*u,hy+.32*u,hx+.66*u,hy+.36*u,.13*u,.09*u,c.belly||sk);
  b.poly([[hx-.42*u,hy-.2*u],[hx-.38*u,hy-.95*u],[hx-.05*u,hy-.38*u]],sk,.5);b.poly([[hx-.02*u,hy-.32*u],[hx+.12*u,hy-.92*u],[hx+.3*u,hy-.3*u]],sk,.5);b.px(hx+.1*u,hy-.55*u,[200,140,150]);
  b.px(hx+.85*u,hy+.2*u,INK);b.px(hx+.82*u,hy+.17*u,INK);const ey=Math.round(hy-.04*u);if(hurt){b.px(hx+.3*u,ey,INK);}else{b.px(hx+.3*u,ey,eye);b.px(hx+.3*u+1,ey,mix(eye,[255,255,255],.5));}
  if(q.atk){b.px(hx+.5*u,hy+.42*u,[240,240,230]);b.px(hx+.7*u,hy+.4*u,[240,240,230]);b.px(hx+.6*u,hy+.4*u,[120,30,40]);}
  for(let i=0;i<4;i++)b.px(hx-.45*u-i,hy+.25*u+i*1.2,RAMP[sk][1]);return;}
 if(c.head==='crow'){b.ell(hx-.08*u,hy,.46*u,.52*u,sk);b.poly([[hx+.25*u,hy-.08*u],[hx+1.05*u,hy+.12*u],[hx+.28*u,hy+.32*u]],c.beak,.4);b.px(hx+.5*u,hy+.12*u,RAMP[c.beak][1]);
  for(let i=0;i<3;i++)b.cap(hx-.3*u,hy-.35*u+i*.2*u,hx-.95*u-i*.08*u+wave*u*.3,hy-.6*u+i*.32*u,.1*u,.04*u,sk);
  const ey=Math.round(hy-.08*u);if(hurt){b.px(hx+.22*u,ey,INK);}else{b.px(hx+.2*u,ey,eye);b.px(hx+.2*u+1,ey,mix(eye,[255,255,255],.5));b.px(hx+.2*u-1,ey-1,INK);b.px(hx+.2*u+1,ey-1,INK);}return;}
 if(c.head==='golem'){b.ell(hx-.05*u,hy+.1*u,.52*u,.5*u,sk);b.cap(hx-.35*u,hy-.22*u,hx+.48*u,hy-.18*u,.13*u,.1*u,sk);const ey=Math.round(hy+.05*u);for(let x=Math.round(hx+.0*u);x<=hx+.45*u;x++)b.px(x,ey,[30,20,20]);
  if(!hurt){b.px(hx+.12*u,ey,eye);b.px(hx+.36*u,ey,eye);b.px(hx+.37*u,ey-1,mix(eye,[255,255,255],.4));}b.line(hx-.3*u,hy+.1*u,hx-.1*u,hy+.45*u,'ember',4);return;}
 if(c.head==='spirit'){b.ell(hx-.08*u,hy,.44*u,.54*u,sk);b.poly([[hx-.05*u,hy-.4*u],[hx+.5*u,hy-.3*u],[hx+.52*u,hy+.25*u],[hx+.2*u,hy+.55*u],[hx-.05*u,hy+.4*u]],'bone',.5);
  const ey=Math.round(hy-.05*u);for(const ex of[.12,.36]){b.px(hx+ex*u,ey,hurt?INK:eye);b.px(hx+ex*u,ey+1,hurt?INK:mix(eye,INK,.3));}b.px(hx+.28*u,hy+.3*u,[60,40,30]);
  const ant=(s)=>{const x0=hx+(s<0?-.25:.15)*u,y0=hy-.42*u,x1=x0+s*.45*u,y1=y0-.75*u;b.cap(x0,y0,x1,y1,.08*u,.06*u,c.antler);b.cap(x0+s*.2*u,y0-.35*u,x0+s*.55*u,y0-.45*u,.06*u,.04*u,c.antler);b.cap(x1,y1,x1+s*.3*u,y1-.2*u,.05*u,.03*u,c.antler);b.cap(x1,y1,x1-s*.05*u,y1-.35*u,.05*u,.03*u,c.antler);};
  ant(-1);ant(1);for(let i=0;i<3;i++){const t=(tm*2+i*.33)%1;b.px(hx+(-.6+i*.5)*u,hy-(.5+t*1.2)*u,mix(eye,[255,255,255],.3));}return;}
}
// Small four-legged storm lizard for the Rayo class.
function paintLizard(b,c,q,state,tm,P){const u=c.h/3.2,G=FEET,L=(x,y)=>[CX+x*u,G+y*u],sk=c.skin,st=c.stripe;
 const p=q.p||0,run=state==='run',atk=state==='attack',hurt=state==='hurt',idle=state==='idle';
 const S=Math.sin(p*Math.PI*2);const lunge=atk?(p<.3?-.25*(p/.3):p<.62?.55:.55*(1-(p-.62)/.38)):0;const bob=run?-Math.abs(S)*.12:idle?S*.04:hurt?.1:0;
 const bx=lunge-(hurt?.35:0),by=-1.45+bob,tilt=hurt?-.25:atk&&p>=.3&&p<.62?.08:0;
 const B=(x,y)=>{const cs=Math.cos(tilt),sn=Math.sin(tilt);return L(bx+x*cs-y*sn,by+x*sn+y*cs);};
 // tail
 const sw=Math.sin(tm*5)*.25;const t0=B(-.9,-.05),t1=B(-1.7,.1+sw*.4),t2=B(-2.35,-.35+sw),t3=B(-2.6,-.95+sw*.8);
 b.cap(t0[0],t0[1],t1[0],t1[1],.36*u,.26*u,sk);b.cap(t1[0],t1[1],t2[0],t2[1],.26*u,.16*u,sk);b.cap(t2[0],t2[1],t3[0],t3[1],.16*u,.08*u,sk);
 b.ell(t3[0],t3[1],.2*u,.2*u,'glow');
 const leg=(x,ph,far)=>{const sw=run?Math.sin((p+ph)*Math.PI*2)*.9:atk?.25:0,h=B(x,.15),lift=run&&Math.cos((p+ph)*Math.PI*2)>0?Math.cos((p+ph)*Math.PI*2)*.35*u:0,kn=[h[0]+Math.sin(sw)*.42*u+.1*u,h[1]+.45*u-lift*.5],ft=[kn[0]+Math.sin(sw)*.5*u,G-.02*u-lift];
  b.cap(h[0],h[1],kn[0],kn[1],.2*u,.15*u,far?c.dark:sk);b.cap(kn[0],kn[1],ft[0],ft[1],.14*u,.11*u,far?c.dark:sk);b.cap(ft[0],ft[1],ft[0]+.25*u,ft[1],.1*u,.08*u,far?c.dark:sk);};
 leg(-.55,.5,1);leg(.55,0,1);
 // body
 const c0=B(-.95,0),c1=B(.75,-.1);b.cap(c0[0],c0[1],c1[0],c1[1],.48*u,.42*u,sk);
 const bl=B(-.1,.25),bl2=B(.6,.18);b.cap(bl[0],bl[1],bl2[0],bl2[1],.22*u,.2*u,c.belly);
 // zigzag stripe along the back
 let prev=null;for(let i=0;i<=6;i++){const pt=B(-1.4+i*.35,-.42+(i%2?-.08:.08));if(prev)b.line(prev[0],prev[1],pt[0],pt[1],st,5);prev=pt;}
 // crest spikes
 for(let i=0;i<4;i++){const a=B(-.5+i*.35,-.44),z=B(-.62+i*.35,-.78-(i===1?.12:0));b.cap(a[0],a[1],z[0],z[1],.08*u,.03*u,st);}
 if(c.saddle){const a=B(-.75,-.36),z=B(.35,-.4);b.cap(a[0],a[1],z[0],z[1],.24*u,.24*u,c.saddle);for(let i=0;i<4;i++){const t=B(-.7+i*.32,-.12);b.px(t[0],t[1]+1,RAMP.gold[4]);}}
 leg(-.45,0,0);leg(.7,.5,0);
 // head
 const nk=B(.95,-.35),hd=B(1.35,-.55+(idle?S*.03:0));b.cap(c1[0],c1[1],nk[0],nk[1],.38*u,.3*u,sk);if(c.collar){const k0=B(.82,-.62),k1=B(.92,-.05);b.cap(k0[0],k0[1],k1[0],k1[1],.12*u,.12*u,c.collar);const g=B(.98,-.1);b.px(g[0],g[1],RAMP.gold[5]);}b.ell(hd[0],hd[1],.42*u,.34*u,sk);
 const sn=[hd[0]+.55*u,hd[1]+.1*u];b.cap(hd[0]+.1*u,hd[1]+.05*u,sn[0],sn[1],.26*u,.17*u,sk);
 const fr=[hd[0]-.25*u,hd[1]-.25*u];b.cap(fr[0],fr[1],fr[0]-.55*u,fr[1]-.4*u,.12*u,.05*u,st);b.cap(fr[0],fr[1]+.15*u,fr[0]-.6*u,fr[1]-.05*u,.1*u,.04*u,st);
 const ey=Math.round(hd[1]-.1*u),ex=Math.round(hd[0]+.15*u);
 if(hurt){b.px(ex,ey,INK);b.px(ex+1,ey+1,INK);b.px(ex-1,ey+1,INK);}else{b.px(ex,ey,[255,240,120]);b.px(ex+1,ey,INK);b.px(ex,ey-1,INK);}
 b.px(sn[0]+.2*u,sn[1]-.05*u,INK);if(c.horn){b.cap(sn[0]-.05*u,sn[1]-.15*u,sn[0]+.1*u,sn[1]-.55*u,.1*u,.03*u,c.horn);}
 if(atk&&p>=.3&&p<.62){b.px(sn[0]-.1*u,sn[1]+.18*u,[110,30,40]);let x=sn[0]+.3*u,y=sn[1];for(let i=0;i<10;i++){const nx=x+2.2,ny=y+(((i*5+Math.floor(tm*13))%5)-2)*.9;b.cap(x,y,nx,ny,.8,.8,'glow');x=nx;y=ny;}}
 if(idle||run){for(let i=0;i<2;i++){const a=((Math.floor(tm*20)+i*4)%9)/9*Math.PI*2;b.px(c0[0]+.6*u+Math.cos(a)*.7*u,c0[1]+Math.sin(a)*.6*u,RAMP[st][5]);}}
 if(P&&P.streamer){b.cap(hd[0]-.25*u,hd[1]-.55*u,hd[0]+.25*u,hd[1]-.55*u,1,1,'crown');for(const dx of[-.25,0,.25])b.px(hd[0]+dx*u,hd[1]-.55*u-1.5,RAMP.crown[5]);}
}

// v0.91 · Hit trail: on the impact frames the weapon tip, fist or foot leaves a
// streak in the class color from the wind-up to the hit, drawn behind the body.
// It replaces the white arc the game used to draw over every swing.
const SMEAR_HUE={kame:190,ninja:272,titan:352,trueno:48,esmeralda:150};
function DryBuf(){this.tx=0;this.ty=0;this.k=0;this.bb=[1e9,-1e9,1e9,-1e9];this.mk={};}
for(const f of['put','ell','cap','poly','px','line'])DryBuf.prototype[f]=function(){};
function limbMarks(c,cls,q,streamer,ramps){const d=new DryBuf();paint(d,c,cls,q,'attack',0,streamer,ramps);return d.mk;}
function smear(b,c,cls,st,fr,n,streamer,ramps){
 if(st!=='attack'&&!MOVE_STATES.includes(st))return;const p=fr/n;if(p<.32||p>=.62)return;
 const q1=pose(c.attack,st,p),q0={...pose(c.attack,st,.31)};if(GROUND_FIX.includes(st)){q1.gnd=1;q0.gnd=1;}const mark=q1.sm||(c.weapon||c.dual?'tip':'hand'),pts=[],N=7;
 // Upward hits sweep up from the front, so their streak starts low.
 if(/Up/.test(st)){q0.sF=Math.min(q0.sF,st.endsWith('F')?.9:1.1);if(q0.both)q0.sB=q0.sF-.1;}
 for(let i=0;i<=N;i++){const t=i/N,q={...q1};for(const f in q0)if(typeof q0[f]==='number'&&f!=='palm'&&f!=='both'&&f!=='atk'&&f!=='charge')q[f]=q0[f]+((typeof q1[f]==='number'?q1[f]:0)-q0[f])*t;
  const m=limbMarks(c,cls,q,streamer,ramps),pt=m[mark]||m.hand;if(pt)pts.push([Math.max(6,Math.min(W-7,pt[0])),Math.max(6,Math.min(H-7,pt[1]))]);}
 if(pts.length<2)return;
 ramps.smear=st==='hit3'?RAMP.glow:ramp(SMEAR_HUE[cls]||200,.85,.62);
 const from=p<.45?1:Math.floor(pts.length*.45);
 for(let i=from;i<pts.length;i++){const a=pts[i-1],z=pts[i],k0=(i-1)/(pts.length-1),k1=i/(pts.length-1);b.cap(a[0],a[1],z[0],z[1],.5+k0*2.4,.5+k1*2.4,'smear');}}
function character(cls,skin,look=0){const list=CHARS[cls]||CHARS.kame,base=list[((Math.floor(Number(skin)||0)%4)+4)%4],k=Math.floor(Number(look)||0),v=k>0&&LOOKS[base.id]?LOOKS[base.id][(k-1)%LOOKS[base.id].length]:null;return v?Object.assign({},base,v):base;}
function build(cls,skin=0,state='idle',frame=0,facing=1,streamer=false,look=0){
 const c=character(cls,skin,look),st=FRAMES[state]?state:'idle',n=FRAMES[st],fr=((Math.floor(frame)%n)+n)%n;
 const ramps=Object.assign({},RAMP);
 ramps.glow=c.spark?ramp(MAT[c.spark][0],.95,.7):c.aura==='gold'?RAMP.glow:ramp(195,.9,.72);
 if(streamer){const acc=c.belt||c.top;if(acc)ramps[acc]=RAMP.crown;}
 let b=draw(0,0);
 // v0.80 · Poses that fly or lie down are moved whole to fit inside the sprite box.
 if(FIT_STATES.includes(st)){const[x0,x1,y0,y1]=b.bb,tx=x0<2?2-x0:x1>W-3?W-3-x1:0,ty=y1>H-3?H-3-y1:y0<2?2-y0:0;if(tx||ty)b=draw(tx,ty);}
 // v1.07 · A tall fighter or a long weapon that pokes out of the box on a drawing is pulled in a little.
 if(!c.creature){let sq=0;const out=()=>{const[x0,x1,y0]=b.bb;return x0<2||x1>W-3||y0<2;};while(out()&&sq<12)b=draw(b.tx,b.ty,++sq);}
 return b.pixels(facing<0,ramps);
 function draw(tx,ty,sq=0){const q=pose(c.attack,st,fr/n),b=new Buf(facing<0?.6:-.6);b.tx=tx;b.ty=ty;if(sq){if(c.weapon)q.wpn=(q.wpn||0)-.2*sq;if(sq>2){const g=1-.08*(sq-2);for(const f of ['bob','lean','tF','kF','tB','kB','sF','eF','sB','eB','head'])if(typeof q[f]==='number')q[f]=REST[f]+(q[f]-REST[f])*g;}}if(GROUND_FIX.includes(st))q.gnd=1;
 if(!c.creature)smear(b,c,cls,st,fr,n,streamer,ramps);
 if(c.creature==='lizard')paintLizard(b,c,Object.assign(q,{p:fr/n}),({guard:'idle',dash:'run',dizzy:'hurt',hit2:'attack',hit3:'attack',hitUp:'attack',hitDown:'attack',hitUpF:'attack',hitDownF:'attack',airF:'attack',airN:'attack',airUp:'attack',airDown:'attack',airUpF:'attack',airDownF:'attack',airBack:'attack',airUpB:'attack',airDownB:'attack',hang:'hurt',climb:'run',jump:'run',fall:'run',land:'idle',turn:'idle',launched:'hurt',down:'hurt',getup:'idle'})[st]||(COMBO_STATES.includes(st)?'attack':st),fr*.13,{streamer});
 else{if(c.id==='roca'){q.sF=Math.max(-.2,Math.min(q.sF,1.45));q.sB=Math.max(-.3,Math.min(q.sB,1.4));}const pst=MOVE_STATES.includes(st)?'attack':st;if(c.id==='ulf'&&st==='attack'){q.wpn=Math.min(q.wpn,-1.5);}if(c.id==='seki'&&pst==='attack'){q.sF=Math.min(q.sF,2.5);}paint(b,c,cls,q,pst,fr*.13,streamer,ramps);}
 return b;}}

    return{W,H,CX,FEET,FRAMES,CHARS,LOOKS,character,build,comboMove};
    })();
    const PX_W=PxArt.W,PX_H=PxArt.H,PX_CX=PxArt.CX,PX_FEET=PxArt.FEET,PX_ART_HEIGHT=74;
    const PX_FRAMES=PxArt.FRAMES,PX_CLASSES=Object.freeze(['kame','ninja','titan','trueno','esmeralda']),PX_SKIN_COUNT=4;
    function pixelFighterKind(archetype){return PX_CLASSES.includes(archetype)?archetype:'kame';}
    function pxSkinIndex(skin){return((Math.floor(Number(skin)||0)%PX_SKIN_COUNT)+PX_SKIN_COUNT)%PX_SKIN_COUNT;}
    // v0.63 · Each fighter has 4 outfits (looks 1-4) besides its classic one (look 0).
    const PX_LOOK_COUNT=4;
    function pxLookIndex(look){const n=Math.floor(Number(look)||0);return n>=1&&n<=PX_LOOK_COUNT?n:0;}
    // Pure: returns the RGBA pixels of one frame (112×128). Used by the cache and the tests.
    function buildPixelFighter(archetype,state='idle',frame=0,facing=1,streamer=false,skin=0,look=0){
        return PxArt.build(pixelFighterKind(archetype),pxSkinIndex(skin),state,frame,facing<0?-1:1,!!streamer,pxLookIndex(look));
    }
    // v1.07 · Which strike a fighter draws on hit `step` of a combo of `last` hits.
    function pixelFighterCombo(archetype,skin=0,step=1,last=3,run=0){return PxArt.comboMove(pixelFighterKind(archetype),pxSkinIndex(skin),step,last,run);}
    function pixelFighterSkins(archetype){return PxArt.CHARS[pixelFighterKind(archetype)].map(c=>c.name);}
    // Outfit names of one fighter: index 0 is the classic look, 1-4 the outfits.
    function pixelFighterLooks(archetype,skin=0){const c=PxArt.CHARS[pixelFighterKind(archetype)][pxSkinIndex(skin)];return [c.name,...(PxArt.LOOKS[c.id]||[]).map(v=>v.n)];}
    const pixelFighterCache=new Map(),MAX_PIXEL_FIGHTER_FRAMES=2400;
    function pixelFighterSprite(archetype,state='idle',frame=0,facing=1,streamer=false,skin=0,look=0){
        const type=pixelFighterKind(archetype),st=PX_FRAMES[state]?state:'idle',count=PX_FRAMES[st],fr=((Math.floor(frame)%count)+count)%count,f=facing<0?-1:1;
        const sk=pxSkinIndex(skin),lk=pxLookIndex(look);
        const key=`${type}|${st}|${fr}|${f}|${streamer?1:0}|${sk}|${lk}`;
        // v1.07 · A sprite in use moves to the back of the line, so the cache drops the ones nobody draws any more.
        let sprite=pixelFighterCache.get(key);if(sprite){pixelFighterCache.delete(key);pixelFighterCache.set(key,sprite);return sprite;}
        if(typeof document==='undefined'||!document.createElement)return null;
        sprite=document.createElement('canvas');sprite.width=PX_W;sprite.height=PX_H;
        const g=sprite.getContext('2d');if(!g)return null;
        // v1.13 · The same drawing facing the other way is mirrored, not painted again: many looks at once stay cheap.
        const twin=pixelFighterCache.get(`${type}|${st}|${fr}|${-f}|${streamer?1:0}|${sk}|${lk}`);
        if(twin){g.translate(PX_W,0);g.scale(-1,1);g.drawImage(twin,0,0);g.setTransform(1,0,0,1,0,0);}
        else{const data=g.createImageData(PX_W,PX_H);data.data.set(buildPixelFighter(type,st,fr,f,streamer,sk,lk));g.putImageData(data,0,0);}
        pixelFighterCache.set(key,sprite);
        if(pixelFighterCache.size>MAX_PIXEL_FIGHTER_FRAMES)pixelFighterCache.delete(pixelFighterCache.keys().next().value);
        return sprite;
    }
    // Feet stand on (x,y). A fighter of average build is 74 art pixels tall and
    // keeps the height the old round fighters used: 3 radii, so r=17.5 gives
    // about 0.71 world units per pixel. Taller or shorter builds keep their size.
    function pixelFighterScale(r=17.5){return r*3/PX_ART_HEIGHT;}
    function drawPixelFighter(ctx,{x=0,y=0,r=17.5,archetype='kame',state='idle',frame=0,facing=1,streamer=false,skin=0,look=0}={}){
        const sprite=pixelFighterSprite(archetype,state,frame,facing,streamer,skin,look);if(!sprite)return false;
        const s=pixelFighterScale(r),smoothing=ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(sprite,x-PX_CX*s,y-PX_FEET*s,PX_W*s,PX_H*s);
        ctx.imageSmoothingEnabled=smoothing;
        return true;
    }
    // Highest painted row of each fighter (class and skin) while standing and
    // running, with the streamer crown (test/pixel-fighters.test.mjs re-measures
    // it). Labels sit above this line so a name never covers a head, and they do
    // not jump when a weapon swings up during an attack.
const PX_TOP_ROW=Object.freeze({"kame":[41,46,56,39],"ninja":[45,44,26,35],"titan":[27,35,28,25],"trueno":[51,38,37,86],"esmeralda":[34,27,38,19]});
    // Same line for each outfit (looks 1-4) of each fighter.
    const PX_LOOK_TOP_ROW=Object.freeze({"kame":[[41,41,41,41],[46,46,46,46],[56,56,56,56],[39,39,39,39]],"ninja":[[45,45,45,45],[44,44,44,44],[26,26,26,26],[35,35,35,35]],"titan":[[27,27,25,27],[35,35,35,35],[28,28,28,28],[25,25,25,25]],"trueno":[[51,51,51,51],[38,38,38,38],[37,37,37,37],[86,86,86,86]],"esmeralda":[[34,34,34,34],[27,27,27,27],[38,38,38,38],[19,19,19,19]]});
    function pixelFighterHeadroom(archetype,r=17.5,skin=0,look=0){const lk=pxLookIndex(look),k=pixelFighterKind(archetype),sk=pxSkinIndex(skin);return (PX_FEET-(lk?PX_LOOK_TOP_ROW[k][sk][lk-1]:PX_TOP_ROW[k][sk]))*pixelFighterScale(r);}
    const PIXEL_FIGHTER=Object.freeze({width:PX_W,height:PX_H,centerX:PX_CX,feetY:PX_FEET,artHeight:PX_ART_HEIGHT,frames:PX_FRAMES,topRow:PX_TOP_ROW,lookTopRow:PX_LOOK_TOP_ROW,lookCount:PX_LOOK_COUNT});
    // --- v0.57 · Pixel scenery: backdrops, floating stone stage, ledges, round floor ---
    const PxScene=(function(){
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
    })();
    const pxSceneCache=new Map();
    function pxSceneCanvas(doc,key,make){
        let canvas=pxSceneCache.get(key);if(canvas)return canvas;
        const img=make();canvas=doc.createElement('canvas');canvas.width=img.w;canvas.height=img.h;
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

    root.ArenaRender=Object.freeze({paintPixelBackdrop,paintPixelStage,paintPixelLedge,paintPixelArenaFloor,PIXEL_SCENERY,pixelFighterSkins,pixelFighterLooks,pixelFighterCombo,PIXEL_SKIN_COUNT:PX_SKIN_COUNT,PIXEL_LOOK_COUNT:PX_LOOK_COUNT,drawPixelFighter,pixelFighterHeadroom,pixelFighterSprite,buildPixelFighter,pixelFighterScale,PIXEL_FIGHTER,drawFighterArt,FIGHTER_ART_EXTENT,shade,intersects,effectVisible,drawSpecialEffects,pixelArc,pixelDisc,pixelShadow,pixelCorners,pixelFloorMark,pixelPedestal,pixelFocusFrame,pixelShieldPlates,pixelImmunity,pixelStatusFx,FX_PAL,reserveParticleSlots,drawParticles,paintCachedViewport,createDiagnostics,budgets});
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
            const hit=new Uint8Array(S*S);for(let y=0;y<S;y++)for(let x=0;x<S;x++)if(inside(x,y))hit[y*S+x]=1;
            const at=(x,y)=>x>=0&&y>=0&&x<S&&y<S&&hit[y*S+x];
            for(let y=0;y<S;y++)for(let x=0;x<S;x++){if(at(x,y))put(x,y,shade(ramp,light(x,y),x,y));else if(line&&(at(x-1,y)||at(x+1,y)||at(x,y-1)||at(x,y+1)))put(x,y,line);}
        };
        const oval=(cx,cy,rx,ry)=>(x,y)=>((x-cx)/rx)**2+((y-cy)/ry)**2<=1;
        const ball=(cx,cy,rx,ry,k=1)=>(x,y)=>.62-k*(((x-cx)/rx)*.34+((y-cy)/ry)*.42);
        const poly=points=>(x,y)=>{let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [a,b]=points[i],[c,d]=points[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;}return inside;};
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
        const discs=(x,y)=>oval(25,34+lift,12.5,13.5)(x,y)||oval(47,34+lift,12.5,13.5)(x,y)||oval(36,43+lift,9,8)(x,y);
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
        shape((x,y)=>x>=55&&x<=59&&y>=hy+8,STEEL,(x,y)=>.8-(x-55)/6);
        shape((x,y)=>oval(57,hy-4,7.2,7.5)(x,y)||(Math.abs(x-57)<=7.2&&y>=hy-4&&y<=hy+4)||oval(57,hy+4,7.2,5.5)(x,y),STEEL,(x,y)=>.98-(x-50)/15-((y-hy+20)%3<1?.42:0));
        shape((x,y)=>Math.abs(x-57)<=7.6&&y>=hy-2&&y<=hy,GOLD,(x,y)=>.95-(x-50)/18);
        shape(poly([[36,74],[39,67],[47,63],[59,63],[64,67],[60,71],[60,74]]),FEATHER,(x,y)=>.82-(y-59)/18-(x-36)/60);
        for(const [x,y] of [[48,66],[53,66],[58,66],[46,70],[51,70],[56,70]]){put(x,y,'#3b2417');put(x,y+1,'#3b2417');}
        if(mouth===2)for(const [x,y,l] of [[66,hy-10,4],[67,hy,4],[66,hy+9,4]])for(let i=0;i<l;i++)put(x+i,y+(y<hy?-i*.6:y>hy?i*.6:0),'#ffe98f');
        for(let y=0;y<S;y++)for(let x=0;x<S;x++){const c=cells[y*S+x];if(c){g.fillStyle=c;g.fillRect(x,y,1,1);}}
        narratorDrawings.set(id,canvas);return canvas;
    }
    root.ArenaNarratorArt=Object.freeze({SIZE:NARRATOR_SIZE,draw:narratorPortrait});
    root.ArenaFx=Object.freeze({KINDS:Object.freeze(Object.keys(FX)),FX_FOR_ICON,spawn:fxSpawn,step:fxStep,draw:fxDraw,MAX:FX_MAX});
})(globalThis);
