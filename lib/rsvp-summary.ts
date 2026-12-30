import { type AcceptanceStatus, type AdminGuest, hasNamedSecondGuest } from "@/lib/rsvp-types";

export type GuestForSummary = Pick<
  AdminGuest,
  | "userType"
  | "acceptanceStatus"
  | "primaryAcceptanceStatus"
  | "secondaryAcceptanceStatus"
  | "tertiaryAcceptanceStatus"
  | "secondaryGuestName"
  | "respondedAt"
  | "childCount"
>;

export type StatusCounts = {
  invited: number;
  accepted: number;
  declined: number;
  pending: number;
};

export type GuestSummary = {
  adults: StatusCounts;
  children: StatusCounts;
  totals: StatusCounts;
};

function resolveAdultStatus(
  individualStatus: AcceptanceStatus | null | undefined,
  householdStatus: AcceptanceStatus,
): AcceptanceStatus {
  if (individualStatus && individualStatus !== "PENDING") {
    return individualStatus;
  }

  // Older records may have a household status without per-person answers.
  if (householdStatus !== "PENDING") {
    return householdStatus;
  }

  return individualStatus ?? "PENDING";
}

/** One status for each invited adult: the primary guest, any second guest or plus one, any third. */
export function adultStatusesForGuest(guest: Omit<GuestForSummary, "childCount">): AcceptanceStatus[] {
  // Once anyone has answered individually, the rest are pending until they do too.
  const hasIndividualAnswer = [
    guest.primaryAcceptanceStatus,
    guest.secondaryAcceptanceStatus,
    guest.tertiaryAcceptanceStatus,
  ].some((status) => status === "ACCEPTED" || status === "DECLINED");
  const fallbackStatus = hasIndividualAnswer ? "PENDING" : guest.acceptanceStatus;

  const statuses: AcceptanceStatus[] = [
    resolveAdultStatus(guest.primaryAcceptanceStatus, fallbackStatus),
  ];

  if (hasNamedSecondGuest(guest.userType)) {
    statuses.push(
      resolveAdultStatus(guest.secondaryAcceptanceStatus, fallbackStatus),
    );
    if (guest.userType === "THREE_ADULTS") {
      statuses.push(resolveAdultStatus(guest.tertiaryAcceptanceStatus, fallbackStatus));
    }
    return statuses;
  }

  if (guest.userType === "SINGLE_WITH_PLUS_ONE") {
    if (guest.secondaryGuestName) {
      statuses.push(
        resolveAdultStatus(
          guest.secondaryAcceptanceStatus ?? "ACCEPTED",
          fallbackStatus,
        ),
      );
    } else if (guest.respondedAt) {
      // Responded without a plus-one — the optional seat is not coming.
      statuses.push("DECLINED");
    } else {
      statuses.push("PENDING");
    }
  }

  return statuses;
}

function emptyCounts(): StatusCounts {
  return { invited: 0, accepted: 0, declined: 0, pending: 0 };
}

function addStatus(counts: StatusCounts, status: AcceptanceStatus) {
  counts.invited += 1;
  if (status === "ACCEPTED") counts.accepted += 1;
  else if (status === "DECLINED") counts.declined += 1;
  else counts.pending += 1;
}

export function computeGuestSummary(guests: GuestForSummary[]): GuestSummary {
  const adults = emptyCounts();
  const children = emptyCounts();

  for (const guest of guests) {
    for (const status of adultStatusesForGuest(guest)) {
      addStatus(adults, status);
    }

    // Children count as invited once named, and follow the household's status.
    children.invited += guest.childCount;
    if (guest.acceptanceStatus === "DECLINED") children.declined += guest.childCount;
    else if (guest.acceptanceStatus === "PENDING") children.pending += guest.childCount;
    else children.accepted += guest.childCount;
  }

  return {
    adults,
    children,
    totals: {
      invited: adults.invited + children.invited,
      accepted: adults.accepted + children.accepted,
      declined: adults.declined + children.declined,
      pending: adults.pending + children.pending,
    },
  };
}
