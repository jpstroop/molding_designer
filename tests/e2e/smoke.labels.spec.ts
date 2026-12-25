import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { setFont } from "dtaw-common/testing";
import { gridLabelFit } from "./gridLabelFit";
import { openFile } from "./openFile";
import { resize } from "./resize";
import { cards } from "../support/designerPage";
import { DESIGNER } from "../support/designerPage";
import { drawing } from "../support/designerPage";
import { openDesigner } from "../support/designerPage";
import { panel } from "../support/designerPage";
import { selectedCard } from "../support/designerPage";
import { LARGE_PHONE_PX } from "../support/layoutCases";
import { NARROWEST_PHONE_PX } from "../support/layoutCases";
import { SMALL_PHONE_PX } from "../support/layoutCases";
import { twoFrames } from "../support/twoFrames";

const WIDE_FONT = "monospace";

test.beforeEach(async ({ page }) => {
  await openDesigner(page);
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
