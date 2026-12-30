import { NextResponse } from "next/server";
import { errorResponse, ruleErrorResponse } from "@/app/api/_shared";
import { assignRoom, ensureAdmin, type IdParams } from "@/app/api/admin/_shared";
import { resolveGuestDetails, updateGuestSchema } from "@/lib/admin-rsvp";
import { db } from "@/lib/db";
import { releaseRoom } from "@/lib/room-offer";
import { RuleError } from "@/lib/rule-error";
import { serializeGuest } from "@/lib/serialize-guest";

export async function PATCH(request: Request, { params }: IdParams) {
  const unauthorizedResponse = await ensureAdmin();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { id } = await params;
  const json = await request.json().catch(() => null);
  const parsedBody = updateGuestSchema.safeParse(json);
  if (!parsedBody.success) return errorResponse("Invalid request", 400);

  const { roomId, markRoomRejected, ...input } = parsedBody.data;

  try {
    const guest = await db.$transaction(async (tx) => {
      const existing = await tx.rsvpGuest.findUnique({ where: { id } });
      if (!existing) throw new RuleError("RSVP user not found", 404);
      if (markRoomRejected && !existing.roomId) {
        throw new RuleError("No assigned room to reject", 409);
      }

      const roomChange = markRoomRejected
        ? releaseRoom(existing.roomId)
        : await assignRoom(tx, roomId ?? null, existing);

      return tx.rsvpGuest.update({
        where: { id },
        data: { ...resolveGuestDetails(input, existing), ...roomChange },
      });
    });

    return NextResponse.json({ guest: serializeGuest(guest) });
  } catch (error) {
    return ruleErrorResponse(error) ?? errorResponse("Could not update RSVP user", 409);
  }
}

export async function DELETE(_request: Request, { params }: IdParams) {
  const unauthorizedResponse = await ensureAdmin();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { id } = await params;
  const deletedGuest = await db.rsvpGuest.delete({ where: { id } }).catch(() => null);
  if (!deletedGuest) return errorResponse("RSVP user not found", 404);

  return NextResponse.json({ ok: true });
}
