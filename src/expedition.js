import {adventureRules as rules} from './data/gameplay.js';
import {stages,lineup,grantXp,recruit,power,teamById,byId,stats,equipment,items,equip} from './game.js';
import {enemiesFor,simulateBattle} from './battle.js';

export const encounterIds = ['scout','elite','boss'];
export const encounterNames = {scout:'通常敵',elite:'強敵',boss:'守護者'};
export function prepareExpedition(g) {
  g.version=2;
  g.speed??=1;
  g.frontier??=g.unlocked;
  g.cleared??=g.unlocked-1;
  g.expedition??=null;
  g.rewards??={};
  g.materials.ticket??=0;
  g.studyCount??=new Set(g.history.filter(h=>h.correct).map(h=>h.id)).size;
  return g;
}
export const turnLimit = floor => floor<=rules.earlyLast?rules.earlyTurns:rules.turns;
export function beginExpedition(g,floor=g.frontier) {
  if(!Number.isInteger(floor)||floor<1||floor>g.frontier || g.expedition?.phase==='active') return false;
  g.expedition={floor,remaining:turnLimit(floor),turn:1,phase:'active',selected:'scout',used:[],hp:{},foes:{},wins:[],combo:0,gold:0};
  return true;
}
export function endTurn(g) {
  const run=g.expedition;
  if(run?.phase!=='active'||!run.used.length) return false;
  run.remaining--;
  if(run.remaining===0) {run.phase='timeout';return true;}
  run.turn++;
  run.used=[];
  for(const id of Object.keys(run.hp)) run.hp[id]=Math.min(1,run.hp[id]+rules.recovery);
  return true;
}
export function retreat(g) {
  if(g.expedition?.phase!=='active')return false;
  g.expedition.phase='retreated';
  return true;
}
export function encounter(floor,id) {
  const base=stages[floor-1];
  const early=floor<=rules.earlyLast;
  const boss=id==='boss';
  const elite=id==='elite';
  const count=boss?Math.min(6,base.enemies.length+(floor>=22?1:0)):elite?Math.max(2,base.enemies.length-1):early?1:2;
  const enemies=Array.from({length:count},(_,i)=>{
    if(i<base.enemies.length&&!elite)return base.enemies[i];
    return 'm'+String(1+(floor*17+i*(elite?11:21))%100).padStart(3,'0');
  });
  const slots=(elite?[3,0,4,1,5,2]:[0,3,1,4,2,5]).slice(0,count);
  // Scout formations are small and the elite rewards justify an optional second sortie.
  const scale=base.scale*(boss?(early?.76:1.10+Math.max(0,floor-15)*.021):elite?(early?.67:.83):.66);
  return {...base,id,boss,enemies,slots,scale,level:boss?base.level:Math.max(1,base.level-1)};
}
export const bossFocus=g=>Math.min(rules.bossFocusMax,Math.max(0,g.studyCount-rules.bossFocusStart)*.002);
export const hpRatio=(g,id)=>g.expedition?.phase==='active'?(g.expedition.hp[id]??1):1;
export function sortieIssue(g,teamId,id=g.expedition?.selected) {
  const run=g.expedition;
  if(run?.phase!=='active') return '冒険を開始しよう';
  if(!encounterIds.includes(id)) return '敵を選ぼう';
  if(run.wins.includes(id)) return '撃破済み';
  if(id==='boss'&&!run.wins.length) return '通常敵か強敵を先に倒そう';
  const members=teamById(g,teamId)?.slots.filter(Boolean)??[];
  if(!members.length) return '仲間を編成しよう';
  if(members.some(uid=>run.used.includes(uid)))return '出撃済みの仲間がいる';
  if(members.every(uid=>!hpRatio(g,uid)))return 'ターン終了で回復しよう';
  return '';
}
export function planSortie(g,teamId,id,seed,{links=true}={}) {
  if(sortieIssue(g,teamId,id))return null;
  const run=g.expedition;
  const stage=encounter(run.floor,id);
  const allies=lineup(g,teamId).map(u=>({...u,stats:links?u.stats:stats(byId[u.id],g.members[u.uid]),hpRatio:hpRatio(g,u.uid)}));
  const enemies=enemiesFor(stage).map(u=>({...u,hpRatio:run.foes[id]?.[u.slot]??1}));
  const outcome=simulateBattle(allies,enemies,{seed,boss:stage.boss,combo:run.combo,sortieBoost:run.combo*rules.comboPower+(stage.boss?bossFocus(g):0)});
  return {run,turn:run.turn,id,stage,teamId,allies,enemies,outcome};
}
export function commitSortie(g,plan,random=Math.random) {
  if(g.expedition!==plan.run || plan.turn!==plan.run.turn || sortieIssue(g,plan.teamId,plan.id)) return null;
  const {run,id,stage,allies,outcome}=plan;
  const before=new Map(allies.map(u=>[u.uid,g.members[u.uid].level]));
  run.selected=id;
  for(const unit of outcome.final) {
    const [side,slot]=unit.key.split('-').map(Number);
    if(side===0) {
      const {uid}=allies.find(u=>u.slot===slot);
      run.hp[uid]=unit.hp/unit.max;
      run.used.push(uid);
    } else {
      run.foes[id]??={};
      run.foes[id][slot]=unit.hp/unit.max;
    }
  }
  const reward={won:outcome.won,xp:0,gold:0,recruit:null,gear:null,cleared:false,levels:0};
  if(!outcome.won) return reward;
  run.wins.push(id);
  const key=stage.number+'-'+id;
  if(!g.rewards[key]){
    g.rewards[key]=true;
    const factor=id==='boss'?1:id==='elite'?.62:.42;
    reward.xp=Math.round(stage.xp*factor*(1+run.combo*rules.comboXp));
    reward.gold=Math.round(stage.gold*factor);
    for(const [uid,level] of before) {
      grantXp(g.members[uid],reward.xp);
      reward.levels+=g.members[uid].level-level;
    }
    g.coins+=reward.gold;run.gold+=reward.gold;
    if(g.wins===0) reward.recruit=recruit(g,'m004',random);
    else if(id==='boss'&&!g.seen[stage.drop]) reward.recruit=recruit(g,stage.drop,random);
    else if(id==='elite'&&random()<.32) reward.recruit=recruit(g,stage.enemies[0],random);
    if(id==='boss'){
      const item=rules.gear.includes(stage.gear)?'i'+String(Number(stage.gear.slice(1))-1).padStart(3,'0'):stage.gear;
      g.inventory[item]=(g.inventory[item]??0)+1;
      reward.gear=item;
      if(stage.number%5===0){
        g.materials.evolve++;
        const material='i'+String(60+stage.number/5).padStart(3,'0');
        g.inventory[material]=(g.inventory[material]??0)+1;
      }
      if(stage.number%10===0)g.materials.awaken++;
    }
    g.wins++;
  }
  run.combo=Math.min(rules.comboCap,run.combo+allies.filter(u=>u.hpRatio>0).length);
  if(id==='boss'){
    run.phase='clear';
    g.cleared=Math.max(g.cleared,run.floor);
    g.unlocked=g.frontier=Math.min(100,Math.max(g.frontier,run.floor+1));
    reward.cleared=true;
  } else {
    run.selected=run.wins.includes('elite')||id==='scout'?'boss':'scout';
  }
  return reward;
}
export function autoEquip(g,uid) {
  for(const slot of equipment){
    const upgrades=Object.values(items).filter(item=>item.slot===slot&&g.inventory[item.id]).sort((a,b)=>b.value-a.value);
    for(const item of upgrades)if(equip(g,uid,slot,item.id))break;
  }
}
export function autoTeam(g,id) {
  const team=teamById(g,id);
  const owned=Object.entries(g.members).filter(([uid])=>hpRatio(g,uid)>0&&!g.expedition?.used.includes(uid));
  owned.sort((a,b)=>power(stats(byId[b[1].species],b[1]))-power(stats(byId[a[1].species],a[1])));
  team.slots=Array.from({length:6},(_,i)=>owned[i]?.[0]??null);
}
