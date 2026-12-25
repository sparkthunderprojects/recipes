import { unstable_cache } from "next/cache";
import { db } from "./supabase";
import type { RecipeCard } from "./types";

/** Everyday names for the ingredient keys used in the database. */
const NAMES: Record<string, string> = {
  cilantro: "fresh coriander", "heavy cream": "double cream", "sour cream": "soured cream", zucchini: "courgette",
  eggplant: "aubergine", "green onion": "spring onion", "bell pepper": "pepper", pea: "peas", mussel: "mussels",
  scallop: "scallops", cornstarch: "cornflour", "canned tomatoes": "tinned tomatoes", "tomato paste": "tomato purée",
  "parmesan cheese": "parmesan", "bread crumbs": "breadcrumbs", yogurt: "yoghurt", "romaine": "cos lettuce",
};
export const everyday = (key: string) => NAMES[key] ?? key;

const COLUMNS = "id,slug,title,category,subcategory,total_minutes,servings,source_rating,avg_rating,review_count,image_url,diet,calories";

/** Recipes using the most ingredients that are in season in the UK this month. */
export const inSeason = unstable_cache(async (limit: number): Promise<{ recipes: RecipeCard[]; produce: string[] }> => {
  const month = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", month: "numeric" }).format(new Date()));
  const season = await db().from("season").select("ingredient_key,months").contains("months", [month]);
  // All-year produce says nothing about this month.
  const keys = (season.data ?? []).filter((s) => s.months.length < 12).map((s) => s.ingredient_key as string);
  if (!keys.length) return { recipes: [], produce: [] };
  const { data } = await db().from("recipes").select(`${COLUMNS},ingredient_keys`).eq("status", "published")
    .overlaps("ingredient_keys", keys).order("created_at", { ascending: false }).limit(500);
  const rows = (data ?? []) as unknown as (RecipeCard & { ingredient_keys: string[] })[];
  const score = (r: { ingredient_keys: string[] }) => r.ingredient_keys.filter((k) => keys.includes(k)).length;
  const best = rows.sort((a, b) => score(b) - score(a)).slice(0, limit);
  const produce = [...new Set(best.flatMap((r) => r.ingredient_keys.filter((k) => keys.includes(k))))].map(everyday);
  return { recipes: best, produce };
}, ["in-season"], { revalidate: 600 });
