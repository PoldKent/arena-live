import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Script} from 'node:vm';
import {buildMobile,packMobile,unpackMobile,compactScript} from '../tools/build-mobile.mjs';

test('current release is under 850 KB plus the recorded voice, fully offline and decompresses losslessly',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'arena-mobile-release-'));
    try{
        const limit=850000+(await readFile(new URL('../engine/arena-voice.js',import.meta.url))).length+(await readFile(new URL('../portable/mobile-faces.js',import.meta.url))).length;
        const a=await buildMobile(join(dir,'one.html'));
        const b=await buildMobile(join(dir,'two.html'));
        assert.equal(a.sha256,b.sha256,'deterministic export');
        assert.ok(a.bytes<=limit,'maximum 850,000 bytes plus the voice');
        const wrapped=await readFile(a.path,'utf8');
        assert.ok(Buffer.byteLength(wrapped)<=limit);
        assert.ok(wrapped.includes('Arena Live v'+a.version+' · Móvil'),'wrapper title must match build version');
        assert.doesNotMatch(wrapped,/<(?:script|link)\b[^>]+(?:src|href)\s*=/i);
        // The recorded voice makes this text too long for one regular expression.
        const encoded=wrapped.split('"').find(text=>text.length>=10000&&!/[^A-Za-z0-9+/=]/.test(text));
        assert.ok(encoded,'offline payload embedded in the HTML');
        const html=unpackMobile(encoded);
        assert.ok(html.length>500000,'full unabridged game restored');
        assert.equal(unpackMobile(packMobile(html)),html);
        assert.equal(Buffer.byteLength(html),a.unpackedBytes);
        assert.doesNotMatch(html,/<(?:script|link)\b[^>]+(?:src|href)\s*=/i);
        assert.match(html,/ARENA_PORTABLE_BUILD/);
        assert.match(html,/arena-mobile-offline/);
        assert.match(html,/actionLayer\.id='arenaMobileActionLayer'/);
        assert.doesNotMatch(html,/arenaMobileFrameFormat|arenaMobileFrameGuide/);
        assert.match(html,/arenaMobileMatchShortcut/);
        assert.doesNotMatch(html,/arenaDesktopQuickPanel|arenaDesktopMatchBtn|ARENA_DESKTOP_QUICK_BEGIN/,'desktop-only operator UI must not inflate mobile HTML');
        assert.match(html,/No mostrar de nuevo/);
        assert.match(html,/id="arenaPortableFullscreen"/);
        assert.match(html,/arenaMobileShowTestDrawer/);
        assert.match(wrapped,/DOMContentLoaded",startArena/,'standalone document replacement begins after the wrapper finishes parsing');
        assert.match(html,/function arenaMobileInstallSettingsDragging/,'settings panel shares the existing drag controller');
        assert.match(html,/data-mobile-phase="COMBAT"/,'lobby hides only the player touch controls');
        assert.match(html,/#arenaStreamerSkillsDock\{position:fixed!important/,'skills are pinned to their own physical screen layer');
        assert.match(html,/button\.textContent='×'/,'menu must use the standard close icon');
        assert.match(html,/#arenaTopBarInner\{[^}]*flex-direction:row!important/,'all top controls must remain in one banner row');
        assert.match(html,/#arenaMobileFloating\{[^}]*background:transparent!important;border:0!important/,'the top toolbar frame must be removed');
        assert.match(html,/html:not\(\.arena-mobile-offline\) #card-9x16:fullscreen \.arena-fullscreen-exit-button/,'no duplicate mobile fullscreen exit icon');
        assert.match(html,/arenaPortableTestTransparency/);
        assert.match(html,/Modo espectador/);
        assert.match(html,/Modo jugador/);
        for(const name of ['core','render','audio','settings','balance-evidence']){
            const path='engine/arena-'+name+'.js';
            const source=(await readFile(new URL('../'+path,import.meta.url),'utf8')).replace(/\r\n?/g,'\n');
            assert.ok(html.includes(compactScript(source.replace(/<\/script/gi,'<\\/script'))),path+' was not modified');
        }
        const [manifest]=[html.match(/<script id="arena-mobile-build">const ARENA_PORTABLE_BUILD=Object\.freeze\((\{[^;]+\})\);<\/script>/)?.[1]];
        assert.ok(manifest,'embedded source manifest');
        assert.equal(JSON.parse(manifest).version,a.version);
        for(const [,source]of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))new Script(source);
    }finally{await rm(dir,{recursive:true,force:true});}
});
