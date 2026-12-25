import { Clock3 } from "lucide-react";

import { cn } from "@/lib/utils";
import { dueIn } from "@/lib/format";
import type { SlaState } from "@/lib/types";

/** Colour only when something needs attention; "on track" stays neutral. */
const SLA_STYLES: Record<
  SlaState,
  { label: string; text: string; dot: string }
> = {
  ON_TRACK: {
    label: "On track",
    text: "border border-line text-body",
    dot: "bg-faint",
  },
  AT_RISK: {
    label: "At risk",
    text: "bg-warning-soft text-warning-ink",
    dot: "bg-warning",
  },
  BREACHED: {
    label: "Breached",
    text: "bg-danger-soft text-danger-ink",
    dot: "bg-danger",
  },
  MET: {
    label: "Met",
    text: "bg-success-soft text-success-ink",
    dot: "bg-success",
  },
};

const RESOLVED_LATE = {
  label: "Resolved late",
  text: "border border-line text-faint",
  dot: "bg-danger/60",
};

const FALLBACK = {
  label: "No target",
  text: "bg-sunken text-body",
  dot: "bg-faint",
};

export interface SlaProps {
  state?: SlaState | null;
  /** The ticket is FINISHED: a missed target is history, not a running clock. */
  resolved?: boolean;
  className?: string;
}

export function SlaBadge({ state, resolved = false, className }: SlaProps) {
  const style =
    resolved && state === "BREACHED"
      ? RESOLVED_LATE
      : state
        ? SLA_STYLES[state]
        : FALLBACK;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2 py-1 text-[12px] font-medium leading-none",
        style.text,
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 rounded-full", style.dot)}
      />
      {style.label}
    </span>
  );
}

export function SlaDue({
  dueAt,
  state,
  resolved = false,
  className,
}: SlaProps & { dueAt?: string | null }) {
  if (resolved || state === "MET") {
    return (
      <span className={cn("whitespace-nowrap text-[12px] text-faint", className)}>
        {state === "BREACHED" ? "Resolved after the target" : "Target met"}
      </span>
    );
  }
  const tone =
    state === "BREACHED"
      ? "text-danger-ink"
      : state === "AT_RISK"
        ? "text-warning-ink"
        : "text-faint";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-medium tabular-nums",
        tone,
        className
      )}
    >
      <Clock3 className="size-3" aria-hidden="true" />
      {dueIn(dueAt)}
    </span>
  );
}
