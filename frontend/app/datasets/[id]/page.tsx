"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Batches from "@/components/Batches";
import IncidentList from "@/components/Incidents";
import Simulator from "@/components/Simulator";
import Shell, { ago, healthFill, healthText } from "@/components/Shell";
import { api, type Incident, type Me, type Summary } from "@/lib/api";

const COLORS = ["#2457d6", "#1b8a6b", "#b7791f", "#8b5cf6", "#0e7490"];
type Row = Record<string, number | string>;

function Chart({ title, note, data, keys, lines, marks }: { title: string; note: string; data: Row[]; keys: string[]; lines?: number[]; marks: number[] }) {
  return (
    <section className="rounded-md border border-rule bg-surface p-4">
      <h3 className="font-medium">{title}</h3>
      <p className="mb-3 text-xs text-mute">{note}</p>
      <div className="h-56" role="img" aria-label={title}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="#e8edf2" vertical={false} />
            <XAxis dataKey="n" stroke="#8a97a8" fontSize={11} tickLine={false} />
            <YAxis stroke="#8a97a8" fontSize={11} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ border: "1px solid #dde3ea", borderRadius: 6, fontSize: 12 }} />
            {keys.length > 1 && <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />}
            {lines?.map((y) => <ReferenceLine key={y} y={y} stroke="#c62f2f" strokeDasharray="4 4" />)}
            {marks.map((x) => <ReferenceLine key={`m${x}`} x={x} stroke="#c62f2f" strokeOpacity={0.35} />)}
            {keys.map((k, i) => <Line key={k} type="monotone" dataKey={k} stroke={COLORS[i % COLORS.length]} dot={false} strokeWidth={2} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Inner({ me }: { me: Me }) {
  const id = useParams<{ id: string }>().id;
  const [s, setS] = useState<Summary | null>(null);
  const [inc, setInc] = useState<Incident[]>([]);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try { setS(await api<Summary>(`/datasets/${id}/summary`)); setInc(await api<Incident[]>(`/incidents?dataset_id=${id}`)); }
    catch (e) { setErr((e as Error).message); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const d = useMemo(() => {
    const series = s?.series ?? [];
    const nullKeys = [...new Set(series.flatMap((p) => Object.entries(p.null_rates).filter(([, v]) => v > 0).map(([k]) => k)))];
    const driftKeys = [...new Set(series.flatMap((p) => Object.keys(p.psi)))].filter((k) => !/id$/i.test(k));
    const idx = new Map(series.map((p, i) => [p.batch_id, i + 1]));
    return {
      volume: series.map((p, i) => ({ n: i + 1, rows: p.row_count })),
      nulls: series.map((p, i) => ({ n: i + 1, ...Object.fromEntries(nullKeys.map((k) => [k, +((p.null_rates[k] ?? 0) * 100).toFixed(1)])) })),
      drift: series.map((p, i) => ({ n: i + 1, ...Object.fromEntries(driftKeys.map((k) => [k, +(p.psi[k] ?? 0).toFixed(3)])) })),
      nullKeys, driftKeys,
      marks: [...new Set(inc.filter((i) => i.batch_id && idx.has(i.batch_id)).map((i) => idx.get(i.batch_id!)!))],
    };
  }, [s, inc]);

  if (err) return <p role="alert" className="text-crit">{err}</p>;
  if (!s) return <p className="text-mute">Loading…</p>;
  const openCount = inc.filter((i) => i.status !== "resolved").length;
  return (
    <>
      <Link href="/" className="text-sm text-mute hover:text-ink">← All datasets</Link>
      <div className="mb-8 mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{s.dataset.name}</h1>
          <p className="mt-1 text-sm text-mute">{s.batches} batches · last data {ago(s.last_batch_at)} · {openCount === 0 ? "all checks passing" : `${openCount} open ${openCount === 1 ? "incident" : "incidents"}`}</p>
        </div>
        <div className="w-48">
          <div className="flex items-baseline justify-between"><span className="text-sm text-mute">Health</span><span className={`num text-2xl font-semibold ${healthText(s.health)}`}>{s.health}<span className="text-sm text-mute">/100</span></span></div>
          <div className="mt-1 h-2 rounded-full bg-rule"><div className={`h-2 rounded-full ${healthFill(s.health)}`} style={{ width: `${s.health}%` }} /></div>
        </div>
      </div>
      {s.dataset.name === "orders-demo" && me.role !== "viewer" && <Simulator id={id} onDone={load} />}
      <h2 className="mb-3 text-lg font-semibold">What needs attention</h2>
      <IncidentList items={inc} me={me} onChange={load} />
      <h2 className="mb-3 mt-10 text-lg font-semibold">Trends</h2>
      <p className="mb-3 text-sm text-mute">Faint red lines mark batches where an incident was raised.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Chart title="Rows per batch" note="A sudden drop or spike usually means a partial or replayed load." data={d.volume} keys={["rows"]} marks={d.marks} />
        <Chart title="Drift per column" note="PSI above 0.15 is a warning, above 0.25 is critical." data={d.drift} keys={d.driftKeys} lines={[0.15, 0.25]} marks={d.marks} />
        <Chart title="Null rate (%) per column" note="Columns with no missing values are hidden." data={d.nulls} keys={d.nullKeys} marks={d.marks} />
      </div>
      <h2 className="mb-3 mt-10 text-lg font-semibold">Recent batches</h2>
      <p className="mb-3 text-sm text-mute">Select a batch to see what was measured in it.</p>
      <Batches id={id} incidents={inc} refresh={s.batches + inc.length} />
    </>
  );
}
export default function Page() { return <Shell>{(me) => <Inner me={me} />}</Shell>; }
