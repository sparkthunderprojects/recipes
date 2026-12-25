export type Ingredient = {
  raw: string;
  qty: number | null;
  qtyMax: number | null;
  unit: string | null;
  /** Everything after the amount and unit, e.g. "butter, softened" */
  item: string;
  /** Canonical food name used for matching, e.g. "butter" */
  key: string;
  aisle: string;
  optional: boolean;
};

export type Nutrient = { name: string; amount: number; unit: string; dv: number | null };

export type RecipeCard = {
  id: number;
  slug: string;
  title: string;
  category: string;
  subcategory: string | null;
  total_minutes: number | null;
  servings: number;
  source_rating: number | null;
  avg_rating: number | null;
  review_count: number;
  image_url: string | null;
  diet: string[];
  calories: number | null;
};

export type Recipe = RecipeCard & {
  prep_minutes: number | null;
  cook_minutes: number | null;
  extra_minutes: number | null;
  description: string | null;
  yield_text: string | null;
  ingredients: Ingredient[];
  steps: string[];
  nutrition: Nutrient[];
  allergens: string[];
  ingredient_keys: string[];
  source_url: string | null;
  source_name: string | null;
  author_name: string | null;
  created_at: string;
};
