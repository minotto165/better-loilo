// Vendor bundle for the content script: the M3E web components we inject into
// LoiLoNote's chrome (FAB, FAB menu, icon, ripple) plus the Material Symbols
// they reference. Built to an IIFE by scripts/build-vendor.mjs.

import "@m3e/web/theme";
import "@m3e/web/fab";
import "@m3e/web/fab-menu";
import "@m3e/web/icon";
import "@m3e/web/icon-button";
// Rail mirror (src/rail.js): nav-menu items are expandable; the divider sits
// between the shelf items and the course list.
import "@m3e/web/nav-menu";
import "@m3e/web/divider";

// Material Symbols (rounded) actually referenced by the injected UI.
import "@m3e/icons/rounded/add";
import "@m3e/icons/rounded/more_horiz";
import "@m3e/icons/rounded/sort";
import "@m3e/icons/rounded/grid_view";
import "@m3e/icons/rounded/view_list";
import "@m3e/icons/rounded/refresh";
import "@m3e/icons/rounded/description";
import "@m3e/icons/rounded/co_present";
import "@m3e/icons/rounded/share";
import "@m3e/icons/rounded/timeline";
import "@m3e/icons/rounded/account_circle";
import "@m3e/icons/rounded/school";
import "@m3e/icons/rounded/inventory_2";
import "@m3e/icons/rounded/edit";
import "@m3e/icons/rounded/settings";
import "@m3e/icons/rounded/search";
import "@m3e/icons/rounded/tune";
import "@m3e/icons/rounded/note_add";
// Rail mirror shelf rows: 閉講した授業 / 自主学習 / 新機能.
import "@m3e/icons/rounded/archive";
import "@m3e/icons/rounded/history_edu";
import "@m3e/icons/rounded/campaign";
import "@m3e/icons/rounded/notifications";
// Account mirror (src/account.js): user button + profile menu.
import "@m3e/web/menu";
// Top bar mirror (src/tabs.js): nav bar (compact mode) + submission badge.
import "@m3e/web/nav-bar";
import "@m3e/web/badge";
import "@m3e/web/button";
import "@m3e/icons/rounded/arrow_drop_down";
