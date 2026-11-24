import {
  BarChart3,
  Briefcase,
  CalendarCheck,
  CalendarClock,
  Bug,
  Code2,
  FileText,
  Gift,
  Lightbulb,
  ListChecks,
  Megaphone,
  Mic,
  Network,
  RotateCcw,
  Settings,
  Sun,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Second key of the "g then key" shortcut. */
  key: string;
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/today", label: "Today", icon: Sun, key: "t" },
  { href: "/dsa", label: "DSA", icon: Code2, key: "d" },
  { href: "/lists", label: "Lists", icon: ListChecks, key: "l" },
  { href: "/revision", label: "Revision queue", icon: RotateCcw, key: "r" },
  { href: "/system-design", label: "System design", icon: Network, key: "s" },
  { href: "/applications", label: "Applications", icon: Briefcase, key: "a" },
  { href: "/interviews", label: "Interviews", icon: CalendarClock, key: "i" },
  { href: "/stories", label: "Stories", icon: FileText, key: "y" },
  { href: "/mocks", label: "Mocks", icon: Mic, key: "m" },
  { href: "/offers", label: "Offers", icon: Gift, key: "o" },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3, key: "b" },
  { href: "/weekly-review", label: "Weekly review", icon: CalendarCheck, key: "w" },
  { href: "/releases", label: "Release notes", icon: Megaphone, key: "n" },
  { href: "/bug-report", label: "Report a bug", icon: Bug, key: "x" },
  { href: "/feature-requests", label: "Request a feature", icon: Lightbulb, key: "f" },
  { href: "/settings", label: "Settings", icon: Settings, key: "," },
];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** The page a "g then key" shortcut goes to, if any. */
export function hrefForShortcut(key: string): string | null {
  return NAV_ITEMS.find((i) => i.key === key.toLowerCase())?.href ?? null;
}
