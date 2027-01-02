import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import type { InkRow } from "./ink";
import type { InkRun } from "./ink";
import { inkRows } from "./ink";
import { PX_PER_IN } from "./ink";
import { openFile } from "./openFile";
import { skipPhoneNotice } from "./phoneNotice";

/** Pictures are taken at this many device pixels to a CSS pixel, to show a tick's thickness. */
const PICTURE_SCALE = 4;

/** One device pixel of a picture, in inches. */
const PIXEL_IN = 1 / (PX_PER_IN * PICTURE_SCALE);

/** The calibration bar's length and the distance between its ticks, in inches. */
const BAR = { length: 2, tickEvery: 0.25 } as const;

/** The starting profile's width on and depth down, in inches, as its elements' sizes give them. */
const PROFILE = { width: 1.125, depth: 0.6875 } as const;

/** How far a drawn size can be off, in inches: paths are drawn to a hundredth of an inch. */
const PATH_ROUNDING = 0.006;

/** A letter sheet within its half-inch margins, in CSS pixels. */
const SHEET = { width: 7.5 * PX_PER_IN, height: 10 * PX_PER_IN } as const;

/** A window wide enough for the full set of file actions. */
const DESKTOP = { width: 1280, height: 900 } as const;

test.use({
  viewport: SHEET,
  deviceScaleFactor: PICTURE_SCALE,
});

test.beforeEach(async ({ page }) => {
  await skipPhoneNotice(page);
  await page.goto("/");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("region", { name: "Printable template" })).toBeVisible();
});

/** The left and right ends of the ink on `rows`. */
function extent(rows: ReadonlyArray<InkRow>): InkRun {
  const runs = rows.flatMap((row) => row.runs);
  return {
    from: Math.min(...runs.map((run) => run.from)),
    to: Math.max(...runs.map((run) => run.to)),
  };
}

/** The rows split wherever a blank row parts them. */
function bands(rows: ReadonlyArray<InkRow>): ReadonlyArray<ReadonlyArray<InkRow>> {
  const starts = rows.flatMap((row, i) => {
    const above = rows[i - 1];
    return above === undefined || row.y - above.y > 1.5 * PIXEL_IN ? [i] : [];
  });
  return starts.map((start, k) => rows.slice(start, starts[k + 1]));
}

/** The profile's outline as drawn on the page: its size in inches, and which way up it is. */
interface Drawn {
  readonly width: number;
  readonly depth: number;
  readonly sideways: boolean;
}

/** Measures the profile's outline along its own width and depth, however it is turned. */
function drawnSize(figure: Locator): Promise<Drawn> {
  return figure.locator(".t-profile").evaluate((path, pxPerIn) => {
    if (!(path instanceof SVGPathElement)) throw new Error("The profile isn't a path.");
    const toPage = path.getScreenCTM();
    if (toPage === null) throw new Error("The profile isn't laid out.");
    const { x, y, width, height } = path.getBBox();
    const corner = new DOMPoint(x, y).matrixTransform(toPage);
    const across = new DOMPoint(x + width, y).matrixTransform(toPage);
    const down = new DOMPoint(x, y + height).matrixTransform(toPage);
    return {
      width: Math.hypot(across.x - corner.x, across.y - corner.y) / pxPerIn,
      depth: Math.hypot(down.x - corner.x, down.y - corner.y) / pxPerIn,
      sideways: Math.abs(across.y - corner.y) > Math.abs(across.x - corner.x),
    };
  }, PX_PER_IN);
}

function calibrationBar(page: Page): Locator {
  return page.getByRole("img", { name: "Calibration bar, 2 inches" });
}

test("prints a calibration bar whose ink spans exactly 2 inches", async ({ page }) => {
  const rows = await inkRows(calibrationBar(page));
  const firstTicks = rows.findIndex((row) => row.runs.length > 1);
  expect(firstTicks).toBeGreaterThan(0);
  const bar = extent(rows.slice(0, firstTicks));
  expect(Math.abs(bar.to - bar.from - BAR.length)).toBeLessThanOrEqual(1.01 * PIXEL_IN);
  expect(extent(rows)).toEqual(bar);
});

test("prints the calibration bar's quarter-inch ticks and its labels clear of them", async ({
  page,
}) => {
  const rows = await inkRows(calibrationBar(page));
  const parts = bands(rows);
  expect(parts).toHaveLength(2);
  const [scale = [], labels = []] = parts;
  const { from } = extent(rows);
  const tickRows = scale.filter((row) => row.runs.length > 1);
  const quarters = tickRows.filter((row) => row.runs.length === 9);
  const inches = tickRows.filter((row) => row.runs.length === 3);
  expect(quarters.length * PIXEL_IN).toBeGreaterThan(0.05);
  expect(inches.length * PIXEL_IN).toBeGreaterThan(0.05);
  for (const [i, tick] of (quarters[0]?.runs ?? []).entries()) {
    expect(Math.abs((tick.from + tick.to) / 2 - from - i * BAR.tickEvery)).toBeLessThan(0.01);
  }
  expect(labels.length * PIXEL_IN).toBeGreaterThan(0.06);
  const starts = labels.flatMap((row) => row.runs).map((run) => run.from - from);
  expect(new Set(starts.map((x) => Math.floor(x / 0.4)))).toEqual(new Set([0, 2, 4]));
});

for (const figure of ["Full-size profile", "Mirror image"]) {
  test(`prints the ${figure.toLowerCase()} at true size`, async ({ page }) => {
    const drawing = page.getByRole("img", { name: new RegExp(`^${figure}: `) });
    const labels = await drawing.locator(".t-label").allTextContents();
    expect(labels.join(" ")).toBe("1 1⁄8″ on 11⁄16″ down");
    const { width, depth } = await drawnSize(drawing);
    expect(Math.abs(width - PROFILE.width)).toBeLessThan(PATH_ROUNDING);
    expect(Math.abs(depth - PROFILE.depth)).toBeLessThan(PATH_ROUNDING);
  });
}

/** An element, or a profile's right side, as a profile file holds it. */
type FileElement = Readonly<Record<string, string | number | boolean>>;
interface FileSide {
  readonly elements: ReadonlyArray<FileElement>;
  readonly center: FileElement;
}

/** Opens a profile of `elements` and shows it as it prints. */
async function printProfile(
  page: Page,
  elements: ReadonlyArray<FileElement>,
  right?: FileSide,
): Promise<void> {
  await page.emulateMedia({ media: "screen" });
  await page.setViewportSize(DESKTOP);
  await openFile(
    page,
    "limit.json",
    JSON.stringify({ format: "molding-profile", version: 3, elements, right }),
  );
  await expect(page.getByRole("button", { name: "Rename limit" })).toBeVisible();
  await page.setViewportSize(SHEET);
  await page.emulateMedia({ media: "print" });
}

/** How wide the page's contents are laid out, in CSS pixels. */
function contentWidth(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth);
}

/**
 * Single fillets at each limit of the sheet. The drawing is 2.05″ wider than the fillet and 1.3″
 * taller than its depth, with its labels, and a sideways one needs 0.2″ more for its caption.
 */
const FITS = [
  { fits: "just upright", width: 5.45, depth: 0.25, sideways: false, scale: 1 },
  { fits: "upright over several sheets", width: 3, depth: 12, sideways: false, scale: 1 },
  { fits: "just too wide for upright", width: 5.46, depth: 0.25, sideways: true, scale: 1 },
  { fits: "just sideways", width: 7.95, depth: 0.25, sideways: true, scale: 1 },
  { fits: "just sideways, and as tall as fits", width: 7.95, depth: 6, sideways: true, scale: 1 },
  { fits: "just too wide", width: 7.96, depth: 0.25, sideways: true, scale: 10 / 10.01 },
  {
    fits: "just too tall for sideways",
    width: 7.95,
    depth: 6.01,
    sideways: true,
    scale: 7.05 / 7.31,
  },
  { fits: "far too wide", width: 17.95, depth: 0.25, sideways: true, scale: 0.5 },
  { fits: "too wide and tall", width: 9, depth: 12, sideways: false, scale: 7.5 / 11.05 },
] as const;

for (const { fits, width, depth, sideways, scale } of FITS) {
  test(`prints a drawing that fits ${fits} at ${scale === 1 ? "full size" : "a smaller size, saying so"}`, async ({
    page,
  }) => {
    await printProfile(page, [{ type: "fillet", width, step: -depth }]);

    const template = page.getByRole("region", { name: "Printable template" });
    const drawings = template.getByRole("img", { name: /^(Full-size profile|Profile|Mirror)/ });
    await expect(drawings).toHaveCount(2);
    for (const drawing of await drawings.all()) {
      const drawn = await drawnSize(drawing);
      expect(drawn.sideways).toBe(sideways);
      expect(Math.abs(drawn.width - width * scale)).toBeLessThan(PATH_ROUNDING);
      expect(Math.abs(drawn.depth - depth * scale)).toBeLessThan(PATH_ROUNDING);
    }

    const shrunk = scale < 1;
    await expect(template.getByText(/not to scale/i)).toHaveCount(shrunk ? 3 : 0);
    await expect(calibrationBar(page)).toHaveCount(shrunk ? 0 : 1);
    await expect(template.getByText(/Full size/)).toHaveCount(shrunk ? 0 : 1);

    const boxes = template.locator(".figure-box");
    await expect(boxes).toHaveCount(sideways || shrunk ? 2 : 0);
    for (const box of await boxes.all()) {
      await expect(box).toHaveCSS("break-inside", "avoid");
      const outer = await box.boundingBox();
      if (outer === null) throw new Error("The drawing isn't laid out.");
      expect(outer.height).toBeLessThanOrEqual(SHEET.height + 0.1);
      for (const part of await box.locator("figure > *").all()) {
        const inner = await part.boundingBox();
        if (inner === null) throw new Error("Part of the drawing isn't laid out.");
        expect(inner.x).toBeGreaterThanOrEqual(outer.x - 0.1);
        expect(inner.y).toBeGreaterThanOrEqual(outer.y - 0.1);
        expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + 0.1);
        expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height + 0.1);
      }
    }
    expect(await contentWidth(page)).toBeLessThanOrEqual(SHEET.width);
  });
}

test("wraps a code too long for one line instead of widening the page", async ({ page }) => {
  const elements = Array.from({ length: 120 }, () => ({
    type: "fillet",
    width: 0.02,
    step: -0.02,
  }));
  await printProfile(page, elements);
  await expect(page.locator(".print-template .codes")).toHaveText(/[A-Za-z]{100}/);
  expect(await contentWidth(page)).toBeLessThanOrEqual(SHEET.width);
});

/** The line spacing of the designer by itself, and of a site it is embedded in. */
const LINE_SPACINGS = ["normal", "1.55"] as const;

/** How far past its text a browser rounds the box of a small label, in CSS pixels. */
const LABEL_BOX_ROUNDING = 2;

/** Profiles whose overall sizes and distances take the longest fractions. */
const THIRTY_SECONDS = [
  {
    prints: "an upright profile",
    elements: [{ type: "fillet", width: 2.72, step: -3.72 }],
    right: undefined,
    sizes: ["≈2 23⁄32″ on", "≈3 23⁄32″ down"],
  },
  {
    prints: "a sideways profile",
    elements: [{ type: "fillet", width: 6.73, step: -3.72 }],
    right: undefined,
    sizes: ["≈6 23⁄32″ on", "≈3 23⁄32″ down"],
  },
  {
    prints: "a two-sided profile",
    elements: [
      { type: "fillet", width: 1.28125, step: -1.28125 },
      { type: "fillet", width: 0.25, step: -0.0625 },
    ],
    right: {
      elements: [{ type: "fillet", width: 1.25, step: 0 }],
      center: { type: "fillet", width: 0.25 },
    },
    sizes: ["3 1⁄32″ wide", "1 11⁄32″ deep"],
  },
] as const;

for (const { prints, elements, right, sizes } of THIRTY_SECONDS) {
  test(`gives the sizes of ${prints} to a thirty-second inside its drawings`, async ({ page }) => {
    await printProfile(page, elements, right);
    const template = page.getByRole("region", { name: "Printable template" });
    await expect(template.locator(".codes + p")).toContainText(sizes.join(" × "));
    const drawings = await template.locator(".template-profile").all();
    expect(drawings).toHaveLength(2);
    for (const drawing of drawings) {
      const labels = drawing.locator(".t-label");
      expect((await labels.allTextContents()).join(" ")).toBe(sizes.join(" "));
      const outer = await drawing.boundingBox();
      if (outer === null) throw new Error("The drawing isn't laid out.");
      for (const label of await labels.all()) {
        const box = await label.boundingBox();
        if (box === null) throw new Error("The label isn't laid out.");
        expect(box.x).toBeGreaterThanOrEqual(outer.x - LABEL_BOX_ROUNDING);
        expect(box.y).toBeGreaterThanOrEqual(outer.y);
        expect(box.x + box.width).toBeLessThanOrEqual(outer.x + outer.width + LABEL_BOX_ROUNDING);
        expect(box.y + box.height).toBeLessThanOrEqual(outer.y + outer.height);
      }
    }
    expect(await contentWidth(page)).toBeLessThanOrEqual(SHEET.width);
  });
}

/** How many sheets the page prints on. */
async function sheetCount(page: Page): Promise<number> {
  const pdf = await page.pdf({ preferCSSPageSize: true });
  return pdf.toString("latin1").match(/\/Type \/Page\b/g)?.length ?? 0;
}

/** Sheets the page takes with its table moved to the other side of its drawings. */
async function sheetsOtherwise(page: Page): Promise<number> {
  await page.evaluate(() => {
    const part = (selector: string): Element => {
      const found = document.querySelector(`.print-template ${selector}`);
      if (found === null) throw new Error(`The template has no ${selector}.`);
      return found;
    };
    const drawings = part(".figures");
    const table = part(".template-elements");
    const note = part(".foot");
    if (drawings.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING) {
      drawings.before(note, table);
    } else {
      drawings.after(table, note);
    }
  });
  return sheetCount(page);
}

/** `count` equal fillets with `cited` of them in the name, which then fits on a line in any font. */
function equalFillets(
  count: number,
  width: number,
  depth: number,
  cited: number,
): ReadonlyArray<FileElement> {
  const element = { type: "fillet", width: width / count, step: -depth / count };
  return Array.from({ length: count }, (_, k) =>
    k < cited ? element : { ...element, cite: false },
  );
}

/**
 * Profiles of equal fillets, what shares the first sheet with the heading, and the sheets each
 * takes. Only a profile that takes two with the table first has its drawings side by side.
 */
const SHEETS: ReadonlyArray<{
  readonly prints: string;
  readonly count: number;
  readonly cited?: number;
  readonly width: number;
  readonly depth: number;
  readonly under: "drawing" | "table";
  readonly sheets: number;
}> = [
  { prints: "a small profile", count: 3, width: 1, depth: 0.5, under: "drawing", sheets: 1 },
  { prints: "a long, deep profile", count: 24, width: 5, depth: 3, under: "table", sheets: 2 },
  { prints: "a wide profile", count: 3, width: 6, depth: 1, under: "table", sheets: 2 },
  { prints: "a long, wide profile", count: 12, width: 6, depth: 1, under: "table", sheets: 2 },
  { prints: "a shrunk profile", count: 7, width: 10, depth: 1, under: "table", sheets: 2 },
  { prints: "a wide, deep profile", count: 5, width: 6, depth: 3, under: "drawing", sheets: 2 },
  {
    prints: "a deep one, long-named",
    count: 8,
    cited: 8,
    width: 5.5,
    depth: 3,
    under: "drawing",
    sheets: 2,
  },
  { prints: "a wider, deep profile", count: 3, width: 6.5, depth: 3, under: "table", sheets: 3 },
  { prints: "a single wide fillet", count: 1, width: 7, depth: 3, under: "table", sheets: 3 },
  { prints: "a long, wide, deep profile", count: 7, width: 6, depth: 3, under: "table", sheets: 3 },
  { prints: "a shrunk, deep profile", count: 7, width: 10, depth: 6, under: "table", sheets: 3 },
];

/** Where the part of the template under its heading ends, down from the top of the first sheet. */
async function firstPartEnd(page: Page, under: "drawing" | "table"): Promise<number> {
  const template = page.getByRole("region", { name: "Printable template" });
  const part =
    under === "table"
      ? template.getByRole("table")
      : template.getByRole("img", { name: /^(Full-size profile|Profile)/ });
  const sheet = await template.boundingBox();
  const box = await part.boundingBox();
  if (sheet === null || box === null) throw new Error("The template isn't laid out.");
  return box.y + box.height - sheet.y;
}

for (const { prints, count, cited = 2, width, depth, under, sheets } of SHEETS) {
  const fitted = width > 5.45;
  const paired = fitted && sheets === 2 && under === "table";
  test(`prints ${prints} on as few sheets as it fits`, async ({ page, browserName }) => {
    await printProfile(page, equalFillets(count, width, depth, cited));
    const boxes = page.locator(".paired > .figure-box");
    await expect(boxes).toHaveCount(paired ? 2 : 0);
    if (paired) {
      const first = await boxes.nth(0).boundingBox();
      const second = await boxes.nth(1).boundingBox();
      if (first === null || second === null) throw new Error("The drawings aren't laid out.");
      expect(second.y).toBe(first.y);
      expect(second.x).toBeGreaterThan(first.x + first.width);
      expect(second.x + second.width).toBeLessThanOrEqual(SHEET.width);
    }
    for (const spacing of LINE_SPACINGS) {
      await page.addStyleTag({ content: `body { line-height: ${spacing}; }` });
      expect(await firstPartEnd(page, under)).toBeLessThanOrEqual(SHEET.height);
      if (browserName === "chromium") expect(await sheetCount(page)).toBe(sheets);
    }
  });
}

/** Elements with the table's longest labels and sizes, each with curves of its own. */
const LONG_ROWS = [
  {
    type: "scotia",
    modifier: "back",
    width: 0.9,
    depth: 0.27,
    innerRise: 0.3,
    sweep: 70,
    step: -0.0625,
  },
  { type: "reverseOgee", modifier: "back", width: 0.5, rise: 0.5, step: -0.0625 },
  { type: "beak", width: 0.5, height: 0.375, step: -0.0625 },
  { type: "scotia", width: 0.625, depth: 0.1875, innerRise: 0.25, step: -0.0625 },
] as const;

const RIGHT_SIDE: FileSide = { elements: LONG_ROWS, center: { type: "bead" } };

/** Profiles whose table has the longest rows. */
const CROWDED = [
  { prints: "a crowded profile", fillet: 0.0625, repeats: 2, right: undefined, sideways: false },
  {
    prints: "a crowded profile off the sixteenths",
    fillet: 0.03125,
    repeats: 2,
    right: undefined,
    sideways: false,
  },
  {
    prints: "a crowded, sideways profile",
    fillet: 4,
    repeats: 1,
    right: undefined,
    sideways: true,
  },
  {
    prints: "a crowded, two-sided profile",
    fillet: 0.0625,
    repeats: 1,
    right: RIGHT_SIDE,
    sideways: false,
  },
] as const;

for (const { prints, fillet, repeats, right, sideways } of CROWDED) {
  const copies = right === undefined ? repeats : 2 * repeats;
  test(`prints ${prints} with its radii and distances, on as few sheets as it fits`, async ({
    page,
    browserName,
  }) => {
    await printProfile(
      page,
      [
        { type: "fillet", width: fillet, step: -0.0625 },
        ...Array.from({ length: repeats }, () => LONG_ROWS).flat(),
      ],
      right,
    );
    const table = page.getByRole("region", { name: "Printable template" }).getByRole("table");
    await expect(table.getByText(/ · Radius 1⁄4″ · /)).toHaveCount(copies);
    await expect(table.getByText(/ · Inner end radius 7⁄16″, other radius 3⁄16″ · /)).toHaveCount(
      copies,
    );
    await expect(table.getByText(/ · Convex radius ≈7⁄16″, concave elliptical · /)).toHaveCount(
      copies,
    );
    await expect(table.getByRole("cell", { name: "5⁄8″ to 0″", exact: true })).toHaveCount(1);
    await expect(page.locator(".figure-box.sideways")).toHaveCount(sideways ? 2 : 0);
    for (const spacing of LINE_SPACINGS) {
      await page.addStyleTag({ content: `body { line-height: ${spacing}; }` });
      expect(await contentWidth(page)).toBeLessThanOrEqual(SHEET.width);
      const bar = await calibrationBar(page).locator(".cal-bar").boundingBox();
      if (bar === null) throw new Error("The calibration bar isn't laid out.");
      expect(Math.abs(bar.width / PX_PER_IN - BAR.length)).toBeLessThan(PIXEL_IN);
    }
    if (browserName === "chromium") {
      const sheets = await sheetCount(page);
      expect(sheets).toBeLessThanOrEqual(await sheetsOtherwise(page));
    }
  });
}

test("breaks a word of the sizes instead of widening the page", async ({ page }) => {
  await printProfile(
    page,
    [{ type: "fillet", width: 12.72, step: -0.07 }, ...LONG_ROWS],
    RIGHT_SIDE,
  );
  await page.addStyleTag({ content: ".template-elements { font-family: monospace; }" });
  expect(await contentWidth(page)).toBeLessThanOrEqual(SHEET.width);
});

test("keeps labels, codes and distances on one line beside sizes that wrap", async ({ page }) => {
  await printProfile(page, LONG_ROWS);
  const rows = page.locator(".template-elements tbody tr");
  const heights = await rows.evaluateAll((all) =>
    all.map((row) =>
      Array.from(row.querySelectorAll("td"), (cell) => {
        const text = document.createRange();
        text.selectNodeContents(cell);
        return new Set(Array.from(text.getClientRects(), (line) => Math.round(line.top))).size;
      }),
    ),
  );
  expect(heights.map((cells) => cells.slice(0, 5))).toEqual(LONG_ROWS.map(() => [1, 1, 1, 1, 1]));
  expect(Math.max(...heights.map((cells) => cells[5] ?? 0))).toBeGreaterThan(1);
});

/** How far a table can be from filling a sheet and still be planned onto another, in inches. */
const PLAN_ALLOWANCE = 0.04;

/** The margin over the table under a drawing, and over the closing line, in CSS pixels. */
const PRINT_MARGIN = (10 / 72) * PX_PER_IN;

/** Where a template's table is, and how much of the second drawing's sheet it would leave there. */
interface Placement {
  readonly last: boolean;
  /** In inches; negative when the table and its closing line don't fit. */
  readonly spare: number;
  /** The height the table takes there with its closing line, and its header's, in inches. */
  readonly room: number;
  readonly rowHeight: number;
}

/** Reads a table's place, and works out from the sizes the browser draws whether it fits. */
async function placement(page: Page): Promise<Placement> {
  const template = page.getByRole("region", { name: "Printable template" });
  const drawing = await template.locator(".figure-box").nth(1).boundingBox();
  const table = await template.getByRole("table").boundingBox();
  const header = await template.locator("thead tr").boundingBox();
  const closing = await template.getByText(/Innermost element first in the table/).boundingBox();
  if (drawing === null || table === null || header === null || closing === null) {
    throw new Error("The template isn't laid out.");
  }
  const room = table.height + closing.height + 2 * PRINT_MARGIN;
  return {
    last: table.y > drawing.y,
    spare: (SHEET.height - drawing.height - room) / PX_PER_IN,
    room: room / PX_PER_IN,
    rowHeight: header.height / PX_PER_IN,
  };
}

/**
 * How close to its column's width a line of sizes can come and be planned as one line more, in
 * inches: the planner's allowance for the browser rounding the columns' widths, and that rounding.
 */
const WRAP_ALLOWANCE = 0.002;

/** Whether a line of sizes so nearly fills its column that the planner may count one line more. */
function nearlyWraps(page: Page): Promise<boolean> {
  return page.getByRole("table").evaluate((table, allowance) => {
    const cells = Array.from(table.querySelectorAll<HTMLElement>("tbody td:last-child"));
    const { height } = table.getBoundingClientRect();
    for (const cell of cells) cell.style.paddingRight = `${String(allowance)}in`;
    const narrowed = table.getBoundingClientRect().height;
    for (const cell of cells) cell.style.removeProperty("padding-right");
    return narrowed > height;
  }, WRAP_ALLOWANCE);
}

/** A fillet wide enough for a deep drawing to print sideways, in inches. */
const START_WIDTH = 5;

const UNCITED = { type: "fillet", width: 0.0625, step: -0.0625, cite: false } as const;

/**
 * The least room, in inches, a table needs for its own fit to be what decides its place, since a
 * shorter one leaves room for a drawing too tall to go under the heading.
 */
const DECISIVE_ROOM = 1.87;

/** Long rows that wrap to different numbers of lines, under names that fit on one. */
const LIMIT_ROWS = [
  { rows: "long rows", long: [LONG_ROWS[3], LONG_ROWS[2]] },
  { rows: "a longer row", long: [LONG_ROWS[0]] },
  { rows: "rows off the sixteenths", long: [{ ...LONG_ROWS[2], width: 0.47 }, LONG_ROWS[1]] },
  {
    rows: "shorter rows",
    long: [
      { type: "ovolo", width: 0.875, rise: 0.875, step: -0.0625 },
      { type: "cove", width: 0.4375, rise: 0.25, sweep: 65, step: -0.0625 },
    ],
  },
] as const;

/**
 * How far from the widest whose table fits the widths tried are, in inches: closer together than a
 * line of text, and reaching farther below, since a width's own text can make another row wrap.
 */
const AROUND_LIMIT = Array.from({ length: 8 }, (_, i) => 0.12 - 0.05 * i);

for (const { rows, long } of LIMIT_ROWS) {
  test(`prints a table with ${rows} under the second drawing exactly when it fits there`, async ({
    page,
    browserName,
  }) => {
    const print = (width: number, short: number): Promise<void> =>
      printProfile(page, [
        { type: "fillet", width, step: -3 },
        ...Array.from({ length: short }, () => UNCITED),
        ...long,
      ]);
    await print(START_WIDTH, 1);
    const { room, rowHeight } = await placement(page);
    const short = 1 + Math.max(Math.ceil((DECISIVE_ROOM - room) / rowHeight), 0);
    await print(START_WIDTH, short);
    const widest = START_WIDTH + (await placement(page)).spare;
    const places = new Set<boolean>();
    for (const offset of AROUND_LIMIT) {
      await print(widest + offset, short);
      const { last, spare } = await placement(page);
      const decided = spare < 0 || spare > PLAN_ALLOWANCE;
      if (decided && !(await nearlyWraps(page))) expect(last).toBe(spare > 0);
      if (browserName === "chromium") expect(await sheetCount(page)).toBe(last ? 2 : 3);
      places.add(last);
    }
    expect(places).toEqual(new Set([true, false]));
  });
}

test("adds no blank sheet when both sheets are full", async ({ page, browserName }) => {
  await printProfile(page, equalFillets(5, 6.24, 3, 2));
  for (const spacing of LINE_SPACINGS) {
    await page.addStyleTag({ content: `body { line-height: ${spacing}; }` });
    const { last, spare } = await placement(page);
    expect(last).toBe(true);
    expect(spare).toBeGreaterThanOrEqual(0);
    expect(spare).toBeLessThan(0.1);
    if (browserName === "chromium") expect(await sheetCount(page)).toBe(2);
  }
});
