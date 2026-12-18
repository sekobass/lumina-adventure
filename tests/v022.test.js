import test from 'node:test';
import assert from 'node:assert/strict';
import roster from '../lumina_assets/v022/roster.json' with {type:'json'};
import {byId,regular,drawBatch,newGame,setSlot,equip,train} from '../src/game.js';
import {prepareExpedition,beginExpedition,planSortie} from '../src/expedition.js';
import {parseSave} from '../src/storage.js';
import {questions} from '../src/data/questions.js';

test('all 100 additions can be drawn, equipped, trained, saved and deployed',()=>{
  assert.equal(roster.length,100);
  const oldSave=JSON.stringify(prepareExpedition(newGame()));
  for(const [i,m] of roster.entries()){
    assert.equal(m.id,'m'+(221+i));
    assert.equal(m.image,'v022/'+m.id+'.png');
    const unit=byId[m.id];
    for(const key of ['name','element','rarity','image'])assert.equal(unit[key],m[key]);
    const pool=regular.filter(x=>x.rarity===m.rarity);
    assert(pool.includes(unit));
    assert(pool.some(x=>x.id<='m200'&&x.role===unit.role&&x.base.every((n,j)=>n===unit.base[j])));
    const roll=[null,.8,.4,.2,.08,.01][m.rarity];
    const pick=(pool.indexOf(unit)+.5)/pool.length;
    let g=prepareExpedition(parseSave(oldSave));
    g.coins=825;
    for(const count of [1,10]){
      const rolls=[roll,pick,.5];
      const draws=drawBatch(g,'coin',count,()=>rolls.shift()??.5);
      assert.equal(draws.length,count);
      assert.equal(draws[0].species,m.id);
    }
    const id=Object.keys(g.members).find(k=>g.members[k].species===m.id);
    assert(setSlot(g,'t1',3,id));
    assert(equip(g,id,'weapon','i001'));
    assert(train(g,id,questions[0],questions[0].answer,false,80).xp>0);
    g=prepareExpedition(parseSave(JSON.stringify(g)));
    beginExpedition(g);
    assert(planSortie(g,'t1','scout',534).allies.some(u=>u.uid===id));
  }
});
