"use client";

import { useCallback } from "react";
import {
  Gauge,
  Layers3,
  Star,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";

import {
  Avatar,
  Card,
  SectionHeader,
  Skeleton,
} from "@/components/ui/kit";
import { ErrorStateCard, RetryBanner } from "@/components/common/AsyncStates";
import { fetchReports } from "@/lib/api";
import { formatMinutes, formatNumber, percent } from "@/lib/format";
import {
  PRIORITY_LABEL,
  PRIORITY_ORDER,
  type ReportsDto,
} from "@/lib/types";
import { useApi } from "@/lib/use-api";

function toPercent(value: number | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const scaled = value <= 1 ? value * 100 : value;
  return Math.max(0, Math.min(100, Math.round(scaled)));
}

function complianceTone(value: number): string {
  if (value >= 90) return "bg-success";
  if (value >= 75) return "bg-warning";
  return "bg-danger";
}

function ReportsSkeleton() {
  return (
    <div role="status" aria-label="Loading reports" className="space-y-4">
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-4 xl:grid-cols-3">
        <Skeleton className="h-[260px] rounded-card xl:col-span-2" />
        <Skeleton className="h-[260px] rounded-card" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-[220px] rounded-card" />
        <Skeleton className="h-[220px] rounded-card" />
      </div>
      <span className="sr-only">Loading reports…</span>
    </div>
  );
}

function Compliance({ reports }: { reports: ReportsDto }) {
  return (
    <Card className="p-5 sm:p-6 xl:col-span-2">
      <SectionHeader
        title="SLA compliance"
        description="Share of tickets that met their target, by priority."
        action={
          <span className="grid size-9 place-items-center rounded-inner bg-brand-soft text-brand">
            <Gauge className="size-[18px]" aria-hidden="true" />
          </span>
        }
      />
      <ul className="mt-5 space-y-4">
        {PRIORITY_ORDER.map((priority) => {
          const value = toPercent(reports.slaCompliance?.[priority]);
          return (
            <li key={priority}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-semibold text-ink">
                  {PRIORITY_LABEL[priority]}
                </span>
                <span className="text-[12px] font-semibold text-ink tabular-nums">
                  {value === null ? "—" : `${value}%`}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mt-1.5 h-2 overflow-hidden rounded-pill bg-sunken"
              >
                <div
                  className={`h-full rounded-pill ${value === null ? "bg-line-strong" : complianceTone(value)}`}
                  style={{ width: `${value ?? 0}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function MetricRow({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-inner border border-line bg-sunken/50 p-3.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-inner bg-surface text-brand shadow-soft">
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">
          {label}
        </p>
        <p className="mt-0.5 font-display text-[20px] font-bold leading-tight text-ink tabular-nums">
          {value}
        </p>
        <p className="mt-0.5 text-[11px] text-faint">{hint}</p>
      </div>
    </div>
  );
}

function ResponseTimes({ reports }: { reports: ReportsDto }) {
  return (
    <Card className="p-5 sm:p-6">
      <SectionHeader
        title="Speed & satisfaction"
        description="Averages across resolved and responded tickets."
      />
      <div className="mt-4 space-y-3">
        <MetricRow
          icon={Timer}
          label="First response"
          value={formatMinutes(reports.avgFirstResponseMinutes)}
          hint="Average time to a public agent reply"
        />
        <MetricRow
          icon={Gauge}
          label="Resolution"
          value={formatMinutes(reports.avgResolutionMinutes)}
          hint="Average time to close"
        />
        <MetricRow
          icon={Star}
          label="CSAT average"
          value={
            reports.csatResponses > 0
              ? `${reports.csatAverage.toFixed(1)} / 5`
              : "—"
          }
          hint={`${formatNumber(reports.csatResponses)} ${reports.csatResponses === 1 ? "rating" : "ratings"}`}
        />
      </div>
    </Card>
  );
}

function OpenPerAgent({ reports }: { reports: ReportsDto }) {
  const agents = [...reports.openPerAgent].sort((a, b) => b.open - a.open);

  return (
    <Card className="p-5 sm:p-6">
      <SectionHeader
        title="Open per agent"
        description="Current load across the team."
        action={
          <span className="grid size-9 place-items-center rounded-inner bg-teal-soft text-teal">
            <Users className="size-[18px]" aria-hidden="true" />
          </span>
        }
      />
      {agents.length === 0 ? (
        <p className="mt-4 rounded-inner border border-dashed border-line bg-sunken/40 px-4 py-8 text-center text-[12px] text-faint">
          No assigned work right now.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {agents.map((agent) => (
            <li
              key={agent.agentId}
              className="flex items-center gap-3 rounded-inner border border-line/70 px-3 py-2"
            >
              <Avatar name={agent.name} size="sm" className="ring-0" />
              <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink">
                {agent.name}
              </span>
              <span className="rounded-pill bg-sunken px-2.5 py-1 text-[11px] font-semibold text-ink-2 tabular-nums">
                {formatNumber(agent.open)} open
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function BacklogAgeing({ reports }: { reports: ReportsDto }) {
  const buckets = reports.backlogAgeing;
  const max = Math.max(1, ...buckets.map((bucket) => bucket.count));
  const total = buckets.reduce((sum, bucket) => sum + bucket.count, 0);

  return (
    <Card className="p-5 sm:p-6">
      <SectionHeader
        title="Backlog ageing"
        description="How long open tickets have been waiting."
        action={
          <span className="grid size-9 place-items-center rounded-inner bg-warning-soft text-warning">
            <Layers3 className="size-[18px]" aria-hidden="true" />
          </span>
        }
      />
      {buckets.length === 0 ? (
        <p className="mt-4 rounded-inner border border-dashed border-line bg-sunken/40 px-4 py-8 text-center text-[12px] text-faint">
          The backlog is empty.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {buckets.map((bucket) => {
            const share = percent(bucket.count, total);
            return (
              <li key={bucket.bucket}>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[12px] font-medium text-body">
                    {bucket.bucket}
                  </span>
                  <span className="text-[11px] text-faint tabular-nums">
                    {formatNumber(bucket.count)} · {share}%
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="mt-1.5 h-2 overflow-hidden rounded-pill bg-sunken"
                >
                  <div
                    className="h-full rounded-pill bg-warning"
                    style={{
                      width:
                        bucket.count === 0
                          ? "0%"
                          : `${Math.max(6, Math.round((bucket.count / max) * 100))}%`,
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function ReportsPanel({ className }: { className?: string }) {
  const load = useCallback(() => fetchReports(), []);
  const { data, error, loading, refetch } = useApi(load);

  if (loading && !data) return <ReportsSkeleton />;

  if (error && !data) {
    return (
      <ErrorStateCard
        title="We couldn’t load the reports"
        message={error}
        onRetry={refetch}
      />
    );
  }

  if (!data) return <ReportsSkeleton />;

  return (
    <section aria-label="Reports" className={className}>
      <div className="mb-4">
        <SectionHeader
          title="Reports"
          description="The support promise, measured: compliance, load and satisfaction."
        />
      </div>

      {error ? (
        <RetryBanner
          message={`Reports may be out of date. ${error}`}
          onRetry={refetch}
          className="mb-4"
        />
      ) : null}

      <div className="grid gap-4 xl:grid-cols-3">
        <Compliance reports={data} />
        <ResponseTimes reports={data} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <OpenPerAgent reports={data} />
        <BacklogAgeing reports={data} />
      </div>
    </section>
  );
}
