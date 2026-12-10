const NUMBERED = /^(.*) \(\d+\)$/s;

/**
 * A name not among those taken: the name itself, or else its base, without any number already
 * after it, with the first free number from 2 after it, as in "Box (2)" or "Box (3)" for a taken
 * "Box (2)".
 */
export function uniqueName(name: string, taken: ReadonlyArray<string>): string {
  const used = new Set(taken);
  if (!used.has(name)) return name;
  const base = NUMBERED.exec(name)?.[1] ?? name;
  let count = 2;
  while (used.has(`${base} (${count})`)) count += 1;
  return `${base} (${count})`;
}
