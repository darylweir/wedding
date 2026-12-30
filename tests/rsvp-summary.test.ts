import { describe, expect, it } from "vitest";
import { computeGuestSummary, type GuestForSummary } from "@/lib/rsvp-summary";

const pendingSingle: GuestForSummary = {
  userType: "SINGLE",
  acceptanceStatus: "PENDING",
  primaryAcceptanceStatus: "PENDING",
  secondaryAcceptanceStatus: null,
  tertiaryAcceptanceStatus: null,
  secondaryGuestName: null,
  respondedAt: null,
  childCount: 0,
};

function adults(guest: Partial<GuestForSummary>) {
  return computeGuestSummary([{ ...pendingSingle, ...guest }]).adults;
}

describe("computeGuestSummary", () => {
  it("counts each half of a couple separately", () => {
    expect(
      adults({
        userType: "COUPLE",
        secondaryGuestName: "Bo",
        acceptanceStatus: "ACCEPTED",
        primaryAcceptanceStatus: "ACCEPTED",
        secondaryAcceptanceStatus: "DECLINED",
      }),
    ).toEqual({ invited: 2, accepted: 1, declined: 1, pending: 0 });
  });

  it("counts three adults separately", () => {
    const trio = { userType: "THREE_ADULTS" as const, secondaryGuestName: "Bo" };

    expect(adults(trio)).toEqual({ invited: 3, accepted: 0, declined: 0, pending: 3 });
    expect(
      adults({
        ...trio,
        acceptanceStatus: "ACCEPTED",
        primaryAcceptanceStatus: "DECLINED",
        secondaryAcceptanceStatus: "DECLINED",
        tertiaryAcceptanceStatus: "ACCEPTED",
      }),
    ).toEqual({ invited: 3, accepted: 1, declined: 2, pending: 0 });
  });

  it("keeps a partner pending until they answer", () => {
    expect(
      adults({
        userType: "COUPLE",
        secondaryGuestName: "Bo",
        acceptanceStatus: "ACCEPTED",
        primaryAcceptanceStatus: "ACCEPTED",
        secondaryAcceptanceStatus: "PENDING",
      }),
    ).toEqual({ invited: 2, accepted: 1, declined: 0, pending: 1 });
  });

  it("uses the household status for older records without individual answers", () => {
    expect(
      adults({ userType: "COUPLE", secondaryGuestName: "Bo", acceptanceStatus: "ACCEPTED" }),
    ).toEqual({ invited: 2, accepted: 2, declined: 0, pending: 0 });
  });

  it("holds a plus one's place until the guest responds without one", () => {
    const guest = { userType: "SINGLE_WITH_PLUS_ONE" as const };

    expect(adults(guest)).toEqual({ invited: 2, accepted: 0, declined: 0, pending: 2 });
    expect(
      adults({
        ...guest,
        acceptanceStatus: "ACCEPTED",
        primaryAcceptanceStatus: "ACCEPTED",
        respondedAt: "2027-01-01T00:00:00.000Z",
      }),
    ).toEqual({ invited: 2, accepted: 1, declined: 1, pending: 0 });
  });

  it("counts children with their household and adds up the totals", () => {
    const summary = computeGuestSummary([
      {
        ...pendingSingle,
        acceptanceStatus: "ACCEPTED",
        primaryAcceptanceStatus: "ACCEPTED",
        childCount: 2,
      },
      {
        ...pendingSingle,
        acceptanceStatus: "DECLINED",
        primaryAcceptanceStatus: "DECLINED",
        childCount: 1,
      },
      pendingSingle,
    ]);

    expect(summary.children).toEqual({ invited: 3, accepted: 2, declined: 1, pending: 0 });
    expect(summary.totals).toEqual({ invited: 6, accepted: 3, declined: 2, pending: 1 });
  });
});
