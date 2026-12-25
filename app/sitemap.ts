import type { MetadataRoute } from "next";
import { CATEGORIES, SITE } from "@/lib/config";
import { db } from "@/lib/supabase";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slugs: { slug: string }[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await db().from("recipes").select("slug").eq("status", "published").order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    slugs.push(...data);
    if (data.length < 1000) break;
  }
  return [
    { url: SITE.url }, { url: `${SITE.url}/recipes` }, { url: `${SITE.url}/kitchen` }, { url: `${SITE.url}/ingredients` },
    ...CATEGORIES.map((c) => ({ url: `${SITE.url}/recipes?category=${encodeURIComponent(c)}` })),
    ...slugs.map((r) => ({ url: `${SITE.url}/recipes/${r.slug}` })),
  ];
}
