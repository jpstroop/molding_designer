import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { setFont } from "dtaw-common/testing";
import { titleRowFit } from "dtaw-common/testing";
import { barFit } from "./barFit";
import { cardFit } from "./cardFit";
import { drawingFit } from "./drawingFit";
import { uncovered } from "./drawingFit";
import { editorFit } from "./editorFit";
import { gridLabelFit } from "./gridLabelFit";
import { marksFit } from "./marksFit";
import { openFile } from "./openFile";
import { paletteFit } from "./paletteFit";
import { skipPhoneNotice } from "./phoneNotice";
import { readoutFit } from "./readoutFit";
import { resize } from "./resize";

const DESIGNER = ".molding-designer";
const WIDE_FONT = "monospace";

/** A letter page within its half-inch margins, in CSS pixels. */
const PRINTED_PAGE = { width: 7.5 * 96, height: 10 * 96 };

/** The space above the printed heading, in CSS pixels. */
const PRINTED_HEADING_SPACE = 0.25 * 96;

function name(page: Page): Locator {
  return page.locator(".profile-summary .title-text");
}

function cards(page: Page): Locator {
  return page.getByRole("region", { name: "Sequence" }).getByRole("article");
}

function cardTitles(page: Page): Locator {
  return cards(page).getByRole("heading", { level: 3 });
}

function selectedCard(page: Page): Locator {
  return page.locator('article[aria-current="true"]');
}

function panel(page: Page): Locator {
  return page.getByRole("region", { name: "Profile", exact: true });
}

function drawing(page: Page): Locator {
  return page.getByRole("img", { name: /^Molding profile: / });
}

test.beforeEach(async ({ page }) => {
  const errors: Array<string> = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await skipPhoneNotice(page);
  await page.goto("/");
  await expect(name(page)).toHaveText("FILLET and REVERSE OGEE with FILLET (FRF)");
  expect(errors).toEqual([]);
});

test("shows the starting profile with its cards and drawing", async ({ page }) => {
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  await expect(selectedCard(page).getByRole("heading", { level: 3 })).toHaveText("REVERSE OGEE R");
  await expect(drawing(page).locator("path.seg")).toHaveCount(3);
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

test("sets the slider readouts as fractions that keep their place", async ({ page }) => {
  const ogee = cards(page).nth(1);
  const width = ogee.getByLabel("Width");
  const readout = ogee.locator("output").first();
  const fits = [];
  for (const [value, text] of [
    ["0.0625", "1⁄16″"],
    ["0.1875", "3⁄16″"],
    ["2.9375", "2 15⁄16″"],
  ] as const) {
    await width.fill(value);
    await expect(readout).toHaveText(text);
    fits.push(await readoutFit(readout));
  }
  const [sixteenth, , widest] = fits;
  if (sixteenth === undefined || widest === undefined) {
    throw new Error("A readout wasn't measured.");
  }
  for (const fit of fits) {
    expect(fit.family).toBe(fit.labelFamily);
    expect(fit.wrapped).toBe(false);
    expect(fit.overflow).toBeLessThan(SUBPIXEL_PX);
    expect(fit.right).toBeCloseTo(sixteenth.right, 1);
    expect(fit.figures).toBe("normal");
    expect(fit.slider).toEqual(sixteenth.slider);
  }
  await resize(page, { width: NARROWEST_PHONE_PX, height: 900 });
  const phone = editor(page).locator("output").first();
  await expect(phone).toHaveText(widest.text);
  const narrow = await readoutFit(phone);
  expect(narrow.wrapped).toBe(false);
  expect(narrow.overflow).toBeLessThan(SUBPIXEL_PX);
});

test("keeps the labels of narrow elements apart and clear of the handles and ring", async ({
  page,
}) => {
  await page.getByLabel("Start from a code").fill("FQQF");
  await page.getByRole("button", { name: "Start" }).click();
  await panel(page)
    .getByRole("slider", { name: /^Scale/ })
    .fill("192");
  await cards(page).nth(1).getByRole("heading", { level: 3 }).click();
  await expect(drawing(page).locator("line.elead")).toHaveCount(4);
  const overlaps = await drawing(page).evaluate((svg) => {
    const boxes = (selector: string): Array<DOMRect> =>
      [...svg.querySelectorAll(selector)].flatMap((el) =>
        el instanceof SVGGraphicsElement ? [el.getBBox()] : [],
      );
    const meet = (a: DOMRect, b: DOMRect): boolean =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    const labels = [...boxes("text.elabel"), ...boxes("text.chord-label")];
    const marks = boxes(".handle, circle.cut-spot");
    return labels.flatMap((a, i) => [
      ...labels.filter((b, j) => j > i && meet(a, b)),
      ...marks.filter((m) => meet(a, m)),
    ]).length;
  });
  expect(overlaps).toBe(0);
});

async function expectLabelsInside(page: Page): Promise<void> {
  for (const code of ["FQVQF", "FQQQQQQQQF"]) {
    await page.getByLabel("Start from a code").fill(code);
    await page.getByRole("button", { name: "Start" }).click();
    await panel(page)
      .getByRole("slider", { name: /^Scale/ })
      .fill("64");
    if (code === "FQVQF") {
      await cards(page).first().getByRole("heading", { level: 3 }).click();
      await expect(drawing(page).locator("text.elabel.selected")).toHaveText("1 F");
    }
    await expect(drawing(page).locator("text.elabel")).toHaveCount(code.length);
    const outside = await drawing(page).evaluate((svg) => {
      if (!(svg instanceof SVGSVGElement)) throw new Error("The drawing isn't an SVG.");
      const view = svg.viewBox.baseVal;
      const shown = svg.getBoundingClientRect();
      const whole = shown.width === view.width && shown.height === view.height;
      return [...svg.querySelectorAll("text.elabel")].flatMap((el) => {
        if (!(el instanceof SVGTextElement)) return [];
        const b = el.getBBox();
        const half = el.getComputedTextLength() / 2;
        const x = Number(el.getAttribute("x"));
        const inside =
          x - half >= view.x &&
          x + half <= view.x + view.width &&
          b.y >= view.y &&
          b.y + b.height <= view.y + view.height;
        return whole && inside ? [] : [el.textContent];
      });
    });
    expect(outside).toEqual([]);
  }
}

test("keeps every label inside the drawing at the least scale", async ({ page }) => {
  await expectLabelsInside(page);
});

test("keeps every label inside the drawing at the least scale in a wider font", async ({
  page,
}) => {
  await page.addInitScript((family) => {
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = `:root { --sans: ${family}; }`;
      document.head.append(style);
    });
  }, WIDE_FONT);
  await page.goto("/");
  await expect(drawing(page).locator("text.elabel").first()).toHaveCSS("font-family", WIDE_FONT);
  await expectLabelsInside(page);
});

test("leaves the labels of elements with room where they were", async ({ page }) => {
  await panel(page)
    .getByRole("slider", { name: /^Scale/ })
    .fill("192");
  for (const k of [0, 1, 2]) {
    await cards(page).nth(k).getByRole("heading", { level: 3 }).click();
    await expect(selectedCard(page)).toHaveCount(1);
    await expect(drawing(page).locator("line.elead")).toHaveCount(0);
  }
  await page.getByLabel("Start from a code").fill("FRF");
  await page.getByRole("button", { name: "Start" }).click();
  await cards(page).first().getByRole("heading", { level: 3 }).click();
  await expect(drawing(page).locator("text.elabel.selected")).toHaveText("1 F");
  await expect(drawing(page).locator("line.elead")).toHaveCount(0);
});

test("keeps the selected element's label clear above its box and handles", async ({ page }) => {
  const scale = panel(page).getByRole("slider", { name: /^Scale/ });
  const cases = [
    { code: "FQQF", card: 1, text: "2 Q" },
    { code: "FRF", card: 1, text: "2 R" },
    { code: "FR", card: 0, text: "1 F" },
  ];
  for (const { code, card, text } of cases) {
    await page.getByLabel("Start from a code").fill(code);
    await page.getByRole("button", { name: "Start" }).click();
    if (code === "FR") {
      await cards(page).first().getByRole("slider", { name: "Below board face" }).fill("0.125");
      await expect(cards(page).first().locator("output").first()).toHaveText("1⁄8″");
    }
    await expect(cards(page)).toHaveCount(code.length);
    await cards(page).nth(card).getByRole("heading", { level: 3 }).click();
    await expect(cards(page).nth(card)).toHaveAttribute("aria-current", "true");
    for (const ppi of ["192", "64"]) {
      await scale.fill(ppi);
      await expect(drawing(page).locator("text.elabel.selected")).toHaveText(text);
      const gaps = await drawing(page).evaluate((svg) => {
        const label = svg.querySelector("text.elabel.selected");
        if (!(label instanceof SVGTextElement)) throw new Error("No selected label.");
        const b = label.getBBox();
        const baseline = Number(label.getAttribute("y"));
        return [...svg.querySelectorAll("rect.select-box, .handle")].flatMap((el) => {
          if (!(el instanceof SVGGraphicsElement)) return [];
          const m = el.getBBox();
          return [{ ink: m.y - baseline, box: m.y - (b.y + b.height) }];
        });
      });
      expect(gaps).toHaveLength(code === "FR" ? 3 : 5);
      for (const { ink, box } of gaps) {
        expect(ink).toBeGreaterThanOrEqual(5);
        expect(box).toBeGreaterThan(0);
      }
    }
  }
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

test("keeps the profile in this browser", async ({ page }) => {
  await page.getByRole("checkbox", { name: "Autosave" }).check();
  await page.getByRole("button", { name: "Bead B" }).click();
  await expect(page.getByRole("button", { name: "Rename FRBF" })).toBeVisible();
  await page.reload();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "BEAD B", "FILLET F"]);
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

test("prints only the full-size template", async ({ page }) => {
  await expect(panel(page).getByRole("button", { name: "Print template" })).toBeEnabled();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("region", { name: "Printable template" })).toBeVisible();
  await expect(panel(page)).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await expect(page).toHaveTitle("FRF_profile");
  const bar = await page.getByRole("img", { name: "Calibration bar, 2 inches" }).boundingBox();
  expect(bar?.width).toBeCloseTo(2.2 * 96, 0);
});

test("prints space above the heading and keeps the starting profile on one page", async ({
  page,
}) => {
  await page.setViewportSize(PRINTED_PAGE);
  await page.emulateMedia({ media: "print" });
  const template = page.getByRole("region", { name: "Printable template" });
  const sheet = await template.boundingBox();
  const heading = await template.getByRole("heading", { level: 1 }).boundingBox();
  if (sheet === null || heading === null) {
    throw new Error("Expected a printed template with a heading.");
  }
  expect(sheet.y).toBeCloseTo(0, 0);
  expect(heading.y).toBeCloseTo(PRINTED_HEADING_SPACE, 0);
  expect(sheet.y + sheet.height).toBeLessThanOrEqual(PRINTED_PAGE.height);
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

test("keeps the card controls mouse-sized with a mouse", async ({ page }) => {
  const card = cards(page).nth(1);
  const grip = await card.getByTitle("Drag to reorder").boundingBox();
  const remove = await card.getByRole("button", { name: "Remove" }).boundingBox();
  expect([grip?.width, grip?.height, remove?.height]).toEqual([24, 32, 36]);
  await expect(card.getByLabel("Width")).toHaveCSS("touch-action", "auto");
});

const NARROWEST_PHONE_PX = 320;
const SMALL_PHONE_PX = 375;
const LARGE_PHONE_PX = 412;
const FONTS = [undefined, "sans-serif", "serif", "monospace"] as const;
const SUBPIXEL_PX = 0.5;

test("moves the card buttons below the settings in a narrow window", async ({ page }) => {
  await resize(page, { width: NARROWEST_PHONE_PX, height: 900 });
  const fit = await cardFit(page);
  expect(fit.map((f) => f.name)).toEqual([
    "REVERSE OGEE R",
    "FILLET F",
    "REVERSE OGEE R",
    "FILLET F",
  ]);
  expect(fit.map((f) => f.buttons)).toEqual([true, false, false, false]);
  expect(fit[0]).toMatchObject({ overlaps: 0, beside: false, below: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("keeps the card names on one line in a small phone's window", async ({ page }) => {
  await resize(page, { width: SMALL_PHONE_PX, height: 900 });
  for (const f of await cardFit(page)) expect(f).toMatchObject({ overlaps: 0, wrapped: false });
});

test("keeps the drawing bar whole in a wide window", async ({ page }) => {
  await resize(page, { width: 601, height: 900 });
  await expect(panel(page).getByRole("button", { name: "Drawing settings" })).toHaveCount(0);
  await expect(panel(page).getByRole("slider", { name: /^Scale/ })).toBeVisible();
  await expect(panel(page).getByLabel("Show ends, chord and numbers")).toBeVisible();
  const sides = await panel(page)
    .getByRole("radio")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  expect(sides).toEqual([32, 32, 32]);
});

test("keeps the header and the profile tools in a wide window", async ({ page }) => {
  await resize(page, { width: 601, height: 900 });
  await expect(page.locator(".dtaw-toolbar-row")).toHaveCount(0);
  const header = page.locator(".dtaw-header");
  await expect(header.getByRole("button", { name: /^(Light|Dark) mode$/ })).toBeVisible();
  for (const label of ["Help", "About"]) {
    await expect(header.getByRole("button", { name: label })).toHaveCount(0);
  }
  await expect(header.getByRole("status")).toHaveText("Not saved");
  const tools = page.getByRole("region", { name: "Profile tools" });
  await expect(tools.getByRole("button", { name: "Undo" })).toBeVisible();
  await expect(tools.getByLabel("Start from a code")).toBeVisible();
  await expect(panel(page).getByRole("button", { name: "Print template" })).toBeVisible();
});

const WIDE_WIDTHS = [601, 620, 660, 700, 740, 800, 1280] as const;
const HEADER_WIDTHS = [NARROWEST_PHONE_PX, SMALL_PHONE_PX, LARGE_PHONE_PX, ...WIDE_WIDTHS] as const;
const HEADER_NAMES = ["Crown", "Crown cornice for the parlor", "Crown cornice for the parlor hall"];

async function headerHeights(
  page: Page,
  widths: ReadonlyArray<number>,
): Promise<Record<string, number>> {
  const heights: Record<string, number> = {};
  for (const width of widths) {
    await resize(page, { width, height: 900 });
    for (const family of FONTS) {
      await setFont(page, DESIGNER, family);
      heights[`${String(width)} px, ${family ?? "page"} font`] = await page
        .locator(".dtaw-header")
        .evaluate((header) => header.getBoundingClientRect().height);
    }
  }
  return heights;
}

/** Renames the untitled profile in the header, and gives the header's title once it is saved. */
async function renameUntitled(page: Page, profileName: string): Promise<Locator> {
  const title = page.locator(".dtaw-header-title");
  await title.getByRole("button", { name: "Rename Untitled" }).click();
  const field = title.getByRole("textbox", { name: "Profile name" });
  await field.fill(profileName);
  await field.press("Enter");
  await expect(title.getByRole("status")).toHaveText("Saved");
  return title;
}

for (const profileName of HEADER_NAMES) {
  test(`keeps the header's height as the save status changes for “${profileName}”`, async ({
    page,
  }) => {
    const title = await renameUntitled(page, profileName);
    const saved = await headerHeights(page, HEADER_WIDTHS);
    await resize(page, { width: 1280, height: 900 });
    await page.getByRole("button", { name: "Bead B" }).click();
    await expect(title.getByRole("img", { name: "Unsaved changes" })).toBeVisible();
    await expect(title.getByRole("status")).toHaveText("Not saved");
    expect(await headerHeights(page, HEADER_WIDTHS)).toEqual(saved);
  });

  test(`keeps the header's height while “${profileName}” is renamed in a wide window`, async ({
    page,
  }) => {
    const title = await renameUntitled(page, profileName);
    const closed = await headerHeights(page, WIDE_WIDTHS);
    await title.getByRole("button", { name: `Rename ${profileName}` }).click();
    const field = title.getByRole("textbox", { name: "Profile name" });
    await expect(field).toBeFocused();
    expect(await headerHeights(page, WIDE_WIDTHS)).toEqual(closed);
    await expect(field).toBeFocused();
  });
}

test("keeps the card buttons beside the name in a wide window", async ({ page }) => {
  for (const width of [601, 1280]) {
    await resize(page, { width, height: 900 });
    for (const f of await cardFit(page)) {
      expect({ width, ...f }).toMatchObject({ width, overlaps: 0, beside: true, below: false });
    }
  }
});

const PHONES = [
  { width: NARROWEST_PHONE_PX, height: 568 },
  { width: SMALL_PHONE_PX, height: 667 },
  { width: LARGE_PHONE_PX, height: 915 },
] as const;
const PINNED_SHARE = { least: 0.4, most: 0.45 } as const;
const SLIDERS = '.element-editor article input[type="range"]';
const TRIMMED_BAR_PX = 125;
const NAMED_ROW_PX = 360;
const TOUCH_TARGET_PX = 44;
const MARKS_ROW_PX = 24;
const RENAME_FIELD_PX = 80;
const SIDES = ["One-sided", "Two-sided"] as const;

function editor(page: Page): Locator {
  return page.locator(".element-editor");
}

/** Whether the first match of `selector` lies wholly in the window, below the pinned drawing, and isn't covered. */
async function inView(page: Page, selector: string): Promise<boolean> {
  const fit = await drawingFit(page);
  const box = await page.locator(selector).first().boundingBox();
  if (box === null) throw new Error(`There is no ${selector}.`);
  return (
    box.y >= fit.bottom &&
    box.y + box.height <= fit.windowHeight &&
    (await uncovered(page, selector, 0))
  );
}

for (const phone of PHONES) {
  test(`pins the drawing first on a ${phone.width} px phone held upright`, async ({ page }) => {
    await resize(page, phone);
    await page.reload();
    await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
    const fit = await drawingFit(page);
    expect(fit).toMatchObject({ first: true, pinned: true, width: phone.width });
    expect(fit.top).toBeGreaterThan(0);
    expect(fit.bottom).toBeLessThanOrEqual(phone.height);
    const share = (fit.bottom - fit.top) / phone.height;
    expect(share).toBeGreaterThanOrEqual(PINNED_SHARE.least);
    expect(share).toBeLessThanOrEqual(PINNED_SHARE.most);
    await page.evaluate(() => {
      scrollTo(0, document.documentElement.scrollHeight);
    });
    expect((await drawingFit(page)).top).toBe(0);
  });

  test(`trims the drawing bar on a ${phone.width} px phone in any font`, async ({ page }) => {
    await resize(page, phone);
    await expect(panel(page).getByRole("button", { name: "Print template" })).toHaveCount(0);
    const sides = await panel(page)
      .getByRole("radio")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(sides).toEqual([44, 44, 44]);
    const scale = panel(page).getByRole("slider", { name: /^Scale/ });
    await expect(scale).toBeHidden();
    const settings = panel(page).getByRole("button", { name: "Drawing settings" });
    for (const open of [false, true]) {
      if (open) {
        await settings.click();
        await expect(settings).toHaveAttribute("aria-expanded", "true");
        await expect(scale).toBeVisible();
      }
      for (const family of FONTS) {
        await setFont(page, DESIGNER, family);
        const fit = await barFit(page);
        const [side, tool] = [fit.sides[0] ?? Infinity, fit.tools[0] ?? Infinity];
        expect({ family, open, ...fit }).toMatchObject({
          family,
          open,
          sides: [side, side, side],
          tools: [tool],
          overflow: 0,
        });
        expect(side).toBeGreaterThanOrEqual(fit.headingBottom);
        expect(tool).toBeGreaterThanOrEqual(fit.sidesBottom);
        if (!open) expect(fit.height).toBeLessThanOrEqual(TRIMMED_BAR_PX);
        expect(fit.pageOverflow).toBe(0);
        const title = await name(page).evaluate((el) => {
          const code = el.querySelector(".code")?.getBoundingClientRect();
          return {
            lines: Math.round(el.getBoundingClientRect().height / (code?.height ?? Infinity)),
            codeShown: code !== undefined && code.right <= innerWidth,
          };
        });
        expect({ family, ...title }).toEqual({ family, lines: 1, codeShown: true });
      }
    }
    const lengths: Array<number | undefined> = [];
    for (const end of ["min", "max"]) {
      await scale.fill((await scale.getAttribute(end)) ?? "");
      lengths.push((await scale.boundingBox())?.width);
    }
    expect(lengths[1]).toBeCloseTo(lengths[0] ?? 0, 0);
  });

  test(`hides the ends, chord and numbers from under the drawing on a ${phone.width} px phone`, async ({
    page,
  }) => {
    await resize(page, phone);
    const box = panel(page).getByLabel("Show ends, chord and numbers");
    const label = drawing(page).locator("text.elabel");
    await expect(box).toBeChecked();
    const expectClear = async (above: string): Promise<void> => {
      for (const family of FONTS) {
        await setFont(page, DESIGNER, family);
        const fit = await marksFit(page, above);
        expect({ above, family, ...fit }).toMatchObject({
          above,
          family,
          uncovered: true,
          pageOverflow: 0,
        });
        expect(fit.added).toBeLessThanOrEqual(MARKS_ROW_PX);
        expect(fit.belowDrawing).toBeGreaterThanOrEqual(0);
        expect(fit.aboveNext).toBeGreaterThanOrEqual(0);
      }
    };
    await expectClear(".element-editor .choices button");
    await box.click();
    await expect(label).toHaveCount(0);
    await page.getByRole("button", { name: "Done" }).click();
    await expectClear(".element-editor .palette");
    await expect(box).not.toBeChecked();
    await panel(page).getByText("Show ends, chord and numbers").click();
    await expect(label).toHaveCount(3);
  });

  test(`fits the title row on a ${phone.width} px phone in any font`, async ({ page }) => {
    await resize(page, phone);
    await expect(page.getByRole("region", { name: "Profile tools" })).toHaveCount(0);
    const row = page.locator(".dtaw-toolbar-row");
    await expect(row.getByRole("button")).toHaveText(["Untitled", "Save", "Undo", "Redo", "Menu"]);
    for (const open of [false, true]) {
      if (open) {
        await row.getByRole("button", { name: "Rename Untitled" }).click();
        await expect(row.getByRole("textbox", { name: "Profile name" })).toBeFocused();
      }
      for (const family of FONTS) {
        await setFont(page, DESIGNER, family);
        const fit = await titleRowFit(page, ".drawing .bar");
        const buttons = fit.middles.slice(1);
        const middle = buttons[0] ?? Infinity;
        expect({ family, open, buttons }).toEqual({
          family,
          open,
          buttons: buttons.map(() => middle),
        });
        if (phone.width < NAMED_ROW_PX) expect(fit.nameBottom).toBeLessThanOrEqual(fit.buttonsTop);
        else expect(Math.abs((fit.middles[0] ?? Infinity) - middle)).toBeLessThanOrEqual(1);
        expect({ family, open, ...fit }).toMatchObject({ family, open, overflow: 0, overlap: 0 });
        expect(fit.narrowest).toBeGreaterThanOrEqual(TOUCH_TARGET_PX);
        expect(fit.lowest).toBeGreaterThanOrEqual(TOUCH_TARGET_PX);
        expect(fit.renameWidth).toBeGreaterThanOrEqual(open ? RENAME_FIELD_PX : TOUCH_TARGET_PX);
        expect(fit.renameHeight).toBeGreaterThanOrEqual(TOUCH_TARGET_PX);
        expect(fit.pageOverflow).toBe(0);
      }
    }
  });

  test(`keeps the drawing in view on a ${phone.width} px phone as each slider moves`, async ({
    page,
  }) => {
    await resize(page, phone);
    const choices = editor(page).locator(".choices button");
    await expect(choices).toHaveText(["01 F", "02 R", "03 F"]);
    for (const choice of await choices.all()) {
      await choice.click();
      const count = await page.locator(SLIDERS).count();
      expect(count).toBeGreaterThan(0);
      const down = Array.from({ length: count }, (_, k) => k);
      for (const k of [...down, ...[...down].reverse()]) {
        const slider = page.locator(SLIDERS).nth(k);
        const before = await slider.inputValue();
        await slider.focus();
        await slider.press(
          Number(before) > Number(await slider.getAttribute("min")) ? "ArrowLeft" : "ArrowRight",
        );
        await expect(slider).not.toHaveValue(before);
        const fit = await drawingFit(page);
        expect(fit.top).toBeGreaterThanOrEqual(0);
        expect(fit.bottom).toBeLessThanOrEqual(phone.height);
        expect({ k, uncovered: await uncovered(page, SLIDERS, k) }).toEqual({
          k,
          uncovered: true,
        });
      }
    }
  });

  for (const sides of SIDES) {
    test(`edits the element a tile adds on a ${phone.width} px phone, ${sides}`, async ({
      page,
    }) => {
      await resize(page, phone);
      await page.reload();
      await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
      await page.getByRole("radio", { name: sides }).click();
      await page.getByRole("button", { name: "Done" }).click();
      await expect(editor(page).getByRole("region", { name: "Elements" })).toBeVisible();
      await page.evaluate(() => {
        scrollTo(0, 0);
      });
      expect(await inView(page, ".palette-item")).toBe(true);
      const first = await page.locator(".palette-item").first().boundingBox();
      if (first === null) throw new Error("The palette isn't laid out.");
      await page.mouse.click(first.x + first.width / 2, first.y + first.height / 2);
      await expect(editor(page).getByRole("article")).toHaveAttribute("aria-label", /^04 /);
      await expect(editor(page).getByRole("button", { name: /^04 / }).first()).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(await page.evaluate(() => scrollY)).toBe(0);
      expect(await inView(page, SLIDERS)).toBe(true);
      await page.getByRole("button", { name: "Done" }).click();
      const last = page.locator(".palette-item").last();
      await last.scrollIntoViewIfNeeded();
      await last.click();
      await expect(editor(page).getByRole("article")).toHaveAttribute("aria-label", /^05 /);
      await expect.poll(() => inView(page, SLIDERS)).toBe(true);
      expect((await drawingFit(page)).pinned).toBe(true);
    });
  }
}

const ACTIONS = /^(Move toward|Duplicate$|Remove$)/;
const FOLDED_SCREENS = 2;

const FOUR_A_SIDE = {
  format: "molding-profile",
  version: 3,
  elements: [{ type: "fillet" }, { type: "ogee" }, { type: "bead" }, { type: "cove" }],
  right: {
    mirror: false,
    elements: [
      { type: "quirk" },
      { type: "ovolo" },
      { type: "fillet" },
      { type: "bead", width: 0.25, height: 0.25 },
    ],
  },
};

const EVERY_ELEMENT = {
  format: "molding-profile",
  version: 3,
  elements: [
    "bevel",
    "fillet",
    "quirk",
    "ovolo",
    "bead",
    "astragal",
    "cove",
    "flute",
    "scotia",
    "ogee",
    "reverseOgee",
    "beak",
    "gothicBead",
  ].map((type) => ({ type })),
  right: {
    mirror: false,
    center: { type: "astragal", innerFillet: true },
    elements: [{ type: "ogee" }],
  },
};

async function openProfile(
  page: Page,
  profile: object,
  size: { readonly width: number; readonly height: number },
): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "Open profile" });
  await page
    .getByRole("region", { name: "Profile tools" })
    .getByRole("button", { name: "Open", exact: true })
    .click();
  await dialog.getByLabel("Open file…").setInputFiles({
    name: "profile.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(profile)),
  });
  await expect(dialog).toBeHidden();
  await resize(page, size);
}

async function openFourASide(page: Page, width: number): Promise<void> {
  await openProfile(page, FOUR_A_SIDE, { width, height: 812 });
  await expect(cards(page)).toHaveCount(9);
}

for (const width of [NARROWEST_PHONE_PX, SMALL_PHONE_PX]) {
  test(`folds the sequence's cards to one row each on a ${width} px phone`, async ({ page }) => {
    await openFourASide(page, width);
    const sequence = page.getByRole("region", { name: "Sequence" });
    await expect(sequence.getByRole("button", { name: ACTIONS })).toHaveCount(0);
    await expect(editor(page).getByRole("button", { name: ACTIONS })).toHaveCount(4);
    const label = editor(page).locator(".param label").first();
    for (const family of FONTS) {
      const font = family ?? "the page's font";
      await setFont(page, DESIGNER, family);
      const rows = await page.locator(".sequence article.card").evaluateAll((cardsShown) =>
        cardsShown.map((el) => {
          const head = el.querySelector(".head")?.getBoundingClientRect();
          const brief = el.querySelector(".brief")?.getBoundingClientRect();
          const notes = el.querySelector(".brief-notes")?.getBoundingClientRect();
          return {
            name: el.getAttribute("aria-label"),
            selected: el.getAttribute("aria-current") === "true",
            height: el.getBoundingClientRect().height,
            oneRow: head !== undefined && brief !== undefined && brief.top < head.bottom,
            notesSpill:
              notes === undefined
                ? undefined
                : brief === undefined
                  ? Infinity
                  : Math.max(brief.left - notes.left, notes.right - brief.right, 0),
          };
        }),
      );
      for (const row of rows) {
        const where = `${row.name ?? "A card"} in ${font}`;
        expect(row.oneRow, where).toBe(true);
        if (row.notesSpill !== undefined) expect(row.notesSpill, where).toBeLessThan(SUBPIXEL_PX);
      }
      expect(rows.filter((r) => r.notesSpill !== undefined)).not.toHaveLength(0);
      expect(new Set(rows.filter((r) => !r.selected).map((r) => r.height)).size).toBe(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        font,
      ).toBe(0);
      const labelFamily = await label.evaluate((el) => getComputedStyle(el).fontFamily);
      for (const sizes of await sequence.locator(".brief-sizes").all()) {
        expect(
          await sizes.evaluate((el) => {
            const style = getComputedStyle(el);
            return { family: style.fontFamily, figures: style.fontVariantNumeric };
          }),
          font,
        ).toEqual({ family: labelFamily, figures: "normal" });
      }
    }
  });
}

test(`fits four elements a side in under two screens in a ${SMALL_PHONE_PX} px window with a mouse`, async ({
  page,
}) => {
  await openFourASide(page, SMALL_PHONE_PX);
  const tall = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  expect(tall).toBeLessThan(FOLDED_SCREENS);
});

for (const phone of PHONES) {
  test(`fits every element's editor on a ${phone.width} px phone in any font`, async ({ page }) => {
    await openProfile(page, EVERY_ELEMENT, phone);
    const choices = editor(page).locator(".choices button");
    await expect(choices).toHaveCount(EVERY_ELEMENT.elements.length + 2);
    for (const choice of await choices.all()) {
      await choice.click();
      const element = await choice.textContent();
      await expect(editor(page).getByRole("article")).toBeVisible();
      for (const family of FONTS) {
        await setFont(page, DESIGNER, family);
        expect({ element, family, ...(await editorFit(page)) }).toEqual({
          element,
          family,
          overflow: 0,
          pageOverflow: 0,
        });
      }
    }
  });
}

test("keeps the drawing below the palette, unpinned, in a wide window", async ({ page }) => {
  for (const size of [
    { width: 601, height: 900 },
    { width: 1280, height: 800 },
    { width: 1280, height: 500 },
  ]) {
    await resize(page, size);
    expect({ size, fit: await drawingFit(page) }).toMatchObject({
      size,
      fit: { first: false, pinned: false },
    });
  }
});

const WIDE_SCREEN = 2560;

for (const family of FONTS) {
  const font = family ?? "the page's";
  test(`shows every palette name in full in narrow windows in ${font} font`, async ({ page }) => {
    await page.keyboard.press("Escape");
    await setFont(page, DESIGNER, family);
    for (const width of [320, 390, 768, 1024]) {
      await resize(page, { width, height: 900 });
      const fit = await paletteFit(page);
      expect({ width, clipped: fit.clipped, overflow: fit.overflow }).toEqual({
        width,
        clipped: [],
        overflow: 0,
      });
      expect(fit.rows).toBeGreaterThan(1);
    }
  });

  test(`keeps every palette name on one line on desktops in ${font} font`, async ({ page }) => {
    await setFont(page, DESIGNER, family);
    for (const width of [768, 1024, 1440, 1920]) {
      await resize(page, { width, height: 900 });
      expect({ width, wrapped: (await paletteFit(page)).wrapped }).toEqual({
        width,
        wrapped: [],
      });
    }
  });

  test(`fits the whole palette in one row on a wide screen in ${font} font`, async ({ page }) => {
    await setFont(page, DESIGNER, family);
    await resize(page, { width: WIDE_SCREEN, height: 1440 });
    const { rowWidth } = await paletteFit(page);
    expect(rowWidth).toBeLessThanOrEqual(WIDE_SCREEN);
    await resize(page, { width: rowWidth, height: 1440 });
    expect(await paletteFit(page)).toMatchObject({
      clipped: [],
      overflow: 0,
      rows: 1,
      wrapped: [],
    });
    await resize(page, { width: rowWidth - 2, height: 1440 });
    expect((await paletteFit(page)).rows).toBe(2);
  });
}

test("shows the palette grips with a mouse", async ({ page }) => {
  await expect(page.locator(".palette-item .grip-icon")).toHaveCount(13);
  for (const grip of await page.locator(".palette-item .grip-icon").all()) {
    await expect(grip).toBeVisible();
  }
});

test("starts a phone-sized window at a scale that fits the whole profile", async ({ page }) => {
  await expect(panel(page).getByText("192 px/in")).toBeVisible();
  await resize(page, { width: 412, height: 900 });
  await page.reload();
  await expect(name(page)).toHaveText("FILLET and REVERSE OGEE with FILLET (FRF)");
  await panel(page).getByRole("button", { name: "Drawing settings" }).click();
  const fit = await page.locator(".canvas").evaluate((canvas) => ({
    room: canvas.clientWidth,
    drawn: canvas.querySelector("svg")?.getBoundingClientRect().width ?? Infinity,
  }));
  expect(fit.drawn).toBeLessThanOrEqual(fit.room);
  const scale = Number(
    (
      await panel(page)
        .getByText(/ px\/in$/)
        .textContent()
    )?.split(" ")[0],
  );
  expect(scale).toBeLessThan(192);
  expect(scale).toBeGreaterThanOrEqual(64);
  expect(scale % 16).toBe(0);
});

/** Waits until the page has drawn twice, so it has followed a change of the window's size. */
async function twoFrames(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
}

const LABEL_FONTS = [undefined, "system-ui", '"Segoe UI"', "sans-serif", "Roboto"] as const;
const LABEL_WINDOWS = [
  { width: NARROWEST_PHONE_PX, height: 568 },
  { width: SMALL_PHONE_PX, height: 667 },
  { width: 390, height: 844 },
  { width: LARGE_PHONE_PX, height: 915 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
  { width: 1770, height: 1037 },
] as const;
const FILLETS = [{ type: "fillet", step: -0.0625 }];
const LABELLED_PROFILES = [
  { shape: "one-sided", file: { elements: FILLETS }, last: "2 1⁄2″", down: "1″" },
  {
    shape: "two-sided",
    file: {
      elements: FILLETS,
      right: { center: { type: "bead", width: 2.5, height: 1.125 }, elements: FILLETS },
    },
    last: "3 1⁄2″",
    down: "1 1⁄2″",
  },
  {
    shape: "wide and deep",
    file: { elements: [{ type: "bevel", width: 9.75, rise: 10 }] },
    last: "10 1⁄2″",
    down: "10 1⁄2″",
  },
] as const;

for (const { shape, file, last, down } of LABELLED_PROFILES) {
  test(`shows every number along a ${shape} drawing whole at any scale and width`, async ({
    page,
  }) => {
    test.slow();
    await openFile(
      page,
      "labels.json",
      JSON.stringify({ format: "molding-profile", version: 3, ...file }),
    );
    const { labels } = await gridLabelFit(page);
    expect(labels).toEqual(expect.arrayContaining([last, down]));
    const scale = panel(page).getByRole("slider", { name: /^Scale/, includeHidden: true });
    const expectWhole = async (at: string): Promise<void> => {
      for (const family of LABEL_FONTS) {
        await setFont(page, DESIGNER, family);
        const fit = await gridLabelFit(page);
        expect({ at, family, cut: fit.cut }).toEqual({ at, family, cut: [] });
      }
    };
    for (const size of LABEL_WINDOWS) {
      await resize(page, size);
      await twoFrames(page);
      await expectWhole(`${size.width} px`);
      if (Number(await scale.inputValue()) > 64) {
        await setFont(page, DESIGNER, undefined);
        expect((await gridLabelFit(page)).drawingOverflow).toBeLessThanOrEqual(0);
      }
    }
    for (const ppi of ["64", "80", "192", "384"]) {
      await scale.fill(ppi);
      await expect(scale).toHaveValue(ppi);
      await expectWhole(`${ppi} px/in`);
    }
  });
}

const BAR_ROW_PX = 40;
const SITE_LINKS_PX = 40;

/** Loads the page again in a window of `size`, under a row of links as another site adds. */
async function openUnderLinks(
  page: Page,
  size: { readonly width: number; readonly height: number },
): Promise<void> {
  await page.addInitScript((height) => {
    document.addEventListener("DOMContentLoaded", () => {
      const links = document.createElement("nav");
      links.style.height = `${String(height)}px`;
      document.body.prepend(links);
    });
  }, SITE_LINKS_PX);
  await resize(page, size);
  await page.reload();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
}

/** The Scale slider's value, also where a phone's screen keeps the slider behind its button. */
async function scaleShown(page: Page): Promise<number> {
  return Number(
    await panel(page)
      .getByRole("slider", { name: /^Scale/, includeHidden: true })
      .inputValue(),
  );
}

test("starts the profile larger in a large window, whole without scrolling", async ({ page }) => {
  await openUnderLinks(page, { width: 1770, height: 1037 });
  expect(await scaleShown(page)).toBeGreaterThanOrEqual(288);
  const fit = await drawingFit(page);
  expect(fit.bottom).toBeLessThanOrEqual(fit.windowHeight);
  const scrolls = await page
    .locator(".canvas")
    .evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
  expect(scrolls).toEqual([0, 0]);
});

test("keeps the drawing bar on one row in a laptop's window in any font", async ({ page }) => {
  await openUnderLinks(page, { width: 1440, height: 900 });
  expect(await scaleShown(page)).toBeGreaterThanOrEqual(192);
  for (const family of FONTS) {
    await setFont(page, DESIGNER, family);
    const fit = await barFit(page);
    expect(fit.height, family).toBeLessThan(BAR_ROW_PX);
    expect(fit.overflow, family).toBe(0);
  }
});

test("shows the drawing's heading whole where the bar has room", async ({ page }) => {
  await openUnderLinks(page, { width: 1770, height: 1037 });
  for (const family of FONTS) {
    await setFont(page, DESIGNER, family);
    const fit = await barFit(page);
    expect(fit.height, family).toBeLessThan(BAR_ROW_PX);
    expect(fit.headingCut, family).toBe(0);
  }
});

test("refits the profile as the window changes size until the scale is set", async ({ page }) => {
  await openUnderLinks(page, { width: 1440, height: 900 });
  const first = await scaleShown(page);
  await resize(page, { width: 1770, height: 1037 });
  await expect.poll(() => scaleShown(page)).toBeGreaterThan(first);
  await resize(page, { width: 412, height: 900 });
  await expect.poll(() => scaleShown(page)).toBeLessThan(192);
  await resize(page, { width: 1440, height: 900 });
  await expect.poll(() => scaleShown(page)).toBe(first);
  await panel(page)
    .getByRole("slider", { name: /^Scale/ })
    .fill("128");
  await resize(page, { width: 1770, height: 1037 });
  await twoFrames(page);
  expect(await scaleShown(page)).toBe(128);
});

test("keeps the scale while the window changes in the middle of a drag", async ({ page }) => {
  await openUnderLinks(page, { width: 1440, height: 900 });
  const first = await scaleShown(page);
  const handle = await page.locator("rect.handle-right").boundingBox();
  if (handle === null) throw new Error("The handle isn't laid out.");
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + first / 8, y, { steps: 4 });
  await resize(page, { width: 1770, height: 1037 });
  await page.mouse.move(x + first / 4, y, { steps: 4 });
  await expect(cards(page).nth(1).locator("output").first()).toHaveText("1″");
  expect(await scaleShown(page)).toBe(first);
  await page.mouse.up();
  await expect.poll(() => scaleShown(page)).toBeGreaterThan(first);
  await expect(cards(page).nth(1).locator("output").first()).toHaveText("1″");
});
