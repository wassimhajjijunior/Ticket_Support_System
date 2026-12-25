import { PRIORITY_LABEL, STATUS_LABEL } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PillStyle {
  label: string;
  text: string;
  dot: string;
}

const STATUS_STYLES: Record<string, PillStyle> = {
  OPEN: {
    label: STATUS_LABEL.OPEN,
    text: "bg-brand-soft text-brand-ink",
    dot: "bg-brand",
  },
  EXECUTED: {
    label: STATUS_LABEL.EXECUTED,
    text: "bg-teal-soft text-teal-ink",
    dot: "bg-teal",
  },
  PENDING: {
    label: STATUS_LABEL.PENDING,
    text: "bg-sunken text-body",
    dot: "bg-faint",
  },
  FINISHED: {
    label: STATUS_LABEL.FINISHED,
    text: "bg-success-soft text-success-ink",
    dot: "bg-success",
  },
};

/** Only High and Urgent get colour: they are the ones that change what you do next. */
const PRIORITY_STYLES: Record<string, PillStyle> = {
  LOW: {
    label: PRIORITY_LABEL.LOW,
    text: "border border-line text-faint",
    dot: "bg-line-strong",
  },
  MEDIUM: {
    label: PRIORITY_LABEL.MEDIUM,
    text: "border border-line text-body",
    dot: "bg-faint",
  },
  HIGH: {
    label: PRIORITY_LABEL.HIGH,
    text: "bg-warning-soft text-warning-ink",
    dot: "bg-warning",
  },
  URGENT: {
    label: PRIORITY_LABEL.URGENT,
    text: "bg-danger-soft text-danger-ink",
    dot: "bg-danger",
  },
};

const FALLBACK: PillStyle = {
  label: "Unknown",
  text: "bg-sunken text-body",
  dot: "bg-faint",
};

function Pill({
  style,
  className,
}: {
  style: PillStyle;
  className?: string;
}) {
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

export interface StatusPillProps {
  status: string;
  className?: string;
}

export function StatusPill({ status, className }: StatusPillProps) {
  const key = status?.toUpperCase() ?? "";
  const style = STATUS_STYLES[key] ?? { ...FALLBACK, label: status || "Unknown" };
  return <Pill style={style} className={className} />;
}

export interface PriorityPillProps {
  priority: string;
  className?: string;
}

export function PriorityPill({ priority, className }: PriorityPillProps) {
  const key = priority?.toUpperCase() ?? "";
  const style =
    PRIORITY_STYLES[key] ?? { ...FALLBACK, label: priority || "Unknown" };
  return <Pill style={style} className={className} />;
}

export { STATUS_STYLES, PRIORITY_STYLES };
