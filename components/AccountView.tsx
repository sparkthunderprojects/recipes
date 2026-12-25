"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { db } from "@/lib/supabase";
import { useKitchen } from "./KitchenProvider";

export function AccountView() {
  const { user } = useKitchen();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    if (!user) { setAdmin(false); return; }
    db().rpc("is_admin").then(({ data }) => setAdmin(!!data));
  }, [user]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")), password = String(f.get("password"));
    setBusy(true);
    setMessage("");
    const { data, error } = mode === "in"
      ? await db().auth.signInWithPassword({ email, password })
      : await db().auth.signUp({ email, password, options: { data: { display_name: String(f.get("name")).trim() }, emailRedirectTo: `${location.origin}/account` } });
    setBusy(false);
    if (error) setMessage(error.message);
    else if (!data.session) setMessage("Check your email and follow the link to finish signing up.");
  }

  if (user) {
    return (
      <>
        <p>Signed in as <b>{user.email}</b>. Your saved recipes, list, plan and notes follow you between devices.</p>
        <div className="actions">
          <Link className="btn" href="/submit">Share a recipe</Link>
          {admin && <Link className="btn ghost" href="/admin">Review submissions</Link>}
          <button type="button" className="btn ghost" onClick={() => db().auth.signOut({ scope: "local" })}>Sign out</button>
        </div>
      </>
    );
  }
  return (
    <>
      <div className="segment" role="group" aria-label="Sign in or create an account">
        <button type="button" aria-pressed={mode === "in"} onClick={() => setMode("in")}>Sign in</button>
        <button type="button" aria-pressed={mode === "up"} onClick={() => setMode("up")}>Create account</button>
      </div>
      <p className="hint">One Sparkthunder ID works here and across Sparkthunder sites.</p>
      <form onSubmit={submit} className="form narrow">
        {mode === "up" && <label>Name shown to other cooks<input name="name" required maxLength={40} autoComplete="nickname" /></label>}
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        <label>Password<input name="password" type="password" required minLength={8} autoComplete={mode === "in" ? "current-password" : "new-password"} /></label>
        <button className="btn" disabled={busy}>{mode === "in" ? "Sign in" : "Create account"}</button>
        <p role="alert" className="error">{message}</p>
      </form>
    </>
  );
}
