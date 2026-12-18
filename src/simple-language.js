import {nextXp} from './game.js?v=0.22';

export const regionNames={meadow:'草原',forest:'森',stream:'川',cave:'どうくつ',volcano:'火山',snow:'雪原',ruins:'いせき',tower:'まほうのとう'};
export const elementLabels={fire:'ほのお',water:'水',wood:'草',light:'光',dark:'やみ'};
export const encounterLabels={scout:'てき',elite:'強いてき',boss:'ボス'};
export const roleLabels={'物理攻撃':'たたく','魔法攻撃':'まほう','回復':'なかまを元気に','防御':'なかまを守る','味方強化':'なかまをおうえん','状態異常':'てきをじゃまする','特殊攻撃':'後ろをねらう'};
export const studyLabels={reading:'文を読む',word:'算数の文しょう問題',calculation:'計算',language:'漢字とことば',science:'理科・社会',logic:'論理・推理'};
export const xpRemaining=member=>member.level>=999?0:Math.max(0,nextXp(member.level)-member.xp);

const moves={'一撃':'ひとふり','魔法':'まほう','守り':'守り','いやし':'いやし','狙撃':'ねらいうち','炎':'ほのお','追い風':'おいかぜ','封印':'じゃま','子守歌':'子守歌','光技':'光のわざ'};
export function simpleSkillName(name){
  for(const [suffix,label] of Object.entries(moves)) {
    if(name.endsWith('の'+suffix))return name.slice(0,-suffix.length)+label;
  }
  return name;
}
const effects={
  strike:'前のてきをたたく！', magic:'まほうでてきをたたく！',
  pierce:'てきの後ろをねらう！', heal:'なかまを元気にする！',
  guard:'なかまを守る！', haste:'なかまを速くする！',
  burn:'てきをやけどにする！', weaken:'てきを弱くする！', sleep:'てきをねむらせる！'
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
    label:({heal:'体力',guard:'守り',haste:'すばやさ'})[move]??'わざの強さ（目安）',
    hint:({sleep:'ねむったてきは'+info.duration.replace('行動','回')+'お休み',burn:'やけどで'+info.duration.replace('行動','回')+'ダメージ'})[move]??'',
    position:info.position==='前衛'?'前':'後ろ'
  };
}

const messages={
  '未編成':'チームに入っていない','出撃済み':'おやすみ中','出撃済みの仲間を含む':'おやすみ中のなかまがいる','全員戦闘不能':'みんなたおれた','戦闘不能の仲間を含む':'たおれたなかまがいる','出撃可能':'たたかえる',
  '仲間を編成しよう':'なかまをえらぼう！','出撃済みの仲間がいる。ターン終了で再出撃できます':'おやすみ中！ 次のターンへ','出撃済みの仲間がいる':'おやすみ中のなかまがいるよ','ターン終了で回復しよう':'次のターンで元気になるよ',
  '冒険を開始しよう':'ぼうけんを始めよう','敵を選ぼう':'てきをえらぼう','撃破済み':'たおした','通常敵か強敵を先に倒そう':'てきをたおしてカギを手に入れよう！',
  '冒険を開始してください。':'ぼうけんを始めよう！','この敵は撃破済みです。別の敵を選んでください。':'もうたおしたよ。ちがうてきをえらぼう！','先に通常敵か強敵を倒してカギを手に入れてください。':'てきをたおしてカギを手に入れよう！',
  'このチームは出撃済みです。':'このチームはおやすみ中！ ','出撃済みの仲間がいます。':'おやすみ中のなかまがいるよ。 ','このチームは全員戦闘不能です。':'みんなたおれたよ。 ',
  '別のチームを選ぶか、ターンを終了してください。':'ほかのチームか「次のターンへ」をえらぼう。','別のチームを選ぶか、ターンを終了して遠征を終えてください。':'ほかのチームでたたかうか、ぼうけんを終わろう。',
  '出撃する仲間を編成するか、別のチームを選んでください。':'なかまを入れるか、ほかのチームをえらぼう。',
  '100階のボスを倒した！ 冒険達成！':'100階のボスをたおした！ クリア！','ボス撃破！ 次の階へ進もう！':'ボスをたおした！ 次の階へ！','ターンを使い切った。仲間を整えて再挑戦しよう！':'ターンが終わったよ。もう一度たたかおう！',
  '撤退した。仲間を整えて再挑戦しよう！':'にげたよ。またぼうけんに出よう！','仲間を編成して出撃しよう！':'なかまをえらぼう！','このターンは全チーム出撃済み！':'全部のチームがおやすみ中！','出撃できるチームがいないよ！':'たたかえるチームがいないよ！','ターンを終了して遠征を終えよう！':'「次のターンへ」で終わるよ。','ターン終了で再出撃できるよ！':'「次のターンへ」でまたたたかえるよ！',
  'カギを手に入れた！ ボスを倒そう！':'カギを手に入れた！ ボスをたおそう！','敵を倒してカギを手に入れよう！':'てきをたおしてカギを手に入れよう！',
  'チームは50まで作れます。':'チームは 50こまでだよ。','未編成の仲間がいません':'チームに入っていないなかまがいないよ'
};
const messagePattern=new RegExp(Object.keys(messages).sort((a,b)=>b.length-a.length).join('|'),'g');
export const simpleMessage=text=>String(text).replace(messagePattern,key=>messages[key]);
export function battleLabel(text){
  if(text.startsWith('必殺技・'))return 'ひっさつわざ · '+simpleSkillName(text.slice(4));
  const common={'通常攻撃':'たたく','魔法攻撃':'まほう','眠りでおやすみ':'ねむっておやすみ'};
  return common[text]??simpleSkillName(text);
}

const itemWords={
  '修行の光':'学習の光','竜騎士':'りゅうきし','騎士':'きし','白銀':'ぎん','魔導書':'まほうの本','魔導':'まほう','司祭':'しさい','軽装':'かるい','忍び装束':'にんじゃのふく','巫女の装束':'みこのふく','海賊':'かいぞく','首飾り':'ネックレス','指輪':'ゆびわ','護符':'おふだ','鉱石':'こうせき','鉄':'てつ','銀':'ぎん','金':'金','木':'木','炎':'ほのお','氷':'氷','雷':'かみなり','光':'光','闇':'やみ','鎧':'よろい','革':'かわ','鎖':'くさり','服':'ふく','布':'ぬの','長弓':'ながいゆみ','弓':'ゆみ','槍':'やり','斧':'おの','杖':'つえ','扇':'おうぎ','鎌':'かま','短剣':'たんけん','大剣':'大きなけん','剣':'けん','経験の証':'レベルアップのメダル','回避のお守り':'よけるお守り','お守り':'お守り','体力':'体力','魔力':'まほう','知恵':'ちえ','幸運':'ラッキー','命':'いのち','守り':'守り','速さ':'速さ','力':'力','風':'風','精霊':'せいれい','妖精':'ようせい','獣':'けもの','毛皮':'けがわ','進化':'進化','強化':'強さ','巻物':'まきもの','蘇生':'よみがえり','回復':'かいふく','雫':'しずく','竜':'りゅう','牙':'きば','羽':'はね','旅人':'たびびと','樹':'き','衣':'ころも','薬':'くすり','粉':'こな','実':'み','上やくそう':'いいやくそう','魔石':'まほうのいし','石':'石','黒':'黒','水':'水','王':'おうさま'
};
const itemPattern=new RegExp(Object.keys(itemWords).sort((a,b)=>b.length-a.length).join('|'),'g');
export const itemName=item=>item.name.replace(itemPattern,key=>itemWords[key]).replace(/([ぁ-んァ-ヶ一-龯]) (?=[ぁ-んァ-ヶ一-龯])/g,'$1');
export function simpleReward(text){
  return text.replaceAll('強化素材','強くするアイテム').replaceAll('装備交換券','そうびチケット')
    .replaceAll('進化素材','進化アイテム').replaceAll('覚醒素材','パワーアップアイテム')
    .replaceAll('召喚','なかま').replaceAll('交換券','チケット');
}

export function childSkillDetails(species,info){
  const move=species.effect;
  const lines=[
    'わざが出る：ふつうは'+info.actualChance+'%',
    info.guarantee+'回目はかならず出る。'+info.every+'回ごとにひっさつわざ！',
    'ねむっている時はわざが出ない。'
  ];
  if(move==='heal')lines.push('体力ゲージが一番少ないなかま1体を元気にする。','みんなの体力がいっぱいならまほうでたたく。','たおれたなかまは元気にできない。');
  else if(move==='guard'||move==='haste'){
    const [factor,normal]=info.normal.match(/[\d.]+/g).map(Number);
    const ultimate=Number(info.ultimate.match(/[\d.]+/g)[1]);
    lines.push('たおれていないなかま全員（自分も）の'+(move==='guard'?'守り':'速さ')+'が'+Math.round((factor-1)*100)+'%アップ！','ふつうは'+normal+'回、ひっさつわざは'+ultimate+'回分。');
  }else{
    lines.push(move==='pierce'?'後ろのてき1体をねらう。':'前のてき1体をねらう。','ねらう場所にてきがいなければ、ほかのてきをねらう。','わざの強さは目安。てきによってダメージは変わる。');
    if(info.status){
      if(move==='sleep')lines.push('ねむると次の1回は動けない。');
      if(move==='burn')lines.push('やけどで'+info.duration.replace('行動','回')+'ダメージを受ける。');
      if(move==='weaken')lines.push('てきのたたく力と守りが弱くなる。');
      lines.push('ねむりなどがきく：'+info.statusChance+'%（ひっさつわざ：'+info.ultimateStatusChance+'%）');
    }
  }
  return lines;
}
