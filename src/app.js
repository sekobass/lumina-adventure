import {pickerRows,pickerPage} from './team-picker.js?v=0.28';
import {stageImage} from "./scenery.js";
import {adaptiveLevel,difficultyPool} from './data/study-v020.js?v=0.24';
import {secrets,secretPool,recordItem} from './secrets.js?v=0.23';
import {regionNames,elementLabels,encounterLabels,roleLabels,studyLabels,xpRemaining,simpleSkill,childSkillDetails,simpleSkillName,simpleMessage,itemName,simpleReward} from './simple-language.js?v=0.23';
import {skillInformation,skillRole} from './skill-information.js?v=0.23';
import {gearNames,statNames,isGear,itemEffect,equipmentPreview,equipmentCandidates,useConsumable} from './inventory.js?v=0.23';
import {adventureRules as rules} from './data/gameplay.js?v=0.23';
import {prepareExpedition,encounterIds,encounter,beginExpedition,endTurn,retreat,sortieIssue,planSortie,commitSortie,hpRatio,autoEquip,autoTeam,bossFocus,hasKey,teamReadiness,expeditionGoal,addUnassignedTeam,encounterReward,readyTeamCount,sortieGuidance} from './expedition.js?v=0.23';
import {
  art,regions,byId,regular,items,stages,starters,equipment,subjects,saveKey,newGame,teamById,
  lineup,addTeam,deleteTeam,setSlot,power,rank,stats,nextXp,drawSecret,drawBatch,studyPool,canEvolve,equip,availableEquipment,upgrade,train,retryQuestions,linksFor,linkDirections,arrows
} from './game.js?v=0.23';
import {enemiesFor} from './battle.js?v=0.23';
import {questions,generateQuestion} from './data/questions.js?v=0.20';
import {load,persist,parseSave,csv} from './storage.js?v=0.27';
import {mountArena} from './arena.js?v=0.25';

const app=document.querySelector('#app');
const notice=document.querySelector('#notice');
let g,loadIssue=false,resumeIssue=false;
try {g=load();} catch(error) {console.error('Lumina save load failed',error);g=prepareExpedition(newGame());loadIssue=true;}
let bulkMode=false,bulkSelected=new Set();
let statusOrder=[],openTeam=null,sortieMessage='',itemFlow=null;
let page='title',uid=null,arena,question,feedback,startedAt,hinted=false,category='reading',teamQuery='',bookQuery='',bookFilter='all',noticeTimer;
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const img=(m,cls='')=>'<img class="'+cls+'" src="'+art(m.image)+'" alt="'+escape(m.name)+'">';
const button=(label,action,value='',cls='')=>'<button class="'+cls+'" data-action="'+action+'" data-value="'+escape(value)+'">'+label+'</button>';
const option=(label,value,selected)=>'<option value="'+escape(value)+'"'+(selected?' selected':'')+'>'+escape(label)+'</option>';
const version='v0.29';
const member=()=>g.members[uid];
const memberEntries=()=>Object.entries(g.members);
const rarity=m=>'<span class="stars" aria-label="レア '+m.rarity+'">'+'★'.repeat(m.rarity)+'</span>';
const nav={adventure:'ぼうけん',teams:'チーム',book:'なかま',inventory:'アイテム',summoning:'仲間を呼ぶ',study:'学習',parents:'設定'};
const stageLabel=s=>s.number+'．'+regionNames[s.region]+(s.boss?'のボス':'');
const scene=(region='meadow',image=regions[region].image)=>'--scene:url("'+art(image)+'")';
function save() {
  if(loadIssue) return;
  try {persist(g);} catch {say('セーブできないよ。「設定」でデータをとっておこう。');}
}
function say(text) {
  notice.textContent=text;notice.classList.add('show');clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>notice.classList.remove('show'),3200);
}
function go(next) {
  arena?.stop();arena=null;
  if(next==='teams'&&page!=='teams'){openTeam=null;bulkMode=false;bulkSelected.clear();}
  if(next==='adventure')sortieMessage='';
  page=next;render();
  if(next==='teams') app.querySelector('.team-scroll').scrollTop=g.teamScroll;
}
function render() {
  if(page!=='battle'&&page!=='title'&&g.secrets.pending.length)queueMicrotask(announceSecrets);
  document.body.classList.toggle('reduced',g.reduced);
  if(page==='title'){app.innerHTML=title();return;}
  const previousStudy=page==='study'?app.querySelector('.study-content'):null;
  const previousScroll=previousStudy?.scrollTop??0;
  const previousQuestion=previousStudy?.dataset.question;
  const views={teams,adventure,book,study,parents,inventory,summoning};
  app.innerHTML='<div class="shell"><header class="top"><button class="brand" data-action="nav" data-value="adventure">✦ <span>ルミナのぼうけん</span></button><div class="wallet"><span>コイン <b>'+g.coins+'</b></span><span>学習ポイント <b>'+g.points+'</b></span></div>'+'</header><main id="main">'+(views[page]?.()??'')+'</main><nav class="nav" aria-label="ゲームメニュー">'+Object.entries(nav).map(([id,label])=>button(label,'nav',id,page===id?'current':'')).join('')+'</nav></div>';
  const studyContent=page==='study'?app.querySelector('.study-content'):null;
  if(studyContent&&previousQuestion===studyContent.dataset.question)studyContent.scrollTop=previousScroll;
}
function title() {
  return '<main class="title-scene" style="'+escape(scene())+'"><div class="title-copy"><span class="ornament">✧</span><h1>ルミナの<span>ぼうけん</span></h1><p>光のかけらと小さななかまたち</p><div class="actions title-actions">'+button('はじめから','new-game','','primary large')+(g.started?button('つづきから','start'):'<button disabled>つづきから</button>')+button('設定','nav','parents')+'</div>'+(loadIssue?'<p role="alert">セーブが読めないよ。はじめから遊ばず、セーブを保存して大人に見せてね。</p>':resumeIssue?'<p role="alert">ぼうけん画面を開けないよ。セーブは残っているよ。</p>':'')+((loadIssue||resumeIssue)?button('セーブを取り出す','export'):'')+'<small class="version">'+version+'</small></div><div class="title-friends">'+[byId.m002,byId.m001,byId.m003].map(m=>img(m)).join('')+'</div></main>';
}
function ensureRun(){
  if(!g.expedition){beginExpedition(g);save();}
}
function gauge(label,value,max) {
  return '<span class="gauge"><small>'+label+' '+value+'/'+max+'</small><progress aria-label="'+label+'" value="'+value+'" max="'+max+'"></progress></span>';
}
function rankTag(value) {
  return '<b class="rank-tag rank-'+(['SS','SSS'].includes(value)?value:value[0])+'">'+value+'</b>';
}
function dispatchButton(teamId,label='たたかう！'){
  const active=g.expedition?.phase==='active';
  const issue=active?sortieIssue(g,teamId):teamReadiness(g,teamId).issue;
  return issue?'<button disabled title="'+escape(simpleMessage(issue))+'">'+label+'</button>':button(label,'dispatch',teamId,'primary');
}
function memberState(id){
  const run=g.expedition;
  const used=run?.phase==='active'&&run.used.includes(id);
  const down=hpRatio(g,id)===0;
  if(!used&&!down)return '';
  return [used?'おやすみ中':'',down?'たおれた':'',used?(run.remaining===1?'次はぼうけんが終わるよ':'次のターンでたたかえる'):''].filter(Boolean).join(' · ');
}
function readinessTag(teamId){
  const state=teamReadiness(g,teamId);
  const run=g.expedition;
  const note=state.used.length?(run.remaining===1?'次はぼうけんが終わるよ':'次のターンでたたかえる'):'';
  return '<small class="readiness '+(state.issue?'unavailable':'')+'">' +simpleMessage(state.label)+(note?'<span>'+note+'</span>':'')+'</small>';
}
// Rank is based on combat power, not experience level. Use identical team metrics for both sides.
function partyMetrics(party){
  const score=party.reduce((sum,m)=>sum+power(m.stats),0);
  const levels=party.map(m=>m.level);
  const min=levels.length?Math.min(...levels):0,max=levels.length?Math.max(...levels):0;
  return {score,rank:rank(score,true),level:!levels.length?'—':min===max?'Lv.'+min:'Lv.'+min+'〜'+max,count:party.length};
}
function partyRankSummary(party){
  const m=partyMetrics(party);
  return '<span class="party-rank-summary">'+rankTag(m.rank)+' <small>チームの強さ '+m.score+' · '+m.level+' · '+m.count+'体</small></span>';
}
function adventure(){
  const run=g.expedition;
  const floor=run?.floor??g.frontier;
  const stage=stages[floor-1];
  const active=run?.phase==='active';
  const enemyCards=encounterIds.map(id=>{
    const e=enemiesFor(encounter(floor,id,run));
    const clear=run?.wins.includes(id);
    const locked=id==='boss'&&!hasKey(run);
    const selected=id===run?.selected;
    const label=clear?'CLEAR':locked?'ボス · カギがいる':id==='boss'?'ボス · たたかえる':encounterLabels[id]+' · たたかえる';
    const name=e[0].name+(e.length>1?' ＋'+(e.length-1):'');
    return '<div class="field-foe '+(locked||clear?'inactive-foe':'')+'"><button class="field-enemy '+(selected?'selected':'')+'" data-action="enemy" data-value="'+id+'" aria-label="'+escape(name+' '+label)+'">'+img(e[0])+'<span class="enemy-type">'+label+'</span><b>'+escape(name)+'</b>'+partyRankSummary(e)+'</button>'+
      '<button class="foe-info" data-action="enemy-info" data-value="'+id+'" aria-label="'+escape(name+'のてきの強さ')+'">てきの強さ</button></div>';
  }).join('');
  const team=teamById(g);
  const party=lineup(g);
  const turnReady=active&&run.used.length>0;
  const available=readyTeamCount(g);
  const promptTurn=turnReady&&!available;
  const next=run?.phase==='clear'&&floor<g.frontier?'次の階へ':'ぼうけんを始める';
  const controls=active?(turnReady?button('次のターンへ','end-turn','',promptTurn?'primary turn-next':'turn-next'):'<button disabled>次のターンへ</button>')+
    button('にげる','retreat'):button(next,'next-stage','','primary')+
    '<label>行った階<select id="stage">'+stages.slice(0,g.frontier).map(s=>option(stageLabel(s),s.number,s.number===g.frontier)).join('')+'</select></label>';
  return '<section class="adventure-v3" style="'+escape(scene(stage.region,stageImage(stage)))+'">'+
    '<header class="field-header"><h1>'+floor+'階 · '+regionNames[stage.region]+'</h1><div class="adventure-metrics"><b>残り '+(run?.remaining??'—')+' ターン</b><span>コンボ '+(run?.combo??0)+'</span><span>強さアップ ＋'+Math.round((run?.combo??0)*rules.comboPower*100)+'%</span><span>レベルアップしやすい ＋'+Math.round((run?.combo??0)*rules.comboXp*100)+'%</span><span>手に入れたコイン '+(run?.gold??0)+'</span>'+(bossFocus(g)>0?'<span>ボスに強い ＋'+Math.round(bossFocus(g)*100)+'%</span>':'')+'</div></header>'+
    '<div class="adventure-field">'+enemyCards+'</div>'+
    '<footer class="field-footer"><p class="field-goal" role="status">'+(hasKey(run)?'<span class="key-badge">◆ カギ</span> ':'')+simpleMessage(expeditionGoal(g))+'</p>'+(sortieMessage?'<p class="sortie-message" role="alert">'+escape(sortieMessage)+'</p>':'')+
    '<div class="adventure-team"><label>たたかうチーム<select id="active">'+g.teams.map(t=>option(t.name,t.id,t.id===g.active)).join('')+'</select></label>'+partyRankSummary(party)+readinessTag(team.id)+
    '<div class="roster-mini">'+party.map(m=>{const state=memberState(m.uid);return '<div class="'+(state?'spent':'')+'" title="'+escape(state)+'">'+img(m)+'<small>'+escape(state?(state.includes('たおれた')?'たおれた':'おやすみ中'):'Lv.'+m.level)+'</small>'+gauge('体力',Math.ceil(m.stats.hp*hpRatio(g,m.uid)),m.stats.hp)+levelGauge(g.members[m.uid])+'</div>';}).join('')+'</div></div>'+
    '<div class="actions adventure-actions">'+controls+button('チームを作る','nav','teams')+(active?'<b class="ready-count">たたかえる '+available+'チーム</b>':'')+'</div>'+
    (active?'<small class="turn-help">'+(run.remaining===1?'最後のターン。次はぼうけんが終わるよ。':'またたたかえる · ターン −1 · 体力 '+Math.round(rules.recovery*100)+'% もどる')+'</small>':'')+
    '</footer></section>';
}
function showEnemyInfo(id){
  const run=g.expedition;
  if(!run)return;
  const stage=encounter(run.floor,id||run.selected,run);
  const enemies=enemiesFor(stage);
  const allies=lineup(g);
  const {claimed,xp,gold}=encounterReward(g,stage);
  const rewards=claimed?'もう手に入れたよ':xp+' レベルアップに · コイン '+gold+(stage.boss?' · そうびやなかま':stage.id==='elite'?' · なかまになることがあるよ':'');
  modal('<section class="monster-info"><div class="screen-heading"><h2>てきの強さ</h2>'+button('とじる','close')+'</div>'+
    '<div class="panel stat-panel rank-comparison"><p><b>てきチーム</b> '+partyRankSummary(enemies)+'</p><p><b>自分のチーム</b> '+partyRankSummary(allies)+'</p><p>Lv.は成長の段階。ランクはHPや攻撃・守りなどの強さで決まるよ。同じLv.でも、なかまの種類・そうび・てきの強化で強さが変わるよ。チームの強さは全員の合計（体力満タン時の目安）。相性やぼうけんの強化で勝ち負けは変わるよ。</p></div>'+
    '<p>もらえるもの '+rewards+'</p><p>'+(hasKey(run)?'カギを持っているよ':'てきをたおしてカギを手に入れよう！')+'</p>'+(run.phase==='active'&&!run.wins.includes(stage.id)&&(stage.id!=='boss'||hasKey(run))?button('このてきとたたかう','set-target',stage.id):'')+
    enemies.map(m=>'<article>'+img(m)+'<div><b>'+escape(m.name)+'</b> '+rankTag(rank(power(m.stats)))+' · Lv.'+m.level+' · '+elementLabels[m.element]+'<p>1体の強さ '+power(m.stats)+'（個人ランク）</p>'+
      gauge('体力',Math.ceil(m.stats.hp*(run.foes[stage.id]?.[m.slot]??1)),m.stats.hp)+
      '<p>たたく力 '+m.stats.atk+' · 守り '+m.stats.def+' · まほう '+m.stats.mag+' · まほうへの守り '+m.stats.res+' · すばやさ '+m.stats.spd+'</p><p>わざ：'+escape(simpleSkillName(m.boss?m.evolutionSkill:m.skill))+'</p></div></article>').join('')+'</section>');
  app.querySelector('dialog').classList.add('monster-dialog');
}
const materialsForUse=[
  ['stone','強くするアイテム','強くする'],['evolve','進化アイテム','進化に使う'],['awaken','パワーアップアイテム','パワーアップに使う']
];
function itemCard(item,count,action,label){
  return '<article class="item-card panel">'+img(item)+'<b>'+escape(itemName(item))+'</b><small>×'+count+' · レア '+item.rank+'</small><small>'+itemEffect(item)+'</small>'+button(label,action,item.id)+'</article>';
}
function inventory(){
  const resources=materialsForUse.map(([id,name,label])=>'<article class="inventory-token panel"><b>'+name+' ×'+g.materials[id]+'</b>'+(g.materials[id]?button(label,'use-item',id):'')+'</article>');
  for(const [id,name,action] of [['gear','光のそうびチケット','gear-ticket'],['ticket','なかまチケット','summon'],['rare','レアなかまチケット','summon']]){
    resources.push('<article class="inventory-token panel"><b>'+name+' ×'+g.materials[id]+'</b>'+(g.materials[id]?button(id==='gear'?'取りかえる':'なかまをよぶ',action,id):'')+'</article>');
  }
  const owned=Object.entries(g.inventory).map(([id,n])=>[items[id],n]);
  const group=(title,gear)=>'<h2>'+title+'</h2><div class="book-grid">'+owned.filter(([item])=>isGear(item)===gear).map(([item,n])=>itemCard(item,n,gear?'item-pick':'use-item',gear?'そうびする':'使う')).join('')+'</div>';
  return '<section class="screen paper inventory-v4"><h1>アイテム</h1><div class="inventory-resources">'+resources.join('')+'</div>'+group('そうび',true)+group('使うもの',false)+'</section>';
}
function equipmentDeltas(compare){
  return '<dl class="stat-comparison">'+Object.entries(statNames).map(([key,name])=>{
    const delta=compare.after[key]-compare.before[key];
    return '<div><dt>'+name+'</dt><dd>'+compare.before[key]+' → '+compare.after[key]+' <small class="'+(delta<0?'decrease':'increase')+'">('+(delta>0?'+':'')+delta+')</small></dd></div>';
  }).join('')+'</dl>';
}
function itemModal(html,restore=null){
  const dialog=modal('<section class="item-flow">'+html+'</section>');
  dialog.classList.add('item-dialog');
  dialog.returnFromEquipment=restore;
  if(restore)dialog.addEventListener('close',restore,{once:true});
}
function equipmentState(id){
  const item=items[id],total=g.inventory[id]??0;
  const users=memberEntries().filter(([,m])=>m.gear[item.slot]===id);
  return {total,users,free:availableEquipment(g,id),candidates:equipmentCandidates(g,id)};
}
function equipmentStateText(state){return '持っている数 '+state.total+'　使用中 '+state.users.length+'　空き '+Math.max(0,state.free);}
function equipmentEmptyText(state){
  if(!state.total)return 'このアイテムはまだ持っていないよ。';
  if(state.free<=0)return 'すべての '+ 'アイテムを仲間が使っているよ。';
  if(state.users.length===memberEntries().length)return '全員がこのそうびを使っているよ。';
  return '今は新しくつけられる仲間がいないよ。';
}
function pickEquipment(id,restore){
  const item=items[id];
  if(!isGear(item))return;
  itemFlow={id,restore};
  const state=equipmentState(id);
  const rows=state.candidates.map((c,index)=>'<article class="equip-candidate panel">'+img(c.species)+'<div><b>'+escape(c.species.name)+'</b> Lv.'+c.member.level+' '+(index===0&&c.gain>0?'<small class="recommend">おすすめ</small>':'')+'<p>いまのそうび '+escape(c.current?itemName(c.current):'なし')+'</p><p>'+rankTag(c.from)+' → '+rankTag(c.to)+'　強さ '+(c.gain>0?'+':'')+c.gain+'</p>'+equipmentDeltas(c)+'</div>'+button('比べる','item-compare',c.uid)+'</article>').join('');
  itemModal('<div class="screen-heading"><h2>だれにつける？</h2>'+button('もどる','close')+'</div><p>'+escape(itemName(item))+' · '+gearNames[item.slot]+' · '+itemEffect(item)+'</p>'+'<p>'+equipmentStateText(state)+'</p>'+(rows||'<p>'+equipmentEmptyText(state)+'</p>')+(state.users.length?'<h3>すでに使っている仲間</h3>'+state.users.map(([uid,m])=>'<div class="resource-choice">'+img(byId[m.species])+'<span>'+escape(byId[m.species].name)+' Lv.'+m.level+'（そうび中）</span>'+button('外す','item-remove',uid)+'</div>').join(''):'')+'<div class="actions">'+button('あとで','close')+'</div>',restore);
}
function compareEquipment(uid){
  if(!itemFlow)return;
  const {id,restore}=itemFlow;
  const c=equipmentPreview(g,uid,id);
  if(!c){say('ほかのなかまが使っているよ。');return;}
  const item=items[id];
  itemModal('<h2>つける前と後</h2><div class="equip-head">'+img(c.species)+'<p>'+escape(c.species.name)+' · Lv.'+c.member.level+'<br>'+rankTag(c.from)+' → '+rankTag(c.to)+'</p></div><p>'+escape(c.current?itemName(c.current):'なし')+' → <b>'+escape(itemName(item))+'</b></p>'+equipmentDeltas(c)+'<div class="actions">'+button(c.current?'そうびを変える':'これをそうびする','item-equip',uid,'primary')+button('なかまをえらび直す','item-pick',id)+button('あとで','close')+'</div>',restore);
}
function lootCards(ids){
  const cards=ids.map(id=>{
    const item=items[id];
    return '<article class="loot-card panel">'+img(item)+'<div><b>'+escape(itemName(item))+'</b><small>レア '+item.rank+' · '+(gearNames[item.slot]??'使うもの')+'</small><p>'+itemEffect(item)+'</p>'+(isGear(item)?'<p>'+equipmentStateText(equipmentState(id))+'</p>'+button(equipmentCandidates(g,id).length?'そうびする':'そうびの確認','item-pick',id):'')+'</div></article>';
  });
  return '<section class="loot-list"><h2>アイテムゲット！</h2>'+(ids.some(id=>isGear(items[id]))?'<p>手に入れたそうびを確認しよう。</p>':'')+cards.join('')+'</section>';
}
function chooseItemUser(id){
  const material=materialsForUse.find(([key])=>key===id);
  const item=items[id];
  if(!material&&(!item||isGear(item)||!g.inventory[id]))return;
  const options=memberEntries().filter(([,m])=>{
    if(id==='evolve')return canEvolve(m)&&m.level>=byId[m.species].evolutionLevel;
    if(id==='awaken')return m.level>=8&&m.awaken<5;
    return m.level<999;
  });
  itemModal('<h2>'+escape(material?.[1]??itemName(item))+'を使う</h2>'+(options.length?options.map(([uid,m])=>'<div class="resource-choice">'+img(byId[m.species])+'<span>'+escape(byId[m.species].name)+' Lv.'+m.level+'</span><button data-action="apply-item" data-value="'+uid+'" data-item="'+id+'">使う</button></div>').join(''):'<p>使えるなかまがいないよ。</p>')+button('とじる','close'));
}
function announceSecrets(){
  if(!g.secrets.pending.length||loadIssue)return;
  const count=g.secrets.pending.length;
  const toast=document.createElement('div');
  toast.className='secret-toast';
  toast.setAttribute('role','status');
  toast.setAttribute('popover','manual');
  toast.textContent='✦ ひみつの仲間があらわれた！'+(count>1?' ×'+count:'')+'　「仲間を呼ぶ」を見てね';
  document.body.append(toast);
  toast.showPopover?.();
  g.secrets.pending=[];
  save();
  setTimeout(()=>toast.remove(),4200);
}

function secretBook(){
  const rows=secrets.filter(m=>{
    if(bookFilter==='favorite'&&!visibleOwner(m.id))return false;
    if(bookFilter==='owned'&&!g.seen[m.id])return false;
    return m.id.includes(bookQuery)||(g.seen[m.id]&&m.name.includes(bookQuery));
  }).map(m=>{
    if(g.seen[m.id])return '<button class="secret-card found" data-action="book-entry" data-value="'+m.id+'">'+img(m)+'<b>'+escape(m.name)+'</b>'+rarity(m)+'</button>';
    if(g.secrets.open.includes(m.id))return '<button class="secret-card waiting" data-action="nav" data-value="summoning"><img class="silhouette" src="'+art(m.image)+'" alt=""><b>ひみつガチャへ</b>'+rarity(m)+'</button>';
    return '<div class="secret-card unknown"><span aria-hidden="true">✧</span><b>？？？</b><small>'+m.id.toUpperCase()+'</small>'+(m.hint?'<small>'+escape(m.hint)+'</small>':'')+'</div>';
  });
  return '<h2>✦ シークレット　'+secrets.filter(m=>g.seen[m.id]).length+' / '+secrets.length+'</h2><div class="book-grid">'+rows.join('')+'</div>';
}

function secretRoulette(prize,pool){
  const reduced=g.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const winner=byId[prize.species];
  const dialog=modal('<section class="secret-spin"><small>✦　★ 6　✦</small><h2>ひみつガチャ</h2>'+
    '<div class="secret-wheel"><div class="secret-orbit"></div><img alt=""></div>'+
    '<p role="status">星の門がひらくよ！</p>'+button('結果へ','secret-skip')+'</section>');
  const face=dialog.querySelector('img');
  const reveal=()=>{if(dialog.open&&dialog.isConnected)acquisition(prize.id,'ひみつの仲間',true);};
  let timer;
  const finish=()=>{clearTimeout(timer);reveal();};
  dialog.querySelector('button').onclick=finish;
  dialog.oncancel=e=>{e.preventDefault();finish();};
  let i=0;
  function tick(){
    if(!dialog.open||!dialog.isConnected)return;
    if(reduced||i===15){
      face.src=art(winner.image);
      dialog.querySelector('.secret-wheel').classList.add('chosen');
      dialog.querySelector('p').textContent='✦ '+winner.name+' ✦';
      timer=setTimeout(finish,reduced?350:900);
      return;
    }
    face.src=art(pool[i%pool.length].image);
    timer=setTimeout(tick,75+Math.floor(i++**2*.8));
  }
  tick();
}

function summoning(){
  const count=secretPool(g).length;
  const tickets=g.secrets.tickets,progress=g.secrets.ticketProgress;
  const special=count?'<section class="secret-ticket-panel"><b>✦ ひみつガチャ券 '+tickets+'枚　あと'+count+'体</b><p>新しい問題に5問正解で1枚！　'+progress+'/5問</p><progress value="'+progress+'" max="5"></progress><div class="actions">'+(tickets?button('✦ ひみつガチャ（1枚）','secret-draw','','secret-button'):'<button class="secret-button" disabled>ひみつガチャ（券が必要）</button>')+button('学習へ','nav','study')+'</div></section>':'';
  return '<section class="screen summon-screen" style=\''+scene('ruins')+'\'><div class="panel summon-panel"><span class="chapter">光のひろば</span><h1>ガチャ</h1>'+special+'<div class="starter-art">'+[byId.m046,byId.m064,byId.m092].map(m=>img(m)).join('')+'</div><div class="actions">'+button('1回ガチャ（75コイン）','summon','','primary')+button('なかまチケット ×'+g.materials.ticket,'summon','ticket')+button('10連ガチャ（750コイン）','summon','coin10')+button('10回（チケット10まい）','summon','ticket10')+button('レアなかまをよぶ ×'+g.materials.rare,'summon','rare')+button('ずかんへ','nav','book')+'</div><p>1回ごとのわり合い　★1 45%　★2 27%　★3 17%　★4 7.5%　★5 3.5%<br>レアチケット　★4 80%　★5 20%<br>はじめて正かいした問題が5問ふえるたび、チケット1まい！</p></div></section>';
}
function teamScore(t) {
  const p=lineup(g,t.id);
  return {party:p,links:linksFor(t.slots.map(id=>byId[g.members[id]?.species])),score:p.reduce((sum,m)=>sum+power(m.stats),0),avg:p.length?Math.round(p.reduce((sum,m)=>sum+m.level,0)/p.length*10)/10:0};
}
function teamRows(){
  const rows=g.teams.filter(t=>t.name.includes(teamQuery)||t.slots.some(id=>byId[g.members[id]?.species]?.name.includes(teamQuery))).map(t=>({...teamScore(t),t}));
  rows.sort((a,b)=>g.sort==='name'?a.t.name.localeCompare(b.t.name,'ja'):g.sort==='power'?b.score-a.score:b.avg-a.avg);
  return rows.map(({t,party,score})=>{
    const open=openTeam===t.id;
    const active=g.active===t.id;
    if(bulkMode)return '<article class="team panel"><label style="display:flex;align-items:center;gap:12px;padding:10px"><input type="checkbox" data-bulk-team="'+escape(t.id)+'" '+(bulkSelected.has(t.id)?'checked':'')+'> <b>'+escape(t.name)+'</b>'+(active?'（使用中）':'')+' · '+party.length+'人</label></article>';
    return '<article class="team panel '+(active?'active-team':'')+'"><div class="team-line" data-action="team-open" data-value="'+t.id+'"><button class="team-heading" aria-expanded="'+open+'" aria-controls="details-'+t.id+'" data-action="team-open" data-value="'+t.id+'"><span aria-hidden="true">'+(open?'▾':'▸')+'</span><b>'+escape(t.name)+'</b>'+(active?'<small class="team-selected">使用中</small>':'')+'</button><span class="team-thumb">'+party.map(m=>{const state=memberState(m.uid);return '<span class="'+(state?'spent':'')+'" title="'+escape(m.name+' · '+(state||'Lv.'+m.level))+'">'+img(m)+(state?'<i aria-label="'+state+'">'+(state.includes('たおれた')?'×':'✓')+'</i>':'')+'</span>';}).join('')+'</span>'+rankTag(rank(score,true))+readinessTag(t.id)+dispatchButton(t.id,'たたかう')+'</div>'+(open?teamDetails(t):'')+'</article>';
  }).join('')||'<p>見つからなかったよ。</p>';
}
function teamDetails(t){
  const summary=teamScore(t);
  const issue=sortieIssue(g,t.id);
  return '<div class="team-details" id="details-'+t.id+'"><p>'+rankTag(rank(summary.score,true))+'　チームの強さ '+summary.score+'　リンク '+summary.links.length+'（強さ ＋'+Math.round(summary.links.length*rules.linkPower*100)+'%）　'+escape(simpleMessage(issue||'たたかえる'))+'</p><div class="actions"><input id="rename" maxlength="24" value="'+escape(t.name)+'" aria-label="チーム名">'+button('チームを決める','rename',t.id)+button('なかまをえらび直す','auto-team',t.id)+button('なかまを外す','clear-team',t.id)+button('チームをコピー','duplicate',t.id)+button('チームを消す','delete',t.id)+button('このチームにする','team-active',t.id)+'</div><div class="slots v2-slots">'+t.slots.map((id,i)=>{
    const m=g.members[id];
    const u=summary.party.find(x=>x.uid===id);
    return '<div class="slot"><span>'+(i<3?'前 ':'後ろ ')+(i%3+1)+'</span>'+(m?'<div class="slot-body '+(memberState(id)?'spent':'')+'">'+img(u)+'<div><b>'+escape(u.name)+'</b> '+rankTag(rank(power(stats(byId[m.species],m))))+' <small class="skill-role">'+roleLabels[skillRole(u)]+'</small><br>Lv.'+m.level+'　'+linkDirections(u).map(d=>arrows[d]).join('')+(u.link?' · リンク':'')+(memberState(id)?' · '+memberState(id):'')+'<br><small>個人の強さ '+power(stats(byId[m.species],m))+' · そうび '+Object.keys(m.gear).length+'/3</small>'+gauge('体力',Math.ceil(u.stats.hp*hpRatio(g,id)),u.stats.hp)+levelGauge(m)+'<button data-action="status" data-value="'+id+'" data-team-id="'+t.id+'">くわしく見る</button>'+'</div></div>':'<div class="empty-slot">あき</div>')+button(m?'なかまを変える':'＋ なかまをえらぶ','pick-member',t.id+':'+i,'team-pick-button primary')+'</div>';
  }).join('')+'</div></div>';
}
// Only transient UI state; no save schema changes.
let pickerPrefs={element:'all',role:'all',rarity:'all',group:'all',query:'',sort:'power'};
function openTeamPicker(teamId,slot){
  const t=teamById(g,teamId);
  if(!t||!Number.isInteger(slot)||slot<0||slot>=t.slots.length)return;
  const current=t.slots[slot];
  const assigned=new Set(g.teams.flatMap(team=>team.slots).filter(Boolean));
  const candidates=memberEntries().flatMap(([id,m])=>{
    const s=byId[m.species];
    if(!s||t.slots.some((other,i)=>other===id&&i!==slot))return [];
    return [{id,m,s,name:s.name,element:s.element,role:skillRole(s),rarity:s.rarity,level:m.level,power:power(stats(s,m)),favorite:!!m.favorite,assigned:assigned.has(id),current:id===current}];
  });
  let filters={...pickerPrefs},pageIndex=0;
  const opts=(key,label,values)=>'<label>'+label+'<select data-picker-filter="'+key+'">'+values.map(([v,l])=>option(l,v,String(filters[key])===String(v))).join('')+'</select></label>';
  const position=(slot<3?'前 ':'後ろ ')+(slot%3+1);
  const dialog=modal('<section class="team-picker"><header class="picker-header"><div><h2>なかまをえらぶ</h2><p>'+escape(t.name)+' · '+position+'</p></div><button type="button" data-action="close">とじる</button></header><div class="picker-filters"><label class="picker-query">名前でさがす<input data-picker-filter="query" type="search" placeholder="なかまの名前・番号" value="'+escape(filters.query)+'"></label>'+opts('element','属性',[['all','全部'],...Object.entries(elementLabels)])+opts('rarity','レア度',[['all','全部'],...[6,5,4,3,2,1].map(n=>[String(n),'★'+n])])+opts('role','わざのタイプ',[['all','全部'],...Object.entries(roleLabels)])+opts('group','なかま',[['all','全部'],['favorite','お気に入り'],['unassigned','未編成']])+opts('sort','ならべかえ',[['power','強さ順'],['level','レベル順'],['rarity','レア度順'],['name','名前順']])+'<button type="button" data-picker-reset>絞り込みを解除</button></div><div class="picker-summary"><span class="picker-count" role="status" aria-live="polite"></span>'+(current?'<button type="button" data-picker-remove>この枠を空ける</button>':'')+'</div><div class="picker-grid" aria-label="なかま一覧"></div><footer class="picker-footer"><button type="button" data-picker-page="-1">← 前</button><span class="picker-page"></span><button type="button" data-picker-page="1">次 →</button></footer></section>');
  dialog.classList.add('team-picker-dialog');
  const grid=dialog.querySelector('.picker-grid');
  function refresh(){
    const rows=pickerRows(candidates,filters);
    const result=pickerPage(rows,pageIndex);
    pageIndex=result.index;
    dialog.querySelector('.picker-count').textContent=rows.length+' / '+candidates.length+' 人';
    dialog.querySelector('.picker-page').textContent=(pageIndex+1)+' / '+result.pages+' ページ';
    dialog.querySelector('[data-picker-page="-1"]').disabled=pageIndex===0;
    dialog.querySelector('[data-picker-page="1"]').disabled=pageIndex>=result.pages-1;
    grid.innerHTML=result.items.map(x=>'<button type="button" class="picker-card '+(x.current?'picker-current':'')+'" data-picker-member="'+escape(x.id)+'" aria-pressed="'+x.current+'">'+img(x.s)+'<b>'+escape(x.name)+'</b>'+rarity(x.s)+'<span>Lv.'+x.level+' · '+rankTag(rank(x.power))+' · 強さ '+x.power+'</span><small>'+escape(elementLabels[x.element]??x.element)+' · '+escape(roleLabels[x.role]??x.role)+'</small><small>'+escape(x.id)+(x.favorite?' · ♥':'')+(x.current?' · 選択中':x.assigned?' · 編成済み':' · 未編成')+'</small></button>').join('')||'<p class="picker-empty">見つからなかったよ。絞り込みを変えてね。</p>';
    grid.scrollTop=0;
    if(dialog.scrollHeight>dialog.clientHeight)dialog.scrollTop=0;
  }
  function choose(id){
    if(id&&!candidates.some(x=>x.id===id))return;
    if(!setSlot(g,teamId,slot,id)){say('このなかまはえらべないよ。');return;}
    pickerPrefs={...filters};
    dialog.close();save();go('teams');
    app.querySelector('[data-action="pick-member"][data-value="'+teamId+':'+slot+'"]')?.focus({preventScroll:true});
  }
  function filterChange(event){
    const key=event.target.dataset.pickerFilter;
    if(!key)return;
    filters[key]=event.target.value;
    pickerPrefs={...filters};pageIndex=0;refresh();
  }
  dialog.addEventListener('input',event=>{if(event.target.matches('input[data-picker-filter]'))filterChange(event);});
  dialog.addEventListener('change',event=>{if(event.target.matches('select[data-picker-filter]'))filterChange(event);});
  dialog.addEventListener('click',event=>{
    const node=event.target.closest('button');
    if(!node||node.disabled)return;
    if(node.hasAttribute('data-picker-member'))choose(node.dataset.pickerMember);
    else if(node.hasAttribute('data-picker-remove'))choose('');
    else if(node.hasAttribute('data-picker-page')){pageIndex+=Number(node.dataset.pickerPage);refresh();}
    else if(node.hasAttribute('data-picker-reset')){
      filters={element:'all',role:'all',rarity:'all',group:'all',query:'',sort:'power'};
      pickerPrefs={...filters};
      for(const el of dialog.querySelectorAll('[data-picker-filter]'))el.value=filters[el.dataset.pickerFilter];
      pageIndex=0;refresh();
    }
  });
  refresh();
}

let studyPickerPrefs={element:'all',role:'all',rarity:'all',group:'all',query:'',sort:'power'};
function openStudyPicker(){
  if(page!=='study')return;
  const current=uid;
  const assigned=new Set(g.teams.flatMap(t=>t.slots).filter(Boolean));
  const active=new Set(teamById(g)?.slots.filter(Boolean)??[]);
  const candidates=memberEntries().flatMap(([id,m])=>{
    const s=byId[m.species];if(!s)return [];
    return [{id,m,s,name:s.name,element:s.element,role:skillRole(s),rarity:s.rarity,level:m.level,power:power(stats(s,m)),favorite:!!m.favorite,assigned:assigned.has(id),active:active.has(id),teams:g.teams.filter(t=>t.slots.includes(id)).map(t=>t.id),current:id===current}];
  });
  let filters={...studyPickerPrefs},pageIndex=0;
  if(filters.group.startsWith('team:')&&!g.teams.some(t=>'team:'+t.id===filters.group))filters.group='all';
  const opts=(key,label,values)=>'<label>'+label+'<select data-picker-filter="'+key+'">'+values.map(([v,l])=>option(l,v,String(filters[key])===String(v))).join('')+'</select></label>';
  const dialog=modal('<section class="team-picker"><header class="picker-header"><div><h2>学習するなかまをえらぶ</h2><p>正解すると、このなかまが強くなるよ！</p></div><button type="button" data-action="close">とじる</button></header><div class="picker-filters"><label class="picker-query">名前でさがす<input data-picker-filter="query" type="search" placeholder="なかまの名前・番号" value="'+escape(filters.query)+'"></label>'+opts('element','属性',[['all','全部'],...Object.entries(elementLabels)])+opts('rarity','レア度',[['all','全部'],...[6,5,4,3,2,1].map(n=>[String(n),'★'+n])])+opts('role','わざのタイプ',[['all','全部'],...Object.entries(roleLabels)])+opts('group','なかま',[['all','全部'],['favorite','★ お気に入り'],['active','使用中のチーム'],['unassigned','未編成'],...g.teams.map(t=>['team:'+t.id,t.name])])+opts('sort','ならべかえ',[['power','強さ順'],['level','レベル順'],['rarity','レア度順'],['name','名前順']])+'<button type="button" data-picker-reset>絞り込みを解除</button></div><div class="picker-summary"><span class="picker-count" role="status" aria-live="polite"></span></div><div class="picker-grid" aria-label="なかま一覧"></div><footer class="picker-footer"><button type="button" data-picker-page="-1">← 前</button><span class="picker-page"></span><button type="button" data-picker-page="1">次 →</button></footer></section>');
  dialog.classList.add('team-picker-dialog');
  const grid=dialog.querySelector('.picker-grid');
  function refresh(){
    const rows=pickerRows(candidates,filters);
    const result=pickerPage(rows,pageIndex);
    pageIndex=result.index;
    dialog.querySelector('.picker-count').textContent=rows.length+' / '+candidates.length+' 人';
    dialog.querySelector('.picker-page').textContent=(pageIndex+1)+' / '+result.pages+' ページ';
    dialog.querySelector('[data-picker-page="-1"]').disabled=pageIndex===0;
    dialog.querySelector('[data-picker-page="1"]').disabled=pageIndex>=result.pages-1;
    grid.innerHTML=result.items.map(x=>'<div class="study-picker-item"><button type="button" class="picker-card '+(x.current?'picker-current':'')+'" data-picker-member="'+escape(x.id)+'" aria-pressed="'+x.current+'">'+img(x.s)+'<b>'+escape(x.name)+'</b>'+rarity(x.s)+'<span>Lv.'+x.level+' · '+rankTag(rank(x.power))+' · 強さ '+x.power+'</span><small>'+escape(elementLabels[x.element]??x.element)+' · '+escape(roleLabels[x.role]??x.role)+'</small><small>'+escape(x.id)+(x.favorite?' · ♥':'')+(x.current?' · 選択中':x.assigned?' · 編成済み':' · 未編成')+'</small></button><button type="button" class="study-favorite" data-study-favorite="'+escape(x.id)+'" aria-pressed="'+x.favorite+'" aria-label="'+escape(x.name+' お気に入り')+'">'+(x.favorite?'★':'☆')+'</button></div>').join('')||'<p class="picker-empty">見つからなかったよ。絞り込みを変えてね。</p>';
    grid.scrollTop=0;
    if(dialog.scrollHeight>dialog.clientHeight)dialog.scrollTop=0;
  }
  function choose(id){
    if(!g.members[id]||!candidates.some(x=>x.id===id))return;
    uid=id;
    studyPickerPrefs={...filters};
    dialog.close();render();
    app.querySelector('[data-action="study-pick"]')?.focus({preventScroll:true});
  }
  function filterChange(event){
    const key=event.target.dataset.pickerFilter;
    if(!key)return;
    filters[key]=event.target.value;
    studyPickerPrefs={...filters};pageIndex=0;refresh();
  }
  dialog.addEventListener('input',event=>{if(event.target.matches('input[data-picker-filter]'))filterChange(event);});
  dialog.addEventListener('change',event=>{if(event.target.matches('select[data-picker-filter]'))filterChange(event);});
  dialog.addEventListener('click',event=>{
    const node=event.target.closest('button');
    if(!node||node.disabled)return;
    if(node.hasAttribute('data-picker-member'))choose(node.dataset.pickerMember);
    else if(node.hasAttribute('data-study-favorite')){
      const x=candidates.find(x=>x.id===node.dataset.studyFavorite);
      if(!x||!g.members[x.id])return;
      x.favorite=g.members[x.id].favorite=!g.members[x.id].favorite;
      save();refresh();
    }
    else if(node.hasAttribute('data-picker-page')){pageIndex+=Number(node.dataset.pickerPage);refresh();}
    else if(node.hasAttribute('data-picker-reset')){
      filters={element:'all',role:'all',rarity:'all',group:'all',query:'',sort:'power'};
      studyPickerPrefs={...filters};
      for(const el of dialog.querySelectorAll('[data-picker-filter]'))el.value=filters[el.dataset.pickerFilter];
      pageIndex=0;refresh();
    }
  });
  refresh();
}

function bulkControls(){return bulkMode?'<div class="actions">'+button('すべて選択','bulk-all')+button('選択を解除','bulk-none')+button('選んだチームを消す（'+bulkSelected.size+'）','bulk-delete')+button('キャンセル','bulk-mode')+'</div>':button('一括削除','bulk-mode');}
function teams(){
  return '<section class="screen paper teams-v3"><div class="team-toolbar"><h1>チーム <small>'+g.teams.length+' / 50</small></h1><div class="actions">'+button('おまかせでチームを作る','auto-add','','primary')+button('チームを作る','add-team')+bulkControls()+'</div><div class="filters"><input id="team-search" aria-label="チームをさがす" placeholder="名前・なかまをさがす" value="'+escape(teamQuery)+'"><select id="team-sort" aria-label="ならべかえ">'+[['name','名前順'],['power','強さ順'],['level','レベル順']].map(([v,l])=>option(l,v,g.sort===v)).join('')+'</select></div></div><div class="team-scroll">'+teamRows()+'</div></section>';
}
function visibleMonsters(){
  return regular.filter(m=>{
    if(bookFilter==='owned'&&!g.seen[m.id]) return false;
    if(bookFilter==='favorite'&&!memberEntries().some(([,s])=>s.species===m.id&&s.favorite)) return false;
    return m.name.includes(bookQuery)||m.id.includes(bookQuery);
  });
}
function visibleOwner(species){
  return memberEntries().find(([,m])=>m.species===species&&(bookFilter!=='favorite'||m.favorite))?.[0];
}
function bookRows(){
  return visibleMonsters().map(m=>{
    const id=visibleOwner(m.id);
    return '<button class="book-card '+(g.seen[m.id]?'':'locked')+'" data-action="book-entry" data-value="'+m.id+'">'+img(m)+'<b>'+escape(g.seen[m.id]?m.name:'？？？')+'</b>'+rarity(m)+(id?'<span>'+rankTag(rank(power(stats(m,g.members[id]))))+' <small>Lv.'+g.members[id].level+'</small></span>':'<small>'+m.id.toUpperCase()+'</small>')+'</button>';
  }).join('');
}
function book(){
  return '<section class="screen paper"><div class="screen-heading"><div><span class="chapter">'+regular.filter(m=>g.seen[m.id]).length+' / '+regular.length+'</span><h1>ずかん</h1></div><div class="actions">'+button('なかまをよぶ · コイン75','summon','','primary')+button('10連ガチャ · コイン750','summon','coin10')+button('10連ガチャ · チケット10枚','summon','ticket10')+(g.materials.rare?button('レアなかまチケット ×'+g.materials.rare,'summon','rare'):'')+'</div></div><div class="filters"><input id="book-search" aria-label="ずかんでさがす" placeholder="名前・番号でさがす" value="'+escape(bookQuery)+'"><select id="book-filter" aria-label="ずかんでえらぶ">'+[['all','全部'],['owned','見つけた'],['favorite','お気に入り']].map(([v,l])=>option(l,v,bookFilter===v)).join('')+'</select></div><div class="book-grid">'+bookRows()+'</div><section class="secret-book">'+secretBook()+'</section></section>';
}
function radar(s){
  const values=[s.hp/2,s.atk*1.8,s.def*2.6,s.mag*1.8,s.spd*2.4];
  const point=(i,r)=>[100+Math.sin(i*Math.PI*2/5)*r,91-Math.cos(i*Math.PI*2/5)*r];
  const polygon=r=>values.map((_,i)=>point(i,r).join(',')).join(' ');
  const polygonValues=values.map((v,i)=>point(i,62*Math.min(1,v/120)).join(',')).join(' ');
  const labels=['体力','たたく力','守り','まほう','すばやさ'];
  return '<svg class="radar" viewBox="0 0 200 178" role="img" aria-label="強さのグラフ">'+[21,42,62].map(r=>'<polygon points="'+polygon(r)+'" class="radar-grid"/>').join('')+'<polygon points="'+polygonValues+'" class="radar-value"/>'+labels.map((l,i)=>{const [x,y]=point(i,79);return '<text x="'+x+'" y="'+y+'" text-anchor="middle">'+l+'</text>';}).join('')+'</svg>';
}
function skillPanel(species,skill){
  const simple=simpleSkill(species,skill);
  return '<section class="panel stat-panel skill-panel"><h2>わざ</h2><h3>'+escape(simple.name)+'</h3><p class="skill-effect">'+escape(simple.effect)+'</p>'+
    '<div class="skill-values"><div><small>'+escape(simple.label)+'</small><strong>'+escape(simple.normal)+'</strong></div><div><small>ひっさつわざ</small><strong>'+escape(simple.ultimate)+'</strong></div></div>'+
    (simple.hint?'<p>'+escape(simple.hint)+'</p>':'')+
    '<p class="skill-placement"><b>'+escape(simple.position)+'がおすすめ</b></p><p>わざは自動で出るよ。</p>'+
    '<details class="skill-details"><summary>くわしく見る</summary>'+childSkillDetails(species,skill).map(line=>'<p>'+escape(line)+'</p>').join('')+'</details></section>';
}
function levelGauge(m){
  const label=m.level>=999?'一番上のレベル':'次のレベルまで あと'+xpRemaining(m);
  return '<span class="gauge level-gauge"><small>'+label+'</small><progress aria-label="'+label+'" value="'+(m.level>=999?1:m.xp)+'" max="'+(m.level>=999?1:nextXp(m.level))+'"></progress></span>';
}
function linkPanel(species){
  const directions=linkDirections(species);
  const labels={up:'上',down:'下',left:'左',right:'右'};
  return '<section class="member-links"><h2>チームリンク</h2><b>'+directions.map(d=>arrows[d]).join(' ')+'</b> '+directions.map(d=>labels[d]).join('・')+'のなかまとリンク</section>';
}
function status(){
  const m=member();if(!m)return book();
  const s=byId[m.species],stat=stats(s,m),p=power(stat);
  const duplicates=memberEntries().filter(([,x])=>x.species===m.species);
  const index=statusOrder.indexOf(uid);
  const desktopOpen=matchMedia('(min-width:761px)').matches?' open':'';
  const arrow=(direction,label,letter)=>'<button data-action="status-step" data-value="'+direction+'" aria-label="'+label+'" '+(statusOrder.length<2?'disabled':'')+'>'+letter+'</button>';
  return '<section class="screen paper status"><div class="status-pager">'+arrow(-1,'前のなかま','←')+'<small>'+(index+1)+' / '+statusOrder.length+'</small>'+arrow(1,'次のなかま','→')+'</div><div class="screen-heading"><div><span class="chapter">'+s.id.toUpperCase()+' · '+elementLabels[s.element]+' · '+roleLabels[skillRole(s)]+(s.type?' · '+escape(s.type):'')+'</span><h1>'+escape(s.name)+'</h1>'+rarity(s)+'</div><div class="actions">'+button(m.favorite?'★ お気に入り':'☆ お気に入り','favorite')+button('とじる','close')+'</div></div><div class="status-grid"><div class="portrait panel">'+img(s)+'<div class="status-basics"><strong>Lv.'+m.level+'　'+rankTag(rank(p))+'</strong>'+gauge('体力',Math.ceil(stat.hp*hpRatio(g,uid)),stat.hp)+levelGauge(m)+'</div>'+(duplicates.length>1?'<label class="individual-picker">なかま<select id="individual">'+duplicates.map(([id,x])=>option(id+'　Lv.'+x.level,id,id===uid)).join('')+'</select></label>':'')+'<details class="member-abilities"'+desktopOpen+'><summary>強さのグラフ</summary><div class="combat-basics"><h2>強さ '+p+'</h2>'+radar(stat)+'<dl class="member-values">'+Object.entries(statNames).filter(([key])=>key!=='hp').map(([key,label])=>'<div><dt>'+label+'</dt><dd>'+stat[key]+'</dd></div>').join('')+'</dl></div></details>'+linkPanel(s)+'</div>'+skillPanel(s,skillInformation(s,m))+'<details class="panel stat-panel member-equipment"'+desktopOpen+'><summary>そうび・進化・パワーアップ</summary><h2>そうび</h2>'+equipment.map(slot=>'<label>'+gearNames[slot]+(m.gear[slot]?img(items[m.gear[slot]],'gear-icon'):'')+'<select data-equip="'+slot+'">'+option('そうびなし','',!m.gear[slot])+Object.entries(g.inventory).filter(([id])=>items[id].slot===slot).map(([id,n])=>option(itemName(items[id])+' ×'+n,id,m.gear[slot]===id)).join('')+'</select></label>').join('')+'<div class="actions">'+button('おまかせ','auto-gear')+button('全部外す','clear-gear')+(g.materials.gear?button('そうびチケットを使う','gear-ticket'):'')+'</div><h2>強くする</h2><p>'+(canEvolve(m)?'進化：Lv.'+s.evolutionLevel+' ＋ 進化アイテム':'進化はないよ')+'<br>パワーアップ：Lv.8 ＋ パワーアップアイテム（'+m.awaken+'/5）</p><div class="actions">'+button('強くする ×'+g.materials.stone,'upgrade','stone')+button('進化 ×'+g.materials.evolve,'upgrade','evolve','primary')+button('パワーアップ ×'+g.materials.awaken,'upgrade','awaken')+'</div><div class="actions">'+Object.entries(g.inventory).filter(([id])=>Number(id.slice(1))>60).map(([id,n])=>button(escape(itemName(items[id]))+' ×'+n,'material',id)).join('')+'</div>'+(duplicates.length>1?button('おわかれしてアイテムをもらう','salvage'):'')+'</details></div></section>';
}
let selectedAnswer=-1, nextAllowed=0, answerInput='';
function drawQuestion(){
  selectedAnswer=-1;nextAllowed=0;answerInput='';
  const pool=category==='retry'?retryQuestions(g):questions.filter(q=>q.subject===category);
  if(category==='dynamic'){
    const recent=new Set(g.history.slice(-50).map(h=>h.id));
    for(let n=0;n<20;n++){
      question=generateQuestion(adaptiveLevel(g.history,'calculation'));
      if(!recent.has(question.id))break;
    }
  }
  else {
    const level=adaptiveLevel(g.history,category);
    const eligible=category==='retry'?pool:difficultyPool(pool,level,category);
    const selection=studyPool(eligible,g.history,category==='retry');
    question=selection.length?selection[Math.floor(Math.random()*selection.length)]:null;
    if(question) question={...question,options:question.options?[...question.options]:null};
    for(let i=(question?.options?.length??0)-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [question.options[i],question.options[j]]=[question.options[j],question.options[i]];
    }
  }
  feedback=null;hinted=false;startedAt=performance.now();
}
function studyChoices(){
  const locked=Boolean(feedback);
  const choices=question.options?question.options.map((x,i)=>'<button type="button" data-action="select-answer" data-value="'+i+'" aria-pressed="'+(selectedAnswer===i)+'" class="'+(selectedAnswer===i?'current':'')+'" '+(locked?'disabled':'')+'>'+escape(x)+'</button>').join(''):'<form id="dynamic-form"><input name="answer" aria-label="答え" inputmode="decimal" required value="'+escape(answerInput)+'" '+(locked?'disabled':'')+'></form>';
  return '<div class="answers study-choices">'+choices+'</div>';
}
function studyControls(){
  const locked=Boolean(feedback);
  return '<div class="study-fixed-controls"><button type="button" data-action="question" '+(!locked||performance.now()<nextAllowed?'disabled':'')+'>次の問題</button><button type="button" class="primary" data-action="confirm-answer" '+(locked||(!question.options? !answerInput.trim():selectedAnswer<0)?'disabled':'')+'>答える</button></div>';
}
function study(){
  if(!member()) uid=memberEntries()[0][0];
  const m=byId[member().species];
  return '<section class="screen paper study"><div class="screen-heading"><div><h1>学習</h1></div>'+button('ぼうけんへ','nav','adventure')+'</div><div class="study-layout"><aside class="panel study-partner">'+img(m)+'<div class="study-selected"><b>'+escape(m.name)+'</b><span>Lv.'+member().level+'　'+rankTag(rank(power(stats(m,member()))))+'</span>'+rarity(m)+'</div><div class="actions">'+button('学習するなかまを変える','study-pick','','primary')+button(member().favorite?'★ お気に入り':'☆ お気に入り','study-favorite')+'</div><p>とけるとなかまが強くなるよ！</p><small>1問からできるよ。</small></aside><div class="panel question"><label>問題をえらぶ<select id="subject">'+[...Object.entries(studyLabels),['dynamic','計算（ランダム）'],['retry','まちがえた問題']].map(([id,l])=>option(l,id,category===id)).join('')+'</select></label>'+(question?'<div class="question-body"><div class="study-content" data-question="'+escape(question.id)+'" tabindex="0" aria-label="問題と解説">'+(question.passage?'<h2>'+escape(question.title)+'</h2><p class="passage">'+escape(question.passage)+'</p>':'')+'<h2>'+escape(question.text)+'</h2>'+studyChoices()+(feedback?'<div class="feedback"><b>'+(feedback.correct?'正解！　+'+feedback.xp+' すすんだ！'+(feedback.repeat?'':'　+3 ポイント'):'答え '+escape(question.answer))+'</b><p>'+escape(question.explanation)+'</p>'+(feedback.levels?'<p>レベルアップ！ もっと強くなった！ ＋'+feedback.delta+'</p>':'')+(feedback.promotion?'<p class="promotion">ランクアップ '+feedback.promotion+'</p>':'')+(feedback.reward?'<p>ゲット！ '+escape(simpleReward(feedback.reward))+'</p>':'')+(canEvolve(member())&&member().level>=byId[member().species].evolutionLevel?'<p>進化できるレベルになったよ！</p>':'')+'</div>':'<div class="actions">'+button('ヒント','hint')+'</div>'+(hinted?'<p class="hint">'+escape(question.hint)+(question.evidence?'　'+escape(question.evidence):'')+'</p>':''))+'</div>'+studyControls()+'</div>':'<p>'+(category==='retry'?'やりなおす問題はないよ。':'1問からできるよ。')+'</p>'+(category==='retry'?'':button('問題をとく','question','','primary')))+'</div></div></section>';
}
function parents(){
  const rows=Object.entries(subjects).map(([id,name])=>{const h=g.history.filter(x=>x.subject===id);const n=h.filter(x=>x.correct).length;return '<tr><th>'+name+'</th><td>'+h.length+'</td><td>'+(h.length?Math.round(n/h.length*100)+'%':'—')+'</td><td>'+(h.length?(h.reduce((a,x)=>a+x.ms,0)/h.length/1000).toFixed(1)+'秒':'—')+'</td><td>'+h.filter(x=>x.hinted).length+'</td></tr>';});
  const correct=g.history.filter(h=>h.correct).length;
  return '<section class="screen paper parents"><div class="screen-heading"><h1>設定・大人向けメニュー <small>'+version+'</small></h1>'+button('タイトルへ','nav','title')+'</div><div class="panel stat-panel"><h2>学習履歴</h2><p>'+g.history.length+' 回回答・'+correct+' 問正解'+(g.history.length?'（'+Math.round(correct/g.history.length*100)+'%）':'')+'</p><table><thead><tr><th>分野</th><th>回答</th><th>正解率</th><th>平均時間</th><th>ヒント</th></tr></thead><tbody>'+rows.join('')+'</tbody></table><div class="actions">'+button('CSVを書き出す','csv')+'</div></div><div class="panel stat-panel"><h2>セーブと表示</h2><p>学習履歴はこのブラウザに保存されます。</p><div class="actions">'+button('JSONを書き出す','export')+'<label class="file-button">JSONを読み込む<input id="import" type="file" accept=".json,application/json"></label>'+button('データをリセット','reset')+button(g.reduced?'動き軽減：オン':'動き軽減：オフ','reduced')+'</div></div></section>';
}
function roulette(batch,payment){
  const reduced=g.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index=0,timer=null,finished=false;
  const dialog=modal('<section class="roulette"><h2>ガチャ</h2><p class="roulette-count"></p><p class="roulette-message" role="status">どの仲間が出るかな？</p><div class="roulette-cards"></div><div class="actions">'+button('結果へ','roulette-skip')+'</div></section>');
  const finish=()=>{
    if(finished)return;
    finished=true;clearTimeout(timer);
    if(!dialog.isConnected||!dialog.open)return;
    if(batch.length===1){acquisition(batch[0].id,'ガチャ',batch[0].fresh);return;}
    modal('<div class="reveal"><h2>10連ガチャの結果</h2><div class="draw-grid">'+batch.map(({id,species,fresh},i)=>{
      const s=byId[species];
      return '<button data-action="status" data-value="'+id+'" class="draw-star star-'+s.rarity+'" style="animation-delay:'+i*.08+'s">'+img(s)+escape(s.name)+'<br>'+rarity(s)+(fresh?' NEW':'')+'</button>';
    }).join('')+'</div>'+button('ガチャへ','nav','summoning')+button('ずかんへ','nav','book')+'</div>');
  };
  dialog.querySelector('[data-action="roulette-skip"]').addEventListener('click',finish);
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish();});
  dialog.addEventListener('close',()=>{finished=true;clearTimeout(timer);},{once:true});
  const run=()=>{
    if(finished||!dialog.isConnected||!dialog.open)return;
    const actual=batch[index], winner=byId[actual.species];
    const pool=Object.values(byId).filter(m=>!m.secret&&m.id!==winner.id&&(payment!=='rare'||m.rarity>=4));
    const a=pool.splice(Math.floor(Math.random()*pool.length),1)[0];
    const b=pool[Math.floor(Math.random()*pool.length)];
    const candidates=[a,b];const winningIndex=Math.floor(Math.random()*3);
    candidates.splice(winningIndex,0,winner);
    dialog.querySelector('.roulette-count').textContent=(index+1)+' / '+batch.length+' 回';
    const message=dialog.querySelector('.roulette-message');
    message.textContent='どの仲間が出るかな？';
    const cards=dialog.querySelector('.roulette-cards');
    cards.innerHTML=candidates.map(m=>'<article class="roulette-card star-'+m.rarity+'">'+img(m)+'<b>'+escape(m.name)+'</b>'+rarity(m)+'</article>').join('');
    const nodes=[...cards.children];
    let steps=0;const limit=(batch.length===1?12:6)+winningIndex;
    const tick=()=>{
      if(finished||!dialog.isConnected||!dialog.open)return;
      if(reduced||steps>limit){
        nodes.forEach((node,i)=>{node.classList.toggle('roulette-selected',i===winningIndex);node.classList.toggle('roulette-muted',i!==winningIndex);});
        message.textContent=winner.name+' が仲間になった！'+(actual.fresh?' NEW':'');
        timer=setTimeout(()=>{index++;if(index===batch.length)finish();else run();},reduced?100:batch.length===1?950:320);
        return;
      }
      nodes.forEach((node,i)=>node.classList.toggle('roulette-selected',i===steps%3));
      steps++;timer=setTimeout(tick,(batch.length===1?65:42)+(steps>limit-4?(steps-limit+4)*(batch.length===1?55:20):0));
    };
    tick();
  };
  run();
}
function acquisition(id,source='なかまをよぶ',fresh=false) {
  const m=byId[g.members[id].species];
  uid=id;
  modal('<div class="reveal summon-reveal draw-star star-'+m.rarity+' '+(m.rarity>=4?'rare':'')+'"><span class="chapter">'+(m.secret?'✦ ひみつの仲間 ✦':m.rarity>=4?'きらきらの光！':source)+'</span>'+img(m)+'<h2>'+(fresh?'NEW　':'')+escape(m.name)+'</h2>'+rarity(m)+'<p>なかまになった！</p><div class="actions">'+button('なかまを見る','status',id,'primary')+button('ずかんへ','nav','book')+'</div></div>');
}
function modal(html) {
  const previous=app.querySelector('dialog');
  if(previous)previous.remove();
  const d=document.createElement('dialog');
  d.innerHTML=html;
  app.append(d);d.showModal();
  d.addEventListener('close',()=>d.remove(),{once:true});
  return d;
}
function showStatus(focusStep){
  const existing=app.querySelector('.status-dialog');
  if(existing){
    existing.innerHTML=status();
    existing.querySelector('[data-action="status-step"][data-value="'+(focusStep??1)+'"]')?.focus({preventScroll:true});
  } else {
    modal(status());app.querySelector('dialog').classList.add('status-dialog');
  }
}
function openStatus(id,ordered){
  uid=id;statusOrder=ordered.filter(x=>g.members[x]);
  showStatus();
}
function startGame(fresh){
  if(loadIssue)return;
  const previous=g;
  try{
    // Do not overwrite the saved progress until the adventure view opens.
    g=JSON.parse(JSON.stringify(g));
    g.started=true;
    if(!g.expedition)beginExpedition(g);
    go('adventure');
    resumeIssue=false;
    save();
  }catch(error){
    console.error('Lumina adventure resume failed',error);
    g=previous;resumeIssue=true;page='title';render();
    return;
  }
  if(fresh)modal('<div class="reveal starter"><h2>なかまが3体ふえた！</h2><div class="starter-art">'+starters.map(id=>img(byId[id])).join('')+'</div><div class="actions">'+button('たたかいにいこう！','quick','','primary')+button('ぼうけんへ','close')+'</div></div>');
}
function resetGame(start){
  const next=prepareExpedition(newGame());
  try {persist(next);} catch {say('データを変えられないよ。');return;}
  g=next;uid=null;statusOrder=[];question=null;feedback=null;loadIssue=false;resumeIssue=false;
  if(start)startGame(true);else go('title');
}

function fight(teamId=g.active,target=null){
  if(page==='battle')return;
  const next=structuredClone(g);
  if(next.expedition?.phase!=='active'&&!target)beginExpedition(next);
  const id=target??next.expedition?.selected;
  const issue=sortieGuidance(next,teamId,id);
  if(issue){
    if(page==='adventure'){sortieMessage=simpleMessage(issue);render();app.querySelector('[data-action="enemy"][data-value="'+id+'"]')?.focus({preventScroll:true});}
    else say(simpleMessage(issue));
    return;
  }
  const plan=planSortie(next,teamId,id,Date.now()>>>0);
  const {stage:s,outcome}=plan;
  const units=[...plan.allies.map(u=>({...u,key:'0-'+u.slot})),...plan.enemies.map(u=>({...u,key:'1-'+u.slot}))];
  next.active=teamId;
  const r=commitSortie(next,plan);
  if(!r)return;
  try {persist(next);} catch {say('セーブできないよ。たたかうのをやめたよ。');return;}
  g=next;
  go('battle');
  app.querySelector('#main').innerHTML='<section class="battle-screen"><div class="battle-top"><div><span class="chapter">'+(s.boss?'ボス':'オートバトル')+'</span><h1>'+escape(stageLabel(s))+'</h1></div><details class="battle-log"><summary>たたかいのきろく</summary><ol></ol></details></div><div class="battlefield"><div class="battle-message"></div><div class="field-vignette"></div></div><footer class="battle-controls"><strong class="battle-playback" role="status">オートバトル中…</strong><div class="actions speed" aria-label="たたかう速さ">'+[1,2,4].map(v=>button('×'+v,'speed',v,g.speed===v?'current':'')).join('')+'<button data-action="pause" aria-label="止める">Ⅱ</button>'+button('結果へ','skip')+'</div></footer></section>';
  const finish=()=>{
    arena?.stop();arena=null;
    app.querySelector('.battle-playback').textContent='たたかい終わり';
    for(const control of app.querySelectorAll('.battle-controls button'))control.disabled=true;
    showResults();announceSecrets();
  };
  function showResults(){
    const m=r.recruit?byId[g.members[r.recruit].species]:null;
    const rareGear=r.gear&&items[r.gear].rank>=5;
    const heading=r.cleared?'ボスをたおした！':r.won?'かった！':'次はがんばろう！';
    const resultDialog=modal('<div class="reveal '+(m?.rarity>=4||r.cleared||rareGear?'rare':'')+'"><span class="chapter">'+heading+'</span><h2>'+(m?escape(m.name)+'がなかまになった！':r.cleared?s.number+'階クリア！':r.won?'てきをたおした！':'体力はそのままだよ')+'</h2>'+(m?img(m)+rarity(m):'')+'<p>レベルアップに ＋'+r.xp+'　コイン ＋'+r.gold+(r.levels?'　Lv.アップ！':'')+'</p>'+(r.key?'<p class="key-badge">◆ カギを手に入れた！ ボスをたおそう！</p>':'')+(r.loot.length?lootCards(r.loot):'')+(r.gear&&s.number%5===0?'<p>進化アイテム ＋1'+(s.number%10===0?' · パワーアップアイテム ＋1':'')+'</p>':'')+'<div class="actions">'+(r.loot.some(id=>isGear(items[id]))?button('あとで','nav','adventure'):'')+(r.cleared?button('次の階へ','next-stage','','primary'):button('ぼうけんをつづける','nav','adventure','primary')+button('次のターンへ','result-turn'))+button('チームを変える','nav','teams')+button('学習へ','nav','study')+'</div></div>');
    resultDialog.classList.add('battle-results');
    resultDialog.returnFromEquipment=showResults;
    resultDialog.addEventListener('close',()=>{if(page==='battle'&&!arena)go('adventure');},{once:true});
  }
  arena=mountArena(app,s,units,outcome,{initialSpeed:g.speed,reduced:g.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches,finish});
  app.querySelector('[data-action="skip"]').addEventListener('click',finish,{once:true});
}
function download(name,contents,type) {
  const url=URL.createObjectURL(new Blob([contents],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function answer(value) {
  if(!question||feedback)return;
  nextAllowed=performance.now()+2000;
  const before=rank(power(stats(byId[member().species],member())));
  feedback=train(g,uid,question,value,hinted,Math.round(performance.now()-startedAt));
  const after=rank(power(stats(byId[member().species],member())));
  if(before!==after)feedback.promotion=before+' → '+after;
  save();render();
  app.querySelector('.study .feedback')?.scrollIntoView({block:'nearest'});
  if(feedback.secretTicket)say('ひみつガチャ券を1枚ゲット！');
  const current=question;
  setTimeout(()=>{if(page==='study'&&question===current&&feedback){const b=app.querySelector('.study-fixed-controls [data-action="question"]');if(b)b.disabled=false;}},2050);
}
// Prevent casual copying of study material, but leave answer inputs and accessibility intact.
const protectedStudy=node=>node instanceof Element&&node.closest('.question-body')&&!node.closest('input,textarea,select,[contenteditable="true"]');
for(const type of ['copy','cut','contextmenu','dragstart','selectstart']){
  app.addEventListener(type,event=>{
    if(protectedStudy(event.target))event.preventDefault();
  });
}
document.addEventListener('keydown',event=>{
  if(page!=='study'||!(event.ctrlKey||event.metaKey)||!['a','c','x'].includes(event.key.toLowerCase()))return;
  if(event.target instanceof Element&&event.target.closest('input,textarea,select,[contenteditable="true"]'))return;
  event.preventDefault();
});
document.addEventListener('copy',event=>{
  if(page!=='study'||event.target instanceof Element&&event.target.closest('input,textarea,select,[contenteditable="true"]'))return;
  event.preventDefault();
});
app.addEventListener('submit',event=>{if(event.target.id==='dynamic-form')event.preventDefault();});
app.addEventListener('click',event=>{
  if(event.target.matches('[data-bulk-team]')){const id=event.target.dataset.bulkTeam;if(event.target.checked)bulkSelected.add(id);else bulkSelected.delete(id);const b=app.querySelector('[data-action="bulk-delete"]');if(b)b.textContent='選んだチームを消す（'+bulkSelected.size+'）';return;}
  const node=event.target.closest('[data-action]');
  if(!node)return;
  if(node.disabled)return;
  const {action,value}=node.dataset;
  const team=teamById(g,value);
  const m=member();
  if(action==='submit-answer') return;
  if(action==='start'){
    startGame(false);
  } else if(action==='new-game'){
    if(localStorage.getItem(saveKey)!==null)modal('<div class="reveal"><h2>はじめから遊ぶ？</h2><p>ぼうけん、なかま、学習のきろくが消えるよ。</p><div class="actions">'+button('データをとっておく','export')+button('キャンセル','close')+button('消して始める','overwrite','','primary')+'</div></div>');
    else startGame(true);
  } else if(action==='overwrite'){
    resetGame(true);
  } else if(action==='nav'){
    if(value==='study'&&page!=='study') {question=null;feedback=null;}
    go(value);
  } else if(action==='close') app.querySelector('dialog')?.close();
  else if(action==='quick'||action==='dispatch')fight(value||g.active);
  else if(action==='enemy-info')showEnemyInfo(value);
  else if(action==='enemy')fight(g.active,value);
  else if(action==='set-target'){
    g.expedition.selected=value;save();go('adventure');say('てきをえらんだよ！');
  } else if(action==='next-stage'){
    beginExpedition(g,Number(app.querySelector('#stage')?.value)||g.frontier);save();go('adventure');
  } else if(action==='end-turn'||action==='result-turn'){
    if(!endTurn(g)){say('たたかったら次のターンへいけるよ。');return;}
    save();go('adventure');
    say(g.expedition.phase==='active'?'みんながもどってきた！ 体力ももどったよ！':'最後のターンが終わったよ。');
  } else if(action==='retreat'){
    if(confirm('にげる？ ゲットしたものは残るよ。')){retreat(g);save();go('adventure');}
  } else if(action==='speed'){
    g.speed=Number(value);save();arena?.speed(g.speed);
    for(const b of app.querySelectorAll('[data-action="speed"]')) b.classList.toggle('current',b===node);
  } else if(action==='pause'){
    const paused=arena?.pause();
    node.textContent=paused?'▶':'Ⅱ';
    node.setAttribute('aria-label',paused?'つづける':'止める');
    app.querySelector('.battle-playback').textContent=paused?'止まっているよ':'オートバトル中…';
  } else if(action==='status'){
    openStatus(value,node.dataset.teamId?teamById(g,node.dataset.teamId).slots:[value]);
  } else if(action==='status-step'){
    const index=statusOrder.indexOf(uid);
    uid=statusOrder[(index+Number(value)+statusOrder.length)%statusOrder.length];
    showStatus(value);
  }
  else if(action==='pick-member'){
    const [teamId,slot]=value.split(':');openTeamPicker(teamId,Number(slot));
  }
  else if(action==='auto-team'||action==='clear-team'){
    if(action==='auto-team')autoTeam(g,value);else team.slots.fill(null);
    save();go('teams');
  } else if(action==='auto-gear'||action==='clear-gear'){
    if(action==='auto-gear')autoEquip(g,uid);else m.gear={};
    save();showStatus();
  }
  else if(action==='team-open'){
    openTeam=openTeam===value?null:value;go('teams');
    const toggle=app.querySelector('.team-heading[data-value="'+value+'"]');
    toggle?.focus({preventScroll:true});
    if(openTeam){
      const list=app.querySelector('.team-scroll'),details=document.getElementById('details-'+value);
      const frame=list.getBoundingClientRect();
      if(details.getBoundingClientRect().bottom>frame.bottom)list.scrollTop+=toggle.getBoundingClientRect().top-frame.top-2;
    }
  }
  else if(action==='auto-add'){
    const {team:added,issue}=addUnassignedTeam(g);
    if(issue){say(simpleMessage(issue));return;}
    openTeam=null;teamQuery='';save();go('teams');
    app.querySelector('.team-heading[data-value="'+added.id+'"]')?.scrollIntoView({block:'nearest'});
    say(added.name+'がふえたよ！');
  } else if(action==='add-team'||action==='duplicate'){
    if(!addTeam(g,action==='duplicate'?team:null)){say(simpleMessage('チームは50まで作れます。'));return;}
    save();go('teams');
    app.querySelector('.team-heading[data-value="t'+(g.nextTeam-1)+'"]')?.scrollIntoView({block:'nearest'});
  } else if(action==='rename'){
    const name=app.querySelector('#rename').value.trim();
    if(!name){say('チーム名を入れてね。');return;}
    team.name=name;save();go('teams');
  } else if(action==='team-active'){g.active=value;save();go('teams');say('このチームでたたかうよ！');}
  else if(action==='bulk-mode'){bulkMode=!bulkMode;bulkSelected.clear();openTeam=null;go('teams');}
  else if(action==='bulk-all'||action==='bulk-none'){bulkSelected.clear();if(action==='bulk-all')for(const t of g.teams)bulkSelected.add(t.id);go('teams');}
  else if(action==='bulk-delete'){const ids=g.teams.filter(t=>bulkSelected.has(t.id)).map(t=>t.id);if(!ids.length){say('消すチームをえらんでね。');return;}if(confirm(ids.length+'チームを消す？ なかまやそうびは残るよ。'+(ids.length===g.teams.length?' 空のチームを1つ作るよ。':''))){for(const id of ids)deleteTeam(g,id);bulkSelected.clear();bulkMode=false;openTeam=null;save();go('teams');say(ids.length+'チームを消したよ。');}}
  else if(action==='delete'){if(confirm(team.name+'を消す？')){deleteTeam(g,value);if(openTeam===value)openTeam=null;save();go('teams');}}
  else if(action==='book-entry'){
    const b=byId[value];
    const owned=visibleOwner(value);
    if(owned)openStatus(owned,(b.secret?secrets:visibleMonsters()).map(m=>visibleOwner(m.id)));
    else modal('<div class="reveal"><h2>'+escape(g.seen[value]?b.name:'まだ会っていないなかま')+'</h2>'+img(b,g.seen[value]?'':'silhouette')+rarity(b)+'<p>'+(b.dropStage?'ぼうけん '+b.dropStage+' でゲット・なかまをよぶ':starters.includes(b.id)?'はじめのなかま・なかまをよぶ':'なかまをよぶ')+'</p>'+button('とじる','close','','primary')+'</div>');
  } else if(action==='secret-draw'){
    const pool=secretPool(g);
    if(!pool.length||g.secrets.tickets<1||app.querySelector('dialog'))return;
    const next=structuredClone(g);
    const prize=drawSecret(next);
    if(!prize)return;
    try{persist(next);}catch{return say('セーブできないよ。もう一度ためしてね。');}
    g=next;bookQuery='';bookFilter='all';render();
    secretRoulette(prize,pool);
  } else if(action==='summon'){
    const batch=drawBatch(g,value?.replace('10','')||'coin',value?.endsWith('10')?10:1);
    if(!batch.length)return say('コインかチケットがたりないよ。');
    save();render();
    bookQuery='';bookFilter='all';
    roulette(batch,value?.replace('10','')||'coin');
  } else if(action==='favorite'){m.favorite=!m.favorite;save();showStatus();}
  else if(action==='item-pick'){
    const dialog=node.closest('dialog');
    const restore=dialog?.returnFromEquipment??null;
    pickEquipment(value,restore);
  } else if(action==='item-remove'){
    const flow=itemFlow,item=items[flow?.id];
    if(!item||g.members[value]?.gear[item.slot]!==flow.id)return;
    if(!confirm(byId[g.members[value].species].name+'からそうびを外す？'))return;
    if(!equip(g,value,item.slot,null))return;
    save();pickEquipment(flow.id,flow.restore);
  } else if(action==='item-compare'){
    compareEquipment(value);
  } else if(action==='item-equip'){
    const flow=itemFlow;
    if(!flow||!equipmentPreview(g,value,flow.id)||!equip(g,value,items[flow.id].slot,flow.id)){say('ほかのなかまが使っているよ。');return;}
    itemFlow=null;save();
    if(flow.restore)flow.restore();else render();
    say(itemName(items[flow.id])+'をつけたよ！');
  } else if(action==='use-item'){
    chooseItemUser(value);
  } else if(action==='apply-item'){
    const id=node.dataset.item;
    const changed=materialsForUse.some(([key])=>key===id)?upgrade(g,value,id):useConsumable(g,value,id);
    if(!changed){say('いまは使えないよ。');return;}
    save();render();say(byId[g.members[value].species].name+'に使ったよ！');
  } else if(action==='gear-ticket'){
    if(!g.materials.gear){say('学習でそうびチケットをゲット！');return;}
    const choices=rules.gear.map(id=>items[id]);
    const item=choices.find(x=>!g.inventory[x.id])??choices[0];
    g.materials.gear--;recordItem(g,byId);g.inventory[item.id]=(g.inventory[item.id]??0)+1;save();render();
    itemModal(lootCards([item.id])+'<div class="actions">'+button('あとで','close')+'</div>');
  } else if(action==='upgrade'){
    const old=byId[m.species];
    const returnToStatus=Boolean(node.closest('.status-dialog'));
    if(!upgrade(g,uid,value)){say('アイテムとレベルをたしかめてね。');return;}
    save();render();
    if(value==='evolve') modal('<div class="reveal evolution rare"><span class="chapter">進化</span><div class="evolution-art">'+img(old,'before')+img(byId[m.species],'after')+'</div><h2>'+escape(byId[m.species].name)+'へ進化した！</h2>'+button('とじる','close','','primary')+'</div>');
    else if(value==='awaken')modal('<div class="reveal rare"><h2>パワーアップ！</h2>'+img(byId[m.species])+button('とじる','close')+'</div>');
    else {showStatus();say('レベルアップに ＋50');}
    if(returnToStatus&&(value==='evolve'||value==='awaken'))app.querySelector('dialog')?.addEventListener('close',()=>showStatus(),{once:true});
  } else if(action==='material'){
    if(!useConsumable(g,uid,value)){say('いまは使えないよ。');return;}
    save();showStatus();say(itemEffect(items[value]));
  } else if(action==='salvage'){
    if(memberEntries().filter(([,other])=>other.species===m.species).length<2||!confirm('このなかまとおわかれしてアイテムをもらう？'))return;
    if(g.expedition?.used.includes(uid)&&g.expedition.phase==='active'){say('おやすみ中はおわかれできないよ。');return;}
    for(const t of g.teams) t.slots=t.slots.map(x=>x===uid?null:x);
    if(g.lastSortie)g.lastSortie.ids=g.lastSortie.ids.filter(x=>x!==uid);
    if(g.expedition){delete g.expedition.hp[uid];g.expedition.used=g.expedition.used.filter(id=>id!==uid);}
    delete g.members[uid];g.materials.stone+=byId[m.species].rarity;uid=null;save();go('book');
  } else if(action==='study-pick'){openStudyPicker();}
  else if(action==='study-favorite'){if(page==='study'&&member()){member().favorite=!member().favorite;save();render();}}
  else if(action==='question'){if(question&&(!feedback||performance.now()<nextAllowed))return;drawQuestion();render();}
  else if(action==='select-answer'){if(!question||feedback||!question.options||!Object.hasOwn(question.options,value))return;selectedAnswer=Number(value);render();}
  else if(action==='confirm-answer'){if(!question||feedback)return;if(question.options){if(selectedAnswer>=0)answer(question.options[selectedAnswer]);}else if(answerInput.trim()){const v=answerInput.normalize('NFKC').trim();answer(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)?String(Number(v)):v);}}
  else if(action==='hint'){if(!question||feedback)return;hinted=true;render();app.querySelector('.study .hint')?.scrollIntoView({block:'nearest'});}
  else if(action==='export') {
    let raw;
    try{raw=(loadIssue||resumeIssue)?localStorage.getItem(saveKey):JSON.stringify(g,null,2);}
    catch(error){console.error('Lumina save export failed',error);say('セーブを取り出せないよ。ブラウザの保存設定を確認してね。');return;}
    if(raw===null){say('保存されたセーブが見つからないよ。');return;}
    download('lumina-save.json',raw,'application/json');
  } else if(action==='csv') download('lumina-training.csv',csv(g),'text/csv;charset=utf-8');
  else if(action==='reset'&&confirm('なかまと学習のきろくを全部消す？')){
    resetGame(false);
  } else if(action==='reduced'){g.reduced=!g.reduced;save();render();}
});
app.addEventListener('input',event=>{
  if(event.target.matches('#dynamic-form input')){answerInput=event.target.value;const b=app.querySelector('[data-action="confirm-answer"]');if(b)b.disabled=!answerInput.trim();return;}
  const {id,value}=event.target;
  if(id==='team-search'){
    teamQuery=value;const list=app.querySelector('.team-scroll');list.innerHTML=teamRows();list.scrollTop=0;
  }
  if(id==='book-search'){bookQuery=value;app.querySelector('.book-grid').innerHTML=bookRows();app.querySelector('.secret-book').innerHTML=secretBook();}
});
app.addEventListener('change',async event=>{
  const el=event.target,{id,value}=el;
  if(id==='active'){g.active=value;sortieMessage='';save();render();}
  if(id==='team-sort'){g.sort=value;g.teamScroll=0;save();go('teams');}
  if(id==='book-filter'){bookFilter=value;render();}
  if(id==='individual'){statusOrder=statusOrder.map(x=>x===uid?value:x);uid=value;showStatus();}
  if(id==='subject'){category=value;drawQuestion();render();}
  if(el.dataset.equip){
    const slot=el.dataset.equip;
    const before=member().gear[slot];
    if(before&&value&&before!==value&&equipmentPreview(g,uid,value)){
      itemFlow={id:value,restore:showStatus};
      compareEquipment(uid);
    } else {
      if(!equip(g,uid,slot,value))say('ほかのなかまが使っているよ。');
      save();showStatus();
    }
  }
  if(id==='import'&&el.files[0]){
    try {
      const next=prepareExpedition(parseSave(await el.files[0].text()));
      if(confirm('いまのセーブを入れかえる？')){
        persist(next);g=next;loadIssue=false;uid=null;ensureRun();go(g.started?'adventure':'title');say('セーブを読みこんだよ。');
      }
    } catch{say('セーブを読みこめなかったよ。');}
    el.value='';
  }
});
app.addEventListener('scroll',event=>{
  if(event.target.classList?.contains('team-scroll')){g.teamScroll=Math.max(0,Math.round(event.target.scrollTop));save();}
},true);
render();
