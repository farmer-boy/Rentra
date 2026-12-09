import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  ChevronRight,
  Download,
  FileSignature,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { adminAPI, type AdminAnalyticsResponse } from '../../api/admin';
import { useNavigate } from 'react-router-dom';

type Bucket = { bucket: string; count: number };
type Group = 'day' | 'week' | 'month' | 'year';
type Preset = 'today' | '7d' | '30d' | 'month' | '3m' | 'year' | 'custom';

const DAY = 86_400_000;
const palette = [
  '#2563eb',
  '#7c3aed',
  '#059669',
  '#d97706',
  '#db2777',
  '#0891b2',
  '#4f46e5',
  '#64748b',
];

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}
function getPresetRange(preset: Preset) {
  const today = new Date();
  const to = isoDate(today);
  const start = new Date(`${to}T00:00:00.000Z`);
  if (preset === 'today') return { from: to, to };
  if (preset === '7d')
    return { from: isoDate(new Date(start.getTime() - 6 * DAY)), to };
  if (preset === '30d')
    return { from: isoDate(new Date(start.getTime() - 29 * DAY)), to };
  if (preset === 'month') return { from: `${to.slice(0, 7)}-01`, to };
  if (preset === '3m')
    return { from: isoDate(new Date(start.getTime() - 89 * DAY)), to };
  if (preset === 'year') return { from: `${today.getUTCFullYear()}-01-01`, to };
  return { from: isoDate(new Date(start.getTime() - 29 * DAY)), to };
}

function maxValue(series: Bucket[]) {
  return Math.max(1, ...series.map((item) => item.count));
}
function xAt(index: number, length: number, left = 54, right = 14) {
  return left + (index / Math.max(1, length - 1)) * (800 - left - right);
}
function yAt(value: number, max: number, top = 14, bottom = 38) {
  return top + (1 - value / max) * (240 - top - bottom);
}
function labelDate(value: string, group: Group) {
  const date = new Date(value);
  const opts: Intl.DateTimeFormatOptions =
    group === 'year'
      ? { year: 'numeric', timeZone: 'Asia/Karachi' }
      : group === 'month'
        ? { month: 'short', year: '2-digit', timeZone: 'Asia/Karachi' }
        : { month: 'short', day: 'numeric', timeZone: 'Asia/Karachi' };
  return new Intl.DateTimeFormat('en-PK', opts).format(date);
}
function labelCount(value: number) {
  return new Intl.NumberFormat('en-PK').format(value);
}

function EmptyChart() {
  return (
    <div className="grid h-64 place-items-center rounded-xl border border-dashed border-border text-sm text-text-muted">
      No data for this period
    </div>
  );
}

function LoadingChart() {
  return (
    <div
      role="status"
      aria-label="Loading chart"
      className="h-64 animate-pulse rounded-xl bg-surface2"
    />
  );
}

function ChartCard({
  title,
  subtitle,
  loading,
  hasData,
  children,
}: {
  title: string;
  subtitle?: string;
  loading: boolean;
  hasData: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <div className="mb-4">
        <h2 className="font-bold text-text">{title}</h2>
        {subtitle && <p className="mt-1 text-xs text-text-muted">{subtitle}</p>}
      </div>
      {loading ? <LoadingChart /> : hasData ? children : <EmptyChart />}
    </section>
  );
}

function Legend({
  items,
}: {
  items: Array<{ name: string; color: string; marker?: 'line' | 'square' }>;
}) {
  return (
    <div
      className="mb-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-text-muted"
      aria-label="Chart legend"
    >
      {items.map((item) => (
        <span key={item.name} className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`${item.marker === 'line' ? 'h-0.5 w-4' : 'h-2.5 w-2.5 rounded-sm'}`}
            style={{ backgroundColor: item.color }}
          />
          {item.name}
        </span>
      ))}
    </div>
  );
}

function Axis({ labels, group }: { labels: Bucket[]; group: Group }) {
  const every = Math.max(1, Math.ceil(labels.length / 8));
  return (
    <g aria-hidden="true">
      {[0, 1, 2, 3].map((tick) => {
        const y = 14 + (tick / 3) * 188;
        return (
          <g key={tick}>
            <line
              x1="54"
              x2="786"
              y1={y}
              y2={y}
              stroke="#dbe3ec"
              strokeDasharray="4 5"
            />
            <text
              x="46"
              y={y + 4}
              textAnchor="end"
              fill="#64748b"
              fontSize="10"
            >
              {tick === 0 ? 'max' : tick === 3 ? '0' : ''}
            </text>
          </g>
        );
      })}
      {labels.map(
        (item, index) =>
          (index % every === 0 || index === labels.length - 1) && (
            <text
              key={item.bucket}
              x={xAt(index, labels.length)}
              y="230"
              textAnchor="middle"
              fill="#64748b"
              fontSize="9"
            >
              {labelDate(item.bucket, group)}
            </text>
          ),
      )}
    </g>
  );
}

function LineChart({
  series,
  group,
}: {
  series: Array<{ name: string; values: Bucket[]; color: string }>;
  group: Group;
}) {
  const all = series.flatMap((item) => item.values);
  const max = maxValue(all);
  const length = Math.max(0, ...series.map((item) => item.values.length));
  if (!length || all.every((item) => item.count === 0)) return <EmptyChart />;
  const labels = series[0].values;
  return (
    <div>
      <Legend
        items={series.map((item) => ({
          name: item.name,
          color: item.color,
          marker: 'line',
        }))}
      />
      <svg
        viewBox="0 0 800 250"
        className="h-64 w-full"
        role="img"
        aria-label="New users by date, split by role"
      >
        <Axis labels={labels} group={group} />
        <text
          x="12"
          y="120"
          transform="rotate(-90 12 120)"
          fill="#64748b"
          fontSize="10"
        >
          New users
        </text>
        {series.map((item) => {
          const path = item.values
            .map(
              (point, index) =>
                `${index ? 'L' : 'M'} ${xAt(index, item.values.length)} ${yAt(point.count, max)}`,
            )
            .join(' ');
          return (
            <g key={item.name}>
              <path
                d={path}
                fill="none"
                stroke={item.color}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {item.values.map((point, index) => (
                <circle
                  key={point.bucket}
                  cx={xAt(index, item.values.length)}
                  cy={yAt(point.count, max)}
                  r="3.5"
                  fill={item.color}
                >
                  <title>{`${item.name} · ${labelDate(point.bucket, group)}: ${labelCount(point.count)}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function BarChart({
  values,
  group,
  color = '#2563eb',
  label = 'Listings',
}: {
  values: Bucket[];
  group: Group;
  color?: string;
  label?: string;
}) {
  if (!values.length || values.every((item) => item.count === 0))
    return <EmptyChart />;
  const max = maxValue(values);
  const barWidth = Math.max(2, Math.min(24, 660 / values.length));
  return (
    <svg
      viewBox="0 0 800 250"
      className="h-64 w-full"
      role="img"
      aria-label={`${label} by ${group}`}
    >
      <Axis labels={values} group={group} />
      <text
        x="12"
        y="120"
        transform="rotate(-90 12 120)"
        fill="#64748b"
        fontSize="10"
      >
        Count
      </text>
      {values.map((item, index) => {
        const y = yAt(item.count, max);
        return (
          <rect
            key={item.bucket}
            x={xAt(index, values.length) - barWidth / 2}
            y={y}
            width={barWidth}
            height={202 - y}
            rx="2"
            fill={color}
          >
            <title>{`${label} · ${labelDate(item.bucket, group)}: ${labelCount(item.count)}`}</title>
          </rect>
        );
      })}
    </svg>
  );
}

function StackedBarChart({
  data,
  group,
}: {
  data: Record<string, Bucket[]>;
  group: Group;
}) {
  const statuses = Object.entries(data);
  const labels = statuses[0]?.[1] ?? [];
  if (
    !labels.length ||
    statuses.every(([, values]) => values.every((item) => item.count === 0))
  )
    return <EmptyChart />;
  const colors = statuses.map(([,], index) => palette[index % palette.length]);
  const maximum = Math.max(
    1,
    ...labels.map((_, index) =>
      statuses.reduce(
        (sum, [, values]) => sum + (values[index]?.count ?? 0),
        0,
      ),
    ),
  );
  const barWidth = Math.max(3, Math.min(22, 650 / labels.length));
  return (
    <div>
      <Legend
        items={statuses.map(([name], index) => ({
          name: name.replaceAll('_', ' ').toLowerCase(),
          color: colors[index],
        }))}
      />
      <svg
        viewBox="0 0 800 250"
        className="h-64 w-full"
        role="img"
        aria-label={`Agreements by status and ${group}`}
      >
        <Axis labels={labels} group={group} />
        <text
          x="12"
          y="120"
          transform="rotate(-90 12 120)"
          fill="#64748b"
          fontSize="10"
        >
          Agreements
        </text>
        {labels.map((label, index) => {
          let cursorY = 202;
          return (
            <g key={label.bucket}>
              {statuses.map(([status, values], statusIndex) => {
                const count = values[index]?.count ?? 0;
                const height = (count / maximum) * 188;
                cursorY -= height;
                return (
                  <rect
                    key={status}
                    x={xAt(index, labels.length) - barWidth / 2}
                    y={cursorY}
                    width={barWidth}
                    height={height}
                    fill={colors[statusIndex]}
                  >
                    <title>{`${status} · ${labelDate(label.bucket, group)}: ${labelCount(count)}`}</title>
                  </rect>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function AreaChart({ values, group }: { values: Bucket[]; group: Group }) {
  if (!values.length || values.every((item) => item.count === 0))
    return <EmptyChart />;
  const max = maxValue(values);
  const line = values
    .map(
      (item, index) =>
        `${index ? 'L' : 'M'} ${xAt(index, values.length)} ${yAt(item.count, max)}`,
    )
    .join(' ');
  const area = `${line} L ${xAt(values.length - 1, values.length)} 202 L ${xAt(0, values.length)} 202 Z`;
  return (
    <svg
      viewBox="0 0 800 250"
      className="h-64 w-full"
      role="img"
      aria-label="Cumulative total users"
    >
      <defs>
        <linearGradient id="growth-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#2563eb" stopOpacity=".28" />
          <stop offset="100%" stopColor="#2563eb" stopOpacity=".02" />
        </linearGradient>
      </defs>
      <Axis labels={values} group={group} />
      <text
        x="12"
        y="120"
        transform="rotate(-90 12 120)"
        fill="#64748b"
        fontSize="10"
      >
        Total users
      </text>
      <path d={area} fill="url(#growth-fill)" />
      <path d={line} fill="none" stroke="#2563eb" strokeWidth="3" />
      {values.map((item, index) => (
        <circle
          key={item.bucket}
          cx={xAt(index, values.length)}
          cy={yAt(item.count, max)}
          r="3"
          fill="#1d4ed8"
        >
          <title>{`${labelDate(item.bucket, group)}: ${labelCount(item.count)} users total`}</title>
        </circle>
      ))}
    </svg>
  );
}

function DonutChart({
  data,
  label,
}: {
  data: Array<{ name: string; count: number }>;
  label: string;
}) {
  const visible = data.filter((item) => item.count > 0);
  const total = visible.reduce((sum, item) => sum + item.count, 0);
  if (!total) return <EmptyChart />;
  const circumference = 2 * Math.PI * 76;
  let offset = 0;
  const arcs = visible.map((item, index) => {
    const length = (item.count / total) * circumference;
    const arc = {
      ...item,
      color: palette[index % palette.length],
      length,
      offset,
    };
    offset += length;
    return arc;
  });
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-5 sm:flex-row sm:justify-around">
      <svg
        viewBox="0 0 200 200"
        className="h-48 w-48 shrink-0"
        role="img"
        aria-label={`${label}: ${labelCount(total)} total`}
      >
        <circle
          cx="100"
          cy="100"
          r="76"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="24"
        />
        {arcs.map((arc) => (
          <circle
            key={arc.name}
            cx="100"
            cy="100"
            r="76"
            fill="none"
            stroke={arc.color}
            strokeWidth="24"
            strokeDasharray={`${arc.length} ${circumference - arc.length}`}
            strokeDashoffset={-arc.offset}
            transform="rotate(-90 100 100)"
          >
            <title>{`${arc.name.replaceAll('_', ' ')}: ${labelCount(arc.count)}`}</title>
          </circle>
        ))}
        <text x="100" y="96" textAnchor="middle" fill="#0f172a" fontSize="12">
          Total
        </text>
        <text
          x="100"
          y="118"
          textAnchor="middle"
          fill="#0f172a"
          fontSize="18"
          fontWeight="700"
        >
          {labelCount(total)}
        </text>
      </svg>
      <ul className="grid max-h-52 w-full grid-cols-1 gap-2 overflow-auto text-xs sm:max-w-52">
        {arcs.map((arc) => (
          <li
            key={arc.name}
            className="flex items-center justify-between gap-3"
          >
            <span className="inline-flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: arc.color }}
              />
              {arc.name.replaceAll('_', ' ')}
            </span>
            <strong>{labelCount(arc.count)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

function VerificationChart({
  data,
}: {
  data: Array<{ name: string; count: number }>;
}) {
  const submitted = data.reduce((sum, item) => sum + item.count, 0);
  if (!submitted) return <EmptyChart />;
  const stages = [
    { name: 'Submitted total', count: submitted },
    ...['PENDING', 'APPROVED', 'REJECTED'].map((name) => ({
      name,
      count: data.find((item) => item.name === name)?.count ?? 0,
    })),
  ];
  const max = maxValue(
    stages.map((item) => ({ bucket: item.name, count: item.count })),
  );
  return (
    <div
      className="space-y-3 py-2"
      role="img"
      aria-label="Verification submission counts by status"
    >
      {stages.map((item, index) => (
        <div
          key={item.name}
          className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-3 text-xs"
        >
          <span className="text-text-muted">
            {item.name.replaceAll('_', ' ')}
          </span>
          <div className="h-3 rounded bg-surface2">
            <div
              className="h-3 rounded"
              style={{
                width: `${Math.max(item.count ? 2 : 0, (item.count / max) * 100)}%`,
                backgroundColor: palette[index],
              }}
            >
              <title>{`${item.name}: ${labelCount(item.count)}`}</title>
            </div>
          </div>
          <strong className="text-right tabular-nums">
            {labelCount(item.count)}
          </strong>
        </div>
      ))}
    </div>
  );
}

function KpiCard({
  title,
  value,
  previous,
  changePercent,
  icon: Icon,
  onClick,
  format = 'count',
}: {
  title: string;
  value: number;
  previous: number;
  changePercent: number | null;
  icon: typeof Users;
  onClick: () => void;
  format?: 'count' | 'currency';
}) {
  const display =
    format === 'currency' ? `PKR ${labelCount(value)}` : labelCount(value);
  const variation =
    changePercent === null
      ? 'New this period'
      : `${changePercent > 0 ? '+' : ''}${changePercent}% vs previous period`;
  const TrendIcon =
    changePercent !== null && changePercent < 0 ? ArrowDownRight : ArrowUpRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Open ${title} records`}
      className="group rounded-2xl border border-border bg-surface p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:p-5"
    >
      <span className="flex items-start justify-between gap-3">
        <span>
          <span className="block text-sm font-medium text-text-muted">
            {title}
          </span>
          <span className="mt-3 block text-2xl font-bold tracking-tight text-text sm:text-3xl">
            {display}
          </span>
        </span>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
          <Icon size={19} aria-hidden="true" />
        </span>
      </span>
      <span className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3 text-xs text-text-muted">
        <span className="inline-flex items-center gap-1">
          <TrendIcon size={14} aria-hidden="true" />
          {variation}
          <span className="sr-only">
            Previous period value {labelCount(previous)}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
          Open records
          <ChevronRight size={14} aria-hidden="true" />
        </span>
      </span>
    </button>
  );
}

export default function Analytics() {
  const navigate = useNavigate();
  const initial = getPresetRange('30d');
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [groupBy, setGroupBy] = useState<Group>('day');
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const durationDays = useMemo(
    () =>
      (new Date(`${to}T00:00:00Z`).getTime() -
        new Date(`${from}T00:00:00Z`).getTime()) /
      DAY,
    [from, to],
  );
  const overTwoYears = useMemo(() => {
    const begin = new Date(`${from}T00:00:00Z`);
    const limit = new Date(begin);
    limit.setUTCFullYear(limit.getUTCFullYear() + 2);
    return new Date(`${to}T00:00:00Z`) > limit;
  }, [from, to]);
  const validationError =
    !from || !to
      ? 'Choose both a start and end date.'
      : from > to
        ? 'Start date must be on or before end date.'
        : durationDays > 1827
          ? 'The maximum date range is five years.'
          : '';

  const load = useCallback(async () => {
    if (validationError) {
      setLoading(false);
      setError(validationError);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await adminAPI.getAnalytics({
        from,
        to,
        groupBy: overTwoYears ? 'year' : groupBy,
      });
      setData(response);
    } catch (cause) {
      const message = (cause as { message?: string })?.message;
      setError(
        message ||
          'Analytics could not be loaded. The backend may be waking up; try again shortly.',
      );
    } finally {
      setLoading(false);
    }
  }, [from, to, groupBy, overTwoYears, validationError, retryKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const choosePreset = (value: Preset) => {
    setPreset(value);
    if (value !== 'custom') {
      const range = getPresetRange(value);
      setFrom(range.from);
      setTo(range.to);
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const series = data.timeSeries;
    const agreementStatuses = Object.keys(series.agreements);
    const headers = [
      'bucket',
      'new_users',
      'tenants',
      'landlords',
      'active_listings_posted',
      'rental_requests',
      'cumulative_users',
      ...agreementStatuses.map(
        (status) => `agreements_${status.toLowerCase()}`,
      ),
    ];
    const rows = series.users.total.map((point, index) => {
      const values: Array<string | number> = [
        point.bucket,
        point.count,
        series.users.tenants[index]?.count ?? 0,
        series.users.landlords[index]?.count ?? 0,
        series.listings[index]?.count ?? 0,
        series.rentalRequests[index]?.count ?? 0,
        series.cumulativeUsers[index]?.count ?? 0,
      ];
      for (const status of agreementStatuses)
        values.push(series.agreements[status][index]?.count ?? 0);
      return values;
    });
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','),
      )
      .join('\r\n');
    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `rentra-analytics-${from}-to-${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const kpis = data?.kpis;
  return (
    <main className="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-700">
            Platform insights
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-text">
            Analytics
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            Aggregated Rentra activity for the selected dates. No personal
            information is displayed.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={!data || loading}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-text disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download size={16} />
          Export CSV
        </button>
      </header>

      <section
        aria-label="Analytics filters"
        className="grid gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm md:grid-cols-2 xl:grid-cols-[minmax(250px,1fr)_minmax(180px,0.55fr)_minmax(160px,0.5fr)_auto]"
      >
        <label className="block text-xs font-semibold text-text-muted">
          Date range
          <select
            aria-label="Date range preset"
            value={preset}
            onChange={(event) => choosePreset(event.target.value as Preset)}
            className="mt-1.5 block w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-text"
          >
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="month">This month</option>
            <option value="3m">Last 3 months</option>
            <option value="year">This year</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <label className="block text-xs font-semibold text-text-muted">
          From
          <input
            aria-label="From date"
            type="date"
            value={from}
            onChange={(event) => {
              setPreset('custom');
              setFrom(event.target.value);
            }}
            className="mt-1.5 block w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-text"
          />
        </label>
        <label className="block text-xs font-semibold text-text-muted">
          To
          <input
            aria-label="To date"
            type="date"
            value={to}
            onChange={(event) => {
              setPreset('custom');
              setTo(event.target.value);
            }}
            className="mt-1.5 block w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-text"
          />
        </label>
        <label className="block text-xs font-semibold text-text-muted">
          Group by
          <select
            aria-label="Group time buckets by"
            value={overTwoYears ? 'year' : groupBy}
            disabled={overTwoYears}
            onChange={(event) => setGroupBy(event.target.value as Group)}
            className="mt-1.5 block w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-text disabled:opacity-60"
          >
            <option value="day">Day</option>
            <option value="week">Week</option>
            <option value="month">Month</option>
            {overTwoYears && (
              <option value="year">Year (range over 2 years)</option>
            )}
          </select>
        </label>
      </section>
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setRetryKey((value) => value + 1)}
            className="inline-flex items-center gap-2 font-semibold"
          >
            <RefreshCw size={15} />
            Retry
          </button>
        </div>
      )}

      <section
        aria-label="Key performance indicators"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
      >
        {loading || !kpis ? (
          <>
            {Array.from({ length: 6 }, (_, index) => (
              <div
                key={index}
                aria-label="Loading metric"
                className="h-36 animate-pulse rounded-2xl border border-border bg-surface2"
              />
            ))}
          </>
        ) : (
          <>
            <KpiCard
              title="New users"
              value={kpis.newUsers.value}
              previous={kpis.newUsers.previous}
              changePercent={kpis.newUsers.changePercent}
              icon={Users}
              onClick={() => navigate('/admin/users')}
            />
            <KpiCard
              title="Active listings posted"
              value={kpis.activeListingsPosted.value}
              previous={kpis.activeListingsPosted.previous}
              changePercent={kpis.activeListingsPosted.changePercent}
              icon={Building2}
              onClick={() =>
                navigate('/admin/listings?publicationStatus=PUBLISHED')
              }
            />
            <KpiCard
              title="New agreements"
              value={kpis.newAgreements.value}
              previous={kpis.newAgreements.previous}
              changePercent={kpis.newAgreements.changePercent}
              icon={FileSignature}
              onClick={() => navigate('/admin/agreements')}
            />
            <KpiCard
              title="Rental requests"
              value={kpis.rentalRequests.value}
              previous={kpis.rentalRequests.previous}
              changePercent={kpis.rentalRequests.changePercent}
              icon={Activity}
              onClick={() => navigate('/admin/rental-requests')}
            />
            <KpiCard
              title="Open disputes / reports"
              value={kpis.openDisputesAndReports.value}
              previous={kpis.openDisputesAndReports.previous}
              changePercent={kpis.openDisputesAndReports.changePercent}
              icon={ShieldCheck}
              onClick={() => navigate('/admin/disputes/open')}
            />
            <KpiCard
              title="Gross payments received"
              value={kpis.revenue.value}
              previous={kpis.revenue.previous}
              changePercent={kpis.revenue.changePercent}
              icon={ArrowRight}
              onClick={() => navigate('/admin/payments')}
              format="currency"
            />
          </>
        )}
      </section>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <ChartCard
          title="New users over time"
          subtitle="Role-specific registrations in the selected period"
          loading={loading}
          hasData={Boolean(data?.timeSeries.users.total.length)}
        >
          {data && (
            <LineChart
              group={data.range.groupBy}
              series={[
                {
                  name: 'Tenants',
                  values: data.timeSeries.users.tenants,
                  color: '#2563eb',
                },
                {
                  name: 'Landlords',
                  values: data.timeSeries.users.landlords,
                  color: '#7c3aed',
                },
              ]}
            />
          )}
        </ChartCard>
        <ChartCard
          title="New active listings"
          subtitle="Listings currently published, grouped by posting date"
          loading={loading}
          hasData={Boolean(data?.timeSeries.listings.length)}
        >
          {data && (
            <BarChart
              values={data.timeSeries.listings}
              group={data.range.groupBy}
              label="Published listing"
            />
          )}
        </ChartCard>
        <ChartCard
          title="Agreements by status"
          subtitle="Agreement records created in each time bucket"
          loading={loading}
          hasData={Boolean(
            data && Object.values(data.timeSeries.agreements).flat().length,
          )}
        >
          {data && (
            <StackedBarChart
              data={data.timeSeries.agreements}
              group={data.range.groupBy}
            />
          )}
        </ChartCard>
        <ChartCard
          title="Cumulative user growth"
          subtitle="All users registered up to each bucket in the selected period"
          loading={loading}
          hasData={Boolean(data?.timeSeries.cumulativeUsers.length)}
        >
          {data && (
            <AreaChart
              values={data.timeSeries.cumulativeUsers}
              group={data.range.groupBy}
            />
          )}
        </ChartCard>
        <ChartCard
          title="Users by role"
          subtitle="New user accounts created in this date range"
          loading={loading}
          hasData={Boolean(data?.breakdowns.usersByRole.length)}
        >
          {data && (
            <DonutChart
              data={data.breakdowns.usersByRole}
              label="Users by role"
            />
          )}
        </ChartCard>
        <ChartCard
          title="Listings by property type"
          subtitle="New listings that are currently published"
          loading={loading}
          hasData={Boolean(data?.breakdowns.listingsByType.length)}
        >
          {data && (
            <DonutChart
              data={data.breakdowns.listingsByType}
              label="Published listings by type"
            />
          )}
        </ChartCard>
        <ChartCard
          title="Top cities by listings"
          subtitle="Up to five cities with published postings in this range"
          loading={loading}
          hasData={Boolean(data?.breakdowns.topCities.length)}
        >
          {data && (
            <div className="space-y-3 py-2">
              {data.breakdowns.topCities.map((item, index) => {
                const max = Math.max(
                  1,
                  ...data.breakdowns.topCities.map((entry) => entry.count),
                );
                return (
                  <div
                    key={item.name}
                    className="grid grid-cols-[minmax(5rem,8rem)_1fr_3rem] items-center gap-3 text-sm"
                  >
                    <span className="truncate text-text-muted">
                      {item.name}
                    </span>
                    <div className="h-3 rounded bg-surface2">
                      <div
                        className="h-3 rounded"
                        style={{
                          width: `${(item.count / max) * 100}%`,
                          backgroundColor: palette[index],
                        }}
                        title={`${item.name}: ${labelCount(item.count)}`}
                      />
                    </div>
                    <strong className="text-right tabular-nums">
                      {labelCount(item.count)}
                    </strong>
                  </div>
                );
              })}
            </div>
          )}
        </ChartCard>
        <ChartCard
          title="Verification pipeline"
          subtitle="Submissions grouped by their current status"
          loading={loading}
          hasData={Boolean(data?.breakdowns.verificationPipeline.length)}
        >
          {data && (
            <VerificationChart data={data.breakdowns.verificationPipeline} />
          )}
        </ChartCard>
      </div>
      {data && (
        <p className="flex items-start gap-2 pb-2 text-xs leading-5 text-text-muted">
          <CalendarDays size={15} className="mt-0.5 shrink-0" />
          Dates are aggregated in UTC and chart labels display in Asia/Karachi.{' '}
          {data.notes.revenue}
        </p>
      )}
    </main>
  );
}
