import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getGuestSessionGuestId } from "@/lib/guest-auth";
import { isRsvpFlowEnabled } from "@/lib/rsvp-feature";

export function ensureRsvpFlowEnabled() {
  if (!isRsvpFlowEnabled()) {
    return NextResponse.json({ error: "RSVP flow is disabled" }, { status: 404 });
  }

  return null;
}

export async function requireGuestSession() {
  const guestId = await getGuestSessionGuestId();

  if (!guestId) {
    return {
      guestId: null,
      unauthorizedResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const guest = await db.rsvpGuest.findUnique({
    where: { id: guestId },
    select: { passwordHash: true },
  });

  if (!guest?.passwordHash) {
    return {
      guestId: null,
      unauthorizedResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return {
    guestId,
    unauthorizedResponse: null,
  };
}
