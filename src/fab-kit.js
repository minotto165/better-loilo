/**
 * LoiLo M3E — FAB kit
 *
 * One builder for every FAB in the extension. `fab.js` (note list) and
 * `note-fab.js` (canvas) differ only in the items they wire and where the host
 * sits, so the assembly lives here instead of twice.
 *
 * The markup mirrors the component's own docs: an `m3e-fab` that wraps an
 * `m3e-fab-menu-trigger`, and an `m3e-fab-menu` whose items carry an
 * `<m3e-icon slot="icon">`. The trigger sets aria-haspopup / aria-expanded /
 * aria-controls on the FAB, swaps the glyph for the built-in close icon while
 * open, and calls show(fab) so FabMenuElement anchors the menu above it.
 *
 * Deliberately absent: menu insets, item widths, alignment overrides. The
 * component positions and sizes all of that; forcing it is what made the two
 * copies drift apart.
 */
(() => {
  "use strict";

  const KEY = "__loiloFabKit";
  if (window[KEY]) return;

  /**
   * @typedef {object} FabItem
   * @property {string} key Stable key, also written to `data-key`.
   * @property {string} icon Material Symbol name.
   * @property {string} label Menu label.
   * @property {Element|null} [target] Element whose click() performs the action.
   */

  /** @param {string} name @param {boolean} slotted */
  const glyph = (name, slotted) => {
    const el = document.createElement("m3e-icon");
    el.setAttribute("name", name);
    el.setAttribute("variant", "rounded");
    if (slotted) el.setAttribute("slot", "icon");
    return el;
  };

  /**
   * @param {object} spec
   * @param {string} spec.id Host id.
   * @param {"small"|"medium"|"large"} spec.size
   * @param {string} spec.label Accessible name of the FAB itself.
   * @param {FabItem[]} spec.items
   */
  function create(spec) {
    const host = document.createElement("div");
    host.id = spec.id;
    host.className = "loilo-m3e-fab-host";

    const menu = document.createElement("m3e-fab-menu");
    menu.id = `${spec.id}-menu`;

    const entries = spec.items.map((item) => {
      const el = document.createElement("m3e-fab-menu-item");
      el.dataset.key = item.key;
      el.__target = item.target || null;
      el.append(glyph(item.icon, true));
      el.__label = document.createTextNode(item.label);
      el.append(el.__label);
      el.addEventListener("click", () => {
        if (el.__target && el.__target.isConnected) el.__target.click();
      });
      if (!item.target) el.setAttribute("disabled", "");
      menu.append(el);
      return el;
    });

    const fab = document.createElement("m3e-fab");
    fab.setAttribute("variant", "primary");
    fab.setAttribute("size", spec.size);
    fab.setAttribute("aria-label", spec.label);

    const trigger = document.createElement("m3e-fab-menu-trigger");
    trigger.setAttribute("for", menu.id);
    trigger.append(glyph("add", false));
    fab.append(trigger);

    host.append(menu, fab);
    return { host, menu, fab, trigger, entries };
  }

  /**
   * Point an existing item at a (re-rendered) target. LoiLo rebuilds its
   * buttons on navigation, so the mirrors are rebound rather than rebuilt.
   * @param {HTMLElement & {__target?: Element|null, __label?: Text}} item
   * @param {Element|null} target
   * @param {string} [label]
   */
  function rebind(item, target, label) {
    item.__target = target || null;
    if (label && item.__label) item.__label.nodeValue = label;
    if (item.__target) {
      item.removeAttribute("disabled");
    } else {
      item.setAttribute("disabled", "");
    }
  }

  window[KEY] = { create, rebind };
})();
