"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Ask from "@/components/Ask";
import Batches from "@/components/Batches";
import DatasetTools from "@/components/DatasetTools";
import IncidentList from "@/components/Incidents";
import Shell, { ago } from "@/components/Shell";
import Simulator from "@/components/Simulator";
import { Gauge, Heartbeat, LiveBadge, Skeleton, useLive } from "@/components/ui";
import { api, type Incident, type Me, type Summary } from "@/lib/api";

const COLORS = ["#4f7df0", "#2fb58a", "#d89a2b", "#9b6bf2", "#1fa2b8"];
type Row = Record<string, number | string>;

function Chart({ title, note, data, keys, lines, marks, ids, onPick }: { title: string; note: string; data: Row[]; keys: string[]; lines?: number[]; marks: number[]; ids: number[]; onPick: (id: number) => void }) {
  const [hidden, setHidden] = useState<string[]>([]);
  return (
    <section className="card p-4">
      <h3 className="font-medium">{title}</h3>
      <p className="mb-3 text-xs text-mute">{note}</p>
      <div className="h-56" role="img" aria-label={title}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} style={{ cursor: "pointer" }} onClick={(st) => { const i = Number(st?.activeTooltipIndex); if (Number.isFinite(i) && ids[i]) onPick(ids[i]); }}>
            <defs>{keys.map((k, i) => <linearGradient key={k} id={`g-${title}-${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={COLORS[i % 5]} stopOpacity={0.35} /><stop offset="100%" stopColor={COLORS[i % 5]} stopOpacity={0} /></linearGradient>)}</defs>
            <CartesianGrid stroke="var(--color-rule)" vertical={false} />
            <XAxis dataKey="n" stroke="var(--color-mute)" fontSize={11} tickLine={false} />
            <YAxis stroke="var(--color-mute)" fontSize={11} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ background: "var(--color-surface)", border: "1px solid var(--color-rule)", borderRadius: 6, fontSize: 12, color: "var(--color-ink)" }} />
            {keys.length > 1 && <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, cursor: "pointer" }} onClick={(e) => { const k = String(e.dataKey); setHidden((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k])); }} />}
            {lines?.map((y) => <ReferenceLine key={y} y={y} stroke="#e5484d" strokeDasharray="4 4" />)}
            {marks.map((x) => <ReferenceLine key={`m${x}`} x={x} stroke="#e5484d" strokeOpacity={0.4} />)}
            {keys.map((k, i) => <Area key={k} hide={hidden.includes(k)} type="monotone" dataKey={k} stroke={COLORS[i % 5]} strokeWidth={2} fill={`url(#g-${title}-${i})`} />)}
          </AreaChart>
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
  const [open, setOpen] = useState<number | null>(null);
  const load = useCallback(async () => {
    try { setS(await api<Summary>(`/datasets/${id}/summary`)); setInc(await api<Incident[]>(`/incidents?dataset_id=${id}`)); }
    catch (e) { setErr((e as Error).message); }
  }, [id]);
  useLive(load, 6000);
  const pick = (b: number) => { setOpen(b); setTimeout(() => document.getElementById(`batch-${b}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60); };

  const d = useMemo(() => {
    const series = s?.series ?? [];
    const nullKeys = [...new Set(series.flatMap((p) => Object.entries(p.null_rates).filter(([, v]) => v > 0).map(([k]) => k)))];
    const driftKeys = [...new Set(series.flatMap((p) => Object.keys(p.psi)))].filter((k) => !/id$/i.test(k));
    const idx = new Map(series.map((p, i) => [p.batch_id, i + 1]));
    return {
      volume: series.map((p, i) => ({ n: i + 1, rows: p.row_count })),
      nulls: series.map((p, i) => ({ n: i + 1, ...Object.fromEntries(nullKeys.map((k) => [k, +((p.null_rates[k] ?? 0) * 100).toFixed(1)])) })),
      drift: series.map((p, i) => ({ n: i + 1, ...Object.fromEntries(driftKeys.map((k) => [k, +(p.psi[k] ?? 0).toFixed(3)])) })),
      nullKeys, driftKeys, ids: series.map((p) => p.batch_id),
      marks: [...new Set(inc.filter((i) => i.batch_id && idx.has(i.batch_id)).map((i) => idx.get(i.batch_id!)!))],
    };
  }, [s, inc]);

  if (err) return <p role="alert" className="text-crit">{err}</p>;
  if (!s) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-32 w-full" /><Skeleton className="h-56 w-full" /></div>;
  const openCount = inc.filter((i) => i.status !== "resolved").length;
  return (
    <>
      <Link href="/datasets" className="text-sm text-mute hover:text-ink">← All datasets</Link>
      <div className="mb-6 mt-3 flex flex-wrap items-center justify-between gap-6 card p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-semibold tracking-tight">{s.dataset.name}</h1><LiveBadge /></div>
          <p className="mt-1 text-sm text-mute">{s.batches} batches · last data {ago(s.last_batch_at)} · {openCount === 0 ? "all checks passing" : `${openCount} open ${openCount === 1 ? "incident" : "incidents"}`}</p>
          <div className="mt-4"><p className="mb-1.5 text-xs text-mute">Batch history (click a cell to inspect it)</p><Heartbeat series={s.series} incidents={inc} onPick={pick} active={open} /></div>
        </div>
        <Gauge value={s.health} />
      </div>
      {s.dataset.name === "orders-demo" && me.role !== "viewer" && <Simulator id={id} onDone={load} />}
      {me.role !== "viewer" && <DatasetTools id={id} me={me} onDone={load} />}
      <Ask id={id} />
      <h2 className="mb-3 text-lg font-semibold">What needs attention</h2>
      <IncidentList items={inc} me={me} onChange={load} />
      <h2 className="mb-1 mt-10 text-lg font-semibold">Trends</h2>
      <p className="mb-3 text-sm text-mute">Faint red lines mark batches where an incident was raised. Click a chart to inspect that batch; click a legend name to hide or show a series.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Chart title="Rows per batch" note="A sudden drop or spike usually means a partial or replayed load." data={d.volume} keys={["rows"]} marks={d.marks} ids={d.ids} onPick={pick} />
        <Chart title="Drift per column" note="PSI above 0.10 is a warning, above 0.25 is critical." data={d.drift} keys={d.driftKeys} lines={[0.1, 0.25]} marks={d.marks} ids={d.ids} onPick={pick} />
        <Chart title="Null rate (%) per column" note="Columns with no missing values are hidden." data={d.nulls} keys={d.nullKeys} marks={d.marks} ids={d.ids} onPick={pick} />
      </div>
      <h2 className="mb-3 mt-10 text-lg font-semibold">Recent batches</h2>
      <Batches id={id} incidents={inc} refresh={s.batches + inc.length} open={open} setOpen={setOpen} />
    </>
  );
}
export default function Page() { return <Shell>{(me) => <Inner me={me} />}</Shell>; }
