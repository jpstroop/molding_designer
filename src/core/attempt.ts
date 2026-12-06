/**
 * Runs `run`, returning an error of the given kind instead of throwing it. Any other error is
 * rethrown, since it is a bug and not a problem with the input.
 */
export function attempt<T, E extends Error>(
  run: () => T,
  kind: abstract new (...args: never[]) => E,
): T | E {
  try {
    return run();
  } catch (err) {
    if (err instanceof kind) return err;
    throw err;
  }
}

/**
 * Awaits `run`, giving an error of the given kind instead of rejecting with it. Any other error
 * still rejects, since it is a bug and not a problem with the input.
 */
export async function attemptAsync<T, E extends Error>(
  run: () => Promise<T>,
  kind: abstract new (...args: never[]) => E,
): Promise<T | E> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof kind) return err;
    throw err;
  }
}
