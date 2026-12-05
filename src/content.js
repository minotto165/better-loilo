/**
 * LoiLo M3E — content script (isolated world)
 *
 * Runs at document_start so the theme attributes exist before the
 * first paint. All styling lives in CSS; this script only flips
 * attributes and keeps them in sync with chrome.storage.
 */
(() => {
  "use strict";

  const DEFAULTS = {
    accent: "blue",
    scheme: "auto",
    shape: "squircle",
    density: "comfortable",
    motion: "expressive",
  };

  const root = document.documentElement;
  const darkQuery = matchMedia("(prefers-color-scheme: dark)");
  const reduceQuery = matchMedia("(prefers-reduced-motion: reduce)");

  /** @type {typeof DEFAULTS} */
  let current = { ...DEFAULTS };

  function resolveMotion(settings) {
    if (settings.motion === "reduced") return "reduced";
    if (settings.motion === "auto" && reduceQuery.matches) return "reduced";
    return settings.motion;
  }

  function syncDark() {
    const dark =
      current.scheme === "dark" ||
      (current.scheme === "auto" && darkQuery.matches);
    root.dataset.m3eDark = dark ? "true" : "false";
  }

  function apply(settings) {
    current = { ...DEFAULTS, ...settings };

    root.dataset.m3eAccent = current.accent;
    root.dataset.m3eScheme = current.scheme;
    root.dataset.m3eShape = current.shape;
    root.dataset.m3eDensity = current.density;
    root.dataset.m3eMotion = resolveMotion(current);

    syncDark();
  }

  // Paint the defaults immediately, then refine from storage.
  apply(DEFAULTS);

  try {
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      if (chrome.runtime.lastError) return;
      apply(stored);
    });
  } catch {
    /* extension context invalidated (e.g. reload during dev) */
  }

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync") return;
      const next = { ...current };
      for (const [key, { newValue }] of Object.entries(changes)) {
        if (key in DEFAULTS) next[key] = newValue;
      }
      apply(next);
    });
  } catch {
    /* ignore */
  }

  darkQuery.addEventListener("change", syncDark);
  reduceQuery.addEventListener("change", () => {
    root.dataset.m3eMotion = resolveMotion(current);
  });
})();
