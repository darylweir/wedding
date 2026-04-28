import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ensureRsvpFlowEnabled } from "@/app/api/rsvp/_shared";

const lookupSchema = z.object({
  username: z.string().trim().min(1).max(64),
});

export async function POST(request: Request) {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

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
