import type { AcceptanceStatus, HouseholdNames } from "@/lib/rsvp-types";

export function guestDisplayName(guest: HouseholdNames) {
  return guest.userType === "COUPLE" && guest.secondaryGuestName
    ? `${guest.primaryGuestName} + ${guest.secondaryGuestName}`
    : guest.primaryGuestName;
}

type RoomSharer = {
  primaryGuestName: string;
  primaryAcceptanceStatus: AcceptanceStatus;
  secondaryGuestName: string | null;
  secondaryAcceptanceStatus: AcceptanceStatus | null;
  children: Array<{ name: string }>;
};

/** Everyone in these households who might be staying, leaving out anyone who isn't coming. */
export function listRoomSharers(households: RoomSharer[]) {
  return households.flatMap((household) => [
    ...(household.primaryAcceptanceStatus === "DECLINED" ? [] : [household.primaryGuestName]),
    ...(household.secondaryGuestName && household.secondaryAcceptanceStatus !== "DECLINED"
      ? [household.secondaryGuestName]
      : []),
    ...household.children.map((child) => child.name),
  ]);
}

const nameList = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** Join names as "Ada, Ben and Cat". */
export function formatNames(names: string[]) {
  return nameList.format(names);
}
