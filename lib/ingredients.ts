import { FOODS } from "./foods.ts";
import type { Ingredient } from "./types.ts";

const GLYPHS: Record<string, number> = {
  "½": 0.5, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 0.25, "¾": 0.75, "⅕": 0.2, "⅖": 0.4, "⅗": 0.6, "⅘": 0.8,
  "⅙": 1 / 6, "⅚": 5 / 6, "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875,
};
const G = Object.keys(GLYPHS).join("");
const NUM = `(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d*\\.\\d+|\\d+\\s*[${G}]|\\d+|[${G}])`;
const AMOUNT = new RegExp(`^(${NUM})(?:\\s*(?:to|-|–)\\s*(${NUM}))?(?![\\d\\w%-])\\s*`);

export function toNumber(s: string): number {
  return s
    .trim()
    .replace(new RegExp(`(\\d)([${G}])`), "$1 $2")
    .split(/\s+/)
    .reduce((sum, part) => {
      if (part in GLYPHS) return sum + GLYPHS[part];
      const [a, b] = part.split("/");
      return sum + (b ? Number(a) / Number(b) : Number(a));
    }, 0);
}

const UNITS: Record<string, string> = {
  cup: "cup", cups: "cup", tablespoon: "tablespoon", tablespoons: "tablespoon", tbsp: "tablespoon",
  teaspoon: "teaspoon", teaspoons: "teaspoon", tsp: "teaspoon", pound: "pound", pounds: "pound", lb: "pound", lbs: "pound",
  ounce: "ounce", ounces: "ounce", oz: "ounce", "fluid ounce": "fluid ounce", "fluid ounces": "fluid ounce",
  "fl oz": "fluid ounce", pint: "pint", pints: "pint", quart: "quart", quarts: "quart", gallon: "gallon", gallons: "gallon",
  liter: "liter", liters: "liter", litre: "liter", litres: "liter", rasher: "rasher", rashers: "rasher", milliliter: "ml", milliliters: "ml", ml: "ml", gram: "g", grams: "g", g: "g",
  kilogram: "kg", kg: "kg", pinch: "pinch", pinches: "pinch", dash: "dash", dashes: "dash", clove: "clove", cloves: "clove",
  can: "can", cans: "can", package: "package", packages: "package", packet: "packet", packets: "packet",
  envelope: "envelope", envelopes: "envelope", container: "container", containers: "container", jar: "jar", jars: "jar",
  bottle: "bottle", bottles: "bottle", bag: "bag", bags: "bag", slice: "slice", slices: "slice", sprig: "sprig",
  sprigs: "sprig", stalk: "stalk", stalks: "stalk", head: "head", heads: "head", bunch: "bunch", bunches: "bunch",
  sheet: "sheet", sheets: "sheet", scoop: "scoop", scoops: "scoop", jigger: "jigger", jiggers: "jigger",
  drop: "drop", drops: "drop", cube: "cube", cubes: "cube", ear: "ear", ears: "ear", stick: "stick", sticks: "stick",
};

/** Split at commas that are not inside brackets. */
function commaSplit(s: string): string[] {
  const out: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")") depth = Math.max(0, depth - 1);
    else if (s[i] === "," && depth === 0 && s[i + 1] === " ") {
      out.push(s.slice(start, i));
      start = i + 2;
    }
  }
  out.push(s.slice(start));
  return out.map((p) => p.trim()).filter(Boolean);
}

/**
 * The source data joins ingredients with commas, and ingredients contain commas too
 * ("apples, peeled, cored"). A new line starts at an amount, or at an amount-free
 * ingredient such as "salt to taste".
 */
export function splitIngredientString(s: string): string[] {
  const lines: string[] = [];
  for (const part of commaSplit(s)) {
    const amount = AMOUNT.exec(part);
    const startsAmount = !!amount && !/^[\s-]*inch/.test(part.slice(amount[0].length));
    const freeStanding =
      /(to taste|as needed|for (deep[- ])?frying|for garnish|for dusting|for brushing|for serving|for greasing|cooking spray)/i.test(part) &&
      !/^(or|plus|and|as|to|divided|for|more)\b/i.test(part) &&
      findFood(part) !== null;
    if (!lines.length || startsAmount || freeStanding) lines.push(part);
    else lines[lines.length - 1] += `, ${part}`;
  }
  return lines;
}

function findFood(text: string) {
  const t = text.toLowerCase().replace(/\([^)]*\)/g, " ");
  // Prefer the food named before the first comma or dash: "butter, plus oil for the pan".
  const head = t.split(/,| - /)[0];
  return FOODS.find((f) => f.re.test(head)) ?? FOODS.find((f) => f.re.test(t)) ?? null;
}

export function parseIngredient(line: string): Ingredient {
  const raw = line.replace(/\s+/g, " ").replace(/^\d+ cups? (?=Optional:)/i, "").trim();
  let rest = raw;
  const optional = /optional/i.test(rest);
  rest = rest.replace(/^Optional:\s*/i, "");

  let qty: number | null = null, qtyMax: number | null = null, unit: string | null = null;
  const m = AMOUNT.exec(rest);
  if (m) {
    qty = toNumber(m[1]);
    qtyMax = m[2] ? toNumber(m[2]) : null;
    rest = rest.slice(m[0].length);
  }
  // Pack sizes such as "(8 ounce)" sit between the count and the unit and must not scale.
  const pack = /^\([^)]*\)\s*/.exec(rest)?.[0] ?? "";
  const afterPack = rest.slice(pack.length);
  const u = /^(fluid ounces?|fl oz|[a-z]+)\b\.?\s*/i.exec(afterPack);
  if (u && UNITS[u[1].toLowerCase()]) {
    unit = UNITS[u[1].toLowerCase()];
    rest = (pack + afterPack.slice(u[0].length)).trim();
  }

  const food = findFood(rest || raw);
  const fallback = rest.toLowerCase().replace(/\([^)]*\)/g, "").split(/,| - /)[0].trim();
  return {
    raw,
    qty,
    qtyMax,
    unit,
    item: rest || raw,
    key: food?.key ?? (fallback || raw.toLowerCase()),
    aisle: food?.aisle ?? "Other",
    optional,
  };
}

// Phrases that contain a trigger word without containing the food it usually means.
const PLANT_SAFE = /\b(peanut|almond|apple|cocoa|cashew|sunflower) butter\b|\b(coconut|almond|soy|oat|rice) (milk|cream)\b|\bcream of (coconut|tartar)\b|\bbutter(nut|scotch)\b|\beggplant\b|\bvegetable (broth|stock)\b|\bbutter lettuce\b|\bcream sherry\b|\bbutter beans?\b|\boyster mushrooms?\b|\b(soy|soya|coconut) yogh?urts?\b|\boat drink\b|\bginger ale\b/g;

const ALLERGENS: [string, RegExp][] = [
  ["dairy", /\b(milk|buttermilk|butter|cream|cheese|yogurt|yoghurt|ghee|half[- ]and[- ]half|whey|ice cream|whipped topping|custard|caramel|parmesan|pecorino|kefalotyri|paneer|halloumi|mozzarella|cheddar|feta|ricotta|mascarpone|gorgonzola|gruy[eè]re|provolone|brie|gouda|romano|colby|monterey jack|pepper[- ]?jack|queso|cotija|velveeta|irish cream|gelato|(?<!black )pudding|camembert|roquefort|stilton|emmental|taleggio|manchego|cr[eè]me fra[iî]che)(?![a-z])/],
  ["egg", /\b(eggs?|egg whites?|egg yolks?|mayonnaise|meringue|eggnog)\b/],
  ["gluten", /\b(all-purpose flour|flour|wheat|bread|pasta|spaghetti|macaroni|(?<!rice )(?<!glass )noodles?|couscous|lasagne|pitta|pita|pancakes|hoisin|doubanjiang|stout|guinness|pizza dough|sourdough|orzo|panko|linguine|fettuccine|penne|gnocchi|barley|rye|crackers?|cookies?|cake mix|pie crusts?|pie shells?|pastry|phyllo|biscuits?|tortillas?|beer|soy sauce|breadcrumbs|croutons|ladyfingers?|pound cake|crumpets?|ale|spelt|bulgur|semolina|black pudding|rigatoni|fusilli|tagliatelle|baguettes?|flatbreads?|buns?|naan|focaccia|ciabatta|brioche|scones?)\b/],
  ["tree nuts", /\b(almonds?|walnuts?|pecans?|cashews?|pistachios?|hazelnuts?|macadamia|pine nuts?|amaretto|praline|marzipan)\b/],
  ["peanuts", /\bpeanuts?\b/],
  ["soy", /\b(soy|tofu|edamame|miso|tempeh|hoisin|doubanjiang)\b/],
  ["fish", /\b(fish|salmon|tuna|cod|haddock|halibut|tilapia|anchov\w+|worcestershire|mackerel|trout|sea bass|sea bream|sardines?|pollock|hake|monkfish|swordfish|kippers?|gurnard|mullet|plaice)\b/],
  ["shellfish", /\b(shrimps?|prawns?|crab\w*|lobster|scallops?|clams?|mussels?|oysters?)\b/],
  ["sesame", /\b(sesame|tahini)\b/],
];

const MEAT = /\b(chicken|turkey|duck|beef|steak|pork|bacon|ham|sausages?|prosciutto|pepperoni|salami|lamb|veal|venison|meat|meatballs?|lard|gelatine?|jell-o|marshmallows?|rabbit|pheasant|falukorv|mackerel|trout|sea bass|sea bream|sardines?|pollock|hake|monkfish|swordfish|kippers?|gurnard|mullet|plaice|black pudding|gammon|goose|oxtail|shrimps|fish|salmon|tuna|cod|halibut|tilapia|anchov\w+|worcestershire|shrimp|prawns?|crab\w*|lobster|scallops?|clams?|mussels?|oysters?|suet|chorizo|brisket|ribs|bouillon|consomm[eé]|pancetta|guanciale|lardons|haddock|clamato)\b/;

const plain = (lines: Ingredient[]) => lines.map((i) => i.raw.toLowerCase().replace(PLANT_SAFE, " ")).join(" | ");

export function detectAllergens(lines: Ingredient[]): string[] {
  const full = lines.map((i) => i.raw.toLowerCase()).join(" | ");
  const safe = plain(lines);
  return ALLERGENS.filter(([name, re]) => {
    if (name === "tree nuts") return re.test(full);
    if (name === "soy" || name === "peanuts") return re.test(full);
    return re.test(safe);
  }).map(([name]) => name);
}

export function detectDiet(lines: Ingredient[], title: string): string[] {
  const text = `${plain(lines)} | ${title.toLowerCase().replace(PLANT_SAFE, " ")}`;
  if (MEAT.test(text)) return [];
  const a = detectAllergens(lines);
  // Packaged foods that often hide dairy, egg or lard are never labelled vegan.
  const processed = /\b(chocolate|frosting|icing|cake mix|pudding|cookies?|crackers?|pie crusts?|pie shells?|pastry|biscuits?|bread|rolls?|buns?|croutons|dressing|pesto|candy|candies|sprinkles|sherbet)\b/.test(text);
  const animal = processed || a.includes("dairy") || a.includes("egg") || /\bhoney\b|\bchocolate chips?\b/.test(text);
  return animal ? ["vegetarian"] : ["vegetarian", "vegan"];
}
