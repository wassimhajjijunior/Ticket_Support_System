import { expect, test } from "@playwright/test";

import { demoToken, signIn, trackPageErrors } from "./support";

test("a visitor tries the live demo as an agent, then switches to customer", async ({ page }) => {
  const errors = trackPageErrors(page);

  await page.goto("/");
  await page.getByRole("button", { name: "Enter as agent" }).click();
  await expect(page).toHaveURL(/\/app$/);

  const demoBar = page.getByRole("group", { name: "Switch demo role" });
  await expect(demoBar.getByRole("button", { name: "Agent", pressed: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "People" }).first()).toBeVisible();

  await demoBar.getByRole("button", { name: "Customer", pressed: false }).click();
  await expect(demoBar.getByRole("button", { name: "Customer", pressed: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("link", { name: "My requests" }).first()).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "People" })).toHaveCount(0);

  expect(errors).toEqual([]);
});

test("the admin dashboard numbers match the queue they open", async ({ page, request }) => {
  await signIn(page, await demoToken(request, "ADMIN"));
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  const card = page.getByRole("link", { name: /Unassigned/ }).first();
  const shown = Number((await card.innerText()).match(/\n\s*(\d+)\s*\n/)?.[1]);
  expect(Number.isNaN(shown)).toBe(false);

  await card.click();
  await expect(page).toHaveURL(/assignee=none/);
  const summary = page.getByText(/tickets? match$/);
  await expect(summary).toBeVisible();
  expect(Number((await summary.innerText()).match(/\d+/)?.[0])).toBe(shown);
});
