import type {
  AcceptanceStatus,
  DietaryRequirement,
  RoomOfferStatus,
  RsvpChild,
  RsvpGuest,
  RsvpUserType,
} from "@prisma/client";
import type { Room } from "@/lib/rooms";

// Types only, so this file is safe to import from client components.
// Dates are strings here because they reach the browser as JSON.
export type { AcceptanceStatus, DietaryRequirement, RoomOfferStatus, RsvpUserType };

export const ACCEPTANCE_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "DECLINED",
] as const satisfies readonly AcceptanceStatus[];

export const RSVP_USER_TYPES = [
  "SINGLE",
  "COUPLE",
  "SINGLE_WITH_PLUS_ONE",
  "THREE_ADULTS",
] as const satisfies readonly RsvpUserType[];

/** Whether the second guest is invited by name and answers for themselves, unlike a plus one. */
export function hasNamedSecondGuest(userType: RsvpUserType) {
  return userType === "COUPLE" || userType === "THREE_ADULTS";
}

export type HouseholdNames = Pick<
  RsvpGuest,
  "userType" | "primaryGuestName" | "secondaryGuestName" | "tertiaryGuestName"
>;

export type RoomNights = Pick<
  RsvpGuest,
  "wantsFridayNight" | "wantsSaturdayNight" | "wantsSundayNight"
>;

export type AdultDietary = Pick<
  RsvpGuest,
  | "primaryDietary"
  | "primaryDietaryNotes"
  | "secondaryDietary"
  | "secondaryDietaryNotes"
  | "tertiaryDietary"
  | "tertiaryDietaryNotes"
  | "dietaryAnswered"
>;

export type ChildDetails = Pick<
  RsvpChild,
  "id" | "name" | "age" | "dietary" | "dietaryPreferences" | "needsMeal"
>;

export type RoomOfferState = Pick<RsvpGuest, "roomId" | "roomOfferStatus">;

/** What a logged-in guest sees of their own invitation. */
export type Invitation = HouseholdNames &
  RoomNights &
  RoomOfferState &
  AdultDietary &
  Pick<
    RsvpGuest,
    | "id"
    | "username"
    | "primaryAcceptanceStatus"
    | "secondaryAcceptanceStatus"
    | "tertiaryAcceptanceStatus"
    | "bringingChildren"
    | "email"
  > & {
    respondedAt: string | null;
    room: Room | null;
    /** Names from other RSVPs that have been offered, or have accepted, the same room. */
    roomSharers: string[];
    children: ChildDetails[];
  };

export type AdminGuest = HouseholdNames &
  RoomNights &
  AdultDietary &
  Pick<
    RsvpGuest,
    | "id"
    | "username"
    | "acceptanceStatus"
    | "primaryAcceptanceStatus"
    | "secondaryAcceptanceStatus"
    | "tertiaryAcceptanceStatus"
    | "roomOfferStatus"
    | "email"
  > & {
    respondedAt: string | null;
    childCount: number;
    children: ChildDetails[];
    roomName: string | null;
    createdAt: string;
    updatedAt: string;
  };

export type GuestLink = HouseholdNames & Pick<RsvpGuest, "id" | "username">;
export type DeclinedRoomGuest = GuestLink & Pick<RsvpGuest, "roomOfferStatus">;
export type AssignedRoomGuest = DeclinedRoomGuest & RoomNights;

export type AdminRoomOffer = Room & {
  assignedGuests: AssignedRoomGuest[];
  declinedByGuests: DeclinedRoomGuest[];
};
