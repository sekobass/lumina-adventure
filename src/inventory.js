import {availableEquipment,byId,equipment,items,power,rank,stats,grantXp} from './game.js?v=0.5';

export const gearNames={weapon:'武器',armor:'防具',accessory:'アクセサリー'};
export const statNames={hp:'HP',atk:'攻撃',def:'防御',mag:'魔力',res:'耐性',spd:'速度'};
export const isGear=item=>equipment.includes(item?.slot);

export function itemEffect(item){
  const value=item.value;
  const effects={
    weapon:'攻撃 ＋'+value+'・魔力 ＋'+Math.ceil(value/2),
    armor:'防御 ＋'+value+'・耐性 ＋'+Math.ceil(value/2),
    accessory:'HP ＋'+value*3+'・速度 ＋'+Math.ceil(value/3)
  };
  return effects[item.slot]??'経験値 ＋'+value*5;
}
export function equipmentPreview(g,uid,id){
  const member=g.members[uid], item=items[id];
  if(!member||!isGear(item)||member.gear[item.slot]===id||availableEquipment(g,id,uid)<=0)return null;
  const current=items[member.gear[item.slot]];
  const species=byId[member.species];
  const before=stats(species,member);
  const after=stats(species,{...member,gear:{...member.gear,[item.slot]:id}});
  return {uid,member,species,current,before,after,from:rank(power(before)),to:rank(power(after)),gain:power(after)-power(before)};
}
export function equipmentCandidates(g,id){
  return Object.keys(g.members).map(uid=>equipmentPreview(g,uid,id)).filter(Boolean).sort((a,b)=>b.gain-a.gain);
}
export function useConsumable(g,uid,id){
  const item=items[id], member=g.members[uid];
  if(!item||isGear(item)||!member||member.level>=999||!(g.inventory[id]>0))return false;
  if(--g.inventory[id]===0)delete g.inventory[id];
  grantXp(member,item.value*5);
  return true;
}
