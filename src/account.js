document.documentElement.dataset.m3eAccountBoot = "1";
/**
 * Account mirror: replaces LoiLo's top-right user button
 * (.userProfileV2UserName) and its popover (.userProfileV2Popover) with a
 * real <m3e-button> + <m3e-menu>.
 *
 * Runs in the MAIN world (see AGENTS.md "MAIN world が必要な理由"). The mirror
 * is appended to document.body and pinned with fixed positioning, so React
 * re-renders of the header cannot remove it. The original popover is
 * rendered on demand only, so every forwarded item click opens it first
 * (CSS-hidden), then clicks the matching item inside it.
 *
 * DOM structure created:
 *   <m3e-button id="loilo-m3e-account" variant="text">
 *     <m3e-icon slot="icon" name="account_circle"></m3e-icon>
 *     {user name}
 *     <m3e-icon slot="trailing-icon" name="arrow_drop_down"></m3e-icon>
 *     <m3e-menu-trigger for="loilo-m3e-account-menu"></m3e-menu-trigger>
 *   </m3e-button>
 *   <m3e-menu id="loilo-m3e-account-menu" position-x="before">
 *     <div class="account-head">{school}{id}{name}</div>
 *     <m3e-menu-gap></m3e-menu-gap>
 *     <a href=...>サポート</a> / チュートリアルを見る / アプリ設定 /
 *     パスワード変更 / <a href=...>サービス状況</a> / ログアウト
 *   </m3e-menu>
 */
(() => {
  "use strict";

  const HOST_ID = "loilo-m3e-account";
  const MENU_ID = "loilo-m3e-account-menu";

  const ICON = (name) => {
    const el = document.createElement("m3e-icon");
    // Registered SVGs are keyed `${variant}-${name}`; the default variant is
    // "outlined", so naming a variant explicitly keeps registry lookups
    // working with the rounded modules we bundle.
    el.setAttribute("variant", "rounded");
    el.setAttribute("name", name);
    return el;
  };

  const originalButton = () =>
    document.querySelector(".userProfileV2UserName");

  const originalPopover = () =>
    document.querySelector(".userProfileV2Popover");

  const waitFor = (fn, ms) =>
    new Promise((resolve) => {
      const t0 = Date.now();
      const tick = () => {
        const v = fn();
        if (v) return resolve(v);
        if (Date.now() - t0 > ms) return resolve(null);
        setTimeout(tick, 50);
      };
      tick();
    });

  // m3e-menu's ClickOutsideController listens for bubbling clicks on
  // document and closes the menu. Our synthesized clicks (opening LoiLo's
  // hidden popover, forwarding an item click) are untrusted bubbles into
  // that listener, so they would close the mirror menu mid-flow. React's
  // delegated handlers live on the app root (a descendant of body), so
  // swallowing untrusted clicks at body's bubble phase keeps React working
  // while document never sees them. (Run in start(): at document_start
  // document.body is still null.)
  let guardInstalled = false;
  function installSyntheticClickGuard() {
    if (guardInstalled || !document.body) return;
    guardInstalled = true;
    document.body.addEventListener("click", (e) => {
      if (!e.isTrusted) e.stopPropagation();
    });
  }

  /** Static (link) items keep their href; the rest forward by label. */
  const LINK_ITEMS = [
    { label: "サポート", href: "https://help.loilonote.app/" },
    { label: "サービス状況", href: "https://status.loilonote.app/ja" },
  ];
  const FORWARD_ITEMS = [
    "チュートリアルを見る",
    "アプリ設定",
    "パスワード変更",
    "ログアウト",
  ];

  /**
   * LoiLo renders its menu popover inside a full-screen transparent
   * focusScope modal. The modal closes on an outside pointerdown; programmatic
   * flows that skip that signal leave it stuck open — an invisible element
   * that intercepts every real click on the page. Nudge it shut and verify.
   */
  function closeStaleModal() {
    const covers = (d) => {
      const r = d.getBoundingClientRect();
      return r.width > window.innerWidth * 0.9 && r.height > window.innerHeight * 0.9;
    };
    const stuck = [...document.querySelectorAll(".focusScope.fadeModal")].find(covers);
    if (!stuck) return;
    const pop = document.querySelector(".uiPopover");
    if (pop && (pop.matches(":popover-open") || getComputedStyle(pop).display !== "none")) return;
    setTimeout(() => {
      const still = [...document.querySelectorAll(".focusScope.fadeModal")].some(covers);
      if (still) {
        (document.activeElement || document.body).dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
        );
      }
    }, 150);
  }

  /** Open LoiLo's (CSS-hidden) popover, then click the matching item. */
  async function forward(label) {
    const btn = originalButton();
    if (!btn) return;
    let pop = originalPopover();
    if (!pop) {
      btn.click();
      pop = await waitFor(originalPopover, 1000);
    }
    if (!pop) return;
    const item = [...pop.querySelectorAll(".uiPopoverItem")].find(
      (el) => (el.textContent || "").trim() === label
    );
    if (item) item.click();
    closeStaleModal();
  }

  /**
   * The popover header (school / id / name) only exists while the popover is
   * rendered, so fill the mirror header lazily on first open: open the hidden
   * popover, read the texts, then close it again.
   */
  async function syncHeader(menu, head) {
    if (head.textContent) return;
    const btn = originalButton();
    if (!btn) return;
    const opened = !originalPopover();
    if (opened) btn.click();
    const pop = await waitFor(originalPopover, 1000);
    if (pop) {
      const texts = [...pop.querySelectorAll(".uiPopoverHeader .ellipsisText")]
        .map((el) => (el.textContent || "").trim())
        .filter(Boolean);
      head.replaceChildren(...texts.map((t) => {
        const d = document.createElement("div");
        d.textContent = t;
        return d;
      }));
      // Restore: the focusScope modal around the popover closes on an
      // OUTSIDE pointerdown, not on the popover's click toggle, so a second
      // btn.click() leaves an invisible full-screen click-blocker behind.
      document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      closeStaleModal();
    }
  }

  function build() {
    const orig = originalButton();
    if (!orig) {
      // Pages without the header button (note editor etc.): drop the mirror
      // so it does not float over an unrelated layout.
      document.documentElement.removeAttribute("data-m3e-account");
      document.getElementById(HOST_ID)?.remove();
      document.getElementById(MENU_ID)?.remove();
      return false;
    }
    document.documentElement.setAttribute("data-m3e-account", "mirror");

    let host = document.getElementById(HOST_ID);
    let menu = document.getElementById(MENU_ID);
    if (!host) {
      host = document.createElement("m3e-button");
      host.id = HOST_ID;
      host.setAttribute("variant", "text");

      host.append(
        Object.assign(ICON("account_circle"), { slot: "icon" })
      );

      // The trigger is the click surface that opens the menu; an empty one
      // has no size, so the user's name lives inside it.
      const trigger = document.createElement("m3e-menu-trigger");
      trigger.className = "account-name";
      trigger.setAttribute("for", MENU_ID);
      host.append(trigger);

      host.append(Object.assign(ICON("arrow_drop_down"), { slot: "trailing-icon" }));

      menu = document.createElement("m3e-menu");
      menu.id = MENU_ID;
      // The button sits at the window's right edge; open towards "before".
      menu.setAttribute("position-x", "before");

      const head = document.createElement("div");
      head.className = "account-head";
      menu.append(head);

      menu.append(document.createElement("m3e-menu-gap"));

      for (const { label, href } of LINK_ITEMS) {
        // m3e-menu-item renders links itself (href/target attributes); raw
        // <a> children would not get the menu's item styles.
        const item = document.createElement("m3e-menu-item");
        item.href = href;
        item.setAttribute("href", href);
        item.setAttribute("target", "_blank");
        item.setAttribute("rel", "noopener");
        item.textContent = label;
        menu.append(item);
      }
      for (const label of FORWARD_ITEMS) {
        const item = document.createElement("m3e-menu-item");
        item.textContent = label;
        item.addEventListener("click", (e) => {
          e.stopPropagation();
          forward(label).finally(() => menu.hide());
        });
        menu.append(item);
      }

      // The menu uses the Popover API (no `open` attribute); the toggle
      // event's newState is the reliable signal.
      menu.addEventListener("toggle", (e) => {
        if (e.newState === "open") syncHeader(menu, head);
      });

      document.body.append(host, menu);
    }
    // Keep the label in sync with React's re-renders.
    const name = orig.querySelector(".name")?.textContent.trim() || "";
    const trigger = host.querySelector("m3e-menu-trigger");
    if (trigger && trigger.textContent !== name) trigger.textContent = name;
    return true;
  }

  let pending = 0;
  function reconcile() {
    pending = 0;
    try {
      build();
    } catch (e) {
      document.documentElement.dataset.m3eAccount =
        "error:" + (e?.message || String(e)).slice(0, 60);
    }
  }

  function start() {
    if (!customElements.get("m3e-menu")) {
      document.documentElement.dataset.m3eAccount = "no-custom-elements";
      return;
    }
    installSyntheticClickGuard();
    new MutationObserver(() => {
      if (pending) return;
      pending = requestAnimationFrame(reconcile);
    }).observe(document.body, { childList: true, subtree: true });
    reconcile();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
