export type TicketStatus = "PENDING" | "OPEN" | "EXECUTED" | "FINISHED";
export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type Role = "ADMIN" | "AGENT" | "USER";

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Admin",
  AGENT: "Agent",
  USER: "Customer",
};
export type SlaState = "ON_TRACK" | "AT_RISK" | "BREACHED" | "MET";
export type CommentVisibility = "PUBLIC" | "INTERNAL";
export type TicketEventType =
  | "CREATED"
  | "STATUS_CHANGED"
  | "ASSIGNED"
  | "COMMENT_ADDED"
  | "REOPENED"
  | "FEEDBACK_ADDED"
  | (string & {});

export interface UserDto {
  id: number;
  username: string;
  email: string;
  role: Role;
  phone?: string | null;
  profileImagePath?: string | null;
}

export interface VisibilitySummaryDto {
  publicComments: number;
  internalNotes: number;
}

export interface TicketDto {
  id: number;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  projectId: number;
  projectName: string;
  createdById: number;
  createdByName: string;
  assignedToId: number | null;
  assignedToName: string | null;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  firstResponseDueAt?: string | null;
  resolutionDueAt?: string | null;
  firstRespondedAt?: string | null;
  resolvedAt?: string | null;
  slaState?: SlaState | null;
  firstResponseSlaState?: SlaState | null;
  reopenedCount?: number;
  archived?: boolean;
  rating?: number | null;
  visibilitySummary?: VisibilitySummaryDto | null;
}

export interface ProjectDto {
  id: number;
  name: string;
}

export interface CommentDto {
  id: number;
  ticketId: number;
  content: string;
  authorId: number;
  authorName: string;
  createdAt: string;
  visibility?: CommentVisibility;
  authorRole?: Role;
}

export interface TicketEventDto {
  id: number;
  ticketId: number;
  eventType: TicketEventType;
  actorId?: number | null;
  actorName?: string | null;
  fromValue?: string | null;
  toValue?: string | null;
  metadata?: string | null;
  createdAt: string;
}

export interface SlaPolicyDto {
  id: number;
  priority: TicketPriority;
  firstResponseMinutes: number;
  resolutionMinutes: number;
  updatedAt?: string | null;
}

export interface AgentLoadDto {
  agentId: number;
  name: string;
  open: number;
}

export interface BacklogBucketDto {
  bucket: string;
  count: number;
}

export interface ReportsDto {
  slaCompliance: Partial<Record<TicketPriority, number>>;
  avgFirstResponseMinutes: number;
  avgResolutionMinutes: number;
  openPerAgent: AgentLoadDto[];
  backlogAgeing: BacklogBucketDto[];
  csatAverage: number;
  csatResponses: number;
}

export interface TicketFeedbackDto {
  id: number;
  ticketId: number;
  rating: number;
  comment?: string | null;
  createdById: number;
  createdByName: string;
  createdAt: string;
}

export interface CreateTicketPayload {
  title: string;
  description: string;
  priority: TicketPriority;
  projectId: number;
}

export interface UpdateTicketPayload {
  title: string;
  description: string;
  priority: TicketPriority;
  projectId: number;
}

export interface UpdateUserPayload {
  username: string;
  email: string;
  phone: string | null;
}

export interface DayStat {
  date: string;
  created: number;
  closed: number;
}

export interface TicketStatsDto {
  total: number;
  unassigned: number;
  byStatus: Partial<Record<TicketStatus, number>>;
  byPriority: Partial<Record<TicketPriority, number>>;
  myOpen: number;
  last7Days: DayStat[];
}

export interface LoginResponse {
  token: string;
}

export interface OrgDto {
  id: number;
  name: string;
  slug: string;
  portalPath: string;
}

export interface PageDto<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface PublicOrgDto {
  name: string;
  slug: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  phone?: string;
  orgSlug: string;
}

export interface CreateCommentPayload {
  content: string;
  visibility?: CommentVisibility;
}

export interface FeedbackPayload {
  rating: number;
  comment?: string;
}

export interface ReopenTicketPayload {
  reason?: string;
}

export interface SlaPolicyUpdatePayload {
  firstResponseMinutes: number;
  resolutionMinutes: number;
}

export interface ApiErrorBody {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
  path?: string;
}

/** Workflow order: new, an agent is on it, waiting on the customer, done. */
export const STATUS_ORDER: readonly TicketStatus[] = [
  "OPEN",
  "EXECUTED",
  "PENDING",
  "FINISHED",
] as const;

export const PRIORITY_ORDER: readonly TicketPriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "URGENT",
] as const;

export const STATUS_LABEL: Record<TicketStatus, string> = {
  OPEN: "Open",
  PENDING: "Waiting",
  EXECUTED: "In progress",
  FINISHED: "Resolved",
};

export const PRIORITY_LABEL: Record<TicketPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

export const SLA_STATE_LABEL: Record<SlaState, string> = {
  ON_TRACK: "On track",
  AT_RISK: "At risk",
  BREACHED: "Breached",
  MET: "Met",
};
