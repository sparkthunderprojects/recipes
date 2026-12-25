"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";

type Timer = { id: number; label: string; end: number; done: boolean };
type Ctx = { start: (label: string, seconds: number) => void; timers: Timer[]; now: number; cancel: (id: number) => void };
const TimerContext = createContext<Ctx>({ start: () => {}, timers: [], now: 0, cancel: () => {} });
export const useStartTimer = () => useContext(TimerContext).start;

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const [timers, setTimers] = useState<Timer[]>([]);
  const [now, setNow] = useState(0);
  const audio = useRef<AudioContext | null>(null);

  function start(label: string, seconds: number) {
    audio.current ??= new AudioContext(); // must be created by a tap
    setNow(Date.now());
    setTimers((t) => [...t, { id: Date.now(), label, end: Date.now() + seconds * 1000, done: false }]);
  }

  const running = timers.some((t) => !t.done);
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => {
      const time = Date.now();
      setNow(time);
      setTimers((list) => {
        if (!list.some((t) => !t.done && t.end <= time)) return list;
        return list.map((t) => (!t.done && t.end <= time ? { ...t, done: true } : t));
      });
    }, 500);
    return () => clearInterval(tick);
  }, [running]);

  const finished = timers.filter((t) => t.done).length;
  useEffect(() => {
    const ctx = audio.current;
    if (!finished || !ctx) return;
    const beep = () => [0, 0.25, 0.5].forEach((at) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.value = 0.15;
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + 0.15);
    });
    beep();
    const repeat = setInterval(beep, 3000);
    return () => clearInterval(repeat);
  }, [finished]);

  const cancel = (id: number) => setTimers((l) => l.filter((x) => x.id !== id));

  return <TimerContext.Provider value={{ start, timers, now, cancel }}>{children}</TimerContext.Provider>;
}

const clock = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};

/** Rendered wherever the cook is looking: on the page, or inside the full-screen view. */
export function TimerTray() {
  const { timers, now, cancel } = useContext(TimerContext);
  if (!timers.length) return null;
  return (
    <div className="timers" role="region" aria-label="Kitchen timers">
      {timers.map((t) => (
        <div key={t.id} className={t.done ? "timer done" : "timer"} role={t.done ? "alert" : undefined}>
          <b>{t.done ? "Time’s up" : clock(Math.max(0, Math.ceil((t.end - now) / 1000)))}</b>
          <span>{t.label}</span>
          <button type="button" onClick={() => cancel(t.id)}>{t.done ? "Stop" : "Cancel"}</button>
        </div>
      ))}
    </div>
  );
}
