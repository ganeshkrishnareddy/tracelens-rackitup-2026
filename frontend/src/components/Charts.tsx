import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Metrics, Severity } from "../types";
import { formatNumber } from "../api";

const AXIS = { fontSize: 11, fill: "#94A3B8" };
const GRID = "#E2E8F0";

export const SEVERITY_COLORS: Record<Severity, string> = {
  critical: "#BE123C",
  high: "#EA580C",
  medium: "#D97706",
  low: "#0E7C6B",
};

interface TooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  payload?: Record<string, unknown>;
}

function ChartTooltip({
  active,
  payload,
  label,
  suffix,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
  suffix?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lift">
      {label !== undefined && <p className="mb-1 font-semibold text-slate-700">{label}</p>}
      {payload.map((item, index) => (
        <p key={index} className="flex items-center gap-1.5 text-slate-600">
          <span className="h-2 w-2 rounded-full" style={{ background: item.color ?? "#0E7C6B" }} />
          <span className="capitalize">{item.name}</span>: <span className="font-semibold tabular-nums text-ink">{item.value}{suffix ?? ""}</span>
        </p>
      ))}
    </div>
  );
}

export function TrendChart({ data }: { data: { date: string; count: number }[] }) {
  if (!data.length) {
    return <div className="flex h-56 items-center justify-center text-xs text-slate-400">No detection activity in this period.</div>;
  }
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0E7C6B" stopOpacity={0.26} />
              <stop offset="100%" stopColor="#0E7C6B" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis dataKey="date" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(value: string) => value.slice(5)} minTickGap={24} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
          <RechartsTooltip content={<ChartTooltip />} cursor={{ stroke: "#CBD5E1", strokeDasharray: "4 4" }} />
          <Area type="monotone" dataKey="count" name="Findings" stroke="#0E7C6B" strokeWidth={2} fill="url(#trendFill)" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SeverityDonut({ data }: { data: { severity: Severity; count: number }[] }) {
  const chartData = data.map((item) => ({ name: item.severity, value: item.count, color: SEVERITY_COLORS[item.severity] }));
  const total = chartData.reduce((sum, item) => sum + item.value, 0);
  if (!total) {
    return <div className="flex h-48 items-center justify-center text-xs text-slate-400">No findings to distribute yet.</div>;
  }
  return (
    <div className="flex items-center gap-4">
      <div className="h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={70} paddingAngle={2} strokeWidth={0} isAnimationActive={false}>
              {chartData.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <RechartsTooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="flex-1 space-y-2">
        {chartData.map((item) => (
          <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2 capitalize text-slate-600">
              <span className="h-2 w-2 rounded-full" style={{ background: item.color }} />
              {item.name}
            </span>
            <span className="font-semibold tabular-nums text-ink">{formatNumber(item.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ScoreHistogram({
  bins,
  threshold,
}: {
  bins: { from: number; to: number; count: number }[];
  threshold?: number;
}) {
  if (!bins.length) {
    return <div className="flex h-48 items-center justify-center text-xs text-slate-400">No score distribution available.</div>;
  }
  const data = bins.map((bin) => ({
    label: `${bin.from.toFixed(1)}`,
    count: bin.count,
    flagged: threshold !== undefined && bin.from >= threshold,
  }));
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barCategoryGap="18%">
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
          <RechartsTooltip content={<ChartTooltip suffix=" records" />} cursor={{ fill: "rgba(148,163,184,0.08)" }} />
          <Bar dataKey="count" name="Records" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((entry, index) => (
              <Cell key={index} fill={entry.flagged ? "#0E7C6B" : "#CBD5E1"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ComparisonBars({ values }: { values: { label: string; value: number; color?: string }[] }) {
  const max = Math.max(1, ...values.map((item) => item.value));
  return (
    <div className="space-y-4">
      {values.map((item) => (
        <div key={item.label}>
          <div className="mb-1.5 flex items-baseline justify-between text-xs">
            <span className="text-slate-600">{item.label}</span>
            <span className="font-semibold tabular-nums text-ink">{formatNumber(item.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full" style={{ width: `${(item.value / max) * 100}%`, background: item.color ?? "#0E7C6B" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MetricsComparison({ metrics }: { metrics: { label: string; color: string; values: Metrics }[] }) {
  const data = ["precision", "recall", "f1"].map((key) => {
    const row: Record<string, string | number> = { metric: key === "f1" ? "F1" : key.charAt(0).toUpperCase() + key.slice(1) };
    for (const item of metrics) row[item.label] = Math.round(item.values[key as keyof Metrics] as number * 1000) / 10;
    return row;
  });
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barCategoryGap="24%">
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis dataKey="metric" tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} domain={[0, 100]} unit="%" />
          <RechartsTooltip content={<ChartTooltip suffix="%" />} cursor={{ fill: "rgba(148,163,184,0.08)" }} />
          {metrics.map((item) => (
            <Bar key={item.label} dataKey={item.label} name={item.label} fill={item.color} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
