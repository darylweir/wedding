import { expect, it } from "vitest";
import { formatNames, guestDisplayName, listRoomSharers } from "@/lib/guest-name";

const single = {
  primaryGuestName: "Ada",
  primaryAcceptanceStatus: "PENDING" as const,
  secondaryGuestName: null,
  secondaryAcceptanceStatus: null,
  tertiaryGuestName: null,
  tertiaryAcceptanceStatus: null,
  children: [],
};

it("names everyone sharing a room except people who aren't coming", () => {
  const couple = {
    primaryGuestName: "Ben",
    primaryAcceptanceStatus: "DECLINED" as const,
    secondaryGuestName: "Cat",
    secondaryAcceptanceStatus: "ACCEPTED" as const,
    tertiaryGuestName: null,
    tertiaryAcceptanceStatus: null,
    children: [{ name: "Dot" }],
  };

  expect(listRoomSharers([single, couple])).toEqual(["Ada", "Cat", "Dot"]);
  expect(listRoomSharers([])).toEqual([]);

  const trio = { ...couple, tertiaryGuestName: "Eve", children: [] };
  expect(listRoomSharers([{ ...trio, tertiaryAcceptanceStatus: "ACCEPTED" }])).toEqual([
    "Cat",
    "Eve",
  ]);
  expect(listRoomSharers([{ ...trio, tertiaryAcceptanceStatus: "DECLINED" }])).toEqual(["Cat"]);
});

it("shows every named guest, but not a plus one", () => {
  const names = { primaryGuestName: "Ada", secondaryGuestName: "Bo", tertiaryGuestName: null };
  expect(guestDisplayName({ ...names, userType: "SINGLE_WITH_PLUS_ONE" })).toBe("Ada");
  expect(guestDisplayName({ ...names, userType: "COUPLE" })).toBe("Ada + Bo");
  expect(
    guestDisplayName({ ...names, userType: "THREE_ADULTS", tertiaryGuestName: "Cy" }),
  ).toBe("Ada + Bo + Cy");
});

it("joins names into a sentence", () => {
  expect(formatNames(["Ada"])).toBe("Ada");
  expect(formatNames(["Ada", "Ben", "Cat"])).toBe("Ada, Ben and Cat");
});
