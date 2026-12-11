import {regionNames,elementLabels,encounterLabels,roleLabels,studyLabels,xpRemaining,simpleSkill,simpleSkillName,simpleMessage,itemName,simpleReward} from './simple-language.js?v=0.6';
import {skillInformation,skillRole} from './skill-information.js?v=0.6';
import {gearNames,statNames,isGear,itemEffect,equipmentPreview,equipmentCandidates,useConsumable} from './inventory.js?v=0.6';
import {adventureRules as rules} from './data/gameplay.js?v=0.6';
import {prepareExpedition,encounterIds,encounter,beginExpedition,endTurn,retreat,sortieIssue,planSortie,commitSortie,hpRatio,autoEquip,autoTeam,bossFocus,hasKey,teamReadiness,expeditionGoal,addUnassignedTeam,encounterReward,readyTeamCount,sortieGuidance} from './expedition.js?v=0.6';
import {
  art,regions,byId,items,stages,starters,equipment,subjects,saveKey,newGame,teamById,
  lineup,addTeam,deleteTeam,setSlot,power,rank,stats,nextXp,summon,equip,upgrade,train,retryQuestions,linksFor,linkDirections,arrows
} from './game.js?v=0.6';
import {enemiesFor} from './battle.js?v=0.6';
import {questions,generateQuestion} from './data/questions.js?v=0.6';
import {load,persist,parseSave,csv} from './storage.js?v=0.6';
import {mountArena} from './arena.js?v=0.6';

const app=document.querySelector('#app');
const notice=document.querySelector('#notice');
let g,loadIssue=false;
try {g=load();} catch {g=prepareExpedition(newGame());loadIssue=true;}
let statusOrder=[],openTeam=null,sortieMessage='',itemFlow=null;
let page='title',uid=null,arena,question,feedback,startedAt,hinted=false,category='reading',teamQuery='',bookQuery='',bookFilter='all',noticeTimer;
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const img=(m,cls='')=>'<img class="'+cls+'" src="'+art(m.image)+'" alt="'+escape(m.name)+'">';
const button=(label,action,value='',cls='')=>'<button class="'+cls+'" data-action="'+action+'" data-value="'+escape(value)+'">'+label+'</button>';
const option=(label,value,selected)=>'<option value="'+escape(value)+'"'+(selected?' selected':'')+'>'+escape(label)+'</option>';
const version='v0.6';
const member=()=>g.members[uid];
const memberEntries=()=>Object.entries(g.members);
const rarity=m=>'<span class="stars" aria-label="レア度 '+m.rarity+'">'+'★'.repeat(m.rarity)+'</span>';
const nav={adventure:'ぼうけん',teams:'チーム',book:'なかま',inventory:'アイテム',summoning:'なかまをよぶ',study:'しゅぎょう',parents:'せってい'};
const stageLabel=s=>s.number+'．'+regionNames[s.region]+(s.boss?'の ボス':'');
const scene=(region='meadow')=>'--scene:url("'+art(regions[region].image)+'")';
function save() {
  if(loadIssue) return;
  try {persist(g);} catch {say('セーブ できないよ。「せってい」で データを とっておこう。');}
}
function say(text) {
  notice.textContent=text;notice.classList.add('show');clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>notice.classList.remove('show'),3200);
}
function go(next) {
  arena?.stop();arena=null;
  if(next==='teams'&&page!=='teams')openTeam=null;
  if(next==='adventure')sortieMessage='';
  page=next;render();
  if(next==='teams') app.querySelector('.team-scroll').scrollTop=g.teamScroll;
}
function render() {
  document.body.classList.toggle('reduced',g.reduced);
  if(page==='title'){app.innerHTML=title();return;}
  const views={teams,adventure,book,study,parents,inventory,summoning};
  app.innerHTML='<div class="shell"><header class="top"><button class="brand" data-action="nav" data-value="adventure">✦ <span>ルミナのぼうけん</span></button><div class="wallet"><span>コイン <b>'+g.coins+'</b></span><span>しゅぎょうポイント <b>'+g.points+'</b></span></div>'+'</header><main id="main">'+(views[page]?.()??'')+'</main><nav class="nav" aria-label="ゲームメニュー">'+Object.entries(nav).map(([id,label])=>button(label,'nav',id,page===id?'current':'')).join('')+'</nav></div>';
}
function title() {
  return '<main class="title-scene" style="'+escape(scene())+'"><div class="title-copy"><span class="ornament">✧</span><h1>ルミナの<span>ぼうけん譚</span></h1><p>ひかりの かけらと 小さな なかまたち</p><div class="actions title-actions">'+button('さいしょから','new-game','','primary large')+(g.started?button('つづきから','start'):'<button disabled>つづきから</button>')+button('せってい','nav','parents')+'</div>'+(loadIssue?'<p>セーブが よめないよ。「せってい」で たしかめてね。</p>':'')+'<small class="version">'+version+'</small></div><div class="title-friends">'+[byId.m002,byId.m001,byId.m003].map(m=>img(m)).join('')+'</div></main>';
}
function ensureRun(){
  if(!g.expedition){beginExpedition(g);save();}
}
function gauge(label,value,max) {
  return '<span class="gauge"><small>'+label+' '+value+'/'+max+'</small><progress aria-label="'+label+'" value="'+value+'" max="'+max+'"></progress></span>';
}
function rankTag(value) {
  return '<b class="rank-tag rank-'+value[0]+'">'+value+'</b>';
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
  return [used?'おやすみ中':'',down?'たおれた':'',used?(run.remaining===1?'つぎは ぼうけんが おわるよ':'次のターンで たたかえる'):''].filter(Boolean).join(' · ');
}
function readinessTag(teamId){
  const state=teamReadiness(g,teamId);
  const run=g.expedition;
  const note=state.used.length?(run.remaining===1?'つぎは ぼうけんが おわるよ':'次のターンで たたかえる'):'';
  return '<small class="readiness '+(state.issue?'unavailable':'')+'">' +simpleMessage(state.label)+(note?'<span>'+note+'</span>':'')+'</small>';
}
function adventure(){
  const run=g.expedition;
  const floor=run?.floor??g.frontier;
  const stage=stages[floor-1];
  const active=run?.phase==='active';
  const enemyCards=encounterIds.map(id=>{
    const e=enemiesFor(encounter(floor,id));
    const clear=run?.wins.includes(id);
    const locked=id==='boss'&&!hasKey(run);
    const selected=id===run?.selected;
    const label=clear?'CLEAR':locked?'ボス · カギがいる':id==='boss'?'ボス · たたかえる':encounterLabels[id]+' · たたかえる';
    const name=e[0].name+(e.length>1?' ＋'+(e.length-1):'');
    return '<div class="field-foe '+(locked||clear?'inactive-foe':'')+'"><button class="field-enemy '+(selected?'selected':'')+'" data-action="enemy" data-value="'+id+'" aria-label="'+escape(name+' '+label)+'">'+img(e[0])+'<span class="enemy-type">'+label+'</span><b>'+escape(name)+'</b>'+rankTag(rank(e.reduce((p,m)=>p+power(m.stats),0),true))+'</button>'+
      '<button class="foe-info" data-action="enemy-info" data-value="'+id+'" aria-label="'+escape(name+'のてきのつよさ')+'">てきのつよさ</button></div>';
  }).join('');
  const team=teamById(g);
  const party=lineup(g);
  const turnReady=active&&run.used.length>0;
  const available=readyTeamCount(g);
  const promptTurn=turnReady&&!available;
  const next=run?.phase==='clear'&&floor<g.frontier?'次の かいへ':'ぼうけんをはじめる';
  const controls=active?(turnReady?button('次のターンへ','end-turn','',promptTurn?'primary turn-next':'turn-next'):'<button disabled>次のターンへ</button>')+
    button('にげる','retreat'):button(next,'next-stage','','primary')+
    '<label>行った かい<select id="stage">'+stages.slice(0,g.frontier).map(s=>option(stageLabel(s),s.number,s.number===g.frontier)).join('')+'</select></label>';
  return '<section class="adventure-v3" style="'+escape(scene(stage.region))+'">'+
    '<header class="field-header"><h1>'+floor+'かい · '+regionNames[stage.region]+'</h1><div class="adventure-metrics"><b>残り '+(run?.remaining??'—')+' ターン</b><span>コンボ '+(run?.combo??0)+'</span><span>つよさアップ ＋'+Math.round((run?.combo??0)*rules.comboPower*100)+'%</span><span>レベルアップしやすい ＋'+Math.round((run?.combo??0)*rules.comboXp*100)+'%</span><span>ゲットしたコイン '+(run?.gold??0)+'</span>'+(bossFocus(g)>0?'<span>ボスに つよい ＋'+Math.round(bossFocus(g)*100)+'%</span>':'')+'</div></header>'+
    '<div class="adventure-field">'+enemyCards+'</div>'+
    '<footer class="field-footer"><p class="field-goal" role="status">'+(hasKey(run)?'<span class="key-badge">◆ カギ</span> ':'')+simpleMessage(expeditionGoal(g))+'</p>'+(sortieMessage?'<p class="sortie-message" role="alert">'+escape(sortieMessage)+'</p>':'')+
    '<div class="adventure-team"><label>たたかうチーム<select id="active">'+g.teams.map(t=>option(t.name,t.id,t.id===g.active)).join('')+'</select></label>'+rankTag(rank(teamScore(team).score,true))+readinessTag(team.id)+
    '<div class="roster-mini">'+party.map(m=>{const state=memberState(m.uid);return '<div class="'+(state?'spent':'')+'" title="'+escape(state)+'">'+img(m)+'<small>'+escape(state?(state.includes('たおれた')?'たおれた':'おやすみ中'):'Lv.'+m.level)+'</small>'+gauge('たいりょく',Math.ceil(m.stats.hp*hpRatio(g,m.uid)),m.stats.hp)+levelGauge(g.members[m.uid])+'</div>';}).join('')+'</div></div>'+
    '<div class="actions adventure-actions">'+controls+button('チームをつくる','nav','teams')+(active?'<b class="ready-count">たたかえる '+available+'チーム</b>':'')+'</div>'+
    (active?'<small class="turn-help">'+(run.remaining===1?'さいごの ターン。つぎは ぼうけんが おわるよ。':'また たたかえる · ターン −1 · たいりょく '+Math.round(rules.recovery*100)+'% げんきに')+'</small>':'')+
    '</footer></section>';
}
function showEnemyInfo(id){
  const run=g.expedition;
  if(!run)return;
  const stage=encounter(run.floor,id||run.selected);
  const enemies=enemiesFor(stage);
  const {claimed,xp,gold}=encounterReward(g,stage);
  const rewards=claimed?'もう ゲットしたよ':xp+' レベルアップに · コイン '+gold+(stage.boss?' · そうびや なかま':stage.id==='elite'?' · なかまに なることがあるよ':'');
  modal('<section class="monster-info"><div class="screen-heading"><h2>てきのつよさ</h2>'+button('とじる','close')+'</div>'+
    '<p>'+encounterLabels[stage.id]+' '+rankTag(rank(enemies.reduce((sum,m)=>sum+power(m.stats),0),true))+'</p>'+
    '<p>もらえるもの '+rewards+'</p><p>'+(hasKey(run)?'カギを もっているよ':'てきを たおすと カギを ゲット！')+'</p>'+(run.phase==='active'&&!run.wins.includes(stage.id)&&(stage.id!=='boss'||hasKey(run))?button('チームの てきに えらぶ','set-target',stage.id):'')+
    enemies.map(m=>'<article>'+img(m)+'<div><b>'+escape(m.name)+'</b> '+rankTag(rank(power(m.stats)))+' · Lv.'+m.level+' · '+elementLabels[m.element]+''+
      gauge('たいりょく',Math.ceil(m.stats.hp*(run.foes[stage.id]?.[m.slot]??1)),m.stats.hp)+
      '<p>こうげき '+m.stats.atk+' · まもり '+m.stats.def+' · まほう '+m.stats.mag+' · まほうへの まもり '+m.stats.res+' · すばやさ '+m.stats.spd+'</p><p>わざ：'+escape(simpleSkillName(m.boss?m.evolutionSkill:m.skill))+'</p></div></article>').join('')+'</section>');
  app.querySelector('dialog').classList.add('monster-dialog');
}
const materialsForUse=[
  ['stone','つよくする アイテム','つよくする'],['evolve','しんかアイテム','しんかに つかう'],['awaken','パワーアップアイテム','パワーアップに つかう']
];
function itemCard(item,count,action,label){
  return '<article class="item-card panel">'+img(item)+'<b>'+escape(itemName(item))+'</b><small>×'+count+' · レア '+item.rank+'</small><small>'+itemEffect(item)+'</small>'+button(label,action,item.id)+'</article>';
}
function inventory(){
  const resources=materialsForUse.map(([id,name,label])=>'<article class="inventory-token panel"><b>'+name+' ×'+g.materials[id]+'</b>'+(g.materials[id]?button(label,'use-item',id):'')+'</article>');
  for(const [id,name,action] of [['gear','ひかりの そうびチケット','gear-ticket'],['ticket','なかまチケット','summon'],['rare','レアなかまチケット','summon']]){
    resources.push('<article class="inventory-token panel"><b>'+name+' ×'+g.materials[id]+'</b>'+(g.materials[id]?button(id==='gear'?'こうかんする':'なかまを よぶ',action,id):'')+'</article>');
  }
  const owned=Object.entries(g.inventory).map(([id,n])=>[items[id],n]);
  const group=(title,gear)=>'<h2>'+title+'</h2><div class="book-grid">'+owned.filter(([item])=>isGear(item)===gear).map(([item,n])=>itemCard(item,n,gear?'item-pick':'use-item',gear?'そうびする':'つかう')).join('')+'</div>';
  return '<section class="screen paper inventory-v4"><h1>アイテム</h1><div class="inventory-resources">'+resources.join('')+'</div>'+group('そうび',true)+group('つかうもの',false)+'</section>';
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
function pickEquipment(id,restore){
  const item=items[id];
  if(!isGear(item))return;
  itemFlow={id,restore};
  const candidates=equipmentCandidates(g,id);
  const rows=candidates.map((c,index)=>'<article class="equip-candidate panel">'+img(c.species)+'<div><b>'+escape(c.species.name)+'</b> Lv.'+c.member.level+' '+(index===0&&c.gain>0?'<small class="recommend">おすすめ</small>':'')+'<p>いまの そうび '+escape(c.current?itemName(c.current):'なし')+'</p><p>'+rankTag(c.from)+' → '+rankTag(c.to)+'　つよさ '+(c.gain>0?'+':'')+c.gain+'</p>'+equipmentDeltas(c)+'</div>'+button('くらべる','item-compare',c.uid)+'</article>').join('');
  itemModal('<div class="screen-heading"><h2>だれが そうびする？</h2>'+button('もどる','close')+'</div><p>'+escape(itemName(item))+' · '+gearNames[item.slot]+' · '+itemEffect(item)+'</p>'+(rows||'<p>そうびできる なかまが いないよ。なかまの ページで そうびを はずせるよ。</p>'),restore);
}
function compareEquipment(uid){
  if(!itemFlow)return;
  const {id,restore}=itemFlow;
  const c=equipmentPreview(g,uid,id);
  if(!c){say('ほかの なかまが つかっているよ。');return;}
  const item=items[id];
  itemModal('<h2>そうびを くらべる</h2><div class="equip-head">'+img(c.species)+'<p>'+escape(c.species.name)+' · Lv.'+c.member.level+'<br>'+rankTag(c.from)+' → '+rankTag(c.to)+'</p></div><p>'+escape(c.current?itemName(c.current):'なし')+' → <b>'+escape(itemName(item))+'</b></p>'+equipmentDeltas(c)+'<div class="actions">'+button(c.current?'そうびを かえる':'これを そうびする','item-equip',uid,'primary')+button('なかまを えらびなおす','item-pick',id)+button('あとで','close')+'</div>',restore);
}
function lootCards(ids){
  const cards=ids.map(id=>{
    const item=items[id];
    return '<article class="loot-card panel">'+img(item)+'<div><b>'+escape(itemName(item))+'</b><small>レア '+item.rank+' · '+(gearNames[item.slot]??'つかうもの')+'</small><p>'+itemEffect(item)+'</p>'+(isGear(item)?button('そうびする','item-pick',id):'')+'</div></article>';
  });
  return '<section class="loot-list"><h2>アイテム ゲット！</h2>'+(ids.some(id=>isGear(items[id]))?'<p>そうびする？</p>':'')+cards.join('')+'</section>';
}
function chooseItemUser(id){
  const material=materialsForUse.find(([key])=>key===id);
  const item=items[id];
  if(!material&&(!item||isGear(item)||!g.inventory[id]))return;
  const options=memberEntries().filter(([,m])=>{
    if(id==='evolve')return byId[m.species].evolution&&m.level>=byId[m.species].evolutionLevel;
    if(id==='awaken')return m.level>=8&&m.awaken<5;
    return m.level<999;
  });
  itemModal('<h2>'+escape(material?.[1]??itemName(item))+'をつかう</h2>'+(options.length?options.map(([uid,m])=>'<div class="resource-choice">'+img(byId[m.species])+'<span>'+escape(byId[m.species].name)+' Lv.'+m.level+'</span><button data-action="apply-item" data-value="'+uid+'" data-item="'+id+'">つかう</button></div>').join(''):'<p>つかえる なかまが いないよ。</p>')+button('とじる','close'));
}
function summoning(){
  return '<section class="screen summon-screen" style=\''+scene('ruins')+'\'><div class="panel summon-panel"><span class="chapter">ひかりの ひろば</span><h1>なかまをなかまをよぶ</h1><div class="starter-art">'+[byId.m046,byId.m064,byId.m092].map(m=>img(m)).join('')+'</div><div class="actions">'+button('なかまをよぶ · コイン75','summon','','primary')+button('なかまチケット ×'+g.materials.ticket,'summon','ticket')+button('レアなかまをよぶ ×'+g.materials.rare,'summon','rare')+'</div></div></section>';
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
    return '<article class="team panel '+(active?'active-team':'')+'"><div class="team-line" data-action="team-open" data-value="'+t.id+'"><button class="team-heading" aria-expanded="'+open+'" aria-controls="details-'+t.id+'" data-action="team-open" data-value="'+t.id+'"><span aria-hidden="true">'+(open?'▾':'▸')+'</span><b>'+escape(t.name)+'</b>'+(active?'<small class="team-selected">えらんだ</small>':'')+'</button><span class="team-thumb">'+party.map(m=>{const state=memberState(m.uid);return '<span class="'+(state?'spent':'')+'" title="'+escape(m.name+' · '+(state||'Lv.'+m.level))+'">'+img(m)+(state?'<i aria-label="'+state+'">'+(state.includes('たおれた')?'×':'✓')+'</i>':'')+'</span>';}).join('')+'</span>'+rankTag(rank(score,true))+readinessTag(t.id)+dispatchButton(t.id,'たたかう')+'</div>'+(open?teamDetails(t):'')+'</article>';
  }).join('')||'<p>見つからなかったよ。</p>';
}
function teamDetails(t){
  const summary=teamScore(t);
  const issue=sortieIssue(g,t.id);
  return '<div class="team-details" id="details-'+t.id+'"><p>'+rankTag(rank(summary.score,true))+'　つよさ '+summary.score+'　リンク '+summary.links.length+'（つよさ ＋'+Math.round(summary.links.length*rules.linkPower*100)+'%）　'+escape(simpleMessage(issue||'たたかえる'))+'</p><div class="actions"><input id="rename" maxlength="24" value="'+escape(t.name)+'" aria-label="チームの 名前">'+button('チームをほぞん','rename',t.id)+button('なかまをえらびなおす','auto-team',t.id)+button('なかまをはずす','clear-team',t.id)+button('チームをコピー','duplicate',t.id)+button('チームをけす','delete',t.id)+button('このチームに する','team-active',t.id)+'</div><div class="slots v2-slots">'+t.slots.map((id,i)=>{
    const m=g.members[id];
    const u=summary.party.find(x=>x.uid===id);
    const choices=memberEntries().filter(([other])=>other===id||!t.slots.includes(other));
    return '<div class="slot"><span>'+(i<3?'まえ ':'うしろ ')+(i%3+1)+'</span>'+(m?'<div class="slot-body '+(memberState(id)?'spent':'')+'">'+img(u)+'<div><b>'+escape(u.name)+'</b> '+rankTag(rank(power(u.stats)))+' <small class="skill-role">'+roleLabels[skillRole(u)]+'</small><br>Lv.'+m.level+'　'+linkDirections(u).map(d=>arrows[d]).join('')+(u.link?' · リンク':'')+(memberState(id)?' · '+memberState(id):'')+'<br><small>そうび '+Object.keys(m.gear).length+'/3</small>'+gauge('たいりょく',Math.ceil(u.stats.hp*hpRatio(g,id)),u.stats.hp)+levelGauge(m)+'<button data-action="status" data-value="'+id+'" data-team-id="'+t.id+'">くわしく見る</button>'+'</div></div>':'<div class="empty-slot">あき</div>')+'<label>なかまをかえる<select data-team="'+t.id+'" data-slot="'+i+'">'+option('あき','',!id)+choices.map(([u,m])=>option(byId[m.species].name+' · '+roleLabels[skillRole(byId[m.species])]+' · Lv.'+m.level+' ('+u+')',u,u===id)).join('')+'</select></label></div>';
  }).join('')+'</div></div>';
}
function teams(){
  return '<section class="screen paper teams-v3"><div class="team-toolbar"><h1>チーム <small>'+g.teams.length+' / 50</small></h1><div class="actions">'+button('おまかせでチームをつくる','auto-add','','primary')+button('チームをつくる','add-team')+'</div><div class="filters"><input id="team-search" aria-label="チームを さがす" placeholder="名前・なかまを さがす" value="'+escape(teamQuery)+'"><select id="team-sort" aria-label="ならびかえ">'+[['name','名前の じゅん'],['power','つよさの じゅん'],['level','レベルの じゅん']].map(([v,l])=>option(l,v,g.sort===v)).join('')+'</select></div></div><div class="team-scroll">'+teamRows()+'</div></section>';
}
function visibleMonsters(){
  return Object.values(byId).filter(m=>{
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
  return '<section class="screen paper"><div class="screen-heading"><div><span class="chapter">'+Object.keys(g.seen).length+' / 100</span><h1>ずかん</h1></div><div class="actions">'+button('なかまをよぶ · コイン75','summon','','primary')+(g.materials.rare?button('レアなかま チケット ×'+g.materials.rare,'summon','rare'):'')+'</div></div><div class="filters"><input id="book-search" aria-label="ずかんで さがす" placeholder="名前・ばんごうで さがす" value="'+escape(bookQuery)+'"><select id="book-filter" aria-label="ずかんで えらぶ">'+[['all','すべて'],['owned','見つけた'],['favorite','お気に入り']].map(([v,l])=>option(l,v,bookFilter===v)).join('')+'</select></div><div class="book-grid">'+bookRows()+'</div></section>';
}
function radar(s){
  const values=[s.hp/2,s.atk*1.8,s.def*2.6,s.mag*1.8,s.spd*2.4];
  const point=(i,r)=>[100+Math.sin(i*Math.PI*2/5)*r,91-Math.cos(i*Math.PI*2/5)*r];
  const polygon=r=>values.map((_,i)=>point(i,r).join(',')).join(' ');
  const polygonValues=values.map((v,i)=>point(i,62*Math.min(1,v/120)).join(',')).join(' ');
  const labels=['たいりょく','こうげき','まもり','まほう','すばやさ'];
  return '<svg class="radar" viewBox="0 0 200 178" role="img" aria-label="つよさの グラフ">'+[21,42,62].map(r=>'<polygon points="'+polygon(r)+'" class="radar-grid"/>').join('')+'<polygon points="'+polygonValues+'" class="radar-value"/>'+labels.map((l,i)=>{const [x,y]=point(i,79);return '<text x="'+x+'" y="'+y+'" text-anchor="middle">'+l+'</text>';}).join('')+'</svg>';
}
function skillPanel(species,skill){
  const simple=simpleSkill(species,skill);
  return '<section class="panel stat-panel skill-panel"><h2>わざ</h2><h3>'+escape(simple.name)+'</h3><p class="skill-effect">'+simple.effect+'</p>'+
    '<div class="skill-values"><div><small>'+simple.label+'</small><strong>'+simple.normal+'</strong></div><div><small>ひっさつわざ</small><strong>'+simple.ultimate+'</strong></div></div>'+
    (simple.hint?'<p>'+simple.hint+'</p>':'')+
    '<p class="skill-placement"><b>'+simple.position+'が おすすめ</b></p><p>たたかうと じどうで わざが出るよ。</p>'+
    '<details class="skill-details"><summary>くわしく見る</summary><p>スキル Lv.'+skill.level+' · '+skill.role+'</p><p>'+escape(skill.effect)+'</p><p>対象 '+escape(skill.target)+'</p>'+
    '<p>通常 '+escape(skill.normal)+' ／ 必殺技 '+escape(skill.ultimate)+'</p>'+
    '<p>通常判定 '+skill.actualChance+'%（基本 '+skill.chance+'%）</p><p>'+escape(skill.activationNote)+'</p>'+
    (skill.status?'<p>'+escape(skill.status)+' ／ 付与成功率 '+skill.statusChance+'%・必殺技 '+skill.ultimateStatusChance+'%</p>':'')+
    (skill.duration?'<p>継続 '+escape(skill.duration)+'</p>':'')+skill.details.map(text=>'<p>'+escape(text)+'</p>').join('')+'</details></section>';
}
function levelGauge(m){
  const label=m.level>=999?'さいこうレベル':'レベルアップまで あと'+xpRemaining(m);
  return '<span class="gauge level-gauge"><small>'+label+'</small><progress aria-label="'+label+'" value="'+(m.level>=999?1:m.xp)+'" max="'+(m.level>=999?1:nextXp(m.level))+'"></progress></span>';
}
function linkPanel(species){
  const directions=linkDirections(species);
  const labels={up:'うえ',down:'した',left:'ひだり',right:'みぎ'};
  return '<section class="member-links"><h2>チームリンク</h2><b>'+directions.map(d=>arrows[d]).join(' ')+'</b> '+directions.map(d=>labels[d]).join('・')+'の なかまと リンク</section>';
}
function status(){
  const m=member();if(!m)return book();
  const s=byId[m.species],stat=stats(s,m),p=power(stat);
  const duplicates=memberEntries().filter(([,x])=>x.species===m.species);
  const index=statusOrder.indexOf(uid);
  const desktopOpen=matchMedia('(min-width:761px)').matches?' open':'';
  const arrow=(direction,label,letter)=>'<button data-action="status-step" data-value="'+direction+'" aria-label="'+label+'" '+(statusOrder.length<2?'disabled':'')+'>'+letter+'</button>';
  return '<section class="screen paper status"><div class="status-pager">'+arrow(-1,'まえの なかま','←')+'<small>'+(index+1)+' / '+statusOrder.length+'</small>'+arrow(1,'次の なかま','→')+'</div><div class="screen-heading"><div><span class="chapter">'+s.id.toUpperCase()+' · '+elementLabels[s.element]+' · '+roleLabels[skillRole(s)]+'</span><h1>'+escape(s.name)+'</h1>'+rarity(s)+'</div><div class="actions">'+button(m.favorite?'★ お気に入り':'☆ お気に入り','favorite')+button('とじる','close')+'</div></div><div class="status-grid"><div class="portrait panel">'+img(s)+'<div class="status-basics"><strong>Lv.'+m.level+'　'+rankTag(rank(p))+'</strong>'+gauge('たいりょく',Math.ceil(stat.hp*hpRatio(g,uid)),stat.hp)+levelGauge(m)+'</div>'+(duplicates.length>1?'<label class="individual-picker">なかま<select id="individual">'+duplicates.map(([id,x])=>option(id+'　Lv.'+x.level,id,id===uid)).join('')+'</select></label>':'')+'<details class="member-abilities"'+desktopOpen+'><summary>つよさの グラフ</summary><div class="combat-basics"><h2>つよさ '+p+'</h2>'+radar(stat)+'<dl class="member-values">'+Object.entries(statNames).filter(([key])=>key!=='hp').map(([key,label])=>'<div><dt>'+label+'</dt><dd>'+stat[key]+'</dd></div>').join('')+'</dl></div></details>'+linkPanel(s)+'</div>'+skillPanel(s,skillInformation(s,m))+'<details class="panel stat-panel member-equipment"'+desktopOpen+'><summary>そうび・しんか・パワーアップ</summary><h2>そうび</h2>'+equipment.map(slot=>'<label>'+gearNames[slot]+(m.gear[slot]?img(items[m.gear[slot]],'gear-icon'):'')+'<select data-equip="'+slot+'">'+option('そうびなし','',!m.gear[slot])+Object.entries(g.inventory).filter(([id])=>items[id].slot===slot).map(([id,n])=>option(itemName(items[id])+' ×'+n,id,m.gear[slot]===id)).join('')+'</select></label>').join('')+'<div class="actions">'+button('おまかせそうび','auto-gear')+button('そうびをぜんぶはずす','clear-gear')+(g.materials.gear?button('そうびチケットを つかう','gear-ticket'):'')+'</div><h2>つよくする</h2><p>'+(s.evolution?'しんか：Lv.'+s.evolutionLevel+' ＋ しんかアイテム':'しんかは ないよ')+'<br>パワーアップ：Lv.8 ＋ パワーアップアイテム（'+m.awaken+'/5）</p><div class="actions">'+button('つよくする ×'+g.materials.stone,'upgrade','stone')+button('しんか ×'+g.materials.evolve,'upgrade','evolve','primary')+button('パワーアップ ×'+g.materials.awaken,'upgrade','awaken')+'</div><div class="actions">'+Object.entries(g.inventory).filter(([id])=>Number(id.slice(1))>60).map(([id,n])=>button(escape(itemName(items[id]))+' ×'+n,'material',id)).join('')+'</div>'+(duplicates.length>1?button('おわかれして アイテムを もらう','salvage'):'')+'</details></div></section>';
}
function drawQuestion(){
  const pool=category==='retry'?retryQuestions(g):questions.filter(q=>q.subject===category);
  if(category==='dynamic') question=generateQuestion(5);
  else {
    const count=g.history.filter(h=>h.subject===category&&h.correct).length;
    const level=Math.min(5,1+Math.floor(count/6));
    const difficulty=pool.filter(q=>q.level<=level);
    const eligible=difficulty.length?difficulty:pool;
    const answered=new Set(g.history.filter(h=>h.correct).map(h=>h.id));
    const fresh=eligible.filter(q=>!answered.has(q.id));
    const selection=fresh.length?fresh:eligible;
    question=selection.length?selection[Math.floor(Math.random()*selection.length)]:null;
    if(question) question={...question,options:question.options?[...question.options]:null};
    for(let i=(question?.options?.length??0)-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [question.options[i],question.options[j]]=[question.options[j],question.options[i]];
    }
  }
  feedback=null;hinted=false;startedAt=performance.now();
}
function study(){
  if(!member()) uid=memberEntries()[0][0];
  const m=byId[member().species];
  return '<section class="screen paper study"><div class="screen-heading"><div><h1>しゅぎょう</h1></div>'+button('ぼうけんへ','nav','adventure')+'</div><div class="study-layout"><aside class="panel study-partner">'+img(m)+'<label>しゅぎょうするなかま<select id="partner">'+memberEntries().map(([id,x])=>option(byId[x.species].name+' Lv.'+x.level,id,id===uid)).join('')+'</select></label><p>とけると なかまが つよくなるよ！</p><small>1もんから できるよ。</small></aside><div class="panel question"><label>もんだいの しゅるい<select id="subject">'+[...Object.entries(studyLabels),['dynamic','けいさん（ランダム）'],['retry','まちがえた もんだい']].map(([id,l])=>option(l,id,category===id)).join('')+'</select></label>'+(question?'<div class="question-body">'+(question.passage?'<h2>'+escape(question.title)+'</h2><p class="passage">'+escape(question.passage)+'</p>':'')+'<h2>'+escape(question.text)+'</h2>'+(feedback?'<div class="feedback"><b>'+(feedback.correct?'せいかい！　+'+feedback.xp+' すすんだ！'+(feedback.repeat?'':'　+3 ポイント'):'こたえ '+escape(question.answer))+'</b><p>'+escape(question.explanation)+'</p>'+(feedback.levels?'<p>レベルアップ！ もっと つよくなった！ ＋'+feedback.delta+'</p>':'')+(feedback.promotion?'<p class="promotion">ランクアップ '+feedback.promotion+'</p>':'')+(feedback.reward?'<p>ゲット！ '+escape(simpleReward(feedback.reward))+'</p>':'')+(byId[member().species].evolution&&member().level>=byId[member().species].evolutionLevel?'<p>しんか できる レベルに なったよ！</p>':'')+button('次の もんだい','question','','primary')+'</div>':'<div class="answers">'+(question.options?question.options.map((x,i)=>button(escape(x),'answer',i)).join(''):'<form id="dynamic-form"><input name="answer" aria-label="こたえ" inputmode="decimal" required>'+button('こたえる','submit-answer','','primary')+'</form>')+'</div><div class="actions">'+button('ヒント','hint')+'</div>'+(hinted?'<p class="hint">'+escape(question.hint)+(question.evidence?'　'+escape(question.evidence):'')+'</p>':''))+'</div>':'<p>'+(category==='retry'?'やりなおす もんだいは ないよ。':'1問から できるよ。')+'</p>'+(category==='retry'?'':button('もんだいを とく','question','','primary')))+'</div></div></section>';
}
function parents(){
  const rows=Object.entries(subjects).map(([id,name])=>{const h=g.history.filter(x=>x.subject===id);const n=h.filter(x=>x.correct).length;return '<tr><th>'+name+'</th><td>'+h.length+'</td><td>'+(h.length?Math.round(n/h.length*100)+'%':'—')+'</td><td>'+(h.length?(h.reduce((a,x)=>a+x.ms,0)/h.length/1000).toFixed(1)+'秒':'—')+'</td><td>'+h.filter(x=>x.hinted).length+'</td></tr>';});
  const correct=g.history.filter(h=>h.correct).length;
  return '<section class="screen paper parents"><div class="screen-heading"><h1>設定・保護者メニュー <small>'+version+'</small></h1>'+button('タイトルへ','nav','title')+'</div><div class="panel stat-panel"><h2>修行履歴</h2><p>'+g.history.length+' 回回答・'+correct+' 問正解'+(g.history.length?'（'+Math.round(correct/g.history.length*100)+'%）':'')+'</p><table><thead><tr><th>分野</th><th>回答</th><th>正解率</th><th>平均時間</th><th>ヒント</th></tr></thead><tbody>'+rows.join('')+'</tbody></table><div class="actions">'+button('CSVを書き出す','csv')+'</div></div><div class="panel stat-panel"><h2>セーブと表示</h2><p>学習履歴はこのブラウザに保存されます。</p><div class="actions">'+button('JSONを書き出す','export')+'<label class="file-button">JSONを読み込む<input id="import" type="file" accept=".json,application/json"></label>'+button('データをリセット','reset')+button(g.reduced?'動き軽減：オン':'動き軽減：オフ','reduced')+'</div></div></section>';
}
function acquisition(id,source='なかまをよぶ') {
  const m=byId[g.members[id].species];
  uid=id;
  modal('<div class="reveal summon-reveal '+(m.rarity>=4?'rare':'')+'"><span class="chapter">'+(m.rarity>=4?'きらきらの ひかり！':source)+'</span>'+img(m)+'<h2>'+escape(m.name)+'</h2>'+rarity(m)+'<p>なかまになった！</p><div class="actions">'+button('なかまを みる','status',id,'primary')+button('ずかんへ','close')+'</div></div>');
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
  g.started=true;ensureRun();save();go('adventure');
  if(fresh)modal('<div class="reveal starter"><h2>なかまが 3たい ふえた！</h2><div class="starter-art">'+starters.map(id=>img(byId[id])).join('')+'</div><div class="actions">'+button('たたかいに いこう！','quick','','primary')+button('ぼうけんへ','close')+'</div></div>');
}
function resetGame(start){
  const next=prepareExpedition(newGame());
  try {persist(next);} catch {say('データを かえられないよ。');return;}
  g=next;uid=null;statusOrder=[];question=null;feedback=null;loadIssue=false;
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
  try {persist(next);} catch {say('セーブ できないよ。たたかうのを やめたよ。');return;}
  g=next;
  go('battle');
  app.querySelector('#main').innerHTML='<section class="battle-screen"><div class="battle-top"><div><span class="chapter">'+(s.boss?'ボス':'じどうで たたかう')+'</span><h1>'+escape(stageLabel(s))+'</h1></div><details class="battle-log"><summary>たたかいの きろく</summary><ol></ol></details></div><div class="battlefield"><div class="battle-message"></div><div class="field-vignette"></div></div><footer class="battle-controls"><strong class="battle-playback" role="status">たたかっているよ…</strong><div class="actions speed" aria-label="たたかう はやさ">'+[1,2,4].map(v=>button('×'+v,'speed',v,g.speed===v?'current':'')).join('')+'<button data-action="pause" aria-label="とめる">Ⅱ</button>'+button('けっかへ','skip')+'</div></footer></section>';
  const finish=()=>{
    arena?.stop();arena=null;
    app.querySelector('.battle-playback').textContent='たたかい おわり';
    for(const control of app.querySelectorAll('.battle-controls button'))control.disabled=true;
    showResults();
  };
  function showResults(){
    const m=r.recruit?byId[g.members[r.recruit].species]:null;
    const rareGear=r.gear&&items[r.gear].rank>=5;
    const heading=r.cleared?'ボスを たおした！':r.won?'かった！':'つぎは がんばろう！';
    const resultDialog=modal('<div class="reveal '+(m?.rarity>=4||r.cleared||rareGear?'rare':'')+'"><span class="chapter">'+heading+'</span><h2>'+(m?escape(m.name)+'が なかまに なった！':r.cleared?s.number+'かい クリア！':r.won?'てきを たおした！':'たいりょくは そのままだよ')+'</h2>'+(m?img(m)+rarity(m):'')+'<p>レベルアップに ＋'+r.xp+'　コイン ＋'+r.gold+(r.levels?'　Lv.アップ！':'')+'</p>'+(r.key?'<p class="key-badge">◆ カギを ゲット！ ボスを たおそう！</p>':'')+(r.loot.length?lootCards(r.loot):'')+(r.gear&&s.number%5===0?'<p>しんかアイテム ＋1'+(s.number%10===0?' · パワーアップアイテム ＋1':'')+'</p>':'')+'<div class="actions">'+(r.loot.some(id=>isGear(items[id]))?button('あとで','nav','adventure'):'')+(r.cleared?button('次の かいへ','next-stage','','primary'):button('ぼうけんを つづける','nav','adventure','primary')+button('次のターンへ','result-turn'))+button('チームを かえる','nav','teams')+button('しゅぎょうへ','nav','study')+'</div></div>');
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
  const before=rank(power(stats(byId[member().species],member())));
  feedback=train(g,uid,question,value,hinted,Math.round(performance.now()-startedAt));
  const after=rank(power(stats(byId[member().species],member())));
  if(before!==after)feedback.promotion=before+' → '+after;
  save();render();
}
app.addEventListener('submit',event=>{
  if(event.target.id!=='dynamic-form') return;
  event.preventDefault();
  const value=new FormData(event.target).get('answer').normalize('NFKC').trim();
  if(value) answer(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)?String(Number(value)):value);
});
app.addEventListener('click',event=>{
  const node=event.target.closest('[data-action]');
  if(!node)return;
  const {action,value}=node.dataset;
  const team=teamById(g,value);
  const m=member();
  if(action==='submit-answer') return;
  if(action==='start'){
    startGame(false);
  } else if(action==='new-game'){
    if(localStorage.getItem(saveKey)!==null)modal('<div class="reveal"><h2>さいしょから はじめる？</h2><p>ぼうけん、なかま、しゅぎょうの きろくが きえるよ。</p><div class="actions">'+button('データを とっておく','export')+button('キャンセル','close')+button('けして はじめる','overwrite','','primary')+'</div></div>');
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
    g.expedition.selected=value;save();go('adventure');say('てきを えらんだよ！');
  } else if(action==='next-stage'){
    beginExpedition(g,Number(app.querySelector('#stage')?.value)||g.frontier);save();go('adventure');
  } else if(action==='end-turn'||action==='result-turn'){
    if(!endTurn(g)){say('たたかったら 次のターンへ いけるよ。');return;}
    save();go('adventure');
    say(g.expedition.phase==='active'?'みんなが もどってきた！ たいりょくも かいふくしたよ！':'さいごの ターンが おわったよ。');
  } else if(action==='retreat'){
    if(confirm('にげる？ ゲットした ものは のこるよ。')){retreat(g);save();go('adventure');}
  } else if(action==='speed'){
    g.speed=Number(value);save();arena?.speed(g.speed);
    for(const b of app.querySelectorAll('[data-action="speed"]')) b.classList.toggle('current',b===node);
  } else if(action==='pause'){
    const paused=arena?.pause();
    node.textContent=paused?'▶':'Ⅱ';
    node.setAttribute('aria-label',paused?'つづける':'とめる');
    app.querySelector('.battle-playback').textContent=paused?'とまっているよ':'たたかっているよ…';
  } else if(action==='status'){
    openStatus(value,node.dataset.teamId?teamById(g,node.dataset.teamId).slots:[value]);
  } else if(action==='status-step'){
    const index=statusOrder.indexOf(uid);
    uid=statusOrder[(index+Number(value)+statusOrder.length)%statusOrder.length];
    showStatus(value);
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
    say(added.name+'が ふえたよ！');
  } else if(action==='add-team'||action==='duplicate'){
    if(!addTeam(g,action==='duplicate'?team:null)){say('チームは50まで作れます。');return;}
    save();go('teams');
    app.querySelector('.team-heading[data-value="t'+(g.nextTeam-1)+'"]')?.scrollIntoView({block:'nearest'});
  } else if(action==='rename'){
    const name=app.querySelector('#rename').value.trim();
    if(!name){say('チームの 名前を いれてね。');return;}
    team.name=name;save();go('teams');
  } else if(action==='team-active'){g.active=value;save();go('teams');say('たたかうチームに選んだ！');}
  else if(action==='delete'){if(confirm(team.name+'をチームを けす？')){deleteTeam(g,value);if(openTeam===value)openTeam=null;save();go('teams');}}
  else if(action==='book-entry'){
    const b=byId[value];
    const owned=visibleOwner(value);
    if(owned)openStatus(owned,visibleMonsters().map(m=>visibleOwner(m.id)));
    else modal('<div class="reveal"><h2>'+escape(g.seen[value]?b.name:'まだ 会っていない なかま')+'</h2>'+img(b,g.seen[value]?'':'silhouette')+rarity(b)+'<p>'+(b.dropStage?'ぼうけん '+b.dropStage+' で ゲット・なかまをよぶ':'はじめの なかま・なかまをよぶ')+'</p>'+button('とじる','close','','primary')+'</div>');
  } else if(action==='summon'){
    const id=summon(g,value==='ticket'?'ticket':value==='rare');
    if(id){save();acquisition(id);}else say('コインか チケットが たりないよ。');
  } else if(action==='favorite'){m.favorite=!m.favorite;save();showStatus();}
  else if(action==='item-pick'){
    const dialog=node.closest('dialog');
    const restore=dialog?.returnFromEquipment??null;
    pickEquipment(value,restore);
  } else if(action==='item-compare'){
    compareEquipment(value);
  } else if(action==='item-equip'){
    const flow=itemFlow;
    if(!flow||!equipmentPreview(g,value,flow.id)||!equip(g,value,items[flow.id].slot,flow.id)){say('ほかの なかまが つかっているよ。');return;}
    itemFlow=null;save();
    if(flow.restore)flow.restore();else render();
    say(itemName(items[flow.id])+'をそうびしました。');
  } else if(action==='use-item'){
    chooseItemUser(value);
  } else if(action==='apply-item'){
    const id=node.dataset.item;
    const changed=materialsForUse.some(([key])=>key===id)?upgrade(g,value,id):useConsumable(g,value,id);
    if(!changed){say('いまは つかえないよ。');return;}
    save();render();say(byId[g.members[value].species].name+'に つかったよ！');
  } else if(action==='gear-ticket'){
    if(!g.materials.gear){say('しゅぎょうで そうびチケットを ゲット！');return;}
    const choices=rules.gear.map(id=>items[id]);
    const item=choices.find(x=>!g.inventory[x.id])??choices[0];
    g.materials.gear--;g.inventory[item.id]=(g.inventory[item.id]??0)+1;save();render();
    itemModal(lootCards([item.id])+'<div class="actions">'+button('あとで','close')+'</div>');
  } else if(action==='upgrade'){
    const old=byId[m.species];
    const returnToStatus=Boolean(node.closest('.status-dialog'));
    if(!upgrade(g,uid,value)){say('アイテムと レベルを たしかめてね。');return;}
    save();render();
    if(value==='evolve') modal('<div class="reveal evolution rare"><span class="chapter">しんか</span><div class="evolution-art">'+img(old,'before')+img(byId[m.species],'after')+'</div><h2>'+escape(byId[m.species].name)+'へしんかした！</h2>'+button('とじる','close','','primary')+'</div>');
    else if(value==='awaken')modal('<div class="reveal rare"><h2>パワーアップ！</h2>'+img(byId[m.species])+button('とじる','close')+'</div>');
    else {showStatus();say('レベルアップに ＋50');}
    if(returnToStatus&&(value==='evolve'||value==='awaken'))app.querySelector('dialog')?.addEventListener('close',()=>showStatus(),{once:true});
  } else if(action==='material'){
    if(!useConsumable(g,uid,value)){say('いまは つかえないよ。');return;}
    save();showStatus();say(itemEffect(items[value]));
  } else if(action==='salvage'){
    if(memberEntries().filter(([,other])=>other.species===m.species).length<2||!confirm('この なかまと おわかれして アイテムを もらう？'))return;
    if(g.expedition?.used.includes(uid)&&g.expedition.phase==='active'){say('おやすみ中は おわかれ できないよ。');return;}
    for(const t of g.teams) t.slots=t.slots.map(x=>x===uid?null:x);
    if(g.lastSortie)g.lastSortie.ids=g.lastSortie.ids.filter(x=>x!==uid);
    if(g.expedition){delete g.expedition.hp[uid];g.expedition.used=g.expedition.used.filter(id=>id!==uid);}
    delete g.members[uid];g.materials.stone+=byId[m.species].rarity;uid=null;save();go('book');
  } else if(action==='question'){drawQuestion();render();}
  else if(action==='answer') answer(question.options[Number(value)]);
  else if(action==='hint'){hinted=true;render();}
  else if(action==='export') {
    const raw=loadIssue?localStorage.getItem(saveKey):JSON.stringify(g,null,2);
    download('lumina-save.json',raw,'application/json');
  } else if(action==='csv') download('lumina-training.csv',csv(g),'text/csv;charset=utf-8');
  else if(action==='reset'&&confirm('なかまと しゅぎょうの きろくを ぜんぶ けす？')){
    resetGame(false);
  } else if(action==='reduced'){g.reduced=!g.reduced;save();render();}
});
app.addEventListener('input',event=>{
  const {id,value}=event.target;
  if(id==='team-search'){
    teamQuery=value;const list=app.querySelector('.team-scroll');list.innerHTML=teamRows();list.scrollTop=0;
  }
  if(id==='book-search'){bookQuery=value;app.querySelector('.book-grid').innerHTML=bookRows();}
});
app.addEventListener('change',async event=>{
  const el=event.target,{id,value}=el;
  if(id==='active'){g.active=value;sortieMessage='';save();render();}
  if(id==='team-sort'){g.sort=value;g.teamScroll=0;save();go('teams');}
  if(id==='book-filter'){bookFilter=value;render();}
  if(id==='partner'){uid=value;render();}
  if(id==='individual'){statusOrder=statusOrder.map(x=>x===uid?value:x);uid=value;showStatus();}
  if(id==='subject'){category=value;drawQuestion();render();}
  if(el.dataset.team){setSlot(g,el.dataset.team,Number(el.dataset.slot),value);save();go('teams');}
  if(el.dataset.equip){
    const slot=el.dataset.equip;
    const before=member().gear[slot];
    if(before&&value&&before!==value&&equipmentPreview(g,uid,value)){
      itemFlow={id:value,restore:showStatus};
      compareEquipment(uid);
    } else {
      if(!equip(g,uid,slot,value))say('ほかの なかまが つかっているよ。');
      save();showStatus();
    }
  }
  if(id==='import'&&el.files[0]){
    try {
      const next=prepareExpedition(parseSave(await el.files[0].text()));
      if(confirm('いまの セーブを 入れかえる？')){
        persist(next);g=next;loadIssue=false;uid=null;ensureRun();go(g.started?'adventure':'title');say('セーブを よみこんだよ。');
      }
    } catch{say('セーブを よみこめなかったよ。');}
    el.value='';
  }
});
app.addEventListener('scroll',event=>{
  if(event.target.classList?.contains('team-scroll')){g.teamScroll=event.target.scrollTop;save();}
},true);
render();
