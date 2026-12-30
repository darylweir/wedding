import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureRsvpFlowEnabled } from "@/app/api/rsvp/_shared";
import { db } from "@/lib/db";
import { hashGuestPassword, setGuestSession } from "@/lib/guest-auth";
import { normalizeInviteCode } from "@/lib/invite-code";
import { enforceRateLimit } from "@/lib/rate-limit";
import { usernameLookupSchema } from "@/lib/username";

const setupSchema = z.object({
  username: usernameLookupSchema,
  password: z.string().min(8).max(128),
  inviteCode: z.string().min(1).max(32).transform(normalizeInviteCode),
});

export async function POST(request: Request) {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

  const limitedResponse = await enforceRateLimit(request, "guest-setup", 20);
  if (limitedResponse) return limitedResponse;

  const json = await request.json().catch(() => null);
  const parsedBody = setupSchema.safeParse(json);

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const existingGuest = await db.rsvpGuest.findUnique({
    where: { username: parsedBody.data.username },
    select: { id: true, passwordHash: true, inviteCode: true },
  });

  if (!existingGuest) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }

  if (existingGuest.passwordHash) {
    return NextResponse.json({ error: "Password is already set" }, { status: 409 });
  }

  if (existingGuest.inviteCode !== parsedBody.data.inviteCode) {
    return NextResponse.json(
      { error: "That invite code doesn't match. Please check your invitation." },
      { status: 403 },
    );
  }

  const passwordHash = await hashGuestPassword(parsedBody.data.password);
  const passwordSetAt = new Date();
  // Only succeeds if nobody has set a password since the check above.
  const { count } = await db.rsvpGuest.updateMany({
    where: { id: existingGuest.id, passwordHash: null },
    data: {
      passwordHash,
      passwordSetAt,
    },
  });

  if (count === 0) {
    return NextResponse.json({ error: "Password is already set" }, { status: 409 });
  }

  await setGuestSession(existingGuest.id, passwordSetAt);

  return NextResponse.json({ ok: true });
}
