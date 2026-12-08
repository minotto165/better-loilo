// Generates src/icons.generated.css: Material Symbols (Rounded) masks that
// replace LoiLoNote's hand-drawn 26x26 SVG icons.
//
// Source: node_modules/@material-symbols/svg-700/rounded/*.svg
// Output: html .uiIcon_x { -webkit-mask-image: url("data:image/svg+xml,...") }
//
// LoiLo paints its icons with -webkit-mask-image and background-color, so a
// mask swap keeps the icon's colour, hover and selected states untouched.

import fs from "node:fs";
import path from "node:path";

const DIR = "node_modules/@material-symbols/svg-700/rounded";
const OUT = "src/icons.generated.css";

// LoiLo icon class -> Material Symbol
const MAP = {
  // chrome / navigation
  uiIcon_more: "more_horiz",
  uiIcon_more_circle: "more_horiz",
  uiIcon_chevron_bottom: "keyboard_arrow_down",
  uiIcon_chevron_top: "keyboard_arrow_up",
  uiIcon_chevron_right: "chevron_right",
  materialBoxDialogFolderIcon: "folder",
  uiIcon_search_icon: "search",
  uiIcon_close_28: "close",
  uiIcon_chevron_left: "chevron_left",
  uiIcon_chevron_left_nospace: "arrow_back",
  uiIcon_grid_3x3: "grid_view",
  uiIcon_list: "view_list",
  // the "レイアウト" button next to the note list header
  uiIcon_grid_slider: "dashboard",
  // the list/grid toggle shows the *target* view
  uiIcon_list_view: "view_list",
  uiIcon_sort: "sort",
  uiIcon_reload: "refresh",
  uiIcon_search: "search",
  uiIcon_close: "close",
  uiIcon_settings: "settings",
  uiIcon_profile: "account_circle",
  uiIcon_notification: "notifications",

  // note / course subjects
  uiIcon_icon_note: "description",
  uiIcon_icon_sb: "co_present",
  uiIcon_icon_sharenote: "share",
  uiIcon_icon_tl: "timeline",
  uiIcon_circle_add_subject: "add_circle",
  uiIcon_blue_circle_add_subject: "add_circle",
  uiIcon_icon_course: "school",
  uiIcon_icon_box: "inventory_2",

  // editor
  uiIcon_icon_text: "text_fields",
  uiIcon_icon_pen: "stylus_note",
  uiIcon_icon_eraser: "ink_eraser",
  uiIcon_icon_shape: "category",
  uiIcon_icon_image: "image",
  uiIcon_icon_camera: "photo_camera",
  uiIcon_icon_mic: "mic",
  uiIcon_icon_attach: "attach_file",
  uiIcon_icon_undo: "undo",
  uiIcon_icon_redo: "redo",
  uiIcon_icon_delete: "delete",
  uiIcon_icon_copy: "content_copy",
  uiIcon_icon_cut: "content_cut",
  uiIcon_icon_paste: "content_paste",
  uiIcon_icon_zoom_in: "zoom_in",
  uiIcon_icon_zoom_out: "zoom_out",
  uiIcon_icon_fullscreen: "fullscreen",
  uiIcon_icon_add: "add",
  uiIcon_icon_edit: "edit",
  uiIcon_icon_check: "check",
  uiIcon_icon_back: "arrow_back",
  uiIcon_icon_forward: "arrow_forward",
  uiIcon_icon_home: "home",
  uiIcon_icon_folder: "folder",
  uiIcon_icon_star: "star",
  uiIcon_icon_favorite: "favorite",
  uiIcon_icon_download: "download",
  uiIcon_icon_upload: "upload",
  uiIcon_icon_calendar: "calendar_today",
  uiIcon_icon_schedule: "schedule",
  uiIcon_icon_person: "person",
  uiIcon_icon_group: "group",
  uiIcon_icon_play: "play_arrow",
  uiIcon_icon_pause: "pause",
  uiIcon_icon_prev: "skip_previous",
  uiIcon_icon_next: "skip_next",
  uiIcon_icon_lock: "lock",
  uiIcon_icon_palette: "palette",
  uiIcon_icon_layers: "layers",
  uiIcon_icon_sticky: "sticky_note_2",
  uiIcon_icon_pin: "keep",
  uiIcon_icon_link: "link",
  uiIcon_icon_mail: "mail",
  uiIcon_icon_print: "print",
  uiIcon_icon_help: "help",
  uiIcon_icon_info: "info",
};

// Elements LoiLo draws as a background-image instead of a mask. We convert
// them to masks so the same SVG pipeline applies. These two are round, tinted
// illustrations; replacing them with a flat symbol is what makes the rail read
// as M3E instead of "a photo in a circle".
const BG_MAP = {
  noteSearchIcon: "search",
  materialBoxNavigationIcon: "inventory_2",
};

// Same treatment, but the illustration fills its own box (a person bust in a
// 30x30 viewBox), so the mask runs edge to edge instead of the 72% crop the
// round rail illustrations need. The blue #0075f8 baked into LoiLo's SVG is
// dropped by masking: the glyph paints with currentColor instead.
const PERSON_MAP = {
  timelineEntryDescIcon: "person",
};

// Icons LoiLo ships as a painted background-image (SVG data URI or PNG) on an
// element that has no background-color. A 46px box with the art inside; after
// masking, the glyph is drawn at the M3 icon size (24px) and centred, and the
// box itself paints with currentColor.
const ART_MAP = {
  backButtonIcon: "arrow_back",
  plusButtonIcon: "add",
  fingerButtonIcon: "touch_app",
  fingerToggleButton: "highlight",
  penToolIcon: "stylus_note",
  textButtonIconJa: "text_fields",
  recordingButtonIcon: "mic",
  othersButtonIcon: "more_horiz",
  playButtonIcon: "play_arrow",
  rewindButtonIcon: "replay",
  trashBoxImg: "delete",
  // The pen row that expands from 手書き (LoiLo paints these as data-URI SVGs
  // that carry their own backgrounds, so the selected pen shows a cyan disc).
  pencilIcon: "stylus_note",
  highlighterIcon: "ink_highlighter",
  objectEraserIcon: "ink_eraser",
  rulerIcon: "straighten",
  // LoiLo swaps the class when the history stack fills: `cantUndoIcon` while
  // there is nothing to undo, plain `undoIcon` once there is. Both spellings
  // have to be mapped or the glyph snaps back to LoiLo's own art.
  cantUndoIcon: "undo",
  cantRedoIcon: "redo",
  undoIcon: "undo",
  redoIcon: "redo",
  lassoIcon: "lasso_select",
};

// The 12px status badge on a submission row in the course list. The class is
// the same for every state, so the selector keys off `data-status`. LoiLo keeps
// painting the colour; only the glyph is swapped.
const STATUS_MAP = {
  notSubmitted: "error",
  submitted: "check_circle",
  expired: "event_busy",
  returned: "assignment_return",
  evaluated: "grading",
};

// Free-standing icons that our own DOM injects (src/note.js). LoiLo paints
// its rail with <img src="...svg">, which cannot take a colour, so the icon
// is replaced by a span carrying currentColor + a mask.
const SYMBOL_MAP = {
  photo_camera: "photo_camera",
  text_fields: "text_fields",
  language: "language",
  upload_file: "upload_file",
  account_tree: "account_tree",
  quiz: "quiz",
  inventory_2: "inventory_2",
  assignment_turned_in: "assignment_turned_in",
  send: "send",
  delete: "delete",
  hourglass_top: "hourglass_top",
  event_busy: "event_busy",
  // deadline chip on the note screen (src/note.js)
  event: "event",
  // the thinking-tool drawer's leading button (src/note.js)
  arrow_back: "arrow_back",
};

const svgCache = new Map();
function loadSymbol(name) {
  if (svgCache.has(name)) return svgCache.get(name);
  const file = path.join(DIR, `${name}.svg`);
  if (!fs.existsSync(file)) {
    console.warn(`  ! missing symbol: ${name}`);
    svgCache.set(name, null);
    return null;
  }
  const svg = fs
    .readFileSync(file, "utf8")
    .trim()
    // fixed pixel size would fight mask-size; keep the viewBox only
    .replace(/\s(width|height)="\d+"/g, "")
    .replace(/<svg /, '<svg preserveAspectRatio="xMidYMid meet" ');
  const uri = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  svgCache.set(name, uri);
  return uri;
}

const rules = [];
const missing = [];

for (const [cls, symbol] of Object.entries(MAP)) {
  const uri = loadSymbol(symbol);
  if (!uri) {
    missing.push(`${cls} -> ${symbol}`);
    continue;
  }
  rules.push(
    `html .${cls} {
  background-image: none !important;
  background-color: currentColor !important;
  -webkit-mask-image: url("${uri}") !important;
  mask-image: url("${uri}") !important;
  -webkit-mask-size: 100% 100% !important;
  mask-size: 100% 100% !important;
  -webkit-mask-repeat: no-repeat !important;
  mask-repeat: no-repeat !important;
  -webkit-mask-position: center !important;
  mask-position: center !important;
}`,
  );
}

for (const [cls, symbol] of Object.entries(BG_MAP)) {
  const uri = loadSymbol(symbol);
  if (!uri) {
    missing.push(`${cls} -> ${symbol}`);
    continue;
  }
  rules.push(
    `html .${cls} {
  background-image: none !important;
  background-color: currentColor !important;
  -webkit-mask-image: url("${uri}") !important;
  mask-image: url("${uri}") !important;
  -webkit-mask-size: 72% 72% !important;
  mask-size: 72% 72% !important;
  -webkit-mask-repeat: no-repeat !important;
  mask-repeat: no-repeat !important;
  -webkit-mask-position: center !important;
  mask-position: center !important;
}`,
  );
}

for (const [cls, symbol] of Object.entries(PERSON_MAP)) {
  const uri = loadSymbol(symbol);
  if (!uri) {
    missing.push(`${cls} -> ${symbol}`);
    continue;
  }
  rules.push(
    `html .${cls} {
  background-image: none !important;
  background-color: currentColor !important;
  -webkit-mask-image: url("${uri}") !important;
  mask-image: url("${uri}") !important;
  -webkit-mask-size: 100% 100% !important;
  mask-size: 100% 100% !important;
  -webkit-mask-repeat: no-repeat !important;
  mask-repeat: no-repeat !important;
  -webkit-mask-position: center !important;
  mask-position: center !important;
}`,
  );
}

for (const [cls, symbol] of Object.entries(ART_MAP)) {
  const uri = loadSymbol(symbol);
  if (!uri) {
    missing.push(`${cls} -> ${symbol}`);
    continue;
  }
  rules.push(
    `html .${cls} {
  background-image: none !important;
  background-color: currentColor !important;
  -webkit-mask-image: url("${uri}") !important;
  mask-image: url("${uri}") !important;
  -webkit-mask-size: 24px 24px !important;
  mask-size: 24px 24px !important;
  -webkit-mask-repeat: no-repeat !important;
  mask-repeat: no-repeat !important;
  -webkit-mask-position: center !important;
  mask-position: center !important;
}`,
  );
}

for (const [status, symbol] of Object.entries(STATUS_MAP)) {
  const uri = loadSymbol(symbol);
  if (!uri) {
    missing.push(`badge[${status}] -> ${symbol}`);
    continue;
  }
  rules.push(
    `html .submissionStatusBadge[data-status="${status}"] .maskedImage.icon {
  -webkit-mask-image: url("${uri}") !important;
  mask-image: url("${uri}") !important;
  -webkit-mask-size: 100% 100% !important;
  mask-size: 100% 100% !important;
  -webkit-mask-repeat: no-repeat !important;
  mask-repeat: no-repeat !important;
  -webkit-mask-position: center !important;
  mask-position: center !important;
}`,
  );
}

for (const [name, symbol] of Object.entries(SYMBOL_MAP)) {
  const uri = loadSymbol(symbol);
  if (!uri) {
    missing.push(`.loilo-m3e-ico[data-icon=${name}] -> ${symbol}`);
    continue;
  }
  rules.push(
    `html .loilo-m3e-ico[data-icon="${name}"] {
  -webkit-mask-image: url("${uri}") !important;
  mask-image: url("${uri}") !important;
}`,
  );
}

const header = `/* ============================================================
   LoiLo M3E — Layer 2: Material Symbols (Rounded) icons
   ------------------------------------------------------------
   GENERATED by scripts/gen-icons.mjs — do not edit by hand.
   Swaps LoiLo's hand-drawn mask icons for Material Symbols so the
   icon language matches the rest of the M3E skin.
   ============================================================ */

`;

fs.writeFileSync(OUT, header + rules.join("\n\n") + "\n");

const bytes = fs.statSync(OUT).size;
console.log(`gen-icons: ${rules.length} rules, ${(bytes / 1024).toFixed(1)} KB -> ${OUT}`);
if (missing.length) console.warn(`missing symbols:\n  ${missing.join("\n  ")}`);
