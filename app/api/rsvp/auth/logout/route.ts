import { NextResponse } from "next/server";
import { ensureRsvpFlowEnabled } from "@/app/api/rsvp/_shared";
import { clearGuestSession } from "@/lib/guest-auth";

export async function POST() {
  const disabledResponse = ensureRsvpFlowEnabled();
  if (disabledResponse) return disabledResponse;

  await clearGuestSession();
  return NextResponse.json({ ok: true });
}
