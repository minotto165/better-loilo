/**
 * LoiLo M3E — card editor chrome (isolated world)
 *
 * The editor screen (`.focusScope.editor`) draws the card itself on a canvas
 * and keeps its chrome in DOM:
 *
 *   .editorHeader
 *     .editorHeaderButtonGroup  ← 戻る / カードを追加
 *     .editorHeaderButtonGroup  ← 指 / レーザー / 手書き / テキスト / 録音 /
 *                                  背景色 / その他
 *     .editorHeaderButtonGroup  ← 送る
 *   .editorFooter               ← 再生 / ページ / ゴミ箱
 *
 * LoiLo's buttons are 46–50px translucent white pills with 2px white borders.
 * M3E has no such thing: the tool cluster is a `m3e-toolbar` (64px, vibrant,
 * rounded, elevated) filled with `m3e-icon-button`s, the add action is a
 * filled icon button, and the submit action is a filled `m3e-button`.
 *
 * The mirror is built from fresh nodes and every click is forwarded to the
 * original element, so React keeps owning all state. `aria-pressed` on the
 * originals drives `selected` on the mirror, which is what M3E toggle buttons
 * read.
 *
 * One LoiLo behaviour deserves a note: clicking 手書き a second time expands
 * the draw row *in place* to 510px (pen / highlighter / eraser / ruler /
 * width / colours / undo / redo / lasso), and those buttons own the popovers
 * for width and colour. Mirroring that row would break the popover anchors,
 * so while it is expanded we hide our bar and let LoiLo's original row show
 * through (src/loilo.css §21 does the swap from `data-m3e-editor-tools`).
 */
(() => {
  "use strict";

  const BAR_ID = "loilo-m3e-editor-bar";
  const SCOPE = ".focusScope.editor";

  /**
   * `sel` is the element that carries the identity; the click target is its
   * closest button. `hover` keeps the popover anchored to the mirror instead
   * of LoiLo's hidden original (whose cached bounds are 0×0).
   */
  const TOOLS = [
    { key: "finger", sel: ".fingerButton", icon: "touch_app", label: "指ツール", toggle: true },
    { key: "laser", sel: ".fingerToggleButton", icon: "highlight", label: "レーザーポインター", toggle: true },
    { key: "draw", sel: ".drawButton", icon: "stylus_note", label: "手書き", toggle: true },
    { key: "text", sel: ".textButton", icon: "text_fields", label: "テキスト" },
    { key: "record", sel: ".recordingButton", icon: "mic", label: "録音" },
    { key: "bg", sel: ".backgroundColorButtonIcon", icon: "palette", label: "背景色", popover: true },
    { key: "more", sel: ".othersButtonIcon", icon: "more_horiz", label: "その他の操作", popover: true },
  ];

  let bar = null;
  let fingerBtn = null;
  let scopeRef = null;
  let frame = 0;
  let poll = 0;
  let popSettle = 0;

  function editorScope() {
    return document.querySelector(SCOPE);
  }

  function buttonFor(scope, tool) {
    const node = scope.querySelector(tool.sel);
    if (!node) return null;
    return node.closest("button, .uiButton, [role='button']") || node;
  }

  function forward(original, event) {
    if (!original) return;
    event.preventDefault();
    event.stopPropagation();
    // A bare `.click()` is not enough: LoiLo wires the finger/laser toggles on
    // pointerdown/up, so the laser never flipped. Replay the whole press the
    // way a real mouse would, anchored on the original's own rect.
    const rect = original.getBoundingClientRect();
    const x = Math.round(rect.left + rect.width / 2);
    const y = Math.round(rect.top + rect.height / 2);
    const base = { bubbles: true, cancelable: true, composed: true, pointerId: 1, isPrimary: true, button: 0, clientX: x, clientY: y };
    original.dispatchEvent(new PointerEvent("pointerdown", { ...base, buttons: 1 }));
    original.dispatchEvent(new MouseEvent("mousedown", { ...base, buttons: 1 }));
    original.dispatchEvent(new PointerEvent("pointerup", { ...base, buttons: 0 }));
    original.dispatchEvent(new MouseEvent("mouseup", { ...base, buttons: 0 }));
    original.dispatchEvent(new MouseEvent("click", { ...base, buttons: 0 }));
  }

  /** Anchor LoiLo's fixed popover to a mirror button (same contract as panels.js). */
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

  function iconButton(name, label, opts = {}) {
    const btn = document.createElement("m3e-icon-button");
    btn.setAttribute("variant", opts.variant || "standard");
    if (opts.size) btn.setAttribute("size", opts.size);
    btn.setAttribute("aria-label", label);
    if (opts.toggle) btn.setAttribute("toggle", "");
    const icon = document.createElement("m3e-icon");
    icon.setAttribute("name", name);
    icon.setAttribute("variant", "rounded");
    btn.append(icon);
    return btn;
  }

  function group(children) {
    const el = document.createElement("div");
    el.className = "loilo-m3e-editor-group";
    for (const child of children) if (child) el.append(child);
    return el;
  }

  function build(scope) {
    const root = document.createElement("div");
    root.id = BAR_ID;

    /* left: navigation + create */
    const back = buttonFor(scope, { sel: "[aria-label='戻る'], .desktopBackButton" });
    const add = buttonFor(scope, { sel: "[aria-label='カードを追加'], .editorSquareButton" });
    const backBtn = back ? iconButton("arrow_back", "戻る", { variant: "tonal", size: "medium" }) : null;
    const addBtn = add ? iconButton("add", "カードを追加", { variant: "filled", size: "medium" }) : null;
    if (backBtn) backBtn.addEventListener("click", (e) => forward(back, e));
    if (addBtn) addBtn.addEventListener("click", (e) => forward(add, e));

    /* centre: the tool cluster as a connected button group. The tools are
       siblings that belong together (pick a tool), which is exactly what an
       M3E connected button group expresses: 2px seams, 8px inner corners and
       pill ends, so the row reads as one control rather than seven pills. */
    const toolbar = document.createElement("m3e-button-group");
    toolbar.id = "loilo-m3e-editor-toolgroup";
    toolbar.setAttribute("variant", "connected");
    toolbar.setAttribute("size", "medium");
    const wired = [];
    for (const tool of TOOLS) {
      // The finger pair is unmounted while the pen row is open, so a mirror
      // has to exist before its original does.
      const original = buttonFor(scope, tool);
      const btn = iconButton(tool.icon, tool.label, { toggle: tool.toggle, size: "medium", variant: "tonal" });
      btn.__fwd = original;
      btn.__tool = tool;
      btn.addEventListener("click", (e) => {
        // LoiLo re-renders the header (leaving pen mode rebuilds the finger
        // pair), so the bound node can be detached. Re-resolve before pressing
        // or the press lands on a node that is no longer in the document.
        let src = btn.__fwd && btn.__fwd.isConnected ? btn.__fwd : null;
        if (!src) src = buttonFor(editorScope(), tool);
        if (!src) src = document.querySelector(tool.sel);
        btn.__fwd = src;
        if (tool.popover) anchorPopover(btn);
        forward(src, e);
        // LoiLo toggles/expands on click; re-read the state on the next frame.
        requestAnimationFrame(schedule);
      });
      toolbar.append(btn);
      wired.push(btn);
    }

    /* right: submit */
    const send = buttonFor(scope, { sel: "[aria-label='送る'], .editorTextButton" });
    const sendBtn = send ? document.createElement("m3e-button") : null;
    if (sendBtn) {
      sendBtn.setAttribute("variant", "filled");
      sendBtn.setAttribute("size", "medium");
      sendBtn.textContent = (send.textContent || "送る").trim() || "送る";
      sendBtn.addEventListener("click", (e) => forward(send, e));
    }

    /* The navigation pair is adjacent, so it gets a group of its own — the
       same connected shape as the tool cluster, which is what makes them read
       as one control instead of two loose circles. */
    const nav = document.createElement("m3e-button-group");
    nav.setAttribute("variant", "connected");
    nav.setAttribute("size", "medium");
    for (const btn of [backBtn, addBtn]) if (btn) nav.append(btn);
    root.append(nav, toolbar, group([sendBtn]));

    /* While the pen row is open LoiLo turns the finger pair off (opacity 0,
       pointer-events none), so the mirror offers its own way back to 指. It
       sits where LoiLo's pair used to be, just left of the pen row. */
    const finger = buttonFor(scope, { sel: ".fingerButton" });
    const fingerEl = finger ? iconButton("touch_app", "指ツール", { variant: "tonal", size: "medium" }) : null;
    if (fingerEl) {
      fingerEl.id = "loilo-m3e-editor-finger";
      fingerEl.addEventListener("click", (e) => {
        const src = finger.isConnected ? finger : buttonFor(editorScope(), { sel: ".fingerButton" });
        forward(src, e);
      });
      root.append(fingerEl);
    }

    return { root, wired };
  }

  function syncSelected() {
    if (!bar) return;
    const scope = editorScope();
    // 指 and レーザー share one state on the editor (`data-finger-tool-type`):
    // `aria-pressed` sticks to 指 even after the laser is armed, so the pair is
    // read from that attribute instead of from the buttons themselves.
    const fingerType = scope
      ?.querySelector("[data-finger-tool-type]")
      ?.getAttribute("data-finger-tool-type");

    const penArmed =
      editorScope()?.querySelector(".drawButton")?.closest("button, .uiButton, [role='button']")
        ?.getAttribute("aria-checked") === "true";

    for (const btn of bar.querySelectorAll("m3e-icon-button[toggle]")) {
      const tool = btn.__tool;
      let src = btn.__fwd;
      // LoiLo re-renders the header, so the bound node can go stale.
      if (tool && (!src || !src.isConnected)) src = btn.__fwd = buttonFor(scope, tool);

      let on = false;
      if (tool && (tool.key === "finger" || tool.key === "laser")) {
        // Arming the pen clears the finger/laser pill in LoiLo's own header,
        // even though `data-finger-tool-type` keeps its last value.
        on = !penArmed && fingerType === (tool.key === "finger" ? "finger" : "laser");
      } else if (tool && tool.key === "draw") {
        // 手書き keeps `data-active="true"` even when it is idle, so the armed
        // flag is `aria-checked` for this one.
        on = src?.getAttribute("aria-checked") === "true";
      } else if (src) {
        // `data-active` is the only flag that follows the tool the stylus will
        // use: `aria-pressed` lingers on the last pen variant and
        // `aria-checked` stays on 手書き even while the eraser is armed.
        on = src.hasAttribute("data-active")
          ? src.getAttribute("data-active") === "true"
          : src.getAttribute("aria-pressed") === "true" ||
            src.getAttribute("aria-checked") === "true";
      }

      if (on) btn.setAttribute("selected", "");
      else btn.removeAttribute("selected");
    }
  }

  /**
   * The draw row expands in place to 510px. While it is open LoiLo's own row
   * owns the popovers, so we step aside (the CSS swap is instant).
   */
  /* LoiLo's buttons paint nothing on press — no ripple, no state layer — while
   * the header cluster gets both from m3e-icon-button. Put the real thing in:
   * each tile hosts an <m3e-ripple> aimed at its button, so a press runs the
   * same blurred spring ripple the rest of the M3E components use (enter =
   * motion.duration.long1, exit = medium3, opacity = 0.10, filter blur 20px).
   */
  function wireRipples(draw) {
    [...draw.children].forEach((tile, i) => {
      const button = tile.querySelector(".uiButton");
      if (!button) return;
      const id = button.id || (button.id = `loilo-m3e-pen-${i}`);
      const extra = [...tile.querySelectorAll(":scope > m3e-ripple")];
      const ripple = extra.shift();
      extra.forEach((node) => node.remove());
      if (ripple) {
        if (ripple.getAttribute("for") !== id) ripple.setAttribute("for", id);
        return;
      }
      const host = document.createElement("m3e-ripple");
      host.setAttribute("for", id);
      tile.append(host);
    });
  }

  /* m3e's button group stretches the pressed button and squeezes its neighbours
   * (`IconButtonElement.#handlePressedChange`): the press grows by 15% of its
   * width times the number of neighbours, each neighbour gives up half of that,
   * and it springs with `spring.fastSpatial`. That code returns early for the
   * `connected` variant we use, so the arithmetic is run here for two shapes:
   * the real `m3e-icon-button`s in our bar, and LoiLo's plain divs in the pen
   * row. The row is driven from the pointer's position and re-asserted every
   * frame, because React swaps its children inside its own pointerdown handler
   * (a swatch press selects and re-renders), which kills `:active` and any
   * inline style written once. */
  const STRETCH = 0.15;
  const TILE = 56;
  let pressPoint = null;
  let pressGroup = null;
  let pressFrame = 0;

  function stretchGroup() {
    const { group, at } = pressGroup;
    if (!group.isConnected) return stopPressStretch();
    const buttons = [...group.children].filter((child) => child.tagName === "M3E-ICON-BUTTON");
    if (at >= buttons.length) return stopPressStretch();
    const neighbours = [buttons[at - 1], buttons[at + 1]].filter(Boolean);
    if (!neighbours.length) return;
    const shrink = (TILE * STRETCH) / (neighbours.length > 1 ? 2 : 1);
    buttons.forEach((button, i) => {
      if (i === at) button.style.width = `${TILE + shrink * neighbours.length}px`;
      else if (neighbours.includes(button)) button.style.width = `${TILE - shrink}px`;
    });
  }

  function stretchPenRow() {
    const draw = document.querySelector(".focusScope.editor .editorDrawTools");
    if (!draw || draw.getBoundingClientRect().width < 300) return false;
    const tiles = [...draw.children];
    const at = tiles.findIndex((tile) => {
      const r = tile.getBoundingClientRect();
      return pressPoint.x >= r.left && pressPoint.x <= r.right && pressPoint.y >= r.top && pressPoint.y <= r.bottom;
    });
    if (at >= 0) {
      const neighbours = [tiles[at - 1], tiles[at + 1]].filter(Boolean);
      if (neighbours.length) {
        let shrink = (TILE * STRETCH) / (neighbours.length > 1 ? 2 : 1);
        // A neighbour can only give up its end padding: (56 - 24) / 2 = 16px.
        shrink = Math.min(shrink, (TILE - 24) / 2);
        tiles.forEach((tile, i) => {
          tile.style.setProperty("--loilo-press-grow", i === at ? `${shrink * neighbours.length}px` : "0px");
          tile.style.setProperty("--loilo-press-shrink", i !== at && neighbours.includes(tile) ? `${shrink}px` : "0px");
        });
      }
    }
    return true;
  }

  function paintPressStretch() {
    pressFrame = 0;
    if (pressGroup) stretchGroup();
    else if (pressPoint && !stretchPenRow()) return stopPressStretch();
    if (pressGroup || pressPoint) pressFrame = requestAnimationFrame(paintPressStretch);
  }

  function stopPressStretch() {
    pressPoint = null;
    pressGroup = null;
    if (pressFrame) cancelAnimationFrame(pressFrame);
    pressFrame = 0;
    document.querySelectorAll(".focusScope.editor .editorDrawTools > div").forEach((tile) => {
      tile.style.removeProperty("--loilo-press-grow");
      tile.style.removeProperty("--loilo-press-shrink");
    });
    document.querySelectorAll("#loilo-m3e-editor-bar m3e-button-group > m3e-icon-button").forEach((button) => {
      button.style.removeProperty("width");
    });
  }

  function wirePressStretch() {
    if (document.__loiloPressStretch) return;
    document.__loiloPressStretch = true;
    document.addEventListener(
      "pointerdown",
      (event) => {
        const target = event.target;
        const owner = target instanceof Element ? target.closest("m3e-button-group") : null;
        if (bar && owner && bar.contains(owner)) {
          const buttons = [...owner.children].filter((child) => child.tagName === "M3E-ICON-BUTTON");
          const at = buttons.indexOf(target.closest("m3e-icon-button"));
          if (at >= 0) {
            pressGroup = { group: owner, at };
            pressPoint = null;
            if (!pressFrame) pressFrame = requestAnimationFrame(paintPressStretch);
            return;
          }
        }
        const draw = document.querySelector(".focusScope.editor .editorDrawTools");
        if (!draw || !draw.contains(target) || draw.getBoundingClientRect().width < 300) return;
        pressPoint = { x: event.clientX, y: event.clientY };
        pressGroup = null;
        if (!pressFrame) pressFrame = requestAnimationFrame(paintPressStretch);
      },
      true,
    );
    window.addEventListener("pointerup", stopPressStretch, true);
    window.addEventListener("pointercancel", stopPressStretch, true);
    window.addEventListener("blur", stopPressStretch);
  }

  function syncDrawRow(scope) {
    const draw = scope.querySelector(".editorDrawTools");
    const expanded = !!draw && draw.getBoundingClientRect().width > 300;
    const root = document.documentElement;
    if (expanded) root.setAttribute("data-m3e-editor-tools", "");
    else root.removeAttribute("data-m3e-editor-tools");
    if (expanded && draw) {
      wireRipples(draw);
      wirePressStretch();
    }
    if (bar && expanded) {
      const rect = draw.getBoundingClientRect();
      bar.style.setProperty("--loilo-finger-left", `${Math.round(rect.left - 72)}px`);
    }
  }

  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const scope = editorScope();
      if (!scope) {
        teardown();
        return;
      }
      if (!bar || scopeRef !== scope || !bar.isConnected) {
        teardown();
        scopeRef = scope;
        const built = build(scope);
        bar = built.root;
        fingerBtn = built.root.querySelector("#loilo-m3e-editor-finger");
        document.body.append(bar);
        document.documentElement.setAttribute("data-m3e-editor", "");
        // Collapsing the pen row changes no attribute we can observe (only its
        // width), so poll while the editor is mounted.
        clearInterval(poll);
        poll = setInterval(schedule, 300);
      }
      /* Groups stretch even while the pen row is closed, so wire once per mount. */
      wirePressStretch();
      syncSelected();
      syncDrawRow(scope);
    });
  }

  function teardown() {
    if (bar) bar.remove();
    bar = null;
    scopeRef = null;
    clearInterval(poll);
    poll = 0;
    document.documentElement.removeAttribute("data-m3e-editor");
    document.documentElement.removeAttribute("data-m3e-editor-tools");
    /* Closing the card unmounts the scope we were observing, and LoiLo mounts a
     * fresh one the next time a card opens. Without re-arming here the second
     * open would keep LoiLo's own header — nothing would ever call schedule()
     * again, because the observer was attached to the dead node. */
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (!editorScope()) armWatch();
  }

  /* Helium serves unpacked scripts out of its code cache: editing a file and
   * restarting the browser can keep the old build running (CSS is not cached,
   * JS is). Renaming the file busts it — this is `editor-chrome.js`, not
   * `editor.js` — and this stamp proves which build is live. */
  document.documentElement.dataset.m3eEditorBuild = "build-1348";

  /* React re-renders the header on every tool change; one observer on the
   * body would fire constantly, so watch the editor scope only — and keep
   * re-arming until one shows up, because the scope is mounted and unmounted
   * once per card. */
  let observer = null;
  let watcher = 0;

  function armWatch() {
    if (watcher) return;
    const loop = () => {
      watcher = 0;
      const scope = editorScope();
      if (!scope) {
        watcher = setTimeout(loop, 300);
        return;
      }
      if (observer) observer.disconnect();
      observer = new MutationObserver(schedule);
      observer.observe(scope, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-pressed", "aria-checked", "data-active", "class"],
      });
      schedule();
    };
    loop();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", armWatch, { once: true });
  } else {
    armWatch();
  }
})();
