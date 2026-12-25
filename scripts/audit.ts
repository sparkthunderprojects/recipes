// Finds recipes whose method uses foods that the ingredient list never mentions.
//   node scripts/audit.ts recipes.json incomplete.json
import { readFileSync, writeFileSync } from "node:fs";
import { FOODS, STAPLES } from "../lib/foods.ts";

// Words that appear in methods without meaning "add this ingredient".
const AMBIGUOUS = new Set(["roll", "clove", "bread", "cream", "juice", "pepper", "seasoning", "syrup", "extract", "cookie",
  "biscuit", "bun", "date", "tea", "soda", "cheese", "dressing", "pie crust", "cracker", "olive", "jelly", "preserves",
  "caramel", "pea", "bean", "squash", "chocolate", "whipped cream", "fish", "ginger", "sage", "mint", "gin", "rum"]);
const [, , inFile, outFile] = process.argv;
const out: { slug: string; title: string; missing: string[] }[] = [];

for (const r of JSON.parse(readFileSync(inFile, "utf8"))) {
  const listed = r.ingredients.map((i: { raw: string }) => i.raw.toLowerCase()).join(" | ");
  const method = r.steps.join(" ").toLowerCase()
    .replace(/(serve|garnish|top|enjoy)[^.]*\./g, " ")
    .replace(/\b(peanut|apple|almond) butter\b|\bpie dough\b/g, " ");
  const missing = new Set<string>();
  let rest = method;
  for (const f of FOODS) {
    if (!f.re.test(rest)) continue;
    rest = rest.replace(new RegExp(f.re.source, "g"), "$1 ");
    if (STAPLES.has(f.key) || AMBIGUOUS.has(f.key)) continue;
    const known = FOODS.filter((x) => x.key === f.key).some((x) => x.re.test(listed));
    const related = f.key.split(" ").some((w) => listed.includes(w.slice(0, 5)));
    if (!known && !related) missing.add(f.key);
  }
  const titled = FOODS.filter((f) => ["mascarpone cheese", "cream cheese", "frangipane", "meringue", "chocolate"].includes(f.key))
    .some((f) => f.re.test(r.title.toLowerCase()) && !f.re.test(listed) && !/cocoa|frosting|cake mix|pudding/.test(listed));
  if (missing.size >= 3 || (titled && missing.size >= 1) || (r.ingredients.length <= 4 && missing.size >= 2)) {
    out.push({ slug: r.slug, title: r.title, missing: [...missing] });
  }
}
writeFileSync(outFile, JSON.stringify(out));
console.log(`${out.length} recipes look incomplete`);
