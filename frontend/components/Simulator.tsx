"use client";
import { useState } from "react";
import { api, type IngestResult } from "@/lib/api";
import { useToast } from "./ui";

const FAULTS: [string | null, string][] = [
  [null, "Healthy batch"], ["null_spike", "Null spike"], ["column_dropped", "Drop a column"], ["type_change", "Change a data type"],
  ["volume_drop", "Lose 80% of rows"], ["volume_spike", "Triple the rows"], ["unit_change", "Change units (×100)"], ["major_drift", "Shift the values"], ["category_shift", "Skew the city mix"],
];

export default function Simulator({ id, onDone }: { id: string; onDone: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [res, setRes] = useState<{ label: string; r: IngestResult } | null>(null);
  const [err, setErr] = useState("");
  const toast = useToast();
  async function send(fault: string | null, label: string) {
    setBusy(label); setErr("");
    try { setRes({ label, r: await api<IngestResult>(`/datasets/${id}/simulate`, { method: "POST", body: JSON.stringify({ fault }) }) }); onDone(); toast(fault ? "Batch sent. Checking for problems…" : "Healthy batch sent", "info"); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  }
  return (
    <section className="mb-10 rounded-md border border-brand/30 bg-brand/5 p-4">
      <h2 className="text-lg font-semibold">Try it: break the data</h2>
      <p className="mb-3 text-sm text-mute">Send one new batch and watch DataSentinel react. Nothing here is permanent for real data.</p>
      <div className="flex flex-wrap gap-2">
        {FAULTS.map(([f, label]) => (
          <button key={label} disabled={!!busy} onClick={() => send(f, label)}
            className={`rounded border px-3 py-1.5 text-sm disabled:opacity-50 ${f ? "border-rule bg-surface hover:border-crit hover:text-crit" : "border-ok/40 bg-surface text-ok hover:bg-ok/10"}`}>
            {busy === label ? "Sending…" : label}
          </button>
        ))}
      </div>
      {err && <p role="alert" className="mt-3 text-sm text-crit">{err}</p>}
      {res && (
        <p role="status" className="mt-3 rounded bg-surface p-3 text-sm">
          <strong>{res.label}:</strong> {res.r.batch.row_count} rows received. {res.r.incidents.length === 0 ? "No problems detected." : `Detected ${res.r.incidents.length} ${res.r.incidents.length === 1 ? "problem" : "problems"}: ${res.r.incidents.map((i) => i.message).join("; ")}.`}
        </p>
      )}
    </section>
  );
}
