/* LoiLo M3E — popup logic */

const DEFAULTS = {
  accent: "blue",
  scheme: "auto",
  shape: "squircle",
  density: "comfortable",
  motion: "expressive",
};

const ACCENTS = {
  blue: { label: "ロイロ ブルー", color: "#007AFF" },
  violet: { label: "M3E バイオレット", color: "#6750A4" },
  teal: { label: "ティール", color: "#006A6A" },
  green: { label: "グリーン", color: "#2E7D32" },
  orange: { label: "オレンジ", color: "#E8710A" },
  pink: { label: "ピンク", color: "#C2185B" },
};

const root = document.documentElement;

/** @type {typeof DEFAULTS} */
let settings = { ...DEFAULTS };

function setAccent(accent) {
  settings.accent = accent;
  root.dataset.m3eAccent = accent;
}

function renderAccents() {
  const host = document.getElementById("accents");
  host.replaceChildren();

  for (const [key, { label, color }] of Object.entries(ACCENTS)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "swatch";
    button.style.background = color;
    button.dataset.value = key;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-checked", String(settings.accent === key));
    button.title = label;
    button.addEventListener("click", () => {
      setAccent(key);
      persist({ accent: key });
      renderAll();
    });
    host.append(button);
  }
}

function renderSegments() {
  for (const group of document.querySelectorAll(".segmented[data-key]")) {
    const key = group.dataset.key;
    for (const button of group.querySelectorAll("button")) {
      const active = settings[key] === button.dataset.value;
      button.setAttribute("aria-checked", String(active));
      button.tabIndex = active ? 0 : -1;
    }
  }
}

function renderAll() {
  renderAccents();
  renderSegments();
}

function persist(patch) {
  settings = { ...settings, ...patch };
  chrome.storage.sync.set(patch);
}

function bindSegments() {
  for (const group of document.querySelectorAll(".segmented[data-key]")) {
    const key = group.dataset.key;
    group.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-value]");
      if (!button) return;
      persist({ [key]: button.dataset.value });
      renderSegments();
    });

    group.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      const buttons = [...group.querySelectorAll("button[data-value]")];
      const index = buttons.indexOf(document.activeElement);
      if (index < 0) return;
      const delta = event.key === "ArrowRight" ? 1 : -1;
      const next = buttons[(index + delta + buttons.length) % buttons.length];
      next.focus();
      persist({ [key]: next.dataset.value });
      renderSegments();
    });
  }
}

document.getElementById("reset").addEventListener("click", () => {
  settings = { ...DEFAULTS };
  chrome.storage.sync.set(DEFAULTS);
  setAccent(DEFAULTS.accent);
  renderAll();
});

chrome.storage.sync.get(DEFAULTS, (stored) => {
  settings = { ...DEFAULTS, ...stored };
  setAccent(settings.accent);
  renderAll();
});

bindSegments();
