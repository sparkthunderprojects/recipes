"use client";
import Link from "next/link";
import { useState } from "react";
import { db } from "@/lib/supabase";
import { CATEGORIES } from "@/lib/config";
import { detectAllergens, detectDiet, parseIngredient } from "@/lib/ingredients";
import { useKitchen } from "./KitchenProvider";

const rows = (v: FormDataEntryValue | null) => String(v).split("\n").map((s) => s.trim()).filter(Boolean);

export function SubmitForm() {
  const { user } = useKitchen();
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!user) return <p><Link className="link" href="/account">Sign in</Link> to share a recipe.</p>;
  if (sent) return <p className="ok">Sent. It will appear once it has been reviewed. <button type="button" className="link" onClick={() => setSent(false)}>Share another</button></p>;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const ingredients = rows(f.get("ingredients")).map(parseIngredient);
    const title = String(f.get("title")).trim();
    setBusy(true);
    const { error } = await db().rpc("submit_recipe", {
      p: {
        title, category: f.get("category"), servings: Number(f.get("servings")), total_minutes: Number(f.get("minutes")),
        ingredients, steps: rows(f.get("steps")),
        diet: detectDiet(ingredients, title), allergens: detectAllergens(ingredients),
        ingredient_keys: [...new Set(ingredients.filter((i) => !i.optional).map((i) => i.key))],
        author_name: user!.user_metadata?.display_name,
      },
    });
    setBusy(false);
    if (error) setMessage(error.message);
    else { setMessage(""); setSent(true); }
  }

  return (
    <form onSubmit={submit} className="form narrow">
      <label>Title<input name="title" required minLength={3} maxLength={100} /></label>
      <label>Course<select name="category" required>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label>Servings<input name="servings" type="number" min={1} max={500} defaultValue={4} required /></label>
      <label>Total minutes<input name="minutes" type="number" min={1} max={10080} required /></label>
      <label>Ingredients, one per line<textarea name="ingredients" rows={8} required placeholder={"2 cups flour\n1 egg"} /></label>
      <label>Method, one step per line<textarea name="steps" rows={8} required /></label>
      <p className="hint">Share only recipes you wrote yourself or have permission to publish.</p>
      <button className="btn" disabled={busy}>Send for review</button>
      <p role="alert" className="error">{message}</p>
    </form>
  );
}
