/* ノートキャンバスのカード／矢印を M3E の色と形に寄せる（MAIN world）。
 *
 * ロイロはノートを 1 枚の <canvas class="2d-canvas"> に描く。カード 1 枚は
 *   1. fillRect(#ffffff)          面
 *   2. stroke(#e6e6e6, 1px)       枠
 *   3. clip                       中身のクリップ
 *   4. drawImage / fillText …     中身
 * という命令列で、矢印は stroke(#f3ba04, 3.765) + stroke(#ffeb32, 3.265)
 * （外側の縁と本体）、選択は fillRect(#b3ddfc) + stroke(#a1c7e3)。
 * 色は描画コードにリテラルで書かれているので、プロトタイプを包んで
 * 「その色で描かれたらトークンの色に差し替える」だけで揃う。
 *
 * 角丸は面・枠・クリップの 3 つを同じ roundRect に置き換えて初めて成立する
 * （面だけ丸めると、中身のクリップが四角いままなので角から画像がはみ出す）。
 *
 * 無効化: html[data-m3e-canvas="off"] を立てる。
 */
(() => {
  if (window.__m3eCanvasSkin) return;
  window.__m3eCanvasSkin = true;

  const P = CanvasRenderingContext2D.prototype;
  const FACE = "#ffffff";
  const BORDER = "#e6e6e6";
  const ARROW_EDGE = "#f3ba04";
  const ARROW_BODY = "#ffeb32";
  const SEL_FILL = "#b3ddfc";
  const SEL_EDGE = "#a1c7e3";
  const RADIUS = 12;

  const wrap = (name, fn) => {
    const orig = P[name];
    P[name] = function (...args) {
      return fn.call(this, orig, args);
    };
  };

  let T = null;
  let TAt = 0;
  const tokens = () => {
    if (T && Date.now() - TAt < 800) return T;
    const cs = getComputedStyle(document.documentElement);
    const g = (n, f) => cs.getPropertyValue(n).trim() || f;
    T = {
      face: "#ffffff", // 中身は白前提で描かれているので面は白のまま
      border: g("--md-sys-color-outline-variant", "#e6e6e6"),
      arrow: g("--md-sys-color-primary", "#ffeb32"),
      selFill: g("--md-sys-color-secondary-container", "#b3ddfc"),
      selEdge: g("--md-sys-color-primary", "#a1c7e3"),
    };
    TAt = Date.now();
    return T;
  };
  new MutationObserver(() => {
    T = null;
    TAt = 0;
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-m3e-accent", "data-m3e-dark", "data-m3e-scheme"],
  });

  const isNoteCanvas = (ctx) => {
    if (document.documentElement.dataset.m3eCanvas === "off") return false;
    const c = ctx.canvas;
    return !!c && c.classList && c.classList.contains("2d-canvas");
  };

  // 現在のパスの外接矩形（ユーザー座標）。clip がカードのものかを判別する。
  let path = null;
  const grow = (x, y) => {
    if (!path) path = { x0: x, y0: y, x1: x, y1: y };
    else {
      path.x0 = Math.min(path.x0, x);
      path.y0 = Math.min(path.y0, y);
      path.x1 = Math.max(path.x1, x);
      path.y1 = Math.max(path.y1, y);
    }
  };
  wrap("beginPath", function (o, a) {
    path = null;
    return o.apply(this, a);
  });
  wrap("moveTo", function (o, a) {
    grow(a[0], a[1]);
    return o.apply(this, a);
  });
  wrap("lineTo", function (o, a) {
    grow(a[0], a[1]);
    return o.apply(this, a);
  });
  wrap("rect", function (o, a) {
    grow(a[0], a[1]);
    grow(a[0] + a[2], a[1] + a[3]);
    return o.apply(this, a);
  });
  wrap("roundRect", function (o, a) {
    grow(a[0], a[1]);
    grow(a[0] + a[2], a[1] + a[3]);
    return o.apply(this, a);
  });
  wrap("arc", function (o, a) {
    grow(a[0] - a[2], a[1] - a[2]);
    grow(a[0] + a[2], a[1] + a[2]);
    return o.apply(this, a);
  });

  const near = (p, c) =>
    !!p &&
    Math.abs(p.x0 - c.x) < 2 &&
    Math.abs(p.y0 - c.y) < 2 &&
    Math.abs(p.x1 - (c.x + c.w)) < 2 &&
    Math.abs(p.y1 - (c.y + c.h)) < 2;

  // 直前に塗ったカード面。枠とクリップをこれに合わせる。
  let card = null;

  const rounded = (ctx, x, y, w, h) => {
    const r = Math.min(RADIUS, w / 2, h / 2);
    if (typeof P.roundRect === "function") ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  };

  wrap("fillRect", function (o, a) {
    if (!isNoteCanvas(this)) return o.apply(this, a);
    const [x, y, w, h] = a;
    const st = String(this.fillStyle);
    if (st.toUpperCase() === FACE.toUpperCase() && w > 24 && h > 16) {
      card = { x, y, w, h };
      const prevPath = path;
      this.beginPath();
      rounded(this, x, y, w, h);
      this.fill();
      path = prevPath;
      return undefined;
    }
    if (st.toUpperCase() === SEL_FILL.toUpperCase() && w > 8) {
      const t = tokens();
      const prev = this.fillStyle;
      this.fillStyle = t.selFill;
      o.call(this, x, y, w, h);
      this.fillStyle = prev;
      return undefined;
    }
    return o.apply(this, a);
  });

  wrap("stroke", function (o, a) {
    if (!isNoteCanvas(this)) return o.apply(this, a);
    const st = String(this.strokeStyle);
    const t = tokens();
    const prev = this.strokeStyle;
    if (st.toUpperCase() === BORDER.toUpperCase() && this.lineWidth <= 1.5) {
      this.strokeStyle = t.border;
      const c = card;
      if (c && near(path, c) && typeof P.roundRect === "function") {
        const prevPath = path;
        this.beginPath();
        rounded(this, c.x, c.y, c.w, c.h);
        o.call(this);
        path = prevPath;
      } else o.apply(this, a);
      this.strokeStyle = prev;
      return undefined;
    }
    if (st.toUpperCase() === ARROW_EDGE.toUpperCase() || st.toUpperCase() === ARROW_BODY.toUpperCase()) {
      this.strokeStyle = t.arrow;
      o.apply(this, a);
      this.strokeStyle = prev;
      return undefined;
    }
    if (st.toUpperCase() === SEL_EDGE.toUpperCase() && this.lineWidth <= 1.5) {
      this.strokeStyle = t.selEdge;
      o.apply(this, a);
      this.strokeStyle = prev;
      return undefined;
    }
    return o.apply(this, a);
  });

  document.documentElement.dataset.m3eCanvasSkin = "1";

  wrap("clip", function (o, a) {
    if (!isNoteCanvas(this)) return o.apply(this, a);
    const c = card;
    if (c && near(path, c) && typeof P.roundRect === "function") {
      const prevPath = path;
      this.beginPath();
      rounded(this, c.x, c.y, c.w, c.h);
      o.call(this, ...a);
      path = prevPath;
      return undefined;
    }
    return o.apply(this, a);
  });
})();
