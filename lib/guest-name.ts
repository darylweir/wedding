import type { HouseholdNames } from "@/lib/rsvp-types";

export function guestDisplayName(guest: HouseholdNames) {
  return guest.userType === "COUPLE" && guest.secondaryGuestName
    ? `${guest.primaryGuestName} + ${guest.secondaryGuestName}`
    : guest.primaryGuestName;
}
