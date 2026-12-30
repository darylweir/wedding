import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureRsvpFlowEnabled } from "@/app/api/rsvp/_shared";
import { enforceRateLimit } from "@/lib/rate-limit";
import { usernameLookupSchema } from "@/lib/username";

const lookupSchema = z.object({
  username: usernameLookupSchema,
});

export async function POST(request: Request) {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

  const limitedResponse = await enforceRateLimit(request, "guest-lookup", 30);
  if (limitedResponse) return limitedResponse;

  const json = await request.json().catch(() => null);
  const parsedBody = lookupSchema.safeParse(json);

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const guest = await db.rsvpGuest.findUnique({
    where: { username: parsedBody.data.username },
    select: { id: true, passwordHash: true },
  });

  if (!guest) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }

  return NextResponse.json({
    exists: true,
    passwordIsSet: Boolean(guest.passwordHash),
  });
}
