import { createClient } from "@supabase/supabase-js";
import { SITE, SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";
import { imageEnv } from "@/lib/images";

const MAX_BYTES = 4 * 1024 * 1024;
const fail = (error: string, status: number) => Response.json({ error }, { status });

/** A moderator adds a recipe's photo: it goes into R2 and the recipe is pointed at it. */
export async function POST(request: Request) {
  const token = request.headers.get("authorization") ?? "";
  if (!token.startsWith("Bearer ")) return fail("Sign in first.", 401);
  const user = createClient(SUPABASE_URL, SUPABASE_KEY, {
    db: { schema: "recipes" }, auth: { persistSession: false }, global: { headers: { Authorization: token } },
  });
  const { data: admin } = await user.rpc("is_admin");
  if (admin !== true) return fail("Only site moderators can add photos.", 403);

  const slug = new URL(request.url).searchParams.get("slug") ?? "";
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return fail("Unknown recipe.", 400);
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return fail("That picture is too large.", 413);
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES) return fail("That picture is too large.", 413);
  // Go by the file itself, not by what the sender says it is.
  const head = new TextDecoder("latin1").decode(bytes.slice(0, 12));
  const type = head.startsWith("RIFF") && head.slice(8) === "WEBP" ? "image/webp" : head.startsWith("\xff\xd8\xff") ? "image/jpeg" : null;
  if (!type) return fail("Only WebP or JPEG pictures can be stored.", 415);

  const key = `photos/${slug}-${Date.now()}.${type === "image/webp" ? "webp" : "jpg"}`;
  const { RECIPE_IMAGES } = imageEnv();
  await RECIPE_IMAGES.put(key, bytes, { httpMetadata: { contentType: type } });
  const url = `${SITE.url}/images/${key}`;
  const { data, error } = await user.from("recipes").update({ image_url: url }).eq("slug", slug).select("slug");
  if (error || !data?.length) {
    await RECIPE_IMAGES.delete(key);
    return fail(error ? "Could not save the photo to the recipe." : "Unknown recipe.", error ? 500 : 404);
  }
  return Response.json({ url });
}
