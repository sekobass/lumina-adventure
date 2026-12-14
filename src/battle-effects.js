import {isMagical} from './skill-rules.js?v=0.17';

// Visual themes share the existing five combat affinities.
const colors={water:'#21a8ff',earth:'#ffa649',guard:'#71ebff',fire:'#ff5620',ice:'#70eaff',storm:'#ffdb39',wind:'#69ffd4',dark:'#bb61ff',light:'#ffe584',heal:'#62ffaf',summon:'#bb92ff'};
export function visual(e,m){
  const name=m.name+' '+e.label;
  const theme=e.thunder||/雷|かみなり|らいじゅう/.test(name)?'storm':
    e.technique==='burn'||/ほのお|火の|マグマ/.test(name)?'fire':
    /氷|ゆき|ユキノ|クリスタル/.test(name)?'ice':
    /いわごろう|岩|つちりゅう|石の|山の/.test(name)?'earth':
    /かぜ|風/.test(name)?'wind':/みず|水/.test(name)?'water':
    ({wood:'wind'})[e.element]||e.element;
  const mode=e.kind==='heal'?'heal':e.technique==='guard'?'guard':e.kind==='buff'?'buff':
    m.type==='召喚'?'summon':isMagical(e.technique)||m.type==='魔法'?'spell':
    m.type==='射撃'||e.technique==='pierce'?'shot':
    m.type==='飛行'||/ワイバーン|そらとり|グリフォン/.test(name)?'flight':
    m.type==='暗殺'?'dash':m.type==='重量'?'heavy':'rush';
  return {mode,theme,color:colors[mode]||colors[theme],seed:m.seed,
    blade:/剣|騎士|斧|カイン|レン|くのいち/.test(name)||mode==='dash',
    scale:.94+(m.seed%17)/100,force:e.ultimate?1.28+m.rarity*.08:1};
}
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const radial=(n,shape)=>repeat(n,i=>'<g transform="rotate('+360*i/n+')">'+shape+'</g>');
const seal='<g fill="none" stroke="currentColor" stroke-width="1.6"><circle r="94"/><circle r="87" stroke-width="4" stroke-dasharray="8 3"/><circle r="74"/><circle r="47"/>'+
  radial(2,'<path d="M0 -83 72 42 -72 42Z" stroke="white"/>')+
  radial(12,'<path d="M0 -97 5 -84 0 -72 -5 -84Z" fill="white"/><circle cy="-57" r="3"/>')+'</g>';
const rays=radial(24,'<path d="M-1 0 -3 -45 0 -99 3 -45 1 0" fill="currentColor" opacity=".72"/>');
const visuals={
  barrier:'<path d="M0 -92 Q37 -61 79 -66 Q90 40 0 94 Q-90 40 -79 -66 Q-37 -61 0 -92Z" fill="#1e88c355" stroke="white" stroke-width="4"/><path d="M0 -80 65 -54 Q66 37 0 79 Q-66 37 -65 -54Z" stroke="currentColor" stroke-width="6" fill="none"/><path fill="white" d="M0 -54 11 -8 45 0 11 9 0 53 -11 9 -45 0 -11 -8Z"/>',
  reticle:'<circle r="58" stroke="white" fill="none" stroke-width="3"/>'+radial(4,'<path d="M0 -92V-33" stroke="currentColor" stroke-width="8"/>'),
  water:'<path fill="#0068e9" d="M-100 63 Q-54 39 -34 -26 T52 -77 Q102 -61 68 -18 Q63 -56 28 -31 Q-6 2 45 38 Q78 58 100 37 L100 75 H-100Z"/><path fill="#29ccff" d="M-95 64 Q-56 48 -18 -25 Q10 -68 56 -56 Q-2 -19 20 16 Q38 63 100 51 Q56 76 0 52 Q-54 77 -95 64"/><path stroke="white" stroke-width="7" fill="none" d="M-100 63 Q-54 39 -34 -26 T52 -77 Q102 -61 68 -18 Q63 -56 28 -31 Q-6 2 45 38 Q78 58 100 37"/>',
  earth:'<path d="M-95 44 -46 18 -60 17 0 0 -9 -25 36 -70 4 -19 15 0 81 20 50 20 94 49 21 18 35 17 0 6 -37 19 -29 22Z" fill="#311628" stroke="#ffd868" stroke-width="2"/>',
  stone:'<path d="M-84 -32 -19 -94 50 -70 90 4 46 78 -50 66Z" fill="#935737" stroke="#351f28" stroke-width="9"/><path d="M-84 -32 -19 -94 50 -70 22 -22 -42 3Z" fill="#ffce89"/><path d="M22 -22 90 4 46 78Z" fill="#4f2a31"/>',
  prison:'<path fill="#6cceff46" stroke="white" stroke-width="3" d="M-69 58 -80 -25 -29 -86 40 -75 84 -13 68 64 0 84Z"/><path fill="#e0ffffaa" d="M-80 -25 -29 -86 -45 -24 -69 58Z M40 -75 84 -13 68 64 54 -13Z M-69 58 0 84 68 64 40 44 0 66Z"/><path d="M-80 -25 -45 -24 0 -55 54 -13 84 -13 M-29 -86 0 -55 40 -75 M-45 -24 -36 32 0 66 40 44 54 -13" fill="none" stroke="#dcffff" stroke-width="2"/>',
  shard:'<path fill="#8cdcff" stroke="white" stroke-width="6" d="M0 -100 57 19 0 97 -46 37Z"/><path fill="white" d="M0 -100 57 19 0 27Z"/>',
  punch:radial(9,'<path d="M0 -99 -9 -34 0 -15 12 -49Z" fill="#ffcc56" stroke="#fff" stroke-width="2"/>'),

  rush:'<path fill="currentColor" d="M-99 78 Q-20 -32 98 -79 Q4 -17 -99 78"/><path fill="white" d="M-98 75 Q-14 -18 99 -80 Q-5 -12 -98 75 M-84 -52 -12 -12 -21 -26 88 54 9 11 19 28Z"/>',
  fire:repeat(7,i=>'<g transform="translate('+((i-3)*21)+' 45) scale(1 '+(1.2-Math.abs(i-3)*.2)+')"><path fill="#ff4214" d="M-13 6Q-31 -28 0 -77L0 -55Q18 -85 4 -128Q44 -79 16 -46Q37 -53 31 -76Q42 -20 13 6Z"/><path fill="#ffce35" d="M-7 5Q-21 -11 12 -75Q4 -40 19 -30L24 -40Q29 -6 9 5Z"/><path fill="white" d="M1 4Q-8 -8 12 -31L11 4Z"/></g>'),
  ice:radial(8,'<path fill="#86eeff" fill-opacity=".4" stroke="white" d="M-13 -35 0 -95 15 -58 8 -26Z"/><path fill="#dafcff" d="M0 -95 15 -58 0 -37Z"/>')+
    '<path fill="#70ceff66" stroke="white" stroke-width="2" d="M0 -67 55 -34 53 35 0 65 -55 34 -53 -36Z"/>'+radial(6,'<path fill="none" stroke="white" stroke-width="2" d="M0 -36V0 M-9 -28 0 -19 9 -28"/>'),
  storm:'<path fill="currentColor" d="M95 -120 10 -41 37 -49 -25 6 5 -5 -60 71 -18 4 -45 19 3 -34 -24 -23Z"/><path stroke="white" stroke-width="4" fill="none" d="M95 -120 -10 -30 21 -41 -35 13 -8 0 -60 71 M-7 -3 -41 -21 -37 -9 -84 -51 M-10 4 38 -12 29 5 77 -17"/>',
  wind:repeat(6,i=>'<g transform="translate('+Math.sin(i*2)*11+' '+(68-i*26)+') scale('+(0.24+i*.15)+' 1)"><path fill="none" stroke="currentColor" stroke-width="8" d="M-87 5 C-66 -32 105 -32 84 -4 S-96 30 -85 -2"/><path fill="white" d="M-92 0 Q-48 25 94 -7 Q36 24 -92 0"/></g>'),
  dark:radial(10,'<path fill="#160424" d="M0 0 Q-98 -22 0 -95 Q-49 -40 16 -15Z"/>')+'<circle r="43" fill="#10031f" stroke="currentColor" stroke-width="4"/>',
  light:rays+seal+'<path fill="white" d="M0 -100 8 -8 68 0 8 8 0 100 -8 8 -68 0 -8 -8Z"/>',
  heal:'<circle r="72" fill="#34f89927" stroke="white" stroke-width="3"/>'+radial(8,'<path fill="white" d="M-4 -98H4V-90H12V-82H4V-74H-4V-82H-12V-90H-4Z"/>'),
  seal,rays
};

// All nodes and animations belong to the current turn's cleanup and playback controls.
export function effects(field,effect,animate,duration){
  const mid={x:field.clientWidth/2,y:field.clientHeight/2};
  const size=Math.min(field.clientHeight*.53,field.clientWidth*.32);
  function paint(shape,p,color,width,frames,time=1,z=30){
    const el=effect('arcane '+shape,p,color);
    el.setAttribute('aria-hidden','true');
    el.style.width=width+'px';
    el.style.zIndex=z;
    if(visuals[shape])el.innerHTML='<svg viewBox="-100 -100 200 200">'+visuals[shape]+'</svg>';
    animate(el,frames,duration*time);
    return el;
  }
  const expand=(end,spin=0)=>[
    {transform:'scale(.3)',opacity:.2},
    {transform:'scale('+end*.88+') rotate('+spin*.6+'deg)',opacity:1,offset:.36},
    {transform:'scale('+end+') rotate('+spin+'deg)',opacity:0}
  ];
  function prepare(e,v,from,to,actor,dir){
    const {mode,color}=v;
    if(mode==='guard'){
      const front={x:mid.x*(1+dir*.06),y:from.y};
      paint('barrier',front,color,size*1.45,[
        {opacity:0,transform:'scale(.1)'},{opacity:0,offset:.2},
        {opacity:1,transform:'scale(1)',offset:.44},{opacity:.94,offset:.82},{opacity:0}
      ]);
    }
    if(mode==='dash'||mode==='flight'){
      for(let i=1;i<=4;i++){
        const t=i/5;
        const ghost=paint('echo',{x:from.x+(to.x-from.x)*t,
          y:mode==='flight'?Math.max(70,from.y-155*Math.sin(Math.PI*t)):from.y+(to.y-from.y)*t-35},
          color,actor.clientWidth,[{opacity:0},{opacity:0,offset:t*.41},{opacity:.48,offset:t*.41+.19},{opacity:0}],.71,19);
        ghost.append(actor.querySelector('img').cloneNode());
      }
    }
    if(mode==='shot'){
      paint('reticle',to,color,size*.84,[{transform:'scale(1.3)'},{transform:'scale(.54) rotate(90deg)'},{opacity:0}],.54);
      const dx=to.x-from.x,dy=to.y-from.y;
      const angle=' rotate('+Math.atan2(dy,dx)+'rad)';
      paint('arrow',from,color,size*.76,[{opacity:0,transform:angle},
        {opacity:0,transform:angle,offset:.47},{opacity:1,transform:angle,offset:.56},
        {transform:'translate('+dx+'px,'+dy+'px)'+angle,opacity:1,offset:.92},
        {transform:'translate('+dx+'px,'+dy+'px)'+angle,opacity:0}],.52,32);
    }

    if(e.ultimate){
      paint('seal',mid,color,mid.y*2.25,expand(1.35,132),1,5);
      paint('shade',mid,color,mid.x*2,[{opacity:0},{opacity:.78,offset:.18},{opacity:.64,offset:.7},{opacity:0}],1,2);
      const banner=paint('cutin',{x:mid.x,y:mid.y*.46},color,mid.x*1.65,[
        {transform:'translateX('+(-dir*85)+'%)',opacity:0},{transform:'translateX(0)',opacity:1,offset:.28},
        {transform:'translateX(4%)',opacity:1,offset:.66},{transform:'translateX(70%)',opacity:0}
      ],.67,38);
      banner.append(actor.querySelector('img').cloneNode(),document.createTextNode(e.label));
    }
    if(['spell','heal','summon'].includes(mode)){
      paint('seal',from,color,size,expand(1.16,110),.82,9);
      paint('seal',{x:from.x,y:from.y+size*.24},color,size,[
        {transform:'scale(0)'},{transform:'scale(1.1,.31) rotate(60deg)',offset:.32},
        {transform:'scale(1.3,.32) rotate(180deg)',opacity:0}
      ],.91);
      if(mode==='spell')paint('seal',mid,color,Math.max(mid.y*2,mid.x*1.14),[
        {opacity:0,transform:'scale(.5)'},{opacity:.54,offset:.47},{opacity:0,transform:'rotate(68deg) scale(1.28)'}
      ],1,4);
      if(mode==='summon'){
        const gate={x:from.x+(to.x-from.x)*.35,y:from.y};
        paint('seal',gate,color,size*1.55,expand(1.2,-95),.85);
        const spirit=paint('spirit',gate,color,size*.87,[
          {transform:'scale(0)',opacity:0},{transform:'translateY(-18%) scale(1.1)',opacity:1,offset:.38},
          {transform:'translate('+(to.x-gate.x)+'px,'+(to.y-gate.y)+'px) scale(1.4)',opacity:.95,offset:.75},
          {transform:'translate('+(to.x-gate.x)+'px,'+(to.y-gate.y)+'px) scale(1.7)',opacity:0}
        ],.76,34);
        const img=document.createElement('img');
        img.src=new URL('../lumina_assets/characters/m031.png',import.meta.url);
        img.style.transform='scaleX('+(-dir)+')';
        spirit.append(img);
      }
    }
  }
  function impact(e,v,p,dir){
    const {mode,color,theme}=v;
    const w=size*v.scale*v.force;
    if(e.ultimate){
      paint('rays',p,color,mid.x*2,expand(1.4,18),.52,6).style.filter='none';
      for(let i=0;i<3;i++)paint('ring',{x:mid.x*(1+dir*.48),y:mid.y*(.48+i*.51)},color,w,expand(1.42),.52,23);
    }
    if(e.guarded)paint('barrier',p,colors.guard,size,expand(1.1),.52,34);
    if(mode==='buff'||mode==='guard')return;
    const shape=mode==='heal'?'heal':theme;
    const close=['rush','dash','flight','heavy'].includes(mode);
    const wide=mode==='spell'||mode==='summon'||e.ultimate;
    if(close&&v.blade){
      const edge={x:p.x-dir*mid.x*.29,y:p.y};
      paint('rush',edge,color,mid.x*1.53,expand(1.15,dir*10),.49,35);
    }else if(close){
      for(let i=0;i<3;i++){
        const frames=expand(1.3,i*20);
        frames[0].opacity=0;
        frames[1].offset=.19+i*.26;
        paint('punch',{x:p.x+(i-1)*46,y:p.y+(i%2?24:-15)},color,w*.6,frames,.48);
      }
    }
    if(!v.fast&&(close||e.ultimate)){
      const intensity=mode==='heavy'?1.5:e.ultimate?v.force:.78;
      animate(field,[0,-6,5,-3,0].map(x=>({transform:'translate('+x*dir+'px,'+x*intensity+'px)'})),duration*.42);
    }
    const radius=wide?w:w*.72;
    paint('flare',p,color,radius*1.45,expand(1),.38,7);
    if(shape==='heal'||shape==='dark'){
      paint('ring',p,color,radius*.78,expand(1.55),.5);
      if(shape==='heal')paint('ring',p,'#ffdf67',radius*.58,expand(1.38),.5);
    }
    if(shape==='fire'&&wide)paint('punch',p,'#ffab24',radius*1.6,expand(1.22,-18),.41,21);
    if(shape==='ice'){
      paint('prison',p,color,size*.94,[{transform:'scale(.35)',opacity:.4},
        {transform:'scale(1)',offset:.24,opacity:1},{offset:.51,opacity:1},{transform:'scale(1.15)',opacity:0}],.5,31);
      for(let i=0;i<(v.fast?4:9);i++){
        const a=i*2*Math.PI/9;
        paint('shard',p,color,size*.25,[{opacity:0},{opacity:0,offset:.35},
          {opacity:1,transform:'translate('+Math.cos(a)*75+'px,'+Math.sin(a)*75+'px) rotate('+i*40+'deg)',offset:.64},
          {opacity:0,transform:'translate('+Math.cos(a)*180+'px,'+Math.sin(a)*180+'px) rotate('+i*70+'deg)'}],.52);
      }
    }
    if(shape==='earth'||mode==='heavy'){
      paint('earth',{x:p.x,y:p.y+48},colors.earth,size*2,expand(1.25),.5,20);
      for(let i=-2;i<=2;i++)paint('stone',{x:p.x+i*65,y:p.y+42},colors.earth,56+14*Math.abs(i),[
        {transform:'translateY(-340px) rotate(120deg)'},{transform:'translateY(0)',offset:.42+Math.abs(i)*.12},
        {opacity:0,transform:'translateY(-40px) rotate(-60deg)'}],.5);
    }
    if(wide||['storm','earth','heal','ice'].includes(shape)){
      const spin={dark:95,wind:15,light:30,heal:42}[shape]||0;
      if(shape!=='earth'){
        const factor={storm:2.4,wind:1.65,water:1.8,fire:1.45,ice:1.21}[shape]||1;
        paint(shape,p,color,radius*factor,expand(1.15,spin),.52,shape==='ice'?8:30);
      }
      if(['light','water','fire'].includes(shape)){
        paint('column',{x:p.x,y:mid.y},color,radius*.67,[
          {transform:'scale(.12,.3)',opacity:.3},{transform:'scale(1,1)',opacity:.83,offset:.34},
          {transform:'scale(1.35,1)',opacity:0}],.52,6);
      }
      if(shape==='dark')paint('mist',mid,color,mid.x*2,[{opacity:0},{opacity:.79},{opacity:0}],.52,8);
      if(shape==='storm'&&!v.fast)paint('flash',p,color,w*1.6,[{opacity:.55},{opacity:0}],.25);
    }
    if(shape==='ice'||v.fast)return;
    for(let i=0;i<10;i++){
      const angle=i*Math.PI/5;
      const lift=['heal','fire','wind'].includes(shape);
      const x=Math.cos(angle)*radius*.53,y=lift?-radius*(.3+i%4*.14):Math.sin(angle)*radius*.53;
      paint('mote',{x:p.x+(lift?x*.72:0),y:p.y+(lift?radius*.2:0)},color,6+i%4*2,[
        {opacity:1},{transform:'translate('+x*(lift?.3:1)+'px,'+y+'px) rotate(120deg)',opacity:0}
      ],.49,33);
    }
  }
  return {prepare,impact};
}
