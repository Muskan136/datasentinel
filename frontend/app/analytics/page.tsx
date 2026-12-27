"use client";
import { useEffect, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Shell from "@/components/Shell";
import { CountUp, LiveBadge, Skeleton, useLive } from "@/components/ui";
import { api, type Analytics } from "@/lib/api";

const tip = { background: "var(--color-surface)", border: "1px solid var(--color-rule)", borderRadius: 6, fontSize: 12, color: "var(--color-ink)" };

function Inner() {
  const [days, setDays] = useState(30);
  const [a, setA] = useState<Analytics | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { setA(null); }, [days]);
  useLive(async () => { try { setA(await api<Analytics>(`/analytics?days=${days}`)); } catch (e) { setErr((e as Error).message); } }, 15000);
  if (err) return <p role="alert" className="text-crit">{err}</p>;
  if (!a || a.days !== days) return <div className="space-y-4"><Skeleton className="h-10 w-48" /><Skeleton className="h-24 w-full" /><Skeleton className="h-56 w-full" /></div>;
  const checks = Object.entries(a.by_check).map(([name, incidents]) => ({ name, incidents })).sort((x, y) => y.incidents - x.incidents);
  const tile = (label: string, node: React.ReactNode) => <div className="rounded-md border border-rule bg-surface p-4"><p className="text-xs text-mute">{label}</p><p className="mt-1 text-3xl font-semibold">{node}</p></div>;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-semibold tracking-tight">Analytics</h1><p className="mt-1 flex items-center gap-2 text-sm text-mute"><LiveBadge /> Incidents and data volume across all datasets</p></div>
        <label className="text-sm text-mute">Period <select className="ml-1 rounded border border-rule bg-surface px-2 py-1.5 text-ink" value={days} onChange={(e) => setDays(+e.target.value)}>{[7, 30, 90].map((d) => <option key={d} value={d}>Last {d} days</option>)}</select></label>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {tile("Incidents raised", <CountUp value={a.total} />)}
        {tile("Still open", <CountUp value={a.open} />)}
        {tile("Closed automatically", <CountUp value={a.auto_resolved} />)}
        {tile("Avg time to resolve", a.mttr_minutes === null ? <span className="text-base text-mute">no manual fixes yet</span> : <><CountUp value={Math.round(a.mttr_minutes)} /><span className="text-sm text-mute"> min</span></>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-md border border-rule bg-surface p-4">
          <h2 className="font-medium">Incidents per day</h2><p className="mb-3 text-xs text-mute">Spikes show when data broke.</p>
          <div className="h-56" role="img" aria-label="Incidents per day"><ResponsiveContainer width="100%" height="100%"><AreaChart data={a.daily}>
            <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#e5484d" stopOpacity={0.35} /><stop offset="100%" stopColor="#e5484d" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid stroke="var(--color-rule)" vertical={false} /><XAxis dataKey="date" stroke="var(--color-mute)" fontSize={11} tickFormatter={(d) => d.slice(5)} tickLine={false} /><YAxis allowDecimals={false} stroke="var(--color-mute)" fontSize={11} axisLine={false} tickLine={false} /><Tooltip contentStyle={tip} />
            <Area type="monotone" dataKey="incidents" stroke="#e5484d" strokeWidth={2} fill="url(#ga)" /></AreaChart></ResponsiveContainer></div>
        </section>
        <section className="rounded-md border border-rule bg-surface p-4">
          <h2 className="font-medium">Batches checked per day</h2><p className="mb-3 text-xs text-mute">Shows that monitoring is running.</p>
          <div className="h-56" role="img" aria-label="Batches per day"><ResponsiveContainer width="100%" height="100%"><BarChart data={a.daily}>
            <CartesianGrid stroke="var(--color-rule)" vertical={false} /><XAxis dataKey="date" stroke="var(--color-mute)" fontSize={11} tickFormatter={(d) => d.slice(5)} tickLine={false} /><YAxis allowDecimals={false} stroke="var(--color-mute)" fontSize={11} axisLine={false} tickLine={false} /><Tooltip contentStyle={tip} />
            <Bar dataKey="batches" fill="#4f7df0" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </section>
        <section className="rounded-md border border-rule bg-surface p-4">
          <h2 className="font-medium">Which checks fire most</h2><p className="mb-3 text-xs text-mute">Where your data is least reliable.</p>
          {checks.length === 0 ? <p className="text-sm text-mute">No incidents in this period.</p> : <div className="h-56" role="img" aria-label="Incidents by check"><ResponsiveContainer width="100%" height="100%"><BarChart data={checks} layout="vertical" margin={{ left: 20 }}>
            <CartesianGrid stroke="var(--color-rule)" horizontal={false} /><XAxis type="number" allowDecimals={false} stroke="var(--color-mute)" fontSize={11} /><YAxis type="category" dataKey="name" stroke="var(--color-mute)" fontSize={12} width={70} tickLine={false} /><Tooltip contentStyle={tip} />
            <Bar dataKey="incidents" fill="#9b6bf2" radius={[0, 3, 3, 0]} /></BarChart></ResponsiveContainer></div>}
        </section>
        <section className="rounded-md border border-rule bg-surface p-4">
          <h2 className="font-medium">Most affected columns</h2><p className="mb-3 text-xs text-mute">Fix these at the source first.</p>
          {a.top_columns.length === 0 ? <p className="text-sm text-mute">No column-level incidents in this period.</p> : (
            <ol className="space-y-2 text-sm">{a.top_columns.map((c, i) => <li key={c.column} className="flex items-center justify-between rounded bg-paper px-3 py-2"><span><span className="num mr-2 text-mute">{i + 1}.</span>{c.column}</span><span className="num font-medium">{c.incidents} incidents</span></li>)}</ol>)}
        </section>
      </div>
    </>
  );
}
export default function Page() { return <Shell>{() => <Inner />}</Shell>; }
