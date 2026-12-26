import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Card } from "./Card";

export type StatTone = "brand" | "teal" | "success" | "warning" | "danger" | "ink";

const TONES: Record<StatTone, string> = {
  brand: "bg-brand-soft text-brand-ink",
  teal: "bg-teal-soft text-teal-ink",
  success: "bg-success-soft text-success-ink",
  warning: "bg-warning-soft text-warning-ink",
  danger: "bg-danger-soft text-danger-ink",
  ink: "bg-sunken text-ink",
};

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  tone?: StatTone;
  hint?: React.ReactNode;
  href?: string;
  className?: string;
}

export function StatCard({ label, value, icon: Icon, tone = "ink", hint, href, className }: StatCardProps) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-body">{label}</p>
        {Icon ? (
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-inner", TONES[tone])}>
            <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.02em] text-ink tabular-nums">{value}</p>
      {hint ? <p className="mt-2 text-[12px] leading-relaxed text-faint">{hint}</p> : null}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className={cn(
          "block rounded-card outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
          className
        )}
      >
        <Card className="h-full p-4 transition-colors duration-150 hover:border-line-strong hover:bg-sunken/40 sm:p-5">
          {body}
        </Card>
      </Link>
    );
  }

  return <Card className={cn("p-4 sm:p-5", className)}>{body}</Card>;
}
