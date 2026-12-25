"use client";
import { useEffect, useRef, useState } from "react";
import type { PlanRecipe } from "@/lib/planner";

/** Choose a recipe for one slot in the week by typing part of its name. */
export function RecipePicker({ heading, recipes, avoid, veg, onPick, onClose }: {
  heading: string; recipes: PlanRecipe[] | null; avoid: string[]; veg: boolean;
  onPick: (r: PlanRecipe) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = (recipes ?? [])
    .filter((r) => words.every((w) => r.title.toLowerCase().includes(w)))
    .sort((a, b) => a.title.localeCompare(b.title));
  // Anything that goes against the choices above is still offered, but says so.
  const warning = (r: PlanRecipe) => [
    ...(veg && !r.diet.includes("vegetarian") ? ["not vegetarian"] : []),
    ...r.allergens.filter((a) => avoid.includes(a)).map((a) => `contains ${a}`),
  ].join(", ");

  return (
    <dialog ref={dialog} className="picker" aria-labelledby="picker-title" onClose={onClose}
      onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="picker-inner">
        <div className="drawer-head">
          <h2 id="picker-title">{heading}</h2>
          <button type="button" className="btn ghost" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a recipe name" aria-label="Recipe name" />
        {!recipes ? <p className="hint">Loading recipes…</p> : !found.length ? <p className="hint">No recipe has that in its name.</p> : (
          <ul>
            {found.map((r) => (
              <li key={r.slug}>
                <button type="button" onClick={() => { onPick(r); dialog.current?.close(); }}>
                  <span>{r.title}{warning(r) && <em>{warning(r)}</em>}</span>
                  <small>{r.total_minutes ? `${r.total_minutes} min` : ""}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}
