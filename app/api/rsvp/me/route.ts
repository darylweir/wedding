import { NextResponse } from "next/server";
import { ensureRsvpFlowEnabled, requireGuestSession } from "@/app/api/rsvp/_shared";
import { db } from "@/lib/db";
import { serializeGuest } from "@/lib/serialize-guest";

export async function GET() {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

  const { guestId, unauthorizedResponse } = await requireGuestSession();
  if (unauthorizedResponse) return unauthorizedResponse;

  const guest = await db.rsvpGuest.findUnique({
    where: { id: guestId },
    include: {
      children: {
        orderBy: { createdAt: "asc" },
      },
      room: true,
    },
  });

  if (!guest) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }

  return NextResponse.json({ guest: serializeGuest(guest) });
}
