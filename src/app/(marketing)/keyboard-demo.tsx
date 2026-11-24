"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
import { Kbd } from "@/components/marketing/kit";

/**
 * The public pages are driven by the keyboard, the same way the app is: ⌘K opens this
 * palette, `g` then a letter jumps somewhere, and `?` brings you to the shortcut list.
 * It uses the app's own command dialog, so what you try here is what you get inside.
 */

/** Lets the top bar's button open the palette, the same way the app's shell does. */
const OPEN_PALETTE_EVENT = "prepare-loop:open-landing-palette";

type Destination = { label: string; shortcut: string; to: string };

const DESTINATIONS: Destination[] = [
  { label: "Today — the daily plan", shortcut: "g t", to: "/#top" },
  { label: "Your week — hours and pace", shortcut: "g w", to: "/#week" },
  { label: "Revision — spaced repetition", shortcut: "g r", to: "/#revision" },
  { label: "Applications pipeline", shortcut: "g a", to: "/#pipeline" },
  { label: "DSA, dashboard and the rest", shortcut: "g d", to: "/#features" },
  { label: "Keyboard shortcuts", shortcut: "?", to: "/#keyboard" },
  { label: "Install the CLI and skill", shortcut: "g i", to: "/install" },
  { label: "CLI docs", shortcut: "g c", to: "/docs/cli" },
];

/** Second key of a "g then key" jump. */
const JUMPS: Record<string, string> = {
  t: "/#top",
  w: "/#week",
  r: "/#revision",
  a: "/#pipeline",
  d: "/#features",
  k: "/#keyboard",
  i: "/install",
  c: "/docs/cli",
};

const SHORTCUTS: { caps: string[]; label: string }[] = [
  { caps: ["⌘", "K"], label: "Command palette — go anywhere, add anything" },
  { caps: ["g", "t"], label: "Go to Today" },
  { caps: ["g", "d"], label: "Go to DSA" },
  { caps: ["g", "a"], label: "Go to Applications" },
  { caps: ["N"], label: "Quick-add a problem" },
  { caps: ["?"], label: "Every shortcut on one sheet" },
];

function isTypingIn(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  const tag = el?.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || el?.isContentEditable === true;
}

/** The palette and its keyboard shortcuts, mounted once by the public layout. */
export function PublicPalette() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  // Set by `g`, and only honoured by the next key within a short window.
  const armedAt = useRef(0);

  function jump(to: string) {
    setOpen(false);
    const [route, hash] = to.split("#");
    // Already on that page: scroll instead of navigating, so the palette feels instant.
    if (hash && route === window.location.pathname) {
      document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    router.push(to);
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingIn(e.target)) return;

      if (e.key === "?") {
        e.preventDefault();
        jump("/#keyboard");
        return;
      }
      if (e.key.toLowerCase() === "g") {
        armedAt.current = Date.now();
        return;
      }
      if (Date.now() - armedAt.current < 1400) {
        armedAt.current = 0;
        const to = JUMPS[e.key.toLowerCase()];
        if (to) {
          e.preventDefault();
          jump(to);
        }
      }
    }
    const onOpen = () => setOpen(true);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
    };
    // `jump` only reads refs and the router, both stable for the life of the layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Jump somewhere, or type to filter…" />
      <CommandList>
        <CommandEmpty>Nothing matches that. Try “pace”, “install” or “CLI”.</CommandEmpty>
        <CommandGroup heading="Go to">
          {DESTINATIONS.map((d) => (
            <CommandItem key={d.label} onSelect={() => jump(d.to)}>
              {d.label}
              <CommandShortcut>{d.shortcut}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Account">
          <CommandItem onSelect={() => jump("/signin")}>Sign in</CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

/** The landing page's sheet of the app's shortcuts. */
export function KeyboardSection() {
  return (
    <div className="mk-rise border-mk-line bg-mk-line grid gap-px overflow-hidden rounded-xl border sm:grid-cols-2 lg:grid-cols-3">
      {SHORTCUTS.map((s) => (
        <div
          key={s.label}
          className="bg-mk-card text-mk-ink-2 flex items-center gap-3 px-5 py-4 text-[13.5px]"
        >
          <span className="flex min-w-[76px] shrink-0 gap-1">
            {s.caps.map((c) => (
              <Kbd key={c}>{c}</Kbd>
            ))}
          </span>
          {s.label}
        </div>
      ))}
    </div>
  );
}

/** The top bar's search affordance, which opens the palette. */
export function PaletteButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
      className="border-mk-line bg-mk-card text-mk-muted hover:border-mk-line-2 hover:text-mk-ink focus-visible:outline-ring hidden h-8 items-center gap-2 rounded-lg border pr-2 pl-3 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:inline-flex"
    >
      <SearchIcon className="size-3.5" />
      Search
      <Kbd>⌘K</Kbd>
    </button>
  );
}
