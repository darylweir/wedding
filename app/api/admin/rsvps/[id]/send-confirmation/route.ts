import { NextResponse } from "next/server";
import { errorResponse } from "@/app/api/_shared";
import { ensureAdmin, type IdParams } from "@/app/api/admin/_shared";
import { toInvitation } from "@/app/api/rsvp/_shared";
import { db } from "@/lib/db";
import { sendConfirmationEmail } from "@/lib/rsvp-email";

export async function POST(_request: Request, { params }: IdParams) {
  const unauthorizedResponse = await ensureAdmin();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { id } = await params;
  const guest = await db.rsvpGuest.findUnique({
    where: { id },
    include: { children: { orderBy: { createdAt: "asc" } } },
  });

  if (!guest) return errorResponse("RSVP user not found", 404);
  if (!guest.respondedAt) return errorResponse("This guest hasn't sent their RSVP yet", 409);
  if (!guest.email) return errorResponse("This guest hasn't given an email address", 409);

  const result = await sendConfirmationEmail(await toInvitation(guest), { isUpdate: false });
  if (result === "SKIPPED") {
    return errorResponse("Email isn't set up here: RESEND_API_KEY is missing", 503);
  }
  if (result === "FAILED") {
    return errorResponse("The email could not be sent. The server logs say why.", 502);
  }

  return NextResponse.json({ ok: true, email: guest.email });
}
