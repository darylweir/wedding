import { after, NextResponse } from "next/server";
import { errorResponse, ruleErrorResponse } from "@/app/api/_shared";
import {
  ensureRsvpFlowEnabled,
  ensureRsvpOpen,
  requireGuestSession,
  toInvitation,
} from "@/app/api/rsvp/_shared";
import { db } from "@/lib/db";
import { sendConfirmationEmail } from "@/lib/rsvp-email";
import { resolveSubmission, submissionSchema } from "@/lib/rsvp-submission";

export async function POST(request: Request) {
  const blockedResponse = ensureRsvpFlowEnabled() ?? ensureRsvpOpen();
  if (blockedResponse) return blockedResponse;

  const { guestId, unauthorizedResponse } = await requireGuestSession();
  if (unauthorizedResponse) return unauthorizedResponse;

  const json = await request.json().catch(() => null);
  const parsedBody = submissionSchema.safeParse(json);
  if (!parsedBody.success) {
    return errorResponse(parsedBody.error.issues[0]?.message ?? "Invalid request", 400);
  }

  const household = await db.rsvpGuest.findUnique({
    where: { id: guestId },
    select: {
      userType: true,
      secondaryGuestName: true,
      tertiaryGuestName: true,
      roomId: true,
      roomOfferStatus: true,
      respondedAt: true,
    },
  });
  if (!household) return errorResponse("Guest not found", 404);

  let changes: ReturnType<typeof resolveSubmission>;
  try {
    changes = resolveSubmission(household, parsedBody.data);
  } catch (error) {
    const response = ruleErrorResponse(error);
    if (response) return response;
    throw error;
  }

  const [, , guest] = await db.$transaction([
    db.rsvpChild.deleteMany({ where: { rsvpGuestId: guestId } }),
    db.rsvpChild.createMany({
      data: changes.children.map((child) => ({ ...child, rsvpGuestId: guestId })),
    }),
    db.rsvpGuest.update({
      where: { id: guestId },
      data: { ...changes.guest, respondedAt: new Date() },
      include: {
        children: {
          orderBy: { createdAt: "asc" },
        },
      },
    }),
  ]);

  const invitation = await toInvitation(guest);
  // Sent after the response, so a slow or failed email can't hold up the RSVP.
  after(() => sendConfirmationEmail(invitation, { isUpdate: household.respondedAt !== null }));

  return NextResponse.json({ guest: invitation, ok: true });
}
