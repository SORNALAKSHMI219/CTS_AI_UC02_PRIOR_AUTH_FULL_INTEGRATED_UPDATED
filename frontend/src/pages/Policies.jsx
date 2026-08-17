import { useEffect, useState } from "react";
import { AlertCircle, Archive, ChevronRight, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import api from "../services/api";

export default function Policies() {
  const [policies, setPolicies] = useState([]);
  const [selected, setSelected] = useState(null);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    try { setLoading(true); setError(null); const data = await api.policy.list(); setPolicies(Array.isArray(data) ? data : []); if (!selected && data?.length) setSelected(data[0]); } catch (err) { setError(err.message || "Failed to load policies."); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const choose = async (policy) => {
    setSelected(policy); setLoadingVersions(true); setError(null);
    try { setVersions(await api.policy.listVersions(policy.id)); } catch (err) { setError(err.message || "Failed to load policy versions."); } finally { setLoadingVersions(false); }
  };
  useEffect(() => { if (selected) choose(selected); }, [selected?.id]);

  if (loading) return <div className="flex min-h-[420px] items-center justify-center"><div className="text-center"><Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-primary" /><p className="text-sm text-text-secondary">Loading policy rules...</p></div></div>;

  return <div className="mx-auto w-full max-w-[1400px]">
    <div className="mb-7 flex items-end justify-between gap-4"><div className="flex items-start gap-3"><div className="mt-1 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Archive size={21} /></div><div><h1 className="text-2xl font-bold text-text-primary">Policy Rules</h1><p className="mt-1 text-sm text-text-secondary">View authorization policies and their active versions.</p></div></div><button onClick={load} className="inline-flex items-center gap-2 text-sm font-semibold text-primary"><RefreshCw size={15} /> Refresh</button></div>
    {error && <div className="mb-5 rounded-xl border border-danger/30 bg-danger/10 p-4 flex items-start gap-3"><AlertCircle className="text-danger" size={19} /><p className="text-sm text-danger">{error}</p></div>}
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card"><div className="border-b border-border p-5"><h2 className="text-base font-bold text-text-primary">Policies</h2><p className="mt-1 text-xs text-text-secondary">{policies.length} configured policies</p></div><div className="divide-y divide-border">{policies.map((policy) => <button key={policy.id} onClick={() => choose(policy)} className={`flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-surface-secondary ${selected?.id === policy.id ? "bg-primary/5" : ""}`}><div className="min-w-0"><p className="truncate text-sm font-semibold text-text-primary">{policy.name || policy.policy_name || policy.id}</p><p className="mt-1 text-xs text-text-secondary">Active version: {policy.active_version || "—"}</p></div><ChevronRight size={16} className="shrink-0 text-text-muted" /></button>)}</div></div>
      <div className="rounded-2xl border border-border bg-surface shadow-card"><div className="border-b border-border p-6"><div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-bold text-text-primary">{selected?.name || selected?.policy_name || "Policy Details"}</h2><p className="mt-1 text-sm text-text-secondary">Policy ID: {selected?.id || "—"}</p></div>{selected?.active && <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-bold text-success"><ShieldCheck size={14} /> Active</span>}</div></div><div className="p-6">{loadingVersions ? <div className="flex items-center gap-2 text-sm text-text-secondary"><Loader2 size={16} className="animate-spin" /> Loading versions...</div> : versions.length ? <div className="space-y-3">{versions.map((version) => <div key={version.id || version.version} className="rounded-xl border border-border bg-surface-secondary p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-sm font-bold text-text-primary">Version {version.version}</p><p className="mt-1 text-xs text-text-secondary">Status: {version.status}</p></div>{version.status === "ACTIVE" && <span className="rounded-full bg-success/10 px-3 py-1 text-xs font-bold text-success">ACTIVE</span>}</div></div>)}</div> : <p className="text-sm text-text-secondary">No policy versions available.</p>}</div></div>
    </div>
  </div>;
}
