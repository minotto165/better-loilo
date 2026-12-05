# LoiLo M3E

ロイロノート・スクールの UI を [Material 3 Expressive](https://github.com/matraic/m3e) で
組み直す Chrome 拡張（Manifest V3）。

非公式です。ロイロノート・スクールおよび LoiLo 社とは関係ありません。

## 仕組み

5 層。ロイロの React ツリーは壊さない。

1. **トークン生成** — `@material/material-color-utilities` で
   アクセント 6 色 × ライト/ダークの配色をビルド時に生成し、
   `src/tokens.generated.css` に `--md-sys-color-*` として書き出す。
   実行時に色計算しないので、ページ表示を遅らせない。

2. **変数の差し替え** — ロイロ本体は `--primaryBlue` / `--primaryBgColor` /
   `--roundListItemRadius` などを数百箇所で参照している。
   それらを M3E のロール（`primary` / `surface-container-low` / …）に
   向け直す（`src/tokens.css`）。`:root` の詳細度に勝つよう `!important` で当てる。

3. **上書き** — 既存のクラスに M3E の実コンポーネントと同じ値を当てる
   （`src/loilo.css`）。数値は `@m3e/web` のソースと、実コンポーネントを
   ブラウザで動かして測った computed style から取っている。

   色・形状・モーション・状態レイヤーは自前で持たず、`<m3e-theme>` を
   `document.body` の先頭に置いて本物のトークンを供給している
   （`--md-sys-color-*` / `--md-sys-shape-corner-*` / `--md-sys-motion-*` /
   `--md-sys-state-*` / `--md-sys-elevation-*`）。`src/tokens.css` は
   `<m3e-theme>` が動き出す前の初回描画用フォールバック。

   | 対象 | M3E の出典 | 値 |
   |---|---|---|
   | ノート一覧の行 | `ListItemElement`（two-line） | 高さ 72px、`padding` 8px 16px、`column-gap` 16px、`body.large`、既定 `shape.corner.none` → hover `medium`(12px) → focus `large`(16px) にモーフ |
   | ノートカード | `CardToken` | `shape.corner.medium`(12px)、`padding` 16px、`surface-container-low` |
   | 角の形状 | `ShapeToken` 既定 family `round` | `corner-shape: superellipse(1)`（squircle ではない） |

   左レールの行はレイヤー 6 の mirror（本物の `m3e-nav-menu`）に置き換わる
   ため、CSS 上書きの対象から外した。旧表（参考）：

   | 左レールの行 | `NavMenuItemElement` | 高さ 56px、`padding-inline` `space300`=24px、`column-gap` `space150`=12px、`label.large` 14px/500/20px/0.1px、`shape.corner.full` |
   |---|---|---|
   | 行のアイコン | `NavMenuItemElement` `.icon` | 24px、`margin-inline-start: -space100` = **-8px** |
   | 選択インジケータ | `SelectionIndicatorElement` | 行の背景は塗らず、`inset: 0` の別レイヤーが `secondary-container` を `opacity: 1` で描く |
   | 状態レイヤー | `StateLayer` | hover 8% / focus 10% / pressed 10%、`medium1` + `standard` |
   | 選択時の出現 | `.base[selected]` | `animation: grow` `spring.fast-effects`（`scaleX(0)` → `scaleX(1)`） |

   ロイロの DOM に合わせるための読み替えはこの 3 つだけ。

   - 選択状態は `data-selected` ではなく **`aria-selected="true"`**。
   - 行の区切り線は `.roundListItem` ではなく **`.roundListItemInner`** の
     `border-bottom: 0.5px`。消すのはこちら。
   - アイコンの白い丸は `.noteSearchIconWrap` の `background-color: #fff`。
     マスク化するときは一緒に消す。

4. **アイコン置換** — ロイロのアイコンは `<svg>` ではなく
   `.uiIcon` + `-webkit-mask-image` の div。マスクの画像だけを
   Material Symbols の SVG data URI に差し替える（`src/icons.generated.css`）。
   DOM 構造はそのままなので、ロイロ側のクリック処理は動き続ける。

5. **FAB / FAB メニュー** — `@m3e/web` の `<m3e-fab>` / `<m3e-fab-menu>` を
   右下に固定し、元の「新しいノートを作る」「並び替え」「表示切替」
   「再読み込み」「その他」をメニュー項目から `click()` で転送する
   （`src/fab.js`）。元のボタンは CSS で隠すだけで DOM には残す。

6. **左レールの mirror（`src/rail.js`）** — m3e の nav-menu に完全準拠した
   置き換えは、ロイロの行の上に CSS でスタイルを当てるだけでは実現できない
   （折りたたみ・選択インジケータ・state layer・badge スロットは
   m3e-nav-menu-item のシャドウ DOM が持つ機能）。そこでロイロのレールは
   CSS で隠し、同じスクロールコンテナに本物の `<m3e-nav-menu>` を
   新規ノードで構築して載せる:

   - お知らせ / 検索 / 資料箱 / 閉講した授業 / 自主学習 / 新機能 → leaf item
     （Material Symbols SVG: `notifications` `search` `inventory_2`
     `archive` `history_edu` `campaign`）
   - `<m3e-divider>` で区切り（`margin-block: space50` = 4px）
   - 授業名 → 親 item（`open` 属性で展開、右端に toggle）。
     ロイロのセクション見出しはクリックで遷移する**親 item** と同型
   - ノート → 親 item の子 item。未読バッジ・「募集中」タグ・「…」ボタンは
     `badge` スロットに clone して載せ、「…」は元の hit area へ転送

   すべてのクリックは元要素へ `click()` で転送されるため React の
   ハンドラは壊れない。`.roundListSectionGroup` と
   `.courseListNavigationButtonGroup` の MutationObserver で React の
   再描画に追従して再構築する。失敗時は `data-m3e-rail` に原因を記録し、
   ロイロ本来のレールにフォールバックする。

   `<m3e-theme>` には `variant` を設定しない。m3e の既定は `tonal-spot`
   （`ThemeElement.ts:204`）で、これがフォールバック CSS とも一致する。
   `expressive` を指定すると secondary が緑に回り、選択行が緑になる。

### MAIN world が必要な理由

`@m3e/web` はカスタム要素なので `customElements.define` が要る。
content script の isolated world では `window.customElements` が **null** になり、
要素が upgrade されず 0x0 のまま描画されない。
そのため `manifest.json` で 2 つ目の content script を `"world": "MAIN"` で宣言し、
そこだけ `m3e.bundle.js` と `fab.js` を読ませている。CSS は isolated 側でよい。

### 設定の反映

`src/content.js` は `document_start` で `<html>` に
`data-m3e-accent` / `-scheme` / `-dark` / `-shape` / `-density` / `-motion`
を立てる（チラつき防止）。設定は `chrome.storage.sync` と同期し、
`fab.js` はその属性を読んで `<m3e-theme>` を更新する。

## インストール

```
chrome://extensions → デベロッパーモード ON → パッケージ化されていない拡張機能を読み込む
```

このフォルダ（`manifest.json` のある階層）を選ぶ。
読み込み済みなら、コード変更後に拡張機能ページの「更新」を押す。

## 設定

ツールバーのアイコンから。

| 項目 | 値 |
| --- | --- |
| アクセント | ロイロ ブルー / M3E バイオレット / ティール / グリーン / オレンジ / ピンク |
| 配色 | 自動（OS に追従）/ ライト / ダーク |
| 角のかたち | Squircle / Round |
| 密度 | 標準 / コンパクト |
| モーション | Expressive / Standard / 低減 |

## 開発

```sh
npm install
npm run tokens     # src/tokens.generated.css を再生成
npm run icons      # src/icons.generated.css を再生成
npm run vendor     # src/vendor/m3e.bundle.js を再ビルド
npm run build      # 上 3 つをまとめて
npm run mock       # .tmp/mock-*.html / fab-preview-*.html を生成して目視確認
```

- アクセントを足す → `scripts/gen-tokens.mjs` の `ACCENTS` を編集して `npm run tokens`。
- アイコンの対応を足す → `scripts/gen-icons.mjs` の `MAP` を編集して `npm run icons`。
- 生成物（`tokens.generated.css` / `icons.generated.css` / `m3e.bundle.js`）はコミットする。
  拡張の読み込みにビルドを挟まないため。

## 既知の制約

- **非公式**。ロイロのアップデートでクラス名や変数が変わると崩れうる。
  変数ベースの部分は生き残りやすいが、`loilo.css` のセレクタは影響を受ける。
- `corner-shape: superellipse(1)` は **Chrome 139 以降**。未対応でも
  通常の `border-radius` にフォールバックするだけで壊れない。
- リップル（`<m3e-ripple>`）は当てていない。ロイロの要素は React の
  イベントで動いているので、押下位置を取るにはポインタを横取りする必要があり、
  現状は状態レイヤー（hover / focus / pressed）で表現している。
- アイコンは `font-weight 400` 固定。M3E と同じく filled/500 にするには
  マスクの SVG 自体を差し替える（`scripts/gen-icons.mjs` の `SVG_BASE`）。
- ダークモードは、ロイロが `#fff` を直書きしている箇所を
  `src/loilo.css` のセクション 7 で個別に潰している。漏れがあればそこに追加する。
- ノート内のカード（手書き・図形）は canvas/SVG 描画なので対象外。UI クロームのみ。
- アイコンは未設定（Chrome の既定アイコン）。
- FAB のサイズは `src/fab.css` でホストを明示的に 96×96 にしている。
  `@m3e/web` の FAB は高さだけ size クラス、幅はホスト依存なので、
  指定しないと 80×96 の loaf になる。

## 構成

```
manifest.json
src/
  tokens.generated.css  生成された配色トークン（自動生成・手編集しない）
  tokens.css            M3E の非色トークン + ロイロ変数のマッピング
  icons.generated.css   アイコンのマスク差し替え（自動生成）
  loilo.css             形状・状態・エレベーション・モーション・ダークの上書き
  fab.css               FAB の配置とメニューのアンカー、元ボタンの非表示
  fab.js                FAB の組み立てと元ボタンへのクリック転送（MAIN world）
  rail.js               左レールの m3e-nav-menu mirror（MAIN world）
  content.js            属性の切り替えと設定同期
  vendor/               m3e のバンドル（自動生成）
  popup.html/.css/.js   設定パネル
scripts/
  gen-tokens.mjs        配色生成
  gen-icons.mjs         Material Symbols → mask 用 CSS
  mock.py               目視確認用モック
  fab-preview.py        FAB の目視確認用モック
```
