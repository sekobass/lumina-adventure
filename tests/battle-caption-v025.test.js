import test from 'node:test';
import assert from 'node:assert/strict';
import {skillCaptionHold} from '../src/arena.js';

test('named skills and ultimate captions have independent real-time minimums',()=>{
 const skill={kind:'hit',label:'光の剣'};
 const ultimate={kind:'ultimate',label:'必殺技・光の剣',ultimate:true};
 for(const [speed,normal,final] of [[1,2000,3000],[2,1400,2000],[4,800,1200]]){
  assert.equal(skillCaptionHold(skill,speed),normal);
  assert.equal(skillCaptionHold(ultimate,speed),final);
  assert.equal(skillCaptionHold({kind:'heal',label:'いやしの光'},speed),normal);
  assert.equal(skillCaptionHold({kind:'buff',label:'守りの光'},speed),normal);
  assert.equal(skillCaptionHold({kind:'hit',label:'通常攻撃'},speed),0);
  assert.equal(skillCaptionHold({kind:'hit',label:'魔法攻撃'},speed),0);
  assert.equal(skillCaptionHold({kind:'status',label:'やけど'},speed),0);
 }
});
