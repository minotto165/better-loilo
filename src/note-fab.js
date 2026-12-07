/**
 * LoiLo M3E — the canvas screen's FAB
 *
 * Adding a card is the screen's only real action, and it is currently spread
 * over six rail buttons. A single primary FAB with the same six shortcuts in
 * an M3E FAB menu gives the screen one obvious entry point without taking
 * anything away: every item forwards a click to the rail button that owns the
 * tool, so LoiLo's own popover and state machine stay in charge.
 *
 * Assembly, sizing and menu placement come from `fab-kit.js` — this file only
 * decides *which* items exist and *when* the host is on screen.
 *
 * The FAB hides while the card editor is open — that screen already carries a
 * 追加 button in its header, and the footer owns the bottom edge.
 */
(() => {
  "use strict";

  const HOST_ID = "loilo-m3e-note-fab";

  /* Order matches `.menu .menuButton` in LoiLo's rail. */
  const TOOLS = [
    { icon: "photo_camera", label: "カメラ" },
    { icon: "text_fields", label: "テキスト" },
    { icon: "language", label: "Web ページ" },
    { icon: "upload_file", label: "ファイル" },
    { icon: "account_tree", label: "シンキングツール" },
    { icon: "quiz", label: "テスト" },
  ];

  /** The rail buttons in DOM order; LoiLo renders exactly six. */
  function railButtons() {
    return [...document.querySelectorAll("[data-m3e-note-rail] .menu .menuButton")];
  }

  /** Point every item at its rail button, in rail order. */
  function bind(host) {
    const buttons = railButtons();
    for (const item of host.querySelectorAll("m3e-fab-menu-item[data-key]")) {
      const target = buttons[Number(item.dataset.key)] || null;
      window.__loiloFabKit.rebind(item, target);
    }
  }

  function mounted() {
    return document.getElementById(HOST_ID);
  }

  function mount() {
    if (mounted()) return null;
    if (!document.querySelector("[data-m3e-note-rail]")) return null;
    if (!document.body) return null;
    const spec = window.__loiloFabKit.create({
      id: HOST_ID,
      size: "large",
      label: "カードを追加",
      items: TOOLS.map((tool, index) => ({
        key: String(index),
        icon: tool.icon,
        label: tool.label,
        target: null,
      })),
    });
    document.body.append(spec.host);
    bind(spec.host);
    return spec.host;
  }

  function sync() {
    const host = mount() || mounted();
    if (!host) return;
    // The editor is a sibling scope that can be open on top of this one.
    const inEditor = !!document.querySelector(".focusScope.editor");
    const hasRail = !!document.querySelector("[data-m3e-note-rail]");
    const hidden = inEditor || !hasRail;
    if (hidden !== host.hidden) host.hidden = hidden;
    if (!hidden) bind(host);
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      try {
        sync();
      } catch (error) {
        console.warn("[loilo-m3e] note fab failed", error);
      }
    });
  }

  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  // The rail attribute is written by src/note.js in the isolated world; the
  // observer above catches it, the timer is the safety net for a missed frame.
  setInterval(schedule, 500);
  schedule();
})();
