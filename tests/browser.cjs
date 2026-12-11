const {chromium}=require(process.env.LUMINA_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const output=process.env.LUMINA_OUTPUT||'/tmp/lumina-captures';
const url=process.env.LUMINA_URL||'http://127.0.0.1:4173/';
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const widths=[[1280,720],[1024,600],[1366,768],[1280,800],[1440,900],[390,844],[320,740]];
const saveKey='lumina-adventure-v1';

async function capture(p,name){
  await p.screenshot({path:path.join(output,name+'.png')});
}
async function film(p,name,action,ms,shotFrame){
  const dir=await fs.mkdtemp('/tmp/lumina-frames-');
  await action();
  const start=Date.now();
  let i=0;
  while(Date.now()-start<ms){
    const file=path.join(dir,String(i).padStart(4,'0')+'.jpg');
    await p.screenshot({path:file,type:'jpeg',quality:76});
    if(i===shotFrame)await capture(p,name);
    i++;
    const delay=start+i*115-Date.now();
    if(delay>0)await new Promise(r=>setTimeout(r,delay));
  }
  execFileSync('ffmpeg',['-v','error','-y','-framerate','9','-i',path.join(dir,'%04d.jpg'),'-vf','scale=960:-2','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',path.join(output,name+'.mp4')]);
  await fs.rm(dir,{recursive:true});
}
async function expectLayout(p,field=false){
  const v=await p.evaluate(()=>{
    const el=document.querySelector('.battlefield'), speed=document.querySelector('.speed');
    return {width:document.documentElement.scrollWidth,viewport:innerWidth,field:el?.getBoundingClientRect().bottom,speed:speed?.getBoundingClientRect().top,height:innerHeight};
  });
  assert(v.width<=v.viewport,JSON.stringify(v));
  if(field)assert(v.field<=v.height&&v.speed>=0,JSON.stringify(v));
}
(async()=>{
  await fs.mkdir(output,{recursive:true});
  const b=await chromium.launch({executablePath:process.env.LUMINA_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
  try {
    const p=await b.newPage({viewport:{width:1280,height:720},acceptDownloads:true});
    p.on('dialog',d=>d.accept());
    const errors=[];p.on('pageerror',error=>errors.push(error.message));
    await p.goto(url);await p.locator('.title-friends img').first().waitFor();
    await capture(p,'01-title');
    await button(p,'冒険をはじめる').click();
    await button(p,'広場へ').click();
    await capture(p,'02-home');
    await button(p,'チーム').click();
    await capture(p,'03-teams');
    await button(p,'チームを作る').click();
    await p.locator('[data-team="t2"][data-slot="0"]').selectOption('u1');
    assert.equal(await p.locator('[data-team="t2"][data-slot="1"] option[value="u1"]').count(),0);
    await button(p,'広場').click();
    await film(p,'04-battle',()=>button(p,'出発！').click(),5200,19);
    await button(p,'一時停止').click();
    const hp=await p.locator('.fighter progress').evaluateAll(x=>x.map(y=>y.value));
    await p.waitForTimeout(500);
    assert.deepEqual(await p.locator('.fighter progress').evaluateAll(x=>x.map(y=>y.value)),hp);
    await button(p,'4倍').click();await button(p,'再開').click();
    await p.getByText('おおかみるが仲間になった！',{exact:true}).waitFor({timeout:18000});
    await capture(p,'06-recruit');
    await button(p,'チームを変更').click();
    await button(p,'図鑑').click();
    assert.equal(await p.locator('.book-card').count(),100);
    await capture(p,'07-book');
    await p.locator('.book-card[data-value="m001"]').click();
    await capture(p,'08-status');
    await p.locator('[data-equip="weapon"]').selectOption('i001');
    await button(p,'修行').click();await button(p,'問題に挑戦').click();await button(p,'ヒント').click();
    await capture(p,'10-training');
    await p.locator('.answers button').first().click();
    await p.locator('.feedback').waitFor();
    await button(p,'保護者').click();
    const [csv]=await Promise.all([p.waitForEvent('download'),button(p,'CSVを書き出す').click()]);
    assert.equal(csv.suggestedFilename(),'lumina-training.csv');
    const backup=await p.evaluate(k=>localStorage.getItem(k),saveKey);
    assert.equal(JSON.parse(backup).history[0].hinted,true);
    await p.evaluate(({k,backup})=>{
      const g=JSON.parse(backup);g.unlocked=5;g.members.u1.level=7;g.members.u1.xp=0;g.materials.evolve=1;
      localStorage.setItem(k,JSON.stringify(g));
    },{k:saveKey,backup});
    await p.reload();await button(p,'つづきから').click();
    await film(p,'05-boss',()=>button(p,'出発！').click(),5200,9);
    await button(p,'図鑑').click();await p.locator('.book-card[data-value="m001"]').click();
    await film(p,'09-evolution',()=>button(p,'進化 ×1').click(),3000,18);
    assert.match(await p.locator('dialog h2').textContent(),/へ進化した！/);
    await button(p,'とじる').click();
    for(const [width,height] of widths){
      await p.setViewportSize({width,height});
      await p.reload();await expectLayout(p);await button(p,'つづきから').click();
      for(const name of ['チーム','図鑑','修行','冒険','広場']){
        await button(p,name).click();await expectLayout(p);
      }
      await button(p,'出発！').click();
      await expectLayout(p,true);
      await button(p,'広場').click();
      console.log(width+'×'+height+' / title, home, teams, book, training, adventure, battle');
    }
    assert.deepEqual(errors,[]);
    console.log('Browser checks passed');
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
