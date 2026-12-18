import {expansion} from './expansion-v022.js?v=0.23';
import {secrets,secretPool,migrateSecrets,recordStudy,recordItem,checkSecrets} from './secrets.js?v=0.23';
import {skillLevelFor} from './skill-rules.js?v=0.17';
import {adventureRules as rules,trainingMilestones} from './data/gameplay.js?v=0.23';
import manifest from '../lumina_assets/manifest.json?v=0.9' with {type:'json'};
import data from './data/adventure.json?v=0.9' with {type:'json'};
import {questionFromId} from './data/questions.js?v=0.20';

import roster from '../design/v09-character-roster.json?v=0.9' with {type:'json'};
export const saveKey = 'lumina-adventure-v1';
export const art = path => './lumina_assets/' + path;
export const starters = ['m001','m002','m003'];
export const stages = data.stages;
export const regions = Object.fromEntries(manifest.backgrounds.map(entry => [entry.id,entry]));
export const byId = Object.fromEntries(data.monsters.map((entry,i) => [entry.id,{...manifest.characters[i],...entry}]));
for(const entry of roster.characters){
  const asset=manifest.characters.find(x=>x.id===entry.id);
  byId[entry.id]={...asset,...entry};
}
for(const m of secrets)byId[m.id]=m;
for(const m of expansion(Object.values(byId)))byId[m.id]=m;
export const regular=Object.values(byId).filter(m=>!m.secret);
export function drawSecret(g,random=Math.random){
  const pool=secretPool(migrateSecrets(g,byId));
  if(!pool.length||g.secrets.tickets<1)return null;
  const species=pool[Math.floor(random()*pool.length)].id;
  const id=recruit(g,species,random);
  g.secrets.tickets--;
  checkSecrets(g,byId);
  return {id,species,fresh:true};
}
export const canEvolve=(m,s=byId[m.species])=>!!s.evolution&&(s.evolution!==s.id||!m.evolved);
export const items = Object.fromEntries(data.items.map((entry,i) => {
  const item={...manifest.items[i],...entry};
  if(rules.gear.includes(item.id)) Object.assign(item,{name:'修行の光・'+item.name,value:34,study:true});
  return [item.id,item];
}));
export const equipment = ['weapon','armor','accessory'];
export const subjects = {reading:'読解',word:'算数文章題',calculation:'計算',language:'漢字・語彙',science:'理科・社会',logic:'論理・推理'};
export const elementNames = {fire:'火',wood:'森',water:'水',light:'光',dark:'闇'};
export const roleNames = {fighter:'前衛',magic:'魔法',guard:'守り',support:'支援',scout:'速攻'};
export const milestones = {3:['stone','強化素材'],5:['gear','装備交換券'],10:['evolve','進化素材'],20:['awaken','覚醒素材'],30:['rare','レア仲間交換券']};
const keys = ['hp','atk','def','mag','res','spd'];
export const seeded = seed => () => {
  seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
export const newMember = (species = '', roll = 0) => ({
  species,level:1,xp:0,roll,awaken:0,favorite:false,evolved:false,gear:{}
});
export function recruit(game, species, random = Math.random) {
  if (!byId[species]) return null;
  const id = 'u' + game.nextMember++;
  game.members[id] = newMember(species,Math.floor(random()*9)-4);
  game.seen[species] = true;
  return id;
}
export function newGame() {
  const game = {
    version:1,started:false,nextMember:1,nextTeam:2,members:{},seen:{},teams:[],active:'t1',
    unlocked:1,wins:0,coins:0,points:0,materials:{stone:1,gear:0,evolve:0,awaken:0,rare:0},
    inventory:{i001:1,i021:1,i041:1},history:[],sort:'name',openTeam:'t1',teamScroll:0,
    lastSortie:null,reduced:false
  };
  game.teams.push({id:'t1',name:'はじまりの仲間',slots:[...starters.map(id=>recruit(game,id,()=>.5)),null,null,null]});
  return game;
}
export const nextXp = level => 25 + Math.floor(level*6);
export function grantXp(member, amount) {
  const before = member.level;
  member.xp += amount;
  while (member.level < 999 && member.xp >= nextXp(member.level)) {
    member.xp -= nextXp(member.level++);
  }
  if (member.level === 999) member.xp = 0;
  return member.level-before;
}
export function stats(monster, member) {
  const level = (member.level-1)*.045 + Math.log2(member.level)*.10;
  const scale = 1 + level + member.awaken*.11 + (member.evolved?.045:0) + member.roll*.013;
  const result = Object.fromEntries(keys.map((key,i)=>[key,Math.round(monster.base[i]*(key==='spd'?1+level*.24:scale))]));
  if (monster.role==='guard') result.def += 4;
  if (monster.role==='scout') result.spd += 5;
  if (monster.role==='magic') result.mag += 4;
  for (const id of Object.values(member.gear)) {
    const gear = items[id];
    if (!gear) continue;
    if (gear.slot==='weapon') {result.atk+=gear.value; result.mag+=Math.ceil(gear.value/2);}
    if (gear.slot==='armor') {result.def+=gear.value; result.res+=Math.ceil(gear.value/2);}
    if (gear.slot==='accessory') {result.hp+=gear.value*3; result.spd+=Math.ceil(gear.value/3);}
  }
  return {...result,crit:6+(monster.role==='scout'?6:0),heal:monster.role==='support'?1.23:1,proc:.02*member.awaken};
}
export const power = s => Math.round(s.hp*.48+s.atk*2+s.def*1.1+s.mag*1.5+s.res+s.spd);
export const rank = (p,team=false) => rules.rankLabels[(team?rules.teamThresholds:rules.individualThresholds).filter(n=>p>=n).length];
export const arrows={up:'↑',down:'↓',left:'←',right:'→'};
export function linkDirections(monster){
  const index=Number(monster.id.slice(1));
  return index<=3?['down','right','left']:[['up','left'],['down','right'],['up','right'],['down','left'],['up','down'],['left','right']][index%6];
}
export function linksFor(slots){
  const links=[];
  const connects=(a,b,from,to)=>{
    if(slots[a]&&slots[b]&&(linkDirections(slots[a]).includes(from)||linkDirections(slots[b]).includes(to)))links.push([a,b]);
  };
  for(let i=0;i<3;i++)connects(i,i+3,'down','up');
  for(const i of [0,1,3,4])connects(i,i+1,'right','left');
  return links;
}
export const teamById = (g,id=g.active) => g.teams.find(t=>t.id===id);
export function lineup(g,id=g.active) {
  const slots = teamById(g,id)?.slots ?? [];
  const links=g.version===2?linksFor(slots.map(uid=>byId[g.members[uid]?.species])):null;
  const bonus=links?.length*rules.linkPower||0;
  return slots.flatMap((uid,slot)=>{
    const member = g.members[uid];
    if (!member) return [];
    const monster = byId[member.species];
    const matching = slots.some((other,i)=>i!==slot && i%3===slot%3 && byId[g.members[other]?.species]?.element===monster.element);
    const s = stats(monster,member);
    if (links) {
      for(const key of ['atk','mag','def','res'])s[key]=Math.round(s[key]*(1+bonus));
    } else if (matching) {s.atk=Math.round(s.atk*1.12);s.mag=Math.round(s.mag*1.12);}
    return {...monster,uid,slot,level:member.level,evolved:member.evolved,skillLevel:skillLevelFor(member),stats:s,link:links?links.some(pair=>pair.includes(slot)):matching};
  });
}
export function addTeam(g,source) {
  if (g.teams.length>=50) return null;
  const id = 't'+g.nextTeam++;
  const team={id,name:source?(source.name+' のコピー').slice(0,24):'チーム '+id.slice(1),slots:source?[...source.slots]:Array(6).fill(null)};
  g.teams.push(team);
  g.openTeam=id;
  return team;
}
export function setSlot(g,id,slot,uid) {
  const t=teamById(g,id);
  if (!t || !Number.isInteger(slot) || slot<0 || slot>5 || (uid && (!g.members[uid] || t.slots.some((m,i)=>m===uid&&i!==slot)))) return false;
  t.slots[slot]=uid||null;
  return true;
}
export function deleteTeam(g,id) {
  if (!teamById(g,id)) return;
  g.teams=g.teams.filter(t=>t.id!==id);
  if (!g.teams.length) addTeam(g);
  if (g.active===id) g.active=g.teams[0].id;
  if (g.openTeam===id) g.openTeam=g.active;
}
export function comboFor(g,id) {
  const previous=g.lastSortie;
  const ids=teamById(g,id)?.slots.filter(Boolean)??[];
  return previous && ids.length && ids.filter(uid=>previous.ids.includes(uid)).length>=Math.ceil(Math.max(ids.length,previous.ids.length)*.67) ? previous.chain : 0;
}
export function resolve(g,stage,id,won,random=Math.random) {
  const party=lineup(g,id);
  const combo=comboFor(g,id);
  g.lastSortie=won?{ids:party.map(u=>u.uid),chain:Math.min(5,combo+1)}:null;
  const xp=won?stage.xp:Math.ceil(stage.xp/3);
  party.forEach(u=>grantXp(g.members[u.uid],xp));
  const result={xp,gold:0,recruit:null,gear:null};
  if (!won) return result;
  const first=g.wins++===0;
  if (stage.number===g.unlocked && g.unlocked<100) g.unlocked++;
  result.gold=stage.gold;
  g.coins+=result.gold;
  if (first || random()<stage.dropRate) result.recruit=recruit(g,first?'m004':stage.drop,random);
  if (stage.boss || random()<.28) {
    result.gear=stage.gear;
    g.inventory[stage.gear]=(g.inventory[stage.gear]??0)+1;
  }
  if (stage.boss) {
    g.materials.evolve++;
    if (stage.number%10===0) g.materials.awaken++;
    const material='i'+String(61+(stage.number/5-1)%20).padStart(3,'0');
    g.inventory[material]=(g.inventory[material]??0)+1;
  }
  return result;
}
export function summon(g,rare=false,random=Math.random) {
  if(rare==='ticket'){
    if(!g.materials.ticket)return null;
    g.materials.ticket--;rare=false;
  } else if (rare ? g.materials.rare<1 : g.coins<75) return null;
  else if (rare) g.materials.rare--; else g.coins-=75;
  const roll=random();
  const rarity=rare ? (roll<.2?5:4) : (roll<.035?5:roll<.11?4:roll<.28?3:roll<.55?2:1);
  const pool=regular.filter(m=>m.rarity===rarity);
  const id=recruit(g,pool[Math.floor(random()*pool.length)].id,random);
  migrateSecrets(g,byId).secrets.draws++;
  checkSecrets(g,byId);
  return id;
}
export function availableEquipment(g,id,except=null) {
  const slot=items[id]?.slot;
  if(!equipment.includes(slot))return 0;
  const used=Object.entries(g.members).filter(([uid,m])=>uid!==except&&m.gear[slot]===id).length;
  return (g.inventory[id]??0)-used;
}
export function equip(g,uid,slot,id) {
  const member=g.members[uid];
  if (!member || !equipment.includes(slot)) return false;
  if (!id) {delete member.gear[slot];return true;}
  if (items[id]?.slot!==slot || availableEquipment(g,id,uid)<=0) return false;
  member.gear[slot]=id;
  return true;
}
export function upgrade(g,uid,type) {
  const m=g.members[uid];
  if (!m) return false;
  const species=byId[m.species];
  if (!g.materials[type]) return false;
  if (type==='evolve' && canEvolve(m) && m.level>=species.evolutionLevel) {
    m.species=species.evolution;
    m.evolved=true;
    g.seen[m.species]=true;
  } else if (type==='awaken' && m.level>=8 && m.awaken<5) {
    m.awaken++;
  } else if (type==='stone' && m.level<999) {
    grantXp(m,50);
  } else return false;
  g.materials[type]--;
  recordItem(g,byId);
  return true;
}
export function train(g,uid,q,answer,hinted,ms) {
  const m=g.members[uid];
  if (!m) return null;
  const correct=q.answer===answer;
  const before=power(stats(byId[m.species],m));
  const repeat=g.version===2&&g.history.some(h=>h.id===q.id&&h.correct);
  migrateSecrets(g,byId);
  const h={id:q.id,subject:q.subject,uid,correct,hinted,ms,time:new Date().toISOString()};
  g.history.push(h);
  const secretTicket=recordStudy(g,h,byId,repeat);
  const result={correct,levels:0,delta:0,reward:null,xp:0,repeat,secretTicket};
  if(correct&&repeat){
    result.xp=5;result.levels=grantXp(m,result.xp);
    result.delta=power(stats(byId[m.species],m))-before;return result;
  }
  if (correct) {
    result.xp=g.version===2?(g.studyCount<180?rules.trainingXp:rules.advancedTrainingXp):25;
    result.levels=grantXp(m,result.xp);
    result.delta=power(stats(byId[m.species],m))-before;
    g.points+=3;
    if(g.version===2){
      const count=++g.studyCount;
      if(count%5===0){g.materials.ticket++;result.reward='なかまチケット';}
      const entry=trainingMilestones[(count-1)%30+1];
      if(entry){const [key,amount,label]=entry;g.materials[key]+=amount;result.reward=[result.reward,label].filter(Boolean).join(' ＋ ');}
    } else {
      const count=g.history.filter(x=>x.correct).length;
      const entry=milestones[(count-1)%30+1];
      if(entry){g.materials[entry[0]]++;result.reward=entry[1];}
    }
  }
  return result;
}
export function retryQuestions(g) {
  const wrong=new Set();
  for (const h of g.history) if (h.correct) wrong.delete(h.id); else wrong.add(h.id);
  return [...wrong].map(questionFromId).filter(Boolean);
}

export function drawBatch(g,payment,count,random=Math.random){
  if(![1,10].includes(count))return [];
  const balance={coin:g.coins/75,ticket:g.materials.ticket,rare:g.materials.rare};
  if(!Object.hasOwn(balance,payment)||!(balance[payment]>=count))return [];
  const seen=new Set(Object.keys(g.seen));
  return Array.from({length:count},()=>{
    const id=summon(g,payment==='ticket'?'ticket':payment==='rare',random);
    const species=g.members[id].species;
    const fresh=!seen.has(species);
    seen.add(species);
    return {id,species,fresh};
  });
}

export function studyPool(pool,history,retry=false){
  const last=new Map(history.map((h,i)=>[h.id,i]));
  const eligible=pool.filter(q=>!last.has(q.id)||history.length-last.get(q.id)>50);
  if(!eligible.length){
    const oldest=Math.min(...pool.map(q=>last.get(q.id)));
    return pool.filter(q=>last.get(q.id)===oldest);
  }
  const due=eligible.filter(q=>last.has(q.id)&&!history[last.get(q.id)].correct);
  const unseen=eligible.filter(q=>!last.has(q.id));
  if(due.length&&(retry||history.length%5===0||!unseen.length))return due;
  return unseen.length?unseen:eligible;
}
