// Pure helpers for the ingredient pages: names, addresses and what goes with what.
export const ingredientSlug = (key: string) => encodeURIComponent(key.replaceAll(" ", "-"));
/** Water and ice are not worth a page. */
export const hasPage = (key: string) => key !== "water" && key !== "ice";

const PANTRY = new Set(["salt", "water", "black pepper", "olive oil", "oil", "vegetable oil", "butter", "ice", "seasoning"]);

/** Every ingredient with the number of recipes using it, commonest first. */
export function ingredientCounts(all: { ingredient_keys: string[] }[]): [string, number][] {
  const n = new Map<string, number>();
  for (const r of all) for (const k of r.ingredient_keys) if (hasPage(k)) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** What turns up alongside `key` more than chance would explain. */
export function goesWith(key: string, all: { ingredient_keys: string[] }[], limit = 8): string[] {
  const total = new Map(ingredientCounts(all));
  const both = new Map<string, number>();
  for (const r of all) {
    if (!r.ingredient_keys.includes(key)) continue;
    for (const k of r.ingredient_keys) if (k !== key && !PANTRY.has(k)) both.set(k, (both.get(k) ?? 0) + 1);
  }
  return [...both].filter(([, n]) => n >= 2)
    .sort((a, b) => (b[1] * b[1]) / total.get(b[0])! - (a[1] * a[1]) / total.get(a[0])! || b[1] - a[1])
    .slice(0, limit).map(([k]) => k);
}
