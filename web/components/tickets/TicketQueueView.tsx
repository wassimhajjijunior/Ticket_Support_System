"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Plus, Search, SearchX } from "lucide-react";

import { SlaDue } from "@/components/sla/SlaBadge";
import { selectClass } from "@/components/tickets/form-styles";
import { Button, Card, EmptyState, PriorityPill, Skeleton, StatusPill } from "@/components/ui/kit";
import { fetchAgents, fetchProjects, getApiErrorMessage, searchTickets, type TicketSearchParams } from "@/lib/api";
import { formatNumber, relativeTime } from "@/lib/format";
import { ticketRoute } from "@/lib/routes";
import {
  PRIORITY_LABEL,
  PRIORITY_ORDER,
  STATUS_LABEL,
  STATUS_ORDER,
  type PageDto,
  type ProjectDto,
  type TicketDto,
  type TicketPriority,
  type TicketStatus,
  type UserDto,
} from "@/lib/types";
import { useNewTicketParam } from "@/lib/use-new-ticket-param";
import { cn } from "@/lib/utils";
import { CreateTicketModal } from "./CreateTicketModal";

const PAGE_SIZE = 25;
const OPEN_WORK: TicketStatus[] = ["OPEN", "EXECUTED", "PENDING"];

type SortField = "dueAt" | "priority" | "createdAt" | "updatedAt";
type View = "open" | "all" | TicketStatus;

interface QueueState {
  q: string;
  view: View;
  priority: TicketPriority | "";
  assignee: string;
  projectId: string;
  sort: SortField;
  dir: "asc" | "desc";
  page: number;
}

const DEFAULTS: QueueState = { q: "", view: "open", priority: "", assignee: "", projectId: "", sort: "dueAt", dir: "asc", page: 0 };
const SORT_FIELDS: SortField[] = ["dueAt", "priority", "createdAt", "updatedAt"];

function readState(params: URLSearchParams): QueueState {
  const view = params.get("view") ?? DEFAULTS.view;
  const sort = params.get("sort") as SortField | null;
  const priority = params.get("priority") as TicketPriority | null;
  return {
    q: params.get("q") ?? "",
    view: view === "all" || view === "open" || STATUS_ORDER.includes(view as TicketStatus) ? (view as View) : "open",
    priority: priority && PRIORITY_ORDER.includes(priority) ? priority : "",
    assignee: params.get("assignee") ?? "",
    projectId: params.get("project") ?? "",
    sort: sort && SORT_FIELDS.includes(sort) ? sort : DEFAULTS.sort,
    dir: params.get("dir") === "desc" ? "desc" : params.get("dir") === "asc" ? "asc" : DEFAULTS.dir,
    page: Math.max(0, Number(params.get("page") ?? 0) || 0),
  };
}

function toQuery(state: QueueState): string {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.view !== DEFAULTS.view) params.set("view", state.view);
  if (state.priority) params.set("priority", state.priority);
  if (state.assignee) params.set("assignee", state.assignee);
  if (state.projectId) params.set("project", state.projectId);
  if (state.sort !== DEFAULTS.sort || state.dir !== DEFAULTS.dir) {
    params.set("sort", state.sort);
    params.set("dir", state.dir);
  }
  if (state.page > 0) params.set("page", String(state.page));
  const query = params.toString();
  return query ? `?${query}` : "";
}

function toSearch(state: QueueState): TicketSearchParams {
  return {
    q: state.q.trim() || undefined,
    status: state.view === "all" ? undefined : state.view === "open" ? OPEN_WORK : [state.view],
    priority: state.priority || undefined,
    assignee: state.assignee === "me" || state.assignee === "none" ? state.assignee : state.assignee ? Number(state.assignee) : undefined,
    projectId: state.projectId ? Number(state.projectId) : undefined,
    sort: `${state.sort},${state.dir}`,
    page: state.page,
    size: PAGE_SIZE,
  };
}

const VIEWS: { value: View; label: string }[] = [
  { value: "open", label: "Open work" },
  ...STATUS_ORDER.map((status) => ({ value: status as View, label: STATUS_LABEL[status] })),
  { value: "all", label: "All" },
];

function SortHeader({
  field,
  label,
  state,
  onSort,
  className,
}: {
  field: SortField;
  label: string;
  state: QueueState;
  onSort: (field: SortField) => void;
  className?: string;
}) {
  const active = state.sort === field;
  return (
    <th
      scope="col"
      aria-sort={active ? (state.dir === "asc" ? "ascending" : "descending") : "none"}
      className={cn("px-3 py-2.5 text-left text-[12px] font-medium text-faint", className)}
    >
      <button
        type="button"
        onClick={() => onSort(field)}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1 rounded-[4px] outline-none hover:text-ink focus-visible:outline-2 focus-visible:outline-brand",
          active && "text-ink"
        )}
      >
        {label}
        {active ? (
          state.dir === "asc" ? <ArrowUp className="size-3" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" />
        ) : null}
      </button>
    </th>
  );
}

export function TicketQueueView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const state = useMemo(() => readState(new URLSearchParams(searchParams.toString())), [searchParams]);

  const [draft, setDraft] = useState(state.q);
  const [result, setResult] = useState<PageDto<TicketDto> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [agents, setAgents] = useState<UserDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const openCreate = useCallback(() => setCreateOpen(true), []);
  useNewTicketParam(openCreate);

  const update = useCallback(
    (patch: Partial<QueueState>) => {
      const next = { ...state, page: 0, ...patch };
      router.replace(`${pathname}${toQuery(next)}`, { scroll: false });
    },
    [pathname, router, state]
  );

  useEffect(() => setDraft(state.q), [state.q]);

  useEffect(() => {
    if (draft === state.q) return;
    const timer = window.setTimeout(() => update({ q: draft }), 300);
    return () => window.clearTimeout(timer);
  }, [draft, state.q, update]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    searchTickets(toSearch(state))
      .then((page) => {
        if (!active) return;
        setResult(page);
        setError(null);
      })
      .catch((reason: unknown) => {
        if (active) setError(getApiErrorMessage(reason, "We couldn’t load the queue."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [state, reloadKey]);

  useEffect(() => {
    let active = true;
    Promise.all([fetchAgents(), fetchProjects()])
      .then(([agentList, projectList]) => {
        if (!active) return;
        setAgents(agentList);
        setProjects(projectList);
      })
      .catch((reason: unknown) => {
        if (active) setError(getApiErrorMessage(reason, "We couldn’t load the filter options."));
      });
    return () => {
      active = false;
    };
  }, []);

  const onSort = (field: SortField) => {
    const dir = state.sort === field ? (state.dir === "asc" ? "desc" : "asc") : field === "dueAt" ? "asc" : "desc";
    update({ sort: field, dir });
  };

  const filtered = Boolean(state.q || state.priority || state.assignee || state.projectId || state.view !== DEFAULTS.view || state.page > 0);
  const tickets = result?.content ?? [];
  const total = result?.totalElements ?? 0;
  const from = total === 0 ? 0 : state.page * PAGE_SIZE + 1;
  const to = Math.min(total, (state.page + 1) * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-title text-ink">Tickets</h1>
          <p className="mt-1 text-[14px] text-body" aria-live="polite">
            {result ? `${formatNumber(total)} ${total === 1 ? "ticket" : "tickets"} match` : "Loading the queue…"}
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" aria-hidden="true" />
          New ticket
        </Button>
      </div>

      <div role="tablist" aria-label="Ticket status" className="flex gap-1 overflow-x-auto border-b border-line">
        {VIEWS.map((view) => {
          const selected = state.view === view.value;
          return (
            <button
              key={view.value}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => update({ view: view.value })}
              className={cn(
                "relative -mb-px shrink-0 cursor-pointer whitespace-nowrap border-b-2 px-3 py-2.5 text-[13px] font-medium outline-none transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                selected ? "border-brand text-ink" : "border-transparent text-faint hover:text-ink"
              )}
            >
              {view.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_160px_180px_180px]">
        <label className="relative block">
          <span className="sr-only">Search tickets</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
          <input
            type="search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search title, description or #id"
            maxLength={200}
            className={cn(selectClass, "cursor-text pl-9")}
          />
        </label>
        <select aria-label="Priority" value={state.priority} onChange={(event) => update({ priority: event.target.value as TicketPriority | "" })} className={selectClass}>
          <option value="">Any priority</option>
          {[...PRIORITY_ORDER].reverse().map((priority) => (
            <option key={priority} value={priority}>{PRIORITY_LABEL[priority]}</option>
          ))}
        </select>
        <select aria-label="Assignee" value={state.assignee} onChange={(event) => update({ assignee: event.target.value })} className={selectClass}>
          <option value="">Anyone</option>
          <option value="me">Assigned to me</option>
          <option value="none">Unassigned</option>
          {agents.map((agent) => (
            <option key={agent.id} value={String(agent.id)}>{agent.username}</option>
          ))}
        </select>
        <select aria-label="Project" value={state.projectId} onChange={(event) => update({ projectId: event.target.value })} className={selectClass}>
          <option value="">All projects</option>
          {projects.map((project) => (
            <option key={project.id} value={String(project.id)}>{project.name}</option>
          ))}
        </select>
      </div>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-field border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger-ink">
          {error}
          <Button size="sm" variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>Try again</Button>
        </div>
      ) : null}

      <Card className={cn("overflow-hidden transition-opacity", loading && result ? "opacity-60" : "opacity-100")}>
        {!result && loading ? (
          <div role="status" aria-label="Loading tickets" className="divide-y divide-line">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="flex items-center gap-4 px-4 py-3.5">
                <Skeleton className="h-3 w-10" />
                <Skeleton className="h-3 flex-1" />
                <Skeleton className="h-5 w-20" />
              </div>
            ))}
          </div>
        ) : tickets.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={filtered ? "No tickets match these filters" : "No tickets yet"}
            description={filtered ? "Try a different search or widen the filters." : "New requests from customers will land here."}
            action={
              filtered ? (
                <Button variant="secondary" size="sm" onClick={() => router.replace(pathname, { scroll: false })}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <table className="w-full border-collapse text-left [&_td:not(:nth-child(2))]:whitespace-nowrap [&_th]:whitespace-nowrap">
                <thead className="border-b border-line bg-sunken/50">
                  <tr>
                    <th scope="col" className="w-16 py-2.5 pl-4 pr-2 text-left text-[12px] font-medium text-faint">#</th>
                    <th scope="col" className="w-full px-3 py-2.5 text-left text-[12px] font-medium text-faint">Ticket</th>
                    <th scope="col" className="px-3 py-2.5 text-left text-[12px] font-medium text-faint">Status</th>
                    <SortHeader field="priority" label="Priority" state={state} onSort={onSort} />
                    <SortHeader field="dueAt" label="Due" state={state} onSort={onSort} />
                    <th scope="col" className="hidden px-3 py-2.5 text-left text-[12px] font-medium text-faint lg:table-cell">Assignee</th>
                    <SortHeader field="updatedAt" label="Updated" state={state} onSort={onSort} className="hidden pr-4 xl:table-cell" />
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((ticket) => (
                    <tr key={ticket.id} className="group relative border-b border-line/70 last:border-0 hover:bg-sunken/50">
                      <td className="py-3 pl-4 pr-2 font-mono text-[12px] text-faint">{ticket.id}</td>
                      <td className="max-w-0 px-3 py-3">
                        <Link
                          href={ticketRoute(ticket.id)}
                          className="block truncate text-[14px] font-medium text-ink outline-none after:absolute after:inset-0 focus-visible:underline"
                        >
                          {ticket.title}
                        </Link>
                        <p className="truncate text-[12px] text-faint">
                          {ticket.createdByName} · {ticket.projectName}
                        </p>
                      </td>
                      <td className="px-3 py-3"><StatusPill status={ticket.status} /></td>
                      <td className="px-3 py-3"><PriorityPill priority={ticket.priority} /></td>
                      <td className="px-3 py-3">
                        <SlaDue dueAt={ticket.resolutionDueAt} state={ticket.slaState} resolved={ticket.status === "FINISHED"} />
                      </td>
                      <td className="hidden px-3 py-3 text-[13px] lg:table-cell">
                        {ticket.assignedToName ? (
                          <span className="text-body">{ticket.assignedToName}</span>
                        ) : (
                          <span className="text-brand-ink">Unassigned</span>
                        )}
                      </td>
                      <td className="hidden py-3 pl-3 pr-4 text-[12px] text-faint xl:table-cell">{relativeTime(ticket.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {tickets.map((ticket) => (
                <li key={ticket.id}>
                  <Link href={ticketRoute(ticket.id)} className="block px-4 py-3 outline-none hover:bg-sunken/50 focus-visible:bg-sunken">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[12px] text-faint">#{ticket.id}</span>
                      <StatusPill status={ticket.status} />
                      <PriorityPill priority={ticket.priority} className="ml-auto" />
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[14px] font-medium text-ink">{ticket.title}</p>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[12px] text-faint">
                      <span className="truncate">{ticket.assignedToName ?? "Unassigned"} · {ticket.projectName}</span>
                      <SlaDue dueAt={ticket.resolutionDueAt} state={ticket.slaState} resolved={ticket.status === "FINISHED"} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-[13px] text-faint">
              <span className="tabular">
                {formatNumber(from)}–{formatNumber(to)} of {formatNumber(total)}
              </span>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Previous page"
                  disabled={state.page === 0 || loading}
                  onClick={() => update({ page: state.page - 1 })}
                >
                  <ChevronLeft aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Next page"
                  disabled={!result || state.page + 1 >= result.totalPages || loading}
                  onClick={() => update({ page: state.page + 1 })}
                >
                  <ChevronRight aria-hidden="true" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {createOpen ? (
        <CreateTicketModal
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreated={(ticket) => {
            setCreateOpen(false);
            router.push(ticketRoute(ticket.id));
          }}
        />
      ) : null}
    </div>
  );
}
