import Link from "next/link";
import { ingredientCounts, ingredientSlug } from "@/lib/ingredientPages";
import { everyday } from "@/lib/season";
import { profiles } from "@/lib/similar";

export const revalidate = 600;
export const metadata = { title: "Ingredients A to Z", description: "Find recipes by ingredient, with swaps, what goes with it and when it is in season.", alternates: { canonical: "/ingredients" } };

export default async function Ingredients() {
  const list = ingredientCounts(await profiles())
    .map(([key, n]) => ({ key, n, name: everyday(key) }))
    .sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
  const letters = [...new Set(list.map((i) => i.name[0].toUpperCase()))];
  return (
    <>
      <h1>Ingredients A to Z</h1>
      <p className="lede">Pick what you have to see what to do with it.</p>
      {letters.map((l) => (
        <section key={l} className="letter">
          <h2>{l}</h2>
          <ul className="chips">
            {list.filter((i) => i.name[0].toUpperCase() === l).map((i) => (
              <li key={i.key}><Link href={`/ingredients/${ingredientSlug(i.key)}`}>{i.name} <small>{i.n}</small></Link></li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
