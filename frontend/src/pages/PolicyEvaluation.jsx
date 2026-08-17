import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, XCircle } from "lucide-react";
import api from "../services/api";

export default function PolicyEvaluation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [auth, setAuth] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true); setError(null);
        const authorization = await api.authorization.get(id); setAuth(authorization);
        const policies = await api.policy.list();
        const policy = policies.find((item) => item.active && item.active_version) || policies.find((item) => item.active_version);
        if (!policy) throw new Error("No active policy is available for evaluation.");
        const result = await api.authorization.evaluate(id, policy.id, policy.active_version);
        setEvaluation(result);
      } catch (err) { setError(err.message || "Failed to load policy evaluation."); } finally { setLoading(false); }
    };
    if (id) load(); else { setError("No authorization ID provided."); setLoading(false); }
  }, [id]);

  if (loading) return <div className="flex min-h-[420px] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (error) return <div className="mx-auto max-w-3xl"><button onClick={() => navigate(-1)} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft size={16} /> Go Back</button><div className="rounded-xl border border-danger/30 bg-danger/10 p-5 flex gap-3"><AlertCircle className="text-danger" size={20} /><div><p className="font-semibold text-danger">Policy evaluation failed</p><p className="mt-1 text-sm text-danger/80">{error}</p></div></div></div>;

  return <div className="mx-auto w-full max-w-[1400px]"><button onClick={() => navigate(-1)} className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft size={16} /> Go Back</button><div className="mb-6 rounded-2xl border border-border bg-surface p-6 shadow-card"><h1 className="text-2xl font-bold text-text-primary">Policy Evaluation</h1><p className="mt-1 text-sm text-text-secondary">Request ID: {auth.id}</p><div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3"><Summary label="Patient" value={auth.patient?.patient_name} /><Summary label="Diagnosis" value={auth.clinical?.diagnosis} /><Summary label="Requested Service" value={auth.service?.service_name} /></div></div><div className="rounded-2xl border border-border bg-surface p-6 shadow-card"><div className="flex items-center justify-between gap-4"><h2 className="text-lg font-bold text-text-primary">Policy Compliance Rules</h2><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">{String(evaluation.decision).replaceAll("_", " ")}</span></div><div className="mt-5 space-y-3">{(evaluation.rule_results || []).map((rule) => <div key={rule.rule_id} className="rounded-xl border border-border bg-surface-secondary p-4"><div className="flex items-start justify-between gap-4"><div className="flex gap-3"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${rule.result === "PASS" ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{rule.result === "PASS" ? <CheckCircle2 size={17} /> : <XCircle size={17} />}</span><div><p className="text-sm font-semibold text-text-primary">{rule.rule_name}</p><p className="mt-1 text-xs leading-5 text-text-secondary">{rule.reason}</p></div></div><span className={`rounded-full px-3 py-1 text-[10px] font-bold ${rule.result === "PASS" ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{rule.result}</span></div></div>)}</div></div></div>;
}
function Summary({ label, value }) { return <div className="rounded-xl border border-border bg-surface-secondary p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">{label}</p><p className="mt-1.5 text-sm font-semibold text-text-primary">{value || "N/A"}</p></div>; }
