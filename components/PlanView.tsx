"use client";
import Link from "next/link";
import { useState } from "react";
import { db } from "@/lib/supabase";
import type { Recipe } from "@/lib/types";
import { useKitchen } from "./KitchenProvider";
import { upcomingDays } from "./RecipeView";

export function PlanView() {
  const { kitchen, update, ready } = useKitchen();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (!ready) return <p className="hint">Loading your week…</p>;
  const days = upcomingDays();
  const planned = [...new Set(days.flatMap((d) => (kitchen.plan[d.iso] ?? []).map((m) => m.slug)))];

  async function shop() {
    setBusy(true);
    const { data, error } = await db().from("recipes").select("slug,title,ingredients").in("slug", planned);
    setBusy(false);
    if (error) { setMessage("Could not build the list. Try again."); return; }
    const rows = data as Pick<Recipe, "slug" | "title" | "ingredients">[];
    update((k) => ({
      list: [...k.list.filter((l) => !planned.includes(l.slug)), ...rows.map((r) => ({ ...r, factor: k.list.find((l) => l.slug === r.slug)?.factor ?? 1 }))],
    }));
    setMessage(`Added ${rows.length} ${rows.length === 1 ? "recipe" : "recipes"} to your shopping list.`);
  }

  return (
    <>
      <ol className="week">
        {days.map((d) => (
          <li key={d.iso}>
            <h2>{d.label}</h2>
            {(kitchen.plan[d.iso] ?? []).map((m) => (
              <p key={m.slug}>
                <Link href={`/recipes/${m.slug}`}>{m.title}</Link>
                <button type="button" className="link" onClick={() => update((k) => ({ plan: { ...k.plan, [d.iso]: (k.plan[d.iso] ?? []).filter((x) => x.slug !== m.slug) } }))}>Remove</button>
              </p>
            ))}
            {!kitchen.plan[d.iso]?.length && <p className="hint">Nothing planned</p>}
          </li>
        ))}
      </ol>
      {planned.length ? (
        <div className="actions">
          <button type="button" className="btn" onClick={shop} disabled={busy}>Shop for this week</button>
          <Link className="btn ghost" href="/list">Open shopping list</Link>
        </div>
      ) : <p>Open a <Link className="link" href="/recipes">recipe</Link> and choose a day under “Add to meal plan”.</p>}
      <p className="ok" role="status">{message}</p>
    </>
  );
}
