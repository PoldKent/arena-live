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
        case 'bladeSpin': return intersects(bounds,x,y,(effect.reach||120)+30);
        case 'katanaWave': return intersects(bounds,x,y,95);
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
        const host = ef.type === 'spinOrb' || ef.type === 'bladeSpin'
            ? (actorIndex?.get(ef.fighterId) || actors.find(f => f.id === ef.fighterId))
            : null;
        const spin = ef.type === 'bladeSpin', flown = ef.type === 'katanaWave' ? (ef.maxTimer - ef.timer) * ef.speed : 0;
        const fx = host ? host.x + (spin ? 0 : host.facing * 20) : ef.x + (ef.dirY ? 0 : (ef.dir || 0) * flown);
        const fy = host ? host.y - (host.z || 0) + (host.fallDrop || 0) : ef.y + (ef.dirY || 0) * flown;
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

        } else if (ef.type === 'katanaWave') {
            // v1.20 · Bushido: the cut leaves the katana as a crescent of light that flies forward,
            // with thin speed cuts behind it. Its position comes from its age, so it needs no update.
            const u = 4, rad = 46, fade = Math.ceil(Math.min(1, progress * 3) * 4) / 4;
            const ux = ef.dirY ? 0 : ef.dir, uy = ef.dirY || 0;
            targetCtx.globalAlpha = fade;
            const layers = [[2, ARCADE_INK, 3], [0, FX_PAL.ember, 0], [0, FX_PAL.gold, -5], [0, FX_PAL.pale, -10]];
            for (const [grow, color, inset] of busy ? [layers[0], layers[2], layers[3]] : layers) {
                targetCtx.fillStyle = color;
                for (let v = -rad; v <= rad; v += u) {
                    // A crescent: the front is a wide arc and the back a flatter one, so both ends are sharp.
                    const t = v / rad, arc = Math.sqrt(1 - t * t), front = arc * 44 + inset * .6, back = arc * 24 + (1 - arc) * 4 - (inset > 0 ? inset : -inset * .2);
                    if (front <= back) continue;
                    const a = Math.round(back / u) * u - grow, w = Math.max(u, Math.round((front - back) / u) * u) + grow * 2;
                    if (ux) targetCtx.fillRect(Math.round(ux > 0 ? fx + a : fx - a - w), Math.round(fy + v - u / 2) - grow, w, u + grow * 2);
                    else targetCtx.fillRect(Math.round(fx + v - u / 2) - grow, Math.round(uy > 0 ? fy + a : fy - a - w), u + grow * 2, w);
                }
            }
            if (!busy) for (let k = 0; k < 4; k++) {
                const off = (k - 1.5) * 20, len = Math.min(flown, 26 + (k % 2) * 22), gap = 8 + (k % 3) * 6;
                if (len < 6) continue;
                targetCtx.fillStyle = k % 2 ? FX_PAL.gold : FX_PAL.pale;
                if (ux) targetCtx.fillRect(Math.round(ux > 0 ? fx - gap - len : fx + gap), Math.round(fy + off), Math.round(len), 3);
                else targetCtx.fillRect(Math.round(fx + off), Math.round(uy > 0 ? fy - gap - len : fy + gap), 3, Math.round(len));
            }
            targetCtx.globalAlpha = 1;

        } else if (spin) {
            // v1.20 · Guardián: the sword draws a flat ring around the body, two laps and a bit (760°).
            // The blade is the bright head of the ring and the trail behind it fades in blocks.
            const total = 760 / 180 * Math.PI, turned = (1 - progress) * total, reach = ef.reach || 120, rx = reach * .92, ry = reach * .27;
            const side = host && host.facing < 0 ? -1 : 1, steps = busy ? 20 : 60, tail = Math.min(turned, Math.PI * 1.55), cy = fy + 2;
            targetCtx.globalAlpha = Math.ceil(Math.min(1, progress * 5) * 4) / 4;
            for (const pass of [0, 1]) for (let k = steps; k >= 0; k--) {
                const a = side * (turned - tail * k / steps), near = 1 - k / steps, size = Math.round((3 + near * 7) / 2) * 2;
                const x = Math.round(fx + Math.cos(a) * rx * side), y = Math.round(cy + Math.sin(a) * side * ry);
                if (!pass) { targetCtx.fillStyle = ARCADE_INK; targetCtx.fillRect(x - size / 2 - 2, y - size / 2 - 2, size + 4, size + 4); }
                else { targetCtx.fillStyle = near > .8 ? FX_PAL.pale : near > .45 ? '#bfe3ff' : FX_PAL.teal; targetCtx.fillRect(x - size / 2, y - size / 2, size, size); }
            }
            if (!busy) for (let k = 0; k < 5; k++) { // sparks thrown out by the blade
                const a = side * (turned - k * .32), d = 1.12 + (k % 3) * .06;
                targetCtx.fillStyle = k % 2 ? FX_PAL.gold : FX_PAL.pale;
                targetCtx.fillRect(Math.round(fx + Math.cos(a) * rx * d * side) - 2, Math.round(cy + Math.sin(a) * side * ry * d - k * 3) - 2, 4, 4);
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
            }else if(archetype==='bushido'){ // topknot
                ctx.beginPath();ctx.ellipse(-r*.1*f,-r*1.12,r*.2,r*.26,0,0,Math.PI*2);ctx.fillStyle=hurt?'#fff':'#141832';ctx.fill();line(2);
            }else if(archetype==='guardian'){ // helmet crest
                ctx.beginPath();ctx.moveTo(-r*.55,-r*.78);ctx.quadraticCurveTo(0,-r*1.5,r*.55,-r*.78);ctx.closePath();ctx.fillStyle=hurt?'#fff':'#cbd5e1';ctx.fill();line(2);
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
    // v1.20 · Twenty-eight original fighters, four per class, drawn from a posed
    // skeleton with long legs and small heads (the "Alto" shape), each with its
    // own build. The fourth fighter of every class is a creature or a legend
    // (wolf, crow, stone giant, storm lizard, forest spirit, oni, lion knight).
    // Every frame is painted once into a 160×148 sprite with flat tones, a cool
    // rim light, a dark outline and motion smears, and then cached, so a
    // broadcast with 128 fighters only copies images. Original designs: they
    // evoke genres without copying any existing character.
    const PxArt=(function(){

// v1.20 · New figure for the whole cast: a tall, long-legged body ("Alto") posed as a real 3D skeleton
// (x forward, y up, z to the fighter's right) and painted in pixels with a depth buffer, so a body can
// turn, spin and lunge instead of only stretching. Five flat tones per material and one ink outline.
const W=160,H=148,CX=74,FEET=136,PI=Math.PI,TAU=PI*2;
const FRAMES=Object.freeze({idle:12,run:12,attack:12,hurt:9,guard:4,dash:4,dizzy:8,hit2:12,hit3:12,hitUp:12,hitDown:12,jump:6,fall:4,land:3,turn:3,launched:6,down:3,getup:5,
 k0:12,k1:12,k2:12,k3:12,k4:12,k5:12,k6:12,k7:12,k8:12,k9:12,k10:12,k11:12,k12:12,k13:12,
 hitUpF:12,hitDownF:12,airF:12,airN:12,airUp:12,airDown:12,airUpF:12,airDownF:12,airBack:12,airUpB:12,airDownB:12,hang:4,climb:6,power:24});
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
const isFx=m=>m==='fx'||m==='fx2';
class Buf{constructor(lx){const n=W*H;this.z=new Float32Array(n).fill(-1e9);this.m=new Array(n).fill(null);this.t=new Uint8Array(n);this.g=new Int16Array(n);this.o=new Array(n).fill(null);this.grp=0;this.bb=[1e9,-1e9,1e9,-1e9];this.L=norm([lx,.78,.55]);}
 set(x,y,z,mt,nx,ny,nz,flat){x+=this.tx||0;y+=this.ty||0;const B=this.bb;if(isFx(mt)){if(x<2||y<2||x>W-3||y>H-3)return;}else{if(x<B[0])B[0]=x;if(x>B[1])B[1]=x;if(y<B[2])B[2]=y;if(y>B[3])B[3]=y;}if(x<0||y<0||x>=W||y>=H)return;const i=y*W+x;if(z<=this.z[i])return;this.z[i]=z;this.m[i]=mt;this.g[i]=this.grp;this.o[i]=null;const L=this.L,d=nx*L[0]+ny*L[1]+nz*L[2];
  let t=d>.72?3:d>.12?2:1;if(METAL[mt]){const r=2*d*nz-L[2];t=r>.86?4:d>.6?3:d>.18?2:1;}this.t[i]=flat==null?t:flat;}
 // Capsule between two projected points [x,y,z] in pixels (y goes down).
 cap(a,b,r1,r2,mt){r1=Math.max(.55,r1);r2=Math.max(.55,r2);const vx=b[0]-a[0],vy=b[1]-a[1],L2=vx*vx+vy*vy||1e-6,R=Math.max(r1,r2);
  for(let y=Math.floor(Math.min(a[1],b[1])-R);y<=Math.max(a[1],b[1])+R;y++)for(let x=Math.floor(Math.min(a[0],b[0])-R);x<=Math.max(a[0],b[0])+R;x++){const px=x+.5,py=y+.5;let t=((px-a[0])*vx+(py-a[1])*vy)/L2;t=t<0?0:t>1?1:t;const r=r1+(r2-r1)*t,dx=px-a[0]-vx*t,dy=py-a[1]-vy*t,d2=dx*dx+dy*dy;
   if(d2<=r*r){const nz=Math.sqrt(Math.max(0,1-d2/(r*r)));this.set(x,y,a[2]+(b[2]-a[2])*t+nz*r,mt,dx/r,-dy/r,nz);}}}
 ell(c,rx,ry,mt,rz){rz=rz||(rx+ry)/2;for(let y=Math.floor(c[1]-ry);y<=c[1]+ry;y++)for(let x=Math.floor(c[0]-rx);x<=c[0]+rx;x++){const dx=(x+.5-c[0])/rx,dy=(y+.5-c[1])/ry,d=dx*dx+dy*dy;if(d<=1){const nz=Math.sqrt(1-d);this.set(x,y,c[2]+nz*rz,mt,dx,-dy,nz);}}}
 tri(a,b,c,mt,flat){const u=sub(b,a),v=sub(c,a);let n=norm(cross(u,v));if(n[2]<0)n=[-n[0],-n[1],-n[2]];const D=u[0]*v[1]-u[1]*v[0];if(Math.abs(D)<.01)return;
  const x0=Math.floor(Math.min(a[0],b[0],c[0])),x1=Math.ceil(Math.max(a[0],b[0],c[0])),y0=Math.floor(Math.min(a[1],b[1],c[1])),y1=Math.ceil(Math.max(a[1],b[1],c[1]));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5-a[0],py=y+.5-a[1],s=(px*v[1]-py*v[0])/D,t=(u[0]*py-u[1]*px)/D;if(s>=-.02&&t>=-.02&&s+t<=1.02){this.set(x,y,a[2]+u[2]*s+v[2]*t,mt,n[0],-n[1],n[2],flat);}}}
 px(x,y,c,g){x=Math.round(x)+(this.tx||0);y=Math.round(y)+(this.ty||0);if(x<0||y<0||x>=W||y>=H)return;const i=y*W+x;if(g!=null&&this.g[i]!==g)return;if(!this.m[i])return;this.o[i]=c;}
 out(flip,ramps){const img=new Uint8ClampedArray(W*H*4),{m,z,t,o,g}=this;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;let c=null;
   if(m[i]){const R=ramps[m[i]]||RAMP[m[i]];c=o[i];if(!c){let k=t[i];if(!isFx(m[i])){
      // Inner line where one part passes in front of another.
      for(const j of[x>0?i-1:-1,x<W-1?i+1:-1,y>0?i-W:-1,y<H-1?i+W:-1])if(j>=0&&m[j]&&!isFx(m[j])&&g[j]!==g[i]&&z[j]-z[i]>2.2){k=0;break;}}
     else for(const j of[x>0?i-1:-1,x<W-1?i+1:-1,y>0?i-W:-1,y<H-1?i+W:-1])if(j>=0&&m[j]&&!isFx(m[j])&&z[j]>z[i]){c=(ramps[m[j]]||RAMP[m[j]])[0];break;}
     if(!c)c=R[k];}}
   else{for(const j of[y>0?i-W:-1,x>0?i-1:-1,x<W-1?i+1:-1,y<H-1?i+W:-1])if(j>=0&&m[j]&&!isFx(m[j])){c=(ramps[m[j]]||RAMP[m[j]])[0];break;}}
   if(c){const p=(y*W+(flip?W-1-x:x))*4;img[p]=c[0];img[p+1]=c[1];img[p+2]=c[2];img[p+3]=255;}}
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
  {id:'zumbo',name:'Zumbo',creature:'lizard',h:46,w:1,skin:'liz',belly:'lizL',crest:'yel',eye:[255,240,120],spark:'yel'}],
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
 zumbo:[{n:'Desierto',skin:'sand',belly:'cream',crest:'rust',spark:'orange',saddle:'red'},
  {n:'Selva',skin:'green',belly:'lime',crest:'yel',collar:'red'},
  {n:'Noche',skin:'night',belly:'magenta',crest:'cyan',spark:'cyan',horn:'bone'},
  {n:'Dorado',skin:'bronze',belly:'cream',crest:'crim',spark:'fire',collar:'gold',horn:'gold',saddle:'crim'}],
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
const ST={
 kame:{lean:.14,tw:.15,tL:.62,kL:.75,tR:-.52,kR:.62,oR:.12,sL:1.15,eL:1.15,aL:.1,sR:.45,eR:2.2,aR:.3,bR:-.1},
 ninja:{lean:.72,tL:1.35,kL:1.75,oL:.2,tR:-.62,kR:1.15,oR:.25,sL:.75,eL:.5,aL:.15,sR:-.9,eR:.35,aR:.45,wd:-1.2,wz:.2,wd2:1.2,hd:-.5},
 titan:{lean:.3,tw:0,tL:.42,kL:.62,oL:.3,tR:-.32,kR:.55,oR:.42,sL:.55,eL:.95,aL:.6,sR:.3,eR:.95,aR:.72,hd:-.12},
 trueno:{lean:-.12,roll:.05,tw:.35,tL:.5,kL:.35,tR:-.35,kR:.75,oR:.1,sL:1.35,eL:.55,aL:.05,sR:-.15,eR:1.6,aR:.45,hd:.08,open:1},
 esmeralda:{lean:.02,air:.42,tL:.35,kL:.75,tR:-.05,kR:.7,sL:.75,eL:1.0,aL:.25,sR:.15,eR:2.35,aR:.75,bR:.3,hd:.08,open:1},
 bushido:{lean:.04,tL:.62,kL:.72,oL:.16,tR:-.5,kR:.45,oR:.2,sR:.62,eR:.85,aR:.12,bR:-.35,sL:.72,eL:.85,aL:.05,bL:-.28,wd:2.62,wz:.1},
 guardian:{lean:.16,tw:.25,tL:.6,kL:.85,tR:-.5,kR:.75,oR:.12,sL:1.05,eL:1.05,aL:.08,sR:-.75,eR:1.1,aR:.5,wd:-2.15,wz:.25}};
const S=Math.sin,C=Math.cos;
const run=(p,k)=>{const a=p*TAU,s=S(a);const c=C(a);return{tL:s*k+.14,kL:.28+1.5*Math.max(0,c),tR:-s*k+.14,kR:.28+1.5*Math.max(0,-c),bob:.16*Math.abs(s)-.06,oL:.04,oR:.04};};
const LOOP={
 idle:{
  kame:p=>{const b=Math.abs(S(p*TAU));return{bob:.16-b*.2,sL:1.15+S(p*TAU*2)*.08,eR:2.2-b*.12,lean:.14+b*.03};},
  ninja:p=>({bob:S(p*TAU)*.05,sR:-.9+S(p*TAU-.6)*.12,lean:.72+S(p*TAU)*.03,flow:.25}),
  titan:p=>{const s=S(p*TAU);return{lean:.3+s*.05,bob:.05-s*.05,aR:.72+s*.07,aL:.6+s*.07,eR:.95-s*.1,eL:.95-s*.1,squ:s*.04};},
  trueno:p=>{const k=Math.floor(p*6)%3===0?.05:0;return{bob:Math.abs(S(p*TAU*2))*.08,sL:1.35+k*2,roll:.05+S(p*TAU)*.05,tw:.35+S(p*TAU)*.08};},
  esmeralda:p=>({air:.42+S(p*TAU)*.12,sR:.15+S(p*TAU-.8)*.15,eR:2.35+C(p*TAU)*.12,sL:.75-S(p*TAU)*.06,flow:.12,kR:.7+S(p*TAU-.6)*.1}),
  bushido:p=>({bob:S(p*TAU)*.025,wd:2.62+S(p*TAU)*.03,lean:.04+S(p*TAU)*.01}),
  guardian:p=>{const b=Math.abs(S(p*TAU));return{bob:.12-b*.16,sL:1.05+S(p*TAU*2)*.05,wd:-2.15+S(p*TAU)*.1};}},
 run:{
  kame:p=>({...run(p,1),lean:.42,sL:-S(p*TAU)*1.1+.2,eL:1.7,sR:S(p*TAU)*1.1+.2,eR:1.7,tw:S(p*TAU)*.3,flow:.7}),
  ninja:p=>({...run(p,1.15),bob:.42+.06*S(p*TAU*2),lean:1.05,hd:-.85,sL:-1.15,eL:.1,aL:.3,sR:-1.3,eR:.1,aR:.38,wd:-1.5,wd2:-1.5,flow:1}),
  titan:p=>{const s=S(p*TAU);return{...run(p,.72),bob:.22*Math.abs(C(p*TAU))-.02,lean:.48,sL:-s*.8+.4,eL:1.1,sR:s*.8+.4,eR:1.1,aL:.55,aR:.6,oL:.24,oR:.3,roll:s*.09,squ:-.06*Math.abs(C(p*TAU)),flow:.45};},
  trueno:p=>{const s=S(p*TAU),z=s>0?1:-1;return{tL:s>0?1.05:-.75,kL:s>0?.7:1,tR:s>0?-.75:1.05,kR:s>0?1:.7,bob:.35+.1*Math.abs(C(p*TAU)),lean:.55,sL:-z*1.1,sR:z*1.1,eL:.7,eR:.7,tw:-z*.35,roll:z*.08,flow:.8};},
  esmeralda:p=>({air:.5+S(p*TAU)*.06,lean:.55,tL:-.35+S(p*TAU)*.08,kL:.5,tR:-.7-S(p*TAU)*.08,kR:.45,sR:-.4+S(p*TAU)*.1,eR:.5,sL:1.15,eL:.5,hd:-.4,flow:1}),
  bushido:p=>({...run(p,.72),lean:.34,sR:.2,eR:.9,sL:.55,eL:.9,wd:-1.15,wz:.12,bL:-.5,bR:-.1,flow:.6,hd:-.2}),
  guardian:p=>({...run(p,1.05),lean:.4,sL:1.25,eL:.95,sR:-.5+S(p*TAU)*.3,eR:.6,wd:-1.0,wz:.25,flow:.8})}};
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
  kame:[[0,{}],[.2,{tw:-.8,sR:-.5,eR:1.1,aR:.2,sL:-.1,eL:1.3,aL:-.3,bL:-.4,lean:.1,bob:.3,tL:.9,kL:1.1}],[.42,{tw:-.85,sR:-.5,eR:1.1,aR:.2,sL:-.1,eL:1.3,aL:-.3,bL:-.4,lean:.16,bob:.36,tL:.95,kL:1.15}],[.5,{x:.3,tw:.1,sR:1.5,eR:.05,aR:.02,sL:1.55,eL:.05,aL:.02,lean:.35,tL:1,kL:.9,tR:-.85,kR:.1,bob:.28,open:1,flow:.8}],[.82,{x:.15,tw:.1,sR:1.5,eR:.05,aR:.02,sL:1.55,eL:.05,aL:.02,lean:.28,tL:1,kL:.9,tR:-.85,kR:.1,bob:.3,open:1,flow:.8}],[1,{}]],
  ninja:[[0,{}],[.25,{sR:.6,eR:1.7,aR:.4,sL:.9,eL:1.2,lean:.5,bob:.2,open:1,wd:-2}],[.42,{sR:.6,eR:1.7,aR:.4,sL:.9,eL:1.2,lean:.5,bob:.25,open:1,wd:-2}],[.52,{x:1.4,sR:1.55,eR:.02,aR:0,sL:-1.2,eL:.2,lean:.95,tL:1.3,kL:1.1,tR:-1.1,kR:.1,bob:.3,open:1,flow:1,hd:-.7,wd:-2}],[.8,{x:1.6,sR:1.55,eR:.02,aR:0,sL:-1.2,eL:.2,lean:.9,tL:1.3,kL:1.1,tR:-1.1,kR:.1,bob:.32,open:1,flow:.7,hd:-.65,wd:-2}],[1,{}]],
  titan:[[0,{}],[.26,{air:1.1,sR:3,eR:.3,sL:3,eL:.3,lean:-.3,tL:1.2,kL:1.8,tR:.2,kR:1.5,squ:.1,hd:-.2}],[.4,{air:1.25,sR:3.1,eR:.2,sL:3.1,eL:.2,lean:-.35,tL:1.3,kL:1.9,tR:.3,kR:1.6,squ:.1,hd:-.2}],[.5,{air:0,sR:.75,eR:.05,aR:.12,sL:.75,eL:.05,aL:.12,lean:1.0,bob:.85,tL:1.35,kL:1.75,tR:-.6,kR:1.1,squ:-.16,hd:-.6}],[.8,{sR:.75,eR:.05,aR:.12,sL:.75,eL:.05,aL:.12,lean:.98,bob:.85,tL:1.35,kL:1.75,tR:-.6,kR:1.1,squ:-.04,hd:-.6}],[1,{}]],
  trueno:[[0,{}],[.3,{sR:2.9,eR:.15,aR:.2,sL:-.4,eL:.7,lean:-.2,hd:-.35,tw:-.2,bob:-.03,tL:.3,kL:.2}],[.46,{sR:3.05,eR:.05,aR:.15,sL:-.5,eL:.7,lean:-.25,hd:-.4,tw:-.2,bob:-.05,tL:.3,kL:.2}],[.54,{x:.3,sR:1.35,eR:.02,aR:0,sL:-.9,eL:.5,lean:.5,tw:.6,tL:1.05,kL:1.1,tR:-.8,kR:.2,bob:.35,flow:.8}],[.82,{x:.3,sR:1.3,eR:.02,aR:0,sL:-.9,eL:.5,lean:.48,tw:.6,tL:1.05,kL:1.1,tR:-.8,kR:.2,bob:.36,flow:.5}],[1,{}]],
  esmeralda:[[0,{}],[.3,{air:.85,sR:2.4,eR:.4,aR:.95,sL:1.2,eL:.6,aL:.3,lean:-.12,hd:-.2,tL:.1,kL:.5,tR:-.2,kR:.6}],[.8,{air:.95,sR:2.7,eR:.2,aR:1.0,sL:1.3,eL:.45,aL:.3,lean:-.18,hd:-.25,tL:.1,kL:.5,tR:-.2,kR:.6,flow:.35}],[1,{}]],
  // Drawing cut: still, then one frame of blade, and the wave leaves the edge.
  bushido:[[0,{}],[.16,{sR:-.35,eR:.9,aR:.1,bR:-.2,sL:.1,eL:1.1,aL:.1,bL:-.3,wd:-1.25,wz:.2,lean:.5,bob:.45,tL:1.15,kL:1.45,tR:-.6,kR:.7,tw:-.6,hd:-.35}],[.46,{sR:-.4,eR:.9,aR:.1,bR:-.2,sL:.1,eL:1.1,aL:.1,bL:-.3,wd:-1.3,wz:.2,lean:.56,bob:.5,tL:1.2,kL:1.5,tR:-.6,kR:.7,tw:-.65,hd:-.4}],[.52,{x:.6,sR:1.75,eR:.02,aR:.15,sL:-.5,eL:.9,aL:.4,wd:1.85,wz:0,lean:.3,bob:.35,tL:1.1,kL:1.1,tR:-.95,kR:.1,tw:.85,fx:1,flow:1}],[.84,{x:.65,sR:2.05,eR:.02,aR:.2,sL:-.5,eL:.9,aL:.4,wd:2.15,wz:.05,lean:.25,bob:.36,tL:1.1,kL:1.1,tR:-.95,kR:.1,tw:.9,flow:.5}],[1,{}]],
  // Horizontal spin: 760 degrees with the sword held out.
  guardian:[[0,{}],[.16,{yaw:-.7,tw:-.6,sR:.9,eR:.4,aR:.9,wd:1.57,wz:.9,sL:.9,eL:1.4,bob:.35,lean:.12,tL:.7,kL:1.1,tR:-.5,kR:1}],[.24,{yaw:-.7,tw:-.6,sR:.9,eR:.3,aR:1.0,wd:1.57,wz:.9,sL:.9,eL:1.4,bob:.4,lean:.12,tL:.7,kL:1.1,tR:-.5,kR:1}],[.84,{x:.7,yaw:-.7+760*PI/180,tw:0,sR:1.45,eR:.05,aR:1.35,wd:1.57,wz:1.3,sL:.9,eL:1.3,aL:.4,bob:.3,lean:.05,tL:.45,kL:.8,tR:-.35,kR:.8,fx:1,flow:.9}],[1,{yaw:TAU*2}]]},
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
const FISTS={...BRAWL,...BRAWL_LIB},SWORDS={...FENCE,...FENCE_LIB};
// The katana finishes with an overhead cut and the shield bearer with a wide slash: no kick breaks their stance.
const STYLE={kame:FISTS,trueno:FISTS,titan:{...FISTS,hit3:BRAWL_LIB.k13},ninja:SWORDS,esmeralda:MAGE,
 bushido:{...SWORDS,hit3:FENCE_LIB.k4,hitDownF:FENCE_LIB.k12},guardian:{...SWORDS,hit3:FENCE_LIB.k3,hitDownF:FENCE_LIB.k12}};
const BODY_KEYS={hurt:HURT_PEAK};
// Light strikes for hits 1-7 and finishers for the last hit, per style.
const LIGHT=[0,1,2,3,5,6,7,9,4],COMBO_POOL={brawl:{light:[0,1,2,3,4,5,6,7,9],finish:[8,10,11,12,13]},fence:{light:[0,1,2,3,5,6,7,8,11],finish:[12,9,10,4,13]},magic:{light:LIGHT,finish:[8,10,11,12,13]}};
const POOL_OF={ninja:'fence',bushido:'fence',guardian:'fence',esmeralda:'magic'};
function comboSeed(id){let h=2166136261;for(const ch of String(id))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;}
// The drawing for hit `step` (1-based) of a combo of `last` hits; `run` counts the fighter's combos.
function comboMove(cls,skin=0,step=1,last=3,run=0){
 const c=character(cls,skin),pool=COMBO_POOL[POOL_OF[cls]||'brawl'];let h=comboSeed(c.id+'|combo');
 const light=pool.light.slice();for(let i=light.length-1;i>0;i--){h=Math.imul(h^(h>>>15),2246822507)>>>0;const j=h%(i+1);[light[i],light[j]]=[light[j],light[i]];}
 const fin=pool.finish.slice(),r=Math.max(0,Math.floor(run)||0);
 if(cls==='titan')fin.unshift(13);
 if(step>=last)return'k'+fin[(comboSeed(c.id)+r)%fin.length];
 const i=Math.max(0,Math.min(light.length-1,step-1));return'k'+light[(i+r*2)%light.length];}
const ease=x=>x*x*(3-2*x);
function mixPose(a,z,t){const o={};for(const k in{...a,...z}){const v=k in a?a[k]:typeof z[k]==='number'?(k in BASE?BASE[k]:0):z[k],w=k in z?z[k]:typeof v==='number'?(k in BASE?BASE[k]:0):v;o[k]=typeof v==='number'&&typeof w==='number'?v+(w-v)*t:t<.5?v:w;}return o;}
function keyPose(K,p,n){const t=Math.min(1,p*n/Math.max(1,n-1))*(K.length-1),i=Math.min(K.length-2,Math.floor(t));return mixPose(K[i],K[i+1],ease(t-i));}
// The lead leg is the far one, so a cross or a cut from the near arm is thrown with the whole body.
function fromKey(cls,o,free){const l=o.lean||0,up=Math.abs(l)>.9,q={...BASE,x:(o.hx||0)*.8,lean:l,hd:up?l*.45:(o.head||0)*.7-l*.3,bob:o.bob||0,tL:o.tF,kL:o.kF,tR:o.tB,kR:o.kB,sR:o.sF+l,eR:o.eF,sL:o.sB+l,eL:o.eB,aR:.12,aL:.16,oR:.1,oL:.1,tw:Math.max(-.6,Math.min(.7,(o.sF-o.sB)*.3)),wd:o.sF+l+o.eF+(o.wpn||0),wz:0,low:up?.1:.3};
 if(o.sm)q.sm=o.sm;if(o.hurt)q.hurt=1;const kick=o.sm==='foot'||o.sm==='footB';
 if(!free){
  if(cls==='bushido'){if(kick)Object.assign(q,{sR:.7,eR:1,sL:.8,eL:1,bL:-.28,bR:-.35,wd:2.5});else Object.assign(q,{sL:q.sR+.08,eL:q.eR,aR:.1,aL:.05,bR:-.3,bL:-.28,tw:q.tw*.5});}
  if(cls==='guardian')Object.assign(q,{sL:.95,eL:1.15,aL:.15});
  if(cls==='esmeralda')Object.assign(q,{sL:.75,eL:1,aL:.25});
  if(cls==='ninja')q.wd2=q.sL+q.eL;}
 return q;}
const poseCache=new Map();
function cachedPose(cls,o,free){const id=cls+(free?1:0);let m=poseCache.get(id);if(!m)poseCache.set(id,m=new Map());let q=m.get(o);if(!q)m.set(o,q=fromKey(cls,o,free));return q;}
const CLASSES=Object.keys(CHARS),REST_OF={};for(const k of CLASSES)REST_OF[k]={...BASE,...ST[k]};
const GUARD_OF={guardian:{lean:.22,tw:-.25,tL:.75,kL:1.15,tR:-.5,kR:.9,sL:1.35,eL:.75,aL:-.12,sR:-.5,eR:1.4,aR:.45,wd:-2.4,wz:.2,hd:-.05},
 bushido:{lean:-.04,tL:.6,kL:.9,tR:-.5,kR:.6,sR:1.7,eR:1.1,aR:.35,bR:-.2,sL:1.65,eL:1.15,aL:.1,bL:-.25,wd:2.2,wz:-.9},
 esmeralda:{lean:-.1,air:.3,sR:1.55,eR:.25,aR:.1,sL:1.15,eL:.9,aL:.15,open:1,fx:1}};
const AIR_HIP=.96;
function strikePose(cls,st,p){
 const mv=(STYLE[cls]||FISTS)[st]||FISTS.attack,air=AIR_STATES.includes(st),rest=REST_OF[cls],get=o=>mv.raw?{...rest,...o,sm:o.sm}:cachedPose(cls,o);
 const start=air?{...rest,...(mv.raw?{}:{tL:1.1,kL:1.9,tR:.4,kR:1.7}),lean:.08,air:0}:rest,wind=get(mv.wind),hit=get(mv.hit);let q;
 if(p<.32)q=mixPose(start,wind,ease(p/.32));
 else if(p<.62){const h=(p-.32)/.3,a=Math.min(1,.85+h*1.5);q=mixPose(wind,hit,a*(1+.05*Math.sin(h*PI)));q.fx=1;}
 else{const r=(p-.62)/.38;q=mixPose(hit,start,1-Math.pow(1-r,3));q.fx=0;}
 q.sm=hit.sm;q.from=wind;if(cls==='trueno'||cls==='esmeralda')q.open=p>=.32&&p<.7?1:0;
 if(air)q.hip=AIR_HIP;else if(!mv.raw)q.plant=1;return q;}
function powerPose(cls,p){const K=KEY.power[cls],base=REST_OF[cls];let i=0;while(i<K.length-2&&p>=K[i+1][0])i++;const[a,A]=K[i],[b,B]=K[i+1];let t=Math.max(0,Math.min(1,(p-a)/(b-a)));
 const spin=B.yaw>6&&A.yaw<0;t=spin?t*(1.5-.5*t):B.fx?t*t:ease(t);const q=mixPose({...base,...A},{...base,...B},t);q.fx=(B.fx&&t>.3)||(A.fx&&B.fx)||(A.fx&&t<.2)?1:0;q.plant=1;return q;}
function pose(cls,st,p,fr,n){const rest=REST_OF[cls],free=o=>fromKey(cls,o,1);
 if(st==='idle'||st==='run')return{...rest,...LOOP[st][cls](p),plant:st==='idle'};
 if(STRIKES.has(st))return strikePose(cls,st,p);
 if(st==='power')return powerPose(cls,fr/(n-1));
 // Each hit reaction: the snap (a bit past the pose), the pose, then halfway back to the guard.
 if(st==='hurt'){const R=cachedPose(cls,HURT_PEAK[Math.min(2,Math.floor(fr/3))],cls!=='esmeralda'&&cls!=='guardian'),k=fr%3;return{...mixPose(rest,R,k===0?1.2:k===1?1:.55),hurt:1,plant:1,sm:0};}
 if(st==='jump'||st==='fall'){let q;if(st==='jump')q=mixPose(rest,keyPose(JUMP_KEYS.map(o=>cachedPose(cls,o)),p,n),1);else{const s=S(p*TAU),c=C(p*TAU);q=fromKey(cls,{bob:0,lean:-.04+s*.03,tF:.42-c*.1,kF:.55+c*.14,tB:-.22+c*.1,kB:.75-c*.14,sF:1.55+s*.2,eF:.6+c*.14,sB:-.95-s*.2,eB:.7-c*.1,head:-.08,wpn:-.3});}
  q.hip=AIR_HIP;q.flow=st==='fall'?-.35:.35-p*.7;if(cls==='ninja'&&st==='jump'&&fr>0&&fr<5)Object.assign(q,{lean:.9+(fr-1)/4*TAU,tL:1.9,kL:2.4,tR:1.7,kR:2.4,sL:1.2,sR:1.1,eL:1.6,eR:1.6,hd:.2,hip:.85});return q;}
 if(st==='land')return{...mixPose(rest,cachedPose(cls,LAND_KEYS[0]),[1,.62,.24][fr]),plant:1,squ:[-.13,-.05,.03][fr]};
 if(st==='turn')return{...mixPose(rest,cachedPose(cls,TURN_KEYS[0]),[.9,.55,.2][fr]),yaw:[2.1,1.2,.45][fr],plant:0};
 // Launched: the body tips back, limbs flail; frames 0-2 going up, 3-5 coming down.
 if(st==='launched'){const r=fr<3?-.85:-1.25,w=S((fr%3)/3*TAU);return{...free({bob:0,lean:r+w*.06,tF:r+1.25+w*.14,kF:.6-w*.2,tB:r+.7-w*.14,kB:1+w*.2,sF:2.1+w*.3,eF:.35+w*.15,sB:1.7-w*.3,eB:.6-w*.15,head:0,wpn:-.5}),hip:.8,x:.5,hurt:1,flow:.6};}
 if(st==='down')return{...keyPose(DOWN_KEYS.map(free),p,n),hurt:1,x:.9,low:.06};
 if(st==='getup')return{...keyPose([...GETUP_KEYS.slice(0,4).map(free),rest],p,n),low:.1,x:[.8,.4,.15,.05,0][fr],plant:0};
 if(st==='hang'){const s=S(p*TAU),c=C(p*TAU);return{...free({bob:0,lean:-.08+s*.04,tF:.36+s*.08,kF:.42+c*.1,tB:-.1-s*.07,kB:.5-c*.08,sF:2.85,eF:.12,sB:2.98,eB:.08,head:-.18,wpn:-2.6}),hip:AIR_HIP};}
 if(st==='climb')return{...keyPose([...CLIMB_KEYS.slice(0,3).map(free),rest],p,n),plant:0};
 // Guard: arms come up over two drawings, hold, and the last one takes the blow.
 if(st==='guard'){const G=GUARD_OF[cls]?{...rest,...GUARD_OF[cls]}:cachedPose(cls,GUARD_POSE,1);const q=fr<2?mixPose(rest,G,(fr+1)/3):fr===2?{...G}:{...G,x:-.25,lean:(G.lean||0)-.14,hd:(G.hd||0)+.1};q.plant=1;return q;}
 if(st==='dash'){if(cls==='esmeralda')return{...rest,...LOOP.run[cls](p),lean:.75,x:[0,.2,.25,.1][fr]};return{...cachedPose(cls,DASH_KEYS[fr],cls!=='guardian'),flow:1,plant:0};}
 if(st==='dizzy'){const s=S(p*TAU),c=C(p*TAU);return{...free({bob:.08,lean:s*.16,tF:.25+c*.04,kF:.3,tB:-.25+c*.04,kB:.3,sF:.25+s*.35,eF:.45,sB:-.2-s*.35,eB:.45,head:S(p*TAU-.6)*.3,wpn:.2}),roll:c*.1,hurt:1,plant:1};}
 return rest;}
// ---- Painter ------------------------------------------------------------
function figure(b,c,cls,q,st,p,streamer){
 const F=FORM,power=st==='power',time=p*TAU;
 const lk=(c.legs||1),HS=F.head,total=F.torso+F.leg*lk+1*HS+.32,u=c.h/total,lim=(c.limb||1)*F.limb*(c.fem?.9:1),sw=c.w*F.sh;
 const leg=F.leg*lk,arm=F.arm*(c.limb>1.3?1.08:1),V=.62;
 const yaw=V+q.yaw,sqx=1-q.squ*.8,sqy=1+q.squ;
 // Hip and chest frames
 const fw=(a)=>[C(a),0,S(a)],rt=(a)=>[-S(a),0,C(a)];
 const mix3=(f,r,x,y,z)=>[f[0]*x+r[0]*z,y,f[2]*x+r[2]*z];
 const HF=fw(yaw),HR=rt(yaw),CF=fw(yaw+q.tw*-.55),CR=rt(yaw+q.tw*-.55);
 const dir=(f,r,a,ab,side)=>mix3(f,r,S(a)*C(ab),-C(a)*C(ab),side*S(ab));
 const th=leg*.5,shn=leg*.5;
 // Hip height: the lowest foot touches the floor, or a fixed height in the air.
 const reach=(t,k,o)=>(C(t)*th+C(t-k)*shn)*C(o);
 if(q.plant&&!c.robe){const a=reach(q.tR,q.kR,q.oR),z=reach(q.tL,q.kL,q.oL),lo=Math.min(a,z);if(Math.abs(a-z)<leg*.42){const s=a>z?'R':'L';let u0=0,u1=1.6;for(let i=0;i<12;i++){const m=(u0+u1)/2;if(reach(q['t'+s]+m*.42,q['k'+s]+m,q['o'+s])>lo)u0=m;else u1=m;}q['t'+s]+=u0*.42;q['k'+s]+=u0;}}
 const hipY=q.hip?leg*q.hip+.17*F.foot-q.bob*.4:Math.max(reach(q.tR,q.kR,q.oR),reach(q.tL,q.kL,q.oL),leg*(q.low||.3))+.17*F.foot;
 const pel=[q.x*F.exag*1,hipY+q.air,0];
 const cl=C(q.lean),sl=S(q.lean),spine=[HF[0]*sl,cl,HF[2]*sl];spine[2]+=q.roll;
 const chest=add(pel,spine,F.torso*.98),mid=add(pel,spine,F.torso*.42);
 const P=v=>[CX+v[0]*u*sqx,FEET-(v[1]*CP-v[2]*SP)*u*sqy,(v[2]*CP+v[1]*SP)*u];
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
 if(c.robe){G(7);const L=leg*.96,fl=wind(.75);const r0=ring(.12,.27*c.w,.3*c.w,0),r1=ring(-L*.5,.4,.42,-fl*.45+wv*.5),r2=ring(-L*.98+Math.abs(fl)*.25,.46+Math.abs(fl)*.12,.5,-fl*1.25+wv);skirt(r0,r1,c.robe);skirt(r1,r2,c.robe,c.trim);}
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
 const hy=V*1.3+q.yaw-(q.hy||0),pitch=q.lean*.55+q.hd,Hf0=fw(hy),Hr=rt(hy),cp=C(pitch),sp=S(pitch),Hf=[Hf0[0]*cp,-sp,Hf0[2]*cp],Hu=[Hf0[0]*sp,cp,Hf0[2]*sp];
 const neck=add(chest,spine,.1);G(18);cap(chest,neck,.17*c.w,.16*c.w,c.skin);
 if(c.collar){G(19);cap(T(.1,1.02,-.17*c.w),T(.1,1.02,.17*c.w),.17,.17,c.collar);}
 const hc=add(add(neck,Hu,.43*HS),Hf,.06),hp=(f,y,r)=>add(add(add(hc,Hf,f*HS),Hu,y*HS),Hr,r*HS),HB=(f,y,r,rd,m,ry)=>ball(hp(f,y,r),rd*HS,m,ry&&ry*HS),HC=(a,z,r1,r2,m)=>cap(hp(...a),hp(...z),r1*HS,r2*HS,m);
 const hpx=(f,y,r,cols,w=1,h=1,g=20)=>{const v=hp(f,y,r),d=(v[2]-hc[2]);if(d<.06*HS)return;const s=P(v);for(let i=0;i<w;i++)for(let j=0;j<h;j++)b.px(s[0]+i-(w-1)/2,s[1]+j-(h-1)/2,cols,g);};
 head();if(c.head||c.helm)deco();if(streamer)crown();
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
  if(kind==='sword'){cap(add(h,d,-.22),add(h,d,.12),.075,.075,'brown');ball(add(h,d,-.26),.09,'gold');G(51);const x=norm(cross(d,[0,0,1]));cap(add(add(h,d,.18),x,-.24),add(add(h,d,.18),x,.24),.07,.07,'gold');G(52);const e=add(h,d,.22+len);cap(add(h,d,.24),add(h,d,len),.12,.1,'steel');cap(add(h,d,len),e,.1,.02,'steel');return e;}
  cap(add(h,d,-.16),add(h,d,.08),.06,.06,'black');G(52);const e=add(h,d,len);cap(add(h,d,.12),add(h,d,len*.45),.05,.12,'steel');cap(add(h,d,len*.45),e,.12,.02,'steel');return e;}
 const LEN={katana:F.arm*1.18,sword:F.arm*.95,kunai:.72};
 let tip=null;if(wp){tip=blade(R.hR,WD(q.wd,q.wz),LEN[wp],wp);if(c.dual)blade(R.hL,WD(q.wd2,0),LEN[wp],wp);}
 if(c.shield){const[m1,m2]=c.shield,o=add(add(R.hL,R.dL,-.12),add([0,0,0],CF,.12)),nr=norm(add(add([0,.12,0],CF,.62),CR,.8)),ax=norm(cross([0,1,0],nr)),ay=cross(nr,ax),r=.74*1;
  const pt=(a,k,h)=>add(add(add(o,ax,C(a)*r*k),ay,S(a)*r*k*1.12),nr,h);const facing2=nr[2]>-.1;
  for(let i=0;i<16;i++){const a=i/16*TAU,z=(i+1)/16*TAU;G(54);quad(pt(a,.78,.1),pt(z,.78,.1),pt(z,1,0),pt(a,1,0),m2);G(55);tri(pt(0,0,.2),pt(a,.78,.1),pt(z,.78,.1),facing2?(i%8<4?m1:m1):'brown');}
  if(facing2){G(56);ball(add(o,nr,.2),.15,m2);for(const a of[0,PI/2,PI,PI*1.5])cap(pt(a,.2,.2),pt(a,.72,.13),.05,.05,m2);}}
 if(c.book){// Open book floating over the palm, its pages turning
  const o=add(add(R.hL,[0,.26+S(time)*.03,0]),CF,.12),side=norm(add(HF,HR,-.25)),r1=norm(add(HR,[0,-1.5,0],1).map((v,i)=>i===1?1.5:-v*.55)),wB=.52,hB=wB*.78;G(58);
  for(const s of[-1,1]){const e=add(add(o,side,s*wB),[0,.14,0]);quad(add(o,r1,-hB),add(o,r1,hB),add(e,r1,hB),add(e,r1,-hB),c.book);const o2=add(o,[0,.05,0]),e2=add(add(o2,side,s*wB*.9),[0,.15,0]);G(59);quad(add(o2,r1,-hB*.88),add(o2,r1,hB*.88),add(e2,r1,hB*.88),add(e2,r1,-hB*.88),'paper',s<0?2:3);G(58);}
  G(60);const pa=(p*(power?4:1)%1)*PI,pe=add(add(o,side,C(pa)*wB*.85),[0,.08+S(pa)*wB*.8,0]);quad(add(o,r1,-hB*.85),add(o,r1,hB*.85),add(pe,r1,hB*.85),add(pe,r1,-hB*.85),'paper',4);R.book=o;}
 const J={};for(const k in R)if(R[k]&&k[0]!=='d')J[k]=P(R[k]);if(tip)J.tip=P(tip);J.u=u;return J;}
// Zumbo, the storm lizard of the Rayo class, stays a four-legged creature with its own skeleton and moves.
const CRAWL={x:0,y:0,pit:0,yw:0,roll:0,jaw:0,tail:0,tup:.35,nk:.2,paw:0,air:0,zap:0};
const LZ={
 bite:[{x:-.35,y:-.18,nk:.4,jaw:1},{x:.7,nk:0,jaw:.35,pit:.06}],butt:[{x:-.3,nk:-.5,y:-.22},{x:.65,nk:.6,pit:.22}],
 claw:[{pit:.3,x:-.15,paw:-.4},{x:.45,pit:.3,paw:1.15,jaw:.5}],zap:[{nk:.6,jaw:.3,x:-.2},{jaw:1,x:.12,nk:.1,zap:1}],
 tail:[{yw:-.6,tail:-.7},{yw:2.5,tail:.7,tup:.15,x:.35}],low:[{x:-.4,y:-.3,nk:.1},{y:-.42,x:.75,nk:-.15,jaw:.6}],
 pounce:[{pit:.75,y:.2,paw:.3},{x:.75,pit:-.12,y:-.08,paw:.8,jaw:.7}],up:[{y:-.35,nk:-.4},{pit:.95,y:.3,jaw:.6,nk:.35,paw:.5}],
 tailUp:[{pit:.2,tup:0},{pit:-.5,tup:1.7,x:.2,y:.1,nk:-.2}],storm:[{nk:.9,pit:.3,jaw:.5},{jaw:1,pit:.12,nk:.05,zap:2,x:.2}],
 roll:[{y:-.35,roll:-.3},{x:.6,y:.1,roll:.95,jaw:.6,nk:.1}],leap:[{y:-.4,pit:.2},{x:.65,y:.45,pit:.35,paw:1,jaw:1}],
 whip:[{yw:.5,tail:.8},{yw:-2.4,tail:-.8,tup:.3,x:.3}],slam:[{pit:1,y:.4,paw:.6},{pit:-.22,y:-.25,x:.4,paw:.5,nk:-.3}]};
const LZ_OF={attack:'bite',hit2:'claw',hit3:'tail',hitUp:'up',hitDown:'low',hitUpF:'butt',hitDownF:'pounce',k0:'bite',k1:'claw',k2:'butt',k3:'up',k4:'tail',k5:'low',k6:'zap',k7:'tailUp',k8:'pounce',k9:'roll',k10:'whip',k11:'leap',k12:'storm',k13:'slam',airF:'bite',airN:'roll',airUp:'up',airDown:'bite',airUpF:'bite',airDownF:'claw',airBack:'tailUp',airUpB:'tailUp',airDownB:'tailUp'};
const LZ_AIR={airF:0,airN:0,airUp:1.1,airDown:-1.1,airUpF:.6,airDownF:-.6,airBack:.05,airUpB:-.65,airDownB:.6};
function lizardPose(st,p,fr,n){const B=CRAWL,s=S(p*TAU),c=C(p*TAU);
 if(st==='idle')return{...B,y:s*.04,nk:.2+S(p*TAU-.7)*.06,tail:S(p*TAU-1)*.35,tup:.35+c*.08};
 if(st==='run')return{...B,run:1,y:.06+Math.abs(s)*.1,pit:c*.07,nk:.12-c*.08,tail:-s*.5,tup:.3};
 if(STRIKES.has(st)){const[w,h]=LZ[LZ_OF[st]],W0={...B,...w},H0={...B,...h},air=st in LZ_AIR;let q=p<.32?mixPose(B,W0,ease(p/.32)):p<.62?mixPose(W0,H0,Math.min(1,.85+(p-.32)*5)):mixPose(H0,B,1-Math.pow(1-(p-.62)/.38,3));
  if(air){const k=p<.32?p/.32:p<.62?1:1-(p-.62)/.38;q.pit=LZ_AIR[st]*k;q.air=1;q.y+=.1;}q.fx=p>=.32&&p<.62?1:0;if(!q.fx)q.zap=0;return q;}
 if(st==='power'){const t=fr/(n-1);return t<.46?{...B,nk:.2+t*1.7,pit:t*1.1,y:t*.2,jaw:t,tup:.35+t*1.8,charge:t/.46}:{...mixPose({...B,pit:.1,nk:.1,jaw:1,x:.25,tup:1},B,Math.max(0,(t-.8)/.2)),zap:t<.85?2:0,fx:1};}
 if(st==='hurt'){const R=[{x:-.35,pit:.28,nk:.6},{x:-.45,y:.1,pit:.45,nk:.9,roll:.35},{x:-.2,y:-.35,nk:-.6,roll:-.2}][Math.min(2,Math.floor(fr/3))],k=fr%3;return{...mixPose(B,{...B,...R,jaw:.6},k===0?1.2:k===1?1:.5),hurt:1};}
 if(st==='guard')return{...mixPose(B,{...B,y:-.35,nk:-.35,tup:1.3,yw:-.25},[.35,.7,1,1][fr]),x:fr===3?-.25:0};
 if(st==='dash')return{...B,run:1,x:[0,.25,.3,.1][fr],y:-.1,nk:.02,pit:-.04,tup:.12,gallop:1};
 if(st==='dizzy')return{...B,nk:.1+s*.3,roll:c*.16,tail:s*.6,y:-.1,hurt:1};
 if(st==='jump')return{...B,air:1,pit:[.6,.4,.2,0,-.2,-.35][fr],y:.1,tup:[-.1,.1,.3,.5,.7,.9][fr],paw:.35};
 if(st==='fall')return{...B,air:1,pit:-.3+s*.06,y:.1,tup:.9+c*.15,tail:s*.4,paw:.2};
 if(st==='land')return{...B,y:[-.42,-.24,-.08][fr],nk:[-.3,-.05,.12][fr],pit:[-.1,-.05,0][fr]};
 if(st==='turn')return{...B,yw:[2,1.1,.4][fr],tail:-.5};
 if(st==='launched')return{...B,air:1,y:.4,roll:fr*1.05+.6,pit:fr<3?.5:-.4,nk:.7,jaw:.8,hurt:1};
 if(st==='down')return{...B,roll:PI*[.75,.92,1][fr],y:-.42,nk:.3,jaw:.5,air:1,hurt:1};
 if(st==='getup')return{...B,roll:PI*[.95,.7,.35,.1,0][fr],y:[-.42,-.35,-.25,-.15,0][fr],air:fr<2?1:0};
 if(st==='hang')return{...B,air:1,pit:1.35+s*.05,y:.35,paw:1.1,tail:s*.5,tup:-.1};
 if(st==='climb')return{...B,pit:[1.1,.8,.5,.25,.1,0][fr],y:[.3,.25,.15,.05,0,0][fr],paw:[1,.8,.5,.2,0,0][fr],run:1};
 return B;}
function lizard(b,c,q,st,p,streamer){const u=c.h/3.05,V=.5+q.yw,cy=C(V),sy=S(V),cp=C(q.pit),sp=S(q.pit),cr=C(q.roll),sr=S(q.roll),HT=.98+q.y;
 // Body space (x along the back, y up, z to the right) to the world, then to the sprite.
 const w3=(x,y,z)=>{const Y=y*cr-z*sr,Z=y*sr+z*cr,X=x*cp-Y*sp,T=x*sp+Y*cp;return[X*cy-Z*sy+q.x,Math.max(.05,T+HT),X*sy+Z*cy];};
 const P=v=>[CX+v[0]*u-4,FEET-(v[1]*CP-v[2]*SP)*u,(v[2]*CP+v[1]*SP)*u],G=k=>{b.grp=k;};
 const cap=(a,z,r1,r2,m)=>b.cap(P(a),P(z),r1*u,r2*u,m),B=(a,z,r1,r2,m)=>cap(w3(...a),w3(...z),r1,r2,m),ball=(a,r,m,ry)=>b.ell(P(w3(...a)),r*u,(ry||r)*u,m);
 const sk=c.skin,time=p*TAU,J={u};
 // Tail: seven links that lag behind the body, with a spark at the tip.
 G(1);let a=[-.85,.06,0],tz=0;for(let i=0;i<7;i++){const k=i/6,z=[a[0]-.3+q.tup*.05*i*k,a[1]-.09+q.tup*.13*i*.5+S(time-i*.6)*.02,tz+=q.tail*.1*i*.45];B(a,z,.33-i*.042,.3-i*.042,sk);if(i%2)G(2),B([z[0],z[1]+.2-i*.02,z[2]],[z[0]-.12,z[1]+.42-i*.03,z[2]],.08,.02,c.crest),G(1);a=z;}J.tail=P(w3(...a));
 // Legs: bent elbows out to the side, feet on the floor while it crawls.
 let g=4;for(const[x,s,ph]of[[.62,1,.5],[.62,-1,0],[-.62,1,0],[-.62,-1,.5]]){const fore=x>0,h=w3(x,-.08,s*.34),a0=(p+(q.gallop?(fore?0:.5):ph))*TAU,sw=q.run?S(a0)*.42:0,lf=q.run?Math.max(0,C(a0))*.32:0;let f;
  if(q.air||(fore&&(q.paw>.05||q.pit>.4)))f=w3(x+(fore?.25+q.paw*.55:-.35),fore?-.62+q.paw*.55:-.72,s*.5);
  else f=[h[0]+(sw+(fore?.12:-.05))*cy-s*.2*sy,.1+lf,h[2]+(sw)*sy+s*.2*cy];
  const kn=lerp(h,f,.48);kn[0]+=(fore?-.14:.16)*cy-s*.2*sy;kn[2]+=s*.2*cy;kn[1]+=.06;G(g);cap(h,kn,.24,.17,sk);cap(kn,f,.16,.11,sk);
  const d=q.air?sub(f,kn):[cy,0,sy],e=norm(d);for(const k of[-.09,.02,.13])cap(f,add(add(f,e,.2),[-sy,0,cy],k),.085,.035,k>.1||k<0?sk:c.crest);if(fore&&s>0)J.paw=P(f);g++;}
 // Trunk, belly, zigzag stripe and crest.
 G(9);B([-.8,.02,0],[-.1,.1,0],.4,.47,sk);B([-.1,.1,0],[.75,.06,0],.47,.38,sk);G(10);B([-.55,-.2,0],[.65,-.18,0],.29,.27,c.belly);
 G(11);let o=null;for(let i=0;i<=6;i++){const y=i%2?.36:.22,z=w3(-.8+i*.25,y-.04,.3);if(o)cap(o,z,.045,.045,c.crest);o=z;}
 if(c.saddle){G(12);B([-.42,.42,0],[.22,.42,0],.2,.2,c.saddle);B([-.1,.3,.4],[-.1,-.2,.42],.06,.06,'gold');}
 G(13);for(let i=0;i<5;i++)B([-.55+i*.3,.44,0],[-.72+i*.3,.78+(i===2?.12:0),0],.12,.025,c.crest);
 // Neck and head: long snout, jaw that opens, bright eyes.
 const cn=C(q.nk),sn=S(q.nk),n0=[.8,.18,0],hd=(x,y,z)=>w3(n0[0]+.42+x*cn-y*sn,n0[1]+.3+x*sn+y*cn,z),HC=(a,z,r1,r2,m)=>cap(hd(...a),hd(...z),r1,r2,m);
 G(14);cap(w3(.62,.12,0),hd(-.02,-.04,0),.34,.28,sk);if(c.collar){G(15);const k=lerp(w3(.62,.12,0),hd(-.02,-.04,0),.6);cap(add(k,[-sy,0,cy],-.16),add(k,[-sy,0,cy],.16),.24,.24,c.collar);}
 G(16);const jw=q.jaw*.55;HC([.05,-.14,0],[.6*C(jw),-.14-.6*S(jw),0],.17,.1,c.belly);if(q.jaw>.3)HC([.15,-.12,0],[.5,-.14-.18*q.jaw,0],.12,.07,'crim');
 G(17);b.ell(P(hd(.05,.05,0)),.36*u,.32*u,sk);HC([.15,.02,-.05],[.68,-.03,-.02],.24,.14,sk);HC([.15,.02,.05],[.68,-.03,.02],.24,.14,sk);
 for(const s of[-1,1]){G(18);const v=hd(.2,.2,s*.2);cap(v,v,.13,.13,sk);const e=P(hd(.26,.23,s*.29));if(e[2]>P(hd(.1,.1,0))[2]){const X=Math.round(e[0]),Y=Math.round(e[1]);if(q.hurt)for(const[i,j]of[[-1,-1],[0,0],[1,1],[1,-1],[-1,1]])b.px(X+i,Y+j,INK);else{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)b.px(X+i,Y+j,c.eye);b.px(X+1,Y,INK);b.px(X+1,Y+1,INK);for(let i=-1;i<2;i++)b.px(X+i,Y-2,INK);}}}
 const no=P(hd(.8,.03,.08));b.px(no[0],no[1],INK);
 G(19);for(const[y,z,l]of[[.3,0,.62],[.2,-.18,.5],[.2,.18,.5]])HC([-.08,y,z],[-l,y+.3,z*1.9],.11,.025,c.crest);
 if(c.horn){G(20);HC([.55,.1,0],[.72,.5,0],.09,.025,c.horn);}
 if(streamer){G(21);for(let i=0;i<8;i++){const t=i/8*TAU,z=(i+1)/8*TAU;HC([C(t)*.24,.44,S(t)*.24],[C(z)*.24,.44,S(z)*.24],.06,.06,'crown');if(i%2===0)HC([C(t)*.24,.44,S(t)*.24],[C(t)*.27,.66,S(t)*.27],.06,.025,'crown');}}
 J.mouth=P(hd(.85,-.12,0));J.hR=J.mouth;return J;}
// ---- Light: trails, orbs and sparks -------------------------------------
const SMEAR={kame:'cyan',ninja:'violet',titan:'ember',trueno:'yel',esmeralda:'jade',bushido:'white',guardian:'sky'};
const MARK={hand:'hR',handB:'hL',foot:'fL',footB:'fR',tip:'tip'};
class Dry{constructor(){this.grp=0;}cap(){}ell(){}tri(){}px(){}set(){}}
// v0.91 · On the impact frames the weapon, fist or foot leaves a streak in the class colour, behind the body.
function smear(b,c,cls,q,st,p){if(!q.fx||!q.from||q.sm===undefined)return;const mark=MARK[q.sm]||'hR',pts=[],N=6;
 for(let i=0;i<=N;i++){const j=figure(new Dry(),c,cls,mixPose({...q.from,plant:q.plant,hip:q.hip},q,i/N),st,p,false)[mark];if(j)pts.push([j[0],j[1],-900]);}
 const from=p<.45?1:Math.floor(pts.length*.5);for(let i=from;i<pts.length;i++){const k=i/(pts.length-1);b.cap(pts[i-1],pts[i],.5+(k-1/N)*2.6,.5+k*2.6,'fx');}}
function spark(b,pt,r,turn,n=5){b.ell([pt[0],pt[1],pt[2]+30],r,r,'fx2',2);for(let i=0;i<n;i++){const a=i/n*TAU+turn,x=pt[0]+C(a)*(r+3),y=pt[1]+S(a)*(r+3);b.cap([x,y,pt[2]+30],[x+C(a)*2,y+S(a)*2,pt[2]+30],.8,.6,'fx2');}}
function bolt(b,pt,len,seed){let[x,y]=pt;const z=pt[2]+30;for(let i=0;i<len;i++){const nx=x+3.2,ny=y+(i%2?-1:1)*(1.5+((i*3+seed)%4));b.cap([x,y,z],[nx,ny,z],1.1,1.1,'fx2');x=nx;y=ny;}}
function light(b,c,cls,q,st,p,fr,J){const beat=fr*.9;
 if(c.creature){if(q.zap)bolt(b,J.mouth,q.zap>1?11:7,fr*3);if(q.charge)spark(b,J.mouth,1.5+q.charge*4,beat);else if(st==='idle'||st==='run')spark(b,J.tail,1.2+(fr%3)*.5,beat,3);return;}
 if(st==='power'){const go=fr>=POWER_RELEASE[cls],mid=J.hR&&J.hL?lerp(J.hR,J.hL,.5):J.hR;
  if(cls==='kame')spark(b,go?[mid[0]+5,mid[1],mid[2]]:mid,go?Math.max(1.5,8-(fr-10)*.5):1.5+fr*.5,beat,6);
  if(cls==='ninja')spark(b,J.hR,go?6.5:1.5+fr*.45,beat*1.6,6);
  if(cls==='trueno')spark(b,J.hR,go?4:1.5+fr*.35,beat,7);
  if(cls==='esmeralda'){spark(b,J.hR,go?5:2+fr*.3,beat,6);const o=J.book||J.hL;for(let i=0;i<3;i++){const a=beat*.4+i/3*TAU;b.ell([o[0]+C(a)*9,o[1]-4+S(a)*5,o[2]+30],1.3,1.3,'fx2',1);}}
  if(cls==='bushido'&&!go&&J.tip)spark(b,J.tip,1+(fr%3),beat,4);
  if(cls==='guardian'&&go&&fr<20&&J.tip)spark(b,J.tip,1.4,beat,4);return;}
 if(!STRIKES.has(st))return;
 if(cls==='esmeralda'&&q.fx)spark(b,q.sm==='handB'?J.hL:J.hR,p<.45?5:4,beat,6);
 if(cls==='trueno'&&q.fx&&(q.sm==='hand'||q.sm==='handB')){const h=J[MARK[q.sm]];spark(b,h,3,beat,4);bolt(b,h,4,fr*3);}
 if(cls==='kame'&&q.fx&&st==='k12')spark(b,J.hR,5,beat,6);}
function character(cls,skin,look=0){const list=CHARS[cls]||CHARS.kame,base=list[((Math.floor(Number(skin)||0)%4)+4)%4],k=Math.floor(Number(look)||0),v=k>0&&LOOKS[base.id]?LOOKS[base.id][(k-1)%LOOKS[base.id].length]:null;return v?Object.assign({},base,v):base;}
const REST_LZ=CRAWL;
function build(cls,skin=0,state='idle',frame=0,facing=1,streamer=false,look=0){
 const c=character(cls,skin,look),st=FRAMES[state]?state:'idle',n=FRAMES[st],fr=((Math.floor(frame)%n)+n)%n,p=fr/n,ramps={};
 ramps.fx=RAMP[c.aura||c.fxc||c.spark||SMEAR[cls]]||RAMP.glow;ramps.fx2=RAMP[c.spark||c.fxc||c.aura||'glow']||RAMP.glow;
 if(streamer){const acc=c.belt||c.top;if(acc)ramps[acc]=RAMP.crown;}
 const q0=c.creature?lizardPose(st,p,fr,n):pose(cls,st,p,fr,n),rest=c.creature?REST_LZ:REST_OF[cls];
 // A tall fighter or a long weapon that pokes out of the box is moved, and then pulled in a little.
 let tx=0,ty=0,b=draw(0);
 for(let k=0;k<14;k++){const[x0,x1,y0,y1]=b.bb;if(x0>=2&&x1<=W-3&&y0>=2&&y1<=H-3)break;
  const loose=!!q0.hip||st==='down'||st==='launched'||q0.air===1&&c.creature;tx+=x0<2?2-x0:x1>W-3?W-3-x1:0;tx=Math.max(-14,Math.min(14,tx));if(loose)ty=Math.max(0,Math.min(12,ty+(y0<2?2-y0:0)));b=draw(k);}
 return b.out(facing<0,ramps);
 function draw(k){const g=1-.07*k;let q=k?mixPose(rest,q0,g):{...q0};if(k)for(const f of['hip','plant','low','fx','hurt','sm','yaw','open','from','roll','run','air'])if(f in q0)q[f]=f==='air'&&!c.creature?q0.air*g*g:q0[f];
  const b=new Buf(.34);b.tx=tx;b.ty=ty;if(!c.creature)smear(b,c,cls,q,st,p);const J=c.creature?lizard(b,c,q,st,p,streamer):figure(b,c,cls,q,st,p,streamer);light(b,c,cls,q,st,p,fr,J);return b;}}

    return{W,H,CX,FEET,FRAMES,CHARS,LOOKS,POWER_RELEASE,character,build,comboMove};
    })();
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
    function pixelFighterSkins(archetype){return PxArt.CHARS[pixelFighterKind(archetype)].map(c=>c.name);}
    // Outfit names of one fighter: index 0 is the classic look, 1-4 the outfits.
    function pixelFighterLooks(archetype,skin=0){const c=PxArt.CHARS[pixelFighterKind(archetype)][pxSkinIndex(skin)];return [c.name,...(PxArt.LOOKS[c.id]||[]).map(v=>v.n)];}
    const pixelFighterCache=new Map(),MAX_PIXEL_FIGHTER_FRAMES=1600;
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
    const PX_TOP_ROW=Object.freeze({"kame":[56,61,68,55],"ninja":[72,76,67,71],"titan":[52,58,55,51],"trueno":[72,63,65,101],"esmeralda":[52,40,57,40],"bushido":[54,59,47,50],"guardian":[56,59,53,53]});
    // Same line for each outfit (looks 1-4) of each fighter.
    const PX_LOOK_TOP_ROW=Object.freeze({"kame":[[56,56,56,56],[61,61,61,61],[68,68,66,68],[55,55,55,55]],"ninja":[[72,72,70,72],[76,73,76,76],[64,67,67,67],[71,71,71,71]],"titan":[[52,52,49,52],[58,58,58,58],[55,55,55,54],[51,50,51,51]],"trueno":[[72,72,72,72],[63,63,63,63],[65,65,65,65],[101,101,101,101]],"esmeralda":[[52,52,52,52],[40,40,40,49],[57,57,57,57],[40,40,40,40]],"bushido":[[54,54,54,54],[59,59,57,59],[47,47,47,47],[50,50,50,50]],"guardian":[[56,56,56,56],[59,59,59,59],[53,53,53,53],[53,53,53,53]]});
    function pixelFighterHeadroom(archetype,r=17.5,skin=0,look=0){const lk=pxLookIndex(look),k=pixelFighterKind(archetype),sk=pxSkinIndex(skin);return (PX_FEET-(lk?PX_LOOK_TOP_ROW[k][sk][lk-1]:PX_TOP_ROW[k][sk]))*pixelFighterScale(r);}
    const PIXEL_FIGHTER=Object.freeze({width:PX_W,height:PX_H,centerX:PX_CX,feetY:PX_FEET,artHeight:PX_ART_HEIGHT,frames:PX_FRAMES,topRow:PX_TOP_ROW,lookTopRow:PX_LOOK_TOP_ROW,lookCount:PX_LOOK_COUNT,powerRelease:PxArt.POWER_RELEASE});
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
