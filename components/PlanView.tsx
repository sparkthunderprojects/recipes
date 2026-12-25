"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DEFAULT_PREFS, type Meal, type PlanPrefs } from "@/lib/kitchen";
import { ingredientCounts, planWeek, removeDinner, shopFactors, swapDinner, type PlanRecipe } from "@/lib/planner";
import { db } from "@/lib/supabase";
import type { Recipe } from "@/lib/types";
import { useKitchen } from "./KitchenProvider";
import { RecipePicker } from "./RecipePicker";
import { upcomingDays } from "./RecipeView";

const AVOID: [string, string[]][] = [
  ["No dairy", ["dairy"]], ["No egg", ["egg"]], ["No gluten", ["gluten"]], ["No nuts", ["tree nuts", "peanuts"]],
  ["No fish", ["fish"]], ["No shellfish", ["shellfish"]],
];

export function PlanView() {
  const { kitchen, update, ready } = useKitchen();
  const [pool, setPool] = useState<PlanRecipe[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const [adding, setAdding] = useState<{ iso: string; label: string; meal?: "lunch" } | null>(null);

  useEffect(() => {
    try { setCalendar(localStorage.getItem("recipeverse.planview") === "calendar"); } catch { /* private mode */ }
    db().from("recipes").select("slug,title,category,total_minutes,servings,diet,allergens,ingredient_keys")
      .eq("status", "published")
      .then(({ data, error }) => (error ? setFailed(true) : setPool(data as PlanRecipe[])));
  }, []);

  if (!ready) return <p className="hint">Loading your week…</p>;
  const days = upcomingDays();
  const prefs: PlanPrefs = { ...DEFAULT_PREFS, ...kitchen.prefs };
  const set = (patch: Partial<PlanPrefs>) => update(() => ({ prefs: { ...prefs, ...patch } }));
  const meals = days.flatMap((d) => kitchen.plan[d.iso] ?? []);
  const cooked = meals.filter((m) => !m.leftover);
  const planned = [...new Set(cooked.map((m) => m.slug))];
  const counts = ingredientCounts(kitchen.plan, days, pool ?? []);

  function plan() {
    if (!pool) return;
    const next = planWeek(kitchen.plan, days, pool, prefs);
    update(() => ({ plan: next }));
    const gaps = days.filter((d) => !next[d.iso]?.some((m) => m.meal !== "lunch")).length;
    setMessage(gaps ? `No recipe suits those choices for ${gaps} ${gaps === 1 ? "day" : "days"}. Try a longer time or fewer limits.` : "Your week is planned.");
  }
  function swap(iso: string, slug: string) {
    if (!pool) return;
    const next = swapDinner(kitchen.plan, days, iso, slug, pool, prefs);
    if (next) update(() => ({ plan: next }));
    setMessage(next ? "" : "Nothing else suits those choices.");
  }
  const keep = (iso: string, meal: Meal) => update((k) => ({
    plan: { ...k.plan, [iso]: (k.plan[iso] ?? []).map((m) => (m.slug === meal.slug && m.meal === meal.meal ? { ...m, auto: !meal.auto } : m)) },
  }));

  const view = (next: boolean) => {
    setCalendar(next);
    try { localStorage.setItem("recipeverse.planview", next ? "calendar" : "list"); } catch { /* private mode */ }
  };
  function add(r: PlanRecipe) {
    if (!adding) return;
    const { iso, meal } = adding;
    update((k) => ({
      plan: { ...k.plan, [iso]: [...(k.plan[iso] ?? []).filter((m) => m.slug !== r.slug || m.meal !== meal), { slug: r.slug, title: r.title, people: prefs.people, ...(meal && { meal }) }] },
    }));
    setMessage("");
  }
  const drop = (iso: string, meal: Meal) => update((k) => ({ plan: { ...k.plan, [iso]: (k.plan[iso] ?? []).filter((m) => !(m.slug === meal.slug && m.meal === meal.meal)) } }));

  async function shop() {
    setBusy(true);
    const { data, error } = await db().from("recipes").select("slug,title,servings,ingredients").in("slug", planned);
    setBusy(false);
    if (error) { setMessage("Could not build the list. Try again."); return; }
    const rows = data as Pick<Recipe, "slug" | "title" | "servings" | "ingredients">[];
    const factors = shopFactors(kitchen.plan, days, new Map(rows.map((r) => [r.slug, r.servings])));
    update((k) => ({
      // Recipes an earlier week put on the list are replaced; ones added by hand stay.
      list: [
        ...k.list.filter((l) => !l.fromPlan && !factors.has(l.slug)),
        ...rows.map(({ slug, title, ingredients }) => ({
          slug, title, ingredients, fromPlan: true,
          factor: factors.get(slug) ?? k.list.find((l) => l.slug === slug)?.factor ?? 1,
        })),
      ],
    }));
    setMessage(`Added ${rows.length} ${rows.length === 1 ? "recipe" : "recipes"} to your shopping list.`);
  }

  return (
    <>
      <p className="lede">Tell us who is eating. We fill the week, and you change anything you like.</p>
      <section className="plan-choices" aria-label="Your choices">
        <div className="plan-fields">
          <div>
            <b>People</b>
            <div className="stepper">
              <button type="button" aria-label="Fewer people" onClick={() => set({ people: Math.max(1, prefs.people - 1) })}>−</button>
              <output>{prefs.people}</output>
              <button type="button" aria-label="More people" onClick={() => set({ people: Math.min(12, prefs.people + 1) })}>+</button>
            </div>
          </div>
          <label>
            <b>Weeknight time</b>
            <select value={prefs.limit} onChange={(e) => set({ limit: Number(e.target.value) })}>
              <option value={0}>Any length</option><option value={60}>1 hour or less</option>
              <option value={45}>45 minutes or less</option><option value={35}>35 minutes or less</option>
            </select>
          </label>
        </div>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={prefs.leftovers} onClick={() => set({ leftovers: !prefs.leftovers })}>Leftovers for lunch</button>
          <button type="button" className="chip" aria-pressed={prefs.veg} onClick={() => set({ veg: !prefs.veg })}>Vegetarian</button>
          {AVOID.map(([label, names]) => {
            const on = names.every((n) => prefs.avoid.includes(n));
            return (
              <button key={label} type="button" className="chip" aria-pressed={on}
                onClick={() => set({ avoid: on ? prefs.avoid.filter((a) => !names.includes(a)) : [...prefs.avoid, ...names] })}>{label}</button>
            );
          })}
        </div>
        <div className="actions">
          <button type="button" className="btn go" onClick={plan} disabled={!pool}>Plan my week</button>
          <span className="hint">{failed ? "Could not load the recipes. Refresh the page to try again." : "Meals you keep stay where they are."}</span>
        </div>
        {!!prefs.avoid.length && <p className="hint">Allergens are worked out from ingredient names. Always check the labels on what you buy.</p>}
      </section>

      {!!planned.length && (
        <ul className="plan-stats">
          <li><b>{cooked.filter((m) => !m.meal).length}</b> dinners planned</li>
          <li><b>{meals.filter((m) => m.leftover).length}</b> lunches from leftovers</li>
          <li><b>{pool ? counts.toBuy : "…"}</b> different ingredients to buy</li>
          <li className="shared"><b>{pool ? counts.shared : "…"}</b> of them used in more than one meal</li>
        </ul>
      )}

      <div className="segment view-switch" role="group" aria-label="How to show the week">
        <button type="button" aria-pressed={!calendar} onClick={() => view(false)}>List</button>
        <button type="button" aria-pressed={calendar} onClick={() => view(true)}>Calendar</button>
      </div>

      <ol className={calendar ? "week calendar" : "week"}>
        {days.map((d) => {
          const today = kitchen.plan[d.iso] ?? [];
          const lunches = today.filter((m) => m.meal === "lunch");
          const dinners = today.filter((m) => !m.meal);
          return (
            <li key={d.iso}>
              <h2>{d.label}</h2>
              <div className={lunches.length ? "slot lunch" : "slot lunch empty"}>
                <small>Lunch</small>
                {lunches.map((m) => (
                  <div key={m.slug} className="meal">
                    <p>
                      <Link href={`/recipes/${m.slug}`}>{m.title}</Link>
                      <span className={m.leftover ? "from" : undefined}>{m.leftover ? "Leftovers from last night" : m.people ? `make ${m.people}` : ""}</span>
                    </p>
                    <div className="meal-actions">
                      <button type="button" className="link" onClick={() => drop(d.iso, m)}>Remove</button>
                    </div>
                  </div>
                ))}
                {!lunches.length && (
                  <button type="button" className="add" aria-label={`Add lunch, ${d.label}`} onClick={() => setAdding({ iso: d.iso, label: d.label, meal: "lunch" })}>Add lunch</button>
                )}
              </div>
              <div className="slot dinner">
                <small>Dinner</small>
                {dinners.map((m) => {
                  const r = pool?.find((x) => x.slug === m.slug);
                  return (
                    <div key={m.slug} className="meal">
                      <p>
                        <Link href={`/recipes/${m.slug}`}>{m.title}</Link>
                        <span>{[r?.total_minutes ? `${r.total_minutes} minutes` : "", m.people ? `make ${m.batch ? m.people * 2 : m.people}${m.batch ? `, save ${m.people} for tomorrow` : ""}` : ""].filter(Boolean).join(", ")}</span>
                      </p>
                      <div className="meal-actions">
                        <button type="button" className="chip" aria-pressed={!m.auto} onClick={() => keep(d.iso, m)}>Keep</button>
                        <button type="button" className="chip" onClick={() => swap(d.iso, m.slug)} disabled={!pool}>Swap</button>
                        <button type="button" className="link" onClick={() => update((k) => ({ plan: removeDinner(k.plan, days, d.iso, m.slug) }))}>Remove</button>
                      </div>
                    </div>
                  );
                })}
                {!dinners.length && (
                  <button type="button" className="add" aria-label={`Add dinner, ${d.label}`} onClick={() => setAdding({ iso: d.iso, label: d.label })}>Add dinner</button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {adding && (
        <RecipePicker heading={`${adding.meal ? "Lunch" : "Dinner"}, ${adding.label}`} recipes={pool} avoid={prefs.avoid} veg={prefs.veg}
          onPick={add} onClose={() => setAdding(null)} />
      )}

      {!!planned.length && (
        <div className="actions">
          <button type="button" className="btn" onClick={shop} disabled={busy}>Add to shopping list</button>
          <Link className="btn ghost" href="/list">Open shopping list</Link>
          <button type="button" className="btn ghost" onClick={() => window.print()}>Print my week</button>
        </div>
      )}
      {meals.some((m) => m.leftover) && <p className="hint">Cool and chill leftovers within two hours, and reheat until piping hot all the way through.</p>}
      <p className="ok" role="status">{message}</p>
    </>
  );
}
