export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type Incident = {
  id: number; dataset_id: number; batch_id: number | null; check: string; severity: "critical" | "warning" | "info";
  column: string | null; message: string; evidence: Record<string, unknown>; status: "open" | "acknowledged" | "resolved";
  occurrences: number; auto_resolved?: boolean; explanation: { text: string; source: string; grounded: boolean; ungrounded_numbers: string[] } | null;
  created_at: string; updated_at: string;
};
export type Dataset = { id: number; name: string; created_at: string };
export type Summary = {
  dataset: { id: number; name: string }; health: number; batches: number; last_batch_at: string | null;
  open_incidents: { critical: number; warning: number; info: number };
  series: { batch_id: number; created_at: string; row_count: number; null_rates: Record<string, number>; psi: Record<string, number> }[];
};
export type Me = { id: number; email: string; role: "admin" | "engineer" | "viewer" };

export const getToken = () => (typeof window === "undefined" ? null : localStorage.getItem("ds_token"));
export const setToken = (t: string | null) => (t ? localStorage.setItem("ds_token", t) : localStorage.removeItem("ds_token"));


function explain(detail: unknown, fallback: string): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {            // FastAPI validation errors: [{loc, msg, ...}]
    return detail.map((d: { loc?: string[]; msg?: string; ctx?: { min_length?: number } }) => {
      const field = (d.loc ?? []).filter((x) => x !== "body").join(" ") || "input";
      if (d.msg?.includes("at least") && d.ctx?.min_length) return `Please fill in ${field} (at least ${d.ctx.min_length} characters).`;
      return `${field}: ${d.msg ?? "invalid value"}`;
    }).join(" ");
  }
  return fallback;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(API + path, {
    ...init,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(init.headers ?? {}) },
  });
  if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/auth/login")) {
    setToken(null);
    window.location.href = "/login";
  }
  if (!res.ok) {
    let detail = res.statusText;
    try { const j = await res.json(); detail = explain(j.detail, res.statusText); } catch {}
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export type ColStat = { dtype: string; null_rate: number; n_unique: number; mean?: number; std?: number; min?: number; max?: number; psi?: number; top_values?: Record<string, number> };
export type Batch = { id: number; created_at: string; row_count: number; profile: { columns: Record<string, ColStat> } };
export type IngestResult = { batch: Batch; incidents: Incident[] };
export type TeamUser = { id: number; email: string; role: string };

export type ApiKey = { id: number; name: string; prefix: string; created_at: string; last_used_at: string | null };
export const DEMO_EMAIL = "demo@datasentinel.app";

export async function upload<T>(path: string, file: File): Promise<T> {
  const body = new FormData();
  body.append("file", file);
  const token = getToken();
  const res = await fetch(API + path, { method: "POST", body, headers: token ? { authorization: `Bearer ${token}` } : {} });
  if (!res.ok) { let d = res.statusText; try { const j = await res.json(); d = explain(j.detail, res.statusText); } catch {} throw new Error(d); }
  return res.json() as Promise<T>;
}

export async function download(path: string, filename: string) {
  const token = getToken();
  const res = await fetch(API + path, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error(res.statusText);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export type Overview = Omit<Summary, "series"> & { trend?: { rows: number; flagged: boolean }[] };
export type Analytics = { days: number; total: number; open: number; auto_resolved: number; mttr_minutes: number | null; by_check: Record<string, number>; by_severity: Record<string, number>; top_columns: { column: string; incidents: number }[]; daily: { date: string; incidents: number; batches: number }[] };
export type AskResult = { answer: string; grounded: boolean; ungrounded_numbers: string[] };
