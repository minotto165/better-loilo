/**
 * LoiLo M3E — FAB layer
 *
 * Replaces LoiLoNote's flat "new note" bar and the four-button nav group with
 * an M3E floating action button that opens an M3E FAB menu. The original nodes
 * stay in the DOM (hidden by fab.css) and are the click targets, so LoiLo's
 * React handlers keep working — we only ever forward the click.
 */
(() => {
  "use strict";

  const HOST_ID = "loilo-m3e-fab";
  const MENU_ID = "loilo-m3e-fab-menu";
  const THEME_ID = "loilo-m3e-theme";

  /** Seed colours, mirrored from scripts/gen-tokens.mjs. */
  const ACCENT_HEX = {
    blue: "#007AFF",
    violet: "#6750A4",
    teal: "#006A6A",
    green: "#2E7D32",
    orange: "#E8710A",
    pink: "#C2185B",
  };

  /** @typedef {{key:string, icon:string, label:string, el:Element|null}} Action */

  const icon = (name) => {
    const i = document.createElement("m3e-icon");
    i.setAttribute("name", name);
    i.setAttribute("variant", "rounded");
    i.setAttribute("slot", "icon");
    return i;
  };

  /** @returns {Record<string, Element|null>} */
  function originalButtons() {
    const button = (sel) => {
      const el = document.querySelector(sel);
      return el ? el.closest('[role="button"], [role="switch"], button') : null;
    };
    // The view toggle's icon changes with the current mode:
    // uiIcon_list_view while the grid is shown, uiIcon_grid_3x3 / uiIcon_grid_view
    // while the list is shown. Match any of them.
    const viewIcon = document.querySelector(
      '.uiIcon_list_view, .uiIcon_grid_3x3, .uiIcon_grid_view',
    );
    return {
      // Scope the create button to the note-list strip: the rail carries its own
      // .navCreateButton (クラス参加コード入力).
      create: button(".navHeaderNote .navCreateButton") || button(".navCreateButton"),
      sort: button(".uiIcon_sort"),
      grid: viewIcon ? viewIcon.closest('[role="button"], [role="switch"], button') : null,
      reload: button(".uiIcon_reload"),
      more: button(".uiIcon_more_circle"),
    };
  }

  function labelOf(el, fallback) {
    if (!el) return fallback;
    // textContent, not innerText: the source buttons are display:none from CSS,
    // and innerText needs layout to return anything.
    const text = (el.textContent || "").replace(/\s+/g, " ").trim();
    const aria = el.getAttribute("aria-label");
    return text || aria || fallback;
  }

  /** Fire LoiLo's own handler without stealing the node. */
  function forward(el) {
    if (!el) return;
    el.click();
  }

  function build(btns) {
    const host = document.createElement("div");
    host.id = HOST_ID;

    const menu = document.createElement("m3e-fab-menu");
    menu.id = MENU_ID;

    /** @type {[string, string, string, Element|null][]} */
    const actions = [
      ["create", "note_add", labelOf(btns.create, "新しいノート"), btns.create],
      ["sort", "sort", labelOf(btns.sort, "並び替え"), btns.sort],
      ["grid", "grid_view", labelOf(btns.grid, "表示を切り替え"), btns.grid],
      ["reload", "refresh", labelOf(btns.reload, "再読み込み"), btns.reload],
      ["more", "more_horiz", labelOf(btns.more, "その他の操作"), btns.more],
    ];

    // The view toggle only exists on the note-list screen; keep its slot in the
    // menu even when it is missing so the order never shifts.
    for (const [key, iconName, label, target] of actions) {
      if (!target && key !== "grid") continue;
      const item = document.createElement("m3e-fab-menu-item");
      item.dataset.action = key;
      item.__fwd = target || null;
      item.append(icon(iconName));
      item.__label = document.createTextNode(label);
      item.append(item.__label);
      item.addEventListener("click", () => forward(item.__fwd));
      if (!target) item.setAttribute("disabled", "");
      menu.append(item);
    }

    const fab = document.createElement("m3e-fab");
    fab.setAttribute("variant", "primary");
    fab.setAttribute("size", "large");
    fab.setAttribute("aria-label", "操作メニューを開く");

    const trigger = document.createElement("m3e-fab-menu-trigger");
    trigger.setAttribute("for", MENU_ID);
    const triggerIcon = document.createElement("m3e-icon");
    triggerIcon.setAttribute("name", "add");
    triggerIcon.setAttribute("variant", "rounded");
    trigger.append(triggerIcon);
    fab.append(trigger);

    host.append(menu, fab);
    return host;
  }

  /**
   * One <m3e-theme> for the whole document, not one scoped inside the FAB.
   *
   * ThemeElement writes the complete M3E token set (--md-sys-color-*,
   * --md-sys-shape-corner-*, --md-sys-motion-*, --md-sys-state-*) onto the
   * element. Placing it under <body> means every LoiLo surface inherits the
   * real values instead of the approximations hand-copied into tokens.css.
   * It also sets body { background, color, scrollbar-color } — which is what
   * we want, since LoiLo's body is the app background.
   */
  function ensureTheme() {
    let theme = document.getElementById(THEME_ID);
    if (theme) return theme;
    if (!document.body) return null;
    theme = document.createElement("m3e-theme");
    theme.id = THEME_ID;
    document.body.prepend(theme);
    return theme;
  }

  /** Keep the global M3E theme in step with the extension settings. */
  function syncTheme() {
    const theme = ensureTheme();
    if (!theme) return;
    const ds = document.documentElement.dataset;
    theme.setAttribute("color", ACCENT_HEX[ds.m3eAccent] || ACCENT_HEX.blue);
    theme.setAttribute("scheme", ds.m3eDark === "true" ? "dark" : "light");
    theme.setAttribute(
      "motion",
      ds.m3eMotion === "reduced" ? "standard" : "expressive",
    );
    theme.setAttribute("density", ds.m3eDensity === "compact" ? "-2" : "0");
    // No `variant`: M3E's default is "tonal-spot" (ThemeElement.ts:204),
    // which matches the offline fallback in tokens.generated.css. The
    // "expressive" variant rotates secondary to a green hue and would
    // repaint the selected rail row away from LoiLo's blue brand.
  }

  function mount() {
    if (document.getElementById(HOST_ID)) return;

    const btns = originalButtons();
    // Only the note-list screen carries these; other screens keep LoiLo's own UI.
    if (!btns.create && !btns.sort) return;
    if (!document.body) return;

    document.body.append(build(btns));
    syncTheme();
  }

  function refresh() {
    const host = document.getElementById(HOST_ID);
    if (!host) {
      mount();
      return;
    }
    // Re-bind if LoiLo re-rendered its buttons (labels/menus change per screen).
    const btns = originalButtons();
    for (const item of host.querySelectorAll("m3e-fab-menu-item[data-action]")) {
      const key = item.dataset.action;
      const target = btns[key];
      item.__fwd = target || null;
      if (item.__label && target) item.__label.nodeValue = labelOf(target, item.__label.nodeValue);
      if (!target) {
        item.setAttribute("disabled", "");
      } else {
        item.removeAttribute("disabled");
      }
    }
  }

  function start() {
    mount();
    syncTheme();

    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        refresh();
        syncTheme();
      });
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "data-m3e-accent",
        "data-m3e-dark",
        "data-m3e-motion",
        "data-m3e-density",
      ],
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
