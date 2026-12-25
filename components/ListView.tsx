"use client";
import Link from "next/link";
import { useState } from "react";
import { shoppingList } from "@/lib/shopping";
import { useKitchen } from "./KitchenProvider";

export function ListView() {
  const { kitchen, update, ready } = useKitchen();
  const [message, setMessage] = useState("");
  if (!ready) return <p className="hint">Loading your list…</p>;
  if (!kitchen.list.length) return <p>Your list is empty. Open any <Link className="link" href="/recipes">recipe</Link> and choose “Add to shopping list”.</p>;
  const groups = shoppingList(kitchen.list, kitchen.units);
  const got = new Set(kitchen.got);

  async function copy() {
    const text = groups.map(([aisle, lines]) => {
      const need = lines.filter((l) => !got.has(l.id));
      return need.length ? `${aisle}\n${need.map((l) => `- ${[l.amounts.join(" + "), l.key].filter(Boolean).join(" ")}`).join("\n")}` : "";
    }).filter(Boolean).join("\n\n");
    try {
      if (navigator.share) await navigator.share({ title: "Shopping list", text });
      else { await navigator.clipboard.writeText(text); setMessage("Copied."); }
    } catch { setMessage(""); }
  }

  return (
    <div className="list-page">
      <aside>
        <h2>Cooking</h2>
        <ul className="plain">
          {kitchen.list.map((r) => (
            <li key={r.slug}>
              <Link href={`/recipes/${r.slug}`}>{r.title}</Link>
              <button type="button" className="link" onClick={() => update((k) => ({ list: k.list.filter((l) => l.slug !== r.slug) }))}>Remove</button>
            </li>
          ))}
        </ul>
        <div className="actions">
          <button type="button" className="btn" onClick={copy}>Send list</button>
          <button type="button" className="btn ghost" onClick={() => window.print()}>Print</button>
          <button type="button" className="btn ghost" onClick={() => { if (confirm("Empty the whole shopping list?")) update(() => ({ list: [], got: [] })); }}>Empty list</button>
        </div>
        <p className="ok" role="status">{message}</p>
      </aside>
      <div>
        {groups.map(([aisle, lines]) => (
          <section key={aisle} className="aisle">
            <h2>{aisle}</h2>
            <ul className="ingredients">
              {lines.map((l) => (
                <li key={l.id}>
                  <label className={got.has(l.id) ? "ticked" : ""}>
                    <input type="checkbox" checked={got.has(l.id)}
                      onChange={() => update((k) => ({ got: k.got.includes(l.id) ? k.got.filter((x) => x !== l.id) : [...k.got, l.id] }))} />
                    <span><b>{l.amounts.join(" + ")}</b> {l.key}{l.staple && <em> (you may have this)</em>}<small>{l.from.join(", ")}</small></span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
