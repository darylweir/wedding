import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { db } from "@/lib/db";

const updateRoomSchema = z.object({
  name: z.string().trim().min(1).max(120),
  floor: z.coerce.number().int().min(0).max(50),
  hasEnsuiteBathroom: z.boolean(),
  bedType: z.string().trim().min(1).max(120),
  allowsCampBedsForChildren: z.boolean(),
  assignmentLimit: z.coerce.number().int().min(1).max(20),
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

export async function PATCH(request: Request, { params }: Params) {
  const unauthorizedResponse = await ensureAuthenticated();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { id } = await params;
  const json = await request.json().catch(() => null);
  const parsedBody = updateRoomSchema.safeParse(json);

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const assignedCount = await db.rsvpGuest.count({
    where: { roomId: id },
  });

  if (parsedBody.data.assignmentLimit < assignedCount) {
    return NextResponse.json(
      { error: "Assignment limit cannot be less than current assignments" },
      { status: 409 },
    );
  }

  const room = await db.room
    .update({
      where: { id },
      data: parsedBody.data,
    })
    .catch(() => null);

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  return NextResponse.json({ room });
}

export async function DELETE(_request: Request, { params }: Params) {
  const unauthorizedResponse = await ensureAuthenticated();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { id } = await params;
  const assignedCount = await db.rsvpGuest.count({
    where: { roomId: id },
  });

  if (assignedCount > 0) {
    return NextResponse.json(
      { error: "Room is currently assigned and cannot be deleted" },
      { status: 409 },
    );
  }

  const room = await db.room
    .delete({
      where: { id },
    })
    .catch(() => null);

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
