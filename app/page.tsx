import Link from "next/link";
import { HomeSearch } from "@/components/HomeSearch";
import { PantryMatcher } from "@/components/PantryMatcher";
import { Grid } from "@/components/RecipeCard";
import { CATEGORIES } from "@/lib/config";
import { pantryOptions, searchRecipes } from "@/lib/data";
import { inSeason } from "@/lib/season";

export const revalidate = 600;
export const metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [options, latest, season] = await Promise.all([pantryOptions(), searchRecipes({ sort: "new", limit: 12 }), inSeason(8)]);
  return (
    <HomeSearch ingredients={options}>
      <section>
        <h2>On the table this week</h2>
        <Grid recipes={latest.recipes} />
        <p><Link className="link" href="/recipes">All {latest.total} recipes</Link></p>
      </section>
      {season.recipes.length > 0 && (
        <section>
          <h2>In season now</h2>
          <p className="lede">Making the most of {new Intl.ListFormat("en-GB").format(season.produce)}.</p>
          <Grid recipes={season.recipes} />
        </section>
      )}
      <section className="hero">
        <h2>What’s in your kitchen?</h2>
        <p className="lede">Tell us what you have. We’ll show what you can cook, and exactly what you’d need to buy for the rest.</p>
        <PantryMatcher options={options} limit={4} compact />
      </section>
      <section>
        <h2>Browse by course</h2>
        <p><Link className="link" href="/ingredients">Or start from an ingredient</Link></p>
        <ul className="categories">
          {CATEGORIES.map((c) => <li key={c}><Link href={`/recipes?category=${encodeURIComponent(c)}`}>{c}</Link></li>)}
        </ul>
      </section>
    </HomeSearch>
  );
}
