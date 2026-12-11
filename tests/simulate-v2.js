import {pathToFileURL} from 'node:url';
import {newGame,seeded,stages,lineup,byId,stats,power,summon,upgrade,addTeam,train,items,linksFor} from '../src/game.js';
import {adventureRules as rules} from '../src/data/gameplay.js';
import {prepareExpedition,beginExpedition,planSortie,commitSortie,sortieIssue,endTurn,retreat,autoEquip} from '../src/expedition.js';
import {questions,generateQuestion} from '../src/data/questions.js';
import {playbackTiming} from '../src/arena.js';

const score=(g,id)=>power(stats(byId[g.members[id].species],g.members[id]));
function arrange(g,ids){
  const slots=Array.from({length:6},(_,i)=>ids[i]??null);
  let best=slots, count=-1;
  const measure=slots=>linksFor(slots.map(id=>byId[g.members[id]?.species])).length;
  for(let i=0;i<6;i++)for(let j=i;j<6;j++){
    const next=slots.slice();[next[i],next[j]]=[next[j],next[i]];
    const links=measure(next);
    if(links>count){best=next;count=links;}
  }
  return best;
}
export function run(seed,{answers=0,multi=false,links=false,limit=280,combos=true,undoLinks=false,rate=1}={}){
  const g=prepareExpedition(newGame());
  const random=seeded(seed);
  const main=g.teams[0], spare=addTeam(g);
  let battles=0,wins=0,evolutions=0,withdrawals=0,timeouts=0,correct=0;
  let battleSeconds=0,studySeconds=0,menuSeconds=0,comboPower=0,linkPower=0;
  let reached=1;
  const asked=new Set();
  beginExpedition(g);
  while(battles<limit&&g.cleared<100){
    const r=g.expedition;
    reached=Math.max(reached,r.floor);
    if(r.phase==='timeout'){timeouts++;beginExpedition(g);menuSeconds+=6;continue;}
    if(r.phase!=='active'){beginExpedition(g);menuSeconds+=6;continue;}
    const strengths=Object.keys(g.members).map(id=>[id,score(g,id)]);
    const candidates=strengths.sort((a,b)=>b[1]-a[1]).map(([id])=>id);
    const mains=candidates.slice(0,6);
    main.slots=links?arrange(g,mains):Array.from({length:6},(_,i)=>mains[i]??null);
    const reserve=multi?candidates.slice(6,12):[];
    spare.slots=links?arrange(g,reserve):Array.from({length:6},(_,i)=>reserve[i]??null);
    const bossOpen=r.wins.length>0;
    const firstTarget=bossOpen?'boss':'scout';
    const teams=multi&&reserve.length>=3&&!bossOpen?[spare,main]:[main,spare];
    const team=teams.find(t=>!sortieIssue(g,t.id,firstTarget));
    if(!team) {
      if(!endTurn(g)){retreat(g);withdrawals++;}
      menuSeconds+=4;
      continue;
    }
    for(let i=0;i<answers;i++){
      let q=questions[correct]??generateQuestion(5,random);
      for(let retry=0;asked.has(q.id)&&retry<50;retry++)q=generateQuestion(5,random);
      asked.add(q.id);
      train(g,mains[(correct+i)%mains.length],q,q.answer,false,16000);
      correct++;studySeconds+=16;
    }
    for(const uid of [...mains,...reserve]){
      if(upgrade(g,uid,'evolve'))evolutions++;
      upgrade(g,uid,'awaken');
      if(g.members[uid].level<22)upgrade(g,uid,'stone');
      autoEquip(g,uid);
    }
    if(g.materials.gear&&answers){
      g.materials.gear--;
      const item=rules.gear.find(id=>!g.inventory[id])??rules.gear[(correct+g.frontier)%3];
      g.inventory[item]=(g.inventory[item]??0)+1;
    }
    if(g.materials.rare)summon(g,true,random);
    if(g.materials.ticket)summon(g,'ticket',random);
    if(g.coins>=75)summon(g,false,random);
    if(!combos)r.combo=0;
    const p=planSortie(g,team.id,firstTarget,Math.floor(random()*2**32),{links:!undoLinks});
    if(!p) throw new Error('Simulation planned an invalid sortie');
    const timing=playbackTiming(p.outcome.events.length,p.stage.boss,{rate});
    battleSeconds+=(timing.opening+timing.step*p.outcome.events.length)/1000;
    menuSeconds+=25+(answers?answers*2:0);
    comboPower+=r.combo*rules.comboPower;
    linkPower+=linksFor(team.slots.map(id=>byId[g.members[id]?.species])).length*rules.linkPower;
    const result=commitSortie(g,p,random);
    battles++;wins+=Number(result.won);
  }
  const party=lineup(g,main.id),total=battleSeconds+studySeconds+menuSeconds;
  return {reached,cleared:g.cleared,battles,total:total/60,battle:battleSeconds/60,study:studySeconds/60,menus:menuSeconds/60,
    studyRatio:studySeconds/total*100,winRate:wins/battles*100,level:party.reduce((sum,u)=>sum+u.level,0)/party.length,
    power:party.reduce((sum,u)=>sum+power(u.stats),0),collection:Object.keys(g.seen).length,evolutions,
    combo:comboPower/battles*100,link:linkPower/battles*100,withdrawals,timeouts};
}
const seeds=Array.from({length:20},(_,i)=>64001+i);
const average=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,Number((rows.reduce((sum,x)=>sum+x[k],0)/rows.length).toFixed(2))]));
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const groups=[['学習なし',{}],['1問',{answers:1}],['4問',{answers:4}],['主力のみ',{answers:1,links:true}],['複数チーム',{answers:1,multi:true}],['リンク重視',{answers:1,multi:true,links:true}],['同条件・コンボなし',{answers:1,multi:true,links:true,combos:false}],['同条件・リンクなし',{answers:1,multi:true,links:true,undoLinks:true}]];
  const runs=groups.map(([name,opts])=>{
    const row={name,...average(seeds.map(seed=>run(seed,opts)))};
    console.log(JSON.stringify(row));
    return row;
  });
  console.table(runs);
  const sameBudget=[0,1,4].map(answers=>({answers,...average(seeds.map(seed=>run(seed,{answers,limit:140})))}));
  console.table(sameBudget);
}
