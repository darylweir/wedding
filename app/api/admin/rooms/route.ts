import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureAdmin } from "@/app/api/admin/_shared";
import { db } from "@/lib/db";

const createRoomSchema = z.object({
  name: z.string().trim().min(1).max(120),
  floor: z.coerce.number().int().min(0).max(50),
  hasEnsuiteBathroom: z.boolean().default(true),
  bedType: z.string().trim().min(1).max(120),
  allowsCampBedsForChildren: z.boolean().default(false),
  assignmentLimit: z.coerce.number().int().min(1).max(20).default(1),
});

export async function POST(request: Request) {
  const unauthorizedResponse = await ensureAdmin();
  if (unauthorizedResponse) return unauthorizedResponse;

  const json = await request.json().catch(() => null);
  const parsedBody = createRoomSchema.safeParse(json);

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    const room = await db.room.create({
      data: {
        name: parsedBody.data.name,
        floor: parsedBody.data.floor,
        hasEnsuiteBathroom: parsedBody.data.hasEnsuiteBathroom,
        bedType: parsedBody.data.bedType,
        allowsCampBedsForChildren: parsedBody.data.allowsCampBedsForChildren,
        assignmentLimit: parsedBody.data.assignmentLimit,
      },
    });

    return NextResponse.json({ room }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Could not create room (name may already exist)" },
      { status: 409 },
    );
  }
}
