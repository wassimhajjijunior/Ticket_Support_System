import { expect, test } from "@playwright/test";

import { createTicketAs, createWorkspace, signIn, uniqueSuffix } from "./support";

test("guessing another workspace's ticket URL shows a 404, not the ticket", async ({ page, request }) => {
  const victim = await createWorkspace(request, "Victim Co");
  const intruder = await createWorkspace(request, "Intruder Co");
  const secret = await createTicketAs(request, victim.tokens.USER, `Payroll export for March ${uniqueSuffix()}`);

  const direct = await request.get(`/api/ticket/TicketDetails/${secret.id}`, {
    headers: { Authorization: `Bearer ${intruder.tokens.ADMIN}` },
  });
  expect(direct.status()).toBe(404);

  const search = await request.get("/api/ticket/search", {
    headers: { Authorization: `Bearer ${intruder.tokens.ADMIN}` },
    params: { q: secret.title },
  });
  expect(search.ok()).toBeTruthy();
  expect(((await search.json()) as { totalElements: number }).totalElements).toBe(0);

  await signIn(page, intruder.tokens.ADMIN);
  await page.goto(`/app/tickets/${secret.id}`);
  await expect(page.getByRole("heading", { name: "This page slipped out of the queue" })).toBeVisible();
  await expect(page.getByText(secret.title)).toHaveCount(0);
});
