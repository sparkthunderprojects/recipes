"use client";
import { useKitchen } from "./KitchenProvider";

export function SaveButton({ slug, title, compact }: { slug: string; title: string; compact?: boolean }) {
  const { kitchen, update, ready } = useKitchen();
  const saved = ready && kitchen.saved.includes(slug);
  return (
    <button type="button" className={compact ? "heart" : "btn ghost"} aria-pressed={saved}
      aria-label={compact ? `${saved ? "Remove" : "Save"} ${title}` : undefined}
      onClick={() => update((k) => ({ saved: saved ? k.saved.filter((s) => s !== slug) : [slug, ...k.saved] }))}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z"
          fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      {!compact && (saved ? "Saved" : "Save")}
    </button>
  );
}
