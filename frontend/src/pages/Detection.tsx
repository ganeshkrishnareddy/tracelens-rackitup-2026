import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Beaker,
  Download,
  FileText,
  GitCompare,
  History,
  Info,
  Loader2,
  Play,
  Radar,
  ShieldAlert,
  Timer,
} from "lucide-react";
import { api, apiUrl, formatDate, formatNumber, timeAgo } from "../api";
import { useApiResource } from "../hooks";
import { useApp } from "../context/AppContext";
import { useToast } from "../components/Toast";
import type { DetectionRun, Finding, Paginated, SystemInfo } from "../types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Field,
  PageHeader,
  ScoreBar,
  SectionTitle,
  SeverityBadge,
  Skeleton,
  Tooltip,
  statusTone,
  cn,
} from "../components/ui";
import { ComparisonBars, ScoreHistogram, SeverityDonut } from "../components/Charts";
import { FindingTable } from "../components/DataBits";

interface FormState {
  threshold: number;
  contamination: number;
  n_estimators: number;
  random_state: number;
  z_threshold: number;
  features: string[];
}

const DEFAULTS: FormState = {
  threshold: 0.65,
  contamination: 0.05,
  n_estimators: 200,
  random_state: 42,
  z_threshold: 3.5,
  features: [],
};

export default function Detection() {
  const { selectedId, selected, system } = useApp();
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [form, setForm] = useState<FormState>(DEFAULTS);
  const [running, setRunning] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const lastDataset = useRef<string | null>(null);

  const runsPath = selectedId ? `/detection/runs?dataset_id=${selectedId}&limit=30` : null;
  const runs = useApiResource<{ items: DetectionRun[]; total: number }>(runsPath);
  const runParam = searchParams.get("run");
  const activeRun = useMemo(() => {
    if (!runs.data?.items.length) return null;
    return runs.data.items.find((run) => run.id === runParam) ?? runs.data.items[0];
  }, [runs.data, runParam]);
  const findingsPath = activeRun ? `/findings?run_id=${activeRun.id}&page_size=12&sort=score` : null;
  const findings = useApiResource<Paginated<Finding>>(findingsPath);

  useEffect(() => {
    if (!selected) return;
    if (lastDataset.current === selected.id) return;
    lastDataset.current = selected.id;
    setForm({
      ...DEFAULTS,
      ...(system?.detection_defaults ?? {}),
      features: selected.numeric_features,
    });
  }, [selected, system]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const toggleFeature = (feature: string) => {
    setForm((current) => ({
      ...current,
      features: current.features.includes(feature)
        ? current.features.filter((item) => item !== feature)
        : [...current.features, feature],
    }));
  };

  const useLastConfig = () => {
    const latest = runs.data?.items[0];
    if (!latest) return;
    setForm({
      threshold: latest.config.threshold,
      contamination: latest.config.contamination,
      n_estimators: latest.config.n_estimators,
      random_state: latest.config.random_state,
      z_threshold: latest.config.z_threshold,
      features: latest.summary.features.filter((feature) => selected?.numeric_features.includes(feature)),
    });
    notify("Loaded the configuration from the most recent run.", "info");
  };

  const handleRun = async () => {
    if (!selected) return;
    setFormError(null);
    if (form.features.length === 0) {
      setFormError("Select at least one numeric feature.");
      return;
    }
    setRunning(true);
    try {
      const run = await api<DetectionRun>("/detection/runs", {
        method: "POST",
        body: JSON.stringify({
          dataset_id: selected.id,
          config: {
            threshold: form.threshold,
            contamination: form.contamination,
            n_estimators: form.n_estimators,
            random_state: form.random_state,
            z_threshold: form.z_threshold,
            features: form.features,
          },
        }),
      });
      setSearchParams({ run: run.id });
      await runs.reload();
      notify(`Detection complete: ${formatNumber(run.flagged_count)} findings from ${formatNumber(run.records_scored)} records.`, "success");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Detection failed.");
    } finally {
      setRunning(false);
    }
  };

  if (!selectedId) {
    return (
      <div>
        <PageHeader eyebrow="Detection" title="Detection engine" description="Run Isolation Forest with an interpretable statistical baseline." />
        <EmptyState
          icon={<Radar className="h-6 w-6" />}
          title="Load a dataset first"
          description="Detection needs a dataset with at least one numeric feature. Load the demo or upload a CSV in the Data Lab."
          action={<Link to="/app/data"><Button>Open Data Lab</Button></Link>}
        />
      </div>
    );
  }

  const summary = activeRun?.summary;
  const threshold = activeRun?.config.threshold ?? form.threshold;

  return (
    <div>
      <PageHeader
        eyebrow="Detection"
        title="Detection engine"
        description={`Score ${selected?.name ?? "the selected dataset"} with Isolation Forest and compare it with a robust statistical baseline.`}
        actions={
          <Link to="/app/experiments">
            <Button variant="secondary" size="sm"><Beaker className="h-3.5 w-3.5" /> Evaluate models</Button>
          </Link>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[330px_1fr]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-ink">Run configuration</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">Every setting is stored with the run.</p>
              </div>
              <Tooltip text="Anomaly scores are relative scores from 0 to 1. They are not probabilities. The threshold decides which scores become findings." />
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="label">Score threshold</span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">{form.threshold.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.99}
                  step={0.01}
                  value={form.threshold}
                  onChange={(event) => update("threshold", Number(event.target.value))}
                  className="range-thumb mt-2 h-1.5 w-full appearance-none rounded-full bg-slate-200"
                  aria-label="Score threshold"
                />
                <p className="mt-1 text-[10px] text-slate-400">Lower values flag more records. A finding needs a score at or above this value.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Contamination" hint="Model assumption">
                  <input
                    type="number"
                    min={0.01}
                    max={0.5}
                    step={0.01}
                    className="input"
                    value={form.contamination}
                    onChange={(event) => update("contamination", Number(event.target.value))}
                  />
                </Field>
                <Field label="Trees" hint="Higher is slower">
                  <select className="input" value={form.n_estimators} onChange={(event) => update("n_estimators", Number(event.target.value))}>
                    {[50, 100, 200, 300, 400, 500].map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </Field>
                <Field label="Baseline z limit" hint="Statistical method">
                  <input
                    type="number"
                    min={1}
                    max={10}
                    step={0.1}
                    className="input"
                    value={form.z_threshold}
                    onChange={(event) => update("z_threshold", Number(event.target.value))}
                  />
                </Field>
                <Field label="Random seed" hint="Reproducibility">
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={form.random_state}
                    onChange={(event) => update("random_state", Number(event.target.value))}
                  />
                </Field>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="label">Features ({form.features.length}/{selected?.numeric_features.length ?? 0})</span>
                  <button
                    type="button"
                    className="text-[10px] font-semibold text-accent hover:underline"
                    onClick={() => update("features", form.features.length === selected?.numeric_features.length ? [] : selected?.numeric_features ?? [])}
                  >
                    {form.features.length === selected?.numeric_features.length ? "Clear all" : "Select all"}
                  </button>
                </div>
                <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                  {(selected?.numeric_features ?? []).map((feature) => (
                    <label key={feature} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-xs text-slate-600 hover:bg-slate-50">
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 rounded border-slate-300 text-accent focus:ring-accent"
                        checked={form.features.includes(feature)}
                        onChange={() => toggleFeature(feature)}
                      />
                      <span className="font-mono text-[11px]">{feature}</span>
                    </label>
                  ))}
                </div>
              </div>

              {formError && <ErrorBanner message={formError} />}
              <Button className="w-full" onClick={handleRun} loading={running}>
                {running ? "Scoring records…" : <><Play className="h-4 w-4" /> Run detection</>}
              </Button>
              <button type="button" onClick={useLastConfig} className="w-full text-[11px] font-medium text-slate-500 hover:text-ink">
                Load configuration from the last run
              </button>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink"><Info className="h-4 w-4 text-accent" /> What happens</div>
            <ol className="mt-2 space-y-2 text-[11px] leading-relaxed text-slate-500">
              <li>1. Numeric features are median-imputed and standardized.</li>
              <li>2. Isolation Forest scores each record.</li>
              <li>3. Robust z-scores give per-feature evidence.</li>
              <li>4. Records at or above the threshold become findings.</li>
            </ol>
            <p className="mt-3 rounded-md bg-amber-50 px-2.5 py-2 text-[10px] text-amber-800">
              Scores are relative. Do not read them as probabilities.
            </p>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          {runs.loading && !runs.data ? (
            <div className="space-y-4"><Skeleton className="h-40" /><Skeleton className="h-64" /></div>
          ) : runs.error ? (
            <ErrorBanner message={runs.error} onRetry={runs.reload} />
          ) : !activeRun ? (
            <EmptyState
              icon={<Radar className="h-6 w-6" />}
              title="No detection run yet"
              description="Choose a configuration and run detection. The result, configuration and evidence will be stored."
              action={<Button onClick={handleRun} loading={running}><Play className="h-4 w-4" /> Run detection</Button>}
            />
          ) : (
            <>
              <Card className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg font-semibold text-ink">Run {activeRun.id}</h2>
                      <Badge tone="green">{activeRun.status}</Badge>
                      {runParam && runs.data?.items[0]?.id !== activeRun.id && <Badge tone="amber">historical run</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDate(activeRun.created_at)} · threshold {activeRun.config.threshold} · contamination {activeRun.config.contamination} · seed {activeRun.config.random_state}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a href={apiUrl(`/reports/run/${activeRun.id}.pdf`)}>
                      <Button variant="secondary" size="sm"><FileText className="h-3.5 w-3.5" /> Run PDF</Button>
                    </a>
                    <a href={apiUrl(`/reports/findings.csv?run_id=${activeRun.id}`)}>
                      <Button variant="secondary" size="sm"><Download className="h-3.5 w-3.5" /> Findings CSV</Button>
                    </a>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {[
                    ["Flagged findings", formatNumber(activeRun.flagged_count), "text-ink"],
                    ["Flag rate", `${summary?.flagged_percent ?? 0}%`, "text-ink"],
                    ["Baseline flags", formatNumber(summary?.statistical_baseline_flagged ?? 0), "text-slate-600"],
                    ["Run time", `${formatNumber(activeRun.duration_ms)} ms`, "text-slate-600"],
                  ].map(([label, value, color]) => (
                    <div key={label} className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
                      <p className={cn("mt-0.5 text-lg font-semibold tabular-nums", color)}>{value}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1"><Timer className="h-3.5 w-3.5" /> Isolation Forest {formatNumber(summary?.timings_ms?.isolation_forest ?? 0)} ms</span>
                  <span className="text-slate-300">·</span>
                  <span>baseline {formatNumber(summary?.timings_ms?.statistical_baseline ?? 0)} ms</span>
                  <span className="text-slate-300">·</span>
                  <span>{summary?.features.length ?? 0} features</span>
                  {summary?.findings_truncated ? <Badge tone="amber">{summary.findings_truncated} findings not stored</Badge> : null}
                </div>
              </Card>

              <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
                <Card className="p-5">
                  <SectionTitle title="Score distribution" hint="Green bars are at or above the flag threshold." />
                  <ScoreHistogram bins={summary?.score_histogram ?? []} threshold={threshold} />
                </Card>
                <Card className="p-5">
                  <SectionTitle title="Severity mix" hint="Assigned from relative score bands" />
                  <SeverityDonut
                    data={[
                      { severity: "critical", count: summary?.severity_counts.critical ?? 0 },
                      { severity: "high", count: summary?.severity_counts.high ?? 0 },
                      { severity: "medium", count: summary?.severity_counts.medium ?? 0 },
                      { severity: "low", count: summary?.severity_counts.low ?? 0 },
                    ]}
                  />
                </Card>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-5">
                  <SectionTitle title="Detector agreement" hint="How the two methods overlap on this run" />
                  <ComparisonBars
                    values={[
                      { label: "Isolation Forest flags", value: summary?.isolation_forest_flagged ?? 0, color: "#0E7C6B" },
                      { label: "Statistical baseline flags", value: summary?.statistical_baseline_flagged ?? 0, color: "#64748B" },
                      { label: "Both methods", value: summary?.agreement.both ?? 0, color: "#4F46E5" },
                      { label: "Isolation Forest only", value: summary?.agreement.only_isolation_forest ?? 0, color: "#D97706" },
                      { label: "Baseline only", value: summary?.agreement.only_statistical_baseline ?? 0, color: "#94A3B8" },
                    ]}
                  />
                  <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
                    {activeRun.comparison?.note ?? "Isolation Forest scores multivariate isolation. The baseline flags single-feature deviation."}
                  </p>
                </Card>
                <Card className="p-5">
                  <SectionTitle title="Run history" hint="Select a run to inspect it" action={<History className="h-4 w-4 text-slate-400" />} />
                  <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                    {runs.data?.items.map((run) => (
                      <button
                        key={run.id}
                        type="button"
                        onClick={() => setSearchParams({ run: run.id })}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition",
                          run.id === activeRun.id ? "border-teal-200 bg-teal-50/60" : "border-slate-100 hover:bg-slate-50",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-mono text-[11px] font-semibold text-ink">{run.id}</p>
                          <p className="mt-0.5 text-[10px] text-slate-400">
                            {formatNumber(run.flagged_count)} flagged · threshold {run.config.threshold} · {timeAgo(run.created_at)}
                          </p>
                        </div>
                        <ShieldAlert className={cn("h-3.5 w-3.5 shrink-0", run.id === activeRun.id ? "text-accent" : "text-slate-300")} />
                      </button>
                    ))}
                  </div>
                </Card>
              </div>

              <Card>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-ink">Findings from this run</h2>
                    <p className="mt-0.5 text-xs text-slate-500">Highest score first. Open a finding to review its evidence.</p>
                  </div>
                  <Link to={`/app/findings?run=${activeRun.id}`}>
                    <Button variant="secondary" size="sm">View all {formatNumber(activeRun.flagged_count)} <ArrowRight className="h-3.5 w-3.5" /></Button>
                  </Link>
                </div>
                <div className="px-2 pb-2 sm:px-3">
                  {findings.loading ? (
                    <div className="flex items-center gap-2 p-6 text-xs text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading findings…</div>
                  ) : findings.error ? (
                    <div className="p-4"><ErrorBanner message={findings.error} onRetry={findings.reload} /></div>
                  ) : (
                    <FindingTable findings={findings.data?.items ?? []} />
                  )}
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
