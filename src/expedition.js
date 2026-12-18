import {migrateSecrets,recordFight,checkSecrets} from './secrets.js?v=0.23';
import {adventureRules as rules} from './data/gameplay.js?v=0.23';
import {stages,lineup,grantXp,recruit,power,teamById,addTeam,linksFor,byId,stats,equipment,items,equip} from './game.js?v=0.23';
import {enemiesFor,simulateBattle} from './battle.js?v=0.23';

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
  return migrateSecrets(g,byId);
}
export const turnLimit = floor => floor<=rules.earlyLast?rules.earlyTurns:rules.turns;
export function beginExpedition(g,floor=g.frontier) {
  if(!Number.isInteger(floor)||floor<1||floor>g.frontier || g.expedition?.phase==='active') return false;
  g.expedition={balance:23,floor,remaining:turnLimit(floor),turn:1,phase:'active',selected:'scout',used:[],hp:{},foes:{},wins:[],combo:0,gold:0};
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
// Saves through v0.22 store HP by slot. Keep those formations until this run ends.
export function encounter(floor,id,run=null) {
  const legacy=run?.phase==='active'&&run.balance===undefined;
  const base=stages[floor-1];
  const early=floor<=rules.earlyLast;
  const boss=id==='boss';
  const elite=id==='elite';
  const count=boss?Math.min(6,base.enemies.length+(floor>=22?1:0)):elite?Math.max(2,base.enemies.length-1):early?1:2;
  const enemies=Array.from({length:count},(_,i)=>{
    if(i<base.enemies.length&&!elite)return base.enemies[i];
    return 'm'+String(1+(floor*17+i*(elite?11:21))%100).padStart(3,'0');
  });
  // Keep encounter identities and rewards stable; use support formations in later floors.
  if(!legacy&&floor>=50&&count>=3){
    const candidates=Object.values(byId).filter(m=>!m.secret&&m.rarity>=4);
    const role=floor%2===0?'guard':'support';
    const pool=candidates.filter(m=>m.role===role);
    if(pool.length)enemies[count-1]=pool[floor%pool.length].id;
  }
  if(!legacy&&boss&&floor>=90&&floor%5===0)enemies[0]='m'+(321+(floor/5-18));
  const slots=(elite?[3,0,4,1,5,2]:[0,3,1,4,2,5]).slice(0,count);
  // Scout formations are small and the elite rewards justify an optional second sortie.
  const scale=base.scale*(boss?(early?.76:1.10+Math.max(0,floor-15)*.021):elite?(early?.67:.83):.66);
  return {...base,legacy,id,boss,enemies,slots,scale,level:boss?base.level:Math.max(1,base.level-1)};
}
export const bossFocus=g=>Math.min(rules.bossFocusMax,Math.max(0,g.studyCount-rules.bossFocusStart)*.002);
export const hpRatio=(g,id)=>g.expedition?.phase==='active'?(g.expedition.hp[id]??1):1;
export const hasKey = run => Boolean(run?.wins.some(id=>id==='scout'||id==='elite'));

export function teamReadiness(g,teamId) {
  const members=teamById(g,teamId)?.slots.filter(Boolean)??[];
  const used=members.filter(uid=>g.expedition?.phase==='active'&&g.expedition.used.includes(uid));
  const down=members.filter(uid=>!hpRatio(g,uid));
  if(!members.length) return {label:'未編成',issue:'仲間を編成しよう',used,down};
  if(used.length===members.length)return {label:'出撃済み',issue:'出撃済みの仲間がいる。ターン終了で再出撃できます',used,down};
  if(used.length)return {label:'出撃済みの仲間を含む',issue:'出撃済みの仲間がいる',used,down};
  if(down.length===members.length)return {label:'全員戦闘不能',issue:'ターン終了で回復しよう',used,down};
  return {label:down.length?'戦闘不能の仲間を含む':'出撃可能',issue:'',used,down};
}
export function sortieIssue(g,teamId,id=g.expedition?.selected) {
  const run=g.expedition;
  if(run?.phase!=='active') return '冒険を開始しよう';
  if(!encounterIds.includes(id)) return '敵を選ぼう';
  if(run.wins.includes(id)) return '撃破済み';
  if(id==='boss'&&!hasKey(run)) return '通常敵か強敵を先に倒そう';
  return teamReadiness(g,teamId).issue;
}
export function readyTeamCount(g){
  if(g.expedition?.phase!=='active')return 0;
  return g.teams.filter(team=>!teamReadiness(g,team.id).issue).length;
}
export function sortieGuidance(g,teamId,id){
  const issue=sortieIssue(g,teamId,id);
  if(!issue)return '';
  const run=g.expedition;
  if(run?.phase!=='active')return '冒険を開始してください。';
  if(run.wins.includes(id))return 'この敵は撃破済みです。別の敵を選んでください。';
  if(id==='boss'&&!hasKey(run))return '先に通常敵か強敵を倒してカギを手に入れてください。';
  const state=teamReadiness(g,teamId);
  const next=run.remaining===1?'別のチームを選ぶか、ターンを終了して遠征を終えてください。':'別のチームを選ぶか、ターンを終了してください。';
  if(state.used.length)return (state.label==='出撃済み'?'このチームは出撃済みです。':'出撃済みの仲間がいます。')+next;
  if(state.down.length)return 'このチームは全員戦闘不能です。'+next;
  return '出撃する仲間を編成するか、別のチームを選んでください。';
}
export function expeditionGoal(g) {
  const run=g.expedition;
  if(run?.phase==='clear')return run.floor===100?'100階のボスを倒した！ 冒険達成！':'ボス撃破！ 次の階へ進もう！';
  if(run?.phase==='timeout')return 'ターンを使い切った。仲間を整えて再挑戦しよう！';
  if(run?.phase==='retreated')return '撤退した。仲間を整えて再挑戦しよう！';
  if(!readyTeamCount(g)&&run?.phase==='active') {
    if(!run.used.length)return '仲間を編成して出撃しよう！';
    const formed=g.teams.map(team=>teamReadiness(g,team.id)).filter(state=>state.label!=='未編成');
    const headline=formed.length&&formed.every(state=>state.label==='出撃済み')?'このターンは全チーム出撃済み！':'出撃できるチームがいないよ！';
    return headline+(run.remaining===1?' ターンを終了して遠征を終えよう！':' ターン終了で再出撃できるよ！');
  }
  return hasKey(run)?'カギを手に入れた！ ボスを倒そう！':'敵を倒してカギを手に入れよう！';
}
export function planSortie(g,teamId,id,seed,{links=true}={}) {
  if(sortieIssue(g,teamId,id))return null;
  const run=g.expedition;
  const stage=encounter(run.floor,id,run);
  const allies=lineup(g,teamId).map(u=>({...u,stats:links?u.stats:stats(byId[u.id],g.members[u.uid]),hpRatio:hpRatio(g,u.uid)}));
  const enemies=enemiesFor(stage).map(u=>({...u,hpRatio:run.foes[id]?.[u.slot]??1}));
  const outcome=simulateBattle(allies,enemies,{seed,boss:stage.boss,combo:run.combo,sortieBoost:run.combo*rules.comboPower+(stage.boss?bossFocus(g):0)});
  return {run,turn:run.turn,id,stage,teamId,allies,enemies,outcome};
}
export function encounterReward(g,stage) {
  const claimed=g.rewards[stage.number+'-'+stage.id]===true;
  const factor=stage.id==='boss'?1:stage.id==='elite'?.62:.42;
  return {
    claimed,
    xp:claimed?0:Math.round(stage.xp*factor*(1+g.expedition.combo*rules.comboXp)),
    gold:claimed?0:Math.round(stage.gold*factor)
  };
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
  const reward={key:outcome.won&&id!=='boss'&&!hasKey(run),won:outcome.won,xp:0,gold:0,recruit:null,gear:null,loot:[],cleared:false,levels:0};
  recordFight(g,plan,byId);
  if(!outcome.won) return reward;
  run.wins.push(id);
  const key=stage.number+'-'+id;
  const available=encounterReward(g,stage);
  if(!available.claimed){
    g.rewards[key]=true;
    reward.xp=available.xp;
    reward.gold=available.gold;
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
      reward.loot.push(item);
      if(stage.number%5===0){
        g.materials.evolve++;
        const material='i'+String(60+stage.number/5).padStart(3,'0');
        g.inventory[material]=(g.inventory[material]??0)+1;
        reward.loot.push(material);
      }
      if(stage.number%10===0)g.materials.awaken++;
    }
    g.wins++;
    checkSecrets(g,byId);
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

// Fill exactly one new team. Rank candidates first, then optimize the six fixed
// positions for front-line durability, rear skills and existing link mechanics.
export function addUnassignedTeam(g) {
  if(g.teams.length>=50)return {issue:'チームは50まで作れます。'};
  const assigned=new Set(g.teams.flatMap(team=>team.slots));
  const candidates=Object.entries(g.members).filter(([id])=>!assigned.has(id)).map(([id,member])=>{
    const species=byId[member.species],values=stats(species,member);
    return {id,species,values,score:power(values)};
  });
  if(!candidates.length)return {issue:'未編成の仲間がいません'};
  const selected=[],elements=new Set();
  while(selected.length<6&&candidates.length){
    const weight=unit=>unit.score*(elements.has(unit.species.element)?1:1.08);
    candidates.sort((a,b)=>weight(b)-weight(a));
    const unit=candidates.shift();
    selected.push(unit);elements.add(unit.species.element);
  }
  while(selected.length<6)selected.push(null);
  let best=-Infinity,slots;
  function place(remaining,formation){
    if(remaining.length) {
      for(const [i,unit] of remaining.entries()){
        if(unit===null&&remaining.indexOf(null)!==i)continue;
        place(remaining.filter((_,j)=>j!==i),[...formation,unit]);
      }
      return;
    }
    const linked=linksFor(formation.map(unit=>unit?.species)).length;
    const placement=formation.reduce((sum,unit,index)=>{
      if(!unit)return sum;
      const {hp,atk,def,mag}=unit.values;
      const ranged=['magic','support','scout'].includes(unit.species.role);
      return sum+(index<3?hp*.12+def*.75+atk*.25+(ranged?0:12):mag*.55+(ranged?13:0));
    },0);
    const score=placement+linked*12;
    if(score>best){best=score;slots=formation.map(unit=>unit?.id??null);}
  }
  place(selected,[]);
  const names=new Set(g.teams.map(team=>team.name));
  const team=addTeam(g);
  let number=Number(team.id.slice(1));
  while(names.has('チーム '+number))number++;
  team.name='チーム '+number;
  team.slots=slots;
  return {team};
}
