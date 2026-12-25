export const SITE = {
  name: "The Recipeverse",
  tagline: "Cook from what you have",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://therecipeverse.com",
};
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://cxfrktbatcclkkixvqjq.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? "sb_publishable_eAW9oIVfm7NkpE8ZJd9mGA_rOYJw-T5";
export const SHOW_IMPORTED_PHOTOS = process.env.NEXT_PUBLIC_IMPORTED_PHOTOS !== "off";

export const CATEGORIES = [
  "Main dishes", "Meat and poultry", "Seafood", "Soups and stews", "Salads", "Sides", "World kitchen",
  "Breakfast and brunch", "Bread", "Appetizers and snacks", "Desserts", "Drinks",
];
export const ALLERGEN_NAMES = ["dairy", "egg", "gluten", "tree nuts", "peanuts", "soy", "fish", "shellfish", "sesame"];
