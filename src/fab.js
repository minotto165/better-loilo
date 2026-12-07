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
      // Only the note-list strip qualifies: the note-canvas rail carries its own
      // .navCreateButton and owns a separate FAB (src/note-fab.js).
      create: button(".navHeaderNote .navCreateButton"),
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

  /** The five note-list actions, resolved against LoiLo's current DOM. */
  function menuItems(btns) {
    return [
      { key: "create", icon: "note_add", label: labelOf(btns.create, "新しいノート"), target: btns.create },
      { key: "sort", icon: "sort", label: labelOf(btns.sort, "並び替え"), target: btns.sort },
      { key: "grid", icon: "grid_view", label: labelOf(btns.grid, "表示を切り替え"), target: btns.grid },
      { key: "reload", icon: "refresh", label: labelOf(btns.reload, "再読み込み"), target: btns.reload },
      { key: "more", icon: "more_horiz", label: labelOf(btns.more, "その他の操作"), target: btns.more },
    ].filter((item) => item.target || item.key === "grid");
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

  /**
   * The note canvas and the card editor each own the bottom-right corner
   * (the canvas has its own FAB in src/note-fab.js), so this one stands down
   * there instead of stacking a second FAB on the same spot.
   */
  function relevant() {
    if (document.querySelector("[data-m3e-note-rail]")) return false;
    if (document.querySelector(".focusScope.editor")) return false;
    const btns = originalButtons();
    return !!(btns.create || btns.sort);
  }

  function mount() {
    if (document.getElementById(HOST_ID)) return;
    if (!document.body) return;
    if (!relevant()) return;
    const btns = originalButtons();

    // The view toggle only exists on the note-list screen; its slot stays in
    // the menu even when missing so the order never shifts.
    const spec = window.__loiloFabKit.create({
      id: HOST_ID,
      size: "large",
      label: "操作メニューを開く",
      items: menuItems(btns),
    });
    document.body.append(spec.host);
    syncTheme();
  }

  function refresh() {
    const host = document.getElementById(HOST_ID);
    if (!host) {
      mount();
      return;
    }

    // One FAB per screen: hide this one while another screen owns the corner.
    const show = relevant();
    if (host.hidden === show) host.hidden = !show;
    if (!show) return;

    // Re-bind if LoiLo re-rendered its buttons (labels/menus change per screen).
    const btns = originalButtons();
    for (const item of host.querySelectorAll("m3e-fab-menu-item[data-key]")) {
      const target = btns[item.dataset.key] || null;
      window.__loiloFabKit.rebind(
        item,
        target,
        target ? labelOf(target, item.__label?.nodeValue ?? "") : undefined,
      );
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
