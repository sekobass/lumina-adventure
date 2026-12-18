import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptiveLevel,difficultyPool,refreshed} from '../src/data/study-v020.js';

const rows=(subject,correct,n)=>Array.from({length:n},(_,i)=>({subject,correct,id:subject+'-'+i}));
test('three consecutive wrong answers lower one level; five correct restore one',()=>{
 const h=rows('reading',true,10);
 assert.equal(adaptiveLevel(h,'reading'),3);
 h.push(...rows('reading',false,2));
 assert.equal(adaptiveLevel(h,'reading'),3);
 h.push(...rows('reading',false,1));
 assert.equal(adaptiveLevel(h,'reading'),2);
 h.push(...rows('reading',true,4));
 assert.equal(adaptiveLevel(h,'reading'),2);
 h.push(...rows('reading',true,1));
 assert.equal(adaptiveLevel(h,'reading'),3);
});
test('streaks are per subject, reset on opposite result, and clamp to 1–5',()=>{
 const h=[...rows('reading',true,40),...rows('reading',false,2),...rows('calculation',false,12),...rows('reading',true,1),...rows('reading',false,2)];
 assert.equal(adaptiveLevel(h,'reading'),5);
 assert.equal(adaptiveLevel(h,'calculation'),1);
 h.push(...rows('reading',false,20));
 assert.equal(adaptiveLevel(h,'reading'),1);
 assert.equal(adaptiveLevel([], 'word'),1);
 assert.equal(adaptiveLevel(rows('word',true,100),'word'),5);
});
test('a lower reading level excludes long passages without changing question IDs',()=>{
 const reading=refreshed.filter(q=>q.subject==='reading');
 for(const level of [1,2]){
  const pool=difficultyPool(reading,level,'reading');
  assert.ok(pool.length>50);
  assert.ok(pool.every(q=>q.level===level&&!q.unit.startsWith('長文・')&&reading.includes(q)));
 }
 assert.ok(difficultyPool(reading,5,'reading').some(q=>q.unit.startsWith('長文・')));
});
