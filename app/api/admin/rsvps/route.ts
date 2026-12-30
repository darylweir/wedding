import { NextResponse } from "next/server";
import { errorResponse, ruleErrorResponse } from "@/app/api/_shared";
import { assignRoom, ensureAdmin } from "@/app/api/admin/_shared";
import { createGuestSchema, resolveGuestDetails } from "@/lib/admin-rsvp";
import { db } from "@/lib/db";
import { serializeGuest } from "@/lib/serialize-guest";

export async function POST(request: Request) {
  const unauthorizedResponse = await ensureAdmin();
  if (unauthorizedResponse) return unauthorizedResponse;

  const json = await request.json().catch(() => null);
  const parsedBody = createGuestSchema.safeParse(json);
  if (!parsedBody.success) return errorResponse("Invalid request", 400);

  const { roomId, ...input } = parsedBody.data;

  try {
    const guest = await db.$transaction(async (tx) =>
      tx.rsvpGuest.create({
        data: { ...resolveGuestDetails(input), ...(await assignRoom(tx, roomId ?? null)) },
      }),
    );

    return NextResponse.json({ guest: serializeGuest(guest) }, { status: 201 });
  } catch (error) {
    return (
      ruleErrorResponse(error) ??
      errorResponse("Could not create RSVP user (username may already exist)", 409)
    );
  }
}
