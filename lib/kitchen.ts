import type { ListRecipe } from "./shopping.ts";

export type Meal = {
  slug: string;
  title: string;
  /** Anything without this is dinner. */
  meal?: "lunch";
  /** Put there by "Plan my week", so planning again may replace it. */
  auto?: boolean;
  /** The number of people it was planned for. */
  people?: number;
  /** Cooked double, to leave lunch for the next day. */
  batch?: boolean;
  leftover?: boolean;
};

export type PlanPrefs = { people: number; limit: number; veg: boolean; leftovers: boolean; avoid: string[] };
export const DEFAULT_PREFS: PlanPrefs = { people: 2, limit: 60, veg: false, leftovers: true, avoid: [] };

export type Kitchen = {
  saved: string[];
  list: ListRecipe[];
  got: string[];
  plan: Record<string, Meal[]>;
  prefs?: PlanPrefs;
  pantry: string[];
  notes: Record<string, string>;
  /** The number of people you usually cook each recipe for. */
  servings: Record<string, number>;
  /** The days you cooked each recipe, newest last. */
  cooked: Record<string, string[]>;
  units: "us" | "metric";
  updatedAt: number;
};

export const EMPTY: Kitchen = { saved: [], list: [], got: [], plan: {}, pantry: [], notes: {}, servings: {}, cooked: {}, units: "us", updatedAt: 0 };

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];

/** Used the first time someone signs in on a device, so nothing they collected is lost. */
export function mergeKitchens(local: Kitchen, remote: Kitchen): Kitchen {
  const plan = { ...remote.plan };
  for (const [day, meals] of Object.entries(local.plan)) {
    plan[day] = [...(plan[day] ?? []), ...meals.filter((m) => !plan[day]?.some((x) => x.slug === m.slug && x.meal === m.meal))];
  }
  return {
    saved: union(remote.saved, local.saved),
    list: [...remote.list, ...local.list.filter((l) => !remote.list.some((r) => r.slug === l.slug))],
    got: union(remote.got, local.got),
    plan,
    pantry: union(remote.pantry, local.pantry),
    notes: { ...remote.notes, ...local.notes },
    servings: { ...remote.servings, ...local.servings },
    cooked: Object.fromEntries(union(Object.keys(remote.cooked), Object.keys(local.cooked))
      .map((slug) => [slug, union(remote.cooked[slug] ?? [], local.cooked[slug] ?? []).sort()])),
    units: local.units,
    prefs: local.prefs ?? remote.prefs,
    updatedAt: Date.now(),
  };
}
