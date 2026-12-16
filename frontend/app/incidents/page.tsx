"use client";
import { useCallback, useEffect, useState } from "react";
import IncidentList from "@/components/Incidents";
import Shell from "@/components/Shell";
import { api, type Incident, type Me } from "@/lib/api";

function Inner({ me }: { me: Me }) {
  const [items, setItems] = useState<Incident[]>([]);
  const [filter, setFilter] = useState("open");
  const load = useCallback(() => api<Incident[]>(`/incidents${filter === "all" ? "" : `?status=${filter}`}`).then(setItems), [filter]);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Incidents</h1>
        <label className="text-sm text-mute">Show{" "}
          <select className="ml-1 rounded border border-rule bg-surface px-2 py-1.5 text-ink" value={filter} onChange={(e) => setFilter(e.target.value)}>
            {["open", "acknowledged", "resolved", "all"].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <IncidentList items={items} me={me} onChange={load} />
    </>
  );
}
export default function Page() { return <Shell>{(me) => <Inner me={me} />}</Shell>; }
