import { imageEnv } from "@/lib/images";

// Moves the pictures that shipped with the code into R2 the first time each is asked for.
function original(key: string): string | null {
  if (/^photos\/[a-z0-9-]+\.webp$/.test(key)) return `/${key}`;
  return /^site\/(logo\.png|banner-wide\.webp|banner-tall\.webp)$/.test(key) ? `/${key.slice(5)}` : null;
}

export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  const { RECIPE_IMAGES, ASSETS } = imageEnv();
  // An address is never reused for a different picture, so browsers may keep it for good.
  const headers = (type: string, from: string) => ({
    "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable", "X-Image-Source": from,
  });
  const stored = await RECIPE_IMAGES.get(key);
  if (stored) return new Response(stored.body, { headers: headers(stored.httpMetadata?.contentType ?? "image/webp", "r2") });

  const path = original(key);
  if (path) {
    const file = await ASSETS.fetch(new URL(path, request.url));
    const type = file.headers.get("content-type") ?? "";
    if (file.ok && type.startsWith("image/")) {
      const bytes = await file.arrayBuffer();
      await RECIPE_IMAGES.put(key, bytes, { httpMetadata: { contentType: type } });
      return new Response(bytes, { headers: headers(type, "copied-to-r2") });
    }
  }
  return new Response("Not found", { status: 404 });
}
