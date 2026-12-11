import {pathToFileURL} from 'node:url';
import {newGame,seeded,stages,resolve,power,lineup,setSlot,train,upgrade,byId,stats,summon,equip,equipment,items} from '../src/game.js';
import {battleFor} from '../src/battle.js';
import {questions} from '../src/data/questions.js';

export function campaign(seed, answers) {
  const random=seeded(seed);
  const game=newGame();
  let stage=1, wins=0, battles=0, correct=0, evolutions=0, seconds=0;
  while(stage<=100 && battles<140) {
    const candidates=Object.entries(game.members);
    for(let i=0;i<answers;i++) {
      const team=lineup(game);
      const unit=team[i%team.length];
      const q=questions[correct%questions.length];
      train(game,unit.uid,q,q.answer,false,16000);
      correct++;seconds+=16;
    }
    for(const [uid,m] of candidates) {
      if(upgrade(game,uid,'evolve')) evolutions++;
      upgrade(game,uid,'awaken');
      if(m.level<18)upgrade(game,uid,'stone');
    }
    candidates.sort((a,b)=>power(stats(byId[b[1].species],b[1]))-power(stats(byId[a[1].species],a[1])));
    for(let i=0;i<6;i++)setSlot(game,game.active,i,null);
    candidates.slice(0,6).forEach(([uid],i)=>setSlot(game,game.active,i,uid));
    for(const u of lineup(game)) {
      for(const slot of equipment) {
        const list=Object.keys(game.inventory).filter(id=>items[id].slot===slot).sort((a,b)=>items[b].value-items[a].value);
        for(const id of list) {
          if((items[game.members[u.uid].gear[slot]]?.value??0)>=items[id].value)break;
          if(equip(game,u.uid,slot,id))break;
        }
      }
    }
    const floor=stages[stage-1],result=battleFor(game,floor,Math.floor(random()*2**32));
    seconds+=Math.min(floor.boss?34:31.5,Math.max(15.5,result.events.length*.61))+(floor.boss?1.8:.85);
    resolve(game,floor,game.active,result.won,random);
    battles++;
    if(result.won){stage++;wins++;if(game.coins>=75)summon(game,false,random);}
  }
  const party=lineup(game);
  return {
    reached:Math.min(stage,100),cleared:wins,minutes:seconds/60,winRate:wins/battles*100,
    level:party.reduce((sum,u)=>sum+u.level,0)/party.length,
    power:party.reduce((sum,u)=>sum+power(u.stats),0),
    evolutions,collection:Object.keys(game.seen).length,correct
  };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const rows=[['修行なし',0],['少量',1],['継続',4]].map(([name,count])=>{
    const runs=Array.from({length:20},(_,i)=>campaign(64001+i,count));
    const means=Object.fromEntries(Object.keys(runs[0]).map(k=>[k,Number((runs.reduce((sum,x)=>sum+x[k],0)/runs.length).toFixed(2))]));
    return {name,...means};
  });
  console.table(rows);
}
