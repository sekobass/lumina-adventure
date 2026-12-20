import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newGame,recruit,addTeam,teamById,deleteTeam,setSlot,resolve,comboFor,lineup,equip,grantXp,upgrade,train,retryQuestions,byId,items,regions,stages,seeded,stats,power,summon} from '../src/game.js';
import {battleFor,enemiesFor,simulateBattle} from '../src/battle.js';
import {parseSave,csv} from '../src/storage.js';
import {questions,generateQuestion,questionFromId} from '../src/data/questions.js';
import {campaign} from './simulate.js';

test('content IDs, acquisition routes, stage formations and all deliverable art',()=>{
  assert.deepEqual([Object.keys(byId).length,Object.keys(items).length,Object.keys(regions).length,stages.length],[330,80,8,100]);
  for(const entry of [...Object.values(byId),...Object.values(items),...Object.values(regions)]) {
    assert(readFileSync(new URL('../lumina_assets/'+entry.image,import.meta.url)).length>100);
  }
  for(const m of Object.values(byId)) {
    assert(m.dropStage===null||stages[m.dropStage-1].drop===m.id);
    assert(!m.evolution||Object.hasOwn(byId,m.evolution));
    assert(m.rarity>=1&&m.rarity<=(m.secret?6:5));
  }
  for(const [i,s] of stages.entries()) {
    assert.equal(s.number,i+1);
    assert.equal(s.boss,s.number%5===0);
    assert(s.enemies.every(id=>byId[id])&&regions[s.region]&&items[s.gear]);
    assert(s.slots.length>=1&&s.slots.length<=6&&new Set(s.slots).size===s.slots.length);
  }
});
test('50 teams, copy / reorder formation, individual duplicates, accordions, deletion and sortie identity',()=>{
  const g=newGame();
  const original=teamById(g);
  const copy=addTeam(g,original);
  assert.deepEqual(copy.slots,original.slots);
  assert.equal(setSlot(g,copy.id,3,'u1'),false);
  assert.equal(setSlot(g,copy.id,0,null),true);
  assert.equal(setSlot(g,copy.id,3,'u1'),true);
  resolve(g,stages[0],original.id,true,()=>.99);
  assert.equal(comboFor(g,copy.id),1);
  const empty=addTeam(g);
  assert.equal(comboFor(g,empty.id),0);
  while(g.teams.length<50)assert(addTeam(g));
  assert.equal(addTeam(g),null);
  g.teamScroll=290;g.sort='level';g.openTeam=copy.id;
  assert.deepEqual(parseSave(JSON.stringify(g)),g);
  deleteTeam(g,original.id);
  assert.notEqual(g.active,original.id);
});
test('auto battle event HP, capped damage, valid targets, repeatability and six per side',()=>{
  const g=newGame();
  const first=battleFor(g,stages[0],101);
  assert(first.won);
  const reward=resolve(g,stages[0],g.active,true,()=>.99);
  assert.equal(g.members[reward.recruit].species,'m004');
  assert.equal(g.unlocked,2);
  setSlot(g,g.active,3,reward.recruit);
  setSlot(g,g.active,4,recruit(g,'m039'));
  setSlot(g,g.active,5,recruit(g,'m048'));
  const allies=lineup(g),enemies=enemiesFor(stages[79]);
  const run=()=>simulateBattle(allies,enemies,{seed:28,boss:true});
  const result=run();
  assert.deepEqual(result,run());
  assert.equal(result.initial.length,12);
  let previous=result.initial;
  for(const e of result.events) {
    assert(previous.some(u=>u.key===e.actor));
    const before=previous.find(u=>u.key===e.target).hp;
    const after=e.state.find(u=>u.key===e.target).hp;
    assert.equal(Math.abs(before-after),e.amount);
    assert(e.state.every(u=>u.hp>=0&&u.hp<=u.max));
    previous=e.state;
  }
  assert.deepEqual(previous,result.final);
  for(let slot=1;slot<6;slot++)setSlot(g,g.active,slot,null);
  assert.equal(battleFor(g,stages[0],5).initial.length,3);
});
test('2000 fixed questions with distinct choices, expected distribution and complete explained answer keys',()=>{
  const counts={};
  for(const q of questions) {
    assert.equal(q.options.length,4,q.id);
    assert.equal(new Set(q.options).size,4,q.id);
    assert.equal(q.answer,q.options[0],q.id);
    assert(q.answer&&q.hint&&q.explanation&&q.text,q.id);
    if(q.subject==='reading')assert(q.passage.includes(q.evidence),q.id);
    counts[q.subject]=(counts[q.subject]??0)+1;
  }
  assert.equal(new Set(questions.map(q=>q.id)).size,2000);
  assert.deepEqual(counts,{reading:600,word:400,calculation:200,language:200,logic:400,science:200});
  const random=seeded(581);
  for(let i=0;i<100;i++) {
    const q=generateQuestion(5,random);
    assert.equal(questionFromId(q.id).answer,q.answer);
    const [a,op,b]=q.text.split(' ');
    const f={'＋':(a,b)=>a+b,'−':(a,b)=>a-b,'×':(a,b)=>a*b,'÷':(a,b)=>a/b}[op];
    assert(Math.abs(Number(q.answer)-f(Number(a),Number(b)))<1e-9,q.id);
  }
});
test('training rewards, retry, evolution, awakening, equipment ownership and level cap',()=>{
  const g=newGame(),m=g.members.u1;
  const q=questions[0];
  assert.equal(train(g,'u1',q,q.options[1],true,2000).correct,false);
  assert.equal(g.points,0);
  assert.deepEqual(retryQuestions(g),[q]);
  for(let i=0;i<30;i++)assert(train(g,'u1',q,q.answer,false,1000).correct);
  assert.deepEqual(retryQuestions(g),[]);
  assert.equal(g.points,90);
  assert.deepEqual(g.materials,{stone:2,gear:1,evolve:1,awaken:1,rare:1});
  assert(upgrade(g,'u1','evolve'));
  assert.equal(m.species,'m018');
  assert(upgrade(g,'u1','awaken'));
  const previous=power(stats(byId[m.species],m));
  assert(equip(g,'u1','weapon','i001'));
  assert(power(stats(byId[m.species],m))>previous);
  assert.equal(equip(g,'u2','weapon','i001'),false);
  assert(summon(g,true,()=>.1));
  grantXp(m,10_000_000);
  assert.equal(m.level,999);
  assert.equal(m.xp,0);
  const restored=parseSave(JSON.stringify(g));
  assert.deepEqual(restored,g);
  assert(csv(g).startsWith('\ufeff'));
  assert(csv(g).includes('2.00","使用'));
  restored.teams[0].slots[1]='u1';
  assert.throws(()=>parseSave(JSON.stringify(restored)));
});
test('no-training early campaign and measurable training growth',()=>{
  const a=campaign(64001,0),b=campaign(64001,4);
  assert(a.cleared>=15);
  assert(b.level>a.level&&b.power>a.power);
});


test('fractional team scroll values do not prevent continuing a saved adventure',()=>{
  const g=newGame();
  g.started=true;
  g.teamScroll=123.5;
  const restored=parseSave(JSON.stringify(g));
  assert.equal(restored.teamScroll,124);
  assert.equal(restored.started,true);
  assert.deepEqual(restored.members,g.members);
  assert.deepEqual(restored.teams,g.teams);
  g.teamScroll=-0.5;
  assert.equal(parseSave(JSON.stringify(g)).teamScroll,0);
  delete g.teamScroll;
  assert.equal(parseSave(JSON.stringify(g)).teamScroll,0);
  g.coins=-1;
  assert.throws(()=>parseSave(JSON.stringify(g)));
});
