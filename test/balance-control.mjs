// Study-only intervention. It never runs in the shipped page or bridge.
// Restore the previous Arena profile and Warrior targeting on the same corrected engine.
import assert from 'node:assert/strict';
export function applyBalanceControl(html){
    const previous={kame:{damage:38,windup:34,targets:3},ninja:{damage:60,windup:20,targets:1},titan:{damage:38,windup:34,targets:3},trueno:{damage:32,windup:34,targets:3},esmeralda:{damage:60,windup:20,targets:1}};
    const native='smash:ARENA_CLASS_SHEET, iso:ARENA_CLASS_SHEET';
    assert.ok(html.includes(native),'Native Arena profile not found');
    html=html.replace(native,`smash:ARENA_CLASS_SHEET, iso:Object.freeze({...ARENA_CLASS_SHEET,...${JSON.stringify(previous)}})`);
    const current='const policy = ArenaCore.combatTargetPolicy(attacker.archetypeKey,arenaRuntime);';
    if(html.includes(current))return html.replace(current,"const policy = ArenaCore.combatTargetPolicy(attacker.archetypeKey,{...arenaRuntime,warriorTargeting:'always'});").replace("'class-priority-local'","'class-priority-shinobi-local-control'");
    const target=/if \(preferSameClass\) return arenaRuntime\.warriorTargeting==='always'\?preferred:[\s\S]*?\?preferred:closest;/;
    assert.match(html,target,'Native Warrior local policy not found');
    return html.replace(target,'if (preferSameClass) return preferred;').replace("'class-priority-local'","'class-priority-shinobi-local-control'");
}
