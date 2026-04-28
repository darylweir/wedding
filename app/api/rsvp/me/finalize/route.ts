import { AcceptanceStatus, RsvpUserType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureRsvpFlowEnabled, requireGuestSession } from "@/app/api/rsvp/_shared";
import { db } from "@/lib/db";

const finalizeSchema = z.object({
  primaryAcceptanceStatus: z.enum(["ACCEPTED", "DECLINED"]),
  bringingPlusOne: z.boolean().optional(),
  secondaryGuestName: z.string().trim().max(120).optional().nullable(),
  secondaryAcceptanceStatus: z.enum(["ACCEPTED", "DECLINED"]).optional().nullable(),
  bringingChildren: z.boolean().optional(),
  children: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        age: z.number().int().min(0).max(17),
        dietaryPreferences: z.string().trim().max(300).optional().nullable(),
      }),
    )
    .default([]),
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

export async function POST(request: Request) {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

  const { guestId, unauthorizedResponse } = await requireGuestSession();
  if (unauthorizedResponse || !guestId) {
    return unauthorizedResponse ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsedBody = finalizeSchema.safeParse(json);

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const guest = await db.rsvpGuest.findUnique({
    where: { id: guestId },
    select: {
      id: true,
      userType: true,
      secondaryGuestName: true,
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
  const atLeastOneAccepted = acceptanceStatus === AcceptanceStatus.ACCEPTED;

  if (atLeastOneAccepted && typeof parsedBody.data.bringingChildren !== "boolean") {
    return NextResponse.json(
      { error: "Please answer the children question first" },
      { status: 400 },
    );
  }

  if (parsedBody.data.bringingChildren && parsedBody.data.children.length === 0) {
    return NextResponse.json(
      { error: "Please add children details before finalizing" },
      { status: 400 },
    );
  }

  if (!atLeastOneAccepted && parsedBody.data.children.length > 0) {
    return NextResponse.json(
      { error: "Children details are only needed when someone is attending" },
      { status: 400 },
    );
  }

  const updatedGuest = await db.$transaction(async (tx) => {
    if (!atLeastOneAccepted || !parsedBody.data.bringingChildren) {
      await tx.rsvpChild.deleteMany({
        where: { rsvpGuestId: guestId },
      });
    } else {
      await tx.rsvpChild.deleteMany({
        where: { rsvpGuestId: guestId },
      });
      await tx.rsvpChild.createMany({
        data: parsedBody.data.children.map((child) => ({
          rsvpGuestId: guestId,
          name: child.name.trim(),
          age: child.age,
          dietaryPreferences: child.dietaryPreferences?.trim() || null,
        })),
      });
    }

    return tx.rsvpGuest.update({
      where: { id: guestId },
      data: {
        primaryAcceptanceStatus: primaryStatus,
        secondaryGuestName: nextSecondaryName,
        secondaryAcceptanceStatus: nextSecondaryStatus,
        acceptanceStatus,
        bringingChildren: atLeastOneAccepted ? parsedBody.data.bringingChildren! : null,
        respondedAt: new Date(),
      },
      include: {
        children: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  });

  return NextResponse.json({ guest: updatedGuest, ok: true });
}
