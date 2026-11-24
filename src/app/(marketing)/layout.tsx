import Link from "next/link";
import { LegalLinks } from "@/components/legal";
import { Wordmark, ctaSolid } from "@/components/marketing/kit";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { PaletteButton, PublicPalette } from "./keyboard-demo";
import { PublicNav } from "./public-nav";

/**
 * The public shell for the landing, install and docs pages. Same theme as the signed-in app
 * (the `mk-*` tokens resolve to it), no sidebar: the only things to do here are read, install
 * and sign in.
 */

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="bg-mk-ground text-mk-ink flex min-h-screen flex-col overflow-x-clip">
      <a
        href="#main"
        className="bg-mk-card outline-ring sr-only z-50 rounded-md px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:outline-2"
      >
        Skip to content
      </a>

      <header className="bg-mk-ground/90 border-mk-line sticky top-0 z-20 border-b backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-5 sm:gap-6 sm:px-6">
          <Wordmark />
          <PublicNav variant="bar" />
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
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
        {/* Phones: the same links, as a row you can scroll sideways. */}
        <PublicNav variant="row" />
      </header>

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>

      <footer className="border-mk-line-2 border-t">
        <div className="text-mk-muted mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-7 text-[13.5px] sm:px-6">
          <span>
            Prepare Loop{" "}
            <span className="tabular-nums">v{process.env.NEXT_PUBLIC_APP_VERSION}</span>
          </span>
          {/* Only public destinations here: /releases and the rest of the app need a session. */}
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:ml-auto">
            <Link href="/install" className="hover:text-mk-ink transition-colors">
              Install the CLI
            </Link>
            <Link href="/docs/cli" className="hover:text-mk-ink transition-colors">
              CLI docs
            </Link>
            <LegalLinks className="flex gap-5" />
          </nav>
        </div>
      </footer>

      <PublicPalette />
    </div>
  );
}
