"use client";
import { useEffect, useState } from "react";
import { db } from "@/lib/supabase";

type Row = { slug: string; title: string; image_url: string | null };

/** Shrinks the chosen picture in the browser, so phone photos do not slow the site down. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const make = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.82));
  // Some browsers cannot write WebP and quietly make a PNG instead.
  const webp = await make("image/webp");
  const out = webp?.type === "image/webp" ? webp : await make("image/jpeg");
  if (!out) throw new Error("no picture");
  return out;
}

export function PhotoManager() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    db().from("recipes").select("slug,title,image_url").eq("status", "published").order("title").limit(1000)
      .then(({ data }) => setRows((data ?? []) as Row[]));
  }, []);
  if (!rows) return <p className="hint">Loading recipes…</p>;
  const missing = rows.filter((r) => !r.image_url).length;
  const shown = rows.filter((r) => (all || q || !r.image_url) && r.title.toLowerCase().includes(q.toLowerCase())).slice(0, 30);

  async function upload(slug: string, file: File) {
    setBusy(slug);
    setMessage("");
    try {
      const picture = await shrink(file);
      const { data } = await db().auth.getSession();
      const res = await fetch(`/api/photos?slug=${slug}`, {
        method: "POST", body: picture, headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` },
      });
      const out = (await res.json()) as { url?: string; error?: string };
      if (!out.url) { setMessage(out.error ?? "Could not upload that picture."); return; }
      setRows((list) => list?.map((r) => (r.slug === slug ? { ...r, image_url: out.url! } : r)) ?? null);
      setMessage("Photo saved. It can take a few minutes to show across the site.");
    } catch {
      setMessage("Could not read that picture. Try a JPEG or PNG.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="photos">
      <h2>Recipe photos</h2>
      <p className="hint">{missing} of {rows.length} recipes have no photo. Use only pictures you took or have permission to use.</p>
      <div className="form narrow">
        <label>Find a recipe<input type="search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />Include recipes that already have one</label>
      </div>
      <p className="ok" role="status">{message}</p>
      <ul className="plain">
        {shown.map((r) => (
          <li key={r.slug}>
            <span>{r.title}{r.image_url && <span className="hint"> has a photo</span>}</span>
            <label className="btn ghost">
              {busy === r.slug ? "Uploading…" : r.image_url ? "Replace" : "Add photo"}
              <input className="sr" type="file" accept="image/*" disabled={!!busy}
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(r.slug, f); }} />
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
