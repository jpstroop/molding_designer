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

async function start(page: Page): Promise<void> {
  await page.goto("/");
  await expect(code(page)).toHaveText("(FRF)");
}

function profilesDialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "My profiles" });
}

async function myProfiles(page: Page): Promise<void> {
  await page.getByRole("button", { name: "My profiles" }).click();
  await expect(profilesDialog(page)).toBeVisible();
}

async function openFile(page: Page, name: keyof typeof DOCUMENTS): Promise<void> {
  await myProfiles(page);
  await profilesDialog(page)
    .getByLabel("Open file…")
    .setInputFiles({
      name,
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(DOCUMENTS[name])),
    });
  await expect(profilesDialog(page)).toBeHidden();
  await expect(page.locator("p.status")).toHaveText(`Opened ${name}.`);
}

function row(page: Page, name: string): Locator {
  return profilesDialog(page)
    .getByRole("listitem")
    .filter({ has: page.locator(".profile-name", { hasText: new RegExp(`^${name}$`) }) });
}

test("saves the sample on its first change and keeps it through a reload", async ({ page }) => {
  await start(page);
  const header = page.locator(".header-title");
  await expect(header.getByText("Sample")).toBeVisible();
  await expect(header.getByRole("status")).toHaveText("Not saved");
  await expect(header.getByRole("button")).toHaveCount(0);
  await page.getByRole("button", { name: "Bead B" }).click();
  const name = header.getByRole("button", { name: "Rename FRBF" });
  await expect(name).toBeVisible();
  await expect(name).toHaveText("FRBF");
  await expect(header.getByRole("status")).toHaveText("Saved");
  await expect(page.locator("p.status")).toHaveText(
    "Saved as “FRBF”. Click the name to rename it.",
  );
  await page.getByRole("button", { name: "Cove C" }).click();
  await expect(header.getByRole("status")).toHaveText("Saved");
  await expect(name).toHaveText("FRBF");

  await name.click();
  const field = header.getByRole("textbox", { name: "Profile name" });
  await expect(field).toBeFocused();
  await field.fill("Crown cornice");
  await field.press("Enter");
  await expect(header.getByRole("button", { name: "Rename Crown cornice" })).toBeVisible();

  await page.reload();
  await expect(header.getByRole("status")).toHaveText("Saved");
  await expect(code(page)).toHaveText("(FRB-CdF)");
  await myProfiles(page);
  const only = profilesDialog(page).getByRole("listitem");
  await expect(only).toHaveCount(1);
  await expect(only).toContainText("Crown cornice");
  await expect(only.getByRole("button", { name: "Opened" })).toBeDisabled();
  const download = page.waitForEvent("download");
  await only.getByRole("button", { name: "Download" }).click();
  const saved = await download;
  expect(saved.suggestedFilename()).toBe("crown-cornice.json");
  expect(await readFile(await saved.path(), "utf8")).toMatch(
    /^\{\n {2}"\$schema": "https:\/\/jopast\.io\/dtaw\/schemas\/molding-profile\.schema\.json",/,
  );
});

test("opens, renames and deletes saved profiles", async ({ page }) => {
  await start(page);
  await openFile(page, "astragal.json");
  await openFile(page, "cornice.json");
  await myProfiles(page);
  await expect(profilesDialog(page).getByRole("listitem")).toHaveCount(2);
  await expect(profilesDialog(page).getByRole("listitem").first()).toContainText("cornice");
  await expect(row(page, "cornice")).toHaveAttribute("aria-current", "true");

  await row(page, "astragal").getByRole("button", { name: "Open" }).click();
  await expect(profilesDialog(page)).toBeHidden();
  await expect(code(page)).toHaveText("(A)");

  await myProfiles(page);
  await row(page, "astragal").getByRole("button", { name: "Rename" }).click();
  const field = profilesDialog(page).getByRole("textbox", { name: "New name for “astragal”" });
  await field.fill("cornice");
  await field.press("Enter");
  await expect(row(page, "cornice \\(2\\)")).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("button", { name: "Rename cornice (2)" })).toBeAttached();

  await row(page, "cornice \\(2\\)").getByRole("button", { name: "Delete" }).click();
  await expect(
    profilesDialog(page).getByText("Delete “cornice (2)”? This can’t be undone."),
  ).toBeVisible();
  await row(page, "cornice \\(2\\)").getByRole("button", { name: "Delete" }).click();
  await expect(profilesDialog(page).getByRole("listitem")).toHaveCount(1);
  await expect(row(page, "cornice")).toHaveAttribute("aria-current", "true");
  await profilesDialog(page).getByRole("button", { name: "Close" }).click();
  await expect(code(page)).toHaveText("(QOB)");

  await page.reload();
  await expect(code(page)).toHaveText("(QOB)");
});

test("starts new profiles with New and from a code, keeping the one before", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "New", exact: true }).click();
  await expect(page.getByRole("button", { name: "Rename New profile" })).toBeVisible();
  await page.getByLabel("Start from a code").fill("QOB");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("button", { name: "Rename QOB" })).toBeVisible();
  await expect(page.locator("p.status")).toHaveText(
    "Started from QOB: 3 elements at default sizes.",
  );
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await myProfiles(page);
  await expect(profilesDialog(page).getByRole("listitem")).toHaveCount(2);
});

test("backs up every profile and opens the backup in another browser", async ({
  page,
  browser,
}) => {
  await start(page);
  await openFile(page, "astragal.json");
  await openFile(page, "cornice.json");
  await myProfiles(page);
  await expect(profilesDialog(page).getByRole("listitem")).toHaveCount(2);
  const download = page.waitForEvent("download");
  await profilesDialog(page).getByRole("button", { name: "Back up all" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("molding-profiles.json");
  const path = await file.path();
  expect(await readFile(path, "utf8")).toMatch(
    /^\{\n {2}"\$schema": "https:\/\/jopast\.io\/dtaw\/schemas\/molding-profiles\.schema\.json",/,
  );

  const context = await browser.newContext();
  const fresh = await context.newPage();
  await start(fresh);
  await openFile(fresh, "astragal.json");
  await myProfiles(fresh);
  await profilesDialog(fresh).getByLabel("Open file…").setInputFiles(path);
  await expect(profilesDialog(fresh).getByRole("status")).toHaveText(
    "Added 1 profile: “cornice”. Skipped 1 profile already saved: “astragal”.",
  );
  await expect(profilesDialog(fresh).getByRole("listitem")).toHaveCount(2);

  await profilesDialog(fresh)
    .getByLabel("Open file…")
    .setInputFiles({
      name: "notes.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
  await expect(profilesDialog(fresh).getByRole("status")).toHaveText(
    "That file isn’t a molding profile or backup.",
  );
  await context.close();
});

test("opens a backup in a browser with nothing saved", async ({ page, browser }) => {
  await start(page);
  await openFile(page, "cornice.json");
  await myProfiles(page);
  const download = page.waitForEvent("download");
  await profilesDialog(page).getByRole("button", { name: "Back up all" }).click();
  const path = await (await download).path();

  const context = await browser.newContext();
  const fresh = await context.newPage();
  await start(fresh);
  await myProfiles(fresh);
  await profilesDialog(fresh).getByLabel("Open file…").setInputFiles(path);
  await expect(profilesDialog(fresh).getByRole("status")).toHaveText("Added 1 profile: “cornice”.");
  await profilesDialog(fresh).getByRole("button", { name: "Close" }).click();
  await expect(fresh.getByRole("button", { name: "Rename cornice" })).toBeVisible();
  await expect(code(fresh)).toHaveText("(QOB)");
  await context.close();
});

test("saves the original with every change so far, then a copy that takes later changes", async ({
  page,
}) => {
  await start(page);
  const header = page.locator(".header-title");
  await page.getByRole("button", { name: "Save as new" }).click();
  const field = header.getByRole("textbox", { name: "Profile name" });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("FRF");
  await expect(page.locator("p.status")).toHaveText("");
  await field.pressSequentially("Crown");
  await field.press("Enter");
  await expect(header.getByRole("button", { name: "Rename Crown" })).toBeVisible();

  await page.getByRole("button", { name: "Bead B" }).click();
  await expect(code(page)).toHaveText("(FRBF)");
  await page.getByRole("button", { name: "Save as new" }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("Crown (2)");
  await field.press("Enter");
  await expect(header.getByRole("button", { name: "Rename Crown (2)" })).toBeVisible();
  await page.getByRole("button", { name: "Cove C" }).click();
  await expect(code(page)).toHaveText("(FRB-CdF)");
  await expect(header.getByRole("status")).toHaveText("Saved");
  await page.getByRole("button", { name: "Save as new" }).click();
  await expect(field).toHaveValue("Crown (3)");
  await field.press("Escape");
  await expect(header.getByRole("button", { name: "Rename Crown (3)" })).toBeVisible();

  await myProfiles(page);
  await expect(profilesDialog(page).getByRole("listitem")).toHaveCount(3);
  await expect(row(page, "Crown \\(3\\)")).toHaveAttribute("aria-current", "true");
  await row(page, "Crown").getByRole("button", { name: "Open" }).click();
  await expect(code(page)).toHaveText("(FRBF)");
  await myProfiles(page);
  await row(page, "Crown \\(2\\)").getByRole("button", { name: "Open" }).click();
  await expect(code(page)).toHaveText("(FRB-CdF)");
  await page.reload();
  await expect(header.getByRole("button", { name: "Rename Crown (2)" })).toBeVisible();
  await expect(code(page)).toHaveText("(FRB-CdF)");
});
