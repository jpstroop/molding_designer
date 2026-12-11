/** Two lists paired item by item that aren't the same length. */
export class LengthMismatchError extends Error {
  override readonly name = "LengthMismatchError";
}

/**
 * The items of two lists paired in order. Throws a {@link LengthMismatchError} when the lists
 * aren't the same length.
 */
export function pairUp<A, B>(
  as: ReadonlyArray<A>,
  bs: ReadonlyArray<B>,
): ReadonlyArray<readonly [A, B]> {
  const rest = bs[Symbol.iterator]();
  const pairs = as.map((a, i): readonly [A, B] => {
    const b = rest.next();
    if (b.done === true) throw new LengthMismatchError(`The second list has only ${i} items.`);
    return [a, b.value];
  });
  if (rest.next().done !== true) {
    throw new LengthMismatchError(`The second list has more than ${as.length} items.`);
  }
  return pairs;
}
