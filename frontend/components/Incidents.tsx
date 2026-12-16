"use client";
import { useState } from "react";
import { api, type Incident, type Me } from "@/lib/api";
import { ago, sevBadge, sevBar } from "./Shell";

export default function IncidentList({ items, me, onChange }: { items: Incident[]; me: Me; onChange: () => void }) {
  const [busy, setBusy] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const canAct = me.role !== "viewer";
  async function run(id: number, fn: () => Promise<unknown>) {
    setBusy(id); setErr("");
    try { await fn(); onChange(); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  }
  const set = (id: number, status: string) => run(id, () => api(`/incidents/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }));
  if (!items.length) return <p className="rounded-md border border-rule bg-surface p-6 text-mute">No incidents here. New problems will appear as batches arrive.</p>;
  return (
    <div className="space-y-3">
      {err && <p role="alert" className="text-sm text-crit">{err}</p>}
      {items.map((i) => (
        <article key={i.id} className={`rounded-md border border-rule border-l-4 bg-surface p-4 ${sevBar[i.severity]} ${i.status === "resolved" ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded border px-2 py-0.5 font-medium capitalize ${sevBadge[i.severity]}`}>{i.severity}</span>
            <span className="rounded bg-paper px-2 py-0.5 text-ink">{i.check}{i.column ? `: ${i.column}` : ""}</span>
            <span className="text-mute">{i.status} · seen {i.occurrences}× · updated {ago(i.updated_at)}</span>
          </div>
          <h3 className="mt-2 text-base font-semibold">{i.message}</h3>
          {i.explanation && (
            <div className="mt-3 rounded bg-paper p-3 text-sm leading-relaxed">
              {i.explanation.text}
              <p className="mt-2 text-xs text-mute">
                {i.explanation.source === "llm" ? "Written by AI" : "Template explanation"} ·{" "}
                {i.explanation.grounded ? "every number matches the measured evidence" : `could not verify: ${i.explanation.ungrounded_numbers.join(", ")}`}
              </p>
            </div>
          )}
          <details className="mt-2 text-sm text-mute">
            <summary className="cursor-pointer">Show evidence</summary>
            <pre className="mt-2 overflow-x-auto rounded bg-paper p-3 text-xs text-ink">{JSON.stringify(i.evidence, null, 2)}</pre>
          </details>
          {canAct && i.status !== "resolved" && (
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <button disabled={busy === i.id} onClick={() => run(i.id, () => api(`/incidents/${i.id}/explain`, { method: "POST" }))} className="rounded bg-brand px-3 py-1.5 font-medium text-white hover:opacity-90 disabled:opacity-50">Explain</button>
              {i.status === "open" && <button disabled={busy === i.id} onClick={() => set(i.id, "acknowledged")} className="rounded border border-rule px-3 py-1.5 hover:bg-paper">Acknowledge</button>}
              <button disabled={busy === i.id} onClick={() => set(i.id, "resolved")} className="rounded border border-rule px-3 py-1.5 hover:bg-paper">Resolve</button>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
