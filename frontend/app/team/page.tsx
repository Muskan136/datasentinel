"use client";
import { useCallback, useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { useToast } from "@/components/ui";
import { api, type Me, type TeamUser } from "@/lib/api";

const ROLE_HELP: Record<string, string> = { admin: "Manage people and everything below", engineer: "Create datasets, send data, handle incidents", viewer: "Read-only access" };

function Inner({ me }: { me: Me }) {
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [msg, setMsg] = useState("");
  const toast = useToast();
  const load = useCallback(() => api<TeamUser[]>("/users").then(setUsers).catch((e) => setMsg(e.message)), []);
  useEffect(() => { load(); }, [load]);
  async function setRole(u: TeamUser, role: string) {
    setMsg("");
    try { await api(`/users/${u.id}/role?role=${role}`, { method: "PATCH" }); toast(`${u.email} is now ${role}.`, "ok"); load(); }
    catch (e) { setMsg((e as Error).message); }
  }
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
      <p className="mb-5 text-sm text-mute">New sign-ups start as viewers. Promote people who should send data or handle incidents.</p>
      {msg && <p role="status" className="mb-3 rounded bg-brand/10 px-3 py-2 text-sm text-brand">{msg}</p>}
      <div className="overflow-hidden rounded-md border border-rule bg-surface">
        {users.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-3 last:border-0">
            <span className="font-medium">{u.email}{u.id === me.id && <span className="ml-2 text-xs text-mute">(you)</span>}</span>
            <label className="flex items-center gap-2 text-sm text-mute">
              <select disabled={u.id === me.id} value={u.role} onChange={(e) => setRole(u, e.target.value)} className="rounded border border-rule bg-surface px-2 py-1.5 text-ink disabled:opacity-60">
                {Object.keys(ROLE_HELP).map((r) => <option key={r}>{r}</option>)}
              </select>
              <span className="hidden sm:inline">{ROLE_HELP[u.role]}</span>
            </label>
          </div>
        ))}
      </div>
    </>
  );
}
export default function Page() { return <Shell>{(me) => me.role === "admin" ? <Inner me={me} /> : <p className="text-mute">Only admins can manage the team.</p>}</Shell>; }
