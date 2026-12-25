"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { db } from "@/lib/supabase";
import type { RecipeCard } from "@/lib/types";
import { useKitchen } from "./KitchenProvider";
import { Grid } from "./RecipeCard";
import { MyNotes } from "./MyNotes";

export function SavedView() {
  const { kitchen, ready, user } = useKitchen();
  const [cards, setCards] = useState<RecipeCard[] | null>(null);
  const [error, setError] = useState("");
  const key = kitchen.saved.join("|");

  useEffect(() => {
    if (!ready) return;
    if (!key) { setCards([]); return; }
    let live = true;
    const slugs = key.split("|");
    db().from("recipes").select("id,slug,title,category,subcategory,total_minutes,servings,source_rating,avg_rating,review_count,image_url,diet,calories")
      .in("slug", slugs).then(({ data, error }) => {
        if (!live) return;
        if (error) setError("Could not load your saved recipes.");
        else setCards((data as RecipeCard[]).sort((a, b) => slugs.indexOf(a.slug) - slugs.indexOf(b.slug)));
      });
    return () => { live = false; };
  }, [key, ready]);

  if (error) return <p className="error">{error}</p>;
  if (!cards) return <p className="hint">Loading…</p>;
  return (
    <>
      {!user && <p className="hint">Saved on this device only. <Link className="link" href="/account">Sign in</Link> to keep them everywhere.</p>}
      {cards.length ? <Grid recipes={cards} /> : <p>Nothing saved yet. Tap the heart on any <Link className="link" href="/recipes">recipe</Link>.</p>}
      <MyNotes />
    </>
  );
}
