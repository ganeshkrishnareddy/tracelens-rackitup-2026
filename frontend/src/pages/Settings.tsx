import { Link } from "react-router-dom";
import { Activity, Database, FileText, Info, Lock, Server, ShieldCheck, Terminal, Users } from "lucide-react";
import { useApiResource } from "../hooks";
import { useApp } from "../context/AppContext";
import type { AuditEvent, Health } from "../types";
import { apiUrl, formatDate, formatNumber } from "../api";
import { Badge, Card, PageHeader, SectionTitle, Skeleton, cn } from "../components/ui";

export default function Settings() {
  const { system, health, datasets } = useApp();
  const healthResource = useApiResource<Health>("/health");
  const audit = useApiResource<{ items: AuditEvent[]; total: number }>("/audit?limit=30");
  const liveHealth = healthResource.data ?? health;

  return (
    <div>
      <PageHeader
        eyebrow="Settings"
        title="System and transparency"
        description="Runtime limits, detection defaults, access model and the audit trail. No secret values are shown."
        actions={<Badge tone={liveHealth?.status === "ok" ? "green" : "amber"}><Activity className="h-3 w-3" /> {liveHealth?.status ?? "unknown"}</Badge>}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><Server className="h-4 w-4 text-accent" /> Runtime</div>
          <div className="mt-3 space-y-2 text-xs">
            {[
              ["Version", system?.version ?? "—"],
              ["Environment", system?.environment ?? "—"],
              ["API", "FastAPI · /api/v1"],
              ["Database", liveHealth?.database ?? "unknown"],
              ["API docs", "/api/docs"],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
                <span className="text-slate-500">{label}</span>
                <span className="font-medium text-ink">{value}</span>
              </div>
            ))}
          </div>
          <button type="button" onClick={healthResource.reload} className="mt-3 text-[11px] font-semibold text-accent hover:underline">Run health check</button>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><Lock className="h-4 w-4 text-accent" /> Limits and safety</div>
          <div className="mt-3 space-y-2 text-xs">
            {[
              ["Upload limit", `${system?.limits.max_upload_mb ?? "—"} MB`],
              ["Row limit", formatNumber(system?.limits.max_rows ?? 0)],
              ["Column limit", formatNumber(system?.limits.max_columns ?? 0)],
              ["Write limit", `${system?.limits.rate_limit_per_minute ?? "—"} requests/min`],
              ["File types", "CSV and plain text"],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
                <span className="text-slate-500">{label}</span>
                <span className="font-medium text-ink">{value}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-500">
            <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" /> Parameterized queries, safe CSV exports and no exposed stack traces in production.
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><Database className="h-4 w-4 text-accent" /> Stored data</div>
          <div className="mt-3 space-y-2 text-xs">
            {[
              ["Datasets", formatNumber(datasets.length)],
              ["Records", formatNumber(datasets.reduce((sum, dataset) => sum + dataset.row_count, 0))],
              ["Database", "SQLite / Postgres"],
              ["Retention", "Until deleted by the user"],
              ["Accounts", "None · guided demo"],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
                <span className="text-slate-500">{label}</span>
                <span className="font-medium text-ink">{value}</span>
              </div>
            ))}
          </div>
          <Link to="/app/data" className="mt-3 inline-block text-[11px] font-semibold text-accent hover:underline">Manage datasets</Link>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <SectionTitle title="Detection models" hint="Detection runs on the server, never in the browser." />
          <div className="space-y-2">
            {(system?.models ?? []).map((model) => (
              <div key={model.name} className="rounded-lg border border-slate-100 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">{model.name}</p>
                  <Badge tone="slate">{model.library}</Badge>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">{model.role}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-lg bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-900">
            <p className="flex items-center gap-1.5 font-semibold"><Info className="h-3.5 w-3.5" /> Score meaning</p>
            <p className="mt-1">{system?.score_note}</p>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-slate-500">{system?.methods_note}</p>
        </Card>

        <Card className="p-5">
          <SectionTitle title="Access and limitations" hint="Stated plainly for judges and reviewers." />
          <div className="space-y-2">
            {[
              ["Access model", system?.access_note ?? "Guided demo access without accounts."],
              ["Authentication", "No authentication in this hackathon build. Do not upload private production telemetry."],
              ["Rate limiting", "In-memory per-instance limit. A multi-instance deployment needs a shared limiter."],
              ["Persistence", "SQLite works on a persistent disk. On ephemeral hosting, set TRACELENS_DATABASE_URL to Postgres."],
              ["Correlation", "Exact shared fields inside a time window. It does not establish causation."],
            ].map(([label, text]) => (
              <div key={label} className="rounded-lg border border-slate-100 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">Audit trail</h2>
              <p className="mt-0.5 text-xs text-slate-500">Every state change is recorded with an actor and timestamp.</p>
            </div>
            <button type="button" onClick={audit.reload} className="text-[11px] font-semibold text-accent hover:underline">Refresh</button>
          </div>
          {audit.loading ? (
            <div className="space-y-2 p-4"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
          ) : !audit.data?.items.length ? (
            <p className="px-5 py-10 text-center text-xs text-slate-500">No audit events yet.</p>
          ) : (
            <div className="max-h-80 overflow-y-auto">
              <table className="table-base">
                <thead className="sticky top-0 z-10"><tr><th>Action</th><th>Entity</th><th>Actor</th><th>Time</th></tr></thead>
                <tbody>
                  {audit.data.items.map((event) => (
                    <tr key={event.id}>
                      <td className="text-xs font-medium text-ink">{event.action.replace(/_/g, " ")}</td>
                      <td className="font-mono text-[10px] text-slate-500">{event.entity_type} · {event.entity_id}</td>
                      <td className="text-xs text-slate-500">{event.actor}</td>
                      <td className="whitespace-nowrap text-[10px] text-slate-400">{formatDate(event.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <SectionTitle title="Project" hint="Rack It Up 2026" />
            <div className="space-y-2 text-xs">
              {[
                ["Product", "TraceLens"],
                ["Team", "Provision"],
                ["Team lead", "pganeshkrishnareddy"],
                ["Challenge", "02 — Find the Anomaly"],
                ["Build", "48-hour online hackathon"],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
                  <span className="text-slate-500">{label}</span>
                  <span className="font-medium text-ink">{value}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <SectionTitle title="Resources" />
            <div className="space-y-2">
              <a href="/api/docs" className="flex items-center gap-2 text-xs font-medium text-accent hover:underline"><Terminal className="h-3.5 w-3.5" /> API documentation</a>
              <a href={apiUrl("/datasets/sample/download.csv")} className="flex items-center gap-2 text-xs font-medium text-accent hover:underline"><FileText className="h-3.5 w-3.5" /> Sample telemetry CSV</a>
              <a href="/api/health" className="flex items-center gap-2 text-xs font-medium text-accent hover:underline"><Activity className="h-3.5 w-3.5" /> Health endpoint</a>
              <Link to="/app/escalations" className="flex items-center gap-2 text-xs font-medium text-accent hover:underline"><Users className="h-3.5 w-3.5" /> Escalation queue</Link>
            </div>
          </Card>
        </div>
      </div>

      <p className={cn("mt-6 text-[10px] leading-relaxed text-slate-400")}>
        TraceLens is a demonstration build for Rack It Up 2026. It handles synthetic or non-sensitive telemetry. It is not a
        certified security product and does not provide threat intelligence, attribution or legal advice.
      </p>
    </div>
  );
}
