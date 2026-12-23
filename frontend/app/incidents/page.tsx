"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import IncidentList from "@/components/Incidents";
import Shell, { sevBadge } from "@/components/Shell";
import { useToast } from "@/components/ui";
import { api, download, type Incident, type Me } from "@/lib/api";

function Inner({ me }: { me: Me }) {
  const [items, setItems] = useState<Incident[]>([]);
  const [status, setStatus] = useState("open");
  const [sev, setSev] = useState("all");
  const [q, setQ] = useState("");
  const toast = useToast();
  const load = useCallback(() => api<Incident[]>(`/incidents${status === "all" ? "" : `?status=${status}`}`).then(setItems), [status]);
  useEffect(() => { load(); }, [load]);
  const counts = useMemo(() => ({ all: items.length, critical: items.filter((i) => i.severity === "critical").length, warning: items.filter((i) => i.severity === "warning").length, info: items.filter((i) => i.severity === "info").length }), [items]);
  const shown = items.filter((i) => (sev === "all" || i.severity === sev) && (!q || `${i.message} ${i.check} ${i.column ?? ""}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Incidents</h1>
        <button onClick={() => download(`/export/incidents.csv${status === "all" ? "" : `?status=${status}`}`, "incidents.csv").then(() => toast("Downloaded incidents.csv", "ok")).catch((e) => toast(e.message, "error"))} className="rounded border border-rule bg-surface px-3 py-1.5 text-sm hover:bg-paper">Export CSV</button>
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {(["all", "critical", "warning", "info"] as const).map((s) => (
          <button key={s} onClick={() => setSev(s)} aria-pressed={sev === s}
            className={`rounded-full border px-3 py-1 text-sm capitalize ${sev === s ? (s === "all" ? "border-ink bg-ink text-paper" : sevBadge[s]) : "border-rule bg-surface text-mute hover:text-ink"}`}>
            {s} <span className="num">{counts[s]}</span>
          </button>
        ))}
        <input aria-label="Search incidents" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by column or check" className="ml-auto w-full rounded border border-rule bg-surface px-3 py-1.5 text-sm sm:w-64" />
        <select aria-label="Status" className="rounded border border-rule bg-surface px-2 py-1.5 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
          {["open", "acknowledged", "resolved", "all"].map((s) => <option key={s} value={s}>{s === "all" ? "any status" : s}</option>)}
        </select>
      </div>
      <IncidentList items={shown} me={me} onChange={load} />
    </>
  );
}
export default function Page() { return <Shell>{(me) => <Inner me={me} />}</Shell>; }
