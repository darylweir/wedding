/** A request that breaks an RSVP rule. The message is shown to the user. */
export class RuleError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409 = 400,
  ) {
    super(message);
  }
}
