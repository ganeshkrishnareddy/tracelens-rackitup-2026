export type Severity = "critical" | "high" | "medium" | "low";
export type FindingStatus = "new" | "investigating" | "escalated" | "resolved";

export interface Quality {
  row_count: number;
  column_count: number;
  missing_cells: number;
  missing_ratio: number;
  duplicate_rows: number;
  invalid_records: number;
  invalid_numeric_cells: number;
  quality_score: number;
  warnings: string[];
}

export interface ColumnMeta {
  name: string;
  type: "numeric" | "categorical" | "timestamp" | "empty";
  missing: number;
  unique: number;
  invalid_numeric: number;
  role: string;
}

export interface DatasetSummary {
  id: string;
  name: string;
  source: "upload" | "sample";
  original_filename: string | null;
  row_count: number;
  column_count: number;
  numeric_features: string[];
  categorical_fields: string[];
  timestamp_field: string | null;
  label_field: string | null;
  anomaly_values: string[];
  quality: Quality;
  created_at: string;
}

export interface DatasetDetail extends DatasetSummary {
  columns: ColumnMeta[];
  rows_preview: Record<string, unknown>[];
}

export interface RowsPage {
  items: Record<string, unknown>[];
  total: number;
  page: number;
  page_size: number;
  columns: string[];
}

export interface DetectionConfig {
  contamination: number;
  threshold: number;
  n_estimators: number;
  random_state: number;
  z_threshold: number;
  features?: string[] | null;
}

export interface HistogramBin {
  from: number;
  to: number;
  count: number;
}

export interface RunSummary {
  total_records: number;
  features: string[];
  threshold: number;
  contamination: number;
  z_threshold: number;
  isolation_forest_flagged: number;
  statistical_baseline_flagged: number;
  flagged_percent: number;
  severity_counts: Record<Severity, number>;
  agreement: Record<string, number>;
  score_histogram: HistogramBin[];
  mean_flagged_score: number;
  max_score: number;
  timings_ms: Record<string, number>;
  score_type: string;
  findings_truncated?: number;
}

export interface DetectionRun {
  id: string;
  dataset_id: string;
  dataset_name?: string;
  status: string;
  method: string;
  config: DetectionConfig;
  summary: RunSummary;
  records_scored: number;
  flagged_count: number;
  duration_ms: number;
  error: string | null;
  created_at: string;
  findings_created?: number;
  comparison?: {
    agreement: Record<string, number>;
    isolation_forest_flagged: number;
    statistical_baseline_flagged: number;
    timings_ms: Record<string, number>;
    note: string;
  };
}

export interface EvidenceItem {
  feature: string;
  value: number;
  baseline_median: number;
  robust_z: number;
  percentile: number;
  direction: "higher" | "lower";
  deviation: number;
}

export interface Finding {
  id: string;
  run_id: string;
  dataset_id: string;
  record_index: number;
  event_time: string | null;
  severity: Severity;
  score: number;
  baseline_score: number;
  method: string;
  status: FindingStatus;
  top_evidence?: EvidenceItem | null;
  record: Record<string, unknown>;
  explanation?: EvidenceItem[];
  investigation_id?: string | null;
  recommended_steps?: string[];
  dataset?: {
    id: string;
    name: string;
    source: string;
    timestamp_field: string | null;
    row_count: number;
  };
  run?: {
    id: string;
    created_at: string;
    config: DetectionConfig;
    summary: RunSummary;
  };
  investigation?: Investigation | null;
}

export interface Note {
  id: string;
  author: string;
  content: string;
  created_at: string;
}

export interface EscalationRef {
  id: string;
  priority: Severity;
  status: string;
  summary: string;
  resolution: string | null;
  created_at: string;
}

export interface Investigation {
  id: string;
  finding_id: string;
  title: string;
  summary: string;
  assigned_to: string | null;
  priority: Severity;
  status: "open" | "investigating" | "escalated" | "resolved";
  resolution: string | null;
  created_at: string;
  updated_at: string;
  note_count?: number;
  severity?: Severity;
  score?: number;
  event_time?: string | null;
  host?: string | null;
  dataset_id?: string;
  escalation_count?: number;
  notes?: Note[];
  escalations?: EscalationRef[];
  finding?: Finding;
}

export interface Escalation {
  id: string;
  investigation_id: string;
  finding_id: string;
  priority: Severity;
  summary: string;
  status: "open" | "in_review" | "resolved" | "closed";
  resolution: string | null;
  created_at: string;
  updated_at: string;
  investigation_title?: string;
  assigned_to?: string | null;
  finding?: {
    id: string;
    severity: Severity;
    score: number;
    status: string;
    event_time: string | null;
    host: string | null;
    top_evidence?: EvidenceItem | null;
  };
  audit?: AuditEvent[];
}

export interface AuditEvent {
  id: number;
  entity_type: string;
  entity_id: string;
  action: string;
  actor: string;
  detail: Record<string, unknown>;
  created_at: string;
}

export interface TimelineEvent {
  time: string;
  kind: string;
  title: string;
  detail: string;
}

export interface RelatedResponse {
  criteria: string;
  fields: string[];
  window_minutes: number;
  related: {
    id: string;
    severity: Severity;
    score: number;
    status: string;
    event_time: string | null;
    delta_minutes: number | null;
    shared_values: { field: string; value: string }[];
    record: Record<string, unknown>;
  }[];
}

export interface Metrics {
  precision: number;
  recall: number;
  f1: number;
  false_positive_rate: number;
  accuracy: number;
  confusion_matrix: { tp: number; fp: number; tn: number; fn: number };
  support: { anomalies: number; normal: number };
  processing_ms: number;
}

export interface ExperimentResults {
  label_field: string;
  anomaly_values: string[];
  labelled_records: number;
  skipped_unlabelled: number;
  anomaly_records: number;
  normal_records: number;
  isolation_forest: Metrics;
  statistical_baseline: Metrics;
  processing_ms: number;
  method_note: string;
}

export interface Experiment {
  id: string;
  name: string;
  dataset_id: string;
  dataset_name?: string;
  status: string;
  config: DetectionConfig;
  results: ExperimentResults;
  duration_ms: number;
  error: string | null;
  created_at: string;
}

export interface OverviewResponse {
  window_days: number;
  totals: {
    datasets: number;
    records_processed: number;
    records_scored: number;
    runs: number;
    findings: number;
    findings_all_time: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    detection_rate: number;
    open: number;
    escalated: number;
    resolved: number;
    investigations: number;
  };
  severity_distribution: { severity: Severity; count: number }[];
  status_distribution: { status: string; count: number }[];
  method_distribution: { method: string; count: number }[];
  trend: { date: string; count: number }[];
  recent_runs: {
    id: string;
    dataset_id: string;
    dataset_name: string | null;
    flagged_count: number;
    records_scored: number;
    duration_ms: number;
    created_at: string;
    threshold: number;
  }[];
  recent_findings: Finding[];
  recent_investigations: Investigation[];
  datasets: { id: string; name: string; source: string; row_count: number; created_at: string }[];
  method_note: string;
}

export interface SystemInfo {
  name: string;
  version: string;
  environment: string;
  limits: {
    max_upload_mb: number;
    max_rows: number;
    max_columns: number;
    rate_limit_per_minute: number;
  };
  detection_defaults: DetectionConfig;
  models: { name: string; library: string; role: string }[];
  score_note: string;
  access_note: string;
  methods_note: string;
}

export interface Health {
  status: string;
  database: string;
  version: string;
  environment: string;
  time: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}
