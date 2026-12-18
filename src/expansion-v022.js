import additions from '../lumina_assets/v022/roster.json' with {type:'json'};

const roleType={fighter:'戦士',guard:'防御',magic:'魔法',scout:'暗殺',support:'回復'};
const special={
 m221:['pierce','水晶の尾針'],m222:['strike','月角のはさみ'],m223:['guard','城甲の守り'],
 m224:['pierce','葉刃の連撃'],m225:['sleep','月羽の粉'],m226:['heal','赤星のいやし'],
 m227:['haste','ほたるの導き'],m228:['weaken','影の糸'],m229:['pierce','蜂槍の一撃'],
 m231:['magic','星を読む光'],m232:['guard','巨象の大かべ'],m233:['strike','紫角の突進'],
 m234:['burn','炎のほうこう'],m235:['pierce','影豹の牙'],m236:['pierce','雷速の爪'],
 m237:['guard','大角の守り'],m238:['guard','水の大盾'],m245:['magic','星書の魔法'],
 m246:['strike','金翼の突撃'],m247:['haste','虹羽の舞'],m248:['weaken','紫毒の息'],
 m253:['strike','岩拳の一撃'],m255:['sleep','夢のまくら'],m258:['magic','星の占い'],
 m265:['pierce','雪豹の爪'],m266:['magic','錦鯉の大波'],m268:['magic','波の魔法'],
 m270:['guard','歯車の岩壁'],
 m271:['heal','ふたばのいやし'],m272:['heal','桜花のいのり'],m273:['guard','つぼみの守り'],
 m274:['strike','バラのとげ'],m275:['magic','太陽の光'],m276:['heal','百合の光'],
 m277:['heal','蓮のしずく'],m278:['weaken','大花の毒粉'],m279:['sleep','紫花の香り'],
 m280:['magic','青鈴のしずく'],m281:['strike','大きなかみつき'],m282:['weaken','袋草のしばり'],
 m283:['strike','牙のかみつき'],m284:['sleep','露のねばり'],m285:['strike','とげの一撃'],
 m286:['guard','とげのかべ'],m287:['strike','千本とげ'],m288:['heal','若葉のしずく'],
 m289:['strike','竹の連撃'],m290:['guard','大樹の守り'],m291:['sleep','柳のゆらぎ'],
 m292:['heal','桜吹雪のいのり'],m293:['guard','切株のかべ'],m294:['strike','大地の根'],
 m295:['guard','森王の大かべ'],m296:['pierce','つるの一撃'],m297:['weaken','紫つるのしばり'],
 m298:['strike','葉っぱの拳'],m299:['pierce','シダの葉刃'],m300:['sleep','根っこの叫び'],
 m301:['strike','人参キック'],m302:['strike','大根の一撃'],m303:['heal','かぶの元気'],
 m304:['weaken','玉葱の涙'],m305:['guard','土の守り'],m306:['burn','かぼちゃの炎'],
 m307:['strike','くだもののとげ'],m308:['guard','かたい果実'],m309:['magic','ぶどうの光'],
 m310:['heal','赤傘のいやし'],m311:['weaken','毒キノコの粉'],m312:['magic','青光の胞子'],
 m313:['guard','巨傘の守り'],m314:['heal','こけのしずく'],m315:['guard','花苔の盾'],
 m316:['heal','四葉の幸運'],m317:['pierce','綿毛の風'],m318:['strike','牙花のかみつき'],
 m319:['sleep','女王の花粉'],m320:['heal','灯りのいやし']
};
export function expansion(existing){
 const roles={fighter:'strike',guard:'guard',magic:'magic',scout:'pierce',support:'heal'};
 // Match plant stats and class to their custom technique.
 const plantRoles={heal:'support',guard:'guard',strike:'fighter',pierce:'scout',
   magic:'magic',sleep:'magic',burn:'magic',weaken:'magic'};
 return additions.map((entry,i)=>{
   const m={...entry};
   const [effect,skill]=special[m.id]??[roles[m.role],m.name+'の力'];
   if(m.category==='plant')m.role=plantRoles[effect]??m.role;
   const candidates=existing.filter(x=>!x.secret&&x.rarity===m.rarity&&x.role===m.role);
   const fallback=existing.filter(x=>!x.secret&&x.rarity===m.rarity);
   const options=candidates.length?candidates:fallback;
   const template=options[i%options.length];
   const type=[232,233,237,238,253,270,287,290,295,313,315].includes(Number(m.id.slice(1)))?'重量':
      [225,227,244,246,247,269,317].includes(Number(m.id.slice(1)))?'飛行':roleType[m.role];
   return {...m,base:[...template.base],effect,skill,type,evolutionSkill:skill+'・極',evolution:m.id,evolutionLevel:6,dropStage:null};
 });
}
