/**
 * Rail mirror: rebuilds LoiLo's left navigation as real M3E nav-menu structure.
 *
 * LoiLo's rail is a flat soup of sections:
 *   .courseListNavigationButtonGroup  → 検索 + 資料箱 (leaf rows)
 *   .roundListSectionGroup
 *     .roundListSection               → .roundListSectionHeader (course name)
 *                                     + ul.roundList > .roundListItem (notes)
 *
 * In m3e terms that is:
 *   <m3e-nav-menu>
 *     <m3e-nav-menu-item> 検索 </m3e-nav-menu-item>   (leaf, icon)
 *     <m3e-nav-menu-item> 資料箱 </m3e-nav-menu-item>  (leaf, icon)
 *     <m3e-divider>
 *     <m3e-nav-menu-item open> (course)               (parent item)
 *       <m3e-nav-menu-item> note </m3e-nav-menu-item> (leaf, selected?, badge)
 *       ...
 *     </m3e-nav-menu-item>
 *   </m3e-nav-menu>
 *
 * LoiLo's section headers are NOT static group labels — they navigate. m3e
 * models that as a parent item whose children are the course's notes, which is
 * exactly the collapsible heading the nav-menu module ships.
 *
 * React owns the original nodes, so nothing is moved or removed. The original
 * rail is hidden with CSS and this mirror is built from fresh nodes; every
 * interaction is forwarded to the original element, keeping LoiLo's handlers.
 * A MutationObserver rebuilds the mirror when React re-renders the rail.
 */

const MENU_ID = "loilo-m3e-rail";

/**
 * Shelf row icons. LoiLo marks each row with a distinct element class
 * (noteSearchIconWrap / materialBoxNavigationIcon / endedCourseIcon /
 * selfStudyIcon / notificationIcon); map them to registered Material Symbols.
 * All must exist in the vendor bundle (src/vendor/m3e-entry.js).
 */
const SHELF_ICONS = {
  noteSearchIconWrap: "search",
  materialBoxNavigationIcon: "inventory_2",
  endedCourseIcon: "archive",
  selfStudyIcon: "history_edu",
  notificationIcon: "campaign",
  default: "inventory_2",
};

function railRoot() {
  return document.querySelector(".courseListBody.joinedCourseListNavigation");
}

/** The rail scrolls in .navBody, not in the root itself. */
function scrollableAncestor(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}

function shelfButtons() {
  return [...document.querySelectorAll(".courseListNavigationButtonGroup .courseListNavigationButton")];
}

function sections() {
  return [...document.querySelectorAll(".roundListSectionGroup > .roundListSection")];
}

function labelOf(el) {
  return (el?.innerText ?? "").replace(/\s+/g, " ").trim();
}

/** Clicks on the mirror are routed to the element they mirror. */
function forward(original, event) {
  if (!original) return;
  event.preventDefault();
  event.stopPropagation();
  // LoiLo's router resets the rail's scroll to 0 shortly after a route
  // change. Guard the position for a moment and undo exactly that reset —
  // user scrolls made afterwards are left alone.
  const scroller = scrollableAncestor(original) || scrollableAncestor(railRoot());
  if (scroller) guardScroll(scroller);
  original.click();
}

/**
 * Forward a click on a row's "…" button. LoiLo anchors the popover to the
 * clicked (original, rail-hidden) button's rect — with the rail hidden the
 * rect is the ORIGINAL layout position, which can be far from where the
 * mirror row sits (different scroll, margins, nesting). Before forwarding,
 * pin the original button (position:fixed) exactly over the mirror clone's
 * rect so the popover lands next to the row the user clicked; clear the pin
 * when the popover goes away.
 */
/**
 * Mirror LoiLo's ⋯ popover as an m3e-menu. LoiLo anchors its popover to
 * CACHED anchor bounds from its own scroll store — zero when the originals
 * are display:none — so instead of repositioning LoiLo's surface we let its
 * popover open (hidden by CSS while data-m3e-pop-mirror is set), read its
 * items, and render an m3e-menu at the mirror anchor. Clicks forward to the
 * corresponding original item; when LoiLo's popover closes, ours follows.
 */
const MENU_MIRROR_ID = "loilo-m3e-popover";

function forwardEllipsis(hitArea, anchor, event) {
  const original = hitArea.querySelector(".uiButton") || hitArea;
  const ds = document.documentElement.dataset;
  ds.m3ePopMirror = "";
  // Publish the mirror anchor (the pill) for §17: any LoiLo popover that
  // escapes the hide gate — including follow-ups opened by forwarded item
  // clicks — repositions under the pill instead of the portal corner.
  const rect = anchor.getBoundingClientRect();
  ds.m3ePopX = String(Math.round(rect.left + rect.width / 2)) + "px";
  ds.m3ePopY = String(Math.round(rect.top + rect.height)) + "px";
  document.documentElement.style.setProperty("--pop-x", ds.m3ePopX);
  document.documentElement.style.setProperty("--pop-y", ds.m3ePopY);
  document.addEventListener("keydown", closeOnEscape, true);
  forward(original, event);
  // Register the outside-click closer AFTER the forwarded click finishes —
  // the forwarded click bubbles through document and must not dismiss the
  // mirror it just opened.
  setTimeout(() => {
    document.addEventListener("click", closeOnOutsideClick, true);
    // LoiLo renders the popover in its click handler, but React commits it
    // asynchronously — poll briefly until the surface shows up.
    let tries = 0;
    const poll = () => {
      tries += 1;
      if (tries > 20) {
        closeMenuMirror();
        return;
      }
      if (mirrorOpenPopover(anchor)) return;
      setTimeout(poll, 50);
    };
    poll();
  }, 0);
}

function closeOnOutsideClick(e) {
  const menu = document.getElementById(MENU_MIRROR_ID);
  if (menu && e.composedPath().some((n) => n === menu || n.classList?.contains("loilo-m3e-ellipsis"))) {
    return;
  }
  closeMenuMirror();
}

function closeOnEscape(e) {
  if (e.key === "Escape") closeMenuMirror();
}

function closeMenuMirror() {
  document.removeEventListener("click", closeOnOutsideClick, true);
  document.removeEventListener("keydown", closeOnEscape, true);
  const menu = document.getElementById(MENU_MIRROR_ID);
  if (menu && menu.hide) menu.hide();
  // Re-clicking the same pill must reopen a fresh menu, not toggle ours.
  setTimeout(() => menu?.remove(), 0);
  // LoiLo's surfaces are visible again from here on; the follow-up popover
  // (opened by a forwarded item click) is repositioned by §17 via the vars
  // published in forwardEllipsis.
  document.documentElement.removeAttribute("data-m3e-pop-mirror");
  // A forwarded item click can open a FOLLOW-UP LoiLo popover (e.g.
  // 開講期間 → the dates popover). Keep the anchor vars until the whole
  // popover chain settles, then drop them so LoiLo's own positioning
  // takes over again.
  let quiet = 0;
  const ds = document.documentElement.dataset;
  const settle = () => {
    const anyOpen = [...document.querySelectorAll(".uiPopoverWrapper")].some(
      (w) => w.getBoundingClientRect().width > 0,
    );
    if (anyOpen) {
      quiet = 0;
      setTimeout(settle, 200);
    } else if (++quiet < 3) {
      setTimeout(settle, 200);
    } else {
      // Chain settled: restore LoiLo's own popover positioning.
      delete ds.m3ePopX;
      delete ds.m3ePopY;
      document.documentElement.style.removeProperty("--pop-x");
      document.documentElement.style.removeProperty("--pop-y");
    }
  };
  settle();
}

function mirrorOpenPopover(anchor) {
  // LoiLo's popover for this click — the visible one (may be one of many
  // stale wrappers in .portalLayer).
  const wrapper = [...document.querySelectorAll(".uiPopoverWrapper")].find(
    (w) => w.getBoundingClientRect().width > 0,
  );
  if (!wrapper) return false;
  const items = [...wrapper.querySelectorAll(".uiPopoverItem")];
  if (!items.length) return false;
  let menu = document.getElementById(MENU_MIRROR_ID);
  if (!menu) {
    menu = document.createElement("m3e-menu");
    menu.id = MENU_MIRROR_ID;
    document.body.append(menu);
  }
  for (const child of [...menu.children]) child.remove();
  items.forEach((item, i) => {
    const mi = document.createElement("m3e-menu-item");
    // Raw textContent glues "開講期間" and "開始:…" together; the popover
    // renders them as separate lines/blocks.
    mi.textContent = item.textContent.trim().replace(/\s*開始:/, " 開始:").replace(/\s*終了:/, " 終了:");
    mi.addEventListener("click", (e) => {
      e.stopPropagation();
      const original = items[i];
      original.click();
      closeMenuMirror();
    });
    menu.append(mi);
    // Course-date items run long; the default label clips to one line
    // (.content: overflow hidden + nowrap in the item's shadow DOM). Loosen
    // it in place — ::part isn't exposed, and a <style> tag loses to the
    // component's adoptedStyleSheets in cascade order, so push an adopted
    // sheet to the END of the list instead.
    if (mi.shadowRoot) {
      // Height lives on :host (container-height var); the label wraps to a
      // second line for long course dates.
      const wrap = new CSSStyleSheet();
      wrap.replaceSync(
        ':host{height:auto;min-height:44px}' +
          '.content{white-space:normal;overflow:visible;text-overflow:clip}',
      );
      mi.shadowRoot.adoptedStyleSheets = [
        ...mi.shadowRoot.adoptedStyleSheets,
        wrap,
      ];
    }
  });
  // An invisible 1x1 anchor keeps m3e-menu's own positioning logic in
  // charge; show() anchors bottom-start with a 4px gap.
  const anchorEl = document.createElement("span");
  anchorEl.style.cssText = "position:fixed;pointer-events:none;";
  try {
    const rect = anchor.getBoundingClientRect();
    anchorEl.style.left = rect.left + rect.width / 2 + "px";
    anchorEl.style.top = rect.top + rect.height + "px";
  } catch (err) {
    return false;
  }
  document.body.append(anchorEl);
  anchorEl.dataset.m3eMenuAnchor = "";
  menu.show(anchorEl);
  // positionAnchor keeps tracking the trigger — the anchor must stay
  // connected until the menu closes; removing it early can leave show()'s
  // promise pending forever.
  menu.addEventListener("toggle", (e) => {
    if (e.newState === "closed") {
      document
        .querySelectorAll("[data-m3e-menu-anchor]")
        .forEach((a) => a.remove());
    }
  });
  // Keep LoiLo's own popover invisible while the mirror is up (loilo.css
  // section 17); its state still drives dismissal.
  const sync = () => {
    const stillOpen = [...document.querySelectorAll(".uiPopoverWrapper")].some(
      (w) => w.getBoundingClientRect().width > 0,
    );
    if (!stillOpen) closeMenuMirror();
  };
  setTimeout(sync, 400);
  return true;
}



/**
 * Hold `scroller` at its current position for ~1.6 s after a forwarded
 * navigation. LoiLo's router resets the rail scroll (to 0, or to the selected
 * course) shortly after a route change; assert the kept position back through
 * both scroll events and a short poll, clamped to what the content allows.
 * Any user scroll input (wheel, touch, scrollbar drag) releases the guard at
 * once so the user is never fought over the scrollbar.
 */
function guardScroll(scroller) {
  const keep = scroller.scrollTop;
  if (!keep) return;
  const t0 = Date.now();
  let released = false;
  const release = () => {
    released = true;
    clearInterval(iv);
    scroller.removeEventListener("scroll", onScroll);
    for (const [type, fn] of cancelers) scroller.removeEventListener(type, fn);
  };
  const assert = () => {
    if (released || Date.now() - t0 > 1500) {
      if (!released) release();
      return false;
    }
    const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    const want = Math.min(keep, max);
    if (Math.abs(scroller.scrollTop - want) > 1) scroller.scrollTop = want;
    return true;
  };
  const onScroll = () => {
    if (!assert()) release();
  };
  const cancelers = [
    ["wheel", release],
    ["touchstart", release],
    ["pointerdown", release],
  ];
  for (const [type, fn] of cancelers) scroller.addEventListener(type, fn, { passive: true, capture: true });
  scroller.addEventListener("scroll", onScroll, { passive: true });
  const iv = setInterval(onScroll, 60);
  setTimeout(release, 1600);
}

/**
 * Snapshot of which parent items are expanded, keyed by label. Rebuilds restore
 * it so folding survives React re-renders.
 */
function snapshotOpen() {
  const menu = document.getElementById(MENU_ID);
  if (!menu) return null;
  const state = {};
  for (const item of menu.querySelectorAll(":scope m3e-nav-menu-item")) {
    if (item.querySelector(":scope > m3e-nav-menu-item")) {
      state[item.querySelector("[slot=label]")?.textContent?.trim()] = item.hasAttribute("open");
    }
  }
  return state;
}

function buildItem({ label, icon, fwd, selected, open, badgeNodes, parent }) {
  const item = document.createElement("m3e-nav-menu-item");
  if (fwd) item.dataset.fwd = "";
  item.__fwd = fwd || null;

  if (icon) {
    const ic = document.createElement("m3e-icon");
    ic.setAttribute("slot", "icon");
    ic.setAttribute("name", icon);
    // Registered SVGs are keyed `${variant}-${name}`; the default variant is
    // "outlined", so naming a variant explicitly keeps registry lookups
    // unambiguous.
    ic.setAttribute("variant", "rounded");
    item.append(ic);
  }

  const span = document.createElement("span");
  span.setAttribute("slot", "label");
  span.textContent = label;
  item.append(span);

  for (const node of badgeNodes ?? []) {
    const clone = node.cloneNode(true);
    clone.setAttribute("slot", "badge");
    item.append(clone);
  }

  if (selected) item.setAttribute("selected", "");
  if (open) item.setAttribute("open", "");
  parent?.append(item); // bottom-shelf items are placed by build() later
  return item;
}

/**
 * Mirror `selected` onto the live tree without rebuilding: leaves follow the
 * original `aria-selected`, parents follow "any child selected". Called on
 * React's attribute churn, so selection changes animate natively instead of
 * replaying the whole menu.
 */
function syncSelection() {
  const menu = document.getElementById(MENU_ID);
  if (!menu) return;
  for (const item of menu.querySelectorAll(":scope m3e-nav-menu-item")) {
    const original = item.__fwd;
    if (item.querySelector(":scope > m3e-nav-menu-item")) {
      const childSelected = [...item.querySelectorAll(":scope > m3e-nav-menu-item")].some((c) =>
        c.hasAttribute("selected"),
      );
      item.toggleAttribute("selected", childSelected);
    } else if (original) {
      item.toggleAttribute("selected", original.getAttribute("aria-selected") === "true");
    }
  }
}

function build() {
  const root = railRoot();
  if (!root) {
    document.documentElement.dataset.m3eRail = "no-root";
    return false;
  }
  const shelf = shelfButtons();
  const secs = sections();
  if (!secs.length) {
    document.documentElement.dataset.m3eRail = "no-sections";
    return false;
  }
  // "ロイロからのお知らせ" lives outside the button group as a plain <a>.
  const news = document.querySelector(
    ".newsButtonContainer > a.courseListNavigationButton",
  );

  const openState = snapshotOpen();

  // Removing the mirror collapses the rail's content height, so the real
  // scroll container (.navBody) clamps back to 0. Remember its position and
  // restore it after the fresh tree is in place.
  const scroller = scrollableAncestor(root);
  const scrollTop = scroller ? scroller.scrollTop : 0;

  const existing = document.getElementById(MENU_ID);
  if (existing) existing.remove();

  const menu = document.createElement("m3e-nav-menu");
  menu.id = MENU_ID;
  menu.setAttribute("aria-label", "授業一覧");

  // Shelf leaves are split: 検索/資料箱/自主学習 stay at the top, while
  // お知らせ/閉講した授業/新機能 move to the very bottom of the rail,
  // below the courses (a second m3e-divider separates that group).
  const BOTTOM_SHELF = new Set(["endedCourseIcon", "notificationIcon"]);
  const newsItem = news
    ? buildItem({
        icon: "notifications",
        label: labelOf(news.querySelector(".courseListNavigationButtonTitle")) || labelOf(news),
        fwd: news,
      })
    : null;

  // Leaf items. m3e keeps leading icons flush with the 24px padding via a
  // -8px margin on .icon, which the component does itself.
  const bottomItems = [];
  if (newsItem) bottomItems.push(newsItem);
  for (const btn of shelf) {
    // 新機能's icon is an <img> nested in a layout div (class "relative"),
    // so match any descendant whose class names the icon, not just the first
    // child element.
    const iconEl = btn.querySelector("[class*='Icon']");
    const firstClass = iconEl ? iconEl.classList[0] : "default";
    const item = buildItem({
      icon: SHELF_ICONS[firstClass] || SHELF_ICONS.default,
      label: labelOf(btn.querySelector(".courseListNavigationButtonTitle")) || labelOf(btn),
      fwd: btn,
    });
    if (BOTTOM_SHELF.has(firstClass)) bottomItems.push(item);
    else menu.append(item);
  }

  // m3e docs: "Use a m3e-divider to separate groups in a menu."
  menu.append(document.createElement("m3e-divider"));

  let anySelected = false;
  for (const sec of secs) {
    const header = sec.querySelector(".roundListSectionHeader");
    const notes = [...sec.querySelectorAll(":scope > ul.roundList > .roundListItem")];
    const label = labelOf(header);
    if (!label) continue;

    const parent = buildItem({
      label,
      fwd: header,
      // Preserve the user's fold state across rebuilds; default to expanded
      // only on the very first build.
      open: openState ? openState[label] !== false : notes.length > 0,
      parent: menu,
    });

    for (const note of notes) {
      const column = note.querySelector(".roundListItemColumn");
      const badgeNodes = column
        ? [...column.children].filter((c) => !c.classList.contains("ellipsesButtonHitArea"))
        : [];
      const item = buildItem({
        label: labelOf(note.querySelector(".roundListItemBody")) || labelOf(note),
        fwd: note,
        selected: note.getAttribute("aria-selected") === "true",
        badgeNodes,
        parent,
      });
      if (item.hasAttribute("selected")) anySelected = true;

      // The row's ellipsis mirrors as a Material Symbols icon in a 32px pill
      // (m3e-menu-item badge slot). LoiLo's click handler lives on the inner
      // .uiButton, so the forward targets that button.
      const more = note.querySelector(".ellipsesButtonHitArea");
      if (more) {
        const pill = document.createElement("span");
        pill.className = "loilo-m3e-ellipsis";
        pill.setAttribute("slot", "badge");
        const ic = document.createElement("m3e-icon");
        ic.setAttribute("name", "more_horiz");
        ic.setAttribute("variant", "rounded");
        pill.append(ic);
        pill.addEventListener("click", (e) => forwardEllipsis(more, pill, e), true);
        item.append(pill);
      }
    }
  }

  // Bottom group: お知らせ → 閉講した授業 → 新機能, after the courses.
  if (bottomItems.length) {
    menu.append(document.createElement("m3e-divider"));
    menu.append(...bottomItems);
  }

  // Click semantics follow m3e's own (#handleClick in NavMenuItemElement.ts):
  // a parent item toggles, a leaf selects + navigates. For leaves the m3e
  // select() is skipped (forward() stops propagation before it) — selection
  // visuals come from syncSelection() following the original's aria-selected.
  // Parents get NO forwarding at all: m3e toggles them natively, and the
  // course itself is reached through one of its notes.
  menu.addEventListener(
    "click",
    (e) => {
      // The row's "…" button has its own listener on the clone (see below);
      // without this guard the menu-level handler would run first (capture
      // order: menu → item → clone) and forward the ROW click, navigating
      // instead of opening the row's menu.
      if (
    e
      .composedPath()
      .some(
        (n) =>
          n.classList?.contains("ellipsesButtonHitArea") ||
          n.classList?.contains("loilo-m3e-ellipsis"),
      )
  )
    return;
      const item = e.composedPath().find((n) => n.tagName === "M3E-NAV-MENU-ITEM");
      if (!item) return;
      if (item.querySelector(":scope > m3e-nav-menu-item")) return; // parent: m3e toggles
      const original = item.__fwd;
      if (!original) return;
      forward(original, e);
    },
    true,
  );

  // Rebuilds must not replay the selected-item grow animation. Mark during
  // initial tree construction, then clear once connected and styled.
  menu.setAttribute("data-m3e-rebuild", "");
  root.append(menu);
  if (scroller) scroller.scrollTop = scrollTop;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => menu.removeAttribute("data-m3e-rebuild"));
    // Layout may still be settling (collapsibles opening, fonts); re-assert.
    if (scroller) scroller.scrollTop = scrollTop;
  });
  document.documentElement.setAttribute("data-m3e-rail", "mirror");
  return true;
}

/**
 * React re-renders replace the original rail's nodes wholesale, which also
 * wipes the mirror. A single body-level observer survives all of that;
 * `reconcile()` decides per event burst whether the mirror needs a full
 * rebuild (structure changed or menu gone) or just an in-place selection sync.
 */
function railSignature() {
  const parts = [];
  const news = document.querySelector(".newsButtonContainer > a.courseListNavigationButton");
  parts.push(news ? news.href : "-");
  for (const btn of shelfButtons()) {
    parts.push(labelOf(btn.querySelector(".courseListNavigationButtonTitle")) || "?");
  }
  for (const sec of sections()) {
    parts.push(labelOf(sec.querySelector(".roundListSectionHeader")) || "?");
    for (const note of sec.querySelectorAll(":scope > ul.roundList > .roundListItem")) {
      parts.push(labelOf(note.querySelector(".roundListItemBody")) || "?");
    }
  }
  return parts.join("\u001f");
}

let pending = 0;
let lastSignature = null;
function reconcile() {
  pending = 0;
  try {
    const sig = railSignature();
    const menu = document.getElementById(MENU_ID);
    if (!menu || sig !== lastSignature) {
      // aria-selected churn must NOT count as a structural change (a rebuild
      // here would replay the grow animation on every subject click), so the
      // signature excludes it and selection moves are synced in place.
      if (build()) lastSignature = railSignature();
    } else {
      syncSelection();
    }
  } catch (e) {
    document.documentElement.dataset.m3eRail = "error:" + (e?.message || String(e)).slice(0, 60);
  }
}

function scheduleReconcile() {
  if (pending) return;
  pending = requestAnimationFrame(reconcile);
}

function watchRail() {
  new MutationObserver(scheduleReconcile).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-selected", "class"],
  });
}

function start() {
  if (!customElements.get("m3e-nav-menu")) {
    document.documentElement.dataset.m3eRail = "no-custom-elements";
    return; // bundle not loaded
  }
  watchRail();
  // React hydrates after DOMContentLoaded; the rail body appears later.
  if (!railRoot() || !sections().length) {
    document.documentElement.dataset.m3eRail = "waiting";
  } else {
    reconcile();
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}
