import { expect, test } from "@playwright/test";

import { createWorkspace, trackPageErrors, uniqueSuffix } from "./support";

test("a company signs up and its customer joins through the portal", async ({ browser }) => {
  const suffix = uniqueSuffix();
  const company = `Acme Test ${suffix}`;
  const slug = `acme-test-${suffix}`;
  let portalPath = "";

  await test.step("sign up a workspace", async () => {
    const page = await (await browser.newContext()).newPage();
    const errors = trackPageErrors(page);
    await page.goto("/signup");
    await page.getByLabel("Company or team name").fill(company);
    await expect(page.getByText(`Customer portal: /p/${slug}`)).toBeVisible();
    await page.getByLabel("Your username").fill(`ada_${suffix}`);
    await page.getByLabel("Work email").fill(`ada_${suffix}@example.com`);
    await page.getByLabel(/^Password/).fill("correct-horse-1");
    await page.getByRole("button", { name: "Create workspace" }).click();

    await expect(page).toHaveURL(/\/app$/);
    const portal = page.getByRole("link", { name: /Customer portal/ });
    await expect(portal).toHaveAttribute("href", `/p/${slug}`);
    portalPath = `/p/${slug}`;
    await expect(page.getByRole("group", { name: "Switch demo role" })).toHaveCount(0);
    expect(errors).toEqual([]);
    await page.context().close();
  });

  await test.step("a customer creates an account from the portal link", async () => {
    const page = await (await browser.newContext()).newPage();
    const errors = trackPageErrors(page);
    await page.goto(portalPath);
    await expect(page.getByRole("heading", { name: `Get help from ${company}.` })).toBeVisible();
    await page.getByLabel("Username").fill(`cus_${suffix}`);
    await page.getByLabel("Email").fill(`cus_${suffix}@example.com`);
    await page.getByLabel(/^Password/).fill("correct-horse-2");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("link", { name: "My requests" }).first()).toBeVisible();
    expect(errors).toEqual([]);
    await page.context().close();
  });
});

test("an unknown portal address says so", async ({ page }) => {
  await page.goto(`/p/no-such-company-${uniqueSuffix()}`);
  await expect(page.getByText("No portal at this address")).toBeVisible();
});

test("a logged-out deep link returns to the same page after sign-in", async ({ page, request }) => {
  const workspace = await createWorkspace(request, "Deep Link");

  await page.goto("/app/settings");
  await expect(page).toHaveURL(/\/login\?from=%2Fapp%2Fsettings$/);
  await page.getByLabel("Username").fill(workspace.admin.username);
  await page.getByLabel(/^Password/).fill(workspace.admin.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app\/settings$/);
});

test("sign-in refuses to redirect outside the app", async ({ page, request }) => {
  const workspace = await createWorkspace(request, "Open Redirect");

  await page.goto("/login?from=//evil.example.com");
  await page.getByLabel("Username").fill(workspace.admin.username);
  await page.getByLabel(/^Password/).fill(workspace.admin.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
  expect(new URL(page.url()).host).toBe(new URL(test.info().project.use.baseURL ?? "http://localhost:3000").host);
});

test("old bookmarks redirect permanently into /app", async ({ request }) => {
  const response = await request.get("/AllTickets/3", { maxRedirects: 0 });
  expect(response.status()).toBe(308);
  expect(response.headers()["location"]).toBe("/app/tickets/3");
});
