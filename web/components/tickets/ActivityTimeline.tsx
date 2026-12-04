import Link from "next/link";
import { History } from "lucide-react";

import {
  EmptyState,
  Skeleton,
} from "@/components/ui/kit";
import { RetryBanner } from "@/components/common/AsyncStates";
import {
  dayKey,
  longDate,
  parseDate,
  relativeTime,
  timeOfDay,
} from "@/lib/format";
import {
  STATUS_LABEL,
  type TicketEventDto,
  type TicketStatus,
} from "@/lib/types";

function humanize(value: string): string {
  const text = value.replace(/[_-]+/g, " ").trim().toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function statusLabel(value: string): string {
  if (value in STATUS_LABEL) {
    return STATUS_LABEL[value as TicketStatus];
  }
  return humanize(value);
}

function parseMetadata(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return { value: parsed };
  } catch {
    return { value: raw };
  }
}

function commentAnchor(
  event: TicketEventDto,
  links?: Map<number, number>
): number | null {
  const metadata = parseMetadata(event.metadata);
  const raw = metadata?.commentId ?? metadata?.comment_id;
  const fromMetadata = Number(raw);
  if (Number.isInteger(fromMetadata) && fromMetadata > 0) return fromMetadata;

  const linked = links?.get(event.id);
  if (linked) return linked;

  if (
    event.eventType === "COMMENT_ADDED" &&
    event.toValue &&
    /^\d+$/.test(event.toValue)
  ) {
    return Number(event.toValue);
  }
  return null;
}

export function isInternalEvent(event: TicketEventDto): boolean {
  if (event.eventType !== "COMMENT_ADDED") return false;
  return parseMetadata(event.metadata)?.visibility === "INTERNAL";
}

function describe(event: TicketEventDto): string {
  const metadata = parseMetadata(event.metadata);

  switch (event.eventType) {
    case "CREATED":
      return "created the ticket";
    case "STATUS_CHANGED": {
      if (event.fromValue && event.toValue) {
        return `changed status from ${statusLabel(event.fromValue)} to ${statusLabel(event.toValue)}`;
      }
      if (event.toValue) return `set status to ${statusLabel(event.toValue)}`;
      return "changed the status";
    }
    case "ASSIGNED":
      if (event.toValue) return `assigned the ticket to ${event.toValue}`;
      if (event.fromValue) return `unassigned the ticket from ${event.fromValue}`;
      return "updated the assignment";
    case "COMMENT_ADDED": {
      const visibility = metadata?.visibility;
      return visibility === "INTERNAL"
        ? "added an internal note"
        : "posted a public reply";
    }
    case "REOPENED":
      return "reopened the ticket";
    case "FEEDBACK_ADDED":
      return event.toValue
        ? `rated the resolution ${event.toValue}/5`
        : "rated the resolution";
    default:
      return humanize(String(event.eventType));
  }
}

function dotTone(eventType: string): string {
  switch (eventType) {
    case "STATUS_CHANGED":
      return "bg-warning";
    case "ASSIGNED":
      return "bg-teal";
    case "REOPENED":
      return "bg-danger";
    case "FEEDBACK_ADDED":
      return "bg-success";
    default:
      return "bg-brand";
  }
}

export function ActivityTimeline({
  events,
  error,
  loading,
  onRetry,
  showInternal,
  commentLinks,
}: {
  events: TicketEventDto[];
  error: string | null;
  loading: boolean;
  onRetry: () => void;
  showInternal: boolean;
  commentLinks?: Map<number, number>;
}) {
  const visibleEvents = showInternal
    ? events
    : events.filter((event) => !isInternalEvent(event));

  if (loading && visibleEvents.length === 0) {
    return (
      <div
        role="status"
        aria-label="Loading activity"
        className="space-y-3 px-5 py-5 sm:px-6"
      >
        {[0, 1, 2].map((item) => (
          <div key={item} className="flex gap-3">
            <Skeleton className="size-2.5 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="h-2.5 w-1/4" />
            </div>
          </div>
        ))}
        <span className="sr-only">Loading activity…</span>
      </div>
    );
  }

  if (visibleEvents.length === 0) {
    return (
      <div className="px-5 py-1 sm:px-6">
        {error ? <RetryBanner message={error} onRetry={onRetry} className="my-4" /> : null}
        <EmptyState
          compact
          icon={History}
          title="No activity yet"
          description="Changes, replies and assignments will show up here as they happen."
        />
      </div>
    );
  }

  const ordered = [...visibleEvents].sort(
    (a, b) =>
      parseDate(a.createdAt).getTime() - parseDate(b.createdAt).getTime()
  );

  const groups: { key: string; label: string; items: TicketEventDto[] }[] = [];
  for (const event of ordered) {
    const key = dayKey(event.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.items.push(event);
    } else {
      groups.push({ key, label: longDate(event.createdAt), items: [event] });
    }
  }

  return (
    <div className="px-5 py-5 sm:px-6">
      {error ? <RetryBanner message={error} onRetry={onRetry} className="mb-4" /> : null}

      <div className="space-y-6">
        {groups.map((group) => (
          <section key={group.key} aria-label={group.label}>
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
              {group.label}
            </h3>
            <ol className="relative mt-3 space-y-4 border-l border-line pl-5">
              {group.items.map((event) => {
                const anchor = commentAnchor(event, commentLinks);
                return (
                  <li key={event.id} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[25px] top-1.5 size-2.5 rounded-full ring-4 ring-surface ${dotTone(String(event.eventType))}`}
                    />
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <p className="text-[13px] leading-snug text-body">
                        <span className="font-semibold text-ink">
                          {event.actorName || "System"}
                        </span>{" "}
                        <span>— {describe(event)}</span>
                      </p>
                      <time
                        dateTime={event.createdAt}
                        title={timeOfDay(event.createdAt)}
                        className="text-[11px] text-faint"
                      >
                        {relativeTime(event.createdAt)}
                      </time>
                    </div>
                    {anchor ? (
                      <Link
                        href={`#comment-${anchor}`}
                        className="mt-1 inline-flex rounded-field text-[11px] font-semibold text-brand outline-none hover:text-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      >
                        View comment
                      </Link>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
