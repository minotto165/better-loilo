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
    const backBtn = back ? iconButton("arrow_back", "戻る", { variant: "tonal" }) : null;
    const addBtn = add ? iconButton("add", "カードを追加", { variant: "filled" }) : null;
    if (backBtn) backBtn.addEventListener("click", (e) => forward(back, e));
    if (addBtn) addBtn.addEventListener("click", (e) => forward(add, e));

    /* centre: the tool cluster as a connected button group. The tools are
       siblings that belong together (pick a tool), which is exactly what an
       M3E connected button group expresses: 2px seams, 8px inner corners and
       pill ends, so the row reads as one control rather than seven pills. */
    const toolbar = document.createElement("m3e-button-group");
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
      sendBtn.textContent = (send.textContent || "送る").trim() || "送る";
      sendBtn.addEventListener("click", (e) => forward(send, e));
    }

    root.append(group([backBtn, addBtn]), toolbar, group([sendBtn]));

    /* While the pen row is open LoiLo turns the finger pair off (opacity 0,
       pointer-events none), so the mirror offers its own way back to 指. It
       sits where LoiLo's pair used to be, just left of the pen row. */
    const finger = buttonFor(scope, { sel: ".fingerButton" });
    const fingerEl = finger ? iconButton("touch_app", "指ツール", { variant: "tonal" }) : null;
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

  function syncDrawRow(scope) {
    const draw = scope.querySelector(".editorDrawTools");
    const expanded = !!draw && draw.getBoundingClientRect().width > 300;
    const root = document.documentElement;
    if (expanded) root.setAttribute("data-m3e-editor-tools", "");
    else root.removeAttribute("data-m3e-editor-tools");
    if (expanded && draw) wireRipples(draw);
    if (bar && expanded) {
      const rect = draw.getBoundingClientRect();
      bar.style.setProperty("--loilo-finger-left", `${Math.round(rect.left - 62)}px`);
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
  }

  /* React re-renders the header on every tool change; one observer on the
   * body would fire constantly, so watch the editor scope only. */
  function watch() {
    const scope = editorScope();
    if (!scope) {
      setTimeout(watch, 300);
      return;
    }
    new MutationObserver(schedule).observe(scope, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-pressed", "aria-checked", "data-active", "class"],
    });
    schedule();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", watch, { once: true });
  } else {
    watch();
  }
})();
