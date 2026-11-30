import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";

function name(page: Page): Locator {
  return page.locator(".header .name");
}

function cardTitles(page: Page): Locator {
  return page.locator(".card .title");
}

test.beforeEach(async ({ page }) => {
  const errors: Array<string> = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto("/");
  await expect(name(page)).toHaveText("FILLET, REVERSE OGEE with FILLET (FRF)");
  expect(errors).toEqual([]);
});

test("shows the starting profile with its cards, drawing and cut check", async ({ page }) => {
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  await expect(page.locator(".card.selected .title")).toHaveText("REVERSE OGEE R");
  await expect(page.locator("svg[role=img] path.seg")).toHaveCount(3);
  await expect(page.locator(".cutcheck .summary")).toHaveText(
    "Every element can be cut with these planes.",
  );
});

test("adds a palette element after the selection", async ({ page }) => {
  await page.getByRole("button", { name: "Bead B" }).click();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "BEAD B", "FILLET F"]);
  await expect(page.locator(".card.selected .title")).toHaveText("BEAD B");
});

test("edits the sequence from the cards", async ({ page }) => {
  const ogee = page.locator(".card").nth(1);
  await ogee.getByRole("button", { name: "Duplicate" }).click();
  await expect(cardTitles(page)).toHaveCount(4);
  await page.locator(".card").nth(2).getByRole("button", { name: "Remove" }).click();
  await expect(cardTitles(page)).toHaveCount(3);
  await page
    .locator(".card")
    .nth(1)
    .getByRole("button", { name: "Move toward the inner side" })
    .click();
  await expect(cardTitles(page).first()).toHaveText("REVERSE OGEE R");
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByText("Empty. Add an element from the palette.")).toBeVisible();
  await expect(name(page)).toHaveText("(empty profile) (none)");
});

test("changes a parameter with its slider and applies a modifier", async ({ page }) => {
  const ogee = page.locator(".card").nth(1);
  await ogee.getByLabel("Width").fill("1");
  await expect(ogee.locator("output").first()).toHaveText("1″");
  await ogee.getByLabel("Modifier").selectOption("back");
  await expect(ogee.locator(".title")).toHaveText(/back REVERSE OGEE/);
});

test("moves an element by dragging it along the profile", async ({ page }) => {
  const hit = page.locator("path.hit").nth(2);
  await page.locator(".drawing svg[role=img]").scrollIntoViewIfNeeded();
  const box = await hit.boundingBox();
  const svg = await page.locator(".drawing svg[role=img]").boundingBox();
  if (box === null || svg === null) throw new Error("The drawing isn't laid out.");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 30, y, { steps: 4 });
  await page.mouse.move(svg.x + svg.width - 20, y - 40, { steps: 8 });
  await expect(page.locator("text.elabel")).toHaveText(["1 F", "2 dF", "3 R"]);
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  await page.mouse.up();
  await expect(cardTitles(page).first()).toHaveText(/FILLET/);
  await expect(page.locator(".card.selected .num")).toHaveText("01");
  await expect(cardTitles(page).nth(2)).toHaveText("REVERSE OGEE R");
});

test("imports pasted JSON and reports a bad document", async ({ page }) => {
  await page.getByText("JSON · export and import").click();
  const input = page.getByLabel("Paste JSON to re-create a profile (version 1 or 2)");
  await input.fill("{ not json");
  await page.getByRole("button", { name: "Load pasted JSON" }).click();
  await expect(page.locator("p.status")).toHaveText(/^That is not valid JSON/);
  await input.fill(
    '{"format": "molding-profile", "version": 2, "elements": [{"type": "quirk"}, {"type": "ogee"}]}',
  );
  await page.getByRole("button", { name: "Load pasted JSON" }).click();
  await expect(page.locator("p.status")).toHaveText("Loaded 2 elements.");
  await expect(cardTitles(page)).toHaveText(["QUIRK Q", "OGEE O"]);
  await expect(page.locator("#json-out")).toHaveValue(/"withSteps": "QO"/);
});

test("keeps the kit and the profile in this browser", async ({ page }) => {
  const one = page.getByRole("button", { name: "#1 R1⁄16″" });
  await expect(one).toHaveAttribute("aria-pressed", "false");
  await one.click();
  await expect(one).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Bead B" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "#1 R1⁄16″" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "BEAD B", "FILLET F"]);
});

test("drops a palette element onto the profile", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1400 });
  const svg = page.locator(".drawing svg[role=img]");
  const box = await svg.boundingBox();
  if (box === null) throw new Error("The drawing isn't laid out.");
  await page
    .getByRole("button", { name: "Bead B" })
    .dragTo(svg, { targetPosition: { x: box.width - 20, y: box.height / 2 } });
  await expect(cardTitles(page)).toHaveText(["BEAD B", "FILLET F", "REVERSE OGEE R", "FILLET F"]);
});

test("drags a card's slider with the mouse without moving the card", async ({ page }) => {
  const card = page.locator(".card").first();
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
  await page.setViewportSize({ width: 1280, height: 2000 });
  await page.locator(".card").nth(1).locator(".grip").dragTo(page.locator(".card").first());
  await expect(cardTitles(page)).toHaveText(["REVERSE OGEE R", /FILLET/, /FILLET/]);
});

test("collapses and expands cards", async ({ page }) => {
  const first = page.locator(".card").first();
  const toggle = first.getByRole("button", { name: /FILLET F/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(first.getByLabel("Width")).toHaveCount(0);
  await expect(first.locator(".brief")).toHaveText(/^Width 3⁄16″ · Below board face 1⁄16″/);
  await page.getByRole("button", { name: "Collapse all" }).click();
  await expect(page.locator(".card input[type=range]")).toHaveCount(0);
  await page.getByRole("button", { name: "Expand all" }).click();
  await expect(page.locator(".card .brief")).toHaveCount(0);
});

test("sets a step by dragging an element up on the profile", async ({ page }) => {
  const hit = page.locator("path.hit").nth(2);
  await page.locator(".drawing svg[role=img]").scrollIntoViewIfNeeded();
  const box = await hit.boundingBox();
  if (box === null) throw new Error("The drawing isn't laid out.");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 20, { steps: 4 });
  await page.mouse.move(x, y - 36, { steps: 4 });
  await page.mouse.up();
  await expect(name(page)).toHaveText("FILLET, REVERSE OGEE with raised FILLET (FRrF)");
});

test("resizes the selected element with its width handle", async ({ page }) => {
  await page.locator(".drawing svg[role=img]").scrollIntoViewIfNeeded();
  const handle = await page.locator("rect.handle-w").boundingBox();
  if (handle === null) throw new Error("The handle isn't laid out.");
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 48, y, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator(".card").nth(1).locator("output").first()).toHaveText("1″");
});

test("downloads the outline as SVG and DXF", async ({ page }) => {
  for (const [button, file] of [
    ["SVG", "FRF.svg"],
    ["DXF", "FRF.dxf"],
  ] as const) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: button, exact: true }).click();
    expect((await download).suggestedFilename()).toBe(file);
  }
});

test("prints only the full-size template", async ({ page }) => {
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("region", { name: "Printable template" })).toBeVisible();
  await expect(page.locator(".drawing")).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await expect(page).toHaveTitle("FRF_profile");
  const bar = await page.getByRole("img", { name: "Calibration bar, 2 inches" }).boundingBox();
  expect(bar?.width).toBeCloseTo(2.2 * 96, 0);
});

test("deselects with a click on empty space or Escape", async ({ page }) => {
  const drawing = page.locator(".drawing svg[role=img]");
  await drawing.scrollIntoViewIfNeeded();
  await expect(page.locator(".select-box")).toHaveCount(1);
  await drawing.click({ position: { x: 20, y: 20 } });
  await expect(page.locator(".select-box")).toHaveCount(0);
  await page.locator("path.hit").nth(1).click({ force: true });
  await expect(page.locator(".select-box")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".select-box")).toHaveCount(0);
  await expect(page.locator(".card.selected")).toHaveCount(0);
});
