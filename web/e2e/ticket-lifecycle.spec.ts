import { expect, test, type APIRequestContext } from "@playwright/test";

import { createWorkspace, signIn, trackPageErrors, uniqueSuffix } from "./support";

async function findTicketId(request: APIRequestContext, staffToken: string, title: string): Promise<number> {
  const response = await request.get("/api/ticket/search", {
    headers: { Authorization: `Bearer ${staffToken}` },
    params: { q: title, size: 5 },
  });
  expect(response.ok(), `search: HTTP ${response.status()}`).toBeTruthy();
  const page = (await response.json()) as { content: { id: number; title: string }[] };
  const match = page.content.find((ticket) => ticket.title === title);
  expect(match, `no ticket titled "${title}"`).toBeTruthy();
  return (match as { id: number }).id;
}

test("customer asks, agent answers with a private note on the side, customer sees only the reply", async ({
  browser,
  request,
}) => {
  const workspace = await createWorkspace(request, "Lifecycle");
  const suffix = uniqueSuffix();
  const title = `Invoice PDF is blank ${suffix}`;
  const note = `Checked the PDF service logs ${suffix}`;
  const reply = `Thanks, we found the cause ${suffix}`;
  let ticketId = 0;

  await test.step("the customer opens a ticket", async () => {
    const page = await (await browser.newContext()).newPage();
    await signIn(page, workspace.tokens.USER);
    await page.goto("/app");
    await page.getByRole("button", { name: "New ticket" }).first().click();
    await page.getByLabel(/^Title/).fill(title);
    await page.getByLabel(/^Description/).fill("The PDF opens but every page is empty.");
    const project = page.getByLabel(/^Project/);
    if ((await project.inputValue()) === "") {
      await project.selectOption({ index: 1 });
    }
    await page.getByRole("button", { name: "Create ticket" }).click();
    await expect(page.getByText(title).first()).toBeVisible();
    ticketId = await findTicketId(request, workspace.tokens.AGENT, title);
    await page.context().close();
  });

  await test.step("the agent adds an internal note, replies and waits on the customer", async () => {
    const page = await (await browser.newContext()).newPage();
    const errors = trackPageErrors(page);
    await signIn(page, workspace.tokens.AGENT);
    await page.goto(`/app/tickets/${ticketId}`);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();

    await page.getByRole("tab", { name: "Internal note", exact: true }).click();
    const noteBox = page.getByLabel("Write an internal note");
    await noteBox.fill(note);
    await noteBox.press("Control+Enter");
    await expect(page.getByText("Internal note added")).toBeVisible();
    await expect(page.locator("li", { hasText: note }).getByText("Internal note")).toBeVisible();

    await page.getByRole("tab", { name: "Reply", exact: true }).click();
    await page.getByLabel("Write a reply").fill(reply);
    await page.getByRole("button", { name: "Send reply" }).click();
    await expect(page.getByText("Reply sent")).toBeVisible();

    await page.getByLabel("Status", { exact: true }).selectOption("PENDING");
    await expect(page.getByText("Status set to Waiting")).toBeVisible();

    await page.getByRole("button", { name: "More actions" }).click();
    await expect(page.getByRole("menuitem", { name: "Edit details" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Archive ticket" })).toBeVisible();
    await page.keyboard.press("Escape");
    expect(errors).toEqual([]);
    await page.context().close();
  });

  await test.step("the customer sees the reply, not the note, and knows it is their turn", async () => {
    const page = await (await browser.newContext()).newPage();
    const errors = trackPageErrors(page);
    await signIn(page, workspace.tokens.USER);
    await page.goto(`/app/tickets/${ticketId}`);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();

    await expect(page.getByText(reply)).toBeVisible();
    await expect(page.getByText(note)).toHaveCount(0);
    await expect(page.getByText("The team is waiting for your reply.")).toBeVisible();
    await expect(page.getByText("The team needs more information from you")).toBeVisible();
    await expect(page.getByLabel("Status", { exact: true })).toHaveCount(0);
    await expect(page.getByLabel("Assignee", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Service level")).toHaveCount(0);
    expect(errors).toEqual([]);
    await page.context().close();
  });

  await test.step("the API agrees: the customer never receives the note", async () => {
    const response = await request.get(`/api/ticket/${ticketId}/comments`, {
      headers: { Authorization: `Bearer ${workspace.tokens.USER}` },
    });
    expect(response.ok()).toBeTruthy();
    const comments = (await response.json()) as { content: string }[];
    expect(comments.map((comment) => comment.content)).toContain(reply);
    expect(comments.map((comment) => comment.content)).not.toContain(note);
  });
});
