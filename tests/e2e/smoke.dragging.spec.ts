import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { resize } from "./resize";
import { cards } from "../support/designerPage";
import { cardTitles } from "../support/designerPage";
import { drawing } from "../support/designerPage";
import { name } from "../support/designerPage";
import { openDesigner } from "../support/designerPage";
import { selectedCard } from "../support/designerPage";

test.beforeEach(async ({ page }) => {
  await openDesigner(page);
});

test("moves an element by dragging it along the profile", async ({ page }) => {
  const hit = page.locator("path.hit").nth(2);
  await drawing(page).scrollIntoViewIfNeeded();
  const box = await hit.boundingBox();
  const svg = await drawing(page).boundingBox();
  if (box === null || svg === null) throw new Error("The drawing isn't laid out.");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 30, y, { steps: 4 });
  await page.mouse.move(svg.x + svg.width - 20, y - 40, { steps: 8 });
  await expect(page.locator("text.elabel")).toHaveText(["1 F", "2 R", "3 F"]);
  await expect(page.locator("line.insert-mark")).toHaveCount(1);
  await expect(page.locator(".drag-ghost.outline path")).toHaveCount(1);
  await expect(page.locator("path.seg.carried")).toHaveCount(1);
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  await page.mouse.up();
  await expect(page.locator(".drag-ghost")).toHaveCount(0);
  await expect(cardTitles(page).first()).toHaveText(/FILLET/);
  await expect(selectedCard(page).locator(".num")).toHaveText("01");
  await expect(cardTitles(page).nth(2)).toHaveText("REVERSE OGEE R");
});

test("drops a card on the Center card to make it the center element", async ({ page }) => {
  await resize(page, { width: 1280, height: 2000 });
  await page
    .getByRole("radiogroup", { name: "Sides" })
    .getByRole("radio", { name: "Two-sided" })
    .click();
  const right = page.getByRole("region", { name: /Right side/ });
  const center = page.getByRole("region", { name: /^Center/ });
  await right
    .getByRole("article")
    .first()
    .getByTitle("Drag to reorder")
    .dragTo(center.getByRole("article"));
  await expect(right.getByRole("article")).toHaveCount(2);
  await expect(center.getByRole("combobox", { name: "Element" })).toHaveValue("fillet");
  await expect(center.locator("output")).toHaveText("3⁄16″");
  await expect(drawing(page).locator("text.elabel").last()).toHaveText("℄ F");
});

test("drops a palette element onto the profile", async ({ page }) => {
  await resize(page, { width: 1280, height: 1400 });
  const svg = drawing(page);
  const box = await svg.boundingBox();
  if (box === null) throw new Error("The drawing isn't laid out.");
  await page
    .getByRole("button", { name: "Bead B" })
    .dragTo(svg, { targetPosition: { x: box.width - 20, y: box.height / 2 } });
  await expect(cardTitles(page)).toHaveText(["BEAD B", "FILLET F", "REVERSE OGEE R", "FILLET F"]);
});

test("drags a card's slider with the mouse without moving the card", async ({ page }) => {
  const card = cards(page).first();
  const slider = card.getByLabel("Width");
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  if (box === null) throw new Error("The slider isn't laid out.");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 4, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, y, { steps: 6 });
  await page.mouse.up();
  await expect(card.locator("output").first()).not.toHaveText("3⁄16″");
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
});

test("reorders cards by dragging the grip", async ({ page }) => {
  await resize(page, { width: 1280, height: 2000 });
  await cards(page).nth(1).getByTitle("Drag to reorder").dragTo(cards(page).first());
  await expect(cardTitles(page)).toHaveText(["REVERSE OGEE R", /FILLET/, /FILLET/]);
});

test("leaves an element where it was when dropped away from the profile", async ({ page }) => {
  const hit = page.locator("path.hit").nth(2);
  await drawing(page).scrollIntoViewIfNeeded();
  const box = await hit.boundingBox();
  const svg = await drawing(page).boundingBox();
  const legend = await page.locator(".legend").boundingBox();
  if (box === null || svg === null || legend === null) throw new Error("Nothing is laid out.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(svg.x + svg.width - 20, svg.y + svg.height / 2, { steps: 8 });
  await expect(page.locator("line.insert-mark")).toHaveCount(1);
  await page.mouse.move(svg.x + svg.width - 20, legend.y + legend.height / 2, { steps: 4 });
  await expect(page.locator("line.insert-mark")).toHaveCount(0);
  await page.mouse.up();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
});

test("sets a step by dragging the step handle up", async ({ page }) => {
  await drawing(page).scrollIntoViewIfNeeded();
  const fillet = await page.locator("path.hit").nth(2).boundingBox();
  if (fillet === null) throw new Error("The fillet isn't laid out.");
  await page.mouse.click(fillet.x + fillet.width / 2, fillet.y + fillet.height / 2);
  const handle = await page.locator("circle.handle-step").boundingBox();
  if (handle === null) throw new Error("The step handle isn't laid out.");
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 20, { steps: 4 });
  await page.mouse.move(x, y - 36, { steps: 4 });
  await page.mouse.up();
  await expect(name(page)).toHaveText("FILLET and REVERSE OGEE with raised FILLET (FRrF)");
});

test("resizes the selected element with its width handle", async ({ page }) => {
  await drawing(page).scrollIntoViewIfNeeded();
  const handle = await page.locator("rect.handle-right").boundingBox();
  if (handle === null) throw new Error("The handle isn't laid out.");
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 48, y, { steps: 6 });
  await page.mouse.up();
  await expect(cards(page).nth(1).locator("output").first()).toHaveText("1″");
});
