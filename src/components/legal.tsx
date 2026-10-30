import Link from "next/link";
import type { ReactNode } from "react";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="flex flex-col gap-4 text-sm leading-relaxed">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
    </article>
  );
}

export const H2 = ({ children }: { children: ReactNode }) => (
  <h2 className="mt-4 text-lg font-semibold tracking-tight">{children}</h2>
);

export const P = ({ children }: { children: ReactNode }) => <p>{children}</p>;

export const UL = ({ children }: { children: ReactNode }) => (
  <ul className="ml-5 flex list-disc flex-col gap-1.5">{children}</ul>
);

const linkClass = "hover:text-foreground underline-offset-4 hover:underline";

/** Links to the legal pages, for footers. */
export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={className}>
      <Link href="/privacy" className={linkClass}>
        Privacy
      </Link>
      <Link href="/terms" className={linkClass}>
        Terms
      </Link>
    </nav>
  );
}
