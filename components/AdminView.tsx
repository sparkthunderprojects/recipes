"use client";
import { useCallback, useEffect, useState } from "react";
import { db } from "@/lib/supabase";
import type { Recipe } from "@/lib/types";
import { useKitchen } from "./KitchenProvider";
import { PhotoManager } from "./PhotoManager";

type Pending = Recipe & { review_note: string | null };

export function AdminView() {
  const { user } = useKitchen();
  const [items, setItems] = useState<Pending[] | null>(null);
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data: ok } = await db().rpc("is_admin");
    setAdmin(!!ok);
    if (!ok) return;
    const { data, error } = await db().from("recipes").select("*").eq("status", "pending")
      .order("author_id", { nullsFirst: false }).order("title").limit(100);
    if (error) setError(error.message); else setItems(data as Pending[]);
  }, []);
  useEffect(() => { if (user) void load(); }, [user, load]);

  async function decide(id: number, status: "published" | "rejected") {
    const { error } = await db().from("recipes").update({ status }).eq("id", id);
    if (error) setError(error.message); else setItems((l) => l?.filter((x) => x.id !== id) ?? null);
  }

  if (!user || admin === false) return <p>This page is for site moderators.</p>;
  if (!items) return <p className="hint">{error || "Loading…"}</p>;
  return (
    <>
      <p className="hint">{items.length} waiting. Member submissions come first.</p>
      {error && <p className="error">{error}</p>}
      {items.map((r) => (
        <details key={r.id} className="review">
          <summary><b>{r.title}</b> {r.author_name ? `by ${r.author_name}` : ""}</summary>
          {r.review_note && <p className="tweak">{r.review_note}</p>}
          <h3>Ingredients</h3><ul>{r.ingredients.map((i, n) => <li key={n}>{i.raw}</li>)}</ul>
          <h3>Method</h3><ol>{r.steps.map((s, n) => <li key={n}>{s}</li>)}</ol>
          <div className="actions">
            <button type="button" className="btn" onClick={() => decide(r.id, "published")}>Publish</button>
            <button type="button" className="btn ghost" onClick={() => decide(r.id, "rejected")}>Reject</button>
          </div>
        </details>
      ))}
      <PhotoManager />
    </>
  );
}
