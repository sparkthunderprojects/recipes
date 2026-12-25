import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";

const make = () => createClient(SUPABASE_URL, SUPABASE_KEY, { db: { schema: "recipes" } });
let browser: ReturnType<typeof make> | undefined;

/** One shared client in the browser (it holds the session); a fresh anonymous one on the server. */
export function db() {
  if (typeof window === "undefined") return make();
  return (browser ??= make());
}
