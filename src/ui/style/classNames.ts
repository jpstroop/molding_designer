/**
 * A class attribute from its parts: each class that applies, with `false` or undefined for one
 * that doesn't.
 */
export function classNames(...parts: ReadonlyArray<string | false | undefined>): string {
  let out = "";
  for (const part of parts) {
    if (part === false || part === undefined || part === "") continue;
    out = out === "" ? part : `${out} ${part}`;
  }
  return out;
}
