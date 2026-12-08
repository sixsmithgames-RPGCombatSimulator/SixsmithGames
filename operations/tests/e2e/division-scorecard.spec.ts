import { expect, test } from "@playwright/test";

test("opens all seven divisions from the dashboard and stays usable at the viewport width", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Open scorecard" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Division Scorecard" })).toBeVisible();
  await expect(page.locator("article[id^='division-']")).toHaveCount(7);
  await expect(page.getByRole("heading", { name: "Due next" })).toBeVisible();
  await expect(page.getByText("First-time purchasers", { exact: true })).toBeVisible();
  await expect(page.getByText("Waiting for the first reviewed report.")).toBeVisible();
  await expect(page.getByText("Import reviewed evidence")).toHaveCount(0);
  await page.locator("#division-2 summary").click();
  await expect(page.getByText(/customers paying at month start/)).toBeVisible();
  const size = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth,
  }));
  expect(size.content).toBe(size.viewport);
});
