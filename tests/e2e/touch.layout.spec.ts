import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { drawingFit } from "./drawingFit";
import { marksFit } from "./marksFit";
import { paletteFit } from "./paletteFit";
import { resize } from "./resize";
import { cards } from "../support/designerPage";
import { cardTitles } from "../support/designerPage";
import { centerOf } from "../support/fingerDrag";
import { deselect } from "../support/touchPage";
import { openForTouch } from "../support/touchPage";
import { selectedSettings } from "../support/touchPage";

test.beforeEach(async ({ page }) => {
  await openForTouch(page);
});

/** The least height, in CSS pixels, of a control pressed with a finger. */
const FINGER_PX = 44;

/** The most a phone's shorter side measures, in CSS pixels. */
const PHONE_SIDE_PX = 600;

async function heights(controls: Locator): Promise<ReadonlyArray<number>> {
  const all = await controls.all();
  return Promise.all(all.map(async (c) => (await c.boundingBox())?.height ?? 0));
}

test("makes the palette and card controls tall enough for a finger", async ({ page }) => {
  const card = selectedSettings(page);
  const buttons = card.locator(".actions .dtaw-icon-button");
  await expect(buttons).toHaveCount(4);
  const controls = [
    card.getByTitle("Drag to reorder"),
    cards(page).getByRole("button", { name: "Hide this element's settings" }),
    page.locator(".element-picker button"),
    buttons,
  ];
  for (const c of controls) {
    for (const h of await heights(c)) expect(h).toBeGreaterThanOrEqual(FINGER_PX);
  }
  await deselect(page);
  for (const h of await heights(page.locator(".palette-item"))) {
    expect(h).toBeGreaterThanOrEqual(FINGER_PX);
  }
});

/** The most the row of the drawing's checkbox pushes down what is under it, in CSS pixels. */
const MARKS_ROW_PX = 32;

test("hides the ends, chord and numbers with a tap under the drawing on a phone", async ({
  page,
}) => {
  const width = page.viewportSize()?.width ?? Infinity;
  test.skip(width > PHONE_SIDE_PX, "The checkbox is in the drawing's bar on a tablet.");
  const label = page.locator("svg text.elabel");
  const box = page.getByLabel("Show ends, chord and numbers");
  const row = page.locator(".drawing .marks");
  await expect(label).toHaveCount(3);
  for (const next of [".element-editor .choices button", ".element-editor .palette"]) {
    if (next.endsWith(".palette")) await deselect(page);
    const fit = await marksFit(page, next);
    expect({ next, ...fit }).toMatchObject({ next, uncovered: true, pageOverflow: 0 });
    expect(fit.height).toBeGreaterThanOrEqual(FINGER_PX);
    expect(fit.added).toBeLessThanOrEqual(MARKS_ROW_PX);
    expect(fit.belowDrawing).toBeGreaterThanOrEqual(0);
    expect(fit.aboveNext).toBeGreaterThanOrEqual(0);
  }
  await row.tap({ position: { x: 100, y: 2 } });
  await expect(box).not.toBeChecked();
  await expect(label).toHaveCount(0);
  await row.tap({ position: { x: 100, y: FINGER_PX - 2 } });
  await expect(box).toBeChecked();
  await expect(label).toHaveCount(3);
});

test("takes a press near a card's notes button as a press on it", async ({ page }) => {
  await cards(page)
    .nth(1)
    .locator(".head .title")
    .evaluate((title) => {
      const notes = document.createElement("button");
      notes.className = "note-icon";
      notes.textContent = "i";
      title.after(notes);
    });
  const { x, y } = await centerOf(page.locator(".note-icon"));
  const reach = FINGER_PX / 2 - 1;
  const pressed = await page.evaluate(
    (points) => points.map((p) => document.elementFromPoint(p.x, p.y)?.className ?? ""),
    [
      { x, y: y - reach },
      { x, y: y + reach },
    ],
  );
  expect(pressed).toEqual(["note-icon", "note-icon"]);
});

test("lets a finger drag a slider without scrolling", async ({ page }) => {
  const slider = selectedSettings(page).getByLabel("Width");
  await expect(slider).toHaveCSS("touch-action", "pan-y");
});

for (const turned of [false, true]) {
  test(`lays out without scrolling sideways, ${turned ? "landscape" : "portrait"}`, async ({
    page,
  }) => {
    const size = page.viewportSize();
    if (size === null) throw new Error("The page has no viewport.");
    if (turned) await resize(page, { width: size.height, height: size.width });
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(wide).toBe(0);
  });
}

for (const turned of [false, true]) {
  test(`shows every palette name in full, ${turned ? "landscape" : "portrait"}`, async ({
    page,
  }) => {
    const size = page.viewportSize();
    if (size === null) throw new Error("The page has no viewport.");
    if (turned) await resize(page, { width: size.height, height: size.width });
    await deselect(page);
    const fit = await paletteFit(page);
    expect(fit).toMatchObject({ clipped: [], overflow: 0, wrapped: [] });
  });
}

test("puts the drawing first, unpinned, on a phone turned sideways", async ({ page }) => {
  const size = page.viewportSize();
  if (size === null) throw new Error("The page has no viewport.");
  const turned = {
    width: Math.max(size.width, size.height),
    height: Math.min(size.width, size.height),
  };
  await resize(page, turned);
  await page.reload();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  const before = await drawingFit(page);
  expect(before).toMatchObject({ first: turned.height <= PHONE_SIDE_PX, pinned: false });
  const scrolledBy = await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
    return scrollY;
  });
  expect(scrolledBy).toBeGreaterThan(0);
  expect((await drawingFit(page)).top).toBeCloseTo(before.top - scrolledBy);
});

test("leaves the grips off the palette for a finger", async ({ page }) => {
  await deselect(page);
  for (const grip of await page.locator(".palette-item .grip-icon").all()) {
    await expect(grip).toBeHidden();
  }
  await expect(page.locator(".palette-item .grip-icon")).toHaveCount(13);
});
