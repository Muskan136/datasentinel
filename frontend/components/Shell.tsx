"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { api, setToken, type Me } from "@/lib/api";

export default function Shell({ children }: { children: (me: Me) => ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    api<Me>("/auth/me").then(setMe).catch(() => { window.location.href = "/login"; });
  }, []);
  if (!me) return <p className="p-8 text-slate-400">Loading…</p>;
  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="text-xl font-bold tracking-tight">🛡️ DataSentinel</Link>
        <nav className="flex items-center gap-4 text-sm text-slate-300">
          <Link href="/" className="hover:text-white">Datasets</Link>
          <Link href="/incidents" className="hover:text-white">Incidents</Link>
          <span className="rounded bg-slate-800 px-2 py-1 text-xs">{me.email} · {me.role}</span>
          <button className="text-slate-400 hover:text-white" onClick={() => { setToken(null); window.location.href = "/login"; }}>Sign out</button>
        </nav>
      </header>
      {children(me)}
    </div>
  );
}

export const sevColor: Record<string, string> = {
  critical: "bg-red-500/15 text-red-300 border-red-500/40",
  warning: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  info: "bg-sky-500/15 text-sky-300 border-sky-500/40",
};
export const healthColor = (h: number) => (h >= 80 ? "text-emerald-400" : h >= 50 ? "text-amber-400" : "text-red-400");
