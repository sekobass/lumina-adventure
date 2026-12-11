import {
  art,regions,byId,items,stages,starters,equipment,subjects,elementNames,roleNames,saveKey,newGame,teamById,
  lineup,addTeam,deleteTeam,setSlot,power,rank,stats,nextXp,resolve,summon,equip,upgrade,train,retryQuestions,grantXp
} from './game.js';
import {battleFor,enemiesFor} from './battle.js';
import {questions,generateQuestion} from './data/questions.js';
import {load,persist,parseSave,csv} from './storage.js';
import {mountArena} from './arena.js';

const app=document.querySelector('#app');
const notice=document.querySelector('#notice');
let g,loadIssue=false;
try {g=load();} catch {g=newGame();loadIssue=true;}
let page='title',uid=null,stageNo=g.unlocked,arena,question,feedback,startedAt,hinted=false,category='reading',teamQuery='',bookQuery='',bookFilter='all',noticeTimer;
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const img=(m,cls='')=>'<img class="'+cls+'" src="'+art(m.image)+'" alt="'+escape(m.name)+'">';
const button=(label,action,value='',cls='')=>'<button class="'+cls+'" data-action="'+action+'" data-value="'+escape(value)+'">'+label+'</button>';
const option=(label,value,selected)=>'<option value="'+escape(value)+'"'+(selected?' selected':'')+'>'+escape(label)+'</option>';
const member=()=>g.members[uid];
const memberEntries=()=>Object.entries(g.members);
const gearNames={weapon:'武器',armor:'防具',accessory:'お守り'};
const rarity=m=>'<span class="stars" aria-label="レア度 '+m.rarity+'">'+'★'.repeat(m.rarity)+'</span>';
const stage=()=>stages[stageNo-1];
const nav={home:'広場',teams:'チーム',adventure:'冒険',book:'図鑑',study:'修行'};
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
  const views={home,teams,adventure,book,status,study,parents};
  app.innerHTML='<div class="shell"><header class="top"><button class="brand" data-action="nav" data-value="home">✦ <span>ルミナの冒険譚</span></button><div class="wallet"><span>金貨 <b>'+g.coins+'</b></span><span>修行 Pt <b>'+g.points+'</b></span></div>'+button('保護者','nav','parents','quiet')+'</header><main id="main">'+(views[page]?.()??'')+'</main><nav class="nav" aria-label="ゲームメニュー">'+Object.entries(nav).map(([id,label])=>button(label,'nav',id,page===id?'current':'')).join('')+'</nav></div>';
}
function title() {
  const continuing=g.started;
  return '<main class="title-scene" style=\''+scene()+'\'><div class="title-copy"><span class="ornament">✧</span><h1>ルミナの<span>冒険譚</span></h1><p>光のかけらと小さな仲間たち</p>'+button(continuing?'つづきから':'冒険をはじめる','start','','primary large')+'</div><div class="title-friends">'+[byId.m002,byId.m001,byId.m003].map(m=>img(m)).join('')+'</div></main>';
}
function home() {
  const s=stages[g.unlocked-1];
  const party=lineup(g);
  return '<section class="home-scene" style=\''+scene(s.region)+'\'><div class="home-card panel"><span class="chapter">冒険 '+s.number+' / 100</span><h1>'+regions[s.region].name+(s.boss?'の守護者':'へ出発')+'</h1><p>'+escape(teamById(g).name)+'</p><div class="actions">'+button('出発！','quick','','primary')+button('チームを選ぶ','nav','adventure')+'</div></div><div class="home-friends">'+party.map(m=>button(img(m)+'<span>'+escape(m.name)+' <b>Lv.'+m.level+'</b></span>','status',m.uid)).join('')+'</div><div class="study-ribbon panel"><span>キミの知識が、仲間の力になる！</span>'+button('修行へ','nav','study')+'</div></section>';
}
function adventure(){
  return '<section class="screen adventure" style=\''+scene(stage().region)+'\'><div class="panel region-panel"><span class="chapter">冒険 '+stageNo+' / 100</span><h1>'+escape(stageLabel(stage()))+'</h1><div class="foes">'+enemiesFor(stage()).map(m=>img(m)).join('')+'</div><label>行き先<select id="stage">'+stages.slice(0,g.unlocked).map(s=>option(stageLabel(s),s.number,s.number===stageNo)).join('')+'</select></label><label>出撃チーム<select id="active">'+g.teams.map(t=>option(t.name,t.id,t.id===g.active)).join('')+'</select></label><div class="small-roster">'+lineup(g).map(m=>img(m)).join('')+'</div><div class="actions">'+button('出発！','battle','','primary')+button('編成する','nav','teams')+'</div></div></section>';
}
function teamScore(t) {
  const p=lineup(g,t.id);
  return {party:p,score:p.reduce((sum,m)=>sum+power(m.stats),0),avg:p.length?Math.round(p.reduce((sum,m)=>sum+m.level,0)/p.length*10)/10:0};
}
function teamRows(){
  const rows=g.teams.filter(t=>t.name.includes(teamQuery)||t.slots.some(id=>byId[g.members[id]?.species]?.name.includes(teamQuery))).map(t=>({...teamScore(t),t}));
  rows.sort((a,b)=>g.sort==='name'?a.t.name.localeCompare(b.t.name,'ja'):g.sort==='power'?b.score-a.score:b.avg-a.avg);
  return rows.map(({t,party,score,avg})=>{
    const open=g.openTeam===t.id;
    return '<article class="team panel"><button class="team-heading" aria-expanded="'+open+'" data-action="team-open" data-value="'+t.id+'"><span><b>'+escape(t.name)+'</b><small>平均 Lv.'+avg+'　戦力 '+score+'　'+rank(party.length?score/party.length:0)+(t.id===g.active?'　出撃中':'')+'</small></span><span class="team-thumb">'+party.map(m=>'<span>'+img(m)+'<small>Lv.'+m.level+'</small></span>').join('')+'</span><span aria-hidden="true">'+(open?'▴':'▾')+'</span></button>'+(open?teamDetails(t):'')+'</article>';
  }).join('')||'<p>見つかりませんでした。</p>';
}
function teamDetails(t){
  return '<div class="team-details"><div class="actions"><input id="rename" maxlength="24" value="'+escape(t.name)+'" aria-label="チーム名">'+button('名前を保存','rename',t.id)+button('複製','duplicate',t.id)+button('削除','delete',t.id)+button('出撃チームにする','team-active',t.id,'primary')+'</div><div class="slots">'+t.slots.map((id,i)=>{
    const m=g.members[id];
    const choices=memberEntries().filter(([other])=>other===id||!t.slots.includes(other));
    return '<label class="slot"><span>'+(i<3?'前衛 ':'後衛 ')+(i%3+1)+'</span>'+(m?button(img(byId[m.species]),'status',id):'<span class="empty-slot">空き</span>')+'<select data-team="'+t.id+'" data-slot="'+i+'">'+option('空き','',!id)+choices.map(([u,m])=>option(byId[m.species].name+' Lv.'+m.level+' ('+u+')',u,u===id)).join('')+'</select></label>';
  }).join('')+'</div></div>';
}
function teams(){
  return '<section class="screen paper"><div class="screen-heading"><div><span class="chapter">'+g.teams.length+' / 50</span><h1>チーム編成</h1></div>'+button('チームを作る','add-team','','primary')+'</div><div class="filters"><input id="team-search" aria-label="チームを検索" placeholder="名前・仲間で検索" value="'+escape(teamQuery)+'"><select id="team-sort" aria-label="並べ替え">'+[['name','名前順'],['power','戦力順'],['level','平均レベル順']].map(([v,l])=>option(l,v,g.sort===v)).join('')+'</select></div><div class="team-scroll">'+teamRows()+'</div></section>';
}
function bookRows(){
  const owned=new Map();
  for(const [id,m] of memberEntries()) if(!owned.has(m.species)) owned.set(m.species,id);
  return Object.values(byId).filter(m=>{
    if(bookFilter==='owned'&&!g.seen[m.id]) return false;
    if(bookFilter==='favorite'&&!memberEntries().some(([,s])=>s.species===m.id&&s.favorite)) return false;
    return m.name.includes(bookQuery)||m.id.includes(bookQuery);
  }).map(m=>'<button class="book-card '+(g.seen[m.id]?'':'locked')+'" data-action="book-entry" data-value="'+m.id+'">'+img(m)+'<b>'+escape(g.seen[m.id]?m.name:'？？？')+'</b>'+rarity(m)+'<small>'+m.id.toUpperCase()+'</small></button>').join('');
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
  return '<section class="screen paper status"><div class="screen-heading"><div><span class="chapter">'+s.id.toUpperCase()+' · '+elementNames[s.element]+'属性 · '+roleNames[s.role]+'</span><h1>'+escape(s.name)+'</h1>'+rarity(s)+'</div><div class="actions">'+button(m.favorite?'★ お気に入り':'☆ お気に入り','favorite')+button('図鑑へ','nav','book')+'</div></div><div class="status-grid"><div class="portrait panel">'+img(s)+'<strong>Lv.'+m.level+'　'+rank(p)+'</strong><progress aria-label="経験値" value="'+m.xp+'" max="'+nextXp(m.level)+'"></progress><small>経験値 '+m.xp+' / '+nextXp(m.level)+'</small>'+(duplicates.length>1?'<label>個体<select id="individual">'+duplicates.map(([id,x])=>option(id+'　Lv.'+x.level,id,id===uid)).join('')+'</select></label>':'')+'</div><div class="panel stat-panel"><h2>戦力 '+p+'</h2>'+radar(stat)+'<p>HP '+stat.hp+'・攻撃 '+stat.atk+'・防御 '+stat.def+'・魔力 '+stat.mag+'・速度 '+stat.spd+'</p><h2>スキル</h2><p>'+escape(m.evolved?s.evolutionSkill:s.skill)+'</p><p>同じ属性の仲間を同じ列の前後に置くと攻撃・魔力が上がる。</p></div><div class="panel stat-panel"><h2>装備</h2>'+equipment.map(slot=>'<label>'+gearNames[slot]+(m.gear[slot]?img(items[m.gear[slot]],'gear-icon'):'')+'<select data-equip="'+slot+'">'+option('装備なし','',!m.gear[slot])+Object.entries(g.inventory).filter(([id])=>items[id].slot===slot).map(([id,n])=>option(items[id].name+' ×'+n,id,m.gear[slot]===id)).join('')+'</select></label>').join('')+'<div class="actions">'+(g.materials.gear?button('装備交換券を使う','gear-ticket'):'')+'</div><h2>育成</h2><p>'+(s.evolution?'進化：Lv.'+s.evolutionLevel+' ＋ 進化素材':'進化先なし')+'<br>覚醒：Lv.8 ＋ 覚醒素材（'+m.awaken+'/5）</p><div class="actions">'+button('強化 ×'+g.materials.stone,'upgrade','stone')+button('進化 ×'+g.materials.evolve,'upgrade','evolve','primary')+button('覚醒 ×'+g.materials.awaken,'upgrade','awaken')+'</div><div class="actions">'+Object.entries(g.inventory).filter(([id])=>Number(id.slice(1))>60).map(([id,n])=>button(escape(items[id].name)+' ×'+n,'material',id)).join('')+'</div>'+(duplicates.length>1?button('この個体を強化素材に交換','salvage'):'')+'</div></div></section>';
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
  return '<section class="screen paper study"><div class="screen-heading"><div><span class="chapter">仲間と学ぶ</span><h1>光の修行</h1></div>'+button('広場へ','nav','home')+'</div><div class="study-layout"><aside class="panel study-partner">'+img(m)+'<label>修行する仲間<select id="partner">'+memberEntries().map(([id,x])=>option(byId[x.species].name+' Lv.'+x.level,id,id===uid)).join('')+'</select></label><p>修行するたび、強くなる。キミの知識が、仲間の力になる！</p><small>正解で 25 XP ＋ 3 Pt。報酬は30問ごとに一周します。</small></aside><div class="panel question"><label>分野<select id="subject">'+[...Object.entries(subjects),['dynamic','動的計算'],['retry','まちがえた問題']].map(([id,l])=>option(l,id,category===id)).join('')+'</select></label>'+(question?'<div class="question-body">'+(question.passage?'<h2>'+escape(question.title)+'</h2><p class="passage">'+escape(question.passage)+'</p>':'')+'<h2>'+escape(question.text)+'</h2>'+(feedback?'<div class="feedback"><b>'+(feedback.correct?'正解！　+25 XP　+3 Pt':'答え：'+escape(question.answer))+'</b><p>'+escape(question.explanation)+'</p>'+(feedback.levels?'<p>レベルアップ！　戦力 ＋'+feedback.delta+'</p>':'')+(feedback.reward?'<p>獲得：'+feedback.reward+'</p>':'')+(byId[member().species].evolution&&member().level>=byId[member().species].evolutionLevel?'<p>進化に必要なレベルに到達！</p>':'')+button('次の問題','question','','primary')+'</div>':'<div class="answers">'+(question.options?question.options.map((x,i)=>button(escape(x),'answer',i)).join(''):'<form id="dynamic-form"><input name="answer" aria-label="答え" inputmode="decimal" required>'+button('答える','submit-answer','','primary')+'</form>')+'</div><div class="actions">'+button('ヒント','hint')+'</div>'+(hinted?'<p class="hint">'+escape(question.hint)+(question.evidence?'　'+escape(question.evidence):'')+'</p>':''))+'</div>':'<p>'+(category==='retry'?'解き直す問題はありません。':'1問から自由に修行できます。')+'</p>'+(category==='retry'?'':button('問題に挑戦','question','','primary')))+'</div></div></section>';
}
function parents(){
  const rows=Object.entries(subjects).map(([id,name])=>{const h=g.history.filter(x=>x.subject===id);const n=h.filter(x=>x.correct).length;return '<tr><th>'+name+'</th><td>'+h.length+'</td><td>'+(h.length?Math.round(n/h.length*100)+'%':'—')+'</td><td>'+(h.length?(h.reduce((a,x)=>a+x.ms,0)/h.length/1000).toFixed(1)+'秒':'—')+'</td><td>'+h.filter(x=>x.hinted).length+'</td></tr>';});
  const correct=g.history.filter(h=>h.correct).length;
  return '<section class="screen paper parents"><div class="screen-heading"><h1>保護者メニュー</h1>'+button('広場へ','nav','home')+'</div><div class="panel stat-panel"><h2>修行履歴</h2><p>'+g.history.length+' 回回答・'+correct+' 問正解'+(g.history.length?'（'+Math.round(correct/g.history.length*100)+'%）':'')+'</p><table><thead><tr><th>分野</th><th>回答</th><th>正解率</th><th>平均時間</th><th>ヒント</th></tr></thead><tbody>'+rows.join('')+'</tbody></table><div class="actions">'+button('CSVを書き出す','csv')+'</div></div><div class="panel stat-panel"><h2>セーブと表示</h2><p>学習履歴はこのブラウザに保存されます。</p><div class="actions">'+button('JSONを書き出す','export')+'<label class="file-button">JSONを読み込む<input id="import" type="file" accept=".json,application/json"></label>'+button('データをリセット','reset')+button(g.reduced?'動き軽減：オン':'動き軽減：オフ','reduced')+'</div></div></section>';
}
function acquisition(id) {
  const m=byId[g.members[id].species];
  uid=id;
  go('book');
  modal('<div class="reveal '+(m.rarity>=4?'rare':'')+'"><span class="chapter">'+(m.rarity>=4?'特別な光が舞い降りた！':'新しい仲間')+'</span>'+img(m)+'<h2>'+escape(m.name)+'</h2>'+rarity(m)+'<p>仲間になった！</p><div class="actions">'+button('ステータス','status',id,'primary')+button('図鑑へ','close')+'</div></div>');
}
function modal(html) {
  app.querySelector('dialog')?.remove();
  const d=document.createElement('dialog');
  d.innerHTML=html;
  app.append(d);d.showModal();
  d.addEventListener('close',()=>d.remove(),{once:true});
}
function fight() {
  const t=teamById(g);
  const party=lineup(g);
  if(!party.length){say('出撃する仲間を1体以上選ぼう。');return;}
  const s=stage();
  const outcome=battleFor(g,s,Date.now()>>>0,t.id);
  const units=[...party.map(u=>({...u,key:'0-'+u.slot})),...enemiesFor(s).map(u=>({...u,key:'1-'+u.slot}))];
  go('battle');
  app.querySelector('#main').innerHTML='<section class="battle-screen"><div class="battle-top"><div><span class="chapter">'+(s.boss?'守護者戦':'オートバトル')+'</span><h1>'+escape(stageLabel(s))+'</h1></div><div class="actions speed" aria-label="戦闘速度">'+[1,2,4].map(v=>button(v+'倍','speed',v,v===1?'current':'')).join('')+button('一時停止','pause')+'</div></div><div class="battlefield"><div class="battle-message"></div><div class="field-vignette"></div></div><details class="battle-log"><summary>戦闘ログ</summary><ol></ol></details></section>';
  arena=mountArena(app,s,units,outcome,{reduced:g.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches,finish(won){
    const r=resolve(g,s,t.id,won);save();
    const m=r.recruit?byId[g.members[r.recruit].species]:null;
    modal('<div class="reveal '+(m?.rarity>=4?'rare':'')+'"><span class="chapter">'+(won?'勝利！':'つぎは勝てるよ')+'</span><h2>'+(m?escape(m.name)+'が仲間になった！':won?'冒険クリア！':'仲間は経験を得た！')+'</h2>'+(m?img(m)+rarity(m):'')+'<p>経験値 ＋'+r.xp+'　金貨 ＋'+r.gold+'</p>'+(r.gear?'<p>'+escape(items[r.gear].name)+'を獲得</p>':'')+'<div class="actions">'+(g.unlocked>s.number?button('次の冒険','next-stage','','primary'):'')+button('同じチームで再出撃','battle')+button('チームを変更','nav','adventure')+button('修行へ','nav','study')+'</div></div>');
  }});
}
function download(name,contents,type) {
  const url=URL.createObjectURL(new Blob([contents],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function answer(value) {
  if(!question||feedback)return;
  feedback=train(g,uid,question,value,hinted,Math.round(performance.now()-startedAt));save();render();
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
    const fresh=!g.started;g.started=true;save();go('home');
    if(loadIssue) say('セーブを読み込めませんでした。保護者画面から復元またはリセットできます。');
    if(fresh) modal('<div class="reveal starter"><span class="chapter">はじまりの出会い</span><h2>3体の仲間がやってきた！</h2><div class="starter-art">'+starters.map(id=>img(byId[id])).join('')+'</div><div class="actions">'+button('冒険へ出発！','quick','','primary')+button('広場へ','close')+'</div></div>');
  } else if(action==='nav'){
    if(value==='adventure'&&page!=='battle')stageNo=g.unlocked;
    if(value==='study'&&page!=='study') {question=null;feedback=null;}
    go(value);
  } else if(action==='close') app.querySelector('dialog')?.close();
  else if(action==='quick'){stageNo=g.unlocked;fight();}
  else if(action==='battle') fight();
  else if(action==='next-stage'){stageNo=g.unlocked;fight();}
  else if(action==='speed'){
    arena?.speed(Number(value));
    for(const b of app.querySelectorAll('[data-action="speed"]')) b.classList.toggle('current',b===node);
  } else if(action==='pause') node.textContent=arena?.pause()?'再開':'一時停止';
  else if(action==='status'){uid=value;go('status');}
  else if(action==='team-open'){g.openTeam=g.openTeam===value?null:value;save();go('teams');}
  else if(action==='add-team'||action==='duplicate'){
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
    const owned=memberEntries().find(([,x])=>x.species===value);
    if(owned){uid=owned[0];go('status');}
    else modal('<div class="reveal"><h2>'+escape(g.seen[value]?b.name:'まだ出会っていない仲間')+'</h2>'+img(b,g.seen[value]?'':'silhouette')+rarity(b)+'<p>'+(b.dropStage?'冒険 '+b.dropStage+' の報酬・召喚':'最初の仲間・召喚')+'</p>'+button('とじる','close','','primary')+'</div>');
  } else if(action==='summon'){
    const id=summon(g,value==='rare');
    if(id){save();acquisition(id);}else say('召喚に必要な金貨や交換券が足りません。');
  } else if(action==='favorite'){m.favorite=!m.favorite;save();render();}
  else if(action==='gear-ticket'){
    if(!g.materials.gear)return;
    const choices=Object.values(items).filter(x=>equipment.includes(x.slot));
    const item=choices.find(x=>!g.inventory[x.id])??choices[0];
    g.materials.gear--;g.inventory[item.id]=(g.inventory[item.id]??0)+1;save();render();say(item.name+'を手に入れた！');
  } else if(action==='upgrade'){
    const old=byId[m.species];
    if(!upgrade(g,uid,value)){say('素材やレベルを確認してね。');return;}
    save();render();
    if(value==='evolve') modal('<div class="reveal evolution rare"><span class="chapter">進化</span><div class="evolution-art">'+img(old,'before')+img(byId[m.species],'after')+'</div><h2>'+escape(byId[m.species].name)+'へ進化した！</h2>'+button('とじる','close','','primary')+'</div>');
    else say(value==='awaken'?'覚醒した！':'経験値 ＋50');
  } else if(action==='material'){
    if(!(g.inventory[value]>0)||!Object.hasOwn(items,value))return;
    const item=items[value];
    if(--g.inventory[value]===0)delete g.inventory[value];
    grantXp(m,item.value*5);save();render();say('経験値 ＋'+item.value*5);
  } else if(action==='salvage'){
    if(memberEntries().filter(([,other])=>other.species===m.species).length<2||!confirm('この個体を強化素材に交換しますか？'))return;
    for(const t of g.teams) t.slots=t.slots.map(x=>x===uid?null:x);
    if(g.lastSortie)g.lastSortie.ids=g.lastSortie.ids.filter(x=>x!==uid);
    delete g.members[uid];g.materials.stone+=byId[m.species].rarity;uid=null;save();go('book');
  } else if(action==='question'){drawQuestion();render();}
  else if(action==='answer') answer(question.options[Number(value)]);
  else if(action==='hint'){hinted=true;render();}
  else if(action==='export') {
    const raw=loadIssue?localStorage.getItem(saveKey):JSON.stringify(g,null,2);
    download('lumina-save.json',raw,'application/json');
  } else if(action==='csv') download('lumina-training.csv',csv(g),'text/csv;charset=utf-8');
  else if(action==='reset'&&confirm('すべての仲間と修行履歴を消しますか？')){
    g=newGame();uid=null;stageNo=1;loadIssue=false;save();go('title');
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
  if(id==='stage'){stageNo=Number(value);render();}
  if(id==='active'){g.active=value;save();render();}
  if(id==='team-sort'){g.sort=value;g.teamScroll=0;save();go('teams');}
  if(id==='book-filter'){bookFilter=value;render();}
  if(id==='partner'){uid=value;render();}
  if(id==='individual'){uid=value;render();}
  if(id==='subject'){category=value;drawQuestion();render();}
  if(el.dataset.team){setSlot(g,el.dataset.team,Number(el.dataset.slot),value);save();go('teams');}
  if(el.dataset.equip){if(!equip(g,uid,el.dataset.equip,value))say('その装備は別の仲間が使っています。');save();render();}
  if(id==='import'&&el.files[0]){
    try {
      const next=parseSave(await el.files[0].text());
      if(confirm('現在のセーブを読み込んだデータで置き換えますか？')){
        persist(next);g=next;loadIssue=false;uid=null;stageNo=g.unlocked;go(g.started?'home':'title');say('セーブを読み込みました。');
      }
    } catch(error){say(error.message);}
    el.value='';
  }
});
app.addEventListener('scroll',event=>{
  if(event.target.classList?.contains('team-scroll')){g.teamScroll=event.target.scrollTop;save();}
},true);
render();
