import test from 'node:test';
import assert from 'node:assert/strict';
import {byId,newGame,recruit,stats,lineup,grantXp,equip,upgrade,train} from '../src/game.js';
import {simulateBattle} from '../src/battle.js';
import {skillInformation} from '../src/skill-information.js';
import {parseSave} from '../src/storage.js';
import {questions} from '../src/data/questions.js';

test('all 320 species have complete information for base and awakened/evolved configurations',()=>{
  const monsters=Object.values(byId);
  assert.equal(monsters.length,320);
  const counts={};
  for(const m of monsters){
    const g=newGame(),id=recruit(g,m.id,()=>.5);
    const member=g.members[id];
    for(const awakened of [false,true]){
      member.evolved=awakened;member.awaken=awakened?4:0;member.level=awakened?40:1;
      const info=skillInformation(m,member);
      for(const key of ['role','position','method','target','effect','normal','ultimate']){
        assert(info[key],m.id+' missing '+key);
      }
      assert.equal(info.name,awakened?m.evolutionSkill:m.skill);
      assert.equal(info.level,awakened?5:1);
      assert.equal(info.chance,25);
      assert.equal(info.actualChance,awakened?33:25);
      assert.equal(info.guarantee,2);
      assert.equal(info.every,4);
      if(['weaken','sleep','burn'].includes(m.effect)){
        assert.equal(info.statusChance,70);
        assert.equal(info.ultimateStatusChance,100);
        assert.equal(info.duration,m.effect==='sleep'?'1行動':'2行動');
      }
      if(['guard','haste'].includes(m.effect)){
        assert.match(info.normal,/2行動/);
        assert.match(info.ultimate,m.secret?/4行動/:/3行動/);
      }
    }
    counts[m.effect]=(counts[m.effect]??0)+1;
  }
  assert.equal(Object.keys(counts).length,9);
});

test('healing targets the lowest living HP proportion, and displayed amounts match actual combat',()=>{
  const g=newGame(),id=recruit(g,'m004',()=>.5);
  const member=g.members[id];
  member.level=16;member.awaken=2;
  const monster=byId.m004;
  const info=skillInformation(monster,member);
  const healer={...monster,stats:stats(monster,member),skillLevel:3,evolved:false,slot:3,hpRatio:1};
  const weak={...byId.m001,slot:0,stats:{...stats(byId.m001,g.members.u1),hp:2000,atk:1,mag:1,spd:1},skillLevel:1,hpRatio:.1};
  const fallen={...weak,slot:1,hpRatio:0};
  const foe={...weak,stats:{...weak.stats,hp:5000,spd:0},hpRatio:1};
  const r=simulateBattle([healer,weak,fallen],[foe],{seed:11});
  const healed=r.events.filter(e=>e.actor==='0-3'&&e.kind==='heal');
  assert(healed.some(e=>!e.ultimate)&&healed.some(e=>e.ultimate));
  for(const e of healed){
    assert.equal(e.target,'0-0');
    assert.equal(e.amount,Number((e.ultimate?info.ultimate:info.normal).slice(3)));
  }
  const crowded=simulateBattle([healer,fallen],[foe],{seed:11});
  assert(crowded.events.some(e=>e.actor==='0-3'&&e.technique==='heal'&&e.kind!=='heal'));
});

test('probability and guaranteed actions align with seeded combat event sequence',()=>{
  const g=newGame();
  const fighter={...lineup(g)[0],stats:{...lineup(g)[0].stats,hp:5000,atk:1,mag:1},slot:0};
  const foe={...fighter,stats:{...fighter.stats,spd:0}};
  let firstSpecial=0;
  for(let seed=1;seed<=200;seed++){
    const r=simulateBattle([fighter],[foe],{seed:seed*789221});
    const actions=r.events.filter(e=>e.actor==='0-0');
    if(actions[0].label===fighter.skill)firstSpecial++;
    assert.equal(actions[1].label,fighter.skill);
    assert.equal(actions[3].label,'必殺技・'+fighter.skill);
    assert.equal(actions[7].label,'必殺技・'+fighter.skill);
  }
  assert(firstSpecial>25&&firstSpecial<75);
});

test('preview recalculates after XP, equipment, awakening and evolution and preserves old progress',()=>{
  const g=newGame(),id=recruit(g,'m004',()=>.5);
  const member=g.members[id];
  const initial=skillInformation(byId.m004,member);
  const question=questions[0];
  train(g,id,question,question.answer,true,1700);
  grantXp(member,1500);
  const leveled=skillInformation(byId.m004,member);
  assert.notEqual(leveled.normal,initial.normal);
  assert(equip(g,id,'weapon','i001'));
  const equipped=skillInformation(byId.m004,member);
  assert.notEqual(equipped.ultimate,leveled.ultimate);
  g.materials.awaken=1;assert(upgrade(g,id,'awaken'));
  const awakened=skillInformation(byId.m004,member);
  assert.notEqual(awakened.ultimate,equipped.ultimate);
  assert.equal(awakened.level,2);
  assert.equal(awakened.actualChance,27);
  grantXp(g.members.u1,1500);g.materials.evolve=1;
  assert(upgrade(g,'u1','evolve'));
  const evolved=g.members.u1;
  assert.equal(skillInformation(byId[evolved.species],evolved).name,byId[evolved.species].evolutionSkill);
  assert.deepEqual(parseSave(JSON.stringify(g)),g);
});
