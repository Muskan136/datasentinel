"use client";
import { useEffect, useState } from "react";
import { api, type Batch, type Incident } from "@/lib/api";
import { ago } from "./Shell";

export default function Batches({ id, incidents, refresh, open, setOpen }: { id: string; incidents: Incident[]; refresh: unknown; open: number | null; setOpen: (n: number | null) => void }) {
  const [rows, setRows] = useState<Batch[]>([]);
  useEffect(() => { api<Batch[]>(`/datasets/${id}/batches?limit=15`).then(setRows).catch(() => {}); }, [id, refresh]);
  return (
    <div className="overflow-hidden rounded-md border border-rule bg-surface">
      {rows.map((b) => {
        const flags = incidents.filter((i) => i.batch_id === b.id).length;
        return (
          <div key={b.id} id={`batch-${b.id}`} className="border-b border-rule last:border-0">
            <button onClick={() => setOpen(open === b.id ? null : b.id)} aria-expanded={open === b.id} className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left text-sm hover:bg-paper">
              <span className="font-medium">Batch #{b.id}</span>
              <span className="num text-mute">{b.row_count} rows · {ago(b.created_at)}</span>
              <span className={flags ? "text-crit" : "text-ok"}>{flags ? `${flags} flagged` : "clean"}</span>
            </button>
            {open === b.id && (
              <div className="overflow-x-auto bg-paper px-4 py-3">
                <table className="w-full min-w-[480px] text-left text-xs">
                  <thead className="text-mute"><tr><th className="py-1 pr-3">Column</th><th className="pr-3">Type</th><th className="pr-3">Null %</th><th className="pr-3">Mean / top value</th><th>Drift (PSI)</th></tr></thead>
                  <tbody className="num">
                    {Object.entries(b.profile.columns).map(([c, v]) => (
                      <tr key={c} className="border-t border-rule">
                        <td className="py-1 pr-3 font-medium">{c}</td><td className="pr-3">{v.dtype}</td><td className="pr-3">{(v.null_rate * 100).toFixed(1)}</td>
                        <td className="pr-3">{v.mean !== undefined ? v.mean.toFixed(2) : v.top_values ? Object.keys(v.top_values)[0] : "-"}</td>
                        <td>{v.psi !== undefined ? v.psi.toFixed(3) : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
