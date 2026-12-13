import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileSearch,
  FileUp,
  Hash,
  Loader2,
  Sparkles,
  Table2,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { api, apiUrl, formatDate, formatNumber } from "../api";
import { useApiResource } from "../hooks";
import { useApp } from "../context/AppContext";
import { useToast } from "../components/Toast";
import type { DatasetDetail, DatasetSummary, RowsPage } from "../types";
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
  Spinner,
  cn,
} from "../components/ui";
import { SourceBadge } from "../components/DataBits";

type Tab = "schema" | "preview" | "quality";

export default function DataLab() {
  const { datasets, selectedId, selected, selectDataset, refreshDatasets, loadSample, system } = useApp();
  const { notify } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>("schema");
  const [uploading, setUploading] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DatasetSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const detailPath = selectedId ? `/datasets/${selectedId}` : null;
  const { data: detail, loading, error, reload } = useApiResource<DatasetDetail>(detailPath);
  const rowsPath = selectedId ? `/datasets/${selectedId}/rows?page=${page}&page_size=25&q=${encodeURIComponent(search)}` : null;
  const rows = useApiResource<RowsPage>(rowsPath);

  const [labelField, setLabelField] = useState("");
  const [anomalyValues, setAnomalyValues] = useState("anomaly, 1, true, yes, attack");
  const [savingLabels, setSavingLabels] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [selectedId, search]);

  useEffect(() => {
    if (detail) {
      setLabelField(detail.label_field ?? "");
      setAnomalyValues((detail.anomaly_values?.length ? detail.anomaly_values : ["anomaly", "1", "true", "yes", "attack"]).join(", "));
    }
  }, [detail]);

  const columns = detail?.columns ?? [];
  const numericColumns = useMemo(() => columns.filter((column) => column.type === "numeric"), [columns]);

  const selectDatasetAndRefresh = async (id: string) => {
    selectDataset(id);
    setTab("schema");
  };

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setUploadError(null);
    if (!file.name.toLowerCase().endsWith(".csv") && !file.name.toLowerCase().endsWith(".txt")) {
      setUploadError("Choose a CSV file. The extension must be .csv.");
      return;
    }
    const limit = (system?.limits.max_upload_mb ?? 8) * 1024 * 1024;
    if (file.size > limit) {
      setUploadError(`This file is larger than the ${(limit / (1024 * 1024)).toFixed(0)} MB limit.`);
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const created = await api<DatasetDetail>("/datasets/upload", { method: "POST", body: form });
      await refreshDatasets();
      selectDataset(created.id);
      setTab("quality");
      notify(`Uploaded ${file.name}: ${formatNumber(created.row_count)} records.`, "success");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "The upload failed.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      const dataset = await loadSample();
      notify(`Demo telemetry loaded: ${formatNumber(dataset.row_count)} synthetic records.`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not load the demo dataset.", "error");
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/datasets/${deleteTarget.id}`, { method: "DELETE" });
      await refreshDatasets();
      notify(`Deleted dataset “${deleteTarget.name}”.`, "success");
      setDeleteTarget(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete the dataset.", "error");
    } finally {
      setDeleting(false);
    }
  };

  const saveLabels = async () => {
    if (!detail) return;
    setSavingLabels(true);
    try {
      await api(`/datasets/${detail.id}/labels`, {
        method: "PATCH",
        body: JSON.stringify({
          label_field: labelField,
          anomaly_values: anomalyValues.split(",").map((value) => value.trim()).filter(Boolean),
        }),
      });
      await refreshDatasets();
      reload();
      notify("Ground-truth mapping saved.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save the mapping.", "error");
    } finally {
      setSavingLabels(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Data Lab"
        title="Telemetry ingestion and data quality"
        description="Upload a CSV or load the reproducible demo dataset. TraceLens detects column types, timestamps, numeric features and quality problems."
        actions={
          <>
            <Button variant="secondary" onClick={() => fileInput.current?.click()} loading={uploading}>
              <FileUp className="h-4 w-4" /> Upload CSV
            </Button>
            <Button onClick={handleLoadDemo} loading={loadingDemo}>
              <Sparkles className="h-4 w-4" /> Load demo dataset
            </Button>
            <a href={apiUrl("/datasets/sample/download.csv")} className="text-xs font-medium text-slate-500 underline-offset-2 hover:underline">
              Download sample CSV
            </a>
          </>
        }
      />
      <input
        ref={fileInput}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />

      <div className="grid gap-5 lg:grid-cols-[290px_1fr]">
        <div className="space-y-4">
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInput.current?.click()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") fileInput.current?.click();
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              void handleFile(event.dataTransfer.files?.[0]);
            }}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-white px-4 py-7 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
              dragging ? "border-accent bg-teal-50/50" : "border-slate-300 hover:border-slate-400",
            )}
            aria-label="Upload a CSV dataset"
          >
            {uploading ? (
              <Loader2 className="h-6 w-6 animate-spin text-accent" />
            ) : (
              <UploadCloud className="h-6 w-6 text-slate-400" />
            )}
            <p className="mt-2 text-xs font-semibold text-ink">Drop a CSV here</p>
            <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
              Limit {system?.limits.max_upload_mb ?? 8} MB · {formatNumber(system?.limits.max_rows ?? 20000)} rows ·{" "}
              {system?.limits.max_columns ?? 64} columns
            </p>
          </div>
          {uploadError && <ErrorBanner message={uploadError} />}

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Datasets</h2>
              <Badge tone="slate">{datasets.length}</Badge>
            </div>
            <div className="max-h-[440px] space-y-1 overflow-y-auto p-2">
              {datasets.length === 0 && <p className="px-2 py-6 text-center text-xs text-slate-400">No datasets yet.</p>}
              {datasets.map((dataset) => (
                <div
                  key={dataset.id}
                  className={cn(
                    "group flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2.5 transition",
                    dataset.id === selectedId ? "border-teal-200 bg-teal-50/60" : "border-transparent hover:bg-slate-50",
                  )}
                >
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => void selectDatasetAndRefresh(dataset.id)}>
                    <p className="truncate text-xs font-semibold text-ink">{dataset.name}</p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {formatNumber(dataset.row_count)} rows · {dataset.column_count} cols
                    </p>
                    <div className="mt-1.5"><SourceBadge source={dataset.source} /></div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete dataset ${dataset.name}`}
                    className="rounded-md p-1 text-slate-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100"
                    onClick={() => setDeleteTarget(dataset)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </Card>

          <div className="rounded-xl border border-slate-200 bg-white/60 p-3 text-[11px] leading-relaxed text-slate-500">
            <p className="flex items-center gap-1.5 font-semibold text-slate-600"><CheckCircle2 className="h-3.5 w-3.5 text-accent" /> Safe parsing</p>
            <p className="mt-1">CSV only, size and row limits, unique headers, row-level numeric checks and formula-safe exports.</p>
          </div>
        </div>

        <div className="min-w-0">
          {!selectedId && !loading ? (
            <EmptyState
              icon={<Database className="h-6 w-6" />}
              title="Select or load a dataset"
              description="Load the demo telemetry to explore a complete investigation, or drop a CSV in the upload panel."
              action={<Button onClick={handleLoadDemo} loading={loadingDemo}><Sparkles className="h-4 w-4" /> Load demo dataset</Button>}
            />
          ) : loading || !detail ? (
            <Card className="flex min-h-[420px] items-center justify-center"><Spinner label="Loading dataset" /></Card>
          ) : error ? (
            <ErrorBanner message={error} onRetry={reload} />
          ) : (
            <>
              <Card className="mb-4 p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate font-display text-lg font-semibold text-ink">{detail.name}</h2>
                      <SourceBadge source={detail.source} />
                      {detail.source === "sample" && (
                        <span className="text-[10px] text-slate-400">Synthetic data. Labels are used only in Experiments.</span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {detail.original_filename ?? "Generated dataset"} · created {formatDate(detail.created_at)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <a href={apiUrl(`/datasets/${detail.id}/export.csv`)}>
                      <Button variant="secondary" size="sm"><Download className="h-3.5 w-3.5" /> Export CSV</Button>
                    </a>
                    <Button variant="secondary" size="sm" onClick={() => setDeleteTarget(detail)}>
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ["Records", formatNumber(detail.row_count)],
                    ["Columns", formatNumber(detail.column_count)],
                    ["Numeric features", formatNumber(detail.numeric_features.length)],
                    ["Quality score", `${detail.quality.quality_score}/100`],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
                      <p className="mt-0.5 text-sm font-semibold tabular-nums text-ink">{value}</p>
                    </div>
                  ))}
                </div>
              </Card>

              <div className="mb-4 flex gap-1 rounded-lg border border-slate-200 bg-white p-1" role="tablist" aria-label="Dataset views">
                {([
                  ["schema", "Schema and mapping", FileSearch],
                  ["preview", "Data preview", Table2],
                  ["quality", "Data quality", AlertTriangle],
                ] as const).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    role="tab"
                    aria-selected={tab === value}
                    type="button"
                    className={cn(
                      "flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition",
                      tab === value ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-50",
                    )}
                    onClick={() => setTab(value)}
                  >
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </button>
                ))}
              </div>

              {tab === "schema" && (
                <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
                  <Card className="overflow-hidden">
                    <div className="border-b border-slate-100 px-4 py-3">
                      <h3 className="text-sm font-semibold text-ink">Detected columns</h3>
                      <p className="mt-0.5 text-[11px] text-slate-500">Types are inferred from values, not the file name.</p>
                    </div>
                    <div className="max-h-[520px] overflow-auto">
                      <table className="table-base">
                        <thead className="sticky top-0 z-10">
                          <tr><th>Column</th><th>Type</th><th>Unique</th><th>Missing</th></tr>
                        </thead>
                        <tbody>
                          {detail.columns.map((column) => (
                            <tr key={column.name}>
                              <td className="font-mono text-xs text-ink">{column.name}</td>
                              <td>
                                <Badge tone={column.type === "numeric" ? "teal" : column.type === "timestamp" ? "indigo" : column.type === "empty" ? "rose" : "slate"}>
                                  {column.type}
                                </Badge>
                              </td>
                              <td className="text-xs tabular-nums text-slate-500">{formatNumber(column.unique)}</td>
                              <td className="text-xs tabular-nums text-slate-500">{formatNumber(column.missing)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                  <div className="space-y-4">
                    <Card className="p-5">
                      <SectionTitle title="Field mapping" hint="Recognition is automatic and adjustable." />
                      <div className="space-y-3">
                        <div className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2.5">
                          <span className="text-xs text-slate-500">Timestamp</span>
                          <span className="font-mono text-xs font-medium text-ink">{detail.timestamp_field ?? "Not recognised"}</span>
                        </div>
                        <div className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2.5">
                          <span className="text-xs text-slate-500">Label column</span>
                          <span className="font-mono text-xs font-medium text-ink">{detail.label_field ?? "None"}</span>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500">Numeric features</p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {numericColumns.length === 0 && <span className="text-xs text-rose-600">No numeric columns found.</span>}
                            {numericColumns.map((column) => (
                              <span key={column.name} className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-1 font-mono text-[10px] text-teal-800">
                                <Hash className="h-2.5 w-2.5" /> {column.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </Card>
                    <Card className="p-5">
                      <SectionTitle title="Ground-truth mapping" hint="Optional. Used only by Experiments." />
                      <Field label="Label column">
                        <select className="input" value={labelField} onChange={(event) => setLabelField(event.target.value)}>
                          <option value="">No label column</option>
                          {detail.columns.map((column) => (
                            <option key={column.name} value={column.name}>{column.name}</option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Anomaly values" hint="Comma separated, case-insensitive." className="mt-3">
                        <input className="input" value={anomalyValues} onChange={(event) => setAnomalyValues(event.target.value)} />
                      </Field>
                      <Button className="mt-3" size="sm" onClick={saveLabels} loading={savingLabels} disabled={!labelField}>
                        Save mapping
                      </Button>
                    </Card>
                  </div>
                </div>
              )}

              {tab === "preview" && (
                <Card className="overflow-hidden">
                  <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">Record preview</h3>
                      <p className="text-[11px] text-slate-500">First {detail.columns.length} columns, paginated from the stored dataset.</p>
                    </div>
                    <form
                      className="flex gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        setSearch(searchInput.trim());
                      }}
                    >
                      <input
                        className="input h-8 w-44 text-xs"
                        placeholder="Search all fields"
                        value={searchInput}
                        onChange={(event) => setSearchInput(event.target.value)}
                      />
                      <Button size="sm" variant="secondary" type="submit">Search</Button>
                    </form>
                  </div>
                  {rows.loading ? (
                    <Spinner label="Loading records" />
                  ) : rows.error ? (
                    <div className="p-4"><ErrorBanner message={rows.error} onRetry={rows.reload} /></div>
                  ) : (
                    <>
                      <div className="max-h-[520px] overflow-auto">
                        <table className="table-base">
                          <thead className="sticky top-0 z-10">
                            <tr>
                              <th>#</th>
                              {detail.columns.map((column) => <th key={column.name}>{column.name}</th>)}
                            </tr>
                          </thead>
                          <tbody>
                            {(rows.data?.items ?? detail.rows_preview).map((row, index) => (
                              <tr key={index}>
                                <td className="font-mono text-[10px] text-slate-400">
                                  {(rows.data ? (rows.data.page - 1) * rows.data.page_size : 0) + index + 1}
                                </td>
                                {detail.columns.map((column) => {
                                  const value = row[column.name];
                                  return (
                                    <td key={column.name} className="max-w-[220px] truncate font-mono text-xs">
                                      {value === null || value === undefined || value === "" ? <span className="text-slate-300">—</span> : String(value)}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-500">
                        <span>
                          {formatNumber(rows.data?.total ?? detail.row_count)} records
                          {search && ` matching “${search}”`}
                        </span>
                        <div className="flex items-center gap-2">
                          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
                          <span className="tabular-nums">Page {page}</span>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={page * 25 >= (rows.data?.total ?? 0)}
                            onClick={() => setPage((value) => value + 1)}
                          >
                            Next
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </Card>
              )}

              {tab === "quality" && (
                <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
                  <Card className="p-5">
                    <SectionTitle title="Data quality summary" hint="A transparent score from missing values, duplicates and invalid numeric cells." />
                    <div className="flex items-center gap-5">
                      <div
                        className="flex h-28 w-28 items-center justify-center rounded-full"
                        style={{ background: `conic-gradient(#0E7C6B ${detail.quality.quality_score * 3.6}deg, #E2E8F0 0deg)` }}
                      >
                        <div className="flex h-20 w-20 flex-col items-center justify-center rounded-full bg-white">
                          <span className="font-display text-2xl font-semibold text-ink">{detail.quality.quality_score}</span>
                          <span className="text-[9px] uppercase tracking-wide text-slate-400">of 100</span>
                        </div>
                      </div>
                      <div className="space-y-2 text-xs">
                        <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-teal-600" /> {detail.quality.row_count - detail.quality.duplicate_rows} usable rows</p>
                        <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-amber-500" /> {formatNumber(detail.quality.missing_cells)} empty cells</p>
                        <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-rose-500" /> {formatNumber(detail.quality.invalid_numeric_cells)} invalid numeric cells</p>
                      </div>
                    </div>
                    <div className="mt-5 grid grid-cols-2 gap-2">
                      {[
                        ["Duplicates", detail.quality.duplicate_rows],
                        ["Invalid records", detail.quality.invalid_records],
                        ["Missing ratio", `${(detail.quality.missing_ratio * 100).toFixed(2)}%`],
                        ["Invalid numeric", detail.quality.invalid_numeric_cells],
                      ].map(([label, value]) => (
                        <div key={label as string} className="rounded-lg border border-slate-100 p-3">
                          <p className="text-[10px] uppercase tracking-wide text-slate-400">{label}</p>
                          <p className="mt-0.5 text-sm font-semibold text-ink">{value}</p>
                        </div>
                      ))}
                    </div>
                  </Card>
                  <div className="space-y-4">
                    <Card className="p-5">
                      <SectionTitle title="Warnings" hint="These do not block detection unless no numeric feature exists." />
                      {detail.quality.warnings.length === 0 ? (
                        <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800"><CheckCircle2 className="h-4 w-4" /> No quality warnings for this dataset.</p>
                      ) : (
                        <ul className="space-y-2">
                          {detail.quality.warnings.map((warning) => (
                            <li key={warning} className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {warning}
                            </li>
                          ))}
                        </ul>
                      )}
                    </Card>
                    <Card className="p-5">
                      <SectionTitle title="Missing values by column" hint="Top columns with empty cells" />
                      {detail.columns.filter((column) => column.missing > 0).length === 0 ? (
                        <p className="text-xs text-slate-500">No empty cells detected.</p>
                      ) : (
                        <div className="space-y-2.5">
                          {detail.columns.filter((column) => column.missing > 0).sort((a, b) => b.missing - a.missing).slice(0, 10).map((column) => (
                            <div key={column.name}>
                              <div className="mb-1 flex justify-between text-[11px]">
                                <span className="font-mono text-slate-600">{column.name}</span>
                                <span className="tabular-nums text-slate-400">{formatNumber(column.missing)} / {formatNumber(detail.row_count)}</span>
                              </div>
                              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                                <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, (column.missing / detail.row_count) * 100)}%` }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete this dataset?"
        description="This permanently removes the dataset, its detection runs, findings and investigations."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" loading={deleting} onClick={handleDelete}>Delete dataset</Button>
          </>
        }
      >
        <div className="rounded-lg border border-rose-100 bg-rose-50/60 p-3 text-xs text-rose-800">
          <p className="font-semibold">{deleteTarget?.name}</p>
          <p className="mt-1">{formatNumber(deleteTarget?.row_count ?? 0)} records · {deleteTarget?.source === "sample" ? "synthetic demo" : "uploaded data"}</p>
        </div>
      </Modal>
    </div>
  );
}
