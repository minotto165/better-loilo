/**
 * Activity indicator: swap LoiLo's five-dot page spinner for
 * <m3e-loading-indicator>.
 *
 * LoiLo renders its spinner as a React component with no host hook other than
 * the class names:
 *
 *   .circleActivityIndicator          position:fixed | absolute, inset 0 (ll.css)
 *     .circleActivityIndicatorElementLayer × 5   one orbit each, 100%×100%
 *       div[style=border-radius:50%; background-color:rgb(...)]   the dot
 *
 * The root is always a full-size overlay — fixed for whole-screen waits,
 * absolute for pane waits (note list, timeline, load-more) — so the indicator
 * is centred in it and the orbits are hidden in loilo.css. Nothing is moved or
 * removed: React owns the root, we only append one child and let it go when
 * React drops the root.
 *
 * Runs in the MAIN world with the other mirrors (see AGENTS.md).
 */

(() => {
document.documentElement.dataset.m3eLoadingBoot = "1";

const ROOT = ".circleActivityIndicator";
const TAG = "m3e-loading-indicator";

/** Roots can arrive and leave every render; keep the pass cheap and idempotent. */
function sync() {
  for (const root of document.querySelectorAll(ROOT)) {
    if (root.querySelector(`:scope > ${TAG}`)) continue;

    const indicator = document.createElement(TAG);
    /*
     * LoiLo's small call site (`.loadMoreSpinnerWrapper`) passes diameter: 40;
     * everything else is a full-screen or pane overlay. Match the small one so
     * the indicator does not overflow the 40px box the row layout reserves.
     */
    const small = root.closest(".loadMoreSpinnerWrapper");
    if (small) {
      indicator.style.setProperty("--m3e-loading-indicator-container-size", "56px");
      indicator.style.setProperty("--m3e-loading-indicator-active-indicator-size", "44px");
    }
    root.append(indicator);
  }
}

/* One observer for the page, not one per root: the roots are replaced wholesale
   on every loading state change, and this callback sees all of them. */
let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    sync();
  });
}

new MutationObserver(schedule).observe(document.documentElement, {
  childList: true,
  subtree: true,
});

schedule();
})();
