"use client";

import Link from "next/link";
import { BrandName } from "@/components/brand";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, isActive } from "./nav";

export function Sidebar({
  footer,
  counts = {},
}: {
  footer: React.ReactNode;
  /** Small counters shown next to nav items, keyed by href. */
  counts?: Record<string, number>;
}) {
  const pathname = usePathname();

  return (
    <aside className="bg-sidebar text-sidebar-foreground border-sidebar-border sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r md:flex">
      <Link href="/today" className="px-4 py-4 text-[17px]">
        <BrandName />
      </Link>
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2" aria-label="Main">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                active && "bg-sidebar-accent text-sidebar-accent-foreground font-medium",
              )}
            >
              <Icon className="size-4" />
              {label}
              {(counts[href] ?? 0) > 0 && (
                <span className="bg-primary text-primary-foreground ml-auto rounded-full px-1.5 text-[10px] leading-4 font-medium tabular-nums">
                  {counts[href]}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-sidebar-border border-t p-2">{footer}</div>
    </aside>
  );
}
