"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { NAV_ITEMS } from "./nav";

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { setTheme } = useTheme();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  function run(action: () => void) {
    setOpen(false);
    action();
  }

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Go to a page or run a command…" />
      <CommandList>
        <CommandEmpty>No results.</CommandEmpty>
        <CommandGroup heading="Actions">
          <CommandItem onSelect={() => run(() => router.push("/dsa?add=1"))}>
            Add a problem
          </CommandItem>
          <CommandItem onSelect={() => run(() => router.push("/settings#patterns"))}>
            Manage patterns
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading="Go to">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
            <CommandItem key={href} onSelect={() => run(() => router.push(href))}>
              <Icon />
              {label}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Theme">
          {(["light", "dark", "system"] as const).map((t) => (
            <CommandItem key={t} onSelect={() => run(() => setTheme(t))}>
              {t[0]!.toUpperCase() + t.slice(1)} theme
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

export function CommandHint() {
  return (
    <CommandShortcut className="ml-0 hidden md:inline">
      <kbd className="bg-muted rounded border px-1.5 py-0.5 font-mono text-[10px]">⌘K</kbd>
    </CommandShortcut>
  );
}
