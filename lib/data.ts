import { cache } from "react";
import { db } from "./supabase";
import type { Recipe, RecipeCard } from "./types";

export type SearchArgs = {
  q?: string; category?: string; maxMinutes?: number; maxCalories?: number; diet?: string;
  without?: string[]; freeFrom?: string[]; sort?: string; limit?: number; offset?: number;
};

export async function searchRecipes(a: SearchArgs = {}): Promise<{ recipes: RecipeCard[]; total: number }> {
  const { data, error } = await db().rpc("search", {
    q: a.q ?? null, p_category: a.category ?? null, p_max_minutes: a.maxMinutes ?? null,
    p_max_calories: a.maxCalories ?? null, p_diet: a.diet ?? null, p_without: a.without ?? [],
    p_allergen_free: a.freeFrom ?? [], p_sort: a.sort ?? "best", p_limit: a.limit ?? 24, p_offset: a.offset ?? 0,
  });
  if (error) throw new Error(`Recipe search failed: ${error.message}`);
  const rows = (data ?? []) as (RecipeCard & { total: number })[];
  return { recipes: rows, total: rows[0]?.total ?? 0 };
}

export const getRecipe = cache(async (slug: string): Promise<Recipe | null> => {
  const { data, error } = await db().from("recipes").select("*").eq("slug", slug).eq("status", "published").maybeSingle();
  if (error) throw new Error(`Could not load the recipe: ${error.message}`);
  return data as Recipe | null;
});

export async function pantryOptions(): Promise<string[]> {
  const { data, error } = await db().rpc("pantry_options");
  if (error) throw new Error(`Could not load ingredients: ${error.message}`);
  return (data as { name: string }[]).map((d) => d.name);
}
