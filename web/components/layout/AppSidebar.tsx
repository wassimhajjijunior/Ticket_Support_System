"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, Plus } from "lucide-react";

import { BrandLockup } from "@/components/brand/Brand";
import { Button, Skeleton } from "@/components/ui/kit";
import { useCurrentUser } from "@/lib/current-user";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { isNavItemActive, isStaff, navItemsFor, newTicketHref } from "./nav-items";

export function AppSidebar() {
  const pathname = usePathname();
  const { user, org } = useCurrentUser();
  const navItems = navItemsFor(user?.role);
  const staff = isStaff(user?.role);

  return (
    <aside
      aria-label="Workspace navigation"
      className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface md:flex"
    >
      <div className="flex h-14 shrink-0 items-center border-b border-line px-4">
        <Link
          href={ROUTES.app}
          aria-label="Relay, go to your workspace home"
          className="rounded-field outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <BrandLockup subtitle={org?.name ?? "Workspace"} />
        </Link>
      </div>

      <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4">
        {user ? (
          <ul className="flex flex-col gap-0.5">
            {navItems.map((item) => {
              const active = isNavItemActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex h-9 items-center gap-2.5 rounded-field px-2.5 text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                      active
                        ? "bg-sunken text-ink"
                        : "text-body hover:bg-sunken/70 hover:text-ink"
                    )}
                  >
                    {active ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-2 -left-3 w-[3px] rounded-r-full bg-brand"
                      />
                    ) : null}
                    <Icon
                      className={cn(
                        "size-4 shrink-0",
                        active ? "text-brand-ink" : "text-faint group-hover:text-ink"
                      )}
                      strokeWidth={1.9}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div role="status" aria-label="Loading navigation" className="space-y-2 px-1">
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} className="h-7 w-full rounded-field" />
            ))}
          </div>
        )}
      </nav>

      <div className="shrink-0 space-y-3 border-t border-line p-3">
        {staff && org ? (
          <a
            href={org.portalPath}
            target="_blank"
            rel="noreferrer"
            className="group block rounded-field px-2.5 py-2 outline-none transition-colors hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <span className="flex items-center gap-1.5 text-[12px] font-medium text-ink">
              Customer portal
              <ExternalLink className="size-3 text-faint" aria-hidden="true" />
            </span>
            <span className="mt-0.5 block truncate font-mono text-[11px] text-faint">
              {org.portalPath}
            </span>
          </a>
        ) : null}
        {user ? (
          <Button asChild size="sm" className="w-full">
            <Link href={newTicketHref(user.role)}>
              <Plus className="size-4" aria-hidden="true" />
              New ticket
            </Link>
          </Button>
        ) : null}
      </div>
    </aside>
  );
}
