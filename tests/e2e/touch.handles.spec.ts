import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { resize } from "./resize";
import { cardTitles } from "../support/designerPage";
import { centerOf } from "../support/fingerDrag";
import { touchDrag } from "../support/fingerDrag";
import { SMALL_PHONE_PX } from "../support/layoutCases";
import { openForTouch } from "../support/touchPage";
import { scrolled } from "../support/touchPage";
import { selectedSettings } from "../support/touchPage";

test.beforeEach(async ({ page }) => {
  await openForTouch(page);
});

test("sets an element's step by finger with its step knob", async ({ page }) => {
  const tap = await centerOf(page.locator("rect.hit-box").nth(2));
  await touchDrag(page, tap, tap);
  const fillet = selectedSettings(page);
  await expect(fillet).toHaveAttribute("aria-label", "03 FILLET F");
  const step = fillet.getByLabel("Step");
  const width = fillet.getByLabel("Width");
  const [s, w] = [await step.inputValue(), await width.inputValue()];
  const from = await centerOf(page.locator("circle.handle-step"));
  const before = await scrolled(page);
  await touchDrag(page, from, { x: from.x + 4, y: from.y - 48 });
  await expect(step).not.toHaveValue(s);
  await expect(width).toHaveValue(w);
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", /FILLET/]);
  expect(await scrolled(page)).toBe(before);
});

test("stops the step knob at the board face by finger", async ({ page }) => {
  const step = selectedSettings(page).getByLabel("Step");
  await expect(step).toHaveValue("-0.0625");
  const from = await centerOf(page.locator("circle.handle-step"));
  await touchDrag(page, from, { x: from.x, y: from.y - 100 });
  await expect(step).toHaveValue("0.0625");
  await expect(page.locator("circle.handle-step.stopped")).toHaveCount(1);
  await expect(selectedSettings(page).locator("output").last()).toHaveText("↑ 1⁄16″ at the face");
});

test("resizes the selected element from each of its knobs by finger", async ({ page }) => {
  const ogee = selectedSettings(page);
  await expect(ogee).toHaveAttribute("aria-label", "02 REVERSE OGEE R");
  const width = ogee.getByLabel("Width");
  const height = ogee.getByLabel("Drop", { exact: true });
  const drags: ReadonlyArray<readonly [string, Locator, number, number]> = [
    ["right", width, 48, 0],
    ["bottom", height, 0, -24],
    ["bottom-right", width, -24, -24],
  ];
  for (const [knob, value, dx, dy] of drags) {
    const start = await value.inputValue();
    const from = await centerOf(page.locator(`circle.handle-${knob}`));
    const before = await scrolled(page);
    await touchDrag(page, from, { x: from.x + dx, y: from.y + dy });
    await expect(value).not.toHaveValue(start);
    expect(await scrolled(page)).toBe(before);
  }
});

/** The least finger travel for each sixteenth on a small phone, in CSS pixels. */
const SIXTEENTH_PX = 12;

test("sets a small fillet to each sixteenth by finger on a small phone", async ({ page }) => {
  await resize(page, { width: SMALL_PHONE_PX, height: 812 });
  await page.reload();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  const tap = await centerOf(page.locator("rect.hit-box").first());
  await touchDrag(page, tap, tap);
  await expect(selectedSettings(page)).toHaveAttribute("aria-label", "01 FILLET F");
  const width = selectedSettings(page).getByLabel("Width");
  await expect(width).toHaveValue(String(3 / 16));
  let at = 3;
  for (const sixteenths of [4, 1, 2, 6, 5, 8, 7, 3]) {
    const from = await centerOf(page.locator("circle.handle-right"));
    await touchDrag(page, from, { x: from.x + (sixteenths - at) * SIXTEENTH_PX, y: from.y });
    await expect(width).toHaveValue(String(sixteenths / 16));
    at = sixteenths;
  }
});

test("shows the handles as knobs outside the selection box", async ({ page }) => {
  await expect(page.locator("rect.handle")).toHaveCount(0);
  const knobs = page.locator("circle.knob");
  await expect(knobs).toHaveCount(4);
  const box = await page.locator("rect.select-box").boundingBox();
  if (box === null) throw new Error("Nothing is selected.");
  for (const knob of await knobs.all()) {
    const k = await knob.boundingBox();
    if (k === null) throw new Error("A knob isn't laid out.");
    const beside =
      k.x >= box.x + box.width ||
      k.x + k.width <= box.x ||
      k.y >= box.y + box.height ||
      k.y + k.height <= box.y;
    expect(beside).toBe(true);
  }
  await expect(page.locator("path.hit").first()).toHaveAttribute("stroke-width", "32");
});
