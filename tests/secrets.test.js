import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {byId,train,drawSecret,drawBatch,newGame,recruit,equip,setSlot,upgrade,power,stats,newMember,seeded} from '../src/game.js';
import {prepareExpedition,beginExpedition,planSortie,commitSortie} from '../src/expedition.js';
import {checkSecrets,secretPool,secrets,recordFight,validSecrets} from '../src/secrets.js';
import {parseSave} from '../src/storage.js';
import {questions} from '../src/data/questions.js';
import {skillStrength,buffTurns} from '../src/skill-rules.js';
const game=()=>prepareExpedition(newGame());
const has=(g,n)=>g.secrets.open.includes('m'+n);
const times=(count,fn)=>Array.from({length:count},(_,i)=>fn(i));
const lesson=(day,hour=12,subject='reading',correct=true)=>({id:'test',subject,correct,hinted:false,ms:30,time:new Date(2026,6,day,hour).toISOString()});
const migrate=history=>prepareExpedition(parseSave(JSON.stringify({...newGame(),history})));
const fight=(g,{won=true,heal=false,team=['m001'],id='scout'}={})=>{
  recordFight(g,{id,allies:team.map(k=>({...byId[k],hpRatio:1})),outcome:{won,events:heal?[{kind:'heal',actor:'0-0',amount:30}]:[]}},byId);
};
test('twenty unique ZIP assets, stronger base power and bounded ultimate bonus',()=>{
 const normal=Object.values(byId).filter(m=>!m.secret);
 assert.equal(normal.length,300);
 const score=m=>power(stats(m,newMember(m.id)));
 const best=Math.max(...normal.filter(m=>m.rarity===5).map(score));
 const hashes=new Set();
 for(const m of secrets){
   const png=readFileSync('lumina_assets/'+m.image);
   hashes.add(createHash('sha256').update(png).digest('hex'));
   assert.equal(m.rarity,6);
   assert(score(m)>best&&score(m)<best*1.1);
   assert(skillStrength({...m,skillLevel:1},true)>skillStrength({skillLevel:1},true));
   assert.equal(buffTurns(true,m),4);
 }
 assert.equal(hashes.size,20);
});
test('history migration preserves calendar days, time windows and streak records',()=>{
 const history=times(5,i=>lesson(i+1,5));
 history.push(...times(5,()=>lesson(5,18)),...times(20,()=>lesson(5)),...times(30,()=>lesson(6,9,'word')),lesson(8,12,'word',false));
 const g=migrate(history);
 for(const n of [201,202,203,204,205,207,211,212])assert(has(g,n),n);
 assert.equal(g.secrets.morning,5);
 assert.equal(g.secrets.streak,0);
 assert.equal(g.secrets.best,60);
 assert.equal(g.secrets.bestDays,6);
 assert.deepEqual(g.history,history);
 g.secrets.pending=[];
 const restored=prepareExpedition(parseSave(JSON.stringify(g)));
 assert.deepEqual(restored.secrets,g.secrets);
 assert(validSecrets(g.secrets));
 assert(!validSecrets({...g.secrets,open:['m001']}));
});
test('wrong answer and midnight break daily streak; no hint and same partner boundaries',()=>{
 const g=migrate([...times(9,()=>lesson(1)),lesson(2),lesson(2,12,'reading',false),...times(9,()=>({...lesson(2),hinted:true}))]);
 for(const n of [201,202,207,219])assert(!has(g,n));
 for(const uid of ['u1','u1','u2','u2'])train(g,uid,questions[0],'wrong',false,42);
 assert(!has(g,219));
 train(g,'u2',questions[0],'wrong',false,42);
 assert(has(g,219));
});
test('wins, boss kills, clean wins, no-healing streak, direct majority and healer party',()=>{
 const g=game();
 times(4,()=>fight(g,{team:['m001','m181'],id:'boss',heal:true}));
 assert(!has(g,217)&&!has(g,218)&&!has(g,216));
 train(g,'u1',questions[0],'wrong',false,42);
 fight(g,{team:['m001','m101','m181'],id:'boss'});
 assert(has(g,208)&&has(g,217)&&has(g,218)&&!has(g,210));
 fight(g,{won:false});
 times(3,()=>fight(g));
 assert(has(g,216)&&!has(g,210));
 times(2,()=>fight(g));
 assert(has(g,206)&&has(g,210));
});
test('item usage counts successful consumption only',()=>{
 const g=game();
 g.materials.stone=20;
 assert(!upgrade(g,'absent','stone'));
 times(19,()=>assert(upgrade(g,'u1','stone')));
 assert(!has(g,209));
 upgrade(g,'u1','stone');assert(has(g,209));
});
test('usual and rare draws exclude secrets; ownership and 30 draws unlock independently',()=>{
 const g=game();g.coins=2250;g.materials.rare=10;
 const random=seeded(14);
 times(2,()=>drawBatch(g,'coin',10,random));
 assert(!has(g,220));
 drawBatch(g,'rare',10,random);
 assert(has(g,220)&&has(g,215)&&!has(g,214));
 assert(Object.values(g.members).every(m=>!byId[m.species].secret));
 times(17,()=>recruit(g,'m001'));checkSecrets(g,byId);
 assert(has(g,214));
});
test('ticket pool cannot repeat; tenth distinct secret and best streak unlock the jellyfish',()=>{
 const g=migrate(times(20,()=>lesson(1)));
 g.secrets.open=secrets.slice(0,10).map(m=>m.id);
 g.secrets.pending=[];
 const wallet=JSON.stringify([g.coins,g.materials]);
 g.secrets.tickets=12;
 const draws=times(9,()=>drawSecret(g,()=>0));
 assert(!has(g,213));
 draws.push(drawSecret(g,()=>0));
 assert(has(g,213));
 assert.deepEqual(secretPool(g).map(m=>m.id),['m213','m215']);
 draws.push(drawSecret(g),drawSecret(g));
 assert.equal(new Set(draws.map(m=>m.species)).size,12);
 assert.equal(drawSecret(g),null);
 assert.equal(JSON.stringify([g.coins,g.materials]),wallet);
 assert.equal(g.secrets.draws,0);
});
test('obtained boss can join, equip, train and fight after a reload',()=>{
 let g=migrate(times(10,()=>lesson(1)));
 g.secrets.tickets=1;
 const {id}=drawSecret(g);
 assert(setSlot(g,'t1',3,id));
 assert(equip(g,id,'weapon','i001'));
 train(g,id,questions[0],questions[0].answer,false,80);
 g=prepareExpedition(parseSave(JSON.stringify(g)));
 beginExpedition(g);
 const plan=planSortie(g,'t1','scout',534);
 assert(plan.allies.some(u=>u.secret&&u.uid===id));
 assert(commitSortie(g,plan));
 assert.equal(g.secrets.wins,Number(plan.outcome.won));
});

test('secret tickets require five new correct answers after unlocking, persist, and are consumed',()=>{
 let g=migrate(times(10,()=>lesson(1)));
 assert.equal(g.secrets.tickets,0);assert.equal(drawSecret(g),null);
 const qs=questions.filter(q=>q.id!=='test').slice(0,5);
 for(const q of qs.slice(0,4))train(g,'u1',q,q.answer,false,80);
 assert.equal(g.secrets.ticketProgress,4);assert.equal(drawSecret(g),null);
 train(g,'u1',qs[0],qs[0].answer,false,80);
 assert.equal(g.secrets.ticketProgress,4);
 train(g,'u1',qs[4],'wrong',false,80);
 assert.equal(g.secrets.ticketProgress,4);
 assert(train(g,'u1',qs[4],qs[4].answer,false,80).secretTicket);
 g=prepareExpedition(parseSave(JSON.stringify(g)));
 assert.equal(g.secrets.tickets,1);assert.equal(g.secrets.ticketProgress,0);
 assert(drawSecret(g));assert.equal(g.secrets.tickets,0);assert.equal(drawSecret(g),null);
});
