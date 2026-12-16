"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, setToken, type Me } from "@/lib/api";

export const sevBadge: Record<string, string> = {
  critical: "bg-crit/10 text-crit border-crit/30",
  warning: "bg-warn/10 text-warn border-warn/30",
  info: "bg-brand/10 text-brand border-brand/30",
};
export const sevBar: Record<string, string> = { critical: "border-l-crit", warning: "border-l-warn", info: "border-l-brand" };
export const healthText = (h: number) => (h >= 80 ? "text-ok" : h >= 50 ? "text-warn" : "text-crit");
export const healthFill = (h: number) => (h >= 80 ? "bg-ok" : h >= 50 ? "bg-warn" : "bg-crit");

export function ago(iso: string | null) {
  if (!iso) return "never";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 90) return "just now";
  if (s < 5400) return `${Math.round(s / 60)} min ago`;
  if (s < 129600) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

export default function Shell({ children }: { children: (me: Me) => ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const path = usePathname();
  useEffect(() => { api<Me>("/auth/me").then(setMe).catch(() => { window.location.href = "/login"; }); }, []);
  if (!me) return <p className="p-8 text-mute">Loading…</p>;
  const link = (href: string, label: string) => (
    <Link href={href} className={`border-b-2 py-4 text-sm font-medium ${path === href ? "border-brand text-ink" : "border-transparent text-mute hover:text-ink"}`}>{label}</Link>
  );
  return (
    <>
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 px-4 sm:px-8">
          <div className="flex items-center gap-8">
            <Link href="/" className="py-4 text-base font-semibold tracking-tight">DataSentinel</Link>
            <nav className="flex gap-5 overflow-x-auto">{link("/", "Datasets")}{link("/incidents", "Incidents")}{me.role === "admin" && link("/team", "Team")}</nav>
          </div>
          <div className="flex items-center gap-3 py-3 text-sm text-mute">
            <span>{me.email} <span className="rounded bg-paper px-1.5 py-0.5 text-xs text-ink">{me.role}</span></span>
            <button className="rounded border border-rule px-2.5 py-1 text-ink hover:bg-paper" onClick={() => { setToken(null); window.location.href = "/login"; }}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">{children(me)}</main>
    </>
  );
}
