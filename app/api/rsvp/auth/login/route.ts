import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureRsvpFlowEnabled } from "@/app/api/rsvp/_shared";
import { db } from "@/lib/db";
import { setGuestSession, verifyGuestPassword } from "@/lib/guest-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { usernameLookupSchema } from "@/lib/username";

const loginSchema = z.object({
  username: usernameLookupSchema,
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

  const limitedResponse = await enforceRateLimit(request, "guest-login", 20);
  if (limitedResponse) return limitedResponse;

  const json = await request.json().catch(() => null);
  const parsedBody = loginSchema.safeParse(json);

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const guest = await db.rsvpGuest.findUnique({
    where: { username: parsedBody.data.username },
    select: { id: true, passwordHash: true, passwordSetAt: true },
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

  await setGuestSession(guest.id, guest.passwordSetAt);

  return NextResponse.json({ ok: true });
}
