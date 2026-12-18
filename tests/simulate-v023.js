// Isolate the difficulty change with an identical six-member, full HP party.
// No gear, awakenings, study bonus or random stat rolls. One prior scout win.
import {newGame,recruit,rank,power} from '../src/game.js';
import {prepareExpedition,beginExpedition,planSortie,encounter,commitSortie,endTurn} from '../src/expedition.js';
import {enemiesFor} from '../src/battle.js';
import {questions} from '../src/data/questions.js';
const g=prepareExpedition(newGame());
g.frontier=g.unlocked=100;
g.teams[0].slots=['m023','m021','m025','m022','m024','m021'].map(id=>recruit(g,id,()=>.5));
for(const grade of ['SS','SSS']){
  const floors=Array.from({length:100},(_,i)=>i+1).filter(n=>
    enemiesFor(encounter(n,'boss')).some(u=>rank(power(u.stats))===grade));
  console.log(grade,'first floor',floors[0],'last floor',floors.at(-1));
}
for(const floor of [20,40,60,80,90,95,100]){
  g.expedition=null;
  beginExpedition(g,floor);
  g.expedition.wins=['scout'];
  g.expedition.combo=5;
  for(const factor of floor>=90?[2,3,4,5,7,9]:floor===80?[2,3,4]:[1,1.5,2]){
    const level=Math.round(floor*factor);
    for(const uid of g.teams[0].slots)g.members[uid].level=level;
    const wins=[];
    for(const balance of [undefined,23]){
      g.expedition.balance=balance;
      let count=0;
      for(let seed=1;seed<=100;seed++)
        if(planSortie(g,'t1','boss',seed).outcome.won)count++;
      wins.push(count);
    }
    console.log('floor',floor,'level',level,'wins/100 v022 → v023',...wins);
  }
}
// A trained team fights the scout, ends the turn and challenges the boss
// with carried HP, real combo and the maximum study bonus.
g.studyCount=490;
g.history=questions.slice(0,490).map(q=>({id:q.id,subject:q.subject,correct:true,hinted:false,ms:5000,time:'2026-05-01T12:00:00Z'}));
for(const floor of [80,90,95,100]){
  for(const level of [150,200,250,300,400,500]){
    let wins=0;
    for(let seed=1;seed<=100;seed++){
      const run=structuredClone(g);
      run.expedition=null;
      for(const uid of run.teams[0].slots)Object.assign(run.members[uid],{level,awaken:5});
      beginExpedition(run,floor);
      const scout=planSortie(run,'t1','scout',seed);
      if(!commitSortie(run,scout,()=>.5).won)continue;
      endTurn(run);
      if(planSortie(run,'t1','boss',1000+seed)?.outcome.won)wins++;
    }
    console.log('trained: floor',floor,'level',level,'wins/100',wins);
  }
}
