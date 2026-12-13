import { Link } from "react-router-dom";
import { Database, FileUp, Inbox } from "lucide-react";
import type { Finding } from "../types";
import { formatDate, formatNumber } from "../api";
import { Badge, EmptyState, ScoreBar, SeverityBadge, StatusBadge } from "./ui";

export function SourceBadge({ source }: { source: string }) {
  if (source === "sample") {
    return (
      <Badge tone="indigo">
        <Database className="h-3 w-3" /> Synthetic demo
      </Badge>
    );
  }
  return (
    <Badge tone="slate">
      <FileUp className="h-3 w-3" /> Uploaded
    </Badge>
  );
}

export function FindingTable({ findings, showRun = false }: { findings: Finding[]; showRun?: boolean }) {
  if (!findings.length) {
    return (
      <EmptyState
        icon={<Inbox className="h-5 w-5" />}
        title="No findings yet"
        description="Run detection on a dataset to create evidence-backed findings. Findings appear here with their score and top deviating feature."
      />
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="table-base">
        <thead>
          <tr>
            <th>Finding</th>
            <th>Severity</th>
            <th>Score</th>
            <th>Top evidence</th>
            <th>Event time</th>
            <th>Status</th>
            {showRun && <th>Run</th>}
          </tr>
        </thead>
        <tbody>
          {findings.map((finding) => (
            <tr key={finding.id}>
              <td>
                <Link to={`/app/findings/${finding.id}`} className="whitespace-nowrap font-mono text-xs font-semibold text-accent hover:underline">
                  {finding.id}
                </Link>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {finding.record.host ? String(finding.record.host) : `Row ${finding.record_index + 1}`}
                </p>
              </td>
              <td><SeverityBadge severity={finding.severity} /></td>
              <td className="w-32">
                <ScoreBar score={finding.score} />
              </td>
              <td>
                {finding.top_evidence ? (
                  <span className="whitespace-nowrap text-xs text-slate-600">
                    <span className="font-medium text-ink">{finding.top_evidence.feature}</span>{" "}
                    <span className={finding.top_evidence.robust_z >= 0 ? "text-orange-600" : "text-indigo-600"}>
                      z {finding.top_evidence.robust_z > 0 ? "+" : ""}{finding.top_evidence.robust_z.toFixed(1)}
                    </span>
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">Not recorded</span>
                )}
              </td>
              <td className="whitespace-nowrap text-xs text-slate-500">{formatDate(finding.event_time)}</td>
              <td><StatusBadge status={finding.status} /></td>
              {showRun && <td className="font-mono text-[10px] text-slate-400">{finding.run_id}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MetricLine({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-ink">{typeof value === "number" ? formatNumber(value) : value}</p>
    </div>
  );
}
