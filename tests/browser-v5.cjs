const {chromium}=require(process.env.LUMINA_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const output=process.env.LUMINA_OUTPUT||'/tmp/lumina-v5-captures';
const url=process.env.LUMINA_URL||'http://127.0.0.1:4177/';
const key='lumina-adventure-v1';
const screens=[[1280,720],[1024,600],[1366,768],[1280,800],[1440,900],[390,844],[320,740]];
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
const capture=(p,name)=>p.screenshot({path:path.join(output,name+'.png')});
const saved=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const skills=p=>p.locator('.skill-panel');
const title=p=>skills(p).locator('h3');
(async()=>{
  await fs.mkdir(output,{recursive:true});
  const {newGame,byId,recruit,train}=await import('../src/game.js');
  const {questions}=await import('../src/data/questions.js');
  const {skillInformation}=await import('../src/skill-information.js');
  const browser=await chromium.launch({executablePath:process.env.LUMINA_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true});
    const errors=[],urls=new Set();
    p.on('pageerror',error=>errors.push(error.message));
    p.on('response',r=>{if(r.ok())urls.add(new URL(r.url()).pathname+new URL(r.url()).search);});
    p.on('dialog',d=>d.accept());
    await p.goto(url);
    await p.getByText('v0.5',{exact:true}).waitFor();
    const legacy=newGame();legacy.started=true;legacy.unlocked=6;
    for(const species of ['m004','m006','m007'])recruit(legacy,species,()=>.5);
    for(const member of Object.values(legacy.members))member.level=10;
    legacy.members.u4.xp=77;
    legacy.teams[0].slots=['u1','u3','u5','u4','u2','u6'];
    legacy.materials.awaken=1;legacy.materials.evolve=1;
    train(legacy,'u1',questions[0],questions[0].answer,true,2100);
    await btn(p,'設定').click();
    await p.locator('#import').setInputFiles({name:'lumina-v1.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(legacy))});
    await p.getByRole('heading',{name:'6階 · 草原'}).waitFor();
    assert.deepEqual((await saved(p)).history,legacy.history);
    assert.deepEqual((await saved(p)).materials, {...legacy.materials,ticket:0});

    await btn(p,'チーム編成').click();
    await p.locator('.team-heading[data-value="t1"]').click();
    assert.equal(await p.locator('.skill-role').count(),6);
    const options=await p.locator('[data-team="t1"] option').allTextContents();
    for(const role of ['物理攻撃','魔法攻撃','回復','防御','味方強化','状態異常'])assert(options.some(text=>text.includes(role)));
    await capture(p,'06-team-roles');
    const openTeamSlot=async index=>p.locator('#details-t1').getByRole('button',{name:'詳細',exact:true}).nth(index).click();
    await openTeamSlot(0);
    assert.match(await title(p).textContent(),/こねこ/);
    await capture(p,'02-physical');
    await btn(p,'次の仲間').click();
    assert.match(await title(p).textContent(),/うさも/);
    await capture(p,'04-defense');
    await btn(p,'次の仲間').click();
    await skills(p).getByText(/付与成功率 70%・必殺技 100%/).waitFor();
    await capture(p,'05-status-effect');
    await btn(p,'次の仲間').click();
    assert.match(await title(p).textContent(),/おおかみるのいやし/);
    await capture(p,'01-healing');
    const first=await skills(p).locator('.skill-values').textContent();
    await btn(p,'強化 ×1').click();
    assert.notEqual(await skills(p).locator('.skill-values').textContent(),first);
    assert.equal((await saved(p)).members.u4.level,11);
    await p.locator('[data-equip="weapon"]').selectOption('i001');
    const afterGear=(await saved(p)).members.u4;
    const gearInfo=skillInformation(byId.m004,afterGear);
    assert.match(await skills(p).locator('.skill-values').textContent(),new RegExp(gearInfo.ultimate));
    await btn(p,'覚醒 ×1').click();
    await p.getByRole('heading',{name:'覚醒！'}).waitFor();
    await btn(p,'とじる').click();
    await skills(p).getByText(/通常判定 27%/).waitFor();
    await btn(p,'次の仲間').click();
    assert.match(await title(p).textContent(),/きつねび/);
    await capture(p,'03-magic');
    await btn(p,'とじる').click();
    await openTeamSlot(0);
    await btn(p,'進化 ×1').click();
    await p.getByText(/へ進化した！/).waitFor();
    await btn(p,'とじる').click();
    const evolved=(await saved(p)).members.u1;
    assert.equal(await title(p).textContent(),byId[evolved.species].evolutionSkill);
    await btn(p,'とじる').click();

    for(const [width,height] of screens){
      await p.setViewportSize({width,height});
      await openTeamSlot(3);
      const layout=await p.locator('.status-dialog').evaluate(dialog=>{
        const frame=dialog.getBoundingClientRect();
        const skill=dialog.querySelector('.skill-panel').getBoundingClientRect();
        const details=dialog.querySelector('.skill-details');
        return {width:frame.width,height:frame.height,content:dialog.scrollHeight,visible:dialog.clientHeight,
          scrollWidth:dialog.scrollWidth,clientWidth:dialog.clientWidth,skillBottom:skill.bottom,bottom:frame.bottom,details:details.open};
      });
      assert(layout.height<=height&&layout.width<=width&&layout.scrollWidth<=layout.clientWidth+1);
      assert.equal(layout.details,false);
      if(width>=1024)assert(layout.skillBottom<=layout.bottom,JSON.stringify(layout));
      if(width===390){
        await skills(p).scrollIntoViewIfNeeded();
        await capture(p,'07-mobile');
      }
      await btn(p,'とじる').click();
      console.log(width+'×'+height+' / skill dialog '+layout.height+'px, content '+layout.content+'px');
    }
    await btn(p,'設定').click();
    const [csv]=await Promise.all([p.waitForEvent('download'),btn(p,'CSVを書き出す').click()]);
    assert.match(await fs.readFile(await csv.path(),'utf8'),/使用/);
    assert(urls.has('/src/skill-information.js?v=0.5')&&urls.has('/src/skill-rules.js?v=0.5')&&urls.has('/style.css?v=0.5'));
    assert.deepEqual(errors,[]);
    console.log('v0.5 browser checks passed');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
