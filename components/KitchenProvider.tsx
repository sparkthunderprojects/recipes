"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { db } from "@/lib/supabase";
import { EMPTY, mergeKitchens, type Kitchen } from "@/lib/kitchen";

type Ctx = {
  kitchen: Kitchen;
  update: (fn: (k: Kitchen) => Partial<Kitchen>) => void;
  user: User | null;
  ready: boolean;
  syncError: boolean;
};
const KitchenContext = createContext<Ctx | null>(null);
const KEY = "recipeverse.kitchen", OWNER = "recipeverse.owner";

function readLocal(): Kitchen {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return EMPTY; }
}
function write(key: string, value: string | null) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* private mode */ }
}
const readOwner = () => { try { return localStorage.getItem(OWNER); } catch { return null; } };

export function KitchenProvider({ children }: { children: React.ReactNode }) {
  const [kitchen, setKitchen] = useState<Kitchen>(EMPTY);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const current = useRef<Kitchen>(EMPTY);
  const userId = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const apply = useCallback((k: Kitchen) => {
    current.current = k;
    setKitchen(k);
    write(KEY, JSON.stringify(k));
  }, []);

  const push = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      if (!userId.current) return;
      const { error } = await db().from("kitchens")
        .upsert({ user_id: userId.current, data: current.current, updated_at: new Date().toISOString() });
      setSyncError(!!error);
    }, 700);
  }, []);

  const signedIn = useCallback(async (u: User) => {
    const { data, error } = await db().from("kitchens").select("data").maybeSingle();
    if (error) { setSyncError(true); return; }
    // Another person's leftovers on a shared device are never merged into this account.
    const owner = readOwner();
    const local = owner && owner !== u.id ? EMPTY : current.current;
    const remote: Kitchen | null = data ? { ...EMPTY, ...data.data } : null;
    const next = !remote ? local
      : owner === u.id ? (local.updatedAt > remote.updatedAt ? local : remote)
      : mergeKitchens(local, remote);
    userId.current = u.id;
    write(OWNER, u.id);
    apply(next);
    push();
  }, [apply, push]);

  useEffect(() => {
    apply(readLocal());
    setReady(true);
    const { data } = db().auth.onAuthStateChange((event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      // Deferred: calling the database inside this callback can deadlock the auth client.
      if (u && userId.current !== u.id) setTimeout(() => signedIn(u), 0);
      if (event === "SIGNED_OUT") {
        userId.current = null;
        clearTimeout(timer.current);
        write(OWNER, null);
        apply(EMPTY);
      }
    });
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) { current.current = readLocal(); setKitchen(current.current); } };
    window.addEventListener("storage", onStorage);
    return () => { data.subscription.unsubscribe(); window.removeEventListener("storage", onStorage); };
  }, [apply, signedIn]);

  const update = useCallback((fn: (k: Kitchen) => Partial<Kitchen>) => {
    apply({ ...current.current, ...fn(current.current), updatedAt: Date.now() });
    push();
  }, [apply, push]);

  return <KitchenContext.Provider value={{ kitchen, update, user, ready, syncError }}>{children}</KitchenContext.Provider>;
}

export function useKitchen() {
  const ctx = useContext(KitchenContext);
  if (!ctx) throw new Error("useKitchen needs KitchenProvider");
  return ctx;
}
