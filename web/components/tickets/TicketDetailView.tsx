"use client";

import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertCircle,
  Archive,
  ChevronLeft,
  Eye,
  Loader2,
  Lock,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  RotateCcw,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";

import { ActivityTimeline, isInternalEvent } from "@/components/tickets/ActivityTimeline";
import { CsatControl } from "@/components/tickets/CsatControl";
import { SlaPanel } from "@/components/sla/SlaPanel";
import { isStaff } from "@/components/layout/nav-items";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Avatar,
  Button,
  Card,
  Modal,
  PriorityPill,
  SectionHeader,
  Segmented,
  Skeleton,
  StatusPill,
} from "@/components/ui/kit";
import {
  addComment,
  assignTicket,
  claimTicket,
  deleteTicket,
  fetchAgents,
  fetchComments,
  fetchTicket,
  fetchTicketEvents,
  getApiErrorMessage,
  getApiErrorStatus,
  reopenTicket,
  updateTicketStatus,
} from "@/lib/api";
import { useCurrentUser } from "@/lib/current-user";
import { longDate, relativeTime } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import {
  ROLE_LABEL,
  STATUS_LABEL,
  STATUS_ORDER,
  type CommentDto,
  type CommentVisibility,
  type TicketDto,
  type TicketEventDto,
  type TicketStatus,
  type UserDto,
} from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";

import { EditTicketModal } from "./EditTicketModal";
import { inlineErrorClass, selectClass, textareaClass } from "./form-styles";

interface DetailData {
  ticket: TicketDto;
  comments: CommentDto[];
  events: TicketEventDto[];
  timelineError: string | null;
}

type BusyAction = "status" | "assign" | "delete" | "claim" | "reopen" | null;

interface BackLink {
  href: string;
  label: string;
}

const CUSTOMER_STATUS_HINT: Record<TicketStatus, string> = {
  OPEN: "Waiting for an agent to pick it up.",
  EXECUTED: "An agent is working on it.",
  PENDING: "The team is waiting for your reply.",
  FINISHED: "Resolved. Reopen it if the problem comes back.",
};

function backLinkFor(staff: boolean): BackLink {
  return staff
    ? { href: ROUTES.tickets, label: "Tickets" }
    : { href: ROUTES.app, label: "My requests" };
}

function BackButton({ back }: { back: BackLink }) {
  return (
    <Link
      href={back.href}
      className="inline-flex items-center gap-1 rounded-[4px] text-[13px] font-medium text-faint outline-none transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
    >
      <ChevronLeft className="size-4" aria-hidden="true" />
      {back.label}
    </Link>
  );
}

function DetailSkeleton() {
  return (
    <div role="status" aria-label="Loading ticket" className="space-y-5">
      <Skeleton className="h-4 w-24" />
      <div className="space-y-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-8 w-2/3" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_320px]">
        <Skeleton className="h-96 w-full rounded-card" />
        <Skeleton className="h-72 w-full rounded-card" />
      </div>
      <span className="sr-only">Loading ticket…</span>
    </div>
  );
}

function DetailError({ message, onRetry, back }: { message: string; onRetry: () => void; back: BackLink }) {
  return (
    <div className="space-y-4">
      <BackButton back={back} />
      <Card className="flex flex-col items-center px-6 py-14 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-danger-soft text-danger-ink">
          <AlertCircle className="size-5" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-heading text-ink">We couldn&apos;t load this ticket</h1>
        <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-faint">{message}</p>
        <Button onClick={onRetry} className="mt-5">
          <RefreshCw className="size-4" aria-hidden="true" />
          Try again
        </Button>
      </Card>
    </div>
  );
}

function Property({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] items-baseline gap-3 py-2">
      <dt className="text-[12px] text-faint">{label}</dt>
      <dd className="min-w-0 break-words text-[13px] text-ink">{children}</dd>
    </div>
  );
}

function Message({
  id,
  author,
  role,
  timestamp,
  note,
  internal,
  children,
}: {
  id?: string;
  author: string;
  role?: string;
  timestamp: string;
  note?: string;
  internal?: boolean;
  children: ReactNode;
}) {
  return (
    <li
      id={id}
      className={cn(
        "flex scroll-mt-24 gap-3 px-4 py-4 sm:px-5",
        internal && "border-l-2 border-warning bg-warning-soft/40"
      )}
    >
      <Avatar name={author} size="sm" className="ring-0" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p className="text-[13px] font-semibold text-ink">{author}</p>
          {role ? <p className="text-[12px] text-faint">{role}</p> : null}
          {internal ? (
            <span className="inline-flex items-center gap-1 rounded-[6px] bg-warning-soft px-1.5 py-0.5 text-[11px] font-medium text-warning-ink">
              <Lock className="size-3" aria-hidden="true" />
              Internal note
            </span>
          ) : null}
          <p className="text-[12px] text-faint">
            {note ? `${note} · ` : ""}
            <time dateTime={timestamp} title={longDate(timestamp)}>
              {relativeTime(timestamp)}
            </time>
          </p>
        </div>
        <div className="mt-1.5 whitespace-pre-line break-words text-[14px] leading-relaxed text-body">{children}</div>
      </div>
    </li>
  );
}

export function TicketDetailView({ ticketId }: { ticketId: number }) {
  const router = useRouter();
  const { user } = useCurrentUser();

  const [ticket, setTicket] = useState<TicketDto | null>(null);
  const [comments, setComments] = useState<CommentDto[]>([]);
  const [agents, setAgents] = useState<UserDto[]>([]);
  const [events, setEvents] = useState<TicketEventDto[]>([]);
  const [timelineError, setTimelineError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [commentText, setCommentText] = useState("");
  const [commentVisibility, setCommentVisibility] = useState<CommentVisibility>("PUBLIC");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [postingComment, setPostingComment] = useState(false);

  const load = useCallback(async (): Promise<DetailData> => {
    try {
      const eventsTask = fetchTicketEvents(ticketId)
        .then((list) => ({ events: list, error: null as string | null }))
        .catch((reason: unknown) => ({
          events: [] as TicketEventDto[],
          error: getApiErrorMessage(reason, "We couldn’t load the activity trail."),
        }));

      const [nextTicket, nextComments, eventsResult] = await Promise.all([
        fetchTicket(ticketId),
        fetchComments(ticketId),
        eventsTask,
      ]);

      return {
        ticket: nextTicket,
        comments: nextComments,
        events: eventsResult.events,
        timelineError: eventsResult.error,
      };
    } catch (reason: unknown) {
      if (getApiErrorStatus(reason) === 404) setMissing(true);
      throw reason;
    }
  }, [ticketId]);

  const { data, error, loading, refetch } = useApi(load);

  useEffect(() => {
    if (!data) return;
    setTicket(data.ticket);
    setComments(data.comments);
    setEvents(data.events);
    setTimelineError(data.timelineError);
  }, [data]);

  const currentTicket = ticket ?? data?.ticket ?? null;
  const currentEvents = ticket ? events : (data?.events ?? []);
  const currentTimelineError = ticket ? timelineError : (data?.timelineError ?? timelineError);

  const canInternal = isStaff(user?.role);
  const back = backLinkFor(canInternal);

  useEffect(() => {
    if (!canInternal) return;
    let active = true;
    fetchAgents()
      .then((list) => {
        if (active) setAgents(list);
      })
      .catch((reason: unknown) => {
        if (active) toast.error(getApiErrorMessage(reason, "We couldn’t load the agent list."));
      });
    return () => {
      active = false;
    };
  }, [canInternal]);

  const visibleComments = useMemo(() => {
    const source = ticket ? comments : (data?.comments ?? []);
    return [...source]
      .filter((comment) => canInternal || comment.visibility !== "INTERNAL")
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [ticket, comments, data, canInternal]);

  const commentLinks = useMemo(() => {
    const links = new Map<number, number>();
    const source = ticket ? events : (data?.events ?? []);
    const commentEvents = [...source]
      .filter((event) => event.eventType === "COMMENT_ADDED" && (canInternal || !isInternalEvent(event)))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    if (commentEvents.length !== visibleComments.length) return links;

    commentEvents.forEach((event, index) => {
      const comment = visibleComments[index];
      if (comment) links.set(event.id, comment.id);
    });
    return links;
  }, [ticket, events, data, visibleComments, canInternal]);

  if (missing) {
    notFound();
  }

  if (loading && !currentTicket) {
    return <DetailSkeleton />;
  }

  if (error && !currentTicket) {
    return <DetailError message={error} onRetry={refetch} back={back} />;
  }

  if (!currentTicket) {
    return <DetailSkeleton />;
  }

  const isCreator = Boolean(user && user.id === currentTicket.createdById);
  const canManage = canInternal || isCreator;
  const showClaim = !currentTicket.assignedToId && canInternal;
  const canReopen = currentTicket.status === "FINISHED" && canManage;
  const showCsat = currentTicket.status === "FINISHED" && isCreator;
  const awaitingCustomer = isCreator && !canInternal && currentTicket.status === "PENDING";
  const isInternalDraft = canInternal && commentVisibility === "INTERNAL";

  const runAction = async (
    action: Exclude<BusyAction, null>,
    task: () => Promise<TicketDto>,
    success: (updated: TicketDto) => string,
    failure: string
  ) => {
    if (busyAction) return;
    setBusyAction(action);
    try {
      const updated = await task();
      setTicket(updated);
      toast.success(success(updated));
      refetch();
    } catch (reason: unknown) {
      toast.error(getApiErrorMessage(reason, failure));
    } finally {
      setBusyAction(null);
    }
  };

  const handleStatus = (nextStatus: TicketStatus) => {
    if (nextStatus === currentTicket.status) return;
    void runAction(
      "status",
      () => updateTicketStatus(currentTicket.id, nextStatus),
      (updated) => `Status set to ${STATUS_LABEL[updated.status]}`,
      "We couldn’t update the status."
    );
  };

  const handleAssign = (value: string) => {
    const assigneeId = value === "unassigned" ? null : Number(value);
    if (assigneeId === currentTicket.assignedToId) return;
    void runAction(
      "assign",
      () => assignTicket(currentTicket.id, assigneeId),
      (updated) => (updated.assignedToName ? `Assigned to ${updated.assignedToName}` : "Ticket unassigned"),
      "We couldn’t assign the ticket."
    );
  };

  const handleClaim = () =>
    void runAction("claim", () => claimTicket(currentTicket.id), () => "You own this ticket now", "We couldn’t claim this ticket.");

  const handleReopen = () =>
    void runAction("reopen", () => reopenTicket(currentTicket.id, {}), () => "Ticket reopened", "We couldn’t reopen this ticket.");

  const handleDelete = async () => {
    if (busyAction) return;
    setBusyAction("delete");
    setDeleteError(null);
    try {
      await deleteTicket(currentTicket.id);
      setDeleteOpen(false);
      toast.success(`Ticket #${currentTicket.id} archived`);
      router.push(back.href);
      router.refresh();
    } catch (reason: unknown) {
      setDeleteError(getApiErrorMessage(reason, "We couldn’t archive the ticket."));
      setBusyAction(null);
    }
  };

  const handleComment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = commentText.trim();
    if (!content) {
      setCommentError("Write a message before sending.");
      return;
    }

    setPostingComment(true);
    setCommentError(null);
    try {
      const created = await addComment(currentTicket.id, content, canInternal ? commentVisibility : "PUBLIC");
      setComments((current) => [...current, created]);
      setTicket((current) => (current ? { ...current, commentCount: current.commentCount + 1 } : current));
      setCommentText("");
      toast.success(created.visibility === "INTERNAL" ? "Internal note added" : "Reply sent");
      refetch();
    } catch (reason: unknown) {
      setCommentError(getApiErrorMessage(reason, "We couldn’t send your message."));
    } finally {
      setPostingComment(false);
    }
  };

  const handleUpdated = (updated: TicketDto) => {
    setTicket(updated);
    setEditOpen(false);
    toast.success("Ticket updated");
    refetch();
  };

  const roleLabel = (comment: CommentDto): string | undefined => {
    if (comment.authorName === currentTicket.createdByName) return "Requester";
    return comment.authorRole ? ROLE_LABEL[comment.authorRole] : undefined;
  };

  return (
    <div className="space-y-5">
      <BackButton back={back} />

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] text-faint">#{currentTicket.id}</span>
            <StatusPill status={currentTicket.status} />
            <PriorityPill priority={currentTicket.priority} />
          </div>
          <h1 className="mt-2 break-words text-[22px] font-semibold leading-tight text-ink sm:text-[26px]">
            {currentTicket.title}
          </h1>
          <p className="mt-1.5 text-[13px] text-faint">
            Opened by {currentTicket.createdByName} in {currentTicket.projectName} ·{" "}
            <time dateTime={currentTicket.createdAt} title={longDate(currentTicket.createdAt)}>
              {relativeTime(currentTicket.createdAt)}
            </time>
          </p>
          {canInternal ? null : (
            <p className="mt-2 text-[14px] font-medium text-ink">{CUSTOMER_STATUS_HINT[currentTicket.status]}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {showClaim ? (
            <Button size="sm" onClick={handleClaim} disabled={busyAction !== null}>
              {busyAction === "claim" ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="size-4" aria-hidden="true" />
              )}
              {busyAction === "claim" ? "Claiming…" : "Claim"}
            </Button>
          ) : null}
          {canReopen ? (
            <Button variant="secondary" size="sm" onClick={handleReopen} disabled={busyAction !== null}>
              {busyAction === "reopen" ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="size-4" aria-hidden="true" />
              )}
              {busyAction === "reopen" ? "Reopening…" : "Reopen"}
            </Button>
          ) : null}
          {canManage ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" size="icon-sm" aria-label="More actions">
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={6}
                className="w-48 rounded-inner border-line bg-surface p-1.5 shadow-float"
              >
                <DropdownMenuItem
                  onSelect={() => setEditOpen(true)}
                  className="cursor-pointer rounded-seg px-2.5 py-2 text-[13px] text-body focus:bg-sunken focus:text-ink"
                >
                  <Pencil className="size-4" aria-hidden="true" />
                  Edit details
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-line" />
                <DropdownMenuItem
                  onSelect={() => {
                    setDeleteError(null);
                    setDeleteOpen(true);
                  }}
                  className="cursor-pointer rounded-seg px-2.5 py-2 text-[13px] text-danger-ink focus:bg-danger-soft focus:text-danger-ink"
                >
                  <Archive className="size-4" aria-hidden="true" />
                  Archive ticket
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          <Card className="overflow-hidden">
            <h2 className="sr-only">Conversation</h2>
            <ol className="divide-y divide-line/70">
              <Message
                author={currentTicket.createdByName}
                role="Requester"
                note="opened the ticket"
                timestamp={currentTicket.createdAt}
              >
                {currentTicket.description}
              </Message>
              {visibleComments.map((comment) => (
                <Message
                  key={comment.id}
                  id={`comment-${comment.id}`}
                  author={comment.authorName}
                  role={roleLabel(comment)}
                  timestamp={comment.createdAt}
                  internal={comment.visibility === "INTERNAL"}
                >
                  {comment.content}
                </Message>
              ))}
            </ol>

            <form onSubmit={handleComment} noValidate className="border-t border-line bg-sunken/40 px-4 py-4 sm:px-5">
              {awaitingCustomer ? (
                <p className="mb-3 rounded-field border border-warning/30 bg-warning-soft px-3 py-2 text-[13px] text-warning-ink">
                  The team needs more information from you to continue.
                </p>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {canInternal ? (
                  <Segmented
                    ariaLabel="Message visibility"
                    value={commentVisibility}
                    onChange={setCommentVisibility}
                    options={[
                      { value: "PUBLIC", label: "Reply" },
                      { value: "INTERNAL", label: "Internal note" },
                    ]}
                  />
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-faint">
                    <Eye className="size-3.5" aria-hidden="true" />
                    Reply to the support team
                  </span>
                )}
                <span className="text-[12px] text-faint">
                  {isInternalDraft ? "Only agents and admins see this" : canInternal ? "The requester sees this" : ""}
                </span>
              </div>

              <label htmlFor="comment-content" className="sr-only">
                {isInternalDraft ? "Write an internal note" : "Write a reply"}
              </label>
              <textarea
                id="comment-content"
                name="comment"
                placeholder={isInternalDraft ? "Write a note for the team…" : "Write a reply…"}
                value={commentText}
                onChange={(event) => {
                  setCommentText(event.target.value);
                  if (commentError) setCommentError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                aria-invalid={commentError ? true : undefined}
                aria-describedby={commentError ? "comment-content-error" : "comment-content-hint"}
                className={cn("mt-3 bg-surface", textareaClass, isInternalDraft && "border-warning/50")}
              />
              {commentError ? (
                <p id="comment-content-error" role="alert" className={`mt-1.5 ${inlineErrorClass}`}>
                  <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                  {commentError}
                </p>
              ) : null}
              <div className="mt-2 flex items-center justify-between gap-3">
                <span id="comment-content-hint" className="hidden text-[12px] text-faint sm:inline">
                  Ctrl + Enter to send
                </span>
                <Button type="submit" size="sm" disabled={postingComment} className="ml-auto">
                  {postingComment ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                  {postingComment ? "Sending…" : isInternalDraft ? "Add internal note" : "Send reply"}
                </Button>
              </div>
            </form>
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-line px-4 py-3.5 sm:px-5">
              <SectionHeader title="Activity" description="Every change on this ticket, oldest first." />
            </div>
            <ActivityTimeline
              events={currentEvents}
              error={currentTimelineError}
              loading={loading && !data}
              onRetry={refetch}
              showInternal={canInternal}
              commentLinks={commentLinks}
            />
          </Card>
        </div>

        <aside aria-label="Ticket details" className="space-y-5">
          <Card className="p-4 sm:p-5">
            <h2 className="text-[14px] font-semibold text-ink">Details</h2>

            {canInternal ? (
              <div className="mt-3 space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="ticket-status" className="text-[12px] text-faint">
                    Status
                  </label>
                  <select
                    id="ticket-status"
                    value={currentTicket.status}
                    onChange={(event) => handleStatus(event.target.value as TicketStatus)}
                    disabled={busyAction !== null}
                    className={selectClass}
                  >
                    {STATUS_ORDER.map((status) => (
                      <option key={status} value={status}>
                        {STATUS_LABEL[status]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ticket-assignee" className="text-[12px] text-faint">
                    Assignee
                  </label>
                  <select
                    id="ticket-assignee"
                    value={currentTicket.assignedToId ? String(currentTicket.assignedToId) : "unassigned"}
                    onChange={(event) => handleAssign(event.target.value)}
                    disabled={busyAction !== null}
                    className={selectClass}
                  >
                    <option value="unassigned">Unassigned</option>
                    {agents.map((agent) => (
                      <option key={agent.id} value={agent.id}>
                        {agent.username}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : null}

            <dl className="mt-3 divide-y divide-line/70 border-t border-line">
              {canInternal ? null : (
                <Property label="Handled by">{currentTicket.assignedToName ?? "Not assigned yet"}</Property>
              )}
              <Property label="Priority">
                <PriorityPill priority={currentTicket.priority} />
              </Property>
              {canInternal ? <Property label="Requester">{currentTicket.createdByName}</Property> : null}
              <Property label="Project">{currentTicket.projectName}</Property>
              <Property label="Opened">
                <time dateTime={currentTicket.createdAt}>{longDate(currentTicket.createdAt)}</time>
              </Property>
              <Property label="Last update">
                <time dateTime={currentTicket.updatedAt} title={longDate(currentTicket.updatedAt)}>
                  {relativeTime(currentTicket.updatedAt)}
                </time>
              </Property>
            </dl>
          </Card>

          {showCsat ? (
            <CsatControl ticketId={currentTicket.id} initialRating={currentTicket.rating ?? null} onConflict={refetch} />
          ) : null}

          {canInternal ? <SlaPanel ticket={currentTicket} /> : null}
        </aside>
      </div>

      {editOpen ? (
        <EditTicketModal open={editOpen} onOpenChange={setEditOpen} ticket={currentTicket} onUpdated={handleUpdated} />
      ) : null}

      <Modal
        open={deleteOpen}
        onOpenChange={(next) => {
          setDeleteOpen(next);
          if (!next) setDeleteError(null);
        }}
        title={`Archive ticket #${currentTicket.id}?`}
        description="Archiving hides the ticket from every list. Its conversation and activity trail are kept."
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setDeleteOpen(false)} disabled={busyAction === "delete"}>
              Cancel
            </Button>
            <Button type="button" variant="danger" onClick={() => void handleDelete()} disabled={busyAction === "delete"}>
              {busyAction === "delete" ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {busyAction === "delete" ? "Archiving…" : "Archive ticket"}
            </Button>
          </>
        }
      >
        <p className="text-[13px] leading-relaxed text-body">
          You&apos;re about to archive <span className="font-semibold text-ink">{currentTicket.title}</span>. The audit
          trail stays intact.
        </p>
        {deleteError ? (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-field border border-danger/20 bg-danger-soft px-3.5 py-3 text-[12px] leading-snug text-danger-ink"
          >
            <AlertCircle className="mt-px size-4 shrink-0" aria-hidden="true" />
            {deleteError}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
