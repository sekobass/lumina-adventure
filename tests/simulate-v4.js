import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {run} from './simulate-v2.js';

if(!process.env.LUMINA_V3_SIMULATOR){
  throw new Error('Set LUMINA_V3_SIMULATOR to the previous release’s tests/simulate-v2.js');
}
const previous=await import(pathToFileURL(process.env.LUMINA_V3_SIMULATOR));
for(const answers of [0,1,4]){
  const results=Array.from({length:20},(_,i)=>{
    const seed=64001+i;
    const v3=previous.run(seed,{answers,rate:.75});
    const v4=run(seed,{answers,rate:.75});
    assert.deepEqual(v4,v3,'answers='+answers+' seed='+seed);
    return v4;
  });
  const mean=Object.fromEntries(Object.keys(results[0]).map(key=>[key,Number((results.reduce((sum,r)=>sum+r[key],0)/results.length).toFixed(2))]));
  console.log(JSON.stringify({answers,...mean,matched:results.length}));
}
