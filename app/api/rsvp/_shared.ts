import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getGuestSession } from "@/lib/guest-auth";
import { isRsvpClosed, RSVP_CLOSED_MESSAGE } from "@/lib/rsvp-deadline";
import { isRsvpFlowEnabled } from "@/lib/rsvp-feature";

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
