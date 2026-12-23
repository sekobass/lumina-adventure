# ルミナの冒険譚 オフライン版
- 単一HTML版: Lumina_Adventure.html をChromeまたはEdgeで開く。ネット接続不要。ファイルURLでのlocalStorageはブラウザ依存なので、終了前に設定からJSONを書き出す。
- ローカルサーバー版: Python 3.10以上を事前に導入したWindows PCで、起動.batをダブルクリック。http://127.0.0.1:8765/ を使用。終了は起動ウィンドウで Ctrl+C。ポート番号は変えない。
- 公開版のセーブは設定からJSONを書き出し、オフライン版の設定で読み込む。自動同期なし。元のJSONを別途保管する。
- 管理された端末は管理者の利用許可が必要。制限回避は行わない。
- 開発者: npm install (依存関係の導入時のみネット接続が必要), npm run build:offline。dist/offline を配布する。通常のGitHub Pages版は変更しない。

## Windows EXE版
GitHub Actions の lumina-windows-x64 成果物を解凍し、Lumina_Adventure.exe を起動。Python不要。既定ブラウザを使用し、127.0.0.1:8765 の固定オリジンで保存する。終了はゲーム画面を閉じてからランチャーのOKを押す。同一ブラウザ・プロファイルを継続使用し、設定からJSONをバックアップする。未署名のためWindowsの警告が出る場合がある。管理端末では管理者の許可を得ること。ファイルサイズと起動はビルド後に確認する。
