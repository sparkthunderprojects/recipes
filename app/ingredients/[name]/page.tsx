import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Grid } from "@/components/RecipeCard";
import { goesWith, ingredientCounts, ingredientSlug } from "@/lib/ingredientPages";
import { everyday } from "@/lib/season";
import { COLUMNS, profiles } from "@/lib/similar";
import { db } from "@/lib/supabase";
import type { RecipeCard } from "@/lib/types";

export const revalidate = 600;
export const generateStaticParams = () => [];
type Props = { params: Promise<{ name: string }> };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// Only ingredients that a published recipe uses have a page, so made-up addresses are a 404.
const find = cache(async (name: string) => {
  const all = await profiles();
  const found = ingredientCounts(all).find(([k]) => ingredientSlug(k) === encodeURIComponent(decodeURIComponent(name)));
  return found ? { key: found[0], total: found[1], all } : null;
});

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await find((await params).name);
  if (!found) return { title: "Ingredient not found" };
  const name = everyday(found.key);
  return {
    title: `${capital(name)} recipes`,
    description: `Recipes using ${name}, what goes well with it, what to use instead and when it is in season.`,
    alternates: { canonical: `/ingredients/${ingredientSlug(found.key)}` },
  };
}

export default async function Ingredient({ params }: Props) {
  const found = await find((await params).name);
  if (!found) notFound();
  const { key, total, all } = found;
  const [swaps, season, recipes] = await Promise.all([
    db().from("swaps").select("position,swap").eq("ingredient_key", key).order("position"),
    db().from("season").select("months").eq("ingredient_key", key).maybeSingle(),
    db().from("recipes").select(COLUMNS).eq("status", "published").contains("ingredient_keys", [key]).order("title").limit(48),
  ]);
  if (recipes.error) throw new Error(`Could not load recipes: ${recipes.error.message}`);
  const months: number[] = season.data?.months ?? [];
  const month = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", month: "numeric" }).format(new Date()));
  const friends = goesWith(key, all);
  return (
    <>
      <p className="crumbs"><Link href="/ingredients">Ingredients</Link></p>
      <h1>{capital(everyday(key))}</h1>
      <p className="lede">In {total} {total === 1 ? "recipe" : "recipes"} here.</p>
      {months.length > 0 && (
        <section>
          <h2>{months.length === 12 ? "In season all year" : months.includes(month) ? "In season now" : "Not in season this month"}</h2>
          {months.length < 12 && (
            <ol className="months">
              {MONTHS.map((m, i) => (
                <li key={m} className={months.includes(i + 1) ? "on" : ""} aria-current={i + 1 === month ? "date" : undefined}>
                  <abbr title={m}>{m.slice(0, 3)}</abbr><span className="sr">{months.includes(i + 1) ? "in season" : "out of season"}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="hint">A general guide for UK produce.</p>
        </section>
      )}
      {!!swaps.data?.length && (
        <section>
          <h2>Use instead</h2>
          <ul>{swaps.data.map((s) => <li key={s.position}>{s.swap}</li>)}</ul>
          <p className="hint">A swap can change the allergens in a dish, so check your packets.</p>
        </section>
      )}
      {friends.length > 0 && (
        <section>
          <h2>Often cooked with</h2>
          <ul className="chips">{friends.map((k) => <li key={k}><Link href={`/ingredients/${ingredientSlug(k)}`}>{everyday(k)}</Link></li>)}</ul>
        </section>
      )}
      <section>
        <h2>Recipes with {everyday(key)}</h2>
        <Grid recipes={(recipes.data ?? []) as RecipeCard[]} />
        {total > 48 && <p><Link className="link" href={`/recipes?q=${encodeURIComponent(key)}`}>Search for more</Link></p>}
      </section>
    </>
  );
}
