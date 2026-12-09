# AGENTS.md

開発・改修のための詳細メモ。概要は [README.md](README.md)。
"クラス名はどう写したか、どの値が m3e のソース由来か、どこでハマるか"を
ここに集める。文章を足すときはこのファイルへ。

## 概要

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
   - アイコンは Material Symbols Rounded **weight 700**
     （`node_modules/@material-symbols/svg-500`、`bun run icons` で再生成）。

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

   - 上段: 検索 / 資料箱 / 自主学習 → leaf item（Material Symbols SVG:
     `search` `inventory_2` `history_edu`）
   - `<m3e-divider>` で区切り（`margin-block: space50` = 4px）
   - 授業名 → 親 item（`open` 属性で展開、右端に toggle）。
     ロイロのセクション見出しはクリックで遷移する**親 item** と同型
   - ノート → 親 item の子 item。未読バッジ・「募集中」タグ・「…」ボタンは
     `badge` スロットに clone して載せ、「…」は元の hit area へ転送
   - 最下段: `<m3e-divider>` の次にお知らせ / 閉講した授業 / 新機能 →
     leaf item（`notifications` `archive` `campaign`）。新機能のアイコンは
     `<img class="notificationIcon">` なので `class*="Icon"` で判定する

   クリックの意味論は m3e 本家（`#handleClick`）に従う:

   - **leaf item** → 元要素へ `click()` 転送（遷移）。m3e の `select()` は
     転送側で止め、選択表示は元の `aria-selected` を `syncSelection()` が
     ミラーする。
   - **親 item** → 何も転送しない。m3e ネイティブの `toggle()` で
     折りたたみ・展開が動く（授業ページ自体はどれかのノート click で開ける）。

   React の再描画には `document.body` 直付けの MutationObserver 1 本で
   追従する（SPA 遷移でロイロがノードを作り直しても observer が死なない）。
   rAF デバウンス後の `reconcile()` が、レールの構造シグネチャ
   （お知らせ href・shelf・親ラベル・ノートラベル）を比較して
   「構造が変わった / mirror が消えた」→ `open` 状態を保存・復元して
   再構築、「変わりなし」→ `syncSelection()` の in-place 同期のみ。
   これにより科目を選び直しても grow アニメーション（選択インジケータの
   scaleX 0→1）が再生されるのは本当の選択変更時だけで、再構築時には
   `data-m3e-rebuild` + `animation: none` で抑制する。

   ロイロのルータはルート変更の直後にレールのスクロール位置を 0 に
   リセットする。`forward()` は転送前に `guardScroll()` でその位置を保存
   しておき、約 1.6 秒は scroll イベント監視 + 60ms ポーリングで
   リセット（0 への巻き戻しや選択科目への自動スクロール）を巻き戻す。
   ユーザーのスクロール入力（`wheel` / `touchstart` / `pointerdown`）を
   検知した瞬間ガードは解除され、以降は一切干渉しない。
   失敗時は `data-m3e-rail` に原因を記録し、ロイロ本来のレールに
   フォールバックする。

   ### 「…」は rich tooltip で開講期間を出す

   レールの「…」が開く `coursePeriodPopoverItem` は「開講期間」と開始・終了
   日だけで、読み取り専用の情報。M3E ではこれは rich tooltip であって
   メニューではないので、`<m3e-rich-tooltip>` で出す。

   データはロイロのポップオーバーの中にしか無い。そこでクリックを一度だけ
   転送し、実体は `html[data-m3e-pop-mirror]` で**一度も描画させずに**中身を
   読み、読み終えたら本物の外側クリックと同じ合成ポインタ列を focusScope の
   背景に送って**本当に閉じる**。閉じ切ってから可視の tooltip を出すので、
   素の吹き出しが 1 フレームも見えない（75 フレーム走査で opacity 0）。
   LoiLo の React state も残らないため、次のクリックが幽霊をトグルする罠も
   無い。合成クリックでトリガーを叩いてもトグルしないのはロイロ側の仕様で、
   外側クリックの経路だけが dismiss を通る。

   読み取った内容はコース単位でキャッシュするので、2 回目以降は往復しない。
   開閉は tooltip 側が持つ: ピルの再クリックでトグル、外側クリックで閉じる、
   Escape でも閉じる（ロイロ本来のポップオーバーは Escape を拾わない）。

   アンカーにはピルの矩形に重ねた不可視のマーカー（`#loilo-m3e-tipanchor`）を
   使い、`for` でそこに繋ぐ。ピル自身を `for` にすると、ホバーで空の tooltip が
   開いてしまうため。

   `<m3e-theme>` には `variant` を設定しない。m3e の既定は `tonal-spot`
   （`ThemeElement.ts:204`）で、これがフォールバック CSS とも一致する。
   `expressive` を指定すると secondary が緑に回り、選択行が緑になる。

### 上部タブバーの mirror（`src/tabs.js`）

コースヘッダーのタブ（ノート / 共有ノート / 提出物 / タイムライン）を本物の
M3E navigation bar の expanded mode で作り直す。`.navHeader.courseMenuHeader`
内の `.courseMenuTabList`（role=tab の 4 ボタン）を隠し、同じセルに
`<m3e-nav-bar mode="expanded">` を置く。各項目（`m3e-nav-item`）は

- horizontal orientation: アイコン + ラベルを横並びにし、高さ 40px の
  secondary-container pill（NavItemElement.ts）、leading/trailing
  space 16px、`.base` の padding-inline 16px
- ラベルは `label.medium`（12px/500/16px —
  テーマの `--md-sys-typescale-label-medium-*`。タブの 14px
  label.large とは別役割）、バーの背景は surface-container
- `slot="icon"` の span に `<m3e-icon>`（`.uiIcon_icon_*` の対応表で rounded）
- 元タブに `.courseMenuTabBadge` があればその span に `<m3e-badge for>` を
  `position="above-after"` で錨止め（提出数）
- ラベルはテキストノード。`selected` 属性は元の `aria-selected` に追従

クリックは mirror 側リスナで元タブへ転送。`m3e-nav-item` は自分で
`selected` を立てる（`NavItemElement#handleClick` → beforeinput）ので
`preventDefault` しない。React の再描画は rail と同じ body レベルの
`MutationObserver` + シグネチャ比較で reconcile する。

バーの面（surface-container）はヘッダー行いっぱいに広がる: 中央セル
（`.navHeaderGridCellCenter`）を `grid-column: 1 / -1` で全 3 列にまたがらせ、
shrink-wrap するホストに `width: 100%` を与える。項目はコンポーネント既定の
fit-content 幅のまま `.base { justify-content: center }` で中央に寄せて
クラスタを作る（右端のアカウント mirror とは離れる）。
loilo.css section 15。ヘッダー行は 40px からバーの高さに伸び、LoiLo の
`margin: 10px 16px 2px` と `padding-inline: 4px` を外してバーは top・左右に密着する
（padding を残すとバーの面がヘッダーより 4px 内側で始まり、左端に細い隙間が出る）。
アカウント mirror の top はこのモードでは 12px（40px ボタンの中心合わせ）。
`padding: 0` は詳細度が同じ `.nav .navHeader` の一括規則（`padding: 0 4px !important`）
に負けるので、そちらから `.courseMenuHeader` を `:not()` で外しておく。

`src/tabs.js` は **IIFE で包むこと**。MAIN world の content script はページと
大域スコープを共有するため、`rail.js` が大域に宣言している
`let pending` / `let lastSignature` / `function reconcile()` 等を再宣言すると
`SyntaxError: Identifier ... has already been declared` でファイル全体が
一行も実行されない（node --check は単体で通るので検知できない）。

### タブ中身の mirror（`src/panels.js`）

ノート / 共有ノート / 提出物 / タイムラインの 4 つのタブの中身を
m3e コンポーネントで作り直す。rail と同じ「元は隠して新規ノード」+
`MutationObserver` + シグネチャ比較の reconcile。

- ノート（グリッド）→ `<m3e-card actionable>`（thumbnail / 名前 /
  日付 + more icon-button）、リスト → `<m3e-action-list>` +
  `<m3e-list-action>`（trailing に more icon-button）
- 共有ノート → 同上。空コースは `.createNoteGuidance` の代わりに
  `m3e-heading`（title.medium）+ `m3e-body`（medium）で案内文を出す
- 提出物 → `<m3e-action-list>` + `<m3e-list-action>`（セクション見出しは
  `m3e-heading variant=label size=large`）。leading に状態アイコン
  （`task_alt` = primary / `assignment` = error / `assignment_late`
  `assignment_return` `grading` = on-surface-variant）、supporting-text に期限、
  trailing に `chevron_right`。mirror の表示判定は**自分のミラーではなく
  親パネル**（`.navBody`）の可視性で行う — 元の `.roundListSectionGroup` は
  この mirror があることを理由に隠しているので、自己参照にすると
  常に非表示になってしまう
- タイムライン → `<m3e-card>`（name + date ヘッダー、サムネ + 説明文、
  more ボタンは header に）

**ポップオーバーの位置について**: グリッドカード / リスト行の ⋯ は
LoiLo の元ボタン（`display: none`）へクリックを転送する。ロイローは
**トリガーのキャッシュされた bounds** から位置を決めるので、元ボタンの
矩形は 0 になり、メニューが画面左上 (10,10) に出てしまう。
`anchorPopover()` がミラーボタンの右下を `--pop-right` / `--pop-top` に
書き、`html[data-m3e-pop-anchor] body .uiPopoverWrapper[style*="position: fixed"]`
が右揃えで固定する（メニュー幅を知らなくてよい）。閉じたら 250ms ごとの
settle 監視で属性を外す。M3E のメニューに尾は無いので、この
モードでは LoiLo の `.uiPopoverTri` を消している。

**タイムラインのサムネについて**: ロイロはサムネを
「エントリが viewport に入ったら」で取得する（遅延）。元の行は
mirror 運用で `display:none` なので IO が発火せず、clone した
img は 1x1 の透過スタブのままになる。scroller は
`flex-direction: column-reverse` で scrollTop が負方向
（0 = 最新側、負 = 過去側）なので注意。対策:

1. `timelineSignature()` に各行 `img[data-loaded]` を含める —
   画像が取得されたら mirror カードが実画像に再構築される
2. `pumpTimelineImages()` が `data-m3e-panels` を一瞬
   `timeline-pump` に差し替えて元の行を可視化し、scroller を
   `scrollTop = -300` 刻み 40 ステップで掃いて戻す。ロイロの
   サムネ取得キューが回り、実画像が手に入る。8 秒クールダウンで
   pump ループを防止
3. それでも取れないエントリ（ロイロ側でサムネ未生成）は
   doc アイコンの 40px チップで代替表示する

### リスト行は `m3e-list-action` を使う

`m3e-list-item` に `interactive` のような属性は無い。行を押せるように
する場合は `<m3e-action-list>` の中に `<m3e-list-action>` を置く。
`ListActionElement.render()` が内部に `m3e-list-item-button` を作り、
ripple / state layer / focus ring / 形状モーフ（非対話の
`ListItemElement` は hover で `shape.corner.medium` 12px）を全部持つ。
`m3e-action-list` の host は `overflow-y: auto` なので、行の hover 形状が
切られないよう `overflow: visible` で上書きしている。

見出しの inset は 16px（リスト項目の `padding-inline` と同じ）にしないと
アイコンの光学マージンと揃わない。

行の中に `<m3e-icon-button>`（⋯）を置いても動く。`m3e-icon-button` 側で
`click` を `stopPropagation()` すれば行の転送は起きない。

### FAB メニューの「表示を切り替え」

グリッド / リストの切替ボタンは `role="switch"` の `.navIconButton` で、
アイコンは**現在のモードで入れ替わる**（グリッド表示中は
`uiIcon_list_view`、リスト表示中は `uiIcon_grid_3x3`）。どちらも拾う。
`新しいノート` は `.navHeaderNote .navCreateButton` に絞る — レールの
「クラス参加コードを入力」も同じ `.navCreateButton` を持っている。
ラベルは `refresh()` で貼り直す（ロイロは画面ごとにボタンを差し替える）。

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

### 待ち表示（`src/loading.js`）

ロイロの待ち表示は React のコンポーネントで、クラス以外にフックがない:

```
.circleActivityIndicator                position: fixed | absolute（インライン）
                                         top/left: 0; width/height: 100%（ll.css）
  .circleActivityIndicatorElementLayer × 5   軌道 1 本ずつ
    div[style="border-radius:50%; background-color:rgb(…)"]
```

`src/loading.js` は body 全体を 1 つの MutationObserver で見て、ルートに
`<m3e-loading-indicator>` を 1 個だけ足す（`:scope >` で二重追加を防ぐ）。
React はルートごと差し替えるので、消えるときは一緒に消える。

- `loilo.css` 側は軌道レイヤーを `display: none`、インジケータを
  `inset: 0; margin: auto` で中央寄せ。ルートが常に全面オーバーレイなので、
  `fixed`（画面全体）と `absolute`（ペイン内）の両方がこの 1 行で揃う。
  `pointer-events: none` を維持して、ロイロの「後ろは操作できる」挙動を残す。
- サイズは m3e 既定の約 2 倍（**112 / 88**）。待ち表示は大きな空き面に
  単独で出るので、既定の 48 / 38 は小さく見える。小さく出る
  `.loadMoreSpinnerWrapper`（直径 40 の枠）だけ 56 / 44 に落とす。
  `variant="contained"` は使わない（ロイロの待ち表示は常に背景の上に
  浮く uncontained）。
- 検証は合成の `.circleActivityIndicator` を差し込むのが速い。実物は
  ノート一覧の再読み込みで数百 ms だけ出る。

### 右上のアカウント mirror（`src/account.js`）

ヘッダーのユーザー名ボタン（`.userProfileV2UserName`）とその吹き出し
（`.userProfileV2Popover`）を m3e で置き換える。レール mirror と同じ
「元は隠して新規ノード」方式で、`<m3e-button>` + `<m3e-menu-trigger>` +
`<m3e-menu position-x="before">` を `document.body` 直下に置く
（ヘッダーは React が作り直すため）。メニューは

- ヘッダーブロック（学校 / ID / 名前）— 吹き出しが存在しないと
  React が描かないので、mirror が一度元ボタンを click して読み取る
- `<m3e-menu-gap>`
- サポート / サービス状況 → リンクそのものを mirror するため
  `m3e-menu-item` に `href` / `target` / `rel` を付ける（素の `<a>` を
  スロットすると item スタイルが効かない）
- チュートリアルを見る / アプリ設定 / パスワード変更 / ログアウト →
  クリックを元の `.uiPopoverItem` へ転送（吹き出しが無ければ先に
  元ボタンを click して開いてから）

既定の `--m3e-menu-container-max-height`（282px）では 6 項目が入らないので
560px に上げている。Pop は Popover API なので開閉は `:popover-open` と
`toggle` イベントの `newState` で扱う（`open` 属性は付かない）。
転送に使う `click()` は untrusted なので、`document.body` にバブル
フェーズで `stopPropagation()` を掛けて m3e-menu の外側クリック検知
（document まで届くと mirror メニューが閉じる）を無効化している。

### ノート画面のクローム（`src/note.js`）

ノート（キャンバス）画面の外周は DOM なので M3E 化できる。対象は左レール
（戻る / 6 ツール / 資料箱・提出・送る / ゴミ箱）、ヘッダーの締切チップと
コース名。カードと矢印は canvas 描画だが、色と形だけなら
`src/canvas-skin.js` が差し替える（次節）。

ロイロはレールのアイコンを `<img src="…/7.13.0/svg/camera_margin_less.svg">`
で描く。`<img>` は色を持てないので、`src/note.js` が Material Symbol の
mask を持つ `<span class="loilo-m3e-ico" data-icon="…">` に差し替える
（クリック対象の `<button>` はそのまま。差し替えるのは中身だけ）。
ファイル名 → 記号の対応は `ICON_BY_FILE`。

寸法は m3e の nav-rail 実装（`NavRailElement` / `NavItemElement` の compact
モード）から取っている。目分量は入れない。

| 項目 | 値 | 出典 |
| --- | --- | --- |
| レール幅 / 項目幅 | 96px | `--m3e-nav-rail-compact-width` |
| アクティブインジケータ | 56×32、`left: calc(50% - 28px)` | nav rail item |
| アイコン | 24px（インジケータの中央） | `--m3e-nav-rail-item-icon-size` |
| 項目の高さ | 56px（ラベル無し） | インジケータ 32 + 上下 12 |
| ラベル | 非表示（DOM には残す） | — |
| グループ区切り | 64×1px、上下 8px | `m3e-divider` |
| 締切チップ | 高さ 56px / ピル / 左右 24px / 間隔 20px | 本文参照 |
| 余白の基準 | 端 24px / 積み間隔 8px / 帯 56px | `--loilo-chrome-inset` 他 |
| ゴミ箱 | 48px のアイコンボタン（右上、コース名の下） | `m3e-icon-button` |

ロイロの実装に合わせて潰した点:

- `.menu` / `.mstMenu` は白い板（`rgb(248,248,248)`）で、ラベルは
  `rgb(89,87,87)` の固定色。そのままだと白アイコンが白地に乗って消えるので、
  板を消して（`background: transparent`）キャンバスの上に直接置いた。
- レールのラベルは**表示しない**方針にした（アイコンのみ）。テキストは
  DOM に残るので、支援技術の名前とロイロのラベル差し替えはそのまま効く。
  項目は 56px（インジケータ 32 + 上下 12px）で、インジケータは
  `top: calc(50% - 16px)` で中央に来る。
- ラベルを消す前は `.menuTitle` の `transform: scale(0.9)` と
  `シンキングツール` の折返し（12px × 8 文字 + tracking 0.5px = 99.6px で
  96px に入らない）を個別に潰していた。ラベルを出さないなら不要。
- `.uploadStatusButtonIconWrapper` は 50px 角の箱で、アイコンを差し替えても
  行の高さが 68px に膨らむ。32px に固定して 64px のリズムを揃えた。
- `.desktopTrashBox` は 77px のイラスト + `position: fixed` の `left`/`top`
  （ロイロが直接指定）。右下は FAB の場所になったので、コース名の下
  （`inset + band + stack`）へ移した。ロイロの `left` と 12px/27px の
  margin が残ると `right` が無視されるので、`left: auto` と `margin: 0` も
  一緒に上書きしている。
- 保存状態のピルは画面から外した（`display: none`）。キャンバスは常時保存で
  生徒が操作する状態ではないうえ、ゴミ箱と場所を取り合っていた。DOM には
  残るのでライブリージョンの読み上げは生きている。
- レールは自前の面（`surface-container` + 1px `outline-variant` の右罫線）を
  持つ。m3e のレール自体は透明でアプリの surface の上に載る前提だが、ここは
  背後がキャンバスなので、面を与えてコンテンツとクロームを分けた。
- ヘッダーは**キャンバスの上に直接**描く。キャンバスは
  `--desktopBackColor`（ロイロ固定の濃紺）で、ライトテーマでも暗いまま。
  テーマ色をそのまま使うとライトテーマで濃紺に濃い文字が乗って読めないので、
  `src/note.js` が `--desktopBackColor` を 1×1 canvas に塗って輝度を測り、
  `data-m3e-on-light` を立ててインク色（`--loilo-rail-ink`）を切り替える。
  チップは自前の面を持つのでテーマ色のまま。
- 浮いているクロームの余白は `--loilo-chrome-inset: 24px` /
  `--loilo-chrome-stack: 8px` / `--loilo-chrome-band: 56px` の 3 つだけで決める。
  FAB は右と下が同じ 24px、ヘッダーのコース名とゴミ箱は右端が FAB と揃い、
  締切チップとコース名は上辺が揃い、ゴミ箱はコース名の帯の 8px 下。個別の
  マジックナンバーは置かない。
- コース名の 2 行は帯の上辺に付ける（`flex-direction: column` +
  `justify-content: flex-start` + `align-items: flex-end`）。ロイロのコンテナは
  column flex なので `justify-content` は**縦軸**で、`flex-end` のままだと
  ブロックが下端に寄ってどれだけ padding を足しても上辺に付かない。
  1 行目に付いている `padding-bottom: 5px` も消す。
- 締切チップは Expressive 側に振った: 高さ 56px の**ピル**（`corner-full`）、
  枠線なし、左右 24px、要素間 20px、`surface-container-highest`、影なしで
  hover すると `surface-container-high` に沈む。先頭に `event` のグリフ
  （`error` 色）を挿し、時刻は `error` 14/500、課題名は 15/500。ロイロが
  置いている 10×5 の空スペーサは、ピルでは間隔が役割を兼ねるので消した。
- 右上のコース名 + ノート名は**面を持たせない**（ピルにもしない）。以前の
  12px 2 行が浮いて見えていたのは、サイズが本文と同じで階層が無く、チップと
  高さも揃っていなかったため。label.large（14/500）と body.small（12/400、
  `on-surface-variant`）で階層を付け、`top: 12px` / 高さ 56px でチップと同じ
  帯に載せ、右端で揃えている。

### FAB（`src/fab-kit.js` / `src/fab.js` / `src/note-fab.js`）

FAB は2画面にあるが、組み立ては `src/fab-kit.js` の `create()` 1か所だけ。
`fab.js`（ノート一覧）と `note-fab.js`（キャンバス）は「どの項目を並べるか」と
「どこに置くか」だけを決める。

- どちらも `m3e-fab variant="primary" size="large"`（96px / 36px グリフ）+
  `m3e-fab-menu-trigger`。トリガが `aria-haspopup` / `aria-expanded` /
  `aria-controls` を張り、開いている間はグリフを内蔵の × に差し替え、
  `show(fab)` に FAB を渡して `positionAnchor(this, trigger, "top-end")` で
  メニューを FAB の直上に置かせる。
- **`size` は small=56 / medium=80 / large=96**（`fab/styles/FabSizeToken.ts`）。
  ホストに幅を書かないと 80×96 の loaf になるので、`fab.css` で
  閉=96×96・開=56×56（×ボタンの円）を明示している。展開時に
  `min-height: 56px` と角丸しか変えないのが本家なので、幅を96で固定したままに
  すると × が 96×56 の楕円になる。
- メニュー項目の幅・寄せ・メニューの位置は**一切指定しない**。本家は
  `min-width: 112px` / 中央寄せ / ラベル幅に応じた可変幅なので、
  指定すると「右端だけ揃った不揃いのピル」か「全部同じ幅の箱」になる。
- グリフは `flex: 0 0 auto` + `width/height: 1em`。FAB は icon スロットを
  2つ（既定 + close-icon）持つので、flex 収縮を止めないと 4×24 に潰れる。
- キャンバスの FAB は項目がレールの 6 ツール（カメラ / テキスト / Web /
  ファイル / シンキングツール / テスト）。各項目はレールのボタンへクリックを
  転送するだけで、ポップオーバーもロイロの状態機械もそのまま動く。
  位置は `right: 24px / bottom: 24px`、カード編集画面
  （`.focusScope.editor`）では `hidden`。


#### 展開時のモーフ

- ホストは閉じた状態の 96px 角を確保し、FAB をその**右上**に置く（`align-items: flex-start` +
  `justify-content: flex-end`）。`bottom` で置くと、96→56 に縮むとき円が下端に沿って滑る。
- コンポーネント自身は `min-height` と `padding` を `spring.fastEffects`（150ms）でしか
  動かさず、幅と角丸は瞬時に切り替わる。そのため `src/fab-kit.js` の `smoothMorph()` が
  shadow root にシートを足し、`.base` を `inset: 0` で埋めて角丸と背景だけを
  `spring.fastSpatial`（350ms, `cubic-bezier(0.27, 1.06, 0.18, 1)`）に載せ替えている。
  ホスト側の `width`/`height`・グリフの `font-size` も同じ 350ms にして、4 つの動きを揃える。
- 2 つの FAB は画面ごとに 1 つだけ出す。`src/fab.js` の `relevant()` が
  `[data-m3e-note-rail]`（キャンバス）と `.focusScope.editor`（カード編集）を検出して
  一覧用 FAB を `hidden` にする（キャンバスは `src/note-fab.js` が持つ）。
### キャンバスのカードと矢印（`src/canvas-skin.js`）

ノートの中身は `<canvas class="2d-canvas">` の描画で DOM を持たない。
ただし色は描画コードに**リテラルで書かれている**ので、
`CanvasRenderingContext2D.prototype` を包んで「その色で描かれたら
トークンの色に差し替える」だけで M3E のパレットに揃う。
`document_start` で包む必要がある（プロトタイプのメソッドは
コンテキスト生成時に束縛される）。

カード 1 枚はこの順で描かれる（実測）:

1. `fillRect(#ffffff)` — 面
2. `stroke(#e6e6e6, lineWidth 1)` — 枠
3. `clip` — 中身のクリップ
4. `drawImage` / `fillText` … — 中身

矢印は `stroke(#f3ba04, 3.765)`（縁）+ `stroke(#ffeb32, 3.265)`（本体）、
選択は `fillRect(#b3ddfc)` + `stroke(#a1c7e3)`。

| 対象 | 元 | 置換後 |
| --- | --- | --- |
| カード面 | `#ffffff` の `fillRect`（w>24, h>16） | 同じ白のまま `roundRect` 12px |
| カード枠 | `#e6e6e6` / lineWidth<=1.5 | `outline-variant` + 同じ roundRect |
| 中身のクリップ | 面と同 bbox の `clip` | 同じ roundRect で clip |
| 矢印 | `#f3ba04` / `#ffeb32` | `primary` |
| 選択 | `#b3ddfc` / `#a1c7e3` | `secondary-container` / `primary` |

角丸は**面・枠・クリップの 3 つを同じ `roundRect` に置き換えて初めて
成立する**。面だけ丸めると中身のクリップが四角いままなので、角から
画像がはみ出す。`fillRect` を差し替えるときは `beginPath()` で
アプリのパスを捨てるため、直後に必ず `beginPath()` し直す命令列で
あることを実測で確認してから当てている。

面の色は**白のまま**にした。中身の文字・画像は白背景前提で描かれて
いるので、暗い `surface-container-low` にすると文字が読めなくなる。
M3E のカード（暗い面）にはならないが、中身の可読性を優先している。

トークンは 800ms TTL + `html` の `data-m3e-accent` / `-dark` / `-scheme`
の変更で無効化する。初回描画は `<m3e-theme>` がまだトークンを書いて
いないことがあり、永続キャッシュにすると別テーマの色を掴んだまま
固定される（実際に一度そうなった）。

無効化は `html[data-m3e-canvas="off"]`。LoiLo が描画色を変えた場合は
単に当たらなくなり、元の見た目に戻るだけで壊れない。

### ノートエディタのクローム（`src/editor-chrome.js`）

カードを開いた編集画面。カードそのものは canvas だが、ヘッダーとフッターは
DOM なので M3E コンポーネントに置き換えられる。

| ロイロ | M3E | 根拠 |
| --- | --- | --- |
| 中央のツール列（46–50px の白いピル） | `m3e-button-group variant="connected" size="medium"` | ツールは「1つ選ぶ」兄弟なので、M3E の connected button group（2px の継ぎ目・内側 8px・両端はピル）が意味的に合う |
| 指 / レーザー / 手書き | `m3e-icon-button toggle` + `selected` | 押下状態を持つので toggle が適切 |
| 戻る / カードを追加 | `m3e-icon-button`（tonal / filled） | ナビゲーションと主要操作 |
| 送る | `m3e-button variant="filled"` | 画面の主アクション |
| 手書きのペン列 | ロイロの行のボタンを connected group のタイルに見立てる | 幅・色のポップオーバーがこの行のボタンに anchor するため、ミラーすると位置が壊れる。寸法は動かさず塗りだけ差し替える |

`aria-pressed` を MutationObserver で読み、ミラーの `selected` に反映する。
- 隣り合う **戻る / カードを追加** は、ツール列と同じ `connected` の
  `m3e-button-group`（2 ボタン版）に入れる。別々の丸ボタンとして置くと
  「2 つの独立した操作」に見えるが、グループにすると 8px の内側角で
  つながり、1 つの帯として読める。ペン列を開いたときに退くのはツール列
  だけ（`#loilo-m3e-editor-toolgroup`）で、ナビゲーションの組は残す。
- 帯の**両端のアイコンは 2px 内側に寄せる**。端が 28px のピルだと、丸みで
  外側の質量が減って「外に寄っている」ように見えるため（光学補正）。
- **押下の伸縮はグループにも入れる**。`m3e` の伸縮は `standard` の
  `#handlePressedChange` にしかなく `connected` では早期 return するので、
  同じ算術（自分の幅の 15%、隣は半分ずつ／端なら全額）を自前で回し、
  `width` を `spring.fastSpatial` で動かす。リリースで inline width を外す。
クリックはすべて `forward()` で元のボタンに渡すので、React の状態はロイロが
持ち続ける。

潰した点:

- ペン列を開くと、ロイロは**他のツールを opacity 0 / pointer-events none に
  する**（自前の CSS で）。指ツールも消えるので、そのままでは描画モードから
  抜けられない。ミラー側に `#loilo-m3e-editor-finger`（指ツール、`tonal`）を
  出し、ペン列の左（ロイロの指ピルがあった位置）に置いて戻れるようにした。
  位置は `--loilo-finger-left` を実測から入れる。
- ペン列のアイコン（`.pencilIcon` / `.highlighterIcon` / `.objectEraserIcon` /
  `.rulerIcon` / `.cantUndoIcon` / `.cantRedoIcon` / `.undoIcon` / `.redoIcon` /
  `.lassoIcon`）は
  data URI の SVG で、選択中のペンは**水色の円を絵に焼き込んで**いた。
  `ART_MAP` で mask に置き換え、選択は `aria-pressed` → `secondary-container`
  で表す。ロイロは履歴が空かどうかで**クラス名を差し替える**
  （`.cantUndoIcon` → 描けるようになると `.undoIcon`）。片方だけ写すと、
  線を引いた瞬間にアイコンがロイロ本来の絵へ戻るので、両方の綴りを
  `ART_MAP` に入れてある。
- 色スウォッチは**ロイロの白い円盤**（`editorDrawToolColorButtonOuter` の
  `background-color: #fff`）で選択を示す。暗い面では穴が開いたように見えるので、
  選択は M3E の状態で表す：タイルが他の選択項目と同じ `secondary` になり、
  スウォッチは「タイル色の 2px の隙間 + インク 2px の輪」の二重リングを纏う
  （どんな色のペンでも読める）。未選択は `outline` 1px。
- ペン列のコンテナは 50px の水色ピル（`rgb(172,224,241)` + 2px の水色罫線）。
  子の矩形を 1px も動かさずに容器だけ透明にし、11 個の 46px ボタンを
  connected group のタイルとして塗る。
- **タイルはボタンではなく、それを包む `div` に塗る**。ペン列の 2 つ
  （消しゴム・定規）はロイロがアイコンを**ボタン自身の `mask-image`** で
  描いており、ボタンに背景を塗ると mask で全部削られてしまう。包みの `div`
  は mask されていないので、そちらに塗ればアイコンは生きたままタイルが残る。
  この 2 つだけは `background-color: currentColor` でアイコンを描く。
- タイルの塗りは **`::before`** に載せる。46px のボタンは 1px も動かさない
  （ポップオーバーの anchor がずれない）。
- 押したときの反応は**本家の `m3e-ripple` をそのまま挿す**。`src/editor-chrome.js` の
  `wireRipples()` が各タイルに `<m3e-ripple for="...">` を置き、ボタンに id を
  振る。ripple は `filter: blur(20px)` の円を `scale(0) → scale(4)` に広げる
  もので、`long1` で入り `medium3` で抜ける（`RippleElement.ts`）。自前の
  `scale()` や疑似アニメーションで真似すると「押した感」が別物になる。
- 押し込むと**隣が譲って押したタイルが横に伸びる**。これは `m3e-button-group` の
  `standard` だけが持つモーションで、本家は `ButtonElement.#handlePressedChange()`
  が JS で `--_pressed-growth` / `--_adjacent-shrink` を差し込み、
  `transition: width spring.fastSpatial` で動かしている（幅の 15%、中央なら
  隣で半分ずつ。隣は自分の端の padding 以上は痩せられないので `(56-24)/2 = 16px`
  で頭打ち）。ペン列のタイルは `div` なので本家の JS は走らず、同じ算術を
  自前で回している。**`:active` や inline style の一度書きでは効かない** —
  スウォッチを押すと React が pointerdown の中で行を作り直し、`:active` も
  書き込んだ style も消える。押した座標を覚えて rAF ごとに貼り直すこと。
- **JS を変えたらファイル名も変える**。Helium は unpacked 拡張のスクリプトを
  コードキャッシュから読むので、`src/editor.js` を編集して再起動しても古い
  ビルドが動き続ける（CSS はキャッシュされない）。`editor-chrome.js` という
  名前はそのためのもの。`document.documentElement.dataset.m3eEditorBuild` で
  どのビルドが生きているかを確認できる。
  最初の包みだけ 48px 幅（折りたたみアイコンの padding ぶん）なので、
  右の border を 3px にして継ぎ目を揃えている。
- 選択中は `> div:has(> .uiButton[aria-pressed="true"]:not(.editorDrawToolColorButton))`
  で `secondary` に。`aria-pressed` を持つ色スウォッチは除外する。
- ロイロのヘッダーは `opacity: 0` で隠すが DOM には残す。ペン列が開いたとき
  （`data-m3e-editor-tools`）だけ中の `.editorDrawTools` を可視に戻す。
- ペン列の折りたたみは**属性が変わらない**（幅だけ）ので、
  MutationObserver では拾えない。編集中は 300ms のポーリングを併用する。
- `m3e-button-group` の `medium` 以上の標準バリアントには上流のセレクタ誤りが
  ある（`:host(...).base` と書くべきところが `:host(...) .base` になっていて、
  ボタン間の `column-gap` が一切効かない）。`connected` の gap ルールは正しく
  書かれているので、こちらは 2px の継ぎ目がそのまま出る。
- `connected` でも、**選択中**のボタンだけ内側の角が 8px にならず、ピルに
  戻ってしまう（選択時の radius ルールが `var(--_button-shape, shapeRound)`
  を読んでいて、グループが配る `--_button-rounded-*-shape` を見ていない）。
  `--m3e-icon-button-{start,end}-{start,end}-shape` を自前で置いて 4 隅を
  明示し、継ぎ目を保っている。

フッターのページ帯はロイロの `cell` と `button` の寸法をそのまま使い（独自に
縮めるとロイロが持つ帯の幅計算とずれて中央から外れる）、角丸 8px・
`surface-container-highest`・`outline-variant` の 1px 罫線・現在ページは
`primary` の 2px アウトライン、という M3E のタイルに塗り替える。灰色の
三角マーカーは隠し、再生位置の青いスライバーは `primary` の 2px に作り直す。
現在ページのタイルはロイロが `zoom: 1.3` で拡大するが、これは選択の合図と
してそのまま活かしている。

### アイコンは全部 Material Symbols Rounded 700

例外なしの一本化。生成元は `node_modules/@material-symbols/svg-700/rounded`
（weight 700 の Rounded。500 と 400 の差はほぼ見えず、24px では細く
見えるので 700 を使う。`icons.generated.css` のマスクは SVG のパスを
そのまま焼いているので、太さはこのフォルダを替えるだけで変わる）。

- `scripts/gen-icons.mjs` の 4 つの表がすべてを決める:
  - `MAP` — ロイロの `.uiIcon_*`（マスク）→ 記号
  - `BG_MAP` — 背景画像で描かれた丸い挿絵 → 記号（72% にクロップ）
  - `PERSON_MAP` — 人物絵（box いっぱいにマスク、青は currentColor に落ちる）
  - `ART_MAP` — エディタの 46px の絵（SVG data URI / base64 PNG）→ 記号。
    `background-image: none` + `background-color: currentColor` + 24px の
    マスクに置き換える。絵に焼き込まれた色は捨て、インクは `src/loilo.css`
    のセクション 20 で決める（ツールの白いピルは両テーマで白いままなので、
    インクはライト用の値をリテラルで置く）
  - `SYMBOL_MAP` — `src/note.js` が `<img>` の代わりに挿す `[data-icon]` 用
- `<m3e-icon>` は `variant="rounded"` を必ず付ける（既定は `outlined` で、
  レジストリのキーは `${variant}-${name}`。付け忘れると ligature フォント
  扱いになり、ロイロはそのフォントを読み込まないので**生のテキスト**が出る）。
- 未登録の名前を使うと同じくテキストになるので、`src/vendor/m3e-entry.js` の
  アイコン import を足してから `node scripts/gen-vendor-icons.mjs` →
  `bun run vendor`。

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
bun install
bun run tokens     # src/tokens.generated.css を再生成
bun run icons      # src/icons.generated.css を再生成
bun run vendor     # src/vendor/m3e.bundle.js を再ビルド
bun run build      # 上 3 つをまとめて
bun run mock       # .tmp/mock-*.html / fab-preview-*.html を生成して目視確認
```

- アクセントを足す → `scripts/gen-tokens.mjs` の `ACCENTS` を編集して `bun run tokens`。
- パッケージマネージャは **Bun**（`bun.lock` をコミット、`package-lock.json` は持たない）。
  生成スクリプトは Node でも動くが、`gen-tokens.mjs` は extensionless な ESM import を
  解決できる Bun 前提（旧構成では esbuild で先にバンドルしていた）。
- `@m3e/web` / `@m3e/icons` は **2.13.9 に固定**。CSS の実測値と形状モーフの
  挙動をこの版で合わせ込んでいるので、上げるときは再計測してから。
- アイコンの対応を足す → `scripts/gen-icons.mjs` の `MAP` を編集して `bun run icons`。
- 生成物（`tokens.generated.css` / `icons.generated.css` / `m3e.bundle.js`）はコミットする。
- ライセンスは **Apache-2.0**（`LICENSE`）。バンドルに含まれる `lit` / `@m3e/web`
  （いずれも MIT）とは互換。新規ファイルを足すときも同じ条件で配布する前提で書く。
  コードの出所を外部から持ち込むときは、そのライセンスが Apache-2.0 と両立するか確認する。
- アイコンを足す → `src/vendor/m3e-entry.js` のコメント一覧に名前を加え
  `bun run vendor`（`m3e-icon` 用）、`scripts/gen-icons.mjs` の `MAP` と
  `bun run icons`（マスク用）。
  拡張の読み込みにビルドを挟まないため。

### ヘッダーの 指 / レーザー / 手書き

この3つの「選択中」は**別々の場所**にある。

- `指` と `レーザー` は LoiLo では1つのピル（セグメント）で、状態は
  `data-finger-tool-type`（`finger` / `laser`）。**`aria-pressed` は指に
  残り続ける**ので、押下属性で判断すると両方点いてしまう。
- `手書き` は `aria-checked`。`data-active` は常に `true` なので使えない。
- `手書き` を選ぶとロイロ側の指ピルは消える（`data-finger-tool-type` は
  最後の値のまま）ので、手書きが armed のときは指/レーザーを非選択にする。
- レーザーは **`pointerdown`/`pointerup` でしか切り替わらない**。
  `element.click()` だけでは反応しないため、`forward()` は
  pointerdown → mousedown → pointerup → mouseup → click を
  元ボタンの矩形中心に対して順に投げている。
- `手書き` を押すと指ピル（`.fingerButton` と `.fingerToggleButton`）は
  **DOM から消える**。ミラーを「元ボタンがある時だけ作る」と、一度ペンに
  入った後はミラーが無いままになり、二度とレーザーを選べなくなる。
  ミラーは常に作り、押された時に元ボタンを引き直す（`src/editor-chrome.js`）。

### ペン列とヘッダーの見た目を揃える

展開したペン列と、折りたたんだヘッダーのツール群は**同じ 1 つのコントロール**
として見える必要がある。両方とも次の値で塗る。

| 面 | 値 |
| --- | --- |
| 未選択のタイル | `secondary-container`（ヘッダーは `m3e-icon-button variant="tonal"` の既定） |
| 未選択のアイコン | `on-secondary-container` |
| 選択中のタイル | `secondary` |
| 選択中のアイコン | `on-secondary` |
| アイコンのグリフ | 24px（ヘッダーは `m3e-icon` の既定、ペン列は inline `<svg>` と mask を 24px に絞る） |
| 継ぎ目 | 2px（タイルは透明ボーダー + `background-clip: padding-box`） |

ペン列の側はタイルの矩形を 1px も動かせない（幅・色のポップオーバーが
そのボタンに anchor する）ので、**色とグリフの大きさだけ**を揃える。

実測（`connected` グループ）:

| | ヘッダー | ペン列 | |
| --- | --- | --- | --- |
| 高さ | 56px | 56px | 行は content 高さなので、帯も 48→56 になる |
| 角丸・両端 | `28px 8px 8px 28px` | `28px 8px 8px 28px` | どちらも「高さの半分」でピル |
| 角丸・内側 | `8px` | `8px` | `shape.corner.small` で固定 |
| 継ぎ目 | 2px | 2px | タイルは透明ボーダー + `background-clip: padding-box` |
| グリフ | 24px | 24px | |
| 幅 | 56px | 44px | 11 個を 510px に収めるため |

角丸は**必ず実数**で書く（両端 `28px`）。`9999px` にすると 56px の辺に対して
半径が過大になり、Chromium が同じ辺の角丸をまとめて比例縮小するため、
**内側の 8px が 0 に潰れて接点が角に見える**。

行の高さは中身で決まるので、タイルを 56 にすると帯も 56 になる
（実測 `15..63` → `11..67`）。ヘッダーのタイルは `11..67` なので、
`top: -3px` で行を持ち上げて上下を揃えている。内側の 46px ボタンは
`16..62` のまま動かないので、幅・色のポップオーバーの anchor もずれない
（実測: ボタン下端 62 にポップオーバー上端 62、水平も中央一致）。

### ペン列（ツール行）の色と選択

ロイロのペン列は、アイコンの上に**色付きのインライン SVG を重ねて**
「いまのペン色」を表現している（`<svg class="editorDrawToolPenColorIcon"
style="fill: rgb(255,255,0)">`）。線の太さは `stroke="#000000FF"` で描いた
SVG。どちらも M3E の面（暗い `surface-container-high`）の上では**黒や黄色の
汚れ**に見えるので、次の方針で潰している。

- ペン色の重ね SVG は `display: none`。色は色スウォッチのタイルが示す。
- インライン SVG は `fill` / `stroke` を `currentColor` に（`fill="none"` は
  そのまま）。描画色はタイルのインク色に一本化される。
- `editorHeaderPopoverButtonTriangle`（「ポップオーバーが開く」を示す
  ロイロの 6px の三角形）は M3E に無い表現なので隠す。

選択状態は 3 通りの属性で表現されるので、`aria-pressed` /
`aria-checked` / `data-active` をすべて読む。手書きはヘッダーでは
`aria-checked`、列では `aria-pressed`、ポップオーバーを開くツールは
`data-active` を使う。`syncSelected()`（`src/editor-chrome.js`）とペン列の
`:has()` の両方でこの 3 つを見る。

### ポップオーバーの中身（`#fff` の掃除）

ロイロはポップオーバーやダイアログの**内側**を `#fff` で直に塗っている
（`bundle-app.css` の `.popoverDialog` / `.addCardDialog` /
`.changeBackgroundColorDialog` / `.textColorDialog` / `.uiDialogContent` …）。
外側の `.uiPopover` だけを M3E にしても、中に白いカードが残り、暗いテーマでは
白地に白文字になって読めなくなる。`src/loilo.css` ではこの一族をまとめて
`surface-container` + `on-surface` に寄せている。

- 線の太さのポップオーバーはサンプルを **canvas に黒で直接描く**ので、
  暗い面では見えない。`html[data-m3e-dark="true"]` のときだけ
  `filter: invert(1) hue-rotate(180deg)` を当てて線を白くする（hue-rotate を
  戻さないと選択枠の青が橙になる）。
- `.addCardDialogBr`（2px の区切り線）は `#dce5ec` なので
  `outline-variant` に。`.textCardDialog` は `--primaryBgColor` を使って
  いるので、キャリアであるポップオーバーと同じ面に揃える。

### キャンバスのダイアログ（`src/loilo.css` §22）

レールの各ボタンが開く LoiLo 自身の面を、その場で塗り替えている（popover は
レールのボタンにアンカーし、シンキングツールは全高のドロワーなので、ミラー
すると配置がずれる）。

| 面 | クラス | 与えた形 |
| --- | --- | --- |
| テキストカードの色 | `.textCardDialog` / `.textCardDialogCell` / `…CellBox` | 40px の丸スウォッチ、セル 12px、hover 8%、回転ボタンは 40px の丸アイコンボタン |
| テスト / アンケート | `.testCardPopover` | 168px 幅のメニュー、行 56px、アイコン 24px、ラベル 14/500 |
| シンキングツール | `.thinkingToolModal` | 資料箱と同じ app bar（64px、戻るは `arrow_back` の 40px 丸ボタン、題は 16/500）、バナーは画像 88px + リンクの flex（角丸 16px）、セルは 3 列のカード（16px 角丸） |
| Web カード | `.addWebCardDialog` | 角丸 16px、URL 欄は 56px のフィールド、作成ボタンは 40px の filled |
| カードを追加 | `.addCardDialog` | 88px 角のタイル、アイコン 32px、ラベル 12/500 |

色スウォッチの色は LoiLo がインラインで書くので触らない（形だけ ours）。

### 資料箱 / 提出箱（`src/loilo.css` §24）

レールの **資料箱 / 提出 / 送る** はポップオーバーではなく、キャンバスの左に出る
**サイドペイン**（`/_/<course>/material-box` / `/_/<course>/submissions`）だ。
中身は LoiLo の DOM をそのまま使い、m3e の実測値どおりに面と寸法を作り直す。

| 部位 | 値（m3e の実測から） |
| --- | --- |
| app bar | 高さ **64px**、✕ は 40×40 の丸（`corner-full`）、副題 12/500/16（`on-surface-variant`）、題 16/500/24（`on-surface`） |
| search bar | **56px** / `corner-full` / `surface-container-high` / 入力 16/400/24/0.5、末尾の虫眼鏡は 40×40 |
| section 見出し | 14/500/20/0.1（`label.large`）、余白は左右 12px インセット + `padding: 12px 24px 4px` |
| list 行 | **56px**（supporting-text 付きは 72px）/ 左右 12px インセット / 角丸 0 → hover で **12px** + `on-surface` 8% / leading 24px / 本文 16/400/24/0.5 |
| ペイン面 | `surface`、`.navBody` の上端は **132px**（app bar 64 + 検索 68 のぶん空ける。0 にすると行がヘッダーの下へ潜る） |
| ペインの形 | 4 種は 1 つの**パネルフレーム**（§24 冒頭の `:is()`）が持つ。drawer 3 種は右辺だけ **`corner.large` 16px**（`--m3e-modal-drawer-end-shape`）、コースのタブ面 `.navBody.courseMenuBody`（ノート / 共有 / 提出箱 / タイムライン）は四隅 **`corner.extraLarge` 28px**（`m3e-content-pane`）。radius は `--loilo-panel-radius-{start,end}-{start,end}` の 4 変数で、drawer 以外はここに値を入れる |

実装で踏んだ点:

- パネルは「形 + clip」を 1 つの `:is(.materialBox, .submissionBox, .thinkingToolModal,
  .navBody.courseMenuBody)` が持ち、面の色・app bar・中身は別ルール。**新しいペインを
  足すときはこの `:is()` にクラスを 1 つ加え、drawer でなければ
  `--loilo-panel-radius-*` の 4 変数を設定する**だけ。app bar の規則は drawer 3 種だけに
  残してある（タイムラインの app bar は上のタブバー）。
- 角丸はホストに書くだけでは出ない。`.navHeader` が自分の `surface` を四角く
  塗り返すので、`overflow: clip` でホストの角で切る必要がある（`hidden` ではなく
  `clip` — スクロールコンテナを作らず、内部の `.navBody` のスクロールを保つ）。
  浮いている ⋯ メニューは `position: fixed` の portal なので clip の外に出る。
- タイムラインは自前で黒（`rgb(0,0,0)`）と `surface` を塗るので、`.timelinePanelNav` /
  `.timelineBody` を transparent にしてパネルの面を通す。

- LoiLo は `.navHeader::after` に**白い帯**（`rgba(245,245,247,0.9)`）を敷く。ここを
  `surface` に塗らないと、暗い面に白文字が乗って読めなくなる。
- フォルダ / 課題のアイコンは `<img src="…svg">` の**絵そのもの**なので、
  `mask` しても色は残る（マスクは `<img>` の内容を塗り替えない）。`filter:
  brightness(0) saturate(100%)` でシルエットに落とし、暗い面では `invert(1)` で
  明るくする。24px に縮めて leading icon として揃える。
- 提出の状況アイコン（提出済み / 未提出 / 期限切れ）は**意味を持つ色**なので
  シルエット化しない。
- 角丸はホストに書くだけでは出ない。`.navHeader` が自分の `surface` を
  四角く塗り返すので、`overflow: clip` でホストの角で切る必要がある
  （`hidden` ではなく `clip` — スクロールコンテナを作らず、内部の
  `.navBody` のスクロールを保つ）。浮いている ⋯ メニューは
  `position: fixed` の portal なので clip の外に出る（実測で確認済み）。

`materialBox` 系のアイコンは `uiIcon_search_icon` → `search`、`uiIcon_close_28` → `close` で
Material Symbols に置換済み（`scripts/gen-icons.mjs` の `MAP`）。

app bar は 3 ペインで 1 つの規則を共有する。セレクタは
`:is(.materialBox, .submissionBox, .thinkingToolModal)`（§24 冒頭）。新しいペインを
足すときは、この `:is()` に 1 つ名前を加えれば bar・✕・題の体裁が付く。

シンキングツールのドロワーは、LoiLo が「戻る」の**文字ボタン**と**空の 0 幅セル**で
作っているので、`src/note.js` の `markThinkingTool()` が `arrow_back` のグリフと題の
`span.ellipsisText` を差し込む。題はレールの `.menuTitle` から取るので、言語が増えても
そのまま追従する。差し込む先の寸法（`.navHeaderGrid` の 3 列、`font-size: 0`）は
§24 の続きに置いてある。

## 既知の制約

- **非公式**。ロイロのアップデートでクラス名や変数が変わると崩れうる。
  変数ベースの部分は生き残りやすいが、`loilo.css` のセレクタは影響を受ける。
- `corner-shape: superellipse(1)` は **Chrome 139 以降**。未対応でも
  通常の `border-radius` にフォールバックするだけで壊れない。
- リップル（`<m3e-ripple>`）は当てていない。ロイロの要素は React の
  イベントで動いているので、押下位置を取るにはポインタを横取りする必要があり、
  現状は状態レイヤー（hover / focus / pressed）で表現している。
- アイコンの線の太さは weight 700 で統一。`m3e-icon` は
  `src/vendor/icons-register.js`（`bun run vendor` で再ビルド）、マスクは
  `bun run icons` で再生成する。太さを変えるには `svg-500` を別 weight の
  パッケージに差し替えて両方を再生成する（`svg-600` / `svg-700` を
  devDependencies に足してあるので、`svg-500` に戻すなら参照先を戻すだけ）。
- ダークモードは、ロイロが `#fff` を直書きしている箇所を
  `src/loilo.css` のセクション 7 で個別に潰している。漏れがあればそこに追加する。
- ノートエディタでペン列を開いている間は、ロイロ自身が他のツールを
  `opacity: 0` / `pointer-events: none` にする。ミラーは 戻る / カードを追加 /
  送る / 指ツール だけを残し、ツール列はペン列に譲る。
- ノート内のカードは **canvas 描画**なので M3E のコンポーネントには
  できない。`src/canvas-skin.js` が色・角丸・枠・矢印だけを差し替える
  （面は白のまま。理由は上記）。中身のタイポグラフィと状態レイヤーは
  canvas 側の領分。
  調査結果: canvas は 1 枚で、`CanvasRenderingContext2D` のメソッドを
  `document_start` で包めば描画命令はすべて見える（`fillText` / `drawImage` /
  `fill` など）。ただしカードの角丸は `roundRect` ではなく `arc` + `clip` の
  パスで描かれており、形は差し替えられない。位置と種類は
  `/api/notes/{id}` の ZIP（`body` の `data.frames[]`）から取れるので、
  DOM オーバーレイで本物の M3E カードを置くことは可能だが、編集中の
  キャレットとインクが canvas 側に描かれるため隠れてしまう。
  調査用の `src/probe-canvas.js` は manifest からは外してある。
- アイコンは未設定（Chrome の既定アイコン）。
- FAB はホストの幅を明示する必要がある（`@m3e/web` の FAB は高さだけ
  size クラス、幅はホスト依存）。閉 96×96 / 開 56×56 を `fab.css` で固定。

## 構成

```
manifest.json
src/
  tokens.generated.css  生成された配色トークン（自動生成・手編集しない）
  tokens.css            M3E の非色トークン + ロイロ変数のマッピング
  icons.generated.css   アイコンのマスク差し替え（自動生成）
  icons-register.js     m3e-icon へのアイコン登録（weight 500、自動生成）
  loilo.css             形状・状態・エレベーション・モーション・ダークの上書き
  fab.css               FAB ホストの共通スタイル、元ボタンの非表示
  fab-kit.js            FAB の組み立て（create / rebind、MAIN world）
  fab.js                ノート一覧の FAB と元ボタンへの転送（MAIN world）
  note-fab.js           キャンバスの FAB（レールの 6 ツール、MAIN world）
  canvas-skin.js        キャンバスのカード/矢印の色と角丸（MAIN world）
  rail.js               左レールの m3e-nav-menu mirror（MAIN world）
  tabs.js               上部タブバーの m3e-nav-bar mirror（MAIN world）
  account.js            右上アカウント mirror（MAIN world）
  panels.js             タブ中身（カード/リスト/提出物/タイムライン）の mirror（MAIN world）
  note.js               ノート画面のレール/ヘッダー（isolated world）
  loading.js            待ち表示（.circleActivityIndicator）の置き換え（MAIN world）
  content.js            属性の切り替えと設定同期
  vendor/               m3e のバンドル（自動生成）
  popup.html/.css/.js   設定パネル
scripts/
  gen-tokens.mjs        配色生成
  gen-icons.mjs         Material Symbols → mask 用 CSS
  gen-vendor-icons.mjs  m3e-icon 用の registerIcon コード生成（weight 500）
  mock.py               目視確認用モック
  fab-preview.py        FAB の目視確認用モック
```
