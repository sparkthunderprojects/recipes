import type { Metadata } from "next";
import Link from "next/link";
import { FilterDrawer } from "@/components/FilterDrawer";
import { cookies } from "next/headers";
import { Results, type ResultView } from "@/components/Results";
import { ALLERGEN_NAMES, CATEGORIES } from "@/lib/config";
import { descriptions, searchRecipes } from "@/lib/data";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const many = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const PER_PAGE = 24;

export async function generateMetadata({ searchParams }: { searchParams: Promise<Params> }): Promise<Metadata> {
  const p = await searchParams;
  const category = one(p.category), q = one(p.q);
  const title = q ? `${q} recipes` : category ? `${category} recipes` : "All recipes";
  return { title, alternates: { canonical: category && !q ? `/recipes?category=${encodeURIComponent(category)}` : "/recipes" } };
}

export default async function Recipes({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const q = one(p.q), category = one(p.category), time = Number(one(p.time)) || undefined, cal = Number(one(p.cal)) || undefined;
  const diet = one(p.diet), sort = one(p.sort) ?? "best", without = one(p.without) ?? "", free = many(p.free);
  const page = Math.max(1, Math.floor(Number(one(p.page))) || 1);
  const { recipes, total } = await searchRecipes({
    q, category, maxMinutes: time, maxCalories: cal, diet, sort, freeFrom: free,
    without: without.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
    limit: PER_PAGE, offset: (page - 1) * PER_PAGE,
  });
  const about = await descriptions(recipes.map((r) => r.slug));
  const view: ResultView = (await cookies()).get("rv-results")?.value === "grid" ? "grid" : "list";
  const pages = Math.ceil(total / PER_PAGE);
  const href = (n: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(p)) for (const x of many(v)) if (x && k !== "page") u.append(k, x);
    if (n > 1) u.set("page", String(n));
    return `/recipes?${u}`;
  };
  const applied = [category, time, cal, diet, without].filter(Boolean).length + free.length;

  return (
    <>
      <h1>{q ? `Results for “${q}”` : category ?? "All recipes"}</h1>
      <p className="hint">{total} {total === 1 ? "recipe" : "recipes"}</p>
      <div>
          <Results recipes={recipes.map((r) => ({ ...r, description: about[r.slug] ?? null }))} initialView={view} filters={
      <FilterDrawer count={applied}>
          <form action="/recipes" className="form" key={href(1)}>
            <label>Search<input type="search" name="q" defaultValue={q} /></label>
            <label>Course
              <select name="category" defaultValue={category ?? ""}>
                <option value="">Any</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label>Ready in
              <select name="time" defaultValue={time ?? ""}>
                <option value="">Any time</option><option value="15">15 minutes</option><option value="30">30 minutes</option>
                <option value="60">1 hour</option><option value="120">2 hours</option>
              </select>
            </label>
            <label>Calories per serving
              <select name="cal" defaultValue={cal ?? ""}>
                <option value="">Any</option><option value="200">Under 200</option><option value="400">Under 400</option><option value="600">Under 600</option>
              </select>
            </label>
            <label>Diet
              <select name="diet" defaultValue={diet ?? ""}>
                <option value="">Any</option><option value="vegetarian">Vegetarian</option><option value="vegan">Vegan</option>
              </select>
            </label>
            <label>Without these ingredients<input name="without" defaultValue={without} placeholder="onion, banana" /></label>
            <fieldset>
              <legend>Hide recipes containing</legend>
              {ALLERGEN_NAMES.map((a) => <label key={a} className="check"><input type="checkbox" name="free" value={a} defaultChecked={free.includes(a)} />{a}</label>)}
            </fieldset>
            <label>Sort by
              <select name="sort" defaultValue={sort}>
                <option value="best">Best match and rating</option><option value="quick">Quickest</option>
                <option value="light">Fewest calories</option><option value="new">Newest</option>
              </select>
            </label>
            <button className="btn">Show recipes</button>
            <Link href="/recipes" className="link">Reset</Link>
          </form>
      </FilterDrawer>
        } />
          {!recipes.length && <p>Nothing matches all of that. <Link className="link" href="/recipes">Clear the filters</Link> or try fewer words.</p>}
          {pages > 1 && (
            <nav className="pager" aria-label="Pages">
              {page > 1 && <Link className="btn ghost" href={href(page - 1)}>Previous</Link>}
              <span>Page {page} of {pages}</span>
              {page < pages && <Link className="btn ghost" href={href(page + 1)}>Next</Link>}
            </nav>
          )}
      </div>
    </>
  );
}
