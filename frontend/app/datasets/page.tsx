"use client";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import Shell, { ago, healthFill, healthText } from "@/components/Shell";
import Activity from "@/components/Activity";
import Sparkline from "@/components/Sparkline";
import { CountUp, LiveBadge, Skeleton, useLive, useToast } from "@/components/ui";
import { api, type Me, type Overview } from "@/lib/api";

function Tile({ label, children, tone = "" }: { label: string; children: React.ReactNode; tone?: string }) {
  return <div className="card p-4"><p className="text-xs text-mute">{label}</p><p className={`mt-1 text-3xl font-semibold ${tone}`}>{children}</p></div>;
}

function Overview({ me }: { me: Me }) {
  const [rows, setRows] = useState<Overview[] | null>(null);
  const [name, setName] = useState("");
  const toast = useToast();
  const [loadErr, setLoadErr] = useState("");
  const load = async () => {
    try {
      setRows(await api<Overview[]>("/overview"));        // one request for every dataset, already sorted worst-first
    } catch (e) {
      if (!/not found/i.test((e as Error).message)) { setLoadErr((e as Error).message); throw e; }
      // The API server is an older version without /overview: fall back to one request per dataset
      const ds = await api<{ id: number }[]>("/datasets");
      const all = await Promise.all(ds.map((d) => api<Overview>(`/datasets/${d.id}/summary`)));
      setRows(all.sort((x, y) => x.health - y.health));
    }
    setLoadErr("");
  };
  useLive(load, 8000);
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); await load(); toast(ok, "ok"); } catch (e) { toast((e as Error).message, "error"); } };
  const canEdit = me.role !== "viewer";
  const crit = rows?.reduce((a, s) => a + s.open_incidents.critical, 0) ?? 0;
  const avg = rows && rows.length ? Math.round(rows.reduce((a, s) => a + s.health, 0) / rows.length) : 0;
  const batches = rows?.reduce((a, s) => a + s.batches, 0) ?? 0;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-semibold tracking-tight">Datasets</h1><p className="mt-1 flex items-center gap-2 text-sm text-mute"><LiveBadge /> Updates automatically</p></div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <input aria-label="Dataset name" className="rounded border border-rule bg-surface px-3 py-2 text-sm" placeholder="New dataset name" value={name} onChange={(e) => setName(e.target.value)} />
            <button disabled={name.trim().length < 2} className="rounded bg-brand-solid px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50" onClick={() => act(async () => { await api("/datasets", { method: "POST", body: JSON.stringify({ name }) }); setName(""); }, "Dataset added")}>Add dataset</button>
            {me.role === "admin" && <button className="rounded border border-rule bg-surface px-3 py-2 text-sm hover:bg-paper" onClick={() => act(() => api("/admin/seed-demo", { method: "POST" }), "Demo data loaded")}>Load demo data</button>}
          </div>
        )}
      </div>
      {loadErr && <p role="alert" className="mb-3 rounded border border-crit/30 bg-crit/10 px-3 py-2 text-sm text-crit">Could not load datasets: {loadErr}. If the server was asleep, wait a minute; it retries automatically.</p>}
      {rows === null ? <div className="space-y-3"><Skeleton className="h-20 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div> : rows.length === 0 ? (
        <div className="rounded-md border border-dashed border-rule bg-surface p-10 text-center"><p className="font-medium">No datasets yet</p><p className="mx-auto mt-1 max-w-md text-sm text-mute">Add a dataset, then send it batches through the API or Python SDK. Admins can also load a sample stream with five known faults.</p></div>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label="Datasets"><CountUp value={rows.length} /></Tile>
            <Tile label="Average health" tone={healthText(avg)}><CountUp value={avg} /></Tile>
            <Tile label="Critical incidents" tone={crit ? "text-crit" : "text-ok"}><CountUp value={crit} /></Tile>
            <Tile label="Batches checked"><CountUp value={batches} /></Tile>
          </div>
          <div className="grid gap-6 lg:grid-cols-[1fr_300px]"><div className="space-y-6"><div className="overflow-hidden card">
            <div className="hidden grid-cols-[1.4fr_1.6fr_1.2fr_120px_1fr] gap-4 border-b border-rule bg-paper px-4 py-2 text-xs font-medium text-mute md:grid"><span>Dataset</span><span>Health</span><span>Open incidents</span><span>Recent rows</span><span>Last data</span></div>
            {rows.map((s, i) => (
              <motion.div key={s.dataset.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Link href={`/datasets/${s.dataset.id}`} className="grid gap-2 border-b border-rule px-4 py-4 last:border-0 hover:bg-paper md:grid-cols-[1.4fr_1.6fr_1.2fr_120px_1fr] md:items-center md:gap-4">
                  <span className="font-medium">{s.dataset.name}</span>
                  <span className="flex items-center gap-3">
                    <span className="h-2 w-full max-w-40 rounded-full bg-rule"><span className={`block h-2 rounded-full transition-all duration-700 ${healthFill(s.health)}`} style={{ width: `${s.health}%` }} /></span>
                    <span className={`num w-8 text-sm font-semibold ${healthText(s.health)}`}>{s.health}</span>
                  </span>
                  <span className="num text-sm">{s.open_incidents.critical + s.open_incidents.warning + s.open_incidents.info === 0 ? <span className="text-ok">None</span> : (<>{s.open_incidents.critical > 0 && <span className="mr-2 text-crit">{s.open_incidents.critical} critical</span>}{s.open_incidents.warning > 0 && <span className="mr-2 text-warn">{s.open_incidents.warning} warning</span>}{s.open_incidents.info > 0 && <span className="text-brand">{s.open_incidents.info} info</span>}</>)}</span>
                  <span className="hidden md:block"><Sparkline points={s.trend ?? []} /></span>
                  <span className="text-sm text-mute">{ago(s.last_batch_at)}</span>
                </Link>
              </motion.div>
            ))}
          </div></div><Activity /></div>
        </>
      )}
    </>
  );
}
export default function Home() { return <Shell>{(me) => <Overview me={me} />}</Shell>; }
