import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Braces,
  CircleCheck,
  Database,
  FileText,
  GitBranch,
  Layers,
  Lock,
  PlayCircle,
  Radar,
  ScanSearch,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Waypoints,
} from "lucide-react";
import { Wordmark } from "../components/Brand";
import { Badge } from "../components/ui";

const FEATURES = [
  {
    icon: ScanSearch,
    title: "Explainable findings",
    text: "Every flagged record shows the feature values that deviate from the dataset baseline. No black-box score without evidence.",
  },
  {
    icon: Radar,
    title: "Two detectors, one view",
    text: "Isolation Forest finds multivariate outliers. A robust z-score baseline gives an interpretable comparison on the same records.",
  },
  {
    icon: Waypoints,
    title: "Evidence-backed investigations",
    text: "Open an investigation, add analyst notes, follow a timeline and record the resolution in one workspace.",
  },
  {
    icon: Siren,
    title: "Escalation with audit history",
    text: "Move an incident through review and resolution with consistent state changes and a full audit trail.",
  },
  {
    icon: FileText,
    title: "Reports from real records",
    text: "Download a finding, detection summary or experiment report as PDF. Export findings and records as CSV.",
  },
  {
    icon: SlidersHorizontal,
    title: "Reproducible experiments",
    text: "Fix the random seed, change contamination or threshold, and compare supervised metrics only when labels exist.",
  },
];

const STEPS = [
  { title: "Ingest", text: "Upload a CSV or load the synthetic demonstration telemetry. TraceLens inspects types, missing values and duplicates." },
  { title: "Detect", text: "Numeric features are normalized and scored by Isolation Forest, with a robust statistical baseline beside it." },
  { title: "Explain", text: "Each finding stores feature-level deviations: observed value, baseline median, robust z-score and percentile." },
  { title: "Investigate", text: "Open a case, add notes, correlate findings by shared fields and a time window, then escalate when needed." },
  { title: "Report", text: "Generate a PDF that reflects the persisted configuration, evidence, investigation history and limitations." },
];

const STACK = [
  "React", "TypeScript", "Tailwind CSS", "Recharts", "FastAPI",
  "scikit-learn", "pandas", "NumPy", "SQLite / Postgres", "pytest",
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-canvas/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" aria-label="TraceLens home">
            <Wordmark subtitle />
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex" aria-label="Landing navigation">
            <a href="#problem" className="hover:text-ink">Problem</a>
            <a href="#product" className="hover:text-ink">Product</a>
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#architecture" className="hover:text-ink">Architecture</a>
            <a href="#demo" className="hover:text-ink">Demo</a>
          </nav>
          <Link
            to="/app"
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Launch TraceLens <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main>
        <section className="hero-glow relative overflow-hidden border-b border-slate-200">
          <div className="grid-noise absolute inset-0 opacity-60" aria-hidden />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pb-24 lg:pt-20">
            <div>
              <Badge tone="teal" className="mb-5">
                <Sparkles className="h-3 w-3" /> Rack It Up 2026 · Challenge 02 — Find the Anomaly
              </Badge>
              <h1 className="max-w-xl font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[56px]">
                Don&apos;t just detect an anomaly. <span className="text-accent">Understand it.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
                TraceLens turns raw telemetry into explainable, evidence-backed investigations. See what was
                flagged, why it stands out, and what to check next — with the supporting values in front of you.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link to="/app" className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-accent-dark">
                  Launch the demo <ArrowRight className="h-4 w-4" />
                </Link>
                <a href="#how" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  <PlayCircle className="h-4 w-4 text-accent" /> See how it works
                </a>
              </div>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                <span className="flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5 text-accent" /> No sign-up required</span>
                <span className="flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5 text-accent" /> Real detection, not canned results</span>
                <span className="flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5 text-accent" /> Downloadable evidence</span>
              </div>
            </div>

            <div className="relative">
              <div className="absolute -inset-4 rounded-3xl bg-teal-900/5 blur-2xl" aria-hidden />
              <div className="relative rounded-2xl border border-slate-200 bg-white p-3 shadow-lift">
                <div className="flex items-center justify-between border-b border-slate-100 px-2 pb-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-rose-400" />
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                    Illustrative preview
                  </span>
                </div>
                <div className="p-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Investigation workspace</p>
                      <p className="mt-1 font-display text-sm font-semibold text-ink">Outbound transfer above baseline</p>
                    </div>
                    <span className="rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-700">
                      High
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {[
                      ["Detector", "Isolation Forest"],
                      ["Baseline", "Robust z-score"],
                      ["Status", "Investigating"],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-lg border border-slate-100 bg-slate-50/70 p-2">
                        <p className="text-[8px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
                        <p className="mt-0.5 truncate text-[10px] font-semibold text-slate-700">{value}</p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-[9px] font-semibold uppercase tracking-widest text-slate-400">Feature evidence</p>
                  <div className="mt-2 space-y-2">
                    {[
                      ["Outbound volume", 88, "text-orange-500", "border-orange-200"],
                      ["Login attempts", 41, "text-amber-500", "border-amber-200"],
                      ["CPU utilisation", 26, "text-teal-600", "border-teal-200"],
                    ].map(([name, width, colour, bar]) => (
                      <div key={name as string} className="flex items-center gap-2">
                        <span className="w-24 shrink-0 text-[9px] text-slate-500">{name}</span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full rounded-full border-r-2 bg-slate-300 ${bar}`} style={{ width: `${width}%` }} />
                        </div>
                        <span className={`w-8 text-right text-[9px] ${colour}`}>z</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 rounded-lg border border-teal-100 bg-teal-50/70 p-2.5">
                    <p className="text-[9px] font-semibold uppercase tracking-wide text-teal-700">Evidence, not a verdict</p>
                    <p className="mt-1 text-[10px] leading-relaxed text-teal-900/80">
                      The record deviates from the baseline on two features. Confirm with asset-owner and network evidence.
                    </p>
                  </div>
                  <div className="mt-3 flex gap-1.5">
                    {["Evidence", "Timeline", "Notes", "Report"].map((tab, index) => (
                      <span
                        key={tab}
                        className={`rounded-md px-2 py-1 text-[9px] font-medium ${index === 0 ? "bg-ink text-white" : "bg-slate-100 text-slate-500"}`}
                      >
                        {tab}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <p className="mt-3 text-center text-[10px] text-slate-400">
                Interface preview. It does not show live detection output.
              </p>
            </div>
          </div>
        </section>

        <section id="problem" className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-5 py-16 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-accent">The problem</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                  A score is not an investigation.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  Anomaly detectors are good at ranking unusual records. They rarely show an analyst the
                  values, the baseline or the reasoning behind a flag. The analyst then rebuilds context
                  across spreadsheets, scripts and dashboards — before any investigation can start.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  TraceLens closes that gap. It keeps the detection result, the feature-level evidence and
                  the investigation record together, so a reviewer can follow the same path as the analyst.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ["Detection without context", "A ranked list of records does not tell an analyst what changed or by how much."],
                  ["Evidence lost between tools", "Findings, notes and reports live apart, so the reasoning disappears."],
                  ["Opaque model settings", "Thresholds and contamination are hidden, so results cannot be reproduced."],
                  ["Metrics without labels", "Unsupervised detection is often reported with supervised language it did not earn."],
                ].map(([title, text]) => (
                  <div key={title} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <p className="text-sm font-semibold text-ink">{title}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="product" className="bg-canvas">
          <div className="mx-auto max-w-6xl px-5 py-16 lg:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-accent">The product</p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                One workspace from raw telemetry to a signed-off report.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-600">
                Eight focused areas: overview, data quality, detection, findings, investigations,
                escalations, reports and experiments. Every action writes to the database.
              </p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <div key={feature.title} className="card p-5 transition hover:shadow-lift">
                  <div className="inline-flex rounded-lg bg-accent-light p-2 text-accent-dark">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-sm font-semibold text-ink">{feature.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{feature.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-5 py-16 lg:py-20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-widest text-accent">How it works</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                  Evidence stays attached at every step.
                </h2>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-slate-500">
                The demonstration dataset is synthetic and clearly labelled. Uploaded files are parsed
                with limits and row-level validation.
              </p>
            </div>
            <ol className="mt-10 grid gap-4 md:grid-cols-5">
              {STEPS.map((step, index) => (
                <li key={step.title} className="relative rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <span className="font-mono text-[11px] text-accent">0{index + 1}</span>
                  <h3 className="mt-2 font-display text-sm font-semibold text-ink">{step.title}</h3>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">{step.text}</p>
                  {index < STEPS.length - 1 && (
                    <ArrowRight className="absolute -right-3 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-slate-300 md:block" />
                  )}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="architecture" className="bg-canvas">
          <div className="mx-auto max-w-6xl px-5 py-16 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-accent">Architecture</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                  A clear path from record to report.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  The browser only renders results. Validation, feature extraction, scoring, explanation
                  and persistence all happen in the FastAPI service.
                </p>
                <div className="mt-5 space-y-2 text-xs text-slate-600">
                  {[
                    "Typed API schemas and consistent error handling",
                    "Upload limits, CSV validation and safe exports",
                    "Relative scores — never presented as probabilities",
                    "SQLite by default; Postgres-ready database layer",
                  ].map((item) => (
                    <p key={item} className="flex items-start gap-2">
                      <CircleCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" /> {item}
                    </p>
                  ))}
                </div>
              </div>
              <div className="card overflow-hidden">
                <div className="border-b border-slate-100 px-5 py-3">
                  <p className="text-xs font-semibold text-slate-500">Request and data flow</p>
                </div>
                <div className="space-y-2 p-5">
                  {[
                    { icon: Layers, label: "React frontend", detail: "Overview · Data Lab · Detection · Investigations · Reports", tone: "bg-slate-100 text-slate-600" },
                    { icon: Braces, label: "FastAPI REST API", detail: "Typed schemas · validation · pagination · structured errors", tone: "bg-teal-50 text-teal-700" },
                    { icon: Database, label: "CSV ingestion and quality checks", detail: "Schema detection · timestamps · missing values · duplicates", tone: "bg-indigo-50 text-indigo-700" },
                    { icon: GitBranch, label: "Detection engine", detail: "Isolation Forest + robust statistical baseline", tone: "bg-amber-50 text-amber-700" },
                    { icon: ScanSearch, label: "Feature-level explanation", detail: "Observed values · median · robust z-score · percentile", tone: "bg-orange-50 text-orange-700" },
                    { icon: ShieldAlert, label: "Persistence and workflow", detail: "SQLite/Postgres · investigations · escalations · audit", tone: "bg-rose-50 text-rose-700" },
                    { icon: FileText, label: "Reports", detail: "PDF findings and summaries · CSV exports", tone: "bg-emerald-50 text-emerald-700" },
                  ].map((row, index) => (
                    <div key={row.label} className="relative flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
                      <div className={`rounded-md p-1.5 ${row.tone}`}>
                        <row.icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink">{row.label}</p>
                        <p className="truncate text-[10px] text-slate-500">{row.detail}</p>
                      </div>
                      <span className="ml-auto font-mono text-[10px] text-slate-300">0{index + 1}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="demo" className="border-t border-slate-200 bg-ink text-white">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-20">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">Live demonstration</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Load the demo and run a real detection.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300">
                The demonstration telemetry is generated with a fixed seed: 900 normal events and 60
                injected anomalies across seven days. You can inspect the data quality, change the
                threshold, open a finding and follow it through to an escalation and a PDF report.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/app/data" className="inline-flex items-center gap-2 rounded-lg bg-teal-300 px-5 py-2.5 text-sm font-semibold text-ink hover:bg-teal-200">
                  Load the demo dataset <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/app" className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10">
                  Open overview
                </Link>
              </div>
              <p className="mt-4 text-[11px] text-slate-400">
                The label column is used only by Experiments. Detection never reads it.
              </p>
            </div>
            <div className="space-y-2">
              {[
                ["01", "Inspect the schema and data-quality summary"],
                ["02", "Run Isolation Forest with a chosen threshold"],
                ["03", "Open the highest-score finding and read the evidence"],
                ["04", "Create an investigation, add a note, escalate"],
                ["05", "Download the finding report and compare experiments"],
              ].map(([number, text]) => (
                <div key={number} className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/5 px-4 py-3">
                  <span className="font-mono text-xs text-teal-300">{number}</span>
                  <span className="text-sm text-slate-200">{text}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mx-auto mt-10 max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-black/40 shadow-lift">
            <video
              className="block aspect-video w-full object-contain"
              controls
              preload="metadata"
              playsInline
              poster={`${import.meta.env.BASE_URL}demo/poster.png`}
              src={`${import.meta.env.BASE_URL}demo/TraceLens-Demo.mp4`}
            >
              Your browser does not support the video tag.
            </video>
            <p className="px-4 py-3 text-[11px] text-slate-400">
              1:48 screen recording of the full flow: dataset, detection, finding, investigation,
              escalation and report. <a className="text-teal-300 hover:text-teal-200" href="https://drive.google.com/file/d/1AEC2Og5d0KnvHWz_0si4wF9KW1jXhRfu/view?usp=sharing" target="_blank" rel="noreferrer">Open on Google Drive</a>.
            </p>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-6xl px-5 py-14">
            <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-accent">Technology</p>
                <h2 className="mt-2 font-display text-2xl font-semibold text-ink">A small, inspectable stack.</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {STACK.map((tech) => (
                  <span key={tech} className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-600">
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              {[
                { icon: ShieldAlert, title: "Evidence-first", text: "Scores are always accompanied by the feature values that produced them." },
                { icon: Lock, title: "Restrained by design", text: "No threat-intel invention, no causal claims, no fake integrations, no false accuracy." },
                { icon: GitBranch, title: "Reproducible", text: "The seed, contamination, threshold and features are stored with each run." },
              ].map((item) => (
                <div key={item.title} className="rounded-xl border border-slate-200 p-5">
                  <item.icon className="h-5 w-5 text-accent" />
                  <h3 className="mt-3 font-display text-sm font-semibold text-ink">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Wordmark />
            <p className="mt-2 text-xs text-slate-500">Team Provision · pganeshkrishnareddy</p>
            <p className="text-xs text-slate-400">Rack It Up 2026 · Challenge 02 — Find the Anomaly</p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-500">
            <Link to="/app" className="hover:text-ink">Launch application</Link>
            <a href="/api/docs" className="hover:text-ink">API documentation</a>
            <a href="/api/v1/datasets/sample/download.csv" className="hover:text-ink">Sample dataset</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Siren({ className }: { className?: string }) {
  return <ShieldAlert className={className} />;
}
