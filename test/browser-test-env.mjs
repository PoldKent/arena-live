import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {chromium} from 'playwright';
export const root=fileURLToPath(new URL('../',import.meta.url));
export async function openTestApp(port=4176) {
    const server=spawn(process.execPath,['bridge/server.mjs'],{cwd:root,env:{...process.env,PORT:String(port)}});
    let output='';
    await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('Test server timeout: '+output)),10000);
        server.stdout.on('data',data=>{output+=data;if(output.includes('Arena Live:')){clearTimeout(timer);resolve();}});
        server.stderr.on('data',data=>{output+=data;});
        server.once('error',reject);server.once('exit',code=>{clearTimeout(timer);reject(Error('Server exited '+code+': '+output));});
    });
    const options={headless:true,args:['--disable-gpu']};
    if(process.env.ARENA_BROWSER_EXECUTABLE)options.executablePath=process.env.ARENA_BROWSER_EXECUTABLE;
    if(process.env.ARENA_BROWSER_LIBRARY_PATH)options.env={...process.env,LD_LIBRARY_PATH:process.env.ARENA_BROWSER_LIBRARY_PATH};
    let browser;
    try {browser=await chromium.launch(options);}catch(error){server.kill();throw error;}
    return {server,browser,url:'http://127.0.0.1:'+port,
        async close(){await browser.close();if(server.exitCode===null){const exit=once(server,'exit');server.kill('SIGINT');const timeout=setTimeout(()=>server.kill('SIGKILL'),3000);await exit;clearTimeout(timeout);}}
    };
}

// v0.67 changed the start of every mode (12 fighters, Auto-Audiencia on, specials only from commands,
// slower pace, performance graphics, Ventaja cerca targeting, damage numbers shown). The browser checks
// v1.27 changed it again (English, pace and movement 0.75×, 4× bots) and v1.45 the phone. The browser checks
// were written for the start before that, so they put it back and keep testing what each check names.
export const classicStartScript=()=>{
    window.arenaTestStart={phone:false,gamePace:.75,autoChat:false,autoAudienceRate:1,socialBoost:1,fighters:2,language:'es',combatNumbers:true};
    window.arenaClassicRuntime={specialSource:'both',quality:'balanced',warriorTargeting:'local',shinobiTargeting:'local',titanTargeting:'nearest',lightningTargeting:'nearest',spiritTargeting:'nearest',bushidoTargeting:'nearest',guardianTargeting:'nearest'};
};
export async function useClassicStart(page){
    await page.waitForFunction(()=>window.ArenaLive&&arenaLiveInitialized);
    await page.evaluate(()=>{
        for(const [key,value] of Object.entries(arenaClassicRuntime))setArenaRuntimeOption(key,value);
        setCombatDisplayOption('numbers',false);setCombatDisplayOption('powerText',false);
        // The stage checks measure the tall 9:21 carrier; v1.27 starts at 9:16. The event icons were off before v1.27.
        setArenaObsCalibration('format','21');setCombatDisplayOption('eventIcons',false);
        setArenaEngageOption('stands',false); // v1.79 · the older checks expect whoever joins to be fighting at once
    });
}

// v1.87 · Every lobby opens empty and a bot comes about every 30 seconds. The checks about something else bring at once everyone
// the lobby waits for, by the same way in: the stands, first the champion and then the line.
export const fullLobbyScript=()=>{window.fullLobby=()=>{
    const call=()=>{if(arenaFixedMode())while(callArenaFixedNext());else for(const seat of [...arenaStands.queue])callArenaStands(seat);};
    call();// No starting number since v1.88: the checks keep the one they were written for.
    const size=arenaChosenFighters!==null||arenaCalmActive()?999:arenaShowActive()?12:(window.arenaTestStart?.fighters??12)+(arenaFixedMode()?4:0),most=Math.min(arenaLobbyMissing(),size-fighters.length-arenaStandsNew().length);for(let n=0;n<most&&joinArenaBot();n++);call();
    return fighters.length;
};};
