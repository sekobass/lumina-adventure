import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {regions,stages} from '../src/game.js';
import {encounter,encounterIds} from '../src/expedition.js';
import {stageImage} from '../src/scenery.js';
import roster from '../lumina_assets/backgrounds/v022/roster.json' with {type:'json'};

test('100 floors use all 30 scenes without repeats across adjacent floors',()=>{
  const scenes=stages.map(stageImage);
  assert.equal(scenes.length,100);
  assert.equal(roster.length,30);
  assert.equal(new Set(scenes).size,30);
  assert.deepEqual(new Set(scenes),new Set(roster.map(bg=>bg.image)));
  for(const {image} of [...roster,...Object.values(regions)])
    assert(statSync('lumina_assets/'+image).size>0);
  for(const [i,stage] of stages.entries()){
    assert.notEqual(scenes[i],scenes[i-1]);
    for(const id of encounterIds)
      assert.equal(stageImage(encounter(stage.number,id)),scenes[i]);
  }
  assert.match(scenes.at(-1),/astral/);
});
