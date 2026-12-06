/* 一時的な調査用プローブ（canvas 描画命令の横取り検証）
 * - 命令ごとの呼び出し回数を documentElement.dataset.m3eCv に書き出す
 * - documentElement.dataset.m3eCvRadius に数値を入れると roundRect の角丸を上書きする
 * 調査が終わったら manifest.json から外して削除する。
 */
(() => {
  if (window.__m3eCvProbe) return;
  window.__m3eCvProbe = true;

  const stats = { calls: {}, transforms: [], radii: {}, t: Date.now() };
  const P = CanvasRenderingContext2D.prototype;
  const docEl = document.documentElement;

  const NAMES = [
    "fillRect", "strokeRect", "fill", "stroke", "drawImage", "fillText",
    "putImageData", "setTransform", "save", "restore", "clip", "arc",
  ];
  for (const name of NAMES) {
    const orig = P[name];
    if (typeof orig !== "function") continue;
    P[name] = function (...args) {
      stats.calls[name] = (stats.calls[name] || 0) + 1;
      if ((name === "drawImage" || name === "fillRect") && stats.transforms.length < 8) {
        const m = this.getTransform();
        if (m.a !== 1 || m.d !== 1) stats.transforms.push(`${name}:${m.a.toFixed(3)}`);
      }
      return orig.apply(this, args);
    };
  }

  const origRound = P.roundRect;
  if (typeof origRound === "function") {
    P.roundRect = function (x, y, w, h, r) {
      stats.calls.roundRect = (stats.calls.roundRect || 0) + 1;
      const key = Array.isArray(r) ? r.join("/") : String(r);
      stats.radii[key] = (stats.radii[key] || 0) + 1;
      const override = docEl.dataset.m3eCvRadius;
      if (override) return origRound.call(this, x, y, w, h, Number(override));
      return origRound.apply(this, arguments);
    };
  }

  const flush = () => {
    try {
      stats.canvases = document.querySelectorAll("canvas").length;
      stats.override = docEl.dataset.m3eCvRadius || null;
      docEl.dataset.m3eCv = JSON.stringify(stats).slice(0, 1800);
    } catch (e) {}
  };
  setInterval(flush, 1000);
  document.addEventListener("DOMContentLoaded", flush);
})();
