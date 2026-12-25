import {
  Headset,
  Inbox,
  LayoutDashboard,
  Settings2,
  Ticket,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

import { NEW_TICKET_PARAM, ROUTES } from "@/lib/routes";
import type { Role } from "@/lib/types";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const CUSTOMER_NAV: readonly NavItem[] = [
  { label: "My requests", href: ROUTES.app, icon: Inbox },
  { label: "Profile", href: ROUTES.settings, icon: UserRound },
];

const AGENT_NAV: readonly NavItem[] = [
  { label: "My queue", href: ROUTES.app, icon: Inbox },
  { label: "Tickets", href: ROUTES.tickets, icon: Ticket },
  { label: "People", href: ROUTES.people, icon: Users },
  { label: "Agents", href: ROUTES.agents, icon: Headset },
  { label: "Settings", href: ROUTES.settings, icon: Settings2 },
];

const ADMIN_NAV: readonly NavItem[] = [
  { label: "Dashboard", href: ROUTES.app, icon: LayoutDashboard },
  ...AGENT_NAV.slice(1),
];

/** Empty while the profile loads, so a customer never sees staff links flash by. */
export function navItemsFor(role: Role | undefined): readonly NavItem[] {
  if (role === "ADMIN") return ADMIN_NAV;
  if (role === "AGENT") return AGENT_NAV;
  if (role === "USER") return CUSTOMER_NAV;
  return [];
}

export function isStaff(role: Role | undefined): boolean {
  return role === "AGENT" || role === "ADMIN";
}

export function newTicketHref(role: Role | undefined): string {
  const base = isStaff(role) ? ROUTES.tickets : ROUTES.app;
  return `${base}?${NEW_TICKET_PARAM}=1`;
}

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === ROUTES.app) return pathname === ROUTES.app;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function pageTitleFor(pathname: string, role: Role | undefined): string {
  const match = navItemsFor(role).find((item) =>
    isNavItemActive(pathname, item.href)
  );
  if (match) return match.label;
  if (pathname.startsWith(`${ROUTES.tickets}/`)) return "Ticket";
  return "Relay";
}
