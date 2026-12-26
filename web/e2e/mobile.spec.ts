import { expect, test } from "@playwright/test";

import { createTicketAs, createWorkspace, demoToken, horizontalOverflow, signIn, uniqueSuffix } from "./support";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test("public pages fit a 390 px phone", async ({ page }) => {
  for (const path of ["/", "/signup", "/login", "/p/demo"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(await horizontalOverflow(page), `${path} scrolls sideways`).toBeLessThanOrEqual(0);
  }
});

test("the customer app fits a 390 px phone", async ({ page, request }) => {
  const workspace = await createWorkspace(request, "Mobile");
  await createTicketAs(request, workspace.tokens.USER, `Cannot upload a photo ${uniqueSuffix()}`);
  await signIn(page, workspace.tokens.USER);
  await page.goto("/app");
  const firstTicket = page.locator('a[href^="/app/tickets/"]').first();
  await expect(firstTicket).toBeVisible();
  expect(await horizontalOverflow(page), "/app scrolls sideways").toBeLessThanOrEqual(0);

  await firstTicket.click();
  await expect(page.getByRole("heading", { name: "Details" })).toBeVisible();
  expect(await horizontalOverflow(page), "ticket page scrolls sideways").toBeLessThanOrEqual(0);
});

test("the agent queue becomes a card list on a phone", async ({ page, request }) => {
  await signIn(page, await demoToken(request, "AGENT"));
  await page.goto("/app/tickets");
  await expect(page.getByRole("table")).toBeHidden();
  await expect(page.locator('ul a[href^="/app/tickets/"]').first()).toBeVisible();
  expect(await horizontalOverflow(page), "/app/tickets scrolls sideways").toBeLessThanOrEqual(0);
});
