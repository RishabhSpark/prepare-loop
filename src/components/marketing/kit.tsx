import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Shared pieces for the public pages (landing and sign-in). These have their own surface
 * — the `mk-*` tokens in globals.css — rather than the signed-in app's neutral theme.
 */

/** The loop: an open ring with the accent arc that closes it. */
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
        stroke="var(--mk-ember)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="11" cy="11" r="2.1" fill="var(--mk-ember)" />
    </svg>
  );
}

export function Wordmark({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 text-[15.5px] font-semibold tracking-tight",
        "focus-visible:outline-mk-ember rounded focus-visible:outline-2 focus-visible:outline-offset-4",
        className,
      )}
    >
      <LoopMark />
      Prepare Loop
    </Link>
  );
}

/** The uppercase mono label that opens a section. */
export function Eyebrow({
  children,
  tone = "ember",
  className,
}: {
  children: React.ReactNode;
  /** `on-dark` for panels that stay dark in both themes. */
  tone?: "ember" | "muted" | "on-dark";
  className?: string;
}) {
  return (
    <p
      className={cn(
        "font-mono text-[10.5px] tracking-[0.16em] uppercase",
        tone === "ember"
          ? "text-mk-ember"
          : tone === "on-dark"
            ? "text-mk-ember-on-dark"
            : "text-mk-muted",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "border-mk-line-2 bg-mk-card-2 text-mk-ink-2 rounded border px-1.5 py-1 font-mono text-[10.5px] leading-none whitespace-nowrap",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

const ctaBase =
  "inline-flex h-11 shrink-0 items-center justify-center gap-2.5 rounded-md px-5 text-[15px] font-medium tracking-tight transition-colors active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-ember";

/** Filled accent button. Dark text on ember in dark mode, where white would be unreadable. */
export const ctaSolid = cn(
  ctaBase,
  "bg-mk-ember text-white hover:bg-mk-ember-ink dark:text-mk-ground dark:hover:bg-mk-ember-ink",
);

export const ctaLine = cn(
  ctaBase,
  "border-mk-line-2 text-mk-ink hover:border-mk-ink hover:bg-mk-card border",
);
