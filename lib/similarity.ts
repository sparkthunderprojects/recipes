export type Profile = { id: number; category: string; subcategory: string | null; ingredient_keys: string[] };

// In nearly everything, so sharing them says nothing about two dishes.
const PANTRY = new Set(["salt", "water", "black pepper", "olive oil", "oil", "vegetable oil", "butter", "ice"]);
const SWEET = new Set(["Desserts", "Drinks"]);

/** The ids of the recipes most like `target`: rare shared ingredients count most, then the same kind of dish. */
export function mostSimilar(target: Profile, all: Profile[], limit: number): number[] {
  const uses = new Map<string, number>();
  for (const r of all) for (const k of r.ingredient_keys) uses.set(k, (uses.get(k) ?? 0) + 1);
  const mine = new Set(target.ingredient_keys.filter((k) => !PANTRY.has(k)));
  return all
    // A pudding or a drink is never "similar" to a savoury dish just because both use eggs or lemon.
    .filter((r) => r.id !== target.id && (SWEET.has(r.category) || SWEET.has(target.category) ? r.category === target.category : true))
    .map((r) => {
      const theirs = r.ingredient_keys.filter((k) => !PANTRY.has(k));
      const shared = theirs.filter((k) => mine.has(k)).reduce((sum, k) => sum + Math.log(all.length / (uses.get(k) ?? 1)), 0);
      let score = shared / Math.sqrt(Math.max(1, theirs.length * mine.size));
      if (r.category === target.category) score += 0.5;
      if (r.subcategory && r.subcategory === target.subcategory) score += 0.75;
      return { id: r.id, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.id - b.id)
    .slice(0, limit)
    .map((r) => r.id);
}
