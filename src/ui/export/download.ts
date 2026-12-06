/** A file name's stem: the profile code without spaces, or "molding" when nothing is cited. */
function fileStem(code: string): string {
  const compact = code.replace(/\s+/g, "");
  return compact === "" || code === "none" ? "molding" : compact;
}

/** The page title while printing, which browsers use to name a saved PDF: `FRF_profile`. */
export function printTitle(code: string): string {
  return `${fileStem(code)}_profile`;
}

/**
 * The file name a saved profile is downloaded under: its name in lowercase letters, digits and
 * hyphens, or `molding-profile.json` when nothing of it is left.
 */
export function profileFileName(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug === "" ? "molding-profile" : slug}.json`;
}

/** Saves JSON text as a file through a temporary object URL. */
export function downloadJson(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
