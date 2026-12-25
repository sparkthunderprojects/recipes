// Turns a phrase such as "vegan soup under 30 minutes" into search filters. Plain rules, no AI service.
export type Understood = {
  q?: string; category?: string; maxMinutes?: number; diet?: "vegan" | "vegetarian";
  without: string[]; freeFrom: string[]; tags: string[];
};

const COURSES: [RegExp, string][] = [
  [/\b(soups?|stews?)\b/, "Soups and stews"], [/\b(desserts?|puddings?)\b/, "Desserts"], [/\b(breakfast|brunch)\b/, "Breakfast and brunch"],
  [/\bsalads?\b/, "Salads"], [/\b(seafood|fish)\b(?! sauce)/, "Seafood"], [/\b(drinks?|smoothies?)\b/, "Drinks"],
];
const ALLERGIES: [string, string[]][] = [
  ["dairy", ["dairy"]], ["egg", ["egg"]], ["gluten", ["gluten"]], ["nut", ["tree nuts", "peanuts"]], ["peanut", ["peanuts"]],
  ["soy", ["soy"]], ["fish", ["fish"]], ["shellfish", ["shellfish"]], ["sesame", ["sesame"]],
];
const FILLER = new Set(("a an the with and or for me i we want need some something anything recipe recipes dish food dinner lunch supper meal " +
  "tonight today make cook using have has got that is my please show give find in of to easy ready").split(" "));

const singular = (w: string) => w.replace(/(tomato|potato)es$/, "$1").replace(/ies$/, "y").replace(/([^s])s$/, "$1");

export function understand(phrase: string): Understood {
  let t = ` ${phrase.toLowerCase().slice(0, 100).replace(/[’']/g, "").replace(/-/g, " ")} `;
  const out: Understood = { without: [], freeFrom: [], tags: [] };
  const take = (re: RegExp) => { const m = re.exec(t); if (m) t = t.replace(m[0], " "); return m; };

  const time = take(/\b(?:under|in|within|less than)?\s*(\d+|an?|one|half an?)\s*(hours?|hrs?|minutes?|mins?)\b/);
  const bare = time ? null : take(/\b(?:under|within|less than)\s+(\d+)\b/);
  if (time) {
    const n = /^half/.test(time[1]) ? 0.5 : Number(time[1]) || 1;
    out.maxMinutes = Math.round(n * (time[2].startsWith("h") ? 60 : 1));
  } else if (bare) out.maxMinutes = Number(bare[1]);
  if (take(/\b(quick|fast|speedy)\b/)) out.maxMinutes ??= 30;
  if (out.maxMinutes) out.tags.push(`${out.maxMinutes} minutes or less`);

  // Allergies and exclusions come first, so "no fish" is never read as a wish for fish.
  for (const [word, names] of ALLERGIES) {
    if (take(new RegExp(`\\b(?:no|without)\\s+${word}s?\\b|\\b${word}s?\\s+free\\b`))) {
      out.freeFrom.push(...names.filter((n) => !out.freeFrom.includes(n)));
      out.tags.push(`No ${word}${word === "nut" ? "s" : ""}`);
    }
  }
  if (take(/\b(vegan|plant based)\b/)) { out.diet = "vegan"; out.tags.push("Vegan"); }
  else if (take(/\b(vegetarian|veggie|meat free|meatless|no meat|without meat)\b/)) { out.diet = "vegetarian"; out.tags.push("Vegetarian"); }
  let left: RegExpExecArray | null;
  while ((left = take(/\b(?:no|without)\s+([a-z]+)/))) {
    out.without.push(singular(left[1]));
    out.tags.push(`Without ${left[1]}`);
  }
  for (const [re, category] of COURSES) {
    if (take(re)) { out.category = category; out.tags.push(category); break; }
  }
  const words = t.split(/[^a-z0-9]+/).filter((w) => w && !FILLER.has(w));
  if (words.length) out.q = words.join(" ");
  return out;
}

/** The same filters as an address on the all-recipes page. */
export function recipesHref(u: Understood): string {
  const p = new URLSearchParams();
  if (u.q) p.set("q", u.q);
  if (u.category) p.set("category", u.category);
  if (u.maxMinutes) p.set("time", String(u.maxMinutes));
  if (u.diet) p.set("diet", u.diet);
  if (u.without.length) p.set("without", u.without.join(","));
  u.freeFrom.forEach((a) => p.append("free", a));
  return `/recipes?${p}`;
}
