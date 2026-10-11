import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { db } from "@/lib/db";

type Params = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: Request, { params }: Params) {
  const authenticated = await isAdminAuthenticated();

  if (!authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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
