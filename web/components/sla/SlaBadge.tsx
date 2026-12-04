import { Clock3 } from "lucide-react";

import { cn } from "@/lib/utils";
import { dueIn } from "@/lib/format";
import type { SlaState } from "@/lib/types";

const SLA_STYLES: Record<
  SlaState,
  { label: string; text: string; dot: string }
> = {
  ON_TRACK: {
    label: "On track",
    text: "bg-brand-soft text-brand",
    dot: "bg-brand",
  },
  AT_RISK: {
    label: "At risk",
    text: "bg-warning-soft text-warning",
    dot: "bg-warning",
  },
  BREACHED: {
    label: "Breached",
    text: "bg-danger-soft text-danger",
    dot: "bg-danger",
  },
  MET: {
    label: "Met",
    text: "bg-success-soft text-success",
    dot: "bg-success",
  },
};

const FALLBACK = {
  label: "No target",
  text: "bg-sunken text-body",
  dot: "bg-faint",
};

export function SlaBadge({
  state,
  className,
}: {
  state?: SlaState | null;
  className?: string;
}) {
  const style = state ? SLA_STYLES[state] : FALLBACK;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill px-2.5 py-1 text-[11px] font-semibold leading-none",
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
  className,
}: {
  dueAt?: string | null;
  state?: SlaState | null;
  className?: string;
}) {
  const tone =
    state === "BREACHED"
      ? "text-danger"
      : state === "AT_RISK"
        ? "text-warning"
        : state === "MET"
          ? "text-success"
          : "text-faint";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium tabular-nums",
        tone,
        className
      )}
    >
      <Clock3 className="size-3" aria-hidden="true" />
      {dueIn(dueAt)}
    </span>
  );
}
