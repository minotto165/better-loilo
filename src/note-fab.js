/**
 * LoiLo M3E — the canvas screen's FAB
 *
 * Adding a card is the screen's only real action, and it is currently spread
 * over six rail buttons. A single primary FAB with the same six shortcuts in
 * an M3E FAB menu gives the screen one obvious entry point without taking
 * anything away: every item forwards a click to the rail button that owns the
 * tool, so LoiLo's own popover and state machine stay in charge.
 *
 * The FAB hides while the card editor is open — that screen already carries a
 * 追加 button in its header, and the footer owns the bottom edge.
 */
(() => {
  "use strict";

  const HOST_ID = "loilo-m3e-note-fab";
  const MENU_ID = "loilo-m3e-note-fab-menu";

  /* Order matches `.menu .menuButton` in LoiLo's rail. */
  const TOOLS = [
    { icon: "photo_camera", label: "カメラ" },
    { icon: "text_fields", label: "テキスト" },
    { icon: "language", label: "Web ページ" },
    { icon: "upload_file", label: "ファイル" },
    { icon: "account_tree", label: "シンキングツール" },
    { icon: "quiz", label: "テスト" },
  ];

  const icon = (name, size) => {
    const el = document.createElement("m3e-icon");
    el.setAttribute("name", name);
    el.setAttribute("variant", "rounded");
    if (size) el.style.setProperty("--m3e-icon-size", `${size}px`);
    return el;
  };

  /** The rail buttons in DOM order; LoiLo renders exactly six. */
  function railButtons() {
    return [...document.querySelectorAll("[data-m3e-note-rail] .menu .menuButton")];
  }

  function build() {
    const host = document.createElement("div");
    host.id = HOST_ID;

    const menu = document.createElement("m3e-fab-menu");
    menu.id = MENU_ID;

    TOOLS.forEach((tool, index) => {
      const item = document.createElement("m3e-fab-menu-item");
      item.dataset.index = String(index);
      const glyph = icon(tool.icon);
      glyph.setAttribute("slot", "icon");
      item.append(glyph);
      item.append(document.createTextNode(tool.label));
      menu.append(item);
    });

    // The FAB opens the menu itself. `m3e-fab-menu-trigger` renders as
    // `display: contents` inside a medium FAB and the glyph ends up with no
    // layout box, so the plain slot is used and `toggle()` is called directly.
    const fab = document.createElement("m3e-fab");
    fab.setAttribute("variant", "primary");
    fab.setAttribute("size", "medium");
    fab.setAttribute("aria-label", "カードを追加");
    fab.setAttribute("aria-haspopup", "menu");
    fab.setAttribute("aria-controls", MENU_ID);
    fab.setAttribute("aria-expanded", "false");
    fab.append(icon("add"));

    fab.addEventListener("click", () => {
      menu.toggle(fab);
    });
    menu.addEventListener("toggle", (event) => {
      const open = event.newState === "open";
      fab.setAttribute("aria-expanded", String(open));
    });

    host.append(menu, fab);
    return host;
  }

  function bind(host) {
    const buttons = railButtons();
    for (const item of host.querySelectorAll("m3e-fab-menu-item")) {
      const index = Number(item.dataset.index);
      const target = buttons[index] || null;
      item.__fwd = target;
      if (target) item.removeAttribute("disabled");
      else item.setAttribute("disabled", "");
    }
    // m3e-fab-menu-item has no click command of its own here: forward once,
    // then let the menu collapse on its own (the component does that on
    // activation).
    if (host.__bound) return;
    host.__bound = true;
    host.addEventListener("click", (event) => {
      const item = event.target.closest("m3e-fab-menu-item");
      if (!item) return;
      const target = item.__fwd;
      if (!target) return;
      event.preventDefault();
      target.click();
    });
  }

  function mounted() {
    return document.getElementById(HOST_ID);
  }

  function mount() {
    if (mounted()) return null;
    if (!document.querySelector("[data-m3e-note-rail]")) return null;
    if (!document.body) return null;
    const host = build();
    document.body.append(host);
    bind(host);
    return host;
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
