const {chromium}=require(process.env.LUMINA_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const output=process.env.LUMINA_OUTPUT||'/tmp/lumina-v2-captures';
const url=process.env.LUMINA_URL||'http://127.0.0.1:4174/';
const key='lumina-adventure-v1';
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
const shot=(p,name)=>p.screenshot({path:path.join(output,name+'.png')});
const saved=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const sizeList=[[1280,720],[1024,600],[1366,768],[1280,800],[1440,900],[390,844],[320,740]];

async function film(page,name,action,ms=3000,includeAction=false){
  if(process.env.LUMINA_NO_VIDEO){await action();return;}
  const dir=await fs.mkdtemp('/tmp/lumina-v2-film-');
  try{
    const inProgress=includeAction?Promise.resolve().then(action):null;
    if(!inProgress)await action();
    const start=Date.now();
    let i=0;
    while(Date.now()-start<ms){
      await page.screenshot({path:path.join(dir,String(i++).padStart(4,'0')+'.jpg'),type:'jpeg',quality:74});
      const wait=start+i*112-Date.now();
      if(wait>0)await new Promise(resolve=>setTimeout(resolve,wait));
    }
    if(inProgress)await inProgress;
    execFileSync('ffmpeg',['-v','error','-y','-framerate','9','-i',path.join(dir,'%04d.jpg'),'-vf','scale=960:-2','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',path.join(output,name+'.mp4')]);
  } finally {await fs.rm(dir,{recursive:true});}
}
(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.LUMINA_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    const {newGame,recruit}=await import('../src/game.js');
    const {questions}=await import('../src/data/questions.js');
    const p=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true});
    const errors=[];p.on('pageerror',error=>errors.push(error.message));
    p.on('dialog',d=>d.accept());
    await p.goto(url);
    await shot(p,'01-title');
    await btn(p,'冒険をはじめる').click();
    await btn(p,'冒険へ出発！').click();
    await btn(p,'一時停止').click();
    await shot(p,'04-normal-battle');
    const hp=await p.locator('.fighter progress').evaluateAll(bars=>bars.map(b=>b.value));
    await p.waitForTimeout(330);
    assert.deepEqual(await p.locator('.fighter progress').evaluateAll(bars=>bars.map(b=>b.value)),hp);
    for(const speed of [2,4,1]) {
      await btn(p,speed+'倍').click();
      assert((await btn(p,speed+'倍').getAttribute('class')).includes('current'));
      assert.equal((await saved(p)).speed,speed);
    }
    await film(p,'04-normal-battle',()=>btn(p,'再開').click(),1250);
    const result=()=>p.getByRole('dialog').waitFor();
    await film(p,'06-recruit',async()=>{if(await btn(p,'結果へ').count())await btn(p,'結果へ').click();await result();},1300);
    await p.getByText('おおかみるが仲間になった！').waitFor();
    await shot(p,'06-recruit');
    await btn(p,'冒険を続ける').click();
    await shot(p,'02-adventure');
    const afterFight=(await saved(p)).expedition;
    assert(afterFight.wins.includes('scout')&&afterFight.combo===3);
    await p.reload();await btn(p,'つづきから').click();
    assert.deepEqual((await saved(p)).expedition,afterFight);
    await btn(p,'チーム').click();
    await shot(p,'03-team');
    await btn(p,'チームを作る').click();
    await p.locator('[data-team="t2"][data-slot="0"]').selectOption('u4');
    await btn(p,'詳細').click();
    await p.locator('.status-dialog').waitFor();
    await shot(p,'07-status');
    await btn(p,'おまかせ装備').click();
    await btn(p,'装備全解除').click();
    await btn(p,'とじる').click();
    await p.locator('.team').filter({hasText:'チーム 2'}).getByRole('button',{name:'このチームで出撃',exact:true}).click();
    await p.locator('.boss-unit').waitFor();
    await shot(p,'05-boss-battle');
    await film(p,'05-boss-battle',async()=>{},1100);
    if(await btn(p,'結果へ').count())await btn(p,'結果へ').click();
    await result();
    assert((await saved(p)).expedition.used.includes('u4'));
    await p.keyboard.press('Escape');
    if((await saved(p)).expedition.phase==='clear')await btn(p,'次の階へ').click();
    if((await saved(p)).expedition.used.length)await btn(p,'ターン終了').click();
    await p.locator('[data-action="enemy"][data-value="elite"]').click();
    assert.equal((await saved(p)).expedition.selected,'elite');
    await btn(p,'撤退').click();assert.equal((await saved(p)).expedition.phase,'retreated');

    // Import an actual v1 record through the backup entry point.
    const old=newGame();old.started=true;old.unlocked=12;old.members.u1.level=8;old.materials.evolve=1;
    old.history=questions.slice(0,4).map(q=>({id:q.id,subject:q.subject,correct:true,hinted:false,ms:1000,time:new Date(0).toISOString()}));
    for(const species of ['m038','m049','m051','m043','m057','m082'])recruit(old,species,()=>.5);
    await btn(p,'設定').click();
    await p.locator('#import').setInputFiles({name:'lumina-v1.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});
    await p.getByRole('heading',{name:'12階 · 森林'}).waitFor();
    let migrated=await saved(p);
    assert.equal(migrated.version,2);assert.equal(migrated.history.length,4);
    await btn(p,'修行').click();await p.locator('#subject').selectOption('word');
    const text=await p.locator('.question-body h2').last().textContent();
    const answer=questions.find(q=>q.text===text).answer;
    await btn(p,'ヒント').click();await btn(p,answer).click();
    await p.getByText('獲得：光装備交換券').waitFor();
    await shot(p,'09-study');
    await btn(p,'アイテム').click();await btn(p,'光装備交換券 ×1').click();
    await p.getByText('修行限定装備',{exact:true}).waitFor();
    await shot(p,'10-study-equipment');
    await btn(p,'とじる').click();
    await btn(p,'仲間').click();await p.locator('[data-value="m001"].book-card').click();
    await btn(p,'進化 ×1').click();
    await p.getByText('ゆきひょうへ進化した！').waitFor();
    await shot(p,'08-evolution');
    await btn(p,'とじる').click();
    await btn(p,'設定').click();
    for(const [name,file] of [['CSVを書き出す','lumina-training.csv'],['JSONを書き出す','lumina-save.json']]){
      const [download]=await Promise.all([p.waitForEvent('download'),btn(p,name).click()]);
      assert.equal(download.suggestedFilename(),file);
    }
    for(const [width,height] of sizeList){
      await p.setViewportSize({width,height});
      for(const name of ['冒険','チーム','仲間','アイテム','召喚','修行','設定']){
        await p.getByRole('navigation').getByRole('button',{name,exact:true}).click();
        const geometry=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.querySelector('#main').scrollWidth]);
        assert(geometry[1]<=geometry[0]&&geometry[2]<=geometry[0],name+' '+geometry);
      }
      if(width===390){await btn(p,'冒険').click();await shot(p,'11-mobile-adventure');}
      console.log(width+'×'+height+' / seven main screens');
    }
    await p.setViewportSize({width:1280,height:720});
    const multi=newGame();multi.started=true;multi.unlocked=11;multi.wins=20;
    for(const id of Object.keys(multi.members))multi.members[id].level=16;
    const reserve=['m004','m038','m049'].map(species=>recruit(multi,species,()=>.5));
    for(const id of reserve)multi.members[id].level=18;
    multi.teams.push({id:'t2',name:'星のチーム',slots:[...reserve,null,null,null]});multi.nextTeam=3;
    await p.evaluate(({k,value})=>localStorage.setItem(k,JSON.stringify(value)),{k:key,value:multi});
    await p.reload();await btn(p,'つづきから').click();
    await film(p,'12-multi-team',async()=>{
      await btn(p,'出撃！').click();
      await p.waitForTimeout(1250);
      if(await btn(p,'結果へ').count())await btn(p,'結果へ').click();
      await btn(p,'チームを変更').click();
      await p.waitForTimeout(650);
      await p.locator('.team').filter({hasText:'星のチーム'}).getByRole('button',{name:'このチームで出撃',exact:true}).click();
      await p.waitForTimeout(1950);
      if(await btn(p,'結果へ').count())await btn(p,'結果へ').click();
    },5100,true);
    const multiResult=await saved(p);
    assert(multiResult.expedition.used.some(id=>reserve.includes(id))&&multiResult.expedition.used.includes('u1'));
    assert.equal(multiResult.expedition.turn,1);
    assert.deepEqual(errors,[]);
    console.log('Browser journeys passed, including the two-action start');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
