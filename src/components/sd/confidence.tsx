import { CONFIDENCE_LABELS } from "@/core/system-design";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";

export function ConfidenceDots({ value }: { value: number }) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={`Confidence ${value} of 5 (${CONFIDENCE_LABELS[value]})`}
      title={`${value}/5 · ${CONFIDENCE_LABELS[value]}`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className={cn(
            "size-2 rounded-full",
            i <= value
              ? value <= 2
                ? "bg-rose-500"
                : value === 3
                  ? "bg-amber-500"
                  : "bg-emerald-500"
              : "bg-muted-foreground/25",
          )}
        />
      ))}
    </span>
  );
}

export function RatingSelect({
  id,
  name,
  defaultValue,
  labels = CONFIDENCE_LABELS,
  placeholder = "Pick…",
}: {
  id: string;
  name: string;
  defaultValue?: number;
  labels?: Record<number, string>;
  placeholder?: string;
}) {
  return (
    <NativeSelect className="w-full" id={id} name={name} defaultValue={defaultValue ?? ""} required>
      <option value="" disabled>
        {placeholder}
      </option>
      {[1, 2, 3, 4, 5].map((i) => (
        <option key={i} value={i}>
          {i} · {labels[i]}
        </option>
      ))}
    </NativeSelect>
  );
}
