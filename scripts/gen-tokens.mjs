/**
 * Generates `src/tokens.generated.css` from seed colors using the same
 * DynamicScheme pipeline that `@m3e/web`'s `<m3e-theme>` uses.
 *
 * Run with: bun run tokens
 * (Bun resolves the extensionless ESM imports that material-color-utilities
 * ships; Node's resolver rejects them, which is why this used to need an
 * esbuild pre-bundle.)
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  argbFromHex,
  DynamicScheme,
  Hct,
  hexFromArgb,
  MaterialDynamicColors,
} from "@material/material-color-utilities";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Seeds exposed in the popup. Order matters (first = default). */
const ACCENTS = {
  blue: { label: "ロイロ ブルー", seed: "#007AFF" },
  violet: { label: "M3E バイオレット", seed: "#6750A4" },
  teal: { label: "ティール", seed: "#006A6A" },
  green: { label: "グリーン", seed: "#2E7D32" },
  orange: { label: "オレンジ", seed: "#E8710A" },
  pink: { label: "ピンク", seed: "#C2185B" },
};

/**
 * DynamicScheme variant numbers, mirroring `ThemeElement.#getVariant()`.
 * 2 = tonal-spot (keeps the brand hue in secondary/tertiary, which is what
 * m3e itself uses by default), 4 = expressive (rotates secondary to green).
 */
const VARIANT = 2;
const CONTRAST = 0;
const SPEC_VERSION = "2025";

function makeScheme(seed, isDark) {
  return new DynamicScheme({
    sourceColorHct: Hct.fromInt(argbFromHex(seed)),
    variant: VARIANT,
    contrastLevel: CONTRAST,
    isDark,
    specVersion: SPEC_VERSION,
  });
}

function colorDeclarations(scheme) {
  const colors = new MaterialDynamicColors();
  const all = [
    ...colors.allColors,
    colors.surfaceVariant(),
    colors.shadow(),
    colors.scrim(),
    colors.surfaceTint(),
  ];

  const seen = new Set();
  let out = "";
  for (const color of all) {
    const token = `--md-sys-color-${color.name.replace(/_/g, "-").toLowerCase()}`;
    if (seen.has(token)) continue;
    seen.add(token);
    out += `  ${token}: ${hexFromArgb(color.getArgb(scheme))};\n`;
  }
  return out;
}

let css = `/*
 * GENERATED FILE — do not edit.
 * Source: scripts/gen-tokens.mjs  |  variant: expressive  |  spec: 2025
 * Seeds: ${Object.entries(ACCENTS)
   .map(([k, v]) => `${k}=${v.seed}`)
   .join(", ")}
 */

`;

for (const [key, { seed }] of Object.entries(ACCENTS)) {
  const light = makeScheme(seed, false);
  const dark = makeScheme(seed, true);

  // The first accent doubles as the fallback for pages where content.js has
  // not set data-m3e-accent yet (prevents a flash of unthemed UI).
  //
  // The whole file yields to the real <m3e-theme> element once it exists:
  // m3e-theme writes the same tokens into an adopted stylesheet, and this
  // file's attribute selectors would otherwise outrank it and pin the colors.
  // With the guard, `<m3e-theme>` owns the palette and switching `scheme`,
  // `variant`, `contrast` or `density` there actually takes effect.
  const guard = `html:not(:has(#loilo-m3e-theme))`;
  const lightSelector =
    key === "blue"
      ? `${guard}[data-m3e-accent="blue"], ${guard}:not([data-m3e-accent])`
      : `${guard}[data-m3e-accent="${key}"]`;
  const darkSelector =
    key === "blue"
      ? `${guard}[data-m3e-accent="blue"]:not([data-m3e-scheme="light"]), ${guard}:not([data-m3e-accent]):not([data-m3e-scheme="light"])`
      : `${guard}[data-m3e-accent="${key}"]:not([data-m3e-scheme="light"])`;

  css += `/* ${key} — ${seed} */\n`;
  css += `${lightSelector} {\n  color-scheme: light;\n${colorDeclarations(light)}}\n\n`;

  css += `@media (prefers-color-scheme: dark) {\n`;
  css += `  ${darkSelector} {\n    color-scheme: dark;\n`;
  css += colorDeclarations(dark)
    .split("\n")
    .filter(Boolean)
    .map((line) => `  ${line}`)
    .join("\n");
  css += `\n  }\n}\n\n`;

  css += `${guard}[data-m3e-accent="${key}"][data-m3e-scheme="dark"] {\n  color-scheme: dark;\n${colorDeclarations(dark)}}\n\n`;
  if (key === "blue") {
    css += `${guard}:not([data-m3e-accent])[data-m3e-scheme="dark"] {\n  color-scheme: dark;\n${colorDeclarations(dark)}}\n\n`;
  }
}

writeFileSync(join(root, "src/tokens.generated.css"), css);

console.log(`wrote src/tokens.generated.css (${(css.length / 1024).toFixed(1)} KB)`);
