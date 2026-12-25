import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Grid } from "@/components/RecipeCard";
import { RecipeView } from "@/components/RecipeView";
import { Reviews } from "@/components/Reviews";
import { SITE } from "@/lib/config";
import { getRecipe } from "@/lib/data";
import { similarRecipes } from "@/lib/similar";
import { hasPage, ingredientSlug } from "@/lib/ingredientPages";
import { everyday } from "@/lib/season";
import { swapsFor } from "@/lib/swaps";
import type { Recipe } from "@/lib/types";

export const revalidate = 300;
export const generateStaticParams = () => [];
type Props = { params: Promise<{ slug: string }> };

function summary(r: Recipe) {
  if (r.description) return r.description;
  const main = r.ingredient_keys.filter((k) => !["salt", "water", "black pepper"].includes(k)).slice(0, 4).join(", ");
  return `${r.title}: ${main}. Serves ${r.servings}${r.total_minutes ? `, ready in ${r.total_minutes} minutes` : ""}.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await getRecipe((await params).slug);
  if (!r) return { title: "Recipe not found" };
  return {
    title: r.title,
    description: summary(r),
    alternates: { canonical: `/recipes/${r.slug}` },
    openGraph: { title: r.title, description: summary(r), images: r.image_url ? [r.image_url] : [] },
  };
}

const iso = (m: number | null) => (m ? `PT${m}M` : undefined);

function jsonLd(r: Recipe) {
  return {
    "@context": "https://schema.org", "@type": "Recipe",
    name: r.title, description: summary(r), url: `${SITE.url}/recipes/${r.slug}`,
    image: r.image_url ? [r.image_url] : undefined,
    author: { "@type": r.author_name ? "Person" : "Organization", name: r.author_name ?? r.source_name ?? SITE.name },
    recipeCategory: r.category, recipeYield: r.yield_text ?? `${r.servings} servings`,
    prepTime: iso(r.prep_minutes), cookTime: iso(r.cook_minutes), totalTime: iso(r.total_minutes),
    recipeIngredient: r.ingredients.map((i) => i.raw),
    recipeInstructions: r.steps.map((text) => ({ "@type": "HowToStep", text })),
    nutrition: r.calories ? { "@type": "NutritionInformation", calories: `${r.calories} calories` } : undefined,
    // Only ratings left on this site are claimed to search engines.
    aggregateRating: r.review_count ? { "@type": "AggregateRating", ratingValue: r.avg_rating, reviewCount: r.review_count } : undefined,
  };
}

export default async function RecipePage({ params }: Props) {
  const r = await getRecipe((await params).slug);
  if (!r) notFound();
  const similar = await similarRecipes(r);
  const swaps = await swapsFor(r.ingredients);
  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(r)).replace(/</g, "\\u003c") }} />
      <RecipeView key={r.slug} recipe={r} />
      {swaps.length > 0 && (
        <section className="swaps" aria-labelledby="swaps">
          <h2 id="swaps">Missing something?</h2>
          <dl>{swaps.map((s) => <div key={s.name}><dt>{s.name}</dt>{s.swaps.map((t) => <dd key={t}>{t}</dd>)}</div>)}</dl>
          <p className="hint">A swap can change the allergens, the diet labels and the figures on this page, so check your packets.</p>
        </section>
      )}
      <section aria-labelledby="about">
        <h2 id="about">About the ingredients</h2>
        <ul className="chips">{r.ingredient_keys.filter(hasPage).map((k) => <li key={k}><Link href={`/ingredients/${ingredientSlug(k)}`}>{everyday(k)}</Link></li>)}</ul>
      </section>
      <section className="nutrition" aria-labelledby="nut">
        <h2 id="nut">Nutrition per serving</h2>
        {r.nutrition.length ? (
          <>
            <p className="kcal"><b>{r.calories}</b> calories, estimated</p>
            <ul>{r.nutrition.map((n) => <li key={n.name}><span>{n.name}</span><b>{n.amount}{n.unit}</b></li>)}</ul>
            <p className="hint">Worked out from the ingredients using McCance and Widdowson’s food composition tables, which contain public sector information licensed under the <a className="link" href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">Open Government Licence v3.0</a>. Optional extras and salt added to taste are not counted.</p>
          </>
        ) : <p className="hint">No nutrition figures for this one.</p>}
        <p className="hint">
          {r.allergens.length ? `Contains, as far as we can tell: ${r.allergens.join(", ")}. ` : "No common allergens detected. "}
          This is read from the ingredient text, so check your packets.
        </p>
      </section>
      <Reviews recipeId={r.id} />
      {similar.length > 0 && <section><h2>Similar recipes</h2><Grid recipes={similar} /></section>}
      {r.source_url && <p className="hint source">Recipe from <a className="link" href={r.source_url} rel="nofollow noopener" target="_blank">{r.source_name}</a>.</p>}
      {r.author_name && <p className="hint source">Shared by {r.author_name}.</p>}
    </article>
  );
}
