import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { phoneNotice } from "./phoneNotice";

const PHONE = { width: 390, height: 844 };

test.describe("on a phone", () => {
  test.use({ viewport: PHONE });

  test("tells a first visit the designer works best on a larger screen, once", async ({ page }) => {
    await page.goto("/");
    await expect(phoneNotice(page)).toBeVisible();
    await expect(page.locator(".profile-summary .code")).toHaveText("(FRF)");
    await phoneNotice(page).getByRole("button", { name: "OK" }).click();
    await expect(phoneNotice(page)).toBeHidden();
    await page.reload();
    await expect(page.locator(".profile-summary .code")).toHaveText("(FRF)");
    await expect(phoneNotice(page)).toBeHidden();
  });

  test("closes the notice with Escape", async ({ page }) => {
    await page.goto("/");
    await expect(phoneNotice(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(phoneNotice(page)).toBeHidden();
    await page.reload();
    await expect(page.locator(".profile-summary .code")).toHaveText("(FRF)");
    await expect(phoneNotice(page)).toBeHidden();
  });

  test("closes the notice with a press outside it", async ({ page }) => {
    await page.goto("/");
    await expect(phoneNotice(page)).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(phoneNotice(page)).toBeHidden();
  });
});

test("never shows the notice in a wide window", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".profile-summary .code")).toHaveText("(FRF)");
  await expect(phoneNotice(page)).toHaveCount(0);
});
