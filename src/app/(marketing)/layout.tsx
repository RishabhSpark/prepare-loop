import Link from "next/link";
import { LegalLinks } from "@/components/legal";
import { Wordmark, ctaSolid } from "@/components/marketing/kit";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { PaletteButton } from "./keyboard-demo";

/**
 * The public shell. It has its own surface (the `mk-*` tokens) rather than the signed-in
 * app's neutral theme, and no sidebar: the only thing to do here is read and sign in.
 */

const SECTIONS = [
  { href: "#week", label: "Your week" },
  { href: "#pipeline", label: "Pipeline" },
  { href: "#features", label: "Features" },
  { href: "#cli", label: "CLI" },
];

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="bg-mk-ground text-mk-ink flex min-h-screen flex-col">
      <a
        href="#main"
        className="bg-mk-card outline-mk-ember sr-only z-50 rounded-md px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:outline-2"
      >
        Skip to content
      </a>

      <header className="relative z-20">
        <div className="mx-auto flex h-[76px] w-full max-w-6xl items-center gap-6 px-6">
          <Wordmark />
          <nav aria-label="Sections" className="text-mk-muted ml-3 hidden gap-7 text-sm lg:flex">
            {SECTIONS.map((s) => (
              <a key={s.href} href={s.href} className="hover:text-mk-ink transition-colors">
                {s.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <PaletteButton />
            <ThemeToggle />
            <Link
              href="/signin"
              className="text-mk-muted hover:text-mk-ink hidden text-sm transition-colors sm:inline"
            >
              Sign in
            </Link>
            <Link href="/signin" className={ctaSolid + " h-9 px-4 text-sm"}>
              Start free
            </Link>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>

      <footer className="border-mk-line-2 border-t">
        <div className="text-mk-muted mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-6 py-7 text-[13.5px]">
          <span>
            Prepare Loop{" "}
            <span className="tabular-nums">v{process.env.NEXT_PUBLIC_APP_VERSION}</span>
          </span>
          {/* Only public destinations here: /releases and the rest of the app need a session. */}
          <nav className="ml-auto flex flex-wrap items-center gap-5">
            <LegalLinks className="flex gap-5" />
            <a
              href="https://github.com/RishabhSpark/prepare-loop"
              className="hover:text-mk-ink transition-colors"
            >
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
