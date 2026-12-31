import { Link } from "react-router";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

// Module 8 — the building blocks of the dashboards and reports.
//
// How API data becomes a Recharts chart:
//   the backend sends   monthlyInquiries: [{ month: "2026-07", label: "Jul 2026", count: 4 }, …]
//   Recharts wants      data = an array of objects, one per bar  +  <Bar dataKey="count" />  +  <XAxis dataKey="label" />
// So the array goes straight in: each object = one column, dataKey picks which field is the height.

// Chart colours: checked with a colour-blind validator against the white card (both pass).
export const CHART = { main: "#1F7A55", second: "#C28A2C", grid: "#EFECE5", axis: "#5C635F" };

const num = (n) => new Intl.NumberFormat("en-PK").format(n ?? 0);

export function Card({ title, action, children, className = "", testId }) {
  return (
    <section className={`min-w-0 rounded-[10px] border border-line bg-white p-4 sm:p-5 ${className}`} data-testid={testId}>
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-[16px] font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

// A KPI tile: one headline number + one short line underneath (design: 6 cards in a grid)
export function KpiCard({ label, value, note, to, testId }) {
  const body = (
    <>
      <p className="text-[13px] font-medium text-ink-soft">{label}</p>
      <p className="mt-1 font-heading text-[28px] font-bold leading-tight tabular-nums text-ink" data-testid={testId ? `${testId}-value` : undefined}>
        {num(value)}
      </p>
      {note && <p className="mt-1 text-[13px] text-muted">{note}</p>}
    </>
  );
  const cls = "block min-w-0 rounded-[10px] border border-line bg-white p-4";
  return to ? (
    <Link to={to} className={`${cls} text-ink no-underline hover:border-primary hover:no-underline`} data-testid={testId}>
      {body}
    </Link>
  ) : (
    <div className={cls} data-testid={testId}>
      {body}
    </div>
  );
}

// Horizontal bars in plain HTML: one row per category, value at the bar's tip.
// rows: [{ key, label, value }] — bars are scaled to the biggest value.
export function BarList({ rows, testId, empty = "Nothing to show yet." }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (rows.length === 0 || max === 0) return <p className="text-muted">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2.5" data-testid={testId}>
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(84px,38%)_1fr] items-center gap-3" data-key={r.key}>
          <span className="truncate text-[13px] text-ink-soft" title={r.label}>
            {r.label}
          </span>
          <span className="flex min-w-0 items-center gap-2">
            <span
              className="h-3 rounded-r-[4px]"
              style={{ width: `${(r.value / max) * 80}%`, minWidth: r.value ? 4 : 0, background: CHART.main }}
              aria-hidden="true"
            />
            <span className="text-[13px] font-semibold tabular-nums text-ink">{num(r.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// The same numbers as a table (accessibility: screen readers, printing, exact values)
export function TableView({ columns, rows, caption }) {
  return (
    <details className="mt-3">
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-[13px] font-semibold text-primary">Show as table</summary>
      <div className="overflow-x-auto">
        <table className="mt-1 w-full text-left text-[13px]">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="bg-subtle">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={`px-3 py-2 font-semibold ${c.numeric ? "text-right" : ""}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-t border-line-soft">
                {columns.map((c) => (
                  <td key={c.key} className={`px-3 py-2 ${c.numeric ? "text-right tabular-nums" : ""}`}>
                    {c.numeric ? num(row[c.key]) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function ChartTooltip({ active, payload, label, names }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line bg-white px-3 py-2 text-[13px] shadow-sm">
      <p className="font-semibold text-ink">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-ink-soft">
          <span className="inline-block size-2.5 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
          {names?.[p.dataKey] ?? p.name}: <span className="font-semibold tabular-nums text-ink">{num(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

// Columns (Recharts). series: [{ key: "count", name: "Inquiries", color }]. One series → no legend.
export function ColumnChart({ data, xKey, series, height = 240, testId, ariaLabel }) {
  const names = Object.fromEntries(series.map((s) => [s.key, s.name]));
  return (
    <div style={{ width: "100%", height }} data-testid={testId} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }} barGap={2} barCategoryGap="25%">
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis dataKey={xKey} tickLine={false} axisLine={{ stroke: CHART.grid }} tick={{ fill: CHART.axis, fontSize: 12 }} interval="preserveStartEnd" minTickGap={8} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: CHART.axis, fontSize: 12 }} width={44} />
          <Tooltip cursor={{ fill: "rgba(14,59,46,0.06)" }} content={<ChartTooltip names={names} />} />
          {series.length > 1 && <Legend verticalAlign="top" align="right" height={28} iconType="square" wrapperStyle={{ fontSize: 12 }} formatter={(value) => <span style={{ color: CHART.axis }}>{value}</span>} />}
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export const LoadingBlock = ({ text = "Loading…" }) => (
  <p className="flex items-center gap-2 text-muted" role="status">
    <span className="inline-block size-4 animate-spin rounded-full border-2 border-line border-t-primary" aria-hidden="true" /> {text}
  </p>
);

export { num };
