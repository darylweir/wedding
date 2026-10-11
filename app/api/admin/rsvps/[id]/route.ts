import { AcceptanceStatus, RoomOfferStatus, RsvpUserType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { serializeGuest } from "@/lib/serialize-guest";

const updateRsvpSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3)
      .max(64)
      .regex(/^[a-z0-9_-]+$/i, "Username can contain letters, numbers, _ and -"),
    userType: z.nativeEnum(RsvpUserType),
    primaryGuestName: z.string().trim().min(1).max(120),
    secondaryGuestName: z.string().trim().max(120).optional().nullable(),
    roomId: z.string().trim().min(1).optional().nullable(),
    markRoomRejected: z.boolean().optional().default(false),
    acceptanceStatus: z.nativeEnum(AcceptanceStatus),
  })
  .superRefine((value, context) => {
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

type Params = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: Params) {
  const unauthorizedResponse = await ensureAuthenticated();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { id } = await params;

  const guest = await db.rsvpGuest.findUnique({
    where: { id },
    include: { room: true, lastRejectedRoom: true },
  });

  if (!guest) {
    return NextResponse.json({ error: "RSVP user not found" }, { status: 404 });
  }

  return NextResponse.json({ guest: serializeGuest(guest) });
}

export async function PATCH(request: Request, { params }: Params) {
  const unauthorizedResponse = await ensureAuthenticated();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { id } = await params;
  const json = await request.json().catch(() => null);
  const parsedBody = updateRsvpSchema.safeParse(json);

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    const updatedGuest = await db.$transaction(async (tx) => {
      const existing = await tx.rsvpGuest.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new Error("RSVP_NOT_FOUND");
      }

      if (parsedBody.data.markRoomRejected) {
        if (!existing.roomId) {
          throw new Error("NO_ROOM_TO_REJECT");
        }

        return tx.rsvpGuest.update({
          where: { id },
          data: {
            username: parsedBody.data.username,
            userType: parsedBody.data.userType,
            primaryGuestName: parsedBody.data.primaryGuestName,
            secondaryGuestName:
              parsedBody.data.userType === RsvpUserType.SINGLE
                ? null
                : parsedBody.data.secondaryGuestName?.trim() || null,
            acceptanceStatus: parsedBody.data.acceptanceStatus,
            lastRejectedRoomId: existing.roomId,
            roomId: null,
            roomOfferStatus: RoomOfferStatus.REJECTED,
            wantsFridayNight: null,
            wantsSaturdayNight: null,
            wantsSundayNight: null,
          },
        });
      }

      const requestedRoomId = parsedBody.data.roomId?.trim() || null;
      const roomChanged = requestedRoomId !== existing.roomId;

      if (requestedRoomId && roomChanged) {
        const room = await tx.room.findUnique({
          where: { id: requestedRoomId },
          include: {
            _count: { select: { assignedGuests: true } },
          },
        });

        if (!room) {
          throw new Error("ROOM_NOT_FOUND");
        }

        const activeAssignments = await tx.rsvpGuest.count({
          where: {
            roomId: requestedRoomId,
            id: { not: id },
          },
        });

        if (activeAssignments >= room.assignmentLimit) {
          throw new Error("ROOM_FULL");
        }
      }

      let nextRoomOfferStatus: RoomOfferStatus;
      let shouldClearNights = false;

      if (!requestedRoomId) {
        nextRoomOfferStatus =
          existing.roomOfferStatus === RoomOfferStatus.REJECTED
            ? RoomOfferStatus.REJECTED
            : RoomOfferStatus.NONE;
        shouldClearNights = Boolean(existing.roomId) || existing.wantsFridayNight !== null;
      } else if (roomChanged) {
        // New or re-assigned room offer — guest must respond again.
        nextRoomOfferStatus = RoomOfferStatus.OFFERED;
        shouldClearNights = true;
      } else {
        nextRoomOfferStatus =
          existing.roomOfferStatus === RoomOfferStatus.ACCEPTED
            ? RoomOfferStatus.ACCEPTED
            : RoomOfferStatus.OFFERED;
      }

      return tx.rsvpGuest.update({
        where: { id },
        data: {
          username: parsedBody.data.username,
          userType: parsedBody.data.userType,
          primaryGuestName: parsedBody.data.primaryGuestName,
          secondaryGuestName:
            parsedBody.data.userType === RsvpUserType.SINGLE
              ? null
              : parsedBody.data.secondaryGuestName?.trim() || null,
          acceptanceStatus: parsedBody.data.acceptanceStatus,
          roomId: requestedRoomId,
          roomOfferStatus: nextRoomOfferStatus,
          ...(shouldClearNights
            ? {
                wantsFridayNight: null,
                wantsSaturdayNight: null,
                wantsSundayNight: null,
              }
            : {}),
        },
      });
    });

    return NextResponse.json({ guest: serializeGuest(updatedGuest) });
  } catch (error) {
    if (error instanceof Error && error.message === "RSVP_NOT_FOUND") {
      return NextResponse.json({ error: "RSVP user not found" }, { status: 404 });
    }

    if (error instanceof Error && error.message === "NO_ROOM_TO_REJECT") {
      return NextResponse.json({ error: "No assigned room to reject" }, { status: 409 });
    }

    if (error instanceof Error && error.message === "ROOM_NOT_FOUND") {
      return NextResponse.json({ error: "Assigned room not found" }, { status: 404 });
    }

    if (error instanceof Error && error.message === "ROOM_FULL") {
      return NextResponse.json({ error: "Room is already at assignment capacity" }, { status: 409 });
    }

    return NextResponse.json({ error: "Could not update RSVP user" }, { status: 409 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const unauthorizedResponse = await ensureAuthenticated();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { id } = await params;

  const deletedGuest = await db.rsvpGuest
    .delete({
      where: { id },
    })
    .catch(() => null);

  if (!deletedGuest) {
    return NextResponse.json({ error: "RSVP user not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
