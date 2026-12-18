import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,addTeam,recruit,lineup,rank,linksFor,byId,train} from '../src/game.js';
import {prepareExpedition,beginExpedition,sortieIssue,planSortie,commitSortie,endTurn,retreat} from '../src/expedition.js';
import {parseSave,csv} from '../src/storage.js';
import {questions} from '../src/data/questions.js';
import {adventureRules as rules} from '../src/data/gameplay.js';

const current=()=>prepareExpedition(newGame());
test('v1 migration preserves progress, inventory, formations and history',()=>{
  const v1=newGame();
  v1.unlocked=36;v1.coins=187;v1.members.u1.level=17;
  train(v1,'u1',questions[0],questions[0].answer,true,1400);
  const migrated=prepareExpedition(parseSave(JSON.stringify(v1)));
  for(const key of ['members','history','teams','inventory','coins'])assert.deepEqual(migrated[key],v1[key]);
  assert.equal(migrated.frontier,36);assert.equal(migrated.cleared,35);
  assert.equal(migrated.studyCount,1);assert.match(csv(migrated),/1.40","使用/);
});
test('boss gate, disjoint team sorties, HP persistence, combo, and reload-safe rewards',()=>{
  const g=current();beginExpedition(g);
  const r=g.expedition;
  assert.match(sortieIssue(g,'t1','boss'),/先に/);
  const reserve=addTeam(g);
  reserve.slots[0]=recruit(g,'m038',()=>.5);
  reserve.slots[1]=recruit(g,'m049',()=>.5);
  const p=planSortie(g,'t1','scout',64001);
  const reward=commitSortie(g,p,()=>.5);
  assert(reward.won);assert(reward.recruit);
  assert.equal(r.combo,3);
  assert.equal(commitSortie(g,p),null);
  assert.match(sortieIssue(g,'t1','boss'),/出撃済み/);
  assert.equal(sortieIssue(g,reserve.id,'boss'),'');
  const next=planSortie(g,reserve.id,'boss',64001);
  assert.equal(next.outcome.combo,3);
  for(const speed of [1,2,4]){
    g.speed=speed;
    assert.deepEqual(planSortie(g,reserve.id,'boss',64001).outcome,next.outcome);
  }
  const restored=parseSave(JSON.stringify(g));
  assert.deepEqual(restored,g);
  const hp=r.hp.u1;
  assert(endTurn(g));assert.equal(r.hp.u1,Math.min(1,hp+rules.recovery));
  assert.equal(commitSortie(g,next),null);
  assert(retreat(g));const gold=g.coins;
  beginExpedition(g);
  const repeat=commitSortie(g,planSortie(g,'t1','scout',64001),()=>.5);
  assert.equal(repeat.gold,0);assert.equal(g.coins,gold);assert.equal(repeat.xp,0);
});
test('turn exhaustion retains confirmed growth and rejects re-entry on the expired run',()=>{
  const g=current();beginExpedition(g);
  const r=g.expedition;
  const reward=commitSortie(g,planSortie(g,'t1','scout',64001),()=>.5);
  while(r.remaining){
    r.used=['u1'];assert(endTurn(g));
  }
  assert.equal(r.phase,'timeout');assert.equal(g.coins,reward.gold);
  assert.equal(planSortie(g,'t1','boss',2),null);
});
test('20 configurable ranks, directional adjacency, and no milestone farming from repeat answers',()=>{
  const g=current();
  assert.equal(rank(0),'E−');assert.equal(rank(9999),'SSS');
  assert.equal(new Set([0,...rules.individualThresholds].map(p=>rank(p))).size,20);
  assert.equal(new Set([0,...rules.teamThresholds].map(p=>rank(p,true))).size,20);
  assert.deepEqual(linksFor([byId.m001,null,null,byId.m004]),[[0,3]]);
  const base=lineup(g)[0].stats.atk;
  g.teams[0].slots[3]=recruit(g,'m004');
  assert(lineup(g)[0].stats.atk>base);
  for(const q of questions.slice(0,30))train(g,'u1',q,q.answer,false,1000);
  const snapshot={...g.materials};
  const repeated=train(g,'u1',questions[0],questions[0].answer,false,900);
  assert.equal(repeated.xp,5);assert.equal(g.studyCount,30);
  assert.deepEqual(g.materials,snapshot);assert.equal(g.materials.ticket,8);
  assert.equal(g.materials.gear,2);
});
