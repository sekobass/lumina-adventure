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
  return {type,number,entry:pose(entry),idle:pose(idle),ready:pose(ready),
    attack:pose(attacks[number%3]),glyph:'✦☄➶⬡◆羽岩♥♞♫'[Object.keys(poses).indexOf(type)]};
}
