/** A document that can't be imported, with a message for the user. */
export class DocumentError extends Error {
  override readonly name = "DocumentError";
}
