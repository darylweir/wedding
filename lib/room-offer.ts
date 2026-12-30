import { RuleError } from "@/lib/rule-error";
import type { RoomOfferState } from "@/lib/rsvp-types";

export type RoomDecision = "FULL_WEEKEND" | "SELECTED_NIGHTS" | "DECLINED";
export type NightChoices = { friday: boolean; saturday: boolean; sunday: boolean };

const NO_NIGHTS = {
  wantsFridayNight: null,
  wantsSaturdayNight: null,
  wantsSundayNight: null,
};

export function hasActiveRoomOffer(guest: RoomOfferState) {
  return (
    Boolean(guest.roomId) &&
    (guest.roomOfferStatus === "OFFERED" || guest.roomOfferStatus === "ACCEPTED")
  );
}

/** Free the room for someone else, remembering who turned it down. */
export function releaseRoom(roomId: string | null) {
  return {
    roomId: null,
    roomOfferStatus: "REJECTED" as const,
    lastRejectedRoomId: roomId,
    ...NO_NIGHTS,
  };
}

type RoomReply = {
  /** Whether anyone in the household is coming. The room is released if not. */
  isAttending: boolean;
  roomDecision?: RoomDecision;
  nights?: NightChoices;
};

/** Work out room changes from a guest's RSVP, or null when they have no offer. */
export function resolveRoomReply(guest: RoomOfferState, reply: RoomReply) {
  if (!hasActiveRoomOffer(guest)) return null;
  if (!reply.isAttending || reply.roomDecision === "DECLINED") return releaseRoom(guest.roomId);

  if (!reply.roomDecision) {
    throw new RuleError("Please choose whether you want the offered room");
  }

  const nights =
    reply.roomDecision === "FULL_WEEKEND"
      ? { friday: true, saturday: true, sunday: true }
      : reply.nights;

  if (!nights?.friday && !nights?.saturday && !nights?.sunday) {
    throw new RuleError("Please select at least one night");
  }

  return {
    roomId: guest.roomId,
    roomOfferStatus: "ACCEPTED" as const,
    wantsFridayNight: nights.friday,
    wantsSaturdayNight: nights.saturday,
    wantsSundayNight: nights.sunday,
  };
}

type AdminRoomChange = {
  existing?: RoomOfferState;
  requestedRoomId: string | null;
  /** The requested room, with how many other RSVPs are assigned to it. */
  requestedRoom: { assignmentLimit: number; otherAssignments: number } | null;
};

/** Work out room changes when an admin saves a guest. */
export function resolveAdminRoomChange({
  existing,
  requestedRoomId,
  requestedRoom,
}: AdminRoomChange) {
  if (!requestedRoomId) {
    return {
      roomId: null,
      roomOfferStatus:
        existing?.roomOfferStatus === "REJECTED" ? ("REJECTED" as const) : ("NONE" as const),
      ...NO_NIGHTS,
    };
  }

  if (requestedRoomId === existing?.roomId) {
    // Same room: keep the guest's answer and nights.
    return {
      roomId: requestedRoomId,
      roomOfferStatus:
        existing.roomOfferStatus === "ACCEPTED" ? ("ACCEPTED" as const) : ("OFFERED" as const),
    };
  }

  if (!requestedRoom) throw new RuleError("Assigned room not found", 404);
  if (requestedRoom.otherAssignments >= requestedRoom.assignmentLimit) {
    throw new RuleError("Room is already at assignment capacity", 409);
  }

  // A new room is a new offer, so the guest must respond again.
  return { roomId: requestedRoomId, roomOfferStatus: "OFFERED" as const, ...NO_NIGHTS };
}
