import axios from "axios";
import api from "@/app/utils/api";
import type {
  ApiErrorBody,
  CommentDto,
  CommentVisibility,
  CreateTicketPayload,
  FeedbackPayload,
  LoginResponse,
  OrgDto,
  PageDto,
  PublicOrgDto,
  ProjectDto,
  RegisterPayload,
  Role,
  ReportsDto,
  ReopenTicketPayload,
  SlaPolicyDto,
  SlaPolicyUpdatePayload,
  TicketDto,
  TicketEventDto,
  TicketFeedbackDto,
  TicketStatsDto,
  UpdateTicketPayload,
  UpdateUserPayload,
  UserDto,
} from "./types";

export async function loginRequest(
  username: string,
  password: string
): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>("/auth/login", {
    username,
    password,
  });
  return data;
}

export async function registerRequest(payload: RegisterPayload): Promise<void> {
  await api.post("/auth/register", payload);
}

export interface SignupWorkspacePayload {
  companyName: string;
  username: string;
  email: string;
  password: string;
}

export async function signupWorkspace(
  payload: SignupWorkspacePayload
): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>("/auth/signup-workspace", payload);
  return data;
}

/** Live demo only: the backend answers 404 when the demo profile is off. */
export async function demoLogin(role: Role): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>("/auth/demo", { role });
  return data;
}

export async function fetchPublicOrg(slug: string): Promise<PublicOrgDto> {
  const { data } = await api.get<PublicOrgDto>(
    `/public/org/${encodeURIComponent(slug)}`
  );
  return data;
}

export async function fetchStats(): Promise<TicketStatsDto> {
  const { data } = await api.get<TicketStatsDto>("/ticket/stats");
  return data;
}

export async function fetchAllTickets(): Promise<TicketDto[]> {
  const { data } = await api.get<TicketDto[]>("/ticket/allTickets");
  return Array.isArray(data) ? data : [];
}

export async function fetchCurrentOrg(): Promise<OrgDto> {
  const { data } = await api.get<OrgDto>("/org/current");
  return data;
}

export async function fetchCurrentUser(): Promise<UserDto> {
  const { data } = await api.get<UserDto>("/user/me");
  return data;
}

export async function fetchAllUsers(): Promise<UserDto[]> {
  const { data } = await api.get<UserDto[]>("/user/all");
  return Array.isArray(data) ? data : [];
}

export async function fetchAgents(): Promise<UserDto[]> {
  const { data } = await api.get<UserDto[]>("/user/agents");
  return Array.isArray(data) ? data : [];
}

export async function updateUser(
  id: number,
  payload: UpdateUserPayload
): Promise<UserDto> {
  const { data } = await api.put<UserDto>(`/user/${id}`, payload);
  return data;
}

export interface CreateTeammatePayload {
  username: string;
  email: string;
  password: string;
  role: Extract<Role, "AGENT" | "ADMIN">;
}

/** ADMIN only. The new account joins the caller's workspace. */
export async function createTeammate(payload: CreateTeammatePayload): Promise<UserDto> {
  const { data } = await api.post<UserDto>("/user/admin/createUser", payload);
  return data;
}

export async function fetchProjects(): Promise<ProjectDto[]> {
  const { data } = await api.get<ProjectDto[]>("/project/allProjects");
  return Array.isArray(data) ? data : [];
}

export interface TicketSearchParams {
  q?: string;
  status?: TicketDto["status"][];
  priority?: TicketDto["priority"];
  assignee?: "me" | "none" | number;
  projectId?: number;
  sort?: string;
  page?: number;
  size?: number;
}

/** Staff only: server-side filtering, sorting and paging (GET /ticket/search). */
export async function searchTickets(params: TicketSearchParams): Promise<PageDto<TicketDto>> {
  const { data } = await api.get<PageDto<TicketDto>>("/ticket/search", {
    params: {
      q: params.q || undefined,
      status: params.status?.length ? params.status.join(",") : undefined,
      priority: params.priority,
      assignee: params.assignee,
      projectId: params.projectId,
      sort: params.sort,
      page: params.page,
      size: params.size,
    },
  });
  return data;
}

export async function fetchMyTickets(): Promise<TicketDto[]> {
  const { data } = await api.get<TicketDto[]>("/ticket/myTickets");
  return Array.isArray(data) ? data : [];
}

export async function fetchMyQueue(): Promise<TicketDto[]> {
  const { data } = await api.get<TicketDto[]>("/ticket/myQueue");
  return Array.isArray(data) ? data : [];
}

export async function fetchTicket(id: number): Promise<TicketDto> {
  const { data } = await api.get<TicketDto>(`/ticket/TicketDetails/${id}`);
  return data;
}

export async function claimTicket(id: number): Promise<TicketDto> {
  const { data } = await api.post<TicketDto>(`/ticket/${id}/claim`);
  return data;
}

export async function reopenTicket(
  id: number,
  payload: ReopenTicketPayload = {}
): Promise<TicketDto> {
  const { data } = await api.post<TicketDto>(`/ticket/${id}/reopen`, payload);
  return data;
}

export async function fetchTicketEvents(
  id: number
): Promise<TicketEventDto[]> {
  const { data } = await api.get<TicketEventDto[]>(`/ticket/${id}/events`);
  return Array.isArray(data) ? data : [];
}

export async function submitFeedback(
  id: number,
  payload: FeedbackPayload
): Promise<TicketFeedbackDto> {
  const { data } = await api.post<TicketFeedbackDto>(
    `/ticket/${id}/feedback`,
    payload
  );
  return data;
}

export async function fetchReports(): Promise<ReportsDto> {
  const { data } = await api.get<ReportsDto>("/ticket/reports");
  return data;
}

export async function fetchSlaPolicies(): Promise<SlaPolicyDto[]> {
  const { data } = await api.get<
    SlaPolicyDto[] | { policies?: SlaPolicyDto[] }
  >("/sla/policies");

  if (Array.isArray(data)) return data;
  return Array.isArray(data?.policies) ? data.policies : [];
}

export async function updateSlaPolicy(
  priority: string,
  payload: SlaPolicyUpdatePayload
): Promise<SlaPolicyDto> {
  const { data } = await api.put<SlaPolicyDto>(
    `/sla/policies/${priority}`,
    payload
  );
  return data;
}

export async function fetchComments(id: number): Promise<CommentDto[]> {
  const { data } = await api.get<CommentDto[]>(`/ticket/${id}/comments`);
  return Array.isArray(data) ? data : [];
}

export async function createTicket(
  payload: CreateTicketPayload
): Promise<TicketDto> {
  const { data } = await api.post<TicketDto>("/ticket/create", payload);
  return data;
}

export async function updateTicket(
  id: number,
  payload: UpdateTicketPayload
): Promise<TicketDto> {
  const { data } = await api.put<TicketDto>(
    `/ticket/TicketUpdate/${id}`,
    payload
  );
  return data;
}

export async function updateTicketStatus(
  id: number,
  status: TicketDto["status"]
): Promise<TicketDto> {
  const { data } = await api.patch<TicketDto>(`/ticket/${id}/status`, {
    status,
  });
  return data;
}

export async function assignTicket(
  id: number,
  assigneeId: number | null
): Promise<TicketDto> {
  const { data } = await api.patch<TicketDto>(`/ticket/${id}/assign`, {
    assigneeId,
  });
  return data;
}

export async function deleteTicket(id: number): Promise<void> {
  await api.delete(`/ticket/DeleteTicket/${id}`);
}

export async function addComment(
  ticketId: number,
  content: string,
  visibility: CommentVisibility = "PUBLIC"
): Promise<CommentDto> {
  const { data } = await api.post<CommentDto>(`/ticket/${ticketId}/comments`, {
    content,
    visibility,
  });
  return data;
}

export function getApiErrorStatus(error: unknown): number | undefined {
  if (!axios.isAxiosError(error)) return undefined;
  return error.response?.status;
}

export function persistSession(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("token", token);
  document.cookie = `token=${token}; path=/; max-age=3600; SameSite=Lax`;
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("token");
  document.cookie = "token=; path=/; max-age=0; SameSite=Lax";
}

export function hasSession(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(localStorage.getItem("token"));
}

export function getApiErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  if (!axios.isAxiosError<ApiErrorBody>(error)) return fallback;

  const status = error.response?.status;
  const serverMessage = error.response?.data?.message;

  if (!error.response) {
    return "Can't reach the server. Check your connection and try again.";
  }
  if (status === 401) {
    return "Those credentials don't match. Check your username and password.";
  }
  if (status === 403) {
    const generic = !serverMessage || /^access denied$/i.test(serverMessage);
    return generic ? "You don't have permission to do that." : serverMessage;
  }
  if (status === 409) {
    return "That username or email is already in use.";
  }
  if (status === 429) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (status === 404) {
    return serverMessage ?? "We couldn't find what you were looking for.";
  }
  if (status === 400 && serverMessage) {
    return serverMessage;
  }
  if (serverMessage) {
    return serverMessage;
  }
  return fallback;
}
