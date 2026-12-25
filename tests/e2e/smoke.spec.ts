import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { openFile } from "./openFile";
import { cardTitles } from "../support/designerPage";
import { drawing } from "../support/designerPage";
import { openDesigner } from "../support/designerPage";
import { selectedCard } from "../support/designerPage";

test.beforeEach(async ({ page }) => {
  await openDesigner(page);
});

test("shows the starting profile with its cards and drawing", async ({ page }) => {
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  await expect(selectedCard(page).getByRole("heading", { level: 3 })).toHaveText("REVERSE OGEE R");
  await expect(drawing(page).locator("path.seg")).toHaveCount(3);
});

test("opens a profile file and reports a file that isn't one", async ({ page }) => {
  const tools = page.getByRole("region", { name: "Profile tools" });
  await openFile(page, "bad.json", "{ not json");
  await expect(tools.getByRole("alert")).toHaveText(/^Could not open bad\.json: /);
  await openFile(page, "old.json", '{"format": "molding-profile", "version": 2, "elements": []}');
  await expect(tools.getByRole("alert")).toHaveText(
    "Could not open old.json: This profile file is version 2; only version 3 can be opened.",
  );
  await openFile(
    page,
    "QO.json",
    '{"format": "molding-profile", "version": 3, "elements": [{"type": "quirk"}, {"type": "ogee"}]}',
  );
  await expect(page.getByRole("button", { name: "Rename QO" })).toBeVisible();
  await expect(tools.getByRole("alert")).toHaveCount(0);
  await expect(cardTitles(page)).toHaveText(["QUIRK Q", "OGEE O"]);
});

test("keeps the profile in this browser", async ({ page }) => {
  await page.getByRole("checkbox", { name: "Autosave" }).check();
  await page.getByRole("button", { name: "Bead B" }).click();
  await expect(page.getByRole("button", { name: "Rename FRBF" })).toBeVisible();
  await page.reload();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "BEAD B", "FILLET F"]);
});

test("sets the saved theme before the app runs", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("dtaw-theme", "light");
  });
  await page.route("**/assets/*.js", (route) => route.abort());
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await page.locator("head > :first-child").textContent()).toMatch(/data-theme/);
});

test("serves the mark as the page's only icon", async ({ page }) => {
  const hrefs = await page
    .locator('head link[rel="icon"], head link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
  expect(hrefs).toEqual(["./mark.svg"]);
  const response = await page.request.get(new URL("./mark.svg", page.url()).href);
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toMatch(/^image\/svg\+xml/);
});

test("draws in the page's theme and switches it", async ({ page }) => {
  const designer = page.locator(".molding-designer");
  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(designer).toHaveCSS("background-color", "rgb(244, 244, 241)");
  await expect(page.locator(".canvas .wood").first()).toHaveCSS("fill", "rgb(234, 223, 203)");
  await page.getByRole("button", { name: "Dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(designer).toHaveCSS("background-color", "rgb(18, 20, 23)");
  await expect(page.locator(".canvas .wood").first()).toHaveCSS("fill", "rgb(74, 62, 46)");
  await expect(page.locator(".canvas .g16").first()).toHaveCSS("stroke", "rgb(34, 38, 44)");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
