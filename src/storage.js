import {saveKey,byId,items,equipment,subjects,newGame,nextXp} from './game.js';

const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
export function parseSave(json) {
  const g=JSON.parse(json);
  const assert=valid=>{if(!valid) throw new Error('セーブデータの形式が正しくありません。');};
  assert(object(g)&&g.version===1&&object(g.members)&&object(g.seen)&&object(g.inventory)&&object(g.materials));
  assert(typeof g.started==='boolean'&&typeof g.reduced==='boolean'&&integer(g.unlocked,1,100));
  for(const key of ['wins','points','coins','teamScroll']) assert(integer(g[key],0,Number.MAX_SAFE_INTEGER));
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
  return g;
}
export function load() {
  const raw=localStorage.getItem(saveKey);
  return raw===null?newGame():parseSave(raw);
}
export const persist=g=>localStorage.setItem(saveKey,JSON.stringify(g));
export const csv=g=> '\ufeff'+[
  ['日時','問題ID','分野','正誤','回答時間（秒）','ヒント'],
  ...g.history.map(h=>[h.time,h.id,subjects[h.subject],h.correct?'正解':'誤答',(h.ms/1000).toFixed(2),h.hinted?'使用':'なし'])
].map(row=>row.map(value=>{
  const text=String(value);
  return '"'+(/^[=+@\-\t\r]/.test(text)?"'":"")+text.replaceAll('"','""')+'"';
}).join(',')).join('\r\n');
