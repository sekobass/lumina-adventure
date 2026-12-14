import {test} from 'node:test';
import assert from 'node:assert/strict';
import {byId} from '../src/game.js';
import {profile,travel} from '../src/motion.js';
import {visual} from '../src/battle-effects.js';

test('all 220 characters have stable motion parameters and a supported visual theme',()=>{
  const seeds=new Set(),themes=new Set(),modes=new Set();
  for(const unit of Object.values(byId)){
    const motion=profile({...unit,key:'0-0'});
    const kind=unit.effect==='heal'?'heal':['guard','haste'].includes(unit.effect)?'buff':'hit';
    const event=Object.freeze({kind,technique:unit.effect,element:unit.element,label:unit.skill});
    const v=visual(event,motion);
    seeds.add(v.seed);
    modes.add(v.mode);
    themes.add(v.theme);
    assert.match(v.color,/^#[0-9a-f]{6}$/i);
    assert(visual({...event,ultimate:true},motion).force>v.force);
  }
  assert.equal(seeds.size,220);
  assert.equal(modes.size,10);
  assert.equal(themes.size,8);
});

test('movement mirrors both teams, has increasing offsets and returns to the home slot',()=>{
  for(const mode of ['flight','dash','heavy','rush','guard','shot']){
    for(const dir of [-1,1]){
      const route=travel({mode,seed:127},{x:600-dir*390,y:300},{x:600+dir*300,y:120},dir,1200);
      assert.equal(route[0].transform,route.at(-1).transform);
      assert.equal(route.at(-1).offset,1);
      for(const [i,frame] of route.entries()){
        assert(!frame.transform.includes('NaN'));
        if(i)assert(frame.offset>route[i-1].offset);
      }
      if(!['guard','shot'].includes(mode))assert(route.some(f=>f.offset===.48));
    }
  }
});

import {playbackTiming} from '../src/arena.js';
test('standard playback gives every attack at least 420ms and slows sparse battles',()=>{
  for(const boss of [false,true]) for(const count of [1,25,100,300,1000]){
    const now=playbackTiming(count,boss);
    assert(now.step>=420);
    const old=Math.max(88,Math.min(305,(boss?16800:15300)/count))/.75;
    assert(now.step>=old/.6-1e-8);
  }
});
