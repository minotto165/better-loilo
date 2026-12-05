#!/usr/bin/env python3
"""Build the static mock pages used for visual checks.

The mock imitates LoiLo's real class names and variable usage, so the
extension CSS can be eyeballed without logging in to the app.

    python3 scripts/mock.py

Writes .tmp/mock-{before,after,dark}.html
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TMP = ROOT / ".tmp"

MOCK_CSS = """
*{box-sizing:border-box}
body{margin:0;font-family:"Noto Sans JP",Roboto,sans-serif;font-size:13px;
  color:#080808;background:var(--primaryBgColor,#f5f5f7)}
.wrap{display:flex;min-height:640px}
.side{width:64px;background:var(--desktopBackColor,#12264d);padding-top:12px;flex-shrink:0}
.menuButton{display:flex;flex-direction:column;align-items:center;width:100%;
  padding:6px 0;background:none;border:0;color:#fff;cursor:pointer}
.menuButtonIcon{width:28px;height:28px;border-radius:8px;background:#2c4675}
.menuTitle{font-size:10px;color:#9db0d0;margin-top:4px}
.main{flex:1;padding:16px 20px}
.navHeader{display:flex;align-items:center;gap:10px;margin-bottom:14px}
.navButton{width:32px;height:32px;border:0;border-radius:8px;
  background:var(--whiteBgColor,#fff);color:var(--textSecondary,#7f7f7f);cursor:pointer}
.navCreateButton{border:0;border-radius:12px;padding:8px 14px;font:inherit;
  font-weight:600;color:var(--primaryBlue,#007aff);
  background:var(--primaryBlueHighlight,#d0e6ff);cursor:pointer}
.sectionTitle{font-size:11px;letter-spacing:.06em;text-transform:uppercase;
  color:var(--textSecondary,#7f7f7f);margin:0 0 8px}
.noteListGrid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:22px}
.noteListGridItem{background:var(--roundListItemBackgroundColor,#fff);
  border-radius:12px;padding:10px;cursor:pointer;outline-offset:-2px;
  box-shadow:0 1px 2px rgba(0,0,0,.06)}
.noteThumb{height:96px;border-radius:8px;background:#d8e2ff}
.noteName{font-weight:600;margin-top:8px}
.noteTime{font-size:11px;color:var(--textSecondary,#7f7f7f);margin-top:2px}
.roundList{background:var(--roundListItemBackgroundColor,#fff);border-radius:12px;
  overflow:hidden;max-width:420px;margin-bottom:22px}
.roundListItem{display:flex;align-items:center;gap:10px;padding:12px 10px;
  cursor:pointer;border-bottom:1px solid var(--brightSeparatorColor,#d8d8d8)}
.roundListItem:last-child{border-bottom:0}
.dot{width:26px;height:26px;border-radius:8px;background:#d8e2ff;flex-shrink:0}
.uiPopover{background:var(--roundListItemBackgroundColor,#fff);border-radius:13px;
  padding:12px 14px;max-width:240px;margin-bottom:18px;
  box-shadow:0 4px 14px rgba(0,0,0,.12)}
.uiPopover div{padding:7px 0}
.uiDialogContent{background:var(--roundListItemBackgroundColor,#fff);border-radius:13px;
  padding:18px 20px;max-width:260px;box-shadow:0 10px 30px rgba(0,0,0,.18)}
.uiDialogContent h3{margin:0 0 8px;font-size:14px}
.uiDialogContent p{margin:0 0 14px;font-size:12px;color:var(--textSecondary,#7f7f7f)}
.uiButton{padding:9px 16px;border:0;border-radius:22px;background:#eef0f4;
  font:inherit;font-weight:600;cursor:pointer;margin-right:8px}
.uiButton.primary{background:var(--primaryBlue,#007aff);color:#fff}
.editorBar{display:inline-flex;gap:6px;margin-top:22px;padding:8px;
  border-radius:12px;background:#20465f}
.editorSquareButton{width:46px;height:46px;border:0;border-radius:8px;
  background:rgba(46,100,124,.9);cursor:pointer}
""".strip()

BODY = """
<div class="wrap">
  <nav class="side">
    <button class="menuButton"><span class="menuButtonIcon"></span><span class="menuTitle">ノート</span></button>
    <button class="menuButton"><span class="menuButtonIcon"></span><span class="menuTitle">提出</span></button>
    <button class="menuButton"><span class="menuButtonIcon"></span><span class="menuTitle">設定</span></button>
  </nav>
  <div class="main">
    <div class="navHeader">
      <button class="navButton">≡</button>
      <button class="navCreateButton">＋ 新規作成</button>
      <span style="color:var(--textSecondary,#7f7f7f)">検索</span>
    </div>

    <p class="sectionTitle">ノート</p>
    <div class="noteListGrid">
      <div class="noteListGridItem"><div class="noteThumb"></div><div class="noteName">国語 単元1</div><div class="noteTime">3分前</div></div>
      <div class="noteListGridItem"><div class="noteThumb"></div><div class="noteName">国語 単元2</div><div class="noteTime">3分前</div></div>
      <div class="noteListGridItem"><div class="noteThumb"></div><div class="noteName">国語 単元3</div><div class="noteTime">3分前</div></div>
      <div class="noteListGridItem"><div class="noteThumb"></div><div class="noteName">国語 単元4</div><div class="noteTime">3分前</div></div>
    </div>

    <p class="sectionTitle">リスト</p>
    <div class="roundList">
      <div class="roundListItem"><span class="dot"></span>1組 授業ノート</div>
      <div class="roundListItem"><span class="dot"></span>2組 振り返り</div>
      <div class="roundListItem"><span class="dot"></span>3組 小テスト</div>
    </div>

    <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start">
      <div class="uiPopover"><div>テキスト</div><div>写真</div><div>動画</div></div>
      <div class="uiDialogContent">
        <h3>ノートを削除しますか？</h3>
        <p>この操作は取り消せません。</p>
        <button class="uiButton">キャンセル</button>
        <button class="uiButton primary">削除</button>
      </div>
    </div>

    <div class="editorBar">
      <button class="editorSquareButton"></button>
      <button class="editorSquareButton"></button>
      <button class="editorSquareButton"></button>
    </div>
  </div>
</div>
""".strip()


def page(extra_css: str, attrs: str = "") -> str:
    return (
        f"<!doctype html><html lang='ja' data-m3e-accent='blue'{attrs}>"
        f"<head><meta charset='utf-8'><style>{MOCK_CSS}</style>"
        f"<style>{extra_css}</style></head><body>{BODY}</body></html>"
    )


def extension_css() -> str:
    parts = ["src/tokens.generated.css", "src/tokens.css", "src/loilo.css"]
    return "\n".join((ROOT / name).read_text() for name in parts)


TMP.mkdir(exist_ok=True)
(TMP / "mock-before.html").write_text(page(""))
(TMP / "mock-after.html").write_text(page(extension_css()))
(TMP / "mock-dark.html").write_text(
    page(extension_css(), " data-m3e-scheme='dark' data-m3e-dark='true'")
)
print("wrote", *[str(p.relative_to(ROOT)) for p in sorted(TMP.glob("mock-*.html"))])
