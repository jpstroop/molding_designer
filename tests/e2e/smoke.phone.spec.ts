import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { setFont } from "dtaw-common/testing";
import { titleRowFit } from "dtaw-common/testing";
import { barFit } from "./barFit";
import { drawingFit } from "./drawingFit";
import { uncovered } from "./drawingFit";
import { editorFit } from "./editorFit";
import { marksFit } from "./marksFit";
import { resize } from "./resize";
import { cards } from "../support/designerPage";
import { cardTitles } from "../support/designerPage";
import { DESIGNER } from "../support/designerPage";
import { drawing } from "../support/designerPage";
import { editor } from "../support/designerPage";
import { name } from "../support/designerPage";
import { openDesigner } from "../support/designerPage";
import { panel } from "../support/designerPage";
import { FONTS } from "../support/layoutCases";
import { LARGE_PHONE_PX } from "../support/layoutCases";
import { NARROWEST_PHONE_PX } from "../support/layoutCases";
import { SMALL_PHONE_PX } from "../support/layoutCases";
import { SUBPIXEL_PX } from "../support/layoutCases";

test.beforeEach(async ({ page }) => {
  await openDesigner(page);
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
