"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { db } from "@/lib/supabase";
import { recipesHref, understand, type Understood } from "@/lib/smartSearch";
import type { RecipeCard } from "@/lib/types";
import { Grid } from "./RecipeCard";

type Suggestion = { label: string; kind: "Recipe" | "Ingredient"; slug?: string };
type Results = { recipes: RecipeCard[]; total: number; u: Understood };
const EXAMPLES = ["vegan dinner under 30 minutes", "soup with lentils", "quick fish with lemon"];

async function search(u: Understood): Promise<Results> {
  const run = async (args: Understood) => {
    const { data, error } = await db().rpc("search", {
      q: args.q ?? null, p_category: args.category ?? null, p_max_minutes: args.maxMinutes ?? null, p_max_calories: null,
      p_diet: args.diet ?? null, p_without: args.without, p_allergen_free: args.freeFrom, p_sort: "best", p_limit: 12, p_offset: 0,
    });
    if (error) throw error;
    const rows = (data ?? []) as (RecipeCard & { total: number })[];
    return { recipes: rows, total: rows[0]?.total ?? 0, u: args };
  };
  const first = await run(u);
  // A course guessed from one word can be too narrow. Drop only the course: diet and allergy choices always stay.
  if (first.total || !u.category) return first;
  return run({ ...u, category: undefined, tags: u.tags.filter((t) => t !== u.category) });
}

/** The banner search, with suggestions while typing and results shown in place of the page below. */
export function HomeSearch({ ingredients, children }: { ingredients: string[]; children: React.ReactNode }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [results, setResults] = useState<Results | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef(0);
  const below = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = text.trim().toLowerCase();
    if (!open || t.length < 2) { setSuggestions([]); return; }
    let live = true;
    const timer = setTimeout(async () => {
      const { data } = await db().from("recipes").select("slug,title").eq("status", "published")
        .ilike("title", `%${t.replace(/[\\%_]/g, "\\$&")}%`).order("title").limit(5);
      if (!live) return;
      setSuggestions([
        ...(data ?? []).map((r): Suggestion => ({ label: r.title, kind: "Recipe", slug: r.slug })),
        ...ingredients.filter((i) => i.startsWith(t)).slice(0, 3).map((i): Suggestion => ({ label: i, kind: "Ingredient" })),
      ]);
      setActive(-1);
    }, 150);
    return () => { live = false; clearTimeout(timer); };
  }, [text, open, ingredients]);

  async function ask(phrase: string, scroll = true) {
    const clean = phrase.trim();
    if (!clean) return;
    const id = ++latest.current;
    setText(clean); setOpen(false); setBusy(true); setError("");
    // Kept in the address so that coming back from a recipe shows the same results.
    window.history.replaceState(null, "", `?ask=${encodeURIComponent(clean)}`);
    try {
      const found = await search(understand(clean));
      if (id !== latest.current) return;
      setResults(found);
      if (scroll) requestAnimationFrame(() => below.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
    } catch {
      if (id === latest.current) setError("Could not search just now. Check your connection and try again.");
    } finally {
      if (id === latest.current) setBusy(false);
    }
  }

  useEffect(() => {
    const saved = new URLSearchParams(window.location.search).get("ask");
    if (saved) ask(saved, false);
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function clear() {
    latest.current++;
    setText(""); setResults(null); setError(""); setBusy(false);
    window.history.replaceState(null, "", window.location.pathname);
  }
  const pick = (s: Suggestion) => (s.slug ? router.push(`/recipes/${s.slug}`) : ask(s.label));
  function keys(e: React.KeyboardEvent) {
    if (e.key === "Escape") setOpen(false);
    if (!open || !suggestions.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % suggestions.length); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? suggestions.length - 1 : a - 1)); }
    if (e.key === "Enter" && active >= 0) { e.preventDefault(); pick(suggestions[active]); }
  }
  const showList = open && suggestions.length > 0;

  return (
    <>
      <section className="banner">
        {/* The whole photograph is always shown: extra background is added beside it on wide screens and above it on phones. */}
        <picture>
          <source media="(max-width: 799px), (max-aspect-ratio: 1/1)" srcSet="/images/site/banner-tall.webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/site/banner-wide.webp" width={2934} height={1333} fetchPriority="high"
            alt="Apples, eggs, brown sugar, honey, hazelnuts, milk and spices laid out with baking tools" />
        </picture>
        <div className="banner-panel">
          <h1>What shall we cook?</h1>
          <form action="/recipes" role="search" className="banner-form" onSubmit={(e) => { e.preventDefault(); ask(text); }}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
            <div className="banner-field">
              <input name="q" value={text} autoComplete="off" maxLength={100} placeholder="Try: quick vegetarian dinner with chickpeas"
                role="combobox" aria-label="Search recipes" aria-expanded={showList} aria-controls="suggestions" aria-autocomplete="list"
                aria-activedescendant={showList && active >= 0 ? `suggestion-${active}` : undefined}
                onChange={(e) => { setText(e.target.value); setOpen(true); if (!e.target.value) clear(); }} onKeyDown={keys} />
              <button>Search</button>
            </div>
            {showList && (
              <ul id="suggestions" role="listbox" className="suggestions">
                {suggestions.map((s, i) => (
                  <li key={s.kind + s.label} id={`suggestion-${i}`} role="option" aria-selected={i === active}>
                    <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(s)}>
                      <span>{s.label}</span><small>{s.kind}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>
          <div className="examples">
            <span>Ask in your own words:</span>
            {EXAMPLES.map((x) => <button type="button" key={x} onClick={() => ask(x)}>{x}</button>)}
          </div>
        </div>
      </section>
      <div ref={below} aria-live="polite">
        {error && <p className="error" role="alert">{error}</p>}
        {busy && !results && <p className="hint">Searching…</p>}
        {results ? (
          <section>
            <h2>{results.total} {results.total === 1 ? "recipe" : "recipes"}</h2>
            {results.u.tags.length > 0 && <p className="understood">{results.u.tags.map((t) => <span key={t}>{t}</span>)}</p>}
            {results.total ? <Grid recipes={results.recipes} /> : <p>Nothing matches all of that yet. Try fewer words.</p>}
            <p className="actions">
              {results.total > results.recipes.length && <Link className="btn" href={recipesHref(results.u)}>See all {results.total}</Link>}
              <button type="button" className="btn ghost" onClick={clear}>Clear search</button>
            </p>
          </section>
        ) : children}
      </div>
    </>
  );
}
