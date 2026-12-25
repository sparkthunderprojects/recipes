import Link from "next/link";
import type { RecipeCard as Card } from "@/lib/types";
import { duration } from "@/lib/amounts";
import { Photo } from "./Photo";
import { SaveButton } from "./SaveButton";

export function Rating({ r }: { r: Pick<Card, "avg_rating" | "source_rating" | "review_count"> }) {
  const value = r.avg_rating ?? r.source_rating;
  if (!value) return <span className="rating none">Not rated yet</span>;
  return (
    <span className="rating">
      <span className="stars" style={{ "--fill": `${(Number(value) / 5) * 100}%` } as React.CSSProperties} aria-hidden="true">★★★★★</span>
      <b>{Number(value).toFixed(1)}</b>
      {r.review_count > 0 && <span> from {r.review_count} {r.review_count === 1 ? "cook" : "cooks"}</span>}
    </span>
  );
}

export function RecipeCard({ r, note, eager }: { r: Card; note?: React.ReactNode; eager?: boolean }) {
  return (
    <article className="card">
      <Link href={`/recipes/${r.slug}`} className="card-link">
        <div className="card-photo"><Photo src={r.image_url} title={r.title} eager={eager} /></div>
        <h3>{r.title}</h3>
      </Link>
      <p className="card-meta">
        <Rating r={r} />
        {r.total_minutes ? <span>{duration(r.total_minutes)}</span> : null}
      </p>
      {note}
      <SaveButton slug={r.slug} title={r.title} compact />
    </article>
  );
}

export function Grid({ recipes, eager = 0 }: { recipes: Card[]; eager?: number }) {
  return <div className="grid">{recipes.map((r, i) => <RecipeCard key={r.id} r={r} eager={i < eager} />)}</div>;
}
