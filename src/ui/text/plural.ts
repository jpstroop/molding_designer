/** A count with its noun, such as "1 curve" or "3 curves"; `many` defaults to `one` plus "s". */
export function plural(n: number, one: string, many: string = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
