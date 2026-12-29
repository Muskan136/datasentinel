"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { API, api, setToken, type Me } from "@/lib/api";
import { IconAlert, IconChart, IconDatasets, IconGear, IconSearch, IconTheme, IconUsers } from "./icons";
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

/* Honest server status: pings the API's /health, so "waking up" really means the free server is asleep. */
function ApiStatus() {
  const [state, setState] = useState<"checking" | "online" | "waking">("checking");
  useEffect(() => {
    let alive = true;
    const ping = async () => {
      const t0 = Date.now();
      try { const r = await fetch(`${API}/health`, { cache: "no-store" }); if (alive) setState(r.ok ? (Date.now() - t0 > 6000 ? "waking" : "online") : "waking"); }
      catch { if (alive) setState("waking"); }
    };
    ping();
    const t = setInterval(ping, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  const label = { checking: "Checking server", online: "API online", waking: "Server waking up" }[state];
  const dot = { checking: "bg-mute", online: "bg-ok", waking: "bg-warn" }[state];
  return <span className="flex items-center gap-2 text-xs text-mute"><span className={`h-2 w-2 rounded-full ${dot} ${state === "online" ? "live-dot" : ""}`} />{label}</span>;
}

const NAV = [["/datasets", "Datasets", IconDatasets], ["/incidents", "Incidents", IconAlert], ["/analytics", "Analytics", IconChart], ["/team", "Team", IconUsers], ["/settings", "Settings", IconGear]] as const;

export default function Shell({ children }: { children: (me: Me) => ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const path = usePathname();
  const router = useRouter();
  const lastKey = useRef({ k: "", t: 0 });
  useEffect(() => { api<Me>("/auth/me").then(setMe).catch(() => { window.location.href = "/login"; }); }, []);
  useEffect(() => {          // keyboard shortcuts: "g" then d / i / a / t / s, and "/" for search
    const go: Record<string, string> = { d: "/datasets", i: "/incidents", a: "/analytics", t: "/team", s: "/settings" };
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(el.tagName) || el.isContentEditable) return;
      if (e.key === "/") { e.preventDefault(); window.dispatchEvent(new Event("ds-palette")); return; }
      const now = Date.now();
      if (lastKey.current.k === "g" && now - lastKey.current.t < 900 && go[e.key]) { router.push(go[e.key]); lastKey.current = { k: "", t: 0 }; return; }
      lastKey.current = { k: e.key, t: now };
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [router]);
  if (!me) return <div className="mx-auto max-w-6xl space-y-4 p-8"><Skeleton className="h-8 w-48" /><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div>;
  const items = NAV.filter(([h]) => h !== "/team" || me.role === "admin");
  const active = (h: string) => path === h || (h === "/datasets" && path.startsWith("/datasets"));
  const signOut = () => { setToken(null); window.location.href = "/login"; };
  const logo = <span className="flex items-center gap-2 font-semibold tracking-tight"><span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-solid to-violet-500 text-sm text-white shadow">D</span>DataSentinel</span>;
  return (
    <div className="min-h-screen md:pl-60">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-rule bg-surface md:flex">
        <Link href="/datasets" className="px-5 py-5">{logo}</Link>
        <nav className="flex-1 space-y-1 px-3" aria-label="Main">
          {items.map(([h, l, Icon]) => (
            <Link key={h} href={h} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${active(h) ? "bg-brand/10 text-brand" : "text-mute hover:bg-paper hover:text-ink"}`}>
              <Icon />{l}
            </Link>
          ))}
          <p className="px-3 pt-6 text-xs text-mute">Shortcuts: <kbd className="rounded bg-paper px-1">g</kbd> then <kbd className="rounded bg-paper px-1">d</kbd> <kbd className="rounded bg-paper px-1">i</kbd> <kbd className="rounded bg-paper px-1">a</kbd>, or <kbd className="rounded bg-paper px-1">/</kbd> to search.</p>
        </nav>
        <div className="space-y-3 border-t border-rule p-4">
          <ApiStatus />
          <div className="text-xs"><p className="truncate font-medium">{me.email}</p><p className="text-mute">{me.role}</p></div>
          <button onClick={signOut} className="w-full rounded-lg border border-rule px-3 py-2 text-sm hover:bg-paper">Sign out</button>
        </div>
      </aside>
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-rule bg-surface/85 px-4 py-3 backdrop-blur sm:px-8">
        <span className="md:hidden">{logo}</span>
        <span className="hidden md:block"><ApiStatus /></span>
        <div className="flex items-center gap-2 text-sm">
          <button onClick={() => window.dispatchEvent(new Event("ds-palette"))} className="flex items-center gap-2 rounded-lg border border-rule px-3 py-1.5 text-mute hover:text-ink" aria-label="Open search"><IconSearch /><span className="hidden sm:inline">Search</span><kbd className="hidden rounded bg-paper px-1 text-xs lg:inline">Ctrl K</kbd></button>
          <button onClick={toggleTheme} className="rounded-lg border border-rule p-2 text-mute hover:text-ink" aria-label="Switch light or dark theme"><IconTheme /></button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 pb-28 sm:px-8 md:pb-10">{children(me)}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-rule bg-surface/95 backdrop-blur md:hidden" aria-label="Main mobile">
        {items.slice(0, 4).map(([h, l, Icon]) => <Link key={h} href={h} className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${active(h) ? "text-brand" : "text-mute"}`}><Icon />{l}</Link>)}
        <Link href="/settings" className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${active("/settings") ? "text-brand" : "text-mute"}`}><IconGear />Settings</Link>
      </nav>
      <Palette admin={me.role === "admin"} />
    </div>
  );
}
