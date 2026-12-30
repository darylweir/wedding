import { expect, it } from "vitest";
import { formatNames, listRoomSharers } from "@/lib/guest-name";

const single = {
  primaryGuestName: "Ada",
  primaryAcceptanceStatus: "PENDING" as const,
  secondaryGuestName: null,
  secondaryAcceptanceStatus: null,
  children: [],
};

it("names everyone sharing a room except people who aren't coming", () => {
  const couple = {
    primaryGuestName: "Ben",
    primaryAcceptanceStatus: "DECLINED" as const,
    secondaryGuestName: "Cat",
    secondaryAcceptanceStatus: "ACCEPTED" as const,
    children: [{ name: "Dot" }],
  };

  expect(listRoomSharers([single, couple])).toEqual(["Ada", "Cat", "Dot"]);
  expect(listRoomSharers([])).toEqual([]);
});

it("joins names into a sentence", () => {
  expect(formatNames(["Ada"])).toBe("Ada");
  expect(formatNames(["Ada", "Ben", "Cat"])).toBe("Ada, Ben and Cat");
});
