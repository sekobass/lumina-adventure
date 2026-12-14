import {stats} from './game.js?v=0.17';
import {
  activation,skillChance,skillLevelFor,skillName,skillStrength,healAmount,isMagical,
  rearAttackFactor,buffTurns,debuffTurns,statusChance,modifiers
} from './skill-rules.js?v=0.17';

const categories = {
  strike:['物理攻撃','前衛'],
  magic:['魔法攻撃','後衛'],
  heal:['回復','後衛'],
  guard:['防御','前衛'],
  haste:['味方強化','後衛'],
  weaken:['状態異常','後衛'],
  sleep:['状態異常','後衛'],
  burn:['状態異常','後衛'],
  pierce:['特殊攻撃','前衛']
};
export const skillRole = monster => categories[monster.effect][0];
const percent = ratio => Math.round(ratio*100);
const decimal = value => Number(value.toFixed(3));
const front = '敵の前衛1体。前衛がいなければ生存中の敵1体';
const rear = '敵の後衛1体。後衛がいなければ前衛、それもいなければ生存中の敵1体';
const buffNote = '残り回数は効果を受けた仲間の行動終了時に減ります。使用者自身は発動した行動の終了時にも1回減ります。撃破済みの仲間にはかかりません。';
const damageNote = '攻撃の基準値は参照能力×スキル倍率を四捨五入した値です。実ダメージは敵の防御・耐性、属性相性、会心、乱数、配置、戦闘中の補正で変わります。';

export function skillInformation(monster,member){
  const values=stats(monster,member);
  const unit={...monster,evolved:member.evolved,skillLevel:skillLevelFor(member)};
  const [role,position]=categories[monster.effect];
  const technique=monster.effect;
  const normal=skillStrength(unit,false),ultimate=skillStrength(unit,true);
  const info={
    name:skillName(unit),role,position,level:unit.skillLevel,method:'戦闘中に自動発動',
    chance:percent(activation.base),actualChance:percent(skillChance(values.proc)),
    guarantee:activation.guaranteed,every:activation.ultimateEvery,
    target:'',effect:'',normal:'',ultimate:'',duration:'',details:[]
  };
  if(technique==='heal'){
    info.target='HPの残り割合が最も低い生存中の仲間1体';
    info.effect='HPを回復。全員が満タンなら魔法攻撃';
    info.normal='HP '+healAmount(values,normal);
    info.ultimate='HP '+healAmount(values,ultimate);
    info.details.push('戦闘不能の仲間は回復できません。回復は対象の最大HPまで。表示はチームリンク・出撃コンボなどを含まない基準値です。');
  }else if(technique==='guard'||technique==='haste'){
    const guard=technique==='guard';
    const attribute=guard?'防御・魔法耐性':'行動順の速度';
    const factor=guard?modifiers.guard:modifiers.haste;
    info.target='生存中の味方全員（自分を含む）';
    info.effect=attribute+' ×'+factor;
    info.normal='×'+factor+'／'+buffTurns(false)+'行動';
    info.ultimate='×'+factor+'／'+buffTurns(true,unit)+'行動';
    info.duration='各対象の行動終了で残り回数が減る';
    info.details.push(buffNote,'スキルレベルでこの倍率・回数は変わりません。');
  }else{
    const magical=isMagical(technique);
    const attribute=magical?'魔力':'攻撃';
    const base=values[magical?'mag':'atk'];
    info.target=technique==='pierce'?rear:front;
    info.effect=(magical?'魔法攻撃':'物理攻撃')+'／参照 '+attribute+' '+base;
    info.normal='×'+decimal(normal)+'／基準 '+Math.round(base*normal);
    info.ultimate='×'+decimal(ultimate)+'／基準 '+Math.round(base*ultimate);
    info.details.push(damageNote);
    if(rearAttackFactor(technique)!==1)info.details.push('後衛から使うと攻撃に ×'+rearAttackFactor(technique)+' の補正がかかります。');
    if(technique==='pierce')info.details.push('通常の攻撃は前衛を優先。この技は後衛を優先し、後衛から使っても配置による威力低下はありません。');
    const ailments={
      weaken:'弱体：攻撃に ×'+modifiers.weakenAttack+'、防御・魔法耐性に ×'+modifiers.weakenDefense,
      sleep:'眠り：次の行動を休む',
      burn:'やけど：行動前に最大HPの'+decimal(modifiers.burn*100)+'%のダメージ（四捨五入・最低1）'
    };
    if(ailments[technique]){
      info.status=ailments[technique];
      info.duration=debuffTurns(technique)+'行動';
      info.statusChance=percent(statusChance(false));
      info.ultimateStatusChance=percent(statusChance(true));
      info.details.push('状態異常は技の命中時に付与判定を行い、対象の行動終了で残り回数が減ります。');
    }
  }
  info.activationNote=info.guarantee+'回目と'+info.every+'の倍数回は確定（眠りで行動できない場合を除く）。'+info.every+'の倍数回は必殺技。';
  return info;
}
