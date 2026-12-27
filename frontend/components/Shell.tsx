"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, setToken, type Me } from "@/lib/api";
import Palette, { toggleTheme } from "./Palette";
import { Skeleton } from "./ui";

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
  if (!me) return <div className="mx-auto max-w-6xl space-y-4 p-8"><Skeleton className="h-8 w-48" /><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div>;
  const tabs = [["/datasets", "Datasets"], ["/incidents", "Incidents"], ["/analytics", "Analytics"], ...(me.role === "admin" ? [["/team", "Team"]] : []), ["/settings", "Settings"]];
  const active = (h: string) => (h === "/datasets" ? path.startsWith("/datasets") : path === h);
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-rule bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
          <div className="flex items-center gap-8">
            <Link href="/datasets" className="flex items-center gap-2 py-4 text-base font-semibold tracking-tight"><span className="grid h-6 w-6 place-items-center rounded bg-brand-solid text-xs text-white">D</span>DataSentinel</Link>
            <nav className="hidden gap-6 md:flex">{tabs.map(([h, l]) => <Link key={h} href={h} className={`border-b-2 py-4 text-sm font-medium ${active(h) ? "border-brand text-ink" : "border-transparent text-mute hover:text-ink"}`}>{l}</Link>)}</nav>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <button onClick={() => window.dispatchEvent(new Event("ds-palette"))} className="rounded border border-rule px-2.5 py-1.5 text-mute hover:text-ink" aria-label="Open command palette">Search <kbd className="ml-1 hidden rounded bg-paper px-1 text-xs sm:inline">Ctrl K</kbd></button>
            <button onClick={toggleTheme} className="rounded border border-rule px-2.5 py-1.5 text-mute hover:text-ink" aria-label="Switch light or dark theme">Theme</button>
            <span className="hidden rounded bg-paper px-2 py-1 text-xs lg:inline">{me.email} · {me.role}</span>
            <button className="hidden rounded border border-rule px-2.5 py-1.5 hover:bg-paper sm:block" onClick={() => { setToken(null); window.location.href = "/login"; }}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 pb-28 sm:px-8 md:pb-8">{children(me)}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-rule bg-surface/95 backdrop-blur md:hidden" aria-label="Main">
        {tabs.map(([h, l]) => <Link key={h} href={h} className={`flex-1 py-3.5 text-center text-sm font-medium ${active(h) ? "text-brand" : "text-mute"}`}>{l}</Link>)}
        <button onClick={() => { setToken(null); window.location.href = "/login"; }} className="flex-1 py-3.5 text-sm text-mute">Sign out</button>
      </nav>
      <Palette admin={me.role === "admin"} />
    </>
  );
}
