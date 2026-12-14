// Shared by combat and the skill preview. Action counts belong to each combatant.
export const activation = Object.freeze({base:0.25,guaranteed:2,ultimateEvery:4});
export const skillChance = proc => activation.base + proc;
export const isUltimate = actions => actions % activation.ultimateEvery === 0;
export const skillLevelFor = member => 1 + member.awaken;
export const skillName = unit => unit.evolved ? unit.evolutionSkill : unit.skill;

export function skillStrength(unit, ultimate, special = true) {
  return (ultimate ? (unit.secret ? 1.80 : 1.67) : special ? 1.23 : 1) *
    (special ? 1 + (unit.skillLevel - 1) * 0.11 + (unit.evolved ? 0.09 : 0) : 1);
}
export const healAmount = (stats, strength) => Math.round(stats.mag * 1.1 * stats.heal * strength);
export const isMagical = technique => ['magic','burn','sleep','weaken','heal'].includes(technique);
export const rearAttackFactor = technique => isMagical(technique) || technique==='pierce' ? 1 : 0.88;
export const buffTurns = (ultimate,unit) => ultimate ? (unit?.secret ? 4 : 3) : 2;
export const debuffTurns = technique => technique==='sleep' ? 1 : 2;
export const statusChance = ultimate => ultimate ? 1 : 0.7;
export const modifiers = Object.freeze({haste:1.35,guard:1.36,weakenAttack:0.76,weakenDefense:0.82,burn:0.075});
export const burnAmount = maxHp => Math.max(1,Math.round(maxHp * modifiers.burn));
