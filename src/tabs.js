/* Wrapped in an IIFE: content scripts in the MAIN world share the page's
 * global scope with src/rail.js, which also declares top-level let/function
 * names (pending, reconcile, start, ...). A redeclaration there would throw
 * "Identifier ... has already been declared" and silently kill this file.
 */
(() => {
/**
 * Top tab bar mirror: rebuilds LoiLo's header tabs (ノート / 共有ノート /
 * 提出物 / タイムライン) as real M3E primary tabs.
 *
 *   .navHeader.courseMenuHeader
 *     .navHeaderGrid (grid, rows 40px)
 *       .navHeaderGridCellCenter (flex, centered)
 *         .courseMenuTabList > .uiButton.navButton.courseMenuTab ×4
 *             (role=tab, aria-selected, .courseMenuTabContent > .relative > icon+badge, span label)
 *
 * In m3e terms that is:
 *   <m3e-tabs variant="primary">
 *     <m3e-tab selected> <span slot="icon">…<m3e-badge for>…</span> label </m3e-tab>
 *     …
 *   </m3e-tabs>
 *
 * Primary tabs are the canonical M3 top-level view switcher: icon above the
 * label, 64px tall, label.small type, selected = primary + 3px active
 * indicator inset 2px, divider under the tablist (TabsElement.ts). The app
 * bar row grows from 40px to the tabs' height (loilo.css section 15).
 *
 * React owns the original nodes, so nothing is moved or removed. The original
 * list is hidden with CSS and this mirror is built from fresh nodes; every
 * interaction is forwarded to the original tab (untrusted clicks still reach
 * React's delegated handlers), and a body-level MutationObserver — the same
 * pattern as src/rail.js — rebuilds the mirror when React re-renders.
 */

document.documentElement.dataset.m3eTabsBoot = "1";

const TABS_ID = "loilo-m3e-tabs";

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

function labelOf(el) {
  return (el?.innerText ?? "").replace(/\s+/g, " ").trim();
}

/** Trailing text span holds the pure label; the badge digit lives elsewhere. */
function labelOfTab(o) {
  const span = o.querySelector(".courseMenuTabContent > span");
  return (span ? span.textContent : o.innerText).trim();
}

/**
 * Label + badge text. aria-selected is deliberately excluded: selection moves
 * are synced in place (syncSelection) so the indicator slides instead of the
 * whole bar being rebuilt.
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
  const tabs = document.getElementById(TABS_ID);
  if (!tabs) return;
  const orig = originalTabs();
  const mir = tabs.querySelectorAll("m3e-tab");
  orig.forEach((o, i) => {
    mir[i]?.toggleAttribute("selected", o.getAttribute("aria-selected") === "true");
  });
}

function build() {
  const list = listEl();
  const orig = originalTabs();
  if (!list || !orig.length) {
    document.documentElement.removeAttribute("data-m3e-tabs");
    document.getElementById(TABS_ID)?.remove();
    return false;
  }
  const cell = list.parentElement;
  document.getElementById(TABS_ID)?.remove();

  const tabs = document.createElement("m3e-tabs");
  tabs.id = TABS_ID;
  tabs.setAttribute("variant", "primary");
  tabs.setAttribute("aria-label", "表示切り替え");

  let anchorN = 0;
  for (const o of orig) {
    const tab = document.createElement("m3e-tab");
    tab.__fwd = o;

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
    tab.append(wrap);

    tab.append(document.createTextNode(labelOfTab(o)));
    if (o.getAttribute("aria-selected") === "true") tab.setAttribute("selected", "");
    tabs.append(tab);
  }

  // m3e-tab activates itself on click (TabElement #handleClick → _activate);
  // this listener only forwards to the original tab so LoiLo's router runs.
  // No preventDefault/stopPropagation: m3e must keep its own activation.
  tabs.addEventListener("click", (e) => {
    const tab = e.composedPath().find((n) => n.tagName === "M3E-TAB");
    if (tab && tab.__fwd) tab.__fwd.click();
  });

  cell.append(tabs);
  document.documentElement.setAttribute("data-m3e-tabs", "mirror");
  return true;
}

let pending = 0;
let lastSignature = null;
function reconcile() {
  pending = 0;
  try {
    const sig = tabsSignature();
    const tabs = document.getElementById(TABS_ID);
    if (!tabs || sig !== lastSignature) {
      if (build()) lastSignature = tabsSignature();
    } else {
      syncSelection();
    }
  } catch (e) {
    document.documentElement.dataset.m3eTabs = "error:" + (e?.message || String(e)).slice(0, 60);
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
  if (!customElements.get("m3e-tabs")) {
    document.documentElement.dataset.m3eTabs = "no-custom-elements";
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
