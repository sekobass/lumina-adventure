const {chromium}=require(process.env.LUMINA_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
(async()=>{
  const {newGame,saveKey,stages}=await import('../src/game.js');
  const {stageImage}=await import('../src/scenery.js');
  const {prepareExpedition,beginExpedition}=await import('../src/expedition.js');
  const browser=await chromium.launch({executablePath:process.env.LUMINA_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    for(const [width,height,floor,enemy] of [[1280,720,1,'scout'],[1366,768,51,'scout'],[1440,960,100,'boss']]){
      const p=await browser.newPage({viewport:{width,height}});
      p.setDefaultTimeout(5000);
      const errors=[],requests=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
      p.on('request',r=>{if(r.resourceType()==='image'&&r.url().includes('/backgrounds/v022/'))requests.push(r.url())});
      const g=prepareExpedition(newGame());
      g.started=true;
      g.frontier=g.unlocked=floor;
      g.cleared=floor-1;
      beginExpedition(g,floor);
      if(enemy==='boss')g.expedition.wins.push('scout');
      await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[saveKey,JSON.stringify(g)]);
      await p.goto(process.env.LUMINA_URL||'http://127.0.0.1:4178/');
      await p.locator('[data-action=start]').first().click();
      const image=stageImage(stages[floor-1]);
      for(const selector of ['.adventure-v3','.battlefield']){
        const field=p.locator(selector);
        await field.waitFor();
        const bg=await field.evaluate(el=>getComputedStyle(el).backgroundImage);
        assert(bg.includes(image),bg);
        await p.evaluate(async path=>{
          const img=new Image();
          img.src='./lumina_assets/'+path;
          await img.decode();
        },image);
        const bounds=await field.boundingBox();
        assert(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=width+1&&bounds.y+bounds.height<=height+1);
        if(selector==='.adventure-v3')await p.locator('[data-action=enemy][data-value='+enemy+']').first().click();
      }
      await p.locator('.fighter img').first().waitFor();
      await p.waitForTimeout(1300);
      if(process.env.SCENE_CAPTURE)await p.screenshot({path:process.env.SCENE_CAPTURE+'/'+floor+'.jpg'});
      assert.equal(new Set(requests).size,1);
      await p.locator('[data-action=skip]').click();
      await p.locator('dialog').waitFor();
      assert.deepEqual(errors,[]);
      console.log(width,height,floor,image);
      await p.close();
    }
  }finally{await browser.close()}
})();
