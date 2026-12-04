import { Flag, MessageSquareReply, type LucideIcon } from "lucide-react";

import { Card, SectionHeader } from "@/components/ui/kit";
import {
  formatElapsed,
  formatMinutes,
  parseDate,
  relativeTime,
  longDate,
} from "@/lib/format";
import type { SlaState, TicketDto } from "@/lib/types";
import { cn } from "@/lib/utils";

import { SlaBadge, SlaDue } from "./SlaBadge";

function remainingPercent(
  createdAt: string | undefined,
  dueAt: string | null | undefined
): number | null {
  if (!createdAt || !dueAt) return null;
  const start = parseDate(createdAt).getTime();
  const due = parseDate(dueAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(due) || due <= start) return null;

  const remaining = (due - Date.now()) / (due - start);
  return Math.max(0, Math.min(1, remaining)) * 100;
}

const BAR_TONE: Record<SlaState | "NONE", string> = {
  ON_TRACK: "bg-brand",
  AT_RISK: "bg-warning",
  BREACHED: "bg-danger",
  MET: "bg-success",
  NONE: "bg-faint",
};

function Target({
  label,
  icon: Icon,
  state,
  dueAt,
  metAt,
  createdAt,
}: {
  label: string;
  icon: LucideIcon;
  state?: SlaState | null;
  dueAt?: string | null;
  metAt?: string | null;
  createdAt?: string;
}) {
  const isMet = state === "MET";
  const metValue = metAt ?? dueAt ?? createdAt ?? "";
  const percent = isMet ? 100 : remainingPercent(createdAt, dueAt);
  const barTone = BAR_TONE[state ?? "NONE"];
  const metLabel = label === "First response" ? "Responded in" : "Resolved in";

  return (
    <div className="rounded-inner border border-line bg-sunken/60 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-faint">
          <Icon className="size-3.5" aria-hidden="true" />
          {label}
        </p>
        <SlaBadge state={state} />
      </div>

      <div className="mt-2.5">
        {metAt ? (
          <p className="text-[13px] font-medium text-body">
            {isMet ? "Met in" : metLabel}{" "}
            <span className="font-semibold text-ink">
              {formatElapsed(createdAt ?? metValue, metValue)}
            </span>
            <span className="text-faint"> · {relativeTime(metAt)}</span>
          </p>
        ) : (
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <SlaDue dueAt={dueAt} state={state} />
            {dueAt ? (
              <span
                className="text-[11px] text-faint"
                title={`Target ${longDate(dueAt)}`}
              >
                {formatMinutes(
                  (parseDate(dueAt).getTime() - parseDate(createdAt ?? dueAt).getTime()) /
                    60000
                )}{" "}
                window
              </span>
            ) : null}
          </div>
        )}
      </div>

      <div
        aria-hidden="true"
        className="mt-3 h-1.5 overflow-hidden rounded-pill bg-line"
      >
        <div
          className={cn("h-full rounded-pill transition-[width] duration-500", barTone)}
          style={{ width: `${percent ?? 0}%` }}
        />
      </div>
    </div>
  );
}

export function SlaPanel({ ticket }: { ticket: TicketDto }) {
  const reopened = ticket.reopenedCount ?? 0;

  return (
    <Card className="p-5 sm:p-6">
      <SectionHeader
        title="Service level"
        description="Response and resolution targets from the ticket’s priority at creation."
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Target
          label="First response"
          icon={MessageSquareReply}
          state={ticket.firstResponseSlaState}
          dueAt={ticket.firstResponseDueAt}
          metAt={ticket.firstRespondedAt}
          createdAt={ticket.createdAt}
        />
        <Target
          label="Resolution"
          icon={Flag}
          state={ticket.slaState}
          dueAt={ticket.resolutionDueAt}
          metAt={ticket.resolvedAt}
          createdAt={ticket.createdAt}
        />
      </div>

      {reopened > 0 ? (
        <p className="mt-3 text-[11px] text-faint">
          Reopened {reopened} {reopened === 1 ? "time" : "times"} after the first
          resolution.
        </p>
      ) : null}
    </Card>
  );
}
