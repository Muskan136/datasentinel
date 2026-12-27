"use client";
import { useEffect, useState } from "react";
import { api, type AskResult } from "@/lib/api";
import { useToast } from "./ui";

const EXAMPLES = ["What is wrong with this dataset?", "Which column should I check first?", "Is the data getting better or worse?"];

export default function Ask({ id }: { id: string }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ q: string; r: AskResult } | null>(null);
  const toast = useToast();
  useEffect(() => { api<{ enabled: boolean }>("/ai/status").then((r) => setEnabled(r.enabled)).catch(() => setEnabled(false)); }, []);
  async function go(question: string) {
    setBusy(true);
    try { setRes({ q: question, r: await api<AskResult>(`/datasets/${id}/ask`, { method: "POST", body: JSON.stringify({ question }) }) }); }
    catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }
  return (
    <section className="mb-10 rounded-md border border-rule bg-surface p-4">
      <h2 className="text-lg font-semibold">Ask about this dataset</h2>
      {enabled === false ? (
        <p className="mt-1 text-sm text-mute">AI answers are switched off because the server has no <code>ANTHROPIC_API_KEY</code>. Everything else works without it. The answers, when enabled, use only this dataset&apos;s measured data and every number is checked against it.</p>
      ) : (
        <>
          <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim().length > 2) go(q.trim()); }}>
            <input aria-label="Question" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask in plain English…" className="min-w-0 flex-1 rounded border border-rule bg-surface px-3 py-2 text-sm" />
            <button disabled={busy || q.trim().length < 3 || enabled === null} className="rounded bg-brand-solid px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">{busy ? "Thinking…" : "Ask"}</button>
          </form>
          <div className="mt-2 flex flex-wrap gap-2">{EXAMPLES.map((x) => <button key={x} disabled={busy || enabled === null} onClick={() => { setQ(x); go(x); }} className="rounded-full border border-rule px-3 py-1 text-xs text-mute hover:text-ink">{x}</button>)}</div>
          {res && (
            <div role="status" className="mt-3 rounded bg-paper p-3 text-sm leading-relaxed">
              <p className="text-xs text-mute">You asked: {res.q}</p>
              <p className="mt-1">{res.r.answer}</p>
              <p className="mt-2 text-xs text-mute">{res.r.grounded ? "Every number matches the measured data." : `Could not verify these numbers: ${res.r.ungrounded_numbers.join(", ")}`}</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
