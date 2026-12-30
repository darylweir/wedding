import { describe, expect, it } from "vitest";
import { createGuestSchema, resolveGuestDetails, updateGuestSchema } from "@/lib/admin-rsvp";
import { resolveAdminRoomChange } from "@/lib/room-offer";

describe("assigning a room", () => {
  const space = { assignmentLimit: 2, otherAssignments: 1 };
  const accepted = { roomId: "a", roomOfferStatus: "ACCEPTED" as const };

  it("makes a new offer and clears old nights when the room changes", () => {
    expect(
      resolveAdminRoomChange({ existing: accepted, requestedRoomId: "b", requestedRoom: space }),
    ).toEqual({
      roomId: "b",
      roomOfferStatus: "OFFERED",
      wantsFridayNight: null,
      wantsSaturdayNight: null,
      wantsSundayNight: null,
    });
  });

  it("keeps the guest's answer when the room is unchanged, even if it is full", () => {
    expect(
      resolveAdminRoomChange({
        existing: accepted,
        requestedRoomId: "a",
        requestedRoom: { assignmentLimit: 1, otherAssignments: 1 },
      }),
    ).toEqual(accepted);
  });

  it("refuses a full or missing room", () => {
    expect(() =>
      resolveAdminRoomChange({
        requestedRoomId: "a",
        requestedRoom: { assignmentLimit: 1, otherAssignments: 1 },
      }),
    ).toThrow(/capacity/);
    expect(() =>
      resolveAdminRoomChange({ requestedRoomId: "a", requestedRoom: null }),
    ).toThrow(/not found/);
  });

  it("clears the offer without a room, but remembers a rejection", () => {
    const withoutRoom = { requestedRoomId: null, requestedRoom: null };

    expect(resolveAdminRoomChange({ ...withoutRoom, existing: accepted })).toMatchObject({
      roomId: null,
      roomOfferStatus: "NONE",
      wantsFridayNight: null,
    });
    expect(
      resolveAdminRoomChange({
        ...withoutRoom,
        existing: { roomId: null, roomOfferStatus: "REJECTED" },
      }).roomOfferStatus,
    ).toBe("REJECTED");
  });
});

describe("saving a guest", () => {
  const input = {
    username: "ada",
    userType: "SINGLE_WITH_PLUS_ONE" as const,
    primaryGuestName: "Ada",
    acceptanceStatus: "ACCEPTED" as const,
  };
  const existing = {
    secondaryGuestName: "Sam",
    tertiaryGuestName: null,
    primaryAcceptanceStatus: "ACCEPTED" as const,
    secondaryAcceptanceStatus: "ACCEPTED" as const,
    tertiaryAcceptanceStatus: null,
    respondedAt: new Date(0),
  };

  it("keeps the plus one unless their name is cleared", () => {
    expect(resolveGuestDetails(input, existing).secondaryGuestName).toBe("Sam");
    expect(
      resolveGuestDetails({ ...input, secondaryGuestName: null }, existing),
    ).toMatchObject({ secondaryGuestName: null, secondaryAcceptanceStatus: null });
  });

  it("applies a changed status to everyone", () => {
    expect(
      resolveGuestDetails({ ...input, acceptanceStatus: "DECLINED" }, existing),
    ).toMatchObject({
      acceptanceStatus: "DECLINED",
      primaryAcceptanceStatus: "DECLINED",
      secondaryAcceptanceStatus: "DECLINED",
    });
  });

  it("keeps mixed answers that still fit the chosen status", () => {
    expect(
      resolveGuestDetails(input, { ...existing, secondaryAcceptanceStatus: "DECLINED" }),
    ).toMatchObject({
      primaryAcceptanceStatus: "ACCEPTED",
      secondaryAcceptanceStatus: "DECLINED",
    });
  });

  it("forgets a removed guest's dietary needs, and flags a new one as not asked", () => {
    const removed = resolveGuestDetails({ ...input, userType: "SINGLE" }, existing);
    expect(removed).toMatchObject({ secondaryDietary: [], secondaryDietaryNotes: null });

    const added = resolveGuestDetails(
      { ...input, secondaryGuestName: "Sam" },
      { ...existing, secondaryGuestName: null },
    );
    expect(added).toMatchObject({ dietaryAnswered: false });

    // Fixing a typo in the name keeps everything.
    const renamed = resolveGuestDetails({ ...input, secondaryGuestName: "Boo" }, existing);
    expect(renamed).not.toHaveProperty("secondaryDietary");
    expect(renamed).not.toHaveProperty("dietaryAnswered");
  });

  it("asks the guest again when set back to pending", () => {
    expect(
      resolveGuestDetails({ ...input, acceptanceStatus: "PENDING" }, existing).respondedAt,
    ).toBeNull();
  });

  it("adds a third adult to a couple, who has yet to answer", () => {
    const trio = { ...input, userType: "THREE_ADULTS" as const, tertiaryGuestName: "Cy" };

    expect(resolveGuestDetails(trio, existing)).toMatchObject({
      secondaryGuestName: "Sam",
      secondaryAcceptanceStatus: "ACCEPTED",
      tertiaryGuestName: "Cy",
      tertiaryAcceptanceStatus: "PENDING",
      dietaryAnswered: false,
    });
    expect(
      resolveGuestDetails({ ...trio, acceptanceStatus: "DECLINED" }, existing),
    ).toMatchObject({ tertiaryAcceptanceStatus: "DECLINED" });
  });

  it("forgets the third adult when the type changes", () => {
    expect(
      resolveGuestDetails(
        { ...input, userType: "COUPLE" },
        { ...existing, tertiaryGuestName: "Cy", tertiaryAcceptanceStatus: "ACCEPTED" },
      ),
    ).toMatchObject({
      tertiaryGuestName: null,
      tertiaryAcceptanceStatus: null,
      tertiaryDietary: [],
      tertiaryDietaryNotes: null,
    });
  });

  it("needs all three names for three adults, and no third name otherwise", () => {
    const base = { username: "trio", primaryGuestName: "Ada", secondaryGuestName: "Bo" };
    const isValid = (changes: object) => createGuestSchema.safeParse({ ...base, ...changes }).success;

    expect(isValid({ userType: "THREE_ADULTS", tertiaryGuestName: "Cy" })).toBe(true);
    expect(isValid({ userType: "THREE_ADULTS" })).toBe(false);
    expect(
      isValid({ userType: "THREE_ADULTS", secondaryGuestName: "", tertiaryGuestName: "Cy" }),
    ).toBe(false);
    expect(isValid({ userType: "COUPLE", tertiaryGuestName: "Cy" })).toBe(false);
  });

  it("checks the second name against the guest type and lowercases usernames", () => {
    const base = { username: " Ada-L ", primaryGuestName: "Ada" };

    expect(createGuestSchema.parse({ ...base, userType: "SINGLE" })).toMatchObject({
      username: "ada-l",
      acceptanceStatus: "PENDING",
    });
    expect(createGuestSchema.safeParse({ ...base, userType: "COUPLE" }).success).toBe(false);
    expect(
      updateGuestSchema.safeParse({
        ...base,
        userType: "SINGLE",
        acceptanceStatus: "PENDING",
        secondaryGuestName: "Sam",
      }).success,
    ).toBe(false);
  });
});
