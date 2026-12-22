import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** Opens a file named `file` holding `text` through the Open dialog, and waits for it to close. */
export async function openFile(page: Page, file: string, text: string): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "Open profile" });
  await page
    .getByRole("region", { name: "Profile tools" })
    .getByRole("button", { name: "Open", exact: true })
    .click();
  await dialog.getByLabel("Open file…").setInputFiles({
    name: file,
    mimeType: "application/json",
    buffer: Buffer.from(text),
  });
  await expect(dialog).toBeHidden();
}
