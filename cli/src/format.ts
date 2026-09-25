/** Small, dependency-free helpers for human-readable output. */

export type Style = {
  bold: (s: string) => string;
  dim: (s: string) => string;
  green: (s: string) => string;
  yellow: (s: string) => string;
  red: (s: string) => string;
};

const wrap = (open: number, close: number) => (s: string) => `\u001b[${open}m${s}\u001b[${close}m`;

export function makeStyle(color: boolean): Style {
  if (!color) {
    const id = (s: string) => s;
    return { bold: id, dim: id, green: id, yellow: id, red: id };
  }
  return {
    bold: wrap(1, 22),
    dim: wrap(2, 22),
    green: wrap(32, 39),
    yellow: wrap(33, 39),
    red: wrap(31, 39),
  };
}

const visibleLength = (s: string) => s.replace(/\u001b\[\d+m/g, "").length;
const pad = (s: string, width: number) => s + " ".repeat(Math.max(0, width - visibleLength(s)));

function scalar(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (Array.isArray(value)) return value.map(scalar).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** A plain text table. Columns default to the scalar fields of the first row. */
export function table(rows: Record<string, unknown>[], columns?: string[], style?: Style): string {
  if (rows.length === 0) return "(none)";
  const cols =
    columns ??
    Object.keys(rows[0]!).filter((k) => {
      const v = rows[0]![k];
      return (
        v === null ||
        typeof v !== "object" ||
        (Array.isArray(v) && v.every((x) => typeof x !== "object"))
      );
    });
  const cells = rows.map((r) => cols.map((c) => truncate(scalar(r[c]), 48)));
  const widths = cols.map((c, i) =>
    Math.max(c.length, ...cells.map((row) => visibleLength(row[i]!))),
  );
  const header = cols.map((c, i) => pad(c, widths[i]!)).join("  ");
  const lines = cells.map((row) =>
    row
      .map((cell, i) => pad(cell, widths[i]!))
      .join("  ")
      .trimEnd(),
  );
  return [style ? style.bold(header.trimEnd()) : header.trimEnd(), ...lines].join("\n");
}

function truncate(s: string, max: number) {
  const oneLine = s.replace(/\s+/g, " ");
  return oneLine.length > max ? oneLine.slice(0, max - 1) + "…" : oneLine;
}

/** Any JSON value, readably: objects as `key: value` lines, arrays of objects as tables. */
export function generic(value: unknown, style: Style, indent = ""): string {
  if (Array.isArray(value)) {
    if (value.length === 0) return `${indent}(none)`;
    if (value.every((v) => v && typeof v === "object" && !Array.isArray(v))) {
      return table(value as Record<string, unknown>[], undefined, style)
        .split("\n")
        .map((l) => indent + l)
        .join("\n");
    }
    return value.map((v) => `${indent}- ${scalar(v)}`).join("\n");
  }
  if (value && typeof value === "object") {
    return Object.entries(value)
      .map(([k, v]) =>
        v && typeof v === "object" && !(Array.isArray(v) && v.every((x) => typeof x !== "object"))
          ? `${indent}${style.bold(k)}:\n${generic(v, style, indent + "  ")}`
          : `${indent}${style.bold(k)}: ${scalar(v)}`,
      )
      .join("\n");
  }
  return indent + scalar(value);
}
