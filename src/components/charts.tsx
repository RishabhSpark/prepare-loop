import { cn } from "@/lib/utils";

/**
 * Small, dependency-free charts: thin bars with rounded data ends, hairline grid, a
 * hover tooltip on every mark, a legend when there are two series, and a table view.
 */

export type Series = { key: string; label: string; className: string };

function TableView({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
}) {
  return (
    <details className="mt-2 text-xs">
      <summary className="text-muted-foreground cursor-pointer select-none">Show table</summary>
      <table className="mt-2 w-full border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b">
            {columns.map((c) => (
              <th key={c} className="py-1 pr-3 font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b last:border-0">
              {r.map((cell, j) => (
                <td key={j} className="py-1 pr-3 tabular-nums">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function Legend({ items }: { items: { label: string; swatch: React.ReactNode }[] }) {
  return (
    <ul className="text-muted-foreground mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.swatch}
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** A round axis maximum whose midpoint is also round (so ticks read 0 / 10 / 20). */
function niceMax(value: number) {
  if (value <= 2) return 2;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const m of [2, 4, 6, 8, 10]) if (m * magnitude >= value) return m * magnitude;
  return 20 * magnitude;
}

/**
 * Vertical columns grouped per category (1–2 series), with an optional target marker per
 * category (e.g. a weekly goal).
 */
export function ColumnChart({
  title,
  categories,
  series,
  values,
  target,
  unit = "",
  height = 160,
}: {
  title: string;
  categories: string[];
  series: Series[];
  /** values[series][category] */
  values: number[][];
  target?: { label: string; values: number[] };
  unit?: string;
  height?: number;
}) {
  const max = niceMax(Math.max(0, ...values.flat(), ...(target?.values ?? [])));
  const ticks = [0, max / 2, max];
  const fmt = (v: number) => `${Math.round(v)}${unit}`;

  return (
    <figure aria-label={title}>
      {(series.length > 1 || target) && (
        <Legend
          items={[
            ...series.map((s) => ({
              label: s.label,
              swatch: <span className={cn("size-2.5 rounded-sm", s.className)} />,
            })),
            ...(target
              ? [
                  {
                    label: target.label,
                    swatch: <span className="bg-foreground h-0.5 w-3 rounded" />,
                  },
                ]
              : []),
          ]}
        />
      )}
      <div className="flex gap-2">
        <div
          className="text-muted-foreground flex flex-col justify-between text-right text-[10px] tabular-nums"
          style={{ height }}
          aria-hidden
        >
          {[...ticks].reverse().map((t) => (
            <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {fmt(t)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative border-b" style={{ height }}>
            {ticks.slice(1).map((t) => (
              <div
                key={t}
                className="border-border absolute inset-x-0 border-t"
                style={{ bottom: `${(t / max) * 100}%` }}
                aria-hidden
              />
            ))}
            <div className="absolute inset-0 flex items-end">
              {categories.map((cat, ci) => (
                <div
                  key={cat}
                  className="relative flex h-full flex-1 items-end justify-center gap-0.5"
                >
                  {series.map((s, si) => {
                    const v = values[si]?.[ci] ?? 0;
                    return (
                      <div
                        key={s.key}
                        className={cn(
                          "group relative w-full max-w-6 rounded-t-[4px] transition-opacity hover:opacity-80",
                          s.className,
                        )}
                        style={{ height: `${(v / max) * 100}%`, minHeight: v > 0 ? 2 : 0 }}
                        title={`${cat} · ${s.label}: ${fmt(v)}`}
                      />
                    );
                  })}
                  {target && (
                    <div
                      className="bg-foreground absolute inset-x-[15%] h-0.5 rounded"
                      style={{ bottom: `${((target.values[ci] ?? 0) / max) * 100}%` }}
                      title={`${cat} · ${target.label}: ${fmt(target.values[ci] ?? 0)}`}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="text-muted-foreground mt-1 flex text-[10px]">
            {categories.map((c) => (
              <span key={c} className="flex-1 truncate text-center">
                {c}
              </span>
            ))}
          </div>
        </div>
      </div>
      <TableView
        caption={title}
        columns={["", ...series.map((s) => s.label), ...(target ? [target.label] : [])]}
        rows={categories.map((c, ci) => [
          c,
          ...series.map((_, si) => fmt(values[si]?.[ci] ?? 0)),
          ...(target ? [fmt(target.values[ci] ?? 0)] : []),
        ])}
      />
    </figure>
  );
}

/** Horizontal bars with the value at the tip (single series). */
export function BarList({
  title,
  rows,
  max,
  className = "bg-series-1",
}: {
  title: string;
  rows: { label: string; value: number; display: string; note?: string }[];
  max?: number;
  className?: string;
}) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <figure aria-label={title}>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li
            key={r.label}
            className="grid grid-cols-[minmax(6rem,10rem)_1fr] items-center gap-3 text-sm"
          >
            <span className="truncate" title={r.label}>
              {r.label}
            </span>
            <div className="flex items-center gap-2">
              <div
                className={cn("h-3 rounded-r-[4px] hover:opacity-80", className)}
                style={{ width: `${(r.value / top) * 85}%`, minWidth: r.value > 0 ? 2 : 0 }}
                title={`${r.label}: ${r.display}${r.note ? ` (${r.note})` : ""}`}
              />
              <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                {r.display}
                {r.note && <span className="ml-1 opacity-70">{r.note}</span>}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <TableView
        caption={title}
        columns={["", "Value", ...(rows.some((r) => r.note) ? ["Note"] : [])]}
        rows={rows.map((r) => [
          r.label,
          r.display,
          ...(rows.some((x) => x.note) ? [r.note ?? ""] : []),
        ])}
      />
    </figure>
  );
}
