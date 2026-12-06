/**
 * A name not among those taken: the name itself, or the name with the first free number after it,
 * as in "Box (2)".
 */
export function uniqueName(name: string, taken: ReadonlyArray<string>): string {
  const used = new Set(taken);
  if (!used.has(name)) return name;
  let count = 2;
  while (used.has(`${name} (${count})`)) count += 1;
  return `${name} (${count})`;
}
