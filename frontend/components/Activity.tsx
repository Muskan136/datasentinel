"use client";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { ago } from "./Shell";
import { LiveBadge, useLive } from "./ui";

type Ev = { type: "incident" | "batch"; at: string; dataset_id: number; dataset: string; severity: string | null; text: string };
const dot = (e: Ev) => (e.type === "batch" ? "bg-ok" : e.severity === "critical" ? "bg-crit" : e.severity === "warning" ? "bg-warn" : "bg-brand");

export default function Activity() {
  const [ev, setEv] = useState<Ev[] | null>(null);
  useLive(async () => setEv(await api<Ev[]>("/activity?limit=12")), 6000);
  return (
    <section className="card p-4" aria-label="Live activity">
      <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Live activity</h2><LiveBadge /></div>
      {ev === null ? <p className="text-sm text-mute">Loading…</p> : ev.length === 0 ? <p className="text-sm text-mute">Nothing yet. Events appear here as data arrives.</p> : (
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {ev.map((e) => (
              <motion.li key={`${e.type}-${e.at}-${e.text}`} layout initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex gap-3 text-sm">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot(e)}`} />
                <span className="min-w-0"><Link href={`/datasets/${e.dataset_id}`} className="font-medium hover:underline">{e.dataset}</Link> <span className="text-mute">{e.text}</span><br /><span className="text-xs text-mute">{ago(e.at)}</span></span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}
