/**
 * LoiLo M3E — note screen chrome (isolated world)
 *
 * The note ("desktop") screen is a canvas plus a DOM chrome around it:
 *
 *   .menuWrapper   left rail: 戻る / 6 tools / 3 upload targets / trash
 *   .desktopHeader deadline chip + course name + note name
 *   .noteSaveIndicator "保存済み"
 *
 * LoiLo paints the rail icons as <img src="...svg">, which cannot take a
 * colour from CSS, so they stay off-palette and off-weight. This script
 * swaps each one for a <span class="loilo-m3e-ico" data-icon="..."> that is
 * a currentColor mask, and leaves every click target (the button that owns
 * the <img>) untouched.
 *
 * Everything else — geometry, state layers, type — is CSS (src/loilo.css §19).
 */
(() => {
  "use strict";

  /* LoiLo's file name -> Material Symbol. The names are stable and appear in
   * the src URL; matching them is safer than matching the label, which is
   * localised ("テキスト", "Web", ...). */
  const ICON_BY_FILE = {
    camera_margin_less: "photo_camera",
    text_ja_60x60_margin_less: "text_fields",
    web_margin_less: "language",
    picture_margin_less: "upload_file",
    tt_margin_less: "account_tree",
    quiz_60x60_margin_less: "quiz",
    // upload targets
    material_box_icon: "inventory_2",
    submit_icon: "assignment_turned_in",
    send_icon: "send",
    // trash (a 2x PNG, not an svg)
    Trash: "delete",
    // submission rows in the course list (40px illustrations)
    waiting_for_answers: "hourglass_top",
    expired_task: "event_busy",
    expired_task_legacy: "event_busy",
  };

  const BASE_ATTR = "m3eIcon";

  /** @param {HTMLImageElement} img */
  function symbolFor(img) {
    const src = img.getAttribute("src") || "";
    const file = src.split("/").pop()?.replace(/@\d+x\.png$/i, "").replace(/\.svg$/i, "");
    return file ? ICON_BY_FILE[file] ?? null : null;
  }

  /** @param {HTMLImageElement} img */
  function swap(img) {
    if (img.dataset[BASE_ATTR]) return;
    const icon = symbolFor(img);
    if (!icon) return;

    const span = document.createElement("span");
    span.className = "loilo-m3e-ico";
    span.dataset.icon = icon;
    // The <img> keeps its box in the flex flow until CSS hides it; the span
    // takes that slot so nothing shifts after the swap.
    span.setAttribute("aria-hidden", "true");
    img.dataset[BASE_ATTR] = icon;
    img.parentElement?.insertBefore(span, img.nextSibling);
  }

  /**
   * LoiLo paints the canvas with its own dark navy (`--desktopBackColor`)
   * in every app theme, and the rail sits straight on top of it. Following
   * the theme here would put light-theme ink on a dark canvas, so read the
   * canvas colour and pick the neutral pair that stays legible.
   * @param {HTMLElement} scope
   */
  function syncContrast(scope) {
    const raw =
      getComputedStyle(document.documentElement).getPropertyValue("--desktopBackColor").trim() ||
      getComputedStyle(document.body).backgroundColor;

    // --desktopBackColor is a color-mix(); paint it once to get real bytes.
    const probe = document.createElement("canvas");
    probe.width = probe.height = 1;
    const ctx = probe.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillStyle = raw;
    if (ctx.fillStyle === "#ffffff" && raw.toLowerCase() !== "#ffffff" && !/^white$/i.test(raw)) return;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;

    const lin = (c) => {
      const v = c / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    scope.dataset.m3eOnLight = lum > 0.45 ? "true" : "false";
  }

  /**
   * The deadline chip leads with a glyph: it is the one piece of information a
   * student opens the note for, and a bare two-line tag reads as chrome.
   * Injected once; the span is a currentColor mask like the rail glyphs.
   */
  function markDeadline() {
    const board = document.querySelector(".desktopHeader .submissionBoard");
    if (!board || board.querySelector(":scope > .loilo-m3e-ico")) return;
    const span = document.createElement("span");
    span.className = "loilo-m3e-ico";
    span.dataset.icon = "event";
    span.setAttribute("aria-hidden", "true");
    board.prepend(span);
  }

  /**
   * The thinking-tool drawer is a pane like 資料箱 and 提出箱, but LoiLo ships
   * it with a text "戻る" button and no headline. Give it the same app bar:
   * the arrow glyph the other panes' headers use, and the rail's own label as
   * the title, so the three panes read as one component.
   */
  function markThinkingTool() {
    const head = document.querySelector(".thinkingToolModal .navHeader");
    if (!head) return;
    const grid = head.querySelector(".navHeaderGrid");
    const back = head.querySelector(".navButton");
    if (!grid || !back) return;

    if (!back.querySelector(":scope > .loilo-m3e-ico")) {
      back.setAttribute("aria-label", back.textContent.trim() || "戻る");
      const span = document.createElement("span");
      span.className = "loilo-m3e-ico";
      span.dataset.icon = "arrow_back";
      span.setAttribute("aria-hidden", "true");
      back.append(span);
    }

    // LoiLo leaves the centre and trailing cells empty, so the headline has to
    // be built here. The label comes from the rail button that opens the
    // drawer, which keeps it in the app's own language.
    const middle = grid.children[1];
    if (middle && !middle.querySelector(".ellipsisText")) {
      const trigger = [
        ...document.querySelectorAll("[data-m3e-note-rail] .menuButton"),
      ].find((el) => el.querySelector('img[data-m3e-icon="account_tree"]'));
      const title = document.createElement("span");
      title.className = "ellipsisText";
      title.textContent =
        trigger?.querySelector(".menuTitle")?.textContent?.trim() ||
        "シンキングツール";
      middle.className = "navHeaderGridCellCenter";
      middle.append(title);
    }
  }

  function enhance() {
    // The note screen's rail lives in `.menuWrapper`; the same file-name
    // icons also appear on the submission rows of the course list, which is
    // a different subtree. Sweep both (unknown files are ignored).
    for (const img of document.querySelectorAll(".menuWrapper img, .courseListBody img")) swap(img);

    markThinkingTool();

    const scope = document.querySelector(".menuWrapper");
    if (!scope) return;

    // Mark the rail once so CSS can target it without touching the editor,
    // which is a sibling scope that can be open at the same time.
    scope.dataset.m3eNoteRail = "";
    syncContrast(scope);
    markDeadline();
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      try {
        enhance();
      } catch (error) {
        console.warn("[loilo-m3e] note chrome failed", error);
      }
    });
  }

  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["src", "class"],
  });

  schedule();
})();
