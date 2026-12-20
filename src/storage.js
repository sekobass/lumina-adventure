import {validSecrets} from './secrets.js?v=0.23';
import {saveKey,byId,items,equipment,subjects,newGame,nextXp} from './game.js?v=0.23';

import {prepareExpedition, encounterIds, turnLimit} from './expedition.js?v=0.23';

const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
export function parseSave(json) {
  const g=JSON.parse(json);
  const assert=valid=>{if(!valid) throw new Error('セーブデータの形式が正しくありません。');};
  assert(object(g)&&[1,2].includes(g.version)&&object(g.members)&&object(g.seen)&&object(g.inventory)&&object(g.materials));
  assert(typeof g.started==='boolean'&&typeof g.reduced==='boolean'&&integer(g.unlocked,1,100));
  for(const key of ['wins','points','coins']) assert(integer(g[key],0,Number.MAX_SAFE_INTEGER));
  // Browser zoom and device pixel ratio can yield fractional scrollTop values.
  // Normalize presentation state without losing game progress.
  g.teamScroll=Number.isFinite(g.teamScroll)?Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.round(g.teamScroll))):0;
  for(const key of ['nextTeam','nextMember']) assert(integer(g[key],1,Number.MAX_SAFE_INTEGER-1));
  const gearUse={};
  for(const [id,m] of Object.entries(g.members)) {
    assert(/^u[1-9]\d*$/.test(id)&&Number(id.slice(1))<g.nextMember&&object(m)&&Object.hasOwn(byId,m.species));
    assert(integer(m.level,1,999)&&integer(m.xp,0,nextXp(m.level)-1)&&integer(m.roll,-4,4)&&integer(m.awaken,0,5));
    assert(typeof m.favorite==='boolean'&&typeof m.evolved==='boolean'&&object(m.gear));
    for(const [slot,item] of Object.entries(m.gear)) {
      assert(equipment.includes(slot)&&Object.hasOwn(items,item)&&items[item].slot===slot);
      gearUse[item]=(gearUse[item]??0)+1;
    }
  }
  assert(Object.keys(g.members).length>0);
  for(const [key,value] of Object.entries(g.seen)) assert(Object.hasOwn(byId,key)&&value===true);
  for(const [key,value] of Object.entries(g.inventory)) assert(Object.hasOwn(items,key)&&integer(value,1,Number.MAX_SAFE_INTEGER));
  for(const [key,count] of Object.entries(gearUse)) assert(g.inventory[key]>=count);
  for(const key of ['stone','evolve','awaken','rare','gear']) assert(integer(g.materials[key],0,Number.MAX_SAFE_INTEGER));
  assert(Array.isArray(g.teams)&&g.teams.length>=1&&g.teams.length<=50);
  const teams=new Set();
  for(const t of g.teams) {
    assert(object(t)&&typeof t.id==='string'&&/^t[1-9]\d*$/.test(t.id)&&Number(t.id.slice(1))<g.nextTeam&&!teams.has(t.id));
    teams.add(t.id);
    assert(typeof t.name==='string'&&t.name.trim()&&t.name.length<=24&&Array.isArray(t.slots)&&t.slots.length===6);
    const slots=t.slots.filter(id=>id!==null);
    assert(new Set(slots).size===slots.length&&slots.every(id=>Object.hasOwn(g.members,id)));
  }
  assert(teams.has(g.active)&&(g.openTeam===null||teams.has(g.openTeam))&&['name','power','level'].includes(g.sort));
  if(g.lastSortie!==null) assert(object(g.lastSortie)&&integer(g.lastSortie.chain,1,5)&&Array.isArray(g.lastSortie.ids)&&g.lastSortie.ids.length<=6&&g.lastSortie.ids.every(id=>Object.hasOwn(g.members,id)));
  assert(Array.isArray(g.history));
  for(const h of g.history) assert(object(h)&&typeof h.id==='string'&&Object.hasOwn(subjects,h.subject)&&typeof h.correct==='boolean'&&typeof h.hinted==='boolean'&&Number.isFinite(h.ms)&&h.ms>=0&&Number.isFinite(Date.parse(h.time)));
  if(g.version===2){
    assert([1,2,4].includes(g.speed)&&integer(g.frontier,1,100)&&integer(g.cleared,0,g.frontier));
    assert(g.frontier===Math.min(100,g.cleared+1)&&g.unlocked===g.frontier);
    assert(integer(g.materials.ticket,0,Number.MAX_SAFE_INTEGER)&&object(g.rewards));
    assert(integer(g.studyCount,0,new Set(g.history.filter(h=>h.correct).map(h=>h.id)).size));
    for(const [key,value] of Object.entries(g.rewards))assert(/^([1-9][0-9]?|100)-(scout|elite|boss)$/.test(key)&&value===true);
    const r=g.expedition;
    if(r!==null){
      assert(object(r)&&integer(r.floor,1,g.frontier)&&integer(r.remaining,0,turnLimit(r.floor))&&integer(r.turn,1,turnLimit(r.floor)));
      assert(r.balance===undefined||r.balance===23);
      assert(['active','clear','timeout','retreated'].includes(r.phase)&&encounterIds.includes(r.selected));
      assert(integer(r.combo,0,5)&&integer(r.gold,0,Number.MAX_SAFE_INTEGER));
      assert(Array.isArray(r.used)&&new Set(r.used).size===r.used.length&&r.used.every(id=>Object.hasOwn(g.members,id)));
      assert(Array.isArray(r.wins)&&new Set(r.wins).size===r.wins.length&&r.wins.every(id=>encounterIds.includes(id)));
      const ratio=value=>Number.isFinite(value)&&value>=0&&value<=1;
      assert(object(r.hp)&&Object.entries(r.hp).every(([id,value])=>Object.hasOwn(g.members,id)&&ratio(value)));
      assert(object(r.foes)&&Object.entries(r.foes).every(([id,slots])=>encounterIds.includes(id)&&object(slots)&&Object.entries(slots).every(([slot,value])=>/^[0-5]$/.test(slot)&&ratio(value))));
      assert((r.remaining===0)===(r.phase==='timeout')&&(r.phase==='clear')===r.wins.includes('boss'));
    }
  }
  if(g.secrets!==undefined)assert(validSecrets(g.secrets));
  return g;
}
export function load() {
  const raw=localStorage.getItem(saveKey);
  return prepareExpedition(raw===null?newGame():parseSave(raw));
}
export const persist=g=>localStorage.setItem(saveKey,JSON.stringify(g));
export const csv=g=> '\ufeff'+[
  ['日時','問題ID','分野','正誤','回答時間（秒）','ヒント'],
  ...g.history.map(h=>[h.time,h.id,subjects[h.subject],h.correct?'正解':'誤答',(h.ms/1000).toFixed(2),h.hinted?'使用':'なし'])
].map(row=>row.map(value=>{
  const text=String(value);
  return '"'+(/^[=+@\-\t\r]/.test(text)?"'":"")+text.replaceAll('"','""')+'"';
}).join(',')).join('\r\n');
