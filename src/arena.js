import {stageImage} from "./scenery.js";
import {effects,visual} from './battle-effects.js';
import {profile,travel} from './motion.js?v=0.23';
import {battleLabel} from './simple-language.js?v=0.23';
// Uses the tower battle's event snapshots and windup → impact → recovery model.
import {art,power,rank} from './game.js?v=0.23';

const tones={fire:'#ffac59',wood:'#a8f49b',water:'#8eeaff',light:'#fff4a0',dark:'#e7a3ff'};
export const playbackTiming=(count,boss,{rate=.45}={})=>({
  opening:(boss?480:230)/rate,
  step:Math.max(190,Math.min(305,(boss?16800:15300)/Math.max(1,count)))/rate
});
// Real, unpaused reading time: named skills remain visible until the next action.
export function skillCaptionHold(event,speed=1) {
  if(!event||event.kind==='status')return 0;
  if(event.ultimate)return speed>=4?1200:speed>=2?2000:3000;
  if(!event.label||event.label==='通常攻撃'||event.label==='魔法攻撃')return 0;
  return speed>=4?800:speed>=2?1400:2000;
}
export function mountArena(root,stage,units,result,{reduced=false,initialSpeed=1,finish}) {
  const field=root.querySelector('.battlefield');
  const message=root.querySelector('.battle-message');
  field.style.backgroundImage='url("'+art(stageImage(stage))+'")';
  const positions=new Map(),motions=new Map(),continuous=new Set();
  const rest={transform:'none'};
  let ending=false;
  for(const [i,unit] of units.entries()) {
    const side=Number(unit.key[0]);
    const row=unit.slot%3;
    const back=unit.slot>=3;
    const x=(back?[12,16,9]:[38,28,39])[row];
    const y=(back?37:44)+row*22;
    const node=document.createElement('div');
    node.className='fighter'+(unit.boss?' boss-unit':'');
    node.style.cssText='left:'+(side?100-x:x)+'%;top:'+y+'%;z-index:'+(10+row*2+Number(!back));
    node.innerHTML='<div class="fighter-label"><b></b><progress></progress></div><div class="fighter-art"><img alt=""></div>';
    node.querySelector('b').textContent=unit.name+' Lv.'+unit.level+' '+rank(power(unit.stats));
    node.querySelector('img').src=art(unit.image);
    const motion=profile(unit);
    if(!reduced&&motion.type==='召喚')new Image().src=art('characters/m031.png');
    motions.set(unit.key,motion);
    node.querySelector('.fighter-art').style.animation='none';
    if(!reduced){
      const img=node.querySelector('img');
      const idle=img.animate([rest,motion.idle,rest],{duration:980+motion.number%13*65,iterations:Infinity});
      idle.currentTime=i*173;
      const enter=node.querySelector('.fighter-art').animate([motion.entry,rest],350+motion.seed%160);
      enter.onfinish=()=>continuous.delete(enter);
      for(const a of [idle,enter]){a.playbackRate=initialSpeed;continuous.add(a);}
    }
    field.append(node);
    positions.set(unit.key,node);
  }
  function state(snapshot) {
    for(const {key,hp,max} of snapshot) {
      const node=positions.get(key);
      const bar=node.querySelector('progress');
      bar.max=max;bar.value=hp;bar.setAttribute('aria-label',hp+' / '+max+' 体力');
      node.classList.toggle('knocked-out',hp===0);
    }
  }
  state(result.initial);
  const animations=new Set();
  let speed=initialSpeed,paused=false,closed=false,index=0,elapsed=0,captionElapsed=0,impact=false,stepNodes=[],last=performance.now(),frame;
  const {opening,step:duration}=playbackTiming(result.events.length,stage.boss);
  const center=node=>({
    x:field.clientWidth*parseFloat(node.style.left)/100,
    y:field.clientHeight*parseFloat(node.style.top)/100-node.offsetHeight*.33
  });
  function animate(node,frames,ms,easing='ease-in-out') {
    const a=node.animate(frames,{duration:ms,fill:'both',easing});
    a.playbackRate=speed;
    animations.add(a);
    return a;
  }
  function effect(kind,p,color,text='') {
    const node=document.createElement('span');
    node.className='battle-effect '+kind;
    node.textContent=text;
    node.style.cssText='left:'+p.x+'px;top:'+p.y+'px;--effect:'+color;
    field.append(node);stepNodes.push(node);return node;
  }
  const fx=effects(field,effect,animate,duration);
  function look(e){
    return visual(e,motions.get(e.actor));
  }
  function windup(e) {
    const actor=positions.get(e.actor),target=positions.get(e.target);
    captionElapsed=0;
    message.classList.toggle('named-skill',skillCaptionHold(e,speed)>0);
    message.classList.toggle('ultimate-caption',Boolean(e.ultimate));
    if(skillCaptionHold(e,speed)>0)message.textContent=battleLabel(e.label);
    if(e.ultimate)field.classList.add('ultimate-glow');
    if(reduced || e.kind==='status') return;
    const m=motions.get(e.actor);
    const v=look(e),dir=e.actor.startsWith('0')?1:-1;
    const from=center(actor),to=center(target);
    v.fast=speed>=4||duration/speed<150;
    fx.prepare(e,v,from,to,actor,dir);
    const cast=['spell','summon','heal'].includes(v.mode);
    if(cast||v.mode==='flight'||v.mode==='dash'){
      animate(actor.querySelector('.fighter-label'),[{opacity:1},{opacity:0,offset:.12},{opacity:0,offset:.8},{opacity:1}],duration);
    }
    const turn=dir*(m.seed%2?1:-1);
    const rise=Math.max(25,Math.min(from.y-91,80+m.seed%45));
    const frames=cast?[rest,{transform:'translateY(-'+rise+'px) rotate('+turn*180+'deg) scale(1.1)',offset:.21},
      {transform:'translateY(-'+rise+'px) rotate('+turn*360+'deg) scale(1.3)',offset:.43},
      {transform:'translateY(-20%) rotate('+turn*375+'deg) scale(1.12)',offset:.66},
      {transform:'rotate('+turn*360+'deg)'}]:
      [rest,{...m.ready,offset:.22},{...m.attack,offset:.48},rest];
    animate(actor.querySelector('.fighter-art'),frames,duration,'linear');
    if(!v.fast&&(e.ultimate||e.kind==='buff')){
      const p=center(target);
      const spiral=m.number%2;
      for(let i=0;i<8;i++){
        const angle=Math.PI*i/4;
        const spark=effect('sigil',p,tones[e.element],m.glyph);
        const point=(r,a)=>({transform:'translate('+r*Math.cos(a)+'px,'+r*Math.sin(a)+'px)'});
        animate(spark,[{...point(spiral?80:0,angle),opacity:0},
          {...point(44,angle+spiral),opacity:1},{...point(spiral?0:85,angle+spiral*2),opacity:0}],duration);
      }
    }
    if(!cast&&v.mode!=='buff'){
      actor.style.zIndex=25;
      animate(actor,travel(v,from,to,dir,field.clientWidth),duration,'linear');
    }
    if(v.mode==='spell'||v.mode==='heal'){
      const dx=to.x-from.x,dy=to.y-from.y;
      const orb=effect('projectile',from,v.color);
      animate(orb,[{transform:'scale(.5)'},{transform:'translate('+dx*.48+'px,'+(dy*.48-58)+'px) scale(1.6)'},
        {transform:'translate('+dx+'px,'+dy+'px)',opacity:0}],duration*.5);
    }
  }
  function land(e) {
    const target=positions.get(e.target),p=center(target),healing=e.kind==='heal';
    state(e.state);
    if(!reduced&&e.kind==='buff'&&e.ultimate)fx.impact(e,look(e),p,e.actor.startsWith('0')?1:-1);
    if(!reduced&&e.guarded){
      const back=e.target.startsWith('1')?34:-34;
      animate(target.querySelector('img'),[rest,{transform:'translate('+back+'px,-18px)'},rest],duration*.5);
    }
    const entry=document.createElement('li');
    entry.textContent=battleLabel(e.label)+(e.amount?' '+e.amount:'');
    root.querySelector('.battle-log ol').prepend(entry);
    if(!skillCaptionHold(e,speed))message.textContent=battleLabel(e.label);
    if(e.amount) {
      const color=healing?'#c7ffb9':e.critical?'#ffe392':'#fff4e7';
      const number=effect('damage',p,color,(healing?'+':'−')+e.amount);
      animate(number,[{opacity:1,transform:'translate(-50%,0) scale(1.1)'},{opacity:.9,offset:.55},{opacity:0,transform:'translate(-50%,-34px)'}],duration*.52);
      if(!reduced) {
        const v=look(e),dir=e.target.startsWith('1')?1:-1;
        v.fast=speed>=4||duration/speed<150;
        if(e.kind!=='status')fx.impact(e,v,p,dir);
        if(!healing){
          const hit=target.querySelector('.fighter-art');
          const ice=v.theme==='ice';
          const seed=motions.get(e.target).seed;
          const fallen=e.state.some(u=>u.key===e.target&&!u.hp);
          if(fallen)animate(target,[{opacity:1},{opacity:.95,offset:.6},{opacity:.18}],duration*.5);
          const tint=ice?'saturate(.4) drop-shadow(0 0 6px cyan)':v.fast?'brightness(1.15)':'brightness(1.9)';
          const lift=ice||e.guarded?0:v.mode==='heavy'||v.theme==='wind'?62:14+seed%22;
          const distance=ice?0:e.guarded?9:Math.min(42+seed%22,field.clientWidth*.06);
          const shocks=v.theme==='storm'&&!v.fast?[1,-1,1,-1,1].map(x=>({transform:'translateX('+dir*(22+13*x)+'px) rotate('+x*12+'deg)',filter:'brightness(1.9)'})):[];
          const rotation=ice?0:v.mode==='heavy'||v.mode==='flight'?165:16+seed%20;
          const end=fallen?{transform:'translateY(32px) rotate('+dir*88+'deg)'}:rest;
          animate(hit,[rest,{transform:'translate('+dir*distance+'px,-'+lift+'px) rotate('+dir*rotation+'deg)',filter:tint},
            ...shocks,{transform:'translateX('+(ice?0:dir*15)+'px) rotate('+(ice?0:-dir*9)+'deg)',filter:ice?tint:'none'},end],duration*.5);
        }
      }
    }
  }
  function clean() {
    for(const a of animations) a.cancel();
    animations.clear();stepNodes.forEach(n=>n.remove());stepNodes=[];
    field.classList.remove('ultimate-glow');
    for(const [key,node] of positions) node.style.zIndex=10+Number(key[2])%3*2+Number(Number(key[2])<3);
  }
  function loop(now) {
    if(closed) return;
    const delta=Math.min(60,now-last);last=now;
    if(!paused) {
      elapsed+=delta*speed;
      if(ending){
        if(elapsed>=1000){closed=true;finish(result.won);return;}
      } else if(index===0) {
        if(elapsed>=opening) {elapsed-=opening;index++;message.textContent='たたかいスタート！';if(result.events[0]) windup(result.events[0]);}
      } else {
        const event=result.events[index-1];
        captionElapsed+=delta;
        if(event && elapsed>=duration*.48&&!impact) {impact=true;land(event);}
        // Do not accelerate the next action to catch up after the reading hold.
        if(!event||(elapsed>=duration&&captionElapsed>=skillCaptionHold(event,speed))) {
          clean();index++;elapsed=0;captionElapsed=0;impact=false;
          const next=result.events[index-1];
          if(!next) {
            if(reduced){closed=true;finish(result.won);return;}
            ending=true;elapsed=0;
            for(const [key,node] of positions){
              const win=(key[0]==='0')===result.won&&!node.classList.contains('knocked-out');
              const seed=motions.get(key).seed;
              animate(node.querySelector('.fighter-art'),win?
                [rest,{transform:'translateY(-'+(25+seed%42)+'px) rotate('+(seed%2?20:-20)+'deg)'},rest,{transform:'translateY(-'+(10+seed%20)+'px)'},rest]:
                [rest,{transform:'translateY(15px) rotate(72deg)',opacity:.4}],950);
            }
          }else windup(next);
        }
      }
    }
    frame=requestAnimationFrame(loop);
  }
  message.textContent=stage.boss?'強いてきだ！ '+units.find(u=>u.boss)?.name:result.combo?'コンボ ×'+result.combo:'たたかうよ！';
  if(stage.boss) field.classList.add('boss-field');
  frame=requestAnimationFrame(loop);
  return {
    speed(value){speed=value;for(const a of [...animations,...continuous]) a.updatePlaybackRate(value);},
    pause(){paused=!paused;field.classList.toggle('paused',paused);for(const a of [...animations,...continuous]) paused?a.pause():a.play();return paused;},
    stop(){closed=true;cancelAnimationFrame(frame);clean();for(const a of continuous)a.cancel();}
  };
}
