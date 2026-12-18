const {chromium}=require(process.env.LUMINA_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
(async()=>{
 const {newGame,saveKey,train}=await import('../src/game.js');
 const {questions,questionsById}=await import('../src/data/questions.js');
 const browser=await chromium.launch({executablePath:process.env.LUMINA_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  for(const viewport of [{width:1366,height:650},{width:1280,height:600},{width:1920,height:900},{width:390,height:660}]){
   const p=await browser.newPage({viewport});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   const act=(a,v)=>p.locator('[data-action="'+a+'"]'+(v!==undefined?'[data-value="'+v+'"]':'')).first().click();
   const game=newGame();game.started=true;
   const qs=questions.filter(q=>q.subject==='reading'&&q.level===1);
   for(const q of qs.slice(0,10))train(game,'u1',q,q.answer,false,1000);
   for(const q of qs.slice(10,12))train(game,'u1',q,q.options.find(v=>v!==q.answer),false,1000);
   await p.goto(process.env.LUMINA_URL||'http://127.0.0.1:4178/');
   await p.evaluate(([k,g])=>localStorage.setItem(k,JSON.stringify(g)),[saveKey,game]);
   await p.reload();await act('start');await act('nav','study');await act('question');
   const controls=()=>p.locator('.study-fixed-controls').evaluate(e=>{
    const r=e.getBoundingClientRect(),main=e.closest('#main').getBoundingClientRect();
    return r.top>=main.top&&r.bottom<=main.bottom+1&&r.right<=innerWidth+1&&r.left>=0;
   });
   const current=async()=>questionsById[await p.locator('.study-content').getAttribute('data-question')];
   assert.equal((await current()).level,3);
   assert.ok(await controls(),'controls visible before answer '+JSON.stringify(viewport));
   const q=await current();
   const choices=p.locator('.study-choices button');
   const texts=await choices.allTextContents();
   await choices.nth(texts.findIndex(x=>x!==q.answer)).click();
   assert.ok(await controls(),'controls visible after selection');
   await act('confirm-answer');
   assert.ok(await controls(),'controls visible with feedback');
   await p.locator('.study-fixed-controls [data-action="question"]').click();
   const next=await current();assert.equal(next.level,2);
   assert.ok(!next.unit.startsWith('長文・'));
   assert.ok(await controls(),'controls visible next question');
   await p.reload();await act('start');await act('nav','study');await act('question');
   assert.equal((await current()).level,2);
   assert.ok(await controls(),'controls visible after reload');
   assert.deepEqual(errors,[]);
   await p.close();
  }
  console.log('v0.24 study viewport and adaptive difficulty checks passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
