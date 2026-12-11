import test from 'node:test';
import assert from 'node:assert/strict';
import {byId,newGame,grantXp} from '../src/game.js';
import {skillInformation} from '../src/skill-information.js';
import {battleLabel,simpleSkill,childSkillDetails,xpRemaining,simpleMessage} from '../src/simple-language.js';
import {expeditionGoal,prepareExpedition,beginExpedition,sortieGuidance,endTurn} from '../src/expedition.js';

test('simple skill cards use current combat-backed values for all 100 companions',()=>{
  for(const m of Object.values(byId)){
    const member=newGame().members.u1;
    for(const level of [1,12]){
      member.level=level;
      const detailed=skillInformation(m,member);
      const simple=simpleSkill(m,detailed);
      assert(simple.name&&simple.effect&&simple.normal&&simple.ultimate&&simple.position,m.id);
      assert(!/状態異常|四捨五入|基準|参照|前衛|後衛/.test(simple.name+simple.effect+simple.hint),simple.name);
      const details=childSkillDetails(m,detailed);
      assert(details.length>=3 && details.every(line=>line.length<=48),m.id);
      assert(!/状態異常|四捨五入|基準|参照|付与|倍率|前衛|後衛/.test(details.join('')),m.id);
      if(m.effect==='heal'){
        assert.equal(simple.normal,'＋'+detailed.normal.slice(3));
        assert.equal(simple.ultimate,'＋'+detailed.ultimate.slice(3));
      }
      if(m.effect==='sleep')assert.match(simple.hint,/1回/);
      if(m.effect==='burn')assert.match(simple.hint,/2回/);
    }
  }
});
test('remaining level progress is not cumulative XP and maximum level is explicit',()=>{
  const m=newGame().members.u1;
  assert.equal(xpRemaining(m),31);
  grantXp(m,10);
  assert.equal(xpRemaining(m),21);
  grantXp(m,25);
  assert.equal(m.level,2);
  assert.equal(xpRemaining(m),33);
  m.level=999;
  assert.equal(xpRemaining(m),0);
});
test('labels follow key and turn state without falsely claiming recovery on the last turn',()=>{
  const g=prepareExpedition(newGame());
  beginExpedition(g);
  assert.equal(simpleMessage(expeditionGoal(g)),'てきをたおしてカギを手に入れよう！');
  assert.match(simpleMessage(sortieGuidance(g,'t1','boss')),/カギ/);
  g.expedition.wins.push('scout');
  assert.equal(simpleMessage(expeditionGoal(g)),'カギを手に入れた！ ボスをたおそう！');
  g.expedition.used=['u1','u2','u3'];
  g.expedition.remaining=1;
  assert(!simpleMessage(expeditionGoal(g)).includes('またたたかえる'));
  endTurn(g);
  assert.match(simpleMessage(expeditionGoal(g)),/終わった/);
  assert.equal(battleLabel('必殺技・ゆきひょうの子守歌'),'ひっさつわざ · ゆきひょうのこもりうた');
});
