import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getGuestSession } from "@/lib/guest-auth";
import { listRoomSharers } from "@/lib/guest-name";
import { hasActiveRoomOffer } from "@/lib/room-offer";
import { findRoom } from "@/lib/rooms";
import { isRsvpClosed, RSVP_CLOSED_MESSAGE } from "@/lib/rsvp-deadline";
import { isRsvpFlowEnabled } from "@/lib/rsvp-feature";
import type { RoomOfferState } from "@/lib/rsvp-types";
import { serializeGuest } from "@/lib/serialize-guest";

export function ensureRsvpFlowEnabled() {
  if (!isRsvpFlowEnabled()) {
    return NextResponse.json({ error: "RSVP flow is disabled" }, { status: 404 });
  }

  return null;
}

export function ensureRsvpOpen() {
  if (isRsvpClosed()) {
    return NextResponse.json({ error: RSVP_CLOSED_MESSAGE }, { status: 403 });
  }

  return null;
}

export async function requireGuestSession() {
  const session = await getGuestSession();

  if (!session) {
    return {
      guestId: null,
      unauthorizedResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const guest = await db.rsvpGuest.findUnique({
    where: { id: session.guestId },
    select: { passwordHash: true, passwordSetAt: true },
  });

  if (
    !guest?.passwordHash ||
    (guest.passwordSetAt?.getTime() ?? 0) !== session.passwordSetAt
  ) {
    return {
      guestId: null,
      unauthorizedResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return {
    guestId: session.guestId,
    unauthorizedResponse: null,
  };
}

/** Prepare a guest's own record for the browser, adding their room and who shares it. */
export async function toInvitation<T extends RoomOfferState & { id: string }>(guest: T) {
  const sharers = hasActiveRoomOffer(guest)
    ? await db.rsvpGuest.findMany({
        where: {
          roomId: guest.roomId,
          id: { not: guest.id },
          roomOfferStatus: { in: ["OFFERED", "ACCEPTED"] },
        },
        orderBy: { createdAt: "asc" },
        select: {
          primaryGuestName: true,
          primaryAcceptanceStatus: true,
          secondaryGuestName: true,
          secondaryAcceptanceStatus: true,
          tertiaryGuestName: true,
          tertiaryAcceptanceStatus: true,
          children: { orderBy: { createdAt: "asc" }, select: { name: true } },
        },
      })
    : [];

  return {
    ...serializeGuest(guest),
    room: findRoom(guest.roomId),
    roomSharers: listRoomSharers(sharers),
  };
}
