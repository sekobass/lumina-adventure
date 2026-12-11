import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {byId,newMember,stats} from '../src/game.js';
import {simulateBattle} from '../src/battle.js';
import {run} from './simulate-v2.js';

if(!process.env.LUMINA_V5_SIMULATOR){
  throw new Error('Set LUMINA_V5_SIMULATOR to the previous release’s tests/simulate-v2.js');
}
const previousUrl=pathToFileURL(process.env.LUMINA_V5_SIMULATOR);
const previous=await import(previousUrl);
const oldBattle=await import(new URL('../src/battle.js',previousUrl));
const units=Object.values(byId);
for(const [i,species] of units.entries()){
  for(const advanced of [false,true]){
    const build=(m,slot,hpRatio)=>{
      const member={...newMember(m.id),level:advanced?30:1,awaken:advanced?3:0,evolved:advanced};
      const values=stats(m,member);
      return {...m,slot,hpRatio,stats:{...values,hp:values.hp*4},skillLevel:1+member.awaken,evolved:advanced};
    };
    const allies=[build(species,3,1),build(byId.m003,0,.35),build(byId.m006,1,.7)];
    const enemies=[build(units[(i+11)%100],0,1),build(units[(i+27)%100],3,1)];
    const opts={seed:64001+i,combo:3,boss:i%5===0,sortieBoost:.18};
    assert.deepEqual(simulateBattle(allies,enemies,opts),oldBattle.simulateBattle(allies,enemies,opts),species.id);
  }
}
console.log('200 per-species battle event streams identical to v0.5');

for(const answers of [0,1,4]){
  const results=Array.from({length:20},(_,i)=>{
    const seed=64001+i;
    const v5=previous.run(seed,{answers,rate:.75});
    const v6=run(seed,{answers,rate:.75});
    assert.deepEqual(v6,v5,'answers='+answers+' seed='+seed);
    return v6;
  });
  const mean=Object.fromEntries(Object.keys(results[0]).map(key=>[key,Number((results.reduce((sum,r)=>sum+r[key],0)/results.length).toFixed(2))]));
  console.log(JSON.stringify({answers,...mean,matched:results.length}));
}
