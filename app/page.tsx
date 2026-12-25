import Link from "next/link";
import { PantryMatcher } from "@/components/PantryMatcher";
import { Grid } from "@/components/RecipeCard";
import { CATEGORIES } from "@/lib/config";
import { pantryOptions, searchRecipes } from "@/lib/data";

export const revalidate = 600;
export const metadata = { alternates: { canonical: "/" } };

// What the month calls for: [heading, search term]
const SEASON: [string, string][] = [
  ["Warm up in January", "soup"], ["Baking for February", "chocolate"], ["First of spring", "lemon"], ["Spring table", "strawberry"],
  ["Bright May cooking", "salad"], ["June fruit", "peach"], ["Keep cool in July", "watermelon"], ["High summer", "mango"],
  ["Early autumn", "apple"], ["Pumpkin weather", "pumpkin"], ["Persimmon and pear season", "pear"], ["On the Christmas table", "cranberry"],
];

export default async function Home() {
  const [heading, term] = SEASON[new Date().getMonth()];
  const [options, season, quick, dinner] = await Promise.all([
    pantryOptions(),
    searchRecipes({ q: term, limit: 8 }),
    searchRecipes({ maxMinutes: 30, limit: 8 }),
    searchRecipes({ category: "Main dishes", limit: 4 }),
  ]);
  return (
    <>
      <section className="hero">
        <h1>What’s in your kitchen?</h1>
        <p className="lede">Tell us what you have. We’ll show what you can cook, and exactly what you’d need to buy for the rest.</p>
        <PantryMatcher options={options} limit={4} compact />
      </section>
      {season.total > 0 && (
        <section>
          <h2>{heading}</h2>
          <Grid recipes={season.recipes} eager={4} />
          <p><Link className="link" href={`/recipes?q=${term}`}>All {season.total} {term} recipes</Link></p>
        </section>
      )}
      <section>
        <h2>Ready in half an hour</h2>
        <Grid recipes={quick.recipes} />
        <p><Link className="link" href="/recipes?time=30">All {quick.total} quick recipes</Link></p>
      </section>
      <section>
        <h2>For the main event</h2>
        <Grid recipes={dinner.recipes} />
      </section>
      <section>
        <h2>Browse by course</h2>
        <ul className="categories">
          {CATEGORIES.map((c) => <li key={c}><Link href={`/recipes?category=${encodeURIComponent(c)}`}>{c}</Link></li>)}
        </ul>
      </section>
    </>
  );
}
