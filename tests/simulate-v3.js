import { run } from './simulate-v2.js';

for (const answers of [0,1,4]) {
  const seeds=Array.from({length:20},(_,i)=>64001+i);
  const v2=seeds.map(seed=>run(seed,{answers,rate:1}));
  const v3=seeds.map(seed=>run(seed,{answers,rate:.75}));
  for(const [i,old] of v2.entries()) {
    for(const key of ['reached','cleared','battles','power','collection','evolutions','winRate','timeouts']) {
      if(old[key]!==v3[i][key])throw new Error('Gameplay changed for '+seeds[i]+' ('+key+')');
    }
  }
  const mean=(runs,key)=>Number((runs.reduce((sum,row)=>sum+row[key],0)/runs.length).toFixed(2));
  const row={answers};
  for(const key of ['cleared','battles','total','battle','studyRatio','winRate','power','timeouts']){
    row[key+'V2']=mean(v2,key);row[key+'V3']=mean(v3,key);
  }
  console.log(JSON.stringify(row));
}
