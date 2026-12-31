import {readEngineSource} from './read-engine-source.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {arenaLink} from './arena-link.mjs';
const html=await readEngineSource();
const source=name=>{
 const match=html.match(new RegExp(`        function ${name}\\([\\s\\S]*?\\n        }\\n`));
 assert.ok(match,name);return match[0];
};
const line=text=>{const match=html.split('\n').find(row=>row.trim().startsWith(text));assert.ok(match,text);return match;};
const constant=name=>{
 const match=html.match(new RegExp(`        const ${name} = Object\\.freeze\\([\\s\\S]*?\\n        \\}\\);`));
 assert.ok(match,name);return match[0];
};
function display(){
 const saved=new Map(),inputs={showCombatNumbersToggle:{checked:false},showPowerTextToggle:{checked:false}};
 const e=vm.createContext({arenaLink,floatingTexts:[],showCombatNumbers:false,showPowerText:false,showEventIcons:false,showStatusIcons:false,showAimArrow:true,
  // The production toggle updates all eight display flags; the isolated VM
  // must supply the same defaults even when exercising just numbers/powers.
  showFighterNames:true,showSimulatedFighterNames:true,
  showFighterHpBars:true,showSimulatedFighterHpBars:true,
  showFighterEnergyBars:true,showSimulatedFighterEnergyBars:true,
  ARENA_START_DEFAULTS:{combatText:true,combatNumbers:true,eventIcons:true},MAX_FLOATING_TEXTS:120,ARENA_COMBAT_DISPLAY_KEY:'test-display',currentLanguage:'es',localizeText:s=>s,
  document:{getElementById:id=>inputs[id]},localStorage:{setItem:(k,v)=>saved.set(k,v),getItem:k=>saved.get(k)??null}});
 vm.runInContext(['spawnFloatingText','setCombatDisplayOption','loadCombatDisplayOptions'].map(source).join('\n'),e);
 return {e,saved,inputs};
}
test('Unicode damage and every special can reveal text, then return to icons without deleting their animations',()=>{
 const {e,inputs}=display();
 for(const text of ['−12','💥 −38','☄️ Onda','🌀 Esfera','💥 Coloso','⚡ Trueno','🌿 Enredadera'])e.spawnFloatingText(100,200,text);
 assert.equal(e.floatingTexts.length,7);assert.equal(e.floatingTexts[0].kind,'number');
 assert.equal(e.floatingTexts[2].text,'☄️');assert.equal(e.floatingTexts[3].text,'🌀');assert.equal(e.floatingTexts[6].text,'🌿');
 assert.ok(e.floatingTexts.every(ft=>!/[\p{L}\p{N}]/u.test(ft.text)));
 e.setCombatDisplayOption('numbers',true);e.setCombatDisplayOption('powerText',true);
 assert.equal(e.floatingTexts[0].text,'−12');
 for(const name of ['Onda','Esfera','Coloso','Trueno','Enredadera'])assert.ok(e.floatingTexts.some(ft=>ft.text.includes(name)));
 assert.equal(inputs.showCombatNumbersToggle.checked,true);assert.equal(inputs.showPowerTextToggle.checked,true);
 e.setCombatDisplayOption('numbers',false);e.setCombatDisplayOption('powerText',false);
 assert.equal(e.floatingTexts.length,7);assert.ok(e.floatingTexts.every(ft=>!/[\p{L}\p{N}]/u.test(ft.text)));
 e.setCombatDisplayOption('powerText',true);assert.ok(e.floatingTexts.at(-1).text.includes('Enredadera'));
});
test('explicit power kind supports translated labels and display preferences persist with safe defaults',()=>{
 const {e,saved}=display();e.setCombatDisplayOption('powerText',true);
 e.spawnFloatingText(1,1,'🌿 藤蔓','#00ff00',18,'power');assert.equal(e.floatingTexts[0].kind,'power');assert.ok(e.floatingTexts[0].text.includes('藤蔓'));
 e.showPowerText=false;e.loadCombatDisplayOptions();assert.equal(e.showPowerText,true);
 saved.set('test-display','{"numbers":"true","powerText":1}');e.loadCombatDisplayOptions();assert.equal(e.showPowerText,true);assert.equal(e.showCombatNumbers,true);
 saved.set('test-display','{"numbers":false,"powerText":false}');e.loadCombatDisplayOptions();assert.equal(e.showPowerText,false);assert.equal(e.showCombatNumbers,false);
 saved.set('test-display','{bad');e.loadCombatDisplayOptions();assert.equal(e.showCombatNumbers,true);
 // v1.27: the event icons start on and the status icons are opt-in; both are saved with the other display choices.
 saved.delete('test-display');e.loadCombatDisplayOptions();assert.equal(e.showEventIcons,true);assert.equal(e.showStatusIcons,false);
 saved.set('test-display','{"eventIcons":false}');e.loadCombatDisplayOptions();assert.equal(e.showEventIcons,false);
 e.setCombatDisplayOption('eventIcons',true);e.setCombatDisplayOption('statusIcons',true);assert.deepEqual([JSON.parse(saved.get('test-display')).eventIcons,JSON.parse(saved.get('test-display')).statusIcons],[true,true]);
 e.showEventIcons=e.showStatusIcons=false;e.loadCombatDisplayOptions();assert.equal(e.showEventIcons,true);assert.equal(e.showStatusIcons,true);
 // v1.106: the arrow beside your fighter starts on, and hiding it is saved.
 assert.equal(e.showAimArrow,true);e.setCombatDisplayOption('aimArrow',false);e.showAimArrow=true;e.loadCombatDisplayOptions();assert.equal(e.showAimArrow,false);
 const before=e.floatingTexts.length;for(let i=0;i<500;i++)e.spawnFloatingText(1,1,'−12');assert.equal(e.floatingTexts.length,120);assert.ok(before<120);
});
function balance(){
 const keys=['kame','ninja','titan','trueno','esmeralda','bushido','guardian'];
 const commands=['!kame','!rasen','!coloso','!trueno','!enred','!katana','!giro'];
 const e=vm.createContext({arenaLink,CLASS_KEY_ORDER:keys,CLASS_COMMANDS:Object.fromEntries(keys.map((k,i)=>[k,{powers:[commands[i]]}])),
  ARENA_BASE_MELEE_DAMAGE:12,activeMode:'iso',arenaCombatRules:{damage:1,classRule:'any',powerMode:'full'}});
 vm.runInContext([constant('ARENA_CLASS_SHEET'),constant('ARENA_CLASS_BALANCE'),constant('ARENA_CLASS_BALANCE_BY_MODE'),line('const ARENA_TRUENO_STYLE_BY_MODE'),line('function arenaClassNumbersByMode('),line('function arenaClassBalance('),line('function arenaClassStyleOf('),constant('ARENA_CLASS_STYLE'),constant('ARENA_CLASS_RIVALRIES'),constant('ARENA_LIVE_POWER'),constant('ARENA_POWER_RANGE'),source('arenaPowerRange'),source('getArenaClassDamageMultiplier'),source('arenaClassPowersAllowed'),source('getArenaBalanceSnapshot')].join('\n'),e);return e;
}
test('all 21 class/mode inspection rows read the native engine profile and the punch of each class',()=>{
 const e=balance(),expected=[52,50,68,52,58,54,53]; // v1.57 · PolKent: one sheet for the duel, Smash and the arena
 for(const mode of ['1v1','smash','iso']){
  const snapshot=e.getArenaBalanceSnapshot(mode);
  assert.equal(snapshot.mode,mode);assert.deepEqual(Array.from(snapshot.rows,r=>r.base),[13,12,13,12,12,13,12]);
  assert.deepEqual(Array.from(snapshot.rows,r=>r.special),expected);
  assert.equal(Object.isFrozen(snapshot),true);assert.equal(Object.isFrozen(snapshot.rows),true);assert.equal(Object.isFrozen(snapshot.rows[0]),true);
 }
});
test('the rule for class numbers can bring back a sheet per mode, and the lightning says how much each jump hurts',()=>{
 const e=balance(),specials=mode=>Array.from(e.getArenaBalanceSnapshot(mode).rows,r=>r.special),jumps=mode=>Array.from(e.getArenaBalanceSnapshot(mode).rows[3].jumps);
 assert.deepEqual(jumps('iso'),[52,13,5]);assert.equal(e.getArenaBalanceSnapshot('iso').rows[3].speed,1.03);
 e.arenaCombatRules.classNumbers='mode';
 assert.deepEqual([specials('1v1'),specials('smash'),specials('iso')],[[52,42,66,50,58,56,56],[50,54,80,36,46,52,45],[44,56,70,32,42,50,34]]);
 assert.deepEqual(jumps('iso'),[32,16,8]);assert.equal(e.getArenaBalanceSnapshot('iso').rows[3].speed,1.06);
});
test('round inspection applies damage, disabled powers and allowed classes without changing the underlying rules',()=>{
 const e=balance();e.arenaCombatRules.damage=1.25;
 let data=e.getArenaBalanceSnapshot('1v1','round');assert.equal(data.rows[0].base,16);assert.equal(data.rows[1].base,15);assert.equal(data.rows[0].special,65);
 e.arenaCombatRules.powerMode='noSpecials';data=e.getArenaBalanceSnapshot('iso','round');assert.ok(data.rows.every(row=>row.special===0&&row.base===(row.nominalBase===13?16:15)));
 e.arenaCombatRules.classRule='kame';data=e.getArenaBalanceSnapshot('iso','round');assert.equal(data.rows[0].base,16);assert.ok(data.rows.slice(1).every(row=>row.base===0&&!row.allowed));
 const before=JSON.stringify(e.arenaCombatRules);data=e.getArenaBalanceSnapshot('iso','nominal');assert.equal(data.rows[1].special,50);assert.equal(JSON.stringify(e.arenaCombatRules),before);
});
test('the inspector includes each counter and prey while neutral inspection preserves the native profile',()=>{
 const e=balance();
 let data=e.getArenaBalanceSnapshot('iso','nominal','titan');
 assert.equal(data.targetClass,'titan');assert.equal(data.rows[0].base,14);assert.equal(data.rows[0].special,57);assert.equal(data.rows[0].matchupMultiplier,1.1);
 assert.equal(data.rows[3].base,11);assert.equal(data.rows[3].special,47);assert.equal(data.rows[3].matchupMultiplier,.9);
 assert.equal(data.rows[2].special,68);assert.equal(data.rows[2].matchupMultiplier,1);
 e.arenaCombatRules.damage=1.25;data=e.getArenaBalanceSnapshot('smash','round','titan');assert.equal(data.rows[0].special,72);
 data=e.getArenaBalanceSnapshot('iso','nominal','neutral');assert.equal(data.targetClass,null);assert.equal(data.rows[1].special,50);
});
test('Settings has one footer version and no header version; the balance vocabulary covers all eight locales',()=>{
 assert.doesNotMatch(html,/id="arenaSettingsVersion"/);assert.match(html,/id="arenaVersionInfo" data-no-translate[^>]*>Arena Live v\d+\.\d+/);
 assert.doesNotMatch(html,/id="arenaObsCalibrationTitle"[^>]*>[^<]*v0\./);
 const e=vm.createContext({arenaLink});vm.runInContext(constant('ARENA_BALANCE_COPY')+'\nglobalThis.copy=ARENA_BALANCE_COPY;',e);
 assert.equal(Object.keys(e.copy).length,8);for(const words of Object.values(e.copy)){assert.equal(words.length,33);assert.ok(words.every(w=>typeof w==='string'&&w.length>0));}
});
test('v1.27 saved settings that still hold the old factory value follow the new one, once, and changed ones stay',()=>{
 const code=html.match(/\(function migrateArenaFactorySettings\(\)\{[\s\S]*?\n        \}\)\(\);/)[0];
 const run=(entries)=>{const m=new Map(entries.map(([k,v])=>[k,JSON.stringify(v)]));
  const e=vm.createContext({arenaLink,ARENA_RUNTIME_KEY:'arenaLiveRuntimeV1',localStorage:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}});vm.runInContext(code,e);
  return {get:k=>JSON.parse(m.get(k)),again:()=>vm.runInContext(code,e),m};};
 const a=run([['arenaLiveCombatRulesV04',{movement:.5,maxHp:500}],['arenaLiveObsCalibrationV01',{offset:9,footer:80,format:'21'}],['arenaLiveNarratorV1',{rest:'text',volume:40}],['arenaLiveRuntimeV1',{quality:'performance'}]]);
 assert.deepEqual([a.get('arenaLiveCombatRulesV04'),a.get('arenaLiveObsCalibrationV01'),a.get('arenaLiveNarratorV1'),a.get('arenaLiveRuntimeV1')],[{movement:.75,maxHp:500},{offset:9,footer:80,format:'16'},{rest:'device',volume:40},{quality:'high'}]);
 a.m.set('arenaLiveCombatRulesV04','{"movement":0.5}');a.again();assert.equal(a.get('arenaLiveCombatRulesV04').movement,.5,'a later choice of the old value is kept');
 const b=run([['arenaLiveCombatRulesV04',{movement:1.5}],['arenaLivePortableV1',{count:8}],['arenaLiveRuntimeV1',{quality:'performance'}]]);
 assert.equal(b.get('arenaLiveCombatRulesV04').movement,1.5);assert.equal(b.get('arenaLiveRuntimeV1').quality,'performance','phones keep light graphics');
});
