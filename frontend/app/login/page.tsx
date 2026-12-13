"use client";
import { useState } from "react";
import { api, setToken } from "@/lib/api";

const DEMO_EMAIL = process.env.NEXT_PUBLIC_DEMO_EMAIL;
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD;

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e?: string, p?: string) {
    setBusy(true); setErr("");
    const body = JSON.stringify({ email: e ?? email, password: p ?? password });
    try {
      if (mode === "register" && !e) await api("/auth/register", { method: "POST", body });
      const t = await api<{ access_token: string }>("/auth/login", { method: "POST", body });
      setToken(t.access_token);
      window.location.href = "/";
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  return (
    <main className="mx-auto mt-24 max-w-sm rounded-xl border border-slate-800 bg-slate-900/60 p-6">
      <h1 className="text-2xl font-bold">🛡️ DataSentinel</h1>
      <p className="mb-6 text-sm text-slate-400">Catch silent data and model failures before they reach a dashboard.</p>
      <div className="space-y-3">
        <input className="w-full rounded bg-slate-800 p-2" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="w-full rounded bg-slate-800 p-2" type="password" placeholder="Password (min 8 chars)" value={password}
          onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
        {err && <p className="text-sm text-red-400">{err}</p>}
        <button disabled={busy} onClick={() => submit()} className="w-full rounded bg-indigo-600 p-2 font-medium hover:bg-indigo-500 disabled:opacity-50">
          {mode === "login" ? "Sign in" : "Create account"}
        </button>
        {DEMO_EMAIL && DEMO_PASSWORD && (
          <button disabled={busy} onClick={() => submit(DEMO_EMAIL, DEMO_PASSWORD)} className="w-full rounded border border-slate-600 p-2 text-sm hover:bg-slate-800">Try the live demo (read-only)</button>
        )}
        <button className="w-full text-sm text-slate-400 hover:text-white" onClick={() => setMode(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "No account? Register" : "Have an account? Sign in"}
        </button>
      </div>
    </main>
  );
}
