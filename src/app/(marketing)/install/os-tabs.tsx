"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export const OSES = [
  { id: "macos", label: "macOS" },
  { id: "windows", label: "Windows" },
  { id: "linux", label: "Linux" },
] as const;
export type Os = (typeof OSES)[number]["id"];

/** Best guess at the visitor's OS, so the right tab is open on arrival. */
function detectOs(): Os {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = (nav.userAgentData?.platform ?? navigator.platform ?? "").toLowerCase();
  const agent = navigator.userAgent.toLowerCase();
  if (platform.startsWith("win") || agent.includes("windows")) return "windows";
  if (platform.includes("linux") || (agent.includes("linux") && !agent.includes("android")))
    return "linux";
  return "macos";
}

/**
 * Tabs for macOS, Windows and Linux. Every variant is rendered on the server; this only sets
 * `data-os`, and the steps show the matching parts with `group-data-[os=…]:` classes (see
 * `OsOnly`). Without JavaScript the macOS steps show.
 */
export function OsTabs({ children }: { children: React.ReactNode }) {
  const [os, setOs] = useState<Os>("macos");
  // Detect once after hydration, so server and client render the same first frame.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOs(detectOs()), []);

  return (
    <div data-os={os} className="group">
      <div
        role="tablist"
        aria-label="Your operating system"
        className="border-mk-line bg-mk-card-2 mb-10 inline-flex gap-1 rounded-lg border p-1"
      >
        {OSES.map((o) => (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={os === o.id}
            onClick={() => setOs(o.id)}
            className={cn(
              "focus-visible:outline-ring rounded-md px-3.5 py-1.5 text-[13.5px] font-medium transition-colors focus-visible:outline-2",
              os === o.id ? "bg-mk-card text-mk-ink shadow-sm" : "text-mk-muted hover:text-mk-ink",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}

// Spelled out in full so Tailwind sees every class.
const SHOW: Record<Os, string> = {
  macos: "group-data-[os=macos]:block",
  windows: "group-data-[os=windows]:block",
  linux: "group-data-[os=linux]:block",
};
const SHOW_INLINE: Record<Os, string> = {
  macos: "group-data-[os=macos]:inline",
  windows: "group-data-[os=windows]:inline",
  linux: "group-data-[os=linux]:inline",
};

/** Content for some operating systems only; `inline` for use inside a sentence. */
export function OsOnly({
  os,
  inline = false,
  children,
}: {
  os: Os | Os[];
  inline?: boolean;
  children: React.ReactNode;
}) {
  const list = Array.isArray(os) ? os : [os];
  const Tag = inline ? "span" : "div";
  return (
    <Tag className={cn("hidden", ...list.map((o) => (inline ? SHOW_INLINE : SHOW)[o]))}>
      {children}
    </Tag>
  );
}
