import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { skipPhoneNotice } from "../e2e/phoneNotice";
import { resize } from "../e2e/resize";
import { cardTitles } from "./designerPage";
import type { Point } from "./fingerDrag";

/** The selected element's open card: in the sequence, or on a phone, under the drawing. */
export function selectedSettings(page: Page): Locator {
  return page.locator('article[aria-current="true"]').filter({ has: page.getByRole("slider") });
}

/** Clears the selection, which on a phone shows the palette under the drawing. */
export async function deselect(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await expect(page.locator('article[aria-current="true"]')).toHaveCount(0);
}

/** Makes the page tall enough to show the palette, the drawing and the cards at once. */
export async function tall(page: Page): Promise<void> {
  await resize(page, { width: page.viewportSize()?.width ?? 0, height: 1800 });
}

/** How far the page and the drawing are scrolled, added together. */
export function scrolled(page: Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.querySelector(".canvas");
    return window.scrollX + window.scrollY + (canvas?.scrollLeft ?? 0) + (canvas?.scrollTop ?? 0);
  });
}

/** A point on the drawing right of the profile, clear of the canvas's edges. */
export async function rightOfProfile(page: Page): Promise<Point> {
  const inner = await page.locator("path.hit").first().boundingBox();
  const canvas = await page.locator(".canvas").boundingBox();
  if (inner === null || canvas === null) throw new Error("The drawing isn't laid out.");
  return {
    x: Math.min(inner.x + inner.width + 40, canvas.x + canvas.width - 60),
    y: inner.y + inner.height / 2,
  };
}

/** Opens the designer on its starting profile's cards, past the phone notice, with no page errors. */
export async function openForTouch(page: Page): Promise<void> {
  const errors: Array<string> = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await skipPhoneNotice(page);
  await page.goto("/");
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  expect(errors).toEqual([]);
}
