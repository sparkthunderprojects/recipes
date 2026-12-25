"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { db } from "@/lib/supabase";
import type { RecipeCard as Card } from "@/lib/types";
import { STAPLES } from "@/lib/foods";
import { useKitchen } from "./KitchenProvider";
import { RecipeCard } from "./RecipeCard";

type Hit = Card & { have_count: number; need_count: number; missing: string[] };
const COMMON = ["egg", "butter", "milk", "flour", "sugar", "onion", "garlic", "chicken", "rice", "tomato", "lemon", "apple",
  "banana", "cream cheese", "parmesan cheese", "potato", "carrot", "ground beef", "pasta", "olive oil"];

export function PantryMatcher({ options, limit, compact }: { options: string[]; limit: number; compact?: boolean }) {
  const { kitchen, update, ready } = useKitchen();
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const have = kitchen.pantry;
  const haveKey = have.join("|");

  useEffect(() => {
    if (!ready || !haveKey) { setHits(null); return; }
    let live = true;
    db().rpc("pantry_match", { p_have: haveKey.split("|"), p_staples: [...STAPLES], p_limit: limit }).then(({ data, error }) => {
      if (!live) return;
      setError(error ? "Could not search just now. Check your connection and try again." : "");
      if (!error) setHits(data as Hit[]);
    });
    return () => { live = false; };
  }, [haveKey, limit, ready]);

  const toggle = (name: string) =>
    update((k) => ({ pantry: k.pantry.includes(name) ? k.pantry.filter((p) => p !== name) : [...k.pantry, name] }));

  function add(e: React.FormEvent) {
    e.preventDefault();
    const t = typed.trim().toLowerCase();
    const match = options.find((o) => o === t) ?? options.find((o) => o === t.replace(/e?s$/, "")) ?? options.find((o) => o.startsWith(t));
    if (!t) return;
    if (!match) { setError(`No recipe lists “${t}” yet. Try a simpler name.`); return; }
    setError("");
    if (!have.includes(match)) toggle(match);
    setTyped("");
  }

  const chips = [...have, ...COMMON.filter((c) => options.includes(c) && !have.includes(c))].slice(0, compact ? Math.max(14, have.length) : undefined);
  const ready_ = hits?.filter((h) => h.missing.length === 0).length ?? 0;

  return (
    <div className="pantry">
      <form onSubmit={add} className="pantry-add">
        <input list="foods" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type an ingredient you have" aria-label="Add an ingredient you have" />
        <datalist id="foods">{options.map((o) => <option key={o} value={o} />)}</datalist>
        <button className="btn">Add</button>
      </form>
      <div className="chips">
        {chips.map((c) => <button type="button" key={c} className="chip" aria-pressed={have.includes(c)} onClick={() => toggle(c)}>{c}</button>)}
        {have.length > 0 && <button type="button" className="link" onClick={() => update(() => ({ pantry: [] }))}>Clear all</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div aria-live="polite">
        {!have.length && <p className="hint">Pick two or three things. Salt, pepper, water and oil are assumed.</p>}
        {have.length > 0 && hits && (
          <p className="hint">{hits.length === 0 ? "Nothing uses those yet. Try adding another ingredient."
            : ready_ ? `You can make ${ready_}${ready_ === limit ? "+" : ""} of these right now.` : "Closest matches, with what you would need to buy."}</p>
        )}
      </div>
      {!!hits?.length && have.length > 0 && (
        <div className="grid">
          {hits.map((h) => (
            <RecipeCard key={h.id} r={h} note={
              <p className={h.missing.length ? "missing" : "missing none"}>
                {h.missing.length ? `Buy: ${h.missing.slice(0, 4).join(", ")}${h.missing.length > 4 ? ` and ${h.missing.length - 4} more` : ""}` : "You have everything"}
              </p>
            } />
          ))}
        </div>
      )}
      {compact && <p><Link href="/kitchen" className="link">See every match in My kitchen</Link></p>}
    </div>
  );
}
