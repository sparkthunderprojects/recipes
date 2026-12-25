import { unstable_cache } from "next/cache";
import { mostSimilar, type Profile } from "./similarity";
import { db } from "./supabase";
import type { Recipe, RecipeCard } from "./types";

export const COLUMNS = "id,slug,title,category,subcategory,total_minutes,servings,source_rating,avg_rating,review_count,image_url,diet,calories";

export const profiles = unstable_cache(async (): Promise<Profile[]> => {
  const all: Profile[] = [];
  // The database hands out at most 1,000 rows at a time.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from("recipes").select("id,category,subcategory,ingredient_keys")
      .eq("status", "published").order("id").range(from, from + 999);
    if (error) throw new Error(`Could not load recipes: ${error.message}`);
    all.push(...((data ?? []) as Profile[]));
    if (!data || data.length < 1000) return all;
  }
}, ["recipe-profiles"], { revalidate: 600 });

export async function similarRecipes(recipe: Recipe, limit = 4): Promise<RecipeCard[]> {
  const ids = mostSimilar(recipe, await profiles(), limit);
  if (!ids.length) return [];
  const { data } = await db().from("recipes").select(COLUMNS).in("id", ids).eq("status", "published");
  const rows = (data ?? []) as RecipeCard[];
  return ids.flatMap((id) => rows.filter((r) => r.id === id));
}
