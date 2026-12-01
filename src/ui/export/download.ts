/** A file name's stem: the profile code without spaces, or "molding" when nothing is cited. */
export function fileStem(code: string): string {
  const compact = code.replace(/\s+/g, "");
  return compact === "" || code === "none" ? "molding" : compact;
}

/** The saved profile's file name, such as `FRF.json`. */
export function jsonName(code: string): string {
  return `${fileStem(code)}.json`;
}

/** The page title while printing, which browsers use to name a saved PDF: `FRF_profile`. */
export function printTitle(code: string): string {
  return `${fileStem(code)}_profile`;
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
