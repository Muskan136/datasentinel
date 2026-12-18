"use client";
import { useState } from "react";
import { HeroPulse } from "@/components/ui";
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
      window.location.href = "/datasets";
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  const input = "w-full rounded border border-rule bg-surface px-3 py-2 text-sm";
  return (
    <main className="mx-auto grid min-h-screen max-w-5xl items-center gap-12 px-6 py-12 md:grid-cols-2">
      <section>
        <h1 className="text-4xl font-semibold leading-tight tracking-tight">Know when your data breaks before anyone else does.</h1>
        <p className="mt-4 max-w-md leading-relaxed text-mute">DataSentinel checks every batch of data for missing columns, null spikes, volume drops and drift, then explains each problem using only measured evidence.</p>
        <div className="mt-8 max-w-md"><HeroPulse /></div>
      </section>
      <section className="rounded-lg border border-rule bg-surface p-6">
        <h2 className="text-lg font-semibold">{mode === "login" ? "Sign in" : "Create your account"}</h2>
        <div className="mt-4 space-y-3">
          <label className="block text-sm">Email<input className={`${input} mt-1`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="block text-sm">Password<input className={`${input} mt-1`} type="password" placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} /></label>
          {err && <p role="alert" className="text-sm text-crit">{err}</p>}
          <button disabled={busy} onClick={() => submit()} className="w-full rounded bg-brand-solid py-2 font-medium text-white hover:opacity-90 disabled:opacity-50">{mode === "login" ? "Sign in" : "Create account"}</button>
          {DEMO_EMAIL && DEMO_PASSWORD && <button disabled={busy} onClick={() => submit(DEMO_EMAIL, DEMO_PASSWORD)} className="w-full rounded border border-rule py-2 text-sm hover:bg-paper">Explore the demo (read-only)</button>}
          <button className="w-full text-sm text-mute hover:text-ink" onClick={() => setMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "No account? Register" : "Have an account? Sign in"}</button>
        </div>
      </section>
    </main>
  );
}
