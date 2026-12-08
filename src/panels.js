/**
 * Panel mirrors: rebuild the CONTENT of LoiLo's four top tabs with M3E
 * components.
 *
 *   notes      .navBodyNote > .noteListView
 *              → grid: <m3e-card> grid · list: <m3e-list>/<m3e-list-item>
 *   shared     same .navBodyNote structure (mirror only when it has items)
 *   submission .coursePanel panel navBody > .roundListSectionGroup
 *              → <m3e-nav-menu> of course sections + submission rows
 *   timeline   .timelineBody > .timelineRow (main and per-course panels)
 *              → <m3e-card> list
 *
 * Same contract as src/rail.js / src/tabs.js: React owns the original nodes,
 * so nothing is moved or removed — originals are hidden with CSS
 * (loilo.css section 16) and this mirror is built from fresh nodes, every
 * interaction is forwarded to the original element, and one body-level
 * MutationObserver rebuilds mirrors whose signature changed while selection
 * moves sync in place.
 */

(() => {
document.documentElement.dataset.m3ePanelsBoot = "1";

const NOTES_ID = "loilo-m3e-notes";
const SUBS_ID = "loilo-m3e-subs";
const TIMELINE_ID = "loilo-m3e-timeline";

/** ---------- shared helpers (IIFE-local: MAIN world shares globals) ---------- */

function forward(original, event) {
  if (!original) return;
  event.preventDefault();
  event.stopPropagation();
  original.click();
}

function setMirrorAttr(key, on) {
  const root = document.documentElement;
  const cur = root.getAttribute("data-m3e-panels") || "";
  const set = new Set(cur.split(" ").filter(Boolean));
  if (on) set.add(key);
  else set.delete(key);
  const next = [...set].sort().join(" ");
  if (next === cur) return; // no writes on a no-op: the observer sees every one
  if (next) root.setAttribute("data-m3e-panels", next);
  else root.removeAttribute("data-m3e-panels");
}

/**
 * Anchor LoiLo's fixed popover to a mirror button.
 *
 * LoiLo positions the popover from the trigger's cached bounds. The trigger we
 * forward to is the original button, and that button is display:none (the
 * mirror replaces it), so the bounds are 0 and the popover lands at 10,10.
 * We park the mirror's bottom-right corner in CSS vars and loilo.css pins the
 * popover there (right-aligned, so the menu width does not matter).
 */
let popSettle = 0;
function anchorPopover(el) {
  const rect = el.getBoundingClientRect();
  if (!rect.width) return;
  const root = document.documentElement;
  root.setAttribute("data-m3e-pop-anchor", "");
  root.style.setProperty("--pop-right", `${Math.round(window.innerWidth - rect.right)}px`);
  root.style.setProperty("--pop-top", `${Math.round(rect.bottom + 6)}px`);
  clearTimeout(popSettle);
  const settle = () => {
    const open = [...document.querySelectorAll(".uiPopoverWrapper")].some(
      (w) => w.getBoundingClientRect().width > 0,
    );
    if (open) {
      popSettle = setTimeout(settle, 250);
      return;
    }
    root.removeAttribute("data-m3e-pop-anchor");
    root.style.removeProperty("--pop-right");
    root.style.removeProperty("--pop-top");
  };
  popSettle = setTimeout(settle, 400);
}

/** ---------- notes: grid / list note cards ---------- */

const GRID_ICON = "more_horiz";

function noteList() {
  return document.querySelector(".navBodyNote .noteListView");
}

function notesSignature() {
  const view = noteList();
  if (!view) return null;
  const cards = [...view.querySelectorAll(".noteListGridItem, .noteListListItem")];
  const guidance = view.querySelector(".createNoteGuidanceTitle")?.textContent?.trim() ?? "";
  return (
    (view.className.includes("noteListGridView") ? "g" : "l") +
    "\u0001" +
    guidance +
    "\u0001" +
    cards
      .map((c) => (c.querySelector(".gridAreaNoteName")?.textContent ?? "").trim() + "\u0002" + (c.querySelector(".gridAreaNoteUpdatedDate")?.textContent ?? "").trim())
      .join("\u001f")
  );
}

function buildNoteCard(o) {
  const card = document.createElement("m3e-card");
  card.__fwd = o.querySelector(".uiButton");
  card.setAttribute("actionable", "");

  const thumb = o.querySelector(".noteThumbnail");
  if (thumb) {
    const clone = thumb.cloneNode(true);
    clone.setAttribute("slot", "header");
    card.append(clone);
  }

  const name = document.createElement("div");
  name.setAttribute("slot", "content");
  name.className = "loilo-m3e-note-name";
  name.textContent = (o.querySelector(".gridAreaNoteName")?.textContent ?? "").trim();
  card.append(name);

  const actions = document.createElement("m3e-card-actions");
  actions.setAttribute("slot", "actions");
  actions.setAttribute("end", "");
  const date = document.createElement("span");
  date.className = "loilo-m3e-note-date";
  date.textContent = (o.querySelector(".gridAreaNoteUpdatedDate")?.textContent ?? "").trim();
  actions.append(date);
  const more = document.createElement("m3e-icon-button");
  const origMore = o.querySelector(".ellipsesButtonHitArea .uiButton") || o.querySelector(".ellipsesButtonHitArea");
  const mi = document.createElement("m3e-icon");
  mi.setAttribute("name", GRID_ICON);
  mi.setAttribute("variant", "rounded");
  more.append(mi);
  more.__fwd = origMore;
  more.addEventListener("click", (e) => {
    e.stopPropagation();
    anchorPopover(more);
    if (more.__fwd) forward(more.__fwd, e);
  });
  actions.append(more);
  card.append(actions);

  card.addEventListener("click", (e) => {
    if (e.composedPath().some((n) => n.tagName === "M3E-ICON-BUTTON")) return;
    if (card.__fwd) forward(card.__fwd, e);
  });
  return card;
}

function buildNoteRow(o) {
  // m3e-list-action wraps m3e-list-item-button, so the row gets the ripple,
  // the state layer and the hover shape morph (ListItemElement.ts:231).
  const item = document.createElement("m3e-list-action");
  item.__fwd = o.querySelector(".uiButton");

  const thumb = o.querySelector(".noteThumbnail");
  if (thumb) {
    const clone = thumb.cloneNode(true);
    clone.setAttribute("slot", "leading");
    item.append(clone);
  }

  const name = document.createElement("div");
  name.textContent = (o.querySelector(".gridAreaNoteName")?.textContent ?? "").trim();
  item.append(name);

  const date = document.createElement("div");
  date.setAttribute("slot", "supporting-text");
  date.textContent = (o.querySelector(".gridAreaNoteUpdatedDate")?.textContent ?? "").trim();
  item.append(date);

  const more = document.createElement("m3e-icon-button");
  more.setAttribute("slot", "trailing");
  const mi = document.createElement("m3e-icon");
  mi.setAttribute("name", GRID_ICON);
  mi.setAttribute("variant", "rounded");
  more.append(mi);
  more.__fwd = o.querySelector(".ellipsesButtonHitArea .uiButton") || o.querySelector(".ellipsesButtonHitArea");
  more.addEventListener("click", (e) => {
    e.stopPropagation();
    anchorPopover(more);
    if (more.__fwd) forward(more.__fwd, e);
  });
  item.append(more);

  item.addEventListener("click", (e) => {
    if (e.composedPath().some((n) => n.tagName === "M3E-ICON-BUTTON")) return;
    if (item.__fwd) forward(item.__fwd, e);
  });
  return item;
}

function buildNotes() {
  const view = noteList();
  const cards = view ? [...view.querySelectorAll(".noteListGridItem, .noteListListItem")] : [];
  document.getElementById(NOTES_ID)?.remove();
  const guidance = view
    ? (view.querySelector(".createNoteGuidance") ||
      view.parentElement?.querySelector(".createNoteGuidance"))
    : null;
  if (!view || (!cards.length && !guidance)) {
    setMirrorAttr("notes", false);
    return false;
  }
  const grid = view.className.includes("noteListGridView");
  const mirror = document.createElement(grid ? "div" : "m3e-action-list");
  mirror.id = NOTES_ID;
  for (const o of cards) mirror.append(grid ? buildNoteCard(o) : buildNoteRow(o));
  // Empty course: mirror LoiLo's guidance text as M3 typescale.
  if (guidance) {
    const head = document.createElement("m3e-heading");
    head.setAttribute("variant", "title");
    head.setAttribute("size", "medium");
    head.textContent = (guidance.querySelector(".createNoteGuidanceTitle")?.textContent ?? "").trim();
    const desc = document.createElement("m3e-body");
    desc.setAttribute("size", "medium");
    desc.textContent = (guidance.querySelector(".createNoteGuidanceDescription")?.textContent ?? "").trim();
    mirror.append(head, desc);
  }
  view.append(mirror);
  setMirrorAttr("notes", true);
  return true;
}

/** ---------- submissions: panel roundListSectionGroup → m3e-list ---------- */

// (.roundListSectionGroup is LoiLo's generic list container: the rail's note
// list uses it too, so a group only counts as the submission list when its
// rows actually carry submission state.)
function isSubsGroup(group) {
  if (!group) return false;
  return [...group.querySelectorAll(".roundListItem")].some(
    (r) => /submission/i.test(r.className) || r.querySelector(".submissionStatusBadge, .submissionStatusText"),
  );
}

function subsRoot() {
  // The same list appears three times: the 提出箱 side sheet (its own route,
  // /submissions), the course panel's 提出箱 top tab, and the panel root.
  // Whichever is on screen owns the mirror, so the sheet wins while it is open.
  //
  // Read visibility off the sheet, never off the group: the group is
  // display:none precisely because this mirror exists, so testing the group
  // made the sheet fall back to the panel root and the mirror stopped
  // tracking the rows that arrive after the first paint.
  const sheet = document.querySelector(".submissionBox");
  if (sheet && sheet.getClientRects().length) {
    const group = sheet.querySelector(".navBody > .roundListSectionGroup");
    if (isSubsGroup(group)) return group;
  }
  // Closing and reopening the 提出箱 tab drops the sheet and React renders the
  // same list straight into the panel's own navBody (.courseMenuBody). Nothing
  // resolved a root there, the rail's blanket hide still applied, and the
  // panel came back empty on the second open.
  const tabbed = document.querySelector(".courseMenuBody .navBody > .roundListSectionGroup");
  if (isSubsGroup(tabbed)) return tabbed;
  const fallback = document.querySelector(".coursePanel .navBody:not(.courseMenuBody) .roundListSectionGroup");
  return isSubsGroup(fallback) ? fallback : null;
}

// LoiLo signals the state of a submission with a pictogram baked into an
// <img> (waiting_for_answers.svg / expired_task.svg) plus a badge overlay.
// Material Symbols says the same thing in one glyph, so the state drives both
// the icon and its colour.
const SUB_STATE = {
  submitted: { icon: "task_alt", tone: "ok" },
  notSubmitted: { icon: "assignment", tone: "alert" },
  expired: { icon: "assignment_late", tone: "muted" },
  returned: { icon: "assignment_return", tone: "muted" },
  evaluated: { icon: "grading", tone: "ok" },
};

function subsSignature() {
  const root = subsRoot();
  if (!root) return null;
  const rows = [...root.querySelectorAll(".roundListItem")];
  return (
    "s\u0001" +
    rows
      .map((r) => {
        const status = r.querySelector(".submissionStatusBadge");
        return (
          (r.querySelector(".roundListItemBody > .ellipsisText")?.textContent ?? r.textContent).trim().slice(0, 60) +
          "\u0002" +
          (status ? status.getAttribute("data-status") || status.textContent.trim() : "-")
        );
      })
      .join("\u001f")
  );
}

function buildSubRow(row) {
  // `m3e-list-action` (not `m3e-list-item`) is M3E's actionable row: it hosts
  // m3e-list-item-button, so we inherit the ripple, the state layer, the focus
  // ring, and the shape morph none → 12px on hover (ListItemElement.ts:231).
  const item = document.createElement("m3e-list-action");
  item.__fwd = row;

  const badge = row.querySelector(".submissionStatusBadge");
  const state = SUB_STATE[badge?.getAttribute("data-status")] || { icon: "assignment", tone: "muted" };
  const icon = document.createElement("m3e-icon");
  icon.setAttribute("slot", "leading");
  icon.setAttribute("name", state.icon);
  icon.setAttribute("variant", "rounded");
  icon.className = "loilo-m3e-sub-icon";
  icon.dataset.tone = state.tone;
  item.append(icon);

  // The row body holds the title and the due-date wrapper:
  //   .roundListItemBody > .ellipsisText            ← title
  //   .roundListItemBody > .submissionStatusText > .ellipsisText ← due
  // Taking the body's textContent would fold both into the label.
  const body = row.querySelector(".roundListItemBody");
  const title = document.createElement("span");
  title.textContent = (body?.querySelector(":scope > .ellipsisText")?.textContent ?? body?.textContent ?? row.textContent ?? "").trim();
  item.append(title);

  const due = (row.querySelector(".submissionStatusText")?.textContent ?? "").trim();
  if (due) {
    const sub = document.createElement("span");
    sub.setAttribute("slot", "supporting-text");
    sub.textContent = due;
    item.append(sub);
  }

  const chevron = document.createElement("m3e-icon");
  chevron.setAttribute("slot", "trailing");
  chevron.setAttribute("name", "chevron_right");
  chevron.setAttribute("variant", "rounded");
  chevron.className = "loilo-m3e-sub-chevron";
  item.append(chevron);

  item.addEventListener("click", (e) => forward(row, e));
  return item;
}

function buildSubs() {
  const root = subsRoot();
  document.getElementById(SUBS_ID)?.remove();
  if (!root || !root.querySelector(".roundListItem")) {
    setMirrorAttr("subs", false);
    return false;
  }
  const wrap = document.createElement("div");
  wrap.id = SUBS_ID;
  for (const section of root.querySelectorAll(":scope > .roundListSection")) {
    const label = (section.querySelector(".roundListSectionHeader")?.textContent ?? "").trim();
    if (label) {
      const head = document.createElement("m3e-heading");
      head.setAttribute("variant", "label");
      head.setAttribute("size", "large");
      head.className = "loilo-m3e-subs-heading";
      // LoiLo marks the live section with an inline red (`color: rgb(255,29,29)`).
      // Carry that signal over as the theme's error role instead of dropping it.
      if (section.querySelector(".roundListSectionHeader")?.getAttribute("style")?.includes("color")) {
        head.dataset.tone = "alert";
      }
      head.textContent = label;
      wrap.append(head);
    }
    const list = document.createElement("m3e-action-list");
    list.className = "loilo-m3e-subs-list";
    for (const row of section.querySelectorAll(".roundListItem")) list.append(buildSubRow(row));
    wrap.append(list);
  }
  root.parentElement.appendChild(wrap);
  setMirrorAttr("subs", true);
  return true;
}

/** ---------- timeline: .timelineRow → cards ---------- */

function timelineRoot() {
  return [...document.querySelectorAll(".timelineBody")].find((b) => b.querySelector(".timelineRow"));
}

function timelineSignature() {
  const root = timelineRoot();
  if (!root) return null;
  const rows = [...root.querySelectorAll(".timelineRow")];
  return (
    "t\u0001" +
    rows
      .map((r) => {
        const desc = r.querySelector(".timelineEntryDesc");
        const name = r.querySelector(".timelineDisplayName");
        return (
          (name?.textContent ?? "").trim().slice(0, 40) +
          "\u0002" +
          (desc?.textContent ?? "").trim().slice(0, 80) +
          "\u0002" +
          (r.querySelector("img")?.dataset.loaded ?? "")
        );
      })
      .join("\u001f")
  );
}

function buildTimelineCard(row) {
  const card = document.createElement("m3e-card");

  const header = document.createElement("div");
  header.setAttribute("slot", "header");
  header.className = "loilo-m3e-tl-header";
  const name = document.createElement("span");
  name.className = "loilo-m3e-tl-name";
  name.textContent = (row.querySelector(".timelineDisplayName")?.textContent ?? "").trim();
  const date = document.createElement("span");
  date.className = "loilo-m3e-tl-date";
  date.textContent = (row.querySelector(".timelineDate")?.textContent ?? "").trim();
  header.append(name, date);
  card.append(header);

  // Rebuild the balloon cleanly instead of cloning it: the original element
  // carries absolute positioning and a solid background that break inside a
  // card. Structure: [thumb button][desc icon + primary + delimiter + shared N].
  const body = document.createElement("div");
  body.className = "loilo-m3e-tl-body";
  body.setAttribute("slot", "content");
  const origThumbBtn = row.querySelector(".timelineBalloonContent > .uiButton");
  const origDesc = row.querySelector(".timelineEntryDesc");
  if (origThumbBtn) {
    const thumb = origThumbBtn.cloneNode(true);
    thumb.className = "loilo-m3e-tl-thumb " + thumb.className;
    thumb.__fwd = origThumbBtn;
    thumb.addEventListener("click", (e) => {
      e.stopPropagation();
      forward(origThumbBtn, e);
    });
    body.append(thumb);
  }
  if (origDesc) {
    const desc = origDesc.cloneNode(true);
    desc.removeAttribute("title");
    // Forward the trailing shared-members button (他N人) by index. Resolve
    // originals lazily at click time: LoiLo re-renders rows around the
    // mirror builds, and expandos wired from a pre-transition snapshot die
    // with the node they point at.
    const origDescRef = origDesc;
    desc.addEventListener("click", (e) => {
      const target = e.target.closest(".uiButton, [role=button]");
      if (!target || !origDescRef.isConnected) return;
      const origBtns = [...origDescRef.querySelectorAll(".uiButton, [role=button]")];
      const cloneBtns = [...desc.querySelectorAll(".uiButton, [role=button]")];
      const original = origBtns[cloneBtns.indexOf(target)];
      if (original) forward(original, e);
    });
    body.append(desc);
  }
  card.append(body);
  // The more affordance rides the header's trailing side (M3 expressives keep
  // overflow controls near the title, not on their own row).
  const more = document.createElement("m3e-icon-button");
  const mi = document.createElement("m3e-icon");
  mi.setAttribute("name", GRID_ICON);
  mi.setAttribute("variant", "rounded");
  more.append(mi);
  more.__fwd = row.querySelector(".timelineMoreButton .uiButton") || row.querySelector(".timelineMoreButton");
  more.addEventListener("click", (e) => {
    e.stopPropagation();
    if (more.__fwd) forward(more.__fwd, e);
  });
  header.append(more);

  return card;
}

function buildTimeline() {
  const root = timelineRoot();
  document.getElementById(TIMELINE_ID)?.remove();
  if (!root || !root.querySelector(".timelineRow")) {
    setMirrorAttr("timeline", false);
    return false;
  }
  const mirror = document.createElement("div");
  mirror.id = TIMELINE_ID;
  for (const row of root.querySelectorAll(":scope > .timelineRow")) mirror.append(buildTimelineCard(row));
  root.parentElement.appendChild(mirror);
  setMirrorAttr("timeline", true);
  return true;
}

/** ---------- reconcile loop (one observer, per-mirror signatures) ---------- */

let pending = 0;
const lastSig = { notes: null, subs: null, timeline: null };

/* CSS-only timeline: the original rows are themeable to the same M3 look
   with plain CSS, and LoiLo's viewport-based thumb loader fires naturally
   when nothing hides them — no mirror, no pump, none of the instability. */
const CSS_ONLY_TIMELINE = true;

function reconcile() {
  pending = 0;
  for (const key of ["notes", "subs", "timeline"])
    if (key === "timeline" && CSS_ONLY_TIMELINE) continue; else {
    try {
      // React replaces the panel body wholesale on a tab switch, which takes
      // the mirror with it while the data-m3e-panels token (and therefore the
      // hide rule on the original) survives. The signature alone never sees
      // that: the rows are unchanged, so nothing rebuilt and the panel stayed
      // empty. A token without its node always rebuilds (or clears the token).
      const node = document.getElementById({ notes: NOTES_ID, subs: SUBS_ID, timeline: TIMELINE_ID }[key]);
      const token = document.documentElement.dataset.m3ePanels || "";
      if (!node && token.split(/\s+/).includes(key)) {
        if (BUILDS[key]()) lastSig[key] = SIGS[key]();
        else lastSig[key] = null;
        continue;
      }
      const sig = SIGS[key]();
      if (sig !== lastSig[key]) {
        if (BUILDS[key]()) lastSig[key] = SIGS[key]();
      }
    } catch (e) {
      document.documentElement.dataset.m3ePanelsError = key + ":" + (e?.message || String(e)).slice(0, 60);
    }
  }
  // Kick the thumbnail pump when timeline entries still carry 1x1 stubs.
  // (CSS-only timeline: no mirror hides the rows, so no pump either.)
  try {
    if (!CSS_ONLY_TIMELINE && document.documentElement.dataset.m3ePanels?.includes("timeline")) {
      pumpIfTimelineStubs();
      if (!pumpUntilCompleteRunning) {
        pumpUntilCompleteRunning = true;
        pumpUntilComplete();
      }
    }
  } catch {}
  // LoiLo mounts the panel's whole .navBody only while the tab is selected,
  // so read visibility off the panel container, never off the group: the
  // group is display:none precisely because this mirror exists, and testing
  // it made the mirror hide itself (empty submissions panel).
  const subs = document.getElementById(SUBS_ID);
  const root = subsRoot();
  if (subs && root) {
    const panel = root.parentElement;
    const shown = getComputedStyle(panel).display !== "none" && panel.getBoundingClientRect().height > 0;
    subs.style.display = shown ? "" : "none";
  }
}

function scheduleReconcile() {
  if (pending) return;
  pending = requestAnimationFrame(reconcile);
}

/* The original timeline rows are display:none under our mirror rule, so
   LoiLo's viewport-based image loader never fires for them (no box = no
   intersection) and cloned thumbs stay 1x1 stubs forever. The scroller is
   column-reverse: scrollTop runs negative (0 = newest/bottom, negative =
   older/top). Pump = briefly reveal the rows so the IntersectionObserver
   sees them, sweep the scroller across its full range, then re-hide.
   Mirrors pick the real images up on the next reconcile because
   timelineSignature() includes each row's img[data-loaded]. */
let pumping = false;
let lastPump = 0;
function pumpTimelineImages() {
  if (pumping) return;
  if (Date.now() - lastPump < 8000) return; // cooldown: no pump loops
  lastPump = Date.now();
  const scroller = document.querySelector(".navBody.timelineBody");
  const root = timelineRoot();
  if (!scroller || !root) return;
  const rows = [...root.querySelectorAll(":scope > .timelineRow")];
  if (!rows.length) return;
  const stubs = rows.filter((r) => r.querySelector("img")?.dataset.loaded !== "true");
  if (!stubs.length) return; // everyone loaded, nothing to pump
  pumping = true;
  // Temporarily reveal originals for the sweep. Use a dedicated attribute
  // instead of swapping the data-m3e-panels token: buildTimeline() writes
  // that token from the reconcile loop and a token swap collides with it
  // (both "timeline" and "timeline-pump" matching at once makes the two
  // !important hide/unhide rules fight and the raw rows win — the "raw UI"
  // state).
  document.documentElement.setAttribute("data-m3e-pump", "1");
  const bottom = scroller.scrollTop; // column-reverse: 0 = newest end
  let i = 0;
  const sweep = () => {
    if (i < 40) {
      scroller.scrollTop = i++ * -300; // climb toward the oldest end
      setTimeout(sweep, 160);
      return;
    }
    scroller.scrollTop = bottom; // return to the newest end
    document.documentElement.removeAttribute("data-m3e-pump");
    pumping = false;
    scheduleReconcile(); // mirror rebuilds with whatever loaded
  };
  sweep();
}

/* LoiLo's thumbnail fetcher is slow and stalls partway through a session
   (which entries convert is not deterministic). The user wants ALL thumbs,
   so keep pumping in the background until no stubs remain — bounded by a
   stable-count cap so an entry that truly has no asset doesn't spin the
   pump forever. */
let pumpRound = 0;
let pumpUntilCompleteRunning = false;
function pumpUntilComplete() {
  const root = timelineRoot();
  if (!root) return;
  const stubs = [...root.querySelectorAll(":scope > .timelineRow img")].filter(
    (img) => img.dataset.loaded !== "true"
  );
  if (!stubs.length) {
    pumpRound = 0; // reset for the next timeline
    return;
  }
  pumpTimelineImages();
  if (pumpRound < 30) {
    pumpRound++;
    setTimeout(pumpUntilComplete, 6000);
  }
}
function pumpIfTimelineStubs() {
  const root = timelineRoot();
  if (!root) return;
  const stubs = [...root.querySelectorAll(":scope > .timelineRow img")].filter(
    (img) => img.dataset.loaded !== "true"
  );
  if (stubs.length) setTimeout(pumpTimelineImages, 600);
}

const SIGS = { notes: notesSignature, subs: subsSignature, timeline: timelineSignature };
const BUILDS = { notes: buildNotes, subs: buildSubs, timeline: buildTimeline };

function start() {
  const trace = [];
  try {
    if (!customElements.get("m3e-card")) {
      document.documentElement.dataset.m3ePanels = "no-custom-elements";
      return; // bundle not loaded
    }
    trace.push("obs:" + !!document.body);
    new MutationObserver(scheduleReconcile).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "aria-selected"],
    });
    reconcile();
    trace.push("done");
  } catch (e) {
    trace.push("ERR:" + (e?.message || e));
  }
  document.documentElement.dataset.m3ePanelsBoot = "1|" + trace.join(",");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}

})();
