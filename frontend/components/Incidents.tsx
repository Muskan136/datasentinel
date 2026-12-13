"use client";
import { useState } from "react";
import { api, type Incident, type Me } from "@/lib/api";
import { sevColor } from "./Shell";

export default function IncidentList({ items, me, onChange }: { items: Incident[]; me: Me; onChange: () => void }) {
  const [busy, setBusy] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const canAct = me.role !== "viewer";
  async function run(id: number, fn: () => Promise<unknown>) {
    setBusy(id); setErr("");
    try { await fn(); onChange(); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  }
  if (!items.length) return <p className="rounded-lg border border-slate-800 p-6 text-slate-400">No incidents. 🎉</p>;
  return (
    <div className="space-y-3">
      {err && <p className="text-sm text-red-400">{err}</p>}
      {items.map((i) => (
        <div key={i.id} className={`rounded-lg border p-4 ${i.status === "resolved" ? "border-slate-800 opacity-60" : "border-slate-700"}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded border px-2 py-0.5 text-xs uppercase ${sevColor[i.severity]}`}>{i.severity}</span>
            <span className="rounded bg-slate-800 px-2 py-0.5 text-xs">{i.check}{i.column ? ` · ${i.column}` : ""}</span>
            <span className="text-xs text-slate-400">{i.status} · seen {i.occurrences}× · {new Date(i.updated_at).toLocaleString()}</span>
          </div>
          <p className="mt-2 font-medium">{i.message}</p>
          {i.explanation && (
            <div className="mt-3 rounded bg-slate-900 p-3 text-sm text-slate-200">
              {i.explanation.text}
              <div className="mt-2 text-xs text-slate-400">
                source: {i.explanation.source} · {i.explanation.grounded ? "✓ every number traced to evidence" : `⚠ unverified numbers: ${i.explanation.ungrounded_numbers.join(", ")}`}
              </div>
            </div>
          )}
          <details className="mt-2 text-xs text-slate-400">
            <summary className="cursor-pointer">Evidence</summary>
            <pre className="mt-1 overflow-x-auto rounded bg-slate-900 p-2">{JSON.stringify(i.evidence, null, 2)}</pre>
          </details>
          {canAct && i.status !== "resolved" && (
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <button disabled={busy === i.id} onClick={() => run(i.id, () => api(`/incidents/${i.id}/explain`, { method: "POST" }))} className="rounded bg-indigo-600 px-3 py-1 hover:bg-indigo-500 disabled:opacity-50">Explain</button>
              {i.status === "open" && <button disabled={busy === i.id} onClick={() => run(i.id, () => api(`/incidents/${i.id}`, { method: "PATCH", body: JSON.stringify({ status: "acknowledged" }) }))} className="rounded bg-slate-700 px-3 py-1 hover:bg-slate-600">Acknowledge</button>}
              <button disabled={busy === i.id} onClick={() => run(i.id, () => api(`/incidents/${i.id}`, { method: "PATCH", body: JSON.stringify({ status: "resolved" }) }))} className="rounded bg-emerald-700 px-3 py-1 hover:bg-emerald-600">Resolve</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
