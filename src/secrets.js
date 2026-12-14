import roster from '../lumina_assets/secrets/roster.json' with {type:'json'};

// ID order follows the supplied artwork, including the jellyfish at 213.
const designs=[
  ['fire','fighter','戦士','strike','王の火のつめ'],
  ['water','guard','防御','guard','氷の大かべ'],
  ['light','scout','飛行','pierce','雷のつばさ'],
  ['dark','magic','魔法','weaken','やみのとばり'],
  ['wood','guard','重量','guard','岩のとりで'],
  ['water','magic','魔法','magic','海の大うず'],
  ['light','support','回復','heal','月のいのり'],
  ['fire','magic','魔法','burn','火のあらし'],
  ['wood','magic','魔法','sleep','ねむりのきのこ'],
  ['dark','magic','魔法','weaken','時の糸'],
  ['dark','scout','暗殺','strike','月夜のきば'],
  ['fire','fighter','飛行','burn','太陽の羽'],
  ['water','magic','魔法','magic','深海の星くず'],
  ['wood','support','回復','heal','森のめぐみ'],
  ['dark','scout','暗殺','pierce','むらさきのとげ'],
  ['water','fighter','飛行','strike','空の大波'],
  ['fire','fighter','戦士','strike','山くだき'],
  ['light','support','回復','heal','光のしずく'],
  ['wood','fighter','重量','strike','砂の大あらし'],
  ['dark','magic','召喚','magic','星のよび声']
];
const base={
  fighter:[142,44,19,35,18,19],guard:[155,38,25,32,24,14],
  magic:[128,32,16,47,22,18],scout:[129,43,16,34,17,26],support:[136,32,18,44,25,16]
};
export const secrets=roster.map(({id,name,image},i)=>{
  const [element,role,type,effect,skill]=designs[i];
  return {id,name,image:'secrets/'+image,element,role,type,effect,skill,secret:true,rarity:6,
    base:base[role].map((value,k)=>value+((i+2*k)%3)),evolutionSkill:skill,
    evolution:null,evolutionLevel:null,dropStage:null};
});

function study(s,h){
  if(h.uid){
    s.same=h.uid===s.partner?s.same+1:1;
    s.partner=h.uid;
    s.bestSame=Math.max(s.bestSame,s.same);
  }
  if(!h.correct){s.streak=s.daily=s.clean=0;return;}
  const d=new Date(h.time),hour=d.getHours();
  // Compare local calendar dates without daylight-saving offsets.
  const day=Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
  if(day!==s.day){
    s.days=day===s.day+1?s.days+1:1;
    s.bestDays=Math.max(s.bestDays,s.days);
    s.day=day;s.daily=0;
  }
  s.best=Math.max(s.best,++s.streak);
  s.bestDaily=Math.max(s.bestDaily,++s.daily);
  if(!h.hinted)s.noHint++;
  if(h.subject==='reading')s.reading++;
  if(['word','calculation'].includes(h.subject))s.math++;
  if(hour>=18)s.evening++;
  if(hour>=5&&hour<9)s.morning++;
}

const fields='same bestSame streak daily clean days bestDays best bestDaily noHint reading math evening morning wins bosses items dry healer draws'.split(' ');
export function validSecrets(s){
  return s&&(s.tickets===undefined||Number.isSafeInteger(s.tickets)&&s.tickets>=0)&&(s.ticketProgress===undefined||Number.isSafeInteger(s.ticketProgress)&&s.ticketProgress>=0&&s.ticketProgress<5)&&fields.every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)&&
    (s.day===null||Number.isSafeInteger(s.day))&&typeof s.partner==='string'&&typeof s.direct==='boolean'&&
    [s.open,s.pending].every(list=>Array.isArray(list)&&new Set(list).size===list.length&&list.every(id=>secrets.some(m=>m.id===id)))&&
    s.pending.every(id=>s.open.includes(id));
}
export function migrateSecrets(g,byId){
  if(!g.secrets){
    const s=g.secrets={...Object.fromEntries(fields.map(k=>[k,0])),open:[],pending:[],partner:'',day:null,direct:false,
      wins:g.wins,bosses:Math.max(g.cleared||0,Object.keys(g.rewards||{}).filter(k=>k.endsWith('-boss')).length)};
    for(const h of g.history)study(s,h);
  }
  g.secrets.tickets??=0;
  g.secrets.ticketProgress??=0;
  checkSecrets(g,byId);
  return g;
}
export function checkSecrets(g,byId){
  const s=g.secrets;
  const owned=Object.values(g.members).map(m=>byId[m.species]);
  const bosses=new Set(owned.filter(m=>m.secret).map(m=>m.id));
  const met=[
    s.best>=20,s.bestDaily>=10,s.bestDays>=5,s.reading>=30,s.math>=30,
    s.wins>=10,s.noHint>=15,s.bosses>=5,s.items>=20,s.clean>=5,
    s.evening>=5,s.morning>=5,bosses.size>=10&&s.best>=20,
    owned.length>=50,owned.filter(m=>m.rarity>=4).length>=10,s.dry>=3,
    s.direct,s.healer>=5,s.bestSame>=3,s.draws>=30
  ];
  secrets.forEach(({id},i)=>{
    if(!s.open.includes(id)&&(met[i]||bosses.has(id))){
      s.open.push(id);
      if(!bosses.has(id))s.pending.push(id);
    }
  });
}
export function recordStudy(g,h,byId,repeat=false){
  const s=g.secrets;
  const eligible=secretPool(g).length>s.tickets;
  study(s,h);
  checkSecrets(g,byId);
  if(eligible&&h.correct&&!repeat&&++s.ticketProgress===5){s.ticketProgress=0;s.tickets++;return true;}
  return false;
}
export function recordItem(g,byId){
  const s=migrateSecrets(g,byId).secrets;
  s.items++;
  checkSecrets(g,byId);
}
export function recordFight(g,{outcome,allies,id},byId){
  const s=migrateSecrets(g,byId).secrets;
  if(!outcome.won){s.clean=s.dry=0;return;}
  s.wins++;s.clean++;
  if(id==='boss')s.bosses++;
  s.dry=outcome.events.some(e=>e.kind==='heal'&&e.actor.startsWith('0-')&&e.amount>0)?0:s.dry+1;
  const team=allies.filter(u=>u.hpRatio>0);
  if(team.some(u=>u.effect==='heal'))s.healer++;
  if(team.filter(u=>u.effect==='strike'||(u.role==='fighter'&&u.type!=='射撃')).length>team.length/2)s.direct=true;
  checkSecrets(g,byId);
}
export const secretPool=g=>secrets.filter(m=>g.secrets.open.includes(m.id)&&!g.seen[m.id]);
