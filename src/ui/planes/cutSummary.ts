import type { CutCheck } from "../../core/cutcheck/assess";
import type { CutLevel } from "../../core/cutcheck/assess";
import { plural } from "../plural";

/** The one-line cut-check summary at the top of the planes-needed panel. */
export interface CutSummary {
  readonly level: CutLevel;
  readonly text: string;
}

/** Summarizes a cut check: errors first, then warnings, counting global notes as warnings. */
export function cutSummary(cut: CutCheck, elementCount: number): CutSummary {
  if (elementCount === 0) return { level: "ok", text: "Nothing to check." };
  const errors = cut.elements.filter((e) => e.level === "err").length;
  const warnings = cut.elements.filter((e) => e.level === "warn").length + cut.global.length;
  if (errors > 0) {
    const more = warnings > 0 ? `; ${warnings} more need attention.` : ".";
    return {
      level: "err",
      text: `${plural(errors, "element")} can’t be cut with standard planes${more}`,
    };
  }
  if (warnings > 0) {
    return {
      level: "warn",
      text: `Cuttable, with ${plural(warnings, "compromise")} to review.`,
    };
  }
  return { level: "ok", text: "Every element can be cut with standard planes." };
}
