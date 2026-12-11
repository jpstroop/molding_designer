import { NO_CODE } from "../../core/naming/whelan";

/** A file name's stem: the profile code without spaces, or "molding" when nothing is cited. */
function fileStem(code: string): string {
  const compact = code.replace(/\s+/g, "");
  return compact === "" || code === NO_CODE ? "molding" : compact;
}

/** The page title while printing, which browsers use to name a saved PDF: `FRF_profile`. */
export function printTitle(code: string): string {
  return `${fileStem(code)}_profile`;
}
