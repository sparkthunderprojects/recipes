import { AISLES, STAPLES } from "./foods.ts";
import { formatNumber, showIngredient, unitLabel, type Units } from "./amounts.ts";
import type { Ingredient } from "./types.ts";

export type ListRecipe = { slug: string; title: string; factor: number; ingredients: Ingredient[]; fromPlan?: boolean };
export type ShopLine = { id: string; key: string; aisle: string; amounts: string[]; from: string[]; staple: boolean };

// Spoon and cup measures add together, as do ounces and pounds.
const FAMILY: Record<string, [string, number]> = {
  teaspoon: ["spoon", 1], tablespoon: ["spoon", 3], cup: ["spoon", 48], ounce: ["weight", 1], pound: ["weight", 16],
};

function fromBase(family: string, base: number): [number, string] {
  if (family === "spoon") return base >= 12 ? [base / 48, "cup"] : base >= 3 ? [base / 3, "tablespoon"] : [base, "teaspoon"];
  return base >= 16 ? [base / 16, "pound"] : [base, "ounce"];
}

export function shoppingList(recipes: ListRecipe[], units: Units = "us"): [string, ShopLine[]][] {
  const lines = new Map<string, { line: ShopLine; sums: Map<string, number>; loose: string[] }>();
  for (const r of recipes) {
    for (const i of r.ingredients) {
      if (i.key === "water") continue;
      let e = lines.get(i.key);
      if (!e) {
        e = { line: { id: i.key, key: i.key, aisle: i.aisle, amounts: [], from: [], staple: STAPLES.has(i.key) }, sums: new Map(), loose: [] };
        lines.set(i.key, e);
      }
      const from = i.optional ? `${r.title} (optional)` : r.title;
      if (!e.line.from.includes(from)) e.line.from.push(from);
      const pack = /^\([^)]*\)/.exec(i.item)?.[0] ?? "";
      if (i.qty === null) continue;
      const qty = (i.qtyMax ?? i.qty) * r.factor;
      const fam = i.unit ? FAMILY[i.unit] : undefined;
      const bucket = fam ? fam[0] : `${i.unit ?? ""}|${pack}`;
      e.sums.set(bucket, (e.sums.get(bucket) ?? 0) + qty * (fam?.[1] ?? 1));
    }
  }
  for (const { line, sums } of lines.values()) {
    for (const [bucket, total] of sums) {
      if (bucket === "spoon" || bucket === "weight") {
        const [qty, unit] = fromBase(bucket, total);
        const shown = showIngredient({ raw: "", qty, qtyMax: null, unit, item: "", key: line.key, aisle: line.aisle, optional: false }, 1, units);
        line.amounts.push(shown.amount);
      } else {
        const [unit, pack] = bucket.split("|");
        // Nobody can buy part of an egg or a tin.
        const whole = unit === "" || /^(can|package|packet|envelope|container|jar|bottle|bag|sheet|head|bunch)$/.test(unit);
        const count = whole ? Math.ceil(total - 0.01) : total;
        line.amounts.push([formatNumber(count), pack, unit ? unitLabel(unit, count) : ""].filter(Boolean).join(" "));
      }
    }
  }
  const all = [...lines.values()].map((e) => e.line).sort((a, b) => a.key.localeCompare(b.key));
  return AISLES.map((a) => [a, all.filter((l) => l.aisle === a)] as [string, ShopLine[]]).filter(([, l]) => l.length);
}
