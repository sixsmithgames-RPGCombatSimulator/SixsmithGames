import { test, expect } from "@playwright/test";
test("Marketing preview keeps the four owner views read-only and responsive", async ({
  page,
}) => {
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST") writes.push(r.url());
  });
  await page.goto("/marketing");
  await expect(page.getByText(/Fictional preview/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add opportunity" }),
  ).toBeDisabled();
  for (const label of [
    "Opportunities",
    "Plan & review",
    "Evidence",
    "Packets & controls",
  ]) {
    await page
      .getByRole("navigation", { name: "Growth views" })
      .getByRole("button", { name: label, exact: true })
      .click();
    await expect(
      page
        .getByRole("navigation", { name: "Growth views" })
        .getByRole("button", { name: label, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBeTruthy();
    await expect(page.locator("fieldset:enabled")).toHaveCount(0);
  }
  expect(writes).toEqual([]);
});
