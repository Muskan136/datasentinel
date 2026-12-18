"use client";
import { useState } from "react";
import { api, setToken } from "@/lib/api";

export default function DemoButton({ className = "", children }: { className?: string; children: React.ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [err, setErr] = useState("");
  async function go() {
    setBusy(true); setErr("");
    const t = setTimeout(() => setSlow(true), 3000);
    try {
      const r = await api<{ access_token: string }>("/auth/demo", { method: "POST" });
      setToken(r.access_token);
      window.location.href = "/datasets";
    } catch (e) { setErr((e as Error).message); setBusy(false); } finally { clearTimeout(t); }
  }
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button onClick={go} disabled={busy} className={className}>{busy ? "Opening demo…" : children}</button>
      {slow && busy && <span role="status" className="text-xs text-mute">Waking the free demo server, about 30 seconds on the first visit.</span>}
      {err && <span role="alert" className="text-xs text-crit">{err}</span>}
    </span>
  );
}
