"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { SearchIcon } from "lucide-react";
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

const OPEN_PALETTE_EVENT = "prepare-loop:open-command-palette";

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
    const onOpen = () => setOpen(true);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
    };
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
          <CommandItem onSelect={() => run(() => router.push("/revision"))}>
            Review due problems
          </CommandItem>
          <CommandItem onSelect={() => run(() => router.push("/settings#backup"))}>
            Export or restore a backup
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading="Go to">
          {NAV_ITEMS.map(({ href, label, icon: Icon, key }) => (
            <CommandItem key={href} onSelect={() => run(() => router.push(href))}>
              <Icon />
              {label}
              <CommandShortcut>g {key}</CommandShortcut>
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

/** Button that opens the command palette (also reachable with ⌘K / Ctrl+K). */
export function CommandButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
      className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring/50 flex items-center gap-2 rounded-md border px-2 py-1 text-xs outline-none focus-visible:ring-[3px]"
    >
      <SearchIcon className="size-3.5" />
      <span className="sm:hidden">Search</span>
      <span className="hidden sm:inline">Search or jump to…</span>
      <kbd className="bg-muted hidden rounded border px-1.5 font-mono text-[10px] sm:inline">
        ⌘K
      </kbd>
    </button>
  );
}
