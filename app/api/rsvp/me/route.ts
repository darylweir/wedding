import { AcceptanceStatus, RsvpUserType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureRsvpFlowEnabled, requireGuestSession } from "@/app/api/rsvp/_shared";
import { db } from "@/lib/db";
import { serializeGuest } from "@/lib/serialize-guest";

const decisionSchema = z.object({
  primaryAcceptanceStatus: z.enum(["ACCEPTED", "DECLINED"]),
  bringingPlusOne: z.boolean().optional(),
  secondaryGuestName: z.string().trim().max(120).optional().nullable(),
  secondaryAcceptanceStatus: z.enum(["ACCEPTED", "DECLINED"]).optional().nullable(),
});

function deriveAggregateStatus(statuses: AcceptanceStatus[]) {
  if (statuses.some((status) => status === AcceptanceStatus.ACCEPTED)) {
    return AcceptanceStatus.ACCEPTED;
  }

  if (statuses.every((status) => status === AcceptanceStatus.DECLINED)) {
    return AcceptanceStatus.DECLINED;
  }

  return AcceptanceStatus.PENDING;
}

export async function GET() {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

  const { guestId, unauthorizedResponse } = await requireGuestSession();
  if (unauthorizedResponse || !guestId) {
    return unauthorizedResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const guest = await db.rsvpGuest.findUnique({
    where: { id: guestId },
    include: {
      children: {
        orderBy: { createdAt: "asc" },
      },
      room: true,
    },
  });

  if (!guest) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }

  return NextResponse.json({ guest: serializeGuest(guest) });
}

export async function PATCH(request: Request) {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

  const { guestId, unauthorizedResponse } = await requireGuestSession();
  if (unauthorizedResponse || !guestId) {
    return unauthorizedResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsedBody = decisionSchema.safeParse(json);

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const guest = await db.rsvpGuest.findUnique({
    where: { id: guestId },
    select: {
      id: true,
      userType: true,
      secondaryGuestName: true,
      primaryAcceptanceStatus: true,
      secondaryAcceptanceStatus: true,
    },
  });

  if (!guest) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }

  const primaryStatus = parsedBody.data.primaryAcceptanceStatus as AcceptanceStatus;
  const trimmedSecondaryName = parsedBody.data.secondaryGuestName?.trim() || null;
  const secondaryStatus =
    parsedBody.data.secondaryAcceptanceStatus as AcceptanceStatus | null;

  let nextSecondaryName: string | null = null;
  let nextSecondaryStatus: AcceptanceStatus | null = null;
  const statuses: AcceptanceStatus[] = [primaryStatus];

  if (guest.userType === RsvpUserType.COUPLE) {
    const coupleName = guest.secondaryGuestName?.trim() || trimmedSecondaryName;

    if (!coupleName) {
      return NextResponse.json(
        { error: "Second guest name is required for couple invitations" },
        { status: 400 },
      );
    }

    if (!secondaryStatus) {
      return NextResponse.json(
        { error: "Please choose attendance for both invited guests" },
        { status: 400 },
      );
    }

    nextSecondaryName = coupleName;
    nextSecondaryStatus = secondaryStatus;
    statuses.push(secondaryStatus);
  } else if (guest.userType === RsvpUserType.SINGLE_WITH_PLUS_ONE) {
    if (typeof parsedBody.data.bringingPlusOne !== "boolean") {
      return NextResponse.json(
        { error: "Please confirm whether you are bringing a plus one" },
        { status: 400 },
      );
    }

    if (parsedBody.data.bringingPlusOne) {
      if (primaryStatus === AcceptanceStatus.DECLINED) {
        return NextResponse.json(
          { error: "You can only bring a plus one if the primary guest accepts" },
          { status: 400 },
        );
      }

      if (!trimmedSecondaryName) {
        return NextResponse.json(
          { error: "Please provide the name of your plus one" },
          { status: 400 },
        );
      }

      nextSecondaryName = trimmedSecondaryName;
      nextSecondaryStatus = AcceptanceStatus.ACCEPTED;
      statuses.push(AcceptanceStatus.ACCEPTED);
    }
  }

  const acceptanceStatus = deriveAggregateStatus(statuses);

  const updatedGuest = await db.$transaction(async (tx) => {
    if (acceptanceStatus === AcceptanceStatus.DECLINED) {
      await tx.rsvpChild.deleteMany({
        where: { rsvpGuestId: guestId },
      });
    }

    return tx.rsvpGuest.update({
      where: { id: guestId },
      data: {
        primaryAcceptanceStatus: primaryStatus,
        secondaryGuestName: nextSecondaryName,
        secondaryAcceptanceStatus: nextSecondaryStatus,
        acceptanceStatus,
        bringingChildren:
          acceptanceStatus === AcceptanceStatus.DECLINED ? null : undefined,
        respondedAt: null,
      },
      include: {
        children: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  });

  return NextResponse.json({ guest: serializeGuest(updatedGuest) });
}
