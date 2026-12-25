import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { openFile } from "./openFile";
import { cards } from "../support/designerPage";
import { cardTitles } from "../support/designerPage";
import { drawing } from "../support/designerPage";
import { openDesigner } from "../support/designerPage";
import { panel } from "../support/designerPage";

test.beforeEach(async ({ page }) => {
  await openDesigner(page);
});

test("stops the Step slider and the step handle at the board face", async ({ page }) => {
  const step = cards(page).nth(1).getByRole("slider", { name: /^Step/ });
  const readout = cards(page).nth(1).locator("output").last();
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(step).toHaveValue("-0.0625");
  await step.focus();
  for (const key of ["ArrowUp", "ArrowUp"]) await page.keyboard.press(key);
  await expect(step).toHaveValue("0.0625");
  await expect(readout).toHaveText("↑ 1⁄16″");
  await page.keyboard.press("ArrowUp");
  await expect(step).toHaveValue("0.0625");
  await expect(readout).toHaveText("↑ 1⁄16″ at the face");
  await page.keyboard.press("Home");
  await page.keyboard.press("End");
  await expect(step).toHaveValue("0.0625");
  await expect(drawing(page).locator(".handle-step.stopped")).toHaveCount(1);
  await undo.click();
  await expect(step).toHaveValue("-0.0625");
  await expect(undo).toBeDisabled();

  const box = await drawing(page).locator(".handle-step").boundingBox();
  if (box === null) throw new Error("The step handle isn't laid out.");
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 30);
  await page.mouse.move(x, y - 120);
  await page.mouse.up();
  await expect(step).toHaveValue("0.0625");
  await expect(drawing(page).locator(".handle-step.stopped")).toHaveCount(1);
  await undo.click();
  await expect(step).toHaveValue("-0.0625");
  await expect(undo).toBeDisabled();
});

test("lowers a raised element to the face when the one that held it down goes", async ({
  page,
}) => {
  const step = (k: number): Locator => cards(page).nth(k).getByRole("slider", { name: /^Step/ });
  const undo = page.getByRole("button", { name: "Undo" });
  await step(2).fill("0.5");
  await expect(step(2)).toHaveValue("0.5");
  await cards(page).nth(1).getByRole("button", { name: "Remove" }).click();
  await expect(cardTitles(page)).toHaveCount(2);
  await expect(step(1)).toHaveValue("0.0625");
  await undo.click();
  await expect(cardTitles(page)).toHaveCount(3);
  await expect(step(2)).toHaveValue("0.5");

  await drawing(page).scrollIntoViewIfNeeded();
  const box = await page.locator("path.hit").nth(1).boundingBox();
  const edge = await page.locator("path.seg").nth(2).boundingBox();
  if (box === null || edge === null) throw new Error("The drawing isn't laid out.");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(edge.x + 2, y, { steps: 8 });
  const mark = await page.locator("line.insert-mark").boundingBox();
  if (mark === null) throw new Error("No mark shows where the element would land.");
  expect(Math.abs(mark.x + mark.width / 2 - edge.x)).toBeLessThan(3);
  await expect(step(2)).toHaveValue("0.5");
  await page.mouse.up();
  await expect(cardTitles(page).nth(2)).toHaveText(/REVERSE OGEE/);
  await expect(step(1)).toHaveValue("0.0625");
  await undo.click();
  await expect(cardTitles(page).nth(1)).toHaveText(/REVERSE OGEE/);
  await expect(step(2)).toHaveValue("0.5");
});

test("levels a raised quirk moved to the inner side, with no warning about its step", async ({
  page,
}) => {
  const elements = [
    { type: "fillet", step: -0.0625 },
    { type: "quirk", step: 0.0625 },
    { type: "fillet", step: -0.0625 },
  ];
  await openFile(
    page,
    "quirk.json",
    JSON.stringify({ format: "molding-profile", version: 3, elements }),
  );
  const quirk = cards(page).filter({ hasText: "QUIRK" });
  const step = quirk.getByRole("slider", { name: /^(Step|Below)/ });
  await expect(step).toHaveValue("0.0625");
  await quirk.getByRole("button", { name: "Move toward the inner side" }).click();
  await expect(cardTitles(page).first()).toHaveText(/QUIRK/);
  await expect(step).toHaveValue("0");
  await expect(quirk.locator(".note").filter({ hasNotText: "Can’t be cut" })).toHaveCount(0);
  await quirk.getByRole("button", { name: "Move toward the board edge" }).click();
  await expect(cardTitles(page).nth(1)).toHaveText(/QUIRK/);
  await expect(step).toHaveValue("0");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(step).toHaveValue("0.0625");
});

for (const from of ["Mirrored", "Two-sided"]) {
  test(`lowers a step to the face when a ${from} profile becomes one-sided`, async ({ page }) => {
    const step = cards(page).nth(2).getByRole("slider", { name: /^Step/ });
    const side = (label: string): Locator => panel(page).getByRole("radio", { name: label });
    await side(from).click();
    await step.fill("1");
    await expect(step).toHaveValue("1");
    await side("One-sided").click();
    await expect(step).toHaveValue("0.625");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(side(from)).toBeChecked();
    await expect(step).toHaveValue("1");
  });
}
