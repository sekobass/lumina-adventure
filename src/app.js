import {adventureRules as rules} from './data/gameplay.js?v=0.3';
import {prepareExpedition,encounterIds,encounterNames,encounter,beginExpedition,endTurn,retreat,sortieIssue,planSortie,commitSortie,hpRatio,autoEquip,autoTeam,bossFocus,hasKey,teamReadiness,expeditionGoal,addUnassignedTeam,encounterReward} from './expedition.js?v=0.3';
import {
  art,regions,byId,items,stages,starters,equipment,subjects,elementNames,roleNames,saveKey,newGame,teamById,
  lineup,addTeam,deleteTeam,setSlot,power,rank,stats,nextXp,summon,equip,upgrade,train,retryQuestions,grantXp,linksFor,linkDirections,arrows
} from './game.js?v=0.3';
import {enemiesFor,skillHelp} from './battle.js?v=0.3';
import {questions,generateQuestion} from './data/questions.js?v=0.3';
import {load,persist,parseSave,csv} from './storage.js?v=0.3';
import {mountArena} from './arena.js?v=0.3';

const app=document.querySelector('#app');
const notice=document.querySelector('#notice');
let g,loadIssue=false;
try {g=load();} catch {g=prepareExpedition(newGame());loadIssue=true;}
let statusOrder=[];
let page='title',uid=null,arena,question,feedback,startedAt,hinted=false,category='reading',teamQuery='',bookQuery='',bookFilter='all',noticeTimer;
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const img=(m,cls='')=>'<img class="'+cls+'" src="'+art(m.image)+'" alt="'+escape(m.name)+'">';
const button=(label,action,value='',cls='')=>'<button class="'+cls+'" data-action="'+action+'" data-value="'+escape(value)+'">'+label+'</button>';
const option=(label,value,selected)=>'<option value="'+escape(value)+'"'+(selected?' selected':'')+'>'+escape(label)+'</option>';
const version='v0.3';
const member=()=>g.members[uid];
const memberEntries=()=>Object.entries(g.members);
const gearNames={weapon:'武器',armor:'防具',accessory:'お守り'};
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
  if(g.expedition?.phase==='active'&&g.expedition.used.includes(id))return '出撃済み';
  return hpRatio(g,id)===0?'戦闘不能':'';
}
function readinessTag(teamId){
  const state=teamReadiness(g,teamId);
  return '<small class="readiness '+(state.issue?'unavailable':'')+'">'+state.label+'</small>';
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
    return '<button class="field-enemy '+(selected?'selected':'')+'" aria-pressed="'+selected+'" data-action="enemy" data-value="'+id+'" '+(!active||clear||locked?'disabled':'')+'>'+img(e[0])+'<span class="enemy-type">'+label+'</span><b>'+escape(e[0].name)+(e.length>1?' ＋'+(e.length-1):'')+'</b>'+rankTag(rank(e.reduce((p,m)=>p+power(m.stats),0),true))+'</button>';
  }).join('');
  const team=teamById(g);
  const party=lineup(g);
  const turnReady=active&&run.used.length>0;
  const promptTurn=turnReady&&g.teams.every(t=>sortieIssue(g,t.id));
  const next=run?.phase==='clear'&&floor<g.frontier?'次の階へ':'冒険をはじめる';
  const controls=active?dispatchButton(team.id)+
    (turnReady?button('ターン終了','end-turn','',promptTurn?'primary turn-next':'turn-next'):'<button disabled>ターン終了</button>')+
    button('撤退','retreat'):button(next,'next-stage','','primary')+
    '<label>探索済みの階<select id="stage">'+stages.slice(0,g.frontier).map(s=>option(stageLabel(s),s.number,s.number===g.frontier)).join('')+'</select></label>';
  return '<section class="adventure-v3" style="'+escape(scene(stage.region))+'">'+
    '<header class="field-header"><h1>'+floor+'階 · '+regions[stage.region].name+'</h1><div class="adventure-metrics"><b>残り '+(run?.remaining??'—')+' ターン</b><span>出撃コンボ '+(run?.combo??0)+'</span><span>戦闘力 ＋'+Math.round((run?.combo??0)*rules.comboPower*100)+'%</span><span>EXP ＋'+Math.round((run?.combo??0)*rules.comboXp*100)+'%</span><span>冒険金貨 '+(run?.gold??0)+'</span>'+(bossFocus(g)>0?'<span>対ボス修行 ＋'+Math.round(bossFocus(g)*100)+'%</span>':'')+'</div></header>'+
    '<div class="adventure-field">'+enemyCards+button('魔物情報','enemy-info','','field-info')+'</div>'+
    '<footer class="field-footer"><p class="field-goal" role="status">'+(hasKey(run)?'<span class="key-badge">◆ カギ</span> ':'')+expeditionGoal(g)+'</p>'+
    '<div class="adventure-team"><label>出撃チーム<select id="active">'+g.teams.map(t=>option(t.name,t.id,t.id===g.active)).join('')+'</select></label>'+rankTag(rank(teamScore(team).score,true))+readinessTag(team.id)+
    '<div class="roster-mini">'+party.map(m=>{const state=memberState(m.uid);return '<div class="'+(state?'spent':'')+'">'+img(m)+'<small>'+escape(state||'Lv.'+m.level)+'</small>'+gauge('HP',Math.ceil(m.stats.hp*hpRatio(g,m.uid)),m.stats.hp)+gauge('EXP',g.members[m.uid].xp,nextXp(m.level))+'</div>';}).join('')+'</div></div>'+
    '<div class="actions adventure-actions">'+controls+button('チーム編成','nav','teams')+'</div>'+
    (active?'<small class="turn-help">'+(run.remaining===1?'残り −1 · この冒険を終了':'残り −1 · 出撃制限解除 · HP ＋'+Math.round(rules.recovery*100)+'%')+'</small>':'')+
    '</footer></section>';
}
function showEnemyInfo(){
  const run=g.expedition;
  if(!run)return;
  const stage=encounter(run.floor,run.selected);
  const enemies=enemiesFor(stage);
  const {claimed,xp,gold}=encounterReward(g,stage);
  const rewards=claimed?'報酬受け取り済み':xp+' EXP · 金貨 '+gold+(stage.boss?' · 装備・未所持の仲間の候補':stage.id==='elite'?' · 仲間が加入することがあります':'');
  modal('<section class="monster-info"><div class="screen-heading"><h2>魔物情報</h2>'+button('とじる','close')+'</div>'+
    '<p>'+encounterNames[stage.id]+' '+rankTag(rank(enemies.reduce((sum,m)=>sum+power(m.stats),0),true))+'</p>'+
    '<p>勝利報酬：'+rewards+'</p><p>'+(hasKey(run)?'カギ入手済み':'ボス解放：通常敵か強敵を倒す')+'</p>'+
    enemies.map(m=>'<article>'+img(m)+'<div><b>'+escape(m.name)+'</b> '+rankTag(rank(power(m.stats)))+' · Lv.'+m.level+' · '+elementNames[m.element]+'属性'+
      gauge('HP',Math.ceil(m.stats.hp*(run.foes[stage.id]?.[m.slot]??1)),m.stats.hp)+
      '<p>攻撃 '+m.stats.atk+' · 防御 '+m.stats.def+' · 魔力 '+m.stats.mag+' · 耐性 '+m.stats.res+' · 速度 '+m.stats.spd+'</p><p>スキル：'+escape(m.boss?m.evolutionSkill:m.skill)+'</p></div></article>').join('')+'</section>');
  app.querySelector('dialog').classList.add('monster-dialog');
}
function inventory(){
  const list=Object.entries(g.inventory).map(([id,n])=>'<article class="item-card panel">'+img(items[id])+'<b>'+escape(items[id].name)+'</b><small>×'+n+(items[id].study?' · 修行限定':'')+'</small></article>');
  return '<section class="screen paper"><h1>アイテム</h1><div class="actions"><b>進化素材 '+g.materials.evolve+'</b><b>覚醒素材 '+g.materials.awaken+'</b><b>強化素材 '+g.materials.stone+'</b>'+button('光装備交換券 ×'+g.materials.gear,'gear-ticket')+'</div><div class="book-grid">'+list.join('')+'</div></section>';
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
    const open=g.openTeam===t.id;
    return '<article class="team panel"><div class="team-line"><button class="team-heading" aria-expanded="'+open+'" aria-controls="details-'+t.id+'" data-action="team-open" data-value="'+t.id+'"><span aria-hidden="true">'+(open?'▾':'▸')+'</span><b>'+escape(t.name)+'</b></button><span class="team-thumb">'+party.map(m=>{const state=memberState(m.uid);return '<span class="'+(state?'spent':'')+'" title="'+escape(m.name+' · '+(state||'Lv.'+m.level))+'">'+img(m)+(state?'<i aria-label="'+state+'">•</i>':'')+'</span>';}).join('')+'</span>'+rankTag(rank(score,true))+readinessTag(t.id)+dispatchButton(t.id,'出撃')+'</div>'+(open?teamDetails(t):'')+'</article>';
  }).join('')||'<p>見つかりませんでした。</p>';
}
function teamDetails(t){
  const summary=teamScore(t);
  const issue=sortieIssue(g,t.id);
  return '<div class="team-details" id="details-'+t.id+'"><p>'+rankTag(rank(summary.score,true))+'　戦力 '+summary.score+'　リンク '+summary.links.length+'（攻・魔・防・耐 ＋'+Math.round(summary.links.length*rules.linkPower*100)+'%）　'+escape(issue||'出撃可能')+'</p><div class="actions"><input id="rename" maxlength="24" value="'+escape(t.name)+'" aria-label="チーム名">'+button('チーム保存','rename',t.id)+button('このチームを再編成','auto-team',t.id)+button('編成リセット','clear-team',t.id)+button('複製','duplicate',t.id)+button('削除','delete',t.id)+button('呼び出す','team-active',t.id)+'</div><div class="slots v2-slots">'+t.slots.map((id,i)=>{
    const m=g.members[id];
    const u=summary.party.find(x=>x.uid===id);
    const choices=memberEntries().filter(([other])=>other===id||!t.slots.includes(other));
    return '<div class="slot"><span>'+(i<3?'前衛 ':'後衛 ')+(i%3+1)+'</span>'+(m?'<div class="slot-body '+(memberState(id)?'spent':'')+'">'+img(u)+'<div><b>'+escape(u.name)+'</b> '+rankTag(rank(power(u.stats)))+'<br>Lv.'+m.level+'　'+linkDirections(u).map(d=>arrows[d]).join('')+(u.link?' · リンク':'')+(memberState(id)?' · '+memberState(id):'')+'<br><small>装備 '+Object.keys(m.gear).length+'/3</small>'+gauge('HP',Math.ceil(u.stats.hp*hpRatio(g,id)),u.stats.hp)+gauge('EXP',m.xp,nextXp(m.level))+'<button data-action="status" data-value="'+id+'" data-team-id="'+t.id+'">詳細</button>'+'</div></div>':'<div class="empty-slot">空き</div>')+'<label>変更<select data-team="'+t.id+'" data-slot="'+i+'">'+option('空き','',!id)+choices.map(([u,m])=>option(byId[m.species].name+' Lv.'+m.level+' ('+u+')',u,u===id)).join('')+'</select></label></div>';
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
    return '<button class="book-card '+(g.seen[m.id]?'':'locked')+'" data-action="book-entry" data-value="'+m.id+'">'+img(m)+'<b>'+escape(g.seen[m.id]?m.name:'？？？')+'</b>'+rarity(m)+'<small>'+(id?rank(power(stats(m,g.members[id])))+' · Lv.'+g.members[id].level:m.id.toUpperCase())+'</small></button>';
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
function status(){
  const m=member();if(!m)return book();
  const s=byId[m.species],stat=stats(s,m),p=power(stat);
  const duplicates=memberEntries().filter(([,x])=>x.species===m.species);
  const index=statusOrder.indexOf(uid);
  const arrow=(direction,label,letter)=>'<button data-action="status-step" data-value="'+direction+'" aria-label="'+label+'" '+(statusOrder.length<2?'disabled':'')+'>'+letter+'</button>';
  return '<section class="screen paper status"><div class="status-pager">'+arrow(-1,'前の仲間','←')+'<small>'+(index+1)+' / '+statusOrder.length+'</small>'+arrow(1,'次の仲間','→')+'</div><div class="screen-heading"><div><span class="chapter">'+s.id.toUpperCase()+' · '+elementNames[s.element]+'属性 · '+roleNames[s.role]+'</span><h1>'+escape(s.name)+'</h1>'+rarity(s)+'</div><div class="actions">'+button(m.favorite?'★ お気に入り':'☆ お気に入り','favorite')+button('とじる','close')+'</div></div><div class="status-grid"><div class="portrait panel">'+img(s)+'<strong>Lv.'+m.level+'　'+rank(p)+'</strong>'+gauge('HP',Math.ceil(stat.hp*hpRatio(g,uid)),stat.hp)+'<progress aria-label="経験値" value="'+m.xp+'" max="'+nextXp(m.level)+'"></progress><small>経験値 '+m.xp+' / '+nextXp(m.level)+'</small>'+(duplicates.length>1?'<label>個体<select id="individual">'+duplicates.map(([id,x])=>option(id+'　Lv.'+x.level,id,id===uid)).join('')+'</select></label>':'')+'</div><div class="panel stat-panel"><h2>戦力 '+p+'</h2>'+radar(stat)+'<p>HP '+stat.hp+'・攻撃 '+stat.atk+'・防御 '+stat.def+'・魔力 '+stat.mag+'・速度 '+stat.spd+'</p><h2>スキル</h2><p>'+escape(m.evolved?s.evolutionSkill:s.skill)+'</p><p>'+escape(skillHelp[s.effect]??s.effect)+' · リンク '+linkDirections(s).map(d=>arrows[d]).join('')+'</p></div><div class="panel stat-panel"><h2>装備</h2>'+equipment.map(slot=>'<label>'+gearNames[slot]+(m.gear[slot]?img(items[m.gear[slot]],'gear-icon'):'')+'<select data-equip="'+slot+'">'+option('装備なし','',!m.gear[slot])+Object.entries(g.inventory).filter(([id])=>items[id].slot===slot).map(([id,n])=>option(items[id].name+' ×'+n,id,m.gear[slot]===id)).join('')+'</select></label>').join('')+'<div class="actions">'+button('おまかせ装備','auto-gear')+button('装備全解除','clear-gear')+(g.materials.gear?button('装備交換券を使う','gear-ticket'):'')+'</div><h2>育成</h2><p>'+(s.evolution?'進化：Lv.'+s.evolutionLevel+' ＋ 進化素材':'進化先なし')+'<br>覚醒：Lv.8 ＋ 覚醒素材（'+m.awaken+'/5）</p><div class="actions">'+button('強化 ×'+g.materials.stone,'upgrade','stone')+button('進化 ×'+g.materials.evolve,'upgrade','evolve','primary')+button('覚醒 ×'+g.materials.awaken,'upgrade','awaken')+'</div><div class="actions">'+Object.entries(g.inventory).filter(([id])=>Number(id.slice(1))>60).map(([id,n])=>button(escape(items[id].name)+' ×'+n,'material',id)).join('')+'</div>'+(duplicates.length>1?button('この個体を強化素材に交換','salvage'):'')+'</div></div></section>';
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

function fight(teamId=g.active){
  if(page==='battle')return;
  ensureRun();
  if(g.expedition.phase!=='active')beginExpedition(g);
  const id=g.expedition.selected;
  const issue=sortieIssue(g,teamId,id);
  if(issue){say(issue);return;}
  const plan=planSortie(g,teamId,id,Date.now()>>>0);
  const {stage:s,outcome}=plan;
  const units=[...plan.allies.map(u=>({...u,key:'0-'+u.slot})),...plan.enemies.map(u=>({...u,key:'1-'+u.slot}))];
  g.active=teamId;
  const r=commitSortie(g,plan);
  save();
  go('battle');
  app.querySelector('#main').innerHTML='<section class="battle-screen"><div class="battle-top"><div><span class="chapter">'+(s.boss?'BOSS':'オートバトル')+'</span><h1>'+escape(stageLabel(s))+'</h1></div><details class="battle-log"><summary>戦闘ログ</summary><ol></ol></details></div><div class="battlefield"><div class="battle-message"></div><div class="field-vignette"></div></div><footer class="battle-controls"><strong class="battle-playback" role="status">オートバトル中…</strong><div class="actions speed" aria-label="戦闘速度">'+[1,2,4].map(v=>button('×'+v,'speed',v,g.speed===v?'current':'')).join('')+'<button data-action="pause" aria-label="一時停止">Ⅱ</button>'+button('結果へ','skip')+'</div></footer></section>';
  const finish=()=>{
    arena?.stop();arena=null;
    app.querySelector('.battle-playback').textContent='戦闘終了';
    for(const control of app.querySelectorAll('.battle-controls button'))control.disabled=true;
    const m=r.recruit?byId[g.members[r.recruit].species]:null;
    const rareGear=r.gear&&items[r.gear].rank>=5;
    const heading=r.cleared?'BOSS 撃破！':r.won?'勝利！':'いったん立て直そう';
    const resultDialog=modal('<div class="reveal '+(m?.rarity>=4||r.cleared||rareGear?'rare':'')+'"><span class="chapter">'+heading+'</span><h2>'+(m?escape(m.name)+'が仲間になった！':r.cleared?s.number+'階 CLEAR':r.won?'敵を撃破！':'敵と仲間のHPを引き継ぎます')+'</h2>'+(m?img(m)+rarity(m):'')+'<p>経験値 ＋'+r.xp+'　金貨 ＋'+r.gold+(r.levels?'　Lv.アップ！':'')+'</p>'+(r.key?'<p class="key-badge">◆ カギを手に入れた！ ボス解放</p>':'')+(r.gear?'<p>'+(rareGear?'レア装備！ ':'')+img(items[r.gear],'result-item')+escape(items[r.gear].name)+'を獲得</p>':'')+'<div class="actions">'+(r.cleared?button('次の階へ','next-stage','','primary'):button('冒険を続ける','nav','adventure','primary')+button('ターン終了','result-turn'))+button('チームを変更','nav','teams')+button('修行へ','nav','study')+'</div></div>');
    resultDialog.addEventListener('close',()=>{if(page==='battle'&&!arena)go('adventure');},{once:true});
  };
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
  else if(action==='enemy-info')showEnemyInfo();
  else if(action==='enemy'){
    g.expedition.selected=value;save();render();
  } else if(action==='next-stage'){
    beginExpedition(g,Number(app.querySelector('#stage')?.value)||g.frontier);save();go('adventure');
  } else if(action==='end-turn'||action==='result-turn'){
    if(!endTurn(g)){say('出撃するとターンを終了できます。');return;}
    save();go('adventure');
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
    g.openTeam=g.openTeam===value?null:value;save();go('teams');
    const toggle=app.querySelector('.team-heading[data-value="'+value+'"]');
    toggle?.focus({preventScroll:true});
    if(g.openTeam){
      const list=app.querySelector('.team-scroll'),details=document.getElementById('details-'+value);
      const frame=list.getBoundingClientRect();
      if(details.getBoundingClientRect().bottom>frame.bottom)list.scrollTop+=toggle.getBoundingClientRect().top-frame.top-2;
    }
  }
  else if(action==='auto-add'){
    const {team:added,issue}=addUnassignedTeam(g);
    if(issue){say(issue);return;}
    g.openTeam=null;teamQuery='';save();go('teams');
    app.querySelector('.team-heading[data-value="'+added.id+'"]')?.scrollIntoView({block:'nearest'});
    say(added.name+'を追加しました');
  } else if(action==='add-team'||action==='duplicate'){
    if(!addTeam(g,action==='duplicate'?team:null)){say('チームは50まで作れます。');return;}
    save();go('teams');
    app.querySelector('[aria-expanded="true"]')?.scrollIntoView({block:'nearest'});
  } else if(action==='rename'){
    const name=app.querySelector('#rename').value.trim();
    if(!name){say('チーム名を入力してね。');return;}
    team.name=name;save();go('teams');
  } else if(action==='team-active'){g.active=value;save();go('teams');say('出撃チームに選んだ！');}
  else if(action==='delete'){if(confirm(team.name+'を削除しますか？')){deleteTeam(g,value);save();go('teams');}}
  else if(action==='book-entry'){
    const b=byId[value];
    const owned=visibleOwner(value);
    if(owned)openStatus(owned,visibleMonsters().map(m=>visibleOwner(m.id)));
    else modal('<div class="reveal"><h2>'+escape(g.seen[value]?b.name:'まだ出会っていない仲間')+'</h2>'+img(b,g.seen[value]?'':'silhouette')+rarity(b)+'<p>'+(b.dropStage?'冒険 '+b.dropStage+' の報酬・召喚':'最初の仲間・召喚')+'</p>'+button('とじる','close','','primary')+'</div>');
  } else if(action==='summon'){
    const id=summon(g,value==='ticket'?'ticket':value==='rare');
    if(id){save();acquisition(id);}else say('召喚に必要な金貨や交換券が足りません。');
  } else if(action==='favorite'){m.favorite=!m.favorite;save();showStatus();}
  else if(action==='gear-ticket'){
    if(!g.materials.gear){say('修行の正解報酬で交換券を手に入れよう。');return;}
    const choices=rules.gear.map(id=>items[id]);
    const item=choices.find(x=>!g.inventory[x.id])??choices[0];
    g.materials.gear--;g.inventory[item.id]=(g.inventory[item.id]??0)+1;save();render();modal('<div class="reveal rare"><span class="chapter">修行限定装備</span>'+img(item)+'<h2>'+escape(item.name)+'</h2>'+button('とじる','close','','primary')+'</div>');
  } else if(action==='upgrade'){
    const old=byId[m.species];
    if(!upgrade(g,uid,value)){say('素材やレベルを確認してね。');return;}
    save();render();
    if(value==='evolve') modal('<div class="reveal evolution rare"><span class="chapter">進化</span><div class="evolution-art">'+img(old,'before')+img(byId[m.species],'after')+'</div><h2>'+escape(byId[m.species].name)+'へ進化した！</h2>'+button('とじる','close','','primary')+'</div>');
    else if(value==='awaken')modal('<div class="reveal rare"><h2>覚醒！</h2>'+img(byId[m.species])+button('とじる','close')+'</div>');
    else {showStatus();say('経験値 ＋50');}
  } else if(action==='material'){
    if(!(g.inventory[value]>0)||!Object.hasOwn(items,value))return;
    const item=items[value];
    if(--g.inventory[value]===0)delete g.inventory[value];
    grantXp(m,item.value*5);save();showStatus();say('経験値 ＋'+item.value*5);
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
  if(id==='active'){g.active=value;save();render();}
  if(id==='team-sort'){g.sort=value;g.teamScroll=0;save();go('teams');}
  if(id==='book-filter'){bookFilter=value;render();}
  if(id==='partner'){uid=value;render();}
  if(id==='individual'){statusOrder=statusOrder.map(x=>x===uid?value:x);uid=value;showStatus();}
  if(id==='subject'){category=value;drawQuestion();render();}
  if(el.dataset.team){setSlot(g,el.dataset.team,Number(el.dataset.slot),value);save();go('teams');}
  if(el.dataset.equip){if(!equip(g,uid,el.dataset.equip,value))say('その装備は別の仲間が使っています。');save();showStatus();}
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
