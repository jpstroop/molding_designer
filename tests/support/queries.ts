/** A DOM element constructor, such as `SVGElement`, to narrow a query's result to. */
export type ElementKind<T extends Element> = abstract new () => T;

/** `found` narrowed to `kind`; throws when it is missing or of another kind. */
export function required<T extends Element>(
  found: Element | null | undefined,
  kind: ElementKind<T>,
): T {
  if (!(found instanceof kind)) {
    throw new Error(`Expected ${kind.name}, found ${found?.tagName ?? "nothing"}.`);
  }
  return found;
}

/** The first element matching `selector` in `root`, as a `kind`; throws when there is none. */
export function queryRequired<T extends Element>(
  root: ParentNode,
  selector: string,
  kind: ElementKind<T>,
): T {
  return required(root.querySelector(selector), kind);
}

/** Every element matching `selector` in `root`, each narrowed to `kind`. */
export function queryEvery<T extends Element>(
  root: ParentNode,
  selector: string,
  kind: ElementKind<T>,
): ReadonlyArray<T> {
  return Array.from(root.querySelectorAll(selector), (found) => required(found, kind));
}

/** The `index`th item of a list of elements; throws when the list is shorter. */
export function nth<T extends Element>(list: ReadonlyArray<T>, index: number): T {
  const found = list[index];
  if (found === undefined) throw new Error(`No element ${index} of ${list.length}.`);
  return found;
}
