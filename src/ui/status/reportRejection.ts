import type { StatusMessage } from "../state/designer";

function failureText(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason);
}

/**
 * A task whose failure is also shown as an error: when it rejects, `report` is given the reason's
 * message and the returned promise rejects with the same reason.
 */
export async function reportRejection<T>(
  task: Promise<T>,
  report: (message: StatusMessage) => void,
): Promise<T> {
  try {
    return await task;
  } catch (reason: unknown) {
    report({ text: failureText(reason), error: true });
    throw reason;
  }
}
