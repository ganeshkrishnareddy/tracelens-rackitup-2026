import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Filter, Inbox, X } from "lucide-react";
import { formatNumber } from "../api";
import { useApp } from "../context/AppContext";
import { useApiResource } from "../hooks";
import type { Finding, Paginated } from "../types";
import { Button, Card, ErrorBanner, PageHeader, Skeleton } from "../components/ui";
import { FindingTable } from "../components/DataBits";

export default function Findings() {
  const { datasets } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const runId = searchParams.get("run") ?? "";
  const severity = searchParams.get("severity") ?? "";
  const status = searchParams.get("status") ?? "";
  const datasetId = searchParams.get("dataset") ?? "";
  const sort = searchParams.get("sort") ?? "score";

  const path = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), page_size: "20", sort });
    if (runId) params.set("run_id", runId);
    if (severity) params.set("severity", severity);
    if (status) params.set("status", status);
    if (datasetId) params.set("dataset_id", datasetId);
    return `/findings?${params.toString()}`;
  }, [page, runId, severity, status, datasetId, sort]);

  const { data, loading, error, reload } = useApiResource<Paginated<Finding>>(path);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setSearchParams(next);
  };

  const clearFilters = () => setSearchParams({});

  return (
    <div>
      <PageHeader
        eyebrow="Findings"
        title="Flagged records"
        description="Every finding carries its detection context and feature-level evidence. Open one to investigate."
        actions={
          <Link to="/app/detection">
            <Button variant="secondary" size="sm"><ArrowLeft className="h-3.5 w-3.5" /> Detection</Button>
          </Link>
        }
      />

      <Card className="mb-4 p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500"><Filter className="h-3.5 w-3.5" /> Filters</span>
          <div className="grid flex-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <select aria-label="Filter by dataset" className="input h-9 text-xs" value={datasetId} onChange={(event) => setParam("dataset", event.target.value)}>
              <option value="">All datasets</option>
              {datasets.map((dataset) => <option key={dataset.id} value={dataset.id}>{dataset.name}</option>)}
            </select>
            <select aria-label="Filter by severity" className="input h-9 text-xs" value={severity} onChange={(event) => setParam("severity", event.target.value)}>
              <option value="">All severities</option>
              {["critical", "high", "medium", "low"].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <select aria-label="Filter by status" className="input h-9 text-xs" value={status} onChange={(event) => setParam("status", event.target.value)}>
              <option value="">All statuses</option>
              {["new", "investigating", "escalated", "resolved"].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <select aria-label="Sort findings" className="input h-9 text-xs" value={sort} onChange={(event) => setParam("sort", event.target.value)}>
              <option value="score">Highest score</option>
              <option value="time">Newest event</option>
              <option value="severity">Severity</option>
            </select>
          </div>
          {(runId || severity || status || datasetId || sort !== "score") && (
            <Button variant="ghost" size="sm" onClick={clearFilters}><X className="h-3.5 w-3.5" /> Clear</Button>
          )}
        </div>
        {runId && (
          <p className="mt-2 text-[10px] text-slate-400">
            Showing run <span className="font-mono text-slate-500">{runId}</span>. <button type="button" className="underline" onClick={() => setParam("run", "")}>Remove run filter</button>
          </p>
        )}
      </Card>

      {error && <div className="mb-4"><ErrorBanner message={error} onRetry={reload} /></div>}

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <p className="text-xs font-semibold text-slate-500">
            {data ? `${formatNumber(data.total)} finding${data.total === 1 ? "" : "s"}` : "Loading findings"}
          </p>
          <span className="text-[10px] text-slate-400">Page {page}</span>
        </div>
        {loading ? (
          <div className="space-y-2 p-4"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
        ) : data && data.items.length > 0 ? (
          <div className="px-2 pb-2 sm:px-3">
            <FindingTable findings={data.items} showRun={!runId} />
          </div>
        ) : (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="rounded-full bg-slate-100 p-3 text-slate-500"><Inbox className="h-5 w-5" /></div>
            <h3 className="mt-3 font-display text-sm font-semibold text-ink">No findings match these filters</h3>
            <p className="mt-1 max-w-sm text-xs text-slate-500">Run detection on a dataset or remove a filter to see more results.</p>
            <div className="mt-4 flex gap-2">
              <Button variant="secondary" size="sm" onClick={clearFilters}>Clear filters</Button>
              <Link to="/app/detection"><Button size="sm">Run detection</Button></Link>
            </div>
          </div>
        )}
        {data && data.total > 20 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
            <span className="text-[11px] text-slate-400">
              {Math.min(data.total, (page - 1) * 20 + 1)}–{Math.min(data.total, page * 20)} of {formatNumber(data.total)}
            </span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setParam("page", String(page - 1))}>Previous</Button>
              <Button variant="secondary" size="sm" disabled={page * 20 >= data.total} onClick={() => setParam("page", String(page + 1))}>Next</Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
