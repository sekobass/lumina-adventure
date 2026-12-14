import {profile} from './motion.js';
import {battleLabel} from './simple-language.js?v=0.9';
// Uses the tower battle's event snapshots and windup → impact → recovery model.
import {art,regions,power,rank} from './game.js?v=0.9';

const tones={fire:'#ffac59',wood:'#a8f49b',water:'#8eeaff',light:'#fff4a0',dark:'#e7a3ff'};
export const playbackTiming=(count,boss,{rate=.75}={})=>({
  opening:(boss?480:230)/rate,
  step:Math.max(88,Math.min(305,(boss?16800:15300)/Math.max(1,count)))/rate
});
export function mountArena(root,stage,units,result,{reduced=false,initialSpeed=1,finish}) {
  const field=root.querySelector('.battlefield');
  const message=root.querySelector('.battle-message');
  field.style.backgroundImage='url("'+art(regions[stage.region].image)+'")';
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
    motions.set(unit.key,motion);
    node.querySelector('.fighter-art').style.animation='none';
    if(!reduced){
      const img=node.querySelector('img');
      const idle=img.animate([rest,motion.idle,rest],{duration:980+motion.number%13*65,iterations:Infinity});
      idle.currentTime=i*173;
      const enter=node.querySelector('.fighter-art').animate([motion.entry,rest],280);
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
  let speed=initialSpeed,paused=false,closed=false,index=0,elapsed=0,impact=false,stepNodes=[],last=performance.now(),frame;
  const {opening,step:duration}=playbackTiming(result.events.length,stage.boss);
  const center=node=>({
    x:field.clientWidth*parseFloat(node.style.left)/100,
    y:field.clientHeight*parseFloat(node.style.top)/100-node.offsetHeight*.33
  });
  function animate(node,frames,ms) {
    const a=node.animate(frames,{duration:ms,fill:'both',easing:'ease-in-out'});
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
  function windup(e) {
    const actor=positions.get(e.actor),target=positions.get(e.target);
    if(e.ultimate) {message.textContent=battleLabel(e.label);field.classList.add('ultimate-glow');}
    if(reduced || e.kind==='status') return;
    const m=motions.get(e.actor);
    animate(actor.querySelector('.fighter-art'),[rest,{...m.ready,offset:.22},{...m.attack,offset:.48},rest],duration);
    if(e.ultimate||m.type==='召喚'||e.kind==='buff'){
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
    if(e.kind==='buff')return;
    const from=center(actor),to=center(target);
    if(e.ranged || e.kind==='heal'||['射撃','召喚','魔法'].includes(m.type)) {
      const orb=effect('projectile',from,tones[e.element]);
      if(m.type==='射撃'){orb.style.width='42px';orb.style.height='5px';}
      if(m.type==='召喚')orb.textContent='♞';
      animate(orb,[{transform:'translate(0,0) scale(.55)'},{transform:'translate('+(to.x-from.x)*.55+'px,'+((to.y-from.y)*.55-24)+'px) scale(1.15)',offset:.55},{transform:'translate('+(to.x-from.x)+'px,'+(to.y-from.y)+'px) scale(.6)'}],duration*.48);
    } else {
      const dx=(to.x-from.x)*.84,dy=to.y-from.y;
      actor.style.zIndex=25;
      animate(actor,[{transform:'translate(-50%,-100%)'},{transform:'translate(calc(-50% + '+dx+'px),calc(-100% + '+dy+'px)) scale(1.13)',offset:.48},{transform:'translate(-50%,-100%)'}],duration*.97);
    }
  }
  function land(e) {
    const target=positions.get(e.target),p=center(target),healing=e.kind==='heal';
    state(e.state);
    if(!reduced&&e.guarded){
      const back=e.target.startsWith('1')?34:-34;
      animate(target.querySelector('img'),[rest,{transform:'translate('+back+'px,-18px)'},rest],duration*.5);
    }
    const entry=document.createElement('li');
    entry.textContent=battleLabel(e.label)+(e.amount?' '+e.amount:'');
    root.querySelector('.battle-log ol').prepend(entry);
    if(!e.ultimate) message.textContent=battleLabel(e.label);
    if(e.amount) {
      const color=healing?'#c7ffb9':e.critical?'#ffe392':'#fff4e7';
      const number=effect('damage',p,color,(healing?'+':'−')+e.amount);
      animate(number,[{opacity:1,transform:'translate(-50%,0) scale(1.1)'},{opacity:.9,offset:.55},{opacity:0,transform:'translate(-50%,-34px)'}],duration*.52);
      if(!reduced) {
        const burst=effect('impact',p,tones[e.element]);
        animate(burst,[{opacity:1,transform:'translate(-50%,-50%) scale(.2)'},{opacity:0,transform:'translate(-50%,-50%) scale(1.6)'}],duration*.42);
        if(!healing) {
          const direction=e.target.startsWith('1')?1:-1;
          animate(target.querySelector('.fighter-art'),[{transform:'translateX(0)'},{transform:'translateX('+direction*22+'px) rotate('+direction*8+'deg)',filter:'brightness(1.5)',offset:.35},{transform:'translateX(0)'}],duration*.46);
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
        if(elapsed>=650){closed=true;finish(result.won);return;}
      } else if(index===0) {
        if(elapsed>=opening) {elapsed-=opening;index++;message.textContent='たたかいスタート！';if(result.events[0]) windup(result.events[0]);}
      } else {
        const event=result.events[index-1];
        if(event && elapsed>=duration*.48&&!impact) {impact=true;land(event);}
        if(!event||elapsed>=duration) {
          clean();index++;elapsed-=duration;impact=false;
          const next=result.events[index-1];
          if(!next) {
            if(reduced){closed=true;finish(result.won);return;}
            ending=true;elapsed=0;
            for(const [key,node] of positions){
              const win=(key[0]==='0')===result.won&&!node.classList.contains('knocked-out');
              animate(node.querySelector('.fighter-art'),win?
                [rest,{transform:'translateY(-25px) rotate(10deg)'},rest,{transform:'translateY(-14px)'},rest]:
                [rest,{transform:'translateY(15px) rotate(72deg)',opacity:.4}],600);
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
