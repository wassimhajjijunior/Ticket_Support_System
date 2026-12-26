import { expect, test } from "@playwright/test";

import { demoToken, signIn } from "./support";

test.beforeEach(async ({ page, request }) => {
  await signIn(page, await demoToken(request, "AGENT"));
});

test("sorting by a column flips its direction and lives in the URL", async ({ page }) => {
  await page.goto("/app/tickets");
  const due = page.getByRole("columnheader", { name: "Due" });
  await expect(due).toHaveAttribute("aria-sort", "ascending");

  await due.getByRole("button").click();
  await expect(due).toHaveAttribute("aria-sort", "descending");
  await expect(page).toHaveURL(/sort=dueAt&dir=desc/);

  await page.reload();
  await expect(page.getByRole("columnheader", { name: "Due" })).toHaveAttribute("aria-sort", "descending");
});

test("status tabs and filters narrow the queue through the URL", async ({ page }) => {
  await page.goto("/app/tickets");
  await page.getByRole("tab", { name: "Resolved" }).click();
  await expect(page).toHaveURL(/view=FINISHED/);
  await expect(page.getByRole("tab", { name: "Resolved" })).toHaveAttribute("aria-selected", "true");

  await page.getByLabel("Assignee", { exact: true }).selectOption("none");
  await expect(page).toHaveURL(/assignee=none/);
});

test("an empty result offers a way back", async ({ page }) => {
  await page.goto("/app/tickets?page=99");
  await expect(page.getByText("No tickets match these filters")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/app\/tickets$/);
  await expect(page.getByRole("row").nth(1)).toBeVisible();
});

test("the topbar search hands its query to the queue", async ({ page }) => {
  await page.goto("/app");
  const search = page.getByPlaceholder("Search tickets or #id");
  await search.fill("export");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/app\/tickets\?q=export/);
  await expect(page.getByPlaceholder("Search title, description or #id")).toHaveValue("export");
});
