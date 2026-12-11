const {chromium}=require(process.env.LUMINA_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const output=process.env.LUMINA_OUTPUT||'/tmp/lumina-v4-captures';
const url=process.env.LUMINA_URL||'http://127.0.0.1:4176/';
const key='lumina-adventure-v1';
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
const shot=(p,name)=>p.screenshot({path:path.join(output,name+'.png')});
const saved=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const screens=[[1280,720],[1024,600],[1366,768],[1280,800],[1440,900],[390,844],[320,740]];
const wait=(p,ms)=>p.waitForTimeout(ms);
async function film(p,name,ms,action){
  if(process.env.LUMINA_NO_VIDEO){await action();return;}
  const dir=await fs.mkdtemp('/tmp/lumina-v4-film-');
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
    const {newGame,recruit,addTeam,equip,train,items}=await import('../src/game.js');
    const {prepareExpedition,beginExpedition}=await import('../src/expedition.js');
    const {equipmentPreview}=await import('../src/inventory.js');
    const {questions}=await import('../src/data/questions.js');
    const p=await b.newPage({viewport:{width:1280,height:720},acceptDownloads:true});
    const errors=[],urls=new Set();
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.ok())urls.add(new URL(r.url()).pathname+new URL(r.url()).search);});
    p.on('dialog',d=>d.accept());
    await p.goto(url);await p.getByText('v0.4',{exact:true}).waitFor();
    await btn(p,'最初から').click();await btn(p,'冒険画面へ').click();
    const enemy=id=>p.locator('[data-action="enemy"][data-value="'+id+'"]');
    const finish=async()=>{
      if(await btn(p,'結果へ').isEnabled())await btn(p,'結果へ').click();
      await p.locator('.battle-results').waitFor();
    };
    await shot(p,'01-objective');
    const objectiveFont=await p.locator('.field-goal').evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
    await enemy('boss').click();
    await p.getByRole('alert').getByText(/先に通常敵か強敵を倒して/).waitFor();
    assert.equal((await saved(p)).wins,0);
    await p.locator('.field-foe').first().getByRole('button',{name:/魔物情報/}).click();
    await p.getByRole('heading',{name:'魔物情報'}).waitFor();
    assert.equal((await saved(p)).wins,0);
    await btn(p,'とじる').click();
    await film(p,'enemy-click',3000,async()=>{
      await wait(p,350);
      const {x,y,width,height}=await enemy('scout').boundingBox();
      await p.mouse.dblclick(x+width/2,y+height/2,{delay:70});
      await p.locator('.battlefield').waitFor();
      await shot(p,'02-direct-battle');
      const state=await saved(p);
      assert.equal(state.wins,1);
      assert.equal(state.expedition.used.length,3);
      assert.equal(Object.keys(state.rewards).length,1);
    });
    await finish();
    await btn(p,'冒険を続ける').click();
    await enemy('scout').click();
    await p.getByRole('alert').getByText(/撃破済み/).waitFor();
    await enemy('boss').click();
    await p.getByRole('alert').getByText(/このチームは出撃済み/).waitFor();
    await p.locator('.field-goal').getByText(/全チーム出撃済み/).waitFor();
    assert.equal(await p.locator('.ready-count').textContent(),'出撃可能 0チーム');
    await shot(p,'03-all-spent');
    await film(p,'end-turn',2800,async()=>{
      await wait(p,350);
      await btn(p,'ターン終了').click();
      assert.equal(await p.locator('.ready-count').textContent(),'出撃可能 1チーム');
      await p.getByText(/仲間が再出撃できるよ/).waitFor();
      await shot(p,'04-returned');
      assert.equal((await saved(p)).expedition.remaining,5);
    });
    const final=await saved(p);
    final.expedition.remaining=1;
    final.expedition.used=['u1','u2','u3'];
    final.expedition.hp.u1=0;
    await seed(p,final);
    await p.getByText(/最終ターンのため遠征終了/).waitFor();
    await btn(p,'ターン終了').click();
    assert.equal((await saved(p)).expedition.phase,'timeout');
    assert.equal((await saved(p)).expedition.hp.u1,0);

    const old=newGame();old.started=true;old.unlocked=5;
    for(const q of questions.slice(0,5))train(old,'u1',q,q.answer,true,1450);
    await btn(p,'設定').click();
    await p.locator('#import').setInputFiles({name:'v1.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});
    await p.getByRole('heading',{name:'5階 · 草原'}).waitFor();
    const restored=await saved(p);
    assert.deepEqual(restored.history,old.history);
    assert.equal(restored.materials.gear,old.materials.gear);
    assert.equal(restored.studyCount,5);

    const dense=prepareExpedition(newGame());dense.started=true;dense.sort='name';
    for(let j=0;j<14;j++){
      const t=addTeam(dense);
      t.name='チーム '+String(j+2).padStart(2,'0');
      t.slots[0]=recruit(dense,'m'+String(j+4).padStart(3,'0'),()=>.5);
    }
    dense.teams[0].name='チーム 01';
    dense.openTeam='t2';dense.active='t1';beginExpedition(dense);
    await seed(p,dense);
    await btn(p,'チーム編成').click();
    const rows=p.locator('.team-line');
    assert.equal(await p.locator('.team-heading[aria-expanded="true"]').count(),0);
    assert.equal(await p.locator('.active-team .team-heading').textContent(),'▸チーム 01選択中');
    const order=await p.locator('.team-heading').evaluateAll(list=>list.map(el=>el.dataset.value));
    const shown=await rows.evaluateAll(nodes=>{
      const view=document.querySelector('.team-scroll').getBoundingClientRect();
      return nodes.filter(node=>{const r=node.getBoundingClientRect();return r.top>=view.top&&r.bottom<=view.bottom;}).length;
    });
    assert(shown>=10,'complete collapsed rows: '+shown);
    console.log('1280×720 complete collapsed rows: '+shown+', objective: '+objectiveFont+'px');
    await shot(p,'05-collapsed-selected');
    const team2=p.locator('.team-heading[data-value="t2"]');
    await film(p,'expand-team',3500,async()=>{
      await wait(p,300);await team2.click();await wait(p,500);
      assert.equal((await saved(p)).active,'t1');
      assert.equal(await p.locator('.team-heading[aria-expanded="true"]').count(),1);
      const size=await p.locator('.slot-body .rank-tag').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
      assert(size>=25);
      await shot(p,'06-expanded-ranks');
      await p.locator('.team-heading[data-value="t1"]').click();
    });
    await btn(p,'冒険').click();await btn(p,'チーム編成').click();
    assert.equal(await p.locator('.team-heading[aria-expanded="true"]').count(),0);
    assert.deepEqual(await p.locator('.team-heading').evaluateAll(list=>list.map(el=>el.dataset.value)),order);
    await p.locator('.active-team').getByRole('button',{name:'出撃',exact:true}).click();
    await p.locator('.battlefield').waitFor();await finish();

    const loot=prepareExpedition(newGame());loot.started=true;loot.frontier=loot.unlocked=5;loot.cleared=4;
    for(const m of Object.values(loot.members))m.level=20;
    loot.materials.gear=1;
    equip(loot,'u1','weapon','i001');
    beginExpedition(loot,5);loot.expedition.wins=['scout'];loot.expedition.selected='boss';
    await seed(p,loot);
    await film(p,'loot-and-equip',12200,async()=>{
      await wait(p,350);
      await enemy('boss').click();await wait(p,850);await finish();
      const result=p.locator('.battle-results');
      await result.getByRole('heading',{name:'ITEM GET!'}).waitFor();
      assert.equal(await result.locator('.loot-card').count(),2);
      assert.equal(await result.locator('.loot-card').getByRole('button',{name:'装備する',exact:true}).count(),1);
      await shot(p,'07-item-get');
      const rewards=await saved(p);
      assert.equal(rewards.members.u1.gear.weapon,'i001');
      assert.equal(rewards.inventory.i005,1);
      await wait(p,850);await result.getByRole('button',{name:'装備する',exact:true}).click();
      await p.getByRole('heading',{name:'装備する仲間を選ぶ'}).waitFor();
      await shot(p,'08-item-recipient');
      await wait(p,850);await p.locator('[data-action="item-compare"][data-value="u1"]').click();
      await p.getByRole('heading',{name:'装備前後の比較'}).waitFor();
      const expected=equipmentPreview(rewards,'u1','i005');
      await p.locator('.item-flow').getByText(expected.before.atk+' → '+expected.after.atk,{exact:false}).waitFor();
      assert.equal((await saved(p)).members.u1.gear.weapon,'i001');
      await shot(p,'09-item-comparison');
      await wait(p,1000);await btn(p,'装備を交換する').click();
      await result.getByRole('heading',{name:'ITEM GET!'}).waitFor();
      assert.equal((await saved(p)).members.u1.gear.weapon,'i005');
      assert.deepEqual((await saved(p)).inventory,rewards.inventory);
      await wait(p,800);await result.getByRole('button',{name:'あとで',exact:true}).click();
      await btn(p,'アイテム').click();
      await shot(p,'10-inventory');
    });
    assert.equal((await saved(p)).inventory.i061,1);
    await p.locator('[data-action="use-item"][data-value="i061"]').click();
    await p.locator('[data-action="apply-item"][data-value="u2"]').click();
    assert.equal((await saved(p)).inventory.i061,undefined);
    await p.locator('[data-action="gear-ticket"]').click();
    await btn(p,'あとで').click();
    assert.equal((await saved(p)).inventory.i020,1);
    assert.equal((await saved(p)).members.u1.gear.weapon,'i005');
    await btn(p,'仲間').click();await p.locator('[data-action="book-entry"][data-value="m001"]').click();
    await p.locator('[data-equip="weapon"]').selectOption('i001');
    await p.getByRole('heading',{name:'装備前後の比較'}).waitFor();
    await btn(p,'あとで').click();
    assert.equal((await saved(p)).members.u1.gear.weapon,'i005');
    await p.locator('.status-dialog').waitFor();await btn(p,'とじる').click();
    await btn(p,'アイテム').click();
    await p.locator('[data-action="use-item"][data-value="evolve"]').click();
    await p.locator('[data-action="apply-item"][data-value="u1"]').click();
    assert.equal((await saved(p)).materials.evolve,0);
    assert.equal((await saved(p)).members.u1.species,'m018');

    for(const [width,height] of screens){
      await p.setViewportSize({width,height});
      await seed(p,dense);
      for(const name of ['冒険','チーム','仲間','アイテム','召喚','修行','設定']){
        await p.getByRole('navigation').getByRole('button',{name,exact:true}).click();
        const geometry=await p.evaluate(()=>{
          const main=document.querySelector('#main');
          return [innerWidth,document.documentElement.scrollWidth,main.scrollWidth,main.scrollHeight,main.clientHeight];
        });
        assert(geometry[1]<=geometry[0]&&geometry[2]<=geometry[0],name+' '+geometry);
        if(name==='冒険')assert(geometry[3]<=geometry[4]+2,'adventure vertical overflow '+width+'×'+height+' '+geometry);
        if(['冒険','チーム','仲間'].includes(name))assert(await p.locator('main .rank-tag[class*="rank-"]').count()>0);
      }
      if(width===390){await btn(p,'冒険').click();await shot(p,'11-mobile');}
      console.log(width+'×'+height+' / 7 menus, adventure fits');
    }
    await btn(p,'仲間').click();await p.locator('[data-action="book-entry"][data-value="m001"]').click();
    assert.equal(await p.locator('.status-dialog .portrait .rank-tag').count(),1);
    await btn(p,'とじる').click();
    assert(urls.has('/style.css?v=0.4')&&urls.has('/src/app.js?v=0.4')&&urls.has('/src/inventory.js?v=0.4'));
    assert.deepEqual(errors,[]);
    console.log('v0.4 browser checks passed');
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
