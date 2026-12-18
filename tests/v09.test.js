import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {newGame,byId,drawBatch,upgrade,recruit,studyPool} from '../src/game.js';
import {prepareExpedition} from '../src/expedition.js';
import {parseSave} from '../src/storage.js';
import manifest from '../lumina_assets/manifest.json' with {type:'json'};
test('candidate artwork maps 1:1 to names, roles and unique RGBA sprites',()=>{
 const sources=new Map(readFileSync('design/v09-source.csv','utf8').trim().split('\n').slice(1).map(line=>{
   const [file,name,type]=line.split(',');
   return [file,{name,type}];
 }));
 const hashes=new Set();
 assert.equal(manifest.characters.length,200);
 for(const [i,m] of manifest.characters.entries()){
   assert.equal(m.id,'m'+String(i+1).padStart(3,'0'));
   const bytes=readFileSync('lumina_assets/'+m.image);
   hashes.add(createHash('sha256').update(bytes).digest('hex'));
   if(i<100)continue;
   assert.deepEqual(sources.get(m.source),{name:byId[m.id].name,type:byId[m.id].type});
   assert.equal(m.name,byId[m.id].name);
   assert.ok(sources.delete(m.source));
   assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[25]],[256,256,6]);
 }
 assert.equal(hashes.size,200);
 assert.equal(sources.size,0);
});
test('batch charges once per draw, awards NEW once, evolution survives reload',()=>{
 const g=prepareExpedition(newGame());
 g.coins=749;
 assert.deepEqual(drawBatch(g,'coin',10),[]);
 assert.equal(g.coins,749);
 g.materials.ticket=10;
 const batch=drawBatch(g,'ticket',10,()=>.999);
 assert.equal(batch.length,10);
 assert.equal(batch.filter(x=>x.fresh).length,1);
 assert.equal(g.materials.ticket,0);
 const id=recruit(g,'m200');
 g.members[id].level=6;g.materials.evolve=2;
 assert.ok(upgrade(g,id,'evolve'));
 assert.equal(upgrade(g,id,'evolve'),false);
 assert.ok(parseSave(JSON.stringify(g)).members[id].evolved);
});

import {questions,questionFromId} from '../src/data/questions.js';
import {profile} from '../src/motion.js';
test('unseen first, spaced review after 50 answers, oldest fallback for small pools',()=>{
 const [wrong,fresh,known]=questions;
 const pool=[wrong,fresh,known];
 const history=[{id:wrong.id,correct:false},...questions.slice(3,52).map(q=>({id:q.id,correct:true}))];
 assert.deepEqual(studyPool([wrong,fresh],history),[fresh]);
 assert.deepEqual(studyPool([wrong],history,true),[wrong]);
 history.push({id:known.id,correct:true});
 assert.deepEqual(studyPool(pool,history,true),[wrong]);
 history.push(...history.slice(1,5));
 assert.deepEqual(studyPool(pool,history),[wrong]);
 history.push({id:wrong.id,correct:true});
 assert.deepEqual(studyPool(pool,history),[fresh]);
 assert.equal(new Set(questions.map(x=>(x.passage??'')+x.text)).size,2000);
 for(const q of questions)assert.equal(questionFromId(q.id).answer,q.answer);
});
test('motion variants are reachable across the full roster',()=>{
 const motions=Object.values(byId).map(m=>profile({...m,key:'0-0'}));
 assert.equal(new Set(motions.flatMap(m=>[m.idle.transform,m.entry.transform])).size,20);
 assert.equal(new Set(motions.map(m=>m.ready.transform+m.attack.transform)).size,30);
 assert.equal(new Set(motions.map(m=>m.glyph+m.number%2)).size,20);
});
