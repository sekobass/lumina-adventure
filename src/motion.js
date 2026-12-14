// Each row is an entry pose, idle pose, wind-up and three attack paths.
// Coordinates are local to the fighter, positive x faces the opponent.
const poses={
  戦士:[[-60,0,-18],[3,-4,4],[-9,3,-12],[[22,0,24],[16,-20,-25],[26,6,45]]],
  魔法:[[0,-55,45],[-4,-8,-5],[0,6,9],[[0,-22,-15],[9,-9,25],[-6,-13,-40]]],
  射撃:[[-35,-20,20],[-5,1,-4],[6,0,6],[[-16,0,-12],[-8,-13,8],[4,-17,-25]]],
  防御:[[0,-70,0],[0,3,0],[-3,6,0],[[12,4,0],[0,-5,-12],[8,0,16]]],
  暗殺:[[-95,8,-40],[7,0,6],[-13,6,15],[[35,-14,180],[24,8,-30],[12,-28,70]]],
  飛行:[[-35,-70,30],[6,-17,-8],[-10,-16,-14],[[22,14,30],[30,-28,20],[12,-22,360]]],
  重量:[[0,-90,-12],[0,-2,-3],[0,10,-7],[[5,-30,0],[9,12,14],[18,6,-16]]],
  回復:[[30,0,-30],[0,-10,4],[0,5,-7],[[0,-16,0],[-10,-6,-18],[10,-6,18]]],
  召喚:[[0,30,180],[-6,-5,8],[-5,3,-15],[[4,-10,35],[0,-18,-35],[0,-8,180]]],
  支援:[[45,-30,15],[5,-6,12],[-6,2,-10],[[8,-9,20],[-8,-9,-20],[0,-20,25]]]
};
export function profile(unit){
  const number=Number(unit.id?.slice(1))||unit.slot+1;
  const type=poses[unit.type]?unit.type:({heal:'回復',pierce:'射撃',guard:'防御',magic:'魔法',haste:'支援'})[unit.effect]||
    ({scout:'暗殺',support:'支援',magic:'魔法',guard:'防御'})[unit.role]||'戦士';
  const [entry,idle,ready,attacks]=poses[type];
  const side=unit.key.startsWith('1')?-1:1;
  const pose=([x,y,r])=>({transform:'translate('+x*side+'px,'+y+'px) rotate('+r*side+'deg)'});
  return {type,number,name:unit.name,rarity:unit.rarity||1,seed:(number*137)%211,entry:pose(entry),idle:pose(idle),ready:pose(ready),
    attack:pose(attacks[number%3]),glyph:'✦☄➶⬡◆羽岩♥♞♫'[Object.keys(poses).indexOf(type)]};
}

// Hit time remains 48% of a turn. Every path is relative to the home slot.
export function travel(v,from,to,dir,width){
  const dx=to.x-from.x,dy=to.y-from.y;
  const reach=dx-dir*Math.min(Math.abs(dx)*.21,65);
  const move=(x,y,scale,offset,angle=0)=>({
    transform:'translate(calc(-50% + '+x+'px),calc(-100% + '+y+'px)) scale('+scale+') rotate('+angle*dir+'deg)',offset
  });
  const start=move(0,0,1,0),end=move(0,0,1,1);
  const pace=.11+v.seed%7*.012;
  const height=Math.max(12,Math.min(from.y-100,145+v.seed%70));
  switch(v.mode){
    case 'flight':
      return [start,move(dx*.08,-height*.6,1.1,.14,-18),move(dx*.38,-height,1.15,.26,-8),
        move(dx*.72,-height*.8+dy*.16,1.27,.37,25),move(reach,dy,1.37,.48,36),
        move(dx*.76,dy*.55-75,1.23,.68,-15),move(dx*.25,-height*.6,1.1,.84,-22),end];
    case 'dash':{
      const behind=Math.max(58,Math.min(width-58,to.x+dir*82))-from.x;
      return [start,move(-dir*25,4,.83,pace),move(dx*.53,-48,1,.28,18),
        move(behind,dy-38,1.16,.39,-24),move(behind,dy,1.24,.48,-18),
        move(reach,dy-28,1.14,.63,15),move(dx*.3,8,1,.75),end];
    }
    case 'heavy':
      return [start,move(-dir*16,12,1.12,.22,-15),move(dx*.55,-height*.58,1.42,.38,-18),
        move(reach,dy+7,1.45,.48,14),move(reach,dy,1.32,.67),end];
    case 'guard':{
      const front=width*(dir>0?.46:.54)-from.x;
      return [start,move(front*.66,-45,1.15,.2),move(front,0,1.3,.38),move(front,0,1.3,.8),end];
    }
    case 'shot':
      return [start,move(-dir*32,-12,1.15,.25,-12),move(dir*16,-15,1.2,.32,7),move(-dir*30,1,1,.4,-14),end];
    default:
      return [start,move(-dir*25,8,.94,pace),move(dx*.48,dy*.5-18-v.seed%74,1.18,.32),
        move(reach,dy,1.29,.48),move(reach-dir*12,dy,1.17,.61),end];
  }
}
