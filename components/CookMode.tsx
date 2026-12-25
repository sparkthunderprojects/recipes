"use client";
import { useEffect, useRef, useState } from "react";
import { showIngredient, type Units } from "@/lib/amounts";
import type { Recipe } from "@/lib/types";
import { Step } from "./Step";
import { TimerTray } from "./Timers";

export function CookMode({ recipe, factor, units, note, onClose }: { recipe: Recipe; factor: number; units: Units; note: string; onClose: () => void }) {
  const [at, setAt] = useState(0);
  const [all, setAll] = useState(false);
  const [awake, setAwake] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef(0);
  const last = recipe.steps.length - 1;
  const go = (d: number) => setAt((a) => Math.min(last, Math.max(0, a + d)));

  useEffect(() => { dialog.current?.showModal(); }, []);

  useEffect(() => {
    let lock: WakeLockSentinel | undefined, gone = false;
    const request = async () => {
      try {
        const l = await navigator.wakeLock.request("screen");
        if (gone) void l.release(); else lock = l;
      } catch { setAwake(false); }
    };
    const back = () => { if (document.visibilityState === "visible") void request(); };
    void request();
    document.addEventListener("visibilitychange", back);
    return () => { gone = true; document.removeEventListener("visibilitychange", back); void lock?.release(); };
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const step = recipe.steps[at].toLowerCase();
  const used = recipe.ingredients.filter((i) => i.key.split(" ").some((w) => w.length > 2 && new RegExp(`\\b${w.replace(/[^a-z]/g, "")}(es|s)?\\b`).test(step)));
  const shown = all ? recipe.ingredients : used;

  return (
    <dialog ref={dialog} className="cook" onClose={onClose} aria-label={`Cooking ${recipe.title}`}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 70) go(d < 0 ? 1 : -1); }}>
      <div className="cook-top">
        <span>Step {at + 1} of {recipe.steps.length}</span>
        <button type="button" className="btn ghost" onClick={onClose}>Finish cooking</button>
      </div>
      <div className="progress"><div style={{ width: `${((at + 1) / recipe.steps.length) * 100}%` }} /></div>
      <div className="cook-body">
        {note && <p className="cook-note"><b>Your note:</b> {note}</p>}
        <p className="cook-step"><Step text={recipe.steps[at]} units={units} /></p>
        {shown.length > 0 && (
          <ul className="cook-ingredients">
            {shown.map((i, n) => { const s = showIngredient(i, factor, units); return <li key={n}><b>{s.amount}</b> {s.text}</li>; })}
          </ul>
        )}
        <button type="button" className="link" onClick={() => setAll(!all)}>{all ? "Show this step’s ingredients" : "Show all ingredients"}</button>
        {!awake && <p className="hint">This browser will not keep the screen on, so change your auto-lock setting while you cook.</p>}
      </div>
      <TimerTray />
      <div className="cook-nav">
        <button type="button" className="btn ghost" onClick={() => go(-1)} disabled={at === 0}>Previous</button>
        {at < last ? <button type="button" className="btn" onClick={() => go(1)}>Next step</button>
          : <button type="button" className="btn" onClick={onClose}>Done</button>}
      </div>
    </dialog>
  );
}
