"use client";

import { useState } from "react";
import { AlertCircle, ArrowRight, Headset, Loader2, ShieldCheck, UserRound } from "lucide-react";

import { demoLogin, getApiErrorMessage, getApiErrorStatus, persistSession } from "@/lib/api";
import { ROUTES } from "@/lib/routes";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Door {
  role: Role;
  title: string;
  account: string;
  icon: typeof UserRound;
  points: string[];
}

const DOORS: Door[] = [
  {
    role: "USER",
    title: "Customer",
    account: "demo.customer",
    icon: UserRound,
    points: [
      "Open a request and follow the conversation",
      "See which tickets wait on your reply",
      "Reopen a fix that didn’t hold, rate the answer",
    ],
  },
  {
    role: "AGENT",
    title: "Agent",
    account: "demo.agent",
    icon: Headset,
    points: [
      "Work a queue ordered by SLA deadline",
      "Claim, reply in public or leave an internal note",
      "Move tickets from open to resolved",
    ],
  },
  {
    role: "ADMIN",
    title: "Admin",
    account: "demo.admin",
    icon: ShieldCheck,
    points: [
      "Watch the whole desk and every agent’s load",
      "Read reports: response times, breaches, ratings",
      "Tune the SLA targets for each priority",
    ],
  },
];

function demoErrorMessage(reason: unknown): string {
  const status = getApiErrorStatus(reason);
  if (status === 404) return "The live demo isn’t switched on in this environment.";
  if (status === 503) return "The demo workspace is still being prepared. Try again in a minute.";
  return getApiErrorMessage(reason, "We couldn’t open the demo. Please try again.");
}

export function DemoLauncher() {
  const [pending, setPending] = useState<Role | null>(null);
  const [error, setError] = useState<string | null>(null);

  const enter = async (role: Role) => {
    if (pending) return;
    setPending(role);
    setError(null);
    try {
      const { token } = await demoLogin(role);
      persistSession(token);
      window.location.assign(ROUTES.app);
    } catch (reason: unknown) {
      setError(demoErrorMessage(reason));
      setPending(null);
    }
  };

  return (
    <div>
      <ul className="grid gap-4 md:grid-cols-3">
        {DOORS.map((door, index) => {
          const Icon = door.icon;
          const busy = pending === door.role;
          return (
            <li
              key={door.role}
              className="animate-rise flex flex-col rounded-card border border-line bg-surface p-6 shadow-soft transition-shadow duration-200 hover:shadow-lift"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-field bg-sunken text-ink">
                  <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span className="font-mono text-[12px] text-faint">{door.account}</span>
              </div>
              <h3 className="mt-5 text-[18px] font-semibold text-ink">{door.title}</h3>
              <ul className="mt-3 flex-1 space-y-2">
                {door.points.map((point) => (
                  <li key={point} className="flex gap-2.5 text-[14px] leading-snug text-body">
                    <span aria-hidden="true" className="mt-[7px] size-1 shrink-0 rounded-full bg-faint" />
                    {point}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => void enter(door.role)}
                disabled={pending !== null}
                className={cn(
                  "mt-6 inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-field text-[14px] font-medium outline-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60",
                  door.role === "AGENT"
                    ? "bg-brand text-on-brand hover:bg-brand-hover"
                    : "border border-line-strong bg-surface text-ink hover:bg-sunken"
                )}
              >
                {busy ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Opening the desk…
                  </>
                ) : (
                  <>
                    Enter as {door.title.toLowerCase()}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <div aria-live="polite" className="min-h-6">
        {error ? (
          <p
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-field border border-danger/25 bg-danger-soft px-3.5 py-3 text-[13px] text-danger-ink"
          >
            <AlertCircle className="mt-px size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
