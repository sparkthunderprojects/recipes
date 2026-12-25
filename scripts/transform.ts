// Turns the two source CSV files into clean records. Usage:
//   node scripts/transform.ts recipes.csv test_recipes.csv out.json
import { readFileSync, writeFileSync } from "node:fs";
import { detectAllergens, detectDiet, parseIngredient, splitIngredientString } from "../lib/ingredients.ts";
import { estimateCalories, parseMinutes, parseNutrition, slugify } from "../lib/parse.ts";

function csv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

/** Reads the Python-style list of quoted strings used by the second file. */
function pyStrings(s: string): string[] {
  return [...s.matchAll(/'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"/g)].map((m) =>
    (m[1] ?? m[2]).replace(/\\(['"\\])/g, "$1").replace(/\\n/g, " "));
}

const CATEGORY: Record<string, string> = {
  Desserts: "Desserts", "Side Dish": "Sides", Salad: "Salads", "Drinks Recipes": "Drinks",
  "Appetizers and Snacks": "Appetizers and snacks", Bread: "Bread", "Quick Bread Recipes": "Bread",
  "Breakfast and Brunch": "Breakfast and brunch", "Main Dishes": "Main dishes", "Meat and Poultry": "Meat and poultry",
  "Soups, Stews and Chili Recipes": "Soups and stews", "Soup Recipes": "Soups and stews", Seafood: "Seafood",
  "Sauces and Condiments": "Sides", "Fruits and Vegetables": "Sides", "BBQ & Grilling": "Meat and poultry",
  Mexican: "World kitchen", Cuisine: "World kitchen",
};

function classify(path: string, title: string): [string, string | null] {
  const parts = path.split("/").filter(Boolean);
  const top = CATEGORY[parts[0]];
  const sub = parts[1]?.replace(/ Recipes$/, "") ?? null;
  if (top) return [top, sub];
  const t = title.toLowerCase();
  if (/soup|stew|chili|chowder/.test(t)) return ["Soups and stews", sub];
  if (/salad|slaw/.test(t)) return ["Salads", sub];
  if (/cake|cookie|pie\b|brownie|pudding/.test(t) && !/pot pie|shepherd|crab cake/.test(t)) return ["Desserts", sub];
  if (/shrimp|salmon|fish|crab|seafood/.test(t)) return ["Seafood", sub];
  if (/chicken|beef|pork|turkey|lamb|steak|meat|ribs/.test(t)) return ["Meat and poultry", sub];
  return ["Main dishes", sub];
}

const cleanYield = (y: string) =>
  y.replace(/^(\d+) to (\d+) - inch/, "$1 $2-inch").replace(/ - servings?$/, " servings").trim() || null;

const cleanSteps = (steps: string[]) =>
  steps.map((s) => s.replace(/\s+/g, " ").trim())
    // Drop photo credits and other stray one-line fragments.
    .filter((s) => s.length > 3 && !(s.length < 40 && !/[.!)]$/.test(s)));

const [, , mainFile, extraFile, outFile] = process.argv;
const slugs = new Set<string>();
const byUrl = new Map<string, any>();

function add(r: { title: string; url: string; path: string; timing: string; prep: string; cook: string; total: string;
  servings: string; yieldText: string; lines: string[]; steps: string[]; nutrition: string; rating: string; image: string }) {
  const url = r.url.replace(/\/$/, "");
  if (byUrl.has(url)) return;
  const title = r.title.replace(/\s+/g, " ").trim();
  let slug = slugify(title);
  for (let n = 2; slugs.has(slug); n++) slug = `${slugify(title)}-${n}`;
  const ingredients = r.lines.map(parseIngredient);
  const steps = cleanSteps(r.steps);
  if (!title || !ingredients.length || !steps.length) return;
  slugs.add(slug);
  const nutrition = parseNutrition(r.nutrition);
  const [category, subcategory] = classify(r.path, title);
  const extra = /Additional Time: ([^,]+)/.exec(r.timing)?.[1];
  const prep = parseMinutes(r.prep), cook = parseMinutes(r.cook), extraMin = parseMinutes(extra);
  byUrl.set(url, {
    slug, title, category, subcategory,
    prep_minutes: prep, cook_minutes: cook, extra_minutes: extraMin,
    total_minutes: parseMinutes(r.total) ?? ((prep ?? 0) + (cook ?? 0) + (extraMin ?? 0) || null),
    servings: Math.max(1, parseInt(r.servings, 10) || 4),
    yield_text: cleanYield(r.yieldText),
    ingredients, steps, nutrition,
    calories: estimateCalories(nutrition),
    diet: detectDiet(ingredients, title),
    allergens: detectAllergens(ingredients),
    ingredient_keys: [...new Set(ingredients.filter((i) => !i.optional).map((i) => i.key))],
    source_rating: r.rating ? Number(r.rating) : null,
    source_url: url,
    source_name: "Allrecipes",
    image_url: r.image || null,
  });
}

for (const r of csv(readFileSync(mainFile, "utf8"))) {
  add({ title: r.recipe_name, url: r.url, path: r.cuisine_path, timing: r.timing, prep: r.prep_time, cook: r.cook_time,
    total: r.total_time, servings: r.servings, yieldText: r.yield, lines: splitIngredientString(r.ingredients),
    steps: r.directions.split("\n"), nutrition: r.nutrition, rating: r.rating, image: r.img_src });
}
for (const r of csv(readFileSync(extraFile, "utf8"))) {
  const lines = [...r.Ingredients.matchAll(/\{[^{}]*\}/g)].map(([obj]) => {
    const get = (k: string) => new RegExp(`'${k}': (?:'((?:\\\\.|[^'\\\\])*)'|"((?:\\\\.|[^"\\\\])*)")`).exec(obj)?.slice(1).find((x) => x !== undefined) ?? "";
    return [get("quantity"), get("unit"), get("name")].filter(Boolean).join(" ").replace(/\\'/g, "'");
  });
  add({ title: r.Name, url: r.url, path: "", timing: `Additional Time: ${r["Additional Time"]}`, prep: r["Prep Time"],
    cook: r["Cook Time"], total: r["Total Time"], servings: r.Servings, yieldText: r.Yield, lines,
    steps: pyStrings(r.Directions), nutrition: "", rating: "", image: "" });
}

writeFileSync(outFile, JSON.stringify([...byUrl.values()]));
console.log(`${byUrl.size} recipes written to ${outFile}`);
