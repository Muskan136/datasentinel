"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Shell, { healthColor } from "@/components/Shell";
import { api, type Dataset, type Me, type Summary } from "@/lib/api";

function Overview({ me }: { me: Me }) {
  const [rows, setRows] = useState<Summary[] | null>(null);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const ds = await api<Dataset[]>("/datasets");
    setRows(await Promise.all(ds.map((d) => api<Summary>(`/datasets/${d.id}/summary`))));
  }, []);
  useEffect(() => { load().catch((e) => setErr(e.message)); }, [load]);

  async function seed() {
    setErr("");
    try { await api("/admin/seed-demo", { method: "POST" }); await load(); }
    catch (e) { setErr((e as Error).message); }
  }

  async function create() {
    setErr("");
    try { await api("/datasets", { method: "POST", body: JSON.stringify({ name }) }); setName(""); await load(); }
    catch (e) { setErr((e as Error).message); }
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold">Monitored datasets</h1>
        {me.role !== "viewer" && (
          <div className="flex gap-2">
            <input className="rounded bg-slate-800 p-2 text-sm" placeholder="New dataset name" value={name} onChange={(e) => setName(e.target.value)} />
            <button onClick={create} className="rounded bg-indigo-600 px-3 text-sm hover:bg-indigo-500">Add</button>
            {me.role === "admin" && <button onClick={seed} className="rounded border border-slate-600 px-3 text-sm hover:bg-slate-800">Load demo data</button>}
          </div>
        )}
      </div>
      {err && <p className="mb-3 text-sm text-red-400">{err}</p>}
      {rows === null ? <p className="text-slate-400">Loading…</p> : rows.length === 0 ? (
        <p className="rounded-lg border border-slate-800 p-6 text-slate-400">No datasets yet. Create one, then send batches with the API or the Python SDK.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((s) => (
            <Link key={s.dataset.id} href={`/datasets/${s.dataset.id}`} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 hover:border-indigo-500">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">{s.dataset.name}</h2>
                <span className={`text-3xl font-bold ${healthColor(s.health)}`}>{s.health}</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">health score · {s.batches} batches</p>
              <div className="mt-3 flex gap-2 text-xs">
                <span className="rounded bg-red-500/15 px-2 py-0.5 text-red-300">{s.open_incidents.critical} critical</span>
                <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-300">{s.open_incidents.warning} warning</span>
                <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-300">{s.open_incidents.info} info</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

export default function Home() { return <Shell>{(me) => <Overview me={me} />}</Shell>; }
