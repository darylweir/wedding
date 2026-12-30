import { NextResponse } from "next/server";
import { ensureAdmin, type IdParams } from "@/app/api/admin/_shared";
import { db } from "@/lib/db";

export async function POST(_request: Request, { params }: IdParams) {
  const unauthorizedResponse = await ensureAdmin();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { id } = await params;

  const guest = await db.rsvpGuest.findUnique({
    where: { id },
    select: { id: true, passwordHash: true },
  });

  if (!guest) {
    return NextResponse.json({ error: "RSVP user not found" }, { status: 404 });
  }

  if (!guest.passwordHash) {
    return NextResponse.json(
      { error: "This guest has not set a password" },
      { status: 409 },
    );
  }

  await db.rsvpGuest.update({
    where: { id },
    data: {
      passwordHash: null,
      passwordSetAt: null,
    },
  });

  return NextResponse.json({ ok: true, passwordIsSet: false });
}
