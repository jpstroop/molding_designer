import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { openDesigner } from "../support/designerPage";
import { panel } from "../support/designerPage";

/** A letter page within its half-inch margins, in CSS pixels. */
const PRINTED_PAGE = { width: 7.5 * 96, height: 10 * 96 };

/** The space above the printed heading, in CSS pixels. */
const PRINTED_HEADING_SPACE = 0.25 * 96;

test.beforeEach(async ({ page }) => {
  await openDesigner(page);
});

test("prints only the full-size template", async ({ page }) => {
  await expect(panel(page).getByRole("button", { name: "Print template" })).toBeEnabled();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("region", { name: "Printable template" })).toBeVisible();
  await expect(panel(page)).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await expect(page).toHaveTitle("FRF_profile");
  const bar = await page.getByRole("img", { name: "Calibration bar, 2 inches" }).boundingBox();
  expect(bar?.width).toBeCloseTo(2.2 * 96, 0);
});

test("prints space above the heading and keeps the starting profile on one page", async ({
  page,
}) => {
  await page.setViewportSize(PRINTED_PAGE);
  await page.emulateMedia({ media: "print" });
  const template = page.getByRole("region", { name: "Printable template" });
  const sheet = await template.boundingBox();
  const heading = await template.getByRole("heading", { level: 1 }).boundingBox();
  if (sheet === null || heading === null) {
    throw new Error("Expected a printed template with a heading.");
  }
  expect(sheet.y).toBeCloseTo(0, 0);
  expect(heading.y).toBeCloseTo(PRINTED_HEADING_SPACE, 0);
  expect(sheet.y + sheet.height).toBeLessThanOrEqual(PRINTED_PAGE.height);
});
