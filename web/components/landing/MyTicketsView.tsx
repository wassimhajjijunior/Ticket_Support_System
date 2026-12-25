"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Inbox,
  MessageCircle,
  Plus,
  Ticket,
} from "lucide-react";

import { ErrorStateCard } from "@/components/common/AsyncStates";
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  PriorityPill,
  SectionHeader,
  Skeleton,
  StatusPill,
} from "@/components/ui/kit";
import { SlaBadge, SlaDue } from "@/components/sla/SlaBadge";
import { CreateTicketModal } from "@/components/tickets/CreateTicketModal";
import { fetchComments, fetchMyTickets } from "@/lib/api";
import { useCurrentUser } from "@/lib/current-user";
import { formatNumber, parseDate, pluralize, relativeTime } from "@/lib/format";
import type { CommentDto, TicketDto } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { ticketRoute } from "@/lib/routes";
import { useNewTicketParam } from "@/lib/use-new-ticket-param";

interface TicketActivity {
  ticket: TicketDto;
  lastActivityAt: string;
  needsReply: boolean;
}

interface MyTicketsData {
  items: TicketActivity[];
}

function lastPublicComment(comments: CommentDto[]): CommentDto | undefined {
  const publicComments = comments
    .filter((comment) => comment.visibility !== "INTERNAL")
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  return publicComments.length > 0
    ? publicComments[publicComments.length - 1]
    : undefined;
}

function MyTicketsSkeleton() {
  return (
    <div role="status" aria-label="Loading your tickets" className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <Skeleton key={item} className="h-[172px] rounded-card" />
        ))}
      </div>
      <span className="sr-only">Loading your tickets…</span>
    </div>
  );
}

function TicketCard({
  ticket,
  needsReply,
  lastActivityAt,
}: {
  ticket: TicketDto;
  needsReply: boolean;
  lastActivityAt: string;
}) {
  return (
    <Link
      href={ticketRoute(ticket.id)}
      aria-label={`Open ticket #${ticket.id}: ${ticket.title}`}
      className="group block h-full rounded-card outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <Card className="flex h-full flex-col p-4 transition-[box-shadow,transform] duration-300 group-hover:-translate-y-0.5 group-hover:shadow-lift sm:p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill status={ticket.status} />
          <SlaBadge state={ticket.slaState} />
          {needsReply ? (
            <span className="ml-auto inline-flex items-center gap-1 rounded-pill bg-warning-soft px-2.5 py-1 text-[11px] font-semibold leading-none text-warning">
              <MessageCircle className="size-3" aria-hidden="true" />
              Your reply
            </span>
          ) : null}
        </div>

        <h3
          className="mt-3 line-clamp-2 break-words text-[14px] font-semibold leading-snug text-ink"
          title={ticket.title}
        >
          {ticket.title}
        </h3>
        <p className="mt-1 truncate text-[11px] text-faint">
          #{ticket.id} · {ticket.projectName}
        </p>

        <div className="mt-auto pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <PriorityPill priority={ticket.priority} />
            <SlaDue
              dueAt={ticket.resolutionDueAt}
              state={ticket.slaState}
            />
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/70 pt-3">
            <span className="flex min-w-0 items-center gap-2">
              <Avatar
                name={ticket.assignedToName ?? "Unassigned"}
                size="sm"
                className="ring-0"
              />
              <span className="truncate text-[11px] text-faint">
                {ticket.assignedToName ?? "Waiting for an agent"}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[11px] text-faint">
              {relativeTime(lastActivityAt)}
              <ArrowUpRight
                className="size-3.5 text-faint transition-colors group-hover:text-brand"
                aria-hidden="true"
              />
            </span>
          </div>
        </div>
      </Card>
    </Link>
  );
}

export function MyTicketsView() {
  const { user } = useCurrentUser();
  const [createOpen, setCreateOpen] = useState(false);
  const openCreate = useCallback(() => setCreateOpen(true), []);
  useNewTicketParam(openCreate);

  const load = useCallback(async (): Promise<MyTicketsData> => {
    const tickets = await fetchMyTickets();
    const currentUserId = user?.id;

    const commentResults = await Promise.allSettled(
      tickets.map((ticket) => {
        if (ticket.status === "FINISHED" || ticket.commentCount === 0) {
          return Promise.resolve<CommentDto[]>([]);
        }
        return fetchComments(ticket.id);
      })
    );

    const items: TicketActivity[] = tickets.map((ticket, index) => {
      const result = commentResults[index];
      const comments = result.status === "fulfilled" ? result.value : [];
      const last = lastPublicComment(comments);

      const lastActivityAt =
        last &&
        parseDate(last.createdAt).getTime() >
          parseDate(ticket.updatedAt).getTime()
          ? last.createdAt
          : ticket.updatedAt;

      let needsReply = ticket.status === "PENDING";
      if (
        !needsReply &&
        ticket.status !== "FINISHED" &&
        last &&
        currentUserId !== undefined &&
        last.authorId !== currentUserId &&
        (last.authorRole === "AGENT" || last.authorRole === "ADMIN")
      ) {
        needsReply = true;
      }

      return { ticket, lastActivityAt, needsReply };
    });

    return { items };
  }, [user?.id]);

  const { data, error, loading, refetch } = useApi(load);

  const items = useMemo(
    () =>
      [...(data?.items ?? [])].sort(
        (a, b) =>
          Number(b.needsReply) - Number(a.needsReply) ||
          parseDate(b.lastActivityAt).getTime() -
            parseDate(a.lastActivityAt).getTime()
      ),
    [data]
  );

  const waitingCount = items.filter((item) => item.needsReply).length;
  const openCount = items.filter(
    (item) => item.ticket.status !== "FINISHED"
  ).length;

  const header = (
    <SectionHeader
      title="My tickets"
      description={
        data
          ? `${formatNumber(openCount)} open of ${formatNumber(items.length)} ${pluralize(items.length, "ticket")}. We’ll ping you when an agent replies.`
          : "Everything you’ve raised, in one place."
      }
      action={
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" aria-hidden="true" />
          New ticket
        </Button>
      }
    />
  );

  return (
    <div className="space-y-4">
      {header}

      {loading && !data ? (
        <MyTicketsSkeleton />
      ) : error && !data ? (
        <ErrorStateCard
          title="We couldn’t load your tickets"
          message={error}
          onRetry={refetch}
        />
      ) : items.length === 0 ? (
        <Card className="overflow-hidden">
          <EmptyState
            icon={Ticket}
            title="No tickets yet"
            description="When something breaks, raise a ticket and it will show up here."
            action={
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" aria-hidden="true" />
                New ticket
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {waitingCount > 0 ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-inner border border-warning/25 bg-warning-soft px-4 py-3 text-[12px] leading-snug text-warning"
            >
              <MessageCircle
                className="mt-px size-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                <span className="font-semibold text-ink">
                  {waitingCount} {pluralize(waitingCount, "ticket")} waiting on
                  your reply.
                </span>{" "}
                Open one and add the details the agent asked for.
              </span>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 rounded-inner border border-danger/20 bg-danger-soft px-4 py-3 text-[12px] text-danger"
            >
              <Inbox className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                Your tickets may be out of date. {error}
              </span>
              <Button variant="ghost" size="sm" onClick={refetch}>
                Retry
              </Button>
            </div>
          ) : null}

          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {items.map(({ ticket, needsReply, lastActivityAt }) => (
              <li key={ticket.id}>
                <TicketCard
                  ticket={ticket}
                  needsReply={needsReply}
                  lastActivityAt={lastActivityAt}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      {createOpen ? (
        <CreateTicketModal
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreated={() => {
            setCreateOpen(false);
            refetch();
          }}
        />
      ) : null}
    </div>
  );
}
