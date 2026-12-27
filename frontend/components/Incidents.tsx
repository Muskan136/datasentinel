"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { api, type Incident, type Me } from "@/lib/api";
import { ago, sevBadge, sevBar } from "./Shell";
import { useToast } from "./ui";

export default function IncidentList({ items, me, onChange }: { items: Incident[]; me: Me; onChange: () => void }) {
  const [busy, setBusy] = useState<number | null>(null);
  const toast = useToast();
  const canAct = me.role !== "viewer";
  async function run(id: number, fn: () => Promise<unknown>, ok: string) {
    setBusy(id);
    try { await fn(); onChange(); toast(ok, "ok"); } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(null); }
  }
  const set = (id: number, status: string) => run(id, () => api(`/incidents/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }), status === "resolved" ? "Marked as resolved" : "Acknowledged");
  if (!items.length) return <p className="rounded-md border border-rule bg-surface p-6 text-mute">No incidents here. New problems will appear as batches arrive.</p>;
  return (
    <div className="space-y-3">
      <AnimatePresence initial={false}>
        {items.map((i) => (
          <motion.article key={i.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: i.status === "resolved" ? 0.6 : 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}
            className={`rounded-md border border-rule border-l-4 bg-surface p-4 ${sevBar[i.severity]}`}>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`rounded border px-2 py-0.5 font-medium capitalize ${sevBadge[i.severity]}`}>{i.severity}</span>
              <span className="rounded bg-paper px-2 py-0.5 text-ink">{i.check}{i.column ? `: ${i.column}` : ""}</span>
              <span className="text-mute">{i.auto_resolved ? "auto-resolved after clean batches" : i.status} · seen {i.occurrences}× · updated {ago(i.updated_at)}</span>
            </div>
            <h3 className="mt-2 text-base font-semibold">{i.message}</h3>
            {i.explanation && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-3 overflow-hidden rounded bg-paper p-3 text-sm leading-relaxed">
                {i.explanation.text}
                <p className="mt-2 text-xs text-mute">{i.explanation.source === "llm" ? "Written by AI" : "Template explanation"} · {i.explanation.grounded ? "every number matches the measured evidence" : `could not verify: ${i.explanation.ungrounded_numbers.join(", ")}`}</p>
              </motion.div>
            )}
            <details className="mt-2 text-sm text-mute"><summary className="cursor-pointer">Show evidence</summary><pre className="mt-2 overflow-x-auto rounded bg-paper p-3 text-xs text-ink">{JSON.stringify(i.evidence, null, 2)}</pre></details>
            {canAct && i.status !== "resolved" && (
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                <button disabled={busy === i.id} onClick={() => run(i.id, () => api(`/incidents/${i.id}/explain`, { method: "POST" }), "Explanation ready")} className="rounded bg-brand-solid px-3 py-1.5 font-medium text-white hover:opacity-90 disabled:opacity-50">{busy === i.id ? "Working…" : "Explain"}</button>
                {i.status === "open" && <button disabled={busy === i.id} onClick={() => set(i.id, "acknowledged")} className="rounded border border-rule px-3 py-1.5 hover:bg-paper">Acknowledge</button>}
                <button disabled={busy === i.id} onClick={() => set(i.id, "resolved")} className="rounded border border-rule px-3 py-1.5 hover:bg-paper">Resolve</button>
              </div>
            )}
          </motion.article>
        ))}
      </AnimatePresence>
    </div>
  );
}
