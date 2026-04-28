import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureRsvpFlowEnabled } from "@/app/api/rsvp/_shared";
import { db } from "@/lib/db";
import { hashGuestPassword, setGuestSession } from "@/lib/guest-auth";

const setupSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

  const json = await request.json().catch(() => null);
  const parsedBody = setupSchema.safeParse(json);

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const existingGuest = await db.rsvpGuest.findUnique({
    where: { username: parsedBody.data.username },
    select: { id: true, passwordHash: true },
  });

  if (!existingGuest) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }

  if (existingGuest.passwordHash) {
    return NextResponse.json({ error: "Password is already set" }, { status: 409 });
  }

  const passwordHash = await hashGuestPassword(parsedBody.data.password);
  const updatedGuest = await db.rsvpGuest.update({
    where: { id: existingGuest.id },
    data: {
      passwordHash,
      passwordSetAt: new Date(),
    },
    select: { id: true },
  });

  await setGuestSession(updatedGuest.id);

  return NextResponse.json({ ok: true });
}
