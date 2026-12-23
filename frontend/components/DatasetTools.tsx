"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, DEMO_EMAIL, upload, type IngestResult, type Me } from "@/lib/api";
import { useToast } from "./ui";

export default function DatasetTools({ id, me, onDone }: { id: string; me: Me; onDone: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hook, setHook] = useState("");
  const isDemo = me.email === DEMO_EMAIL;

  async function send(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      const r = await upload<IngestResult>(`/datasets/${id}/upload`, file);
      toast(r.incidents.length ? `${r.batch.row_count} rows checked: ${r.incidents.length} problem(s) found` : `${r.batch.row_count} rows checked: no problems`, r.incidents.length ? "error" : "ok");
      onDone();
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast(ok, "ok"); onDone(); } catch (e) { toast((e as Error).message, "error"); } };
  const btn = "rounded border border-rule bg-surface px-3 py-1.5 text-sm hover:bg-paper";

  return (
    <section className="mb-10 rounded-md border border-rule bg-surface p-4">
      <h2 className="text-lg font-semibold">Send data and manage this dataset</h2>
      {isDemo && <p className="mt-1 text-sm text-mute">The demo account is read-only here. Register your own account to upload files and change settings.</p>}
      <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); send(e.dataTransfer.files[0]); }}
        className={`mt-3 rounded-md border-2 border-dashed p-6 text-center text-sm ${drag ? "border-brand bg-brand/5" : "border-rule"}`}>
        <p className="font-medium">{busy ? "Checking your file…" : "Drop a CSV file here"}</p>
        <p className="mt-1 text-mute">Each file is treated as one batch and checked right away. Only statistics are stored.</p>
        <button disabled={busy || isDemo} onClick={() => input.current?.click()} className={`${btn} mt-3 disabled:opacity-50`}>Choose a file</button>
        <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => send(e.target.files?.[0])} aria-label="CSV file" />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button disabled={isDemo} className={`${btn} disabled:opacity-50`} onClick={() => { if (confirm("Treat the next batch as the new normal and resolve all open incidents?")) run(() => api(`/datasets/${id}/reset-baseline`, { method: "POST" }), "Baseline reset. The next batch becomes the new reference."); }}>Accept current data as new normal</button>
        {me.role === "admin" && <button className={`${btn} text-crit`} onClick={async () => { if (confirm("Delete this dataset and all its incidents? This cannot be undone.")) { try { await api(`/datasets/${id}`, { method: "DELETE" }); toast("Dataset deleted", "ok"); router.push("/datasets"); } catch (e) { toast((e as Error).message, "error"); } } }}>Delete dataset</button>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input aria-label="Alert webhook URL" value={hook} onChange={(e) => setHook(e.target.value)} placeholder="Slack-style webhook URL for critical alerts" className="min-w-0 flex-1 rounded border border-rule bg-surface px-3 py-1.5 text-sm" />
        <button disabled={isDemo} className={`${btn} disabled:opacity-50`} onClick={() => run(() => api(`/datasets/${id}`, { method: "PATCH", body: JSON.stringify({ webhook_url: hook }) }), "Webhook saved")}>Save</button>
        <button disabled={isDemo} className={`${btn} disabled:opacity-50`} onClick={() => run(async () => { const r = await api<{ sent: boolean }>(`/datasets/${id}/test-alert`, { method: "POST" }); if (!r.sent) throw new Error("Test alert could not be delivered. Check the URL."); }, "Test alert delivered")}>Send test alert</button>
      </div>
    </section>
  );
}
