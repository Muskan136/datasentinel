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
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Incidents</h1>
        <select className="rounded bg-slate-800 p-2 text-sm" value={filter} onChange={(e) => setFilter(e.target.value)}>
          {["open", "acknowledged", "resolved", "all"].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <IncidentList items={items} me={me} onChange={load} />
    </>
  );
}
export default function Page() { return <Shell>{(me) => <Inner me={me} />}</Shell>; }
