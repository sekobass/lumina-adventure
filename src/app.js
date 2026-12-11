import {skillInformation,skillRole} from './skill-information.js?v=0.5';
import {gearNames,statNames,isGear,itemEffect,equipmentPreview,equipmentCandidates,useConsumable} from './inventory.js?v=0.5';
import {adventureRules as rules} from './data/gameplay.js?v=0.5';
import {prepareExpedition,encounterIds,encounterNames,encounter,beginExpedition,endTurn,retreat,sortieIssue,planSortie,commitSortie,hpRatio,autoEquip,autoTeam,bossFocus,hasKey,teamReadiness,expeditionGoal,addUnassignedTeam,encounterReward,readyTeamCount,sortieGuidance} from './expedition.js?v=0.5';
import {
  art,regions,byId,items,stages,starters,equipment,subjects,elementNames,roleNames,saveKey,newGame,teamById,
  lineup,addTeam,deleteTeam,setSlot,power,rank,stats,nextXp,summon,equip,upgrade,train,retryQuestions,linksFor,linkDirections,arrows
} from './game.js?v=0.5';
import {enemiesFor} from './battle.js?v=0.5';
import {questions,generateQuestion} from './data/questions.js?v=0.5';
import {load,persist,parseSave,csv} from './storage.js?v=0.5';
import {mountArena} from './arena.js?v=0.5';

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
const version='v0.5';
const member=()=>g.members[uid];
const memberEntries=()=>Object.entries(g.members);
const rarity=m=>'<span class="stars" aria-label="レア度 '+m.rarity+'">'+'★'.repeat(m.rarity)+'</span>';
const nav={adventure:'冒険',teams:'チーム',book:'仲間',inventory:'アイテム',summoning:'召喚',study:'修行',parents:'設定'};
const stageLabel=s=>s.number+'．'+regions[s.region].name+(s.boss?'の守護者':'');
const scene=(region='meadow')=>'--scene:url("'+art(regions[region].image)+'")';
function save() {
  if(loadIssue) return;
  try {persist(g);} catch {say('保存できません。保護者画面からバックアップしてください。');}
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
  app.innerHTML='<div class="shell"><header class="top"><button class="brand" data-action="nav" data-value="adventure">✦ <span>ルミナの冒険譚</span></button><div class="wallet"><span>所持金貨 <b>'+g.coins+'</b></span><span>修行 Pt <b>'+g.points+'</b></span></div>'+'</header><main id="main">'+(views[page]?.()??'')+'</main><nav class="nav" aria-label="ゲームメニュー">'+Object.entries(nav).map(([id,label])=>button(label,'nav',id,page===id?'current':'')).join('')+'</nav></div>';
}
function title() {
  return '<main class="title-scene" style="'+escape(scene())+'"><div class="title-copy"><span class="ornament">✧</span><h1>ルミナの<span>冒険譚</span></h1><p>光のかけらと小さな仲間たち</p><div class="actions title-actions">'+button('最初から','new-game','','primary large')+(g.started?button('つづきから','start'):'<button disabled>つづきから</button>')+button('設定','nav','parents')+'</div>'+(loadIssue?'<p>セーブを読み込めません。設定からバックアップを確認できます。</p>':'')+'<small class="version">'+version+'</small></div><div class="title-friends">'+[byId.m002,byId.m001,byId.m003].map(m=>img(m)).join('')+'</div></main>';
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
function dispatchButton(teamId,label='出撃！'){
  const active=g.expedition?.phase==='active';
  const issue=active?sortieIssue(g,teamId):teamReadiness(g,teamId).issue;
  return issue?'<button disabled title="'+escape(issue)+'">'+label+'</button>':button(label,'dispatch',teamId,'primary');
}
function memberState(id){
  const run=g.expedition;
  const used=run?.phase==='active'&&run.used.includes(id);
  const down=hpRatio(g,id)===0;
  if(!used&&!down)return '';
  return [used?'出撃済み':'',down?'戦闘不能':'',used?(run.remaining===1?'ターン終了で遠征終了':'ターン終了で再出撃可能'):''].filter(Boolean).join(' · ');
}
function readinessTag(teamId){
  const state=teamReadiness(g,teamId);
  const run=g.expedition;
  const note=state.used.length?(run.remaining===1?'ターン終了で遠征終了':'ターン終了で再出撃可能'):'';
  return '<small class="readiness '+(state.issue?'unavailable':'')+'">'+state.label+(note?'<span>'+note+'</span>':'')+'</small>';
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
    const label=clear?'CLEAR':locked?'BOSS · 未解放':id==='boss'?'BOSS · 挑戦可能':encounterNames[id]+' · 挑戦可能';
    const name=e[0].name+(e.length>1?' ＋'+(e.length-1):'');
    return '<div class="field-foe '+(locked||clear?'inactive-foe':'')+'"><button class="field-enemy '+(selected?'selected':'')+'" data-action="enemy" data-value="'+id+'" aria-label="'+escape(name+' '+label)+'">'+img(e[0])+'<span class="enemy-type">'+label+'</span><b>'+escape(name)+'</b>'+rankTag(rank(e.reduce((p,m)=>p+power(m.stats),0),true))+'</button>'+
      '<button class="foe-info" data-action="enemy-info" data-value="'+id+'" aria-label="'+escape(name+'の魔物情報')+'">魔物情報</button></div>';
  }).join('');
  const team=teamById(g);
  const party=lineup(g);
  const turnReady=active&&run.used.length>0;
  const available=readyTeamCount(g);
  const promptTurn=turnReady&&!available;
  const next=run?.phase==='clear'&&floor<g.frontier?'次の階へ':'冒険をはじめる';
  const controls=active?(turnReady?button('ターン終了','end-turn','',promptTurn?'primary turn-next':'turn-next'):'<button disabled>ターン終了</button>')+
    button('撤退','retreat'):button(next,'next-stage','','primary')+
    '<label>探索済みの階<select id="stage">'+stages.slice(0,g.frontier).map(s=>option(stageLabel(s),s.number,s.number===g.frontier)).join('')+'</select></label>';
  return '<section class="adventure-v3" style="'+escape(scene(stage.region))+'">'+
    '<header class="field-header"><h1>'+floor+'階 · '+regions[stage.region].name+'</h1><div class="adventure-metrics"><b>残り '+(run?.remaining??'—')+' ターン</b><span>出撃コンボ '+(run?.combo??0)+'</span><span>戦闘力 ＋'+Math.round((run?.combo??0)*rules.comboPower*100)+'%</span><span>EXP ＋'+Math.round((run?.combo??0)*rules.comboXp*100)+'%</span><span>冒険金貨 '+(run?.gold??0)+'</span>'+(bossFocus(g)>0?'<span>対ボス修行 ＋'+Math.round(bossFocus(g)*100)+'%</span>':'')+'</div></header>'+
    '<div class="adventure-field">'+enemyCards+'</div>'+
    '<footer class="field-footer"><p class="field-goal" role="status">'+(hasKey(run)?'<span class="key-badge">◆ カギ</span> ':'')+expeditionGoal(g)+'</p>'+(sortieMessage?'<p class="sortie-message" role="alert">'+escape(sortieMessage)+'</p>':'')+
    '<div class="adventure-team"><label>選択中の出撃チーム<select id="active">'+g.teams.map(t=>option(t.name,t.id,t.id===g.active)).join('')+'</select></label>'+rankTag(rank(teamScore(team).score,true))+readinessTag(team.id)+
    '<div class="roster-mini">'+party.map(m=>{const state=memberState(m.uid);return '<div class="'+(state?'spent':'')+'" title="'+escape(state)+'">'+img(m)+'<small>'+escape(state?(state.includes('戦闘不能')?'戦闘不能':'出撃済み'):'Lv.'+m.level)+'</small>'+gauge('HP',Math.ceil(m.stats.hp*hpRatio(g,m.uid)),m.stats.hp)+gauge('EXP',g.members[m.uid].xp,nextXp(m.level))+'</div>';}).join('')+'</div></div>'+
    '<div class="actions adventure-actions">'+controls+button('チーム編成','nav','teams')+(active?'<b class="ready-count">出撃可能 '+available+'チーム</b>':'')+'</div>'+
    (active?'<small class="turn-help">'+(run.remaining===1?'残りターン −1 · 最終ターンのため遠征終了':'出撃済み解除 · 残りターン −1 · HP '+Math.round(rules.recovery*100)+'%回復')+'</small>':'')+
    '</footer></section>';
}
function showEnemyInfo(id){
  const run=g.expedition;
  if(!run)return;
  const stage=encounter(run.floor,id||run.selected);
  const enemies=enemiesFor(stage);
  const {claimed,xp,gold}=encounterReward(g,stage);
  const rewards=claimed?'報酬受け取り済み':xp+' EXP · 金貨 '+gold+(stage.boss?' · 装備・未所持の仲間の候補':stage.id==='elite'?' · 仲間が加入することがあります':'');
  modal('<section class="monster-info"><div class="screen-heading"><h2>魔物情報</h2>'+button('とじる','close')+'</div>'+
    '<p>'+encounterNames[stage.id]+' '+rankTag(rank(enemies.reduce((sum,m)=>sum+power(m.stats),0),true))+'</p>'+
    '<p>勝利報酬：'+rewards+'</p><p>'+(hasKey(run)?'カギ入手済み':'ボス解放：通常敵か強敵を倒す')+'</p>'+(run.phase==='active'&&!run.wins.includes(stage.id)&&(stage.id!=='boss'||hasKey(run))?button('チーム一覧の出撃先にする','set-target',stage.id):'')+
    enemies.map(m=>'<article>'+img(m)+'<div><b>'+escape(m.name)+'</b> '+rankTag(rank(power(m.stats)))+' · Lv.'+m.level+' · '+elementNames[m.element]+'属性'+
      gauge('HP',Math.ceil(m.stats.hp*(run.foes[stage.id]?.[m.slot]??1)),m.stats.hp)+
      '<p>攻撃 '+m.stats.atk+' · 防御 '+m.stats.def+' · 魔力 '+m.stats.mag+' · 耐性 '+m.stats.res+' · 速度 '+m.stats.spd+'</p><p>スキル：'+escape(m.boss?m.evolutionSkill:m.skill)+'</p></div></article>').join('')+'</section>');
  app.querySelector('dialog').classList.add('monster-dialog');
}
const materialsForUse=[
  ['stone','強化素材','強化に使う'],['evolve','進化素材','進化に使う'],['awaken','覚醒素材','覚醒に使う']
];
function itemCard(item,count,action,label){
  return '<article class="item-card panel">'+img(item)+'<b>'+escape(item.name)+'</b><small>×'+count+' · レア '+item.rank+'</small><small>'+itemEffect(item)+'</small>'+button(label,action,item.id)+'</article>';
}
function inventory(){
  const resources=materialsForUse.map(([id,name,label])=>'<article class="inventory-token panel"><b>'+name+' ×'+g.materials[id]+'</b>'+(g.materials[id]?button(label,'use-item',id):'')+'</article>');
  for(const [id,name,action] of [['gear','光装備交換券','gear-ticket'],['ticket','召喚チケット','summon'],['rare','レア召喚チケット','summon']]){
    resources.push('<article class="inventory-token panel"><b>'+name+' ×'+g.materials[id]+'</b>'+(g.materials[id]?button(id==='gear'?'交換する':'召喚に使う',action,id):'')+'</article>');
  }
  const owned=Object.entries(g.inventory).map(([id,n])=>[items[id],n]);
  const group=(title,gear)=>'<h2>'+title+'</h2><div class="book-grid">'+owned.filter(([item])=>isGear(item)===gear).map(([item,n])=>itemCard(item,n,gear?'item-pick':'use-item',gear?'装備する':'使用する')).join('')+'</div>';
  return '<section class="screen paper inventory-v4"><h1>アイテム</h1><div class="inventory-resources">'+resources.join('')+'</div>'+group('装備',true)+group('消耗品',false)+'</section>';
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
  const rows=candidates.map((c,index)=>'<article class="equip-candidate panel">'+img(c.species)+'<div><b>'+escape(c.species.name)+'</b> Lv.'+c.member.level+' '+(index===0&&c.gain>0?'<small class="recommend">おすすめ</small>':'')+'<p>現在：'+escape(c.current?.name??'装備なし')+'</p><p>'+rankTag(c.from)+' → '+rankTag(c.to)+'　戦力 '+(c.gain>0?'+':'')+c.gain+'</p>'+equipmentDeltas(c)+'</div>'+button('比較する','item-compare',c.uid)+'</article>').join('');
  itemModal('<div class="screen-heading"><h2>装備する仲間を選ぶ</h2>'+button('もどる','close')+'</div><p>'+escape(item.name)+' · '+gearNames[item.slot]+' · '+itemEffect(item)+'</p>'+(rows||'<p>装備できる仲間がいません。使用中の装備は仲間のステータスから解除できます。</p>'),restore);
}
function compareEquipment(uid){
  if(!itemFlow)return;
  const {id,restore}=itemFlow;
  const c=equipmentPreview(g,uid,id);
  if(!c){say('この装備は使用中です。');return;}
  const item=items[id];
  itemModal('<h2>装備前後の比較</h2><div class="equip-head">'+img(c.species)+'<p>'+escape(c.species.name)+' · Lv.'+c.member.level+'<br>'+rankTag(c.from)+' → '+rankTag(c.to)+'</p></div><p>'+escape(c.current?.name??'装備なし')+' → <b>'+escape(item.name)+'</b></p>'+equipmentDeltas(c)+'<div class="actions">'+button(c.current?'装備を交換する':'装備を確定する','item-equip',uid,'primary')+button('対象を選び直す','item-pick',id)+button('あとで','close')+'</div>',restore);
}
function lootCards(ids){
  const cards=ids.map(id=>{
    const item=items[id];
    return '<article class="loot-card panel">'+img(item)+'<div><b>'+escape(item.name)+'</b><small>レア '+item.rank+' · '+(gearNames[item.slot]??'消耗品')+'</small><p>'+itemEffect(item)+'</p>'+(isGear(item)?button('装備する','item-pick',id):'')+'</div></article>';
  });
  return '<section class="loot-list"><h2>ITEM GET!</h2>'+(ids.some(id=>isGear(items[id]))?'<p>このアイテムを装備しますか？</p>':'')+cards.join('')+'</section>';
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
  itemModal('<h2>'+escape(material?.[1]??item.name)+'を使う</h2>'+(options.length?options.map(([uid,m])=>'<div class="resource-choice">'+img(byId[m.species])+'<span>'+escape(byId[m.species].name)+' Lv.'+m.level+'</span><button data-action="apply-item" data-value="'+uid+'" data-item="'+id+'">使う</button></div>').join(''):'<p>条件を満たす仲間がいません。</p>')+button('とじる','close'));
}
function summoning(){
  return '<section class="screen summon-screen" style=\''+scene('ruins')+'\'><div class="panel summon-panel"><span class="chapter">光の祭壇</span><h1>仲間を召喚</h1><div class="starter-art">'+[byId.m046,byId.m064,byId.m092].map(m=>img(m)).join('')+'</div><div class="actions">'+button('召喚 · 金貨75','summon','','primary')+button('召喚チケット ×'+g.materials.ticket,'summon','ticket')+button('レア召喚 ×'+g.materials.rare,'summon','rare')+'</div></div></section>';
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
    return '<article class="team panel '+(active?'active-team':'')+'"><div class="team-line" data-action="team-open" data-value="'+t.id+'"><button class="team-heading" aria-expanded="'+open+'" aria-controls="details-'+t.id+'" data-action="team-open" data-value="'+t.id+'"><span aria-hidden="true">'+(open?'▾':'▸')+'</span><b>'+escape(t.name)+'</b>'+(active?'<small class="team-selected">選択中</small>':'')+'</button><span class="team-thumb">'+party.map(m=>{const state=memberState(m.uid);return '<span class="'+(state?'spent':'')+'" title="'+escape(m.name+' · '+(state||'Lv.'+m.level))+'">'+img(m)+(state?'<i aria-label="'+state+'">'+(state.includes('戦闘不能')?'×':'✓')+'</i>':'')+'</span>';}).join('')+'</span>'+rankTag(rank(score,true))+readinessTag(t.id)+dispatchButton(t.id,'出撃')+'</div>'+(open?teamDetails(t):'')+'</article>';
  }).join('')||'<p>見つかりませんでした。</p>';
}
function teamDetails(t){
  const summary=teamScore(t);
  const issue=sortieIssue(g,t.id);
  return '<div class="team-details" id="details-'+t.id+'"><p>'+rankTag(rank(summary.score,true))+'　戦力 '+summary.score+'　リンク '+summary.links.length+'（攻・魔・防・耐 ＋'+Math.round(summary.links.length*rules.linkPower*100)+'%）　'+escape(issue||'出撃可能')+'</p><div class="actions"><input id="rename" maxlength="24" value="'+escape(t.name)+'" aria-label="チーム名">'+button('チーム保存','rename',t.id)+button('このチームを再編成','auto-team',t.id)+button('編成リセット','clear-team',t.id)+button('複製','duplicate',t.id)+button('削除','delete',t.id)+button('呼び出す','team-active',t.id)+'</div><div class="slots v2-slots">'+t.slots.map((id,i)=>{
    const m=g.members[id];
    const u=summary.party.find(x=>x.uid===id);
    const choices=memberEntries().filter(([other])=>other===id||!t.slots.includes(other));
    return '<div class="slot"><span>'+(i<3?'前衛 ':'後衛 ')+(i%3+1)+'</span>'+(m?'<div class="slot-body '+(memberState(id)?'spent':'')+'">'+img(u)+'<div><b>'+escape(u.name)+'</b> '+rankTag(rank(power(u.stats)))+' <small class="skill-role">'+skillRole(u)+'</small><br>Lv.'+m.level+'　'+linkDirections(u).map(d=>arrows[d]).join('')+(u.link?' · リンク':'')+(memberState(id)?' · '+memberState(id):'')+'<br><small>装備 '+Object.keys(m.gear).length+'/3</small>'+gauge('HP',Math.ceil(u.stats.hp*hpRatio(g,id)),u.stats.hp)+gauge('EXP',m.xp,nextXp(m.level))+'<button data-action="status" data-value="'+id+'" data-team-id="'+t.id+'">詳細</button>'+'</div></div>':'<div class="empty-slot">空き</div>')+'<label>変更<select data-team="'+t.id+'" data-slot="'+i+'">'+option('空き','',!id)+choices.map(([u,m])=>option(byId[m.species].name+' · '+skillRole(byId[m.species])+' · Lv.'+m.level+' ('+u+')',u,u===id)).join('')+'</select></label></div>';
  }).join('')+'</div></div>';
}
function teams(){
  return '<section class="screen paper teams-v3"><div class="team-toolbar"><h1>チーム <small>'+g.teams.length+' / 50</small></h1><div class="actions">'+button('おまかせでチーム追加','auto-add','','primary')+button('チームを作る','add-team')+'</div><div class="filters"><input id="team-search" aria-label="チームを検索" placeholder="名前・仲間で検索" value="'+escape(teamQuery)+'"><select id="team-sort" aria-label="並べ替え">'+[['name','名前順'],['power','戦力順'],['level','平均レベル順']].map(([v,l])=>option(l,v,g.sort===v)).join('')+'</select></div></div><div class="team-scroll">'+teamRows()+'</div></section>';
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
  return '<section class="screen paper"><div class="screen-heading"><div><span class="chapter">'+Object.keys(g.seen).length+' / 100</span><h1>光の図鑑</h1></div><div class="actions">'+button('召喚 · 金貨75','summon','','primary')+(g.materials.rare?button('レア仲間交換券 ×'+g.materials.rare,'summon','rare'):'')+'</div></div><div class="filters"><input id="book-search" aria-label="図鑑を検索" placeholder="名前・番号で検索" value="'+escape(bookQuery)+'"><select id="book-filter" aria-label="図鑑を絞り込む">'+[['all','すべて'],['owned','発見済み'],['favorite','お気に入り']].map(([v,l])=>option(l,v,bookFilter===v)).join('')+'</select></div><div class="book-grid">'+bookRows()+'</div></section>';
}
function radar(s){
  const values=[s.hp/2,s.atk*1.8,s.def*2.6,s.mag*1.8,s.spd*2.4];
  const point=(i,r)=>[100+Math.sin(i*Math.PI*2/5)*r,91-Math.cos(i*Math.PI*2/5)*r];
  const polygon=r=>values.map((_,i)=>point(i,r).join(',')).join(' ');
  const polygonValues=values.map((v,i)=>point(i,62*Math.min(1,v/120)).join(',')).join(' ');
  const labels=['HP','攻撃','防御','魔力','速度'];
  return '<svg class="radar" viewBox="0 0 200 178" role="img" aria-label="能力レーダーチャート">'+[21,42,62].map(r=>'<polygon points="'+polygon(r)+'" class="radar-grid"/>').join('')+'<polygon points="'+polygonValues+'" class="radar-value"/>'+labels.map((l,i)=>{const [x,y]=point(i,79);return '<text x="'+x+'" y="'+y+'" text-anchor="middle">'+l+'</text>';}).join('')+'</svg>';
}
function skillPanel(skill){
  return '<section class="panel stat-panel skill-panel"><h2>スキル Lv.'+skill.level+'</h2><h3>'+escape(skill.name)+'</h3>'+
    '<p class="skill-chips"><b>'+skill.role+'</b> <span>'+skill.method+'</span></p>'+
    '<div class="skill-values"><div><small>通常スキル</small><strong>'+skill.normal+'</strong></div><div><small>必殺技</small><strong>'+skill.ultimate+'</strong></div></div>'+
    '<p>'+escape(skill.effect)+'</p><p><b>対象</b> '+escape(skill.target)+'</p>'+
    (skill.status?'<p><b>'+escape(skill.status)+'</b>／'+skill.duration+'<br>付与成功率 '+skill.statusChance+'%・必殺技 '+skill.ultimateStatusChance+'%</p>':'')+
    '<section class="skill-trigger"><h4>発動条件</h4><p>通常判定 '+skill.actualChance+'%'+(skill.actualChance!==skill.chance?'（基本 '+skill.chance+'% ＋覚醒）':'（基本）')+'<br>'+
    skill.guarantee+'回目・'+skill.every+'の倍数回は確定<small>眠りで行動できないときは発動しません。</small></p></section>'+
    '<p class="skill-placement"><b>推奨 '+skill.position+'</b> · '+skill.role+'担当</p>'+
    '<details class="skill-details"><summary>効果量・発動の詳細</summary><p>'+escape(skill.activationNote)+'</p>'+
    (skill.duration?'<p>継続 '+escape(skill.duration)+'</p>':'')+
    skill.details.map(text=>'<p>'+escape(text)+'</p>').join('')+'</details></section>';
}
function linkPanel(species){
  const directions=linkDirections(species);
  const labels={up:'上',down:'下',left:'左',right:'右'};
  return '<section class="member-links"><h2>チームリンク</h2><b>'+directions.map(d=>arrows[d]).join(' ')+'</b> '+directions.map(d=>labels[d]).join('・')+'の仲間とリンク可能</section>';
}
function status(){
  const m=member();if(!m)return book();
  const s=byId[m.species],stat=stats(s,m),p=power(stat);
  const duplicates=memberEntries().filter(([,x])=>x.species===m.species);
  const index=statusOrder.indexOf(uid);
  const desktopOpen=matchMedia('(min-width:761px)').matches?' open':'';
  const arrow=(direction,label,letter)=>'<button data-action="status-step" data-value="'+direction+'" aria-label="'+label+'" '+(statusOrder.length<2?'disabled':'')+'>'+letter+'</button>';
  return '<section class="screen paper status"><div class="status-pager">'+arrow(-1,'前の仲間','←')+'<small>'+(index+1)+' / '+statusOrder.length+'</small>'+arrow(1,'次の仲間','→')+'</div><div class="screen-heading"><div><span class="chapter">'+s.id.toUpperCase()+' · '+elementNames[s.element]+'属性 · '+roleNames[s.role]+'</span><h1>'+escape(s.name)+'</h1>'+rarity(s)+'</div><div class="actions">'+button(m.favorite?'★ お気に入り':'☆ お気に入り','favorite')+button('とじる','close')+'</div></div><div class="status-grid"><div class="portrait panel">'+img(s)+'<div class="status-basics"><strong>Lv.'+m.level+'　'+rankTag(rank(p))+'</strong>'+gauge('HP',Math.ceil(stat.hp*hpRatio(g,uid)),stat.hp)+'<progress aria-label="経験値" value="'+m.xp+'" max="'+nextXp(m.level)+'"></progress><small>経験値 '+m.xp+' / '+nextXp(m.level)+'</small></div>'+(duplicates.length>1?'<label class="individual-picker">個体<select id="individual">'+duplicates.map(([id,x])=>option(id+'　Lv.'+x.level,id,id===uid)).join('')+'</select></label>':'')+'<details class="member-abilities"'+desktopOpen+'><summary>能力値とレーダー</summary><div class="combat-basics"><h2>戦力 '+p+'</h2>'+radar(stat)+'<p class="member-values">HP '+stat.hp+'・攻撃 '+stat.atk+'・防御 '+stat.def+'<br>魔力 '+stat.mag+'・耐性 '+stat.res+'・速度 '+stat.spd+'</p></div></details>'+linkPanel(s)+'</div>'+skillPanel(skillInformation(s,m))+'<details class="panel stat-panel member-equipment"'+desktopOpen+'><summary>装備・進化・覚醒</summary><h2>装備</h2>'+equipment.map(slot=>'<label>'+gearNames[slot]+(m.gear[slot]?img(items[m.gear[slot]],'gear-icon'):'')+'<select data-equip="'+slot+'">'+option('装備なし','',!m.gear[slot])+Object.entries(g.inventory).filter(([id])=>items[id].slot===slot).map(([id,n])=>option(items[id].name+' ×'+n,id,m.gear[slot]===id)).join('')+'</select></label>').join('')+'<div class="actions">'+button('おまかせ装備','auto-gear')+button('装備全解除','clear-gear')+(g.materials.gear?button('装備交換券を使う','gear-ticket'):'')+'</div><h2>育成</h2><p>'+(s.evolution?'進化：Lv.'+s.evolutionLevel+' ＋ 進化素材':'進化先なし')+'<br>覚醒：Lv.8 ＋ 覚醒素材（'+m.awaken+'/5）</p><div class="actions">'+button('強化 ×'+g.materials.stone,'upgrade','stone')+button('進化 ×'+g.materials.evolve,'upgrade','evolve','primary')+button('覚醒 ×'+g.materials.awaken,'upgrade','awaken')+'</div><div class="actions">'+Object.entries(g.inventory).filter(([id])=>Number(id.slice(1))>60).map(([id,n])=>button(escape(items[id].name)+' ×'+n,'material',id)).join('')+'</div>'+(duplicates.length>1?button('この個体を強化素材に交換','salvage'):'')+'</details></div></section>';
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
  return '<section class="screen paper study"><div class="screen-heading"><div><span class="chapter">仲間と学ぶ</span><h1>光の修行</h1></div>'+button('冒険へ','nav','adventure')+'</div><div class="study-layout"><aside class="panel study-partner">'+img(m)+'<label>修行する仲間<select id="partner">'+memberEntries().map(([id,x])=>option(byId[x.species].name+' Lv.'+x.level,id,id===uid)).join('')+'</select></label><p>修行するたび、強くなる。キミの知識が、仲間の力になる！</p><small>新しい問題の正解で '+rules.trainingXp+' XPから。初正解の累計で召喚・光装備・進化素材。復習は5 XP。</small></aside><div class="panel question"><label>分野<select id="subject">'+[...Object.entries(subjects),['dynamic','動的計算'],['retry','まちがえた問題']].map(([id,l])=>option(l,id,category===id)).join('')+'</select></label>'+(question?'<div class="question-body">'+(question.passage?'<h2>'+escape(question.title)+'</h2><p class="passage">'+escape(question.passage)+'</p>':'')+'<h2>'+escape(question.text)+'</h2>'+(feedback?'<div class="feedback"><b>'+(feedback.correct?'正解！　+'+feedback.xp+' XP'+(feedback.repeat?' · 復習':'　+3 Pt'):'答え：'+escape(question.answer))+'</b><p>'+escape(question.explanation)+'</p>'+(feedback.levels?'<p>レベルアップ！　戦力 ＋'+feedback.delta+'</p>':'')+(feedback.promotion?'<p class="promotion">ランクアップ '+feedback.promotion+'</p>':'')+(feedback.reward?'<p>獲得：'+feedback.reward+'</p>':'')+(byId[member().species].evolution&&member().level>=byId[member().species].evolutionLevel?'<p>進化に必要なレベルに到達！</p>':'')+button('次の問題','question','','primary')+'</div>':'<div class="answers">'+(question.options?question.options.map((x,i)=>button(escape(x),'answer',i)).join(''):'<form id="dynamic-form"><input name="answer" aria-label="答え" inputmode="decimal" required>'+button('答える','submit-answer','','primary')+'</form>')+'</div><div class="actions">'+button('ヒント','hint')+'</div>'+(hinted?'<p class="hint">'+escape(question.hint)+(question.evidence?'　'+escape(question.evidence):'')+'</p>':''))+'</div>':'<p>'+(category==='retry'?'解き直す問題はありません。':'1問から自由に修行できます。')+'</p>'+(category==='retry'?'':button('問題に挑戦','question','','primary')))+'</div></div></section>';
}
function parents(){
  const rows=Object.entries(subjects).map(([id,name])=>{const h=g.history.filter(x=>x.subject===id);const n=h.filter(x=>x.correct).length;return '<tr><th>'+name+'</th><td>'+h.length+'</td><td>'+(h.length?Math.round(n/h.length*100)+'%':'—')+'</td><td>'+(h.length?(h.reduce((a,x)=>a+x.ms,0)/h.length/1000).toFixed(1)+'秒':'—')+'</td><td>'+h.filter(x=>x.hinted).length+'</td></tr>';});
  const correct=g.history.filter(h=>h.correct).length;
  return '<section class="screen paper parents"><div class="screen-heading"><h1>設定・保護者メニュー <small>'+version+'</small></h1>'+button('タイトルへ','nav','title')+'</div><div class="panel stat-panel"><h2>修行履歴</h2><p>'+g.history.length+' 回回答・'+correct+' 問正解'+(g.history.length?'（'+Math.round(correct/g.history.length*100)+'%）':'')+'</p><table><thead><tr><th>分野</th><th>回答</th><th>正解率</th><th>平均時間</th><th>ヒント</th></tr></thead><tbody>'+rows.join('')+'</tbody></table><div class="actions">'+button('CSVを書き出す','csv')+'</div></div><div class="panel stat-panel"><h2>セーブと表示</h2><p>学習履歴はこのブラウザに保存されます。</p><div class="actions">'+button('JSONを書き出す','export')+'<label class="file-button">JSONを読み込む<input id="import" type="file" accept=".json,application/json"></label>'+button('データをリセット','reset')+button(g.reduced?'動き軽減：オン':'動き軽減：オフ','reduced')+'</div></div></section>';
}
function acquisition(id,source='召喚') {
  const m=byId[g.members[id].species];
  uid=id;
  modal('<div class="reveal summon-reveal '+(m.rarity>=4?'rare':'')+'"><span class="chapter">'+(m.rarity>=4?'特別な光が舞い降りた！':source)+'</span>'+img(m)+'<h2>'+escape(m.name)+'</h2>'+rarity(m)+'<p>仲間になった！</p><div class="actions">'+button('ステータス','status',id,'primary')+button('図鑑へ','close')+'</div></div>');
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
  if(fresh)modal('<div class="reveal starter"><h2>3体の仲間がやってきた！</h2><div class="starter-art">'+starters.map(id=>img(byId[id])).join('')+'</div><div class="actions">'+button('冒険へ出発！','quick','','primary')+button('冒険画面へ','close')+'</div></div>');
}
function resetGame(start){
  const next=prepareExpedition(newGame());
  try {persist(next);} catch {say('データを更新できません。');return;}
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
    if(page==='adventure'){sortieMessage=issue;render();app.querySelector('[data-action="enemy"][data-value="'+id+'"]')?.focus({preventScroll:true});}
    else say(issue);
    return;
  }
  const plan=planSortie(next,teamId,id,Date.now()>>>0);
  const {stage:s,outcome}=plan;
  const units=[...plan.allies.map(u=>({...u,key:'0-'+u.slot})),...plan.enemies.map(u=>({...u,key:'1-'+u.slot}))];
  next.active=teamId;
  const r=commitSortie(next,plan);
  if(!r)return;
  try {persist(next);} catch {say('保存できなかったため出撃を中止しました。');return;}
  g=next;
  go('battle');
  app.querySelector('#main').innerHTML='<section class="battle-screen"><div class="battle-top"><div><span class="chapter">'+(s.boss?'BOSS':'オートバトル')+'</span><h1>'+escape(stageLabel(s))+'</h1></div><details class="battle-log"><summary>戦闘ログ</summary><ol></ol></details></div><div class="battlefield"><div class="battle-message"></div><div class="field-vignette"></div></div><footer class="battle-controls"><strong class="battle-playback" role="status">オートバトル中…</strong><div class="actions speed" aria-label="戦闘速度">'+[1,2,4].map(v=>button('×'+v,'speed',v,g.speed===v?'current':'')).join('')+'<button data-action="pause" aria-label="一時停止">Ⅱ</button>'+button('結果へ','skip')+'</div></footer></section>';
  const finish=()=>{
    arena?.stop();arena=null;
    app.querySelector('.battle-playback').textContent='戦闘終了';
    for(const control of app.querySelectorAll('.battle-controls button'))control.disabled=true;
    showResults();
  };
  function showResults(){
    const m=r.recruit?byId[g.members[r.recruit].species]:null;
    const rareGear=r.gear&&items[r.gear].rank>=5;
    const heading=r.cleared?'BOSS 撃破！':r.won?'勝利！':'いったん立て直そう';
    const resultDialog=modal('<div class="reveal '+(m?.rarity>=4||r.cleared||rareGear?'rare':'')+'"><span class="chapter">'+heading+'</span><h2>'+(m?escape(m.name)+'が仲間になった！':r.cleared?s.number+'階 CLEAR':r.won?'敵を撃破！':'敵と仲間のHPを引き継ぎます')+'</h2>'+(m?img(m)+rarity(m):'')+'<p>経験値 ＋'+r.xp+'　金貨 ＋'+r.gold+(r.levels?'　Lv.アップ！':'')+'</p>'+(r.key?'<p class="key-badge">◆ カギを手に入れた！ ボス解放</p>':'')+(r.loot.length?lootCards(r.loot):'')+(r.gear&&s.number%5===0?'<p>進化素材 ＋1'+(s.number%10===0?' · 覚醒素材 ＋1':'')+'</p>':'')+'<div class="actions">'+(r.loot.some(id=>isGear(items[id]))?button('あとで','nav','adventure'):'')+(r.cleared?button('次の階へ','next-stage','','primary'):button('冒険を続ける','nav','adventure','primary')+button('ターン終了','result-turn'))+button('チームを変更','nav','teams')+button('修行へ','nav','study')+'</div></div>');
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
    if(localStorage.getItem(saveKey)!==null)modal('<div class="reveal"><h2>最初から始めますか？</h2><p>今の冒険、仲間、修行履歴を消去します。</p><div class="actions">'+button('JSONバックアップ','export')+button('キャンセル','close')+button('消去して最初から','overwrite','','primary')+'</div></div>');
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
    g.expedition.selected=value;save();go('adventure');say('チーム一覧の出撃先を設定しました。');
  } else if(action==='next-stage'){
    beginExpedition(g,Number(app.querySelector('#stage')?.value)||g.frontier);save();go('adventure');
  } else if(action==='end-turn'||action==='result-turn'){
    if(!endTurn(g)){say('出撃するとターンを終了できます。');return;}
    save();go('adventure');
    say(g.expedition.phase==='active'?'仲間が再出撃できるよ！ HP40%回復':'最終ターンが終了しました。');
  } else if(action==='retreat'){
    if(confirm('今の冒険から撤退しますか？ 獲得済みの報酬は残ります。')){retreat(g);save();go('adventure');}
  } else if(action==='speed'){
    g.speed=Number(value);save();arena?.speed(g.speed);
    for(const b of app.querySelectorAll('[data-action="speed"]')) b.classList.toggle('current',b===node);
  } else if(action==='pause'){
    const paused=arena?.pause();
    node.textContent=paused?'▶':'Ⅱ';
    node.setAttribute('aria-label',paused?'再開':'一時停止');
    app.querySelector('.battle-playback').textContent=paused?'一時停止中':'オートバトル中…';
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
    if(issue){say(issue);return;}
    openTeam=null;teamQuery='';save();go('teams');
    app.querySelector('.team-heading[data-value="'+added.id+'"]')?.scrollIntoView({block:'nearest'});
    say(added.name+'を追加しました');
  } else if(action==='add-team'||action==='duplicate'){
    if(!addTeam(g,action==='duplicate'?team:null)){say('チームは50まで作れます。');return;}
    save();go('teams');
    app.querySelector('.team-heading[data-value="t'+(g.nextTeam-1)+'"]')?.scrollIntoView({block:'nearest'});
  } else if(action==='rename'){
    const name=app.querySelector('#rename').value.trim();
    if(!name){say('チーム名を入力してね。');return;}
    team.name=name;save();go('teams');
  } else if(action==='team-active'){g.active=value;save();go('teams');say('出撃チームに選んだ！');}
  else if(action==='delete'){if(confirm(team.name+'を削除しますか？')){deleteTeam(g,value);if(openTeam===value)openTeam=null;save();go('teams');}}
  else if(action==='book-entry'){
    const b=byId[value];
    const owned=visibleOwner(value);
    if(owned)openStatus(owned,visibleMonsters().map(m=>visibleOwner(m.id)));
    else modal('<div class="reveal"><h2>'+escape(g.seen[value]?b.name:'まだ出会っていない仲間')+'</h2>'+img(b,g.seen[value]?'':'silhouette')+rarity(b)+'<p>'+(b.dropStage?'冒険 '+b.dropStage+' の報酬・召喚':'最初の仲間・召喚')+'</p>'+button('とじる','close','','primary')+'</div>');
  } else if(action==='summon'){
    const id=summon(g,value==='ticket'?'ticket':value==='rare');
    if(id){save();acquisition(id);}else say('召喚に必要な金貨や交換券が足りません。');
  } else if(action==='favorite'){m.favorite=!m.favorite;save();showStatus();}
  else if(action==='item-pick'){
    const dialog=node.closest('dialog');
    const restore=dialog?.returnFromEquipment??null;
    pickEquipment(value,restore);
  } else if(action==='item-compare'){
    compareEquipment(value);
  } else if(action==='item-equip'){
    const flow=itemFlow;
    if(!flow||!equipmentPreview(g,value,flow.id)||!equip(g,value,items[flow.id].slot,flow.id)){say('この装備は使用中です。');return;}
    itemFlow=null;save();
    if(flow.restore)flow.restore();else render();
    say(items[flow.id].name+'を装備しました。');
  } else if(action==='use-item'){
    chooseItemUser(value);
  } else if(action==='apply-item'){
    const id=node.dataset.item;
    const changed=materialsForUse.some(([key])=>key===id)?upgrade(g,value,id):useConsumable(g,value,id);
    if(!changed){say('使える条件を満たしていません。');return;}
    save();render();say(byId[g.members[value].species].name+'に使用しました。');
  } else if(action==='gear-ticket'){
    if(!g.materials.gear){say('修行の正解報酬で交換券を手に入れよう。');return;}
    const choices=rules.gear.map(id=>items[id]);
    const item=choices.find(x=>!g.inventory[x.id])??choices[0];
    g.materials.gear--;g.inventory[item.id]=(g.inventory[item.id]??0)+1;save();render();
    itemModal(lootCards([item.id])+'<div class="actions">'+button('あとで','close')+'</div>');
  } else if(action==='upgrade'){
    const old=byId[m.species];
    const returnToStatus=Boolean(node.closest('.status-dialog'));
    if(!upgrade(g,uid,value)){say('素材やレベルを確認してね。');return;}
    save();render();
    if(value==='evolve') modal('<div class="reveal evolution rare"><span class="chapter">進化</span><div class="evolution-art">'+img(old,'before')+img(byId[m.species],'after')+'</div><h2>'+escape(byId[m.species].name)+'へ進化した！</h2>'+button('とじる','close','','primary')+'</div>');
    else if(value==='awaken')modal('<div class="reveal rare"><h2>覚醒！</h2>'+img(byId[m.species])+button('とじる','close')+'</div>');
    else {showStatus();say('経験値 ＋50');}
    if(returnToStatus&&(value==='evolve'||value==='awaken'))app.querySelector('dialog')?.addEventListener('close',()=>showStatus(),{once:true});
  } else if(action==='material'){
    if(!useConsumable(g,uid,value)){say('使える条件を満たしていません。');return;}
    save();showStatus();say(itemEffect(items[value]));
  } else if(action==='salvage'){
    if(memberEntries().filter(([,other])=>other.species===m.species).length<2||!confirm('この個体を強化素材に交換しますか？'))return;
    if(g.expedition?.used.includes(uid)&&g.expedition.phase==='active'){say('出撃した仲間の交換は次のターンからできます。');return;}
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
  else if(action==='reset'&&confirm('すべての仲間と修行履歴を消しますか？')){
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
      if(!equip(g,uid,slot,value))say('その装備は別の仲間が使っています。');
      save();showStatus();
    }
  }
  if(id==='import'&&el.files[0]){
    try {
      const next=prepareExpedition(parseSave(await el.files[0].text()));
      if(confirm('現在のセーブを読み込んだデータで置き換えますか？')){
        persist(next);g=next;loadIssue=false;uid=null;ensureRun();go(g.started?'adventure':'title');say('セーブを読み込みました。');
      }
    } catch(error){say(error.message);}
    el.value='';
  }
});
app.addEventListener('scroll',event=>{
  if(event.target.classList?.contains('team-scroll')){g.teamScroll=event.target.scrollTop;save();}
},true);
render();
