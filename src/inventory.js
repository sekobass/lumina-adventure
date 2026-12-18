import {recordItem} from './secrets.js?v=0.23';
import {availableEquipment,byId,equipment,items,power,rank,stats,grantXp} from './game.js?v=0.23';

export const gearNames={weapon:'ぶき',armor:'守りの道具',accessory:'アクセサリー'};
export const statNames={hp:'体力',atk:'たたく力',def:'守り',mag:'まほう',res:'まほうへの守り',spd:'すばやさ'};
export const isGear=item=>equipment.includes(item?.slot);

export function itemEffect(item){
  const value=item.value;
  const effects={
    weapon:'たたく力 ＋'+value+'・まほう ＋'+Math.ceil(value/2),
    armor:'守り ＋'+value+'・まほうへの守り ＋'+Math.ceil(value/2),
    accessory:'体力 ＋'+value*3+'・すばやさ ＋'+Math.ceil(value/3)
  };
  return effects[item.slot]??'レベルアップに ＋'+value*5;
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
  recordItem(g,byId);
  return true;
}
