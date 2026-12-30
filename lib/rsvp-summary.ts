export type AcceptanceStatus = "PENDING" | "ACCEPTED" | "DECLINED";
export type RsvpUserType = "SINGLE" | "COUPLE" | "SINGLE_WITH_PLUS_ONE";

export type GuestForSummary = {
  userType: RsvpUserType;
  acceptanceStatus: AcceptanceStatus;
  primaryAcceptanceStatus: AcceptanceStatus;
  secondaryAcceptanceStatus: AcceptanceStatus | null;
  secondaryGuestName: string | null;
  respondedAt: string | null;
  childCount: number;
};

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

function adultStatusesForGuest(guest: GuestForSummary): AcceptanceStatus[] {
  // Once anyone has answered individually, the rest are pending until they do too.
  const hasIndividualAnswer = [
    guest.primaryAcceptanceStatus,
    guest.secondaryAcceptanceStatus,
  ].some((status) => status === "ACCEPTED" || status === "DECLINED");
  const fallbackStatus = hasIndividualAnswer ? "PENDING" : guest.acceptanceStatus;

  const statuses: AcceptanceStatus[] = [
    resolveAdultStatus(guest.primaryAcceptanceStatus, fallbackStatus),
  ];

  if (guest.userType === "COUPLE") {
    statuses.push(
      resolveAdultStatus(guest.secondaryAcceptanceStatus, fallbackStatus),
    );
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
