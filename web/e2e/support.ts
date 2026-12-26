import { expect, type APIRequestContext, type Page } from "@playwright/test";

export type Role = "USER" | "AGENT" | "ADMIN";

export interface Account {
  username: string;
  email: string;
  password: string;
}

export interface Workspace {
  company: string;
  slug: string;
  admin: Account;
  agent: Account;
  customer: Account;
  tokens: Record<Role, string>;
}

export function uniqueSuffix(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

function account(prefix: string, suffix: string): Account {
  return { username: `${prefix}_${suffix}`, email: `${prefix}_${suffix}@example.com`, password: "e2e-password-1" };
}

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function readToken(response: Awaited<ReturnType<APIRequestContext["post"]>>, what: string): Promise<string> {
  expect(response.ok(), `${what}: HTTP ${response.status()} ${await response.text()}`).toBeTruthy();
  const body = (await response.json()) as { token?: string };
  expect(body.token, `${what}: no token in the response`).toBeTruthy();
  return body.token as string;
}

export async function demoToken(request: APIRequestContext, role: Role): Promise<string> {
  return readToken(await request.post("/api/auth/demo", { data: { role } }), `demo login as ${role}`);
}

export async function loginToken(request: APIRequestContext, who: Account): Promise<string> {
  return readToken(
    await request.post("/api/auth/login", { data: { username: who.username, password: who.password } }),
    `login as ${who.username}`
  );
}

/**
 * A fresh workspace with one admin, one agent and one customer, created through
 * the public API the same way a real company would onboard. Tests that change
 * data use their own workspace, so they never depend on each other or on the
 * nightly demo reset.
 */
export async function createWorkspace(request: APIRequestContext, label: string): Promise<Workspace> {
  const suffix = uniqueSuffix();
  const company = `${label} ${suffix}`;
  const admin = account("adm", suffix);
  const agent = account("agt", suffix);
  const customer = account("cus", suffix);

  const adminToken = await readToken(
    await request.post("/api/auth/signup-workspace", { data: { companyName: company, ...admin } }),
    "workspace sign-up"
  );

  const org = await request.get("/api/org/current", { headers: bearer(adminToken) });
  expect(org.ok(), `GET /org/current: HTTP ${org.status()}`).toBeTruthy();
  const { slug } = (await org.json()) as { slug: string };

  const created = await request.post("/api/user/admin/createUser", {
    headers: bearer(adminToken),
    data: { ...agent, role: "AGENT" },
  });
  expect(created.ok(), `create agent: HTTP ${created.status()} ${await created.text()}`).toBeTruthy();

  const registered = await request.post("/api/auth/register", { data: { ...customer, orgSlug: slug } });
  expect(registered.ok(), `register customer: HTTP ${registered.status()} ${await registered.text()}`).toBeTruthy();

  return {
    company,
    slug,
    admin,
    agent,
    customer,
    tokens: {
      ADMIN: adminToken,
      AGENT: await loginToken(request, agent),
      USER: await loginToken(request, customer),
    },
  };
}

export async function createTicketAs(
  request: APIRequestContext,
  token: string,
  title: string
): Promise<{ id: number; title: string }> {
  const projects = await request.get("/api/project/allProjects", { headers: bearer(token) });
  expect(projects.ok(), `list projects: HTTP ${projects.status()}`).toBeTruthy();
  const [project] = (await projects.json()) as { id: number }[];
  expect(project, "the workspace has no project").toBeTruthy();

  const response = await request.post("/api/ticket/create", {
    headers: bearer(token),
    data: { title, description: `Created by the e2e suite: ${title}`, priority: "MEDIUM", projectId: project.id },
  });
  expect(response.ok(), `create ticket: HTTP ${response.status()} ${await response.text()}`).toBeTruthy();
  const ticket = (await response.json()) as { id: number };
  return { id: ticket.id, title };
}

/** Puts a session in the browser exactly like the login page does: localStorage + cookie. */
export async function signIn(page: Page, token: string): Promise<void> {
  await page.goto("/healthz");
  await page.evaluate((value) => {
    localStorage.setItem("token", value);
    document.cookie = `token=${value}; path=/; max-age=3600; SameSite=Lax`;
  }, token);
}

export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

/** Collects uncaught page errors so a test can assert the page stayed healthy. */
export function trackPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  return errors;
}
