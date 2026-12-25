import { everyday } from "./season";
import { db } from "./supabase";
import type { Ingredient } from "./types";

export async function swapsFor(ingredients: Ingredient[]): Promise<{ name: string; swaps: string[] }[]> {
  // Vinegar is filed with the wine it is made from, and a wine swap would be wrong for it.
  const keys = [...new Set(ingredients.filter((i) => !/vinegar/i.test(i.raw)).map((i) => i.key))];
  if (!keys.length) return [];
  const { data } = await db().from("swaps").select("ingredient_key,position,swap").in("ingredient_key", keys).order("position");
  return keys.map((k) => ({ name: everyday(k), swaps: (data ?? []).filter((s) => s.ingredient_key === k).map((s) => s.swap as string) }))
    .filter((x) => x.swaps.length);
}
