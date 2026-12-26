"use client";

import Link from "next/link";
import { useCallback } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, CircleDot, RefreshCw, ShieldAlert, UserX } from "lucide-react";

import { ActivityChart } from "@/components/dashboard/ActivityChart";
import { RecentTickets } from "@/components/dashboard/RecentTickets";
import { StatusBreakdown } from "@/components/dashboard/StatusBreakdown";
import { Button, Card, Skeleton, StatCard } from "@/components/ui/kit";
import { fetchAllTickets, fetchStats } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import type { TicketDto, TicketStatsDto } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface DashboardData {
  stats: TicketStatsDto;
  tickets: TicketDto[];
}

function DashboardHeader({ summary }: { summary?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-title text-ink">Dashboard</h1>
        <p className="mt-1 text-[14px] text-body" aria-live="polite">
          {summary ?? "Loading your workspace…"}
        </p>
      </div>
      <Button asChild variant="secondary">
        <Link href={ROUTES.tickets}>
          Open the queue
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading dashboard" className="space-y-5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-[112px] rounded-card" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <Skeleton className="h-[300px] rounded-card" />
        <Skeleton className="h-[300px] rounded-card" />
      </div>
      <Skeleton className="h-[280px] rounded-card" />
      <span className="sr-only">Loading dashboard…</span>
    </div>
  );
}

function summarise(openWork: number, breached: number, unassigned: number): string {
  if (openWork === 0) return "The queue is clear.";
  const parts = [`${formatNumber(openWork)} open`];
  if (unassigned > 0) parts.push(`${formatNumber(unassigned)} unassigned`);
  if (breached > 0) parts.push(`${formatNumber(breached)} past target`);
  return parts.join(" · ");
}

export default function DashboardView() {
  const load = useCallback(async (): Promise<DashboardData> => {
    const [stats, tickets] = await Promise.all([fetchStats(), fetchAllTickets()]);
    return { stats, tickets };
  }, []);

  const { data, error, loading, refetch } = useApi(load);

  if (loading) {
    return (
      <div className="space-y-5">
        <DashboardHeader />
        <DashboardSkeleton />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-5">
        <DashboardHeader summary="We couldn’t load the numbers." />
        <Card className="flex flex-col items-center px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-danger-soft text-danger-ink">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-heading text-ink">We couldn’t load your dashboard</h2>
          <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-faint">
            {error ?? "The dashboard returned no data. Please try again."}
          </p>
          <Button onClick={refetch} className="mt-5">
            <RefreshCw className="size-4" aria-hidden="true" />
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const { stats, tickets } = data;
  const inProgress = stats.byStatus.EXECUTED ?? 0;
  const waiting = stats.byStatus.PENDING ?? 0;
  const openWork = (stats.byStatus.OPEN ?? 0) + inProgress + waiting;
  const openTickets = tickets.filter((ticket) => ticket.status !== "FINISHED");
  const unassigned = openTickets.filter((ticket) => !ticket.assignedToId).length;
  const breached = openTickets.filter((ticket) => ticket.slaState === "BREACHED").length;
  const atRisk = openTickets.filter((ticket) => ticket.slaState === "AT_RISK").length;
  const weekCreated = stats.last7Days.reduce((sum, day) => sum + day.created, 0);
  const weekClosed = stats.last7Days.reduce((sum, day) => sum + day.closed, 0);

  return (
    <div className="space-y-5">
      <DashboardHeader summary={summarise(openWork, breached, unassigned)} />

      <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label="Open work"
          value={formatNumber(openWork)}
          icon={CircleDot}
          tone="brand"
          hint={`${formatNumber(inProgress)} in progress · ${formatNumber(waiting)} waiting on customers`}
          href={ROUTES.tickets}
        />
        <StatCard
          label="Unassigned"
          value={formatNumber(unassigned)}
          icon={UserX}
          tone={unassigned > 0 ? "warning" : "ink"}
          hint={unassigned > 0 ? "Open tickets without an owner" : "Every open ticket has an owner"}
          href={`${ROUTES.tickets}?assignee=none`}
        />
        <StatCard
          label="Past target"
          value={formatNumber(breached)}
          icon={ShieldAlert}
          tone={breached > 0 ? "danger" : "ink"}
          hint={atRisk > 0 ? `${formatNumber(atRisk)} more at risk` : "Nothing else at risk"}
          href={ROUTES.tickets}
        />
        <StatCard
          label="Resolved this week"
          value={formatNumber(weekClosed)}
          icon={CheckCircle2}
          tone="success"
          hint={`${formatNumber(weekCreated)} created in the same 7 days`}
          href={`${ROUTES.tickets}?view=FINISHED&sort=updatedAt&dir=desc`}
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <ActivityChart days={stats.last7Days} />
        <StatusBreakdown stats={stats} />
      </div>

      <RecentTickets tickets={tickets} />
    </div>
  );
}
