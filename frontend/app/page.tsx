"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Shell, { ago, healthFill, healthText } from "@/components/Shell";
import { api, type Dataset, type Me, type Summary } from "@/lib/api";

function Overview({ me }: { me: Me }) {
  const [rows, setRows] = useState<Summary[] | null>(null);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const ds = await api<Dataset[]>("/datasets");
    const all = await Promise.all(ds.map((d) => api<Summary>(`/datasets/${d.id}/summary`)));
    setRows(all.sort((a, b) => a.health - b.health));   // worst first
  }, []);
  useEffect(() => { load().catch((e) => setErr(e.message)); }, [load]);
  const act = async (fn: () => Promise<unknown>) => { setErr(""); try { await fn(); await load(); } catch (e) { setErr((e as Error).message); } };
  const canEdit = me.role !== "viewer";
  const btn = "rounded border border-rule bg-surface px-3 py-2 text-sm hover:bg-paper";
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Datasets</h1>
          <p className="text-sm text-mute">Sorted by health, least healthy first.</p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <input aria-label="Dataset name" className="rounded border border-rule bg-surface px-3 py-2 text-sm" placeholder="New dataset name" value={name} onChange={(e) => setName(e.target.value)} />
            <button className="rounded bg-brand px-3 py-2 text-sm font-medium text-white hover:opacity-90" onClick={() => act(async () => { await api("/datasets", { method: "POST", body: JSON.stringify({ name }) }); setName(""); })}>Add dataset</button>
            {me.role === "admin" && <button className={btn} onClick={() => act(() => api("/admin/seed-demo", { method: "POST" }))}>Load demo data</button>}
          </div>
        )}
      </div>
      {err && <p role="alert" className="mb-3 text-sm text-crit">{err}</p>}
      {rows === null ? <p className="text-mute">Loading…</p> : rows.length === 0 ? (
        <div className="rounded-md border border-dashed border-rule bg-surface p-10 text-center">
          <p className="font-medium">No datasets yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-mute">Add a dataset, then send it batches through the API or Python SDK. Admins can also load a sample stream with five known faults.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-rule bg-surface">
          <div className="hidden grid-cols-[2fr_2fr_1.5fr_1fr_1fr] gap-4 border-b border-rule bg-paper px-4 py-2 text-xs font-medium text-mute md:grid">
            <span>Dataset</span><span>Health</span><span>Open incidents</span><span>Batches</span><span>Last data</span>
          </div>
          {rows.map((s) => (
            <Link key={s.dataset.id} href={`/datasets/${s.dataset.id}`} className="grid gap-2 border-b border-rule px-4 py-4 last:border-0 hover:bg-paper md:grid-cols-[2fr_2fr_1.5fr_1fr_1fr] md:items-center md:gap-4">
              <span className="font-medium">{s.dataset.name}</span>
              <span className="flex items-center gap-3">
                <span className="h-2 w-full max-w-40 rounded-full bg-rule"><span className={`block h-2 rounded-full ${healthFill(s.health)}`} style={{ width: `${s.health}%` }} /></span>
                <span className={`num w-8 text-sm font-semibold ${healthText(s.health)}`}>{s.health}</span>
              </span>
              <span className="num text-sm">
                {s.open_incidents.critical + s.open_incidents.warning + s.open_incidents.info === 0 ? <span className="text-ok">None</span> : (
                  <>{s.open_incidents.critical > 0 && <span className="mr-2 text-crit">{s.open_incidents.critical} critical</span>}{s.open_incidents.warning > 0 && <span className="mr-2 text-warn">{s.open_incidents.warning} warning</span>}{s.open_incidents.info > 0 && <span className="text-brand">{s.open_incidents.info} info</span>}</>
                )}
              </span>
              <span className="num text-sm text-mute">{s.batches} batches</span>
              <span className="text-sm text-mute">{ago(s.last_batch_at)}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
export default function Home() { return <Shell>{(me) => <Overview me={me} />}</Shell>; }
