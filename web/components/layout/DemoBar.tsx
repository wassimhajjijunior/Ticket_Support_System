"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { demoLogin, getApiErrorMessage, persistSession } from "@/lib/api";
import { useCurrentUser } from "@/lib/current-user";
import { ROUTES } from "@/lib/routes";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

const DEMO_SLUG = "demo";
const ROLES: { role: Role; label: string }[] = [
  { role: "USER", label: "Customer" },
  { role: "AGENT", label: "Agent" },
  { role: "ADMIN", label: "Admin" },
];

/** Only inside the shared demo workspace: shows the current view and switches role in one click. */
export function DemoBar() {
  const { user, org } = useCurrentUser();
  const [pending, setPending] = useState<Role | null>(null);

  if (!user || org?.slug !== DEMO_SLUG) return null;

  const switchTo = async (role: Role) => {
    if (pending || role === user.role) return;
    setPending(role);
    try {
      const { token } = await demoLogin(role);
      persistSession(token);
      window.location.assign(ROUTES.app);
    } catch (reason: unknown) {
      toast.error(getApiErrorMessage(reason, "We couldn’t switch the demo role."));
      setPending(null);
    }
  };

  return (
    <div className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-1.5 bg-ink px-4 py-1.5 text-[13px] text-surface md:px-6">
      <p className="flex items-center gap-2">
        <span className="rounded-[4px] bg-surface/15 px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-wider">
          Live demo
        </span>
        <span className="hidden sm:inline">Viewing as</span>
      </p>
      <div role="group" aria-label="Switch demo role" className="flex items-center gap-1">
        {ROLES.map(({ role, label }) => {
          const current = role === user.role;
          return (
            <button
              key={role}
              type="button"
              onClick={() => void switchTo(role)}
              disabled={pending !== null}
              aria-pressed={current}
              className={cn(
                "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 font-medium outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-surface disabled:cursor-wait",
                current ? "bg-surface text-ink" : "text-surface/80 hover:bg-surface/10 hover:text-surface"
              )}
            >
              {pending === role ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
              {label}
            </button>
          );
        })}
      </div>
      <Link
        href={ROUTES.signup}
        className="ml-auto inline-flex items-center gap-1 text-surface/80 underline-offset-4 outline-none hover:text-surface hover:underline focus-visible:outline-2 focus-visible:outline-surface"
      >
        Create your own workspace
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}
