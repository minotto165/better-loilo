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
  original.click();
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
  parent.append(item);
  return item;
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

  const existing = document.getElementById(MENU_ID);
  if (existing) existing.remove();

  const menu = document.createElement("m3e-nav-menu");
  menu.id = MENU_ID;
  menu.setAttribute("aria-label", "授業一覧");

  // First: the announcement link (an <a>, so plain navigation works).
  if (news) {
    buildItem({
      icon: "notifications",
      label: labelOf(news.querySelector(".courseListNavigationButtonTitle")) || labelOf(news),
      fwd: news,
      parent: menu,
    });
  }

  // Leaf items: 検索 / 資料箱. m3e keeps leading icons flush with the 24px
  // padding via a -8px margin on .icon, which the component does itself.
  for (const btn of shelf) {
    const iconEl = btn.querySelector(":scope > [class]");
    const firstClass = iconEl ? iconEl.classList[0] : "default";
    buildItem({
      icon: SHELF_ICONS[firstClass] || SHELF_ICONS.default,
      label: labelOf(btn.querySelector(".courseListNavigationButtonTitle")) || labelOf(btn),
      fwd: btn,
      parent: menu,
    });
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
      open: notes.length > 0,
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

      // The "…" button of the row mirrors into the badge slot too, so it stays
      // reachable; clicks go back to the original hit area.
      const more = note.querySelector(".ellipsesButtonHitArea");
      if (more) {
        const clone = more.cloneNode(true);
        clone.setAttribute("slot", "badge");
        clone.addEventListener("click", (e) => forward(more, e), true);
        item.append(clone);
      }
    }
  }

  // One click handler for the whole tree. m3e toggles parents on click, but in
  // LoiLo a course row navigates; keep the notes of the clicked course open.
  menu.addEventListener(
    "click",
    (e) => {
      const item = e.composedPath().find((n) => n.tagName === "M3E-NAV-MENU-ITEM");
      if (!item) return;
      const original = item.__fwd;
      if (!original) return;

      if (item.hasAttribute("data-fwd") && item.__fwdIsParent) {
        // parent: navigate, never collapse
        forward(original, e);
        item.setAttribute("open", "");
        return;
      }
      // leaf: let m3e manage selection visuals, then mirror the action
      forward(original, e);
    },
    true,
  );

  // Mark parents for the capture handler above.
  for (const item of menu.querySelectorAll("m3e-nav-menu-item")) {
    item.__fwdIsParent = item.querySelector(":scope > m3e-nav-menu-item") != null;
  }

  root.append(menu);
  document.documentElement.setAttribute("data-m3e-rail", "mirror");
  return true;
}

/** Observe the original rail for React re-renders. */
function watchRail() {
  const targets = [
    document.querySelector(".roundListSectionGroup"),
    document.querySelector(".courseListNavigationButtonGroup"),
  ].filter(Boolean);
  targets.forEach(
    (t) =>
      new MutationObserver(scheduleRebuild).observe(t, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-selected", "class"],
      }),
  );
}

let scheduled = 0;
function scheduleRebuild() {
  if (scheduled) return;
  scheduled = requestAnimationFrame(() => {
    scheduled = 0;
    try {
      build();
    } catch (e) {
      document.documentElement.dataset.m3eRail = "error:" + e.message.slice(0, 60);
    }
  });
}

function start() {
  if (!customElements.get("m3e-nav-menu")) {
    document.documentElement.dataset.m3eRail = "no-custom-elements";
    return; // bundle not loaded
  }
  // React hydrates after DOMContentLoaded; the rail body appears later.
  const root = railRoot();
  if (!root) {
    const mo = new MutationObserver(() => {
      if (railRoot() && sections().length) {
        mo.disconnect();
        if (build()) watchRail();
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    document.documentElement.dataset.m3eRail = "waiting";
    return;
  }
  if (!build()) return; // build() records its own failure marker
  watchRail();


  // Rail root itself can be re-created on navigation.
  new MutationObserver(() => {
    if (!document.getElementById(MENU_ID)) scheduleRebuild();
  }).observe(document.body, { childList: true, subtree: true });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}
