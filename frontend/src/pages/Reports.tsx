import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Beaker, Download, FileBarChart, FileSpreadsheet, FileText, Info, ShieldCheck } from "lucide-react";
import { apiUrl, formatDate, formatNumber } from "../api";
import { useApiResource } from "../hooks";
import { useApp } from "../context/AppContext";
import type { DetectionRun, Experiment } from "../types";
import { Badge, Button, Card, EmptyState, PageHeader, SectionTitle, Skeleton, cn } from "../components/ui";
import { SourceBadge } from "../components/DataBits";

export default function Reports() {
  const { selected, selectedId, datasets } = useApp();
  const [runId, setRunId] = useState("");
  const runsPath = selectedId ? `/detection/runs?dataset_id=${selectedId}&limit=50` : null;
  const { data: runs, loading: runsLoading } = useApiResource<{ items: DetectionRun[]; total: number }>(runsPath);
  const experimentsPath = selectedId ? `/experiments?dataset_id=${selectedId}&limit=20` : null;
  const { data: experiments, loading: experimentsLoading } = useApiResource<{ items: Experiment[]; total: number }>(experimentsPath);

  useEffect(() => {
    if (!runs?.items.length) {
      setRunId("");
      return;
    }
    if (!runs.items.some((run) => run.id === runId)) setRunId(runs.items[0].id);
  }, [runs, runId]);

  if (!selectedId) {
    return (
      <div>
        <PageHeader eyebrow="Reports" title="Reports and exports" description="Every report is generated from persisted results." />
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No dataset selected"
          description="Load a dataset and run detection to generate reports."
          action={<Link to="/app/data"><Button>Open Data Lab</Button></Link>}
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Reports"
        title="Reports and evidence exports"
        description={`Downloads for ${selected?.name ?? "the selected dataset"}. Reports include the stored configuration, evidence and limitations.`}
        actions={<Badge tone="teal"><ShieldCheck className="h-3 w-3" /> Generated from persisted data</Badge>}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div className="rounded-lg bg-rose-50 p-2 text-rose-700"><FileText className="h-5 w-5" /></div>
            <Badge tone="slate">PDF</Badge>
          </div>
          <h2 className="mt-3 font-display text-sm font-semibold text-ink">Detection summary</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            Severity distribution, configuration, detector agreement, top findings and methodology.
          </p>
          <select className="input mt-3 text-xs" value={runId} onChange={(event) => setRunId(event.target.value)} aria-label="Detection run for report">
            {runsLoading && <option>Loading runs…</option>}
            {(runs?.items ?? []).map((run) => (
              <option key={run.id} value={run.id}>
                {run.id} · {formatNumber(run.flagged_count)} flagged · {formatDate(run.created_at, false)}
              </option>
            ))}
          </select>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={runId ? apiUrl(`/reports/run/${runId}.pdf`) : undefined} aria-disabled={!runId}>
              <Button size="sm" disabled={!runId}><Download className="h-3.5 w-3.5" /> Download PDF</Button>
            </a>
            <a href={runId ? apiUrl(`/reports/findings.csv?run_id=${runId}`) : undefined}>
              <Button size="sm" variant="secondary" disabled={!runId}><FileSpreadsheet className="h-3.5 w-3.5" /> Findings CSV</Button>
            </a>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div className="rounded-lg bg-teal-50 p-2 text-teal-700"><FileSpreadsheet className="h-5 w-5" /></div>
            <Badge tone="slate">CSV</Badge>
          </div>
          <h2 className="mt-3 font-display text-sm font-semibold text-ink">Dataset exports</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            Findings and stored records. Cells that start with a formula character are neutralised.
          </p>
          <div className="mt-3 space-y-2">
            <a href={apiUrl(`/reports/findings.csv?dataset_id=${selectedId}`)}>
              <Button size="sm" variant="secondary" className="w-full"><Download className="h-3.5 w-3.5" /> All findings in this dataset</Button>
            </a>
            <a href={apiUrl(`/reports/records.csv?dataset_id=${selectedId}`)}>
              <Button size="sm" variant="secondary" className="w-full"><Download className="h-3.5 w-3.5" /> Full dataset records</Button>
            </a>
          </div>
          <p className="mt-3 text-[10px] text-slate-400">Dataset: {selected?.name}</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div className="rounded-lg bg-indigo-50 p-2 text-indigo-700"><Beaker className="h-5 w-5" /></div>
            <Badge tone="slate">PDF + CSV</Badge>
          </div>
          <h2 className="mt-3 font-display text-sm font-semibold text-ink">Experiment comparison</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            Supervised metrics only when ground-truth labels exist. Each report states that the detectors are unsupervised.
          </p>
          <div className="mt-3 space-y-2">
            <a href={apiUrl("/reports/experiments.csv")}>
              <Button size="sm" variant="secondary" className="w-full"><Download className="h-3.5 w-3.5" /> All experiments CSV</Button>
            </a>
            {experimentsLoading ? (
              <Skeleton className="h-8" />
            ) : experiments?.items[0] ? (
              <a href={apiUrl(`/reports/experiment/${experiments.items[0].id}.pdf`)}>
                <Button size="sm" variant="secondary" className="w-full"><FileBarChart className="h-3.5 w-3.5" /> Latest experiment PDF</Button>
              </a>
            ) : (
              <Link to="/app/experiments"><Button size="sm" variant="secondary" className="w-full">Run an experiment <ArrowRight className="h-3.5 w-3.5" /></Button></Link>
            )}
          </div>
          <p className="mt-3 text-[10px] text-slate-400">{formatNumber(experiments?.total ?? 0)} experiment{(experiments?.total ?? 0) === 1 ? "" : "s"} stored</p>
        </Card>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">Detection runs</h2>
              <p className="mt-0.5 text-xs text-slate-500">Each run keeps its threshold, seed and feature list.</p>
            </div>
            <SourceBadge source={selected?.source ?? "upload"} />
          </div>
          {runsLoading ? (
            <div className="space-y-2 p-4"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
          ) : !runs?.items.length ? (
            <div className="px-5 py-10 text-center">
              <p className="text-xs text-slate-500">No detection runs for this dataset.</p>
              <Link to="/app/detection" className="mt-3 inline-block"><Button size="sm">Run detection</Button></Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>Run</th><th>Created</th><th>Flagged</th><th>Threshold</th><th>Downloads</th></tr></thead>
                <tbody>
                  {runs.items.map((run) => (
                    <tr key={run.id} className={cn(run.id === runId && "bg-teal-50/40")}>
                      <td className="font-mono text-[11px] text-ink">{run.id}</td>
                      <td className="whitespace-nowrap text-xs text-slate-500">{formatDate(run.created_at)}</td>
                      <td className="text-xs tabular-nums text-slate-600">{formatNumber(run.flagged_count)} / {formatNumber(run.records_scored)}</td>
                      <td className="text-xs tabular-nums text-slate-500">{run.config.threshold}</td>
                      <td>
                        <div className="flex gap-1.5">
                          <a href={apiUrl(`/reports/run/${run.id}.pdf`)} className="rounded-md border border-slate-200 px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-50">PDF</a>
                          <a href={apiUrl(`/reports/findings.csv?run_id=${run.id}`)} className="rounded-md border border-slate-200 px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-50">CSV</a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <SectionTitle title="Experiments" hint="Download the comparison report" />
            {experimentsLoading ? (
              <Skeleton className="h-20" />
            ) : !experiments?.items.length ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500">No experiments for this dataset.</p>
            ) : (
              <div className="space-y-2">
                {experiments.items.map((experiment) => (
                  <div key={experiment.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{experiment.name}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {formatDate(experiment.created_at)} · F1 {experiment.results?.isolation_forest.f1 ?? "—"}
                      </p>
                    </div>
                    <a href={apiUrl(`/reports/experiment/${experiment.id}.pdf`)} className="shrink-0 rounded-md border border-slate-200 px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-50">PDF</a>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-start gap-2 text-xs text-slate-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <div>
                <p className="font-semibold text-ink">What every report states</p>
                <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-500">
                  <li>• Dataset source (synthetic or uploaded) and record count</li>
                  <li>• Detection configuration, seed and threshold</li>
                  <li>• Feature evidence and relative scores, not probabilities</li>
                  <li>• Investigation and escalation history</li>
                  <li>• Methodology and its limitations</li>
                </ul>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <p className="mt-5 text-[11px] text-slate-400">
        Datasets available: {datasets.map((dataset) => dataset.name).join(" · ") || "none"}
      </p>
    </div>
  );
}
