"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { db } from "@/lib/supabase";
import { useKitchen } from "./KitchenProvider";

type Review = { id: number; user_id: string; author_name: string; rating: number; made_it: boolean; body: string | null; tweak: string | null; created_at: string };

export function Reviews({ recipeId }: { recipeId: number }) {
  const { user } = useKitchen();
  const [list, setList] = useState<Review[] | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = list?.find((r) => r.user_id === user?.id);

  const load = useCallback(async () => {
    const { data, error } = await db().from("reviews").select("*").eq("recipe_id", recipeId).order("created_at", { ascending: false }).limit(100);
    if (error) setStatus("Could not load notes from other cooks.");
    else setList(data as Review[]);
  }, [recipeId]);
  useEffect(() => { void load(); }, [load]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const row = {
      author_name: String(f.get("name")).trim(), rating: Number(f.get("rating")), made_it: f.get("made") === "on",
      body: String(f.get("body")).trim() || null, tweak: String(f.get("tweak")).trim() || null,
    };
    if (!row.author_name || !row.rating) { setStatus("Add your name and a star rating."); return; }
    setBusy(true);
    const { error } = mine
      ? await db().from("reviews").update(row).eq("id", mine.id)
      : await db().from("reviews").insert({ ...row, recipe_id: recipeId });
    setBusy(false);
    setStatus(error ? `Not posted: ${error.message}` : "Posted.");
    if (!error) void load();
  }
  async function remove(id: number) {
    const { error } = await db().from("reviews").delete().eq("id", id);
    setStatus(error ? `Not removed: ${error.message}` : "Removed.");
    if (!error) void load();
  }

  return (
    <section id="reviews" className="reviews" aria-labelledby="rv">
      <h2 id="rv">From cooks who tried it</h2>
      {user ? (
        <form key={mine?.id ?? "new"} onSubmit={submit} className="form">
          <fieldset className="star-input">
            <legend>Your rating</legend>
            {[5, 4, 3, 2, 1].map((n) => (
              <label key={n}><input type="radio" name="rating" value={n} defaultChecked={mine?.rating === n} aria-label={`${n} stars`} /><span>★</span></label>
            ))}
          </fieldset>
          <label>Name shown<input name="name" maxLength={40} defaultValue={mine?.author_name ?? user.user_metadata?.display_name ?? ""} /></label>
          <label>How did it go?<textarea name="body" maxLength={2000} defaultValue={mine?.body ?? ""} /></label>
          <label>What did you change?<input name="tweak" maxLength={500} defaultValue={mine?.tweak ?? ""} placeholder="Swapped butter for olive oil" /></label>
          <label className="check"><input type="checkbox" name="made" defaultChecked={mine?.made_it ?? true} />I cooked this</label>
          <button className="btn" disabled={busy}>{mine ? "Update note" : "Post note"}</button>
        </form>
      ) : <p><Link href="/account" className="link">Sign in</Link> to rate this recipe and share what you changed.</p>}
      <p role="status" className="hint">{status}</p>
      {list?.length === 0 && <p className="hint">No notes yet.</p>}
      {list?.map((r) => (
        <article key={r.id} className="review">
          <p><b>{r.author_name}</b> <span aria-label={`${r.rating} out of 5`} className="gold">{"★".repeat(r.rating)}</span>{r.made_it && <span className="tag">Cooked it</span>}</p>
          {r.body && <p>{r.body}</p>}
          {r.tweak && <p className="tweak">Changed: {r.tweak}</p>}
          {r.user_id === user?.id && <button type="button" className="link" onClick={() => remove(r.id)}>Delete my note</button>}
        </article>
      ))}
    </section>
  );
}
