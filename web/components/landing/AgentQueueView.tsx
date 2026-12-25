"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCheck,
  Clock3,
  Inbox,
  Loader2,
  ShieldAlert,
} from "lucide-react";

import { ErrorStateCard, RetryBanner } from "@/components/common/AsyncStates";
import { ReportsPanel } from "@/components/reports/ReportsPanel";
import { SlaBadge, SlaDue } from "@/components/sla/SlaBadge";
import {
  Button,
  Card,
  EmptyState,
  PriorityPill,
  SectionHeader,
  Skeleton,
  StatCard,
  StatusPill,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/kit";
import {
  claimTicket,
  fetchAllTickets,
  fetchMyQueue,
  getApiErrorMessage,
  getApiErrorStatus,
} from "@/lib/api";
import {
  formatNumber,
  parseDate,
  pluralize,
  relativeTime,
} from "@/lib/format";
import type { TicketDto } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { ROUTES, ticketRoute } from "@/lib/routes";

const RECENTLY_RESOLVED = 5;

interface QueueData {
  queue: TicketDto[];
  resolved: TicketDto[];
  unassigned: TicketDto[];
}

function dueValue(ticket: TicketDto): number {
  if (!ticket.resolutionDueAt) return Number.POSITIVE_INFINITY;
  const time = parseDate(ticket.resolutionDueAt).getTime();
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

function queueRank(ticket: TicketDto): number {
  return ticket.status === "FINISHED" || ticket.slaState === "MET" ? 1 : 0;
}

function byDueThenId(a: TicketDto, b: TicketDto): number {
  const byRank = queueRank(a) - queueRank(b);
  if (byRank !== 0) return byRank;
  const byDue = dueValue(a) - dueValue(b);
  return byDue !== 0 ? byDue : a.id - b.id;
}

function isToday(value: string | null | undefined): boolean {
  if (!value) return false;
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return false;
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

function isAtRisk(ticket: TicketDto): boolean {
  return (
    ticket.slaState === "AT_RISK" ||
    ticket.firstResponseSlaState === "AT_RISK"
  );
}

function isBreached(ticket: TicketDto): boolean {
  return (
    ticket.slaState === "BREACHED" ||
    ticket.firstResponseSlaState === "BREACHED"
  );
}

function QueueSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading your queue">
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-[122px] rounded-card" />
        ))}
      </div>
      <Skeleton className="h-[320px] rounded-card" />
      <Skeleton className="h-[220px] rounded-card" />
      <span className="sr-only">Loading your queue…</span>
    </div>
  );
}

function QueueRow({ ticket }: { ticket: TicketDto }) {
  const met = ticket.slaState === "MET";

  return (
    <TableRow className="hover:bg-transparent">
      <TableCell className="max-w-[340px] pl-4 lg:max-w-[440px]">
        <Link
          href={ticketRoute(ticket.id)}
          className="group block rounded-field outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <span className="block truncate text-[13px] font-semibold text-ink group-hover:text-brand">
            {ticket.title}
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-faint">
            #{ticket.id} · {ticket.projectName} · {ticket.createdByName}
          </span>
        </Link>
      </TableCell>
      <TableCell>
        <SlaBadge resolved={ticket.status === "FINISHED"} state={ticket.slaState} />
      </TableCell>
      <TableCell>
        {met ? (
          <span className="text-[11px] text-faint">Target met</span>
        ) : (
          <SlaDue resolved={ticket.status === "FINISHED"} dueAt={ticket.resolutionDueAt} state={ticket.slaState} />
        )}
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        <StatusPill status={ticket.status} />
      </TableCell>
      <TableCell className="hidden lg:table-cell">
        <PriorityPill priority={ticket.priority} />
      </TableCell>
      <TableCell className="pr-4 text-right">
        <Button asChild variant="ghost" size="sm">
          <Link
            href={ticketRoute(ticket.id)}
            aria-label={`Open ticket #${ticket.id}`}
          >
            Open
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </TableCell>
    </TableRow>
  );
}

function QueueMobileRow({ ticket }: { ticket: TicketDto }) {
  return (
    <li className="px-5 py-4">
      <Link
        href={ticketRoute(ticket.id)}
        className="block rounded-field outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ink">
              {ticket.title}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-faint">
              #{ticket.id} · {ticket.projectName}
            </p>
          </div>
          <SlaBadge resolved={ticket.status === "FINISHED"} state={ticket.slaState} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          <StatusPill status={ticket.status} />
          <PriorityPill priority={ticket.priority} />
          {ticket.slaState === "MET" ? (
            <span className="text-[11px] text-faint">Target met</span>
          ) : (
            <SlaDue resolved={ticket.status === "FINISHED"}
              dueAt={ticket.resolutionDueAt}
              state={ticket.slaState}
              className="ml-auto"
            />
          )}
        </div>
      </Link>
    </li>
  );
}

export function AgentQueueView() {
  const load = useCallback(async (): Promise<QueueData> => {
    const [queue, all] = await Promise.all([
      fetchMyQueue(),
      fetchAllTickets(),
    ]);
    return {
      queue: queue.filter((ticket) => ticket.status !== "FINISHED").sort(byDueThenId),
      resolved: queue
        .filter((ticket) => ticket.status === "FINISHED")
        .sort((a, b) => parseDate(b.updatedAt).getTime() - parseDate(a.updatedAt).getTime())
        .slice(0, RECENTLY_RESOLVED),
      unassigned: all
        .filter(
          (ticket) =>
            ticket.assignedToId === null &&
            !ticket.archived &&
            ticket.status !== "FINISHED"
        )
        .sort((a, b) => dueValue(a) - dueValue(b)),
    };
  }, []);

  const { data, error, loading, refetch } = useApi(load);

  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);

  const counters = useMemo(() => {
    const queue = data?.queue ?? [];
    return {
      dueToday: queue.filter(
        (ticket) =>
          isToday(ticket.resolutionDueAt) &&
          ticket.status !== "FINISHED" &&
          ticket.slaState !== "MET"
      ).length,
      atRisk: queue.filter(isAtRisk).length,
      breached: queue.filter(isBreached).length,
    };
  }, [data]);

  const handleClaim = async (ticket: TicketDto) => {
    if (claimingId !== null) return;
    setClaimingId(ticket.id);
    setClaimError(null);
    try {
      await claimTicket(ticket.id);
      refetch();
    } catch (reason: unknown) {
      const status = getApiErrorStatus(reason);
      setClaimError(
        status === 409
          ? "That ticket was just claimed by someone else. The queue has been refreshed."
          : getApiErrorMessage(reason, "We couldn’t claim that ticket.")
      );
      if (status === 409) refetch();
    } finally {
      setClaimingId(null);
    }
  };

  const queue = data?.queue ?? [];
  const resolved = data?.resolved ?? [];
  const unassigned = data?.unassigned ?? [];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="My queue"
        description={
          data
            ? `${formatNumber(queue.length)} open ${pluralize(queue.length, "ticket")} assigned to you, soonest due first.`
            : "Work assigned to you, ordered by SLA due date."
        }
        action={
          <Button asChild variant="secondary" size="sm">
            <Link href={ROUTES.tickets}>
              Full queue
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        }
      />

      {loading && !data ? (
        <QueueSkeleton />
      ) : error && !data ? (
        <ErrorStateCard
          title="We couldn’t load your queue"
          message={error}
          onRetry={refetch}
        />
      ) : (
        <>
          {error ? (
            <RetryBanner message={error} onRetry={refetch} />
          ) : null}
          {claimError ? (
            <RetryBanner message={claimError} onRetry={refetch} />
          ) : null}

          <section
            aria-label="Queue counters"
            className="grid gap-3 sm:grid-cols-3"
          >
            <StatCard
              label="Due today"
              value={formatNumber(counters.dueToday)}
              icon={Clock3}
              tone="brand"
              hint="Resolution targets landing today"
            />
            <StatCard
              label="At risk"
              value={formatNumber(counters.atRisk)}
              icon={AlertTriangle}
              tone="warning"
              hint="Less than 25% of the window left"
            />
            <StatCard
              label="Breached"
              value={formatNumber(counters.breached)}
              icon={ShieldAlert}
              tone="danger"
              hint="Past target without a resolution"
            />
          </section>

          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-4 sm:px-6">
              <SectionHeader
                title="Assigned to me"
                description={
                  queue.length === 0
                    ? "Nothing assigned yet. Claim work from below."
                    : "Ordered by resolution due date, soonest first."
                }
              />
            </div>

            {queue.length === 0 ? (
              <EmptyState
                icon={CheckCheck}
                title="Your queue is clear"
                description="Claim an unassigned ticket below to pick up new work."
              />
            ) : (
              <>
                <div className="hidden px-2 md:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-4">Ticket</TableHead>
                        <TableHead>SLA</TableHead>
                        <TableHead>Due</TableHead>
                        <TableHead className="hidden sm:table-cell">
                          Status
                        </TableHead>
                        <TableHead className="hidden lg:table-cell">
                          Priority
                        </TableHead>
                        <TableHead className="pr-4 text-right">
                          <span className="sr-only">Actions</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {queue.map((ticket) => (
                        <QueueRow key={ticket.id} ticket={ticket} />
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <ul className="divide-y divide-line/70 md:hidden">
                  {queue.map((ticket) => (
                    <QueueMobileRow key={ticket.id} ticket={ticket} />
                  ))}
                </ul>
              </>
            )}
            {resolved.length > 0 ? (
              <details className="group border-t border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 text-[13px] font-medium text-body outline-none hover:text-ink focus-visible:outline-2 focus-visible:outline-brand sm:px-6 [&::-webkit-details-marker]:hidden">
                  Recently resolved by you
                  <span className="text-faint transition-transform group-open:rotate-90" aria-hidden="true">›</span>
                </summary>
                <ul className="divide-y divide-line/70 border-t border-line">
                  {resolved.map((ticket) => (
                    <li key={ticket.id}>
                      <Link
                        href={ticketRoute(ticket.id)}
                        className="flex items-center gap-3 px-5 py-2.5 outline-none hover:bg-sunken/60 focus-visible:bg-sunken sm:px-6"
                      >
                        <span className="w-10 shrink-0 font-mono text-[12px] text-faint">#{ticket.id}</span>
                        <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{ticket.title}</span>
                        <SlaBadge resolved state={ticket.slaState} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-4 sm:px-6">
              <SectionHeader
                title="Unassigned"
                description={
                  unassigned.length > 0
                    ? `${formatNumber(unassigned.length)} ${pluralize(unassigned.length, "ticket")} waiting for an owner.`
                    : "Every open ticket has an owner."
                }
              />
            </div>

            {unassigned.length === 0 ? (
              <EmptyState
                compact
                icon={Inbox}
                title="Nothing to claim"
                description="New unassigned tickets will appear here."
              />
            ) : (
              <ul className="divide-y divide-line/70">
                {unassigned.map((ticket) => (
                  <li
                    key={ticket.id}
                    className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                  >
                    <div className="min-w-0">
                      <Link
                        href={ticketRoute(ticket.id)}
                        className="block rounded-field text-[13px] font-semibold text-ink outline-none hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      >
                        <span className="break-words">{ticket.title}</span>
                      </Link>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <PriorityPill priority={ticket.priority} />
                        <StatusPill status={ticket.status} />
                        <SlaBadge resolved={ticket.status === "FINISHED"} state={ticket.slaState} />
                        <span className="text-[11px] text-faint">
                          #{ticket.id} · raised {relativeTime(ticket.createdAt)}
                        </span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => void handleClaim(ticket)}
                      disabled={claimingId !== null}
                      aria-label={`Claim ticket #${ticket.id}: ${ticket.title}`}
                      className="self-start sm:self-auto"
                    >
                      {claimingId === ticket.id ? (
                        <>
                          <Loader2
                            className="animate-spin"
                            aria-hidden="true"
                          />
                          Claiming…
                        </>
                      ) : (
                        "Claim"
                      )}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <ReportsPanel />
        </>
      )}
    </div>
  );
}
