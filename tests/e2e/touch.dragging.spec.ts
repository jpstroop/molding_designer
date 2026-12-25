import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { cards } from "../support/designerPage";
import { cardTitles } from "../support/designerPage";
import type { Point } from "../support/fingerDrag";
import { centerOf } from "../support/fingerDrag";
import { steps } from "../support/fingerDrag";
import { touchDrag } from "../support/fingerDrag";
import { touchPath } from "../support/fingerDrag";
import { deselect } from "../support/touchPage";
import { openForTouch } from "../support/touchPage";
import { rightOfProfile } from "../support/touchPage";
import { scrolled } from "../support/touchPage";
import { selectedSettings } from "../support/touchPage";
import { tall } from "../support/touchPage";

/** Longer than a palette element is held before it drags. */
const HOLD_MS = 400;

/** Scrolls `target` to the top of the window, or just below the drawing where it is pinned. */
async function toTop(target: Locator): Promise<void> {
  await target.evaluate((el) => {
    el.scrollIntoView({ block: "start" });
    const canvas = document.querySelector(".canvas");
    if (canvas === null || getComputedStyle(canvas).position !== "sticky") return;
    const covered = canvas.getBoundingClientRect().bottom - el.getBoundingClientRect().top;
    if (covered > 0) scrollBy(0, -covered);
  });
}

/** A point off the drawing and the lists: the legend below the drawing. */
async function offTheProfile(page: Page): Promise<Point> {
  const legend = await page.locator(".legend").boundingBox();
  if (legend === null) throw new Error("The legend isn't laid out.");
  return { x: legend.x + legend.width / 2, y: legend.y + legend.height / 2 };
}

test.beforeEach(async ({ page }) => {
  await openForTouch(page);
});

test("carries an element along the profile by finger and drops it", async ({ page }) => {
  const from = await centerOf(page.locator("path.hit").nth(2));
  const to = await rightOfProfile(page);
  const before = await scrolled(page);
  await touchDrag(page, from, to);
  await expect(cardTitles(page).nth(2)).toHaveText("REVERSE OGEE R");
  await expect(page.locator(".drag-ghost")).toHaveCount(0);
  expect(await scrolled(page)).toBe(before);
});

test("carries an element off the profile and back by finger", async ({ page }) => {
  await tall(page);
  const from = await centerOf(page.locator("path.hit").nth(2));
  const off = await offTheProfile(page);
  const to = await rightOfProfile(page);
  await touchPath(page, [from, ...steps(from, off), ...steps(off, to)]);
  await expect(cardTitles(page).nth(2)).toHaveText("REVERSE OGEE R");
});

test("drops an element by finger between two others", async ({ page }) => {
  const from = await centerOf(page.locator("path.hit").first());
  const ogee = await page.locator("path.hit").nth(1).boundingBox();
  if (ogee === null) throw new Error("The ogee isn't laid out.");
  await touchDrag(page, from, { x: ogee.x + 4, y: ogee.y + ogee.height / 2 });
  await expect(cardTitles(page)).toHaveText(["REVERSE OGEE R", /FILLET/, /FILLET/]);
});

test("leaves an element where it was when a finger lets it go off the profile", async ({
  page,
}) => {
  await tall(page);
  const from = await centerOf(page.locator("path.hit").nth(2));
  const to = await rightOfProfile(page);
  const off = await offTheProfile(page);
  await touchPath(page, [from, ...steps(from, to), ...steps(to, off)]);
  await expect(page.locator(".drag-ghost")).toHaveCount(0);
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
});

test("pans the page when a finger drags the empty board", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium takes real touches, which scroll.");
  const from = await centerOf(page.locator("path.wood"));
  const pressed = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.getAttribute("class"),
    from,
  );
  expect(pressed).toBe("wood");
  const before = await scrolled(page);
  await touchDrag(page, from, { x: from.x, y: from.y - 120 });
  await expect.poll(() => scrolled(page)).not.toBe(before);
});

test("adds a palette element tapped with a finger", async ({ page }) => {
  await deselect(page);
  await page.getByRole("button", { name: "Bead B" }).tap();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F", "BEAD B"]);
  await expect(selectedSettings(page)).toHaveAttribute("aria-label", "04 BEAD B");
});

test("drags a palette element held by a finger onto the drawing", async ({ page }) => {
  await tall(page);
  await deselect(page);
  const bead = await centerOf(page.getByRole("button", { name: "Bead B" }));
  const canvas = await page.locator(".canvas").boundingBox();
  if (canvas === null) throw new Error("The drawing isn't laid out.");
  const to = { x: canvas.x + canvas.width / 2, y: canvas.y + canvas.height / 2 };
  await touchDrag(page, bead, to, { holdMs: HOLD_MS });
  await expect(cardTitles(page)).toHaveCount(4);
  await expect(cardTitles(page)).toContainText([/BEAD/]);
  await expect(page.locator(".drag-ghost")).toHaveCount(0);
});

test("drags a palette element held by a finger onto a card", async ({ page }) => {
  await tall(page);
  await deselect(page);
  await toTop(page.getByRole("button", { name: "Bead B" }));
  const bead = await centerOf(page.getByRole("button", { name: "Bead B" }));
  const card = await cards(page).first().boundingBox();
  if (card === null) throw new Error("The first card isn't laid out.");
  await touchDrag(page, bead, { x: card.x + card.width / 2, y: card.y + 20 }, { holdMs: HOLD_MS });
  await expect(cardTitles(page)).toHaveText(["BEAD B", "FILLET F", "REVERSE OGEE R", "FILLET F"]);
});

test("moves a card dragged by its grip with a finger", async ({ page }) => {
  await toTop(cards(page).first());
  const grip = await centerOf(cards(page).nth(1).getByTitle("Drag to reorder"));
  const first = await cards(page).first().boundingBox();
  if (first === null) throw new Error("The first card isn't laid out.");
  await touchDrag(page, grip, { x: grip.x, y: first.y + first.height / 2 });
  await expect(cardTitles(page)).toHaveText(["REVERSE OGEE R", /FILLET/, /FILLET/]);
});

test("scrolls the page while a finger drags a palette element near its edge", async ({ page }) => {
  await deselect(page);
  const bead = await centerOf(page.getByRole("button", { name: "Bead B" }));
  const height = page.viewportSize()?.height ?? 0;
  const before = await scrolled(page);
  await touchDrag(page, bead, { x: bead.x, y: height - 2 }, { holdMs: HOLD_MS, endMs: 600 });
  expect(await scrolled(page)).not.toBe(before);
});

test("scrolls past the palette when a finger moves at once", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium takes real touches, which scroll.");
  await deselect(page);
  const bead = await centerOf(page.getByRole("button", { name: "Bead B" }));
  const before = await scrolled(page);
  await touchDrag(page, bead, { x: bead.x, y: bead.y - 120 });
  await expect.poll(() => scrolled(page)).not.toBe(before);
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
});
