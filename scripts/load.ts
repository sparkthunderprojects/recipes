// Loads transformed recipes, holding back the ones the audit flagged. Existing slugs are left alone.
//   SUPABASE_SERVICE_ROLE_KEY=... node scripts/load.ts recipes.json incomplete.json
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!key) throw new Error("Set SUPABASE_SERVICE_ROLE_KEY (never commit it).");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://cxfrktbatcclkkixvqjq.supabase.co";
const db = createClient(url, key, { db: { schema: "recipes" } });

const [, , recipesFile, heldFile] = process.argv;
const held = new Map<string, string>(
  (JSON.parse(readFileSync(heldFile, "utf8")) as { slug: string; missing: string[] }[])
    .map((h) => [h.slug, `Ingredient list looks incomplete. The method also uses: ${h.missing.join(", ")}`]),
);
const rows = JSON.parse(readFileSync(recipesFile, "utf8")).map((r: { slug: string }) => ({
  ...r, status: held.has(r.slug) ? "pending" : "published", review_note: held.get(r.slug) ?? null,
}));
for (let i = 0; i < rows.length; i += 100) {
  const { error } = await db.from("recipes").upsert(rows.slice(i, i + 100), { onConflict: "slug", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}
console.log(`Processed ${rows.length} recipes`);
