import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { cards } from "../support/designerPage";
import { cardTitles } from "../support/designerPage";
import { drawing } from "../support/designerPage";
import { name } from "../support/designerPage";
import { openDesigner } from "../support/designerPage";
import { selectedCard } from "../support/designerPage";

test.beforeEach(async ({ page }) => {
  await openDesigner(page);
});

test("adds a palette element after the selection", async ({ page }) => {
  await page.getByRole("button", { name: "Bead B" }).click();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "BEAD B", "FILLET F"]);
  await expect(selectedCard(page).getByRole("heading", { level: 3 })).toHaveText("BEAD B");
});

test("edits the sequence from the cards", async ({ page }) => {
  const ogee = cards(page).nth(1);
  await ogee.getByRole("button", { name: "Duplicate" }).click();
  await expect(cardTitles(page)).toHaveCount(4);
  await cards(page).nth(2).getByRole("button", { name: "Remove" }).click();
  await expect(cardTitles(page)).toHaveCount(3);
  await cards(page).nth(1).getByRole("button", { name: "Move toward the inner side" }).click();
  await expect(cardTitles(page).first()).toHaveText("REVERSE OGEE R");
  await page.getByRole("button", { name: "New", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Unsaved changes" })
    .getByRole("button", { name: "Don’t save" })
    .click();
  const naming = page.getByRole("dialog", { name: "New profile" });
  await naming.getByRole("textbox", { name: "Name" }).fill("Empty");
  await naming.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText("Empty. Add an element from the palette.")).toBeVisible();
  await expect(name(page)).toHaveText("(empty profile) (none)");
});

test("changes a parameter with its slider and applies a modifier", async ({ page }) => {
  const ogee = cards(page).nth(1);
  await ogee.getByLabel("Width").fill("1");
  await expect(ogee.locator("output").first()).toHaveText("1″");
  await ogee.getByLabel("Modifier").selectOption("back");
  await expect(ogee.getByRole("heading", { level: 3 })).toHaveText(/back REVERSE OGEE/);
});

test("mirrors the profile and copies it to the right side", async ({ page }) => {
  const sides = page.getByRole("radiogroup", { name: "Sides" });
  const right = page.getByRole("region", { name: /Right side/ });
  await sides.getByRole("radio", { name: "Mirrored" }).click();
  await expect(drawing(page).locator("path.seg.mirror")).toHaveCount(3);
  const center = page.getByRole("region", { name: /^Center/ });
  await center.getByLabel("Width").fill("0.5");
  await expect(center.locator("output")).toHaveText("1⁄2″");
  await center.getByRole("combobox", { name: "Element" }).selectOption("bead");
  await expect(drawing(page).locator("text.elabel").last()).toHaveText("℄ B");
  await expect(page.locator(".profile-summary .title-text")).toHaveText(
    "SYMMETRICAL OVOLO and FILLET and REVERSE OGEE with FILLET (DVFRF)",
  );
  await sides.getByRole("radio", { name: "Two-sided" }).click();
  await expect(right.getByRole("article")).toHaveCount(3);
  await expect(drawing(page).locator("path.hit")).toHaveCount(7);
  await page
    .getByRole("region", { name: "Profile tools" })
    .getByRole("button", { name: "Save", exact: true })
    .click();
  const naming = page.getByRole("dialog", { name: "Save profile as" });
  await naming.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".dtaw-status")).toHaveText("Saved");
  await page.reload();
  const reloaded = page.getByRole("region", { name: /Right side/ });
  await expect(reloaded.getByRole("article")).toHaveCount(3);
  await expect(page.getByRole("combobox", { name: "Element" })).toHaveValue("bead");
});

test("moves between the sides buttons with the arrow keys", async ({ page }) => {
  const sides = page.getByRole("radiogroup", { name: "Sides" });
  const side = (label: string): Locator => sides.getByRole("radio", { name: label });
  await side("One-sided").focus();
  for (const [key, label] of [
    ["ArrowRight", "Mirrored"],
    ["ArrowDown", "Two-sided"],
    ["ArrowRight", "One-sided"],
    ["ArrowLeft", "Two-sided"],
    ["ArrowUp", "Mirrored"],
  ] as const) {
    await page.keyboard.press(key);
    await expect(side(label)).toBeFocused();
    await expect(side(label)).toBeChecked();
  }
  await expect(page.locator(".profile-summary .code")).toHaveText("(DFRF)");
});

test("collapses and expands cards", async ({ page }) => {
  const first = cards(page).first();
  const toggle = first.getByRole("button", { name: /FILLET F/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(first.getByLabel("Width")).toHaveCount(0);
  await expect(first.locator(".brief")).toHaveText(/^Width 3⁄16″ · Below board face 1⁄16″/);
  await page.getByRole("button", { name: "Collapse all" }).click();
  await expect(cards(page).getByRole("slider")).toHaveCount(0);
  await page.getByRole("button", { name: "Expand all" }).click();
  await expect(cards(page).locator(".brief")).toHaveCount(0);
});

test("deselects with a click on empty space or Escape", async ({ page }) => {
  const svg = drawing(page);
  await svg.scrollIntoViewIfNeeded();
  await expect(page.locator(".select-box")).toHaveCount(1);
  await svg.click({ position: { x: 20, y: 20 } });
  await expect(page.locator(".select-box")).toHaveCount(0);
  await page.locator("path.hit").nth(1).click({ force: true });
  await expect(page.locator(".select-box")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".select-box")).toHaveCount(0);
  await expect(selectedCard(page)).toHaveCount(0);
});
