// The end of June 30, 2027 in every timezone, so no guest is cut off early.
const RSVP_CLOSES_AT = Date.parse("2027-07-01T12:00:00Z");

export const RSVP_DEADLINE_LABEL = "June 30, 2027";
export const RSVP_CLOSED_MESSAGE = `RSVPs closed on ${RSVP_DEADLINE_LABEL}. Please contact us directly if anything has changed.`;

export function isRsvpClosed() {
  return Date.now() >= RSVP_CLOSES_AT;
}
