# BetterLoilo

ロイロノート・スクールの UI を [Material 3 Expressive](https://github.com/matraic/m3e) に
組み替える Chrome 拡張（Manifest V3）。

非公式です。ロイロノート・スクールおよび LoiLo 社とは関係ありません。

## インストール

`chrome://extensions` → デベロッパーモード ON → 「パッケージ化されていない拡張機能を読み込む」→
このフォルダを選ぶ。

## 設定

ツールバーのアイコンから、アクセント・配色（自動/ライト/ダーク）・角のかたち・密度・
モーションを切り替えられます。

## 開発

Bun を使います。

```sh
bun install
bun run build   # トークン・アイコン・m3e バンドルを再生成
```

仕組み、クラスごとの対応表、ハマりどころは [AGENTS.md](AGENTS.md) にまとめてあります。
