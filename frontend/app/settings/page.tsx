"use client";
import { useCallback, useEffect, useState } from "react";
import Shell, { ago } from "@/components/Shell";
import { useToast } from "@/components/ui";
import { api, API, DEMO_EMAIL, type ApiKey, type Me } from "@/lib/api";

function PasswordCard({ disabled }: { disabled: boolean }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const toast = useToast();
  const input = "w-full rounded border border-rule bg-surface px-3 py-2 text-sm";
  async function save() {
    try { await api("/auth/password", { method: "POST", body: JSON.stringify({ current_password: cur, new_password: next }) }); toast("Password changed", "ok"); setCur(""); setNext(""); }
    catch (e) { toast((e as Error).message, "error"); }
  }
  return (
    <section className="mt-6 rounded-md border border-rule bg-surface p-4">
      <h2 className="text-lg font-semibold">Change password</h2>
      {disabled ? <p className="mt-1 text-sm text-mute">The demo account cannot change its password.</p> : (
        <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <input aria-label="Current password" type="password" autoComplete="current-password" placeholder="Current password" className={input} value={cur} onChange={(e) => setCur(e.target.value)} />
          <input aria-label="New password" type="password" autoComplete="new-password" placeholder="New password (8+, letter and number)" className={input} value={next} onChange={(e) => setNext(e.target.value)} />
          <button disabled={!cur || next.length < 8} className="rounded bg-brand-solid px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">Update password</button>
        </form>
      )}
    </section>
  );
}

function Inner({ me }: { me: Me }) {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState("");
  const toast = useToast();
  const load = useCallback(() => api<ApiKey[]>("/api-keys").then(setKeys).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  const isDemo = me.email === DEMO_EMAIL;
  async function create() {
    try { const r = await api<{ key: string }>("/api-keys", { method: "POST", body: JSON.stringify({ name }) }); setFresh(r.key); setName(""); load(); }
    catch (e) { toast((e as Error).message, "error"); }
  }
  const snippet = `from datasentinel import Client   # sdk/datasentinel.py in the repo\n\nc = Client("${API}", api_key="ds_your_key_here")\nresult = c.send("orders", dataframe)\nprint([i["message"] for i in result["incidents"]])`;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <p className="mb-6 text-sm text-mute">Signed in as {me.email}.</p>
      <section className="rounded-md border border-rule bg-surface p-4">
        <h2 className="text-lg font-semibold">API keys</h2>
        <p className="mb-3 text-sm text-mute">Use a key from your pipelines or notebooks instead of a password. Keys are shown once and can be revoked any time.</p>
        {isDemo ? <p className="text-sm text-mute">The demo account cannot create keys. Register your own account first.</p> : (
          <div className="flex flex-wrap gap-2">
            <input aria-label="Key name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, for example nightly-etl" className="min-w-0 flex-1 rounded border border-rule bg-surface px-3 py-2 text-sm" />
            <button disabled={!name.trim()} onClick={create} className="rounded bg-brand-solid px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">Create key</button>
          </div>
        )}
        {fresh && <div role="status" className="mt-3 rounded bg-ok/10 p-3 text-sm"><p className="font-medium text-ok">Copy this key now. You will not see it again.</p><code className="mt-1 block break-all">{fresh}</code><button className="mt-2 rounded border border-rule bg-surface px-2 py-1 text-xs" onClick={() => { navigator.clipboard.writeText(fresh); toast("Key copied", "ok"); }}>Copy</button></div>}
        <ul className="mt-4 divide-y divide-rule text-sm">
          {keys.length === 0 && <li className="py-2 text-mute">No keys yet.</li>}
          {keys.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><strong>{k.name}</strong> <span className="text-mute">{k.prefix}… · created {ago(k.created_at)} · {k.last_used_at ? `used ${ago(k.last_used_at)}` : "never used"}</span></span>
              <button className="rounded border border-rule px-2 py-1 text-crit hover:bg-paper" onClick={async () => { await api(`/api-keys/${k.id}`, { method: "DELETE" }); toast("Key revoked", "ok"); load(); }}>Revoke</button>
            </li>
          ))}
        </ul>
      </section>
      <PasswordCard disabled={isDemo} />
      <section className="mt-6 rounded-md border border-rule bg-surface p-4">
        <h2 className="text-lg font-semibold">Use it from Python</h2>
        <pre className="mt-3 overflow-x-auto rounded bg-paper p-3 text-xs">{snippet}</pre>
      </section>
    </>
  );
}
export default function Page() { return <Shell>{(me) => <Inner me={me} />}</Shell>; }
