/** The download file name: the profile code without spaces, or "molding" when nothing is cited. */
export function downloadName(code: string): string {
  const compact = code.replace(/\s+/g, "");
  return `${compact === "" || code === "none" ? "molding" : compact}.json`;
}

/** Saves text as a JSON file through a temporary object URL. */
export function downloadJson(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
