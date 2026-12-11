const {chromium}=require(process.env.LUMINA_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const output=process.env.LUMINA_OUTPUT||'/tmp/lumina-v3-captures';
const url=process.env.LUMINA_URL||'http://127.0.0.1:4175/';
const key='lumina-adventure-v1';
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
const shot=(p,name)=>p.screenshot({path:path.join(output,name+'.png')});
const saved=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const screens=[[1280,720],[1024,600],[1366,768],[1280,800],[1440,900],[390,844],[320,740]];
const wait=(p,ms)=>p.waitForTimeout(ms);
async function film(p,name,ms,action){
  if(process.env.LUMINA_NO_VIDEO){await action();return;}
  const dir=await fs.mkdtemp('/tmp/lumina-v3-film-');
  try{
    let error;
    const journey=Promise.resolve().then(action).catch(e=>{error=e;});
    const start=Date.now();
    let i=0;
    while(Date.now()-start<ms&&!error){
      await p.screenshot({path:path.join(dir,String(i++).padStart(4,'0')+'.jpg'),type:'jpeg',quality:78});
      const delay=start+i*105-Date.now();if(delay>0)await wait(p,delay);
    }
    await journey;if(error)throw error;
    execFileSync('ffmpeg',['-v','error','-y','-framerate','10','-i',path.join(dir,'%04d.jpg'),'-vf','scale=960:-2','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',path.join(output,name+'.mp4')]);
  } finally {await fs.rm(dir,{recursive:true});}
}
async function seed(p,state){
  await p.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key,state});
  await p.reload();await btn(p,'つづきから').click();
}
(async()=>{
  await fs.mkdir(output,{recursive:true});
  const b=await chromium.launch({executablePath:process.env.LUMINA_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    const {newGame,recruit,addTeam,train}=await import('../src/game.js');
    const {prepareExpedition,beginExpedition}=await import('../src/expedition.js');
    const {questions}=await import('../src/data/questions.js');
    const p=await b.newPage({viewport:{width:1280,height:720},acceptDownloads:true});
    const errors=[],urls=new Set();
    p.on('pageerror',err=>errors.push(err.message));
    p.on('response',r=>{if(r.ok())urls.add(new URL(r.url()).pathname+new URL(r.url()).search);});
    p.on('dialog',d=>d.type()==='confirm'?d.accept():d.dismiss());
    await p.goto(url);
    await p.getByText('v0.3',{exact:true}).waitFor();
    await shot(p,'01-title');
    assert(await btn(p,'つづきから').isDisabled());
    await btn(p,'最初から').click();
    await btn(p,'冒険へ出発！').click();
    await btn(p,'一時停止').click();
    assert.equal(await p.locator('.battle-playback').textContent(),'一時停止中');
    await shot(p,'08-paused');
    const frozen=await p.locator('.fighter progress').evaluateAll(els=>els.map(el=>el.value));
    await wait(p,240);
    assert.deepEqual(await p.locator('.fighter progress').evaluateAll(els=>els.map(el=>el.value)),frozen);
    for(const speed of [2,4,1]){
      await btn(p,'×'+speed).click();assert.equal((await saved(p)).speed,speed);
    }
    await film(p,'battle',1700,async()=>{
      await btn(p,'再開').click();
      assert.equal(await p.locator('.battle-playback').textContent(),'オートバトル中…');
      await shot(p,'07-battle');
    });
    if(await btn(p,'結果へ').isEnabled())await btn(p,'結果へ').click();
    await p.getByRole('dialog').getByText('◆ カギを手に入れた！ ボス解放',{exact:true}).waitFor();
    assert.equal(await p.locator('.battle-playback').textContent(),'戦闘終了');
    await btn(p,'冒険を続ける').click();
    await p.getByText('出撃できるチームがいない。ターンを終了しよう！',{exact:false}).waitFor();
    await btn(p,'チーム編成').click();
    await p.locator('.team-line .readiness').getByText('出撃済み',{exact:true}).waitFor();
    await shot(p,'06-spent');
    await btn(p,'冒険').click();
    await btn(p,'ターン終了').click();
    await p.getByText('カギを手に入れた！ ボスを倒そう！',{exact:false}).waitFor();
    await btn(p,'魔物情報').click();
    await p.getByRole('dialog').getByText('カギ入手済み',{exact:true}).waitFor();
    assert(await p.locator('.monster-info progress').count()>0);
    await shot(p,'03-monster');
    await btn(p,'とじる').click();
    await btn(p,'設定').click();
    await btn(p,'タイトルへ').click();
    const checkpoint=await saved(p);
    await btn(p,'最初から').click();
    const [backup]=await Promise.all([p.waitForEvent('download'),btn(p,'JSONバックアップ').click()]);
    assert.equal(backup.suggestedFilename(),'lumina-save.json');
    assert.deepEqual(JSON.parse(await fs.readFile(await backup.path(),'utf8')),checkpoint);
    await btn(p,'キャンセル').click();
    assert.deepEqual(await saved(p),checkpoint);
    await btn(p,'つづきから').click();
    await btn(p,'設定').click();
    await btn(p,'タイトルへ').click();
    await btn(p,'最初から').click();
    await btn(p,'消去して最初から').click();
    assert.deepEqual((await saved(p)).expedition.wins,[]);
    assert.equal((await saved(p)).wins,0);
    await btn(p,'冒険画面へ').click();

    const old=newGame();old.started=true;old.unlocked=11;
    for(const q of questions.slice(0,5))train(old,'u1',q,q.answer,true,1750);
    await btn(p,'設定').click();
    await p.locator('#import').setInputFiles({name:'v1.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});
    await p.getByRole('heading',{name:'11階 · 森林'}).waitFor();
    assert.deepEqual((await saved(p)).history,old.history);
    await btn(p,'設定').click();
    await p.getByRole('heading',{name:'修行履歴'}).waitFor();
    const [csv]=await Promise.all([p.waitForEvent('download'),btn(p,'CSVを書き出す').click()]);
    assert.equal(csv.suggestedFilename(),'lumina-training.csv');

    const dense=prepareExpedition(newGame());dense.started=true;dense.openTeam=null;
    for(const m of Object.values(dense.members))m.level=13;
    for(let j=0;j<14;j++){
      const t=addTeam(dense);
      t.slots=Array.from({length:6},(_,i)=>recruit(dense,'m'+String(4+(j*5+i)%95).padStart(3,'0'),()=>.5));
      for(const id of t.slots)dense.members[id].level=j+2;
    }
    for(let j=0;j<8;j++)recruit(dense,'m'+String(20+j).padStart(3,'0'),()=>.5);
    dense.openTeam=null;dense.sort='power';beginExpedition(dense);
    await seed(p,dense);
    await shot(p,'02-adventure');
    await btn(p,'チーム').click();
    const rows=p.locator('.team-line');
    assert.equal(await rows.count(),15);
    const fullyVisible=await rows.evaluateAll(nodes=>{
      const frame=document.querySelector('.team-scroll').getBoundingClientRect();
      return nodes.filter(node=>{const r=node.getBoundingClientRect();return r.top>=frame.top&&r.bottom<=frame.bottom;}).length;
    });
    assert(fullyVisible>=10,'1280×720 fully visible rows: '+fullyVisible);
    console.log('1280×720 complete collapsed rows: '+fullyVisible);
    await shot(p,'04-team-density');
    const original=(await saved(p)).teams;
    await film(p,'team-add',3800,async()=>{
      await wait(p,300);
      await btn(p,'おまかせでチーム追加').click();
      await wait(p,1000);
      await btn(p,'おまかせでチーム追加').click();
    });
    const grown=(await saved(p)).teams;
    assert.equal(grown.length,17);
    assert.deepEqual(grown.slice(0,15),original);
    assert.equal(grown[15].slots.filter(Boolean).length,6);
    assert.equal(grown[16].slots.filter(Boolean).length,2);
    assert.equal(new Set(grown.flatMap(t=>t.slots.filter(Boolean))).size,95);
    await shot(p,'10-team-added');
    await btn(p,'おまかせでチーム追加').click();
    await p.getByText('未編成の仲間がいません',{exact:true}).waitFor();
    await p.locator('#notice').evaluate(node=>node.classList.remove('show'));
    const header=p.locator('.team-heading[data-value="t1"]');
    await header.click();
    await shot(p,'05-team-expanded');
    assert.equal(await p.locator('.team-heading[aria-expanded="true"]').count(),1);
    const panel=p.locator('#details-t1');
    await panel.getByRole('button',{name:'詳細',exact:true}).first().click();
    const dialog=p.locator('.status-dialog');
    const heading=dialog.getByRole('heading',{level:1});
    const first=await heading.textContent();
    await shot(p,'09-status');
    await film(p,'status-switch',3600,async()=>{
      await wait(p,350);await btn(p,'次の仲間').click();
      assert.notEqual(await heading.textContent(),first);
      await dialog.locator('[data-equip="weapon"]').selectOption('i001');
      assert.equal((await saved(p)).members.u2.gear.weapon,'i001');
      assert.equal((await saved(p)).members.u1.gear.weapon,undefined);
      await wait(p,1000);await btn(p,'前の仲間').click();
      assert.equal(await heading.textContent(),first);
    });
    await btn(p,'とじる').click();
    await header.click();
    assert.equal(await p.locator('.team-heading[aria-expanded="true"]').count(),0);
    await btn(p,'仲間').click();
    await p.locator('#book-filter').selectOption('owned');
    await p.locator('.book-card[data-value="m001"]').click();
    await btn(p,'次の仲間').click();
    assert.match(await heading.textContent(),/きつねび/);
    await btn(p,'とじる').click();

    for(const [width,height] of screens){
      await p.setViewportSize({width,height});
      for(const name of ['冒険','チーム','仲間','アイテム','召喚','修行','設定']){
        await p.getByRole('navigation').getByRole('button',{name,exact:true}).click();
        const geometry=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.querySelector('#main').scrollWidth]);
        assert(geometry[1]<=geometry[0]&&geometry[2]<=geometry[0],name+' '+geometry);
      }
      if(width===390){await btn(p,'冒険').click();await shot(p,'11-mobile');}
      console.log(width+'×'+height+' / seven screens');
    }
    await p.setViewportSize({width:1280,height:720});
    await btn(p,'冒険').click();
    await p.locator('[data-action="enemy"][data-value="elite"]').click();
    await btn(p,'チーム編成').click();
    await film(p,'adventure-progress',8300,async()=>{
      await wait(p,350);
      await p.locator('.team-line').filter({has:header}).getByRole('button',{name:'出撃',exact:true}).click();
      await wait(p,1050);
      if(await btn(p,'結果へ').isEnabled())await btn(p,'結果へ').click();
      await btn(p,'冒険を続ける').click();
      assert((await saved(p)).expedition.wins.includes('elite'));
      await wait(p,550);
      await btn(p,'ターン終了').click();
      await p.locator('[data-action="enemy"][data-value="boss"]').click();
      await wait(p,450);
      await btn(p,'出撃！').click();
      await wait(p,1200);
      if(await btn(p,'結果へ').isEnabled())await btn(p,'結果へ').click();
      await btn(p,'次の階へ').click();
      await p.getByRole('heading',{name:'2階 · 草原'}).waitFor();
    });
    assert(urls.has('/style.css?v=0.3')&&urls.has('/src/app.js?v=0.3')&&urls.has('/src/arena.js?v=0.3'));
    assert.deepEqual(errors,[]);
    console.log('v0.3 browser checks passed');
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
