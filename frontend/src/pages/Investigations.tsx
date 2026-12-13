import { Link } from "react-router-dom";
import { ArrowRight, MessageSquare, ShieldAlert, Siren, UserRound } from "lucide-react";
import { useState } from "react";
import { formatDate, formatNumber, timeAgo } from "../api";
import { useApiResource } from "../hooks";
import type { Investigation, Paginated } from "../types";
import { Badge, Button, Card, EmptyState, ErrorBanner, PageHeader, SeverityBadge, Skeleton, StatusBadge, cn } from "../components/ui";

const STATUSES = ["open", "investigating", "escalated", "resolved"];

export default function Investigations() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const path = `/investigations?page=${page}&page_size=20${status ? `&status=${status}` : ""}`;
  const { data, loading, error, reload } = useApiResource<Paginated<Investigation>>(path);

  return (
    <div>
      <PageHeader
        eyebrow="Investigations"
        title="Analyst case queue"
        description="Every case is attached to a finding. Notes, escalations and resolutions are persisted with an audit trail."
        actions={
          <select
            aria-label="Filter investigations by status"
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        }
      />

      {error && <div className="mb-4"><ErrorBanner message={error} onRetry={reload} /></div>}

      {loading ? (
        <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" />}
          title="No investigations in this view"
          description="Open a finding and create an investigation. The case appears here with its status, notes and escalation state."
          action={<Link to="/app/findings"><Button>Browse findings <ArrowRight className="h-4 w-4" /></Button></Link>}
        />
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
            <span>{formatNumber(data.total)} case{data.total === 1 ? "" : "s"}</span>
            <span>Page {data.page}</span>
          </div>
          <div className="space-y-3">
            {data.items.map((investigation) => (
              <Card key={investigation.id} className="p-4 transition hover:shadow-lift">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] text-slate-400">{investigation.id}</span>
                      {investigation.severity && <SeverityBadge severity={investigation.severity} />}
                      <StatusBadge status={investigation.status} />
                      <Badge tone={investigation.priority === "critical" ? "rose" : investigation.priority === "high" ? "orange" : "slate"}>
                        {investigation.priority} priority
                      </Badge>
                      {investigation.escalation_count ? <Badge tone="rose"><Siren className="h-3 w-3" /> escalated</Badge> : null}
                    </div>
                    <h2 className="mt-1.5 font-display text-sm font-semibold text-ink">{investigation.title}</h2>
                    <p className="mt-0.5 max-w-2xl text-[11px] leading-relaxed text-slate-500">
                      {investigation.summary || "No summary yet."}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-400">
                      <span className="flex items-center gap-1"><UserRound className="h-3 w-3" /> {investigation.assigned_to ?? "Unassigned"}</span>
                      <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" /> {investigation.note_count ?? 0} notes</span>
                      <span>Finding {investigation.finding_id}</span>
                      <span>Updated {timeAgo(investigation.updated_at)}</span>
                      <span>Opened {formatDate(investigation.created_at, false)}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {investigation.score !== undefined && (
                      <div className="text-right">
                        <p className="text-[9px] uppercase tracking-wide text-slate-400">Score</p>
                        <p className="text-sm font-semibold tabular-nums text-ink">{investigation.score.toFixed(3)}</p>
                      </div>
                    )}
                    <Link to={`/app/findings/${investigation.finding_id}`}>
                      <Button size="sm" variant="secondary">Open case <ArrowRight className="h-3.5 w-3.5" /></Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          {data.total > 20 && (
            <div className="mt-4 flex items-center justify-between">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
              <span className={cn("text-[11px] text-slate-400")}>Page {page} of {Math.ceil(data.total / 20)}</span>
              <Button variant="secondary" size="sm" disabled={page * 20 >= data.total} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
