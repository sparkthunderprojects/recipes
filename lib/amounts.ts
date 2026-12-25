import type { Ingredient } from "./types.ts";

export type Units = "us" | "metric";

const FRACTIONS: [number, string][] = [
  [0, ""], [1 / 8, "⅛"], [1 / 4, "¼"], [1 / 3, "⅓"], [3 / 8, "⅜"], [1 / 2, "½"],
  [5 / 8, "⅝"], [2 / 3, "⅔"], [3 / 4, "¾"], [7 / 8, "⅞"], [1, ""],
];

export function formatNumber(n: number): string {
  if (n >= 20) return String(Math.round(n));
  let whole = Math.floor(n);
  const rest = n - whole;
  let [value, glyph] = FRACTIONS.reduce((a, b) => (Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a));
  if (value === 1) whole += 1;
  if (!whole && !glyph) return n > 0 ? "⅛" : "0";
  return [whole || "", glyph].filter(Boolean).join(" ");
}

const NO_PLURAL = new Set(["g", "kg", "ml", "l"]);
export function unitLabel(unit: string, qty: number): string {
  if (NO_PLURAL.has(unit) || qty <= 1) return unit;
  return /(ch|sh)$/.test(unit) ? `${unit}es` : `${unit}s`;
}

// Grams in one US cup, for foods that are better weighed than poured.
const CUP_GRAMS: Record<string, number> = {
  flour: 125, "whole wheat flour": 130, "bread flour": 130, "self-rising flour": 125, "almond flour": 96,
  sugar: 200, "brown sugar": 220, "confectioners' sugar": 120, butter: 227, margarine: 227, shortening: 205,
  oat: 90, cocoa: 85, rice: 185, honey: 340, "maple syrup": 315, molasses: 330, "chocolate chips": 170,
  "dried cranberries": 120, walnut: 120, pecan: 110, almond: 140, raisin: 150, coconut: 80, cornmeal: 160, cornstarch: 120,
  "peanut butter": 258, "cream cheese": 230, "parmesan cheese": 90, "cheddar cheese": 113,
};
const ML: Record<string, number> = { cup: 240, "fluid ounce": 30, pint: 473, quart: 946, gallon: 3785 };
const GRAMS: Record<string, number> = { pound: 453.6, ounce: 28.35 };

const tidy = (n: number) => (n >= 100 ? Math.round(n / 5) * 5 : Math.round(n));

function toMetric(qty: number, unit: string, key: string): [number, string] {
  if (unit === "cup" && CUP_GRAMS[key]) return [tidy(qty * CUP_GRAMS[key]), "g"];
  if (GRAMS[unit]) {
    const g = qty * GRAMS[unit];
    return g >= 1000 ? [Math.round(g / 100) / 10, "kg"] : [tidy(g), "g"];
  }
  if (ML[unit]) {
    const ml = qty * ML[unit];
    return ml >= 1000 ? [Math.round(ml / 100) / 10, "l"] : [tidy(ml), "ml"];
  }
  return [qty, unit];
}

function metricPacks(item: string) {
  return item.replace(/\((\d+(?:\.\d+)?) (fluid ounce|ounce|pound)\)/g, (_, n, u) => {
    const [v, unit] = toMetric(Number(n), u, "");
    return `(${v} ${unit})`;
  });
}

function pluralise(item: string, key: string) {
  return item.replace(new RegExp(`\\b(${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\b`, "i"), (w) =>
    /(o|ch|sh)$/.test(w) ? `${w}es` : `${w}s`);
}

/** The amount and the rest of an ingredient line, scaled and converted. */
export function showIngredient(i: Ingredient, factor = 1, units: Units = "us"): { amount: string; text: string } {
  if (i.qty === null) return { amount: "", text: i.raw };
  let qty = i.qty * factor;
  let max = i.qtyMax === null ? null : i.qtyMax * factor;
  let unit = i.unit;
  let item = i.item;
  if (units === "metric") {
    item = metricPacks(item);
    if (unit) {
      const [q, u] = toMetric(qty, unit, i.key);
      if (u !== unit) {
        max = max === null ? null : toMetric(max, unit, i.key)[0];
        [qty, unit] = [q, u];
      }
    }
  }
  const metric = unit !== null && NO_PLURAL.has(unit);
  const n = (v: number) => (metric ? String(Math.round(v * 10) / 10) : formatNumber(v));
  if (!unit && i.qty <= 1 && (max ?? qty) > 1) item = pluralise(item, i.key);
  const amount = [max === null ? n(qty) : `${n(qty)} to ${n(max)}`, unit ? unitLabel(unit, max ?? qty) : ""]
    .filter(Boolean).join(" ");
  return { amount, text: i.optional && !/optional/i.test(item) ? `${item} (optional)` : item };
}

/** Recipes state oven temperatures both ways; keep the one the cook asked for. */
export function showStep(step: string, units: Units): string {
  return step.replace(/(\d+) degrees F \((\d+) degrees C\)/g, (_, f, c) => (units === "us" ? `${f}°F` : `${c}°C`))
    .replace(/\b([2-5]\d\d) degrees(?! ?[CF]\b)/g, (_, f) => `${f} degrees F`)
    .replace(/(\d+) degrees F\b/g, (_, f) => (units === "us" ? `${f}°F` : `${Math.round(((f - 32) * 5) / 9 / 5) * 5}°C`));
}

export type StepPart = string | { label: string; seconds: number };

/** Splits a step so that durations can become timers. */
export function stepParts(step: string): StepPart[] {
  const re = /(\d+)(?:\s*(?:to|-)\s*(\d+))?(?:\s+more)?\s+(seconds?|minutes?|hours?)/g;
  const out: StepPart[] = [];
  let last = 0;
  for (const m of step.matchAll(re)) {
    const scale = m[3].startsWith("h") ? 3600 : m[3].startsWith("m") ? 60 : 1;
    out.push(step.slice(last, m.index), { label: m[0], seconds: Number(m[1]) * scale });
    last = m.index + m[0].length;
  }
  out.push(step.slice(last));
  return out.filter((p) => p !== "");
}

export function duration(minutes: number | null): string {
  if (!minutes) return "";
  const d = Math.floor(minutes / 1440), h = Math.floor((minutes % 1440) / 60), m = minutes % 60;
  return [d && `${d} day${d > 1 ? "s" : ""}`, h && `${h} hr`, m && `${m} min`].filter(Boolean).join(" ");
}
