import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, ClipboardList, History, Siren, Undo2, UserRound } from "lucide-react";
import { api, formatDate, formatNumber, timeAgo } from "../api";
import { useApiResource } from "../hooks";
import { useToast } from "../components/Toast";
import type { Escalation, Paginated } from "../types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Field,
  Modal,
  PageHeader,
  SectionTitle,
  SeverityBadge,
  Skeleton,
  StatusBadge,
  cn,
} from "../components/ui";

const STATUSES = ["open", "in_review", "resolved", "closed"];

export default function Escalations() {
  const { notify } = useToast();
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resolution, setResolution] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [resolveOpen, setResolveOpen] = useState(false);

  const query = new URLSearchParams({ page_size: "50" });
  if (status) query.set("status", status);
  if (priority) query.set("priority", priority);
  const { data, loading, error, reload } = useApiResource<Paginated<Escalation>>(`/escalations?${query.toString()}`);
  const selected = data?.items.find((item) => item.id === selectedId) ?? null;

  const update = async (payload: Record<string, unknown>, success: string, key: string) => {
    if (!selected) return;
    setBusy(key);
    setActionError(null);
    try {
      await api(`/escalations/${selected.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      notify(success, "success");
      setResolveOpen(false);
      setResolution("");
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "The update failed.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Escalations"
        title="Escalation queue"
        description="A controlled hand-off for incidents that need wider review. Status changes set the linked case and finding state."
        actions={
          <>
            <select aria-label="Filter escalations by status" className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((value) => <option key={value} value={value}>{value.replace("_", " ")}</option>)}
            </select>
            <select aria-label="Filter escalations by priority" className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700" value={priority} onChange={(event) => setPriority(event.target.value)}>
              <option value="">All priorities</option>
              {["critical", "high", "medium", "low"].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </>
        }
      />

      {error && <div className="mb-4"><ErrorBanner message={error} onRetry={reload} /></div>}

      {loading ? (
        <div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /></div>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={<Siren className="h-6 w-6" />}
          title="No escalations"
          description="Escalate an investigation when a finding needs wider review or an incident response decision."
          action={<Link to="/app/investigations"><Button>Open investigations <ArrowRight className="h-4 w-4" /></Button></Link>}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
          <div className="space-y-2.5">
            <p className="text-xs text-slate-500">{formatNumber(data.total)} escalation{data.total === 1 ? "" : "s"}</p>
            {data.items.map((escalation) => (
              <button
                key={escalation.id}
                type="button"
                onClick={() => {
                  setSelectedId(escalation.id);
                  setResolution(escalation.resolution ?? "");
                  setActionError(null);
                }}
                className={cn(
                  "w-full rounded-xl border bg-white p-3.5 text-left shadow-card transition hover:border-slate-300",
                  selectedId === escalation.id ? "border-teal-300 ring-1 ring-teal-200" : "border-slate-200",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-slate-400">{escalation.id}</span>
                  <div className="flex gap-1"><Badge tone={escalation.priority === "critical" ? "rose" : "orange"}>{escalation.priority}</Badge><StatusBadge status={escalation.status} /></div>
                </div>
                <p className="mt-1.5 truncate text-sm font-semibold text-ink">{escalation.investigation_title ?? "Untitled investigation"}</p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500">{escalation.summary}</p>
                <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                  <span>{escalation.finding?.host ?? "Unknown host"} · {escalation.finding?.severity}</span>
                  <span>{timeAgo(escalation.created_at)}</span>
                </div>
              </button>
            ))}
          </div>

          <div>
            {!selected ? (
              <Card className="flex min-h-[300px] flex-col items-center justify-center p-8 text-center">
                <ClipboardList className="h-6 w-6 text-slate-300" />
                <p className="mt-3 font-display text-sm font-semibold text-ink">Select an escalation</p>
                <p className="mt-1 max-w-xs text-xs text-slate-500">Review its evidence, move it through the queue and record a resolution.</p>
              </Card>
            ) : (
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] text-slate-400">{selected.id}</span>
                      <Badge tone="rose">{selected.priority} priority</Badge>
                      <StatusBadge status={selected.status} />
                    </div>
                    <h2 className="mt-1.5 font-display text-base font-semibold text-ink">{selected.investigation_title}</h2>
                    <p className="mt-0.5 text-[11px] text-slate-500">Opened {formatDate(selected.created_at)}</p>
                  </div>
                  <Link to={`/app/findings/${selected.finding_id}`}>
                    <Button variant="secondary" size="sm">Finding <ArrowRight className="h-3.5 w-3.5" /></Button>
                  </Link>
                </div>

                {actionError && <div className="mt-3"><ErrorBanner message={actionError} /></div>}

                <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Escalation summary</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">{selected.summary}</p>
                </div>

                {selected.finding && (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div className="rounded-lg border border-slate-100 p-2.5">
                      <p className="text-[9px] uppercase tracking-wide text-slate-400">Severity</p>
                      <div className="mt-1"><SeverityBadge severity={selected.finding.severity} /></div>
                    </div>
                    <div className="rounded-lg border border-slate-100 p-2.5">
                      <p className="text-[9px] uppercase tracking-wide text-slate-400">Score</p>
                      <p className="mt-1 text-sm font-semibold tabular-nums text-ink">{selected.finding.score.toFixed(3)}</p>
                    </div>
                    <div className="rounded-lg border border-slate-100 p-2.5">
                      <p className="text-[9px] uppercase tracking-wide text-slate-400">Host</p>
                      <p className="mt-1 truncate font-mono text-[11px] text-ink">{selected.finding.host ?? "—"}</p>
                    </div>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  {selected.status === "open" && (
                    <Button size="sm" variant="secondary" loading={busy === "review"} onClick={() => update({ status: "in_review" }, "Escalation moved to review.", "review")}>
                      Start review
                    </Button>
                  )}
                  {selected.status === "open" && (
                    <Button size="sm" onClick={() => setResolveOpen(true)}>Resolve</Button>
                  )}
                  {(selected.status === "in_review" || selected.status === "resolved") && (
                    <Button size="sm" onClick={() => setResolveOpen(true)}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> {selected.status === "resolved" ? "Close with resolution" : "Resolve"}
                    </Button>
                  )}
                  {selected.status === "resolved" && (
                    <Button size="sm" variant="secondary" loading={busy === "close"} onClick={() => update({ status: "closed" }, "Escalation closed.", "close")}>
                      Close
                    </Button>
                  )}
                  {(selected.status === "resolved" || selected.status === "closed") && (
                    <Button size="sm" variant="secondary" loading={busy === "reopen"} onClick={() => update({ status: "open" }, "Escalation reopened.", "reopen")}>
                      <Undo2 className="h-3.5 w-3.5" /> Reopen
                    </Button>
                  )}
                </div>

                {selected.resolution && (
                  <div className="mt-3 rounded-lg border border-emerald-100 bg-emerald-50/60 p-3 text-[11px] text-emerald-900">
                    <span className="font-semibold">Resolution: </span>{selected.resolution}
                  </div>
                )}

                <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg border border-slate-100 p-2.5">
                    <p className="flex items-center gap-1 text-[9px] uppercase tracking-wide text-slate-400"><UserRound className="h-3 w-3" /> Analyst</p>
                    <p className="mt-0.5 text-slate-700">{selected.assigned_to ?? "Unassigned"}</p>
                  </div>
                  <div className="rounded-lg border border-slate-100 p-2.5">
                    <p className="text-[9px] uppercase tracking-wide text-slate-400">Investigation</p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-700">{selected.investigation_id}</p>
                  </div>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink"><History className="h-3.5 w-3.5 text-slate-400" /> Audit history</p>
                  <div className="max-h-48 space-y-2 overflow-y-auto">
                    {(selected.audit ?? []).map((event) => (
                      <div key={`${event.id}-${event.created_at}`} className="flex items-start gap-2 text-[10px]">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
                        <div>
                          <p className="font-medium text-slate-700">{event.action.replace(/_/g, " ")}</p>
                          <p className="text-slate-400">{event.actor} · {formatDate(event.created_at)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      <Modal
        open={resolveOpen}
        onClose={() => setResolveOpen(false)}
        title="Resolve escalation"
        description="A resolution note is required. It sets the linked investigation and finding to resolved."
        footer={
          <>
            <Button variant="secondary" onClick={() => setResolveOpen(false)}>Cancel</Button>
            <Button
              loading={busy === "resolve"}
              onClick={() => update({ status: "resolved", resolution }, "Escalation resolved.", "resolve")}
            >
              <CheckCircle2 className="h-4 w-4" /> Resolve
            </Button>
          </>
        }
      >
        <Field label="Resolution note" hint="State what was verified and the decision.">
          <textarea className="input min-h-28 resize-y" value={resolution} onChange={(event) => setResolution(event.target.value)} maxLength={4000} />
        </Field>
      </Modal>
    </div>
  );
}
