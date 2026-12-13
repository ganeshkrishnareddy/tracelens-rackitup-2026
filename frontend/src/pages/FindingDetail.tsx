import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Download,
  FileText,
  Flag,
  GitBranch,
  Lightbulb,
  Link2,
  MessageSquarePlus,
  Search,
  ShieldAlert,
  Siren,
  UserRound,
} from "lucide-react";
import { api, apiUrl, formatDate, formatNumber } from "../api";
import { useApiResource } from "../hooks";
import { useToast } from "../components/Toast";
import type { Finding, RelatedResponse, TimelineEvent } from "../types";
import {
  Badge,
  Button,
  Card,
  ErrorBanner,
  Field,
  InfoRow,
  Modal,
  PageHeader,
  ScoreBar,
  SectionTitle,
  SeverityBadge,
  Skeleton,
  StatusBadge,
  cn,
} from "../components/ui";

const KIND_COLORS: Record<string, string> = {
  detection: "bg-rose-500",
  related: "bg-amber-500",
  investigation: "bg-teal-600",
  note: "bg-indigo-500",
  escalation: "bg-orange-500",
  audit: "bg-slate-400",
};

export default function FindingDetail() {
  const { findingId } = useParams<{ findingId: string }>();
  const { notify } = useToast();
  const findingResource = useApiResource<Finding>(findingId ? `/findings/${findingId}` : null);
  const [relatedWindow, setRelatedWindow] = useState(15);
  const relatedResource = useApiResource<RelatedResponse>(
    findingId ? `/findings/${findingId}/related?window_minutes=${relatedWindow}` : null,
  );
  const timelineResource = useApiResource<{ events: TimelineEvent[] }>(
    findingId ? `/findings/${findingId}/timeline` : null,
  );

  const finding = findingResource.data;
  const investigation = finding?.investigation ?? null;

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [assignee, setAssignee] = useState("demo.analyst");
  const [priority, setPriority] = useState<"critical" | "high" | "medium" | "low">("medium");
  const [noteAuthor, setNoteAuthor] = useState("demo.analyst");
  const [noteContent, setNoteContent] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolution, setResolution] = useState("");
  const [escalateOpen, setEscalateOpen] = useState(false);
  const [escalationPriority, setEscalationPriority] = useState<"critical" | "high" | "medium" | "low">("high");
  const [escalationSummary, setEscalationSummary] = useState("");

  useEffect(() => {
    if (!finding) return;
    const top = finding.explanation?.[0];
    const host = finding.record?.host ? String(finding.record.host) : `row ${finding.record_index + 1}`;
    if (!title) setTitle(top ? `Investigate ${top.feature} deviation on ${host}` : `Investigate finding ${finding.id}`);
    if (!escalationSummary && top) {
      setEscalationSummary(
        `Finding ${finding.id} on ${host} is flagged ${finding.severity} with a relative score of ${finding.score.toFixed(3)}. The strongest deviation is ${top.feature} (${top.value} versus median ${top.baseline_median}, robust z ${top.robust_z.toFixed(2)}).`,
      );
    }
  }, [finding, title, escalationSummary]);

  const refreshAll = () => {
    findingResource.reload();
    relatedResource.reload();
    timelineResource.reload();
  };

  const runAction = async (key: string, action: () => Promise<void>, success: string) => {
    setBusy(key);
    setActionError(null);
    try {
      await action();
      notify(success, "success");
      refreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "The action failed.");
    } finally {
      setBusy(null);
    }
  };

  const createInvestigation = () =>
    runAction(
      "create",
      async () => {
        if (!finding) return;
        await api(`/investigations`, {
          method: "POST",
          body: JSON.stringify({ finding_id: finding.id, title, summary, assigned_to: assignee, priority }),
        });
      },
      "Investigation opened.",
    );

  const addNote = () =>
    runAction(
      "note",
      async () => {
        if (!investigation) return;
        if (!noteContent.trim()) throw new Error("Write a note before saving.");
        await api(`/investigations/${investigation.id}/notes`, {
          method: "POST",
          body: JSON.stringify({ author: noteAuthor || "demo.analyst", content: noteContent }),
        });
        setNoteContent("");
      },
      "Note added to the investigation.",
    );

  const changeInvestigationStatus = (status: "investigating" | "open") =>
    runAction(
      "status",
      async () => {
        if (!investigation) return;
        await api(`/investigations/${investigation.id}`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        });
      },
      status === "investigating" ? "Investigation reopened." : "Investigation updated.",
    );

  const resolveInvestigation = () =>
    runAction(
      "resolve",
      async () => {
        if (!investigation) return;
        if (resolution.trim().length < 5) throw new Error("Write a resolution note of at least 5 characters.");
        await api(`/investigations/${investigation.id}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "resolved", resolution }),
        });
        setResolveOpen(false);
      },
      "Investigation resolved.",
    );

  const escalateInvestigation = () =>
    runAction(
      "escalate",
      async () => {
        if (!investigation) return;
        if (escalationSummary.trim().length < 5) throw new Error("Write an escalation summary.");
        await api(`/investigations/${investigation.id}/escalate`, {
          method: "POST",
          body: JSON.stringify({ priority: escalationPriority, summary: escalationSummary }),
        });
        setEscalateOpen(false);
      },
      "Incident escalated.",
    );

  if (findingResource.loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Skeleton className="h-[520px]" />
          <Skeleton className="h-[420px]" />
        </div>
      </div>
    );
  }

  if (findingResource.error || !finding) {
    return (
      <div>
        <PageHeader title="Finding" description="This finding could not be loaded." />
        <ErrorBanner message={findingResource.error ?? "Finding not found."} onRetry={findingResource.reload} />
        <Link to="/app/findings" className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to findings
        </Link>
      </div>
    );
  }

  const evidence = finding.explanation ?? [];
  const maxZ = Math.max(1, ...evidence.map((item) => Math.abs(item.robust_z)));
  const eventTs = finding.event_time ? new Date(finding.event_time).getTime() : 0;
  const timeline = [...(timelineResource.data?.events ?? [])].sort((a, b) => {
    if (a.kind === "detection" && b.kind === "detection") return 0;
    return new Date(a.time).getTime() - new Date(b.time).getTime();
  });
  const isOpenEscalation = investigation?.escalations?.some((esc) => esc.status === "open" || esc.status === "in_review");

  return (
    <div>
      <PageHeader
        eyebrow={
          <>
            <Link to="/app/findings" className="hover:underline">Findings</Link> / {finding.id}
          </>
        }
        title="Investigation workspace"
        description="The detection result, feature evidence, timeline and case record in one place."
        actions={
          <>
            <a href={apiUrl(`/reports/finding/${finding.id}.pdf`)}>
              <Button variant="secondary" size="sm"><Download className="h-3.5 w-3.5" /> Finding PDF</Button>
            </a>
            {investigation && (
              <a href={apiUrl(`/reports/investigation/${investigation.id}.pdf`)}>
                <Button variant="secondary" size="sm"><FileText className="h-3.5 w-3.5" /> Case PDF</Button>
              </a>
            )}
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SeverityBadge severity={finding.severity} />
        <StatusBadge status={finding.status} />
        <Badge tone="slate">Isolation Forest</Badge>
        <span className="font-mono text-xs text-slate-500">{finding.id}</span>
        <span className="text-xs text-slate-400">·</span>
        <span className="text-xs text-slate-500">Row {finding.record_index + 1}</span>
        <span className="text-xs text-slate-400">·</span>
        <span className="text-xs text-slate-500">{formatDate(finding.event_time)}</span>
      </div>

      {actionError && <div className="mb-4"><ErrorBanner message={actionError} /></div>}

      <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-5">
          <Card className="p-5">
            <div className="grid gap-4 sm:grid-cols-[1.2fr_1fr]">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Anomaly score</p>
                <div className="mt-1 flex items-end gap-2">
                  <span className="font-display text-3xl font-semibold tabular-nums text-ink">{finding.score.toFixed(3)}</span>
                  <span className="pb-1 text-[11px] text-slate-400">relative · not a probability</span>
                </div>
                <div className="mt-2"><ScoreBar score={finding.score} threshold={finding.run?.config.threshold} /></div>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Statistical baseline</p>
                <div className="mt-1 flex items-end gap-2">
                  <span className="font-display text-3xl font-semibold tabular-nums text-slate-600">{finding.baseline_score.toFixed(3)}</span>
                  <span className="pb-1 text-[11px] text-slate-400">robust z comparison</span>
                </div>
                <div className="mt-2"><ScoreBar score={finding.baseline_score} /></div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["Detector", "Isolation Forest"],
                ["Threshold", String(finding.run?.config.threshold ?? "—")],
                ["Contamination", String(finding.run?.config.contamination ?? "—")],
                ["Random seed", String(finding.run?.config.random_state ?? "—")],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5">
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
                  <p className="mt-0.5 text-xs font-medium text-slate-700">{value}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <SectionTitle
              title="Feature-level evidence"
              hint="Deviation from the dataset median, measured in robust z-score units."
              action={<Badge tone="teal">{evidence.length} features</Badge>}
            />
            {evidence.length === 0 ? (
              <p className="text-xs text-slate-500">No feature evidence was stored for this finding.</p>
            ) : (
              <div className="space-y-3">
                {evidence.map((item) => (
                  <div key={item.feature} className="rounded-lg border border-slate-100 p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-ink">{item.feature}</span>
                      <span className="text-[11px] text-slate-500">
                        observed <span className="font-semibold text-ink">{formatNumber(item.value)}</span> · median{" "}
                        <span className="font-medium">{formatNumber(item.baseline_median)}</span>
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div className="absolute inset-y-0 left-1/2 w-px bg-slate-300" />
                        <div
                          className={cn("h-full rounded-full", item.direction === "higher" ? "bg-orange-500" : "bg-indigo-500")}
                          style={{ width: `${Math.min(100, (Math.abs(item.robust_z) / maxZ) * 100)}%` }}
                        />
                      </div>
                      <span className={cn("w-20 text-right font-mono text-[11px] font-semibold", item.direction === "higher" ? "text-orange-600" : "text-indigo-600")}>
                        z {item.robust_z > 0 ? "+" : ""}{item.robust_z.toFixed(2)}
                      </span>
                      <span className="w-16 text-right text-[10px] text-slate-400">p{item.percentile.toFixed(0)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {evidence[0] && (
              <div className="mt-4 rounded-lg border border-teal-100 bg-teal-50/60 p-3 text-xs leading-relaxed text-teal-900">
                <span className="font-semibold">Why this record was flagged: </span>
                {evidence[0].feature} is {evidence[0].direction} than the dataset baseline ({formatNumber(evidence[0].value)} versus median{" "}
                {formatNumber(evidence[0].baseline_median)}). The isolation forest separated this record from the majority, and the
                robust z-score shows the same deviation in interpretable units. This is evidence of deviation, not proof of
                malicious activity.
              </div>
            )}
          </Card>

          <Card className="p-5">
            <SectionTitle title="Source record" hint={`Row ${finding.record_index + 1} of ${finding.dataset?.name ?? "the dataset"}`} />
            <div className="grid gap-x-6 sm:grid-cols-2">
              {Object.entries(finding.record).map(([key, value]) => (
                <InfoRow key={key} label={key}>
                  <span className="font-mono">{value === null || value === "" ? "—" : String(value)}</span>
                </InfoRow>
              ))}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-100 p-3">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Detection context</p>
                <p className="mt-1 text-xs text-slate-600">Run <span className="font-mono">{finding.run_id}</span></p>
                <p className="text-xs text-slate-500">{formatDate(finding.run?.created_at)}</p>
              </div>
              <div className="rounded-lg border border-slate-100 p-3">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Dataset</p>
                <p className="mt-1 truncate text-xs text-slate-600">{finding.dataset?.name}</p>
                <p className="text-xs text-slate-500">
                  {finding.dataset?.source === "sample" ? "Synthetic demonstration data" : "Uploaded CSV"} · {formatNumber(finding.dataset?.row_count ?? 0)} rows
                </p>
              </div>
            </div>
          </Card>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card className="p-5">
              <SectionTitle
                title="Related findings"
                hint="Shared field values within a time window."
                action={
                  <select
                    aria-label="Correlation time window"
                    className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-[11px] text-slate-600"
                    value={relatedWindow}
                    onChange={(event) => setRelatedWindow(Number(event.target.value))}
                  >
                    <option value={5}>±5 min</option>
                    <option value={15}>±15 min</option>
                    <option value={60}>±60 min</option>
                    <option value={240}>±4 hours</option>
                    <option value={1440}>±24 hours</option>
                  </select>
                }
              />
              <p className="mb-3 rounded-md bg-slate-50 px-2.5 py-2 text-[10px] leading-relaxed text-slate-500">
                {relatedResource.data?.criteria ?? "Loading correlation criteria…"}
              </p>
              {relatedResource.loading ? (
                <Skeleton className="h-24" />
              ) : (relatedResource.data?.related.length ?? 0) === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500">
                  No findings share a field value inside this window.
                </p>
              ) : (
                <div className="space-y-2">
                  {relatedResource.data?.related.map((item) => (
                    <Link
                      key={item.id}
                      to={`/app/findings/${item.id}`}
                      className="block rounded-lg border border-slate-100 p-2.5 transition hover:border-slate-200 hover:bg-slate-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-accent">{item.id}</span>
                        <SeverityBadge severity={item.severity} />
                      </div>
                      <p className="mt-1 text-[10px] text-slate-500">
                        {item.delta_minutes === null ? "No event time" : `${item.delta_minutes} min apart`} · score {item.score.toFixed(3)}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {item.shared_values.map((shared) => (
                          <span key={shared.field} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] text-slate-600">
                            {shared.field}={shared.value}
                          </span>
                        ))}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5">
              <SectionTitle title="Timeline" hint="Event, detection, case actions and notes" />
              {timelineResource.loading ? (
                <Skeleton className="h-40" />
              ) : timeline.length === 0 ? (
                <p className="text-xs text-slate-500">No timeline events recorded.</p>
              ) : (
                <ol className="relative space-y-4 border-l border-slate-200 pl-5">
                  {timeline.slice(0, 14).map((event, index) => (
                    <li key={`${event.time}-${index}`} className="relative">
                      <span className={cn("absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full ring-2 ring-white", KIND_COLORS[event.kind] ?? "bg-slate-400")} />
                      <p className="text-[11px] font-semibold text-ink">{event.title}</p>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">{event.detail}</p>
                      <p className="mt-0.5 text-[9px] text-slate-400">{formatDate(event.time)}</p>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>

          <Card className="p-5">
            <SectionTitle title="Recommended next steps" hint="Recommendations, not established facts." action={<Lightbulb className="h-4 w-4 text-amber-500" />} />
            <ul className="space-y-2">
              {(finding.recommended_steps ?? []).map((step) => (
                <li key={step} className="flex items-start gap-2 rounded-lg border border-slate-100 px-3 py-2 text-xs leading-relaxed text-slate-600">
                  <ClipboardCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" /> {step}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <SectionTitle title="Investigation" hint="Case state, notes and escalation" action={<ShieldAlert className="h-4 w-4 text-slate-400" />} />
            {!investigation ? (
              <div className="space-y-3">
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-3 text-[11px] leading-relaxed text-slate-500">
                  No investigation is open. Opening one sets the finding to investigating and creates an audit record.
                </div>
                <Field label="Title">
                  <input className="input" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} />
                </Field>
                <Field label="Initial summary" hint="Keep it factual. State what you plan to verify.">
                  <textarea className="input min-h-20 resize-y" value={summary} onChange={(event) => setSummary(event.target.value)} maxLength={4000} placeholder="Review the outbound transfer and confirm whether the destination is approved." />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Analyst">
                    <input className="input" value={assignee} onChange={(event) => setAssignee(event.target.value)} />
                  </Field>
                  <Field label="Priority">
                    <select className="input" value={priority} onChange={(event) => setPriority(event.target.value as typeof priority)}>
                      {["critical", "high", "medium", "low"].map((value) => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </Field>
                </div>
                <Button className="w-full" onClick={createInvestigation} loading={busy === "create"} disabled={title.trim().length < 3}>
                  <Search className="h-4 w-4" /> Open investigation
                </Button>
              </div>
            ) : (
              <div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] text-slate-400">{investigation.id}</p>
                      <p className="mt-0.5 text-sm font-semibold leading-snug text-ink">{investigation.title}</p>
                    </div>
                    <StatusBadge status={investigation.status} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
                    <span className="flex items-center gap-1"><UserRound className="h-3 w-3" /> {investigation.assigned_to ?? "Unassigned"}</span>
                    <span className="flex items-center gap-1"><Flag className="h-3 w-3" /> {investigation.priority}</span>
                    <span className="flex items-center gap-1"><Clock3 className="h-3 w-3" /> {formatDate(investigation.created_at, false)}</span>
                  </div>
                  {investigation.summary && <p className="mt-2 text-[11px] leading-relaxed text-slate-600">{investigation.summary}</p>}
                  {investigation.resolution && (
                    <p className="mt-2 rounded bg-emerald-50 px-2 py-1.5 text-[10px] text-emerald-800">
                      <span className="font-semibold">Resolution: </span>{investigation.resolution}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {investigation.status === "open" && (
                    <Button variant="secondary" size="sm" onClick={() => changeInvestigationStatus("investigating")} loading={busy === "status"}>
                      Start investigating
                    </Button>
                  )}
                  {investigation.status === "resolved" && (
                    <Button variant="secondary" size="sm" onClick={() => changeInvestigationStatus("investigating")} loading={busy === "status"}>
                      Reopen case
                    </Button>
                  )}
                  {(investigation.status === "open" || investigation.status === "investigating" || investigation.status === "escalated") && (
                    <Button size="sm" onClick={() => setResolveOpen(true)}>Resolve</Button>
                  )}
                  {investigation.status !== "resolved" && !isOpenEscalation && (
                    <Button variant="danger" size="sm" onClick={() => setEscalateOpen(true)}>
                      <Siren className="h-3.5 w-3.5" /> Escalate
                    </Button>
                  )}
                </div>

                {isOpenEscalation && (
                  <div className="mt-3 rounded-lg border border-rose-100 bg-rose-50/60 p-3 text-[11px] text-rose-900">
                    <p className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="h-3.5 w-3.5" /> Open escalation</p>
                    <p className="mt-1 leading-relaxed">Resolve or close the escalation in the Escalations queue. Its resolution sets the case and finding to resolved.</p>
                    <Link to="/app/escalations" className="mt-1.5 inline-flex items-center gap-1 font-semibold underline">
                      Open escalation queue <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                )}

                {investigation.escalations && investigation.escalations.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <p className="label mb-2">Escalation history</p>
                    <div className="space-y-1.5">
                      {investigation.escalations.map((esc) => (
                        <div key={esc.id} className="rounded-lg border border-slate-100 px-2.5 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] text-slate-500">{esc.id}</span>
                            <div className="flex gap-1"><Badge tone="rose">{esc.priority}</Badge><StatusBadge status={esc.status} /></div>
                          </div>
                          <p className="mt-1 text-[10px] text-slate-500">{esc.summary}</p>
                          {esc.resolution && <p className="mt-1 text-[10px] text-emerald-700">{esc.resolution}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>

          {investigation && (
            <Card className="p-5">
              <SectionTitle title="Analyst notes" hint={`${investigation.notes?.length ?? 0} note${(investigation.notes?.length ?? 0) === 1 ? "" : "s"}`} action={<MessageSquarePlus className="h-4 w-4 text-slate-400" />} />
              <div className="space-y-2">
                {(!investigation.notes || investigation.notes.length === 0) && (
                  <p className="rounded-lg border border-dashed border-slate-200 px-3 py-5 text-center text-[11px] text-slate-500">No notes yet. Record what you checked and what you found.</p>
                )}
                {investigation.notes?.map((note) => (
                  <div key={note.id} className="rounded-lg border border-slate-100 bg-slate-50/50 p-2.5">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span className="font-semibold text-slate-600">{note.author}</span>
                      <span>{formatDate(note.created_at)}</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-700">{note.content}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                <input className="input h-8 text-xs" value={noteAuthor} onChange={(event) => setNoteAuthor(event.target.value)} aria-label="Note author" />
                <textarea
                  className="input min-h-16 resize-y text-xs"
                  placeholder="Add a factual note. Link evidence or state what you checked."
                  value={noteContent}
                  onChange={(event) => setNoteContent(event.target.value)}
                  maxLength={4000}
                />
                <Button size="sm" variant="secondary" onClick={addNote} loading={busy === "note"} disabled={!noteContent.trim()}>
                  Add note
                </Button>
              </div>
            </Card>
          )}

          <Card className="p-4">
            <div className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
              <GitBranch className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <p>
                Correlation uses exact shared categorical values and the selected time window. Shared timing alone does not create a
                relation, and a relation does not prove a common cause.
              </p>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={resolveOpen}
        onClose={() => setResolveOpen(false)}
        title="Resolve investigation"
        description="Record the outcome. The finding and investigation move to resolved together."
        footer={
          <>
            <Button variant="secondary" onClick={() => setResolveOpen(false)}>Cancel</Button>
            <Button onClick={resolveInvestigation} loading={busy === "resolve"}><CheckCircle2 className="h-4 w-4" /> Resolve</Button>
          </>
        }
      >
        <Field label="Resolution note" hint="State what you verified and why the activity is benign or how it was handled.">
          <textarea className="input min-h-28 resize-y" value={resolution} onChange={(event) => setResolution(event.target.value)} maxLength={4000} />
        </Field>
        <p className="mt-2 text-[11px] text-slate-500">A resolution note is required. It is stored in the audit history and the PDF report.</p>
      </Modal>

      <Modal
        open={escalateOpen}
        onClose={() => setEscalateOpen(false)}
        title="Escalate this incident"
        description="An escalation creates an auditable queue item and sets the finding to escalated."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEscalateOpen(false)}>Cancel</Button>
            <Button variant="danger" onClick={escalateInvestigation} loading={busy === "escalate"}><Siren className="h-4 w-4" /> Escalate</Button>
          </>
        }
      >
        <Field label="Priority">
          <select className="input" value={escalationPriority} onChange={(event) => setEscalationPriority(event.target.value as typeof escalationPriority)}>
            {["critical", "high", "medium", "low"].map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </Field>
        <Field label="Escalation summary" className="mt-3" hint="Use the evidence. Do not assert a cause that the data does not show.">
          <textarea className="input min-h-28 resize-y" value={escalationSummary} onChange={(event) => setEscalationSummary(event.target.value)} maxLength={4000} />
        </Field>
      </Modal>

      {eventTs > 0 && (
        <p className="mt-6 flex items-center gap-1 text-[10px] text-slate-400">
          <Link2 className="h-3 w-3" /> Event timestamp is stored with the finding and used for correlation windows.
        </p>
      )}
    </div>
  );
}
