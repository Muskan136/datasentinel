"use client";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import IncidentList from "@/components/Incidents";
import Shell, { healthColor } from "@/components/Shell";
import { api, type Incident, type Me, type Summary } from "@/lib/api";

const COLORS = ["#818cf8", "#34d399", "#fbbf24", "#f87171", "#38bdf8", "#c084fc"];

function Chart({ title, data, keys, refLine }: { title: string; data: Record<string, number | string>[]; keys: string[]; refLine?: number[] }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
      <h3 className="mb-2 text-sm font-medium text-slate-300">{title}</h3>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="#1e293b" />
            <XAxis dataKey="n" stroke="#64748b" fontSize={11} />
            <YAxis stroke="#64748b" fontSize={11} />
            <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155" }} />
            <Legend />
            {refLine?.map((y) => <ReferenceLine key={y} y={y} stroke="#ef4444" strokeDasharray="4 4" />)}
            {keys.map((k, i) => <Line key={k} type="monotone" dataKey={k} stroke={COLORS[i % COLORS.length]} dot={false} strokeWidth={2} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function Inner({ me }: { me: Me }) {
  const id = useParams<{ id: string }>().id;
  const [s, setS] = useState<Summary | null>(null);
  const [inc, setInc] = useState<Incident[]>([]);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      setS(await api<Summary>(`/datasets/${id}/summary`));
      setInc(await api<Incident[]>(`/incidents?dataset_id=${id}`));
    } catch (e) { setErr((e as Error).message); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const { volume, nulls, drift, nullKeys, driftKeys } = useMemo(() => {
    const series = s?.series ?? [];
    const nullKeys = [...new Set(series.flatMap((p) => Object.entries(p.null_rates).filter(([, v]) => v > 0).map(([k]) => k)))];
    const driftKeys = [...new Set(series.flatMap((p) => Object.entries(p.psi).filter(([k]) => !k.toLowerCase().includes("id")).map(([k]) => k)))];
    return {
      volume: series.map((p, i) => ({ n: i + 1, rows: p.row_count })),
      nulls: series.map((p, i) => ({ n: i + 1, ...Object.fromEntries(nullKeys.map((k) => [k, +((p.null_rates[k] ?? 0) * 100).toFixed(1)])) })),
      drift: series.map((p, i) => ({ n: i + 1, ...Object.fromEntries(driftKeys.map((k) => [k, +(p.psi[k] ?? 0).toFixed(3)])) })),
      nullKeys, driftKeys,
    };
  }, [s]);

  if (err) return <p className="text-red-400">{err}</p>;
  if (!s) return <p className="text-slate-400">Loading…</p>;
  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{s.dataset.name}</h1>
          <p className="text-sm text-slate-400">{s.batches} batches · last data {s.last_batch_at ? new Date(s.last_batch_at).toLocaleString() : "never"}</p>
        </div>
        <div className="text-right">
          <div className={`text-5xl font-bold ${healthColor(s.health)}`}>{s.health}</div>
          <div className="text-xs text-slate-400">health score</div>
        </div>
      </div>
      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        <Chart title="Rows per batch (volume)" data={volume} keys={["rows"]} />
        <Chart title="Drift per column (PSI · red lines: 0.15 warn, 0.25 critical)" data={drift} keys={driftKeys} refLine={[0.15, 0.25]} />
        <Chart title="Null rate % per column" data={nulls} keys={nullKeys} />
      </div>
      <h2 className="mb-3 text-lg font-semibold">Incidents</h2>
      <IncidentList items={inc} me={me} onChange={load} />
    </>
  );
}
export default function Page() { return <Shell>{(me) => <Inner me={me} />}</Shell>; }
