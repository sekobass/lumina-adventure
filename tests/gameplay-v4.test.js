import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,addTeam,recruit,equip,availableEquipment,items} from '../src/game.js';
import {prepareExpedition,beginExpedition,planSortie,commitSortie,readyTeamCount,sortieGuidance,endTurn} from '../src/expedition.js';
import {equipmentPreview,equipmentCandidates,useConsumable} from '../src/inventory.js';
import {parseSave} from '../src/storage.js';

test('direct targeting is gated and only one sortie can commit',()=>{
  const g=prepareExpedition(newGame());
  beginExpedition(g);
  assert.match(sortieGuidance(g,'t1','boss'),/カギ/);
  assert.equal(planSortie(g,'t1','boss',123),null);
  const first=planSortie(g,'t1','scout',123);
  const copy=planSortie(g,'t1','scout',123);
  assert(commitSortie(g,first,()=>.5).won);
  const committed=JSON.stringify(g);
  assert.equal(commitSortie(g,copy),null);
  assert.equal(JSON.stringify(g),committed);
  assert.match(sortieGuidance(g,'t1','scout'),/撃破済み/);
  assert.match(sortieGuidance(g,'t1','boss'),/このチームは出撃済み/);
  assert.equal(readyTeamCount(g),0);
  g.expedition.hp.u1=.35;
  assert(endTurn(g));
  assert.equal(g.expedition.hp.u1,.75);
  assert.equal(readyTeamCount(g),1);
  assert.equal(sortieGuidance(g,'t1','boss'),'');
});

test('last turn closes the expedition and cannot count teams as available',()=>{
  const g=prepareExpedition(newGame());
  beginExpedition(g);
  g.expedition.remaining=1;
  g.expedition.used=['u1','u2','u3'];
  g.expedition.hp.u1=0;
  assert.match(sortieGuidance(g,'t1','scout'),/遠征を終えて/);
  assert(endTurn(g));
  assert.equal(g.expedition.phase,'timeout');
  assert.equal(g.expedition.hp.u1,0);
  assert.equal(readyTeamCount(g),0);
  assert.deepEqual(parseSave(JSON.stringify(g)),g);
});

test('boss loot groups equipment and consumable without changing the reward rules',()=>{
  const g=prepareExpedition(newGame());
  g.frontier=g.unlocked=5;g.cleared=4;
  for(const m of Object.values(g.members))m.level=20;
  beginExpedition(g,5);
  assert(commitSortie(g,planSortie(g,'t1','scout',101),()=>.5).won);
  endTurn(g);
  const plan=planSortie(g,'t1','boss',101);
  const reward=commitSortie(g,plan,()=>.5);
  assert.equal(reward.loot.length,2);
  assert.equal(reward.loot[0],reward.gear);
  assert.equal(reward.loot[1],'i061');
  assert(reward.loot.every(id=>g.inventory[id]===1));
  assert.equal(g.materials.evolve,1);
  assert.equal(commitSortie(g,plan),null);
  assert(reward.loot.every(id=>g.inventory[id]===1));
});

test('item comparison is read-only, confirmed replacement releases the first item, no over-allocation',()=>{
  const g=prepareExpedition(newGame());
  g.inventory.i005=1;
  assert(equip(g,'u1','weapon','i001'));
  const before=JSON.stringify(g);
  const compare=equipmentPreview(g,'u1','i005');
  assert.equal(compare.current.id,'i001');
  assert.equal(compare.after.atk-compare.before.atk,items.i005.value-items.i001.value);
  assert(equipmentCandidates(g,'i005').length===3);
  assert.equal(JSON.stringify(g),before);
  assert(equip(g,'u1','weapon','i005'));
  assert.equal(availableEquipment(g,'i001'),1);
  assert.equal(availableEquipment(g,'i005'),0);
  assert.equal(equipmentPreview(g,'u2','i005'),null);
  assert(!equip(g,'u2','weapon','i005'));
  assert(equip(g,'u2','weapon','i001'));
  assert.deepEqual(parseSave(JSON.stringify(g)),g);
});

test('consumables spend exactly one item on an eligible member',()=>{
  const g=prepareExpedition(newGame());
  const other=recruit(g,'m004');
  const team=addTeam(g);team.slots[0]=other;
  g.inventory.i061=1;
  const before={...g.members[other]};
  assert(!useConsumable(g,other,'i001'));
  assert(useConsumable(g,other,'i061'));
  assert(g.members[other].xp>before.xp);
  assert(!useConsumable(g,other,'i061'));
  assert.equal(g.inventory.i061,undefined);
});
