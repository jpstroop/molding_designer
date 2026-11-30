/** "1 F, 3 V": the elements a plane cuts, by number and code. */
export function elementsText(
  elements: ReadonlyArray<number>,
  codes: ReadonlyArray<string>,
): string {
  return elements.map((k) => [k + 1, codes[k]].join(" ")).join(", ");
}
