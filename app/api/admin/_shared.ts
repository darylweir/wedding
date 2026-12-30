import type { Prisma } from "@prisma/client";
import { errorResponse } from "@/app/api/_shared";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { resolveAdminRoomChange } from "@/lib/room-offer";
import { findRoom } from "@/lib/rooms";
import type { RoomOfferState } from "@/lib/rsvp-types";

export type IdParams = {
  params: Promise<{ id: string }>;
};

export async function ensureAdmin() {
  return (await isAdminAuthenticated()) ? null : errorResponse("Unauthorized", 401);
}

/** Look up the requested room and work out the changes to save for a guest. */
export async function assignRoom(
  tx: Prisma.TransactionClient,
  requestedRoomId: string | null,
  existing?: RoomOfferState & { id: string },
) {
  const room = findRoom(requestedRoomId);

  return resolveAdminRoomChange({
    existing,
    requestedRoomId,
    requestedRoom: room && {
      assignmentLimit: room.assignmentLimit,
      otherAssignments: await tx.rsvpGuest.count({
        where: { roomId: room.id, id: { not: existing?.id } },
      }),
    },
  });
}
