import test from 'node:test';
import assert from 'node:assert/strict';
import {byId,newGame,regular,recruit,train,drawSecret,stages,power,rank} from '../src/game.js';
import {plantSecrets,secrets,checkSecrets,recordFight,secretPool} from '../src/secrets.js';
import {prepareExpedition,beginExpedition,planSortie,encounter,retreat} from '../src/expedition.js';
import {enemyDifficulty,enemiesFor} from '../src/battle.js';
import {parseSave} from '../src/storage.js';
import {questions} from '../src/data/questions.js';

const game=()=>prepareExpedition(newGame());
const reload=g=>prepareExpedition(parseSave(JSON.stringify(g)));
const open=(g,id)=>{
  checkSecrets(g,byId);
  return g.secrets.open.includes('m'+id);
};
test('plant collection, attacker levels and victories count qualifying species and living allies',()=>{
  const g=game(),plants=regular.filter(m=>m.category==='plant');
  for(const m of plants.slice(0,29))recruit(g,m.id);
  recruit(g,plants[0].id);
  assert(!open(g,321));
  recruit(g,plants[29].id);
  assert(open(g,321));
  const attackers=plants.filter(m=>['fighter','scout'].includes(m.role));
  for(const m of attackers.slice(0,4))g.members[recruit(g,m.id)].level=10;
  const last=g.members[recruit(g,attackers[4].id)];
  last.level=9;assert(!open(g,326));
  last.level++;assert(open(g,326));
  const fight=(won,hpRatio)=>recordFight(g,{outcome:{won,events:[]},id:'scout',
    allies:[{...byId.m271,hpRatio}]},byId);
  fight(false,1);fight(true,0);
  for(let i=1;i<=15;i++){
    fight(true,1);
    assert.equal(open(g,325),i>=10);
    assert.equal(open(g,327),i>=15);
  }
});
test('reading, logic, retry, streak and evening unlock boundaries survive migration',()=>{
  const g=newGame();
  function answer(id,subject='reading',correct=true,day=1,hour=12){
    g.history.push({id,subject,correct,time:new Date(2026,2,day,hour).toISOString(),ms:5,hinted:false});
  }
  for(let i=0;i<49;i++)answer('r'+i);
  for(let i=0;i<29;i++)answer('l'+i,'logic');
  for(let i=0;i<9;i++){
    answer('x'+i,'word',false);
    answer('x'+i,'word',true,2,18);
  }
  answer('x8','word',true,2,19);
  answer('late','word',true,2,20);
  const ids=[322,323,324,328,329];
  const before=reload(g);
  for(const id of ids)assert(!open(before,id));
  answer('r49','reading',true,2);
  answer('l29','logic',true,2);
  answer('x9','word',false,2);
  answer('x9','word',true,3,19);
  const after=reload(g);
  for(const id of ids)assert(open(after,id));
});
test('five plant secrets start a new 20-answer counter and tickets cannot award duplicates',()=>{
  let g=game();
  const solve=q=>train(g,'u1',q,q.answer,false,200);
  for(const m of plantSecrets.slice(0,4))recruit(g,m.id);
  solve(questions[0]);
  assert.equal(g.secrets.plantFinalCorrect,0);
  recruit(g,'m325');
  g.secrets.open.push('m326');
  for(const q of questions.slice(1,5))solve(q);
  solve(questions[1]);
  assert.equal(g.secrets.ticketProgress,4);
  g=reload(g);
  assert(solve(questions[5]).secretTicket);
  assert.equal(drawSecret(g,()=>.999).species,'m326');
  assert.equal(g.secrets.tickets,0);
  assert.equal(drawSecret(g),null);
  for(const q of questions.slice(6,20))solve(q);
  assert(!open(g,330));
  solve(questions[20]);
  assert(open(g,330));
  assert(!secretPool(reload(g)).some(m=>m.id==='m326'));
});
test('100 floors, 330 species, multiplier boundaries and boss ranks',()=>{
  assert.deepEqual([stages.length,regular.length,secrets.length,Object.keys(byId).length],[100,300,30,330]);
  assert.deepEqual([20,21,40,41,60,61,80,81,100].map(enemyDifficulty),[1,1.1,1.1,1.2,1.2,1.3,1.3,1.45,1.45]);
  const bosses=n=>enemiesFor(encounter(n,'boss'));
  for(const [n,grade] of [[50,'SS'],[61,'SSS'],[100,'SSS']])
    assert.equal(rank(power(bosses(n)[0].stats)),grade);
  assert.deepEqual([90,95,100].map(n=>bosses(n)[0].id),['m321','m322','m323']);
  for(const n of [69,70]){
    const stage=encounter(n,'scout');
    const old=enemiesFor({...stage,legacy:true})[0].stats;
    assert.equal(enemiesFor(stage)[0].stats.spd,Math.round(old.spd*(n===69?1:1.06)));
  }
});
test('v0.22 active expedition keeps old formation and HP until next run',()=>{
  const g=game();
  g.frontier=g.unlocked=100;g.cleared=99;
  beginExpedition(g);
  delete g.expedition.balance;
  delete g.secrets.plantWins;delete g.secrets.plantFinalCorrect;
  g.secrets.ticketProgress=3;
  g.expedition.wins=['scout'];
  g.expedition.foes.boss={0:.35};
  g.expedition.hp.u1=.8;
  const h=reload(g);
  assert.deepEqual(h.expedition,g.expedition);
  assert.equal(h.secrets.ticketProgress,3);
  const plan=planSortie(h,'t1','boss',123);
  assert.equal(plan.enemies[0].id,stages[99].enemies[0]);
  assert.equal(plan.enemies[0].hpRatio,.35);
  assert.equal(plan.allies[0].hpRatio,.8);
  retreat(h);beginExpedition(h);
  h.expedition.wins=['scout'];
  assert.equal(planSortie(reload(h),'t1','boss',123).enemies[0].id,'m323');
});
