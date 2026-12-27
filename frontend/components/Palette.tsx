"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, setToken, type Dataset } from "@/lib/api";

type Item = { label: string; hint: string; run: () => void };

export function toggleTheme() {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("ds_theme", next);
}

export default function Palette({ admin }: { admin: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [ds, setDs] = useState<Dataset[]>([]);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    const o = () => setOpen(true);
    window.addEventListener("ds-palette", o);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("ds-palette", o); };
  }, []);
  useEffect(() => { if (open) { setQ(""); setSel(0); api<Dataset[]>("/datasets").then(setDs).catch(() => {}); setTimeout(() => input.current?.focus(), 30); } }, [open]);
  const items: Item[] = useMemo(() => [
    { label: "Go to Datasets", hint: "page", run: () => router.push("/datasets") },
    { label: "Go to Incidents", hint: "page", run: () => router.push("/incidents") },
    { label: "Go to Analytics", hint: "page", run: () => router.push("/analytics") },
    { label: "Go to Settings and API keys", hint: "page", run: () => router.push("/settings") },
    ...(admin ? [{ label: "Go to Team", hint: "page", run: () => router.push("/team") }] : []),
    ...ds.map((d) => ({ label: `Open ${d.name}`, hint: "dataset", run: () => router.push(`/datasets/${d.id}`) })),
    { label: "Switch light / dark theme", hint: "action", run: toggleTheme },
    { label: "Sign out", hint: "action", run: () => { setToken(null); window.location.href = "/login"; } },
  ], [ds, admin, router]);
  const shown = items.filter((i) => i.label.toLowerCase().includes(q.toLowerCase()));
  const go = (i?: Item) => { if (i) { setOpen(false); i.run(); } };
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 p-4 pt-[15vh]" onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label="Command palette">
      <div className="cell-in w-full max-w-lg overflow-hidden rounded-lg border border-rule bg-surface shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} placeholder="Type to jump anywhere…" aria-label="Search commands"
          onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, shown.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); } if (e.key === "Enter") go(shown[sel]); }}
          className="w-full border-b border-rule bg-transparent px-4 py-3 text-sm outline-none" />
        <ul className="max-h-72 overflow-y-auto p-1">
          {shown.length === 0 && <li className="px-3 py-4 text-sm text-mute">No matches.</li>}
          {shown.map((it, i) => (
            <li key={it.label}><button onMouseEnter={() => setSel(i)} onClick={() => go(it)} className={`flex w-full items-center justify-between rounded px-3 py-2 text-left text-sm ${i === sel ? "bg-paper" : ""}`}>{it.label}<span className="text-xs text-mute">{it.hint}</span></button></li>
          ))}
        </ul>
      </div>
    </div>
  );
}
