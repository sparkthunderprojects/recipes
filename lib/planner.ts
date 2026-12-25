/** "Plan my week": fills empty dinners from the recipe collection. Plain rules, no AI service. */
import { STAPLES } from "./foods.ts";
import type { Meal, PlanPrefs } from "./kitchen.ts";

export type PlanRecipe = {
  slug: string; title: string; category: string; total_minutes: number | null; servings: number;
  diet: string[]; allergens: string[]; ingredient_keys: string[];
};
export type Day = { iso: string; weekend: boolean };
export type Plan = Record<string, Meal[]>;

export const DINNER_COURSES = ["Main dishes", "Meat and poultry", "Seafood", "Soups and stews", "World kitchen"];
const NOT_DINNER = /\b(buns|salad|broth|rasam)\b/i;
// Cooked double on these days, with the extra eaten for lunch the next day.
const BATCH_DAYS = [0, 2, 4];

/** Eggs, fish and crisp or freshly tossed dishes do not reheat well, so they are never saved for lunch. */
export const reheats = (r: PlanRecipe) =>
  !r.allergens.some((a) => ["egg", "fish", "shellfish"].includes(a)) &&
  !/noodle|risotto|stir-fry|fajitas|taco|tostada|pizza|schnitzel|sandwich|gnocchi|carbonara|pancake|duck|chop/i.test(r.title);

const worthSharing = (key: string) => key !== "water" && !STAPLES.has(key);

function protein(r: PlanRecipe): string | null {
  const text = `${r.title} ${r.ingredient_keys.join(" ")}`.toLowerCase().replace(/\b(chicken|beef) (broth|stock)\b/g, "");
  return /chicken|turkey/.test(text) ? "poultry" : /beef/.test(text) ? "beef" : /lamb/.test(text) ? "lamb"
    : /pork|sausage|chorizo|bacon/.test(text) ? "pork" : r.allergens.includes("fish") || r.allergens.includes("shellfish") ? "seafood" : null;
}

export function suits(r: PlanRecipe, day: Day, prefs: PlanPrefs): boolean {
  if (!DINNER_COURSES.includes(r.category) || NOT_DINNER.test(r.title)) return false;
  if (prefs.veg && !r.diet.includes("vegetarian")) return false;
  if (r.allergens.some((a) => prefs.avoid.includes(a))) return false;
  return day.weekend || !prefs.limit || (r.total_minutes !== null && r.total_minutes <= prefs.limit);
}

/** "Risotto", "curry", "soup": the last word of a title says what sort of dish it is. */
const kind = (r: PlanRecipe) => r.title.toLowerCase().split(" ").pop();

function pick(pool: PlanRecipe[], chosen: PlanRecipe[], random: () => number): PlanRecipe | null {
  const have = new Set(chosen.flatMap((r) => r.ingredient_keys));
  let best: PlanRecipe | null = null, top = -Infinity;
  for (const r of pool) {
    const keys = r.ingredient_keys.filter(worthSharing);
    const shared = keys.filter((k) => have.has(k)).length;
    const meat = protein(r);
    const repeats = meat ? chosen.filter((c) => protein(c) === meat).length : 0;
    const soups = r.category === "Soups and stews" ? chosen.filter((c) => c.category === r.category).length : 0;
    const alike = chosen.filter((c) => kind(c) === kind(r)).length;
    // The random part is large enough that asking again gives a different week.
    const score = Math.min(shared, 5) * 1.2 - (keys.length - shared) * 0.15 - repeats * 4 - soups * 3 - alike * 8 + random() * 7;
    if (score > top) { top = score; best = r; }
  }
  return best;
}

const isDinner = (m: Meal) => m.meal !== "lunch";

/** Meals the cook added or chose to keep stay; everything else in these days is planned again. */
export function planWeek(plan: Plan, days: Day[], pool: PlanRecipe[], prefs: PlanPrefs, random = Math.random): Plan {
  const next: Plan = { ...plan };
  const bySlug = new Map(pool.map((r) => [r.slug, r]));
  for (const d of days) next[d.iso] = (plan[d.iso] ?? []).filter((m) => !m.auto);
  const chosen = days.flatMap((d) => next[d.iso].filter(isDinner).map((m) => bySlug.get(m.slug))).filter((r): r is PlanRecipe => !!r);
  const taken = new Set(days.flatMap((d) => next[d.iso].map((m) => m.slug)));
  days.forEach((d, i) => {
    if (next[d.iso].some(isDinner)) return;
    const after = days[i + 1];
    const batch = prefs.leftovers && BATCH_DAYS.includes(i) && !!after && !next[after.iso].some((m) => m.meal === "lunch");
    const fits = pool.filter((r) => suits(r, d, prefs) && !taken.has(r.slug));
    const easy = fits.filter(reheats);
    const r = pick(batch && easy.length ? easy : fits, chosen, random);
    if (!r) return;
    chosen.push(r);
    taken.add(r.slug);
    const saves = batch && reheats(r);
    next[d.iso] = [...next[d.iso], { slug: r.slug, title: r.title, auto: true, people: prefs.people, ...(saves && { batch: true }) }];
    if (saves) next[after.iso] = [...next[after.iso], { slug: r.slug, title: r.title, meal: "lunch", leftover: true, auto: true }];
  });
  return next;
}

/** Takes one dinner out, with the lunch that was coming from it. */
export function removeDinner(plan: Plan, days: Day[], iso: string, slug: string): Plan {
  const i = days.findIndex((d) => d.iso === iso);
  const next: Plan = { ...plan, [iso]: (plan[iso] ?? []).filter((m) => !(m.slug === slug && isDinner(m))) };
  const after = days[i + 1]?.iso;
  if (after) next[after] = (next[after] ?? []).filter((m) => !(m.leftover && m.slug === slug));
  return next;
}

/** Replaces one dinner with a different one. Returns null if nothing else suits. */
export function swapDinner(plan: Plan, days: Day[], iso: string, slug: string, pool: PlanRecipe[], prefs: PlanPrefs, random = Math.random): Plan | null {
  const i = days.findIndex((d) => d.iso === iso);
  const old = (plan[iso] ?? []).find((m) => m.slug === slug && isDinner(m));
  if (i < 0 || !old) return null;
  const used = new Set(days.flatMap((d) => (plan[d.iso] ?? []).map((m) => m.slug)));
  const next = removeDinner(plan, days, iso, slug);
  const bySlug = new Map(pool.map((r) => [r.slug, r]));
  const chosen = days.flatMap((d) => (next[d.iso] ?? []).filter(isDinner).map((m) => bySlug.get(m.slug))).filter((r): r is PlanRecipe => !!r);
  const fits = pool.filter((r) => suits(r, days[i], prefs) && !used.has(r.slug));
  const easy = fits.filter(reheats);
  const r = pick(old.batch && easy.length ? easy : fits, chosen, random);
  if (!r) return null;
  const saves = !!old.batch && reheats(r);
  next[iso] = [...(next[iso] ?? []), { slug: r.slug, title: r.title, auto: true, people: old.people ?? prefs.people, ...(saves && { batch: true }) }];
  const after = days[i + 1]?.iso;
  if (saves && after) next[after] = [...(next[after] ?? []), { slug: r.slug, title: r.title, meal: "lunch", leftover: true, auto: true }];
  return next;
}

/** How many times over each recipe must be made to feed the days shown. Leftovers are already counted. */
export function shopFactors(plan: Plan, days: Day[], servings: Map<string, number>): Map<string, number | null> {
  const out = new Map<string, number | null>();
  for (const d of days) {
    for (const m of plan[d.iso] ?? []) {
      const makes = servings.get(m.slug);
      if (m.leftover || !makes) continue;
      // Meals added by hand carry no head count, so the list keeps whatever amount it had for them.
      if (!m.people) { if (!out.has(m.slug)) out.set(m.slug, null); continue; }
      out.set(m.slug, (out.get(m.slug) ?? 0) + (m.people * (m.batch ? 2 : 1)) / makes);
    }
  }
  return out;
}

export function ingredientCounts(plan: Plan, days: Day[], pool: PlanRecipe[]): { toBuy: number; shared: number } {
  const bySlug = new Map(pool.map((r) => [r.slug, r]));
  const count = new Map<string, number>();
  for (const d of days) {
    for (const m of plan[d.iso] ?? []) {
      if (m.leftover) continue;
      for (const k of new Set(bySlug.get(m.slug)?.ingredient_keys)) if (worthSharing(k)) count.set(k, (count.get(k) ?? 0) + 1);
    }
  }
  return { toBuy: count.size, shared: [...count.values()].filter((n) => n > 1).length };
}
