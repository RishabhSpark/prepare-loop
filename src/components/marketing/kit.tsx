import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { LoopMark } from "@/components/brand";
import { cn } from "@/lib/utils";
import todayLight from "../../../docs/screenshots/today-light.png";
import todayDark from "../../../docs/screenshots/today-dark.png";
import applicationsLight from "../../../docs/screenshots/applications-light.png";
import applicationsDark from "../../../docs/screenshots/applications-dark.png";
import revisionLight from "../../../docs/screenshots/revision-light.png";
import revisionDark from "../../../docs/screenshots/revision-dark.png";
import dashboardLight from "../../../docs/screenshots/dashboard-light.png";
import dashboardDark from "../../../docs/screenshots/dashboard-dark.png";
import interviewsLight from "../../../docs/screenshots/interviews-light.png";
import interviewsDark from "../../../docs/screenshots/interviews-dark.png";
import todayPhoneLight from "../../../docs/screenshots/today-phone-light.png";
import todayPhoneDark from "../../../docs/screenshots/today-phone-dark.png";

export { LoopMark };

/**
 * Shared pieces for the public pages (landing, install, docs and sign-in). They use the
 * `mk-*` tokens in globals.css, which resolve to the app's own theme, with the brand ember
 * as the one accent.
 */

export function Wordmark({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 text-[15.5px] font-semibold tracking-tight",
        "focus-visible:outline-ring rounded focus-visible:outline-2 focus-visible:outline-offset-4",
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
  "inline-flex h-11 shrink-0 items-center justify-center gap-2.5 rounded-md px-5 text-[15px] font-medium tracking-tight transition-colors active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** The app's own primary button, so the first click looks like every click after it. */
export const ctaSolid = cn(ctaBase, "bg-primary text-primary-foreground hover:bg-primary/88");

export const ctaLine = cn(
  ctaBase,
  "border-mk-line-2 text-mk-ink hover:border-mk-ink hover:bg-mk-card-2 border",
);

/**
 * Real screenshots of the app, taken from a demo account by `npm run screenshots:capture`
 * (see scripts/screenshots). Static imports, so Next knows their size and fingerprints them.
 */
const SHOTS = {
  today: { light: todayLight, dark: todayDark },
  applications: { light: applicationsLight, dark: applicationsDark },
  revision: { light: revisionLight, dark: revisionDark },
  dashboard: { light: dashboardLight, dark: dashboardDark },
  interviews: { light: interviewsLight, dark: interviewsDark },
} satisfies Record<string, { light: StaticImageData; dark: StaticImageData }>;

/**
 * A real screen of the app in a window frame, in the visitor's theme. The app switches
 * themes with a `.dark` class, so both images are rendered and one is hidden by CSS.
 * `crop` keeps only the top of the screenshot at that aspect ratio.
 */
export function ProductShot({
  name,
  path,
  alt,
  crop,
  sizes = "(min-width: 1152px) 1104px, 100vw",
  preload = false,
  className,
}: {
  name: keyof typeof SHOTS;
  path: string;
  alt: string;
  crop?: string;
  sizes?: string;
  preload?: boolean;
  className?: string;
}) {
  const image = (theme: "light" | "dark") => (
    <Image
      src={SHOTS[name][theme]}
      alt={theme === "light" ? alt : ""}
      aria-hidden={theme === "dark" ? true : undefined}
      sizes={sizes}
      quality={90}
      preload={preload && theme === "light"}
      className={cn(
        "block w-full",
        crop ? "h-full object-cover object-top-left" : "h-auto",
        theme === "light" ? "dark:hidden" : "hidden dark:block",
      )}
    />
  );
  return (
    <figure
      className={cn(
        "border-mk-line bg-mk-card overflow-hidden rounded-xl border shadow-2xl shadow-black/10 dark:shadow-black/60",
        className,
      )}
    >
      <div className="border-mk-line bg-mk-card-2 flex h-8 items-center gap-1.5 border-b px-3 sm:h-9 sm:gap-2 sm:px-3.5">
        <span className="bg-mk-line-2 size-2 rounded-full sm:size-2.5" />
        <span className="bg-mk-line-2 size-2 rounded-full sm:size-2.5" />
        <span className="bg-mk-line-2 size-2 rounded-full sm:size-2.5" />
        <span className="text-mk-muted ml-2 truncate font-mono text-[11px]">
          prepare loop · {path}
        </span>
      </div>
      <div className="overflow-hidden" style={crop ? { aspectRatio: crop } : undefined}>
        {image("light")}
        {image("dark")}
      </div>
    </figure>
  );
}

/** The Today page as it looks on a phone, in a phone-shaped frame, in the visitor's theme. */
export function PhoneShot({ alt, className }: { alt: string; className?: string }) {
  return (
    <figure
      className={cn(
        "border-mk-line-2 bg-mk-card mx-auto w-full max-w-[300px] overflow-hidden rounded-[2.2rem] border-[6px] shadow-2xl shadow-black/15 dark:border-neutral-800 dark:shadow-black/60",
        className,
      )}
    >
      <Image
        src={todayPhoneLight}
        alt={alt}
        sizes="300px"
        quality={90}
        preload
        className="block h-auto w-full dark:hidden"
      />
      <Image
        src={todayPhoneDark}
        alt=""
        aria-hidden
        sizes="300px"
        quality={90}
        className="hidden h-auto w-full dark:block"
      />
    </figure>
  );
}

/** A block of shell commands, with the prompt drawn so it isn't copied with the command. */
export function Terminal({
  title = "terminal",
  lines,
  className,
}: {
  title?: string;
  /** Commands start with "$ "; anything else is output; "#" lines are comments. */
  lines: string[];
  className?: string;
}) {
  return (
    <figure
      className={cn(
        "border-mk-line bg-mk-card-2 overflow-hidden rounded-xl border text-left",
        className,
      )}
    >
      <figcaption className="border-mk-line text-mk-muted bg-mk-card flex h-9 items-center gap-2 border-b px-3 font-mono text-[11px]">
        <span className="bg-mk-line-2 size-2.5 rounded-full" />
        <span className="bg-mk-line-2 size-2.5 rounded-full" />
        <span className="bg-mk-line-2 size-2.5 rounded-full" />
        <span className="ml-1.5 truncate">{title}</span>
      </figcaption>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[12.5px] leading-[1.85]">
        <code>
          {lines.map((line, i) =>
            line.startsWith("$ ") ? (
              <span key={i} className="block">
                <span className="text-mk-ember select-none">$ </span>
                <span className="text-mk-ink">{line.slice(2)}</span>
              </span>
            ) : line.startsWith("#") ? (
              <span key={i} className="text-mk-muted block opacity-80 select-none">
                {line}
              </span>
            ) : (
              <span key={i} className="text-mk-muted block">
                {line || " "}
              </span>
            ),
          )}
        </code>
      </pre>
    </figure>
  );
}
