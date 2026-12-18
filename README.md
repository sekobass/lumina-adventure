# ルミナの冒険譚 ～光のかけらと小さな仲間たち～

光のかけらをたどって仲間を見つけ、チームを組んで冒険するブラウザゲーム。戦闘は完全オート。広場からいつでも修行に挑戦できます。

## v0.23

植物のシークレット10体が加わり、通常300体とシークレット30体の計330体になりました。冒険は全100階です。v0.22までに始めた遠征は終了まで以前の敵編成と強さを維持します。次の遠征から21階以上の敵が強くなり、90・95・100階で植物のボスが登場します。

自動テストは `npm test`、難易度比較は `node tests/simulate-v023.js` で実行できます。Chromiumの現行テストは4178番ポートで配信し、別の端末で次を実行します。各旧版の操作記録スクリプトは当時の画面専用です。

```sh
node tests/browser-v09.cjs
node tests/browser-v017.cjs
node tests/browser-scenes.cjs
node tests/browser-effects.cjs
```

## v0.22

[追加の100体](lumina_assets/v022/roster.json)を含む通常300体とシークレット20体の計320体です。単発と10連は同じレア度別の抽選を使い、同じレア度の通常キャラは種類を問わず等確率で出現します。

冒険100階と戦闘は[背景30種類](lumina_assets/backgrounds/v022/roster.json)を共有します。[階ごとの割り当て](src/scenery.js)では、5階ごとに地域の見せ場を配置しています。旧背景8種類は維持しています。

## ローカルで遊ぶ

リポジトリのルートで `python3 -m http.server 4173` を実行し、ブラウザでポート4173を開きます。対応ブラウザは JSON モジュールの import attributes を利用できる現行版です。初回は「冒険をはじめる」から3体が仲間になります。環境内のサーバーから静的ファイルを読み込んだあとは、ゲームのための外部APIや通信は発生しません。セーブはブラウザの保存領域を使います。JSON・CSVは保護者メニューから書き出せます。

GitHub Pages はブランチのルートを配信できる静的構成です。素材 ZIP のうち実行に必要な画像・マニフェストは展開済みです。

## 検証

- `npm test` でデータ、戦闘、50チーム、装備、進化、修行、セーブの自動テストを実行。
- `npm run simulate` で修行量別の攻略を測定。結果と条件は [検証レポート](docs/verification.md) に記載。
- Playwright、Chromium、FFmpeg が利用できる環境で、サーバー起動中に `node tests/browser-v2.cjs` を実行。環境に合わせて `LUMINA_PLAYWRIGHT`、`LUMINA_CHROMIUM`、`LUMINA_OUTPUT`、`LUMINA_URL` を指定できます。
- 提供素材は v0.1。[素材検品表](docs/asset-audit.csv) に188点の現行サイズと公開前の修正対象を記録。

## 第2次開発の冒険

冒険では、通常敵か強敵を倒して守護者への道を開きます。仲間は1ターンに1回出撃でき、HPは戦闘後も残ります。別チームで続けるか、ターンを終えて仲間を回復してください。チーム一覧から選択中の敵へ直接出撃できます。

- [ゲーム進行・GUI・ランク仕様](docs/gameplay-v2.md)
- [第2次開発の検証結果と動画](docs/verification-v2.md)
- `npm run simulate:v2` で20シードの比較を実行。
- `node tests/browser-v2.cjs` でブラウザ検証。本体をポート4174で配信するか、`LUMINA_URL` を指定してください。

## v0.3

タイトルの新規開始とJSONバックアップ、冒険のカギ・目的表示、コンパクトなチーム一覧、仲間の左右切り替えを追加しました。「おまかせでチーム追加」は未編成の仲間で新しい1チームを作ります。

- [第3次改修仕様](docs/gameplay-v3.md)
- [改善No.10～18の検証、20シード比較、画像・動画](docs/verification-v3.md)
- `npm test` と `npm run simulate:v3` で検証を再実行できます。
- Chromiumの実操作検証は `node tests/browser-v3.cjs`。サーバーは4175ポート、または `LUMINA_URL` で指定します。Playwright、Chromium、FFmpeg の設定は従来と同じです。

## v0.4

冒険の目的とランクを大きく表示し、敵の画像をクリックすると選択中のチームで出撃します。魔物情報は敵の下のボタンで確認できます。戦闘後は、獲得した装備の能力差を見て、その場で装備できます。

- [第4次改修仕様](docs/gameplay-v4.md)
- [改善No.19～24の検証、20シード比較、画像と動画](docs/verification-v4.md)
- 自動テストは npm test。Chromiumの操作検証は node tests/browser-v4.cjs。ポート4176で配信するか、LUMINA_URLで指定してください。
- v0.3との比較は、検証用に展開したv0.3の tests/simulate-v2.js の絶対パスを LUMINA_V3_SIMULATOR に設定し、npm run simulate:v4 を実行します。

## v0.5

仲間詳細で、スキルの自動発動条件、通常・必殺技の基準効果、対象と役割を確認できます。チームの編成枠と仲間選択肢にも役割を表示します。

- [第5次改修仕様](docs/gameplay-v5.md) ・ [全100体のスキル一覧](docs/skill-information-v5.csv)
- [改善No.25の検証、20シード比較、スクリーンショット](docs/verification-v5.md)
- 自動テストは npm test。Chromiumの操作検証は node tests/browser-v5.cjs。ポート4177で配信するか、LUMINA_URLで指定してください。
- v0.4との比較は、検証用のv0.4の tests/simulate-v2.js の絶対パスを LUMINA_V4_SIMULATOR に設定し、npm run simulate:v5 を実行します。

## v0.6

わざの通常表示は短い説明と数値が中心です。確率や計算の説明は「くわしく見る」で開けます。レベルアップまでの残りの数をゲージで表示し、次の操作の文言を短くしました。

- [第6次改修仕様・表示文言の変更前後](docs/gameplay-v6.md)
- [No.26〜28の検証とスクリーンショット](docs/verification-v6.md)
- 自動テストは npm test。Chromiumでの操作検証は node tests/browser-v6.cjs。配信ポートは4178、または LUMINA_URL で指定します。
- バランス比較は、v0.5の tests/simulate-v2.js の絶対パスを LUMINA_V5_SIMULATOR に指定し、npm run simulate:v6 を実行します。

## v0.9

- 図鑑は通常300体。v0.9で追加した100体の元画像名とタイプは [対応表](design/v09-source.csv)、ゲームのIDと画像の対応は [manifest](lumina_assets/manifest.json)、能力は [名簿](design/v09-character-roster.json) を参照。元画像番号とゲームIDは別です。添付の候補画像を透過・拡大し、足元が切れた一部を簡易補完しました。新キャラはレベル6から同じIDのまま一度進化できます。
- 通常ガチャは1回75コインかチケット1枚。10連は同じ通貨で10回分。初正解が5問増えるごとにチケット1枚を従来の報酬に追加します。
- 固定1,000問。通常の出題では直近50問を避け、未出題を優先します。間隔を空けた誤答は5問区切りで復習候補になります。復習リストが短い場合は最も古い問題から選びます。
- 戦闘はターン制です。回避の動きは防御時の演出で、ダメージ計算は変わりません。
- 自動テストは `npm test`。Playwright と Chromium がある環境で `python3 -m http.server 4178` を起動し、別の端末で `node tests/browser-v09.cjs` を実行します。

## v0.10

戦闘の移動、属性演出、被弾、必殺技を更新しました。[戦闘の画面例と検証方法](docs/v010/README.md) をご覧ください。4倍速では揺れや発光を抑え、動き軽減時には追加の移動・演出を省きます。

## v0.17

通常の300体に加えて★6の仲間が20体登場。条件を満たすと「仲間を呼ぶ」に専用券で引く「ひみつガチャ」が現れます。[画面例と条件一覧（ネタバレあり）](docs/v017/README.md)

### v0.18
ひみつガチャは開放後、未正解の問題に5問正解すると得られる専用券1枚で引けます。過去の正解は券に換算しません。
