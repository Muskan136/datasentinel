"use client";
import Link from "next/link";
import { useState } from "react";
import DemoButton from "@/components/DemoButton";
import { api, setToken } from "@/lib/api";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true); setErr("");
    const body = JSON.stringify({ email, password });
    try {
      if (mode === "register") await api("/auth/register", { method: "POST", body });
      const t = await api<{ access_token: string }>("/auth/login", { method: "POST", body });
      setToken(t.access_token);
      window.location.href = "/datasets";
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  const input = "mt-1 w-full rounded border border-rule bg-surface px-3 py-2 text-sm";
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6 py-12">
      <Link href="/" className="mb-6 flex items-center gap-2 font-semibold"><span className="grid h-7 w-7 place-items-center rounded bg-brand-solid text-sm text-white">D</span>DataSentinel</Link>
      <h1 className="text-2xl font-semibold tracking-tight">{mode === "login" ? "Sign in" : "Create your account"}</h1>
      <form className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <label className="block text-sm">Email<input className={input} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="block text-sm">Password<input className={input} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {mode === "register" && <p className="text-xs text-mute">At least 8 characters.</p>}
        {err && <p role="alert" className="text-sm text-crit">{err}</p>}
        <button disabled={busy} className="w-full rounded bg-brand-solid py-2.5 font-medium text-white hover:opacity-90 disabled:opacity-50">{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <button className="mt-4 text-sm text-mute hover:text-ink" onClick={() => { setMode(mode === "login" ? "register" : "login"); setErr(""); }}>{mode === "login" ? "New here? Create an account" : "Already have an account? Sign in"}</button>
      <div className="mt-6 border-t border-rule pt-5 text-sm text-mute">Just looking around? <DemoButton className="font-medium text-brand hover:underline">Open the live demo</DemoButton></div>
    </main>
  );
}
