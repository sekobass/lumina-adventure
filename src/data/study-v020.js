
const names=['あおい','けんた','ゆい','はると','みさき','そうた','りん','なお','まこと','ひなた'];
const objects=['本','カード','ノート','手紙','地図','写真','しおり','折り紙','メモ','絵'];
const places=['教室','図書室','玄関','体育館','音楽室','公園','集会室','児童館','工作室','会議室'];
const colors=['赤','青','黄','緑','白'];
const pick=(a,i)=>a[i%a.length];
const q=(subject,i,unit,level,text,answer,wrong,hint,explanation,passage)=>({id:'v020-'+subject+'-'+(i+1),subject,unit,level,text,answer:String(answer),options:[answer,...wrong].map(String),hint,explanation,...(passage?{title:unit,passage,evidence:passage}:{})});
const numeric=(subject,i,unit,level,text,n,hint,explanation)=>q(subject,i,unit,level,text,n,[n+1,n+2,n===0?3:n-1],hint,explanation);
function reading(i){
 const level=1+i%5, j=Math.floor(i/5), a=pick(names,j),b=pick(names,j+3),o=pick(objects,Math.floor(j/10)),p=pick(places,j+Math.floor(j/10)), c=pick(colors,j+2),d=pick(colors,j+3);
 const long=i>=400;
 const lead=long?'朝、先生はみんなに、持ち物を置いた場所を覚えておくように話しました。休み時間になり、二人は次の活動の準備を始めました。':'';
 const tail=long?'そのあと二人は先生の話を聞き、元の場所へ戻りました。先生は、使った物は決めた場所へ戻すように伝えました。':'';
 const body=lead+a+'は'+c+'の箱に'+o+'を入れました。'+b+'は'+d+'の箱に鉛筆を入れました。'+a+'は自分の箱を'+p+'の机の下に置きました。'+tail;
 const opts=[p+'の机の下',p+'の机の上','玄関の棚','校庭のすみ'];
 const defs=[
 ['場所を読む',o+'の入った箱はどこにありますか？',opts[0],opts.slice(1),'最後に箱を置いた場所を読む。'],
 ['人物を読む',o+'を箱に入れたのはだれですか？',a,[b,'先生',pick(names,j+6)],'初めにした行動の人物を探す。'],
 ['色を読む',o+'が入っている箱は何色ですか？',c,[d,pick(colors,j+4),pick(colors,j)],'物と箱の色を結び付ける。'],
 ['情報を結ぶ',a+'が机の下に置いた箱の中には何が入っていますか？',o,['鉛筆','消しゴム','定規'],'だれの箱かを確認する。'],
 ['情報を結ぶ',d+'の箱に物を入れた人と物の組み合わせは？',b+'・鉛筆',[a+'・鉛筆',b+'・'+o,a+'・'+o],'色、人物、物を順に確認する。']
 ];
 const [unit,text,answer,wrong,hint]=defs[(i%5+j)%5];
 return q('reading',i,(long?'長文・':'短文・')+unit,level,text,answer,wrong,hint,'文章によると、答えは「'+answer+'」です。',body);
}
function word(i){
 const level=1+i%5,j=Math.floor(i/5),a=12+j,b=3+j%7,n=2+j%5, obj=pick(objects,j), who=pick(names,j+2);
 const defs=[
 [who+'は'+obj+'を'+a+'個持っています。さらに'+b+'個もらいました。全部で何個？',a+b,a+'＋'+b],
 [who+'は'+obj+'を'+a+'個持っています。'+b+'個を友達に渡しました。残りは何個？',a-b,a+'－'+b],
 [obj+'が1箱に'+a+'個ずつ入っています。'+n+'箱と、ばらの'+b+'個があります。全部で何個？',a*n+b,a+'×'+n+'＋'+b],
 ['赤い袋に'+a*n+'個、青い袋に'+b+'個の玉があります。赤い袋の玉だけを'+n+'人に等しく分けると1人何個？',a,a*n+'÷'+n],
 ['1冊'+(a*10)+'円の本を'+n+'冊買い、'+(a*n*10+b*10)+'円を出しました。おつりは何円？',b*10,a*n*10+b*10+'－'+a*10+'×'+n]
 ];
 const [text,answer,eq]=defs[level-1];
 return numeric('word',i,'文章題',level,text,answer,'必要な数と求めるものを整理する。',eq+'＝'+answer+'。');
}
function calc(i){
 const level=1+i%5,j=Math.floor(i/5),a=23+j*3,b=7+j%11;
 const [eq,n]=[[a+'＋'+b,a+b],[a+'－'+b,a-b],[a+'×'+b,a*b],[a*b+'÷'+b,a],['（'+a+'＋'+b+'）×3',(a+b)*3]][level-1];
 return numeric('calculation',i,'計算',level,eq+'＝？',n,'計算の順番に注意する。',eq+'＝'+n+'。');
}
function logic(i){
 const j=Math.floor(i/5),level=1+i%5,a=pick(names,j),b=pick(names,j+1),c=pick(names,j+2),d=pick(names,j+3);
 const obj=pick(objects,Math.floor(j/10)),place=pick(places,j+Math.floor(j/10)),n=10+j;
 const defs=[
 [a+'は'+b+'より先に'+place+'へ来ました。'+b+'は'+c+'より先に来ました。最初に来たのは？',a,[b,c,'不明'],'先に来た順を並べる。'],
 [a+'は'+b+'より'+obj+'を多く持ち、'+c+'は'+b+'より少なく持っています。一番少ないのは？',c,[a,b,'不明'],'多い順に並べる。'],
 ['赤、青、黄、緑の順に'+obj+'を並べ、同じ順番を繰り返します。'+n+'番目の色は？',colors[(n-1)%4],colors.slice(0,4).filter(x=>x!==colors[(n-1)%4]),'4個ずつのまとまりを考える。'],
 [a+'は'+b+'より前、'+c+'は'+a+'より前、'+d+'は'+b+'より後ろに'+place+'で'+obj+'を持って並びます。2番目は？',a,[b,c,d],'前後の条件を一つずつつなぐ。'],
 ['赤い箱には'+n+'個、青い箱には赤より3個多く、白い箱には青より5個少なく'+obj+'があります。一番少ない箱は？','白い箱',['赤い箱','青い箱','同じ'],'箱ごとの個数を比べる。']
 ];
 const [text,answer,wrong,hint]=defs[level-1];
 return q('logic',i,'条件整理',level,text,answer,wrong,hint,'条件を順に整理すると「'+answer+'」になります。');
}
const vocab=[['協力','力を合わせる'],['観察','よく見て調べる'],['予想','先のことを考える'],['比較','違いや同じ点を調べる'],['準備','前もって用意する'],['原因','物事が起きたもと'],['結果','物事の起きたあとに生じたこと'],['記録','後で分かるように残す'],['確認','確かめる'],['工夫','よりよくする方法を考える'],['整列','順序よく並ぶ'],['説明','分かるように伝える'],['選択','選ぶこと'],['集中','一つのことに注意を向ける'],['計画','前もって進め方を決める'],['変更','変えること'],['安全','危険がないこと'],['理由','なぜそうしたかというわけ'],['目的','目指すこと'],['判断','考えて決める']];
function language(i){
 const j=i%20,k=Math.floor(i/20),[w,m]=vocab[j],wrong=[1,4,7].map(n=>vocab[(j+n)%20][1]);
 const who=pick(names,k),place=pick(places,k);
 return q('language',i,'語彙',1+k%5,who+'は'+place+'で「'+w+'」という言葉を学びました。この言葉の意味は？',m,wrong,'言葉が表す行動や状態を考える。',w+'は「'+m+'」という意味です。');
}
const facts=[['植物が光を受けて養分を作る働き','光合成'],['水が水蒸気になる変化','蒸発'],['水蒸気が水滴になる変化','凝結'],['液体の水が氷になる変化','凝固'],['氷が水になる変化','融解'],['電流が流れる道','回路'],['磁石の同じ極の間に働く力','しりぞけ合う力'],['動物が酸素を取り入れる働き','呼吸'],['地震のゆれの強さを地点ごとに表すもの','震度'],['地震そのものの規模を表すもの','マグニチュード'],['地域の危険な場所を示す地図','ハザードマップ'],['住民に本を貸す公共施設','図書館'],['火事を消す仕事をする機関','消防署'],['田に水を運ぶための水路','用水路'],['品物を作る産業','製造業'],['魚や貝をとる産業','漁業'],['農作物を育てる産業','農業'],['使える物をそのまま再利用すること','リユース'],['資源として作り直すこと','リサイクル'],['国の法律を作る機関','国会']];
function science(i){
 const j=i%20,k=Math.floor(i/20),[clue,answer]=facts[j],wrong=[1,5,9].map(n=>facts[(j+n)%20][1]);
 return q('science',i,'基礎知識',1+k%5,pick(names,k)+'の学習カードです。「'+clue+'」に当てはまる言葉は？',answer,wrong,'説明に合う言葉を選ぶ。',clue+'は「'+answer+'」です。');
}
export const refreshed=[...Array.from({length:600},(_,i)=>reading(i)),...Array.from({length:400},(_,i)=>word(i)),...Array.from({length:200},(_,i)=>calc(i)),...Array.from({length:200},(_,i)=>language(i)),...Array.from({length:400},(_,i)=>logic(i)),...Array.from({length:200},(_,i)=>science(i))];
// Replay the saved per-subject answers, so difficulty survives a reload without a save migration.
export function adaptiveLevel(history,subject){
 let level=1,correctStreak=0,wrongStreak=0;
 for(const h of history){
  if(h.subject!==subject)continue;
  if(h.correct){
   wrongStreak=0;
   if(++correctStreak===5){
    level=Math.min(5,level+1);
    correctStreak=0;
   }
  }else{
   correctStreak=0;
   if(++wrongStreak===3){
    level=Math.max(1,level-1);
    wrongStreak=0;
   }
  }
 }
 return level;
}

// At beginner reading levels, do not serve the long-passage variants merely
// because their nominal question level is low. Keep the existing IDs and answers.
export function difficultyPool(pool,level,subject){
 const matching=pool.filter(q=>q.level===level);
 if(!matching.length)return pool;
 if(subject==='reading'&&level<=2){
  const short=matching.filter(q=>!q.unit?.startsWith('長文・'));
  if(short.length)return short;
 }
 return matching;
}
