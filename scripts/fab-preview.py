#!/usr/bin/env python3
"""Build a self-contained preview of the injected FAB layer.

Renders a LoiLo-like note list with the real M3E bundle + fab.js so the FAB and
its menu can be reviewed without loading the extension.

    python3 scripts/fab-preview.py        ->  .tmp/fab-preview.html
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / ".tmp"

BUNDLE = (ROOT / "src/vendor/m3e.bundle.js").read_text()
TOKENS = (ROOT / "src/tokens.generated.css").read_text()
TOKENS_LOCAL = (ROOT / "src/tokens.css").read_text()
FAB_CSS = (ROOT / "src/fab.css").read_text()
FAB_JS = (ROOT / "src/fab.js").read_text()

MOCK_CSS = """
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; }
body {
  font-family: "Noto Sans JP", system-ui, sans-serif;
  background: var(--primaryBgColor, #f5f5f7);
  color: var(--md-sys-color-on-surface, #1d1b20);
  font-size: 13px;
}
.page { display: flex; height: 100%; min-height: 720px; }
.rail {
  width: 300px; flex: 0 0 300px; padding: 16px 12px;
  border-right: 1px solid var(--brightSeparatorColor, #d8d8d8);
  display: flex; flex-direction: column; gap: 8px;
}
.railTitle { font-weight: 700; font-size: 15px; margin: 4px 0 8px; }
.search {
  display: flex; align-items: center; gap: 8px; padding: 10px 12px;
  border-radius: 9999px; background: var(--md-sys-color-surface-container-high, #e6e0e9);
  color: var(--textSecondary, #7f7f7f); margin-bottom: 6px;
}
.dot { width: 16px; height: 16px; border-radius: 6px; background: var(--md-sys-color-primary, #6750a4); opacity: .85; }
.course {
  display: flex; align-items: center; gap: 10px; padding: 10px 12px;
  border-radius: 12px; cursor: default;
}
.course[data-selected="true"] {
  background: var(--roundListItemSelectedBackgroundColor, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
}
.course .name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.main { flex: 1; display: flex; flex-direction: column; }
.header {
  height: 52px; display: flex; align-items: center; gap: 8px; padding: 0 16px;
  border-bottom: 1px solid var(--brightSeparatorColor, #d8d8d8);
}
.tab {
  padding: 8px 16px; border-radius: 9999px; font-weight: 600;
}
.tab[data-selected="true"] { background: var(--md-sys-color-secondary-container, #e8def8); }
.spacer { flex: 1; }
.body { padding: 16px; display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 14px; align-content: start; }
.card {
  aspect-ratio: 4 / 3; border-radius: 16px; padding: 12px;
  background: var(--roundListItemBackgroundColor, #fff);
  border: 1px solid var(--brightSeparatorColor, #d8d8d8);
  display: flex; flex-direction: column; justify-content: space-between;
  box-shadow: 0 1px 2px rgb(0 0 0 / .08);
}
.card .t { font-weight: 600; }
.card .m { color: var(--textSecondary, #7f7f7f); font-size: 11px; }
.hint {
  position: fixed; left: 50%; transform: translateX(-50%); bottom: 12px;
  font-size: 11px; color: var(--textSecondary, #7f7f7f);
}
/* Preview only: the real menu animates in with a clip-path reveal; a
   screenshot taken at t=0 would show it fully clipped away. */
#loilo-m3e-fab-menu { clip-path: none !important; }
"""

# The nodes fab.js looks for, kept hidden by fab.css but used as click targets.
MOCK_BUTTONS = """
<div class="operationToCourse">
  <div class="uiButton navButton navCreateButton" role="button" aria-haspopup="dialog">
    <div class="uiIcon uiIcon_circle_add_subject"></div><span>新しいノートを作る</span>
  </div>
</div>
<div class="navButtonGroup">
  <div class="uiButton navButton navIconButton" role="switch" aria-checked="false" aria-label="リスト表示">
    <div class="uiIcon uiIcon_grid_3x3"></div>
  </div>
  <div class="uiButton navButton navIconButton" aria-haspopup="menu" aria-label="並び替え">
    <div class="uiIcon uiIcon_sort"></div>
  </div>
  <div class="uiButton navButton navIconButton" aria-label="再読み込み">
    <div class="uiIcon uiIcon_reload"></div>
  </div>
  <div class="uiButton navButton navIconButton" aria-haspopup="menu" aria-label="その他の操作">
    <div class="uiIcon uiIcon_more_circle"></div>
  </div>
</div>
"""

COURSES = [
    "(数A)もう２度数弱とは言わせない講座",
    "【夏期講習数A】もう２度数…",
    "(数Ⅰ)もう２度数弱とは言わせない講座",
    "１－Ｈ体育（男子のみ）",
    "１年ＢＤＦＧＨ組歴史総合（吉野）",
    "81期ＢＤＦＧＨ組歴史総…",
    "1年H組",
    "HR",
    "英コミⅠa",
    "英語振り返りシート",
    "化学基礎",
    "現代の国語",
]

cards = "\n".join(
    f'<div class="card"><div class="t">ノート {i + 1}</div><div class="m">3日前 ・ 12枚</div></div>'
    for i in range(6)
)
SEL = ' data-selected="true"'
rail = "\n".join(
    '<div class="course"' + (SEL if c == "1年H組" else "") + ">"
    + '<div class="dot"></div><div class="name">' + c + "</div></div>"
    for c in COURSES
)


def page(name: str, accent: str, scheme: str, open_menu: bool) -> str:
    body = f"""<!doctype html>
<html lang="ja" data-m3e-accent="{accent}" data-m3e-scheme="{scheme}"
      data-m3e-dark="{'true' if scheme == 'dark' else 'false'}"
      data-m3e-shape="squircle" data-m3e-density="comfortable" data-m3e-motion="expressive">
<head>
<meta charset="utf-8">
<style>{TOKENS}</style>
<style>{TOKENS_LOCAL}</style>
<style>{MOCK_CSS}</style>
<style>{FAB_CSS}</style>
</head>
<body>
<div class="page">
  <aside class="rail">
    <div class="railTitle">ロイロノート・スクール</div>
    <div class="search"><span class="dot"></span>ノートを検索する</div>
    <div class="course"><div class="dot"></div><div class="name">資料箱</div></div>
    {rail}
  </aside>
  <main class="main">
    <div class="header">
      <div class="tab" data-selected="true">ノート</div>
      <div class="tab">共有ノート</div>
      <div class="tab">提出箱</div>
      <div class="spacer"></div>
    </div>
    <div class="body">{cards}</div>
  </main>
</div>
{MOCK_BUTTONS}
<div class="hint">FAB / FAB メニュー — {accent} / {scheme}</div>
<script>{BUNDLE}</script>
<script>{FAB_JS}</script>
<script>
  // fab.js mounts on DOMContentLoaded; force the menu open for the preview.
  window.addEventListener('load', () => {{
    const menu = document.getElementById('loilo-m3e-fab-menu');
    const trigger = document.querySelector('#loilo-m3e-fab m3e-fab-menu-trigger');
    if ({'true' if open_menu else 'false'} && menu && trigger) menu.show(trigger);
  }});
</script>
</body>
</html>"""
    (OUT / f"{name}.html").write_text(body)
    return str(OUT / f"{name}.html")


OUT.mkdir(exist_ok=True)
print(page("fab-preview-dark", "blue", "dark", True))
print(page("fab-preview-light", "blue", "light", True))
