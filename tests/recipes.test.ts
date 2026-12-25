import { planWeek, removeDinner, shopFactors, swapDinner, type PlanRecipe } from "../lib/planner.ts";
import { DEFAULT_PREFS } from "../lib/kitchen.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { detectAllergens, detectDiet, parseIngredient, splitIngredientString, toNumber } from "../lib/ingredients.ts";
import { formatNumber, showIngredient, showStep, stepParts } from "../lib/amounts.ts";
import { shoppingList } from "../lib/shopping.ts";
import { mergeKitchens, EMPTY } from "../lib/kitchen.ts";
import { understand } from "../lib/smartSearch.ts";
import { mostSimilar } from "../lib/similarity.ts";
import { goesWith, ingredientCounts } from "../lib/ingredientPages.ts";

test("splits joined ingredient text without breaking prep notes", () => {
  assert.deepEqual(
    splitIngredientString("2 pounds apples, peeled, cored and sliced, ½ cup sugar, salt to taste, 1 teaspoon salt, or to taste"),
    ["2 pounds apples, peeled, cored and sliced", "½ cup sugar", "salt to taste", "1 teaspoon salt, or to taste"],
  );
});

test("reads amounts, units and pack sizes", () => {
  assert.equal(toNumber("1 ½"), 1.5);
  const can = parseIngredient("1 (14 ounce) can coconut milk");
  assert.deepEqual([can.qty, can.unit, can.item, can.key], [1, "can", "(14 ounce) coconut milk", "coconut milk"]);
});

test("scales and converts", () => {
  const flour = parseIngredient("1 ½ cups all-purpose flour");
  assert.deepEqual(showIngredient(flour, 2), { amount: "3 cups", text: "all-purpose flour" });
  assert.equal(showIngredient(flour, 1, "metric").amount, "190 g");
  assert.equal(showIngredient(parseIngredient("1 egg"), 3).text, "eggs");
  assert.equal(formatNumber(2 / 3), "⅔");
  assert.equal(showStep("Heat to 350 degrees F (175 degrees C).", "metric"), "Heat to 175°C.");
  assert.equal(showStep("Heat oven to 400 degrees.", "metric"), "Heat oven to 205°C.");
});

test("finds timers", () => {
  const parts = stepParts("Bake 25 to 30 minutes, then rest 1 hour.");
  assert.deepEqual(parts.filter((p) => typeof p !== "string").map((p) => (p as { seconds: number }).seconds), [1500, 3600]);
});

test("does not mistake plant foods for dairy, or cheese for vegan", () => {
  const plant = ["1 cup coconut milk", "2 tablespoons peanut butter"].map(parseIngredient);
  assert.ok(!detectAllergens(plant).includes("dairy"));
  assert.deepEqual(detectDiet(plant, "Sauce"), ["vegetarian", "vegan"]);
  assert.deepEqual(detectDiet([parseIngredient("2 ounces gorgonzola")], "Salad"), ["vegetarian"]);
  assert.deepEqual(detectDiet([parseIngredient("2 cups chicken broth")], "Soup"), []);
});

test("adds up a shopping list across recipes", () => {
  const list = shoppingList([
    { slug: "a", title: "A", factor: 1, ingredients: [parseIngredient("2 tablespoons butter")] },
    { slug: "b", title: "B", factor: 2, ingredients: [parseIngredient("1 cup butter")] },
  ]);
  assert.deepEqual(list[0][1][0].amounts, ["2 ⅛ cups"]);
});

test("never asks you to buy part of an egg", () => {
  const [[, [egg]]] = shoppingList([{ slug: "a", title: "A", factor: 1.125, ingredients: [parseIngredient("1 egg white")] }]);
  assert.deepEqual(egg.amounts, ["2"]);
});

test("merging keeps both sides", () => {
  const m = mergeKitchens({ ...EMPTY, saved: ["a"] }, { ...EMPTY, saved: ["b"] });
  assert.deepEqual(m.saved, ["b", "a"]);
});

test("reads a search phrase into filters", () => {
  const a = understand("vegan dinner under 30 minutes");
  assert.deepEqual([a.diet, a.maxMinutes, a.q], ["vegan", 30, undefined]);
  const b = understand("quick fish with lemon");
  assert.deepEqual([b.category, b.maxMinutes, b.q], ["Seafood", 30, "lemon"]);
  const c = understand("nut-free dessert with no eggs in an hour");
  assert.deepEqual([c.freeFrom.sort(), c.category, c.maxMinutes, c.q], [["egg", "peanuts", "tree nuts"], "Desserts", 60, undefined]);
  const d = understand("chicken curry without onions");
  assert.deepEqual([d.q, d.without], ["chicken curry", ["onion"]]);
  assert.equal(understand("no fish").category, undefined);
});

test("similar recipes go by rare shared ingredients and keep puddings apart", () => {
  const r = (id: number, category: string, ingredient_keys: string[]) => ({ id, category, subcategory: null, ingredient_keys });
  const all = [
    r(1, "Seafood", ["salmon", "miso", "salt"]), r(2, "Seafood", ["salmon", "lemon"]),
    r(3, "Soups and stews", ["salt", "onion"]), r(4, "Desserts", ["miso", "salmon"]),
  ];
  assert.deepEqual(mostSimilar(all[0], all, 4), [2]);
});

test("ingredient pages count uses and pair what turns up together", () => {
  const all = [["leek", "potato", "salt"], ["leek", "potato", "water"], ["leek", "salt"], ["rice", "salt"]].map((ingredient_keys) => ({ ingredient_keys }));
  assert.deepEqual(ingredientCounts(all)[0], ["leek", 3]);
  assert.deepEqual(goesWith("leek", all), ["potato"]);
});

test("signing in keeps both cooking diaries", () => {
  const m = mergeKitchens({ ...EMPTY, cooked: { a: ["2026-12-02"] } }, { ...EMPTY, cooked: { a: ["2026-12-01"] } });
  assert.deepEqual(m.cooked.a, ["2026-12-01", "2026-12-02"]);
});

const planned = (slug: string, extra: Partial<PlanRecipe> = {}): PlanRecipe => ({
  slug, title: slug, category: "Main dishes", total_minutes: 30, servings: 4, diet: [], allergens: [], ingredient_keys: ["onion"], ...extra,
});
const week = Array.from({ length: 7 }, (_, i) => ({ iso: `d${i}`, weekend: i > 4 }));
const many = Array.from({ length: 20 }, (_, i) => planned(`r${i}`));

test("plan my week fills seven dinners and saves lunches, without repeating", () => {
  const plan = planWeek({}, week, many, DEFAULT_PREFS);
  const dinners = week.flatMap((d) => plan[d.iso].filter((m) => !m.meal));
  assert.equal(dinners.length, 7);
  assert.equal(new Set(dinners.map((m) => m.slug)).size, 7);
  assert.equal(week.flatMap((d) => plan[d.iso].filter((m) => m.leftover)).length, 3);
  const factors = shopFactors(plan, week, new Map(many.map((r) => [r.slug, r.servings])));
  assert.equal(factors.get(plan.d0[0].slug), 1); // two people, cooked double, recipe serves four
});

test("planning keeps meals added by hand and respects the choices", () => {
  const pool = [planned("fish", { allergens: ["fish"] }), planned("slow", { total_minutes: 200 }), ...many];
  const plan = planWeek({ d0: [{ slug: "mine", title: "mine" }] }, week, pool, { ...DEFAULT_PREFS, avoid: ["fish"] });
  assert.deepEqual(plan.d0.map((m) => m.slug), ["mine"]);
  const slugs = week.slice(0, 5).flatMap((d) => plan[d.iso].map((m) => m.slug));
  assert.ok(!slugs.includes("fish") && !slugs.includes("slow"));
});

test("swapping and removing a dinner takes its leftovers with it", () => {
  const plan = planWeek({}, week, many, DEFAULT_PREFS);
  const old = plan.d0[0].slug;
  const swapped = swapDinner(plan, week, "d0", old, many, DEFAULT_PREFS)!;
  assert.notEqual(swapped.d0[0].slug, old);
  assert.equal(swapped.d1.find((m) => m.leftover)?.slug, swapped.d0[0].slug);
  const removed = removeDinner(plan, week, "d0", old);
  assert.ok(!removed.d1.some((m) => m.leftover));
});

test("one week does not get two of the same sort of dish when there is a choice", () => {
  const pool = [planned("a", { title: "Mushroom Risotto" }), planned("b", { title: "Pea Risotto" }), ...many.slice(0, 7).map((r, i) => ({ ...r, title: `Dish ${i} kind${i}` }))];
  for (let n = 0; n < 20; n++) {
    const plan = planWeek({}, week, pool, { ...DEFAULT_PREFS, leftovers: false });
    assert.ok(week.filter((d) => /Risotto/.test(plan[d.iso][0].title)).length <= 1);
  }
});
