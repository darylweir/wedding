import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/app/api/_shared";
import { ensureRsvpFlowEnabled } from "@/app/api/rsvp/_shared";
import { CONTACT_EMAIL } from "@/lib/contact";
import { db } from "@/lib/db";
import { sendPasswordResetEmail } from "@/lib/password-reset";
import { enforceRateLimit, enforceRateLimitFor } from "@/lib/rate-limit";
import { usernameLookupSchema } from "@/lib/username";

const forgotPasswordSchema = z.object({
  username: usernameLookupSchema,
});

export async function POST(request: Request) {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

  const limitedResponse = await enforceRateLimit(request, "guest-forgot-password", 10);
  if (limitedResponse) return limitedResponse;

  const json = await request.json().catch(() => null);
  const parsedBody = forgotPasswordSchema.safeParse(json);
  if (!parsedBody.success) return errorResponse("Invalid request", 400);

  const guest = await db.rsvpGuest.findUnique({
    where: { username: parsedBody.data.username },
    select: {
      id: true,
      username: true,
      primaryGuestName: true,
      email: true,
      passwordHash: true,
      passwordSetAt: true,
    },
  });

  if (!guest) return errorResponse("Guest not found", 404);
  if (!guest.passwordHash) {
    return errorResponse("You don't have a password yet. Reload the page to choose one.", 409);
  }

  const { email } = guest;
  if (!email) return NextResponse.json({ status: "NO_EMAIL" });

  // Stops anyone filling a guest's inbox, whatever address the requests come from.
  const guestLimitedResponse = await enforceRateLimitFor(guest.id, "guest-reset-email", 3);
  if (guestLimitedResponse) return guestLimitedResponse;

  if ((await sendPasswordResetEmail({ ...guest, email })) !== "SENT") {
    return errorResponse(
      `We couldn't send the reset email. Please email ${CONTACT_EMAIL} or text us, and we'll reset your password.`,
      502,
    );
  }

  // The address isn't included, because anyone who knows the username can see this.
  return NextResponse.json({ status: "SENT" });
}
