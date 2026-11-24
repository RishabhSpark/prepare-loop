"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** The public header's links. Sections of the landing page are `/#…`; the rest are pages. */
const NAV = [
  { href: "/#revision", label: "Revision" },
  { href: "/#pipeline", label: "Pipeline" },
  { href: "/#features", label: "Features" },
  { href: "/install", label: "Install" },
  { href: "/docs/cli", label: "Docs" },
];

/** The page you're on is marked (and announced) the way the app's sidebar does it. */
function isCurrent(pathname: string, href: string) {
  if (href.startsWith("/#")) return false;
  const section = href.split("/")[1];
  return pathname === href || pathname.startsWith(`/${section}/`) || pathname === `/${section}`;
}

export function PublicNav({ variant }: { variant: "bar" | "row" }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Sections"
      className={
        variant === "bar"
          ? "text-mk-muted ml-3 hidden items-center gap-1 text-sm lg:flex"
          : "border-mk-line text-mk-muted flex gap-1 overflow-x-auto border-t px-3 py-1.5 text-[13.5px] whitespace-nowrap lg:hidden"
      }
    >
      {NAV.map((s) => {
        const current = isCurrent(pathname, s.href);
        return (
          <Link
            key={s.href}
            href={s.href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "hover:text-mk-ink rounded-md px-2.5 py-1 transition-colors",
              current && "bg-mk-card-2 text-mk-ink ring-mk-line font-medium ring-1",
            )}
          >
            {s.label}
          </Link>
        );
      })}
      {variant === "row" && (
        <Link
          href="/signin"
          className="hover:text-mk-ink rounded-md px-2.5 py-1 transition-colors sm:hidden"
        >
          Sign in
        </Link>
      )}
    </nav>
  );
}
