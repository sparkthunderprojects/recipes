"use client";
import Link from "next/link";
import { useState } from "react";
import { duration } from "@/lib/amounts";
import { db } from "@/lib/supabase";
import type { Recipe, RecipeCard } from "@/lib/types";
import { useKitchen } from "./KitchenProvider";
import { Photo } from "./Photo";
import { Rating } from "./RecipeCard";
import { SaveButton } from "./SaveButton";

export type Result = RecipeCard & { description: string | null };
export type ResultView = "list" | "grid";
const VIEW_COOKIE = "rv-results";

function ListButton({ r }: { r: Result }) {
  const { kitchen, update, ready } = useKitchen();
  const [state, setState] = useState<"" | "busy" | "error">("");
  const onList = ready && kitchen.list.some((l) => l.slug === r.slug);
  async function toggle() {
    if (onList) { update((k) => ({ list: k.list.filter((l) => l.slug !== r.slug) })); return; }
    setState("busy");
    const { data, error } = await db().from("recipes").select("ingredients").eq("slug", r.slug).single();
    if (error) { setState("error"); return; }
    update((k) => ({
      list: [...k.list.filter((l) => l.slug !== r.slug), { slug: r.slug, title: r.title, factor: (k.servings[r.slug] ?? r.servings) / r.servings, ingredients: (data as Pick<Recipe, "ingredients">).ingredients }],
    }));
    setState("");
  }
  return (
    <button type="button" className="chip" aria-pressed={onList} onClick={toggle} disabled={!ready || state === "busy"}>
      {state === "error" ? "Failed, try again" : onList ? "On shopping list" : "Add to shopping list"}
    </button>
  );
}

function ResultCard({ r, eager }: { r: Result; eager: boolean }) {
  const href = `/recipes/${r.slug}`;
  const diet = r.diet.includes("vegan") ? "Vegan" : r.diet.includes("vegetarian") ? "Vegetarian" : null;
  return (
    <article className="result">
      <div className="result-media">
        {/* The title below is the link that screen readers and keyboards use. */}
        <Link href={href} tabIndex={-1} aria-hidden="true"><Photo src={r.image_url} title={r.title} eager={eager} /></Link>
        <span className="result-badge">{r.category}</span>
        {r.total_minutes ? <span className="result-bar">Ready in {duration(r.total_minutes)}</span> : null}
        <SaveButton slug={r.slug} title={r.title} compact />
      </div>
      <div className="result-body">
        <h3><Link href={href}>{r.title}</Link></h3>
        <ul className="result-facts">
          <li>Serves {r.servings}</li>
          {r.calories ? <li>{Math.round(r.calories)} kcal a serving</li> : null}
          {diet && <li className="diet">{diet}</li>}
          {r.subcategory && !["Soup", "Stew"].includes(r.subcategory) && <li>{r.subcategory}</li>}
        </ul>
        {r.description && <p className="result-text">{r.description}</p>}
        <div className="result-foot">
          <Rating r={r} />
          <div>
            <ListButton r={r} />
            <Link href={href} className="btn">View recipe</Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export function Results({ recipes, initialView, filters }: { recipes: Result[]; initialView: ResultView; filters: React.ReactNode }) {
  const [view, setView] = useState<ResultView>(initialView);
  // Kept in a cookie so the next page is drawn the chosen way from the start.
  const choose = (v: ResultView) => { setView(v); document.cookie = `${VIEW_COOKIE}=${v}; path=/; max-age=31536000; samesite=lax`; };
  return (
    <>
      <div className="results-bar">
        {filters}
        <div className="segment" role="group" aria-label="How to show results">
          <button type="button" aria-pressed={view === "list"} onClick={() => choose("list")}>List</button>
          <button type="button" aria-pressed={view === "grid"} onClick={() => choose("grid")}>Grid</button>
        </div>
      </div>
      {!!recipes.length && <div className={`results ${view}`}>{recipes.map((r, i) => <ResultCard key={r.id} r={r} eager={i < 3} />)}</div>}
    </>
  );
}
