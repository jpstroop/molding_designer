import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { skipPhoneNotice } from "./phoneNotice";
import { resize } from "./resize";

const PAGE = "https://jopast.io/dtaw/moldings/about/";

test.beforeEach(async ({ page }) => {
  await skipPhoneNotice(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Molding Profile Designer");
});

test("links a note on a spot that can't be cut to its cause on the Help and About page", async ({
  page,
}) => {
  await page.getByLabel("Start from a code").fill("FQQF");
  await page.getByRole("button", { name: "Start" }).click();
  const card = page.getByRole("region", { name: "Sequence" }).getByRole("article").nth(1);
  await expect(card).toContainText("Can’t be cut: the wood between these two walls");
  const why = card.getByRole("link", { name: "Why?" });
  await expect(why).toHaveAttribute("href", `${PAGE}#wall`);
  await expect(why).toHaveAttribute("target", "_blank");
  await expect(why).toHaveAttribute("rel", /noopener/);
});

test("has no Help or About of its own, in the header or the phone's menu", async ({ page }) => {
  const header = page.locator(".dtaw-header");
  for (const name of ["Help", "About"]) {
    await expect(header.getByRole("button", { name })).toHaveCount(0);
  }
  await resize(page, { width: 375, height: 812 });
  await page.locator(".dtaw-toolbar-row").getByRole("button", { name: "Menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu.getByRole("button", { name: "Print template" })).toBeVisible();
  for (const name of ["Help", "About"]) {
    await expect(menu.getByRole("button", { name })).toHaveCount(0);
  }
  await expect(page.getByRole("dialog", { name: "Help" })).toHaveCount(0);
});
