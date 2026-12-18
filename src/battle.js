const config = {battle: {rounds: 18, step: 570, comboAttack: 0.04, comboDefense: 0.035, bossSupport: 0.015}};
import {activation,skillChance,isUltimate,skillName,skillStrength,healAmount,isMagical,rearAttackFactor,buffTurns,debuffTurns,statusChance,modifiers,burnAmount} from './skill-rules.js?v=0.17';
import { byId, stats, newMember, seeded, lineup, comboFor } from './game.js?v=0.23';


const advantages = { fire: 'wood', wood: 'water', water: 'fire', light: 'dark', dark: 'light' };
export const affinity = (attack, defense) =>
  advantages[attack] === defense ? 1.27 : advantages[defense] === attack ? 0.79 : 1;
export const damage = (attack, defense, multiplier = 1) =>
  Math.max(1, Math.round(attack * (100 / (100 + defense * 2.25)) * multiplier));
export const effects = { guard: '守り', haste: '加速', weaken: '弱体', sleep: '眠り', burn: 'やけど' };
export const skillHelp = {
  strike: '前衛に強い一撃',
  magic: '魔法で相手の前衛を攻撃',
  pierce: '後衛を狙う一撃',
  heal: '最も傷ついた仲間を回復',
  guard: '味方全体に守りを付与',
  haste: '味方全体を加速',
  weaken: '相手の攻撃と防御を低下',
  sleep: '相手の次の行動を止める',
  burn: 'ターンごとに追加ダメージ',
};
const alive = (units) => units.filter((u) => u.hp > 0);
const snapshot = (units) =>
  units.map((u) => ({ key: u.key, hp: u.hp, max: u.stats.hp, effects: Object.keys(u.effects) }));

export const enemyDifficulty = (n=1) => n<=20?1:n<=40?1.10:n<=60?1.20:n<=80?1.30:1.45;
export function enemiesFor(floor) {
  const boost=floor.legacy?1:enemyDifficulty(floor.number);
  return floor.enemies.map((id, i) => {
    const slot = floor.slots[i],
      boss = floor.boss && i === 0;
    const member = { ...newMember(), level: floor.level + (boss ? 1 : 0), evolved: boss };
    const s = stats(byId[id], member);
    for (const key of ['hp', 'atk', 'mag', 'def', 'res'])
      s[key] = Math.round(s[key] * floor.scale * boost * (boss ? 1.13 : 1));
    if(!floor.legacy&&floor.number>=70)s.spd=Math.round(s.spd*1.06);
    return {
      ...byId[id],
      slot,
      level: member.level,
      boss,
      evolved: boss,
      skillLevel: 1,
      stats: { ...s, heal: 1, proc: 0 },
    };
  });
}
export function simulateBattle(allies, enemies, { seed = 1, combo = 0, boss = false, sortieBoost = null } = {}) {
  const random = seeded(seed),
    { battle } = config;
  const toUnit = (u, side) => {
    const stats = { ...u.stats };
    if (side === 0 && sortieBoost !== null) {
      for (const key of ['atk','mag','def','res']) stats[key]=Math.round(stats[key]*(1+sortieBoost));
    } else if (side === 0 && combo) {
      const boost = combo * (battle.comboAttack + (boss ? battle.bossSupport : 0));
      for (const key of ['atk', 'mag']) stats[key] = Math.round(stats[key] * (1 + boost));
      for (const key of ['def', 'res'])
        stats[key] = Math.round(stats[key] * (1 + combo * battle.comboDefense));
    }
    return {
      ...u,
      side,
      stats,
      key: `${side}-${u.slot}`,
      hp: Math.ceil(stats.hp * (u.hpRatio ?? 1)),
      effects: {},
      damage: 0,
      healing: 0,
      actions: 0,
    };
  };
  const teams = [allies.map((u) => toUnit(u, 0)), enemies.map((u) => toUnit(u, 1))],
    units = teams.flat();
  const initial = snapshot(units),
    events = [];
  function act(actor, target, amount, kind, label, visual = {}) {
    events.push({
      actor: actor.key,
      target: target.key,
      amount,
      kind,
      label,
      critical: false,
      element: actor.element,
      ...visual,
      state: snapshot(units),
    });
  }
  function hit(actor, target, amount, kind, label, visual) {
    const dealt = Math.min(target.hp, amount);
    target.hp -= dealt;
    actor.damage += dealt;
    act(actor, target, dealt, kind, label, visual);
  }
  function applyStatus(target, status, turns, source) {
    target.effects[status] = { turns, source };
  }
  for (let round = 0; round < battle.rounds && teams.every((team) => alive(team).length); round++) {
    const order = alive(units).sort(
      (a, b) =>
        b.stats.spd * (b.effects.haste ? modifiers.haste : 1) - a.stats.spd * (a.effects.haste ? modifiers.haste : 1) ||
        a.slot - b.slot,
    );
    for (const actor of order) {
      if (!actor.hp || !teams.every((team) => alive(team).length)) continue;
      const slept = !!actor.effects.sleep;
      if (actor.effects.burn) {
        const source = actor.effects.burn.source;
        hit(source, actor, burnAmount(actor.stats.hp), 'status', 'やけど', {
          element: 'fire',
          technique: 'burn',
        });
      }
      if (!actor.hp) continue;
      actor.actions++;
      const foes = alive(teams[1 - actor.side]),
        friends = alive(teams[actor.side]);
      if (slept) {
        act(actor, actor, 0, 'status', '眠りでおやすみ');
      } else {
        const ultimate = isUltimate(actor.actions);
        const special = ultimate || actor.actions === activation.guaranteed || random() < skillChance(actor.stats.proc);
        const technique = special ? actor.effect : actor.role === 'magic' ? 'magic' : 'strike';
        const label = ultimate
          ? `必殺技・${skillName(actor)}`
          : special
            ? skillName(actor)
            : technique === 'magic'
              ? '魔法攻撃'
              : '通常攻撃';
        const front = foes.filter((u) => u.slot < 3),
          rear = foes.filter((u) => u.slot >= 3);
        const group = technique === 'pierce' && rear.length ? rear : front.length ? front : foes;
        const target = group[Math.floor(random() * group.length)];
        const wounded = [...friends].sort((a, b) => a.hp / a.stats.hp - b.hp / b.stats.hp)[0];
        const strength = skillStrength(actor,ultimate,special);
        if (technique === 'heal' && wounded.hp < wounded.stats.hp) {
          const healed = Math.min(
            wounded.stats.hp - wounded.hp,
            healAmount(actor.stats,strength),
          );
          wounded.hp += healed;
          actor.healing += healed;
          act(actor, wounded, healed, 'heal', label, { technique, ultimate });
        } else if (technique === 'guard' || technique === 'haste') {
          for (const friend of friends) applyStatus(friend, technique, buffTurns(ultimate,actor), actor);
          act(actor, actor, 0, 'buff', label, {
            technique,
            ultimate,
            recipients: friends.map((friend) => friend.key),
          });
        } else {
          const magical = isMagical(technique);
          const attack = actor.stats[magical ? 'mag' : 'atk'] * (actor.effects.weaken ? modifiers.weakenAttack : 1);
          const guarded = Boolean(target.effects.guard);
          const matchup = affinity(actor.element, target.element);
          const defense =
            target.stats[magical ? 'res' : 'def'] * (guarded ? modifiers.guard : 1) * (target.effects.weaken ? modifiers.weakenDefense : 1);
          const critical = random() < actor.stats.crit / 100;
          if (special && effects[technique] && (ultimate || random() < statusChance(false)))
            applyStatus(target, technique, debuffTurns(technique), actor);
          const positioning = actor.slot >= 3 ? rearAttackFactor(technique) : 1;
          hit(
            actor,
            target,
            damage(
              attack,
              defense,
              strength * matchup * (critical ? 1.55 : 1) * positioning * (0.94 + random() * 0.12),
            ),
            ultimate ? 'ultimate' : 'hit',
            label,
            {
              critical,
              ultimate,
              technique,
              matchup,
              guarded,
              ranged: magical || technique === 'pierce' || actor.slot >= 3,
              thunder: special && actor.id === 'tiger',
            },
          );
        }
      }
      for (const [status, effect] of Object.entries(actor.effects))
        if (--effect.turns <= 0) delete actor.effects[status];
    }
  }
  const won = alive(teams[0]).length > 0 && alive(teams[1]).length === 0;
  return {
    won,
    combo,
    boss,
    initial,
    events,
    final: snapshot(units),
    timedOut: teams.every((team) => alive(team).length),
    summary: teams[0].map(({ id, damage, healing }) => ({ id, damage, healing })),
  };
}
export const battleFor = (game, floor, seed, teamId = game.active) =>
  simulateBattle(lineup(game, teamId), enemiesFor(floor), {
    seed,
    combo: comboFor(game, teamId),
    boss: floor.boss,
  });
export function battleDelay(speed, result) {
  const steps = result.events.length + 1;
  const minimum = result.boss ? 20000 : 15000,
    maximum = result.boss ? 38000 : 28000;
  const total = Math.max(minimum, Math.min(maximum, steps * config.battle.step));
  return total / steps / speed;
}
