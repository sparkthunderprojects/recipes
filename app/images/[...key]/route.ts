import { imageEnv } from "@/lib/images";

export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  const { RECIPE_IMAGES } = imageEnv();
  const stored = await RECIPE_IMAGES.get(key);
  if (!stored) return new Response("Not found", { status: 404 });
  // An address is never reused for a different picture, so browsers may keep it for good.
  return new Response(stored.body, {
    headers: {
      "Content-Type": stored.httpMetadata?.contentType ?? "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
