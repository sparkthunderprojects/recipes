"use client";
import { showStep, stepParts, type Units } from "@/lib/amounts";
import { useStartTimer } from "./Timers";

export function Step({ text, units }: { text: string; units: Units }) {
  const start = useStartTimer();
  return (
    <>
      {stepParts(showStep(text, units)).map((p, i) =>
        typeof p === "string" ? p : (
          <button key={i} type="button" className="time" title={`Start a ${p.label} timer`}
            onClick={(e) => { e.stopPropagation(); start(p.label, p.seconds); }}>{p.label}</button>
        ))}
    </>
  );
}
