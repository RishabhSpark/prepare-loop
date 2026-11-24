import { cn } from "@/lib/utils";

/**
 * The Prepare Loop mark: an open ring with the ember arc that closes it, and the dot at its
 * centre. The ring takes the text colour; the arc and dot are the brand ember. The same
 * geometry is in `src/app/icon.svg` and `docs/brand/`, so keep them in step.
 */
export function LoopMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 22 22"
      fill="none"
      aria-hidden="true"
      className={cn("size-[22px] shrink-0", className)}
    >
      <circle cx="11" cy="11" r="8.4" stroke="currentColor" strokeWidth="1.6" opacity="0.28" />
      <path
        d="M11 2.6a8.4 8.4 0 0 1 8.1 6.2"
        stroke="var(--brand)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="11" cy="11" r="2.1" fill="var(--brand)" />
    </svg>
  );
}

/** The mark and the name, as they appear at the top of every page. */
export function BrandName({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5 font-semibold tracking-tight", className)}>
      <LoopMark />
      Prepare Loop
    </span>
  );
}
