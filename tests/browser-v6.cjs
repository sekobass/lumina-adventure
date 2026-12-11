const {chromium}=require(process.env.LUMINA_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const output=process.env.LUMINA_OUTPUT||'/tmp/lumina-v6-captures';
const key='lumina-adventure-v1';
const url=process.env.LUMINA_URL||'http://127.0.0.1:4178/';
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
const shot=(p,name)=>p.screenshot({path:path.join(output,name+'.png'),animations:'disabled'});
const saved=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const screens=[[1280,720],[1024,600],[1366,768],[1280,800],[1440,900],[390,844],[320,740]];
(async()=>{
  await fs.mkdir(output,{recursive:true});
  const {newGame,recruit,addTeam,train}=await import('../src/game.js');
  const {prepareExpedition,beginExpedition}=await import('../src/expedition.js');
  const {questions}=await import('../src/data/questions.js');
  const browser=await chromium.launch({executablePath:process.env.LUMINA_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true});
    const errors=[],urls=new Set();
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.ok())urls.add(new URL(r.url()).pathname+new URL(r.url()).search);});
    p.on('dialog',d=>d.accept());
    await p.goto(url);await p.getByText('v0.6',{exact:true}).waitFor();await shot(p,'01-title');
    const old=newGame();old.started=true;
    train(old,'u1',questions[0],questions[0].answer,true,3000);
    await btn(p,'せってい').click();
    await p.locator('#import').setInputFiles({name:'v1.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});
    await p.getByRole('heading',{name:/くさはら/}).waitFor();
    assert.deepEqual((await saved(p)).history,old.history);

    const g=prepareExpedition(newGame());g.started=true;g.sort='name';
    g.teams[0].name='チーム 01';
    for(const [i,species] of ['m004','m006','m005'].entries())g.teams[0].slots[3+i]=recruit(g,species,()=>.5);
    for(let i=2;i<=15;i++){const t=addTeam(g);t.name='チーム '+String(i).padStart(2,'0');}
    for(const m of Object.values(g.members))m.level=16;
    g.members.u4.xp=9;
    g.frontier=g.unlocked=5;g.cleared=4;
    beginExpedition(g,5);
    const seed=async()=>{
      await p.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key,state:g});
      await p.reload();await btn(p,'つづきから').click();
    };
    await seed();await shot(p,'02-adventure');
    const enemy=id=>p.locator('[data-action="enemy"][data-value="'+id+'"]');
    const objective=p.locator('.field-goal');
    assert.match(await objective.textContent(),/てきを たおして カギを ゲット/);
    await enemy('boss').click();assert.match(await p.locator('.sortie-message').textContent(),/カギを ゲット/);
    await p.locator('.field-foe').first().getByRole('button',{name:/てきのつよさ/}).click();
    await p.getByRole('heading',{name:'てきのつよさ'}).waitFor();await btn(p,'とじる').click();
    await btn(p,'チームをつくる').click();
    const count=await p.locator('.team-line').evaluateAll(rows=>{
      const view=document.querySelector('.team-scroll').getBoundingClientRect();
      return rows.filter(row=>{const r=row.getBoundingClientRect();return r.top>=view.top&&r.bottom<=view.bottom;}).length;
    });
    assert(count>=10);console.log('1280×720 full collapsed rows: '+count);
    await shot(p,'03-team-list');
    const team=p.locator('.team-heading[data-value="t1"]');
    await team.click();await shot(p,'04-team-expanded');
    const details=p.locator('#details-t1');
    const member=index=>details.locator('[data-action="status"]').nth(index).click();
    const dialog=p.locator('.status-dialog');
    const skill=p.locator('.skill-panel');
    const openAdvanced=async()=>{
      const d=skill.locator('.skill-details');
      assert.equal(await d.evaluate(el=>el.open),false);
      assert.equal(await d.getByText(/通常判定/).isVisible(),false);
      await d.locator('summary').click();
      assert.equal(await d.getByText(/通常判定/).isVisible(),true);
    };
    await member(3);
    await skill.getByText('なかまを げんきにする！',{exact:true}).waitFor();
    await dialog.getByText('レベルアップまで あと112',{exact:true}).waitFor();
    assert.match(await skill.locator('.skill-values').textContent(),/たいりょく＋\d+/);
    await shot(p,'05-healing');
    await openAdvanced();
    await btn(p,'まえの なかま').click();
    assert.equal(await skill.locator('.skill-details').evaluate(el=>el.open),false);
    await btn(p,'とじる').click();
    await member(0);
    await skill.getByText('てきの まえを こうげき！',{exact:true}).waitFor();
    await shot(p,'06-attack');
    await btn(p,'とじる').click();

    for(const [width,height] of screens){
      await p.setViewportSize({width,height});
      await member(3);
      const layout=await dialog.evaluate(d=>({width:d.clientWidth,contentWidth:d.scrollWidth,height:d.clientHeight,content:d.scrollHeight}));
      assert(layout.contentWidth<=layout.width+1,JSON.stringify({width,height,layout}));
      if(width>=1024)assert(layout.content<=layout.height+2,JSON.stringify({width,height,layout}));
      if(width===390)await shot(p,'10-mobile');
      await btn(p,'とじる').click();
      console.log(width+'×'+height+' / status '+layout.height+'px / content '+layout.content+'px');
    }
    await p.setViewportSize({width:1280,height:720});
    for(const name of ['ぼうけん','チーム','なかま','アイテム','なかまをよぶ','しゅぎょう','せってい']){
      await p.getByRole('navigation').getByRole('button',{name,exact:true}).click();
      assert(await p.locator('#main').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    await btn(p,'しゅぎょう').click();
    await btn(p,'もんだいを とく').click();
    const displayed=await p.locator('.question-body h2').last().textContent();
    const question=questions.find(q=>q.text===displayed);
    assert(question);
    await btn(p,question.answer).click();
    assert.match(await p.locator('.feedback').textContent(),/せいかい/);
    await btn(p,'ぼうけん').click();
    await enemy('scout').click();
    if(await btn(p,'けっかへ').isEnabled())await btn(p,'けっかへ').click();
    await p.locator('.battle-results').getByRole('button',{name:'ぼうけんを つづける',exact:true}).click();
    await btn(p,'次のターンへ').click();
    await p.getByText('みんなが もどってきた！ たいりょくも かいふくしたよ！',{exact:true}).waitFor();
    await shot(p,'09-turn-complete');
    await enemy('boss').click();
    if(await btn(p,'けっかへ').isEnabled())await btn(p,'けっかへ').click();
    await p.getByRole('heading',{name:'アイテム ゲット！'}).waitFor();
    await shot(p,'08-item-get');
    await p.locator('.loot-card [data-action="item-pick"]').click();
    await p.getByRole('heading',{name:'だれが そうびする？'}).waitFor();
    await shot(p,'07-equipment');
    await p.locator('[data-action="item-compare"]').first().click();
    await p.locator('[data-action="item-equip"]').click();
    assert.equal((await saved(p)).expedition.phase,'clear');
    assert(urls.has('/style.css?v=0.6')&&urls.has('/src/simple-language.js?v=0.6'));
    assert.deepEqual(errors,[]);
    console.log('v0.6 browser checks passed');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
