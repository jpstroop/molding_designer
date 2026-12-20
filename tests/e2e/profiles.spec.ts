import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { readFile } from "node:fs/promises";

const DOCUMENTS = {
  "astragal.json": {
    format: "molding-profile",
    version: 3,
    elements: [{ type: "astragal" }],
  },
  "cornice.json": {
    format: "molding-profile",
    version: 3,
    elements: [{ type: "quirk" }, { type: "ogee" }, { type: "bead" }],
  },
};

function code(page: Page): Locator {
  return page.locator(".profile-summary .code");
}

function header(page: Page): Locator {
  return page.locator(".dtaw-header-title");
}

function tools(page: Page): Locator {
  return page.getByRole("region", { name: "Profile tools" });
}

function tool(page: Page, name: string): Locator {
  return tools(page).getByRole("button", { name, exact: true });
}

async function start(page: Page): Promise<void> {
  await page.goto("/");
  await expect(code(page)).toHaveText("(FRF)");
}

function openDialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "Open profile" });
}

async function open(page: Page): Promise<void> {
  await tool(page, "Open").click();
  await expect(openDialog(page)).toBeVisible();
}

async function enterName(page: Page, dialog: string, value: string, submit: string): Promise<void> {
  const shown = page.getByRole("dialog", { name: dialog });
  await shown.getByRole("textbox", { name: "Name" }).fill(value);
  await shown.getByRole("button", { name: submit }).click();
  await expect(shown).toBeHidden();
}

async function openFile(page: Page, file: keyof typeof DOCUMENTS): Promise<void> {
  await open(page);
  await openDialog(page)
    .getByLabel("Open file…")
    .setInputFiles({
      name: file,
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(DOCUMENTS[file])),
    });
  await expect(openDialog(page)).toBeHidden();
  const base = file.replace(/\.json$/, "");
  await expect(header(page).getByRole("button", { name: `Rename ${base}` })).toBeVisible();
}

function item(page: Page, saved: string): Locator {
  return openDialog(page)
    .getByRole("listitem")
    .filter({ has: page.locator(".dtaw-saved-name", { hasText: new RegExp(`^${saved}$`) }) });
}

test("saves the sample under a name on its first Save and keeps it through a reload", async ({
  page,
}) => {
  await start(page);
  await expect(header(page).getByRole("button", { name: "Rename Untitled" })).toBeVisible();
  await expect(header(page).getByRole("status")).toHaveText("Not saved");
  await expect(tool(page, "Save")).toBeDisabled();
  await page.getByRole("button", { name: "Bead B" }).click();
  await expect(header(page).getByRole("img", { name: "Unsaved changes" })).toBeVisible();
  await tool(page, "Save").click();
  const naming = page.getByRole("dialog", { name: "Save profile as" });
  await expect(naming.getByRole("textbox", { name: "Name" })).toHaveValue("FRBF");
  await naming.getByRole("button", { name: "Save" }).click();
  const saved = header(page).getByRole("button", { name: "Rename FRBF" });
  await expect(saved).toHaveText("FRBF");
  await expect(header(page).getByRole("status")).toHaveText("Saved");

  await saved.click();
  const field = header(page).getByRole("textbox", { name: "Profile name" });
  await expect(field).toBeFocused();
  await field.fill("Crown cornice");
  await field.press("Enter");
  await expect(header(page).getByRole("button", { name: "Rename Crown cornice" })).toBeVisible();
  await page.getByRole("button", { name: "Cove C" }).click();
  await tool(page, "Save").click();
  await expect(header(page).getByRole("status")).toHaveText("Saved");

  await page.reload();
  await expect(header(page).getByRole("status")).toHaveText("Saved");
  await expect(code(page)).toHaveText("(FRB-CdF)");
  await open(page);
  const only = openDialog(page).getByRole("listitem");
  await expect(only).toHaveCount(1);
  await expect(only).toContainText("Crown cornice");
  await expect(only.getByRole("button", { name: "Open “Crown cornice”" })).toBeDisabled();
  const download = page.waitForEvent("download");
  await only.getByRole("button", { name: "Download “Crown cornice”" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("crown-cornice.json");
  expect(await readFile(await file.path(), "utf8")).toMatch(
    /^\{\n {2}"\$schema": "https:\/\/jopast\.io\/dtaw\/schemas\/molding-profile\.schema\.json",/,
  );
});

test("saves changes as you work with Autosave on", async ({ page }) => {
  await start(page);
  const autosave = tools(page).getByRole("checkbox", { name: "Autosave" });
  await expect(autosave).not.toBeChecked();
  await autosave.check();
  await expect(tool(page, "Save")).toBeDisabled();
  await page.getByRole("button", { name: "Bead B" }).click();
  await expect(header(page).getByRole("button", { name: "Rename FRBF" })).toBeVisible();
  await expect(header(page).getByRole("status")).toHaveText("Saved");
  await page.reload();
  await expect(code(page)).toHaveText("(FRBF)");
  await expect(autosave).toBeChecked();
});

test("opens, renames and deletes saved profiles", async ({ page }) => {
  await start(page);
  await openFile(page, "astragal.json");
  await openFile(page, "cornice.json");
  await open(page);
  await expect(openDialog(page).getByRole("listitem")).toHaveCount(2);
  await expect(openDialog(page).getByRole("listitem").first()).toContainText("cornice");
  await expect(item(page, "cornice")).toHaveAttribute("aria-current", "true");

  await item(page, "astragal").getByRole("button", { name: "Open “astragal”" }).click();
  await expect(openDialog(page)).toBeHidden();
  await expect(code(page)).toHaveText("(A)");

  await tool(page, "Rename").click();
  const taken = page.getByRole("dialog", { name: "Rename profile" });
  await taken.getByRole("textbox", { name: "Name" }).fill("cornice");
  await taken.getByRole("button", { name: "Rename" }).click();
  await expect(taken).toContainText("There’s already a profile named “cornice”.");
  await taken.getByRole("button", { name: "Keep both" }).click();
  await expect(header(page).getByRole("button", { name: "Rename cornice (2)" })).toBeVisible();

  await tool(page, "Delete").click();
  const deleting = page.getByRole("dialog", { name: "Delete profile" });
  await expect(deleting).toContainText("Delete “cornice (2)”? This can’t be undone.");
  await deleting.getByRole("button", { name: "Delete" }).click();
  await expect(header(page).getByRole("button", { name: "Rename Untitled" })).toBeVisible();
  await expect(code(page)).toHaveText("(FRF)");

  await open(page);
  await expect(openDialog(page).getByRole("listitem")).toHaveCount(1);
  await item(page, "cornice").getByRole("button", { name: "Delete “cornice”" }).click();
  await page
    .getByRole("dialog", { name: "Delete profile" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(openDialog(page).getByText("No saved profiles yet.")).toBeVisible();
  await openDialog(page).getByRole("button", { name: "Close" }).click();
  await expect(openDialog(page)).toBeHidden();
});

test("starts new profiles with New and from a code, asking before losing changes", async ({
  page,
}) => {
  await start(page);
  await tool(page, "New").click();
  await enterName(page, "New profile", "Blank", "Create");
  await expect(header(page).getByRole("button", { name: "Rename Blank" })).toBeVisible();
  await expect(code(page)).toHaveText("(none)");

  await page.getByLabel("Start from a code").fill("QOB");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(header(page).getByRole("button", { name: "Rename QOB" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();

  await page.getByRole("button", { name: "Cove C" }).click();
  const changed = (await code(page).textContent()) ?? "";
  expect(changed).not.toBe("(QOB)");
  await tool(page, "New").click();
  const unsaved = page.getByRole("dialog", { name: "Unsaved changes" });
  await expect(unsaved).toContainText("Save your changes to “QOB” first?");
  await unsaved.getByRole("button", { name: "Cancel" }).click();
  await expect(code(page)).toHaveText(changed);
  await tool(page, "New").click();
  await unsaved.getByRole("button", { name: "Save", exact: true }).click();
  await enterName(page, "New profile", "Second", "Create");
  await expect(header(page).getByRole("button", { name: "Rename Second" })).toBeVisible();
  await open(page);
  await expect(openDialog(page).getByRole("listitem")).toHaveCount(3);
  await item(page, "QOB").getByRole("button", { name: "Open “QOB”" }).click();
  await expect(code(page)).toHaveText(changed);
});

test("saves a copy under a new name, leaving the original as last saved", async ({ page }) => {
  await start(page);
  await tool(page, "Save as").click();
  await enterName(page, "Save profile as", "Crown", "Save");
  await expect(header(page).getByRole("button", { name: "Rename Crown" })).toBeVisible();

  await page.getByRole("button", { name: "Bead B" }).click();
  await expect(code(page)).toHaveText("(FRBF)");
  await tool(page, "Save as").click();
  await expect(
    page.getByRole("dialog", { name: "Save profile as" }).getByRole("textbox", { name: "Name" }),
  ).toHaveValue("Crown");
  await enterName(page, "Save profile as", "Crown beaded", "Save");
  await expect(header(page).getByRole("button", { name: "Rename Crown beaded" })).toBeVisible();
  await expect(header(page).getByRole("status")).toHaveText("Saved");
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();

  await open(page);
  await expect(openDialog(page).getByRole("listitem")).toHaveCount(2);
  await item(page, "Crown").getByRole("button", { name: "Open “Crown”" }).click();
  await expect(code(page)).toHaveText("(FRF)");
  await page.reload();
  await expect(header(page).getByRole("button", { name: "Rename Crown" })).toBeVisible();
});

test("asks what to open on the first load of a visit, and not on reloading", async ({ page }) => {
  await start(page);
  await openFile(page, "astragal.json");
  await openFile(page, "cornice.json");

  const visit = await page.context().newPage();
  await visit.goto("/");
  const asking = visit.getByRole("dialog", { name: "Open a saved profile?" });
  await expect(asking).toBeVisible();
  await expect(code(visit)).toHaveText("(FRF)");
  await expect(header(visit).getByRole("button", { name: "Rename Untitled" })).toBeVisible();
  await expect(asking.locator(".dtaw-saved-name")).toHaveText(["cornice", "astragal"]);
  const name = await asking.locator(".dtaw-saved-name").first().boundingBox();
  const button = await asking.getByRole("button", { name: "Open “cornice”" }).boundingBox();
  expect(name !== null && button !== null).toBe(true);
  if (name !== null && button !== null) {
    expect(button.x).toBeGreaterThan(name.x + name.width);
    expect(Math.abs(button.y + button.height / 2 - (name.y + name.height / 2))).toBeLessThan(2);
  }
  await asking.getByRole("button", { name: "Open “astragal”" }).click();
  await expect(asking).toBeHidden();
  await expect(header(visit).getByRole("button", { name: "Rename astragal" })).toBeVisible();
  await visit.reload();
  await expect(header(visit).getByRole("button", { name: "Rename astragal" })).toBeVisible();
  await expect(asking).toBeHidden();

  const another = await page.context().newPage();
  await another.goto("/");
  const again = another.getByRole("dialog", { name: "Open a saved profile?" });
  await again.press("Escape");
  await expect(again).toBeHidden();
  await expect(code(another)).toHaveText("(FRF)");
  await another.reload();
  await expect(code(another)).toHaveText("(FRF)");
  await expect(header(another).getByRole("button", { name: "Rename Untitled" })).toBeVisible();
  await expect(again).toBeHidden();
});

test("reopens each tab's own profile on reloading after another tab opens", async ({ page }) => {
  await start(page);
  await openFile(page, "astragal.json");
  await page.reload();
  await expect(header(page).getByRole("button", { name: "Rename astragal" })).toBeVisible();

  const other = await page.context().newPage();
  await other.goto("/");
  await expect(other.getByRole("dialog", { name: "Open a saved profile?" })).toBeVisible();
  await expect(code(other)).toHaveText("(FRF)");

  await page.reload();
  await expect(header(page).getByRole("button", { name: "Rename astragal" })).toBeVisible();
  await expect(code(page)).toHaveText("(A)");
});

test("backs up every profile and restores the backup in another browser", async ({
  page,
  browser,
}) => {
  await start(page);
  await openFile(page, "astragal.json");
  await openFile(page, "cornice.json");
  await open(page);
  await expect(openDialog(page).getByRole("listitem")).toHaveCount(2);
  const download = page.waitForEvent("download");
  await openDialog(page).getByRole("button", { name: "Back up" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("molding-designer-backup.json");
  const path = await file.path();
  expect(await readFile(path, "utf8")).toMatch(
    /^\{\n {2}"\$schema": "https:\/\/jopast\.io\/dtaw\/schemas\/molding-profiles\.schema\.json",/,
  );

  const context = await browser.newContext();
  const fresh = await context.newPage();
  await start(fresh);
  await openFile(fresh, "astragal.json");
  await open(fresh);
  await openDialog(fresh).getByLabel("Restore…").setInputFiles(path);
  await expect(openDialog(fresh).getByRole("status")).toHaveText(
    "Added 1 profile: “cornice”. Skipped 1 profile already saved: “astragal”.",
  );
  await expect(openDialog(fresh).getByRole("listitem")).toHaveCount(2);

  await openDialog(fresh)
    .getByLabel("Restore…")
    .setInputFiles({
      name: "notes.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
  await expect(openDialog(fresh).getByRole("alert")).toHaveText(
    'Could not restore notes.json: "format" should be "molding-profiles".',
  );
  await context.close();
});

test("restores a backup in a browser with nothing saved and opens it", async ({
  page,
  browser,
}) => {
  await start(page);
  await openFile(page, "cornice.json");
  await open(page);
  const download = page.waitForEvent("download");
  await openDialog(page).getByRole("button", { name: "Back up" }).click();
  const path = await (await download).path();

  const context = await browser.newContext();
  const fresh = await context.newPage();
  await start(fresh);
  await open(fresh);
  await openDialog(fresh).getByLabel("Restore…").setInputFiles(path);
  await expect(openDialog(fresh).getByRole("status")).toHaveText("Added 1 profile: “cornice”.");
  await openDialog(fresh).getByRole("button", { name: "Close" }).click();
  await expect(header(fresh).getByRole("button", { name: "Rename cornice" })).toBeVisible();
  await expect(code(fresh)).toHaveText("(QOB)");
  await context.close();
});

test("shows a storage problem one row gap below the file buttons without moving them", async ({
  page,
}) => {
  await start(page);
  const first = tool(page, "New");
  const before = await first.boundingBox();
  await page.evaluate(() => {
    Storage.prototype.setItem = (): never => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await page.getByRole("button", { name: "Bead B" }).click();
  await tool(page, "Save").click();
  await page
    .getByRole("dialog", { name: "Save profile as" })
    .getByRole("button", { name: "Save" })
    .click();
  const problem = tools(page).locator(".dtaw-problem");
  await expect(problem).toContainText("storage is full");
  const after = await first.boundingBox();
  const shown = await problem.boundingBox();
  await expect(problem).toBeVisible();
  expect(after?.x).toBe(before?.x);
  expect(after?.y).toBe(before?.y);
  expect(shown?.y).toBeGreaterThanOrEqual((after?.y ?? 0) + (after?.height ?? 0));
  const controlsBottom = await tools(page).evaluate((region) =>
    Math.max(
      ...[...region.querySelectorAll("button, input, select")]
        .filter((control) => control.closest(".dtaw-problem") === null)
        .map((control) => control.getBoundingClientRect().bottom),
    ),
  );
  expect((shown?.y ?? 0) - controlsBottom).toBeCloseTo(6, 0);
});
