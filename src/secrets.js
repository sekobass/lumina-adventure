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
const originalSecrets=roster.map(({id,name,image},i)=>{
  const [element,role,type,effect,skill]=designs[i];
  return {id,name,image:'secrets/'+image,element,role,type,effect,skill,secret:true,rarity:6,
    base:base[role].map((value,k)=>value+((i+2*k)%3)),evolutionSkill:skill,
    evolution:null,evolutionLevel:null,dropStage:null};
});

const plantDesigns=[
 ['世界樹王ユグドラシル','wood','guard','防御','guard','世界樹の大結界','植物の仲間を30種類集めよう'],
 ['紅薔薇女王ローゼリア','wood','magic','魔法','weaken','紅薔薇の嵐','読解問題50種類に正解しよう'],
 ['毒菌魔王マイセリオン','dark','magic','魔法','sleep','魔王の毒胞子','間違えた問題10種類を解き直そう'],
 ['桜神サクラヒメ','light','support','回復','heal','桜吹雪のいのり','3日連続で学習しよう'],
 ['棘皇サボルザード','wood','fighter','重量','strike','千棘の大突撃','植物の仲間を入れて10勝しよう'],
 ['蔓竜ヴァインロード','wood','scout','飛行','pierce','翠竜のつる槍','植物の攻撃役5種類をLv.10にしよう'],
 ['深蓮妃ロータス','water','support','回復','heal','蓮華の聖水','回復役を入れて15勝しよう'],
 ['叫根王マンドラゴ','wood','magic','魔法','sleep','大地の叫び','論理問題30種類に正解しよう'],
 ['巨花王ラフレシアス','dark','fighter','重量','strike','巨花の大牙','夕方18時から20時までに10種類正解しよう'],
 ['四季花神フローラディア','light','support','回復','heal','四季の生命光','植物のひみつの仲間5種類と新しい20問']
];
export const plantSecrets=plantDesigns.map(([name,element,role,type,effect,skill,hint],i)=>{
 const id='m'+(321+i);
 return {id,name,element,role,type,effect,skill,hint,category:'plant',image:'secrets/'+id+'.webp',secret:true,rarity:6,base:base[role].map((v,k)=>v+((i+2*k)%3)),evolutionSkill:skill,evolution:null,evolutionLevel:null,dropStage:null};
});
export const secrets=[...originalSecrets,...plantSecrets];
const isPlant=m=>m?.category==='plant';
const newFields=['plantWins','plantFinalCorrect'];
function plantConditions(g,owned){
 const correct=new Set(),wrong=new Set(),retried=new Set(),reading=new Set(),logic=new Set(),evening=new Set();
 for(const h of g.history){
   if(!h.correct){wrong.add(h.id);continue;}
   correct.add(h.id);
   if(wrong.has(h.id))retried.add(h.id);
   if(h.subject==='reading')reading.add(h.id);
   if(h.subject==='logic')logic.add(h.id);
   const hour=new Date(h.time).getHours();
   if(hour>=18&&hour<20)evening.add(h.id);
 }
 const plants=new Set(owned.filter(m=>isPlant(m)&&!m.secret).map(m=>m.id));
 const trained=new Set(Object.values(g.members).filter(m=>m.level>=10&&plants.has(m.species)).map(m=>m.species).filter(id=>owned.some(x=>x.id===id&&['fighter','scout'].includes(x.role))));
 const plantOwned=new Set(owned.filter(m=>isPlant(m)&&m.secret).map(m=>m.id));
 return [plants.size>=30,reading.size>=50,retried.size>=10,g.secrets.bestDays>=3,g.secrets.plantWins>=10,trained.size>=5,g.secrets.healer>=15,logic.size>=30,evening.size>=10,plantOwned.size>=5&&g.secrets.plantFinalCorrect>=20];
}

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
  return s&&newFields.every(k=>s[k]===undefined||Number.isSafeInteger(s[k])&&s[k]>=0)&&(s.tickets===undefined||Number.isSafeInteger(s.tickets)&&s.tickets>=0)&&(s.ticketProgress===undefined||Number.isSafeInteger(s.ticketProgress)&&s.ticketProgress>=0&&s.ticketProgress<5)&&fields.every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)&&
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
  for(const k of newFields)g.secrets[k]??=0;
  g.secrets.tickets??=0;
  g.secrets.ticketProgress??=0;
  checkSecrets(g,byId);
  return g;
}
export function checkSecrets(g,byId){
  const s=g.secrets;
  const owned=Object.values(g.members).map(m=>byId[m.species]).filter(Boolean);
  const bosses=new Set(owned.filter(m=>m.secret).map(m=>m.id));
  const met=[
    s.best>=20,s.bestDaily>=10,s.bestDays>=5,s.reading>=30,s.math>=30,
    s.wins>=10,s.noHint>=15,s.bosses>=5,s.items>=20,s.clean>=5,
    s.evening>=5,s.morning>=5,bosses.size>=10&&s.best>=20,
    owned.length>=50,owned.filter(m=>m.rarity>=4).length>=10,s.dry>=3,
    s.direct,s.healer>=5,s.bestSame>=3,s.draws>=30
  ];
  met.push(...plantConditions(g,owned));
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
  if(h.correct&&!repeat&&plantSecrets.filter(m=>g.seen[m.id]).length>=5)s.plantFinalCorrect++;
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
  if(team.some(u=>isPlant(byId[u.id])))s.plantWins++;
  if(team.filter(u=>u.effect==='strike'||(u.role==='fighter'&&u.type!=='射撃')).length>team.length/2)s.direct=true;
  checkSecrets(g,byId);
}
export const secretPool=g=>secrets.filter(m=>g.secrets.open.includes(m.id)&&!g.seen[m.id]);
