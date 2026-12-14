# 野球人生🎰 公開版パッケージ

- 公開URL: https://yakyu-jinsei-slot.github.io/
- リポジトリ: `yakyu-jinsei-slot/yakyu-jinsei-slot.github.io`（Organization `yakyu-jinsei-slot`）
- 正本: `~/workspace/yakyu-jinsei-manus-takeover/site/index.html`
  （公開版 `index.html` は正本に URL 置換＋PWA head 行＋更新バナー／SW登録ブロックを
  加えたもの。追加ブロックは `YJS PWA HEAD BEGIN/END` と `YJS PWA BEGIN/END` の
  コメントで囲ってあり、除去すると正本＋URL置換＋twitter:card 変更と一致する）

## 公開ファイル

リポジトリ直下に置くのはこの一式（README は置いても置かなくてもよい）。

- `index.html`
- `og-image.png`（1200×630）
- `manifest.webmanifest`
- `sw.js`
- `icon-192.png` / `icon-512.png` / `icon-maskable-512.png`
- `robots.txt` / `sitemap.xml`

## 更新手順

1. 正本を更新したら、公開版 `index.html` を再生成する
   （URL置換と追加ブロックを保つこと）。
2. `sw.js` の `CACHE_NAME` のバージョンを1つ上げる（例: `yjs-pwa-v1` → `yjs-pwa-v2`）。
   これを忘れると、既存プレイヤーに更新バナーが出ない。
3. 通常の更新で再アップロードするのは **`index.html` と `sw.js` の2ファイル**。
   アイコン・manifest・og-image・robots・sitemap を変えたときだけ、それらも上げる。
4. アップロード後、公開URLで新しい版が表示されることと、
   旧版を開いたままのタブに更新バナー
   （「新しいバージョンがあります」）が出ることを確認する。
   バナーは保存データがそのままである旨と、プレイ終了後の再読み込みを案内する。

## 注意

- 旧Manus URLはもう使わない。
  canonical / og:url / og:image / twitter:image / robots / sitemap は
  すべて https://yakyu-jinsei-slot.github.io/ を指す。
- アイコンはコード描画（Pillow）による自作の野球ボール絵で、
  公式素材・絵文字アートは使っていない。
- セーブデータはオリジンごとに保存されるため、旧Manus URLで遊んでいた
  プレイヤーのセーブは新URLには自動では引き継がれない
  （最終カードの保存コードで移行できる）。
