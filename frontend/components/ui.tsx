"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Incident, Summary } from "@/lib/api";

/* ---------- toasts ---------- */
type Toast = { id: number; msg: string; kind: "ok" | "error" | "info" };
const ToastCtx = createContext<(msg: string, kind?: Toast["kind"]) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function Providers({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((msg: string, kind: Toast["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setList((l) => [...l.slice(-3), { id, msg, kind }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 4500);
  }, []);
  useEffect(() => { const t = localStorage.getItem("ds_theme"); if (t) document.documentElement.dataset.theme = t; }, []);
  const tone = { ok: "border-ok text-ok", error: "border-crit text-crit", info: "border-brand text-brand" };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
        {list.map((t) => <div key={t.id} role="status" className={`cell-in pointer-events-auto max-w-md rounded-md border bg-surface px-4 py-2.5 text-sm shadow-lg ${tone[t.kind]}`}>{t.msg}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- live polling ---------- */
export function useLive(fn: () => Promise<unknown> | void, ms = 8000) {
  const ref = useRef(fn);
  ref.current = fn;
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    let alive = true;
    const run = async () => { if (!document.hidden) { try { await ref.current(); if (alive) setTicks((t) => t + 1); } catch {} } };
    run();
    const t = setInterval(run, ms);
    return () => { alive = false; clearInterval(t); };
  }, [ms]);
  return ticks;
}
export const LiveBadge = () => (
  <span className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-surface px-2.5 py-1 text-xs text-mute"><span className="live-dot h-2 w-2 rounded-full bg-ok" />Live</span>
);

/* ---------- visuals ---------- */
export const Skeleton = ({ className = "h-5 w-full" }: { className?: string }) => <div className={`skeleton ${className}`} aria-hidden />;

export function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = from.current, t0 = performance.now(), dur = 700;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      setShown(Math.round(start + (value - start) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step); else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className={`num ${className}`}>{shown}</span>;
}

export function Gauge({ value }: { value: number }) {
  const r = 52, c = 2 * Math.PI * r;
  const color = value >= 80 ? "var(--color-ok)" : value >= 50 ? "var(--color-warn)" : "var(--color-crit)";
  return (
    <div className="relative h-32 w-32" role="img" aria-label={`Health ${value} out of 100`}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--color-rule)" strokeWidth="10" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} style={{ transition: "stroke-dashoffset .9s cubic-bezier(.2,.8,.2,1), stroke .4s" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center"><CountUp value={value} className="text-3xl font-semibold" /><span className="text-xs text-mute">health</span></div>
    </div>
  );
}

/* One cell per batch: green clean, amber warning, red critical. Click to inspect. */
export function Heartbeat({ series, incidents, onPick, active }: { series: Summary["series"]; incidents: Incident[]; onPick: (id: number) => void; active: number | null }) {
  const level = (id: number) => {
    const here = incidents.filter((i) => i.batch_id === id);
    return here.some((i) => i.severity === "critical") ? "crit" : here.length ? "warn" : "ok";
  };
  const bg = { ok: "bg-ok/70", warn: "bg-warn", crit: "bg-crit" };
  return (
    <div className="flex flex-wrap gap-1" role="list" aria-label="Batch history">
      {series.map((p, i) => {
        const l = level(p.batch_id);
        return (
          <button key={p.batch_id} role="listitem" onClick={() => onPick(p.batch_id)} title={`Batch ${p.batch_id}: ${p.row_count} rows${l === "ok" ? ", clean" : l === "warn" ? ", warning" : ", critical"}`}
            style={{ animationDelay: `${Math.min(i, 40) * 18}ms` }} aria-label={`Batch ${p.batch_id}, ${l}`}
            className={`cell-in h-6 w-3.5 rounded-sm ${bg[l]} ${active === p.batch_id ? "ring-2 ring-ink ring-offset-1 ring-offset-surface" : "hover:opacity-70"}`} />
        );
      })}
    </div>
  );
}

/* Login hero: a purely illustrative monitor that randomly "breaks" and recovers. */
export function HeroPulse() {
  const [cells, setCells] = useState<number[]>(() => Array(36).fill(0));
  useEffect(() => {
    const t = setInterval(() => setCells((c) => { const n = [...c]; const i = Math.floor(Math.random() * n.length); n[i] = n[i] ? 0 : Math.random() < 0.5 ? 2 : 1; return n; }), 700);
    return () => clearInterval(t);
  }, []);
  const bg = ["bg-ok/70", "bg-warn", "bg-crit"];
  return (
    <div className="rounded-lg border border-rule bg-surface p-4">
      <div className="mb-3 flex items-center justify-between text-xs text-mute"><span>Example: batches arriving</span><LiveBadge /></div>
      <div className="grid grid-cols-12 gap-1">{cells.map((c, i) => <div key={i} className={`h-7 rounded-sm transition-colors duration-500 ${bg[c]}`} />)}</div>
      <p className="mt-3 text-xs text-mute">Illustration only. Green is clean, amber is a warning, red is a critical incident.</p>
    </div>
  );
}
