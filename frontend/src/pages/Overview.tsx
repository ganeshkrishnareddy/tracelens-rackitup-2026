import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Activity,
  AlertTriangle,
  Database,
  FileText,
  Loader2,
  Plus,
  Radar,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useApiResource } from "../hooks";
import { useApp } from "../context/AppContext";
import { useToast } from "../components/Toast";
import type { OverviewResponse } from "../types";
import { formatDate, formatNumber, timeAgo } from "../api";
import { Button, Card, EmptyState, ErrorBanner, PageHeader, Skeleton, StatCard, SeverityBadge, StatusBadge, SectionTitle, Badge } from "../components/ui";
import { ComparisonBars, SeverityDonut, TrendChart } from "../components/Charts";
import { FindingTable, SourceBadge } from "../components/DataBits";

export default function Overview() {
  const { datasets, selectedId, loadingDatasets, loadSample, refreshDatasets } = useApp();
  const { notify } = useToast();
  const [days, setDays] = useState(30);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const query = selectedId ? `/overview?days=${days}&dataset_id=${selectedId}` : `/overview?days=${days}`;
  const { data, loading, error, reload } = useApiResource<OverviewResponse>(query);

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      const dataset = await loadSample();
      notify(`Demo dataset loaded: ${formatNumber(dataset.row_count)} records.`, "success");
      reload();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not load the demo dataset.", "error");
    } finally {
      setLoadingDemo(false);
    }
  };

  if (!loadingDatasets && datasets.length === 0) {
    return (
      <div>
        <PageHeader
          eyebrow="Overview"
          title="Your investigation desk is empty"
          description="Start with the reproducible demonstration telemetry, or upload your own CSV. No account is needed."
        />
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="No telemetry datasets yet"
          description="Load the synthetic demo to see detection, evidence, investigation and reporting end to end. The demo is labeled as synthetic in every view."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={handleLoadDemo} loading={loadingDemo}>
                <Sparkles className="h-4 w-4" /> Load demo dataset
              </Button>
              <Link to="/app/data">
                <Button variant="secondary">Upload a CSV</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Overview"
        title="Investigation overview"
        description="Detection coverage, severity and investigation status for the selected dataset. All values come from persisted records."
        actions={
          <>
            <select
              aria-label="Date range"
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-sm"
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
            <Link to="/app/detection">
              <Button size="sm"><Radar className="h-4 w-4" /> Run detection</Button>
            </Link>
          </>
        }
      />

      {error && <div className="mb-4"><ErrorBanner message={error} onRetry={reload} /></div>}

      {loading || !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => <Skeleton key={index} className="h-28" />)}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Records processed"
              value={formatNumber(data.totals.records_processed)}
              hint={`${data.totals.datasets} dataset${data.totals.datasets === 1 ? "" : "s"} · ${formatNumber(data.totals.records_scored)} scored`}
              icon={<Database className="h-4.5 w-4.5" />}
              tone="slate"
            />
            <StatCard
              label="Anomalies detected"
              value={formatNumber(data.totals.findings)}
              hint={`${data.totals.detection_rate.toFixed(2)}% of processed records`}
              icon={<Radar className="h-4.5 w-4.5" />}
              info="Findings created in the selected date range. A finding is a flagged record, not a confirmed incident."
            />
            <StatCard
              label="Critical + high"
              value={formatNumber(data.totals.critical + data.totals.high)}
              hint={`${data.totals.critical} critical · ${data.totals.high} high`}
              icon={<ShieldAlert className="h-4.5 w-4.5" />}
              tone="rose"
            />
            <StatCard
              label="Detection rate"
              value={`${data.totals.detection_rate.toFixed(2)}%`}
              hint="Flagged records ÷ processed records"
              icon={<TrendingUp className="h-4.5 w-4.5" />}
              tone="indigo"
              info="This is not model accuracy. It is the share of records flagged in the selected period."
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
            <Card className="p-5">
              <SectionTitle
                title="Anomaly trend"
                hint="Findings by the day they were detected"
                action={<span className="text-[11px] text-slate-400">Last {data.window_days} days</span>}
              />
              <TrendChart data={data.trend} />
            </Card>
            <Card className="p-5">
              <SectionTitle title="Severity distribution" hint="Derived from the stored anomaly score" />
              <SeverityDonut data={data.severity_distribution} />
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="p-5">
              <SectionTitle title="Method comparison" hint="Flags from each detector" />
              <ComparisonBars
                values={[
                  { label: "Isolation Forest", value: data.method_distribution[0]?.count ?? 0, color: "#0E7C6B" },
                  { label: "Statistical baseline", value: data.method_distribution[1]?.count ?? 0, color: "#94A3B8" },
                ]}
              />
              <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
                Baseline flags are counted across detection runs. The two methods answer different questions:
                multivariate isolation versus single-feature deviation.
              </p>
            </Card>
            <Card className="p-5">
              <SectionTitle title="Investigation status" hint="Current state of all findings" />
              <div className="space-y-3">
                {[
                  ["Open / new", data.totals.open, "bg-slate-400"],
                  ["Escalated", data.totals.escalated, "bg-rose-500"],
                  ["Resolved", data.totals.resolved, "bg-emerald-500"],
                  ["Investigations", data.totals.investigations, "bg-teal-600"],
                ].map(([label, value, color]) => (
                  <div key={label as string} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2">
                    <span className="flex items-center gap-2 text-xs text-slate-600">
                      <span className={`h-2 w-2 rounded-full ${color}`} /> {label}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-ink">{formatNumber(value as number)}</span>
                  </div>
                ))}
              </div>
              <Link to="/app/investigations" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                Open investigations <ArrowRight className="h-3 w-3" />
              </Link>
            </Card>
            <Card className="p-5">
              <SectionTitle title="Datasets in scope" hint="Selected dataset is highlighted" />
              <div className="space-y-2">
                {data.datasets.map((dataset) => (
                  <div key={dataset.id} className={`rounded-lg border px-3 py-2.5 ${dataset.id === selectedId ? "border-teal-200 bg-teal-50/60" : "border-slate-100"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-ink">{dataset.name}</p>
                      <SourceBadge source={dataset.source} />
                    </div>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {formatNumber(dataset.row_count)} rows · {formatDate(dataset.created_at, false)}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">Recent findings</h2>
                <p className="mt-0.5 text-xs text-slate-500">Open a finding to read its evidence and investigation history.</p>
              </div>
              <Link to={`/app/findings${selectedId ? `?dataset=${selectedId}` : ""}`}>
                <Button variant="secondary" size="sm">View all findings <ArrowRight className="h-3.5 w-3.5" /></Button>
              </Link>
            </div>
            <div className="px-2 pb-2 sm:px-3">
              <FindingTable findings={data.recent_findings} />
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <SectionTitle
                title="Recent investigations"
                hint="Analyst-owned cases"
                action={<Link to="/app/investigations" className="text-xs font-semibold text-accent hover:underline">All cases</Link>}
              />
              {data.recent_investigations.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-500">
                  No investigations yet. Open a finding to start one.
                </p>
              ) : (
                <div className="space-y-2">
                  {data.recent_investigations.map((investigation) => (
                    <Link
                      key={investigation.id}
                      to={`/app/findings/${investigation.finding_id}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2.5 transition hover:border-slate-200 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">{investigation.title}</p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {investigation.assigned_to ?? "Unassigned"} · {timeAgo(investigation.updated_at)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {investigation.severity && <SeverityBadge severity={investigation.severity} />}
                        <StatusBadge status={investigation.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
            <Card className="p-5">
              <SectionTitle title="Recent detection runs" hint="Configuration is stored with every run" action={<Link to="/app/detection" className="text-xs font-semibold text-accent hover:underline">Detection</Link>} />
              {data.recent_runs.length === 0 ? (
                <EmptyState
                  icon={<Activity className="h-5 w-5" />}
                  title="No detection runs"
                  description="Run the detector on the selected dataset to create findings."
                  action={<Link to="/app/detection"><Button size="sm"><Plus className="h-3.5 w-3.5" /> Run detection</Button></Link>}
                />
              ) : (
                <div className="space-y-2">
                  {data.recent_runs.map((run) => (
                    <Link
                      key={run.id}
                      to={`/app/detection?run=${run.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2.5 hover:border-slate-200 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono text-[11px] font-semibold text-ink">{run.id}</p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {formatNumber(run.flagged_count)} flagged / {formatNumber(run.records_scored)} scored · threshold {run.threshold}
                        </p>
                      </div>
                      <span className="shrink-0 text-[10px] text-slate-400">{timeAgo(run.created_at)}</span>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white/60 px-4 py-3 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
              Anomaly scores are relative, not probabilities. A finding needs supporting evidence before you treat it as an incident.
            </span>
            <Link to="/app/reports" className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">
              <FileText className="h-3 w-3" /> Reports
            </Link>
          </div>
        </div>
      )}
      {loadingDemo && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-white/60 backdrop-blur-sm">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-lift">
            <Loader2 className="h-4 w-4 animate-spin" /> Generating reproducible demo telemetry…
          </div>
        </div>
      )}
    </div>
  );
}
