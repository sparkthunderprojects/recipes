"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { db } from "@/lib/supabase";
import { useKitchen } from "./KitchenProvider";

/** Every recipe you have written a note on or logged as cooked. */
export function MyNotes() {
  const { kitchen, ready } = useKitchen();
  const [titles, setTitles] = useState<Record<string, string>>({});
  const slugs = [...new Set([...Object.keys(kitchen.cooked), ...Object.keys(kitchen.notes)])]
    .filter((s) => kitchen.cooked[s]?.length || kitchen.notes[s]?.trim());
  const key = slugs.join("|");

  useEffect(() => {
    if (!ready || !key) return;
    let live = true;
    db().from("recipes").select("slug,title").in("slug", key.split("|")).then(({ data }) => {
      if (live) setTitles(Object.fromEntries((data ?? []).map((r) => [r.slug, r.title])));
    });
    return () => { live = false; };
  }, [key, ready]);

  if (!ready || !slugs.length) return null;
  const last = (s: string) => kitchen.cooked[s]?.at(-1) ?? "";
  return (
    <section>
      <h2>Your notes and cooking diary</h2>
      <ul className="diary">
        {slugs.filter((s) => titles[s]).sort((a, b) => last(b).localeCompare(last(a))).map((s) => (
          <li key={s}>
            <Link className="link" href={`/recipes/${s}`}>{titles[s]}</Link>
            {kitchen.cooked[s]?.length ? <small>Cooked {kitchen.cooked[s].length === 1 ? "once" : `${kitchen.cooked[s].length} times`}, last on {new Date(`${last(s)}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</small> : null}
            {kitchen.notes[s]?.trim() && <p>{kitchen.notes[s]}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
