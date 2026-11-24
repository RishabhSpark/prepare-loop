"use client";

import { Menu } from "lucide-react";
import { BrandName } from "@/components/brand";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, isActive } from "./nav";

/** Menu button and slide-in navigation for small screens (the sidebar is hidden there). */
export function MobileNav({
  footer,
  counts = {},
}: {
  footer: React.ReactNode;
  counts?: Record<string, number>;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <Button variant="ghost" size="icon-sm" className="md:hidden" aria-label="Open navigation">
          <Menu />
        </Button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/50" />
        <DialogPrimitive.Content className="bg-sidebar text-sidebar-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r shadow-lg duration-200">
          <DialogPrimitive.Title className="px-4 py-4 text-[17px]">
            <BrandName />
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Main navigation
          </DialogPrimitive.Description>
          <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2" aria-label="Main">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-2 text-sm",
                    "hover:bg-sidebar-accent",
                    active && "bg-sidebar-accent font-medium",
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
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
