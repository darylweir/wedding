import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/app/api/_shared";
import { ensureRsvpFlowEnabled } from "@/app/api/rsvp/_shared";
import { db } from "@/lib/db";
import { hashGuestPassword, setGuestSession } from "@/lib/guest-auth";
import { findGuestByResetToken, RESET_LINK_INVALID_MESSAGE } from "@/lib/password-reset";
import { enforceRateLimit } from "@/lib/rate-limit";

const resetPasswordSchema = z.object({
  token: z.string().min(1).max(1024),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

  const limitedResponse = await enforceRateLimit(request, "guest-reset-password", 20);
  if (limitedResponse) return limitedResponse;

  const json = await request.json().catch(() => null);
  const parsedBody = resetPasswordSchema.safeParse(json);
  if (!parsedBody.success) return errorResponse("Invalid request", 400);

  const guest = await findGuestByResetToken(parsedBody.data.token);
  if (!guest) return errorResponse(RESET_LINK_INVALID_MESSAGE, 410);

  const passwordHash = await hashGuestPassword(parsedBody.data.password);
  const passwordSetAt = new Date();
  // Only succeeds if the password hasn't changed since the check above, so a link works once.
  const { count } = await db.rsvpGuest.updateMany({
    where: { id: guest.id, passwordHash: guest.passwordHash },
    data: { passwordHash, passwordSetAt },
  });
  if (count === 0) return errorResponse(RESET_LINK_INVALID_MESSAGE, 410);

  await setGuestSession(guest.id, passwordSetAt);

  return NextResponse.json({ ok: true });
}
