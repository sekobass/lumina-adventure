const {chromium}=require(process.env.LUMINA_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMINA_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.LUMINA_URL||'http://127.0.0.1:4178/');
  await p.locator('.version').waitFor();
  for(const [id,expected,phase] of [
    ['m101','rush'],['m116','fire'],['m117','ice'],['m118','storm'],['m119','wind'],
    ['m121','dark'],['m125','light'],['m181','heal'],['m186','spirit','cast'],
    ['m116','cutin','cast'],['m118','rays'],['m116','reduced'],['m120','water'],['m171','earth'],
    ['m161','echo','flight'],['m151','echo','dash'],['m141','barrier','guard'],['m131','arrow','shot'],
    ['m117','prison'],['m117','shard','break'],['m103','punch'],['m116','seal','cast']
  ]){
    const result=await p.evaluate(async({id,expected,phase})=>{
      const {mountArena,playbackTiming}=await import('/src/arena.js?v=0.11');
      const {byId,stages}=await import('/src/game.js?v=0.9');
      window.testArena?.stop();
      document.body.innerHTML='<div class="battlefield" style="width:1240px;height:490px"><div class="field-vignette"></div><div class="battle-message"></div></div><div class="battle-log"><ol></ol></div>';
      const units=[id,'m001','m031','m032'].map((key,i)=>({...byId[key],level:1,key:['0-4','0-2','1-1','1-2'][i],slot:[4,2,1,2][i],stats:{hp:100,atk:20,def:20,mag:20,res:20,spd:20}}));
      const initial=units.map(({key})=>({key,hp:80,max:100}));
      const heal=expected==='heal';
      const event={actor:'0-4',target:id==='m141'?'0-4':heal?'0-2':'1-1',kind:heal?'heal':id==='m141'?'buff':'hit',technique:units[0].effect,element:units[0].element,
        amount:id==='m141'?0:24,ranged:true,label:['cutin','rays'].includes(expected)?'必殺技・'+units[0].skill:units[0].skill,ultimate:['cutin','rays'].includes(expected),state:initial};
      // Advance the event clock deterministically and seek the matching Web Animations.
      let tick;
      const raf=window.requestAnimationFrame;
      window.requestAnimationFrame=fn=>{tick=fn;return 0};
      const arena=window.testArena=mountArena(document.body,stages[0],units,{initial,events:[event],won:true},{reduced:expected==='reduced',finish(){}});
      const {opening,step}=playbackTiming(1,false);
      let now=performance.now();
      const advance=ms=>{while(ms>0){const dt=Math.min(ms,35);tick(now+=dt);ms-=dt;}};
      advance(opening+1);
      const first=new Set(document.getAnimations());
      const time={cast:.35,flight:.26,dash:.4,shot:.39,break:.855,guard:.55}[phase]||.66;
      if(time>.48)advance(step*.49);
      window.requestAnimationFrame=raf;
      arena.pause();
      for(const a of document.getAnimations())a.currentTime=step*(first.has(a)?time:time-.48);
      await Promise.all([...document.images].map(x=>x.decode()));
      return {count:document.querySelectorAll('.arcane').length,found:!!document.querySelector('.arcane.'+expected),
        left:document.querySelector('.fighter').getBoundingClientRect().left,top:document.querySelector('.fighter img').getBoundingClientRect().top};
    },{id,expected,phase});
    if(expected==='reduced')assert.equal(result.count,0);
    else assert(result.found,expected);
    if(phase==='flight')assert(result.top<120);
    if(phase==='dash')assert(result.left>820);
    if(expected==='rush')assert(result.left>580,'rear attacker should close the gap');
    if(process.env.LUMINA_OUTPUT)await p.locator('.battlefield').screenshot({path:path.join(process.env.LUMINA_OUTPUT,(expected==='echo'?phase:expected)+'.png')});
    assert.equal(await p.evaluate(()=>{window.testArena.stop();return document.querySelectorAll('.battle-effect').length}),0);
  }
  assert.deepEqual(errors,[]);
  console.log('22 battle effect scenes passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
