import {
  BarChart3,
  Briefcase,
  CalendarCheck,
  CalendarClock,
  Code2,
  FileText,
  Gift,
  Inbox,
  Mic,
  Network,
  RotateCcw,
  Settings,
  Sun,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Today", icon: Sun },
  { href: "/dsa", label: "DSA", icon: Code2 },
  { href: "/revision", label: "Revision queue", icon: RotateCcw },
  { href: "/system-design", label: "System design", icon: Network },
  { href: "/applications", label: "Applications", icon: Briefcase },
  { href: "/interviews", label: "Interviews", icon: CalendarClock },
  { href: "/stories", label: "Stories", icon: FileText },
  { href: "/mocks", label: "Mocks", icon: Mic },
  { href: "/offers", label: "Offers", icon: Gift },
  { href: "/inbox", label: "Email inbox", icon: Inbox },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/weekly-review", label: "Weekly review", icon: CalendarCheck },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
