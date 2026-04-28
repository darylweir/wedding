import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureRsvpFlowEnabled } from "@/app/api/rsvp/_shared";
import { db } from "@/lib/db";
import { setGuestSession, verifyGuestPassword } from "@/lib/guest-auth";

const loginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

  const json = await request.json().catch(() => null);
  const parsedBody = loginSchema.safeParse(json);

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const guest = await db.rsvpGuest.findUnique({
    where: { username: parsedBody.data.username },
    select: { id: true, passwordHash: true },
  });

  if (!guest || !guest.passwordHash) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  const isPasswordValid = await verifyGuestPassword(
    parsedBody.data.password,
    guest.passwordHash,
  );

  if (!isPasswordValid) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  await setGuestSession(guest.id);

  return NextResponse.json({ ok: true });
}
