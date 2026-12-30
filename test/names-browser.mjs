// v1.98 · The revision of the 19 points: names stay as they are, outfits speak every language, one word for each thing. Simulated; no LIVE connection.
import assert from 'node:assert/strict';
import {openTestApp} from './browser-test-env.mjs';
const app=await openTestApp(4199),errors=[],LANGUAGES=['es','en','fr','de','zh','ja','pt','it'];
const check=async(name,fn)=>{await fn();console.log('PASS',name);};
try{
    const page=await app.browser.newPage({viewport:{width:1366,height:768}});page.on('pageerror',e=>errors.push(e.stack));
    await page.route('https://**',r=>r.abort());
    await page.addInitScript(()=>{window.arenaTestStart={phone:false,gamePace:1,autoChat:false,autoAudienceRate:1,socialBoost:1,fighters:12,language:'es'};});
    await page.goto(app.url,{waitUntil:'load'});await page.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized);
    await check('a name is never translated, and the text around it is',async()=>{
        const r=await page.evaluate(languages=>{const names=['Guerrero Azul','Pelea Final','Rey del Golpe'],out={};
            for(const l of languages.slice(1)){for(const n of names)keepArenaName(n);out[l]=names.flatMap(n=>[n,n.toUpperCase(),n+' · 1/3','🥊 '+n+': 3']).filter(text=>{const name=names.find(n=>text.toUpperCase().includes(n.toUpperCase()));return !localizeText(text,l).toUpperCase().includes(name.toUpperCase());});}
            out.around=localizeText('Rey del Golpe · Guerrero','en');return out;},LANGUAGES);
        assert.equal(r.around,'Rey del Golpe · Warrior');for(const l of LANGUAGES.slice(1))assert.deepEqual(r[l],[],l);
    });
    await check('every outfit of the 28 fighters has its name in eight languages',async()=>{
        const missing=await page.evaluate(languages=>{const looks=new Set();for(const kind of ['kame','ninja','titan','trueno','esmeralda','bushido','guardian'])for(let skin=0;skin<4;skin++)for(const look of ArenaRender.pixelFighterLooks(kind,skin).slice(1))looks.add(look);
            return [looks.size,[...looks].filter(look=>{const row=ARENA_LOOK_NAMES.get(look);return !row||row.length!==languages.length||row.some(v=>!v?.trim());})];},LANGUAGES);
        assert.ok(missing[0]>=100,missing[0]);assert.deepEqual(missing[1],[]);
    });
    await check('a gift says in the chat the same name as on the screen',async()=>{
        await page.evaluate(()=>{for(let i=0;i<4;i++)joinArenaBot();});await page.waitForFunction(()=>fighters.length>1);
        for(const l of ['es','en','ja']){
            const r=await page.evaluate(async l=>{setLanguage(l);triggerSocialEvent('gift',fighters[0],1);await new Promise(r=>setTimeout(r,120));
                return [ARENA_ENGAGE_COPY[l].tiers,[...document.querySelectorAll('#chatFeed > *')].map(n=>n.textContent).at(-1)||''];},l);
            assert.ok(r[0].some(tier=>r[1].includes(tier)),l+': '+JSON.stringify(r));
        }
    });
    await check('each tab of Ajustes shows its own title and lights itself; opening Ajustes closes an open help',async()=>{
        await page.evaluate(()=>{setLanguage('es');toggleSettingsModal(true);});
        for(const [tab,title] of [['combat','Reglas'],['classes','Equilibrio por clase'],['audience','Público y chat'],['broadcast','Pantallas y OBS'],['audio','Sonido e idioma'],['advanced','Avanzados'],['match','Partida']]){
            await page.locator(`[data-settings-tab=${tab}]`).first().click();await page.waitForTimeout(450);
            const r=await page.evaluate(()=>{const m=document.getElementById('settingsPauseModal'),box=m.getBoundingClientRect();return [document.querySelector('#arenaSettingsTabs [aria-selected=true]')?.dataset.settingsTab,
                [...m.querySelectorAll('summary,h2,h3')].filter(n=>n.checkVisibility()).filter(n=>{const b=n.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;return b.width&&y>box.top&&y<box.bottom&&m.contains(document.elementFromPoint(x,y));}).map(n=>n.textContent.trim())];});
            assert.equal(r[0],tab);assert.ok(r[1].some(t=>t.includes(title)),tab+': '+JSON.stringify(r[1]));
        }
        await page.locator('#settingsPauseModal .arena-help-i:visible').first().click();
        assert.equal(await page.evaluate(()=>{return document.getElementById('arenaHelpTip')?.classList.contains('is-on')===true;}),true);
        assert.equal(await page.evaluate(()=>{toggleSettingsModal(false);toggleSettingsModal(true);return document.getElementById('arenaHelpTip')?.classList.contains('is-on')===true;}),false);
        await page.evaluate(()=>toggleSettingsModal(false));
    });
    await check('no screen of the stream in Spanish says lobby, 1v1, Isométrico, Batalla or Berserk',async()=>{
        const words=()=>page.evaluate(()=>{const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(w.nextNode()){const p=w.currentNode.parentElement,t=w.currentNode.textContent.trim();if(t&&!p.closest('script,style,.arena-narrator')&&/\blobby\b|\b1 ?vs? ?1\b|isom[ée]tric|\bbatalla\b|berserk/i.test(t))out.push(t);}
            for(const n of document.querySelectorAll('[title],[aria-label],[placeholder]'))for(const a of ['title','aria-label','placeholder']){const t=n.getAttribute(a)||'';if(/\blobby\b|\b1 ?vs? ?1\b|isom[ée]tric|\bbatalla\b|berserk/i.test(t))out.push(a+': '+t);}return [...new Set(out)];});
        assert.deepEqual(await words(),[]);
        await page.evaluate(()=>{for(let i=0;i<11;i++)joinArenaBot();startCombatFromLobby();});await page.waitForTimeout(600);assert.deepEqual(await words(),[]);
        for(const left of [6,2]){await page.evaluate(left=>{for(const f of fighters.filter(f=>!f.eliminated).slice(left)){f.eliminated=true;f.hp=0;}},left);await page.waitForTimeout(1200);assert.deepEqual(await words(),[]);}
    });
    await check('in Modo OBS the 16:9 view speaks the chosen language like the 9:16 one',async()=>{
        const r=await page.evaluate(async()=>{setLanguage('en');toggleArenaDualFullscreen();await new Promise(r=>setTimeout(r,700));const w=fighters.find(f=>!f.eliminated);triggerVictoryScreen(w,ArenaCore.result(fighters,w,{eliminations:[]}));await new Promise(r=>setTimeout(r,250));
            return ['16','9'].map(s=>document.getElementById('victoryHeading'+s).textContent);});
        assert.deepEqual(r,['ARENA CHAMPION!','ARENA CHAMPION!']);
    });
    assert.deepEqual(errors,[]);
}finally{await app.close();}
