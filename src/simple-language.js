import {nextXp} from './game.js?v=0.6';

export const regionNames={meadow:'くさはら',forest:'もり',stream:'かわ',cave:'どうくつ',volcano:'かざん',snow:'ゆきの はら',ruins:'いせき',tower:'まほうの とう'};
export const elementLabels={fire:'ほのお',water:'みず',wood:'くさ',light:'ひかり',dark:'やみ'};
export const encounterLabels={scout:'てき',elite:'つよい てき',boss:'ボス'};
export const roleLabels={'物理攻撃':'こうげき','魔法攻撃':'まほう','回復':'なかまを げんきに','防御':'なかまを まもる','味方強化':'なかまを おうえん','状態異常':'てきを じゃまする','特殊攻撃':'うしろを ねらう'};
export const studyLabels={reading:'文を よむ',word:'文の さんすう',calculation:'けいさん',language:'かん字と ことば',science:'りか・しゃかい'};
export const xpRemaining=member=>member.level>=999?0:Math.max(0,nextXp(member.level)-member.xp);

const moves={'一撃':'ひとふり','魔法':'まほう','守り':'まもり','いやし':'いやし','狙撃':'ねらいうち','炎':'ほのお','追い風':'おいかぜ','封印':'じゃま','子守歌':'こもりうた','光技':'ひかりの わざ'};
export function simpleSkillName(name){
  for(const [suffix,label] of Object.entries(moves)) {
    if(name.endsWith('の'+suffix))return name.slice(0,-suffix.length)+' '+label;
  }
  return name;
}
const effects={
  strike:'てきの まえを こうげき！', magic:'まほうで てきを こうげき！',
  pierce:'てきの うしろを ねらう！', heal:'なかまを げんきにする！',
  guard:'なかまを まもる！', haste:'なかまを はやくする！',
  burn:'てきを やけどにする！', weaken:'てきを よわくする！', sleep:'てきを ねむらせる！'
};
export function simpleSkill(species,info){
  const move=species.effect;
  const strength=text=>{
    if(move==='heal')return text.replace('HP ','＋');
    if(move==='guard'||move==='haste')return text.replace('／',' · ').replace('行動','回');
    return text.split('基準 ')[1];
  };
  return {
    name:simpleSkillName(info.name),effect:effects[move],normal:strength(info.normal),ultimate:strength(info.ultimate),
    label:({heal:'たいりょく',guard:'まもり',haste:'すばやさ'})[move]??'わざの つよさ（めやす）',
    hint:({sleep:'ねむった てきは '+info.duration.replace('行動','回')+' おやすみ',burn:'やけどで '+info.duration.replace('行動','回')+' ダメージ'})[move]??'',
    position:info.position==='前衛'?'まえ':'うしろ'
  };
}

const messages={
  '未編成':'チームに 入っていない','出撃済み':'おやすみ中','出撃済みの仲間を含む':'おやすみ中の なかまがいる','全員戦闘不能':'みんな たおれた','戦闘不能の仲間を含む':'たおれた なかまがいる','出撃可能':'たたかえる',
  '仲間を編成しよう':'なかまを えらぼう！','出撃済みの仲間がいる。ターン終了で再出撃できます':'おやすみ中！ 次のターンへ','出撃済みの仲間がいる':'おやすみ中の なかまがいるよ','ターン終了で回復しよう':'次のターンで げんきになるよ',
  '冒険を開始しよう':'ぼうけんを はじめよう','敵を選ぼう':'てきを えらぼう','撃破済み':'たおした','通常敵か強敵を先に倒そう':'てきを たおして カギを ゲット！',
  '冒険を開始してください。':'ぼうけんを はじめよう！','この敵は撃破済みです。別の敵を選んでください。':'もう たおしたよ。ちがう てきを えらぼう！','先に通常敵か強敵を倒してカギを手に入れてください。':'てきを たおして カギを ゲット！',
  'このチームは出撃済みです。':'このチームは おやすみ中！ ','出撃済みの仲間がいます。':'おやすみ中の なかまがいるよ。 ','このチームは全員戦闘不能です。':'みんな たおれたよ。 ',
  '別のチームを選ぶか、ターンを終了してください。':'ほかの チームか「次のターンへ」を えらぼう。','別のチームを選ぶか、ターンを終了して遠征を終えてください。':'ほかの チームで たたかうか、ぼうけんを おわろう。',
  '出撃する仲間を編成するか、別のチームを選んでください。':'なかまを 入れるか、ほかの チームを えらぼう。',
  '100階のボスを倒した！ 冒険達成！':'100かいの ボスを たおした！ クリア！','ボス撃破！ 次の階へ進もう！':'ボスを たおした！ 次の かいへ！','ターンを使い切った。仲間を整えて再挑戦しよう！':'ターンが おわったよ。もう一度 たたかおう！',
  '撤退した。仲間を整えて再挑戦しよう！':'にげたよ。また ぼうけんに 出よう！','仲間を編成して出撃しよう！':'なかまを えらぼう！','このターンは全チーム出撃済み！':'ぜんぶの チームが おやすみ中！','出撃できるチームがいないよ！':'たたかえる チームが いないよ！','ターンを終了して遠征を終えよう！':'「次のターンへ」で おわるよ。','ターン終了で再出撃できるよ！':'「次のターンへ」で また たたかえるよ！',
  'カギを手に入れた！ ボスを倒そう！':'カギを ゲット！ ボスを たおそう！','敵を倒してカギを手に入れよう！':'てきを たおして カギを ゲット！',
  'チームは50まで作れます。':'チームは 50こまでだよ。','未編成の仲間がいません':'チームに 入っていない なかまが いないよ'
};
const messagePattern=new RegExp(Object.keys(messages).sort((a,b)=>b.length-a.length).join('|'),'g');
export const simpleMessage=text=>String(text).replace(messagePattern,key=>messages[key]);
export function battleLabel(text){
  if(text.startsWith('必殺技・'))return 'ひっさつわざ · '+simpleSkillName(text.slice(4));
  const common={'通常攻撃':'こうげき','魔法攻撃':'まほう','眠りでおやすみ':'ねむって おやすみ'};
  return common[text]??simpleSkillName(text);
}

const itemWords={
  '修行の光':'しゅぎょうの ひかり','竜騎士':'りゅうきし','騎士':'きし','白銀':'ぎん','魔導書':'まほうの 本','魔導':'まほう','司祭':'しさい','軽装':'かるい','忍び装束':'にんじゃの ふく','巫女の装束':'みこの ふく','海賊':'かいぞく','首飾り':'ネックレス','指輪':'ゆびわ','護符':'おふだ','鉱石':'こうせき','鉄':'てつ','銀':'ぎん','金':'きん','木':'き','炎':'ほのお','氷':'こおり','雷':'かみなり','光':'ひかり','闇':'やみ','鎧':'よろい','革':'かわ','鎖':'くさり','服':'ふく','布':'ぬの','長弓':'ながい ゆみ','弓':'ゆみ','槍':'やり','斧':'おの','杖':'つえ','扇':'おうぎ','鎌':'かま','短剣':'たんけん','大剣':'大きな けん','剣':'けん','経験の証':'レベルアップの メダル','回避のお守り':'よける おまもり','お守り':'おまもり','体力':'たいりょく','魔力':'まほう','知恵':'ちえ','幸運':'ラッキー','命':'いのち','守り':'まもり','速さ':'はやさ','力':'ちから','風':'かぜ','精霊':'せいれい','妖精':'ようせい','獣':'けもの','毛皮':'けがわ','進化':'しんか','強化':'つよさ','巻物':'まきもの','蘇生':'よみがえり','回復':'かいふく','雫':'しずく','竜':'りゅう','牙':'きば','羽':'はね','旅人':'たびびと','樹':'き','衣':'ころも','薬':'くすり','粉':'こな','実':'み','上やくそう':'いい やくそう','魔石':'まほうの いし','石':'いし','黒':'くろ','水':'みず','王':'おうさま'
};
const itemPattern=new RegExp(Object.keys(itemWords).sort((a,b)=>b.length-a.length).join('|'),'g');
export const itemName=item=>item.name.replace(itemPattern,key=>itemWords[key]).replaceAll('の','の ');
export function simpleReward(text){
  return text.replaceAll('強化素材','つよくする アイテム').replaceAll('装備交換券','そうびチケット')
    .replaceAll('進化素材','しんかアイテム').replaceAll('覚醒素材','パワーアップアイテム')
    .replaceAll('召喚','なかま').replaceAll('交換券','チケット');
}
