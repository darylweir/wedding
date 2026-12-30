import { AcceptanceStatus, RoomOfferStatus, RsvpUserType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { generateInviteCode } from "@/lib/invite-code";
import { resolveAdminStatuses } from "@/lib/rsvp-status";
import { serializeGuest, serializeGuests } from "@/lib/serialize-guest";
import { newUsernameSchema } from "@/lib/username";

const baseRsvpSchema = z.object({
  username: newUsernameSchema,
  userType: z.nativeEnum(RsvpUserType),
  primaryGuestName: z.string().trim().min(1).max(120),
  secondaryGuestName: z.string().trim().max(120).optional().nullable(),
  roomId: z.string().trim().min(1).optional().nullable(),
  acceptanceStatus: z.nativeEnum(AcceptanceStatus).default(AcceptanceStatus.PENDING),
});

const createRsvpSchema = baseRsvpSchema.superRefine((value, context) => {
  const secondaryName = value.secondaryGuestName?.trim() ?? "";

  if (value.userType === RsvpUserType.COUPLE && secondaryName.length === 0) {
    context.addIssue({
      code: "custom",
      message: "Second guest name is required for couple RSVP users",
      path: ["secondaryGuestName"],
    });
  }

  if (value.userType === RsvpUserType.SINGLE && secondaryName.length > 0) {
    context.addIssue({
      code: "custom",
      message: "Second guest name is not allowed for single RSVP users",
      path: ["secondaryGuestName"],
    });
  }
});

async function ensureAuthenticated() {
  const authenticated = await isAdminAuthenticated();

  if (!authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}

export async function GET() {
  const unauthorizedResponse = await ensureAuthenticated();
  if (unauthorizedResponse) return unauthorizedResponse;

  const guests = await db.rsvpGuest.findMany({
    orderBy: { createdAt: "desc" },
    include: { room: true },
  });

  return NextResponse.json({ guests: serializeGuests(guests) });
}

export async function POST(request: Request) {
  const unauthorizedResponse = await ensureAuthenticated();
  if (unauthorizedResponse) return unauthorizedResponse;

  const json = await request.json().catch(() => null);
  const parsedBody = createRsvpSchema.safeParse(json);

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    const guest = await db.$transaction(async (tx) => {
      const targetRoomId = parsedBody.data.roomId?.trim() || null;

      if (targetRoomId) {
        const room = await tx.room.findUnique({
          where: { id: targetRoomId },
          include: {
            _count: { select: { assignedGuests: true } },
          },
        });

        if (!room) {
          throw new Error("ROOM_NOT_FOUND");
        }

        if (room._count.assignedGuests >= room.assignmentLimit) {
          throw new Error("ROOM_FULL");
        }
      }

      const secondaryGuestName =
        parsedBody.data.userType === RsvpUserType.SINGLE
          ? null
          : parsedBody.data.secondaryGuestName?.trim() || null;

      return tx.rsvpGuest.create({
        data: {
          username: parsedBody.data.username,
          userType: parsedBody.data.userType,
          primaryGuestName: parsedBody.data.primaryGuestName,
          secondaryGuestName,
          inviteCode: generateInviteCode(),
          roomId: targetRoomId,
          roomOfferStatus: targetRoomId ? RoomOfferStatus.OFFERED : RoomOfferStatus.NONE,
          ...resolveAdminStatuses({
            userType: parsedBody.data.userType,
            secondaryGuestName,
            acceptanceStatus: parsedBody.data.acceptanceStatus,
          }),
        },
      });
    });

    return NextResponse.json({ guest: serializeGuest(guest) }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "ROOM_NOT_FOUND") {
      return NextResponse.json({ error: "Assigned room not found" }, { status: 404 });
    }

    if (error instanceof Error && error.message === "ROOM_FULL") {
      return NextResponse.json({ error: "Room is already at assignment capacity" }, { status: 409 });
    }

    return NextResponse.json(
      { error: "Could not create RSVP user (username may already exist)" },
      { status: 409 },
    );
  }
}
