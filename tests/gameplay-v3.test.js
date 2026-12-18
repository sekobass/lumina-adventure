import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,addTeam,recruit,teamById,train,rank} from '../src/game.js';
import {playbackTiming} from '../src/arena.js';
import {parseSave} from '../src/storage.js';
import {prepareExpedition,beginExpedition,endTurn,hasKey,teamReadiness,sortieIssue,expeditionGoal,planSortie,commitSortie,addUnassignedTeam} from '../src/expedition.js';
import {questions} from '../src/data/questions.js';

function game(){
  const g=prepareExpedition(newGame());
  beginExpedition(g);
  return g;
}
test('key, objective and readiness derive from the live run and survive the v2 save format',()=>{
  const g=game(),run=g.expedition;
  assert.match(expeditionGoal(g),/カギを手に入れよう/);
  assert.equal(teamReadiness(g,'t1').label,'出撃可能');
  assert.match(sortieIssue(g,'t1','boss'),/先に/);
  const result=commitSortie(g,planSortie(g,'t1','scout',64001),()=>.5);
  assert(result.key);
  assert(hasKey(parseSave(JSON.stringify(g)).expedition));
  assert.equal(teamReadiness(g,'t1').label,'出撃済み');
  assert.match(expeditionGoal(g),/ターン終了/);
  const t=addTeam(g);t.slots[0]='u1';t.slots[1]='u4';
  assert.equal(teamReadiness(g,t.id).label,'出撃済みの仲間を含む');
  assert.equal(teamReadiness(g,t.id).issue,sortieIssue(g,t.id,'boss'));
  run.hp.u1=0;
  const oldTurns=run.remaining;
  assert(endTurn(g));assert.equal(run.hp.u1,.4);assert.equal(run.remaining,oldTurns-1);
  assert.match(expeditionGoal(g),/カギを手に入れた/);
  run.hp.u1=0;
  assert.equal(teamReadiness(g,t.id).label,'戦闘不能の仲間を含む');
  assert.equal(sortieIssue(g,t.id,'boss'),'');
  run.hp.u4=0;
  assert.equal(teamReadiness(g,t.id).label,'全員戦闘不能');
  assert(sortieIssue(g,t.id,'boss'));
  assert.equal(teamReadiness(g,'missing').label,'未編成');
});
test('45% playback scales every phase and gives the same battle with saved ×1, ×2 and ×4',()=>{
  const g=game();
  const start=planSortie(g,'t1','scout',1138).outcome;
  for(const speed of [1,2,4]) {
    g.speed=speed;
    assert.equal(parseSave(JSON.stringify(g)).speed,speed);
    assert.deepEqual(planSortie(g,'t1','scout',1138).outcome,start);
  }
  for(const count of [1,20,200])for(const boss of [false,true]){
    const old=playbackTiming(count,boss,{rate:1});
    const current=playbackTiming(count,boss);
    for(const key of ['opening','step'])assert.equal(current[key],old[key]/0.45);
  }
});
test('one new team per action, assigned members excluded, partial team, distinct names and cap',()=>{
  const g=game();
  const original=teamById(g);
  original.name='チーム 2';
  const before=structuredClone(original);
  assert.match(addUnassignedTeam(g).issue,/未編成/);
  for(let i=0;i<8;i++)recruit(g,'m0'+(11+i),()=>.5);
  const first=addUnassignedTeam(g).team;
  const second=addUnassignedTeam(g).team;
  assert.equal(g.teams.length,3);
  assert.equal(first.slots.filter(Boolean).length,6);
  assert.equal(second.slots.filter(Boolean).length,2);
  assert.equal(new Set(g.teams.flatMap(t=>t.slots.filter(Boolean))).size,11);
  assert.equal(new Set(g.teams.map(t=>t.name)).size,g.teams.length);
  assert.deepEqual(original,before);
  for(let i=g.teams.length;i<50;i++)addTeam(g);
  recruit(g,'m004');
  assert.match(addUnassignedTeam(g).issue,/50/);
  assert.equal(g.teams.length,50);
});
test('learning experience, reward milestones and restored history remain unchanged',()=>{
  const g=game();
  for(const q of questions.slice(0,5))train(g,'u1',q,q.answer,false,1000);
  const restored=parseSave(JSON.stringify(g));
  assert.equal(restored.history.length,5);
  assert.equal(restored.materials.gear,1);
  assert.equal(restored.studyCount,5);
  assert.equal(restored.points,15);
});

test('SS and SSS rank boundaries remain distinct for individual and team scores',()=>{
  for(const [p,label] of [[970,'S＋'],[1249,'S＋'],[1250,'SS'],[1649,'SS'],[1650,'SSS']])assert.equal(rank(p),label);
  for(const [p,label] of [[5250,'S＋'],[6999,'S＋'],[7000,'SS'],[9499,'SS'],[9500,'SSS']])assert.equal(rank(p,true),label);
});
