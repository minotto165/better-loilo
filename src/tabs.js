/**
 * Top tab bar mirror: rebuilds LoiLo's header tabs (ノート / 共有ノート /
 * 提出物 / タイムライン) as an M3E navigation bar in compact mode.
 *
 *   .navHeader.courseMenuHeader
 *     .navHeaderGrid (grid, rows 40px)
 *       .navHeaderGridCellCenter (flex, centered)
 *         .courseMenuTabList > .uiButton.navButton.courseMenuTab ×4
 *             (role=tab, aria-selected, .courseMenuTabContent > .relative > icon+badge, span label)
 *
 * In m3e terms that is:
 *   <m3e-nav-bar mode="expanded">
 *     <m3e-nav-item selected> <span slot="icon">…<m3e-badge for>…</span> label </m3e-nav-item>
 *     …
 *   </m3e-nav-bar>
 *
 * Expanded mode is the canonical M3 destination switcher for 3–5 views:
 * horizontal items (icon + label side by side, NavBarElement.ts →
 * NavItemOrientation "horizontal"), a 40px secondary-container pill, 16px
 * leading/trailing space, padding-inline 16px on a surface-container bar,
 * label.medium type (NavItemElement.ts). The bar spans the header's full
 * width and its items stretch evenly (loilo.css section 15).
 *
 * React owns the original nodes, so nothing is moved or removed. The original
 * list is hidden with CSS and this mirror is built from fresh nodes; every
 * interaction is forwarded to the original tab (untrusted clicks still reach
 * React's delegated handlers), and a body-level MutationObserver — the same
 * pattern as src/rail.js — rebuilds the mirror when React re-renders.
 */

(() => {
/**
 * Top bar mirror. Wrapped in an IIFE: content scripts in the MAIN world share
 * the page's global scope with src/rail.js, which also declares top-level
 * let/function names (pending, reconcile, start, ...). A redeclaration there
 * would throw "Identifier ... has already been declared" and silently kill
 * this file.
 */

document.documentElement.dataset.m3eTopbarBoot = "1";

const BAR_ID = "loilo-m3e-nav-bar";

/** LoiLo tab icon class → registered Material Symbol (same map as gen-icons). */
const TAB_ICONS = {
  uiIcon_icon_note: "description",
  uiIcon_icon_sb: "co_present",
  uiIcon_icon_sharenote: "share",
  uiIcon_icon_tl: "timeline",
  default: "description",
};

function originalTabs() {
  return [...document.querySelectorAll(".courseMenuTabList > .courseMenuTab")];
}

function listEl() {
  return document.querySelector(".courseMenuTabList");
}

/** Trailing text span holds the pure label; the badge digit lives elsewhere. */
function labelOfTab(o) {
  const span = o.querySelector(".courseMenuTabContent > span");
  return (span ? span.textContent : o.innerText).trim();
}

/**
 * Label + badge text. aria-selected is deliberately excluded: selection moves
 * are synced in place (syncSelection) so the pill indicator animates instead
 * of the whole bar being rebuilt.
 */
function tabsSignature() {
  return originalTabs()
    .map((o) => {
      const badge = o.querySelector(".courseMenuTabBadge");
      return labelOfTab(o) + "\u0001" + (badge ? badge.textContent.trim() : "-");
    })
    .join("\u001f");
}

function syncSelection() {
  const bar = document.getElementById(BAR_ID);
  if (!bar) return;
  const orig = originalTabs();
  const mir = bar.querySelectorAll("m3e-nav-item");
  orig.forEach((o, i) => {
    mir[i]?.toggleAttribute("selected", o.getAttribute("aria-selected") === "true");
  });
}

function build() {
  const list = listEl();
  const orig = originalTabs();
  if (!list || !orig.length) {
    document.documentElement.removeAttribute("data-m3e-topbar");
    document.getElementById(BAR_ID)?.remove();
    return false;
  }
  const cell = list.parentElement;
  document.getElementById(BAR_ID)?.remove();

  const bar = document.createElement("m3e-nav-bar");
  bar.id = BAR_ID;
  bar.setAttribute("mode", "expanded");
  bar.setAttribute("aria-label", "表示切り替え");

  let anchorN = 0;
  for (const o of orig) {
    const item = document.createElement("m3e-nav-item");
    item.__fwd = o;

    // Icon in its own wrapper so a badge can anchor to it. The icon itself is
    // a registered m3e-icon (same symbol the CSS icon replacement uses).
    const iconEl = o.querySelector(".courseMenuTabContent [class*='uiIcon_icon_']");
    const firstClass = iconEl ? [...iconEl.classList].find((c) => c.startsWith("uiIcon_icon_")) : null;
    const wrap = document.createElement("span");
    wrap.setAttribute("slot", "icon");
    wrap.id = "loilo-m3e-tab-icon-" + anchorN++;
    const icon = document.createElement("m3e-icon");
    icon.setAttribute("name", TAB_ICONS[firstClass] || TAB_ICONS.default);
    icon.setAttribute("variant", "rounded");
    wrap.append(icon);

    // Submission badge: m3e-badge anchored above-after of the icon.
    const badge = o.querySelector(".courseMenuTabBadge");
    const count = badge ? badge.textContent.trim() : "";
    if (count) {
      const b = document.createElement("m3e-badge");
      b.setAttribute("for", wrap.id);
      b.setAttribute("position", "above-after");
      b.textContent = count;
      wrap.append(b);
    }
    item.append(wrap);

    item.append(document.createTextNode(labelOfTab(o)));
    if (o.getAttribute("aria-selected") === "true") item.setAttribute("selected", "");
    bar.append(item);
  }

  // m3e-nav-item selects itself on click (NavItemElement #handleClick →
  // beforeinput → selected); this listener only forwards to the original tab
  // so LoiLo's router runs. No preventDefault/stopPropagation: m3e must keep
  // its own selection.
  bar.addEventListener("click", (e) => {
    const item = e.composedPath().find((n) => n.tagName === "M3E-NAV-ITEM");
    if (item && item.__fwd) item.__fwd.click();
  });

  cell.append(bar);
  document.documentElement.setAttribute("data-m3e-topbar", "mirror");
  return true;
}

let pending = 0;
let lastSignature = null;
function reconcile() {
  pending = 0;
  try {
    const sig = tabsSignature();
    const bar = document.getElementById(BAR_ID);
    if (!bar || sig !== lastSignature) {
      if (build()) lastSignature = tabsSignature();
    } else {
      syncSelection();
    }
  } catch (e) {
    document.documentElement.dataset.m3eTopbar = "error:" + (e?.message || String(e)).slice(0, 60);
  }
}

function scheduleReconcile() {
  if (pending) return;
  pending = requestAnimationFrame(reconcile);
}

function watchTabs() {
  new MutationObserver(scheduleReconcile).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-selected", "class"],
  });
}

function start() {
  if (!customElements.get("m3e-nav-bar")) {
    document.documentElement.dataset.m3eTopbar = "no-custom-elements";
    return; // bundle not loaded
  }
  watchTabs();
  reconcile();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}

})();
