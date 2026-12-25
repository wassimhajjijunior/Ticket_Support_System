export const ROUTES = {
  home: "/",
  login: "/login",
  signup: "/signup",
  app: "/app",
  tickets: "/app/tickets",
  people: "/app/people",
  agents: "/app/agents",
  settings: "/app/settings",
} as const;

export function ticketRoute(id: number): string {
  return `${ROUTES.tickets}/${id}`;
}

export const NEW_TICKET_PARAM = "new";

/**
 * Only same-origin paths inside the app are valid post-login targets, so a
 * crafted ?from= can neither leave the site nor bounce back to an auth page.
 */
export function safeAppTarget(from: string | null): string {
  if (!from) return ROUTES.app;
  if (!from.startsWith("/") || from.startsWith("//") || from.includes("\\")) {
    return ROUTES.app;
  }
  if (from === ROUTES.app || from.startsWith(`${ROUTES.app}/`) || from.startsWith(`${ROUTES.app}?`)) {
    return from;
  }
  return ROUTES.app;
}
