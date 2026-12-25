"use client";
import { useState } from "react";
import { duration, showIngredient } from "@/lib/amounts";
import type { Recipe } from "@/lib/types";
import { useKitchen } from "./KitchenProvider";
import { CookMode } from "./CookMode";
import { Photo } from "./Photo";
import { Rating } from "./RecipeCard";
import { SaveButton } from "./SaveButton";
import { Step } from "./Step";
import { TimerProvider, TimerTray } from "./Timers";

export function upcomingDays(n = 7) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { iso, weekend: d.getDay() === 0 || d.getDay() === 6, label: i === 0 ? "Today" : d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" }) };
  });
}

export function RecipeView({ recipe }: { recipe: Recipe }) {
  const { kitchen, update, ready } = useKitchen();
  const servings = (ready && kitchen.servings[recipe.slug]) || recipe.servings;
  const setServings = (next: number) => update((k) => ({ servings: { ...k.servings, [recipe.slug]: Math.min(500, Math.max(1, next)) } }));
  const today = upcomingDays(1)[0].iso;
  const diary = (ready && kitchen.cooked[recipe.slug]) || [];
  const cookedToday = diary.includes(today);
  const logCook = () => update((k) => {
    const days = k.cooked[recipe.slug] ?? [];
    return { cooked: { ...k.cooked, [recipe.slug]: (cookedToday ? days.filter((d) => d !== today) : [...days, today]).slice(-30) } };
  });
  const note = ready ? kitchen.notes[recipe.slug] ?? "" : "";
  const [ticked, setTicked] = useState<number[]>([]);
  const [done, setDone] = useState<number[]>([]);
  const [cooking, setCooking] = useState(false);
  const [message, setMessage] = useState("");
  const units = kitchen.units;
  const factor = servings / recipe.servings;
  const flip = (list: number[], n: number) => (list.includes(n) ? list.filter((x) => x !== n) : [...list, n]);
  const onList = ready && kitchen.list.some((l) => l.slug === recipe.slug);

  function addToList() {
    update((k) => ({
      list: [...k.list.filter((l) => l.slug !== recipe.slug), { slug: recipe.slug, title: recipe.title, factor, ingredients: recipe.ingredients }],
    }));
    setMessage(`Added to your shopping list for ${servings}.`);
  }
  function plan(day: string, label: string) {
    if (!day) return;
    update((k) => ({
      plan: { ...k.plan, [day]: [...(k.plan[day] ?? []).filter((m) => m.slug !== recipe.slug || m.meal), { slug: recipe.slug, title: recipe.title }] },
    }));
    setMessage(`Planned for ${label.toLowerCase() === "today" ? "today" : label}.`);
  }
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: recipe.title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); setMessage("Link copied."); }
    } catch { /* share sheet dismissed */ }
  }

  const facts: [string, string][] = [
    ["Prep", duration(recipe.prep_minutes)], ["Cook", duration(recipe.cook_minutes)],
    ["Rest or chill", duration(recipe.extra_minutes)], ["Total", duration(recipe.total_minutes)],
    ["Makes", recipe.yield_text ?? `${recipe.servings} servings`],
  ];

  return (
    <TimerProvider>
      <div className="recipe-head">
        <div>
          <p className="crumbs"><a href={`/recipes?category=${encodeURIComponent(recipe.category)}`}>{recipe.category}</a></p>
          <h1>{recipe.title}</h1>
          {recipe.description && <p className="lede">{recipe.description}</p>}
          <p><Rating r={recipe} /> <a href="#reviews" className="link">{recipe.review_count ? "Read the notes" : "Add yours"}</a></p>
          <dl className="facts">
            {facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          <div className="actions">
            <button type="button" className="btn" onClick={() => setCooking(true)}>Start cooking</button>
            <SaveButton slug={recipe.slug} title={recipe.title} />
            <button type="button" className="btn ghost" onClick={addToList}>{onList ? "Update shopping list" : "Add to shopping list"}</button>
            <select className="btn ghost" value="" aria-label="Add to meal plan"
              onChange={(e) => plan(e.target.value, e.target.selectedOptions[0].text)}>
              <option value="">Add to meal plan</option>
              {ready && upcomingDays().map((d) => <option key={d.iso} value={d.iso}>{d.label}</option>)}
            </select>
            <button type="button" className="btn ghost" onClick={share}>Share</button>
            <button type="button" className="btn ghost" onClick={() => window.print()}>Print</button>
          </div>
          <p className="ok" role="status">{message}</p>
        </div>
        <div className="recipe-photo"><Photo src={recipe.image_url} title={recipe.title} eager /></div>
      </div>

      <div className="recipe-body">
        <section className="sheet" aria-labelledby="ing">
          <h2 id="ing">Ingredients</h2>
          <div className="controls">
            <div className="stepper">
              <button type="button" onClick={() => setServings(servings - 1)} aria-label="Fewer servings">−</button>
              <output aria-live="polite">Serves {servings}</output>
              <button type="button" onClick={() => setServings(servings + 1)} aria-label="More servings">+</button>
            </div>
            <div className="segment" role="group" aria-label="Units">
              {(["us", "metric"] as const).map((u) => (
                <button key={u} type="button" aria-pressed={units === u} onClick={() => update(() => ({ units: u }))}>{u === "us" ? "Cups" : "Grams"}</button>
              ))}
            </div>
          </div>
          {factor !== 1 && <p className="hint">Amounts are scaled. Pan sizes and cooking times in the method are for {recipe.servings} servings.</p>}
          <ul className="ingredients">
            {recipe.ingredients.map((i, n) => {
              const s = showIngredient(i, factor, units);
              return (
                <li key={n}>
                  <label className={ticked.includes(n) ? "ticked" : ""}>
                    <input type="checkbox" checked={ticked.includes(n)} onChange={() => setTicked((t) => flip(t, n))} />
                    <span>{s.amount && <b>{s.amount} </b>}{s.text}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
        <section aria-labelledby="method">
          <h2 id="method">Method</h2>
          <p className="hint">Tap a step when it is done. Tap a time to start a timer.</p>
          <ol className="steps">
            {recipe.steps.map((s, n) => (
              <li key={n} className={done.includes(n) ? "ticked" : ""}>
                <button type="button" className="step-no" aria-pressed={done.includes(n)} aria-label={`Mark step ${n + 1} done`} onClick={() => setDone((d) => flip(d, n))}>{n + 1}</button>
                <p><Step text={s} units={units} /></p>
              </li>
            ))}
          </ol>
          <div className="my-version">
            <h3>My version</h3>
            <label className="notes">
              <span>Your private notes. They show while you cook.</span>
              <textarea value={note} maxLength={1000} placeholder="Less sugar next time, 5 minutes longer in our oven…"
                onChange={(e) => { const v = e.target.value; update((k) => ({ notes: { ...k.notes, [recipe.slug]: v } })); }} />
            </label>
            <p><button type="button" className="btn ghost" aria-pressed={cookedToday} onClick={logCook}>{cookedToday ? "Cooked today ✓ (undo)" : "I cooked this today"}</button></p>
            {diary.length > 0 && (
              <p className="hint">Cooked {diary.length === 1 ? "once" : `${diary.length} times`}, last on {new Date(`${diary[diary.length - 1]}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. <a className="link" href="/saved">All your notes</a></p>
            )}
          </div>
        </section>
      </div>
      {!cooking && <TimerTray />}
      {cooking && <CookMode recipe={recipe} factor={factor} units={units} note={note} onClose={() => setCooking(false)} />}
    </TimerProvider>
  );
}
