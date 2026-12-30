import { type AcceptanceStatus, hasNamedSecondGuest, type RsvpUserType } from "@/lib/rsvp-types";

/** A household is attending if anyone in it is. */
export function deriveAggregateStatus(statuses: AcceptanceStatus[]): AcceptanceStatus {
  if (statuses.some((status) => status === "ACCEPTED")) return "ACCEPTED";
  if (statuses.every((status) => status === "DECLINED")) return "DECLINED";
  return "PENDING";
}

export type StoredAnswers = {
  primaryAcceptanceStatus: AcceptanceStatus;
  secondaryAcceptanceStatus: AcceptanceStatus | null;
  tertiaryAcceptanceStatus: AcceptanceStatus | null;
  respondedAt: Date | null;
};

type AdminStatusInput = {
  userType: RsvpUserType;
  secondaryGuestName: string | null;
  /** The household status chosen by the admin. */
  acceptanceStatus: AcceptanceStatus;
  existing?: StoredAnswers;
};

/**
 * Work out per-person statuses for an admin edit. Individual answers are kept
 * while they agree with the chosen household status; otherwise the household
 * status is applied to everyone.
 */
export function resolveAdminStatuses({
  userType,
  secondaryGuestName,
  acceptanceStatus,
  existing,
}: AdminStatusInput) {
  const hasSecondGuest = userType !== "SINGLE" && Boolean(secondaryGuestName);
  const primary = existing?.primaryAcceptanceStatus ?? "PENDING";
  // A newly added plus one follows the primary guest; a newly added partner has yet to answer.
  const secondary = hasSecondGuest
    ? (existing?.secondaryAcceptanceStatus ?? (hasNamedSecondGuest(userType) ? "PENDING" : primary))
    : null;
  const hasThirdGuest = userType === "THREE_ADULTS";
  const tertiary = hasThirdGuest ? (existing?.tertiaryAcceptanceStatus ?? "PENDING") : null;

  const keepIndividualAnswers =
    deriveAggregateStatus([
      primary,
      ...(secondary ? [secondary] : []),
      ...(tertiary ? [tertiary] : []),
    ]) === acceptanceStatus;

  return {
    acceptanceStatus,
    primaryAcceptanceStatus: keepIndividualAnswers ? primary : acceptanceStatus,
    secondaryAcceptanceStatus: keepIndividualAnswers
      ? secondary
      : hasSecondGuest
        ? acceptanceStatus
        : null,
    tertiaryAcceptanceStatus: keepIndividualAnswers
      ? tertiary
      : hasThirdGuest
        ? acceptanceStatus
        : null,
    // Back to pending means the guest should be asked again.
    respondedAt: acceptanceStatus === "PENDING" ? null : (existing?.respondedAt ?? null),
  };
}
