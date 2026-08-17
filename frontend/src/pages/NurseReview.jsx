import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  FileText,
  Loader2,
  RefreshCw,
  Stethoscope,
  UserRound,
  XCircle,
} from "lucide-react";
import api from "../services/api";

const ACTIONS = [
  { id: "APPROVE", title: "APPROVE", description: "Request meets clinical and policy criteria.", icon: CheckCircle2 },
  { id: "PEND_FOR_NURSE_REVIEW", title: "PEND FOR FURTHER REVIEW", description: "Keep the request in nurse review for additional assessment.", icon: ClipboardCheck },
  { id: "REQUEST_MORE_INFORMATION", title: "REQUEST MORE INFORMATION", description: "Ask for missing clinical or supporting documentation.", icon: FileText },
];

function value(value, fallback = "Not provided") {
  if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) return fallback;
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function InfoField({ label, value: fieldValue }) {
  return (
    <div className="rounded-xl border border-border bg-surface-secondary p-4">
      <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">{label}</p>
      <p className="mt-1.5 text-sm font-semibold leading-5 text-text-primary">{value(fieldValue)}</p>
    </div>
  );
}

function RuleRow({ rule }) {
  const passed = String(rule.result || "").toUpperCase() === "PASS";
  const failed = String(rule.result || "").toUpperCase() === "FAIL";
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-surface-secondary px-4 py-3">
      <div className="flex min-w-0 gap-3">
        <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${passed ? "bg-success/10 text-success" : failed ? "bg-danger/10 text-danger" : "bg-warning/10 text-warning"}`}>
          {passed ? <CheckCircle2 size={17} /> : failed ? <XCircle size={17} /> : <Clock3 size={17} />}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-text-primary">{value(rule.rule_name, rule.rule_id)}</p>
          <p className="mt-1 text-xs leading-5 text-text-secondary">{value(rule.reason)}</p>
        </div>
      </div>
      <span className={`shrink-0 rounded-full px-3 py-1 text-[10px] font-bold tracking-wide ${passed ? "bg-success/10 text-success" : failed ? "bg-danger/10 text-danger" : "bg-warning/10 text-warning"}`}>
        {value(rule.result, "N/A")}
      </span>
    </div>
  );
}

function Loading() {
  return <div className="flex min-h-[420px] items-center justify-center"><div className="text-center"><Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-primary" /><p className="text-sm text-text-secondary">Loading nurse review...</p></div></div>;
}

function ErrorBox({ error, onRetry }) {
  return <div className="rounded-xl border border-danger/30 bg-danger/10 p-4 flex items-start gap-3"><AlertCircle className="mt-0.5 shrink-0 text-danger" size={20} /><div className="flex-1"><p className="text-sm font-semibold text-danger">Unable to load nurse review</p><p className="mt-1 text-sm text-danger/80">{error}</p><button onClick={onRetry} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-danger/10 px-3 py-1.5 text-sm font-semibold text-danger hover:bg-danger/20"><RefreshCw size={14} /> Try again</button></div></div>;
}

export default function NurseReview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [queue, setQueue] = useState([]);
  const [auth, setAuth] = useState(null);
  const [review, setReview] = useState(null);
  const [trace, setTrace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedAction, setSelectedAction] = useState("");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const fetchQueue = useCallback(async () => {
    const data = await api.review.queue();
    setQueue(Array.isArray(data) ? data : []);
    return Array.isArray(data) ? data : [];
  }, []);

  const fetchDetail = useCallback(async (requestId, currentQueue = queue) => {
    const authData = await api.authorization.get(requestId);
    setAuth(authData);

    const matchingReview = currentQueue.find((item) => item.request_id === requestId) || null;
    setReview(matchingReview);

    try {
      const traceData = await api.authorization.trace(requestId);
      setTrace(traceData);
    } catch {
      setTrace(null);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const currentQueue = await fetchQueue();
      if (id) await fetchDetail(id, currentQueue);
      else {
        setAuth(null);
        setReview(null);
        setTrace(null);
      }
    } catch (err) {
      setError(err.message || "Failed to load nurse review data.");
    } finally {
      setLoading(false);
    }
  }, [id, fetchQueue, fetchDetail]);

  useEffect(() => { load(); }, [load]);

  const selectRequest = (requestId) => navigate(`/nurse-review/${requestId}`);

  const stats = useMemo(() => {
    const high = queue.filter((item) => item.priority === "HIGH" || item.priority === "URGENT").length;
    return { pending: queue.length, high };
  }, [queue]);

  const submit = async (event) => {
    event.preventDefault();
    if (!selectedAction || !notes.trim() || !reason.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      let reviewId = review?.id;
      if (!reviewId) {
        const created = await api.review.create(auth.id, { assigned_to: "Nurse Reviewer", notes: notes.trim() });
        reviewId = created.id;
      }
      await api.review.complete(reviewId, { reviewer_decision: selectedAction, notes: `${notes.trim()}\n\n${reason.trim()}` });
      setSubmitted(true);
      await fetchQueue();
    } catch (err) {
      setError(err.message || "Failed to submit review.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loading />;
  if (error && !auth && id) return <ErrorBox error={error} onRetry={load} />;

  if (!id) {
    return (
      <div className="mx-auto w-full max-w-[1400px]">
        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-3"><div className="mt-1 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Stethoscope size={22} /></div><div><h1 className="text-2xl font-bold text-text-primary sm:text-3xl">Nurse Review</h1><p className="mt-1 text-sm text-text-secondary">Review authorization requests requiring clinical attention.</p></div></div>
          <button onClick={load} className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary-hover"><RefreshCw size={15} /> Refresh</button>
        </div>
        {error && <div className="mb-5"><ErrorBox error={error} onRetry={load} /></div>}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Pending Reviews" value={stats.pending} icon={ClipboardCheck} />
          <Stat label="High Priority" value={stats.high} icon={AlertCircle} />
          <Stat label="Due Today" value={queue.length} icon={FileText} />
          <Stat label="Completed Today" value="—" icon={CheckCircle2} />
        </div>
        <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
          <div className="border-b border-border px-5 py-4"><h2 className="text-base font-bold text-text-primary">Review Queue</h2><p className="mt-1 text-xs text-text-secondary">Open requests waiting for clinical review.</p></div>
          {queue.length === 0 ? <div className="p-12 text-center"><CheckCircle2 className="mx-auto h-10 w-10 text-success" /><p className="mt-3 text-sm font-semibold text-text-primary">No pending nurse reviews</p><p className="mt-1 text-xs text-text-secondary">The review queue is currently clear.</p></div> : <div className="divide-y divide-border">{queue.map((item) => <button key={item.id} onClick={() => selectRequest(item.request_id)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-surface-secondary transition"><div><p className="text-sm font-bold text-text-primary">{item.request_id}</p><p className="mt-1 text-xs text-text-secondary">Assigned to {value(item.assigned_to, "Nurse Reviewer")}</p></div><span className="rounded-full bg-warning/10 px-3 py-1 text-xs font-bold text-warning">Pending Review</span></button>)}</div>}
        </div>
      </div>
    );
  }

  if (!auth) return <ErrorBox error="Authorization request not found." onRetry={load} />;

  if (submitted) {
    return <div className="mx-auto flex min-h-[70vh] w-full max-w-xl items-center justify-center"><div className="w-full rounded-2xl border border-border bg-surface p-8 text-center shadow-card"><div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/10 text-success"><CheckCircle2 size={34} /></div><h1 className="mt-5 text-2xl font-bold text-text-primary">Review Submitted Successfully</h1><p className="mt-3 text-sm leading-6 text-text-secondary">The nurse review for request <strong className="text-text-primary">{auth.id}</strong> has been completed.</p><div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center"><button onClick={() => navigate("/nurse-review")} className="rounded-xl border border-border bg-surface px-5 py-3 text-sm font-semibold text-text-primary hover:bg-surface-secondary">Back to Review Queue</button><button onClick={() => navigate(`/authorization/${auth.id}`)} className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-hover">View Authorization</button></div></div></div>;
  }

  const clinical = auth.clinical || {};
  const patient = auth.patient || {};
  const plan = auth.plan || {};
  const service = auth.service || {};
  const aiDecision = auth.decision;
  const rules = trace?.rule_results || [];

  return (
    <div className="mx-auto w-full max-w-[1400px]">
      <header className="mb-6">
        <button onClick={() => navigate("/nurse-review")} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary-hover"><ArrowLeft size={17} /> Back to Review Queue</button>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-start gap-3"><div className="mt-1 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Stethoscope size={22} /></div><div><h1 className="text-2xl font-bold text-text-primary sm:text-3xl">Nurse Review</h1><p className="mt-1 text-sm text-text-secondary">Review authorization requests requiring clinical attention.</p></div></div>
          <div className="flex flex-wrap gap-2"><Badge label="Request ID" value={auth.id} /><Badge label="Status" value="Pending Nurse Review" warning /></div>
        </div>
      </header>

      {error && <div className="mb-5"><ErrorBox error={error} onRetry={load} /></div>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_360px]">
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
            <div className="flex items-center gap-3 border-b border-border px-5 py-4 sm:px-6"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><UserRound size={18} /></div><div><h2 className="text-sm font-bold text-text-primary">Authorization Request</h2><p className="mt-0.5 text-xs text-text-secondary">Patient and authorization information</p></div></div>
            <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3 sm:p-6">
              <InfoField label="Patient" value={patient.patient_name} /><InfoField label="Patient ID" value={patient.patient_id} /><InfoField label="Age" value={patient.age} /><InfoField label="Gender" value={patient.sex || patient.gender} /><InfoField label="Insurance" value={plan.plan_name || plan.insurance_plan} /><InfoField label="Requested Service" value={service.service_name} /><InfoField label="Diagnosis" value={clinical.diagnosis} /><InfoField label="Diagnosis Code" value={clinical.diagnosis_code || patient.diagnosis_code} /><InfoField label="Urgency" value="Routine" />
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"><div className="mb-4"><h2 className="text-base font-bold text-text-primary">Clinical Evidence</h2><p className="mt-1 text-xs text-text-secondary">Evidence extracted from the authorization request.</p></div><div className="divide-y divide-border"><Evidence label="Symptoms" value={clinical.symptoms} /><Evidence label="Previous Treatment" value={clinical.prior_treatment} /><Evidence label="Current Medications" value={clinical.current_medications || patient.medications} /><Evidence label="Clinical Indication" value={clinical.indication} /><Evidence label="Clinical Findings" value={clinical.clinical_findings} /><Evidence label="Clinical Notes" value={clinical.clinical_notes} /></div></section>

          {rules.length > 0 && <section className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"><div className="mb-5"><h2 className="text-base font-bold text-text-primary">Policy Evaluation</h2><p className="mt-1 text-xs text-text-secondary">Results from the applicable authorization policy.</p></div><div className="space-y-3">{rules.map((rule) => <RuleRow key={rule.rule_id} rule={rule} />)}</div></section>}

          <form onSubmit={submit} className="space-y-6">
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"><div className="mb-5"><h2 className="text-base font-bold text-text-primary">Review Decision</h2><p className="mt-1 text-xs text-text-secondary">Select your clinical decision and provide supporting notes.</p></div><div className="grid gap-3">{ACTIONS.map((action) => { const Icon = action.icon; const selected = selectedAction === action.id; return <label key={action.id} className={`cursor-pointer rounded-xl border-2 p-4 transition ${selected ? "border-primary bg-primary/5" : "border-border bg-surface-secondary hover:border-primary/50"}`}><div className="flex items-start gap-3"><input type="radio" name="decision" value={action.id} checked={selected} onChange={() => setSelectedAction(action.id)} className="mt-1" /><Icon size={18} className={selected ? "text-primary" : "text-text-secondary"} /><div><p className="text-sm font-bold text-text-primary">{action.title}</p><p className="mt-1 text-xs text-text-secondary">{action.description}</p></div></div></label>; })}</div></section>
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"><h2 className="text-base font-bold text-text-primary">Reviewer Notes <span className="text-danger">*</span></h2><p className="mt-1 text-xs text-text-secondary">Provide detailed clinical notes supporting your decision.</p><textarea required value={notes} onChange={(e) => setNotes(e.target.value)} rows={5} placeholder="Enter reviewer notes..." className="mt-3 w-full resize-y rounded-xl border border-border bg-surface-secondary px-4 py-3 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/25" /><div className="mt-2 text-right text-xs text-text-muted">{notes.length} characters</div></section>
            {selectedAction && <section className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"><h2 className="text-base font-bold text-text-primary">{selectedAction === "APPROVE" ? "Approval Reason" : selectedAction === "PEND_FOR_NURSE_REVIEW" ? "Reason for Further Review" : "Information Required"} <span className="text-danger">*</span></h2><textarea required value={reason} onChange={(e) => setReason(e.target.value)} rows={4} placeholder="Provide the supporting rationale..." className="mt-3 w-full resize-y rounded-xl border border-border bg-surface-secondary px-4 py-3 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/25" /></section>}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" onClick={() => navigate("/nurse-review")} disabled={submitting} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-text-primary hover:bg-surface-secondary disabled:opacity-60"><ArrowLeft size={17} /> Cancel</button><button type="submit" disabled={submitting || !selectedAction} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60">{submitting ? <><Loader2 size={17} className="animate-spin" /> Submitting...</> : <><CheckCircle2 size={17} /> Submit Review</>}</button></div>
          </form>
        </div>

        <aside className="h-fit space-y-4 xl:sticky xl:top-20">
          <div className="rounded-2xl border border-primary/20 bg-surface shadow-card overflow-hidden"><div className="border-b border-border p-5"><div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><CheckCircle2 size={18} /></div><div><p className="text-[10px] font-bold uppercase tracking-wider text-primary">AI Recommendation</p><h2 className="mt-0.5 text-base font-bold text-text-primary">Automated Review Suggestion</h2></div></div></div><div className="p-5"><div className="rounded-xl border border-primary/20 bg-primary/5 p-4"><p className="text-xs leading-5 text-text-secondary">This is an AI-generated recommendation and must not be treated as the final clinical decision. The nurse reviewer must make the final review action.</p></div><div className="mt-5"><p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Recommendation</p><p className="mt-1 text-lg font-bold text-text-primary">{value(aiDecision, "Pending Review").replaceAll("_", " ")}</p></div>{trace?.explanation?.length > 0 && <div className="mt-5"><p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Supporting Evidence</p><ul className="mt-2 space-y-2">{trace.explanation.slice(0, 5).map((item, index) => <li key={index} className="text-xs leading-5 text-text-secondary">• {item}</li>)}</ul></div>}</div></div>
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-card"><p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Review Status</p><p className="mt-1 text-lg font-bold text-warning">{review?.status === "OPEN" ? "Pending" : "Pending Review"}</p><div className="mt-4 space-y-3"><Mini label="Assigned To" value={review?.assigned_to || "Nurse Reviewer"} /><Mini label="Created" value={review?.created_at ? new Date(review.created_at).toLocaleString() : "—"} /></div></div>
        </aside>
      </div>
    </div>
  );
}

function Evidence({ label, value: fieldValue }) { return <div className="py-4 first:pt-0 last:pb-0"><p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">{label}</p><p className="mt-1 text-sm leading-6 text-text-primary">{value(fieldValue)}</p></div>; }
function Mini({ label, value: fieldValue }) { return <div><p className="text-[10px] uppercase tracking-wider text-text-muted">{label}</p><p className="mt-1 text-sm font-semibold text-text-primary">{fieldValue}</p></div>; }
function Badge({ label, value: fieldValue, warning = false }) { return <div className={`rounded-xl border px-4 py-3 ${warning ? "border-warning/20 bg-warning/5" : "border-border bg-surface"}`}><p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">{label}</p><p className={`mt-1 text-sm font-bold ${warning ? "text-warning" : "text-text-primary"}`}>{fieldValue}</p></div>; }
function Stat({ label, value: statValue, icon: Icon }) { return <div className="rounded-2xl border border-border bg-surface p-5 shadow-card"><div className="flex items-center justify-between"><p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">{label}</p><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon size={16} /></div></div><p className="mt-3 text-2xl font-bold text-text-primary">{statValue}</p></div>; }
