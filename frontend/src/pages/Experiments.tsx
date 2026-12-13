import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Beaker, Download, FileText, FlaskConical, Info, Scale } from "lucide-react";
import { api, apiUrl, formatDate, formatNumber, timeAgo } from "../api";
import { useApiResource } from "../hooks";
import { useApp } from "../context/AppContext";
import { useToast } from "../components/Toast";
import type { DatasetDetail, Experiment, Metrics } from "../types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Field,
  PageHeader,
  SectionTitle,
  Skeleton,
  cn,
} from "../components/ui";
import { MetricsComparison } from "../components/Charts";
import { SourceBadge } from "../components/DataBits";

const METRIC_ROWS: { key: keyof Metrics; label: string; percent?: boolean }[] = [
  { key: "precision", label: "Precision", percent: true },
  { key: "recall", label: "Recall", percent: true },
  { key: "f1", label: "F1 score", percent: true },
  { key: "false_positive_rate", label: "False positive rate", percent: true },
  { key: "accuracy", label: "Accuracy", percent: true },
];

function ConfusionMatrix({ metrics }: { metrics: Metrics }) {
  const cm = metrics.confusion_matrix;
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {[
        ["True positive", cm.tp, "bg-emerald-50 text-emerald-800 border-emerald-100"],
        ["False positive", cm.fp, "bg-rose-50 text-rose-800 border-rose-100"],
        ["False negative", cm.fn, "bg-amber-50 text-amber-800 border-amber-100"],
        ["True negative", cm.tn, "bg-slate-50 text-slate-600 border-slate-100"],
      ].map(([label, value, tone]) => (
        <div key={label as string} className={cn("rounded-lg border p-2.5", tone as string)}>
          <p className="text-[9px] font-semibold uppercase tracking-wide opacity-70">{label}</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">{formatNumber(value as number)}</p>
        </div>
      ))}
    </div>
  );
}

export default function Experiments() {
  const { selectedId, selected } = useApp();
  const { notify } = useToast();
  const datasetResource = useApiResource<DatasetDetail>(selectedId ? `/datasets/${selectedId}` : null);
  const experimentsResource = useApiResource<{ items: Experiment[]; total: number }>(
    selectedId ? `/experiments?dataset_id=${selectedId}&limit=50` : null,
  );
  const experiments = experimentsResource.data?.items ?? [];

  const [primaryId, setPrimaryId] = useState<string | null>(null);
  const [compareId, setCompareId] = useState<string | null>(null);
  const [name, setName] = useState("Isolation Forest evaluation");
  const [labelField, setLabelField] = useState("");
  const [anomalyValues, setAnomalyValues] = useState("anomaly, 1, true, yes, attack");
  const [threshold, setThreshold] = useState(0.65);
  const [contamination, setContamination] = useState(0.05);
  const [trees, setTrees] = useState(200);
  const [seed, setSeed] = useState(42);
  const [zThreshold, setZThreshold] = useState(3.5);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (datasetResource.data) {
      setLabelField(datasetResource.data.label_field ?? "");
      if (datasetResource.data.anomaly_values?.length) setAnomalyValues(datasetResource.data.anomaly_values.join(", "));
    }
  }, [datasetResource.data]);

  useEffect(() => {
    if (!experiments.length) {
      setPrimaryId(null);
      setCompareId(null);
      return;
    }
    if (!primaryId || !experiments.some((item) => item.id === primaryId)) setPrimaryId(experiments[0].id);
    if (!compareId || !experiments.some((item) => item.id === compareId)) {
      setCompareId(experiments[1]?.id ?? experiments[0].id);
    }
  }, [experiments, primaryId, compareId]);

  const primary = useMemo(() => experiments.find((item) => item.id === primaryId) ?? null, [experiments, primaryId]);
  const compare = useMemo(() => experiments.find((item) => item.id === compareId) ?? null, [experiments, compareId]);

  const runExperiment = async () => {
    if (!selectedId) return;
    setError(null);
    if (!labelField) {
      setError("Choose a ground-truth label column. Supervised metrics need labels.");
      return;
    }
    setRunning(true);
    try {
      const experiment = await api<Experiment>("/experiments", {
        method: "POST",
        body: JSON.stringify({
          dataset_id: selectedId,
          name,
          label_field: labelField,
          anomaly_values: anomalyValues.split(",").map((value) => value.trim()).filter(Boolean),
          config: {
            threshold,
            contamination,
            n_estimators: trees,
            random_state: seed,
            z_threshold: zThreshold,
          },
        }),
      });
      const list = await api<{ items: Experiment[]; total: number }>(`/experiments?dataset_id=${selectedId}&limit=50`);
      experimentsResource.setData(list);
      setPrimaryId(experiment.id);
      setCompareId((current) => current ?? experiments[0]?.id ?? experiment.id);
      notify(`Experiment complete. Isolation Forest F1 ${experiment.results.isolation_forest.f1.toFixed(3)}.`, "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The experiment failed.");
    } finally {
      setRunning(false);
    }
  };

  if (!selectedId) {
    return (
      <div>
        <PageHeader eyebrow="Experiments" title="Model evaluation" description="Compare detectors with reproducible settings." />
        <EmptyState
          icon={<Beaker className="h-6 w-6" />}
          title="No dataset selected"
          description="Load a dataset with a ground-truth label column to run an evaluation."
          action={<Link to="/app/data"><Button>Open Data Lab</Button></Link>}
        />
      </div>
    );
  }

  const hasLabel = Boolean(datasetResource.data?.label_field);
  const labelColumns = (datasetResource.data?.columns ?? []).filter((column) => column.unique <= 30);

  return (
    <div>
      <PageHeader
        eyebrow="Experiments"
        title="Reproducible model evaluation"
        description="Compare Isolation Forest with the statistical baseline. Supervised metrics appear only when trustworthy labels exist."
        actions={
          <a href={apiUrl("/reports/experiments.csv")}>
            <Button variant="secondary" size="sm"><Download className="h-3.5 w-3.5" /> Experiments CSV</Button>
          </a>
        }
      />

      <div className="mb-4 flex flex-col gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <SourceBadge source={selected?.source ?? "upload"} />
          <span className="text-xs font-semibold text-ink">{selected?.name}</span>
          <span className="text-xs text-slate-400">· {formatNumber(selected?.row_count ?? 0)} records</span>
          {hasLabel ? <Badge tone="green">label column: {datasetResource.data?.label_field}</Badge> : <Badge tone="amber">no label column</Badge>}
        </div>
        <Link to="/app/data" className="text-[11px] font-semibold text-accent hover:underline">Manage label mapping <ArrowRight className="inline h-3 w-3" /></Link>
      </div>

      <div className="grid gap-5 xl:grid-cols-[330px_1fr]">
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="font-display text-sm font-semibold text-ink">Experiment configuration</h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
              Labels are used only after detection to compute metrics. Both detectors run unsupervised.
            </p>
            <div className="mt-4 space-y-3">
              <Field label="Experiment name">
                <input className="input" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} />
              </Field>
              <Field label="Ground-truth label column" hint={hasLabel ? "Auto-detected from the dataset." : "Map a label column in the Data Lab first."}>
                <select className="input" value={labelField} onChange={(event) => setLabelField(event.target.value)}>
                  <option value="">Choose a column</option>
                  {labelColumns.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}
                </select>
              </Field>
              <Field label="Anomaly values" hint="Comma separated, case-insensitive.">
                <input className="input" value={anomalyValues} onChange={(event) => setAnomalyValues(event.target.value)} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Score threshold">
                  <input type="number" className="input" min={0.05} max={0.99} step={0.01} value={threshold} onChange={(event) => setThreshold(Number(event.target.value))} />
                </Field>
                <Field label="Contamination">
                  <input type="number" className="input" min={0.01} max={0.5} step={0.01} value={contamination} onChange={(event) => setContamination(Number(event.target.value))} />
                </Field>
                <Field label="Trees">
                  <select className="input" value={trees} onChange={(event) => setTrees(Number(event.target.value))}>
                    {[50, 100, 200, 300, 400, 500].map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </Field>
                <Field label="Baseline z limit">
                  <input type="number" className="input" min={1} max={10} step={0.1} value={zThreshold} onChange={(event) => setZThreshold(Number(event.target.value))} />
                </Field>
              </div>
              <Field label="Random seed">
                <input type="number" className="input" min={0} value={seed} onChange={(event) => setSeed(Number(event.target.value))} />
              </Field>
              {error && <ErrorBanner message={error} />}
              <Button className="w-full" onClick={runExperiment} loading={running}>
                <FlaskConical className="h-4 w-4" /> Run experiment
              </Button>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <p>
                A repeatable experiment stores its seed, configuration and results. Changing the seed or threshold can change
                every metric, so compare only runs with known settings.
              </p>
            </div>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          {experimentsResource.loading ? (
            <Skeleton className="h-80" />
          ) : experiments.length === 0 ? (
            <EmptyState
              icon={<Beaker className="h-6 w-6" />}
              title="No experiments yet"
              description={
                hasLabel
                  ? "Run an experiment to compute precision, recall and F1 against the dataset labels."
                  : "This dataset has no ground-truth label column. Map one in the Data Lab, then return here. Detection itself never needs labels."
              }
              action={hasLabel ? <Button onClick={runExperiment} loading={running}><FlaskConical className="h-4 w-4" /> Run experiment</Button> : <Link to="/app/data"><Button>Map labels</Button></Link>}
            />
          ) : primary ? (
            <>
              <Card className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-semibold text-ink">{primary.name}</h2>
                      <Badge tone="teal">{primary.id}</Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {formatDate(primary.created_at)} · {formatNumber(primary.results.labelled_records)} labelled records · {primary.results.anomaly_records} anomalies / {primary.results.normal_records} normal
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      threshold {primary.config.threshold} · contamination {primary.config.contamination} · seed {primary.config.random_state} · trees {primary.config.n_estimators} · {formatNumber(primary.duration_ms)} ms
                    </p>
                  </div>
                  <a href={apiUrl(`/reports/experiment/${primary.id}.pdf`)}>
                    <Button variant="secondary" size="sm"><FileText className="h-3.5 w-3.5" /> Experiment PDF</Button>
                  </a>
                </div>
                <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                  <div>
                    <p className="label mb-2">Supervised metrics vs labels</p>
                    <MetricsComparison
                      metrics={[
                        { label: "Isolation Forest", color: "#0E7C6B", values: primary.results.isolation_forest },
                        { label: "Statistical baseline", color: "#94A3B8", values: primary.results.statistical_baseline },
                      ]}
                    />
                  </div>
                  <div>
                    <p className="label mb-2">Isolation Forest confusion matrix</p>
                    <ConfusionMatrix metrics={primary.results.isolation_forest} />
                  </div>
                </div>
                <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
                  <table className="table-base">
                    <thead><tr><th>Metric</th><th>Isolation Forest</th><th>Statistical baseline</th></tr></thead>
                    <tbody>
                      {METRIC_ROWS.map((row) => {
                        const ifValue = primary.results.isolation_forest[row.key] as number;
                        const baseValue = primary.results.statistical_baseline[row.key] as number;
                        return (
                          <tr key={row.key}>
                            <td className="text-xs text-slate-600">{row.label}</td>
                            <td className="text-xs font-semibold tabular-nums text-ink">{row.percent ? `${(ifValue * 100).toFixed(2)}%` : ifValue.toFixed(4)}</td>
                            <td className="text-xs tabular-nums text-slate-600">{row.percent ? `${(baseValue * 100).toFixed(2)}%` : baseValue.toFixed(4)}</td>
                          </tr>
                        );
                      })}
                      <tr>
                        <td className="text-xs text-slate-600">Processing time</td>
                        <td className="text-xs font-semibold text-ink">{formatNumber(primary.results.isolation_forest.processing_ms)} ms</td>
                        <td className="text-xs text-slate-600">{formatNumber(primary.results.statistical_baseline.processing_ms)} ms</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[10px] leading-relaxed text-slate-500">{primary.results.method_note}</p>
              </Card>

              <Card className="p-5">
                <SectionTitle title="Compare experiments" hint="Select two stored runs. Metrics are computed against the supplied labels." action={<Scale className="h-4 w-4 text-slate-400" />} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Experiment A">
                    <select className="input text-xs" value={primaryId ?? ""} onChange={(event) => setPrimaryId(event.target.value)}>
                      {experiments.map((experiment) => <option key={experiment.id} value={experiment.id}>{experiment.name} · {timeAgo(experiment.created_at)}</option>)}
                    </select>
                  </Field>
                  <Field label="Experiment B">
                    <select className="input text-xs" value={compareId ?? ""} onChange={(event) => setCompareId(event.target.value)}>
                      {experiments.map((experiment) => <option key={experiment.id} value={experiment.id}>{experiment.name} · {timeAgo(experiment.created_at)}</option>)}
                    </select>
                  </Field>
                </div>
                {compare ? (
                  <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
                    <table className="table-base">
                      <thead><tr><th>Isolation Forest metric</th><th>A · {primary.id}</th><th>B · {compare.id}</th><th>Difference</th></tr></thead>
                      <tbody>
                        {METRIC_ROWS.map((row) => {
                          const a = primary.results.isolation_forest[row.key] as number;
                          const b = compare.results.isolation_forest[row.key] as number;
                          const delta = b - a;
                          return (
                            <tr key={row.key}>
                              <td className="text-xs text-slate-600">{row.label}</td>
                              <td className="text-xs tabular-nums text-slate-700">{row.percent ? `${(a * 100).toFixed(2)}%` : a.toFixed(4)}</td>
                              <td className="text-xs tabular-nums text-slate-700">{row.percent ? `${(b * 100).toFixed(2)}%` : b.toFixed(4)}</td>
                              <td className={cn("text-xs font-semibold tabular-nums", delta > 0 ? "text-emerald-700" : delta < 0 ? "text-rose-700" : "text-slate-400")}>
                                {delta > 0 ? "+" : ""}{row.percent ? `${(delta * 100).toFixed(2)} pp` : delta.toFixed(4)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-slate-500">Run at least two experiments to compare configurations.</p>
                )}
                {compare && (
                  <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
                    Configuration difference: threshold {primary.config.threshold} → {compare.config.threshold} · contamination {primary.config.contamination} → {compare.config.contamination} · seed {primary.config.random_state} → {compare.config.random_state}. A difference in metrics can come from any of these settings or from label quality.
                  </p>
                )}
              </Card>

              <Card className="p-5">
                <SectionTitle title="Experiment history" hint="Select a run to make it experiment A" />
                <div className="space-y-1.5">
                  {experiments.map((experiment) => (
                    <button
                      key={experiment.id}
                      type="button"
                      onClick={() => setPrimaryId(experiment.id)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition",
                        experiment.id === primaryId ? "border-teal-200 bg-teal-50/60" : "border-slate-100 hover:bg-slate-50",
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">{experiment.name}</p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {formatDate(experiment.created_at)} · threshold {experiment.config.threshold} · contamination {experiment.config.contamination} · seed {experiment.config.random_state}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[9px] uppercase tracking-wide text-slate-400">IF F1</p>
                        <p className="text-xs font-semibold tabular-nums text-ink">{experiment.results?.isolation_forest.f1.toFixed(3)}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </Card>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
