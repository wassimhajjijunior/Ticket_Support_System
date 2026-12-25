"use client";

import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  Loader2,
  Lock,
  MessageSquare,
  Pencil,
  RefreshCw,
  RotateCcw,
  Archive,
  UserPlus,
} from "lucide-react";

import {
  ActivityTimeline,
  isInternalEvent,
} from "@/components/tickets/ActivityTimeline";
import { CsatControl } from "@/components/tickets/CsatControl";
import { SlaPanel } from "@/components/sla/SlaPanel";
import {
  Avatar,
  Button,
  Card,
  EmptyState,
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
import {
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

import { EditTicketModal } from "./EditTicketModal";
import { inlineErrorClass, selectClass, textareaClass } from "./form-styles";
import { isStaff } from "@/components/layout/nav-items";
import { ROUTES } from "@/lib/routes";

interface DetailData {
  ticket: TicketDto;
  comments: CommentDto[];
  events: TicketEventDto[];
  timelineError: string | null;
}

type BusyAction = "status" | "assign" | "delete" | "claim" | "reopen" | null;

function DetailSkeleton() {
  return (
    <div role="status" aria-label="Loading ticket" className="space-y-4">
      <Skeleton className="h-9 w-32 rounded-pill" />
      <Skeleton className="h-64 w-full rounded-card" />
      <Skeleton className="h-44 w-full rounded-card" />
      <Skeleton className="h-72 w-full rounded-card" />
      <span className="sr-only">Loading ticket…</span>
    </div>
  );
}

interface BackLink {
  href: string;
  label: string;
}

function backLinkFor(staff: boolean): BackLink {
  return staff
    ? { href: ROUTES.tickets, label: "Back to tickets" }
    : { href: ROUTES.app, label: "Back to my requests" };
}

function DetailError({
  message,
  onRetry,
  back,
}: {
  message: string;
  onRetry: () => void;
  back: BackLink;
}) {
  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm">
        <Link href={back.href}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          {back.label}
        </Link>
      </Button>
      <Card className="flex flex-col items-center px-6 py-14 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-danger-soft text-danger">
          <AlertCircle className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 font-display text-heading text-ink">
          We couldn&apos;t load this ticket
        </h2>
        <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-faint">
          {message}
        </p>
        <Button onClick={onRetry} className="mt-5">
          <RefreshCw className="size-4" aria-hidden="true" />
          Try again
        </Button>
      </Card>
    </div>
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
  const [actionError, setActionError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [commentText, setCommentText] = useState("");
  const [commentVisibility, setCommentVisibility] =
    useState<CommentVisibility>("PUBLIC");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [postingComment, setPostingComment] = useState(false);

  const load = useCallback(async (): Promise<DetailData> => {
    try {
      const eventsTask = fetchTicketEvents(ticketId)
        .then((list) => ({ events: list, error: null as string | null }))
        .catch((reason: unknown) => ({
          events: [] as TicketEventDto[],
          error: getApiErrorMessage(
            reason,
            "We couldn’t load the activity trail."
          ),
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
  const currentTimelineError = ticket
    ? timelineError
    : (data?.timelineError ?? timelineError);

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
        if (active) {
          setActionError(
            getApiErrorMessage(reason, "We couldn’t load the agent list.")
          );
        }
      });
    return () => {
      active = false;
    };
  }, [canInternal]);

  const visibleComments = useMemo(() => {
    const source = ticket ? comments : (data?.comments ?? []);
    return [...source]
      .filter((comment) => canInternal || comment.visibility !== "INTERNAL")
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
  }, [ticket, comments, data, canInternal]);

  const commentLinks = useMemo(() => {
    const links = new Map<number, number>();
    const source = ticket ? events : (data?.events ?? []);
    const commentEvents = [...source]
      .filter(
        (event) =>
          event.eventType === "COMMENT_ADDED" &&
          (canInternal || !isInternalEvent(event))
      )
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );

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
  const canReopen =
    currentTicket.status === "FINISHED" && (canInternal || isCreator);
  const showCsat = currentTicket.status === "FINISHED" && isCreator;
  const isInternalDraft = canInternal && commentVisibility === "INTERNAL";

  const handleStatus = async (nextStatus: TicketStatus) => {
    if (nextStatus === currentTicket.status || busyAction) return;
    setBusyAction("status");
    setActionError(null);
    try {
      const updated = await updateTicketStatus(
        currentTicket.id,
        nextStatus
      );
      setTicket(updated);
      refetch();
    } catch (reason: unknown) {
      setActionError(
        getApiErrorMessage(reason, "We couldn't update the status.")
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleAssign = async (value: string) => {
    if (busyAction) return;
    const assigneeId = value === "unassigned" ? null : Number(value);
    if (assigneeId === currentTicket.assignedToId) return;
    setBusyAction("assign");
    setActionError(null);
    try {
      const updated = await assignTicket(currentTicket.id, assigneeId);
      setTicket(updated);
      refetch();
    } catch (reason: unknown) {
      setActionError(
        getApiErrorMessage(reason, "We couldn't assign the ticket.")
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleClaim = async () => {
    if (busyAction) return;
    setBusyAction("claim");
    setActionError(null);
    try {
      const updated = await claimTicket(currentTicket.id);
      setTicket(updated);
      refetch();
    } catch (reason: unknown) {
      setActionError(
        getApiErrorMessage(reason, "We couldn't claim this ticket.")
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleReopen = async () => {
    if (busyAction) return;
    setBusyAction("reopen");
    setActionError(null);
    try {
      const updated = await reopenTicket(currentTicket.id, {});
      setTicket(updated);
      refetch();
    } catch (reason: unknown) {
      setActionError(
        getApiErrorMessage(reason, "We couldn't reopen this ticket.")
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async () => {
    if (busyAction) return;
    setBusyAction("delete");
    setDeleteError(null);
    try {
      await deleteTicket(currentTicket.id);
      setDeleteOpen(false);
      router.push(back.href);
      router.refresh();
    } catch (reason: unknown) {
      setDeleteError(
        getApiErrorMessage(reason, "We couldn't archive the ticket.")
      );
      setBusyAction(null);
    }
  };

  const handleComment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = commentText.trim();
    if (!content) {
      setCommentError("Write a comment before posting.");
      return;
    }

    setPostingComment(true);
    setCommentError(null);
    try {
      const created = await addComment(
        currentTicket.id,
        content,
        canInternal ? commentVisibility : "PUBLIC"
      );
      setComments((current) => [...current, created]);
      setTicket((current) =>
        current
          ? { ...current, commentCount: current.commentCount + 1 }
          : current
      );
      setCommentText("");
      refetch();
    } catch (reason: unknown) {
      setCommentError(
        getApiErrorMessage(reason, "We couldn't post your comment.")
      );
    } finally {
      setPostingComment(false);
    }
  };

  const handleUpdated = (updated: TicketDto) => {
    setTicket(updated);
    setEditOpen(false);
    refetch();
  };

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm">
        <Link href={back.href}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          {back.label}
        </Link>
      </Button>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-faint">
                #{currentTicket.id}
              </span>
              <StatusPill status={currentTicket.status} />
              <PriorityPill priority={currentTicket.priority} />
            </div>
            <h2 className="mt-2 break-words font-display text-heading text-ink">
              {currentTicket.title}
            </h2>
            <p className="mt-1 text-[12px] text-faint">
              Created by {currentTicket.createdByName} ·{" "}
              {currentTicket.projectName}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {showClaim ? (
              <Button
                size="sm"
                onClick={() => void handleClaim()}
                disabled={busyAction !== null}
              >
                {busyAction === "claim" ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Claiming…
                  </>
                ) : (
                  <>
                    <UserPlus className="size-4" aria-hidden="true" />
                    Claim
                  </>
                )}
              </Button>
            ) : null}
            {canReopen ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleReopen()}
                disabled={busyAction !== null}
              >
                {busyAction === "reopen" ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Reopening…
                  </>
                ) : (
                  <>
                    <RotateCcw className="size-4" aria-hidden="true" />
                    Reopen
                  </>
                )}
              </Button>
            ) : null}
            {canManage ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditOpen(true)}
                >
                  <Pencil className="size-4" aria-hidden="true" />
                  Edit
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteOpen(true);
                  }}
                >
                  <Archive className="size-4" aria-hidden="true" />
                  Archive
                </Button>
              </>
            ) : null}
          </div>
        </div>

        {canInternal ? (
        <div className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="ticket-status"
              className="text-[13px] font-medium text-ink"
            >
              Status
            </label>
            <select
              id="ticket-status"
              value={currentTicket.status}
              onChange={(event) =>
                void handleStatus(event.target.value as TicketStatus)
              }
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
            <label
              htmlFor="ticket-assignee"
              className="text-[13px] font-medium text-ink"
            >
              Assignee
            </label>
            <select
              id="ticket-assignee"
              value={
                currentTicket.assignedToId
                  ? String(currentTicket.assignedToId)
                  : "unassigned"
              }
              onChange={(event) => void handleAssign(event.target.value)}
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
        ) : (
          <dl className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
            <div className="space-y-1">
              <dt className="text-[12px] font-medium text-faint">Status</dt>
              <dd className="text-[13px] font-medium text-ink">
                {STATUS_LABEL[currentTicket.status]}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-[12px] font-medium text-faint">
                Handled by
              </dt>
              <dd className="text-[13px] font-medium text-ink">
                {currentTicket.assignedToName ?? "Waiting for an agent"}
              </dd>
            </div>
          </dl>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-faint">
          <span>Created {longDate(currentTicket.createdAt)}</span>
          <span>Updated {relativeTime(currentTicket.updatedAt)}</span>
          <span>
            {currentTicket.commentCount}{" "}
            {currentTicket.commentCount === 1 ? "comment" : "comments"}
          </span>
          {currentTicket.visibilitySummary ? (
            <span>
              {currentTicket.visibilitySummary.publicComments} public ·{" "}
              {currentTicket.visibilitySummary.internalNotes} internal
            </span>
          ) : null}
        </div>

        {actionError ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-field border border-danger/20 bg-danger-soft px-3.5 py-3 text-[12px] leading-snug text-danger"
          >
            <AlertCircle
              className="mt-px size-4 shrink-0"
              aria-hidden="true"
            />
            {actionError}
          </div>
        ) : null}
      </Card>

      <SlaPanel ticket={currentTicket} />

      <Card className="p-5 sm:p-6">
        <SectionHeader title="Description" />
        <p className="mt-3 whitespace-pre-line break-words text-[13px] leading-relaxed text-body">
          {currentTicket.description}
        </p>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-line px-5 py-4 sm:px-6">
          <SectionHeader
            title="Activity"
            description="What happened on this ticket, oldest first."
          />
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

      <Card className="overflow-hidden">
        <div className="border-b border-line px-5 py-4 sm:px-6">
          <SectionHeader
            title="Conversation"
            description={
              visibleComments.length === 0
                ? "No replies yet. Start the thread."
                : `${visibleComments.length} ${
                    visibleComments.length === 1 ? "message" : "messages"
                  }, oldest first.`
            }
          />
        </div>

        {visibleComments.length === 0 ? (
          <EmptyState
            compact
            icon={MessageSquare}
            title="No comments yet"
            description="Add the first reply so the thread has context."
          />
        ) : (
          <ul className="divide-y divide-line/70">
            {visibleComments.map((comment) => {
              const internal = comment.visibility === "INTERNAL";
              return (
                <li
                  key={comment.id}
                  id={`comment-${comment.id}`}
                  className={
                    internal
                      ? "scroll-mt-24 border-l-2 border-warning bg-warning-soft/50 px-5 py-4 sm:px-6"
                      : "scroll-mt-24 flex gap-3 px-5 py-4 sm:px-6"
                  }
                >
                  {internal ? (
                    <div className="flex gap-3">
                      <Avatar
                        name={comment.authorName}
                        size="sm"
                        className="ring-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <p className="text-[12px] font-semibold text-ink">
                            {comment.authorName}
                          </p>
                          <span className="inline-flex items-center gap-1 rounded-pill bg-warning-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-warning">
                            <Lock className="size-2.5" aria-hidden="true" />
                            Internal
                          </span>
                          <p className="text-[11px] text-faint">
                            {relativeTime(comment.createdAt)}
                          </p>
                        </div>
                        <p className="mt-1 whitespace-pre-line break-words text-[13px] leading-relaxed text-ink-2">
                          {comment.content}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <Avatar
                        name={comment.authorName}
                        size="sm"
                        className="ring-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <p className="text-[12px] font-semibold text-ink">
                            {comment.authorName}
                          </p>
                          {comment.authorRole ? (
                            <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-faint">
                              {comment.authorRole}
                            </p>
                          ) : null}
                          <p className="text-[11px] text-faint">
                            {relativeTime(comment.createdAt)}
                          </p>
                        </div>
                        <p className="mt-1 whitespace-pre-line break-words text-[13px] leading-relaxed text-body">
                          {comment.content}
                        </p>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="border-t border-line px-5 py-4 sm:px-6">
          <form onSubmit={handleComment} noValidate>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {canInternal ? (
                <Segmented
                  ariaLabel="Comment visibility"
                  value={commentVisibility}
                  onChange={setCommentVisibility}
                  options={[
                    { value: "PUBLIC", label: "Public reply" },
                    { value: "INTERNAL", label: "Internal note" },
                  ]}
                />
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-faint">
                  <Eye className="size-3.5" aria-hidden="true" />
                  Public reply
                </span>
              )}
              <span className="text-[11px] text-faint">
                {isInternalDraft
                  ? "Only agents and admins can see this"
                  : "Visible to the requester"}
              </span>
            </div>

            <label htmlFor="comment-content" className="sr-only">
              {isInternalDraft ? "Write an internal note" : "Write a reply"}
            </label>
            <textarea
              id="comment-content"
              name="comment"
              placeholder={
                isInternalDraft
                  ? "Write a note for the team…"
                  : "Write a reply…"
              }
              value={commentText}
              onChange={(event) => {
                setCommentText(event.target.value);
                if (commentError) setCommentError(null);
              }}
              aria-invalid={commentError ? true : undefined}
              aria-describedby={
                commentError ? "comment-content-error" : undefined
              }
              className={`mt-3 ${textareaClass}`}
            />
            {commentError ? (
              <p
                id="comment-content-error"
                role="alert"
                className={`mt-1.5 ${inlineErrorClass}`}
              >
                <AlertCircle
                  className="mt-px size-3.5 shrink-0"
                  aria-hidden="true"
                />
                {commentError}
              </p>
            ) : null}
            <div className="mt-2 flex justify-end">
              <Button type="submit" size="sm" disabled={postingComment}>
                {postingComment ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Posting…
                  </>
                ) : isInternalDraft ? (
                  "Add internal note"
                ) : (
                  "Post reply"
                )}
              </Button>
            </div>
          </form>
        </div>
      </Card>

      {showCsat ? (
        <CsatControl
          ticketId={currentTicket.id}
          initialRating={currentTicket.rating ?? null}
          onConflict={refetch}
        />
      ) : null}

      {editOpen ? (
        <EditTicketModal
          open={editOpen}
          onOpenChange={setEditOpen}
          ticket={currentTicket}
          onUpdated={handleUpdated}
        />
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
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDeleteOpen(false)}
              disabled={busyAction === "delete"}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => void handleDelete()}
              disabled={busyAction === "delete"}
            >
              {busyAction === "delete" ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  Archiving…
                </>
              ) : (
                "Archive ticket"
              )}
            </Button>
          </>
        }
      >
        <p className="text-[13px] leading-relaxed text-body">
          You&apos;re about to archive{" "}
          <span className="font-semibold text-ink">
            {currentTicket.title}
          </span>{" "}
          from the queue. The audit trail stays intact.
        </p>
        {deleteError ? (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-field border border-danger/20 bg-danger-soft px-3.5 py-3 text-[12px] leading-snug text-danger"
          >
            <AlertCircle
              className="mt-px size-4 shrink-0"
              aria-hidden="true"
            />
            {deleteError}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
