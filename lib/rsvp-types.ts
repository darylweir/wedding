import type {
  AcceptanceStatus,
  Room,
  RoomOfferStatus,
  RsvpChild,
  RsvpGuest,
  RsvpUserType,
} from "@prisma/client";

// Types only, so this file is safe to import from client components.
// Dates are strings here because they reach the browser as JSON.
export type { AcceptanceStatus, RoomOfferStatus, RsvpUserType };

export const ACCEPTANCE_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "DECLINED",
] as const satisfies readonly AcceptanceStatus[];

export const RSVP_USER_TYPES = [
  "SINGLE",
  "COUPLE",
  "SINGLE_WITH_PLUS_ONE",
] as const satisfies readonly RsvpUserType[];

export type HouseholdNames = Pick<
  RsvpGuest,
  "userType" | "primaryGuestName" | "secondaryGuestName"
>;

export type RoomNights = Pick<
  RsvpGuest,
  "wantsFridayNight" | "wantsSaturdayNight" | "wantsSundayNight"
>;

export type RoomOfferState = Pick<RsvpGuest, "roomId" | "roomOfferStatus">;

export type RoomDetails = Pick<
  Room,
  "id" | "name" | "floor" | "hasEnsuiteBathroom" | "bedType" | "allowsCampBedsForChildren"
>;

/** What a logged-in guest sees of their own invitation. */
export type Invitation = HouseholdNames &
  RoomNights &
  RoomOfferState &
  Pick<
    RsvpGuest,
    | "id"
    | "username"
    | "primaryAcceptanceStatus"
    | "secondaryAcceptanceStatus"
    | "bringingChildren"
  > & {
    respondedAt: string | null;
    room: RoomDetails | null;
    children: Array<Pick<RsvpChild, "id" | "name" | "age" | "dietaryPreferences">>;
  };

export type AdminRoom = RoomDetails &
  Pick<Room, "assignmentLimit"> & {
    assignedCount: number;
  };

export type AdminGuest = HouseholdNames &
  RoomNights &
  Pick<
    RsvpGuest,
    | "id"
    | "username"
    | "acceptanceStatus"
    | "primaryAcceptanceStatus"
    | "secondaryAcceptanceStatus"
    | "roomOfferStatus"
  > & {
    respondedAt: string | null;
    childCount: number;
    roomName: string | null;
    createdAt: string;
    updatedAt: string;
  };

export type GuestLink = HouseholdNames & Pick<RsvpGuest, "id" | "username">;
export type DeclinedRoomGuest = GuestLink & Pick<RsvpGuest, "roomOfferStatus">;
export type AssignedRoomGuest = DeclinedRoomGuest & RoomNights;

export type AdminRoomOffer = Pick<
  Room,
  "id" | "name" | "floor" | "bedType" | "assignmentLimit"
> & {
  assignedGuests: AssignedRoomGuest[];
  declinedByGuests: DeclinedRoomGuest[];
};
