import type { StatusMessage } from "../state/designer";

function failureText(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason);
}

/**
 * Waits for a task, showing its failure as an error: when it rejects, `report` is given the
 * reason's message. The returned promise always resolves, so a caller may leave it unawaited.
 */
export async function reportRejection(
  task: Promise<unknown>,
  report: (message: StatusMessage) => void,
): Promise<void> {
  try {
    await task;
  } catch (reason: unknown) {
    report({ text: failureText(reason), error: true });
  }
}
