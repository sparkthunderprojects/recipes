import { unstable_cache } from "next/cache";
import { cache } from "react";
import { db } from "./supabase";
import type { Recipe, RecipeCard } from "./types";

export type SearchArgs = {
  q?: string; category?: string; maxMinutes?: number; maxCalories?: number; diet?: string;
  without?: string[]; freeFrom?: string[]; sort?: string; limit?: number; offset?: number;
};

async function runSearch(a: SearchArgs): Promise<{ recipes: RecipeCard[]; total: number }> {
  const { data, error } = await db().rpc("search", {
    q: a.q ?? null, p_category: a.category ?? null, p_max_minutes: a.maxMinutes ?? null,
    p_max_calories: a.maxCalories ?? null, p_diet: a.diet ?? null, p_without: a.without ?? [],
    p_allergen_free: a.freeFrom ?? [], p_sort: a.sort ?? "best", p_limit: a.limit ?? 24, p_offset: a.offset ?? 0,
  });
  if (error) throw new Error(`Recipe search failed: ${error.message}`);
  const rows = (data ?? []) as (RecipeCard & { total: number })[];
  return { recipes: rows, total: rows[0]?.total ?? 0 };
}

// Lists are shared by every visitor, so keep them for five minutes. Typed searches are not cached:
// there is no limit to how many different ones people can make.
const cachedSearch = unstable_cache(runSearch, ["recipe-search"], { revalidate: 300 });
export const searchRecipes = (a: SearchArgs = {}) => (a.q || a.without?.length ? runSearch(a) : cachedSearch(a));

export const getRecipe = cache(async (slug: string): Promise<Recipe | null> => {
  const { data, error } = await db().from("recipes").select("*").eq("slug", slug).eq("status", "published").maybeSingle();
  if (error) throw new Error(`Could not load the recipe: ${error.message}`);
  return data as Recipe | null;
});

export const pantryOptions = unstable_cache(async (): Promise<string[]> => {
  const { data, error } = await db().rpc("pantry_options");
  if (error) throw new Error(`Could not load ingredients: ${error.message}`);
  return (data as { name: string }[]).map((d) => d.name);
}, ["pantry-options"], { revalidate: 300 });

/** The search itself returns no descriptions, so they are fetched for the page being shown. */
export async function descriptions(slugs: string[]): Promise<Record<string, string | null>> {
  if (!slugs.length) return {};
  const { data, error } = await db().from("recipes").select("slug,description").in("slug", slugs);
  // A card without its description is still useful, so this never breaks the page.
  if (error) return {};
  return Object.fromEntries((data as { slug: string; description: string | null }[]).map((r) => [r.slug, r.description]));
}
