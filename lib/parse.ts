import type { Nutrient } from "./types.ts";

/** "1 days 2 hrs 15 mins" -> minutes */
export function parseMinutes(s: string | undefined | null): number | null {
  if (!s) return null;
  let total = 0;
  for (const [, n, unit] of s.matchAll(/(\d+)\s*(day|hr|hour|min)/gi)) {
    total += Number(n) * (unit[0].toLowerCase() === "d" ? 1440 : unit[0].toLowerCase() === "h" ? 60 : 1);
  }
  return total || null;
}

export function parseNutrition(s: string): Nutrient[] {
  return [...s.matchAll(/([A-Z][A-Za-z0-9 ]*?) (\d+(?:\.\d+)?)(mg|mcg|g|IU)(?: (\d+)%)?/g)].map((m) => ({
    name: m[1].trim(),
    amount: Number(m[2]),
    unit: m[3],
    dv: m[4] ? Number(m[4]) : null,
  }));
}

/** The source lists no calories, so estimate them from fat, carbohydrate and protein. */
export function estimateCalories(n: Nutrient[]): number | null {
  const g = (name: string) => n.find((x) => x.name === name)?.amount;
  const fat = g("Total Fat"), carbs = g("Total Carbohydrate"), protein = g("Protein");
  if (carbs === undefined && fat === undefined) return null;
  return Math.round(9 * (fat ?? 0) + 4 * (carbs ?? 0) + 4 * (protein ?? 0));
}

export function slugify(s: string): string {
  return s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}
